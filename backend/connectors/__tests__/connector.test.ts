import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock individual connectors before importing the unified connector
vi.mock('../isda', () => ({
  queryISDA: vi.fn(),
}));
vi.mock('../soilgrids', () => ({
  querySoilGrids: vi.fn(),
}));
vi.mock('../hwsd', () => ({
  queryHWSD: vi.fn(),
}));

import { queryAllSources } from '../index';
import { queryISDA } from '../isda';
import { querySoilGrids } from '../soilgrids';
import { queryHWSD } from '../hwsd';

import type { SoilQueryResult } from '@soilhealth/shared';

const mockResult = (source: string): SoilQueryResult => ({
  source: source as SoilQueryResult['source'],
  lat: 0,
  lng: 30,
  properties: {
    ph: {
      value: 6.1,
      unit: 'pH',
      depth: { label: '0-20 cm', from: 0, to: 20 },
    },
  },
  metadata: {
    resolution: '30 m',
    timestamp: new Date().toISOString(),
    version: 'v1.0',
  },
});

describe('queryAllSources', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queries the implemented sources for African coordinates', async () => {
    vi.mocked(queryISDA).mockResolvedValue(mockResult('isda'));
    vi.mocked(querySoilGrids).mockResolvedValue(mockResult('soilgrids'));

    const result = await queryAllSources(0, 30);

    expect(queryISDA).toHaveBeenCalledOnce();
    expect(querySoilGrids).toHaveBeenCalledOnce();
    expect(result.results).toHaveLength(2);
    expect(result.errors).toHaveLength(0);
  });

  it('does not query HWSD by default because it has no live data path', async () => {
    vi.mocked(queryISDA).mockResolvedValue(mockResult('isda'));
    vi.mocked(querySoilGrids).mockResolvedValue(mockResult('soilgrids'));

    const result = await queryAllSources(0, 30);

    expect(queryHWSD).not.toHaveBeenCalled();
    expect(result.results.some((r) => r.source === 'hwsd')).toBe(false);
    expect(result.errors.some((e) => e.source === 'hwsd')).toBe(false);
  });

  it('reports HWSD as an error when it is explicitly requested', async () => {
    vi.mocked(queryHWSD).mockRejectedValue(new Error('HWSD v2 is not yet available'));

    const result = await queryAllSources(0, 30, ['hwsd']);

    expect(queryHWSD).toHaveBeenCalledOnce();
    expect(result.results).toHaveLength(0);
    expect(result.errors).toEqual([
      { source: 'hwsd', message: 'HWSD v2 is not yet available', kind: 'failed' },
    ]);
  });

  it('excludes iSDA for non-African coordinates, queries soilgrids only', async () => {
    vi.mocked(querySoilGrids).mockResolvedValue(mockResult('soilgrids'));

    // London: 51.5, -0.12 — outside Africa bounding box
    const result = await queryAllSources(51.5, -0.12);

    expect(queryISDA).not.toHaveBeenCalled();
    expect(querySoilGrids).toHaveBeenCalledOnce();
    expect(result.results).toHaveLength(1);
    expect(result.errors).toHaveLength(0);
  });

  it('captures source failure in errors while other sources succeed', async () => {
    vi.mocked(queryISDA).mockRejectedValue(new Error('iSDA API down'));
    vi.mocked(querySoilGrids).mockResolvedValue(mockResult('soilgrids'));

    const result = await queryAllSources(0, 30);

    expect(result.results).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].source).toBe('isda');
    expect(result.errors[0].message).toContain('iSDA API down');
  });

  it('throws error for invalid source name', async () => {
    await expect(
      queryAllSources(0, 30, ['invalid_source' as any]),
    ).rejects.toThrow('Unknown source(s)');
  });

  it('returns empty results with all sources in errors when all fail', async () => {
    vi.mocked(queryISDA).mockRejectedValue(new Error('iSDA fail'));
    vi.mocked(querySoilGrids).mockRejectedValue(new Error('SoilGrids fail'));

    const result = await queryAllSources(0, 30);

    expect(result.results).toHaveLength(0);
    expect(result.errors).toHaveLength(2);

    const errorSources = result.errors.map((e) => e.source);
    expect(errorSources).toContain('isda');
    expect(errorSources).toContain('soilgrids');
  });
});
