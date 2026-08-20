'use client';

import { useDashboardStore } from '@/stores/dashboard-store';
import { useMapStore } from '@/stores/map-store';
import { SOURCES, SOIL_PROPERTIES, DEFAULT_KPI_PROPERTIES, MAP_STYLES } from '@soilhealth/shared';
import type { SoilPropertyId, MapStyleKey } from '@soilhealth/shared';

const STYLE_LABELS: Record<MapStyleKey, string> = {
  dark: 'Dark',
  liberty: 'Liberty',
  positron: 'Light',
};

export function MapControls() {
  const { activeSource, setSource, activeProperty, setProperty } = useDashboardStore();
  const { mapStyle, setMapStyle } = useMapStore();

  const currentStyleKey = (Object.entries(MAP_STYLES) as [MapStyleKey, string][]).find(
    ([, url]) => url === mapStyle,
  )?.[0] ?? 'dark';

  return (
    <div className="flex flex-col gap-2 pointer-events-auto">
      {/* Source selector */}
      <div className="flex gap-1 bg-bg-secondary/90 backdrop-blur-sm rounded-lg p-1">
        {Object.values(SOURCES).map((source) => (
          <button
            key={source.id}
            onClick={() => setSource(source.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeSource === source.id
                ? 'bg-accent text-white'
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
            }`}
          >
            {source.name}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {/* Property selector */}
        <select
          value={activeProperty}
          onChange={(e) => setProperty(e.target.value as SoilPropertyId)}
          className="bg-bg-secondary/90 backdrop-blur-sm text-text-primary text-xs rounded-lg border border-border px-3 py-2 outline-none focus:border-accent cursor-pointer flex-1"
        >
          {DEFAULT_KPI_PROPERTIES.map((propId) => {
            const prop = SOIL_PROPERTIES[propId];
            return (
              <option key={propId} value={propId}>
                {prop.name} {prop.unit ? `(${prop.unit})` : ''}
              </option>
            );
          })}
          <option disabled>───────</option>
          {Object.values(SOIL_PROPERTIES)
            .filter((p) => !DEFAULT_KPI_PROPERTIES.includes(p.id))
            .map((prop) => (
              <option key={prop.id} value={prop.id}>
                {prop.name} {prop.unit ? `(${prop.unit})` : ''}
              </option>
            ))}
        </select>

        {/* Map style switcher */}
        <select
          value={currentStyleKey}
          onChange={(e) => setMapStyle(MAP_STYLES[e.target.value as MapStyleKey])}
          className="bg-bg-secondary/90 backdrop-blur-sm text-text-primary text-xs rounded-lg border border-border px-2 py-2 outline-none focus:border-accent cursor-pointer"
        >
          {(Object.keys(MAP_STYLES) as MapStyleKey[]).map((key) => (
            <option key={key} value={key}>
              {STYLE_LABELS[key]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
