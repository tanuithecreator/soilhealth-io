import { create } from 'zustand';

// ── State ──

type ActivePage = 'dashboard' | 'analysis' | 'reports' | 'settings';

interface UiState {
  sidebarCollapsed: boolean;
  centerPanelCollapsed: boolean;
  mapPanelCollapsed: boolean;
  activePage: ActivePage;
}

// ── Actions ──

interface UiActions {
  toggleSidebar: () => void;
  toggleCenterPanel: () => void;
  toggleMapPanel: () => void;
  setActivePage: (page: ActivePage) => void;
}

// ── Store ──

export const useUIStore = create<UiState & UiActions>()((set) => ({
  // State defaults
  sidebarCollapsed: false,
  centerPanelCollapsed: false,
  mapPanelCollapsed: false,
  activePage: 'dashboard',

  // Actions
  toggleSidebar: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  toggleCenterPanel: () =>
    set((state) => ({ centerPanelCollapsed: !state.centerPanelCollapsed })),
  toggleMapPanel: () =>
    set((state) => ({ mapPanelCollapsed: !state.mapPanelCollapsed })),
  setActivePage: (page) => set({ activePage: page }),
}));
