/**
 * Unified Connector Interface
 *
 * Queries multiple soil data sources in parallel using Promise.allSettled()
 * and collects results and errors into a MultiSourceQueryResult.
 */

import type {
  DepthLayer,
  MultiSourceQueryResult,
  SourceFailure,
  SourceId,
  SoilQueryResult,
} from '@soilhealth/shared';
import { failureKindOf } from '../errors';
import { queryISDA } from './isda';
import { querySoilGrids } from './soilgrids';
import { queryHWSD } from './hwsd';

// ── Africa bounding box (duplicated for the auto-filter check) ──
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

/** Every source the dashboard knows about. */
const ALL_SOURCES: SourceId[] = ['isda', 'soilgrids', 'hwsd'];

/**
 * Sources queried when the caller does not name any. HWSD is excluded
 * because it has no live data path yet — querying it by default would
 * put an error badge on every result. It still works when asked for
 * explicitly, which surfaces the real reason it is unavailable.
 */
const DEFAULT_SOURCES: SourceId[] = ['isda', 'soilgrids'];

/** Map from source ID to its query function. */
const SOURCE_FN: Record<
  SourceId,
  (lat: number, lng: number, depth?: DepthLayer) => Promise<SoilQueryResult>
> = {
  isda: queryISDA,
  soilgrids: querySoilGrids,
  hwsd: queryHWSD,
};

/**
 * Query multiple soil data sources in parallel.
 *
 * - If `sources` is omitted, the implemented sources are queried.
 * - iSDAsoil is automatically excluded for coordinates outside Africa.
 * - Individual source failures are captured in `errors`; they do not
 *   cause the overall call to reject.
 *
 * @param lat  Latitude  (WGS-84)
 * @param lng  Longitude (WGS-84)
 * @param sources  Optional subset of sources to query
 */
export async function queryAllSources(
  lat: number,
  lng: number,
  sources?: SourceId[],
): Promise<MultiSourceQueryResult> {
  let requested = sources ?? [...DEFAULT_SOURCES];

  // Auto-filter iSDA for coordinates outside Africa
  if (!isInAfrica(lat, lng)) {
    requested = requested.filter((s) => s !== 'isda');
  }

  // Validate requested sources
  const invalid = requested.filter((s) => !ALL_SOURCES.includes(s));
  if (invalid.length > 0) {
    throw new Error(`Unknown source(s): ${invalid.join(', ')}`);
  }

  // Fire all queries in parallel
  const settled = await Promise.allSettled(
    requested.map((sourceId) => SOURCE_FN[sourceId](lat, lng)),
  );

  const results: SoilQueryResult[] = [];
  const errors: SourceFailure[] = [];

  settled.forEach((outcome, idx) => {
    const sourceId = requested[idx];
    if (outcome.status === 'fulfilled') {
      results.push(outcome.value);
    } else {
      errors.push({
        source: sourceId,
        message: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason),
        kind: failureKindOf(outcome.reason),
      });
    }
  });

  return {
    lat,
    lng,
    results,
    errors,
    cached: false,
  };
}

// Re-export individual connectors for direct access
export { queryISDA } from './isda';
export { querySoilGrids, RISK_SCORE_PROPERTIES } from './soilgrids';
export { queryHWSD } from './hwsd';
