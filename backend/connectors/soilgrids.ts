/**
 * SoilGrids Connector
 *
 * Queries the ISRIC SoilGrids v2.0 REST API for 250m-resolution
 * global soil property predictions.
 *
 * API docs: https://rest.isric.org/soilgrids/v2.0/docs
 */

import type { DepthLayer, SoilPropertyId, SoilPropertyValue, SoilQueryResult } from '@soilhealth/shared';
import { SourceUnavailableError } from '../errors';

// ── Constants ──

const SOILGRIDS_BASE_URL = 'https://rest.isric.org/soilgrids/v2.0/properties/query';

// A full 10-property query has been measured at ~19s against the live API,
// so a 15s budget failed routinely. 45s leaves room for a slow-but-working
// upstream without hanging the request indefinitely.
const FETCH_TIMEOUT_MS = 45_000;

/** Total attempts per query, including the first. */
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 500;

/** Statuses where a second attempt can plausibly succeed. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** SoilGrids property names that we request. */
const SOILGRIDS_PROPERTIES = [
  'phh2o',
  'soc',
  'nitrogen',
  'sand',
  'silt',
  'clay',
  'cec',
  'bdod',
  'cfvo',
  'ocd',
] as const;

export type SoilGridsPropertyName = (typeof SOILGRIDS_PROPERTIES)[number];

/**
 * The only properties calculateDegradationRisk reads. Requesting just these
 * keeps the map's per-point risk queries far cheaper than a full lookup.
 */
export const RISK_SCORE_PROPERTIES: readonly SoilGridsPropertyName[] = [
  'phh2o',
  'soc',
  'clay',
  'bdod',
];

/** Map from SoilGrids property name to our internal property id. */
const PROPERTY_MAP: Record<SoilGridsPropertyName, SoilPropertyId> = {
  phh2o: 'ph',
  soc: 'soc',
  nitrogen: 'nitrogen',
  sand: 'sand',
  silt: 'silt',
  clay: 'clay',
  cec: 'cec',
  bdod: 'bulk_density',
  cfvo: 'bulk_density', // cfvo and ocd are extras without a direct mapping
  ocd: 'soc',
};

// cfvo and ocd do not have a clean mapping to our SoilPropertyId schema.
// We store them under descriptive keys instead.
const PROPERTY_KEY_OVERRIDE: Partial<Record<SoilGridsPropertyName, string>> = {
  cfvo: 'cfvo',
  ocd: 'ocd',
};

/** Scale factors: multiply raw API integers by these to get standard units. */
const SCALE_FACTORS: Record<SoilGridsPropertyName, number> = {
  phh2o: 0.1,     // pH * 10 → pH
  soc: 0.1,       // dg/kg → g/kg
  nitrogen: 0.01,  // cg/kg → g/kg
  sand: 0.1,      // g/kg → %
  silt: 0.1,      // g/kg → %
  clay: 0.1,      // g/kg → %
  cec: 0.1,       // mmol(+)/kg → cmol(+)/kg
  bdod: 0.01,     // cg/cm³ → g/cm³
  cfvo: 0.1,      // cm³/100cm³ → cm³/dm³ (divide raw by 10)
  ocd: 0.1,       // dg/dm³ → hg/m³ (divide raw by 10)
};

/** Human-readable units after scale conversion. */
const UNITS: Record<SoilGridsPropertyName, string> = {
  phh2o: 'pH',
  soc: 'g/kg',
  nitrogen: 'g/kg',
  sand: '%',
  silt: '%',
  clay: '%',
  cec: 'cmol(+)/kg',
  bdod: 'g/cm3',
  cfvo: 'cm3/dm3',
  ocd: 'hg/m3',
};

const DEFAULT_DEPTH: DepthLayer = { label: '0-5 cm', from: 0, to: 5 };

// ── SoilGrids API response types ──

interface SoilGridsValues {
  mean: number | null;
  'Q0.05'?: number | null;
  'Q0.95'?: number | null;
}

interface SoilGridsDepth {
  label: string;
  range: { top_depth: number; bottom_depth: number; unit_depth: string };
  values: SoilGridsValues;
}

interface SoilGridsLayer {
  name: SoilGridsPropertyName;
  unit_measure: { mapped_units: string; target_units: string; d_factor: number };
  depths: SoilGridsDepth[];
}

interface SoilGridsResponse {
  type: string;
  geometry: { type: string; coordinates: number[] };
  properties: {
    layers: SoilGridsLayer[];
  };
}

// ── Helpers ──

/**
 * Convert a DepthLayer to the SoilGrids depth query string.
 *
 * @example
 * formatDepth({ label: '0-5 cm', from: 0, to: 5 }) // "0-5cm"
 */
function formatDepth(depth: DepthLayer): string {
  return `${depth.from}-${depth.to}cm`;
}

/**
 * Apply a scale factor and round to 4 decimal places.
 */
function scale(raw: number, factor: number): number {
  return +(raw * factor).toFixed(4);
}

/**
 * Resolve the output property key for a SoilGrids property name.
 */
function resolvePropertyKey(sgName: SoilGridsPropertyName): string {
  return PROPERTY_KEY_OVERRIDE[sgName] ?? PROPERTY_MAP[sgName];
}

// ── Main query function ──

/**
 * Query the live SoilGrids REST API for soil properties at a given coordinate.
 *
 * @param lat   Latitude  (WGS-84, decimal degrees)
 * @param lng   Longitude (WGS-84, decimal degrees)
 * @param depth Optional depth layer; defaults to 0-5 cm
 * @param only  Optional property subset. Response time scales with the number
 *              of properties requested, so batch callers that need a few
 *              should ask for a few.
 * @returns     Normalised soil property values with uncertainty bounds
 */
export async function querySoilGrids(
  lat: number,
  lng: number,
  depth: DepthLayer = DEFAULT_DEPTH,
  only?: readonly SoilGridsPropertyName[],
): Promise<SoilQueryResult> {
  const depthParam = formatDepth(depth);
  const requested = only?.length ? only : SOILGRIDS_PROPERTIES;

  // Build the URL with repeated `property` params for each soil property.
  const url = new URL(SOILGRIDS_BASE_URL);
  url.searchParams.set('lon', String(lng));
  url.searchParams.set('lat', String(lat));
  for (const prop of requested) {
    url.searchParams.append('property', prop);
  }
  url.searchParams.set('depth', depthParam);
  url.searchParams.set('value', 'mean');
  url.searchParams.append('value', 'Q0.05');
  url.searchParams.append('value', 'Q0.95');

  // SoilGrids response times swing between ~1.5s and ~14s under load, so a
  // single request lands on the timeout often enough to lose the only global
  // source. Retry once for failures a second attempt can plausibly fix.
  let response: Response;
  let attempt = 0;

  for (;;) {
    attempt++;
    try {
      response = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (err: unknown) {
      const transient =
        (err instanceof DOMException && err.name === 'TimeoutError') ||
        err instanceof TypeError;

      if (transient && attempt < MAX_ATTEMPTS) {
        await delay(RETRY_DELAY_MS);
        continue;
      }

      if (err instanceof DOMException && err.name === 'TimeoutError') {
        throw new Error(`SoilGrids request timed out after ${FETCH_TIMEOUT_MS / 1000}s`);
      }
      if (err instanceof TypeError) {
        throw new Error(`SoilGrids network error: ${err.message}`);
      }
      throw new Error(
        `SoilGrids request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (RETRYABLE_STATUS.has(response.status) && attempt < MAX_ATTEMPTS) {
      await delay(RETRY_DELAY_MS);
      continue;
    }

    break;
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    // Strip HTML tags so error messages stay readable in the UI
    const cleanBody = body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const statusText = response.status === 503 ? 'Service Temporarily Unavailable' :
                       response.status === 429 ? 'Rate Limited' :
                       `HTTP ${response.status}`;
    throw new Error(
      `SoilGrids ${statusText}${cleanBody ? ` — ${cleanBody.slice(0, 100)}` : ''}`,
    );
  }

  let data: SoilGridsResponse;
  try {
    data = (await response.json()) as SoilGridsResponse;
  } catch {
    throw new Error('SoilGrids API returned invalid JSON');
  }

  // ── Parse layers into our schema ──

  const properties: Record<string, SoilPropertyValue> = {};

  for (const layer of data.properties.layers) {
    const sgName = layer.name as SoilGridsPropertyName;
    const factor = SCALE_FACTORS[sgName];
    if (factor === undefined) continue;

    // Find the matching depth entry. The API returns one entry per requested
    // depth, but we guard against unexpected shapes.
    const depthEntry = layer.depths.find(
      (d) =>
        d.range.top_depth === depth.from && d.range.bottom_depth === depth.to,
    ) ?? layer.depths[0];

    if (!depthEntry) continue;

    const { mean } = depthEntry.values;
    const q05 = depthEntry.values['Q0.05'];
    const q95 = depthEntry.values['Q0.95'];

    // Skip properties that have null mean values (not all locations have data).
    if (mean == null) continue;

    const key = resolvePropertyKey(sgName);
    const unit = UNITS[sgName];

    const entry: SoilPropertyValue = {
      value: scale(mean, factor),
      unit,
      depth,
    };

    // Attach uncertainty if both quantiles are present.
    if (q05 != null && q95 != null) {
      entry.uncertainty = {
        q05: scale(q05, factor),
        q95: scale(q95, factor),
      };
    }

    properties[key] = entry;
  }

  // SoilGrids masks pixels it has no prediction for — notably urban areas —
  // returning HTTP 200 with every value null. Report that as unavailable
  // rather than a successful query that happens to carry nothing.
  if (Object.keys(properties).length === 0) {
    throw new SourceUnavailableError(
      'no_data',
      `SoilGrids has no data for this location (${lat}, ${lng}) — coverage is masked over urban and water pixels.`,
    );
  }

  return {
    source: 'soilgrids',
    lat,
    lng,
    properties,
    metadata: {
      resolution: '250 m',
      timestamp: new Date().toISOString(),
      version: 'v2.0',
    },
  };
}
