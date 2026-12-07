# 🌍 Terra Layer — Soil Intelligence Microservice

The **Terra Layer** is a Python FastAPI microservice responsible for **soil image classification** and **soil health reporting**. A farmer uploads a photo of their soil, and Terra Layer returns a structured report including detected soil type, health status, quality score (`0–100`), weather synthesis, and crop hints for the **Fathom Layer**.

> **Deployment note:** Terra Layer runs mounted at `/terra` inside the unified `ml_service` on port `8000`. See [ml_service/README.md](../README.md) for the full unified setup.

---

## 📐 Architecture Overview

```
terra_layer/
├── main.py                         # FastAPI sub-app — exposes POST /api/analyze, GET /health
├── analyzer.py                     # TerraAnalyzer — hybrid inference + weather + SoilGrids
├── train_model.py                  # Full training pipeline (MobileNetV2 + GLCM + specialist)
├── fit_scaler_only.py              # Utility: refit StandardScaler without retraining CNN
├── clean_dataset.py                # Utility: delete corrupted/unsupported dataset images
├── model.keras                     # Trained 7-class hybrid CNN           [gitignored]
├── specialist_laterite_red.keras   # Binary specialist: Laterite vs Red   [gitignored]
├── scaler.pkl                      # Fitted StandardScaler for GLCM       [gitignored]
├── dataset/                        # Training images                      [gitignored]
│   └── CyAUG-Dataset/
│       ├── Alluvial_Soil/
│       ├── Arid_Soil/
│       ├── Black_Soil/
│       ├── Laterite_Soil/
│       ├── Mountain_Soil/
│       ├── Red_Soil/
│       └── Yellow_Soil/
└── evaluation/                     # Generated reports & plots            [gitignored]
    ├── confusion_matrix_hybrid.png
    ├── classification_report_hybrid.txt
    └── confidence_distribution.png
```

---

## 🧠 How Classification Works

Terra Layer uses a **dual-input hybrid neural network** combining `MobileNetV2` visual features with 4 **GLCM** texture features (`contrast`, `homogeneity`, `energy`, `correlation` across distances `[1, 3]` and angles `[0°, 45°, 90°]`), scaled with `scaler.pkl`.

### Inference Pipeline (per request)
1. **File Validation**: `10 KB – 10 MB`, `JPEG/PNG/BMP/GIF/WEBP`, minimum `100 × 100 px`.
2. **Parallel Execution (`ThreadPoolExecutor`)**:
   - **Image Branch**: Resize to `224×224`, extract + scale GLCM features, run `model.keras`, reject if top softmax confidence `< 65%`.
   - **Weather Branch**: `api.open-meteo.com` current temperature & precipitation for `(lat, lon)`.
   - **SoilGrids Branch**: `rest.isric.org/soilgrids/v2.0` clay/sand/silt/pH/nitrogen (`0–5 cm`).
3. **Report Assembly**: Computes `health_status`, `soil_quality_score` (`0–100`), `hydrology_alert`, `workability_window`, `ideal_crops`, `warning_crop`, and `action_plan`.

---

## 🔬 Training from Scratch (Required on a New Device)

Because `.keras` model binaries and datasets are gitignored, train the models once on any new device before starting `ml_service`.

### 1. Activate the Unified `ml_service` Virtual Environment
```powershell
cd ml_service
.\venv\Scripts\activate      # macOS/Linux: source venv/bin/activate
```
*(Install dependencies via `pip install -r requirements.txt` if not done yet.)*

### 2. Place the CyAUG Dataset
Download the **CyAUG Soil Types Dataset** and extract the 7 class folders into:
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

### 3. Clean & Train
Run from inside `ml_service/terra_layer/` (the script resolves `dataset/` relative to its current directory):
```powershell
cd terra_layer
python clean_dataset.py   # optional: removes corrupt images
python train_model.py
```
> **Windows note:** `train_model.py` automatically configures UTF-8 stdout/stderr; on first run it downloads ImageNet weights for `MobileNetV2`.

### 4. Verify Generated Artifacts
Confirm these files exist in `ml_service/terra_layer/`:
- `model.keras`
- `specialist_laterite_red.keras`
- `scaler.pkl`
- `evaluation/classification_report_hybrid.txt` (verify overall accuracy ≥ 85%)

To refit only `scaler.pkl` without retraining the CNN:
```powershell
python fit_scaler_only.py
```

---

## 🔌 API Reference

When mounted in `ml_service`, routes are prefixed with `/terra`:

### `POST /terra/api/analyze` (`multipart/form-data`)
| Field | Type | Required | Description |
|---|---|---|---|
| `lat` | `float` (form) | Yes | GPS latitude |
| `lon` | `float` (form) | Yes | GPS longitude |
| `survey` | `string` (JSON) | Yes | `{ "wetness": 1–10, "texture": "Loamy" \| ... }` |
| `image` | `file` | Yes | Soil photo (`JPEG/PNG/BMP/WEBP`, `10 KB–10 MB`, `>= 100×100 px`) |

### `GET /terra/health`
Returns `{ "status": "healthy", "service": "terra_layer" }`.

---

## 🚀 Running Standalone (Isolated Dev Only)

```powershell
cd ml_service
.\venv\Scripts\activate
uvicorn terra_layer.main:app --port 8001 --reload
```
Swagger UI: `http://localhost:8001/docs`
