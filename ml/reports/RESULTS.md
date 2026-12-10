# GunungAI - Phase 1 results (ML model)

10 Dec 2026. All numbers come from `metrics.json` in this folder; charts are the PNGs beside it.

## What we built

A calibrated LightGBM classifier that reads 18 seismic features from one
10-minute recording and outputs the probability that an eruption is
"imminent". It runs in the browser as `web/public/model/model.onnx` (1 MB).
The browser version matches Python on all 4,431 segments: the largest
difference is 0.000026, inside the 0.0001 limit.

## The data (measured, see `data_inspection.json`)

- **Source:** Kaggle "INGV Volcanic Eruption Prediction". These are real recordings
  from 10 permanent seismic stations on an active volcano, published by INGV, Italy's
  national geophysics institute. The hosts do not name the volcano.
- **Size:** 4,431 labelled segments × 10 sensors × 60,001 samples. Each segment is
  10 minutes, so the sampling rate is 100 Hz.
- **Missing data:** 6.4% of all samples. 39% of segments have at least one dead
  sensor (up to 3 of 10).
- **Scaling:** Kaggle rescaled every segment separately to fit 16-bit numbers
  (±32,767). Amplitudes therefore show the signal's shape, not true loudness that
  can be compared between segments.
- **time_to_eruption:** values from 6,250 to 49,046,087. Kaggle does not state the
  unit (see weakness 3).

## How the model works

1. **Features.** For each sensor we compute RSAM (2–5 Hz), MF (4–8 Hz), HF (8–16 Hz),
   DSAR (= MF/HF), standard deviation, kurtosis, peak, zero-crossing rate and
   spectral centroid. Each is combined across sensors as the median and the max,
   giving 18 inputs.
2. **Label.** "Imminent" means the 20% of segments closest to an eruption.
3. **Split.** 80% for training (3,544 segments) and 20% held out (887 segments). The
   held-out set was used only once, for the final scores.
4. **Models.** A Random Forest baseline against LightGBM (500 trees). Both give the
   rare "imminent" class extra weight.
5. **Calibration.** Isotonic calibration, so that "70%" means roughly 70%.
6. **Threshold.** The alert line was chosen on cross-validation predictions,
   favouring catching eruptions over avoiding false alarms (F2 score). It came out
   at 20%.

### Two changes from SPEC.md, both decided with cross-validation only

- **The dead-sensor share was removed from the model inputs.** It was the #2
  feature, but only as a shortcut: segments with no dead sensors were imminent 27%
  of the time, and segments with one dead sensor only 7%. Broken stations reveal
  *when* a recording was made, not what the volcano was doing. Keeping it would
  also make a dying sensor *lower* the eruption probability in the demo. The value
  is still stored for the sensor-health panel.
- **The trees were enlarged from 200 trees × 15 leaves to 500 trees × 31 leaves.**
  The smaller model lost to the Random Forest baseline.

## Results (held-out set: 887 segments, 178 imminent)

| Model | ROC-AUC | PR-AUC | Brier (lower is better) |
| --- | --- | --- | --- |
| Random guessing | 0.50 | 0.20 | - |
| Random Forest baseline | 0.968 | 0.897 | 0.067 |
| **LightGBM, calibrated (the website model)** | **0.982** | **0.932** | **0.042** |

Cross-validation on the training part gives similar scores (PR-AUC 0.907 ± 0.017),
so the result is not a lucky split.

**In plain language:**
- **Ranking:** given one imminent and one quiet recording, the model ranks the
  imminent one higher **98% of the time**.
- **At the 20% alert line:** it catches **172 of 178** imminent recordings (97%)
  and misses 6. It raises **78 false alarms out of 709** quiet recordings (11%).
  When it raises an alarm, the alarm is real **69% of the time**.
- **The slider trade-off:** at a 50% alert line it catches 81% and the false-alarm
  rate drops to 2.4%; at 90% it catches 54% with almost no false alarms. This is
  the same trade-off the Whakaari studies describe. (Lines between 10% and 20% give
  identical results because the calibrated model never outputs values in that range.)
- **The probabilities are trustworthy:** for each predicted range, the share that
  was really imminent is close to the prediction (`reliability.png`). For example,
  of the 98 recordings rated over 90%, 98% were imminent.
- **What it listens to:** RSAM (tremor energy), DSAR (the "sealing and
  pressurising" ratio) and zero-crossing rate. These are the signals the eruption
  forecasting literature points to (`feature_importance.png`).

## Honest weaknesses

1. **The scores are probably optimistic.** The data has no eruption ID, so
   recordings from the same eruption sit in both the training and test sets. The
   model may partly recognise *that* eruption rather than eruptions in general.
   This cannot be measured with this dataset. Expect a real new volcano to score lower.
2. **It is a step, not a slow climb.** The probability stays at 2–14% for the
   farthest 80% of recordings and then jumps to about 80% for the closest 20%
   (`probability_vs_time.png`). This is because we trained a yes/no label. For the
   scenario replay we will choose recordings so the curve rises over the build-up.
   The optional regression model in the spec would give a smoother signal.
3. **The warning window is unknown.** Kaggle does not state the unit of
   time_to_eruption. Read as seconds (as several write-ups say), "imminent" means
   the last ~104 days. Read as 0.01 s, it means the last ~25 hours. So we cannot
   claim a "24–72 hour" warning from this data alone.
4. **One volcano, one country.** Every recording is from one Italian network. For
   Indonesia, the same pipeline would be retrained on PVMBG station data and MAGMA
   activity reports, one volcano at a time.
5. **No memory.** Each 10-minute recording is judged on its own, without the hours
   before it. Real systems (Whakaari) use trends over days.
6. **Rescaled amplitudes.** Because each segment was rescaled separately, RSAM here
   is "tremor relative to the rest of the recording", not absolute tremor.

## Files

| File | Contents |
| --- | --- |
| `metrics.json` | Every number above, plus the curves for the Model Lab page |
| `roc_pr.png` | ROC and precision-recall curves, model vs baseline vs chance |
| `confusion_matrix.png` | Caught / missed / false alarms at the 20% line |
| `threshold_tradeoff.png` | Catch rate and false-alarm rate as the alert line moves |
| `reliability.png` | Predicted probability vs what really happened |
| `probability_vs_time.png` | Average probability from far to near the eruption |
| `feature_importance.png` | Which features the model relies on |
| `data_inspection.json` | Sensors, samples, missing data, value ranges |
