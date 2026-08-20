# Soil Health Intelligence Dashboard — PRD

> **Version:** 1.0 | **Date:** March 2026 | **Developer:** Solo | **Budget:** $0/month (free-tier only)

---

## 1. Problem Statement

Soil data from authoritative sources (iSDAsoil, SoilGrids, HWSD v2) exists in fragmented, hard-to-access formats with different resolutions, depth layers, units, and coverage areas. No single tool lets users query, compare, and analyze these sources side-by-side through an intuitive interface.

Researchers need uncertainty data and cross-source agreement to assess reliability. Agricultural practitioners need actionable outputs like degradation risk scores. Both need export capabilities for reports and decision-making.

## 2. Product Vision

A production-grade analytical dashboard that unifies three authoritative soil data sources into a single workspace — featuring a smart natural-language search bar, rich metrics panels, and an interactive map — enabling soil analysis, cross-source comparison, and professional report generation — running entirely on free-tier infrastructure.

## 3. Target Users

| Persona | Needs | Key Features |
|---------|-------|--------------|
| **Soil scientist / Researcher** | Data accuracy, uncertainty quantification, methodology transparency, cross-source validation | Uncertainty layers, source agreement heatmap, temporal comparison, custom property calculator |
| **Agronomist / Extension worker** | Actionable insights, simple UX, downloadable reports for field teams | Degradation risk index, PDF export, natural language search, bookmarkable URLs |
| **Policy analyst / NGO** | Regional summaries, visual evidence for proposals | Polygon zonal statistics, side-by-side maps, CSV export |

## 4. Data Sources

| Source | Resolution | Coverage | API | Auth | Depth Layers |
|--------|-----------|----------|-----|------|-------------|
| **iSDAsoil** | 30m | Africa only | REST + COG | API key (free) | 0-20, 20-50 cm |
| **SoilGrids** | 250m | Global | REST + WCS/WMS | None | 6 layers (0-200 cm) |
| **HWSD v2** | ~1 km | Global | Bulk download | None | Topsoil (0-30), Subsoil (30-100 cm) |

**Key design constraints from source differences:**
- iSDAsoil auto-disabled outside Africa with clear messaging
- SoilGrids values are scaled integers (pH*10, etc.) — normalization layer required
- HWSD has no API — requires COG pre-processing, upload to object storage, and SMU attribute joins
- HWSD provides no uncertainty data — UI handles gracefully
- Depth slider uses nearest-layer matching across sources with explicit labels

## 5. Technology Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| **Framework** | Next.js 14+ (App Router) | SSR + API routes in one package. *Alternative: Remix, SvelteKit* |
| **Language** | TypeScript | Type safety across complex data model |
| **Map engine** | MapLibre GL JS | Free Mapbox fork, no token limits |
| **Map tiles** | OpenFreeMap / Protomaps | No API key, unlimited requests |
| **Drawing** | @mapbox/mapbox-gl-draw | Polygon drawing on MapLibre |
| **Geometry** | Turf.js | Client-side area calculations |
| **Charts** | Recharts + D3.js | Depth profiles, histograms |
| **Styling** | Tailwind CSS | Utility-first |
| **State** | Zustand + URL params | Lightweight state + bookmarkable URLs |
| **PDF export** | jsPDF + html2canvas | Client-side, no server needed |
| **Database** | Supabase PostgreSQL + PostGIS | 500MB free. *Alternative: Neon, PlanetScale* |
| **Cache** | Upstash Redis | 10K cmds/day free. *Alternative: Vercel KV* |
| **File storage** | Cloudflare R2 | 10GB free, zero egress. *Alternative: Supabase Storage* |
| **Raster processing** | Python + GDAL + Rasterio (serverless) | Industry standard for geospatial raster ops |
| **Hosting** | Vercel (Hobby) | Auto-deploy from GitHub. *Alternative: Netlify, Cloudflare Pages* |
| **CI/CD** | GitHub Actions | 2000 mins/month free |
| **Monitoring** | Vercel Analytics + Sentry (free) | Performance + error tracking |
| **DNS** | Cloudflare DNS | Free DDoS protection |

**Free-tier limits to watch:**

| Service | Limit | Expected Usage | Mitigation |
|---------|-------|---------------|------------|
| Vercel | 100GB BW/mo | ~5-15GB | CDN caching |
| Supabase | 500MB DB | ~50-200MB | Archive old cache |
| Upstash | 10K cmds/day | ~2-5K | Aggressive TTL, client cache |
| R2 | 10GB storage | ~3GB | COG format |
| Vercel Functions | 10s timeout | Large polygons risk this | Downsample, split invocations |

Comfortable for 50-200 daily active users. First paid upgrade: Vercel Pro ($20/mo) if growth exceeds that.

## 6. Application Layout & Interaction Model

### 6.1 Three-Panel Layout

```
┌──────┬────────────────────────┬────────────────────────┐
│      │ 🔍 "soil health in     │                        │
│      │    Nairobi..."         │                        │
│      ├────────────────────────┤                        │
│  D   │                        │                        │
│  a   │  ┌─────┐ ┌─────┐      │       MAP              │
│  s   │  │ pH  │ │ SOC │      │      (MapLibre)        │
│  h   │  │ 5.8 │ │12.3 │      │                        │
│  b   │  └─────┘ └─────┘      │    [soil overlays]     │
│  o   │  ┌─────┐ ┌─────┐      │                        │
│  a   │  │Clay │ │ CEC │      │         📍              │
│  r   │  │ 32% │ │18.4 │      │                        │
│  d   │  └─────┘ └─────┘      │                        │
│      │                        │                        │
│      │  Depth Profile         ├────────────────────────┤
│  A   │  ┌────────────────┐    │  Source: iSDA ▼        │
│  n   │  │▓▓▓▒▒░░░░       │    │  Property: pH ▼       │
│  a   │  └────────────────┘    │  Depth: [===|===] 0-20 │
│  l   │                        │  Layers: □ Uncert.     │
│  y   │  Comparison Table      │          □ Degrad.     │
│  s   │  ┌────────────────┐    │          □ Agreement   │
│  i   │  │iSDA │ SG │ HW  │    │                        │
│  s   │  │5.8  │5.9 │6.0  │    │  [Draw polygon]       │
│      │  └────────────────┘    │  [Toggle split view]   │
│  R   │                        │                        │
│  e   │  Risk: Medium (42/100) │                        │
│  p   │  ██████████░░░░░░░░░░  │                        │
│  o   │                        │                        │
│  r   │                        │                        │
│  t   │                        │                        │
│  s   │                        │                        │
│      │                        │                        │
│  ⚙   │                        │                        │
│      │                        │                        │
└──────┴────────────────────────┴────────────────────────┘
  Nav       Center (Metrics)          Right (Map)
```

**Left sidebar — Navigation (collapsible to icons)**
| Page | Purpose |
|------|---------|
| **Dashboard** | Main view — KPI cards, depth chart, comparison table, risk score |
| **Analysis** | Polygon drawing, zonal statistics, histogram, multi-source zonal comparison |
| **Reports** | Saved/generated reports list, PDF preview, CSV download history |
| **Settings** | Source preferences, degradation weight config, theme, map tile source, formula library |

**Center panel — Metrics & Data (collapsible)**
- Smart search bar at top (see 6.2)
- KPI cards (pH, SOC, Clay, CEC — or user-configured)
- Depth profile chart with uncertainty bands
- Source comparison table (3-column)
- Degradation risk score with component breakdown
- Scrollable, all widgets contextual to current query/selection

**Right panel — Map & Controls (collapsible)**
- MapLibre GL JS with soil property overlays
- Map controls: source selector, property dropdown, depth slider, layer toggles
- Drawing tools (polygon, point marker)
- Split-view toggle for side-by-side source comparison
- Legend (dynamic based on active layer)

**All three panels are independently collapsible/resizable.** Double-click a divider to collapse. On tablet, center and map stack vertically. On mobile, tab-based switching between panels.

### 6.2 Smart Search Bar (Natural Language Input)

Replaces the traditional lat/lng coordinate input and geocoder. Users type natural queries and get intelligent suggestions.

**Input examples:**
- `"soil health in Nairobi"` → geocodes to (-1.28, 36.82), queries all sources, populates dashboard
- `"compare pH across Kenya highlands"` → sets region, opens comparison view
- `"degradation risk near Lake Victoria"` → zooms map, shows risk overlay
- `"SOC at -1.28, 36.82"` → direct coordinate query (still supported)
- `"clay content in Sahel region"` → polygon query over known region

**Behavior:**
1. User types in search bar → debounced suggestions appear as dropdown
2. Suggestions include: place matches (Nominatim geocoding), property queries, comparison prompts, risk assessments
3. On selection or Enter: map navigates, query fires, all panels populate
4. Search history saved locally for quick re-access
5. Map click still works as a shortcut — clicking the map fills the search bar with the coordinate and triggers the same flow

**Implementation approach:**
- Parse input with a lightweight intent classifier (regex + keyword matching, no LLM needed for v1)
- Intent categories: `location_query`, `property_query`, `comparison`, `risk_assessment`, `region_analysis`
- Nominatim geocoding for place name resolution
- Known region library (Sahel, East Africa, etc.) for region-based queries
- Fallback: treat as plain geocoder search if no intent matches

## 7. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (Client)                      │
│  Next.js React App + MapLibre + Zustand + Turf.js       │
│  3-panel layout (nav | metrics | map)                    │
│  Smart search bar (intent parser + Nominatim)            │
│  jsPDF/html2canvas (PDF) · math.js (formulas)           │
│  URL state for bookmarkable views                        │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│              Vercel Serverless Functions                  │
│                                                          │
│  Next.js API Routes (TS)     Python Functions (GDAL)     │
│  ├─ /api/query               ├─ /api/zonal               │
│  ├─ /api/tiles/[source]      ├─ /api/tiles (HWSD COG)    │
│  ├─ /api/export              └─ zonal_stats.py            │
│  └─ /api/health                                          │
│                                                          │
│  Source connectors: iSDAsoil · SoilGrids · HWSD          │
│  → Promise.allSettled() parallel queries                  │
│  → Unified schema normalization                          │
└──┬──────────────┬───────────────┬───────────────────────┘
   │              │               │
   ▼              ▼               ▼
┌────────┐  ┌──────────┐  ┌──────────────┐
│Upstash │  │ Supabase │  │Cloudflare R2 │
│ Redis  │  │PostGIS DB│  │  HWSD COGs   │
│(cache) │  │(polygons,│  │  (~3GB)      │
│        │  │bookmarks)│  │              │
└────────┘  └──────────┘  └──────────────┘
```

**Request flow (smart search query):**
1. User types `"soil health in Nairobi"` in search bar
2. Intent parser extracts: intent=`location_query`, place=`Nairobi`, properties=`all`
3. Nominatim geocodes `Nairobi` → (-1.28, 36.82)
4. Frontend calls `/api/query?lat=-1.28&lng=36.82&sources=isda,soilgrids,hwsd`
5. API checks Upstash Redis cache (key: `query:{lat}:{lng}`)
6. Cache miss → fire 3 parallel requests via source connectors
7. Normalize responses to unified schema (handle unit conversions, depth mapping)
8. Cache result (TTL: 24hr), return to frontend
9. Map navigates to Nairobi with pin, center panel populates (KPI cards, charts, comparison table)

**Unified data schema:**
```typescript
interface SoilQueryResult {
  source: 'isda' | 'soilgrids' | 'hwsd';
  lat: number;
  lng: number;
  properties: {
    [key: string]: {
      value: number;
      unit: string;
      depth: { from: number; to: number };
      uncertainty?: { q05: number; q95: number };
    };
  };
  metadata: { resolution: string; timestamp: string; version: string };
}
```

## 8. Project Structure

Monorepo with clear `frontend/` and `backend/` separation. The frontend is a Next.js app handling UI and client-side logic. The backend handles API routes, data source connectors, raster processing, and database concerns.

```
soilhealth-io/
├─ frontend/                         # Next.js application
│   ├─ app/                          # App Router pages
│   │   ├─ layout.tsx                 # Root layout + sidebar nav + providers
│   │   ├─ page.tsx                   # Redirect to /dashboard
│   │   ├─ dashboard/
│   │   │   └─ page.tsx               # Main view (KPIs, charts, map)
│   │   ├─ analysis/
│   │   │   └─ page.tsx               # Polygon analysis & zonal stats
│   │   ├─ reports/
│   │   │   └─ page.tsx               # Saved reports & export history
│   │   └─ settings/
│   │       └─ page.tsx               # Preferences, weights, theme, formula library
│   ├─ components/
│   │   ├─ layout/
│   │   │   ├─ sidebar.tsx            # Collapsible icon nav (Dashboard, Analysis, Reports, Settings)
│   │   │   ├─ center-panel.tsx       # Metrics/data panel (collapsible, scrollable)
│   │   │   └─ map-panel.tsx          # Map + controls panel (collapsible)
│   │   ├─ search/
│   │   │   ├─ smart-search-bar.tsx   # NL search input + suggestion dropdown
│   │   │   └─ intent-parser.ts       # Regex/keyword intent classification
│   │   ├─ map/                      # MapLibre, layers, draw tool, controls
│   │   ├─ panels/                   # KPI cards, comparison table, risk score
│   │   ├─ charts/                   # Depth profile, histogram, time series
│   │   └─ ui/                      # Shared primitives (buttons, toggles, etc.)
│   ├─ lib/
│   │   ├─ api-client.ts             # Typed fetch wrapper for backend API calls
│   │   ├─ regions.ts                # Known region boundaries (Sahel, East Africa, etc.)
│   │   ├─ calculator.ts             # Custom property expression engine (math.js, client-side)
│   │   └─ url-state.ts              # URL serialization/deserialization for bookmarkable views
│   ├─ stores/
│   │   ├─ dashboard-store.ts        # Zustand: source, property, coordinates, depth, panel states
│   │   ├─ search-store.ts           # Zustand: search history, current query
│   │   └─ map-store.ts              # Zustand: viewport, active layers, drawn polygons
│   ├─ public/                       # Static assets (icons, logos)
│   ├─ next.config.js
│   ├─ tailwind.config.js
│   ├─ tsconfig.json
│   └─ package.json
│
├─ backend/                          # API server + data processing
│   ├─ api/                          # Next.js API routes (deployed as serverless functions)
│   │   ├─ query/route.ts            # Soil data query endpoint
│   │   ├─ search/route.ts           # Smart search: intent parsing + Nominatim geocoding
│   │   ├─ zonal/route.ts            # Polygon zonal stats (delegates to Python)
│   │   ├─ tiles/[source]/route.ts   # Dynamic tile serving
│   │   ├─ export/route.ts           # CSV/PDF export
│   │   └─ health/route.ts           # Per-source health check
│   ├─ connectors/
│   │   ├─ isda.ts                   # iSDAsoil: REST + COG, API key auth, rate limiting
│   │   ├─ soilgrids.ts              # SoilGrids: REST + WMS, unit conversion
│   │   ├─ hwsd.ts                   # HWSD v2: R2 COG read + Redis SMU attribute join
│   │   └─ index.ts                  # Unified connector interface + parallel executor
│   ├─ services/
│   │   ├─ cache.ts                  # Upstash Redis wrapper (query cache, rate limits, HWSD lookup)
│   │   ├─ normalizer.ts             # Response normalization to unified schema
│   │   ├─ degradation.ts            # Risk index calculations
│   │   └─ intent-parser.ts          # Server-side search intent classification
│   ├─ schema/
│   │   └─ types.ts                  # Unified SoilQueryResult types (shared with frontend)
│   ├─ python/
│   │   ├─ zonal_stats.py            # GDAL-based polygon analysis (rasterio.mask + numpy)
│   │   ├─ tile_server.py            # COG tile generation + colorization
│   │   ├─ agreement.py              # Source agreement CV computation
│   │   └─ requirements.txt
│   ├─ tsconfig.json
│   └─ package.json
│
├─ shared/                           # Shared types & constants (used by both frontend + backend)
│   ├─ types.ts                      # SoilQueryResult, SoilProperty, DepthLayer, etc.
│   ├─ constants.ts                  # Property names, units, depth mappings, source metadata
│   └─ package.json
│
├─ supabase/                         # Database migrations & seed data
│   ├─ migrations/
│   └─ seed.sql
├─ .github/workflows/                # CI/CD pipelines
│   ├─ ci.yml                        # Lint + type check + test on PR
│   └─ deploy.yml                    # Vercel deploy on main
├─ .env.example                      # Template for environment variables
├─ turbo.json                        # Turborepo config (monorepo task runner)
└─ package.json                      # Root workspace config
```

## 9. Feature Roadmap

### Phase 0: Foundation (Weeks 1-3) — CRITICAL

**Goal:** Project skeleton, infrastructure, base map, and connector stubs.

#### Week 1 — Scaffold & Infrastructure
- [ ] Create GitHub repo with branch protection, PR template
- [ ] Scaffold Next.js project (TypeScript + Tailwind + App Router)
- [ ] Install all frontend deps (MapLibre, Recharts, Zustand, Turf.js, etc.)
- [ ] Set up Supabase project, enable PostGIS, create schema (polygons, bookmarks, cache tables)
- [ ] Set up Upstash Redis instance
- [ ] Create Cloudflare R2 bucket for HWSD tiles
- [ ] Configure `.env.local` with all keys
- [ ] Connect Vercel to GitHub, configure auto-deploy
- [ ] Set up GitHub Actions CI: lint + type check on PR

#### Week 2 — 3-Panel Layout & Base Map
- [ ] 3-panel layout: collapsible sidebar nav | center metrics panel | right map panel
- [ ] Sidebar navigation: Dashboard, Analysis, Reports, Settings pages (icon + label, collapsible to icons)
- [ ] Panel resize handles + collapse/expand on double-click
- [ ] Dark theme design system (CSS variables + Tailwind config)
- [ ] MapLibre GL JS integration with OpenFreeMap basemap tiles (right panel)
- [ ] Smart search bar component in center panel header (placeholder UI, no intent parsing yet)
- [ ] Source switcher tabs (iSDAsoil / SoilGrids / HWSD) in map controls
- [ ] Empty KPI card components (4 cards with skeleton loaders) in center panel
- [ ] Empty comparison table component in center panel
- [ ] Empty depth profile chart (Recharts) in center panel
- [ ] Zustand store: source selection, active property, coordinates, panel visibility states
- [ ] Responsive breakpoints: desktop (3-panel), tablet (stacked), mobile (tabbed)

#### Week 3 — HWSD Processing & Connector Stubs
- [ ] Download HWSD v2 dataset from IIASA
- [ ] Convert HWSD rasters to COG format (`gdal_translate -of COG`)
- [ ] Extract HWSD SQLite attribute table, clean data
- [ ] Upload COG tiles to Cloudflare R2
- [ ] Load HWSD lookup table into Upstash Redis (hash map of ~30K SMU entries)
- [ ] Test COG tile read from R2 via HTTP range request
- [ ] Write HWSD connector stub (raster read + attribute join)
- [ ] Write iSDAsoil connector stub (auth + point query)
- [ ] Write SoilGrids connector stub (point query + unit conversion)

**Exit criteria:**
- Dashboard loads with dark theme, 3-panel layout, map centered on Africa, empty metric panels
- Sidebar nav switches between Dashboard, Analysis, Reports, Settings pages
- All 3 panels collapse/expand independently
- Smart search bar renders in center panel (static UI, no backend yet)
- Source tabs switch and update store state
- MapLibre renders with OpenFreeMap tiles
- Vercel auto-deploys on push to main
- All 3 connector stubs return mock data in unified schema
- HWSD COGs accessible from R2 via HTTP range requests
- CI runs TypeScript + lint checks on every PR

---

### Phase 1: Data & Analysis (Weeks 4-10) — CRITICAL

**Goal:** Live data from all 3 sources, point query UI, uncertainty visualization, temporal comparison.

#### Weeks 4-6 — Live API Integration
- [ ] Build `/api/query` route with source, lat, lng, property params
- [ ] **iSDAsoil connector (full):**
  - REST JSON endpoint for point queries (primary), COG fallback for missing properties
  - API key auth via `X-API-Key` header
  - Rate limiter: token-bucket in Upstash Redis (100 req/min), exponential backoff for overflow
  - WMS tile source config for MapLibre (direct, no proxy)
  - Cache: `isda:{lat}:{lng}:{property}:{depth}` with 24hr TTL
- [ ] **SoilGrids connector (full):**
  - `/soilgrids/v2.0/properties/query` endpoint, returns mean + Q5/Q50/Q95
  - Unit conversion table: pH*10, SOC*10, etc. — comprehensive mapping per property
  - WMS tile source for MapLibre
  - Courtesy throttling: max 50 concurrent requests
- [ ] **HWSD connector (full):**
  - Python serverless function: read COG from R2, extract SMU ID at coordinate
  - Redis hash lookup: `HSET hwsd:smu:{id}` → soil properties
  - On-the-fly tile generation: Python reads COG, colorizes, returns PNG
- [ ] Response normalization layer (unified schema conversion)
- [ ] Parallel query executor: `Promise.allSettled()` with per-source error handling
- [ ] Upstash Redis caching for normalized responses (TTL: 24hr)
- [ ] Error handling: source-specific error states, fallback messages
- [ ] Health check endpoint: `/api/health` with per-source status

#### Week 7 — Smart Search & Query UI
- [ ] Intent parser: regex/keyword classifier for `location_query`, `property_query`, `comparison`, `risk_assessment`, `region_analysis`
- [ ] Nominatim geocoding integration for place name resolution
- [ ] Known regions library (`lib/regions.ts`): Sahel, East Africa, West Africa, Southern Africa, etc.
- [ ] Search suggestion dropdown: place matches, property queries, comparison prompts
- [ ] Search → query dispatcher: parse intent, geocode, call `/api/query` with all active sources
- [ ] `/api/search` route: intent parsing + geocoding backend
- [ ] Map click handler: clicking map fills search bar with coordinates, triggers same query flow
- [ ] Results in center panel: 3-column comparison (one per source)
- [ ] Loading states: skeleton loaders per source (async arrival)
- [ ] Error states: per-source error badges with retry button
- [ ] Auto-detect Africa: disable iSDAsoil for non-African coords (Turf.js)
- [ ] Map marker + popup: show key values (pH, SOC, Clay)
- [ ] KPI cards: populate with real values from active source
- [ ] Search history: save recent queries locally for quick re-access

#### Weeks 8-9 — Uncertainty / Confidence Layers
- [ ] Extend schema with uncertainty fields (q05, q95)
- [ ] SoilGrids: extract Q5/Q95 from existing response
- [ ] iSDAsoil: fetch prediction interval COG layers
- [ ] Depth profile chart: shaded confidence band (Recharts Area)
- [ ] Point query display: `5.8 pH [5.2-6.3]` format
- [ ] Map uncertainty overlay: toggle shows Q95-Q05 width
- [ ] Uncertainty color scale: warm = high uncertainty, cool = low
- [ ] HWSD: "No uncertainty data available" indicator
- [ ] Cross-source disagreement flag: warning when confidence intervals don't overlap

#### Weeks 9-10 — Temporal Comparison
- [ ] Catalog available temporal snapshots per source
- [ ] SoilGrids: query v1 vs v2 for same location
- [ ] Time series chart component (Recharts)
- [ ] Change magnitude indicator (% change between versions)
- [ ] Version selector dropdown per source
- [ ] HWSD: "Static dataset — no temporal data" indicator
- [ ] Honesty labels: distinguish model version change from actual soil change

**Exit criteria:**
- Point query at Nairobi (-1.28, 36.82) returns real values from all 3 sources within 5 seconds
- Point query at London (51.5, -0.12) returns SoilGrids + HWSD; iSDAsoil shows "Africa only"
- Cached queries return in <500ms
- Uncertainty bands display on depth profile chart for iSDAsoil and SoilGrids
- Map uncertainty overlay toggles on/off with correct color scale
- SoilGrids temporal comparison shows v1 vs v2 differences
- Health endpoint shows green/red status per source

---

### Phase 2: UX & Interactivity (Weeks 11-17) — HIGH

**Goal:** Polygon analysis, export, side-by-side maps, depth slider, degradation risk index.

#### Weeks 11-12 — Draw-a-Polygon & Zonal Statistics
- [ ] Install + configure `@mapbox/mapbox-gl-draw` on MapLibre
- [ ] Drawing modes: click-to-place vertices + freehand
- [ ] Polygon area calculation with Turf.js (display in sq km)
- [ ] Area limit: reject polygons >10,000 sq km
- [ ] API route: `/api/zonal` with GeoJSON polygon + source + property
- [ ] Python serverless function: GDAL zonal statistics via `rasterio.mask` + numpy
- [ ] Per-source zonal implementation (iSDAsoil, SoilGrids, HWSD)
- [ ] Downsampling strategy: resample to 250m for >100 sq km, 1km for >1,000 sq km
- [ ] Results panel: stats table (min, max, mean, median, std dev)
- [ ] Histogram chart: 20-bin distribution within polygon
- [ ] Multi-source zonal comparison side-by-side
- [ ] Save/load polygons to Supabase PostGIS
- [ ] Progress indicator for long-running analyses

**Technical note:** Vercel's 10s function timeout is the main risk. Mitigations: downsample large polygons, split across multiple invocations with Supabase status tracking, cache results keyed by polygon hash.

#### Week 13 — Export (CSV + PDF)
- [ ] CSV serializer: comparison table + zonal stats to CSV
- [ ] CSV download via `Blob + URL.createObjectURL`
- [ ] PDF template: hidden HTML div with report layout
- [ ] Map snapshot: `MapLibre.getCanvas()` capture
- [ ] `html2canvas` → `jsPDF` pipeline for multi-page PDF
- [ ] PDF contents: header, map snapshot, comparison table, depth chart, zonal stats, data quality notes, disclaimer
- [ ] Export button dropdown: CSV / PDF options on every panel

#### Weeks 14-15 — Side-by-Side Map View
- [ ] Split-screen layout with draggable divider
- [ ] Second MapLibre instance with independent source selection
- [ ] Viewport sync: bidirectional `moveend`/`zoomend` listeners (<50ms delay)
- [ ] Source selector dropdown per panel
- [ ] Synchronized cursor crosshair across both maps
- [ ] Shared legend with per-panel toggle
- [ ] Difference overlay mode: (Source A - Source B) heatmap
- [ ] Toggle: single map / side-by-side mode
- [ ] Mobile fallback: stacked vertical or single map with toggle (WebGL context check)

#### Week 16 — Depth Profile Slider
- [ ] Depth slider component with labeled stops per source
- [ ] Depth-to-tile-layer mapping per source
- [ ] Map raster layer swap on slider change (with crossfade)
- [ ] Depth normalization mapping across sources (nearest-layer matching)
- [ ] Active depth indicator on all panels
- [ ] Depth animation: play/pause auto-scrubs through layers

**Depth layer mapping:**

| iSDAsoil | SoilGrids | HWSD v2 |
|----------|-----------|---------|
| 0-20 cm | 0-5, 5-15, 15-30 cm | Topsoil (0-30 cm) |
| 20-50 cm | 30-60, 60-100 cm | Subsoil (30-100 cm) |
| — | 100-200 cm | — |

#### Week 17 — Land Degradation Risk Index
- [ ] Download SRTM 30m DEM tiles, process to slope layer (`gdaldem slope`)
- [ ] Upload slope COGs to R2
- [ ] Implement degradation index formula in `lib/degradation.ts`
- [ ] Fetch SOC, clay, pH, slope for location/polygon
- [ ] Compute composite risk score (0-100)
- [ ] Map overlay: 4-class risk layer (Low/Medium/High/Critical)
- [ ] Point query integration: show score with component breakdown
- [ ] Methodology documentation panel (expandable)
- [ ] Configurable weights in settings panel

**Degradation Risk Index (DRI) formula:**
```
DRI = (0.40 x SOC_risk) + (0.20 x Texture_risk) + (0.25 x Slope_risk) + (0.15 x pH_risk)
```
- **SOC_risk:** <1% = 100, 1-2% = 70, 2-4% = 40, >4% = 10
- **Texture_risk:** Sand >80% = 90, >60% = 60, balanced = 20, Clay >60% = 40
- **Slope_risk:** >30deg = 100, 15-30 = 70, 5-15 = 30, <5 = 10
- **pH_risk:** <4.5 or >9.0 = 90, 4.5-5.5 or 8.0-9.0 = 50, 5.5-8.0 = 10

Classification: 0-25 Low (green), 25-50 Medium (yellow), 50-75 High (orange), 75-100 Critical (red). Weights are user-configurable.

**Exit criteria:**
- Polygon drawn → zonal stats from all 3 sources within 15 seconds
- CSV downloads properly formatted comparison data
- PDF generates client-side with map snapshot + charts + tables
- Side-by-side maps sync pan/zoom with <50ms delay
- Depth slider updates map tiles and all panels
- Degradation risk index displays on map and in point query results
- All features work within Vercel free-tier limits

---

### Phase 3: Technical / Pro Features (Weeks 18-23) — MEDIUM

**Goal:** Source agreement heatmap, custom property calculator, bookmarkable/shareable state.

#### Weeks 18-19 — Source Agreement Heatmap
- [ ] Define agreement metric: Coefficient of Variation (CV) across sources per grid cell (~1km)
- [ ] Resample all sources to common grid (~1km, matching HWSD) via GDAL
- [ ] Python function: compute CV raster across 2-3 source rasters
- [ ] Generate agreement COG tiles, upload to R2
- [ ] Tile endpoint with custom color ramp
- [ ] MapLibre overlay: toggle agreement layer on/off
- [ ] Legend: Strong agree (<10% CV, green) → Strong disagree (>50% CV, red)
- [ ] Click drill-down: show per-source values at any agreement point
- [ ] Region filter: agreement within a drawn polygon only
- [ ] Pre-compute for top 5 properties (pH, SOC, Clay, Sand, N)

**For 2-source overlap (outside Africa):** use pairwise relative difference instead of CV.

#### Weeks 20-21 — Custom Property Calculator
- [ ] Install math.js for expression parsing
- [ ] Variable binding: map source properties to formula variables
- [ ] Expression evaluator with unit validation
- [ ] Formula editor UI: text input with property autocomplete
- [ ] Syntax validation with real-time error highlighting
- [ ] Built-in formula library:
  - C:N Ratio = `SOC / N`
  - Available Water Capacity = Saxton-Rawls pedotransfer function
  - CEC per Clay = `CEC / clay%`
  - Base Saturation Index = `(Ca + Mg + K + Na) / CEC * 100`
- [ ] Apply formula to point query results
- [ ] Apply formula across polygon (zonal stats on derived property)
- [ ] Save/load custom formulas to Supabase (per anonymous user)
- [ ] Display derived property in depth profile chart

#### Weeks 22-23 — Bookmarkable State + Polish
- [ ] URL state serialization: lat, lng, zoom, source, property, depth
- [ ] Layer state encoding: active overlays
- [ ] Polygon serialization: compress GeoJSON with LZ-string
- [ ] Custom formula encoding in URL
- [ ] Share button with copy-to-clipboard + toast confirmation
- [ ] URL parsing + full state restoration on page load
- [ ] Long URL fallback: store state in Supabase, use 6-char short code
- [ ] Open Graph meta tags with map snapshot preview
- [ ] Browser history: back/forward navigates between states
- [ ] Unit tests: round-trip encode/decode for all state combinations

**URL schema:** `/dashboard?lat=-1.28&lng=36.82&z=10&src=isda&prop=soc&d=0-20&layers=uncertainty,degradation&formula=SOC/N&poly=<lz-compressed>`

**Exit criteria:**
- Agreement heatmap correct for pH, SOC, Clay across Africa
- Custom formula `SOC/N` computes and displays in all panels
- Bookmarked URL restores exact dashboard state (location, layers, polygon)
- Shared URLs work for first-time visitors
- All features within free-tier limits

---

## 10. Testing Strategy

| Layer | Tool | Purpose |
|-------|------|---------|
| Unit | Jest + React Testing Library | Connectors, schema normalization, formula parser, URL serialization |
| Integration | Playwright | End-to-end browser flows |
| API | Jest + MSW (Mock Service Worker) | API routes with mocked sources |
| Visual | Playwright screenshots | UI regression detection |
| Performance | Lighthouse CI (GitHub Actions) | Automated perf benchmarks |

**Critical test areas:**
- Source connector mocks: success, timeout, rate limit, malformed data, empty results
- SoilGrids unit conversion: verify pH 58 → 5.8, SOC 123 → 12.3 g/kg
- HWSD SMU lookup: correct attribute join for known IDs
- Degradation index: validated against 5 manually calculated reference profiles
- URL state: round-trip encode/decode for all parameter combinations

**Data validation protocol (before each phase ships):**
- 20 reference points across Africa (5 East, 5 West, 5 South, 5 Sahel)
- Query via dashboard AND independently via QGIS + direct API
- Values must match within tolerance (0.01 pH, 0.1 SOC g/kg)

## 11. Performance Targets

| Operation | Cold | Cached |
|-----------|------|--------|
| Point query (single source) | <3s | <300ms |
| Point query (all 3 sources) | <5s | <500ms |
| Polygon zonal stats (<100 sq km) | <15s | <3s |
| Map tile load | <1s | <200ms (CDN) |
| Depth slider layer swap | <500ms | <100ms |
| PDF report generation | <10s | N/A (client) |
| URL state restoration | <2s | N/A |

## 12. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| iSDAsoil API changes/downtime | Medium | High | 24hr cache TTL, circuit breaker, health monitor |
| Vercel 10s function timeout on large polygons | High | High | Downsample, split invocations, cache results |
| HWSD file size slows R2 reads | Medium | Medium | Pre-process into small COG tiles with spatial index |
| Upstash 10K cmds/day limit | Medium | Medium | Aggressive TTL, batch reads, client-side cache |
| Resolution mismatch misleads users | Medium | High | Clear UI labels, tooltips, disable pixel comparison across sources |
| Dual MapLibre GPU memory on mobile | High | Medium | Detect WebGL failure, fall back to single map |
| SoilGrids unit scaling errors | Medium | High | Comprehensive unit test suite, QGIS validation |
| User misinterprets uncertainty data | Medium | High | Contextual tooltips, methodology docs, clear labeling |

## 13. Timeline Summary

| Week | Milestone | Phase |
|------|-----------|-------|
| 1 | Project scaffold + infra setup | Phase 0 |
| 2 | 3-panel layout + base map (dark theme) | Phase 0 |
| 3 | HWSD processing + all connector stubs | Phase 0 |
| 4-6 | All 3 source connectors live + caching | Phase 1 |
| 7 | Smart search bar + query UI | Phase 1 |
| 8-9 | Uncertainty / confidence layers | Phase 1 |
| 10 | Temporal comparison + Phase 1 validation | Phase 1 |
| 11-12 | Draw-a-polygon + zonal statistics | Phase 2 |
| 13 | Export (CSV + PDF) | Phase 2 |
| 14-15 | Side-by-side map view | Phase 2 |
| 16 | Depth profile slider | Phase 2 |
| 17 | Degradation risk index + Phase 2 UAT | Phase 2 |
| 18-19 | Source agreement heatmap | Phase 3 |
| 20-21 | Custom property calculator | Phase 3 |
| 22-23 | Bookmarkable state + final polish | Phase 3 |

**Total: ~23 weeks (solo developer) | $0/month infrastructure**

## 14. Success Metrics

- All 3 data sources queryable with <5s cold response time
- Data accuracy validated against QGIS within defined tolerances
- PDF/CSV exports contain correct, complete data
- Dashboard usable on desktop and tablet (responsive)
- All features running within free-tier limits at 50-200 DAU
- Shareable URLs correctly restore full dashboard state

## 15. Out of Scope (v1)

- User authentication / accounts (anonymous usage only)
- Custom data upload (user's own soil samples)
- Mobile-native app
- Offline mode
- Multi-language i18n
- Admin dashboard
- Payment/subscription system
