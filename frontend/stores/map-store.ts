import { create } from 'zustand';
import { MAP_DEFAULTS } from '@soilhealth/shared';

// ── GeoJSON Feature (minimal self-contained definition) ──

interface GeoJsonFeature {
  type: 'Feature';
  geometry: Record<string, unknown>;
  properties: Record<string, unknown> | null;
  id?: string | number;
}

// ── State ──

interface MapState {
  viewport: { center: [number, number]; zoom: number };
  mapStyle: string;
  activeLayers: string[];
  drawnPolygon: GeoJsonFeature | null;
  isSplitView: boolean;
}

// ── Actions ──

interface MapActions {
  setViewport: (viewport: { center: [number, number]; zoom: number }) => void;
  setMapStyle: (style: string) => void;
  toggleLayer: (layerId: string) => void;
  setDrawnPolygon: (polygon: GeoJsonFeature | null) => void;
  toggleSplitView: () => void;
}

// ── Store ──

export const useMapStore = create<MapState & MapActions>()((set) => ({
  // State defaults
  viewport: {
    center: MAP_DEFAULTS.center,
    zoom: MAP_DEFAULTS.zoom,
  },
  mapStyle: MAP_DEFAULTS.style,
  activeLayers: [],
  drawnPolygon: null,
  isSplitView: false,

  // Actions
  setViewport: (viewport) => set({ viewport }),
  setMapStyle: (style) => set({ mapStyle: style }),
  toggleLayer: (layerId) =>
    set((state) => ({
      activeLayers: state.activeLayers.includes(layerId)
        ? state.activeLayers.filter((id) => id !== layerId)
        : [...state.activeLayers, layerId],
    })),
  setDrawnPolygon: (polygon) => set({ drawnPolygon: polygon }),
  toggleSplitView: () =>
    set((state) => ({ isSplitView: !state.isSplitView })),
}));
