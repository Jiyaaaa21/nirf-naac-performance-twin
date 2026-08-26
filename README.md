# Institutional Performance Twin - NIRF & NAAC

A parameter-driven predictive digital twin for university NIRF ranking and
NAAC performance, built on 2021-2025 panel data for 28 top Indian
institutions. Given an institution's current metrics, the twin predicts its
NIRF pillar scores and composite rank, benchmarks it against peers,
simulates the effect of changing inputs, and recommends where to allocate
limited resources for the highest predicted score gain.

**Live**: [https://nirf-naac-frontend.onrender.com/](https://nirf-naac-frontend.onrender.com/) — backend on Render, frontend on Render, see each subfolder's README for local setup.

## What's actually real here, stated plainly

Every prediction traces to a model trained and cross-validated (Group
K-Fold by institution, not random split -- with only 28 institutions, a
random split would leak data and inflate accuracy) on the real dataset. The
NIRF composite formula (`0.30*TLR + 0.30*RPC + 0.20*GO + 0.10*OI +
0.10*Perception`) was reverse-engineered from the data and verified to
reconcile within 0.005 MAE -- it's exact arithmetic, not a model output. Two
things are honestly weak, and say so in the app itself rather than being
hidden: NAAC predictions (R2=0.073, only 42 of 136 rows are labeled, and
those span only the A++/A+ grade bands), and OI's within-cohort
discriminative power (r=0.14 -- it barely varies among these 28 elite
institutions).

## Project structure

```
├── backend/          FastAPI API server -- see backend/README.md
├── frontend/         React + TypeScript dashboard -- see frontend/README.md
├── src/
│   ├── digital_twin/       Core simulation engine + NAAC grade mapping
│   └── recommendation/     Budget allocation / marginal-ROI logic
├── data/
│   ├── raw/                Original dataset (untouched)
│   └── processed/          Feature-engineered dataset (output of notebook 03)
├── artifacts/
│   ├── models/              Trained model files (.joblib)
│   ├── metrics/              Model comparison reports, validation results
│   └── figures/              Generated plots from the EDA/explainability notebooks
├── notebooks/         01-07, the full data science pipeline (see below)
├── tests/             pytest -- formula reconciliation, no-CV-leakage, twin engine regression
├── requirements-dev.txt   Full local dev environment (notebooks + tests)
└── .env.example       Documents every environment variable this project uses
```

## Notebooks, in order

| # | Notebook | What it does |
|---|---|---|
| 01 | `data_validation` | Data quality audit, consistency checks, NIRF formula reconciliation |
| 02 | `eda` | Pillar correlations, trends, RPC/TLR/GO driver analysis |
| 03 | `feature_engineering` | Builds the ~35 engineered features, saves `processed_dataset.csv` |
| 04 | `model_training` | Trains and compares 5 candidate algorithms per pillar, selects the best, saves models |
| 05 | `model_explainability` | SHAP values, standardized coefficients, Perception momentum sensitivity check |
| 06 | `digital_twin` | Validates the simulation engine against real institution-years |
| 07 | `recommendation_engine` | Validates the budget allocator's marginal-ROI logic |

## Quick start (local, both services)

```bash
# Terminal 1 -- backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2 -- frontend
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

For running the notebooks or tests, install the full dev environment
instead: `pip install -r requirements-dev.txt` from the project root.

## Deployment

Deployed on Render -- backend as a native Python web service, frontend as a
static site. See `.env.example` for every environment variable each service
needs. The one non-obvious gotcha, documented the hard way: Vite bakes
`VITE_API_URL` into the build at build time, not runtime -- a platform
dashboard variable alone isn't sufficient, it needs to be in a committed
`.env.production` file that the build step actually reads (see
`frontend/README.md` for the full explanation).

## What this does and doesn't claim

Built to satisfy an assignment asking for a predictive twin, benchmarking,
scenario simulation, and resource-allocation recommendations for NIRF/NAAC
performance. It does all of that, validated against real held-out
institutions (+/-1.55 points, across 4 institutions never seen during
training). It does not claim to be an official ranking predictor, a
forecasting model for future years, or a substitute for NAAC's actual
qualitative evaluation criteria (governance, curriculum design -- these
aren't numerically measurable from this dataset, and the code says so
rather than pretending otherwise).
