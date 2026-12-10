"""
data_io.py - one place that knows where the Kaggle INGV data lives.

The full Kaggle download is a ~10 GB zip that unpacks to ~30 GB. To save disk
space, every script can read the CSV files straight out of the zip. If you did
unpack it, that works too. Accepted layouts inside ml/data/:

    A) predict-volcanic-eruptions-ingv-oe.zip      (any *.zip, left packed)
    B) train.csv  +  train/<segment_id>.csv        (unpacked)

train.csv has one row per segment: segment_id, time_to_eruption.
train/<segment_id>.csv has the raw seismic samples, one column per sensor.
"""

import io
import os
import zipfile
from functools import lru_cache
from pathlib import Path

import pandas as pd

# ml/data by default; the GUNUNGAI_DATA_DIR environment variable can point
# elsewhere (used for a quick test on a small fake dataset).
DATA_DIR = Path(os.environ.get("GUNUNGAI_DATA_DIR",
                               Path(__file__).resolve().parent / "data"))
FEATURES_FILE = DATA_DIR / "features.parquet"   # cache written by features.py

# Parallel worker processes for reading segments. Each one loads numpy/scipy/
# pandas, so one per CPU core can run a 16 GB laptop out of memory; 4 is safe.
MAX_WORKERS = int(os.environ.get("GUNUNGAI_WORKERS", 4))


@lru_cache(maxsize=1)
def _zip_path():
    """Return the zip in ml/data/ if the data is still packed, else None."""
    if (DATA_DIR / "train.csv").exists():
        return None                      # layout B wins if both exist
    zips = sorted(DATA_DIR.glob("*.zip"))
    if not zips:
        raise FileNotFoundError(
            f"No Kaggle data found in {DATA_DIR}. Put the competition zip there, "
            "or unpack train.csv and the train/ folder there.")
    return zips[0]


@lru_cache(maxsize=1)
def _zip():
    # Cached per process, so each worker opens the zip once, not once per file.
    return zipfile.ZipFile(_zip_path())


@lru_cache(maxsize=1)
def _zip_members():
    """Map 'train.csv' and 'train/<id>.csv' to the real member names in the zip
    (the zip may or may not wrap everything in a top-level folder)."""
    members = {}
    for name in _zip().namelist():
        parts = name.strip("/").split("/")
        if parts[-1] == "train.csv":
            members["train.csv"] = name
        elif len(parts) >= 2 and parts[-2] == "train" and parts[-1].endswith(".csv"):
            members["train/" + parts[-1]] = name
    return members


def describe_source():
    z = _zip_path()
    return f"zip: {z.name}" if z else f"folder: {DATA_DIR}"


def load_labels():
    """One row per training segment: segment_id, time_to_eruption."""
    if _zip_path() is None:
        return pd.read_csv(DATA_DIR / "train.csv")
    with _zip().open(_zip_members()["train.csv"]) as f:
        return pd.read_csv(f)


def read_segment(segment_id):
    """Raw samples of one segment: rows = time samples, columns = sensors."""
    if _zip_path() is None:
        return pd.read_csv(DATA_DIR / "train" / f"{segment_id}.csv")
    raw = _zip().read(_zip_members()[f"train/{segment_id}.csv"])
    return pd.read_csv(io.BytesIO(raw))
