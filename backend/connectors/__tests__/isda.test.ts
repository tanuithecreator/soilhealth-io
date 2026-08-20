import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * The connector caches its JWT at module scope, so each test re-imports
 * a fresh module to avoid token bleed between cases.
 */
async function freshQueryISDA() {
  vi.resetModules();
  const mod = await import('../isda');
  return mod.queryISDA;
}

/** Minimal iSDA v2 response for a single property. */
function propertyResponse(apiName: string, value: number, unit: string) {
  return {
    property: {
      [apiName]: [
        {
          value: { value, unit, type: 'float' },
          depth: { value: '0-20', unit: 'cm' },
          uncertainty: [
            { confidence_interval: '90%', lower_bound: value - 1, upper_bound: value + 1 },
          ],
        },
      ],
    },
  };
}

function jsonResponse(body: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as Response;
}

describe('queryISDA', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('throws for coordinates outside Africa (London: 51.5, -0.12)', async () => {
    const queryISDA = await freshQueryISDA();
    await expect(queryISDA(51.5, -0.12)).rejects.toThrow('outside the coverage area');
  });

  it('throws instead of returning mock data when credentials are not configured', async () => {
    vi.stubEnv('ISDA_EMAIL', '');
    vi.stubEnv('ISDA_PASSWORD', '');

    const queryISDA = await freshQueryISDA();

    await expect(queryISDA(-1.28, 36.82)).rejects.toThrow(
      /ISDA_EMAIL and ISDA_PASSWORD must be set/,
    );
  });

  it('throws when login fails rather than falling back to mock data', async () => {
    vi.stubEnv('ISDA_EMAIL', 'user@example.com');
    vi.stubEnv('ISDA_PASSWORD', 'secret');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => 'bad credentials',
        json: async () => ({}),
      })),
    );

    const queryISDA = await freshQueryISDA();

    await expect(queryISDA(-1.28, 36.82)).rejects.toThrow(/iSDA login failed \(401\)/);
  });

  it('returns live values with 90% confidence interval as uncertainty', async () => {
    vi.stubEnv('ISDA_EMAIL', 'user@example.com');
    vi.stubEnv('ISDA_PASSWORD', 'secret');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('/login')) {
          return jsonResponse({ access_token: 'tok-123' });
        }
        const apiName = new URL(String(url)).searchParams.get('property')!;
        return jsonResponse(propertyResponse(apiName, 6.5, 'pH'));
      }),
    );

    const queryISDA = await freshQueryISDA();
    const result = await queryISDA(-1.28, 36.82);

    expect(result.source).toBe('isda');
    expect(result.metadata.version).toBe('v2.0');
    expect(result.properties.ph.value).toBe(6.5);
    expect(result.properties.ph.uncertainty).toEqual({ q05: 5.5, q95: 7.5 });
  });

  it('omits properties whose live fetch failed instead of substituting mock values', async () => {
    vi.stubEnv('ISDA_EMAIL', 'user@example.com');
    vi.stubEnv('ISDA_PASSWORD', 'secret');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('/login')) {
          return jsonResponse({ access_token: 'tok-123' });
        }
        const apiName = new URL(String(url)).searchParams.get('property')!;
        if (apiName === 'ph') {
          return jsonResponse(propertyResponse('ph', 6.5, 'pH'));
        }
        return {
          ok: false,
          status: 500,
          text: async () => 'upstream error',
          json: async () => ({}),
        } as Response;
      }),
    );

    const queryISDA = await freshQueryISDA();
    const result = await queryISDA(-1.28, 36.82);

    expect(Object.keys(result.properties)).toEqual(['ph']);
    expect(result.properties.soc).toBeUndefined();
  });

  it('throws when every property fetch fails', async () => {
    vi.stubEnv('ISDA_EMAIL', 'user@example.com');
    vi.stubEnv('ISDA_PASSWORD', 'secret');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('/login')) {
          return jsonResponse({ access_token: 'tok-123' });
        }
        return {
          ok: false,
          status: 503,
          text: async () => 'unavailable',
          json: async () => ({}),
        } as Response;
      }),
    );

    const queryISDA = await freshQueryISDA();

    await expect(queryISDA(-1.28, 36.82)).rejects.toThrow(
      /returned no usable data|all properties failed/i,
    );
  });
});
