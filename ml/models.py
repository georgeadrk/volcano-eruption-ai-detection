"""
models.py - the three models we compare, defined in one place.

Kept separate from train.py so that export_onnx.py can load the saved model
(Python needs the class definitions to un-pickle it).
"""

from lightgbm import LGBMClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier

SEED = 42  # fixed seed: same model every run


class LGBMProbaClassifier(LGBMClassifier):
    """LightGBM that only offers probabilities, not raw log-odds scores.

    Why: the isotonic calibration step learns a mapping "model score ->
    real-world probability". scikit-learn feeds it raw log-odds when a model
    has decision_function(), but the ONNX converter can only feed it
    probabilities. Hiding decision_function makes both use probabilities, so
    the browser model matches Python exactly. Isotonic calibration only cares
    about the ORDER of the scores, and probability = sigmoid(log-odds) keeps
    the order, so the calibration quality is the same.
    """

    @property
    def decision_function(self):
        raise AttributeError("use predict_proba")


def make_rf():
    """Baseline: 300 full-depth trees, each class weighted equally overall."""
    return RandomForestClassifier(n_estimators=300, min_samples_leaf=3,
                                  class_weight="balanced", n_jobs=-1,
                                  random_state=SEED)


def make_lgbm():
    """Main model: 500 boosted trees (depth <= 6, <= 31 leaves each).
    SPEC.md started from 200 shallow trees (15 leaves); that lost to the Random
    Forest baseline in cross-validation (PR-AUC 0.857 vs 0.893), so we grew the
    trees, comparing sizes with cross-validation only (hold-out untouched).
    class_weight='balanced' makes the rare 'imminent' class count as much as
    the common one, so the model doesn't just predict 'not imminent'."""
    return LGBMProbaClassifier(n_estimators=500, learning_rate=0.05, num_leaves=31,
                               max_depth=6, min_child_samples=20, subsample=0.8,
                               subsample_freq=1, colsample_bytree=0.8,
                               class_weight="balanced", random_state=SEED,
                               n_jobs=4, verbose=-1)


def make_calibrated():
    """LightGBM + isotonic calibration. Class weights inflate the raw scores,
    so the calibration step maps them back to real-world frequencies.
    cv=5, ensemble=False: 5-fold cross-validation gives an honest prediction
    for every training segment (each from a model that never saw it); the
    isotonic curve is fitted on those. The final model is ONE LightGBM trained
    on all the training data, followed by that ONE calibration curve."""
    return CalibratedClassifierCV(make_lgbm(), method="isotonic", cv=5, ensemble=False)


MODELS = {"random_forest": make_rf, "lightgbm": make_lgbm,
          "lightgbm_calibrated": make_calibrated}
