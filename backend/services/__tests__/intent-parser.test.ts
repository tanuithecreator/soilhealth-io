import { describe, it, expect } from 'vitest';
import { parseSearchQuery } from '../intent-parser';

describe('parseSearchQuery', () => {
  // ── Coordinate extraction ──

  describe('coordinate extraction', () => {
    it('extracts coordinates from "-1.28, 36.82"', () => {
      const result = parseSearchQuery('-1.28, 36.82');
      expect(result.coordinates).toEqual({ lat: -1.28, lng: 36.82 });
    });

    it('extracts coordinates from "lat: -1.28 lng: 36.82"', () => {
      const result = parseSearchQuery('lat: -1.28 lng: 36.82');
      expect(result.coordinates).toEqual({ lat: -1.28, lng: 36.82 });
    });

    it('extracts coordinates from "-1.28/36.82"', () => {
      const result = parseSearchQuery('-1.28/36.82');
      expect(result.coordinates).toEqual({ lat: -1.28, lng: 36.82 });
    });

    it('rejects invalid range: "100, 200" (lat > 90)', () => {
      const result = parseSearchQuery('100, 200');
      expect(result.coordinates).toBeUndefined();
    });
  });

  // ── Property detection ──

  describe('property detection', () => {
    it('detects "pH in Nairobi" → property = ph, intent = property_query', () => {
      const result = parseSearchQuery('pH in Nairobi');
      expect(result.property).toBe('ph');
      expect(result.intent).toBe('property_query');
    });

    it('detects "organic carbon levels" → property = soc', () => {
      const result = parseSearchQuery('organic carbon levels');
      expect(result.property).toBe('soc');
    });

    it('detects "bulk density" → property = bulk_density', () => {
      const result = parseSearchQuery('bulk density');
      expect(result.property).toBe('bulk_density');
    });

    it('detects "clay content in Kenya" → property = clay', () => {
      const result = parseSearchQuery('clay content in Kenya');
      expect(result.property).toBe('clay');
    });

    it('detects "nitrogen in Sahel" → property = nitrogen', () => {
      const result = parseSearchQuery('nitrogen in Sahel');
      expect(result.property).toBe('nitrogen');
    });
  });

  // ── Intent classification ──

  describe('intent classification', () => {
    it('classifies "compare soils in Kenya vs Tanzania" as comparison', () => {
      const result = parseSearchQuery('compare soils in Kenya vs Tanzania');
      expect(result.intent).toBe('comparison');
    });

    it('classifies "degradation risk in Sahel" as risk_assessment', () => {
      const result = parseSearchQuery('degradation risk in Sahel');
      expect(result.intent).toBe('risk_assessment');
    });

    it('classifies "east africa soil" as region_analysis with regionId', () => {
      const result = parseSearchQuery('east africa soil');
      expect(result.intent).toBe('region_analysis');
      expect(result.regionId).toBe('east-africa');
    });

    it('classifies "Nairobi" as location_query', () => {
      const result = parseSearchQuery('Nairobi');
      expect(result.intent).toBe('location_query');
    });
  });

  // ── Place name extraction ──

  describe('place name extraction', () => {
    it('extracts placeName from "pH in Nairobi"', () => {
      const result = parseSearchQuery('pH in Nairobi');
      expect(result.placeName).toBe('Nairobi');
    });

    it('extracts placeName from "soil in Dar es Salaam"', () => {
      const result = parseSearchQuery('soil in Dar es Salaam');
      // After stripping filler words "soil" and "in", something containing "Dar" or "Salaam" should remain
      expect(
        result.placeName?.includes('Dar') || result.placeName?.includes('Salaam'),
      ).toBe(true);
    });

    it('handles empty/whitespace query gracefully', () => {
      const result = parseSearchQuery('   ');
      expect(result.intent).toBe('location_query');
      expect(result.placeName).toBeUndefined();
      expect(result.coordinates).toBeUndefined();
      expect(result.property).toBeUndefined();
      expect(result.regionId).toBeUndefined();
    });
  });

  // ── Combined extraction ──

  describe('combined extraction', () => {
    it('extracts coordinates + property + intent from "pH at -1.28, 36.82"', () => {
      const result = parseSearchQuery('pH at -1.28, 36.82');
      expect(result.coordinates).toEqual({ lat: -1.28, lng: 36.82 });
      expect(result.property).toBe('ph');
      // Since there is a property but no comparison/risk/region, intent should be property_query
      expect(result.intent).toBe('property_query');
    });
  });
});
