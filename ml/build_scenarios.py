"""
build_scenarios.py - Phase 2: turn real recordings into three replayable scenarios.

The idea (SPEC.md, "How the replay stays honest"):
  * We have no Indonesian seismic recordings. We do have real INGV recordings,
    each labelled with its time to eruption.
  * For every hour of a scenario we work out "how far from the eruption is
    this hour?", convert that to an INGV time_to_eruption, and pick a REAL
    recording with about that time_to_eruption.
  * We only pick from the 887 hold-out recordings, which the model never saw
    during training. So the replay shows how the model behaves on new data.
  * The browser then runs model.onnx on those features, hour by hour.

Time mapping (the one big assumption, stated on screen):
  build-up  start -> eruption onset is stretched linearly onto the INGV range
            49.0M -> 0 (far -> imminent). So the model's warning starts in the
            last ~18% of each build-up. That lead time comes from this mapping,
            NOT from a measurement on the real Indonesian volcano.
  eruption  closest-to-eruption recordings
  decline   back from imminent to far, linearly
  steady    (2018 only) recordings from a fixed "moderate unrest" band

Everything else (dates, levels, radii, deformation values, tsunami times) is
real and carries its source; anything simulated is marked "simulated".

Usage:  python build_scenarios.py   ->  ../web/public/scenarios/*.json
"""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from data_io import FEATURES_FILE
from features import feature_columns

ML_DIR = Path(__file__).resolve().parent
OUT_DIR = ML_DIR.parent / "web" / "public" / "scenarios"
WIB = timezone(timedelta(hours=7))          # Western Indonesia Time, UTC+7
SEED = 42
K_NEAREST = 15        # pick randomly among the 15 recordings closest to the target
WARNING_HOURS = 12    # AI warning = trailing 12-hour mean probability >= threshold
SUSTAINED_HOURS = 24  # a warning "counts" once it stays on for 24 hours


def wib(text):
    """'2026-09-04 23:07' -> timezone-aware datetime in WIB."""
    return datetime.strptime(text, "%Y-%m-%d %H:%M").replace(tzinfo=WIB)


# --------------------------------------------------------------------------
# Sources (all real-world facts below point to one of these)
# --------------------------------------------------------------------------
SRC = {
    "jakpost_jun": "https://www.thejakartapost.com/indonesia/2026/07/08/mount-anak-krakatau-erupts-sending-ash-plume-100-meters-into-the-sky",
    "metro_siaga": "https://www.metrotvnews.com/read/NxGCP9y3-gunung-anak-krakatau-naik-level-iii-siaga-warga-dilarang-mendekat",
    "metro_over": "https://www.metrotvnews.com/read/N0BC1Lm4-anak-krakatau-eruption-declared-over",
    "aljazeera": "https://www.aljazeera.com/news/2026/9/6/indonesias-main-airport-suspends-flights-due-to-anak-krakatoa-eruption",
    "antara_brin": "https://en.antaranews.com/news/431272/no-tsunami-in-sunda-strait-after-anak-krakatau-eruption-brin",
    "katadata_down": "https://katadata.co.id/berita/nasional/6ab1fdb45a30b/status-aktivitas-anak-krakatau-turun-dari-siaga-menjadi-waspada",
    "wiki_2018": "https://en.wikipedia.org/wiki/2018_Sunda_Strait_tsunami",
    "wiki_merapi": "https://en.wikipedia.org/wiki/2010_eruptions_of_Mount_Merapi",
    "esdm_merapi": "https://esdm.go.id/id/media-center/arsip-berita/status-g-merapi-ditingkatkan-menjadi-awas",
    "usgs_merapi": "https://www.usgs.gov/center-news/thousands-saved-accurate-eruption-forecasts-mount-merapi-indonesia",
    "hvo_merapi": "https://usgs.gov/observatories/hvo/news/volcano-watch-thousands-saved-accurate-eruption-forecasts-mount-merapi",
    "ugm_merapi": "https://ugm.ac.id/?p=37488",
    "gulfnews": "https://gulfnews.com/world/asia/list-of-8-airports-shut-international-flights-hit-by-anak-krakatau-eruption-1500-flights-grounded-170k-passengers-stranded-1.500665370",
}


def event(time, kind, title, source=None, real=True, time_known=True,
          level=None, radius_km=None, pause=False, note=None):
    """One timestamped event. level / radius_km set the official lanes.
    pause=True: the player slows down and shows a card here."""
    return {"time": time, "type": kind, "title": title, "real": real,
            "time_known": time_known, "source": SRC.get(source, source),
            "level": level, "radius_km": radius_km, "pause": pause, "note": note}


# --------------------------------------------------------------------------
# The three scenarios
# --------------------------------------------------------------------------
SCENARIOS = [
    {
        "id": "krakatau-2026",
        "title": "Anak Krakatau, Jun-Sep 2026",
        "hazard": "Ash plume and aviation",
        "volcano": {"name": "Anak Krakatau", "lat": -6.102, "lon": 105.423},
        "start": "2026-06-10 00:00", "end": "2026-09-23 00:00",
        "initial_level": 2, "initial_radius_km": None,
        "phases": [("build_up", "2026-06-10 00:00", "2026-09-04 23:07"),
                   ("eruption", "2026-09-04 23:07", "2026-09-06 00:04"),
                   ("decline", "2026-09-06 00:04", "2026-09-23 00:00")],
        "onset": "2026-09-04 23:07",
        "events": [
            event("2026-06-10 00:00", "note", "Significant rise in activity after a long quiet period",
                  "jakpost_jun", time_known=False, pause=True),
            event("2026-07-03 00:00", "level", "Raised from Level II (Waspada) to Level III (Siaga); "
                  "stay 5 km from the active crater", "metro_siaga", time_known=False,
                  level=3, radius_km=5, pause=True, note="Article dated 3 Jul 2026; clock time not stated"),
            event("2026-07-08 00:00", "eruption", "Eruption sends an ash plume 100 m into the sky",
                  "jakpost_jun", time_known=False),
            event("2026-09-04 23:07", "eruption", "Continuous eruption begins", "metro_over", pause=True),
            event("2026-09-05 12:00", "aviation", "1,558 flights delayed or cancelled across eight airports",
                  "aljazeera", time_known=False, pause=True, note="Placed mid-eruption; exact time not stated"),
            event("2026-09-05 18:00", "sensor", "Ash covers the solar panels of BRIN's sea-level sensor; "
                  "the sensor is disrupted", "antara_brin", time_known=False, pause=True,
                  note="Reported during the eruption; exact time not stated"),
            event("2026-09-06 00:04", "eruption_end", "Eruption declared over after 25 hours", "metro_over"),
            event("2026-09-21 18:30", "level", "Lowered from Level III (Siaga) to Level II (Waspada)",
                  "katadata_down", level=2),
        ],
    },
    {
        "id": "krakatau-2018",
        "title": "Anak Krakatau flank collapse, Dec 2018",
        "hazard": "Volcanic tsunami",
        "volcano": {"name": "Anak Krakatau", "lat": -6.102, "lon": 105.423},
        "start": "2018-12-08 00:00", "end": "2018-12-23 06:00",
        "initial_level": 2, "initial_radius_km": 2,
        "initial_note": "Wikipedia: Level 2 with a 2 km zone on 22 Dec; the level earlier in "
                        "December is not stated there and is shown as Level 2",
        # Seismic: steady moderate unrest, no build-up towards the collapse.
        "phases": [("steady", "2018-12-08 00:00", "2018-12-23 06:00")],
        "steady_band": (0.35, 0.60),  # closeness band: 35-60% of the way to eruption
        "onset": "2018-12-22 21:03",
        "events": [
            event("2018-12-22 21:03", "collapse", "Anak Krakatau erupts; its south-western flank "
                  "collapses into the sea", "wiki_2018", pause=True),
            event("2018-12-22 21:08", "sea_level", "Near-volcano sea-level sensor detects the wave",
                  real=False, pause=True, note="Simulated IoT sensor (none was operating then)"),
            event("2018-12-22 21:09", "siren", "Automatic coastal siren: move inland now",
                  real=False, pause=True, note="Simulated: the sea-level path skips the human step"),
            event("2018-12-22 21:27", "tsunami", "BMKG detects the tsunami on the western coast of Banten",
                  "wiki_2018", pause=True),
            event("2018-12-22 21:30", "tsunami", "Waves hit beaches in Lampung and Banten; "
                  "426 people die", "wiki_2018", pause=True),
        ],
    },
    {
        "id": "merapi-2010",
        "title": "Merapi, Sep-Dec 2010 (replay)",
        "hazard": "Pyroclastic flows and evacuation",
        "volcano": {"name": "Merapi", "lat": -7.540, "lon": 110.446},
        "start": "2010-09-01 00:00", "end": "2010-12-04 00:00",
        "initial_level": 1, "initial_radius_km": None,
        "phases": [("build_up", "2010-09-01 00:00", "2010-10-26 17:02"),
                   # 26 Oct - 5 Nov: repeated eruptions up to the climax (simplified as one phase)
                   ("eruption", "2010-10-26 17:02", "2010-11-06 00:00"),
                   ("decline", "2010-11-06 00:00", "2010-12-04 00:00")],
        "onset": "2010-10-26 17:02",
        "events": [
            event("2010-09-01 00:00", "note", "Seismicity starts to rise (early September)",
                  "wiki_merapi", time_known=False),
            event("2010-09-20 00:00", "level", "Normal -> Waspada (Level II)", "esdm_merapi",
                  time_known=False, level=2, pause=True),
            event("2010-10-21 00:00", "level", "Waspada -> Siaga (Level III); summit deformation 10.5 cm",
                  "esdm_merapi", time_known=False, level=3, pause=True),
            event("2010-10-24 00:00", "deformation", "Summit deformation reaches 42 cm", "ugm_merapi",
                  time_known=False),
            event("2010-10-25 06:00", "level", "Siaga -> Awas (Level IV); about 40,000 people "
                  "evacuated within 10 km", "esdm_merapi", level=4, radius_km=10, pause=True),
            event("2010-10-26 17:02", "eruption", "First explosive eruption", "usgs_merapi", pause=True),
            event("2010-11-03 00:00", "evacuation", "Evacuation zone extended to 15 km", "hvo_merapi",
                  time_known=False, radius_km=15, pause=True),
            event("2010-11-05 00:00", "evacuation", "Evacuation zone extended to 20 km; climactic eruption. "
                  "Widening the zone saved an estimated 10,000-20,000 lives", "hvo_merapi",
                  time_known=False, radius_km=20, pause=True, note="'Early morning'; clock time not stated"),
            event("2010-12-03 00:00", "level", "Awas lowered to Siaga (Level III)", "wiki_merapi",
                  time_known=False, level=3),
        ],
    },
]


# --------------------------------------------------------------------------
# Building blocks
# --------------------------------------------------------------------------
def hour_grid(start, end):
    t0, t1 = wib(start), wib(end)
    return [t0 + timedelta(hours=h) for h in range(int((t1 - t0).total_seconds() // 3600))]


def target_tte(t, scenario, tte_max, rng, closeness_to_tte):
    """How far from an eruption should this hour 'look', in INGV units?"""
    for kind, a, b in scenario["phases"]:
        a, b = wib(a), wib(b)
        if not a <= t < b:
            continue
        share = (t - a) / (b - a)                   # 0 at phase start, 1 at phase end
        if kind == "build_up":
            return (1 - share) * tte_max            # far -> imminent
        if kind == "eruption":
            return 0.0                              # closest recordings
        if kind == "decline":
            return share * tte_max                  # imminent -> far
        if kind == "steady":
            lo, hi = scenario["steady_band"]
            return closeness_to_tte(rng.uniform(lo, hi))
    return tte_max


def official_lanes(hours, scenario):
    """Official level and exclusion radius in force at each hour (last change wins)."""
    level, radius = scenario["initial_level"], scenario["initial_radius_km"]
    changes = sorted((wib(e["time"]), e) for e in scenario["events"])
    levels, radii, i = [], [], 0
    for t in hours:
        while i < len(changes) and changes[i][0] <= t:
            e = changes[i][1]
            level = e["level"] if e["level"] is not None else level
            radius = e["radius_km"] if e["radius_km"] is not None else radius
            i += 1
        levels.append(level)
        radii.append(radius)
    return levels, radii


def periods(flags):
    """[True, True, False, True] -> [[0, 2], [3, 4]] (start inclusive, end exclusive)."""
    out, start = [], None
    for i, f in enumerate(list(flags) + [False]):
        if f and start is None:
            start = i
        if not f and start is not None:
            out.append([start, i])
            start = None
    return out


def sig(x, digits=5):
    """Round to 5 significant digits to keep the JSON small."""
    return float(f"{x:.{digits}g}")


# ------------------------------------------------------- simulated streams --
def sea_level_streams(hours, rng):
    """2018 only, simulated: tide (two main tidal waves) hourly, plus a
    1-minute series around the collapse with the tsunami at the near-volcano
    gauge from 21:08 (simulated) and the coast arrival at 21:27 (real, BMKG)."""
    def tide(t):
        h = (t - wib("2018-12-01 00:00")).total_seconds() / 3600
        return 0.40 * np.sin(2 * np.pi * h / 12.42) + 0.15 * np.sin(2 * np.pi * h / 12.0)

    hourly = [round(float(tide(t)), 3) for t in hours]
    t0 = wib("2018-12-22 20:30")
    detail = []
    for m in range(180):                                   # 20:30 -> 23:30, every minute
        t = t0 + timedelta(minutes=m)
        level = tide(t) + rng.normal(0, 0.02)
        since = (t - wib("2018-12-22 21:08")).total_seconds() / 60
        if since >= 0:                                     # decaying wave train, ~12 min period
            level += 1.6 * np.exp(-since / 40) * np.sin(2 * np.pi * since / 12)
        detail.append(round(float(level), 3))
    return hourly, {"start": "2018-12-22T20:30:00+07:00", "step_minutes": 1, "values_m": detail,
                    "siren_threshold_m": 0.5, "real": False}


def deformation_stream(hours):
    """Merapi only: summit deformation in cm. 10.5 cm on 21 Oct and 42 cm on
    24 Oct are real (UGM). 0 cm on 1 Sep is an assumption; values in between
    are interpolated; after the 26 Oct eruption no values (unknown)."""
    pts = [(wib("2010-09-01 00:00"), 0.0), (wib("2010-10-21 00:00"), 10.5),
           (wib("2010-10-24 00:00"), 42.0), (wib("2010-10-26 17:00"), 42.0)]
    xs = [p[0].timestamp() for p in pts]
    ys = [p[1] for p in pts]
    return [round(float(np.interp(t.timestamp(), xs, ys)), 2) if t <= pts[-1][0] else None
            for t in hours]


def plume_stream(hours, rng):
    """Krakatau 2026 only. Real: the 100 m plume on 8 Jul, and a peak of about
    15 km (50,000 ft) during the 4-6 Sep eruption (Gulf News/AFP). Simulated:
    the hour-by-hour shape of the 4-6 Sep plume - it rises after the 23:07
    onset, stays around 13-15 km through 5 Sep, and falls back before the
    eruption is declared over at 00:04 on 6 Sep."""
    start = wib("2026-09-04 23:00")
    # Envelope: (hours after 4 Sep 23:00, plume height in m), linear in between.
    env_h, env_m = [0, 6, 19, 24], [3500, 14000, 13500, 3000]
    out = []
    for t in hours:
        if wib("2026-07-08 00:00") <= t < wib("2026-07-08 03:00"):
            out.append(100)
        elif start <= t < wib("2026-09-06 00:00"):
            h = (t - start).total_seconds() / 3600
            m = np.interp(h, env_h, env_m) * (1 + rng.normal(0, 0.06))
            out.append(int(round(min(m, 15500) / 100) * 100))
        else:
            out.append(0)
    return out


# --------------------------------------------------------------------------
def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    cols = feature_columns()
    meta = json.loads((ML_DIR / "artifacts" / "train_meta.json").read_text())
    model = joblib.load(ML_DIR / "artifacts" / "model.joblib")
    threshold = meta["threshold"]

    # Only the hold-out recordings, sorted from far to near the eruption.
    table = pd.read_parquet(FEATURES_FILE)
    tte_max = float(table["time_to_eruption"].max())
    holdout = table[table["segment_id"].isin(meta["test_segment_ids"])]
    holdout = holdout.sort_values("time_to_eruption", ascending=False).reset_index(drop=True)
    tte_sorted = holdout["time_to_eruption"].to_numpy()[::-1]      # ascending, for searchsorted
    X_hold = holdout[cols].fillna({c: s["median"] for c, s in meta["normal_stats"].items()})
    X_hold = X_hold.to_numpy(dtype=np.float64)
    n = len(holdout)

    def closeness_to_tte(c):
        """closeness 0 = farthest recording, 1 = closest (by rank in the hold-out)."""
        return float(np.quantile(holdout["time_to_eruption"], 1 - c))

    def pick(target, rng):
        """Index (in holdout) of a random recording among the K closest in time_to_eruption."""
        pos = np.searchsorted(tte_sorted, target)
        lo = int(np.clip(pos - K_NEAREST // 2, 0, n - K_NEAREST))
        asc_index = rng.integers(lo, lo + K_NEAREST)
        return n - 1 - asc_index                                     # back to the far->near order

    for sc in SCENARIOS:
        rng = np.random.default_rng(SEED)
        hours = hour_grid(sc["start"], sc["end"])
        picks = [pick(target_tte(t, sc, tte_max, rng, closeness_to_tte), rng) for t in hours]

        # Features rounded for the JSON; the expected probability is computed on
        # the SAME rounded numbers, so the browser can check itself against it.
        rows = [[sig(v) for v in X_hold[i]] for i in picks]
        p = model.predict_proba(np.array(rows, dtype=np.float32))[:, 1]
        smooth = pd.Series(p).rolling(WARNING_HOURS, min_periods=1).mean().to_numpy()
        warning = smooth >= threshold
        levels, radii = official_lanes(hours, sc)

        # Headline numbers: when does the AI warning stick, vs the official level?
        onset_i = next(i for i, t in enumerate(hours) if t >= wib(sc["onset"]))
        sustained = next((i for i in range(len(hours) - SUSTAINED_HOURS + 1)
                          if warning[i:i + SUSTAINED_HOURS].all()), None)
        siaga = next((i for i, lv in enumerate(levels) if lv >= 3), None)
        def to_time(i):
            return None if i is None else hours[i].isoformat()
        summary = {
            "warning_rule": f"trailing {WARNING_HOURS}-hour mean probability >= {threshold:.3f}",
            "first_sustained_warning": to_time(sustained),
            "first_official_siaga_or_higher": to_time(siaga),
            "hours_warning_before_onset": None if sustained is None or sustained > onset_i
                                          else onset_i - sustained,
            "hours_ai_ahead_of_official_siaga": None if sustained is None or siaga is None
                                                else siaga - sustained,
            "warning_hours_before_onset": int(warning[:onset_i].sum()),
            "max_smoothed_probability_before_onset": round(float(smooth[:onset_i].max()), 4),
            "lead_time_caveat": "The AI lead time comes from mapping the build-up onto the INGV "
                                "time-to-eruption range (see time_mapping); it is an illustration, "
                                "not a measurement on this volcano.",
        }

        out = {
            "id": sc["id"], "title": sc["title"], "hazard": sc["hazard"], "volcano": sc["volcano"],
            "timezone": "WIB (UTC+7)",
            "start": wib(sc["start"]).isoformat(), "step_hours": 1, "n_hours": len(hours),
            "onset": wib(sc["onset"]).isoformat(),
            "threshold": threshold,
            "time_mapping": {
                "phases": [{"kind": k, "start": wib(a).isoformat(), "end": wib(b).isoformat()}
                           for k, a, b in sc["phases"]],
                "explanation": "Each hour shows a real INGV hold-out recording (never seen in "
                               "training). Build-up hours are stretched linearly onto the INGV "
                               "time-to-eruption range, far -> imminent; eruption hours use the "
                               "recordings closest to an eruption."
                               + (" 2018: a steady band of moderate-unrest recordings, with no "
                                  "build-up toward the collapse." if sc["id"] == "krakatau-2018" else ""),
                "k_nearest": K_NEAREST,
                "unique_recordings_used": int(len(set(picks))),
            },
            "feature_order": cols,
            "features": rows,
            "segment_id": [int(holdout.loc[i, "segment_id"]) for i in picks],
            "expected_probability": [round(float(v), 4) for v in p],
            "ai_warning": [bool(w) for w in warning],
            "ai_warning_periods": periods(warning),
            "official_level": levels,
            "official_level_periods": {str(lv): periods([x == lv for x in levels]) for lv in sorted(set(levels))},
            "exclusion_radius_km": radii,
            "events": [{**e, "time": wib(e["time"]).isoformat()} for e in sc["events"]],
            "streams": {},
            "summary": summary,
            "data_used": {
                "real": ["Dates, alert levels, exclusion radii and event times (see each event's source)",
                         "Seismic features: real INGV recordings (Italy), re-timed to this calendar"],
                "simulated": ["The re-timing of the recordings onto this calendar"],
            },
        }
        if sc.get("initial_note"):
            out["initial_level_note"] = sc["initial_note"]
        if sc["id"] == "krakatau-2018":
            hourly, detail = sea_level_streams(hours, rng)
            out["streams"]["sea_level_m"] = {"values": hourly, "real": False}
            out["streams"]["sea_level_detail"] = detail
            out["data_used"]["simulated"] += ["Sea level and tide", "Near-volcano sea-level sensor and siren"]
        if sc["id"] == "merapi-2010":
            out["streams"]["deformation_cm"] = {
                "values": deformation_stream(hours), "real": "partly",
                "note": "10.5 cm (21 Oct) and 42 cm (24 Oct) are real (UGM); 0 cm on 1 Sep is assumed; "
                        "in-between values are interpolated; unknown after 26 Oct"}
            out["data_used"]["real"] += ["Deformation 10.5 cm and 42 cm"]
            out["data_used"]["simulated"] += ["Deformation between the two real values"]
        if sc["id"] == "krakatau-2026":
            out["streams"]["plume_height_m"] = {
                "values": plume_stream(hours, rng), "real": "partly", "source": SRC["gulfnews"],
                "note": "The 100 m plume on 8 Jul is real. Peak height ~15 km is reported (Gulf News/AFP); "
                        "the hour-by-hour shape is simulated"}
            out["data_used"]["real"] += ["Plume peak of about 15 km on 4-6 Sep (Gulf News/AFP)"]
            out["data_used"]["simulated"] += ["Hour-by-hour plume height during the 4-6 Sep eruption",
                                              "Wind direction (slider in the app)"]

        path = OUT_DIR / f"{sc['id']}.json"
        path.write_text(json.dumps(out, separators=(",", ":")))
        s = summary
        print(f"\n{sc['title']}  ->  {path.name} ({path.stat().st_size / 1024:.0f} KB, {len(hours)} hours, "
              f"{out['time_mapping']['unique_recordings_used']} distinct recordings)")
        print(f"  first sustained AI warning: {s['first_sustained_warning']}")
        print(f"  official Siaga or higher:   {s['first_official_siaga_or_higher']}")
        print(f"  AI warning hours before onset: {s['warning_hours_before_onset']}, "
              f"sustained lead: {s['hours_warning_before_onset']} h, "
              f"ahead of official Siaga: {s['hours_ai_ahead_of_official_siaga']} h")
        print(f"  max smoothed probability before onset: {s['max_smoothed_probability_before_onset']}")


if __name__ == "__main__":
    main()
