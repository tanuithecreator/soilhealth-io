/**
 * HWSD v2 Connector (not yet implemented)
 *
 * The Harmonized World Soil Database v2 (FAO/IIASA) provides global
 * soil data at ~1 km resolution. HWSD does NOT provide prediction
 * intervals, so hasUncertainty is always false.
 *
 * Serving HWSD requires a manual download of the IIASA database and a
 * GDAL raster-processing step, neither of which is wired up yet. Until
 * that exists this connector throws: the dashboard reports HWSD as an
 * unavailable source instead of showing values it does not have.
 *
 * Database: https://gaez.fao.org/pages/hwsd
 */

import type { DepthLayer, SoilQueryResult } from '@soilhealth/shared';
import { SourceUnavailableError } from '../errors';

/**
 * Query HWSD v2 for soil properties at a given coordinate.
 *
 * @throws {Error} always — there is no live HWSD data path yet.
 */
export async function queryHWSD(
  _lat: number,
  _lng: number,
  _depth?: DepthLayer,
): Promise<SoilQueryResult> {
  throw new SourceUnavailableError(
    'unconfigured',
    'HWSD v2 is not yet available — the IIASA database has not been ingested. ' +
      'Use SoilGrids (global) or iSDAsoil (Africa) instead.',
  );
}
