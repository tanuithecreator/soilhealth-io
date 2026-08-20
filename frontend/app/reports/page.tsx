'use client';

import { useCallback, useState } from 'react';
import { CenterPanel } from '@/components/layout/center-panel';
import { MapPanel } from '@/components/layout/map-panel';
import { useDashboardStore } from '@/stores/dashboard-store';
import { useAnalysisStore } from '@/stores/analysis-store';
import { useMapStore } from '@/stores/map-store';
import { SOIL_PROPERTIES, MAP_STYLES } from '@soilhealth/shared';
import { exportPointQueryCsv, exportZonalStatsCsv, exportComparisonCsv } from '@/lib/export-csv';
import { exportPointAnalysisPdf, exportPolygonAnalysisPdf } from '@/lib/export-pdf';

// ── Types ──

interface GeneratedReport {
  id: string;
  type: 'point' | 'polygon' | 'comparison';
  format: 'csv' | 'pdf';
  label: string;
  timestamp: Date;
}

// ── Icons ──

function CsvIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 0 1-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0 1 12 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125M12 10.875v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 10.875c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125M13.125 12h7.5m-7.5 0c-.621 0-1.125.504-1.125 1.125M20.625 12c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125m-17.25 0h7.5M12 14.625v-1.5m0 1.5c0 .621-.504 1.125-1.125 1.125M12 14.625c0 .621.504 1.125 1.125 1.125m-2.25 0c.621 0 1.125.504 1.125 1.125m0 0v1.5c0 .621-.504 1.125-1.125 1.125" />
    </svg>
  );
}

function PdfIcon() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
    </svg>
  );
}

// ── Export Button ──

function ExportButton({
  label,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  const [done, setDone] = useState(false);

  const handleClick = () => {
    onClick();
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled || done}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
        done
          ? 'bg-risk-low/15 text-risk-low border border-risk-low/30'
          : disabled
            ? 'bg-bg-tertiary text-text-muted cursor-not-allowed opacity-50'
            : 'bg-bg-tertiary border border-border text-text-secondary hover:text-text-primary hover:border-accent hover:bg-accent/10'
      }`}
    >
      {done ? <CheckIcon /> : icon}
      {done ? 'Downloaded' : label}
    </button>
  );
}

// ── Report Card ──

function ReportCard({
  title,
  description,
  available,
  unavailableReason,
  onExportCsv,
  onExportPdf,
  meta,
}: {
  title: string;
  description: string;
  available: boolean;
  unavailableReason?: string;
  onExportCsv?: () => void;
  onExportPdf?: () => void;
  meta?: string;
}) {
  return (
    <div
      className={`bg-bg-card rounded-xl border p-4 transition-colors ${
        available ? 'border-border hover:border-border-hover' : 'border-border/50 opacity-60'
      }`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <h4 className="text-sm font-medium text-text-primary">{title}</h4>
          <p className="text-xs text-text-muted mt-0.5">{description}</p>
        </div>
        {available && (
          <span className="text-[10px] font-medium text-risk-low bg-risk-low/15 px-2 py-0.5 rounded-full uppercase shrink-0 ml-2">
            Ready
          </span>
        )}
      </div>

      {meta && (
        <p className="text-[10px] text-text-muted mb-3 font-mono">{meta}</p>
      )}

      {available ? (
        <div className="flex items-center gap-2 mt-3">
          {onExportCsv && (
            <ExportButton label="CSV" icon={<CsvIcon />} onClick={onExportCsv} />
          )}
          {onExportPdf && (
            <ExportButton label="PDF" icon={<PdfIcon />} onClick={onExportPdf} />
          )}
        </div>
      ) : (
        <p className="text-xs text-text-muted mt-3 italic">
          {unavailableReason}
        </p>
      )}
    </div>
  );
}

// ── History Row ──

function HistoryRow({ report }: { report: GeneratedReport }) {
  const formatLabels: Record<string, string> = { csv: 'CSV', pdf: 'PDF' };
  const typeLabels: Record<string, string> = {
    point: 'Point Analysis',
    polygon: 'Polygon Analysis',
    comparison: 'Comparison',
  };

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-bg-tertiary/50 transition-colors">
      <div className="w-7 h-7 rounded-lg bg-bg-tertiary flex items-center justify-center shrink-0">
        {report.format === 'csv' ? <CsvIcon /> : <PdfIcon />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-text-primary truncate">{report.label}</p>
        <p className="text-[10px] text-text-muted">
          {typeLabels[report.type]} · {formatLabels[report.format]} · {report.timestamp.toLocaleTimeString()}
        </p>
      </div>
      <CheckIcon />
    </div>
  );
}

// ── Main Page ──

export default function ReportsPage() {
  const { queryResult, coordinates, activeSource } = useDashboardStore();
  const {
    enrichedSamplePoints,
    aggregateRisk,
    zonalResults,
    polygonAreaM2,
    riskScore,
    comparisonLocations,
  } = useAnalysisStore();
  const { mapStyle, setMapStyle } = useMapStore();
  const [history, setHistory] = useState<GeneratedReport[]>([]);

  const addHistory = useCallback((type: GeneratedReport['type'], format: GeneratedReport['format'], label: string) => {
    setHistory((prev) => [
      { id: `${Date.now()}`, type, format, label, timestamp: new Date() },
      ...prev,
    ]);
  }, []);

  // ── Availability checks ──
  const hasPointData = !!queryResult && !!coordinates;
  const hasPolygonData = enrichedSamplePoints.length > 0;
  const hasComparison = comparisonLocations.length >= 2;

  /**
   * Switch to Liberty basemap, wait for render, capture the canvas,
   * then restore the previous style. Returns the captured canvas element.
   */
  const captureMapInLiberty = useCallback(async (): Promise<HTMLCanvasElement | null> => {
    const canvas = document.querySelector('.maplibregl-canvas') as HTMLCanvasElement | null;
    if (!canvas) return null;

    const prevStyle = mapStyle;
    const needsSwitch = prevStyle !== MAP_STYLES.liberty;

    if (needsSwitch) {
      setMapStyle(MAP_STYLES.liberty);
      // Wait for the style to load and tiles to render
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }

    // Capture after style settles
    const capturedCanvas = document.querySelector('.maplibregl-canvas') as HTMLCanvasElement | null;

    if (needsSwitch) {
      // Restore original style after a tick so the capture completes
      setTimeout(() => setMapStyle(prevStyle), 100);
    }

    return capturedCanvas;
  }, [mapStyle, setMapStyle]);

  // ── Export handlers ──

  const handlePointCsv = useCallback(() => {
    if (!queryResult) return;
    exportPointQueryCsv(queryResult, riskScore);
    addHistory('point', 'csv', `Point ${coordinates?.lat.toFixed(2)}, ${coordinates?.lng.toFixed(2)}`);
  }, [queryResult, riskScore, coordinates, addHistory]);

  const handlePointPdf = useCallback(async () => {
    if (!queryResult) return;
    const canvas = await captureMapInLiberty();
    exportPointAnalysisPdf(queryResult, riskScore, canvas);
    addHistory('point', 'pdf', `Point ${coordinates?.lat.toFixed(2)}, ${coordinates?.lng.toFixed(2)}`);
  }, [queryResult, riskScore, coordinates, addHistory, captureMapInLiberty]);

  const handlePolygonCsv = useCallback(() => {
    if (!zonalResults) return;
    exportZonalStatsCsv(zonalResults, enrichedSamplePoints, aggregateRisk, polygonAreaM2);
    addHistory('polygon', 'csv', `Polygon (${enrichedSamplePoints.length} pts)`);
  }, [zonalResults, enrichedSamplePoints, aggregateRisk, polygonAreaM2, addHistory]);

  const handlePolygonPdf = useCallback(async () => {
    const canvas = await captureMapInLiberty();
    exportPolygonAnalysisPdf(
      enrichedSamplePoints,
      aggregateRisk,
      zonalResults,
      polygonAreaM2,
      canvas,
    );
    addHistory('polygon', 'pdf', `Polygon (${enrichedSamplePoints.length} pts)`);
  }, [enrichedSamplePoints, aggregateRisk, zonalResults, polygonAreaM2, addHistory, captureMapInLiberty]);

  const handleComparisonCsv = useCallback(() => {
    exportComparisonCsv(comparisonLocations, activeSource);
    addHistory('comparison', 'csv', `${comparisonLocations.length} locations`);
  }, [comparisonLocations, activeSource, addHistory]);

  // ── Meta strings ──
  const pointMeta = hasPointData
    ? `${coordinates!.lat.toFixed(4)}, ${coordinates!.lng.toFixed(4)} · ${queryResult!.results.length} source(s)`
    : undefined;

  const polygonMeta = hasPolygonData
    ? `${enrichedSamplePoints.length} samples · ${
        polygonAreaM2
          ? polygonAreaM2 >= 1_000_000
            ? `${(polygonAreaM2 / 1_000_000).toFixed(1)} km²`
            : `${(polygonAreaM2 / 10_000).toFixed(1)} ha`
          : ''
      }${zonalResults ? ` · ${SOIL_PROPERTIES[zonalResults.property]?.name}` : ''}`
    : undefined;

  const comparisonMeta = hasComparison
    ? comparisonLocations.map((l) => l.label).join(', ')
    : undefined;

  return (
    <>
      <CenterPanel>
        {/* Page Header */}
        <div className="mb-2">
          <h2 className="text-lg font-semibold text-text-primary">Reports</h2>
          <p className="text-xs text-text-muted mt-0.5">
            Generate and download reports from your analyses.
          </p>
        </div>

        {/* Report Cards */}
        <div className="space-y-3">
          <ReportCard
            title="Point Analysis Report"
            description="Soil properties, source comparison, and risk score for a single location."
            available={hasPointData}
            unavailableReason="Select a location on the Dashboard first."
            onExportCsv={handlePointCsv}
            onExportPdf={handlePointPdf}
            meta={pointMeta}
          />

          <ReportCard
            title="Polygon Analysis Report"
            description="Zonal statistics, aggregate risk, and per-sample data for a drawn area."
            available={hasPolygonData}
            unavailableReason="Draw a polygon on the Analysis page first."
            onExportCsv={handlePolygonCsv}
            onExportPdf={handlePolygonPdf}
            meta={polygonMeta}
          />

          <ReportCard
            title="Location Comparison"
            description="Side-by-side soil property comparison across multiple locations."
            available={hasComparison}
            unavailableReason="Add at least 2 locations in the Analysis comparison view."
            onExportCsv={handleComparisonCsv}
            meta={comparisonMeta}
          />
        </div>

        {/* Export History */}
        <div className="bg-bg-card rounded-xl border border-border p-4 mt-4">
          <h3 className="text-sm font-medium text-text-secondary mb-3">
            Export History
          </h3>

          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <div className="w-10 h-10 rounded-lg bg-bg-tertiary flex items-center justify-center mb-3">
                <DownloadIcon />
              </div>
              <p className="text-xs text-text-muted max-w-xs">
                Generated reports will appear here. Exports are downloaded directly to your device.
              </p>
            </div>
          ) : (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {history.map((report) => (
                <HistoryRow key={report.id} report={report} />
              ))}
            </div>
          )}
        </div>
      </CenterPanel>

      <MapPanel />
    </>
  );
}
