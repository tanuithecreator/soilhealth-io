import { describe, it, expect, vi, beforeEach } from 'vitest';
import { querySoilGrids } from '../soilgrids';

/** Minimal SoilGrids v2 payload with a single pH layer at 0-5 cm. */
const payload = {
  properties: {
    layers: [
      {
        name: 'phh2o',
        depths: [
          {
            range: { top_depth: 0, bottom_depth: 5 },
            values: { mean: 65, 'Q0.05': 60, 'Q0.95': 70 },
          },
        ],
      },
    ],
  },
};

function okResponse() {
  return { ok: true, status: 200, json: async () => payload } as Response;
}

function timeoutError() {
  return new DOMException('The operation timed out.', 'TimeoutError');
}

describe('querySoilGrids', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('parses mean and quantiles into scaled values', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse()));

    const result = await querySoilGrids(-1.28, 36.82);

    expect(result.source).toBe('soilgrids');
    expect(result.properties.ph.value).toBeCloseTo(6.5, 5);
    expect(result.properties.ph.uncertainty).toEqual({ q05: 6, q95: 7 });
  });

  it('retries a timed-out request and succeeds on the retry', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(timeoutError())
      .mockResolvedValueOnce(okResponse());
    vi.stubGlobal('fetch', fetchMock);

    const result = await querySoilGrids(-1.28, 36.82);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.properties.ph.value).toBeCloseTo(6.5, 5);
  });

  it('retries a 503 from the upstream service', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: async () => 'Service Temporarily Unavailable',
      })
      .mockResolvedValueOnce(okResponse());
    vi.stubGlobal('fetch', fetchMock);

    const result = await querySoilGrids(-1.28, 36.82);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.properties.ph).toBeDefined();
  });

  it('throws after exhausting retries, reporting the timeout', async () => {
    const fetchMock = vi.fn().mockRejectedValue(timeoutError());
    vi.stubGlobal('fetch', fetchMock);

    await expect(querySoilGrids(-1.28, 36.82)).rejects.toThrow(/timed out/i);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('requests every mapped property by default', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);

    await querySoilGrids(-1.28, 36.82);

    const requested = new URL(fetchMock.mock.calls[0][0] as string).searchParams.getAll(
      'property',
    );
    expect(requested).toContain('phh2o');
    expect(requested).toContain('cec');
    expect(requested.length).toBeGreaterThan(4);
  });

  it('requests only the named properties when a subset is given', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);

    await querySoilGrids(-1.28, 36.82, undefined, ['phh2o', 'soc']);

    const requested = new URL(fetchMock.mock.calls[0][0] as string).searchParams.getAll(
      'property',
    );
    expect(requested).toEqual(['phh2o', 'soc']);
  });

  it('throws when the location has no data instead of returning an empty result', async () => {
    // SoilGrids masks urban pixels — every value comes back null.
    const nullPayload = {
      properties: {
        layers: [
          {
            name: 'phh2o',
            depths: [
              {
                range: { top_depth: 0, bottom_depth: 5 },
                values: { mean: null, 'Q0.05': null, 'Q0.95': null },
              },
            ],
          },
        ],
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => nullPayload })),
    );

    await expect(querySoilGrids(51.5, -0.12)).rejects.toThrow(/no data/i);
  });

  it('does not retry a 400, which will fail identically', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => 'bad request',
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(querySoilGrids(-1.28, 36.82)).rejects.toThrow(/HTTP 400/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
