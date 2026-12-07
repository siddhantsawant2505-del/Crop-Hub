# CropHub — Unified ML Service

The unified **Python FastAPI** backend for CropHub. All three ML/data layers (`terra_layer`, `fathom_layer`, and `logistics_layer`) run in a **single FastAPI process on port 8000**, mounted as sub-applications (`main.py`).

---

## Layers

| Mount path | Layer | What it does | Docs |
|---|---|---|---|
| `/terra` | **Terra Layer** | Soil photo classification (MobileNetV2 + GLCM), quality score (0–100), Open-Meteo weather, ISRIC SoilGrids | [terra_layer/README.md](terra_layer/README.md) |
| `/fathom` | **Fathom Layer** | Stacked ML pipeline (RF → XGBoost × 2), budget/land/soil crop-mix optimizer, Agmarknet SQLite cache, PDF export | [fathom_layer/README.md](fathom_layer/README.md) |
| `/logistics` | **Logistics Layer** | Haversine APMC mandi discovery, live Agmarknet price fetch, fee waterfall & true net profit ranking | [logistics_layer/README.md](logistics_layer/README.md) |

---

## Project Structure

```
ml_service/
├── main.py                         # Root FastAPI app + lifespan startup + /terra, /fathom, /logistics mounts
├── requirements.txt                # Unified pip dependencies for all layers
├── .env.example                    # Environment variable template
├── .env                            # Shared environment variables (gitignored)
├── .gitignore
│
├── terra_layer/
│   ├── main.py                     # FastAPI sub-app
│   ├── analyzer.py                 # TerraAnalyzer — CNN + GLCM + weather + SoilGrids
│   ├── train_model.py              # Hybrid MobileNetV2 + GLCM + specialist training script
│   ├── fit_scaler_only.py          # Refit StandardScaler without full retrain
│   ├── clean_dataset.py            # Validate/remove corrupted dataset images
│   ├── model.keras                 # Trained 7-class hybrid CNN           [gitignored]
│   ├── specialist_laterite_red.keras # Binary Laterite vs Red model       [gitignored]
│   ├── scaler.pkl                  # Fitted GLCM StandardScaler           [gitignored]
│   ├── evaluation/                 # Confusion matrix & report outputs    [gitignored]
│   └── dataset/                    # CyAUG-Dataset training images        [gitignored]
│
├── fathom_layer/
│   ├── app.py                      # FastAPI sub-app + /plan-pdf ReportLab endpoint
│   ├── optimizer.py                # FathomOptimizer — stacked ML + hard soil filter + upgrade pass
│   ├── train.py                    # Trains Yield, Margin, and Suitability models
│   ├── data_pipeline.py            # 8-step preprocessing pipeline
│   ├── evaluate.py                 # Test evaluation + plots
│   ├── market_service.py           # Agmarknet prices + SQLite prices_cache.db + Nominatim geocoding
│   ├── config.py                   # FathomConfig constants
│   ├── tests/                      # Pytest suite (test_api.py, test_optimizer.py, test_models.py)
│   ├── data/                       # Raw CSVs, processed splits, prices_cache.db [gitignored]
│   └── models/                     # Trained .joblib model artifacts & metadata [gitignored]
│
└── logistics_layer/
    ├── app.py                      # FastAPI sub-app
    ├── optimizer.py                # Async mandi profit optimization pipeline
    ├── market_fetcher.py           # Agmarknet client + 3-tier fallback + 12h cache
    ├── mandi_discovery.py          # Haversine filter + progressive radius relaxation
    ├── distance_service.py         # Haversine + road-correction factor (×1.30)
    ├── schemas.py                  # Pydantic v2 models
    ├── config.py                   # LogisticsConfig constants
    └── data/
        └── mandis_india.json       # Curated APMC mandi dataset           [tracked in git]
```

---

## New Device Setup (From Scratch to Running)

### 1. Create the Virtual Environment & Install Dependencies

**Windows (PowerShell):**
```powershell
cd ml_service
python -m venv venv
.\venv\Scripts\activate
pip install --upgrade pip
pip install -r requirements.txt
```

**macOS / Linux:**
```bash
cd ml_service
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

### 2. Configure Environment Variables

```powershell
Copy-Item .env.example .env    # macOS/Linux: cp .env.example .env
```

Edit `ml_service/.env`:
```env
HOST=0.0.0.0
PORT=8000
DEBUG=true

# Agmarknet live prices (data.gov.in — optional; falls back to MSP estimates if unset)
AGMARKNET_API_KEY=YOUR_API_KEY_HERE
AGMARKNET_RESOURCE_ID=9ef842fd-9a74-4050-a155-397d9013c4f9

# Admin tokens
FATHOM_ADMIN_TOKEN=change-me-fathom-admin-token
LOGISTICS_ADMIN_TOKEN=change-me-logistics-admin-token

# Logistics defaults
DEFAULT_SEARCH_RADIUS_KM=150
TRANSPORT_RATE_PER_KM_PER_QTL=8.5
```

### 3. Download Datasets & Train Models (First Run Only)

#### A. Terra Layer
1. Download the **CyAUG Soil Types Dataset** into `ml_service/terra_layer/dataset/CyAUG-Dataset/` with these 7 exact class folders:
   `Alluvial_Soil`, `Arid_Soil`, `Black_Soil`, `Laterite_Soil`, `Mountain_Soil`, `Red_Soil`, `Yellow_Soil`.
2. Run from `ml_service/terra_layer/` (with `venv` active):
   ```powershell
   cd terra_layer
   python clean_dataset.py       # optional: remove invalid images
   python train_model.py         # generates model.keras, specialist_laterite_red.keras, scaler.pkl, evaluation/
   cd ..
   ```

#### B. Fathom Layer
1. Download the three Kaggle CSVs into `ml_service/fathom_layer/data/raw/` (exact lowercase names):
   - `crop_recommendation.csv`
   - `fertilizer_prediction.csv`
   - `india_crop_yield.csv`
2. Run from `ml_service/` (with `venv` active):
   ```powershell
   python -m fathom_layer.data_pipeline
   python -m fathom_layer.train
   python -m fathom_layer.evaluate    # optional: generate reports/plots
   ```

#### C. Logistics Layer
No training required (`logistics_layer/data/mandis_india.json` is already in git).

### 4. Verify with Tests

```powershell
# From ml_service/ with venv active
pytest fathom_layer/tests/test_api.py fathom_layer/tests/test_optimizer.py -v
```

### 5. Start the Unified ML Service

**Development:**
```powershell
# From ml_service/ with venv active
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Production (Linux):**
```bash
gunicorn main:app -w 2 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```

---

## Health Checks

| URL | Description |
|---|---|
| `http://localhost:8000/health` | Root — confirms unified app and modules |
| `http://localhost:8000/terra/health` | Terra Layer health |
| `http://localhost:8000/fathom/health` | Fathom Layer health |
| `http://localhost:8000/logistics/health` | Logistics Layer health + Agmarknet key status |

---

## API Reference

### Terra Layer — `/terra`
| Method | Path | Description |
|---|---|---|
| `POST` | `/terra/api/analyze` | `multipart/form-data`: `image`, `lat`, `lon`, `survey` JSON → soil report |
| `GET` | `/terra/health` | Health check |
| `GET` | `/terra/docs` | Swagger UI |

### Fathom Layer — `/fathom`
| Method | Path | Description |
|---|---|---|
| `POST` | `/fathom/recommend` | `{ soil_type, soil_quality, land_acres, budget_inr, lat?, lon? }` → crop mix + budget advisories |
| `POST` | `/fathom/plan-pdf` | `FathomResultOut` JSON → streams `CropHub_Fathom_Plan.pdf` (`reportlab`) |
| `GET` | `/fathom/soils` | All 7 supported soil types with boost multipliers |
| `GET` | `/fathom/crops` | All 8 supported crops with MSP prices and soil compatibility |
| `GET` | `/fathom/model-info` | Training metadata & metrics for all 3 models |
| `POST` | `/fathom/retrain` | Background retrain (`X-Admin-Token` header required) |
| `GET` | `/fathom/health` | Health check |
| `GET` | `/fathom/docs` | Swagger UI |

### Logistics Layer — `/logistics`
| Method | Path | Description |
|---|---|---|
| `POST` | `/logistics/optimize` | `{ lat, lon, allocations, quantity_qtl, radius_km }` → ranked mandis per crop |
| `POST` | `/logistics/mandis/nearby` | `{ lat, lon, radius_km }` → nearby mandi list |
| `GET` | `/logistics/crops` | Supported crops + Agmarknet commodity mapping + MSP |
| `GET` | `/logistics/config/fees` | Fee structure constants |
| `GET` | `/logistics/health` | Health check + Agmarknet key status |
| `GET` | `/logistics/docs` | Swagger UI |

---

## Standalone Development

Run individual layers in isolation from `ml_service/` (update `server/.env` URLs to match if testing with Express):

```powershell
uvicorn terra_layer.main:app --port 8001 --reload
uvicorn fathom_layer.app:app --port 8002 --reload
uvicorn logistics_layer.app:app --port 8003 --reload
```
