'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { DEFAULT_KPI_PROPERTIES, SOIL_PROPERTIES, SOURCES } from '@soilhealth/shared';

function SkeletonCard() {
  return (
    <div className="bg-bg-card rounded-xl border border-border p-4 animate-pulse">
      <div className="h-3 w-16 bg-bg-tertiary rounded mb-3" />
      <div className="h-7 w-20 bg-bg-tertiary rounded mb-2" />
      <div className="h-3 w-24 bg-bg-tertiary rounded" />
    </div>
  );
}

export function KPICards() {
  const { queryResult, isLoading, activeSource } = useDashboardStore();

  if (!queryResult && !isLoading) return null;

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3">
        {DEFAULT_KPI_PROPERTIES.map((id) => (
          <SkeletonCard key={id} />
        ))}
      </div>
    );
  }

  if (queryResult && queryResult.results.length === 0) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4 animate-fade-in">
        <p className="text-sm font-medium">No soil data for this location</p>
        <ul className="mt-2 space-y-1">
          {queryResult.errors.map((err) => (
            <li key={err.source} className="text-xs text-text-muted">
              <span className="text-text-secondary">{SOURCES[err.source]?.name ?? err.source}</span>
              {' — '}
              {err.message}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const sourceResult = queryResult?.results.find((r) => r.source === activeSource);

  return (
    <div className="grid grid-cols-2 gap-3">
      {DEFAULT_KPI_PROPERTIES.map((propId, i) => {
        const meta = SOIL_PROPERTIES[propId];
        const value = sourceResult?.properties[propId];

        return (
          <div
            key={propId}
            className="bg-bg-card rounded-xl border border-border p-4 hover:border-border-hover transition-colors animate-scale-in"
            style={{ animationDelay: `${i * 50}ms`, animationFillMode: 'backwards' }}
          >
            <p className="text-xs text-text-muted font-medium">{meta.name}</p>
            <p className="text-2xl font-semibold mt-1">
              {value ? (
                <>
                  {value.value.toFixed(1)}
                  {meta.unit && (
                    <span className="text-sm text-text-secondary ml-1">{meta.unit}</span>
                  )}
                </>
              ) : (
                <span className="text-text-muted">—</span>
              )}
            </p>
            {value?.uncertainty && (
              <p className="text-xs text-text-muted mt-1">
                [{value.uncertainty.q05.toFixed(1)}–{value.uncertainty.q95.toFixed(1)}]
              </p>
            )}
            {!value?.uncertainty && activeSource && SOURCES[activeSource] && !SOURCES[activeSource].hasUncertainty && (
              <p className="text-xs text-text-muted mt-1">No uncertainty data</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
