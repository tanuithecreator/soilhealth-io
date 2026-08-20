import {
  type SourceId,
  type MultiSourceQueryResult,
  type SearchResult,
} from '@soilhealth/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

// ── Query a location across one or more soil data sources ──

export async function queryLocation(
  lat: number,
  lng: number,
  sources?: SourceId[],
): Promise<MultiSourceQueryResult> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });

  if (sources?.length) {
    params.set('sources', sources.join(','));
  }

  const res = await fetch(`${API_BASE}/api/query?${params.toString()}`);

  if (!res.ok) {
    throw new Error(
      `Query failed (${res.status}): ${await res.text().catch(() => 'unknown error')}`,
    );
  }

  return res.json() as Promise<MultiSourceQueryResult>;
}

// ── Search for a location / intent via natural-language query ──

export async function searchLocation(query: string): Promise<SearchResult> {
  const params = new URLSearchParams({ q: query });

  const res = await fetch(`${API_BASE}/api/search?${params.toString()}`);

  if (!res.ok) {
    throw new Error(
      `Search failed (${res.status}): ${await res.text().catch(() => 'unknown error')}`,
    );
  }

  return res.json() as Promise<SearchResult>;
}
