'use client';

import { useAnalysisStore } from '@/stores/analysis-store';

// ── Classification colours (matching --color-risk-*) ──

const RISK_COLORS: Record<string, { text: string; stroke: string; bg: string }> = {
  low:      { text: 'text-risk-low',      stroke: '#10b981', bg: 'bg-risk-low/15' },
  medium:   { text: 'text-risk-medium',    stroke: '#f59e0b', bg: 'bg-risk-medium/15' },
  high:     { text: 'text-risk-high',      stroke: '#f97316', bg: 'bg-risk-high/15' },
  critical: { text: 'text-risk-critical',  stroke: '#ef4444', bg: 'bg-risk-critical/15' },
};

const COMPONENT_LABELS: Record<string, string> = {
  soc: 'Organic Carbon',
  texture: 'Texture / Clay',
  ph: 'Soil pH',
  slope: 'Compaction',
};

// ── Circular Gauge ──

function CircularGauge({ value, color }: { value: number; color: string }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const progress = (value / 100) * circumference;

  return (
    <svg width="120" height="120" viewBox="0 0 120 120" className="shrink-0">
      {/* Background circle */}
      <circle
        cx="60"
        cy="60"
        r={radius}
        fill="none"
        stroke="currentColor"
        className="text-bg-tertiary"
        strokeWidth="8"
      />
      {/* Progress arc */}
      <circle
        cx="60"
        cy="60"
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference - progress}
        transform="rotate(-90 60 60)"
        style={{ transition: 'stroke-dashoffset 0.6s ease' }}
      />
      {/* Value text */}
      <text
        x="60"
        y="56"
        textAnchor="middle"
        fill={color}
        className="text-2xl font-semibold"
        style={{ fontSize: '28px', fontWeight: 600 }}
      >
        {value}
      </text>
      <text
        x="60"
        y="74"
        textAnchor="middle"
        className="text-text-muted"
        fill="currentColor"
        style={{ fontSize: '11px' }}
      >
        / 100
      </text>
    </svg>
  );
}

// ── Component Bar ──

function ComponentBar({
  label,
  score,
  weight,
}: {
  label: string;
  score: number;
  weight: number;
}) {
  const barColor =
    score < 25 ? '#10b981' : score < 50 ? '#f59e0b' : score < 75 ? '#f97316' : '#ef4444';

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-text-secondary">{label}</span>
        <span className="text-text-muted">
          {score} <span className="opacity-60">({(weight * 100).toFixed(0)}%)</span>
        </span>
      </div>
      <div className="h-1.5 bg-bg-tertiary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}

// ── Skeleton ──

function SkeletonCard() {
  return (
    <div className="bg-bg-card rounded-xl border border-border p-4 animate-pulse">
      <div className="h-3 w-40 bg-bg-tertiary rounded mb-4" />
      <div className="flex items-center gap-6">
        <div className="w-[120px] h-[120px] rounded-full bg-bg-tertiary" />
        <div className="flex-1 space-y-3">
          <div className="h-2 bg-bg-tertiary rounded w-full" />
          <div className="h-2 bg-bg-tertiary rounded w-5/6" />
          <div className="h-2 bg-bg-tertiary rounded w-4/6" />
          <div className="h-2 bg-bg-tertiary rounded w-3/6" />
        </div>
      </div>
    </div>
  );
}

// ── Main Component ──

export function RiskScoreCard() {
  const { riskScore, isAnalyzing } = useAnalysisStore();

  if (isAnalyzing) return <SkeletonCard />;

  if (!riskScore) {
    return (
      <div className="bg-bg-card rounded-xl border border-border p-4">
        <h3 className="text-sm font-medium text-text-secondary mb-3">
          Degradation Risk Score
        </h3>
        <p className="text-sm text-text-muted">
          Select a location on the dashboard to compute a degradation risk score.
        </p>
      </div>
    );
  }

  const colors = RISK_COLORS[riskScore.classification] ?? RISK_COLORS.medium;

  return (
    <div className="bg-bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-text-secondary">
          Degradation Risk Score
        </h3>
        <span
          className={`text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase ${colors.text} ${colors.bg}`}
        >
          {riskScore.classification}
        </span>
      </div>

      <div className="flex items-center gap-6">
        {/* Circular gauge */}
        <CircularGauge value={riskScore.total} color={colors.stroke} />

        {/* Component breakdown */}
        <div className="flex-1 space-y-2.5">
          {(Object.keys(riskScore.components) as Array<keyof typeof riskScore.components>).map(
            (key) => (
              <ComponentBar
                key={key}
                label={COMPONENT_LABELS[key] ?? key}
                score={riskScore.components[key]}
                weight={riskScore.weights[key]}
              />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
