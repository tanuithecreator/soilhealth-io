'use client';

import { useAnalysisStore } from '@/stores/analysis-store';
import { useDashboardStore } from '@/stores/dashboard-store';
import { SOIL_PROPERTIES, DEFAULT_KPI_PROPERTIES } from '@soilhealth/shared';
import type { DegradationScore, MultiSourceQueryResult, SoilPropertyId } from '@soilhealth/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

// ── Helpers ──

function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function riskColor(classification: DegradationScore['classification']): string {
  switch (classification) {
    case 'low': return 'text-risk-low';
    case 'medium': return 'text-risk-medium';
    case 'high': return 'text-risk-high';
    case 'critical': return 'text-risk-critical';
  }
}

// ── Search suggestion type ──

interface Suggestion {
  lat: number;
  lng: number;
  displayName: string;
}

// ── Smart Location Search (with suggestions dropdown) ──

function LocationSearch({ onResult }: {
  onResult: (data: { lat: number; lng: number; label: string; result: MultiSourceQueryResult }) => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isFocused, setIsFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Debounced geocoding suggestions
  useEffect(() => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        // Silently fail for suggestions
      }
    }, 300);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const selectLocation = useCallback(async (lat: number, lng: number, label: string) => {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setQuery('');

    try {
      const queryRes = await fetch(`/api/query?lat=${lat}&lng=${lng}`);
      if (!queryRes.ok) throw new Error('Query failed');
      const result: MultiSourceQueryResult = await queryRes.json();

      onResult({ lat, lng, label, result });
    } catch {
      setError('Failed to fetch soil data');
    } finally {
      setLoading(false);
    }
  }, [onResult]);

  const handleSubmit = useCallback(async () => {
    const q = query.trim();
    if (!q) return;

    setLoading(true);
    setError(null);
    setSuggestions([]);

    try {
      const searchRes = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!searchRes.ok) throw new Error('Search failed');
      const searchData = await searchRes.json();

      const lat = searchData.result?.lat;
      const lng = searchData.result?.lng;

      if (lat == null || lng == null) {
        setError('Location not found');
        setLoading(false);
        return;
      }

      const queryRes = await fetch(`/api/query?lat=${lat}&lng=${lng}`);
      if (!queryRes.ok) throw new Error('Query failed');
      const result: MultiSourceQueryResult = await queryRes.json();

      onResult({
        lat,
        lng,
        label: searchData.result?.placeName || q,
        result,
      });

      setQuery('');
    } catch {
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, [query, onResult]);

  const showDropdown = isFocused && query.length >= 2 && suggestions.length > 0 && !loading;

  return (
    <div className="relative">
      <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }}>
        <div
          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
            isFocused
              ? 'border-accent bg-bg-primary'
              : 'border-border bg-bg-tertiary hover:border-border-hover'
          }`}
        >
          <svg className="w-3.5 h-3.5 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>

          <input
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setError(null); }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 200)}
            placeholder='Add location... e.g. "Nairobi"'
            className="flex-1 min-w-0 bg-transparent text-xs text-text-primary placeholder:text-text-muted outline-none"
            disabled={loading}
          />

          {loading && (
            <div className="w-3.5 h-3.5 border-2 border-accent/30 border-t-accent rounded-full animate-spin shrink-0" />
          )}

          {query && !loading && (
            <button
              type="button"
              onClick={() => { setQuery(''); setSuggestions([]); }}
              className="text-text-muted hover:text-text-primary transition-colors shrink-0"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </form>

      {/* Suggestions dropdown */}
      {showDropdown && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-bg-secondary border border-border rounded-lg shadow-lg overflow-hidden z-50 max-h-48 overflow-y-auto animate-fade-in">
          {suggestions.map((s, i) => (
            <button
              key={i}
              className="flex items-center gap-2 w-full px-3 py-2 text-xs text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectLocation(s.lat, s.lng, s.displayName)}
            >
              <svg className="w-3.5 h-3.5 text-accent shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
              </svg>
              <span className="truncate text-left">{s.displayName}</span>
              <span className="text-[10px] text-text-muted ml-auto shrink-0 font-mono">
                {s.lat.toFixed(2)}, {s.lng.toFixed(2)}
              </span>
            </button>
          ))}

          {/* Fallback search */}
          <button
            className="flex items-center gap-2 w-full px-3 py-2 text-xs text-text-secondary hover:bg-bg-tertiary hover:text-text-primary transition-colors border-t border-border/50"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSubmit()}
          >
            <svg className="w-3.5 h-3.5 text-text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <span className="truncate">
              Search for <strong>&quot;{query}&quot;</strong>
            </span>
          </button>
        </div>
      )}

      {error && <p className="text-[10px] text-danger mt-1">{error}</p>}
    </div>
  );
}

// ── Location Card ──

function LocationCard({
  lat,
  lng,
  label,
  result,
  riskScore,
  onRemove,
  sourceId,
}: {
  lat: number;
  lng: number;
  label: string;
  result: MultiSourceQueryResult | null;
  riskScore: DegradationScore | null;
  onRemove: () => void;
  sourceId: string | null;
}) {
  const sourceResult = result?.results.find((r) => r.source === sourceId) ?? result?.results[0];

  return (
    <div className="bg-bg-tertiary/50 rounded-lg border border-border p-3 min-w-[160px] flex-1">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-primary truncate">{label}</p>
          <p className="text-[10px] text-text-muted font-mono">{formatCoords(lat, lng)}</p>
        </div>
        <button
          onClick={onRemove}
          className="p-0.5 rounded text-text-muted hover:text-danger hover:bg-danger/10 transition-colors shrink-0 ml-2"
          title="Remove location"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Risk score badge */}
      {riskScore && (
        <div className="flex items-center gap-1.5 mb-2">
          <span className={`text-lg font-semibold ${riskColor(riskScore.classification)}`}>
            {riskScore.total}
          </span>
          <span className={`text-[10px] uppercase font-medium ${riskColor(riskScore.classification)}`}>
            {riskScore.classification}
          </span>
        </div>
      )}

      {/* Property values */}
      {sourceResult ? (
        <div className="space-y-1">
          {DEFAULT_KPI_PROPERTIES.map((propId) => {
            const meta = SOIL_PROPERTIES[propId];
            const val = sourceResult.properties[propId];
            return (
              <div key={propId} className="flex items-center justify-between text-xs">
                <span className="text-text-muted">{meta.name}</span>
                <span className="text-text-primary font-medium">
                  {val ? `${val.value.toFixed(1)}${meta.unit ? ` ${meta.unit}` : ''}` : '--'}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-text-muted italic">No data loaded</p>
      )}
    </div>
  );
}

// ── Comparison Table View ──

function ComparisonTable({
  locations,
  sourceId,
}: {
  locations: Array<{
    lat: number;
    lng: number;
    label: string;
    result: MultiSourceQueryResult | null;
  }>;
  sourceId: string | null;
}) {
  if (locations.length < 2) return null;

  const allProperties: SoilPropertyId[] = [
    ...DEFAULT_KPI_PROPERTIES,
    ...Object.keys(SOIL_PROPERTIES).filter(
      (p) => !DEFAULT_KPI_PROPERTIES.includes(p as SoilPropertyId),
    ) as SoilPropertyId[],
  ];

  // Only show properties where at least one location has data
  const visibleProperties = allProperties.filter((propId) =>
    locations.some((loc) => {
      const source = loc.result?.results.find((r) => r.source === sourceId) ?? loc.result?.results[0];
      return source?.properties[propId]?.value != null;
    }),
  );

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left py-1.5 pr-3 text-text-muted font-medium">Property</th>
            {locations.map((loc, i) => (
              <th key={i} className="text-right py-1.5 px-2 text-text-muted font-medium truncate max-w-[100px]">
                {loc.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleProperties.map((propId) => {
            const meta = SOIL_PROPERTIES[propId];
            return (
              <tr key={propId} className="border-b border-border/50 hover:bg-bg-tertiary/30 transition-colors">
                <td className="py-1.5 pr-3 text-text-secondary">
                  {meta.name}
                  {meta.unit && <span className="text-text-muted ml-1">({meta.unit})</span>}
                </td>
                {locations.map((loc, i) => {
                  const source = loc.result?.results.find((r) => r.source === sourceId) ?? loc.result?.results[0];
                  const val = source?.properties[propId];
                  return (
                    <td key={i} className="text-right py-1.5 px-2 text-text-primary font-mono">
                      {val ? val.value.toFixed(2) : '--'}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Main Component ──

export function ComparisonView() {
  const { comparisonLocations, addComparisonLocation, removeComparisonLocation } =
    useAnalysisStore();
  const { coordinates, queryResult, activeSource } = useDashboardStore();
  const [isAdding, setIsAdding] = useState(false);

  const handleAddCurrent = useCallback(async () => {
    if (!coordinates) return;
    if (comparisonLocations.length >= 4) return;

    setIsAdding(true);

    let result: MultiSourceQueryResult | null = queryResult;

    if (
      queryResult &&
      (queryResult.lat !== coordinates.lat || queryResult.lng !== coordinates.lng)
    ) {
      try {
        const res = await fetch(`/api/query?lat=${coordinates.lat}&lng=${coordinates.lng}`);
        if (res.ok) {
          result = await res.json();
        }
      } catch {
        result = null;
      }
    }

    addComparisonLocation({
      lat: coordinates.lat,
      lng: coordinates.lng,
      label: `Location ${comparisonLocations.length + 1}`,
      result,
    });

    setIsAdding(false);
  }, [coordinates, queryResult, comparisonLocations.length, addComparisonLocation]);

  const handleSearchResult = useCallback(
    (data: { lat: number; lng: number; label: string; result: MultiSourceQueryResult }) => {
      if (comparisonLocations.length >= 4) return;
      addComparisonLocation(data);
    },
    [comparisonLocations.length, addComparisonLocation],
  );

  // Compute inline risk scores
  const riskScores: (DegradationScore | null)[] = comparisonLocations.map((loc) => {
    if (!loc.result) return null;
    const source =
      loc.result.results.find((r) => r.source === activeSource) ?? loc.result.results[0];
    if (!source) return null;
    return computeQuickRisk(source.properties);
  });

  return (
    <div className="bg-bg-card rounded-xl border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-text-secondary">
          Location Comparison
        </h3>
        <span className="text-xs text-text-muted">
          {comparisonLocations.length}/4
        </span>
      </div>

      {comparisonLocations.length === 0 ? (
        <div className="space-y-3">
          <p className="text-xs text-text-muted text-center">
            Search for locations to compare soil properties side by side.
          </p>
          <LocationSearch onResult={handleSearchResult} />

          {coordinates && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-px bg-border" />
              <span className="text-[10px] text-text-muted uppercase">or</span>
              <div className="flex-1 h-px bg-border" />
            </div>
          )}

          {coordinates && (
            <button
              onClick={handleAddCurrent}
              disabled={isAdding}
              className="w-full flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg border border-dashed border-border hover:border-accent text-text-muted hover:text-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isAdding ? (
                <>
                  <span className="w-3 h-3 border-2 border-text-muted/30 border-t-text-muted rounded-full animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                  </svg>
                  Add current map location
                </>
              )}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Cards grid */}
          <div className="grid grid-cols-2 gap-2">
            {comparisonLocations.map((loc, i) => (
              <LocationCard
                key={`${loc.lat}-${loc.lng}-${i}`}
                lat={loc.lat}
                lng={loc.lng}
                label={loc.label}
                result={loc.result}
                riskScore={riskScores[i]}
                onRemove={() => removeComparisonLocation(i)}
                sourceId={activeSource}
              />
            ))}
          </div>

          {/* Comparison table (when 2+ locations) */}
          <ComparisonTable locations={comparisonLocations} sourceId={activeSource} />

          {/* Add more */}
          {comparisonLocations.length < 4 && (
            <div className="mt-3 space-y-2">
              <LocationSearch onResult={handleSearchResult} />

              {coordinates && (
                <button
                  onClick={handleAddCurrent}
                  disabled={isAdding}
                  className="w-full flex items-center justify-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-dashed border-border hover:border-border-hover text-text-muted hover:text-text-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isAdding ? (
                    <>
                      <span className="w-3 h-3 border-2 border-text-muted/30 border-t-text-muted rounded-full animate-spin" />
                      Adding...
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
                      </svg>
                      Add current map location
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Quick client-side risk scorer (mirrors backend logic) ──

function computeQuickRisk(
  properties: Record<string, { value: number; unit: string; depth: { from: number; to: number; label: string }; uncertainty?: { q05: number; q95: number } }>,
): DegradationScore {
  const socProp = properties['soc'];
  const clayProp = properties['clay'];
  const phProp = properties['ph'];
  const bdProp = properties['bulk_density'];

  const soc = socProp
    ? socProp.value < 5 ? 90 : socProp.value < 10 ? 70 : socProp.value < 15 ? 40 : 10
    : 50;

  let texture = 50;
  if (clayProp) {
    const v = clayProp.value;
    if (v > 60) texture = 80;
    else if (v < 10) texture = 75;
    else if (v > 50) texture = 60;
    else if (v < 15) texture = 55;
    else if (v >= 20 && v <= 40) texture = 10;
    else texture = 30;
  }

  let ph = 50;
  if (phProp) {
    const v = phProp.value;
    if (v < 4.5 || v > 9) ph = 90;
    else if ((v >= 4.5 && v < 5.5) || (v > 8 && v <= 9)) ph = 70;
    else if ((v >= 5.5 && v < 6.5) || (v > 7.5 && v <= 8)) ph = 40;
    else ph = 10;
  }

  let slope = 50;
  if (bdProp) {
    const v = bdProp.value;
    if (v > 1.6) slope = 80;
    else if (v > 1.5) slope = 60;
    else if (v < 1.0) slope = 70;
    else if (v < 1.1) slope = 50;
    else slope = 15;
  }

  const weights = { soc: 0.35, texture: 0.25, ph: 0.25, slope: 0.15 };
  const total = Math.round(
    soc * weights.soc + texture * weights.texture + ph * weights.ph + slope * weights.slope,
  );

  let classification: DegradationScore['classification'];
  if (total < 25) classification = 'low';
  else if (total < 50) classification = 'medium';
  else if (total < 75) classification = 'high';
  else classification = 'critical';

  return {
    total,
    classification,
    components: { soc, texture, ph, slope },
    weights,
  };
}
