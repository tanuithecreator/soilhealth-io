'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { SOURCES } from '@soilhealth/shared';
import type { SourceId } from '@soilhealth/shared';

export default function SettingsPage() {
  const { activeSource, setSource } = useDashboardStore();

  return (
    <div className="flex-1 overflow-y-auto p-6 max-w-2xl">
      <h1 className="text-xl font-semibold mb-6">Settings</h1>

      {/* Default source */}
      <section className="mb-8">
        <h2 className="text-sm font-medium text-text-secondary mb-3">Default Data Source</h2>
        <div className="space-y-2">
          {Object.values(SOURCES).map((source) => (
            <label
              key={source.id}
              className="flex items-center gap-3 p-3 bg-bg-card rounded-lg border border-border hover:border-border-hover cursor-pointer transition-colors"
            >
              <input
                type="radio"
                name="source"
                value={source.id}
                checked={activeSource === source.id}
                onChange={() => setSource(source.id as SourceId)}
                className="accent-accent"
              />
              <div>
                <p className="text-sm font-medium">{source.name}</p>
                <p className="text-xs text-text-muted">
                  {source.resolution} resolution · {source.coverage}
                </p>
              </div>
            </label>
          ))}
        </div>
      </section>

      {/* Degradation weights — placeholder for Phase 2 */}
      <section className="mb-8">
        <h2 className="text-sm font-medium text-text-secondary mb-3">Degradation Risk Weights</h2>
        <p className="text-xs text-text-muted">
          Configure component weights for the degradation risk index. Available in Phase 2.
        </p>
      </section>

      {/* Theme — currently dark only */}
      <section className="mb-8">
        <h2 className="text-sm font-medium text-text-secondary mb-3">Theme</h2>
        <div className="p-3 bg-bg-card rounded-lg border border-border">
          <p className="text-sm">Dark mode</p>
          <p className="text-xs text-text-muted">Light theme coming soon.</p>
        </div>
      </section>
    </div>
  );
}
