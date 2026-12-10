"""
train.py - train the eruption-imminent classifier and measure it honestly.

Steps (each one is a section below):
  1. Label      imminent = the 20% of segments closest to an eruption
  2. Split      80% train / 20% hold-out (the hold-out is never touched in training)
  3. Models     Random Forest baseline vs LightGBM, both with class weights (models.py)
  4. CV         5-fold cross-validation on the 80% to see how stable the scores are
  5. Calibrate  isotonic calibration, so "70%" means roughly 70%
  6. Threshold  picked on cross-validation predictions (not on the hold-out)
  7. Evaluate   ROC-AUC, PR-AUC, confusion matrix, curves, feature importance
  8. Save       artifacts/model.joblib, reports/metrics.json, reports/*.png

Usage:  python train.py        (needs data/features.parquet from features.py)
"""

import json
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")                     # write PNG files, no window
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import (average_precision_score, brier_score_loss,
                             confusion_matrix, precision_recall_curve,
                             roc_auc_score, roc_curve)
from sklearn.model_selection import StratifiedKFold, train_test_split

from data_io import FEATURES_FILE as FEATURES
from features import feature_columns, feature_info
from models import MODELS, SEED

ML_DIR = Path(__file__).resolve().parent
ARTIFACTS = ML_DIR / "artifacts"
REPORTS = ML_DIR / "reports"

IMMINENT_SHARE = 0.20     # closest 20% of segments = "eruption imminent"
FBETA = 2                 # threshold choice: recall counts 2x as much as precision

# Unit of time_to_eruption. NOT stated in the data files: values run from 6,250
# to 49,046,087. Secondary write-ups say seconds (max = 568 days); some Kaggle
# participants read it as 0.01 s (max = 5.7 days). Left unset until confirmed,
# so no hours are printed. The model never needs it - it only ranks segments.
TTE_UNIT_SECONDS = None

# Chart colours (reference data-viz palette, light mode)
BLUE, ORANGE, GRAY = "#257de0", "#f47230", "#9c9c9c"
INK, INK_2 = "#191919", "#666666"
plt.rcParams.update({
    "font.size": 10, "axes.edgecolor": "#cccccc", "axes.labelcolor": INK,
    "xtick.color": INK_2, "ytick.color": INK_2, "axes.grid": True,
    "grid.color": "#ececec", "grid.linewidth": 0.8, "axes.spines.top": False,
    "axes.spines.right": False, "lines.linewidth": 2, "figure.dpi": 130,
})


# --------------------------------------------------------------- helpers ---
def scores(y, p):
    return {"roc_auc": roc_auc_score(y, p), "pr_auc": average_precision_score(y, p),
            "brier": brier_score_loss(y, p)}


def rates_at(y, p, threshold):
    """Confusion matrix and the plain-language rates at one threshold."""
    tn, fp, fn, tp = confusion_matrix(y, p >= threshold, labels=[0, 1]).ravel()
    return {"threshold": float(threshold), "tp": int(tp), "fp": int(fp),
            "fn": int(fn), "tn": int(tn),
            "recall": tp / (tp + fn) if tp + fn else 0.0,          # eruptions caught
            "precision": tp / (tp + fp) if tp + fp else 0.0,       # alarms that were real
            "false_alarm_rate": fp / (fp + tn) if fp + tn else 0.0,  # quiet periods flagged
            "alert_share": (tp + fp) / len(y)}                     # share of time on alert


def pick_threshold(y, p):
    """Threshold with the best F2 score. F2 weights recall twice as much as
    precision: a missed eruption is worse than a false alarm."""
    precision, recall, thresholds = precision_recall_curve(y, p)
    precision, recall = precision[:-1], recall[:-1]          # align with thresholds
    f = (1 + FBETA**2) * precision * recall / (FBETA**2 * precision + recall + 1e-12)
    return float(thresholds[np.argmax(f)])


def to_hours(tte):
    return None if TTE_UNIT_SECONDS is None else float(tte) * TTE_UNIT_SECONDS / 3600


def r(x, n=4):
    """Round floats (and floats inside dicts/lists) for a readable JSON file."""
    if isinstance(x, dict):
        return {k: r(v, n) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [r(v, n) for v in x]
    if isinstance(x, (float, np.floating)):
        return round(float(x), n)
    if isinstance(x, np.integer):
        return int(x)
    return x


# ------------------------------------------------------------------ main ---
def main():
    ARTIFACTS.mkdir(exist_ok=True)
    REPORTS.mkdir(exist_ok=True)
    cols = feature_columns()
    table = pd.read_parquet(FEATURES)

    # 1. LABEL ----------------------------------------------------------------
    cutoff = table["time_to_eruption"].quantile(IMMINENT_SHARE)
    y = (table["time_to_eruption"] <= cutoff).astype(int).to_numpy()
    print(f"Imminent = time_to_eruption <= {cutoff:,.0f} "
          f"({y.mean():.1%} of {len(y)} segments)")

    # 2. SPLIT ----------------------------------------------------------------
    # stratify=y keeps 20% imminent in both parts.
    idx_train, idx_test = train_test_split(np.arange(len(table)), test_size=0.2,
                                           stratify=y, random_state=SEED)
    raw_train = table.iloc[idx_train]

    # "Normal" level of each feature = its value in not-imminent training
    # segments. Missing values are filled with the normal median (i.e. "assume
    # nothing unusual"). The browser uses the same numbers for explanations.
    normal = raw_train.loc[y[idx_train] == 0, cols]
    normal_stats = {c: {"median": float(normal[c].median()),
                        "p5": float(normal[c].quantile(0.05)),
                        "p95": float(normal[c].quantile(0.95))} for c in cols}
    X = table[cols].fillna({c: s["median"] for c, s in normal_stats.items()})
    X = X.to_numpy(dtype=np.float32)      # float32 = what the browser model uses
    X_train, X_test, y_train, y_test = X[idx_train], X[idx_test], y[idx_train], y[idx_test]
    tte_test = table["time_to_eruption"].to_numpy()[idx_test]
    print(f"Train {len(y_train)} / hold-out {len(y_test)}")

    # 3 + 4. CROSS-VALIDATION on the training 80% ------------------------------
    # Each model is trained 5 times, each time tested on the fifth it didn't see.
    # The out-of-fold predictions of the calibrated model are kept to choose
    # the threshold, so the hold-out stays untouched until the very end.
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    cv_scores = {name: [] for name in MODELS}
    oof = np.zeros(len(y_train))
    for fold, (tr, va) in enumerate(skf.split(X_train, y_train), 1):
        for name, make in MODELS.items():
            m = make().fit(X_train[tr], y_train[tr])
            p = m.predict_proba(X_train[va])[:, 1]
            cv_scores[name].append(scores(y_train[va], p))
            if name == "lightgbm_calibrated":
                oof[va] = p
        print(f"  CV fold {fold}/5 done")
    cv_summary = {name: {metric: {"mean": np.mean([s[metric] for s in folds]),
                                  "std": np.std([s[metric] for s in folds])}
                         for metric in folds[0]}
                  for name, folds in cv_scores.items()}

    # 5. FINAL MODELS on the full 80% -----------------------------------------
    fitted = {name: make().fit(X_train, y_train) for name, make in MODELS.items()}
    p_test = {name: m.predict_proba(X_test)[:, 1] for name, m in fitted.items()}
    holdout = {name: scores(y_test, p) for name, p in p_test.items()}
    model, p = fitted["lightgbm_calibrated"], p_test["lightgbm_calibrated"]

    # 6. THRESHOLD (chosen on cross-validation predictions) --------------------
    threshold = pick_threshold(y_train, oof)
    at_threshold = rates_at(y_test, p, threshold)

    # 7. EVALUATION CURVES on the hold-out ------------------------------------
    prec, rec, _ = precision_recall_curve(y_test, p)
    fpr, tpr, _ = roc_curve(y_test, p)
    # The site's threshold slider reads this table: one row per 1% step.
    sweep = [rates_at(y_test, p, t) for t in np.round(np.arange(0.01, 1.0, 0.01), 2)]

    # Reliability: group hold-out segments by predicted probability (10 bins)
    # and compare the average prediction with how often they really were imminent.
    bins = np.minimum((p * 10).astype(int), 9)
    reliability = [{"bin": f"{b/10:.1f}-{(b+1)/10:.1f}", "n": int((bins == b).sum()),
                    "mean_predicted": float(p[bins == b].mean()),
                    "observed_rate": float(y_test[bins == b].mean())}
                   for b in range(10) if (bins == b).any()]

    # How the probability behaves as an eruption approaches: hold-out segments
    # grouped into 10 equal-size buckets by time to eruption (far -> imminent).
    order = np.argsort(-tte_test)
    by_time = []
    for i, chunk in enumerate(np.array_split(order, 10)):
        t = tte_test[chunk]
        by_time.append({"bucket": i + 1, "tte_min": float(t.min()), "tte_max": float(t.max()),
                        "hours_min": to_hours(t.min()), "hours_max": to_hours(t.max()),
                        "mean_probability": float(p[chunk].mean()),
                        "share_alerted": float((p[chunk] >= threshold).mean())})

    # Feature importance, two ways:
    #  - gain: how much each feature improved the trees during training
    #  - permutation: how much hold-out PR-AUC drops when that feature is shuffled
    gain = np.mean([cc.estimator.booster_.feature_importance("gain")
                    for cc in model.calibrated_classifiers_], axis=0)
    perm = permutation_importance(model, X_test, y_test, scoring="average_precision",
                                  n_repeats=10, random_state=SEED, n_jobs=-1)
    importance = sorted([{"feature": c, "description": feature_info(c)[0],
                          "gain_share": float(g / gain.sum()),
                          "permutation_pr_auc_drop": float(m),
                          "permutation_std": float(s)}
                         for c, g, m, s in zip(cols, gain, perm.importances_mean,
                                               perm.importances_std)],
                        key=lambda d: -d["permutation_pr_auc_drop"])

    # 8. SAVE -----------------------------------------------------------------
    joblib.dump(model, ARTIFACTS / "model.joblib")
    meta = {"feature_order": cols, "normal_stats": normal_stats,
            "threshold": threshold, "imminent_cutoff_tte": float(cutoff),
            "imminent_share": IMMINENT_SHARE, "seed": SEED,
            "test_segment_ids": table["segment_id"].iloc[idx_test].tolist()}
    (ARTIFACTS / "train_meta.json").write_text(json.dumps(meta, indent=2))

    metrics = r({
        "dataset": {"n_segments": len(y), "n_train": len(y_train), "n_holdout": len(y_test),
                    "n_features": len(cols), "imminent_share": float(y.mean()),
                    "imminent_cutoff_tte": float(cutoff),
                    "imminent_cutoff_hours": to_hours(cutoff),
                    "tte_unit_seconds": TTE_UNIT_SECONDS},
        "chance_level": {"roc_auc": 0.5, "pr_auc": float(y_test.mean()),
                         "note": "PR-AUC of a model that guesses = share of imminent segments"},
        "cross_validation": cv_summary,
        "holdout": holdout,
        "threshold": {"value": threshold, "chosen_by": f"best F{FBETA} on 5-fold out-of-fold predictions"},
        "confusion_matrix_holdout": at_threshold,
        "pr_curve": [{"recall": a, "precision": b} for a, b in
                     zip(rec[:: max(1, len(rec) // 150)], prec[:: max(1, len(prec) // 150)])],
        "roc_curve": [{"fpr": a, "tpr": b} for a, b in
                      zip(fpr[:: max(1, len(fpr) // 150)], tpr[:: max(1, len(tpr) // 150)])],
        "threshold_sweep": sweep,
        "reliability_curve": reliability,
        "probability_by_time_to_eruption": by_time,
        "feature_importance": importance,
        "caveats": [
            "Segments carry no eruption ID, so segments from the same eruption can sit "
            "in both train and hold-out; scores may be optimistic (possible leakage).",
            "All data comes from one Italian (INGV) volcano network; no Indonesian data.",
            "Each segment is scored on its own, with no memory of earlier segments.",
            "The share of dead sensors is not a model input: it predicted the label only "
            "because station outages depend on the recording period.",
            "Kaggle normalized the readings within each segment, so amplitude features "
            "(RSAM, MF, HF, std, peak) show signal shape, not true loudness across segments.",
            "The unit of time_to_eruption is not stated by Kaggle, so the imminent window "
            "cannot be given in hours with certainty.",
        ],
    })
    (REPORTS / "metrics.json").write_text(json.dumps(metrics, indent=2))
    make_plots(y_test, p_test, threshold, at_threshold, reliability, by_time, importance)

    print("\n=== Hold-out results ===")
    print(f"Chance PR-AUC = {y_test.mean():.3f}")
    for name, s in holdout.items():
        cv = cv_summary[name]
        print(f"{name:22s} ROC-AUC {s['roc_auc']:.3f}  PR-AUC {s['pr_auc']:.3f}  "
              f"Brier {s['brier']:.3f}   | CV ROC-AUC {cv['roc_auc']['mean']:.3f}"
              f"±{cv['roc_auc']['std']:.3f}  PR-AUC {cv['pr_auc']['mean']:.3f}"
              f"±{cv['pr_auc']['std']:.3f}")
    a = at_threshold
    print(f"\nThreshold {threshold:.3f}: caught {a['tp']}/{a['tp']+a['fn']} imminent "
          f"(recall {a['recall']:.1%}), precision {a['precision']:.1%}, "
          f"false-alarm rate {a['false_alarm_rate']:.1%}")
    print("Top features (permutation):",
          ", ".join(f"{d['feature']} ({d['permutation_pr_auc_drop']:.3f})" for d in importance[:5]))
    print(f"Saved {ARTIFACTS / 'model.joblib'}, {REPORTS / 'metrics.json'} and plots")


# ----------------------------------------------------------------- plots ---
def make_plots(y, p_test, threshold, at, reliability, by_time, importance):
    p = p_test["lightgbm_calibrated"]
    # baseline first, so the main model is drawn on top
    styles = [("random_forest", "Random Forest baseline", ORANGE),
              ("lightgbm_calibrated", "LightGBM (calibrated)", BLUE)]

    # ROC and precision-recall, model vs baseline vs chance
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(10, 4.2))
    for key, label, color in styles:
        fpr, tpr, _ = roc_curve(y, p_test[key])
        a1.plot(fpr, tpr, color=color, label=f"{label}  AUC {roc_auc_score(y, p_test[key]):.2f}")
        pr, rc, _ = precision_recall_curve(y, p_test[key])
        a2.plot(rc, pr, color=color,
                label=f"{label}  AP {average_precision_score(y, p_test[key]):.2f}")
    a1.plot([0, 1], [0, 1], "--", color=GRAY, lw=1, label="Chance")
    a2.axhline(y.mean(), ls="--", color=GRAY, lw=1, label=f"Chance  {y.mean():.2f}")
    a1.set(title="ROC curve (hold-out)", xlabel="False-alarm rate", ylabel="Eruptions caught (recall)")
    a2.set(title="Precision-recall (hold-out)", xlabel="Eruptions caught (recall)",
           ylabel="Alarms that were real (precision)", ylim=(0, 1.02))
    for a in (a1, a2):
        a.legend(frameon=False, fontsize=8, loc="lower right" if a is a1 else "lower left")
    fig.tight_layout(); fig.savefig(REPORTS / "roc_pr.png"); plt.close(fig)

    # Reliability: does "70%" mean 70%?
    fig, ax = plt.subplots(figsize=(4.8, 4.5))
    ax.plot([0, 1], [0, 1], "--", color=GRAY, lw=1, label="Perfect calibration")
    ax.plot([d["mean_predicted"] for d in reliability], [d["observed_rate"] for d in reliability],
            "-o", color=BLUE, ms=6, label="LightGBM (calibrated)")
    for d in reliability:
        ax.annotate(f"n={d['n']}", (d["mean_predicted"], d["observed_rate"]),
                    textcoords="offset points", xytext=(5, -11), fontsize=7, color=INK_2)
    ax.set(title="Reliability (hold-out)", xlabel="Predicted probability",
           ylabel="Actual share imminent", xlim=(0, 1), ylim=(0, 1))
    ax.legend(frameon=False, fontsize=8, loc="upper left")
    fig.tight_layout(); fig.savefig(REPORTS / "reliability.png"); plt.close(fig)

    # Confusion matrix at the chosen threshold
    fig, ax = plt.subplots(figsize=(4.4, 3.9))
    cm = np.array([[at["tn"], at["fp"]], [at["fn"], at["tp"]]])
    ax.imshow(cm, cmap="Blues")
    ax.grid(False)
    names = [["Quiet, no alarm\n(true negative)", "False alarm\n(false positive)"],
             ["Missed\n(false negative)", "Caught\n(true positive)"]]
    for i in range(2):
        for j in range(2):
            ax.text(j, i, f"{cm[i, j]}\n{names[i][j]}", ha="center", va="center", fontsize=8,
                    color="white" if cm[i, j] > cm.max() / 2 else INK)
    ax.set_xticks([0, 1], ["Not imminent", "Imminent"]); ax.set_yticks([0, 1], ["Not imminent", "Imminent"])
    ax.set(xlabel="Model says", ylabel="Truth", title=f"Hold-out at threshold {threshold:.2f}")
    fig.tight_layout(); fig.savefig(REPORTS / "confusion_matrix.png"); plt.close(fig)

    # Recall vs false-alarm rate as the threshold moves (the site's slider)
    ts = np.linspace(0.01, 0.99, 99)
    fig, ax = plt.subplots(figsize=(6, 4))
    ax.plot(ts, [rates_at(y, p, t)["recall"] for t in ts], color=BLUE, label="Eruptions caught (recall)")
    ax.plot(ts, [rates_at(y, p, t)["false_alarm_rate"] for t in ts], color=ORANGE, label="False-alarm rate")
    ax.axvline(threshold, color=INK_2, lw=1, ls=":")
    ax.annotate(f"chosen {threshold:.2f}", (threshold, 0.5), xytext=(4, 0),
                textcoords="offset points", fontsize=8, color=INK_2)
    ax.set(title="Threshold trade-off (hold-out)", xlabel="Alert threshold (probability)",
           ylabel="Share", ylim=(0, 1.02))
    ax.legend(frameon=False, fontsize=8)
    fig.tight_layout(); fig.savefig(REPORTS / "threshold_tradeoff.png"); plt.close(fig)

    # Probability as the eruption approaches (far -> near)
    fig, ax = plt.subplots(figsize=(7, 4))
    x = [d["bucket"] for d in by_time]
    ax.bar(x, [d["mean_probability"] for d in by_time], color=BLUE, width=0.7)
    ax.axhline(threshold, color=INK_2, lw=1, ls=":")
    ax.annotate("alert threshold", (0.6, threshold), xytext=(0, 3), textcoords="offset points",
                fontsize=8, color=INK_2)
    ax.set_xticks(x, [f"{i}" for i in x])
    ax.set(title="Mean predicted probability by time to eruption (hold-out)",
           xlabel="Time-to-eruption bucket (1 = farthest, 10 = closest; 10% of segments each)",
           ylabel="Mean probability", ylim=(0, 1))
    ax.grid(axis="x", visible=False)
    fig.tight_layout(); fig.savefig(REPORTS / "probability_vs_time.png"); plt.close(fig)

    # Feature importance (permutation, top 12)
    top = importance[:12][::-1]
    fig, ax = plt.subplots(figsize=(7, 4.6))
    ax.barh([d["feature"] for d in top], [d["permutation_pr_auc_drop"] for d in top],
            xerr=[d["permutation_std"] for d in top], color=BLUE, height=0.65,
            error_kw={"ecolor": INK_2, "lw": 1})
    ax.set(title="What the model relies on (hold-out)",
           xlabel="Drop in PR-AUC when the feature is shuffled")
    ax.grid(axis="y", visible=False)
    fig.tight_layout(); fig.savefig(REPORTS / "feature_importance.png"); plt.close(fig)


if __name__ == "__main__":
    main()
