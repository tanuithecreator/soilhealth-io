import { create } from 'zustand';
import type {
  ZonalStats,
  DegradationScore,
  MultiSourceQueryResult,
  SoilPropertyId,
  EnrichedSamplePoint,
} from '@soilhealth/shared';
import type { Feature, Polygon } from 'geojson';

// ── State ──

interface AnalysisState {
  polygon: Feature<Polygon> | null;
  enrichedSamplePoints: EnrichedSamplePoint[];
  aggregateRisk: DegradationScore | null;
  polygonAreaM2: number | null;
  highlightedPointIndex: number | null;
  zonalResults: ZonalStats | null;
  selectedProperty: SoilPropertyId;
  drawEnabled: boolean;
  riskScore: DegradationScore | null;
  isAnalyzing: boolean;
  comparisonLocations: Array<{
    lat: number;
    lng: number;
    label: string;
    result: MultiSourceQueryResult | null;
  }>;
}

// ── Actions ──

interface AnalysisActions {
  setPolygon: (polygon: Feature<Polygon> | null) => void;
  setEnrichedSamplePoints: (points: EnrichedSamplePoint[]) => void;
  setAggregateRisk: (risk: DegradationScore | null) => void;
  setPolygonAreaM2: (area: number | null) => void;
  setHighlightedPointIndex: (index: number | null) => void;
  setSelectedProperty: (property: SoilPropertyId) => void;
  setDrawEnabled: (enabled: boolean) => void;
  addComparisonLocation: (location: {
    lat: number;
    lng: number;
    label: string;
    result: MultiSourceQueryResult | null;
  }) => void;
  removeComparisonLocation: (index: number) => void;
  setZonalResults: (results: ZonalStats | null) => void;
  setRiskScore: (score: DegradationScore | null) => void;
  setAnalyzing: (analyzing: boolean) => void;
  clearAnalysis: () => void;
}

// ── Store ──

export const useAnalysisStore = create<AnalysisState & AnalysisActions>()(
  (set) => ({
    // State defaults
    polygon: null,
    enrichedSamplePoints: [],
    aggregateRisk: null,
    polygonAreaM2: null,
    highlightedPointIndex: null,
    zonalResults: null,
    selectedProperty: 'ph',
    drawEnabled: false,
    riskScore: null,
    isAnalyzing: false,
    comparisonLocations: [],

    // Actions
    setPolygon: (polygon) => set({ polygon }),
    setEnrichedSamplePoints: (points) =>
      set({ enrichedSamplePoints: points }),
    setAggregateRisk: (risk) => set({ aggregateRisk: risk }),
    setPolygonAreaM2: (area) => set({ polygonAreaM2: area }),
    setHighlightedPointIndex: (index) =>
      set({ highlightedPointIndex: index }),
    setSelectedProperty: (property) => set({ selectedProperty: property }),
    setDrawEnabled: (enabled) => set({ drawEnabled: enabled }),
    addComparisonLocation: (location) =>
      set((state) => ({
        comparisonLocations:
          state.comparisonLocations.length < 4
            ? [...state.comparisonLocations, location]
            : state.comparisonLocations,
      })),
    removeComparisonLocation: (index) =>
      set((state) => ({
        comparisonLocations: state.comparisonLocations.filter(
          (_, i) => i !== index,
        ),
      })),
    setZonalResults: (results) => set({ zonalResults: results }),
    setRiskScore: (score) => set({ riskScore: score }),
    setAnalyzing: (analyzing) => set({ isAnalyzing: analyzing }),
    clearAnalysis: () =>
      set({
        polygon: null,
        enrichedSamplePoints: [],
        aggregateRisk: null,
        polygonAreaM2: null,
        highlightedPointIndex: null,
        zonalResults: null,
        riskScore: null,
        isAnalyzing: false,
        comparisonLocations: [],
      }),
  }),
);
