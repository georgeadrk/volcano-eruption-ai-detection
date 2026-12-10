// eventText.ts - Bahasa Indonesia titles for the scenario events. The scenario
// files (ml/build_scenarios.py) hold the English titles; this maps each event
// (scenario + time) to its Indonesian version.
import type { ScenarioEvent, ScenarioId } from "./scenario";

const ID: Record<string, string> = {
  "krakatau-2026 2026-06-10T00:00": "Peningkatan aktivitas yang signifikan setelah lama tenang",
  "krakatau-2026 2026-07-03T00:00": "Status naik dari Level II (Waspada) ke Level III (Siaga); jauhi radius 5 km dari kawah aktif",
  "krakatau-2026 2026-07-08T00:00": "Erupsi melontarkan kolom abu setinggi 100 m",
  "krakatau-2026 2026-09-04T23:07": "Erupsi menerus dimulai",
  "krakatau-2026 2026-09-05T12:00": "1.558 penerbangan tertunda atau dibatalkan di delapan bandara",
  "krakatau-2026 2026-09-05T18:00": "Abu menutupi panel surya sensor muka laut BRIN; sensor terganggu",
  "krakatau-2026 2026-09-06T00:04": "Erupsi dinyatakan berakhir setelah 25 jam",
  "krakatau-2026 2026-09-21T18:30": "Status turun dari Level III (Siaga) ke Level II (Waspada)",
  "krakatau-2018 2018-12-22T21:03": "Anak Krakatau erupsi; lereng barat dayanya longsor ke laut",
  "krakatau-2018 2018-12-22T21:08": "Sensor muka laut dekat gunung mendeteksi gelombang",
  "krakatau-2018 2018-12-22T21:09": "Sirene pesisir otomatis: segera menjauh ke darat",
  "krakatau-2018 2018-12-22T21:27": "BMKG mendeteksi tsunami di pantai barat Banten",
  "krakatau-2018 2018-12-22T21:30": "Gelombang menerjang pantai Lampung dan Banten; 426 orang meninggal",
  "merapi-2010 2010-09-01T00:00": "Kegempaan mulai meningkat (awal September)",
  "merapi-2010 2010-09-20T00:00": "Normal → Waspada (Level II)",
  "merapi-2010 2010-10-21T00:00": "Waspada → Siaga (Level III); deformasi puncak 10,5 cm",
  "merapi-2010 2010-10-24T00:00": "Deformasi puncak mencapai 42 cm",
  "merapi-2010 2010-10-25T06:00": "Siaga → Awas (Level IV); sekitar 40.000 warga dievakuasi dalam radius 10 km",
  "merapi-2010 2010-10-26T17:02": "Erupsi eksplosif pertama",
  "merapi-2010 2010-11-03T00:00": "Zona evakuasi diperluas menjadi 15 km",
  "merapi-2010 2010-11-05T00:00": "Zona evakuasi diperluas menjadi 20 km; erupsi puncak. Perluasan zona diperkirakan menyelamatkan 10.000–20.000 jiwa",
  "merapi-2010 2010-12-03T00:00": "Status Awas diturunkan ke Siaga (Level III)",
};

export function eventTitle(scenario: ScenarioId, e: ScenarioEvent, lang: string) {
  if (lang !== "id") return e.title;
  return ID[`${scenario} ${e.time.slice(0, 16)}`] ?? e.title;
}
