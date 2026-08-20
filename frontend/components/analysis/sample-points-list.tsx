'use client';

import { useAnalysisStore } from '@/stores/analysis-store';
import { SOIL_PROPERTIES } from '@soilhealth/shared';

const RISK_BADGE: Record<string, { text: string; bg: string }> = {
  low:      { text: 'text-risk-low',      bg: 'bg-risk-low/15' },
  medium:   { text: 'text-risk-medium',    bg: 'bg-risk-medium/15' },
  high:     { text: 'text-risk-high',      bg: 'bg-risk-high/15' },
  critical: { text: 'text-risk-critical',  bg: 'bg-risk-critical/15' },
};

export function SamplePointsList() {
  const {
    enrichedSamplePoints,
    highlightedPointIndex,
    setHighlightedPointIndex,
    selectedProperty,
  } = useAnalysisStore();

  if (enrichedSamplePoints.length === 0) return null;

  const propMeta = SOIL_PROPERTIES[selectedProperty];

  return (
    <div className="bg-bg-card rounded-xl border border-border p-4">
      <h3 className="text-sm font-medium text-text-secondary mb-3">
        Sample Points ({enrichedSamplePoints.length})
      </h3>

      <div className="max-h-64 overflow-y-auto space-y-1 pr-1">
        {enrichedSamplePoints.map((pt, i) => {
          const isHighlighted = i === highlightedPointIndex;
          const badge = RISK_BADGE[pt.risk.classification] ?? RISK_BADGE.medium;

          // Get the value for the selected property
          const propVal = pt.result.properties[selectedProperty];
          const displayVal = propVal
            ? `${propVal.value.toFixed(2)} ${propVal.unit}`
            : '—';

          return (
            <button
              key={i}
              onClick={() =>
                setHighlightedPointIndex(isHighlighted ? null : i)
              }
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                isHighlighted
                  ? 'bg-accent/15 border border-accent/30'
                  : 'hover:bg-bg-tertiary border border-transparent'
              }`}
            >
              {/* Index */}
              <span className="text-[10px] font-mono text-text-muted w-5 text-right shrink-0">
                {i + 1}
              </span>

              {/* Coordinates */}
              <span className="text-xs font-mono text-text-secondary truncate min-w-0">
                {pt.lat.toFixed(4)}, {pt.lng.toFixed(4)}
              </span>

              {/* Property value */}
              <span className="text-xs text-text-muted ml-auto shrink-0">
                {displayVal}
              </span>

              {/* Risk badge */}
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase shrink-0 ${badge.text} ${badge.bg}`}
              >
                {pt.risk.classification}
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer showing which property */}
      <div className="mt-2 pt-2 border-t border-border">
        <span className="text-[10px] text-text-muted">
          Showing: {propMeta?.name ?? selectedProperty}
        </span>
      </div>
    </div>
  );
}
