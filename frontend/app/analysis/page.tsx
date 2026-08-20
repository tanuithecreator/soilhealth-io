'use client';

import { useEffect, useRef } from 'react';
import { CenterPanel } from '@/components/layout/center-panel';
import { MapPanel } from '@/components/layout/map-panel';
import { RiskScoreCard } from '@/components/analysis/risk-score-card';
import { PolygonSummaryCard } from '@/components/analysis/polygon-summary-card';
import { SamplePointsList } from '@/components/analysis/sample-points-list';
import { ZonalStatsPanel } from '@/components/analysis/zonal-stats-panel';
import { ComparisonView } from '@/components/analysis/comparison-view';
import { useDashboardStore } from '@/stores/dashboard-store';
import { useAnalysisStore } from '@/stores/analysis-store';
import { computeZonalStatsClient } from '@/lib/compute-zonal-stats';
import type { DegradationScore, EnrichedSamplePoint } from '@soilhealth/shared';

interface ZonalStatsApiResponse {
  samplePoints: EnrichedSamplePoint[];
  aggregateRisk: DegradationScore | null;
  polygonAreaM2: number;
  sampleCount: number;
  successCount: number;
}

export default function AnalysisPage() {
  const { queryResult, coordinates } = useDashboardStore();
  const {
    polygon,
    enrichedSamplePoints,
    selectedProperty,
    setRiskScore,
    setAnalyzing,
    setDrawEnabled,
    setEnrichedSamplePoints,
    setAggregateRisk,
    setPolygonAreaM2,
    setHighlightedPointIndex,
    setZonalResults,
  } = useAnalysisStore();

  const abortRef = useRef<AbortController | null>(null);

  // Enable polygon drawing on mount, disable on unmount.
  // Analysis data (polygon, samples, risk) is intentionally preserved
  // so the Reports page can access it after navigation.
  useEffect(() => {
    setDrawEnabled(true);
    return () => {
      setDrawEnabled(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-compute risk score when dashboard has a queryResult
  useEffect(() => {
    if (!queryResult || !coordinates) {
      setRiskScore(null);
      return;
    }

    let cancelled = false;
    setAnalyzing(true);

    fetch(`/api/analysis/risk?lat=${coordinates.lat}&lng=${coordinates.lng}`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch risk score');
        return res.json() as Promise<DegradationScore>;
      })
      .then((score) => {
        if (!cancelled) {
          setRiskScore(score);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRiskScore(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAnalyzing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [queryResult, coordinates, setRiskScore, setAnalyzing]);

  // Fetch sample results when a polygon is drawn
  useEffect(() => {
    if (!polygon) {
      setEnrichedSamplePoints([]);
      setAggregateRisk(null);
      setPolygonAreaM2(null);
      setHighlightedPointIndex(null);
      setZonalResults(null);
      return;
    }

    // Abort previous fetch
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAnalyzing(true);

    fetch('/api/analysis/zonal-stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ polygon }),
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error('Zonal stats query failed');
        return res.json() as Promise<ZonalStatsApiResponse>;
      })
      .then((data) => {
        if (controller.signal.aborted) return;

        setEnrichedSamplePoints(data.samplePoints);
        setAggregateRisk(data.aggregateRisk);
        setPolygonAreaM2(data.polygonAreaM2);

        // Derive raw results for zonal stats computation
        const rawResults = data.samplePoints.map((pt) => pt.result);
        const stats = computeZonalStatsClient(
          rawResults,
          selectedProperty,
          'soilgrids',
        );
        setZonalResults(stats);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('[zonal-stats] Failed:', err);
        setEnrichedSamplePoints([]);
        setAggregateRisk(null);
        setPolygonAreaM2(null);
        setZonalResults(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalyzing(false);
        }
      });

    return () => {
      controller.abort();
    };
    // We intentionally omit selectedProperty from deps — only polygon triggers fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polygon, setEnrichedSamplePoints, setAggregateRisk, setPolygonAreaM2, setHighlightedPointIndex, setZonalResults, setAnalyzing]);

  // Re-compute zonal stats when property changes (no re-fetch needed)
  useEffect(() => {
    if (enrichedSamplePoints.length === 0) return;

    const rawResults = enrichedSamplePoints.map((pt) => pt.result);
    const stats = computeZonalStatsClient(
      rawResults,
      selectedProperty,
      'soilgrids',
    );
    setZonalResults(stats);
  }, [selectedProperty, enrichedSamplePoints, setZonalResults]);

  return (
    <>
      <CenterPanel>
        {/* Risk Score — polygon summary or single-point */}
        {polygon ? <PolygonSummaryCard /> : <RiskScoreCard />}

        {/* Zonal Statistics */}
        <ZonalStatsPanel />

        {/* Sample Points List (when polygon) */}
        <SamplePointsList />

        {/* Comparison View */}
        <ComparisonView />
      </CenterPanel>

      <MapPanel />
    </>
  );
}
