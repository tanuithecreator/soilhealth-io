import { NextRequest, NextResponse } from 'next/server';
import { queryAllSources, calculateDegradationRisk } from '@soilhealth/backend';

/**
 * GET /api/analysis/risk?lat=X&lng=Y
 *
 * Queries all soil data sources for the given coordinates, then computes
 * a degradation risk score from the best available source.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json(
      { error: 'Invalid coordinates. Provide lat and lng as numbers.' },
      { status: 400 },
    );
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { error: 'Coordinates out of range.' },
      { status: 400 },
    );
  }

  try {
    const multiResult = await queryAllSources(lat, lng);

    // Use the first successful result (prefer soilgrids > isda)
    const preferredOrder = ['soilgrids', 'isda'] as const;
    const bestResult =
      preferredOrder
        .map((id) => multiResult.results.find((r) => r.source === id))
        .find((r) => r !== undefined) ?? multiResult.results[0];

    if (!bestResult) {
      return NextResponse.json(
        { error: 'No soil data available for these coordinates.' },
        { status: 404 },
      );
    }

    const score = calculateDegradationRisk(bestResult.properties);

    return NextResponse.json(score, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
