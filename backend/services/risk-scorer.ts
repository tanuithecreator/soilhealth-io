/**
 * Degradation Risk Scoring Service
 *
 * Computes a composite degradation risk score (0-100) from soil properties.
 * Each component is scored individually, then combined via weighted sum.
 *
 * Components and weights:
 *   - SOC         (0.35): low organic carbon indicates degradation
 *   - Texture/Clay(0.25): extreme clay values (too high or too low) are risky
 *   - pH          (0.25): extreme acidity or alkalinity degrades soil
 *   - Bulk density(0.15): proxy for compaction/slope risk
 */

import type { SoilPropertyValue, DegradationScore } from '@soilhealth/shared';

// ── Weights ──

const WEIGHTS = {
  soc: 0.35,
  texture: 0.25,
  ph: 0.25,
  slope: 0.15,
} as const;

// ── Component scorers (each returns 0-100) ──

function scoreSOC(properties: Record<string, SoilPropertyValue>): number {
  const prop = properties['soc'];
  if (!prop) return 50; // unknown → medium risk
  const v = prop.value; // g/kg
  if (v < 5) return 90;
  if (v < 10) return 70;
  if (v < 15) return 40;
  return 10;
}

function scoreTexture(properties: Record<string, SoilPropertyValue>): number {
  const prop = properties['clay'];
  if (!prop) return 50;
  const v = prop.value; // %
  // Both extremes are bad; 20-40 % is optimal
  if (v > 60) return 80;
  if (v < 10) return 75;
  if (v > 50) return 60;
  if (v < 15) return 55;
  if (v >= 20 && v <= 40) return 10;
  // 15-20 or 40-50 range
  return 30;
}

function scorePH(properties: Record<string, SoilPropertyValue>): number {
  const prop = properties['ph'];
  if (!prop) return 50;
  const v = prop.value;
  if (v < 4.5 || v > 9) return 90;
  if ((v >= 4.5 && v < 5.5) || (v > 8 && v <= 9)) return 70;
  if ((v >= 5.5 && v < 6.5) || (v > 7.5 && v <= 8)) return 40;
  // 6.5 - 7.5 optimal
  return 10;
}

function scoreSlope(properties: Record<string, SoilPropertyValue>): number {
  const prop = properties['bulk_density'];
  if (!prop) return 50;
  const v = prop.value; // g/cm3 (or kg/dm3, same numeric range)
  if (v > 1.6) return 80;
  if (v > 1.5) return 60;
  if (v < 1.0) return 70;
  if (v < 1.1) return 50;
  // 1.1 - 1.5 is reasonable
  return 15;
}

// ── Classification ──

function classify(total: number): DegradationScore['classification'] {
  if (total < 25) return 'low';
  if (total < 50) return 'medium';
  if (total < 75) return 'high';
  return 'critical';
}

// ── Public API ──

/**
 * Calculate a composite degradation risk score from soil property values.
 *
 * @param properties - Record of soil property values keyed by SoilPropertyId
 * @returns A DegradationScore with total (0-100), classification, component
 *          scores, and weights
 */
export function calculateDegradationRisk(
  properties: Record<string, SoilPropertyValue>,
): DegradationScore {
  const components = {
    soc: scoreSOC(properties),
    texture: scoreTexture(properties),
    ph: scorePH(properties),
    slope: scoreSlope(properties),
  };

  const total = Math.round(
    components.soc * WEIGHTS.soc +
    components.texture * WEIGHTS.texture +
    components.ph * WEIGHTS.ph +
    components.slope * WEIGHTS.slope,
  );

  return {
    total,
    classification: classify(total),
    components,
    weights: { ...WEIGHTS },
  };
}
