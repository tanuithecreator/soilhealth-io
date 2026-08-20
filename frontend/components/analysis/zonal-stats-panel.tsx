'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useAnalysisStore } from '@/stores/analysis-store';
import { SOIL_PROPERTIES } from '@soilhealth/shared';
import type { SoilPropertyId } from '@soilhealth/shared';

// ── Property Selector ──

const AVAILABLE_PROPERTIES: SoilPropertyId[] = [
  'ph',
  'soc',
  'clay',
  'sand',
  'silt',
  'nitrogen',
  'cec',
  'bulk_density',
];

function PropertySelector({
  value,
  onChange,
}: {
  value: SoilPropertyId;
  onChange: (id: SoilPropertyId) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as SoilPropertyId)}
      className="text-xs bg-bg-tertiary border border-border rounded-lg px-2 py-1 text-text-primary focus:outline-none focus:border-accent"
    >
      {AVAILABLE_PROPERTIES.map((id) => (
        <option key={id} value={id}>
          {SOIL_PROPERTIES[id].name}
        </option>
      ))}
    </select>
  );
}

// ── Stat Cell ──

function StatCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-bg-tertiary/50 rounded-lg p-2.5 text-center">
      <p className="text-xs text-text-muted mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-text-primary">{value}</p>
    </div>
  );
}

// ── Custom Tooltip ──

function HistogramTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ value: number; payload: { bin: number } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const data = payload[0];
  return (
    <div className="bg-bg-card border border-border rounded-lg px-3 py-2 text-xs shadow-lg">
      <p className="text-text-secondary">
        Bin: <span className="text-text-primary font-medium">{data.payload.bin}</span>
      </p>
      <p className="text-text-secondary">
        Count: <span className="text-text-primary font-medium">{data.value}</span>
      </p>
    </div>
  );
}

// ── Main Component ──

export function ZonalStatsPanel() {
  const { zonalResults, isAnalyzing, selectedProperty, setSelectedProperty, polygon } =
    useAnalysisStore();

  if (isAnalyzing && polygon) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4 animate-pulse">
        <div className="h-3 w-32 bg-bg-tertiary rounded mb-4" />
        <div className="grid grid-cols-3 gap-2 mb-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-12 bg-bg-tertiary rounded-lg" />
          ))}
        </div>
        <div className="h-40 bg-bg-tertiary rounded" />
      </div>
    );
  }

  if (!zonalResults) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-medium text-text-secondary mb-3">
          Zonal Statistics
        </h3>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <div className="w-10 h-10 rounded-lg bg-bg-tertiary flex items-center justify-center mb-3">
            <svg
              className="w-5 h-5 text-text-muted"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 6.75V15m6-6v8.25m.503 3.498 4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 0 0-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0Z"
              />
            </svg>
          </div>
          <p className="text-sm text-text-muted max-w-xs">
            Use the polygon tool on the map to draw an area, then zonal statistics
            will be computed automatically.
          </p>
        </div>
      </div>
    );
  }

  const unit = SOIL_PROPERTIES[zonalResults.property]?.unit ?? '';
  const fmt = (v: number) => `${v.toFixed(2)}${unit ? ` ${unit}` : ''}`;

  return (
    <div className="bg-bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-text-secondary">
          Zonal Statistics
        </h3>
        <PropertySelector value={selectedProperty} onChange={setSelectedProperty} />
      </div>

      {/* Summary grid */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <StatCell label="Min" value={fmt(zonalResults.min)} />
        <StatCell label="Max" value={fmt(zonalResults.max)} />
        <StatCell label="Mean" value={fmt(zonalResults.mean)} />
        <StatCell label="Median" value={fmt(zonalResults.median)} />
        <StatCell label="Std Dev" value={fmt(zonalResults.stdDev)} />
        <StatCell label="Count" value={String(zonalResults.count)} />
      </div>

      {/* Histogram */}
      {zonalResults.histogram.length > 0 && (
        <div>
          <p className="text-xs text-text-muted mb-2">Distribution</p>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={zonalResults.histogram}
                margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--color-border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="bin"
                  tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
                  axisLine={{ stroke: 'var(--color-border)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={<HistogramTooltip />}
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                />
                <Bar
                  dataKey="count"
                  fill="var(--color-accent)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Metadata */}
      <div className="flex items-center gap-3 mt-3 pt-3 border-t border-border">
        <span className="text-xs text-text-muted">
          Source: <span className="text-text-secondary">{zonalResults.source}</span>
        </span>
        <span className="text-xs text-text-muted">
          Depth: <span className="text-text-secondary">{zonalResults.depth.label}</span>
        </span>
      </div>
    </div>
  );
}
