'use client';

import { useUIStore } from '@/stores/ui-store';
import { SmartSearchBar } from '@/components/search/smart-search-bar';

interface CenterPanelProps {
  children: React.ReactNode;
}

export function CenterPanel({ children }: CenterPanelProps) {
  const { centerPanelCollapsed, toggleCenterPanel, mapPanelCollapsed } = useUIStore();

  if (centerPanelCollapsed) {
    return (
      <div className="flex flex-col items-center w-10 bg-bg-secondary border-r border-border shrink-0">
        <button
          onClick={toggleCenterPanel}
          className="mt-3 p-2 rounded-lg text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
          title="Expand metrics panel"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
          </svg>
        </button>
      </div>
    );
  }

  // When map is collapsed, center panel expands to fill available space
  const widthClass = mapPanelCollapsed
    ? 'flex-1'
    : 'w-full md:w-[420px] md:min-w-[300px] md:max-w-[480px] md:shrink-0';

  return (
    <div className={`flex flex-col ${widthClass} bg-bg-secondary border-r border-border overflow-hidden`}>
      {/* Header with search bar and collapse */}
      <div className="flex items-center gap-2 px-4 h-14 border-b border-border shrink-0">
        <div className="flex-1 min-w-0">
          <SmartSearchBar />
        </div>
        <button
          onClick={toggleCenterPanel}
          className="p-1.5 rounded-lg text-text-muted hover:bg-bg-tertiary hover:text-text-primary transition-colors shrink-0"
          title="Collapse metrics panel"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
          </svg>
        </button>
      </div>

      {/* Scrollable content area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {children}
      </div>
    </div>
  );
}
