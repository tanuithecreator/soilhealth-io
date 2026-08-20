import type {
  SoilQueryResult,
  SoilPropertyId,
  SourceId,
  DepthLayer,
  ZonalStats,
} from '@soilhealth/shared';

/**
 * Client-side zonal statistics computation.
 *
 * Mirrors the backend `computeZonalStats` function so property switching
 * is instant without re-fetching.
 */
export function computeZonalStatsClient(
  results: SoilQueryResult[],
  propertyId: SoilPropertyId,
  source: SourceId = 'soilgrids',
  depth: DepthLayer = { label: '0-5 cm', from: 0, to: 5 },
): ZonalStats {
  const values: number[] = [];

  for (const result of results) {
    if (result.source !== source) continue;

    const prop = result.properties[propertyId];
    if (!prop) continue;

    if (prop.depth.from === depth.from && prop.depth.to === depth.to) {
      values.push(prop.value);
    }
  }

  if (values.length === 0) {
    return {
      source,
      property: propertyId,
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

  const sorted = [...values].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;

  const median =
    count % 2 === 0
      ? (sorted[count / 2 - 1] + sorted[count / 2]) / 2
      : sorted[Math.floor(count / 2)];

  const variance =
    sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count;
  const stdDev = Math.sqrt(variance);

  // 10-bin histogram
  const NUM_BINS = 10;
  const range = max - min;
  const binWidth = range === 0 ? 1 : range / NUM_BINS;

  const histogram: { bin: number; count: number }[] = [];
  for (let i = 0; i < NUM_BINS; i++) {
    histogram.push({ bin: +(min + i * binWidth).toFixed(4), count: 0 });
  }

  for (const v of values) {
    let idx = range === 0 ? 0 : Math.floor((v - min) / binWidth);
    if (idx >= NUM_BINS) idx = NUM_BINS - 1;
    histogram[idx].count++;
  }

  return {
    source,
    property: propertyId,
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
