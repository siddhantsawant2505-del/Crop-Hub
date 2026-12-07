# CropHub — Client

> React 18 · TypeScript 5.8 · Vite 5.4 · Tailwind CSS 3.4 · shadcn/ui

The **CropHub Client** is the browser-based UI for the CropHub agricultural intelligence platform. It guides a farmer through **Soil Analysis (Terra)**, **Crop-Mix Planning (Fathom)**, **Mandi Arbitrage (Logistics)**, **Live Dashboard**, **Saved Reports**, and **Farm Settings**, communicating with the Express API (`VITE_API_URL`, default `http://localhost:5000/api`).

---

## Quick Start (New Device)

1. **Install dependencies:**
   ```powershell
   cd client
   npm install
   ```
2. **Create `.env` from template:**
   ```powershell
   Copy-Item .env.example .env    # macOS/Linux: cp .env.example .env
   ```
   Verify `client/.env` contains:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
3. **Start the dev server** (requires `server` on port `5000` and `ml_service` on port `8000`):
   ```powershell
   npm run dev
   ```
   Open `http://localhost:8080`.

For full platform setup (including ML dataset downloads and model training), see the [root README](../README.md).

---

## Tech Stack

| Category | Library | Version | Purpose |
|---|---|---|---|
| Framework | React | 18.3.1 | UI rendering |
| Language | TypeScript | 5.8.3 | Type safety |
| Build tool | Vite + SWC | 5.4.19 | Dev server (`:8080`) & production bundle |
| Styling | Tailwind CSS | 3.4.17 | Utility styling + Emerald Ledger tokens |
| Components | shadcn/ui + Radix UI | latest | Accessible UI primitives |
| Animation | Framer Motion | 10.18.0 | Transitions and stagger animations |
| Routing | React Router DOM | 6.30.1 | SPA routing + page state hand-off |
| HTTP client | Axios | 1.13.6 | Shared `api` client with JWT interceptor |
| Server state | TanStack Query | 5.83.0 | Query provider |
| Forms & Validation | React Hook Form + Zod | 7.61.1 / 3.25.76 | Auth & form validation |
| Charts & Maps | Recharts / pigeon-maps | 2.15.4 / 0.22.1 | OpenStreetMap interactive mandi map |
| PDF export | jsPDF + jspdf-autotable | 4.2.1 / 5.0.7 | Client-side Terra report PDF export |
| Testing | Vitest + Playwright | 3.2.4 / 1.57.0 | Unit & E2E tests |

---

## Project Structure

```
client/
├── .env.example                    # Environment variable template (VITE_API_URL)
├── index.html                      # Vite HTML entry
├── vite.config.ts                  # Vite config (port 8080, @ alias)
├── tailwind.config.ts              # Emerald Ledger theme tokens
├── vitest.config.ts                # Vitest jsdom config
├── playwright.config.ts            # Playwright E2E config
└── src/
    ├── main.tsx                    # React DOM entry
    ├── App.tsx                     # Routes (public + protected inside AppLayout)
    ├── index.css                   # CSS custom properties & utility classes
    ├── context/
    │   └── AuthContext.tsx         # JWT session (localStorage/sessionStorage), refreshUser()
    ├── lib/
    │   ├── api.ts                  # Axios instance + authApi, soilApi, fathomApi, logisticsApi, cropApi, marketApi
    │   └── utils.ts                # cn() class helper
    ├── components/
    │   ├── AppLayout.tsx           # Sidebar + main viewport shell
    │   ├── AppSidebar.tsx          # Collapsible navigation & user menu
    │   ├── ProtectedRoute.tsx      # Auth guard → /login
    │   └── ui/                     # shadcn/ui primitives
    └── pages/
        ├── Landing.tsx             # Public hero & platform overview
        ├── Login.tsx               # Sign-in form ("Remember me" support)
        ├── Signup.tsx              # Registration form
        ├── Dashboard.tsx           # Open-Meteo live weather, active plans, market insights
        ├── TerraLayer.tsx          # Soil photo upload, survey, CNN report, PDF export
        ├── FathomLayer.tsx         # Budget/land/soil crop optimizer + server PDF export
        ├── Logistics.tsx           # Nearby APMC mandi map, fee waterfall, Google Maps links
        ├── Reports.tsx             # Saved Soil, CropPlan, and MarketAnalysis history
        ├── Settings.tsx            # Profile, farm GPS location, land size & budget editor
        └── NotFound.tsx            # 404 fallback
```

---

## Routing

| Path | Component | Auth Required | Description |
|---|---|---|---|
| `/` | `Landing` | No | Public landing page |
| `/login` | `Login` | No | Email + password sign-in |
| `/signup` | `Signup` | No | New account registration |
| `/dashboard` | `Dashboard` | Yes | Weather widget, active plans, market insights, quick actions |
| `/terra` | `TerraLayer` | Yes | Soil image upload + survey + AI diagnostic report |
| `/fathom` | `FathomLayer` | Yes | Crop-mix financial optimizer (from Terra or standalone) |
| `/logistics` | `Logistics` | Yes | Mandi discovery + profit waterfall (from Fathom or standalone) |
| `/reports` | `Reports` | Yes | Saved soil analyses, crop plans, and market analyses |
| `/settings` | `Settings` | Yes | Farm profile, GPS coordinates, land size, and budget |
| `*` | `NotFound` | — | Catch-all 404 |

---

## Authentication & HTTP Client (`src/lib/api.ts`)

* `AuthContext` stores the JWT under `crophub_token` and user JSON under `crophub_user` in `localStorage` (when "Remember me" is checked) or `sessionStorage`.
* Every call through `api` (`src/lib/api.ts`) attaches `Authorization: Bearer <token>` automatically and clears both storage locations on `401 Unauthorized`.
* All ML endpoints (`soilApi.analyze`, `fathomApi.recommend`, `fathomApi.downloadPlanPdf`, `logisticsApi.optimize`) go through the Express server at `VITE_API_URL`.

---

## Page Flows

1. **Dashboard (`/dashboard`)**: Fetches live weather from Open-Meteo using your saved `farmLocation` (defaults to Pune if unset), plus persisted plans (`GET /api/crop/plans`) and market insights (`GET /api/market/analyses`).
2. **Terra Layer (`/terra`)**: Uploads soil image (`multipart/form-data` via `POST /api/soil/analyze`) with GPS coordinates and wetness/texture survey; exports structured PDF via `jsPDF` and forwards `soil_type`, `soil_quality`, `lat`, and `lon` to `/fathom`.
3. **Fathom Layer (`/fathom`)**: Allows editing `soil_type` / `soil_quality` even when opened directly; displays allocations, `price_source`, `budget_utilization_pct`, `budget_exhausted` shortfall warnings, `budget_surplus_advisory`, server-generated PDF download (`POST /api/fathom/plan-pdf`), and forwards allocations to `/logistics`.
4. **Logistics (`/logistics`)**: Supports both Fathom allocations and standalone crop selection (`GET /api/logistics/crops`). Renders OpenStreetMap pins (`pigeon-maps`), a complete profit waterfall (`Gross Revenue − Transport − Mandi Rent − Commission − Labor/Misc = Mandi Net Payout − Cultivation Cost = True Net Profit`), full comparison table, and Google Maps directions links.

---

## Scripts & Testing

Run from `client/`:

| Script | Command | Description |
|---|---|---|
| `dev` | `npm run dev` | Start Vite dev server at `http://localhost:8080` |
| `build` | `npm run build` | Production bundle → `client/dist/` |
| `build:dev` | `npm run build:dev` | Unminified development build |
| `preview` | `npm run preview` | Preview production bundle locally |
| `lint` | `npm run lint` | Run ESLint |
| `test` | `npm test` | Run Vitest unit tests (`vitest run`) |
| `test:watch` | `npm run test:watch` | Run Vitest in watch mode |

For E2E tests (with dev server running):
```powershell
npx playwright test
```

---

## Online Production Build

1. Set `VITE_API_URL=https://<your-server-domain>/api` in `client/.env` (or your hosting provider's build env vars).
2. Run `npm run build` and deploy `client/dist/` to Vercel, Netlify, or Nginx with SPA fallback rewrites (`/* -> /index.html`).
3. Ensure the site is served over **HTTPS** so browser Geolocation works in production.
