# CropHub — Server

The central **Node.js / Express** REST API for CropHub. Handles JWT authentication, MongoDB persistence, AES-256-CBC budget encryption, soil image uploads (AWS S3 with automatic local fallback), and proxying to the unified Python ML service (`ml_service/`).

---

## Quick Start (New Device)

1. **Install dependencies:**
   ```powershell
   cd server
   npm install
   ```
2. **Create `.env` from template:**
   ```powershell
   Copy-Item .env.example .env    # macOS/Linux: cp .env.example .env
   ```
3. **Fill in required values in `server/.env`** (see [Environment Variables](#environment-variables) below):
   - Set `MONGODB_URI` (MongoDB Atlas or local MongoDB).
   - Set `JWT_SECRET`.
   - Set `ENCRYPTION_KEY` (**exact 32 characters**) and `ENCRYPTION_IV` (**exact 16 characters**).
   - Ensure `TERRA_LAYER_URL`, `FATHOM_LAYER_URL`, and `LOGISTICS_LAYER_URL` point to `http://localhost:8000/<layer>`.
4. **Seed demo user (optional):**
   ```powershell
   npm run seed    # creates demo@crophub.com / password123
   ```
5. **Start the server:**
   ```powershell
   npm run dev     # development (nodemon on port 5000)
   # npm start     # production
   ```
   Verify with `GET http://localhost:5000/api/health`.

For full setup including Python ML model training, see the [root README](../README.md).

---

## Tech Stack

| Package | Version | Purpose |
|---|---|---|
| `express` | ^4.18.2 | HTTP framework |
| `mongoose` | ^8.0.0 | MongoDB ODM |
| `jsonwebtoken` | ^9.0.2 | JWT signing & verification |
| `bcryptjs` | ^2.4.3 | Password hashing |
| `multer` | ^1.4.5-lts.1 | Multipart image upload (memory storage, 10MB max) |
| `form-data` | ^4.0.5 | Multipart proxy to Terra Layer |
| `axios` | ^1.6.2 | HTTP client to unified ML service |
| `aws-sdk` | ^2.1491.0 | Optional S3 storage (auto-falls back to `server/uploads/`) |
| `cors` | ^2.8.5 | CORS origin enforcement (`CORS_ORIGIN`) |
| `helmet` | ^7.1.0 | Security HTTP headers |
| `express-rate-limit` | ^7.1.5 | 100 req / 15 min per IP on `/api/` |
| `express-validator` | ^7.0.1 | Request validation |
| `morgan` | ^1.10.0 | HTTP request logging (development) |
| `dotenv` | ^16.3.1 | Environment variable loading (`import 'dotenv/config'`) |

---

## Project Structure

```
server/
├── .env.example
├── .gitignore
├── package.json
└── src/
    ├── server.js                   # Express app setup + startup (port 5000)
    ├── config/
    │   ├── constants.js            # File upload rules & defaults
    │   └── db.js                   # Cached Mongoose MongoDB connection
    ├── routes/
    │   ├── authRoutes.js           # /api/auth
    │   ├── soilRoutes.js           # /api/soil
    │   ├── cropRoutes.js           # /api/crop
    │   ├── marketRoutes.js         # /api/market
    │   ├── fathomRoutes.js         # /api/fathom
    │   └── logisticsRoutes.js      # /api/logistics
    ├── controllers/
    │   ├── authController.js       # register, login, getMe, updateProfile
    │   ├── soilController.js       # Image upload + Terra proxy + SoilAnalysis DB save
    │   ├── fathomController.js     # Fathom proxy + CropPlan DB save + /plan-pdf proxy
    │   ├── logisticsController.js  # Logistics proxy + MarketAnalysis DB save
    │   ├── cropController.js       # Saved CropPlan queries & status updates
    │   └── marketController.js     # Saved MarketAnalysis queries
    ├── middleware/
    │   ├── auth.js                 # protect() & optionalProtect() JWT middleware
    │   ├── upload.js               # Multer JPEG/PNG memory upload
    │   ├── validation.js           # express-validator rules
    │   └── errorHandler.js         # JSON error handler
    ├── models/                     # User, SoilAnalysis, CropPlan, MarketAnalysis
    ├── services/                   # s3Service (S3 + local fallback), mlService, marketService
    ├── utils/                      # encryption (AES-256-CBC), logger, seedData
    └── scripts/
        └── initDb.js               # Database initialization & demo user seeding
```

---

## API Reference

### `GET /api/health`
Returns server status and timestamp.

### Authentication — `/api/auth`
| Method | Endpoint | Auth | Body / Notes |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` → returns user + JWT |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → returns user + JWT |
| `GET` | `/api/auth/me` | Bearer | Current user profile (`landSize`, `farmLocation`, etc.) |
| `PUT` | `/api/auth/profile` | Bearer | Update `{ name?, landSize?, farmLocation?, budget? }` |

### Soil Analysis — `/api/soil`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/soil/analyze` | Optional Bearer | `multipart/form-data`: `soilImage`, `lat`, `lon`, `survey` → proxies to `/terra/api/analyze` and saves `SoilAnalysis` |
| `GET` | `/api/soil` | Bearer | Paginated soil analyses for authenticated user |
| `GET` | `/api/soil/:id` | Bearer | Single soil analysis by `_id` |

### Fathom — `/api/fathom`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/fathom/recommend` | Optional Bearer | Proxies to `/fathom/recommend`; saves `CropPlan` when authenticated |
| `POST` | `/api/fathom/plan-pdf` | Optional Bearer | Proxies to `/fathom/plan-pdf` and streams `CropHub_Fathom_Plan.pdf` |

### Crop Plans — `/api/crop`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/crop/plan` | Bearer | Legacy crop plan creation |
| `GET` | `/api/crop/plans` | Bearer | Paginated active/saved `CropPlan` records |
| `GET` | `/api/crop/plans/:id` | Bearer | Single `CropPlan` by `_id` |
| `PATCH` | `/api/crop/plans/:id/status` | Bearer | Update status (`draft`, `active`, `completed`, `archived`) |

### Logistics — `/api/logistics`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/logistics/optimize` | Optional Bearer | Proxies to `/logistics/optimize`; saves `MarketAnalysis` when authenticated |
| `POST` | `/api/logistics/mandis/nearby` | Public | Proxies to `/logistics/mandis/nearby` |
| `GET` | `/api/logistics/crops` | Public | Proxies to `/logistics/crops` |
| `GET` | `/api/logistics/config/fees` | Public | Proxies to `/logistics/config/fees` |

### Market History — `/api/market`
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/market/analyze` | Bearer | Legacy market analysis |
| `GET` | `/api/market/analyses` | Bearer | Paginated `MarketAnalysis` records |
| `GET` | `/api/market/prices` | Bearer | Legacy crop price stub |

---

## Environment Variables

Copy `server/.env.example` to `server/.env` (gitignored):

| Variable | Required | Notes |
|---|---|---|
| `PORT` | Yes | Default `5000` |
| `NODE_ENV` | Yes | `development` or `production` |
| `MONGODB_URI` | Yes | MongoDB Atlas SRV or local URI |
| `JWT_SECRET` | Yes | Long random string |
| `JWT_EXPIRE` | Yes | Default `30d` |
| `ENCRYPTION_KEY` | Yes | **Exact 32 characters** (`aes-256-cbc` key) |
| `ENCRYPTION_IV` | Yes | **Exact 16 characters** (`aes-256-cbc` IV) |
| `TERRA_LAYER_URL` | Yes | Default `http://localhost:8000/terra` |
| `FATHOM_LAYER_URL` | Yes | Default `http://localhost:8000/fathom` |
| `LOGISTICS_LAYER_URL` | Yes | Default `http://localhost:8000/logistics` |
| `CORS_ORIGIN` | Yes | `http://localhost:8080` in dev; HTTPS client origin in production |
| `USE_LOCAL_STORAGE` | Optional | Set `true` to store soil images in `server/uploads/` without AWS S3 |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_S3_BUCKET` | Optional | Used when `USE_LOCAL_STORAGE` is not `true` and keys are non-placeholder |

---

## Scripts

```powershell
npm install      # install dependencies
npm run dev      # start with nodemon (auto-reload, port 5000)
npm start        # start in production mode (node src/server.js)
npm run seed     # seed demo user (runs src/scripts/initDb.js)
npm run init-db  # alias for seed
```
