import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@soilhealth/backend', () => ({
  querySoilGrids: vi.fn(),
  RISK_SCORE_PROPERTIES: ['phh2o', 'soc', 'clay', 'bdod'],
  calculateDegradationRisk: vi.fn(() => ({
    total: 42,
    classification: 'medium',
    components: { soc: 10, texture: 10, slope: 10, ph: 12 },
    weights: { soc: 0.4, texture: 0.2, slope: 0.2, ph: 0.2 },
  })),
}));

import { POST } from '../app/api/analysis/risk-grid/route';
import { MAX_GRID_POINTS } from '@soilhealth/shared';
import { querySoilGrids } from '@soilhealth/backend';
import { NextRequest } from 'next/server';

function postRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/analysis/risk-grid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const soilResult = {
  source: 'soilgrids' as const,
  lat: 0,
  lng: 30,
  properties: {},
  metadata: { resolution: '250 m', timestamp: '', version: 'v2.0' },
};

describe('POST /api/analysis/risk-grid', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(querySoilGrids).mockResolvedValue(soilResult);
  });

  it('rejects a request with more points than the cap instead of silently truncating', async () => {
    const points = Array.from({ length: MAX_GRID_POINTS + 1 }, (_, i) => ({
      lat: i * 0.01,
      lng: 30,
    }));

    const res = await POST(postRequest({ points }));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toMatch(new RegExp(String(MAX_GRID_POINTS)));
    expect(querySoilGrids).not.toHaveBeenCalled();
  });

  it('rejects a non-array points payload', async () => {
    const res = await POST(postRequest({ points: 'everywhere' }));
    expect(res.status).toBe(400);
  });

  it('rejects points with non-numeric or out-of-range coordinates', async () => {
    const res = await POST(postRequest({ points: [{ lat: 200, lng: 30 }] }));
    expect(res.status).toBe(400);
    expect(querySoilGrids).not.toHaveBeenCalled();
  });

  it('returns a risk entry per point at the cap', async () => {
    const points = Array.from({ length: MAX_GRID_POINTS }, () => ({ lat: 0, lng: 30 }));

    const res = await POST(postRequest({ points }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.results).toHaveLength(MAX_GRID_POINTS);
    expect(body.results[0].risk.total).toBe(42);
  });

  it('returns a null risk for a point whose source query fails, without failing the batch', async () => {
    vi.mocked(querySoilGrids)
      .mockResolvedValueOnce(soilResult)
      .mockRejectedValueOnce(new Error('SoilGrids down'));

    const res = await POST(
      postRequest({ points: [{ lat: 0, lng: 30 }, { lat: 1, lng: 31 }] }),
    );
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.results[0].risk).not.toBeNull();
    expect(body.results[1].risk).toBeNull();
  });
});
