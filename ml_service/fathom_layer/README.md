# 🌾 Fathom Layer — Crop-Mix Optimisation Microservice

The **Fathom Layer** is a Python FastAPI microservice for **ML-driven crop-mix and budget optimization**. It takes soil type and quality score from the **Terra Layer** (or manual input), plus land area and budget, and outputs an optimal crop allocation plan with predicted yield, margin, ROI, live Agmarknet market prices, budget advisories, and downloadable PDF plans.

> **Deployment note:** Fathom Layer runs mounted at `/fathom` inside the unified `ml_service` on port `8000`. See [ml_service/README.md](../README.md) for unified setup.

---

## 📐 Architecture Overview

```
fathom_layer/
├── app.py              # FastAPI sub-app (/recommend, /plan-pdf, /soils, /crops, /model-info, /retrain)
├── optimizer.py        # FathomOptimizer — stacked ML + hard soil filter + upgrade pass
├── train.py            # ModelTrainer — trains Yield (RF), Margin (XGB), Suitability (XGB)
├── data_pipeline.py    # DataPipeline — 8-step preprocessing + SMOTE + split
├── evaluate.py         # Held-out test evaluation + plots
├── market_service.py   # Agmarknet live prices + SQLite prices_cache.db + Nominatim geocoding
├── config.py           # FathomConfig — CROP_DB, MSP_PRICES, SOIL_BOOST, constraints
├── tests/              # Pytest suite (test_api.py, test_optimizer.py, test_models.py)
├── data/
│   ├── raw/            # Input Kaggle CSVs                         [gitignored]
│   │   ├── crop_recommendation.csv
│   │   ├── fertilizer_prediction.csv
│   │   └── india_crop_yield.csv
│   ├── processed/      # Generated train.csv, val.csv, test.csv    [gitignored]
│   └── prices_cache.db # SQLite Agmarknet price cache              [gitignored]
├── models/             # Trained .joblib artifacts & metadata      [gitignored]
└── evaluation/         # Model reports and plots                   [gitignored]
```

---

## 🚀 Setup & Model Training (New Device)

Trained `.joblib` models and raw Kaggle CSVs are gitignored. Follow these steps on a fresh machine:

### 1. Activate Environment & Configure `.env`
```powershell
cd ml_service
.\venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt  # if not already installed
Copy-Item .env.example .env      # macOS/Linux: cp .env.example .env
```

### 2. Download the 3 Kaggle Datasets
Place all three CSVs in `ml_service/fathom_layer/data/raw/` using these **exact lowercase filenames**:
- `crop_recommendation.csv` — [Kaggle: Crop Recommendation](https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset)
- `fertilizer_prediction.csv` — [Kaggle: Fertilizer Prediction](https://www.kaggle.com/datasets/gdabhishek/fertilizer-prediction)
- `india_crop_yield.csv` — [Kaggle: India Agriculture Crop Yield](https://www.kaggle.com/datasets/pyatakov/india-agriculture-crop-yield)

### 3. Run Data Pipeline & Train Models
Run from `ml_service/` (with `venv` active):
```powershell
python -m fathom_layer.data_pipeline
python -m fathom_layer.train
```
*(Pass `--retrain` to `fathom_layer.train` to overwrite existing models.)*

### 4. Evaluate & Run Tests (Optional)
```powershell
python -m fathom_layer.evaluate
pytest fathom_layer/tests/test_api.py fathom_layer/tests/test_optimizer.py -v
```

Verify generated files in `ml_service/fathom_layer/models/`:
`yield_model.joblib`, `margin_model.joblib`, `suitability_model.joblib`, `label_encoders.joblib`, `scaler.joblib`, `feature_lists.joblib`, and `model_metadata.json`.

---

## 🧠 Optimisation Pipeline

1. **Location & Price Resolution**: Reverse-geocodes `(lat, lon)` via Nominatim and fetches Agmarknet live prices cached in SQLite (`data/prices_cache.db`, pre-warmed on `ml_service` startup for top states; falls back to GoI MSP rates).
2. **Hard Soil Compatibility Gate**: Excludes crops not listed in `best_soils` or `ok_soils` for the detected `soil_type` before inference.
3. **Stacked ML Inference**: Yield (`RandomForestRegressor`) → Margin (`XGBRegressor`) → Suitability (`XGBClassifier`) with agronomic boosts.
4. **Constrained Greedy Allocation + Backfill + Upgrade Pass**:
   - Respects hard `budget_inr` and `MAX_SINGLE_CROP_PCT` (`60%`) in pass 1.
   - Backfills remaining land up to budget limits.
   - Runs a Budget Upgrade Pass to upgrade cheaper allocations to higher-value compatible crops when surplus budget remains.
   - Computes `budget_exhausted`, `budget_shortfall_inr`, `budget_utilization_pct`, `budget_surplus_advisory`, and `price_source`.

---

## 🔌 API Reference

When mounted in `ml_service`, all routes are prefixed with `/fathom`:

| Method | Path | Description |
|---|---|---|
| `POST` | `/fathom/recommend` | `{ soil_type, soil_quality, land_acres, budget_inr, lat?, lon? }` → `FathomResultOut` |
| `POST` | `/fathom/plan-pdf` | `FathomResultOut` JSON → downloadable `CropHub_Fathom_Plan.pdf` (`reportlab`) |
| `GET` | `/fathom/soils` | All 7 soil types with boost multipliers and descriptions |
| `GET` | `/fathom/crops` | All 8 crops with cost/acre, MSP, `best_soils`, `ok_soils`, season |
| `GET` | `/fathom/model-info` | Contents of `models/model_metadata.json` |
| `POST` | `/fathom/retrain` | Background retrain (`X-Admin-Token` header matching `FATHOM_ADMIN_TOKEN`) |
| `GET` | `/fathom/health` | `{ "status": "ok", "service": "fathom_layer" }` |

---

## 🚀 Running Standalone (Isolated Dev Only)

```powershell
cd ml_service
.\venv\Scripts\activate
uvicorn fathom_layer.app:app --port 8002 --reload
```
Swagger UI: `http://localhost:8002/docs`
