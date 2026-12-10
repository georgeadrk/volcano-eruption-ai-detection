"""
inspect_data.py - look at the Kaggle INGV data before writing any feature code.

Reports: number of segments, number of sensors, samples per segment, value
range, missing data, and the range of time_to_eruption. Nothing is assumed:
every number printed here is measured from the files.

Usage:   python inspect_data.py            (random sample of 400 segments)
         python inspect_data.py --all      (every segment, slower)
Output:  printed summary + reports/data_inspection.json
"""

import argparse
import json
import warnings
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from tqdm import tqdm

import data_io

REPORTS = Path(__file__).resolve().parent / "reports"


def inspect_one(segment_id):
    """Basic facts about one segment file."""
    df = data_io.read_segment(segment_id)
    values = df.to_numpy(dtype=float)
    nan_frac = np.isnan(values).mean(axis=0)            # per sensor
    with warnings.catch_warnings():                      # an all-empty sensor gives NaN,
        warnings.simplefilter("ignore", RuntimeWarning)  # which is expected here
        stds = np.nanstd(values, axis=0)
    return {
        "columns": list(df.columns),
        "dtypes": sorted(set(str(t) for t in df.dtypes)),
        "n_rows": len(df),
        "nan_frac": nan_frac.tolist(),
        "fully_missing": (nan_frac == 1).tolist(),
        "partly_missing": ((nan_frac > 0) & (nan_frac < 1)).tolist(),
        "flat": ((nan_frac < 1) & (stds == 0)).tolist(),  # present but constant
        "min": float(np.nanmin(values)) if not np.isnan(values).all() else None,
        "max": float(np.nanmax(values)) if not np.isnan(values).all() else None,
        "abs_p99": float(np.nanpercentile(np.abs(values), 99)) if not np.isnan(values).all() else None,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="inspect every segment")
    parser.add_argument("--n", type=int, default=400, help="sample size")
    args = parser.parse_args()

    print("Data source:", data_io.describe_source())
    labels = data_io.load_labels()
    print(f"train.csv: {len(labels)} rows, columns = {list(labels.columns)}")

    # ---- time_to_eruption --------------------------------------------------
    tte = labels["time_to_eruption"]
    q = tte.quantile([0, 0.05, 0.2, 0.5, 0.8, 0.95, 1]).to_dict()
    print("\ntime_to_eruption (raw units)")
    for k, v in q.items():
        print(f"  p{int(k*100):>3}: {v:,.0f}")
    print(f"  duplicates of segment_id: {labels['segment_id'].duplicated().sum()}")
    print(f"  zero or negative values:  {(tte <= 0).sum()}")
    # The unit is not stated in train.csv. Show what the max would mean under
    # the two common readings, so a human can judge which one is plausible.
    mx = tte.max()
    print("  if unit = seconds:          max = %.1f days" % (mx / 86400))
    print("  if unit = 0.01 s (10 ms):   max = %.1f days" % (mx / 100 / 86400))

    # ---- segment files -----------------------------------------------------
    ids = labels["segment_id"].tolist()
    if not args.all:
        rng = np.random.default_rng(42)
        ids = rng.choice(ids, size=min(args.n, len(ids)), replace=False).tolist()
    with ProcessPoolExecutor(max_workers=data_io.MAX_WORKERS) as pool:
        rows = list(tqdm(pool.map(inspect_one, ids, chunksize=8),
                         total=len(ids), desc="reading segments"))

    columns = rows[0]["columns"]
    same_columns = all(r["columns"] == columns for r in rows)
    n_rows = np.array([r["n_rows"] for r in rows])
    fully = np.array([r["fully_missing"] for r in rows])     # segments x sensors
    partly = np.array([r["partly_missing"] for r in rows])
    flat = np.array([r["flat"] for r in rows])
    nan_frac = np.array([r["nan_frac"] for r in rows])
    n_missing = fully.sum(axis=1)

    summary = {
        "source": data_io.describe_source(),
        "n_segments_in_train_csv": int(len(labels)),
        "n_segments_inspected": len(rows),
        "sensors": columns,
        "n_sensors": len(columns),
        "same_columns_in_every_file": bool(same_columns),
        "dtypes": sorted(set(d for r in rows for d in r["dtypes"])),
        "rows_per_segment": {"min": int(n_rows.min()), "max": int(n_rows.max()),
                             "most_common": int(np.bincount(n_rows).argmax())},
        "value_range": {"min": min(r["min"] for r in rows if r["min"] is not None),
                        "max": max(r["max"] for r in rows if r["max"] is not None),
                        "median_abs_p99": float(np.median([r["abs_p99"] for r in rows if r["abs_p99"] is not None]))},
        "missing": {
            "share_of_all_samples_missing": float(nan_frac.mean()),
            "share_of_segments_with_a_fully_missing_sensor": float((n_missing > 0).mean()),
            "fully_missing_sensors_per_segment_histogram":
                {int(k): int(v) for k, v in zip(*np.unique(n_missing, return_counts=True))},
            "fully_missing_rate_per_sensor": dict(zip(columns, fully.mean(axis=0).round(3).tolist())),
            "partly_missing_rate_per_sensor": dict(zip(columns, partly.mean(axis=0).round(3).tolist())),
            "flat_rate_per_sensor": dict(zip(columns, flat.mean(axis=0).round(3).tolist())),
        },
        "time_to_eruption_quantiles": {f"p{int(k*100)}": float(v) for k, v in q.items()},
        # The files hold sample counts only, no timestamps. The sampling rate
        # follows from the segment length stated on the Kaggle data page.
        "implied_sampling_rate_hz_if_segment_is_10_min": (int(n_rows.max()) - 1) / 600,
    }

    print(f"\nSensors: {len(columns)} -> {columns}  (same in every file: {same_columns})")
    print(f"dtypes: {summary['dtypes']}")
    print(f"Rows per segment: {summary['rows_per_segment']}")
    print(f"Value range: {summary['value_range']}")
    print("Missing data:")
    for k, v in summary["missing"].items():
        print(f"  {k}: {v}")
    print(f"Implied sampling rate if a segment is 10 minutes: "
          f"{summary['implied_sampling_rate_hz_if_segment_is_10_min']:.3f} Hz")

    REPORTS.mkdir(exist_ok=True)
    (REPORTS / "data_inspection.json").write_text(json.dumps(summary, indent=2))
    print(f"\nSaved {REPORTS / 'data_inspection.json'}")


if __name__ == "__main__":
    main()
