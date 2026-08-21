'use client';

import { useCallback } from 'react';
import { useDashboardStore } from '@/stores/dashboard-store';
import { useSearchStore } from '@/stores/search-store';
import { useMapStore } from '@/stores/map-store';
import { useToastStore } from '@/stores/toast-store';
import { queryLocation } from '@/lib/api-client';

/**
 * Hook that coordinates the full query flow:
 *   coordinates → API call → populate stores → update map
 *
 * Used by both map click and search bar.
 */
export function useSoilQuery() {
  const { setCoordinates, setQueryResult, setLoading } = useDashboardStore();
  const { addToHistory, setSearching, setQuery } = useSearchStore();
  const addToast = useToastStore((s) => s.addToast);

  const executeQuery = useCallback(
    async (lat: number, lng: number, label?: string) => {
      setCoordinates({ lat, lng });
      setLoading(true);
      setSearching(true);

      // Update search bar to reflect the current location
      const displayLabel = label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setQuery(displayLabel);

      try {
        const result = await queryLocation(lat, lng);
        setQueryResult(result);

        // Only a genuine failure is worth interrupting for. A source with no
        // coverage here, or one this deployment has not configured, is an
        // expected outcome the status badges already explain.
        const failed = result.errors.filter((e) => e.kind === 'failed');
        if (failed.length > 0 && result.results.length > 0) {
          addToast({
            type: 'warning',
            title: 'Some sources failed',
            message: failed.map((e) => e.source).join(', ') + ' did not respond',
          });
        }

        addToHistory(displayLabel);
      } catch (err) {
        console.error('Soil query failed:', err);
        addToast({
          type: 'error',
          title: 'Query failed',
          message: 'Check your connection and try again',
        });
        // Set empty result so UI shows error state
        setQueryResult({
          lat,
          lng,
          results: [],
          errors: [
            { source: 'isda', message: 'Query failed', kind: 'failed' },
            { source: 'soilgrids', message: 'Query failed', kind: 'failed' },
            { source: 'hwsd', message: 'Query failed', kind: 'failed' },
          ],
          cached: false,
        });
      } finally {
        setLoading(false);
        setSearching(false);
      }
    },
    [setCoordinates, setQueryResult, setLoading, setSearching, setQuery, addToHistory, addToast],
  );

  return { executeQuery };
}

/**
 * Search response type from /api/search
 */
export interface SearchResponse {
  result: {
    intent: string;
    lat?: number;
    lng?: number;
    placeName?: string;
    property?: string;
    regionId?: string;
  };
  suggestions: Array<{
    lat: number;
    lng: number;
    displayName: string;
  }>;
}

/**
 * Execute a natural language search: parse → geocode → query
 */
export function useSearch() {
  const { executeQuery } = useSoilQuery();
  const { setSearching } = useSearchStore();
  const { setViewport } = useMapStore();
  const { setProperty } = useDashboardStore();
  const addToast = useToastStore((s) => s.addToast);

  const executeSearch = useCallback(
    async (searchQuery: string): Promise<SearchResponse | null> => {
      setSearching(true);

      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
        if (!res.ok) throw new Error('Search failed');

        const data: SearchResponse = await res.json();

        // If we got coordinates, navigate map and run soil query
        if (data.result.lat != null && data.result.lng != null) {
          const { lat, lng } = data.result;

          // Move map to the location
          setViewport({
            center: [lng, lat],
            zoom: 10,
          });

          // If a property was detected, switch to it
          if (data.result.property) {
            setProperty(data.result.property as Parameters<typeof setProperty>[0]);
          }

          addToast({
            type: 'success',
            title: `Found: ${data.result.placeName || searchQuery}`,
            message: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          });

          // Run the soil data query
          await executeQuery(lat, lng, data.result.placeName || searchQuery);
        }

        return data;
      } catch (err) {
        console.error('Search failed:', err);
        addToast({
          type: 'error',
          title: 'Search failed',
          message: 'Could not process the search request',
        });
        return null;
      } finally {
        setSearching(false);
      }
    },
    [executeQuery, setSearching, setViewport, setProperty, addToast],
  );

  return { executeSearch };
}
