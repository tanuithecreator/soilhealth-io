import jsPDF from 'jspdf';
import { SOIL_PROPERTIES, SOURCES } from '@soilhealth/shared';
import type {
  MultiSourceQueryResult,
  SoilPropertyId,
  ZonalStats,
  DegradationScore,
  EnrichedSamplePoint,
} from '@soilhealth/shared';

const ALL_PROPERTIES: SoilPropertyId[] = [
  'ph', 'soc', 'nitrogen', 'sand', 'silt', 'clay',
  'cec', 'bulk_density', 'potassium', 'phosphorus',
  'base_saturation', 'caco3',
];

const COLORS = {
  bg: '#0a0f1a',
  card: '#111827',
  border: '#1f2937',
  text: '#e5e7eb',
  muted: '#6b7280',
  accent: '#3b82f6',
  low: '#10b981',
  medium: '#f59e0b',
  high: '#f97316',
  critical: '#ef4444',
};

function riskColor(classification: string): string {
  switch (classification) {
    case 'low': return COLORS.low;
    case 'medium': return COLORS.medium;
    case 'high': return COLORS.high;
    case 'critical': return COLORS.critical;
    default: return COLORS.muted;
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

/** Check remaining page space and add new page if needed */
function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 280) {
    doc.addPage();
    return 20;
  }
  return y;
}

function drawHeader(doc: jsPDF, title: string, subtitle: string): number {
  // Background
  doc.setFillColor(...hexToRgb(COLORS.bg));
  doc.rect(0, 0, 210, 297, 'F');

  // Title bar
  doc.setFillColor(...hexToRgb(COLORS.card));
  doc.rect(0, 0, 210, 35, 'F');
  doc.setDrawColor(...hexToRgb(COLORS.border));
  doc.line(0, 35, 210, 35);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...hexToRgb(COLORS.text));
  doc.text(title, 15, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...hexToRgb(COLORS.muted));
  doc.text(subtitle, 15, 23);

  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 15, 30);

  return 45;
}

function drawSectionTitle(doc: jsPDF, y: number, title: string): number {
  y = ensureSpace(doc, y, 15);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...hexToRgb(COLORS.accent));
  doc.text(title, 15, y);
  doc.setDrawColor(...hexToRgb(COLORS.border));
  doc.line(15, y + 2, 195, y + 2);
  return y + 8;
}

function drawRiskGauge(doc: jsPDF, x: number, y: number, risk: DegradationScore): number {
  const color = riskColor(risk.classification);

  // Badge background
  doc.setFillColor(...hexToRgb(COLORS.card));
  doc.roundedRect(x, y, 175, 45, 3, 3, 'F');
  doc.setDrawColor(...hexToRgb(COLORS.border));
  doc.roundedRect(x, y, 175, 45, 3, 3, 'S');

  // Score
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...hexToRgb(color));
  doc.text(String(risk.total), x + 12, y + 20);

  // Classification
  doc.setFontSize(10);
  doc.text(risk.classification.toUpperCase(), x + 12, y + 30);

  // /100 label
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...hexToRgb(COLORS.muted));
  doc.text('/ 100', x + 12, y + 38);

  // Component bars
  const components = [
    { label: 'Organic Carbon', key: 'soc' as const },
    { label: 'Texture / Clay', key: 'texture' as const },
    { label: 'Soil pH', key: 'ph' as const },
    { label: 'Compaction', key: 'slope' as const },
  ];

  const barX = x + 65;
  let barY = y + 8;

  for (const comp of components) {
    const score = risk.components[comp.key];
    const weight = risk.weights[comp.key];
    const barColor = score < 25 ? COLORS.low : score < 50 ? COLORS.medium : score < 75 ? COLORS.high : COLORS.critical;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...hexToRgb(COLORS.text));
    doc.text(comp.label, barX, barY);

    doc.setTextColor(...hexToRgb(COLORS.muted));
    doc.text(`${score} (${(weight * 100).toFixed(0)}%)`, barX + 80, barY, { align: 'right' });

    // Bar background
    doc.setFillColor(...hexToRgb(COLORS.border));
    doc.rect(barX, barY + 1, 80, 2.5, 'F');

    // Bar fill
    doc.setFillColor(...hexToRgb(barColor));
    doc.rect(barX, barY + 1, (score / 100) * 80, 2.5, 'F');

    barY += 9;
  }

  return y + 52;
}

function drawPropertyTable(
  doc: jsPDF,
  y: number,
  headers: string[],
  rows: string[][],
): number {
  y = ensureSpace(doc, y, 10 + rows.length * 6);

  const colWidth = (180 - 60) / (headers.length - 2);
  const startX = 15;

  // Header row
  doc.setFillColor(...hexToRgb(COLORS.card));
  doc.rect(startX, y - 4, 180, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(...hexToRgb(COLORS.muted));

  doc.text(headers[0], startX + 2, y);
  doc.text(headers[1], startX + 45, y);
  for (let i = 2; i < headers.length; i++) {
    doc.text(headers[i], startX + 60 + (i - 2) * colWidth + colWidth - 2, y, { align: 'right' });
  }

  y += 5;
  doc.setDrawColor(...hexToRgb(COLORS.border));
  doc.line(startX, y - 2, startX + 180, y - 2);

  // Data rows
  doc.setFont('helvetica', 'normal');
  for (const row of rows) {
    y = ensureSpace(doc, y, 7);

    // Alternating row bg
    doc.setFillColor(...hexToRgb(COLORS.bg));
    doc.rect(startX, y - 3.5, 180, 6, 'F');

    doc.setFontSize(7);
    doc.setTextColor(...hexToRgb(COLORS.text));
    doc.text(row[0], startX + 2, y);

    doc.setTextColor(...hexToRgb(COLORS.muted));
    doc.text(row[1] || '', startX + 45, y);

    doc.setTextColor(...hexToRgb(COLORS.text));
    for (let i = 2; i < row.length; i++) {
      doc.text(row[i] || '—', startX + 60 + (i - 2) * colWidth + colWidth - 2, y, { align: 'right' });
    }
    y += 6;
  }

  return y + 3;
}

function drawDisclaimer(doc: jsPDF, y: number): number {
  y = ensureSpace(doc, y, 25);
  doc.setDrawColor(...hexToRgb(COLORS.border));
  doc.line(15, y, 195, y);
  y += 5;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(6.5);
  doc.setTextColor(...hexToRgb(COLORS.muted));

  const lines = [
    'This report was generated by the Soil Health Intelligence Dashboard. Data is sourced from iSDAsoil, SoilGrids, and HWSD v2.',
    'Values are approximations based on remote sensing and modelling. Field verification is recommended before making management decisions.',
    'Data quality and availability vary by source and location. Uncertainty bounds are provided where available.',
  ];

  for (const line of lines) {
    doc.text(line, 15, y, { maxWidth: 180 });
    y += 4;
  }

  return y;
}

// ── Public: Point Analysis PDF ──

export function exportPointAnalysisPdf(
  result: MultiSourceQueryResult,
  riskScore?: DegradationScore | null,
  mapCanvas?: HTMLCanvasElement | null,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  let y = drawHeader(
    doc,
    'Soil Analysis Report',
    `Location: ${result.lat.toFixed(4)}, ${result.lng.toFixed(4)}`,
  );

  // Map snapshot
  if (mapCanvas) {
    y = ensureSpace(doc, y, 75);
    y = drawSectionTitle(doc, y, 'Location Map');
    try {
      const imgData = mapCanvas.toDataURL('image/jpeg', 0.85);
      const aspect = mapCanvas.width / mapCanvas.height;
      const imgW = 180;
      const imgH = imgW / aspect;
      doc.addImage(imgData, 'JPEG', 15, y, imgW, Math.min(imgH, 65));
      y += Math.min(imgH, 65) + 5;
    } catch {
      // Canvas tainted or unavailable — skip
    }
  }

  // Risk score
  if (riskScore) {
    y = drawSectionTitle(doc, y, 'Degradation Risk Score');
    y = drawRiskGauge(doc, 15, y, riskScore);
    y += 3;
  }

  // Property table
  y = drawSectionTitle(doc, y, 'Soil Properties');

  const sourceIds = result.results.map((r) => r.source);
  const headers = ['Property', 'Unit', ...sourceIds.map((s) => SOURCES[s]?.name ?? s)];
  const rows = ALL_PROPERTIES
    .filter((propId) =>
      sourceIds.some((sid) => result.results.find((r) => r.source === sid)?.properties[propId]),
    )
    .map((propId) => {
      const meta = SOIL_PROPERTIES[propId];
      const values = sourceIds.map((sid) => {
        const sr = result.results.find((r) => r.source === sid);
        const v = sr?.properties[propId];
        return v ? v.value.toFixed(2) : '';
      });
      return [meta.name, meta.unit, ...values];
    });

  y = drawPropertyTable(doc, y, headers, rows);

  // Data quality
  if (result.errors.length > 0) {
    y = drawSectionTitle(doc, y, 'Data Quality Notes');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...hexToRgb(COLORS.muted));
    for (const err of result.errors) {
      y = ensureSpace(doc, y, 6);
      doc.text(`${SOURCES[err.source]?.name ?? err.source}: ${err.message}`, 15, y);
      y += 5;
    }
  }

  y = drawDisclaimer(doc, y);

  doc.save(`soil-report-${result.lat}-${result.lng}.pdf`);
}

// ── Public: Polygon Analysis PDF ──

export function exportPolygonAnalysisPdf(
  samplePoints: EnrichedSamplePoint[],
  aggregateRisk: DegradationScore | null,
  zonalStats: ZonalStats | null,
  polygonAreaM2: number | null,
  mapCanvas?: HTMLCanvasElement | null,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const areaStr = polygonAreaM2
    ? polygonAreaM2 >= 1_000_000
      ? `${(polygonAreaM2 / 1_000_000).toFixed(1)} km²`
      : `${(polygonAreaM2 / 10_000).toFixed(1)} ha`
    : 'Unknown';

  let y = drawHeader(
    doc,
    'Polygon Analysis Report',
    `Area: ${areaStr} | ${samplePoints.length} sample points`,
  );

  // Map snapshot
  if (mapCanvas) {
    y = ensureSpace(doc, y, 75);
    y = drawSectionTitle(doc, y, 'Analysis Area');
    try {
      const imgData = mapCanvas.toDataURL('image/jpeg', 0.85);
      const aspect = mapCanvas.width / mapCanvas.height;
      const imgW = 180;
      const imgH = imgW / aspect;
      doc.addImage(imgData, 'JPEG', 15, y, imgW, Math.min(imgH, 65));
      y += Math.min(imgH, 65) + 5;
    } catch {
      // skip
    }
  }

  // Aggregate risk
  if (aggregateRisk) {
    y = drawSectionTitle(doc, y, 'Aggregate Degradation Risk');
    y = drawRiskGauge(doc, 15, y, aggregateRisk);
    y += 3;
  }

  // Zonal stats
  if (zonalStats) {
    y = drawSectionTitle(doc, y, 'Zonal Statistics');

    const propName = SOIL_PROPERTIES[zonalStats.property]?.name ?? zonalStats.property;
    const unit = SOIL_PROPERTIES[zonalStats.property]?.unit ?? '';

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...hexToRgb(COLORS.muted));
    doc.text(`Property: ${propName}   |   Source: ${zonalStats.source}   |   Depth: ${zonalStats.depth.label}`, 15, y);
    y += 6;

    const statsHeaders = ['Statistic', '', 'Value'];
    const statsRows = [
      ['Min', '', `${zonalStats.min}${unit ? ` ${unit}` : ''}`],
      ['Max', '', `${zonalStats.max}${unit ? ` ${unit}` : ''}`],
      ['Mean', '', `${zonalStats.mean}${unit ? ` ${unit}` : ''}`],
      ['Median', '', `${zonalStats.median}${unit ? ` ${unit}` : ''}`],
      ['Std Dev', '', `${zonalStats.stdDev}${unit ? ` ${unit}` : ''}`],
      ['Count', '', String(zonalStats.count)],
    ];

    y = drawPropertyTable(doc, y, statsHeaders, statsRows);
  }

  // Sample points table
  if (samplePoints.length > 0) {
    y = drawSectionTitle(doc, y, 'Sample Points');

    const ptHeaders = ['#', 'Lat', 'Lng', 'Risk', 'Class'];
    const ptRows = samplePoints.map((pt, i) => [
      String(i + 1),
      pt.lat.toFixed(4),
      pt.lng.toFixed(4),
      String(pt.risk.total),
      pt.risk.classification,
    ]);

    // Limit to first 40 rows to avoid very long PDFs
    const displayRows = ptRows.slice(0, 40);
    y = drawPropertyTable(doc, y, ptHeaders, displayRows);

    if (ptRows.length > 40) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7);
      doc.setTextColor(...hexToRgb(COLORS.muted));
      doc.text(`... and ${ptRows.length - 40} more points (see CSV export for full data)`, 15, y);
      y += 6;
    }
  }

  y = drawDisclaimer(doc, y);

  doc.save(`polygon-report-${samplePoints.length}pts.pdf`);
}
