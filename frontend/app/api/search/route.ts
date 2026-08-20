import { NextRequest, NextResponse } from 'next/server';
import type { SearchResult } from '@soilhealth/shared';
import { parseSearchQuery } from '@soilhealth/backend/services/intent-parser';
import { geocode } from '@soilhealth/backend/services/geocoder';
import { KNOWN_REGIONS } from '@/lib/regions';

// ── Response shape ──

interface SearchResponse {
  result: SearchResult;
  suggestions: Array<{
    lat: number;
    lng: number;
    displayName: string;
  }>;
}

/**
 * Place names resolve to the same coordinates for a long time, and Nominatim
 * asks callers to cache aggressively rather than repeat identical lookups.
 */
function searchResponse(payload: SearchResponse) {
  return NextResponse.json(payload satisfies SearchResponse, {
    headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
  });
}

// ── Route handler ──

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q')?.trim();

  if (!q) {
    return NextResponse.json(
      { error: 'Provide a search query via ?q=...' },
      { status: 400 },
    );
  }

  try {
    const parsed = parseSearchQuery(q);

    const result: SearchResult = {
      intent: parsed.intent,
      placeName: parsed.placeName,
      property: parsed.property,
      regionId: parsed.regionId,
    };

    let suggestions: SearchResponse['suggestions'] = [];

    // 1. Coordinates were explicitly provided in the query
    if (parsed.coordinates) {
      result.lat = parsed.coordinates.lat;
      result.lng = parsed.coordinates.lng;
      result.placeName = result.placeName || `${parsed.coordinates.lat}, ${parsed.coordinates.lng}`;

      return searchResponse({ result, suggestions });
    }

    // 2. A known region was detected — use its center coordinates
    if (parsed.regionId) {
      const region = KNOWN_REGIONS.find((r) => r.id === parsed.regionId);
      if (region) {
        result.lat = region.center[0];
        result.lng = region.center[1];
        result.placeName = result.placeName || region.name;

        return searchResponse({ result, suggestions });
      }
    }

    // 3. A place name was extracted — geocode it via Nominatim
    if (parsed.placeName) {
      const geocodingResults = await geocode(parsed.placeName);

      suggestions = geocodingResults.map((gr) => ({
        lat: gr.lat,
        lng: gr.lng,
        displayName: gr.displayName,
      }));

      // Use the top result as the primary answer
      if (geocodingResults.length > 0) {
        const top = geocodingResults[0];
        result.lat = top.lat;
        result.lng = top.lng;
        result.placeName = top.displayName;
      }

      return searchResponse({ result, suggestions });
    }

    // 4. No location information could be extracted — return the intent only
    return searchResponse({ result, suggestions });
  } catch (error: unknown) {
    console.error('[search] Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error processing search query' },
      { status: 500 },
    );
  }
}
