import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@soilhealth/backend', () => ({
  queryAllSources: vi.fn(),
}));

import { GET as healthGET } from '../app/api/health/route';
import { GET as queryGET } from '../app/api/query/route';
import { queryAllSources } from '@soilhealth/backend';
import { NextRequest } from 'next/server';

describe('GET /api/health', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('reports soilgrids as available because it needs no credentials', async () => {
    const body = await (await healthGET()).json();
    expect(body.sources.soilgrids.status).toBe('ok');
  });

  it('reports isda as unconfigured when credentials are absent', async () => {
    vi.stubEnv('ISDA_EMAIL', '');
    vi.stubEnv('ISDA_PASSWORD', '');

    const body = await (await healthGET()).json();
    expect(body.sources.isda.status).toBe('unconfigured');
  });

  it('reports isda as ok once credentials are set', async () => {
    vi.stubEnv('ISDA_EMAIL', 'user@example.com');
    vi.stubEnv('ISDA_PASSWORD', 'secret');

    const body = await (await healthGET()).json();
    expect(body.sources.isda.status).toBe('ok');
  });

  it('reports hwsd as unavailable rather than claiming it works', async () => {
    const body = await (await healthGET()).json();
    expect(body.sources.hwsd.status).toBe('unavailable');
  });

  it('is never cached, so it reflects current state', async () => {
    const res = await healthGET();
    expect(res.headers.get('Cache-Control')).toContain('no-store');
  });
});

describe('GET /api/query', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queryAllSources).mockResolvedValue({
      lat: -1.28,
      lng: 36.82,
      results: [],
      errors: [],
      cached: false,
    });
  });

  it('sets a long shared-cache lifetime because soil data is static', async () => {
    const req = new NextRequest('http://localhost/api/query?lat=-1.28&lng=36.82');
    const res = await queryGET(req);

    const cacheControl = res.headers.get('Cache-Control') ?? '';
    expect(cacheControl).toMatch(/s-maxage=\d{4,}/);
    expect(cacheControl).toContain('stale-while-revalidate');
  });

  it('does not cache an invalid-coordinate error response', async () => {
    const req = new NextRequest('http://localhost/api/query?lat=abc&lng=36.82');
    const res = await queryGET(req);

    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control') ?? '').not.toContain('s-maxage');
  });
});
