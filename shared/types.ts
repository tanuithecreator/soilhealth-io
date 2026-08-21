// ── Data Sources ──

export type SourceId = 'isda' | 'soilgrids' | 'hwsd';

export interface SourceMeta {
  id: SourceId;
  name: string;
  resolution: string;
  coverage: string;
  hasUncertainty: boolean;
  depthLayers: DepthLayer[];
}

// ── Depth ──

export interface DepthLayer {
  label: string;
  from: number; // cm
  to: number;   // cm
}

// ── Soil Properties ──

export type SoilPropertyId =
  | 'ph'
  | 'soc'
  | 'nitrogen'
  | 'sand'
  | 'silt'
  | 'clay'
  | 'cec'
  | 'bulk_density'
  | 'potassium'
  | 'phosphorus'
  | 'base_saturation'
  | 'caco3';

export interface SoilPropertyMeta {
  id: SoilPropertyId;
  name: string;
  unit: string;
  description: string;
  colorScale: [string, string]; // [low color, high color]
}

// ── Query Results ──

export interface SoilPropertyValue {
  value: number;
  unit: string;
  depth: DepthLayer;
  uncertainty?: {
    q05: number;
    q95: number;
  };
}

export interface SoilQueryResult {
  source: SourceId;
  lat: number;
  lng: number;
  properties: Record<string, SoilPropertyValue>;
  metadata: {
    resolution: string;
    timestamp: string;
    version: string;
  };
}

/**
 * Why a source produced nothing. `no_data` and `unconfigured` are expected
 * states the UI shows neutrally; only `failed` indicates something broken.
 */
export type SourceFailureKind = 'no_data' | 'unconfigured' | 'failed';

export interface SourceFailure {
  source: SourceId;
  message: string;
  kind: SourceFailureKind;
}

export interface MultiSourceQueryResult {
  lat: number;
  lng: number;
  results: SoilQueryResult[];
  errors: SourceFailure[];
  cached: boolean;
}

// ── Zonal Statistics ──

export interface ZonalStats {
  source: SourceId;
  property: SoilPropertyId;
  depth: DepthLayer;
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  count: number;
  histogram: { bin: number; count: number }[];
}

// ── Search ──

export type SearchIntent =
  | 'location_query'
  | 'property_query'
  | 'comparison'
  | 'risk_assessment'
  | 'region_analysis';

export interface SearchResult {
  intent: SearchIntent;
  lat?: number;
  lng?: number;
  placeName?: string;
  property?: SoilPropertyId;
  regionId?: string;
  sources?: SourceId[];
}

// ── Degradation Risk ──

export interface DegradationScore {
  total: number; // 0-100
  classification: 'low' | 'medium' | 'high' | 'critical';
  components: {
    soc: number;
    texture: number;
    slope: number;
    ph: number;
  };
  weights: {
    soc: number;
    texture: number;
    slope: number;
    ph: number;
  };
}

// ── Enriched Sample Point (polygon analysis) ──

export interface EnrichedSamplePoint {
  lat: number;
  lng: number;
  result: SoilQueryResult;
  risk: DegradationScore;
}
