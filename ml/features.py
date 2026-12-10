"""
features.py - turn each 10-minute seismic segment into one row of numbers.

For every segment and every sensor we compute 9 interpretable features:

  rsam      mean |signal| in the 2-5 Hz band   (classic eruption-forecasting signal)
  mf        mean |signal| in the 4-8 Hz band   (medium frequency)
  hf        mean |signal| in the 8-16 Hz band  (high frequency)
  dsar      mf / hf                            (rises when the vent seals and pressurises)
  std       standard deviation of the raw signal
  kurtosis  how "spiky" the signal is (bursts of events give high kurtosis)
  peak      largest absolute amplitude
  zcr       zero-crossing rate, crossings per second (rough dominant frequency)
  centroid  spectral centroid in Hz (the "centre of mass" of the spectrum)

Then we combine the sensors: for each feature, the median across sensors
(robust typical value) and the max across sensors (the loudest station).
That gives 9 x 2 = 18 model features per segment. We also store one
data-quality column, the share of sensors that are missing or flat, for the
sensor-health panel. It is NOT a model input: in this dataset, which stations
were broken depends on the recording period, so the model learned "dead sensor
= not imminent" - a shortcut about the equipment, not the volcano. (It would
also make a dying sensor lower the eruption probability in the demo.)

Everything is cached to data/features.parquet.

Usage:  python features.py
"""

import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.signal import butter, sosfiltfilt
from scipy.stats import kurtosis
from tqdm import tqdm

import data_io

ML_DIR = Path(__file__).resolve().parent
OUT_FILE = data_io.FEATURES_FILE

# Sampling rate, measured by inspect_data.py (samples per segment / 10 minutes).
_inspection = json.loads((ML_DIR / "reports" / "data_inspection.json").read_text())
FS = _inspection["implied_sampling_rate_hz_if_segment_is_10_min"]

# Frequency bands from the eruption-forecasting literature (Ardid et al. 2022).
BANDS = {"rsam": (2, 5), "mf": (4, 8), "hf": (8, 16)}

# 4th-order Butterworth band-pass filters, built once. sosfiltfilt runs each
# filter forwards and backwards, so it does not shift the signal in time.
FILTERS = {name: butter(4, band, btype="bandpass", fs=FS, output="sos")
           for name, band in BANDS.items()}

# Human-readable description and unit for every per-sensor feature.
# Kaggle: "The readings have been normalized within each segment" to fit int16.
# So amplitude features are in normalized counts: they describe the signal's
# shape within a segment, NOT its true loudness compared with other segments.
# Ratios (dsar) and shape features (kurtosis, zcr, centroid) are unaffected.
FEATURE_INFO = {
    "rsam":     ("Mean absolute amplitude, 2-5 Hz band", "normalized counts"),
    "mf":       ("Mean absolute amplitude, 4-8 Hz band", "normalized counts"),
    "hf":       ("Mean absolute amplitude, 8-16 Hz band", "normalized counts"),
    "dsar":     ("MF / HF amplitude ratio", "ratio"),
    "std":      ("Standard deviation of the raw signal", "normalized counts"),
    "kurtosis": ("Excess kurtosis (spikiness) of the raw signal", "unitless"),
    "peak":     ("Largest absolute amplitude", "normalized counts"),
    "zcr":      ("Zero-crossing rate", "crossings/s"),
    "centroid": ("Spectral centroid", "Hz"),
}
QUALITY_INFO = {"missing_sensor_frac": ("Share of sensors missing or flat", "fraction 0-1")}


def sensor_features(x):
    """The 9 features for one sensor's signal x (1-D float array).
    Returns None when the sensor is missing or flat (no usable signal)."""
    if np.isnan(x).all():
        return None
    x = x - np.nanmean(x)               # remove the DC offset
    x = np.nan_to_num(x, nan=0.0)       # a few missing samples -> silence
    if x.std() == 0:
        return None                     # flat line = dead sensor

    feats = {}
    for name, sos in FILTERS.items():
        feats[name] = np.abs(sosfiltfilt(sos, x)).mean()
    # Note: Ardid et al. compute DSAR on the integrated (displacement) signal;
    # following SPEC.md we use the simpler ratio of the band amplitudes.
    feats["dsar"] = feats["mf"] / feats["hf"] if feats["hf"] > 0 else np.nan
    feats["std"] = x.std()
    feats["kurtosis"] = kurtosis(x)                       # 0 for a Gaussian
    feats["peak"] = np.abs(x).max()
    crossings = np.count_nonzero(np.diff(np.signbit(x)))
    feats["zcr"] = crossings / (len(x) / FS)
    power = np.abs(np.fft.rfft(x)) ** 2
    freqs = np.fft.rfftfreq(len(x), d=1 / FS)
    feats["centroid"] = (freqs * power).sum() / power.sum()
    return feats


def segment_features(segment_id):
    """One row of the features table: all sensors combined by median and max."""
    df = data_io.read_segment(segment_id)
    per_sensor = [sensor_features(df[c].to_numpy(dtype=float)) for c in df.columns]
    valid = [f for f in per_sensor if f is not None]

    row = {"segment_id": segment_id}
    for name in FEATURE_INFO:
        values = np.array([f[name] for f in valid], dtype=float)
        has_values = values.size > 0 and not np.isnan(values).all()
        row[f"{name}_med"] = np.nanmedian(values) if has_values else np.nan
        row[f"{name}_max"] = np.nanmax(values) if has_values else np.nan
    row["missing_sensor_frac"] = 1 - len(valid) / len(per_sensor)
    return row


def feature_columns():
    """Model input order (18 seismic features). Every script uses this, so the
    order never drifts. The data-quality column is deliberately left out."""
    cols = []
    for name in FEATURE_INFO:
        cols += [f"{name}_med", f"{name}_max"]
    return cols


def feature_info(column):
    """(description, unit) for a model column such as 'rsam_med'."""
    if column in QUALITY_INFO:
        return QUALITY_INFO[column]
    base, how = column.rsplit("_", 1)
    desc, unit = FEATURE_INFO[base]
    return (f"{desc} ({'median' if how == 'med' else 'max'} across sensors)", unit)


def main():
    print("Data source:", data_io.describe_source(), f"| sampling rate {FS} Hz")
    labels = data_io.load_labels()
    ids = labels["segment_id"].tolist()

    # Segments are independent, so we spread them over all CPU cores.
    with ProcessPoolExecutor(max_workers=data_io.MAX_WORKERS) as pool:
        rows = list(tqdm(pool.map(segment_features, ids, chunksize=4),
                         total=len(ids), desc="computing features"))

    table = pd.DataFrame(rows).merge(labels, on="segment_id")
    table = table[["segment_id", "time_to_eruption"] + feature_columns() + list(QUALITY_INFO)]
    table.to_parquet(OUT_FILE, index=False)

    print(f"Saved {len(table)} segments x {len(feature_columns())} model features "
          f"+ {len(QUALITY_INFO)} data-quality column -> {OUT_FILE}")
    print("Segments by number of usable sensors:")
    n_sensors = len(data_io.read_segment(ids[0]).columns)
    usable = ((1 - table["missing_sensor_frac"]) * n_sensors).round().astype(int)
    print(usable.value_counts().sort_index().to_string())
    print("Missing values per feature (NaN count):")
    print(table[feature_columns()].isna().sum().loc[lambda s: s > 0].to_string() or "  none")


if __name__ == "__main__":
    main()
