'use client';

import { useUIStore } from '@/stores/ui-store';
import { MapView } from '@/components/map/map-view';
import type { DrawControls } from '@/components/map/map-view';
import { MapControls } from '@/components/map/map-controls';
import { RiskOverlayToggle } from '@/components/map/risk-overlay-toggle';
import { useRiskOverlay } from '@/lib/use-risk-overlay';
import { useMapStore } from '@/stores/map-store';
import { useAnalysisStore } from '@/stores/analysis-store';
import { useState, useCallback, useRef, useEffect } from 'react';

export function MapPanel() {
  const { mapPanelCollapsed, toggleMapPanel } = useUIStore();
  const { viewport } = useMapStore();
  const { riskPoints, isLoading, phase, loadOverlay, clearOverlay } = useRiskOverlay();
  const [showOverlay, setShowOverlay] = useState(false);
  const [drawControls, setDrawControls] = useState<DrawControls | null>(null);
  const drawEnabled = useAnalysisStore((s) => s.drawEnabled);
  const polygon = useAnalysisStore((s) => s.polygon);
  const enrichedSamplePoints = useAnalysisStore((s) => s.enrichedSamplePoints);
  const highlightedPointIndex = useAnalysisStore((s) => s.highlightedPointIndex);
  const setHighlightedPointIndex = useAnalysisStore((s) => s.setHighlightedPointIndex);
  const [isDrawing, setIsDrawing] = useState(false);

  // Debounce timer for viewport changes
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const handleToggle = useCallback(() => {
    if (showOverlay) {
      setShowOverlay(false);
      clearOverlay();
    } else {
      setShowOverlay(true);
      const zoom = viewport.zoom;
      const [lng, lat] = viewport.center;
      const latSpan = 180 / Math.pow(2, zoom);
      const lngSpan = 360 / Math.pow(2, zoom);
      loadOverlay({
        north: lat + latSpan / 2,
        south: lat - latSpan / 2,
        east: lng + lngSpan / 2,
        west: lng - lngSpan / 2,
      });
    }
  }, [showOverlay, clearOverlay, loadOverlay, viewport]);

  // Reset drawing indicator when polygon is completed
  useEffect(() => {
    if (polygon) setIsDrawing(false);
  }, [polygon]);

  // Re-load overlay when viewport changes (debounced)
  useEffect(() => {
    if (!showOverlay) return;

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      const zoom = viewport.zoom;
      const [lng, lat] = viewport.center;
      const latSpan = 180 / Math.pow(2, zoom);
      const lngSpan = 360 / Math.pow(2, zoom);
      loadOverlay({
        north: lat + latSpan / 2,
        south: lat - latSpan / 2,
        east: lng + lngSpan / 2,
        west: lng - lngSpan / 2,
      });
    }, 800);

    return () => clearTimeout(debounceRef.current);
  }, [showOverlay, viewport, loadOverlay]);

  const handleSamplePointClick = useCallback(
    (index: number) => {
      setHighlightedPointIndex(
        index === highlightedPointIndex ? null : index,
      );
    },
    [highlightedPointIndex, setHighlightedPointIndex],
  );

  if (mapPanelCollapsed) {
    return (
      <div className="flex flex-col items-center w-10 bg-bg-secondary border-l border-border shrink-0 transition-all duration-300">
        <button
          onClick={toggleMapPanel}
          className="mt-3 p-2 rounded-lg text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
          title="Expand map panel"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-w-0 relative transition-all duration-300">
      {/* Map header with controls */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-start justify-between pointer-events-none">
        <div className="flex flex-col gap-2 pointer-events-auto">
          <MapControls />
          <RiskOverlayToggle
            active={showOverlay}
            loading={isLoading}
            phase={phase}
            onToggle={handleToggle}
          />

          {/* Draw polygon controls — visible when on Analysis page */}
          {drawEnabled && drawControls && (
            <div className="flex gap-1.5">
              {!polygon ? (
                <button
                  onClick={() => {
                    drawControls.startDraw();
                    setIsDrawing(true);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isDrawing
                      ? 'bg-accent text-white'
                      : 'bg-bg-secondary/90 backdrop-blur-sm text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
                  }`}
                  title="Click to draw a polygon on the map"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z" />
                  </svg>
                  {isDrawing ? 'Drawing...' : 'Draw Area'}
                </button>
              ) : (
                <button
                  onClick={() => {
                    drawControls.deleteDraw();
                    setIsDrawing(false);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-bg-secondary/90 backdrop-blur-sm text-danger hover:bg-danger/10 transition-colors"
                  title="Clear drawn polygon"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                  </svg>
                  Clear Area
                </button>
              )}
            </div>
          )}
        </div>
        <button
          onClick={toggleMapPanel}
          className="p-1.5 rounded-lg bg-bg-secondary/90 backdrop-blur-sm text-text-muted hover:bg-bg-tertiary hover:text-text-primary transition-colors pointer-events-auto"
          title="Collapse map panel"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </button>
      </div>

      {/* Risk overlay legend */}
      {showOverlay && riskPoints.length > 0 && (
        <div className="absolute bottom-8 left-3 z-10 bg-bg-secondary/90 backdrop-blur-sm rounded-lg border border-border p-3 pointer-events-auto">
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">Degradation Risk</p>
          <div
            className="h-3 w-full rounded-sm mb-1"
            style={{ background: 'linear-gradient(to right, #10b981, #f59e0b, #f97316, #ef4444)' }}
          />
          <div className="flex justify-between text-[9px] text-text-muted">
            <span>Low</span>
            <span>Medium</span>
            <span>High</span>
            <span>Critical</span>
          </div>
          <p className="text-[9px] text-text-muted mt-2">
            {phase === 'coarse' ? 'Sampling 4x4...' :
             phase === 'refining' ? 'Refining to 6x6...' :
             `${riskPoints.length} points · SoilGrids`}
          </p>
        </div>
      )}

      {/* Sample points legend */}
      {enrichedSamplePoints.length > 0 && (
        <div className={`absolute ${showOverlay && riskPoints.length > 0 ? 'bottom-36' : 'bottom-8'} left-3 z-10 bg-bg-secondary/90 backdrop-blur-sm rounded-lg border border-border p-3 pointer-events-auto`}>
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">Sample Points</p>
          <div className="flex flex-col gap-1.5">
            {[
              { label: 'Low', color: '#10b981' },
              { label: 'Medium', color: '#f59e0b' },
              { label: 'High', color: '#f97316' },
              { label: 'Critical', color: '#ef4444' },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full border border-white/50 shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="text-[10px] text-text-muted">{label}</span>
              </div>
            ))}
          </div>
          <p className="text-[9px] text-text-muted mt-2">
            {enrichedSamplePoints.length} sample{enrichedSamplePoints.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}

      {/* Map */}
      <MapView
        riskPoints={riskPoints}
        showRiskOverlay={showOverlay}
        samplePoints={enrichedSamplePoints}
        highlightedPointIndex={highlightedPointIndex}
        onSamplePointClick={handleSamplePointClick}
        onDrawReady={(controls) => setDrawControls(controls)}
      />
    </div>
  );
}
