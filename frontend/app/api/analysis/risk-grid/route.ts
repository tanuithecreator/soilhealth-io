import { NextRequest, NextResponse } from 'next/server';
import {
  querySoilGrids,
  calculateDegradationRisk,
  RISK_SCORE_PROPERTIES,
} from '@soilhealth/backend';
import { MAX_GRID_POINTS } from '@soilhealth/shared';

/**
 * POST /api/analysis/risk-grid
 *
 * Fast batch endpoint for the map risk overlay. Uses only SoilGrids
 * (global coverage, no auth, fastest response) for speed.
 *
 * Queries are batched in groups of 6 to avoid overwhelming the
 * SoilGrids API with too many concurrent requests.
 *
 * Body: { points: Array<{ lat: number; lng: number }> }
 */

/**
 * Each point costs an upstream SoilGrids call and these run in batches, so
 * the request can legitimately take minutes. Stated explicitly rather than
 * relying on the platform default.
 */
export const maxDuration = 300;

/** Upstream concurrency per batch. */
const BATCH_SIZE = 6;

interface Point {
  lat: number;
  lng: number;
}

/** Run promises in batches of `size` to limit concurrency. */
async function batchSettled<T>(
  tasks: (() => Promise<T>)[],
  size: number,
): Promise<PromiseSettledResult<T>[]> {
  const results: PromiseSettledResult<T>[] = [];
  for (let i = 0; i < tasks.length; i += size) {
    const batch = tasks.slice(i, i + size);
    const settled = await Promise.allSettled(batch.map((fn) => fn()));
    results.push(...settled);
  }
  return results;
}

function isValidPoint(pt: unknown): pt is Point {
  if (typeof pt !== 'object' || pt === null) return false;
  const { lat, lng } = pt as Record<string, unknown>;
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export async function POST(request: NextRequest) {
  let body: { points?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { points } = body;

  if (!Array.isArray(points) || points.length === 0) {
    return NextResponse.json(
      { error: 'Provide a non-empty "points" array' },
      { status: 400 },
    );
  }

  if (points.length > MAX_GRID_POINTS) {
    return NextResponse.json(
      {
        error: `Too many points: ${points.length}. This endpoint accepts at most ${MAX_GRID_POINTS} per request.`,
      },
      { status: 400 },
    );
  }

  if (!points.every(isValidPoint)) {
    return NextResponse.json(
      { error: 'Every point must have numeric lat (-90..90) and lng (-180..180).' },
      { status: 400 },
    );
  }

  const tasks = points.map((pt) => () =>
    querySoilGrids(pt.lat, pt.lng, undefined, RISK_SCORE_PROPERTIES).then((result) => {
      const risk = calculateDegradationRisk(result.properties);
      return { lat: pt.lat, lng: pt.lng, risk };
    }),
  );

  const settled = await batchSettled(tasks, BATCH_SIZE);

  const results = settled.map((outcome, i) => {
    if (outcome.status === 'fulfilled') return outcome.value;
    return { lat: points[i].lat, lng: points[i].lng, risk: null };
  });

  return NextResponse.json({ results });
}
