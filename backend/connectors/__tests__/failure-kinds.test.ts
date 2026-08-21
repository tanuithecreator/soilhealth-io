import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SourceUnavailableError, failureKindOf } from '../../errors';

async function freshQueryISDA() {
  vi.resetModules();
  return (await import('../isda')).queryISDA;
}

async function freshQuerySoilGrids() {
  vi.resetModules();
  return (await import('../soilgrids')).querySoilGrids;
}

describe('source failure classification', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('marks missing iSDA credentials as unconfigured, not a failure', async () => {
    vi.stubEnv('ISDA_EMAIL', '');
    vi.stubEnv('ISDA_PASSWORD', '');

    const queryISDA = await freshQueryISDA();

    await expect(queryISDA(-4.0294, 39.6461)).rejects.toMatchObject({
      kind: 'unconfigured',
    });
  });

  it('marks a coordinate outside iSDA coverage as no_data', async () => {
    const queryISDA = await freshQueryISDA();

    await expect(queryISDA(51.5, -0.12)).rejects.toMatchObject({ kind: 'no_data' });
  });

  it('marks a SoilGrids all-null response as no_data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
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
        }),
      })),
    );

    const querySoilGrids = await freshQuerySoilGrids();

    await expect(querySoilGrids(-4.0294, 39.6461)).rejects.toMatchObject({
      kind: 'no_data',
    });
  });

  it('classifies an unclassified SoilGrids server error as a real failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 400, text: async () => 'bad request' })),
    );

    const querySoilGrids = await freshQuerySoilGrids();

    // A plain Error carries no kind; failureKindOf is what assigns one.
    const err = await querySoilGrids(-4.0294, 39.6461).catch((e) => e);
    expect(failureKindOf(err)).toBe('failed');
  });

  it('SourceUnavailableError is still a normal Error with a readable message', () => {
    const err = new SourceUnavailableError('no_data', 'nothing here');
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('nothing here');
  });
});
