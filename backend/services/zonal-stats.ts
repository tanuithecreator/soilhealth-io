/**
 * Zonal Statistics Service
 *
 * Computes summary statistics from multiple soil query results for a given
 * property, source, and depth layer. Designed to summarise point queries
 * sampled within a polygon.
 */

import type {
  SoilQueryResult,
  SoilPropertyId,
  SourceId,
  DepthLayer,
  ZonalStats,
} from '@soilhealth/shared';

/**
 * Compute zonal statistics from an array of point query results.
 *
 * Filters the results by source, then extracts the matching property at the
 * closest matching depth layer. Calculates min, max, mean, median, standard
 * deviation, count, and a 10-bin histogram.
 *
 * @param results    Array of SoilQueryResult from multiple point queries
 * @param propertyId The soil property to summarise
 * @param source     Which data source to use
 * @param depth      The target depth layer
 * @returns          ZonalStats summary
 */
export function computeZonalStats(
  results: SoilQueryResult[],
  propertyId: string,
  source: SourceId,
  depth: DepthLayer,
): ZonalStats {
  // Filter to matching source and extract values
  const values: number[] = [];

  for (const result of results) {
    if (result.source !== source) continue;

    const prop = result.properties[propertyId];
    if (!prop) continue;

    // Match depth layer (exact match on from/to)
    if (prop.depth.from === depth.from && prop.depth.to === depth.to) {
      values.push(prop.value);
    }
  }

  if (values.length === 0) {
    return {
      source,
      property: propertyId as SoilPropertyId,
      depth,
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      count: 0,
      histogram: [],
    };
  }

  // Sort for median
  const sorted = [...values].sort((a, b) => a - b);

  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;

  // Median
  const median =
    count % 2 === 0
      ? (sorted[count / 2 - 1] + sorted[count / 2]) / 2
      : sorted[Math.floor(count / 2)];

  // Standard deviation (population)
  const variance =
    sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count;
  const stdDev = Math.sqrt(variance);

  // Histogram with 10 bins
  const NUM_BINS = 10;
  const range = max - min;
  const binWidth = range === 0 ? 1 : range / NUM_BINS;

  const histogram: { bin: number; count: number }[] = [];
  for (let i = 0; i < NUM_BINS; i++) {
    const binStart = min + i * binWidth;
    histogram.push({
      bin: +binStart.toFixed(4),
      count: 0,
    });
  }

  for (const v of values) {
    let idx = range === 0 ? 0 : Math.floor((v - min) / binWidth);
    // Clamp the last value into the final bin
    if (idx >= NUM_BINS) idx = NUM_BINS - 1;
    histogram[idx].count++;
  }

  return {
    source,
    property: propertyId as SoilPropertyId,
    depth,
    min: +min.toFixed(4),
    max: +max.toFixed(4),
    mean: +mean.toFixed(4),
    median: +median.toFixed(4),
    stdDev: +stdDev.toFixed(4),
    count,
    histogram,
  };
}
