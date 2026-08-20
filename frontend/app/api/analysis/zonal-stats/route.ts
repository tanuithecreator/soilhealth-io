import { NextRequest, NextResponse } from 'next/server';
import { queryAllSources, calculateDegradationRisk } from '@soilhealth/backend';
import * as turf from '@turf/turf';
import type { Feature, Polygon } from 'geojson';
import type { SoilQueryResult, DegradationScore, EnrichedSamplePoint } from '@soilhealth/shared';

/**
 * POST /api/analysis/zonal-stats
 *
 * Samples points inside a drawn polygon, queries SoilGrids for each,
 * computes per-point and aggregate degradation risk scores,
 * and returns enriched results.
 *
 * Body: { polygon: Feature<Polygon> }
 * Returns: { samplePoints: EnrichedSamplePoint[], aggregateRisk, polygonAreaM2, sampleCount, successCount }
 */
/**
 * Each point costs an upstream SoilGrids call and these run in batches, so
 * the request can legitimately take minutes. Stated explicitly rather than
 * relying on the platform default.
 */
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  let body: { polygon: Feature<Polygon> };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (
    !body.polygon ||
    body.polygon.type !== 'Feature' ||
    !body.polygon.geometry?.coordinates
  ) {
    return NextResponse.json(
      { error: 'Provide a valid GeoJSON polygon Feature' },
      { status: 400 },
    );
  }

  const polygon = body.polygon;

  // Generate sample points inside the polygon
  const bboxArr = turf.bbox(polygon) as [number, number, number, number];
  const polygonAreaM2 = turf.area(polygon);

  // Adaptive cell size: aim for ~36 interior points
  const targetPoints = 36;
  const cellSideKm = Math.max(0.25, Math.sqrt(polygonAreaM2 / targetPoints) / 1000);

  const grid = turf.pointGrid(bboxArr, cellSideKm, { units: 'kilometers' });
  const insidePoints = grid.features.filter((pt) =>
    turf.booleanPointInPolygon(pt, polygon),
  );

  // Add slight random jitter to each point (up to 30% of cell size) so
  // points don't form an obvious rectangular grid on the map.
  const jitterDeg = (cellSideKm * 0.3) / 111; // rough km→deg conversion
  const jitteredPoints = insidePoints.map((f) => {
    const [lng, lat] = f.geometry.coordinates;
    const jLng = lng + (Math.random() - 0.5) * 2 * jitterDeg;
    const jLat = lat + (Math.random() - 0.5) * 2 * jitterDeg;
    // Re-check the jittered point is still inside the polygon
    const jPt = turf.point([jLng, jLat]);
    if (turf.booleanPointInPolygon(jPt, polygon)) {
      return jPt;
    }
    return f; // keep original if jitter moved it outside
  });

  // Cap at 50 points for performance
  const rawSamplePoints = jitteredPoints.slice(0, 50).map((f) => ({
    lat: parseFloat(f.geometry.coordinates[1].toFixed(4)),
    lng: parseFloat(f.geometry.coordinates[0].toFixed(4)),
  }));

  if (rawSamplePoints.length === 0) {
    return NextResponse.json(
      { error: 'Polygon too small — no sample points generated. Try drawing a larger area.' },
      { status: 400 },
    );
  }

  // Query all available sources per point in batches of 6 to avoid overwhelming APIs.
  // Pick the best result per point: soilgrids > isda.
  const SOURCE_PRIORITY: string[] = ['soilgrids', 'isda'];

  const samplePoints: EnrichedSamplePoint[] = [];

  for (let i = 0; i < rawSamplePoints.length; i += 6) {
    const batch = rawSamplePoints.slice(i, i + 6);
    const batchResults = await Promise.allSettled(
      batch.map((pt) => queryAllSources(pt.lat, pt.lng)),
    );

    batchResults.forEach((outcome, batchIdx) => {
      const idx = i + batchIdx;
      if (outcome.status !== 'fulfilled') return;

      const multi = outcome.value;
      // Pick the best available source result by priority
      let best: SoilQueryResult | undefined;
      for (const src of SOURCE_PRIORITY) {
        best = multi.results.find((r) => r.source === src);
        if (best) break;
      }
      if (!best) return;

      const risk = calculateDegradationRisk(best.properties);
      samplePoints.push({
        lat: rawSamplePoints[idx].lat,
        lng: rawSamplePoints[idx].lng,
        result: best,
        risk,
      });
    });
  }

  // Compute aggregate risk (mean of each component across all points)
  let aggregateRisk: DegradationScore | null = null;

  if (samplePoints.length > 0) {
    const n = samplePoints.length;
    const avgComponents = {
      soc: samplePoints.reduce((sum, p) => sum + p.risk.components.soc, 0) / n,
      texture: samplePoints.reduce((sum, p) => sum + p.risk.components.texture, 0) / n,
      ph: samplePoints.reduce((sum, p) => sum + p.risk.components.ph, 0) / n,
      slope: samplePoints.reduce((sum, p) => sum + p.risk.components.slope, 0) / n,
    };
    const avgTotal = Math.round(
      samplePoints.reduce((sum, p) => sum + p.risk.total, 0) / n,
    );
    const classification =
      avgTotal < 25 ? 'low' : avgTotal < 50 ? 'medium' : avgTotal < 75 ? 'high' : 'critical';

    aggregateRisk = {
      total: avgTotal,
      classification,
      components: {
        soc: Math.round(avgComponents.soc),
        texture: Math.round(avgComponents.texture),
        ph: Math.round(avgComponents.ph),
        slope: Math.round(avgComponents.slope),
      },
      weights: samplePoints[0].risk.weights,
    };
  }

  return NextResponse.json({
    samplePoints,
    aggregateRisk,
    polygonAreaM2,
    sampleCount: rawSamplePoints.length,
    successCount: samplePoints.length,
  });
}
