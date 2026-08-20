import { create } from 'zustand';
import {
  type SourceId,
  type SoilPropertyId,
  type DepthLayer,
  type MultiSourceQueryResult,
} from '@soilhealth/shared';

// ── State ──

interface DashboardState {
  activeSource: SourceId | null;
  activeProperty: SoilPropertyId;
  coordinates: { lat: number; lng: number } | null;
  activeDepth: DepthLayer | null;
  queryResult: MultiSourceQueryResult | null;
  isLoading: boolean;
}

// ── Actions ──

interface DashboardActions {
  setSource: (source: SourceId | null) => void;
  setProperty: (property: SoilPropertyId) => void;
  setCoordinates: (coords: { lat: number; lng: number } | null) => void;
  setDepth: (depth: DepthLayer | null) => void;
  setQueryResult: (result: MultiSourceQueryResult | null) => void;
  setLoading: (loading: boolean) => void;
}

// ── Store ──

export const useDashboardStore = create<DashboardState & DashboardActions>()(
  (set) => ({
    // State defaults
    activeSource: 'isda',
    activeProperty: 'ph',
    coordinates: null,
    activeDepth: null,
    queryResult: null,
    isLoading: false,

    // Actions
    setSource: (source) => set({ activeSource: source }),
    setProperty: (property) => set({ activeProperty: property }),
    setCoordinates: (coords) => set({ coordinates: coords }),
    setDepth: (depth) => set({ activeDepth: depth }),
    // A source can be skipped (iSDA outside Africa) or return nothing
    // (SoilGrids over urban pixels). Move the selection to a source that
    // actually has data, otherwise the panels render dashes beside a
    // result that did arrive.
    setQueryResult: (result) =>
      set((state) => {
        if (!result || result.results.length === 0) {
          return { queryResult: result };
        }

        const activeHasData = result.results.some((r) => r.source === state.activeSource);

        return {
          queryResult: result,
          activeSource: activeHasData ? state.activeSource : result.results[0].source,
        };
      }),
    setLoading: (loading) => set({ isLoading: loading }),
  }),
);
