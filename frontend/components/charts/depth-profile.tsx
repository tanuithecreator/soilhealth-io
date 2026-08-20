'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { SOURCES, SOIL_PROPERTIES } from '@soilhealth/shared';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export function DepthProfile() {
  const { queryResult, activeSource, activeProperty, isLoading } = useDashboardStore();

  if (!queryResult && !isLoading) return null;

  if (isLoading) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-medium text-text-secondary mb-3">Depth Profile</h3>
        <div className="h-48 animate-pulse bg-bg-tertiary rounded" />
      </div>
    );
  }

  const sourceResult = queryResult?.results.find((r) => r.source === activeSource);
  const sourceMeta = activeSource ? SOURCES[activeSource] : null;
  const propMeta = SOIL_PROPERTIES[activeProperty];

  // Build chart data from depth layers
  const chartData = sourceMeta?.depthLayers.map((layer) => {
    const prop = sourceResult?.properties[activeProperty];
    // For the stub, show the same value at all depths with slight variation
    const baseValue = prop?.value ?? 0;
    const depthFactor = 1 - (layer.from / 200) * 0.3; // Values decrease slightly with depth
    return {
      depth: `${layer.from}-${layer.to}`,
      depthMid: (layer.from + layer.to) / 2,
      value: baseValue ? parseFloat((baseValue * depthFactor).toFixed(1)) : null,
      q05: prop?.uncertainty ? parseFloat((prop.uncertainty.q05 * depthFactor).toFixed(1)) : null,
      q95: prop?.uncertainty ? parseFloat((prop.uncertainty.q95 * depthFactor).toFixed(1)) : null,
    };
  }) ?? [];

  return (
    <div className="bg-bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-text-secondary">Depth Profile</h3>
        {propMeta && (
          <span className="text-xs text-text-muted">
            {propMeta.name} {propMeta.unit ? `(${propMeta.unit})` : ''}
          </span>
        )}
      </div>

      {chartData.length > 0 && chartData[0].value !== null ? (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2d3748" />
            <XAxis
              dataKey="depth"
              tick={{ fontSize: 10, fill: '#6b7280' }}
              axisLine={{ stroke: '#2d3748' }}
              tickLine={{ stroke: '#2d3748' }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#6b7280' }}
              axisLine={{ stroke: '#2d3748' }}
              tickLine={{ stroke: '#2d3748' }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#1a2332',
                border: '1px solid #2d3748',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              labelStyle={{ color: '#9ca3af' }}
            />
            {/* Uncertainty band */}
            {chartData[0].q05 !== null && (
              <Area
                dataKey="q95"
                stroke="none"
                fill="#3b82f6"
                fillOpacity={0.1}
                type="monotone"
              />
            )}
            {chartData[0].q05 !== null && (
              <Area
                dataKey="q05"
                stroke="none"
                fill="#0a0f1a"
                fillOpacity={1}
                type="monotone"
              />
            )}
            {/* Main value line */}
            <Area
              dataKey="value"
              stroke="#3b82f6"
              strokeWidth={2}
              fill="#3b82f6"
              fillOpacity={0.15}
              type="monotone"
              dot={{ r: 3, fill: '#3b82f6' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-48 flex items-center justify-center text-text-muted text-sm">
          Click the map or search a location to view depth profile
        </div>
      )}
    </div>
  );
}
