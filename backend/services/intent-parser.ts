/**
 * Intent Parser
 *
 * Classifies natural-language search queries into structured intents using
 * regex / keyword matching (no LLM dependency).
 *
 * The parser extracts:
 *   - intent type  (location, property, comparison, risk, region)
 *   - coordinates  (if raw lat/lng values appear in the query)
 *   - soil property (mapped from common synonyms to SoilPropertyId)
 *   - region id    (matched against the known-regions library)
 *   - place name   (whatever remains after stripping matched tokens)
 */

import type { SearchIntent, SoilPropertyId } from '@soilhealth/shared';

// ── Public types ──

export interface ParsedIntent {
  intent: SearchIntent;
  rawQuery: string;
  placeName?: string;
  coordinates?: { lat: number; lng: number };
  property?: SoilPropertyId;
  regionId?: string;
}

// ── Property keyword map ──

const PROPERTY_SYNONYMS: Array<{ pattern: RegExp; id: SoilPropertyId }> = [
  { pattern: /\b(?:organic\s+carbon|organic\s+matter|soc)\b/i, id: 'soc' },
  { pattern: /\b(?:bulk\s+density)\b/i, id: 'bulk_density' },
  { pattern: /\b(?:cation\s+exchange|cec)\b/i, id: 'cec' },
  { pattern: /\b(?:n\s+content|nitrogen)\b/i, id: 'nitrogen' },
  { pattern: /\b(?:acidity|alkalinity|ph)\b/i, id: 'ph' },
  { pattern: /\b(?:density)\b/i, id: 'bulk_density' },
  { pattern: /\b(?:sandy|sand)\b/i, id: 'sand' },
  { pattern: /\b(?:clay)\b/i, id: 'clay' },
  { pattern: /\b(?:silt)\b/i, id: 'silt' },
];

// ── Region names (lowercase id -> display-style variants) ──

const REGION_PATTERNS: Array<{ pattern: RegExp; id: string }> = [
  { pattern: /\b(?:horn\s+of\s+africa)\b/i, id: 'horn-of-africa' },
  { pattern: /\b(?:southern[\s-]?africa)\b/i, id: 'southern-africa' },
  { pattern: /\b(?:central[\s-]?africa)\b/i, id: 'central-africa' },
  { pattern: /\b(?:north(?:ern)?[\s-]?africa)\b/i, id: 'north-africa' },
  { pattern: /\b(?:east(?:ern)?[\s-]?africa)\b/i, id: 'east-africa' },
  { pattern: /\b(?:west(?:ern)?[\s-]?africa)\b/i, id: 'west-africa' },
  { pattern: /\b(?:sahel)\b/i, id: 'sahel' },
];

// ── Intent keyword patterns ──

const COMPARISON_PATTERN = /\b(?:compare|vs\.?|versus|difference)\b/i;
const RISK_PATTERN = /\b(?:risk|degradation|erosion|health)\b/i;

// ── Coordinate patterns ──
//   -1.28, 36.82   |   lat: -1.28 lng: 36.82   |   -1.28/36.82

const COORD_PATTERNS: RegExp[] = [
  // "lat: -1.28 lng: 36.82" (with optional comma between)
  /lat(?:itude)?[:=]?\s*(?<lat1>-?\d+(?:\.\d+)?)\s*[,;]?\s*(?:lng|lon|longitude)[:=]?\s*(?<lng1>-?\d+(?:\.\d+)?)/i,
  // "-1.28, 36.82"
  /(?<lat2>-?\d+(?:\.\d+)?)\s*,\s*(?<lng2>-?\d+(?:\.\d+)?)/,
  // "-1.28/36.82"
  /(?<lat3>-?\d+(?:\.\d+)?)\s*\/\s*(?<lng3>-?\d+(?:\.\d+)?)/,
];

// ── Helpers ──

function extractCoordinates(
  query: string,
): { lat: number; lng: number; matched: string } | undefined {
  for (const pattern of COORD_PATTERNS) {
    const match = pattern.exec(query);
    if (!match?.groups) continue;

    // Named groups use different suffixes per pattern variant
    const latStr =
      match.groups['lat1'] ?? match.groups['lat2'] ?? match.groups['lat3'];
    const lngStr =
      match.groups['lng1'] ?? match.groups['lng2'] ?? match.groups['lng3'];

    if (latStr === undefined || lngStr === undefined) continue;

    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);

    // Basic sanity: valid WGS-84 range
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng, matched: match[0] };
    }
  }
  return undefined;
}

function extractProperty(
  query: string,
): { id: SoilPropertyId; matched: string } | undefined {
  for (const { pattern, id } of PROPERTY_SYNONYMS) {
    const match = pattern.exec(query);
    if (match) {
      return { id, matched: match[0] };
    }
  }
  return undefined;
}

function extractRegion(
  query: string,
): { id: string; matched: string } | undefined {
  for (const { pattern, id } of REGION_PATTERNS) {
    const match = pattern.exec(query);
    if (match) {
      return { id, matched: match[0] };
    }
  }
  return undefined;
}

/**
 * Remove matched tokens from the query to isolate the place name.
 */
function stripTokens(query: string, tokens: string[]): string {
  let remaining = query;
  for (const token of tokens) {
    remaining = remaining.replace(token, '');
  }
  // Collapse whitespace and trim punctuation/whitespace from edges
  return remaining.replace(/\s+/g, ' ').replace(/^[\s,;:]+|[\s,;:]+$/g, '').trim();
}

// ── Main entry point ──

/**
 * Parse a free-text search query into a structured intent object.
 *
 * Classification priority (first match wins for intent):
 *   1. comparison  — "compare", "vs", "versus", "difference"
 *   2. risk_assessment — "risk", "degradation", "erosion", "health"
 *   3. region_analysis — matches a known African region
 *   4. property_query — mentions a soil property
 *   5. location_query — default fallback
 *
 * Entity extraction (coordinates, property, region, placeName) is always
 * attempted regardless of the chosen intent.
 */
export function parseSearchQuery(query: string): ParsedIntent {
  const raw = query.trim();
  if (!raw) {
    return { intent: 'location_query', rawQuery: raw };
  }

  const strippedTokens: string[] = [];

  // ── Extract entities ──

  const coordResult = extractCoordinates(raw);
  if (coordResult) {
    strippedTokens.push(coordResult.matched);
  }

  const propertyResult = extractProperty(raw);
  if (propertyResult) {
    strippedTokens.push(propertyResult.matched);
  }

  const regionResult = extractRegion(raw);
  if (regionResult) {
    strippedTokens.push(regionResult.matched);
  }

  // ── Determine intent ──

  let intent: SearchIntent = 'location_query';

  if (COMPARISON_PATTERN.test(raw)) {
    intent = 'comparison';
    const compMatch = COMPARISON_PATTERN.exec(raw);
    if (compMatch) strippedTokens.push(compMatch[0]);
  } else if (RISK_PATTERN.test(raw)) {
    intent = 'risk_assessment';
    const riskMatch = RISK_PATTERN.exec(raw);
    if (riskMatch) strippedTokens.push(riskMatch[0]);
  } else if (regionResult) {
    intent = 'region_analysis';
  } else if (propertyResult) {
    intent = 'property_query';
  }

  // ── Build place name from remaining text ──

  // Also strip common filler words that remain after entity removal
  const FILLER = /\b(?:in|of|the|for|at|near|around|show|me|what|is|are|soil|soils|query|search|find|look\s+up|about)\b/gi;
  let placeName = stripTokens(raw, strippedTokens);
  placeName = placeName.replace(FILLER, '').replace(/\s+/g, ' ').trim();

  // ── Assemble result ──

  const result: ParsedIntent = {
    intent,
    rawQuery: raw,
  };

  if (coordResult) {
    result.coordinates = { lat: coordResult.lat, lng: coordResult.lng };
  }

  if (propertyResult) {
    result.property = propertyResult.id;
  }

  if (regionResult) {
    result.regionId = regionResult.id;
  }

  if (placeName) {
    result.placeName = placeName;
  }

  return result;
}
