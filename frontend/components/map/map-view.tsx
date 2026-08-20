'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css';
import { MAP_DEFAULTS } from '@soilhealth/shared';
import type { EnrichedSamplePoint } from '@soilhealth/shared';
import { useMapStore } from '@/stores/map-store';
import { useAnalysisStore } from '@/stores/analysis-store';
import { useSoilQuery } from '@/lib/use-soil-query';
import type { RiskPoint } from '@/lib/use-risk-overlay';
import type { Feature, Polygon } from 'geojson';

const RISK_FILL_COLORS: Record<string, string> = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#f97316',
  critical: '#ef4444',
};

interface MapViewProps {
  riskPoints?: RiskPoint[];
  showRiskOverlay?: boolean;
  samplePoints?: EnrichedSamplePoint[];
  highlightedPointIndex?: number | null;
  onSamplePointClick?: (index: number) => void;
  onDrawReady?: (controls: DrawControls) => void;
}

export interface DrawControls {
  startDraw: () => void;
  deleteDraw: () => void;
}

export function MapView({ riskPoints = [], showRiskOverlay = false, samplePoints = [], highlightedPointIndex = null, onSamplePointClick, onDrawReady }: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const [drawReady, setDrawReady] = useState(false);
  const { viewport, setViewport, mapStyle } = useMapStore();
  const { executeQuery } = useSoilQuery();
  const drawEnabled = useAnalysisStore((s) => s.drawEnabled);

  const executeQueryRef = useRef(executeQuery);
  executeQueryRef.current = executeQuery;

  const onDrawReadyRef = useRef(onDrawReady);
  onDrawReadyRef.current = onDrawReady;

  const onSamplePointClickRef = useRef(onSamplePointClick);
  onSamplePointClickRef.current = onSamplePointClick;

  // Watch for external viewport changes (e.g. from search) and fly the map there
  const lastExternalViewport = useRef(viewport);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (
      viewport.center[0] !== lastExternalViewport.current.center[0] ||
      viewport.center[1] !== lastExternalViewport.current.center[1] ||
      viewport.zoom !== lastExternalViewport.current.zoom
    ) {
      map.flyTo({
        center: viewport.center,
        zoom: viewport.zoom,
        duration: 1500,
      });

      const [lng, lat] = viewport.center;
      if (markerRef.current) {
        markerRef.current.setLngLat([lng, lat]);
      } else {
        markerRef.current = new maplibregl.Marker({ color: '#3b82f6' })
          .setLngLat([lng, lat])
          .addTo(map);
      }
    }

    lastExternalViewport.current = viewport;
  }, [viewport]);

  // Watch for map style changes and apply them
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapStyle) return;
    map.setStyle(mapStyle);
  }, [mapStyle]);

  // ── Expose draw controls when drawEnabled changes ──
  // Depends on drawReady so it re-runs after the map init effect sets up MapboxDraw.
  useEffect(() => {
    const draw = drawRef.current;
    if (!draw || !drawReady) return;

    if (drawEnabled) {
      onDrawReadyRef.current?.({
        startDraw: () => draw.changeMode('draw_polygon'),
        deleteDraw: () => {
          draw.deleteAll();
          draw.changeMode('simple_select');
          useAnalysisStore.getState().setPolygon(null);
          useAnalysisStore.getState().setZonalResults(null);
          useAnalysisStore.getState().setEnrichedSamplePoints([]);
          useAnalysisStore.getState().setAggregateRisk(null);
          useAnalysisStore.getState().setPolygonAreaM2(null);
          useAnalysisStore.getState().setHighlightedPointIndex(null);
        },
      });
    } else {
      // Leaving analysis page — switch to non-drawing mode but preserve
      // the polygon visual and analysis data for the Reports page.
      draw.changeMode('simple_select');
    }
  }, [drawEnabled, drawReady]);

  // ── Risk heatmap overlay ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Wait for style to load
    const applyOverlay = () => {
      const heatSourceId = 'risk-heat-source';
      const heatLayerId = 'risk-heat-layer';
      const pointSourceId = 'risk-point-source';
      const pointLayerId = 'risk-point-layer';

      // Clean up existing
      if (map.getLayer(heatLayerId)) map.removeLayer(heatLayerId);
      if (map.getLayer(pointLayerId)) map.removeLayer(pointLayerId);
      if (map.getSource(heatSourceId)) map.removeSource(heatSourceId);
      if (map.getSource(pointSourceId)) map.removeSource(pointSourceId);

      if (!showRiskOverlay || riskPoints.length === 0) return;

      const features = riskPoints
        .filter((p) => p.risk !== null)
        .map((p) => ({
          type: 'Feature' as const,
          geometry: {
            type: 'Point' as const,
            coordinates: [p.lng, p.lat],
          },
          properties: {
            // Normalized weight: 0 = low risk, 1 = critical risk
            weight: p.risk!.total / 100,
            score: p.risk!.total,
            classification: p.risk!.classification,
          },
        }));

      const geojson = {
        type: 'FeatureCollection' as const,
        features,
      };

      // Heatmap layer — smooth interpolation between sampled points
      map.addSource(heatSourceId, { type: 'geojson', data: geojson });

      map.addLayer({
        id: heatLayerId,
        type: 'heatmap',
        source: heatSourceId,
        paint: {
          // Weight based on risk score
          'heatmap-weight': ['get', 'weight'],

          // Increase intensity at higher zoom
          'heatmap-intensity': [
            'interpolate', ['linear'], ['zoom'],
            2, 0.6,
            5, 1.0,
            8, 1.4,
            12, 2.0,
          ],

          // Color ramp: green (low) → yellow → orange → red (critical)
          // Higher opacity for dark basemaps
          'heatmap-color': [
            'interpolate', ['linear'], ['heatmap-density'],
            0, 'rgba(0, 0, 0, 0)',
            0.05, 'rgba(16, 185, 129, 0.3)',   // green hint
            0.2, 'rgba(16, 185, 129, 0.6)',    // green
            0.4, 'rgba(250, 204, 21, 0.7)',    // yellow
            0.55, 'rgba(245, 158, 11, 0.8)',   // amber
            0.7, 'rgba(249, 115, 22, 0.85)',   // orange
            0.85, 'rgba(239, 68, 68, 0.9)',    // red
            1.0, 'rgba(185, 28, 28, 0.95)',    // deep red
          ],

          // Larger radius for smoother, more connected coverage
          'heatmap-radius': [
            'interpolate', ['linear'], ['zoom'],
            2, 40,
            5, 60,
            8, 80,
            12, 120,
          ],

          // Keep visible but not overwhelming
          'heatmap-opacity': [
            'interpolate', ['linear'], ['zoom'],
            2, 0.75,
            8, 0.65,
            12, 0.5,
          ],
        },
      });

      // Small point dots on top for exact sample locations (subtle)
      map.addSource(pointSourceId, { type: 'geojson', data: geojson });

      map.addLayer({
        id: pointLayerId,
        type: 'circle',
        source: pointSourceId,
        paint: {
          'circle-radius': 3,
          'circle-color': '#ffffff',
          'circle-opacity': 0.3,
          'circle-stroke-width': 0,
        },
      });
    };

    if (map.isStyleLoaded()) {
      applyOverlay();
    } else {
      map.once('load', applyOverlay);
    }
  }, [riskPoints, showRiskOverlay]);

  // ── Polygon sample points layer ──
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const applyLayer = () => {
      const sourceId = 'polygon-samples-source';
      const layerId = 'polygon-samples-layer';

      // Clean up existing
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      if (map.getSource(sourceId)) map.removeSource(sourceId);

      if (samplePoints.length === 0) return;

      const features = samplePoints.map((pt, i) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: [pt.lng, pt.lat],
        },
        properties: {
          index: i,
          classification: pt.risk.classification,
          total: pt.risk.total,
          color: RISK_FILL_COLORS[pt.risk.classification] ?? '#f59e0b',
          highlighted: i === highlightedPointIndex ? 1 : 0,
        },
      }));

      const geojson = {
        type: 'FeatureCollection' as const,
        features,
      };

      map.addSource(sourceId, { type: 'geojson', data: geojson });

      map.addLayer({
        id: layerId,
        type: 'circle',
        source: sourceId,
        paint: {
          'circle-radius': [
            'case',
            ['==', ['get', 'highlighted'], 1], 9,
            6,
          ],
          'circle-color': ['get', 'color'],
          'circle-stroke-width': [
            'case',
            ['==', ['get', 'highlighted'], 1], 3,
            1.5,
          ],
          'circle-stroke-color': '#ffffff',
          'circle-opacity': 0.9,
        },
      });

      // Click handler for sample points
      map.on('click', layerId, (e) => {
        if (e.features && e.features.length > 0) {
          const idx = e.features[0].properties?.index;
          if (typeof idx === 'number') {
            onSamplePointClickRef.current?.(idx);
          }
        }
      });

      // Change cursor on hover
      map.on('mouseenter', layerId, () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', layerId, () => {
        map.getCanvas().style.cursor = '';
      });
    };

    if (map.isStyleLoaded()) {
      applyLayer();
    } else {
      map.once('load', applyLayer);
    }
  }, [samplePoints, highlightedPointIndex]);

  // ── Initialize map + MapboxDraw (once) ──
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: mapStyle || MAP_DEFAULTS.style,
      center: viewport.center,
      zoom: viewport.zoom,
      preserveDrawingBuffer: true,
    });

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right');

    // ── MapboxDraw — initialized once, kept alive for the map's lifetime ──
    // Custom styles compatible with MapLibre GL JS.
    const drawStyles = [
      {
        id: 'gl-draw-polygon-fill',
        type: 'fill',
        filter: ['all', ['==', '$type', 'Polygon']],
        paint: {
          'fill-color': ['case', ['==', ['get', 'active'], 'true'], '#fbb03b', '#3bb2d0'],
          'fill-opacity': 0.1,
        },
      },
      {
        id: 'gl-draw-lines-active',
        type: 'line',
        filter: ['all', ['any', ['==', '$type', 'LineString'], ['==', '$type', 'Polygon']], ['==', 'active', 'true']],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#fbb03b', 'line-dasharray': ['literal', [0.2, 2]], 'line-width': 2 },
      },
      {
        id: 'gl-draw-lines-inactive',
        type: 'line',
        filter: ['all', ['any', ['==', '$type', 'LineString'], ['==', '$type', 'Polygon']], ['==', 'active', 'false']],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3bb2d0', 'line-width': 2 },
      },
      {
        id: 'gl-draw-point-outer',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'feature']],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], 'true'], 7, 5],
          'circle-color': '#fff',
        },
      },
      {
        id: 'gl-draw-point-inner',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'feature']],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], 'true'], 5, 3],
          'circle-color': ['case', ['==', ['get', 'active'], 'true'], '#fbb03b', '#3bb2d0'],
        },
      },
      {
        id: 'gl-draw-vertex-outer',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'vertex'], ['!=', 'mode', 'simple_select']],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], 'true'], 7, 5],
          'circle-color': '#fff',
        },
      },
      {
        id: 'gl-draw-vertex-inner',
        type: 'circle',
        filter: ['all', ['==', '$type', 'Point'], ['==', 'meta', 'vertex'], ['!=', 'mode', 'simple_select']],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'active'], 'true'], 5, 3],
          'circle-color': '#fbb03b',
        },
      },
      {
        id: 'gl-draw-midpoint',
        type: 'circle',
        filter: ['all', ['==', 'meta', 'midpoint']],
        paint: { 'circle-radius': 3, 'circle-color': '#fbb03b' },
      },
    ];

    const draw = new MapboxDraw({
      displayControlsDefault: false,
      controls: {},
      defaultMode: 'simple_select',
      styles: drawStyles,
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    map.addControl(draw as any, 'top-left');
    drawRef.current = draw;
    setDrawReady(true);

    map.on('draw.create', (e: { features: Feature[] }) => {
      const polygon = e.features[0] as Feature<Polygon> | undefined;
      if (polygon) useAnalysisStore.getState().setPolygon(polygon);
    });

    // Throttle draw.update — fires on every vertex drag, so we limit store writes
    let drawUpdateTimer: ReturnType<typeof setTimeout> | undefined;
    map.on('draw.update', (e: { features: Feature[] }) => {
      clearTimeout(drawUpdateTimer);
      drawUpdateTimer = setTimeout(() => {
        const polygon = e.features[0] as Feature<Polygon> | undefined;
        if (polygon) useAnalysisStore.getState().setPolygon(polygon);
      }, 150);
    });

    map.on('draw.delete', () => {
      clearTimeout(drawUpdateTimer);
      useAnalysisStore.getState().setPolygon(null);
      useAnalysisStore.getState().setZonalResults(null);
      useAnalysisStore.getState().setEnrichedSamplePoints([]);
      useAnalysisStore.getState().setAggregateRisk(null);
      useAnalysisStore.getState().setPolygonAreaM2(null);
      useAnalysisStore.getState().setHighlightedPointIndex(null);
    });

    // ── Map interaction handlers ──
    map.on('moveend', () => {
      const center = map.getCenter();
      const newViewport = {
        center: [center.lng, center.lat] as [number, number],
        zoom: map.getZoom(),
      };
      lastExternalViewport.current = newViewport;
      setViewport(newViewport);
    });

    map.on('click', (e) => {
      // Don't place markers / query when in draw mode
      if (drawRef.current) {
        const mode = drawRef.current.getMode();
        if (mode === 'draw_polygon') return;
      }

      // Don't query if user clicked a sample point
      const sampleFeatures = map.queryRenderedFeatures(e.point, {
        layers: map.getLayer('polygon-samples-layer') ? ['polygon-samples-layer'] : [],
      });
      if (sampleFeatures.length > 0) return;

      const { lat, lng } = e.lngLat;

      if (markerRef.current) {
        markerRef.current.setLngLat([lng, lat]);
      } else {
        markerRef.current = new maplibregl.Marker({ color: '#3b82f6' })
          .setLngLat([lng, lat])
          .addTo(map);
      }

      const roundedLat = parseFloat(lat.toFixed(4));
      const roundedLng = parseFloat(lng.toFixed(4));

      executeQueryRef.current(roundedLat, roundedLng);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      drawRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={mapContainerRef} className="w-full h-full" />
  );
}
