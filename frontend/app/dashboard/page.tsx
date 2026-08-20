'use client';

import { CenterPanel } from '@/components/layout/center-panel';
import { MapPanel } from '@/components/layout/map-panel';
import { KPICards } from '@/components/panels/kpi-cards';
import { DepthProfile } from '@/components/charts/depth-profile';
import { ComparisonTable } from '@/components/panels/comparison-table';
import { SourceStatusBar } from '@/components/panels/source-status';
import { useDashboardStore } from '@/stores/dashboard-store';

export default function DashboardPage() {
  const { coordinates, queryResult, isLoading } = useDashboardStore();

  return (
    <>
      <CenterPanel>
        {/* Location & status */}
        {coordinates && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-3 py-2 bg-bg-tertiary rounded-lg text-xs text-text-secondary">
              <svg className="w-3.5 h-3.5 text-accent shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
              </svg>
              <span className="font-mono">{coordinates.lat}, {coordinates.lng}</span>
              {queryResult?.cached && (
                <span className="ml-auto text-[10px] text-text-muted bg-bg-secondary px-1.5 py-0.5 rounded">cached</span>
              )}
            </div>
            <SourceStatusBar />
          </div>
        )}

        {/* Empty state */}
        {!coordinates && !isLoading && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-bg-tertiary flex items-center justify-center mb-4">
              <svg className="w-7 h-7 text-text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
              </svg>
            </div>
            <h2 className="text-sm font-medium mb-1">Query soil data</h2>
            <p className="text-xs text-text-muted max-w-[240px]">
              Search for a location above or click anywhere on the map to query soil properties from all sources.
            </p>
          </div>
        )}

        {/* KPI Cards */}
        <KPICards />

        {/* Depth Profile Chart */}
        <DepthProfile />

        {/* Source Comparison Table */}
        <ComparisonTable />
      </CenterPanel>

      <MapPanel />
    </>
  );
}
