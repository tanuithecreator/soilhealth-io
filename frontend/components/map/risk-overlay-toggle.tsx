'use client';

interface RiskOverlayToggleProps {
  active: boolean;
  loading: boolean;
  phase: 'idle' | 'coarse' | 'refining' | 'done';
  onToggle: () => void;
}

export function RiskOverlayToggle({ active, loading, phase, onToggle }: RiskOverlayToggleProps) {
  return (
    <button
      onClick={onToggle}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
        active
          ? 'bg-danger/20 border border-danger/30 text-danger'
          : 'bg-bg-secondary/90 backdrop-blur-sm border border-border text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
      }`}
      title={active ? 'Hide global risk overlay' : 'Show global degradation risk overlay (SoilGrids)'}
    >
      {/* Shield icon */}
      <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m0-10.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.75c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.57-.598-3.75h-.152c-3.196 0-6.1-1.25-8.25-3.286Z"
        />
      </svg>

      {active ? (
        <>
          Global Risk
          {loading && (
            <span className="w-3 h-3 border-2 border-danger/30 border-t-danger rounded-full animate-spin" />
          )}
          {!loading && phase === 'done' && (
            <span className="text-[9px] opacity-60">ON</span>
          )}
        </>
      ) : (
        'Global Risk'
      )}
    </button>
  );
}
