# GunungAI

A student prototype of an AI + IoT early-warning layer for Indonesian volcanoes,
made for the Intelligent Automation course (climate action theme). A machine-learning
model trained on real volcano seismic data runs in the browser, turns seismic
signals into an eruption probability, and the site shows what that means for
residents, coastal communities, airlines and the PVMBG duty officer.

It is a demonstration, not a warning service. For real information, follow
PVMBG, MAGMA Indonesia and BMKG.

## What is here

| Folder | Contents |
| --- | --- |
| `ml/` | Python: data inspection, features, training, ONNX export, scenario building ([ml/README.md](ml/README.md)) |
| `ml/reports/RESULTS.md` | The model's results in plain language, including its weaknesses |
| `web/` | The website: Vite + React + TypeScript, onnxruntime-web, MapLibre |
| `SPEC.md` | The project spec |

The Kaggle data itself (`ml/data/`) is not in the repository; see `ml/README.md`
to download it.

## Run the website locally

```powershell
cd web
npm install
npm run dev
```

Then open http://localhost:5173. `npm run build` writes the static site to `web/dist/`.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). One-time setup in the repository on GitHub:
**Settings → Pages → Source: GitHub Actions**.

## Team

George Adriel Kurniawan, Moses Adriel Setiadi, Liauw Jonathan Price,
Rafael Clinton Wijaya, Reuben Irniadi.
