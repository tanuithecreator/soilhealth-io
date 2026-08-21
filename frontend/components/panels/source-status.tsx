'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { SOURCES } from '@soilhealth/shared';

export function SourceStatusBar() {
  const { queryResult, isLoading } = useDashboardStore();

  if (!queryResult && !isLoading) return null;

  const sources = Object.values(SOURCES);

  return (
    <div className="flex gap-1.5">
      {sources.map((source) => {
        const hasResult = queryResult?.results.some((r) => r.source === source.id);
        const error = queryResult?.errors.find((e) => e.source === source.id);

        // A masked pixel or absent credentials is an expected state, not a
        // fault — only a genuine failure earns the red badge.
        let status: 'loading' | 'ok' | 'error' | 'unavailable' = 'loading';
        if (!isLoading && queryResult) {
          if (hasResult) status = 'ok';
          else if (error) status = error.kind === 'failed' ? 'error' : 'unavailable';
          else status = 'unavailable';
        }

        return (
          <div
            key={source.id}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-medium border animate-fade-in ${
              status === 'ok'
                ? 'bg-success/10 border-success/20 text-success'
                : status === 'error'
                  ? 'bg-danger/10 border-danger/20 text-danger'
                  : status === 'unavailable'
                    ? 'bg-bg-tertiary border-border text-text-muted'
                    : 'bg-bg-tertiary border-border text-text-muted'
            }`}
            title={error?.message}
          >
            {/* Status dot */}
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                status === 'ok'
                  ? 'bg-success'
                  : status === 'error'
                    ? 'bg-danger'
                    : status === 'loading'
                      ? 'bg-text-muted animate-pulse'
                      : 'bg-text-muted'
              }`}
            />
            {source.name}
          </div>
        );
      })}
    </div>
  );
}
