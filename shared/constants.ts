import type { SourceMeta, SoilPropertyMeta, SoilPropertyId } from './types';

// ── Data Sources ──

export const SOURCES: Record<string, SourceMeta> = {
  isda: {
    id: 'isda',
    name: 'iSDAsoil',
    resolution: '30m',
    coverage: 'Africa',
    hasUncertainty: true,
    depthLayers: [
      { label: '0-20 cm', from: 0, to: 20 },
      { label: '20-50 cm', from: 20, to: 50 },
    ],
  },
  soilgrids: {
    id: 'soilgrids',
    name: 'SoilGrids',
    resolution: '250m',
    coverage: 'Global',
    hasUncertainty: true,
    depthLayers: [
      { label: '0-5 cm', from: 0, to: 5 },
      { label: '5-15 cm', from: 5, to: 15 },
      { label: '15-30 cm', from: 15, to: 30 },
      { label: '30-60 cm', from: 30, to: 60 },
      { label: '60-100 cm', from: 60, to: 100 },
      { label: '100-200 cm', from: 100, to: 200 },
    ],
  },
  hwsd: {
    id: 'hwsd',
    name: 'HWSD v2',
    resolution: '~1km',
    coverage: 'Global',
    hasUncertainty: false,
    depthLayers: [
      { label: 'Topsoil (0-30 cm)', from: 0, to: 30 },
      { label: 'Subsoil (30-100 cm)', from: 30, to: 100 },
    ],
  },
};

// ── Soil Properties ──

export const SOIL_PROPERTIES: Record<SoilPropertyId, SoilPropertyMeta> = {
  ph: {
    id: 'ph',
    name: 'pH (H₂O)',
    unit: '',
    description: 'Soil acidity/alkalinity measured in water',
    colorScale: ['#d73027', '#1a9850'],
  },
  soc: {
    id: 'soc',
    name: 'Soil Organic Carbon',
    unit: 'g/kg',
    description: 'Organic carbon content in the fine earth fraction',
    colorScale: ['#ffffbf', '#1a472a'],
  },
  nitrogen: {
    id: 'nitrogen',
    name: 'Total Nitrogen',
    unit: 'g/kg',
    description: 'Total nitrogen content',
    colorScale: ['#fef0d9', '#b30000'],
  },
  sand: {
    id: 'sand',
    name: 'Sand Content',
    unit: '%',
    description: 'Sand fraction (50-2000 µm)',
    colorScale: ['#f7f7f7', '#c2a500'],
  },
  silt: {
    id: 'silt',
    name: 'Silt Content',
    unit: '%',
    description: 'Silt fraction (2-50 µm)',
    colorScale: ['#f7f7f7', '#7a6952'],
  },
  clay: {
    id: 'clay',
    name: 'Clay Content',
    unit: '%',
    description: 'Clay fraction (<2 µm)',
    colorScale: ['#f7f7f7', '#8c510a'],
  },
  cec: {
    id: 'cec',
    name: 'Cation Exchange Capacity',
    unit: 'cmol(+)/kg',
    description: 'Capacity to hold positively charged ions',
    colorScale: ['#f7fcfd', '#00441b'],
  },
  bulk_density: {
    id: 'bulk_density',
    name: 'Bulk Density',
    unit: 'kg/dm³',
    description: 'Mass of dry soil per unit volume',
    colorScale: ['#eff3ff', '#08519c'],
  },
  potassium: {
    id: 'potassium',
    name: 'Extractable Potassium',
    unit: 'ppm',
    description: 'Plant-available potassium',
    colorScale: ['#fff5eb', '#7f2704'],
  },
  phosphorus: {
    id: 'phosphorus',
    name: 'Extractable Phosphorus',
    unit: 'ppm',
    description: 'Plant-available phosphorus',
    colorScale: ['#fff5f0', '#67000d'],
  },
  base_saturation: {
    id: 'base_saturation',
    name: 'Base Saturation',
    unit: '%',
    description: 'Proportion of CEC occupied by base cations',
    colorScale: ['#f7fcf5', '#00441b'],
  },
  caco3: {
    id: 'caco3',
    name: 'Calcium Carbonate',
    unit: 'g/kg',
    description: 'CaCO₃ equivalent content',
    colorScale: ['#fff7ec', '#7f0000'],
  },
};

// ── Default KPI cards shown on dashboard ──

export const DEFAULT_KPI_PROPERTIES: SoilPropertyId[] = ['ph', 'soc', 'clay', 'cec'];

// ── Map defaults ──

export const MAP_STYLES = {
  liberty: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  positron: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
} as const;

export type MapStyleKey = keyof typeof MAP_STYLES;

export const MAP_DEFAULTS = {
  center: [20, 0] as [number, number], // Center of Africa
  zoom: 3,
  style: MAP_STYLES.dark,
};

// ── Africa bounding box (for iSDAsoil availability check) ──

export const AFRICA_BOUNDS = {
  west: -26,
  south: -38,
  east: 55,
  north: 38,
};

// ── API limits ──

/**
 * Largest point grid /api/analysis/risk-grid will serve in one request.
 * The map's finest overlay is 6x6, so this leaves headroom while keeping
 * the public endpoint's upstream cost bounded.
 */
export const MAX_GRID_POINTS = 64;
