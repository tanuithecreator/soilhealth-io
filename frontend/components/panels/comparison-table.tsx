'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { SOURCES, SOIL_PROPERTIES, DEFAULT_KPI_PROPERTIES } from '@soilhealth/shared';
import type { SoilPropertyId } from '@soilhealth/shared';

export function ComparisonTable() {
  const { queryResult, isLoading } = useDashboardStore();

  const properties: SoilPropertyId[] = [...DEFAULT_KPI_PROPERTIES, 'sand', 'silt', 'nitrogen'];
  const sources = Object.values(SOURCES);

  if (!queryResult && !isLoading) return null;

  if (isLoading) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-medium text-text-secondary mb-3">Source Comparison</h3>
        <div className="animate-pulse space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 bg-bg-tertiary rounded" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg-card rounded-xl border border-border overflow-hidden animate-fade-in">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-medium text-text-secondary">Source Comparison</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left px-4 py-2 text-text-muted font-medium">Property</th>
              {sources.map((s) => (
                <th key={s.id} className="text-right px-4 py-2 text-text-muted font-medium">
                  {s.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {properties.map((propId) => {
              const meta = SOIL_PROPERTIES[propId];
              return (
                <tr key={propId} className="border-b border-border/50 hover:bg-bg-tertiary/30">
                  <td className="px-4 py-2 text-text-secondary">
                    {meta.name}
                    {meta.unit && <span className="text-text-muted ml-1">({meta.unit})</span>}
                  </td>
                  {sources.map((s) => {
                    const result = queryResult?.results.find((r) => r.source === s.id);
                    const value = result?.properties[propId];
                    const error = queryResult?.errors.find((e) => e.source === s.id);

                    return (
                      <td key={s.id} className="text-right px-4 py-2 font-mono">
                        {value ? (
                          <span className="text-text-primary">{value.value.toFixed(1)}</span>
                        ) : error ? (
                          <span className="text-danger text-[10px]" title={error.message}>
                            Unavailable
                          </span>
                        ) : (
                          <span className="text-text-muted">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
