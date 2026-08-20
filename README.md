# soilhealth-io

Interactive soil health dashboard. Queries live soil property data for any
coordinate, compares sources against each other, and scores degradation risk
over a point or a drawn polygon.

## Data sources

| Source | Resolution | Coverage | Credentials | Status |
|---|---|---|---|---|
| [SoilGrids v2](https://rest.isric.org/soilgrids/v2.0/docs) (ISRIC) | 250 m | Global | none | Live |
| [iSDAsoil v2](https://isda-africa.com/isdasoil) | 30 m | Africa | `ISDA_EMAIL` + `ISDA_PASSWORD` | Live when configured |
| HWSD v2 (FAO/IIASA) | ~1 km | Global | — | Not implemented |

No source ever returns substitute values. When a source has no credentials,
fails, or has no data for a pixel — SoilGrids masks urban and water areas —
the query reports it as unavailable and the UI badges it with the reason.

## Setup

```bash
npm install
cp .env.example .env.local   # optional: add iSDAsoil credentials
npm run dev --workspace=@soilhealth/frontend
```

The dashboard runs on <http://localhost:3002>. SoilGrids needs no credentials,
so the app is usable immediately; adding iSDAsoil credentials enables the 30 m
Africa layer.

## Commands

```bash
npx vitest run                                  # tests
npm run build --workspace=@soilhealth/frontend  # production build
npm run type-check --workspace=@soilhealth/frontend
```

## Deploying to Vercel

Import the repo and **set the Root Directory to `frontend`** — this is a
Turborepo monorepo and the build fails without it. Then add the environment
variables from `.env.example` that you want enabled.

Set `NOMINATIM_CONTACT` to your deployment URL or an admin email:
OpenStreetMap's usage policy requires a User-Agent identifying the operator,
and serverless egress IPs are shared, so deployments without it risk being
rate-limited or blocked.

## Performance notes

SoilGrids response times vary widely — a full 10-property lookup has been
measured between 2s and 19s — so connectors use a 45s timeout and retry once
on timeouts and 5xx. The map's risk overlay asks for only the four properties
the risk score reads, and point queries are batched six at a time to stay
polite to a free shared API. A coarse 16-point overlay takes roughly 1.5
minutes on a cold cache; responses are then CDN-cached for a day.

## Layout

```
frontend/   Next.js 15 App Router — pages, components, stores, API routes
backend/    Source connectors and analysis services
shared/     Types and constants used by both
```
