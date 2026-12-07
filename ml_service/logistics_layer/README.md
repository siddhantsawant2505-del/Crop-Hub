# Logistics Layer — Market Profit Optimiser

> **Part of the CropHub Unified ML Service** · Mounted at `/logistics` · Standalone port `8002` (or `8003` alongside Terra/Fathom)

The **Logistics Layer** is a real-time market arbitrage engine that helps farmers decide **where to sell** their crops for maximum net profit. Given a farmer's GPS coordinates and crop allocations (from the Fathom Layer or standalone selection), it discovers nearby APMC mandis, fetches live Agmarknet commodity prices, and ranks each mandi by **true net profit** after transport, mandi fees, and cultivation costs.

> **New device setup:** No model training is required. The curated mandi dataset (`data/mandis_india.json`) is already tracked in git. Follow [ml_service/README.md](../README.md) to set up the shared Python `venv` and `ml_service/.env`.

---

## Table of Contents

- [How It Works](#how-it-works)
- [Module Structure](#module-structure)
- [API Endpoints](#api-endpoints)
- [Profit Calculation Formula](#profit-calculation-formula)
- [Environment Variables](#environment-variables)
- [Running Standalone](#running-standalone)

---

## How It Works

```
[Farmer GPS + Crop Allocations]
          │
          ▼
  ┌───────────────────┐
  │  Mandi Discovery  │  ← Haversine filter on mandis_india.json
  │  (radius-relaxed) │    Returns up to 15 closest APMCs
  └────────┬──────────┘
           │
           ▼  (concurrent per crop × mandi)
  ┌────────────────────────┐
  │   Market Price Fetch   │  ← Agmarknet API (data.gov.in)
  │   (3-tier fallback)    │    Tier 1: market+district+state
  │                        │    Tier 2: district+state
  │                        │    Tier 3: MSP ± jitter (demo)
  └────────┬───────────────┘
           │
           ▼
  ┌────────────────────────┐
  │   Profit Optimizer     │  ← True Net Profit = Gross Revenue
  │   (per crop × mandi)   │    − Transport − Rent − Commission
  │                        │    − Loading − Misc − Cultivation
  └────────┬───────────────┘
           │
           ▼
  [Ranked Results: Best Mandi per Crop + Overall Best]
```

---

## Module Structure

```text
logistics_layer/
├── __init__.py             # Package marker
├── app.py                  # FastAPI application, CORS middleware, route handlers
├── config.py               # LogisticsConfig dataclass — constants and env vars
├── schemas.py              # Pydantic v2 request/response models
├── optimizer.py            # Async profit optimization pipeline
├── market_fetcher.py       # Agmarknet API client with 3-tier fallback + 12h cache
├── mandi_discovery.py      # Loads mandis_india.json, filters by Haversine radius
├── distance_service.py     # Haversine formula, road-correction factor, drive-time estimate
└── data/
    └── mandis_india.json   # Curated APMC mandi dataset (GPS, contact, type)
```

---

## API Endpoints

All routes are prefixed with `/logistics` when served through `ml_service/main.py`:

| Method | Path | Description |
|---|---|---|
| `GET` | `/logistics/health` | Service status + `agmarknet_key_configured` flag |
| `POST` | `/logistics/optimize` | `{ lat, lon, allocations, quantity_qtl, radius_km }` → ranked mandis per crop |
| `POST` | `/logistics/mandis/nearby` | `{ lat, lon, radius_km }` → nearby mandis for map pins |
| `GET` | `/logistics/crops` | Supported crops, Agmarknet commodity names, MSP prices |
| `GET` | `/logistics/config/fees` | Current transport and mandi fee configuration |
| `GET` | `/logistics/docs` | Swagger UI |

---

## Profit Calculation Formula

```
Gross Revenue         = Modal Price (₹/qtl) × Quantity (qtl)
Transport Cost        = max(Rate × Road KM × Qtl, Min Floor × Qtl)
Mandi Rent            = Gross Revenue × 1.5%
Commission            = Gross Revenue × 2.0%
Loading & Unloading   = ₹20 × Qtl
Misc Fees             = ₹10 × Qtl

Total Deductions      = Transport + Rent + Commission + Loading + Misc
Net Revenue (Payout)  = Gross Revenue − Total Deductions
True Net Profit       = Net Revenue − Cultivation Cost
```

* Road distance is estimated as `Haversine distance × 1.30`.
* Drive time assumes `40 km/h` average rural/semi-urban speed.

---

## Environment Variables

Loaded from `ml_service/.env` (copy from `ml_service/.env.example`):

| Variable | Required | Default / Notes |
|---|---|---|
| `AGMARKNET_API_KEY` | Recommended | Key from [data.gov.in](https://data.gov.in) (falls back to Tier 3 MSP jitter if unset) |
| `AGMARKNET_RESOURCE_ID` | Optional | `9ef842fd-9a74-4050-a155-397d9013c4f9` |
| `LOGISTICS_ADMIN_TOKEN` | Optional | `logistics-admin-2024` |
| `DEFAULT_SEARCH_RADIUS_KM` | Optional | `150` |
| `TRANSPORT_RATE_PER_KM_PER_QTL` | Optional | `8.5` |

---

## Running Standalone (Isolated Dev Only)

```powershell
cd ml_service
.\venv\Scripts\activate
uvicorn logistics_layer.app:app --port 8002 --reload
```

Health check: `http://localhost:8002/health` · Swagger UI: `http://localhost:8002/docs`
