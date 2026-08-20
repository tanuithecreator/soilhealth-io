import { describe, it, expect } from 'vitest';
import { findRegion, KNOWN_REGIONS } from '../regions';

describe('findRegion', () => {
  it('finds Sahel region by name', () => {
    const result = findRegion('sahel');
    expect(result).toBeDefined();
    expect(result!.id).toBe('sahel');
    expect(result!.name).toBe('Sahel');
  });

  it('finds East Africa by name', () => {
    const result = findRegion('east africa');
    expect(result).toBeDefined();
    expect(result!.id).toBe('east-africa');
  });

  it('finds East Africa with alternate casing "Eastern Africa"', () => {
    const result = findRegion('Eastern Africa');
    expect(result).toBeDefined();
    expect(result!.id).toBe('east-africa');
  });

  it('finds Horn of Africa', () => {
    const result = findRegion('horn of africa');
    expect(result).toBeDefined();
    expect(result!.id).toBe('horn-of-africa');
  });

  it('returns undefined for "unknown place"', () => {
    const result = findRegion('unknown place');
    expect(result).toBeUndefined();
  });

  it('returns undefined for empty string', () => {
    const result = findRegion('');
    expect(result).toBeUndefined();
  });

  it('matches Sahel when embedded in a longer query: "soil health in sahel"', () => {
    const result = findRegion('soil health in sahel');
    expect(result).toBeDefined();
    expect(result!.id).toBe('sahel');
  });

  it('all known regions have valid bounds (north > south, east > west)', () => {
    for (const region of KNOWN_REGIONS) {
      expect(region.bounds.north).toBeGreaterThan(region.bounds.south);
      expect(region.bounds.east).toBeGreaterThan(region.bounds.west);
    }
  });
});
