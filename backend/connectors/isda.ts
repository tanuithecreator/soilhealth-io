/**
 * iSDAsoil Connector (v2 API)
 *
 * iSDAsoil provides 30m-resolution soil property maps for Africa.
 * Uses JWT authentication — credentials are read from ISDA_EMAIL + ISDA_PASSWORD
 * env vars. Token is cached and auto-refreshed when expired (1-hour TTL).
 *
 * Every value returned by this connector comes from the live API. When
 * credentials are missing or the API fails, the query throws so the caller
 * can report the source as unavailable rather than display invented data.
 *
 * API docs: https://api.isda-africa.com/isdasoil/v2/docs
 */

import type { DepthLayer, SoilPropertyValue, SoilQueryResult } from '@soilhealth/shared';
import { SourceUnavailableError } from '../errors';

// ── Constants ──

const ISDA_BASE_URL = 'https://api.isda-africa.com/isdasoil/v2/soilproperty';
const ISDA_LOGIN_URL = 'https://api.isda-africa.com/login';
const FETCH_TIMEOUT_MS = 15_000;

// ── Africa bounding box ──
const AFRICA_LAT_MIN = -38;
const AFRICA_LAT_MAX = 38;
const AFRICA_LNG_MIN = -26;
const AFRICA_LNG_MAX = 55;

function isInAfrica(lat: number, lng: number): boolean {
  return (
    lat >= AFRICA_LAT_MIN &&
    lat <= AFRICA_LAT_MAX &&
    lng >= AFRICA_LNG_MIN &&
    lng <= AFRICA_LNG_MAX
  );
}

const DEFAULT_DEPTH: DepthLayer = { label: '0-20 cm', from: 0, to: 20 };

// ── iSDA v2 property mapping ──

const ISDA_PROPERTIES: {
  apiName: string;
  key: string;
  unit: string;
}[] = [
  { apiName: 'ph', key: 'ph', unit: 'pH' },
  { apiName: 'carbon_organic', key: 'soc', unit: 'g/kg' },
  { apiName: 'nitrogen_total', key: 'nitrogen', unit: 'g/kg' },
  { apiName: 'sand_content', key: 'sand', unit: '%' },
  { apiName: 'silt_content', key: 'silt', unit: '%' },
  { apiName: 'clay_content', key: 'clay', unit: '%' },
  { apiName: 'cation_exchange_capacity', key: 'cec', unit: 'cmol(+)/kg' },
  { apiName: 'potassium_extractable', key: 'potassium', unit: 'ppm' },
  { apiName: 'phosphorous_extractable', key: 'phosphorus', unit: 'ppm' },
  { apiName: 'bulk_density', key: 'bulk_density', unit: 'g/cm³' },
];

// ── iSDA v2 API response shape ──

interface IsdaV2PropertyEntry {
  value: { value: number; unit: string | null; type: string };
  depth: { value: string; unit: string };
  uncertainty?: Array<{
    confidence_interval: string;
    lower_bound: number;
    upper_bound: number;
  }>;
}

interface IsdaV2Response {
  property: Record<string, IsdaV2PropertyEntry[]>;
}

// ── JWT Token Management ──

let cachedToken: string | null = null;
let tokenExpiresAt = 0; // Unix ms

async function getToken(): Promise<string> {
  const now = Date.now();

  // Return cached token if still valid (with 60s buffer)
  if (cachedToken && now < tokenExpiresAt - 60_000) {
    return cachedToken;
  }

  const email = process.env.ISDA_EMAIL;
  const password = process.env.ISDA_PASSWORD;

  if (!email || !password) {
    throw new SourceUnavailableError(
      'unconfigured',
      'ISDA_EMAIL and ISDA_PASSWORD must be set to query iSDAsoil. ' +
        'Register at https://isda-africa.com/isdasoil for free credentials.',
    );
  }

  const res = await fetch(ISDA_LOGIN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    },
    body: `username=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`iSDA login failed (${res.status}): ${body.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token: string };
  cachedToken = data.access_token;
  // Token expires after 1 hour; cache for 55 minutes
  tokenExpiresAt = now + 55 * 60 * 1000;

  return cachedToken;
}

// ── Live API helpers ──

function formatDepth(depth: DepthLayer): string {
  return `${depth.from}-${depth.to}`;
}

async function fetchProperty(
  lat: number,
  lng: number,
  apiName: string,
  depthStr: string,
  token: string,
): Promise<IsdaV2PropertyEntry> {
  const url = new URL(ISDA_BASE_URL);
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lng));
  url.searchParams.set('property', apiName);
  url.searchParams.set('depth', depthStr);

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(
      `iSDA API returned HTTP ${response.status} for ${apiName}${body ? `: ${body.slice(0, 200)}` : ''}`,
    );
  }

  const data = (await response.json()) as IsdaV2Response;

  // Response structure: { property: { "<name>": [{ value, depth, uncertainty }] } }
  const entries = Object.values(data.property)[0];
  if (!entries || entries.length === 0) {
    throw new Error(`iSDA API returned no data for ${apiName}`);
  }

  return entries[0];
}

// ── Main query function ──

/**
 * Query iSDAsoil v2 API for soil properties at a given coordinate.
 *
 * Properties whose individual fetch fails are omitted from the result
 * rather than substituted, so a returned value is always a measured one.
 *
 * @param lat   Latitude  (WGS-84, decimal degrees)
 * @param lng   Longitude (WGS-84, decimal degrees)
 * @param depth Optional depth layer; defaults to 0-20 cm
 * @returns     Normalised soil property values with uncertainty bounds
 *
 * @throws {Error} if coordinates fall outside Africa, credentials are
 *                 missing, login fails, or no property could be fetched.
 */
export async function queryISDA(
  lat: number,
  lng: number,
  depth: DepthLayer = DEFAULT_DEPTH,
): Promise<SoilQueryResult> {
  if (!isInAfrica(lat, lng)) {
    throw new SourceUnavailableError(
      'no_data',
      `iSDAsoil only covers Africa. Coordinates (${lat}, ${lng}) are outside the coverage area ` +
        `(lat ${AFRICA_LAT_MIN}..${AFRICA_LAT_MAX}, lng ${AFRICA_LNG_MIN}..${AFRICA_LNG_MAX}).`,
    );
  }

  const token = await getToken();
  const depthStr = formatDepth(depth);

  const settled = await Promise.allSettled(
    ISDA_PROPERTIES.map(async (prop) => {
      const entry = await fetchProperty(lat, lng, prop.apiName, depthStr, token);
      return { prop, entry };
    }),
  );

  const properties: Record<string, SoilPropertyValue> = {};
  const failures: string[] = [];

  settled.forEach((outcome, idx) => {
    if (outcome.status === 'rejected') {
      const reason =
        outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
      failures.push(`${ISDA_PROPERTIES[idx].apiName}: ${reason}`);
      return;
    }

    const { prop, entry } = outcome.value;

    const val: SoilPropertyValue = {
      value: +entry.value.value.toFixed(2),
      unit: entry.value.unit || prop.unit,
      depth,
    };

    // Use the 90% confidence interval for uncertainty (q05/q95)
    const ci90 = entry.uncertainty?.find((u) => u.confidence_interval === '90%');
    if (ci90) {
      val.uncertainty = {
        q05: +ci90.lower_bound.toFixed(2),
        q95: +ci90.upper_bound.toFixed(2),
      };
    }

    properties[prop.key] = val;
  });

  if (Object.keys(properties).length === 0) {
    throw new Error(`iSDA returned no usable data — all properties failed. ${failures[0] ?? ''}`);
  }

  if (failures.length > 0) {
    console.warn(`[isda] ${failures.length} propert(ies) unavailable: ${failures.join('; ')}`);
  }

  return {
    source: 'isda',
    lat,
    lng,
    properties,
    metadata: {
      resolution: '30 m',
      timestamp: new Date().toISOString(),
      version: 'v2.0',
    },
  };
}
