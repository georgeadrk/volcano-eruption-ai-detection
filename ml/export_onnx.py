"""
export_onnx.py - package the trained model for the browser.

Writes to web/public/model/:
  model.onnx     the calibrated LightGBM model in ONNX format (runs in onnxruntime-web)
  features.json  input order, units, and "normal" median / p5 / p95 per feature
  metrics.json   copy of reports/metrics.json for the Model Lab page

How the ONNX file is built (two parts, one file):
  1. onnxmltools converts the LightGBM trees -> raw probability.
  2. We append the isotonic calibration curve as a few ONNX math nodes:
     find the two curve points around the raw probability and interpolate
     linearly between them - exactly what scikit-learn does.
     (The ready-made skl2onnx converter snaps to the nearest curve point
     instead of interpolating, so its output differs from Python.)

Finally it checks that ONNX and Python give the same probability on every
segment (max difference must be below 1e-4).

Usage:  python export_onnx.py      (needs artifacts/ from train.py)
"""

import json
import shutil
from pathlib import Path

import joblib
import numpy as np
import onnx
import onnxruntime as ort
import pandas as pd
from onnx import TensorProto, helper, numpy_helper
from onnxmltools import convert_lightgbm
from onnxmltools.convert.common.data_types import FloatTensorType

from data_io import FEATURES_FILE
from features import FS, feature_info

ML_DIR = Path(__file__).resolve().parent
WEB_MODEL = ML_DIR.parent / "web" / "public" / "model"
TOLERANCE = 1e-4
OPSET = 15


def lightgbm_part(lgbm, n_features):
    """Step 1: the LightGBM trees as ONNX. Input 'features' [rows, n_features]
    float32; output 'raw_probabilities' [rows, 2] (uncalibrated)."""
    # booster_ = the trained trees themselves (onnxmltools does not recognise
    # our LGBMProbaClassifier wrapper class, but it does know plain boosters).
    onx = convert_lightgbm(lgbm.booster_,
                           initial_types=[("features", FloatTensorType([None, n_features]))],
                           zipmap=False, target_opset=OPSET)
    # The booster export declares ONNX opset 9. Its nodes (TreeEnsembleClassifier,
    # Identity, Cast, Mul) are unchanged in opset 15, which our calibration
    # nodes need, so we raise the declared version.
    for imp in onx.opset_import:
        if imp.domain == "":
            imp.version = OPSET
    # Rename the probability output and drop the uncalibrated 0/1 label output.
    for node in onx.graph.node:
        node.output[:] = ["raw_probabilities" if o == "probabilities" else o for o in node.output]
    keep = [o for o in onx.graph.output if o.name == "probabilities"]
    del onx.graph.output[:]
    for o in keep:
        o.name = "raw_probabilities"
    return onx


def add_isotonic_step(onx, iso):
    """Step 2: append the isotonic curve. For each raw probability p:
         p   = clip(p, first curve x, last curve x)
         i   = (number of curve x values <= p) - 1, kept in [0, K-2]
         out = y[i] + (p - x[i]) * (y[i+1] - y[i]) / (x[i+1] - x[i])
       Computed in float64 like scikit-learn; final output 'probabilities'
       [rows, 2] float32 = [P(not imminent), P(imminent)]."""
    x = np.asarray(iso.X_thresholds_, dtype=np.float64)
    y = np.asarray(iso.y_thresholds_, dtype=np.float64)
    if len(x) < 2:                                  # flat curve: make it 2 points
        x, y = np.array([0.0, 1.0]), np.array([y[0], y[0]])
    K = len(x)
    consts = {
        "iso_x": x, "iso_y": y,
        "iso_xmin": np.array(x[0]), "iso_xmax": np.array(x[-1]),
        "col1_start": np.array([1], np.int64), "col1_end": np.array([2], np.int64),
        "axis1": np.array([1], np.int64), "flat": np.array([-1], np.int64),
        "one_i": np.array(1, np.int64), "zero_i": np.array(0, np.int64),
        "kmax_i": np.array(K - 2, np.int64), "one_f": np.array(1.0, np.float32),
    }
    g = onx.graph
    g.initializer.extend(numpy_helper.from_array(v, name=k) for k, v in consts.items())
    N = helper.make_node
    g.node.extend([
        # p = raw_probabilities[:, 1] as a flat float64 vector, clipped to the curve
        N("Slice", ["raw_probabilities", "col1_start", "col1_end", "axis1"], ["p_col"]),
        N("Reshape", ["p_col", "flat"], ["p_f32"]),
        N("Cast", ["p_f32"], ["p_raw"], to=TensorProto.DOUBLE),
        N("Clip", ["p_raw", "iso_xmin", "iso_xmax"], ["p"]),
        # i = segment of the curve that contains p
        N("Unsqueeze", ["p", "axis1"], ["p_2d"]),
        N("GreaterOrEqual", ["p_2d", "iso_x"], ["ge"]),
        N("Cast", ["ge"], ["ge_i"], to=TensorProto.INT64),
        N("ReduceSum", ["ge_i", "axis1"], ["count"], keepdims=0),
        N("Sub", ["count", "one_i"], ["i_raw"]),
        N("Clip", ["i_raw", "zero_i", "kmax_i"], ["i"]),
        N("Add", ["i", "one_i"], ["i_next"]),
        # linear interpolation between curve points i and i+1
        N("Gather", ["iso_x", "i"], ["x0"]), N("Gather", ["iso_x", "i_next"], ["x1"]),
        N("Gather", ["iso_y", "i"], ["y0"]), N("Gather", ["iso_y", "i_next"], ["y1"]),
        N("Sub", ["p", "x0"], ["dx"]), N("Sub", ["x1", "x0"], ["span"]),
        N("Div", ["dx", "span"], ["t"]), N("Sub", ["y1", "y0"], ["rise"]),
        N("Mul", ["t", "rise"], ["step"]), N("Add", ["y0", "step"], ["cal64"]),
        # back to float32, as [P(not imminent), P(imminent)]
        N("Cast", ["cal64"], ["cal"], to=TensorProto.FLOAT),
        N("Unsqueeze", ["cal", "axis1"], ["cal_2d"]),
        N("Sub", ["one_f", "cal_2d"], ["not_cal_2d"]),
        N("Concat", ["not_cal_2d", "cal_2d"], ["probabilities"], axis=1),
    ])
    g.output.append(helper.make_tensor_value_info("probabilities", TensorProto.FLOAT, [None, 2]))
    onnx.checker.check_model(onx)
    return onx


def main():
    model = joblib.load(ML_DIR / "artifacts" / "model.joblib")
    meta = json.loads((ML_DIR / "artifacts" / "train_meta.json").read_text())
    cols = meta["feature_order"]
    WEB_MODEL.mkdir(parents=True, exist_ok=True)

    # The calibrated model = one LightGBM + one isotonic curve (see models.py).
    (part,) = model.calibrated_classifiers_
    lgbm, (iso,) = part.estimator, part.calibrators
    onx = add_isotonic_step(lightgbm_part(lgbm, len(cols)), iso)
    onnx_path = WEB_MODEL / "model.onnx"
    onnx_path.write_bytes(onx.SerializeToString())
    print(f"Wrote {onnx_path} ({onnx_path.stat().st_size / 1024:.0f} KB, "
          f"{lgbm.n_estimators} trees + {len(iso.X_thresholds_)}-point calibration curve)")

    # features.json - everything the browser needs to build an input row.
    features_json = {
        "model_file": "model.onnx",
        "input_name": "features",
        "input_dtype": "float32",
        "output_name": "probabilities",
        "output_note": "probabilities[:, 1] = calibrated probability the segment is in the imminent window",
        "threshold": meta["threshold"],
        "imminent_definition": f"closest {meta['imminent_share']:.0%} of training segments "
                               f"by time_to_eruption (<= {meta['imminent_cutoff_tte']:,.0f} raw units)",
        "sampling_rate_hz": FS,
        "normal_stats_note": "median/p5/p95 are taken from not-imminent training segments; "
                             "missing inputs are filled with the median",
        "features": [{"index": i, "name": c, "description": feature_info(c)[0],
                      "unit": feature_info(c)[1], **meta["normal_stats"][c]}
                     for i, c in enumerate(cols)],
    }
    (WEB_MODEL / "features.json").write_text(json.dumps(features_json, indent=2))
    shutil.copy(ML_DIR / "reports" / "metrics.json", WEB_MODEL / "metrics.json")
    print(f"Wrote features.json and metrics.json to {WEB_MODEL}")

    # Parity check on every segment: Python vs ONNX, same float32 inputs.
    table = pd.read_parquet(FEATURES_FILE)
    X = table[cols].fillna({c: s["median"] for c, s in meta["normal_stats"].items()})
    X = X.to_numpy(dtype=np.float32)
    p_python = model.predict_proba(X)[:, 1]
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    p_onnx = session.run(["probabilities"], {"features": X})[0][:, 1]

    diff = np.abs(p_python - p_onnx)
    n_bad = int((diff > TOLERANCE).sum())
    print(f"Parity on {len(X)} segments: max |diff| = {diff.max():.2e}, "
          f"mean = {diff.mean():.2e}, rows over {TOLERANCE:g}: {n_bad}")
    if n_bad:
        worst = np.argsort(-diff)[:5]
        print("Worst rows (python, onnx):", [(round(float(p_python[i]), 6),
                                             round(float(p_onnx[i]), 6)) for i in worst])
        raise SystemExit("PARITY CHECK FAILED")
    print("PARITY CHECK PASSED")


if __name__ == "__main__":
    main()
