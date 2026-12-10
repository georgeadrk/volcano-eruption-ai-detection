# GunungAI - Phase 1 (ML)

Trains the eruption-imminent classifier on the Kaggle INGV data and exports it
for the browser. Run from this `ml/` folder, in order:

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python inspect_data.py     # 1. what is in the data? -> reports/data_inspection.json
.venv\Scripts\python features.py         # 2. 18 seismic features per segment -> data/features.parquet
.venv\Scripts\python train.py            # 3. RF baseline + LightGBM + calibration -> artifacts/, reports/
.venv\Scripts\python export_onnx.py      # 4. model.onnx + features.json -> ../web/public/model/
.venv\Scripts\python build_scenarios.py   # 5. hourly scenario timelines -> ../web/public/scenarios/
```

**Data:** download the competition zip from
<https://www.kaggle.com/c/predict-volcanic-eruptions-ingv-oe/data> (accept the
rules first) and drop it into `ml/data/` **without unzipping** - the scripts read
the CSVs straight out of the zip (`data_io.py`). An unpacked `train.csv` +
`train/` folder also works. `ml/data/` is git-ignored.

| File | What it does |
| --- | --- |
| `data_io.py` | Reads labels and segments from the zip or the unpacked folder |
| `inspect_data.py` | Measures sensors, samples per segment, missing data, time_to_eruption range |
| `features.py` | RSAM, MF, HF, DSAR, std, kurtosis, peak, ZCR, spectral centroid per sensor; median + max across sensors (18 model inputs); missing-sensor share kept for the sensor-health panel only |
| `train.py` | Labels the closest 20% as imminent, 80/20 split, 5-fold CV, isotonic calibration, threshold, metrics and plots |
| `build_scenarios.py` | Builds the three replay timelines from hold-out recordings, with real events and sources |
| `export_onnx.py` | ONNX export (`zipmap=False`), `features.json`, Python-vs-ONNX parity check (1e-4) |
