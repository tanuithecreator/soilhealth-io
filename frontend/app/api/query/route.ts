import { NextRequest, NextResponse } from 'next/server';
import { queryAllSources } from '@soilhealth/backend';
import type { SourceId } from '@soilhealth/shared';

/**
 * Soil properties at a coordinate do not change between requests, so the
 * CDN may hold a response for a day and serve a stale one for a week while
 * revalidating. This keeps repeat map interactions off the upstream APIs.
 */
const CACHE_CONTROL = 'public, s-maxage=86400, stale-while-revalidate=604800';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');
  const sourcesParam = searchParams.get('sources');

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json(
      { error: 'Invalid coordinates. Provide lat and lng as numbers.' },
      { status: 400 }
    );
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { error: 'Coordinates out of range.' },
      { status: 400 }
    );
  }

  const sources = sourcesParam
    ? (sourcesParam.split(',') as SourceId[])
    : undefined;

  const result = await queryAllSources(lat, lng, sources);

  return NextResponse.json(result, {
    headers: { 'Cache-Control': CACHE_CONTROL },
  });
}
