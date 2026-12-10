# GunungAI — Volcano Eruption Early-Warning Prototype Spec

Dec 9, 2026 · @George Adriel Kurniawan

## Summary

We are building a web prototype of an AI + IoT early-warning system for Indonesian volcanoes. A trained machine-learning model runs in the browser and turns seismic signals into an eruption probability for the next 24–72 hours. The site then shows what that probability means for each group at risk: residents, coastal communities, aviation, and the PVMBG duty officer.

- **Course:** Intelligent Automation, climate action theme
- **Main case:** Anak Krakatau's 2026 unrest and its 4–6 September paroxysm
- **Scenarios:** Krakatau 2026 (ash + aviation), Krakatau 2018 flank collapse (tsunami), and Merapi 2010 replay (evacuation)
- **Model:** a gradient-boosted classifier trained on real volcano seismic data, exported to ONNX, run client-side with onnxruntime-web
- **Hosting:** static site, GitHub Pages
- **Positioning:** a decision-support layer next to PVMBG's alert levels, not a replacement for them
- **Working name:** GunungAI (placeholder)

## Problem and context

Anak Krakatau's 2026 unrest built up over three months before a 25-hour continuous eruption grounded western Indonesia's air traffic. Its 2018 flank collapse caused a tsunami that killed 426 people. The two events show that the volcano's main hazards are ash and tsunami, not lava reaching villages.

| Date | Event |
| --- | --- |
| Oct 2026 | Level III, 5 km exclusion zone ([databoks](https://databoks.katadata.co.id/en/demographics/statistics/90737fbc7c2ebc4/mount-anak-krakatau-erupted-on-sunday-night-activity-status-at-alert-level)) |
| 4–6 Sep 2026 | Continuous eruption from 23:07 WIB on 4 Sep to 00:04 WIB on 6 Sep ([Metro TV](https://www.metrotvnews.com/read/N0BC1Lm4-anak-krakatau-eruption-declared-over)) |
| Jul 2026 | Activity intensifies, per the head of the Geological Agency ([PBS/AP](https://pbs.org/newshour/world/volcanic-island-in-indonesia-erupts-forcing-the-cancellation-of-hundreds-of-flights)) |
| 10 Jun 2026 | Significant rise in activity after a long quiet period ([Jakarta Post](https://www.thejakartapost.com/indonesia/2026/07/08/mount-anak-krakatau-erupts-sending-ash-plume-100-meters-into-the-sky)) |
| 22 Dec 2018 | Flank collapse causes the Sunda Strait tsunami, 426 deaths ([Wikipedia](https://www.wikipedia.org/wiki/Sunda_Strait_tsunami)) |

### Who was affected in September 2026

- **Aviation:** 1,558 flights delayed or cancelled across eight airports ([Al Jazeera](https://www.aljazeera.com/news/2026/9/6/indonesias-main-airport-suspends-flights-due-to-anak-krakatoa-eruption)), about 170,000 passengers stranded ([ABC/AP](https://abcnews.com/Business/wireStory/volcanic-island-indonesia-erupts-canceling-hundreds-flights-stranding-136239676))
- **Cities under the plume:** ash fell on parts of Jakarta and Lampung ([PBS/AP](https://www.pbs.org/newshour/amp/world/volcanic-island-in-indonesia-erupts-forcing-the-cancellation-of-hundreds-of-flights))
- **People entering the danger zone:** eight people on a boat heading to the island went missing ([EarthSky](https://earthsky.org/?p=557680))
- **Coastal communities (Banten, Lampung):** no tsunami occurred, but ash covered the solar panels of BRIN's sea-level sensor near the volcano and disrupted it ([Antara](https://en.antaranews.com/news/431272/no-tsunami-in-sunda-strait-after-anak-krakatau-eruption-brin))
- **Residents near the crater:** none. No evacuation order was issued because the nearest settlement is more than 10 miles away ([CBS](https://cbsnews.com/news/indonesia-volcano-eruption-flights-airport/))

The gap this project targets: Indonesia's tsunami sirens are built around earthquakes, and a volcanic tsunami can arrive without one ([Jakarta Post op-ed](https://thejakartapost.com/opinion/2026/09/09/anak-krakatau-doesnt-need-an-earthquake-to-kill)).

## Framing and limits

The system cannot stop an eruption. It aims to stop an eruption from turning into a disaster, by buying hours to days of lead time and getting the right warning to the right group.

- **Warning window:** realistic lead time is hours to days, not weeks. The Whakaari (New Zealand) model warned before four of five unseen eruptions, at least four hours ahead in each case ([Dempsey et al. 2020](https://pubmed.ncbi.nlm.nih.gov/32678107/)).
- **Output is a probability:** the model says "X% chance of an eruption in the next 48 hours", never a yes/no. Fewer missed eruptions means more false alarms. One Whakaari model caught six of seven eruptions but issued 14 warning days per year ([Bulletin of Volcanology 2022](https://link.springer.com/article/10.1007/s00445-022-01600-5)).
- **Forecast vs alert level:** PVMBG's Levels I–IV describe the volcano's current state. A forecast is a probability for a future time window ([Dempsey et al. 2020](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7367339/)). The prototype adds the second without replacing the first.
- **Data limits:** every volcano behaves differently, and each one has few eruptions to learn from. The model is trained on real data from another volcano and demonstrated on Indonesian scenarios, and the site says so on screen.
- **What seismic data can't see:** a sudden flank collapse like 2018 may give no usable seismic warning. That scenario shows why the system also needs sea-level sensors.

## Use case and positioning

GunungAI is a proof of concept for a layer PVMBG does not yet run in public: a continuously updated eruption probability with its reasons, connected to hazard-specific warnings for aviation, coastal communities and residents. It supports the duty officer's decision and leaves the official alert level to PVMBG.

### What already exists

- **MAGMA Indonesia:** PVMBG's own web and mobile platform, built in-house since 2015. It publishes volcano activity reports, ash information and recommendations ([NU Online](https://nu.or.id/nasional/cek-gunung-api-dan-kebencanaan-download-aplikasi-magma-indonesia-TXCYW)) and includes an aviation early warning ([OECD OPSI](https://oecd-opsi.org/?p=8533)).
- **Alert levels I–IV:** set by experts from monitoring data, with exclusion radii (2, 3 or 5 km for Anak Krakatau in 2026).
- **ML research, not yet an operational public tool:** PVMBG and ITB researchers tested Random Forest eruption forecasting at Semeru, Lewotobi Laki-laki and Ruang ([EGU26](https://meetingorganizer.copernicus.org/EGU26/EGU26-16967.html)). BPPTKG staff have built neural networks that classify Merapi earthquake types, a task previously done by hand ([JATM 2022](https://garuda.kemdiktisaintek.go.id/documents/detail/3195758)).
- **Tsunami sea-level sensors:** BRIN's IDSL gauges near Anak Krakatau feed BMKG's warning network ([Antara](https://en.antaranews.com/news/431272/no-tsunami-in-sunda-strait-after-anak-krakatau-eruption-brin)).

### Why PVMBG hasn't simply built it

They are building the pieces, as the research above shows. Four things slow an official rollout:

1. **Accountability:** a published probability that turns out wrong costs public trust, so an agency needs years of prospective testing first. Whakaari's model was tested in real time for 18 months ([Bulletin of Volcanology 2022](https://link.springer.com/article/10.1007/s00445-022-01600-5)).
2. **Scarce data per volcano:** each volcano needs its own calibration, and many have few recorded eruptions ([Nature Communications 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11861682/)).
3. **Changing behaviour:** Merapi's seismic patterns shifted around 2010, which degraded static models and forced retraining ([UGM thesis](https://etd.repository.ugm.ac.id/penelitian/detail/270986)).
4. **Split responsibilities:** volcano monitoring (PVMBG), tsunami warning (BMKG), sea-level sensing (BRIN) and aviation (AirNav) sit in different agencies.

### What is different about this prototype

|  | Current public system | GunungAI prototype |
| --- | --- | --- |
| Output | Alert level + daily reports | Hourly probability for the next 24–72 h, plus the level |
| Update speed | Set by expert review | Recomputed on every new data window |
| Explanation | Report text | Shows which signals pushed the probability up |
| Hazards | Volcano first | Ash/aviation, tsunami and evacuation in one view |
| Audience | One public report | Separate views for officers, residents, coast, airlines |
| Sensor health | Not public | Flags dead or ash-covered sensors |

The pitch is "what an integrated system could look like", not "better than PVMBG".

## Simulation scenarios

The site ships three replayable scenarios. Each one shows a different hazard, so each one needs a different response.

| Scenario | Main hazard | Who is warned | What the model does | Lesson |
| --- | --- | --- | --- | --- |
| Anak Krakatau, Jun–Sep 2026 | Ash plume, aviation, air quality | Airports/AirNav, Jakarta & Lampung residents, boats | Probability climbs through July–August and peaks before 4 Sep | Weeks of rising unrest give time to warn airlines and close the sea zone |
| Anak Krakatau flank collapse, Dec 2018 | Volcanic tsunami | Coastal Banten & Lampung | Shows elevated unrest but no clear collapse warning | Seismic AI alone misses it; sea-level IoT sensors trigger the coastal siren |
| Merapi, Sep–Dec 2010 (replay) | Pyroclastic flows on populated slopes | Villages inside the danger radius | Probability climbs through October, ahead of the 26 Oct eruption and the 5 Nov climax | A widening evacuation radius (10, 15, then 20 km) and shelters by zone |

### Scenario behaviour

- **Timeline scrubber** from the start of unrest to the eruption, at 1× to 1000× speed
- **Seismic panel:** RSAM, DSAR and event counts plotted live
- **Probability gauge** with the PVMBG-style level beside it
- **Map** shows exclusion radii, ash drift (wind-direction slider), affected airports, tsunami coastline, or evacuation routes, depending on the scenario
- **Alert feed** shows the messages each audience would receive, timestamped
- **"Data used" note:** every scenario labels what is real (dates, MAGMA counts, sea-level event) and what is simulated

### Merapi 2010 real events used in the replay

Merapi's 2010 eruption was its largest since 1872 and killed 386 people ([Wikipedia](https://en.wikipedia.org/wiki/2010_eruptions_of_Mount_Merapi)). Widening the evacuation zone from 15 to 20 km saved an estimated 10,000–20,000 lives ([USGS VDAP](https://volcanoes.usgs.gov/vdap/merapi.html)), which makes it the evacuation success story for the site.

| Date (2010) | Event | Source |
| --- | --- | --- |
| 3 Dec | Alert lowered from Level IV to III | [Wikipedia](https://en.wikipedia.org/wiki/2010_eruptions_of_Mount_Merapi) |
| 5 Nov, early morning | Evacuation zone extended to 20 km; climactic eruption | [USGS HVO](https://usgs.gov/observatories/hvo/news/volcano-watch-thousands-saved-accurate-eruption-forecasts-mount-merapi) |
| 3 Nov | Evacuation zone extended to 15 km | [USGS HVO](https://usgs.gov/observatories/hvo/news/volcano-watch-thousands-saved-accurate-eruption-forecasts-mount-merapi) |
| 26 Oct, 17:02 | First explosive eruption | [USGS](https://www.usgs.gov/center-news/thousands-saved-accurate-eruption-forecasts-mount-merapi-indonesia) |
| 25 Oct, 06:00 WIB | Siaga → Awas (Level IV); about 40,000 people evacuated within 10 km | [ESDM](https://esdm.go.id/id/media-center/arsip-berita/status-g-merapi-ditingkatkan-menjadi-awas), [USGS](https://www.usgs.gov/center-news/thousands-saved-accurate-eruption-forecasts-mount-merapi-indonesia) |
| 24 Oct | Summit deformation reaches 42 cm (10.5 cm on 21 Oct) | [UGM](https://ugm.ac.id/?p=37488) |
| 21 Oct | Waspada → Siaga (Level III) | [ESDM](https://esdm.go.id/id/media-center/arsip-berita/status-g-merapi-ditingkatkan-menjadi-awas) |
| 20 Sep | Normal → Waspada (Level II) | [ESDM](https://esdm.go.id/id/media-center/arsip-berita/status-g-merapi-ditingkatkan-menjadi-awas) |
| Early Sep | Seismicity starts to rise | [Wikipedia](https://en.wikipedia.org/wiki/2010_eruptions_of_Mount_Merapi) |

The dates, levels, radii and deformation values are real. The seismic feature stream is still built from INGV vectors re-timed to this calendar, and the site labels it that way. Stretch: digitise the published RSAM and SO2 curves for October–November 2010 ([Cambridge chapter](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/18407D25F30423FEE47A7BD818A47469/9781316276273c9_p263-266_CBO.pdf/forecasting-the-november-2010-eruption-of-merapi-indonesia.pdf)) and show them as a real-data overlay.

### Simulation clock

Each scenario is an hourly timeline file. A playback clock walks through it, and every tick feeds the next row to the ONNX model and redraws the page.

- **Speed presets:** 1 s = 1 day (whole build-up, Krakatau's \~90 days in \~90 s), 1 s = 1 hour (the final days), 1 s = 10 min (the last hours). Play, pause and drag on the scrubber.
- **Auto-slow:** playback slows down near level changes and eruptions, then pauses on a key event with a short card ("25 Oct 06:00 — Merapi raised to AWAS").
- **Smooth motion:** values are interpolated between rows at 60 fps, and a scrolling seismograph "drum" draws a synthetic trace whose amplitude follows RSAM, so the screen looks live, not jumpy.
- **Trend indicators:** an arrow and % change over the last 24 h on each signal, a 7-day moving average, threshold-crossing markers, and an "X days in unrest" counter.
- **Signal sparklines per sensor:** RSAM, DSAR, event counts, plus deformation (Merapi), sea level (2018) and plume height (Krakatau 2026).
- **Two lanes under the charts:** the model's warning periods and the official PVMBG level periods, on the same time axis. The gap between them is the headline number: how many hours or days earlier the AI would have flagged it, or that it missed it (2018).

## Data plan

The model trains on a real, labelled public seismic dataset. The scenarios are then built out of real feature vectors from that same dataset, so the model in the browser only sees the kind of input it was trained on.

| Source | What it gives | Use | Access |
| --- | --- | --- | --- |
| [Kaggle INGV Volcanic Eruption Prediction](https://www.kaggle.com/c/predict-volcanic-eruptions-ingv-oe) | 4,231 ten-minute seismic segments, each labelled with time to eruption ([write-up](https://towardsdatascience.com/predicting-volcanic-eruption-with-tsfresh-lightgbm-8fa119774458/)) | Training + test set for the model | Kaggle account, accept the competition rules |
| MAGMA Indonesia daily reports for Anak Krakatau, Jun–Oct 2026 | Daily counts of eruption quakes, tremor and hybrid events, plus status level | Real Indonesian timeline shown next to the replay | Public reports; copy into a CSV by hand or with a polite script |
| Simulated streams | Wind direction, sea level, sensor health, Merapi geography | Map layers and the parts no dataset covers | Generated in code, labelled "simulated" |
| Stretch: GeoNet continuous seismic, Whakaari | Years of real tremor across several known eruptions | A second model in the true real-time RSAM/DSAR style | Public data service; needs ObsPy and disk space |

### How the replay stays honest

1. Compute the feature vector for every INGV training segment.
2. Group the segments into buckets by time to eruption, from far to imminent.
3. For each scenario, map its calendar onto the buckets: the far-from-eruption buckets fill June, the imminent ones fill the days before 4 September.
4. Stitch the vectors into an hourly timeline JSON. The browser model then scores real Etna-type signals re-timed to the Krakatau calendar.
5. For the 2018 collapse, keep the signal at moderate unrest, then trigger a simulated sea-level anomaly. The seismic model stays below its alert threshold, which is the whole point of that scenario.

Open question: check the INGV data page for the sampling rate, the number of sensors and the time-to-eruption units before writing the feature code.

## AI model

The model is a LightGBM classifier built on about 30 interpretable seismic features. It outputs the probability that a segment comes from the "eruption imminent" window, and it runs in the browser as a small ONNX file.

### Features (per segment, aggregated across sensors by median and max)

- **RSAM:** mean absolute amplitude in the 2–5 Hz band, the classic eruption-forecasting signal ([Ardid et al. 2022](https://link.springer.com/10.1038/s41467-022-29681-y))
- **MF and HF:** amplitudes in the 4–8 Hz and 8–16 Hz bands
- **DSAR:** MF / HF, linked to sealing and pressurisation before eruptions (same source)
- **Shape statistics:** standard deviation, kurtosis, peak amplitude, zero-crossing rate, spectral centroid
- **Data quality:** share of missing or flat sensors, which also feeds the sensor-health panel

These are the same features the PVMBG/ITB Random Forest study used, so the explanation slide can cite local work ([EGU26](https://meetingorganizer.copernicus.org/EGU26/EGU26-16967.html)).

### Target and training

1. **Label:** imminent = the closest 20% of segments by time to eruption, everything else = not imminent. A regression head on time to eruption is an optional second model.
2. **Split:** 80/20 hold-out plus 5-fold cross-validation. Segments may share an eruption, so the report flags possible leakage.
3. **Model:** LightGBM, about 200 shallow trees, class weights for the imbalance. Random Forest is the baseline to beat.
4. **Calibration:** isotonic calibration, so 70% means roughly 70%.
5. **Threshold:** pick the operating point on the precision-recall curve; the site's slider moves along the same curve.

### Evaluation shown on the site

- ROC-AUC and PR-AUC on the hold-out set
- Confusion matrix at the chosen threshold
- Recall (eruptions caught) vs false-alarm rate as the slider moves
- Reliability curve (predicted vs actual frequency)
- Feature importance, plus a one-paragraph plain-language reading of it

### Export and browser inference

- Export with `onnxmltools` (`zipmap=False`), and write `features.json` with feature order, units and normal ranges.
- The browser loads `model.onnx` with onnxruntime-web (WASM). Scenarios ship precomputed feature timelines, so no signal processing runs in the browser.
- **Live explanation:** for the current hour, re-run the model with each feature set to its normal median (about 30 tiny inferences) and show the features that moved the probability most.
- **What-if mode:** sliders for RSAM, DSAR and event rate feed the model directly, so lecturers can poke it live.

## IoT system architecture

Field sensors send readings through a resilient gateway to one forecasting model, and a PVMBG officer confirms the warnings. The one exception is the tsunami path, which fires the coastal sirens automatically.

&#91;embedded content: GunungAI system architecture · sensors to warnings\]

A volcanic tsunami can reach the coast within minutes, so a sea-level spike skips the human step. Each node reports its own health, so an ash-covered solar panel, as happened to BRIN's gauge in September 2026, shows up as a failing node instead of going silent. The prototype simulates this whole chain; no hardware is built.

## Website

The site is a single-page app with one main screen, the Simulator. Four supporting pages explain the model, the system and the limits. Every page works in Bahasa Indonesia and English.

### Pages

| Page | Purpose | Key elements |
| --- | --- | --- |
| Home | Hook in 10 seconds | September 2026 story in three numbers, "Start simulation" button, three scenario cards |
| Simulator | The core demo | Scenario picker, timeline scrubber, map, seismic charts, probability gauge, alert feed, role switch |
| Model Lab | Show the model is real | Metrics, confusion matrix, threshold slider, what-if sliders, feature explanation, "how we trained it" |
| System | The IoT side | Architecture diagram, sensor map, sensor-health demo (ash covers a solar panel, the node goes amber, a backup takes over) |
| About | Honesty and credits | What is real vs simulated, limitations, sources, team |

### Simulator layout

- **Top bar:** scenario, role switch (PVMBG officer / resident / coastal / aviation), language, speed
- **Left, about 60%:** map with the volcano, exclusion rings, ash plume, airports, coastline or evacuation routes
- **Right:** probability gauge + level badge, "why" panel (top 3 features), live RSAM/DSAR charts
- **Bottom:** timeline scrubber with eruption markers, and an alert feed of messages sent so far

### Role views

- **PVMBG officer:** raw signals, probability, explanation, sensor health, a "raise level" button that stays a human decision
- **Resident (Merapi scenario):** zone lookup (tap a village), what to do now, route to the nearest shelter, mock WhatsApp alert
- **Coastal (2018 scenario):** sea-level gauge, siren status, move-inland instruction
- **Aviation (2026 scenario):** ash plume height, aviation colour code, affected airports turning red

### Visual and UX rules

- Level colours follow PVMBG: Normal (green), Waspada (yellow), Siaga (orange), Awas (red), always paired with the word and an icon, never colour alone
- Dark theme by default, readable in a projector-lit classroom
- Every number shows its source or a "simulated" tag
- Works on a phone for the resident view, 1280 px+ for the officer view
- Guided-tour mode: a 90-second scripted walkthrough for the presentation, so the demo can't go wrong live

## Tech stack and repo

The core is a static site: Python trains the model offline, and React serves it with ONNX in the browser from GitHub Pages. A small backend is an optional stretch, only for live data and real alerts.

| Layer | Choice | Why |
| --- | --- | --- |
| Training | Python, numpy, scipy, pandas, LightGBM, scikit-learn | Standard, fast on a laptop |
| Export | onnxmltools + onnxruntime (Python) | Converts LightGBM to ONNX; check Python vs ONNX predictions match |
| Front end | Vite + React + TypeScript, Tailwind | Fast builds, static output |
| Inference | onnxruntime-web (WASM) | The model runs on the visitor's device, no server |
| Map | MapLibre GL + a free OpenStreetMap-based tile source with no API key | No billing, works on Pages |
| Charts | Recharts (or uPlot if hourly timelines get heavy) | Simple, React-native |
| State / i18n | Zustand, i18next | Small; Bahasa + English |
| Hosting | GitHub Pages via a GitHub Actions workflow | Free, static |
| Stretch backend | FastAPI or a serverless function (Cloudflare Workers / Vercel) | Only for live MAGMA fetch and a real Telegram alert demo |

### GitHub Pages gotchas

- Set Vite `base` to `/<repo-name>/` and use a hash router, so refreshing a page doesn't 404.
- Copy the onnxruntime-web `.wasm` files into `public/` and point `ort.env.wasm.wasmPaths` at them.
- Keep `model.onnx` under a few MB and the scenario JSONs compressed; check the total site size.

### Repo layout

```
gunungai/
  ml/
    data/            # Kaggle INGV files (gitignored)
    features.py      # band-pass, RSAM, DSAR, stats per segment
    train.py         # LightGBM + calibration + metrics report
    export_onnx.py   # model.onnx + features.json + parity check
    build_scenarios.py  # stitch real feature vectors into scenario timelines
    magma_krakatau_2026.csv
  web/
    public/model/    # model.onnx, features.json, metrics.json
    public/scenarios/  # krakatau-2026.json, krakatau-2018.json, merapi.json
    src/pages/       # Home, Simulator, ModelLab, System, About
    src/lib/         # onnx inference, explanation, scenario player
    src/i18n/        # id.json, en.json
  .github/workflows/deploy.yml
  README.md
```

## Build plan

The plan fits in about 10 working days. The model comes first because it is the riskiest part; the site is built around whatever it really achieves.

1. **Days 1–2, data + features:** download Kaggle INGV, inspect sampling rate and units, write `features.py`, save one features table.
2. **Days 3–4, model:** Random Forest baseline, then LightGBM, calibration, metrics report, ONNX export with a parity check. **Checkpoint:** if PR-AUC is barely above chance, switch to the regression framing or simplify features before going further.
3. **Day 5, scenarios:** `build_scenarios.py` for the three timelines, plus the MAGMA Krakatau 2026 CSV.
4. **Days 6–7, site skeleton:** Vite app, routing, i18n, ONNX loading, scenario player, gauge and charts on the Simulator page.
5. **Day 8, map + role views:** MapLibre layers per scenario, alert feed, the four role views.
6. **Day 9, Model Lab + System pages:** threshold slider, what-if, explanation, IoT diagram, sensor-health demo.
7. **Day 10, polish + deploy:** guided tour, About page, GitHub Pages deploy, test on a phone and a projector.
8. **Buffer (stretch):** live MAGMA fetch, Telegram alert, Whakaari second model.

The group splits naturally: one person on slides and the report (problem, framing, positioning), one on the MAGMA CSV and Bahasa copy, and George on the model and site.

## Claude Code kickoff

Start Claude Code in an empty folder, export this doc as Markdown into it as `SPEC.md`, then paste the prompt below. It builds the ML half first and stops at the model checkpoint.

```
Read SPEC.md fully. It is the spec for GunungAI, a volcano eruption early-warning prototype for a university Intelligent Automation project.

Phase 1 only (ML), in ml/:
1. Set up a Python venv and requirements.txt (numpy, scipy, pandas, lightgbm, scikit-learn, onnxmltools, onnxruntime, matplotlib, tqdm).
2. I will place the Kaggle INGV 'predict-volcanic-eruptions-ingv-oe' files in ml/data/. Inspect them first: report the number of sensors, sampling rate, segment length, missing data and the units/range of time_to_eruption. Do not assume these.
3. Write features.py: per segment and sensor compute RSAM (2-5 Hz mean abs), MF (4-8 Hz), HF (8-16 Hz), DSAR = MF/HF, std, kurtosis, peak, zero-crossing rate, spectral centroid; aggregate across sensors with median and max; add missing-sensor fraction. Cache to a parquet file.
4. Write train.py: label imminent = closest 20% by time_to_eruption. Random Forest baseline, then LightGBM with class weights. 80/20 hold-out + 5-fold CV. Isotonic calibration. Save metrics.json (ROC-AUC, PR-AUC, confusion matrix at a chosen threshold, PR curve points, reliability curve, feature importance) and plots.
5. Write export_onnx.py: export to web/public/model/model.onnx with zipmap=False, write features.json (order, units, median, p5, p95 per feature), and verify ONNX vs Python predictions match to 1e-4.
6. Stop and show me the metrics in plain language, including honest weaknesses, before any web work.

Keep code simple and commented; I need to explain every step in a presentation.
```

After the checkpoint, Phase 2 is `build_scenarios.py`, and Phase 3 is the web app, built page by page in the order of the build plan.

## Sources

- [Dempsey et al. 2020, Whakaari real-time forecasting (Nature Communications)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7367339/)
- [Ardid et al. 2022, transferable seismic precursors (Nature Communications)](https://link.springer.com/10.1038/s41467-022-29681-y)
- [Whakaari forecast models and warning trade-off (Bulletin of Volcanology 2022)](https://link.springer.com/article/10.1007/s00445-022-01600-5)
- [Transfer learning for data-scarce volcanoes (Nature Communications 2025)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11861682/)
- [Random Forest forecasting at Semeru, Lewotobi and Ruang (EGU26)](https://meetingorganizer.copernicus.org/EGU26/EGU26-16967.html)
- [Universal ML eruption forecasting (Frontiers in Earth Science 2024)](https://frontiersin.org/articles/10.3389/feart.2024.1342468/full)
- [Merapi A/B earthquake classification with neural networks (JATM 2022)](https://garuda.kemdiktisaintek.go.id/documents/detail/3195758)
- [Merapi adaptive Random Forest and concept drift (UGM)](https://etd.repository.ugm.ac.id/penelitian/detail/270986)
- [Kaggle INGV Volcanic Eruption Prediction](https://www.kaggle.com/c/predict-volcanic-eruptions-ingv-oe)
- [MAGMA Indonesia overview (NU Online)](https://nu.or.id/nasional/cek-gunung-api-dan-kebencanaan-download-aplikasi-magma-indonesia-TXCYW) and [OECD OPSI](https://oecd-opsi.org/?p=8533)
- [2018 Sunda Strait tsunami](https://www.wikipedia.org/wiki/Sunda_Strait_tsunami)
- [Anak Krakatau emergency tsunami warning system (Science of Tsunami Hazards 2019)](https://doaj.org/article/7776a3bb145140fdb10ade3611abd5af)
- [BRIN: no tsunami after the 2026 eruption (Antara)](https://en.antaranews.com/news/431272/no-tsunami-in-sunda-strait-after-anak-krakatau-eruption-brin)
- ["Anak Krakatau doesn't need an earthquake to kill" (Jakarta Post)](https://thejakartapost.com/opinion/2026/09/09/anak-krakatau-doesnt-need-an-earthquake-to-kill)
- [September 2026 flight disruption (Al Jazeera)](https://www.aljazeera.com/news/2026/9/6/indonesias-main-airport-suspends-flights-due-to-anak-krakatoa-eruption)
- [Eruption declared over after 25 hours (Metro TV)](https://www.metrotvnews.com/read/N0BC1Lm4-anak-krakatau-eruption-declared-over)
- [NASA Earth Observatory: Anak Krakatau rumbles again](https://science.nasa.gov/earth/earth-observatory/anak-krakatau-rumbles-again/)
