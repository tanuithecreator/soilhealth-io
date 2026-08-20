import { describe, it, expect } from 'vitest';
import { normalizeValue } from '../normalizer';

describe('normalizeValue', () => {
  // ── SoilGrids conversions ──

  describe('SoilGrids source conversions', () => {
    it('converts pH from pH*10 to pH (55 → 5.5)', () => {
      expect(normalizeValue('soilgrids', 'ph', 55)).toBe(5.5);
    });

    it('converts SOC from dg/kg to g/kg (148 → 14.8)', () => {
      expect(normalizeValue('soilgrids', 'soc', 148)).toBe(14.8);
    });

    it('converts nitrogen from cg/kg to g/kg (130 → 1.3)', () => {
      expect(normalizeValue('soilgrids', 'nitrogen', 130)).toBe(1.3);
    });

    it('converts CEC from mmol(+)/kg to cmol(+)/kg (185 → 18.5)', () => {
      expect(normalizeValue('soilgrids', 'cec', 185)).toBe(18.5);
    });

    it('converts bulk_density from cg/cm3 to g/cm3 (135 → 1.35)', () => {
      expect(normalizeValue('soilgrids', 'bulk_density', 135)).toBe(1.35);
    });

    it('converts CaCO3 from g/kg*10 to g/kg (150 → 15)', () => {
      expect(normalizeValue('soilgrids', 'caco3', 150)).toBe(15);
    });

    it('converts sand from g/kg to % (420 → 42)', () => {
      expect(normalizeValue('soilgrids', 'sand', 420)).toBe(42);
    });

    it('converts silt from g/kg to % (280 → 28)', () => {
      expect(normalizeValue('soilgrids', 'silt', 280)).toBe(28);
    });

    it('converts clay from g/kg to % (300 → 30)', () => {
      expect(normalizeValue('soilgrids', 'clay', 300)).toBe(30);
    });
  });

  // ── iSDA pass-through ──

  describe('iSDA source (pass-through)', () => {
    it('passes through pH unchanged (6.1 → 6.1)', () => {
      expect(normalizeValue('isda', 'ph', 6.1)).toBe(6.1);
    });

    it('passes through SOC unchanged (12.4 → 12.4)', () => {
      expect(normalizeValue('isda', 'soc', 12.4)).toBe(12.4);
    });

    it('passes through clay unchanged (31 → 31)', () => {
      expect(normalizeValue('isda', 'clay', 31)).toBe(31);
    });
  });

  // ── HWSD pass-through ──

  describe('HWSD source (pass-through)', () => {
    it('passes through pH unchanged (6.4 → 6.4)', () => {
      expect(normalizeValue('hwsd', 'ph', 6.4)).toBe(6.4);
    });

    it('passes through clay unchanged (31 → 31)', () => {
      expect(normalizeValue('hwsd', 'clay', 31)).toBe(31);
    });
  });

  // ── Edge cases ──

  describe('edge cases', () => {
    it('handles zero values for SoilGrids', () => {
      expect(normalizeValue('soilgrids', 'ph', 0)).toBe(0);
    });

    it('handles negative values for SoilGrids', () => {
      // Negative values are unusual but the normalizer should handle them
      expect(normalizeValue('soilgrids', 'ph', -10)).toBe(-1);
    });

    it('passes through unknown SoilGrids properties without conversion', () => {
      // A property not in the SOILGRIDS_FACTORS map should pass through
      expect(normalizeValue('soilgrids', 'unknown_property', 42)).toBe(42);
    });
  });
});
