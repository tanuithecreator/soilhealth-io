/**
 * @soilhealth/backend — barrel export
 */

export {
  queryAllSources,
  queryISDA,
  querySoilGrids,
  queryHWSD,
  RISK_SCORE_PROPERTIES,
} from './connectors/index';

export { normalizeValue } from './services/normalizer';
export { parseSearchQuery } from './services/intent-parser';
export type { ParsedIntent } from './services/intent-parser';
export { geocode } from './services/geocoder';
export type { GeocodingResult } from './services/geocoder';
export { calculateDegradationRisk } from './services/risk-scorer';
export { computeZonalStats } from './services/zonal-stats';
