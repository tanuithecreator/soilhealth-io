/**
 * Value Normalizer
 *
 * Converts raw API values from each source into a common unit system.
 *
 * SoilGrids returns values in non-standard scales:
 *   - pH:            delivered as pH * 10        (e.g., 55 = 5.5 pH)
 *   - SOC:           delivered as dg/kg (= g/kg * 10)  (e.g., 148 = 14.8 g/kg)
 *   - Nitrogen:      delivered as cg/kg (= g/kg * 100) (e.g., 130 = 1.3 g/kg)
 *   - CEC:           delivered as mmol(+)/kg     (divide by 10 for cmol(+)/kg)
 *   - Bulk density:  delivered as cg/cm3 (= g/cm3 * 100) (e.g., 135 = 1.35 g/cm3)
 *   - CaCO3:         delivered as g/kg * 10      (e.g., 150 = 15 g/kg)
 *   - Sand/Silt/Clay: delivered as g/kg          (divide by 10 for %)
 *
 * iSDA and HWSD values are already in standard units and pass through unchanged.
 */

import type { SourceId } from '@soilhealth/shared';

// ── SoilGrids scale factors ──
// Multiply the raw value by the factor to get the normalised value.
const SOILGRIDS_FACTORS: Record<string, number> = {
  ph: 0.1,           // pH*10 -> pH
  soc: 0.1,          // dg/kg -> g/kg
  nitrogen: 0.01,    // cg/kg -> g/kg
  cec: 0.1,          // mmol(+)/kg -> cmol(+)/kg
  bulk_density: 0.01, // cg/cm3 -> g/cm3
  caco3: 0.1,        // g/kg*10 -> g/kg
  sand: 0.1,         // g/kg -> %
  silt: 0.1,         // g/kg -> %
  clay: 0.1,         // g/kg -> %
};

/**
 * Normalize a raw value from a given source and property into
 * the project's standard unit system.
 *
 * @param source    Data source identifier
 * @param property  Soil property key (e.g. 'ph', 'soc', 'clay')
 * @param rawValue  The raw numeric value from the API
 * @returns         The value in normalised units
 *
 * @example
 * normalizeValue('soilgrids', 'ph', 55)      // => 5.5
 * normalizeValue('soilgrids', 'soc', 148)     // => 14.8
 * normalizeValue('isda', 'ph', 6.1)           // => 6.1  (pass-through)
 * normalizeValue('hwsd', 'clay', 31)           // => 31   (pass-through)
 */
export function normalizeValue(
  source: SourceId,
  property: string,
  rawValue: number,
): number {
  if (source === 'soilgrids') {
    const factor = SOILGRIDS_FACTORS[property];
    if (factor !== undefined) {
      return +(rawValue * factor).toFixed(4);
    }
  }

  // iSDA and HWSD values are already in standard units
  return rawValue;
}
