# 🌾 CropHub — Agricultural Intelligence Platform

CropHub is an end-to-end agricultural decision support platform combining computer vision (CV), machine learning (ML), and live market data to help farmers **analyze their soil**, **plan the most profitable crop mix**, and **find the best mandi to sell**.

---

## 📐 System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CropHub Platform                               │
│                                                                             │
│  ┌────────────┐    ┌────────────┐    ┌──────────────────────────────────┐  │
│  │   Client   │───▶│   Server   │───▶│     Unified ML Service           │  │
│  │ (React/TS) │    │ (Node.js / │    │     (FastAPI · Port 8000)        │  │
│  │ Port: 8080 │    │  Express)  │    │  ┌──────────────────────────┐   │  │
│  └────────────┘    │ Port: 5000 │    │  │  /terra     — Terra Layer │   │  │
│                    └─────┬──────┘    │  │  /fathom    — Fathom Layer│   │  │
│                          │           │  │  /logistics — Logistics   │   │  │
│                          ▼           │  └──────────────────────────┘   │  │
│                    ┌────────────┐    └──────────────────────────────────┘  │
│                    │  MongoDB   │                                          │
│                    └────────────┘                                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Layer | Technology | Port | Responsibility | Documentation |
|---|---|---|---|---|
| **Client** | React 18, TypeScript, Vite, Tailwind CSS | `8080` | UI for Dashboard, Terra, Fathom, Logistics, Reports, Settings | [client/README.md](client/README.md) |
| **Server** | Node.js, Express, MongoDB (Mongoose) | `5000` | JWT auth, MongoDB persistence, image upload, ML API proxy | [server/README.md](server/README.md) |
| **Unified ML Service** | Python, FastAPI, Uvicorn | `8000` | Hosts `/terra`, `/fathom`, and `/logistics` in one process | [ml_service/README.md](ml_service/README.md) |
| **Terra Layer** | TensorFlow/Keras (MobileNetV2 + GLCM) | `/terra` | Soil photo classification, Open-Meteo weather, ISRIC SoilGrids | [terra_layer/README.md](ml_service/terra_layer/README.md) |
| **Fathom Layer** | scikit-learn (RF), XGBoost, ReportLab | `/fathom` | Crop mix & budget optimization, Agmarknet cache, PDF export | [fathom_layer/README.md](ml_service/fathom_layer/README.md) |
| **Logistics Layer** | FastAPI, httpx, Haversine, Agmarknet | `/logistics` | APMC mandi discovery, fee waterfall, true net profit ranking | [logistics_layer/README.md](ml_service/logistics_layer/README.md) |

---

## 🛠️ New Device Setup — From Zero to Working Online

Follow these steps in order on a fresh machine.

### Prerequisites

| Tool / Account | Version / Notes | Purpose |
|---|---|---|
| **Git** | Latest | Clone repository |
| **Node.js & npm** | `>= 18` | Express API (`server/`) and React SPA (`client/`) |
| **Python** | `3.10` – `3.12` (recommended for TensorFlow) | Unified ML service + model training (`ml_service/`) |
| **MongoDB** | [MongoDB Atlas](https://cloud.mongodb.com) (free M0 cluster) or local `mongod` | User, SoilAnalysis, CropPlan, MarketAnalysis storage |
| **data.gov.in API Key** *(optional)* | Free account at [data.gov.in](https://data.gov.in) | Live Agmarknet mandi prices (falls back to MSP estimates if omitted) |
| **AWS S3 Bucket** *(optional)* | Standard IAM key/bucket | Cloud soil image storage (automatically falls back to `server/uploads/` if omitted) |

---

### Step 1 — Clone the Repository

```bash
git clone https://github.com/siddhantsawant2505-del/Crop-Hub.git
cd Crop-Hub
```

---

### Step 2 — Set Up the Unified ML Service (`ml_service/`)

#### 2.1 Create & Activate the Virtual Environment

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

#### 2.2 Configure `ml_service/.env`

Copy the template and fill in your values:
```powershell
# Windows PowerShell
Copy-Item .env.example .env
# macOS / Linux: cp .env.example .env
```

Edit `ml_service/.env`:
```env
HOST=0.0.0.0
PORT=8000
DEBUG=true

# Optional: Live Agmarknet prices (leave placeholder to use MSP fallback)
AGMARKNET_API_KEY=YOUR_API_KEY_HERE
AGMARKNET_RESOURCE_ID=9ef842fd-9a74-4050-a155-397d9013c4f9

# Admin tokens for protected endpoints (e.g. POST /fathom/retrain)
FATHOM_ADMIN_TOKEN=change-me-fathom-admin-token
LOGISTICS_ADMIN_TOKEN=change-me-logistics-admin-token

# Logistics defaults
DEFAULT_SEARCH_RADIUS_KM=150
TRANSPORT_RATE_PER_KM_PER_QTL=8.5
```

---

### Step 3 — Download Datasets & Train All ML Models

Trained model weights and raw datasets are gitignored, so on a new device you must download the datasets and train both the **Terra** and **Fathom** models before starting the service.

#### 3.1 Train Terra Layer Models (Soil Image CNN + GLCM)

1. Download the **CyAUG Soil Types Dataset** from Kaggle and place the class folders inside `ml_service/terra_layer/dataset/CyAUG-Dataset/` with these **exact** 7 folder names:
   ```
   ml_service/terra_layer/dataset/CyAUG-Dataset/
   ├── Alluvial_Soil/
   ├── Arid_Soil/
   ├── Black_Soil/
   ├── Laterite_Soil/
   ├── Mountain_Soil/
   ├── Red_Soil/
   └── Yellow_Soil/
   ```
2. *(Optional)* Remove corrupted/unsupported images before training:
   ```powershell
   # From ml_service/terra_layer with venv active
   cd terra_layer
   python clean_dataset.py
   ```
3. Run the training pipeline (downloads ImageNet MobileNetV2 base weights on first run, extracts GLCM features, fits `scaler.pkl`, trains Phase 1 + Phase 2 + specialist model, and generates evaluation reports):
   ```powershell
   # From ml_service/terra_layer with venv active
   python train_model.py
   ```
4. Verify the generated artifacts in `ml_service/terra_layer/`:
   - `model.keras` (7-class MobileNetV2 + GLCM hybrid model)
   - `specialist_laterite_red.keras` (Laterite vs. Red Soil specialist)
   - `scaler.pkl` (GLCM `StandardScaler`)
   - `evaluation/classification_report_hybrid.txt`, `confusion_matrix_hybrid.png`, `confidence_distribution.png`

#### 3.2 Train Fathom Layer Models (Crop Yield, Margin & Suitability)

1. Download the three Kaggle CSVs and place them inside `ml_service/fathom_layer/data/raw/` with these **exact lowercase filenames** (critical on Linux/macOS):
   - `crop_recommendation.csv` — [Crop Recommendation Dataset](https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset)
   - `fertilizer_prediction.csv` — [Fertilizer Prediction Dataset](https://www.kaggle.com/datasets/gdabhishek/fertilizer-prediction)
   - `india_crop_yield.csv` — [India Agriculture Crop Yield](https://www.kaggle.com/datasets/pyatakov/india-agriculture-crop-yield)
2. Run the data pipeline and train all 3 stacked models from `ml_service/` (with `venv` active):
   ```powershell
   cd ..   # back to ml_service/
   python -m fathom_layer.data_pipeline
   python -m fathom_layer.train
   ```
3. *(Optional)* Generate evaluation plots and run unit tests:
   ```powershell
   python -m fathom_layer.evaluate
   pytest fathom_layer/tests/test_api.py fathom_layer/tests/test_optimizer.py -v
   ```
4. Verify the generated files in `ml_service/fathom_layer/models/`:
   - `yield_model.joblib`, `margin_model.joblib`, `suitability_model.joblib`
   - `label_encoders.joblib`, `scaler.joblib`, `feature_lists.joblib`, `model_metadata.json`

#### 3.3 Logistics Layer

No training required. `ml_service/logistics_layer/data/mandis_india.json` is already tracked in git.

---

### Step 4 — Set Up the Node.js Express Server (`server/`)

1. Install dependencies:
   ```powershell
   cd ../server
   npm install
   ```
2. Create `server/.env` from the template:
   ```powershell
   Copy-Item .env.example .env
   # macOS / Linux: cp .env.example .env
   ```
3. Configure `server/.env`:
   - `MONGODB_URI`: Your MongoDB Atlas connection string (ensure your IP is whitelisted in Atlas Network Access) or local `mongodb://127.0.0.1:27017/crophub`.
   - `JWT_SECRET`: A long random secret string.
   - `ENCRYPTION_KEY`: **Must be exactly 32 characters** (used for AES-256-CBC budget encryption).
   - `ENCRYPTION_IV`: **Must be exactly 16 characters**.
   - `TERRA_LAYER_URL=http://localhost:8000/terra`
   - `FATHOM_LAYER_URL=http://localhost:8000/fathom`
   - `LOGISTICS_LAYER_URL=http://localhost:8000/logistics`
   - `CORS_ORIGIN=http://localhost:8080`
   - Leave `USE_LOCAL_STORAGE=true` unless using a real AWS S3 bucket.
4. *(Optional)* Seed the demo user (`demo@crophub.com` / `password123`):
   ```powershell
   npm run seed
   ```

---

### Step 5 — Set Up the React Client (`client/`)

1. Install dependencies:
   ```powershell
   cd ../client
   npm install
   ```
2. Create `client/.env` from the template:
   ```powershell
   Copy-Item .env.example .env
   # macOS / Linux: cp .env.example .env
   ```
   Ensure `client/.env` contains:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
3. *(Optional)* Verify build and unit tests:
   ```powershell
   npm run build
   npm test
   ```

---

### Step 6 — Start All Services Locally

Open **three separate terminals** from the project root:

**Terminal 1 — Unified ML Service (`http://localhost:8000`)**
```powershell
cd ml_service
.\venv\Scripts\activate      # macOS/Linux: source venv/bin/activate
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

**Terminal 2 — Express API Server (`http://localhost:5000`)**
```powershell
cd server
npm run dev
```

**Terminal 3 — React Client (`http://localhost:8080`)**
```powershell
cd client
npm run dev
```

#### Verify Everything Is Online
1. Check service health endpoints:
   - Unified ML: `http://localhost:8000/health`
   - Terra: `http://localhost:8000/terra/health`
   - Fathom: `http://localhost:8000/fathom/health`
   - Logistics: `http://localhost:8000/logistics/health`
   - Express API: `http://localhost:5000/api/health`
2. Open **`http://localhost:8080`** in your browser:
   - Sign up or log in (`demo@crophub.com` / `password123` if seeded).
   - Visit `/settings` to save your farm location, land size, and budget.
   - Run **Terra Layer (`/terra`)** with a soil photo → **Move to Fathom Layer (`/fathom`)** → **Proceed to Logistics Plan (`/logistics`)**.
   - Check `/dashboard` and `/reports` to see live weather and saved plans/analyses.

---

## 🌐 Deploying Online (Production)

To host CropHub on cloud infrastructure (e.g., Vercel/Netlify for Client, Render/Railway/EC2 for Server & ML Service):

1. **HTTPS is mandatory**: Browsers block `navigator.geolocation` on non-localhost HTTP origins. Serve both frontend and API over HTTPS.
2. **ML Service (Port `8000`)**:
   - Ensure `model.keras`, `specialist_laterite_red.keras`, `scaler.pkl`, and `fathom_layer/models/*.joblib` are present in the container/instance (via persistent volume, object storage pull at boot, or build step).
   - Run with `gunicorn` (Linux) or `uvicorn` workers:
     ```bash
     gunicorn main:app -w 2 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
     ```
   - Keep `ml_service` private (internal VPC/network) or restrict access so only the Express server calls it.
3. **Express Server (Port `5000`)**:
   - Set `NODE_ENV=production`, `CORS_ORIGIN=https://<your-client-domain>`, and point `TERRA_LAYER_URL`, `FATHOM_LAYER_URL`, and `LOGISTICS_LAYER_URL` to your deployed ML service URLs.
   - Configure real AWS S3 credentials (`USE_LOCAL_STORAGE=false`) if deploying on ephemeral containers, since local `server/uploads/` does not persist across container restarts.
   - Start with `npm start`.
4. **React Client**:
   - Set `VITE_API_URL=https://<your-api-domain>/api` before building.
   - Build static assets with `npm run build` (outputs to `client/dist/`) and configure SPA fallback rewrites (`/* -> /index.html`).

---

## 📡 API Summary

| Service | Base URL | Key Endpoints |
|---|---|---|
| Server | `http://localhost:5000/api` | `/auth` (`/register`, `/login`, `/me`, `/profile`), `/soil`, `/crop`, `/market`, `/fathom` (`/recommend`, `/plan-pdf`), `/logistics` |
| Terra Layer | `http://localhost:8000/terra` | `POST /api/analyze`, `GET /health` |
| Fathom Layer | `http://localhost:8000/fathom` | `POST /recommend`, `POST /plan-pdf`, `GET /soils`, `GET /crops`, `GET /model-info`, `POST /retrain` |
| Logistics Layer | `http://localhost:8000/logistics` | `POST /optimize`, `POST /mandis/nearby`, `GET /crops`, `GET /config/fees`, `GET /health` |
| ML Health | `http://localhost:8000/health` | Unified health check for all three layers |
