// ── Region types ──

export interface RegionBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface Region {
  id: string;
  name: string;
  bounds: RegionBounds;
  center: [number, number]; // [lat, lng]
}

// ── Known African regions ──

export const KNOWN_REGIONS: Region[] = [
  {
    id: 'sahel',
    name: 'Sahel',
    bounds: { north: 20, south: 10, east: 40, west: -18 },
    center: [15, 10],
  },
  {
    id: 'east-africa',
    name: 'East Africa',
    bounds: { north: 5, south: -12, east: 42, west: 28 },
    center: [-2, 35],
  },
  {
    id: 'west-africa',
    name: 'West Africa',
    bounds: { north: 18, south: 4, east: 16, west: -18 },
    center: [10, -2],
  },
  {
    id: 'southern-africa',
    name: 'Southern Africa',
    bounds: { north: -8, south: -35, east: 41, west: 10 },
    center: [-22, 26],
  },
  {
    id: 'horn-of-africa',
    name: 'Horn of Africa',
    bounds: { north: 18, south: -2, east: 52, west: 32 },
    center: [8, 44],
  },
  {
    id: 'central-africa',
    name: 'Central Africa',
    bounds: { north: 10, south: -6, east: 32, west: 8 },
    center: [2, 20],
  },
  {
    id: 'north-africa',
    name: 'North Africa',
    bounds: { north: 38, south: 18, east: 35, west: -18 },
    center: [30, 8],
  },
];

// ── Fuzzy region search ──

/**
 * Find a region by fuzzy-matching its name or id against the query string.
 * Returns the best match, or `undefined` if nothing resembles the query.
 */
export function findRegion(query: string): Region | undefined {
  const normalised = query.toLowerCase().trim();

  if (!normalised) return undefined;

  // 1. Exact id match
  const byId = KNOWN_REGIONS.find((r) => r.id === normalised);
  if (byId) return byId;

  // 2. Exact name match (case-insensitive)
  const byName = KNOWN_REGIONS.find(
    (r) => r.name.toLowerCase() === normalised,
  );
  if (byName) return byName;

  // 3. Name or id starts with the query
  const startsWith = KNOWN_REGIONS.find(
    (r) =>
      r.name.toLowerCase().startsWith(normalised) ||
      r.id.startsWith(normalised),
  );
  if (startsWith) return startsWith;

  // 4. Name or id contains the query
  const contains = KNOWN_REGIONS.find(
    (r) =>
      r.name.toLowerCase().includes(normalised) ||
      r.id.includes(normalised),
  );
  if (contains) return contains;

  // 5. Query contains a region name or id (e.g. "soil health in sahel")
  const embedded = KNOWN_REGIONS.find(
    (r) =>
      normalised.includes(r.name.toLowerCase()) ||
      normalised.includes(r.id),
  );
  if (embedded) return embedded;

  // 6. Simple token overlap scoring as a last-resort fuzzy match
  const tokens = normalised.split(/[\s\-_]+/).filter(Boolean);
  let bestMatch: Region | undefined;
  let bestScore = 0;

  for (const region of KNOWN_REGIONS) {
    const regionTokens = [
      ...region.name.toLowerCase().split(/[\s\-_]+/),
      ...region.id.split('-'),
    ];
    const score = tokens.reduce(
      (acc, token) =>
        acc +
        (regionTokens.some((rt) => rt.includes(token) || token.includes(rt))
          ? 1
          : 0),
      0,
    );
    if (score > bestScore) {
      bestScore = score;
      bestMatch = region;
    }
  }

  // Require at least one overlapping token to return a match
  return bestScore > 0 ? bestMatch : undefined;
}
