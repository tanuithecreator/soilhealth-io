import { SOIL_PROPERTIES, SOURCES } from '@soilhealth/shared';
import type {
  MultiSourceQueryResult,
  SoilPropertyId,
  ZonalStats,
  EnrichedSamplePoint,
  DegradationScore,
} from '@soilhealth/shared';

function escapeCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function triggerDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Point query → CSV ──

const ALL_PROPERTIES: SoilPropertyId[] = [
  'ph', 'soc', 'nitrogen', 'sand', 'silt', 'clay',
  'cec', 'bulk_density', 'potassium', 'phosphorus',
  'base_saturation', 'caco3',
];

export function exportPointQueryCsv(
  result: MultiSourceQueryResult,
  riskScore?: DegradationScore | null,
) {
  const rows: string[] = [];

  // Header
  const sourceIds = result.results.map((r) => r.source);
  rows.push(
    ['Property', 'Unit', ...sourceIds.map((s) => SOURCES[s]?.name ?? s)].map(escapeCsv).join(','),
  );

  // Property rows
  for (const propId of ALL_PROPERTIES) {
    const meta = SOIL_PROPERTIES[propId];
    const values = sourceIds.map((sid) => {
      const sr = result.results.find((r) => r.source === sid);
      const v = sr?.properties[propId];
      return v ? v.value.toFixed(2) : '';
    });
    rows.push([meta.name, meta.unit, ...values].map(escapeCsv).join(','));
  }

  // Risk score section
  if (riskScore) {
    rows.push('');
    rows.push('Degradation Risk');
    rows.push(`Total,${riskScore.total}`);
    rows.push(`Classification,${riskScore.classification}`);
    rows.push(`SOC Component,${riskScore.components.soc}`);
    rows.push(`Texture Component,${riskScore.components.texture}`);
    rows.push(`pH Component,${riskScore.components.ph}`);
    rows.push(`Compaction Component,${riskScore.components.slope}`);
  }

  // Metadata
  rows.push('');
  rows.push(`Latitude,${result.lat}`);
  rows.push(`Longitude,${result.lng}`);
  rows.push(`Generated,${new Date().toISOString()}`);

  triggerDownload(rows.join('\n'), `soil-report-${result.lat}-${result.lng}.csv`);
}

// ── Zonal stats → CSV ──

export function exportZonalStatsCsv(
  stats: ZonalStats,
  samplePoints?: EnrichedSamplePoint[],
  aggregateRisk?: DegradationScore | null,
  polygonAreaM2?: number | null,
) {
  const rows: string[] = [];

  // Summary
  rows.push('Zonal Statistics Summary');
  rows.push(`Property,${SOIL_PROPERTIES[stats.property]?.name ?? stats.property}`);
  rows.push(`Source,${stats.source}`);
  rows.push(`Depth,${stats.depth.label}`);
  rows.push(`Sample Count,${stats.count}`);
  if (polygonAreaM2 != null) {
    rows.push(`Polygon Area (m²),${polygonAreaM2.toFixed(0)}`);
    rows.push(`Polygon Area (ha),${(polygonAreaM2 / 10000).toFixed(1)}`);
  }
  rows.push('');

  // Stats
  rows.push('Statistic,Value');
  rows.push(`Min,${stats.min}`);
  rows.push(`Max,${stats.max}`);
  rows.push(`Mean,${stats.mean}`);
  rows.push(`Median,${stats.median}`);
  rows.push(`Std Dev,${stats.stdDev}`);
  rows.push('');

  // Histogram
  if (stats.histogram.length > 0) {
    rows.push('Histogram');
    rows.push('Bin,Count');
    for (const h of stats.histogram) {
      rows.push(`${h.bin},${h.count}`);
    }
    rows.push('');
  }

  // Aggregate risk
  if (aggregateRisk) {
    rows.push('Aggregate Degradation Risk');
    rows.push(`Total,${aggregateRisk.total}`);
    rows.push(`Classification,${aggregateRisk.classification}`);
    rows.push(`SOC Component,${aggregateRisk.components.soc}`);
    rows.push(`Texture Component,${aggregateRisk.components.texture}`);
    rows.push(`pH Component,${aggregateRisk.components.ph}`);
    rows.push(`Compaction Component,${aggregateRisk.components.slope}`);
    rows.push('');
  }

  // Per-point data
  if (samplePoints && samplePoints.length > 0) {
    rows.push('Sample Points');
    const propIds = ALL_PROPERTIES.filter((pid) =>
      samplePoints.some((pt) => pt.result.properties[pid]),
    );
    rows.push(
      ['Index', 'Lat', 'Lng', 'Risk Score', 'Risk Class', ...propIds.map((p) => SOIL_PROPERTIES[p].name)]
        .map(escapeCsv)
        .join(','),
    );

    samplePoints.forEach((pt, i) => {
      const vals = propIds.map((pid) => {
        const v = pt.result.properties[pid];
        return v ? v.value.toFixed(2) : '';
      });
      rows.push(
        [String(i + 1), String(pt.lat), String(pt.lng), String(pt.risk.total), pt.risk.classification, ...vals]
          .map(escapeCsv)
          .join(','),
      );
    });
  }

  rows.push('');
  rows.push(`Generated,${new Date().toISOString()}`);

  triggerDownload(rows.join('\n'), `zonal-stats-${stats.property}.csv`);
}

// ── Comparison → CSV ──

export function exportComparisonCsv(
  locations: Array<{
    lat: number;
    lng: number;
    label: string;
    result: MultiSourceQueryResult | null;
  }>,
  sourceId: string | null,
) {
  const rows: string[] = [];

  rows.push(
    ['Property', 'Unit', ...locations.map((l) => escapeCsv(l.label))].join(','),
  );

  for (const propId of ALL_PROPERTIES) {
    const meta = SOIL_PROPERTIES[propId];
    const values = locations.map((loc) => {
      const sr = loc.result?.results.find((r) => r.source === sourceId) ?? loc.result?.results[0];
      const v = sr?.properties[propId];
      return v ? v.value.toFixed(2) : '';
    });
    if (values.some((v) => v !== '')) {
      rows.push([meta.name, meta.unit, ...values].map(escapeCsv).join(','));
    }
  }

  rows.push('');
  rows.push('Coordinates');
  locations.forEach((loc) => {
    rows.push(`${escapeCsv(loc.label)},${loc.lat},${loc.lng}`);
  });
  rows.push('');
  rows.push(`Generated,${new Date().toISOString()}`);

  triggerDownload(rows.join('\n'), 'soil-comparison.csv');
}
