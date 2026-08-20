/**
 * Geocoder Service
 *
 * Converts place names into geographic coordinates using the
 * OpenStreetMap Nominatim API (free, no key required).
 *
 * Nominatim usage policy requires a descriptive User-Agent header —
 * requests without one are rejected with HTTP 403.
 */

// ── Public types ──

export interface GeocodingResult {
  lat: number;
  lng: number;
  displayName: string;
  type: string; // "city", "country", "village", etc.
}

// ── Configuration ──

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org/search';
const REQUEST_TIMEOUT_MS = 5000;
const MAX_RESULTS = 5;

/**
 * Nominatim requires a User-Agent that identifies the application *and*
 * gives them a way to reach the operator. Set NOMINATIM_CONTACT to the
 * deployment's own URL or an admin email; the project repo is the default
 * so a fresh clone is still policy-compliant.
 */
const DEFAULT_CONTACT = 'https://github.com/tanuithecreator/soilhealth-io';

function userAgent(): string {
  const contact = process.env.NOMINATIM_CONTACT?.trim() || DEFAULT_CONTACT;
  return `SoilHealthDashboard/1.0 (+${contact})`;
}

// ── Nominatim response shape (subset we care about) ──

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  type: string;
  class: string;
  address?: Record<string, string>;
}

// ── Main entry point ──

/**
 * Geocode a place name via Nominatim.
 *
 * Returns up to 5 results sorted by relevance. On any error (network,
 * timeout, non-200 status) an empty array is returned so callers never
 * need to handle exceptions for geocoding failures.
 */
export async function geocode(placeName: string): Promise<GeocodingResult[]> {
  const trimmed = placeName.trim();
  if (!trimmed) {
    return [];
  }

  const url = new URL(NOMINATIM_BASE);
  url.searchParams.set('q', trimmed);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(MAX_RESULTS));
  url.searchParams.set('addressdetails', '1');

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': userAgent(),
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!response.ok) {
      console.warn(
        `[geocoder] Nominatim returned HTTP ${response.status} for query "${trimmed}"`,
      );
      return [];
    }

    const data: NominatimResult[] = await response.json();

    return data.map((item) => ({
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      displayName: item.display_name,
      type: item.type || item.class || 'unknown',
    }));
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      console.warn(
        `[geocoder] Nominatim request timed out after ${REQUEST_TIMEOUT_MS}ms for query "${trimmed}"`,
      );
    } else {
      console.warn(
        `[geocoder] Nominatim request failed for query "${trimmed}":`,
        error instanceof Error ? error.message : error,
      );
    }
    return [];
  }
}
