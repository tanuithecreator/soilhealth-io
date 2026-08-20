'use client';

import { useCallback, useRef, useState } from 'react';
import type { DegradationScore } from '@soilhealth/shared';

export interface RiskPoint {
  lat: number;
  lng: number;
  risk: DegradationScore | null;
}

interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

/**
 * Generate a grid of evenly-spaced lat/lng points within the given bounds.
 */
function generateGrid(bounds: Bounds, gridSize: number): Array<{ lat: number; lng: number }> {
  const points: Array<{ lat: number; lng: number }> = [];
  const latStep = (bounds.north - bounds.south) / (gridSize + 1);
  const lngStep = (bounds.east - bounds.west) / (gridSize + 1);

  for (let row = 1; row <= gridSize; row++) {
    for (let col = 1; col <= gridSize; col++) {
      points.push({
        lat: +(bounds.south + latStep * row).toFixed(4),
        lng: +(bounds.west + lngStep * col).toFixed(4),
      });
    }
  }

  return points;
}

/**
 * Create a unique key for a point to deduplicate when merging.
 */
function pointKey(lat: number, lng: number): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}`;
}

/**
 * Merge new risk points into existing ones, replacing duplicates by location.
 */
function mergePoints(existing: RiskPoint[], incoming: RiskPoint[]): RiskPoint[] {
  const map = new Map<string, RiskPoint>();

  for (const pt of existing) {
    map.set(pointKey(pt.lat, pt.lng), pt);
  }
  for (const pt of incoming) {
    map.set(pointKey(pt.lat, pt.lng), pt);
  }

  return Array.from(map.values());
}

/**
 * Create a cache key from bounds + gridSize for deduplication.
 */
function boundsKey(bounds: Bounds, gridSize: number): string {
  return `${bounds.north.toFixed(3)},${bounds.south.toFixed(3)},${bounds.east.toFixed(3)},${bounds.west.toFixed(3)},${gridSize}`;
}

/**
 * Hook that manages the degradation risk grid overlay.
 *
 * Adaptive strategy:
 *   1. Starts with a coarse 4x4 grid (16 queries) for fast preview
 *   2. Automatically refines to 6x6 (36 queries) in the background
 *   3. Caches results and merges new data with existing points on pan/zoom
 */
export function useRiskOverlay() {
  const [riskPoints, setRiskPoints] = useState<RiskPoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'coarse' | 'refining' | 'done'>('idle');

  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<Map<string, RiskPoint[]>>(new Map());

  const fetchGrid = useCallback(
    async (bounds: Bounds, gridSize: number, signal: AbortSignal): Promise<RiskPoint[]> => {
      const key = boundsKey(bounds, gridSize);

      // Check cache
      const cached = cacheRef.current.get(key);
      if (cached) return cached;

      const points = generateGrid(bounds, gridSize);

      const res = await fetch('/api/analysis/risk-grid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points }),
        signal,
      });

      if (!res.ok) throw new Error(`Risk grid failed: ${res.status}`);

      const data = (await res.json()) as { results: RiskPoint[] };

      // Cache the result
      cacheRef.current.set(key, data.results);

      // Keep cache size reasonable (max 30 entries)
      if (cacheRef.current.size > 30) {
        const firstKey = cacheRef.current.keys().next().value;
        if (firstKey) cacheRef.current.delete(firstKey);
      }

      return data.results;
    },
    [],
  );

  const loadOverlay = useCallback(
    async (bounds: Bounds) => {
      // Abort any in-progress request
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setPhase('coarse');

      try {
        // Phase 1: Coarse 4x4 grid (16 points — fast)
        const coarseResults = await fetchGrid(bounds, 4, controller.signal);
        if (controller.signal.aborted) return;

        // Merge with existing points instead of replacing
        setRiskPoints((prev) => mergePoints(prev, coarseResults));
        setPhase('refining');

        // Phase 2: Refine to 6x6 (36 points — much faster than 8x8)
        const fineResults = await fetchGrid(bounds, 6, controller.signal);
        if (controller.signal.aborted) return;

        setRiskPoints((prev) => mergePoints(prev, fineResults));
        setPhase('done');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('[risk-overlay] Failed:', err);
        setPhase('idle');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [fetchGrid],
  );

  const clearOverlay = useCallback(() => {
    abortRef.current?.abort();
    setRiskPoints([]);
    setPhase('idle');
    setIsLoading(false);
  }, []);

  return {
    riskPoints,
    isLoading,
    phase,
    loadOverlay,
    clearOverlay,
  };
}
