import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { geocode } from '../geocoder';

describe('geocode', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns empty array for empty string', async () => {
    const results = await geocode('');
    expect(results).toEqual([]);
  });

  it('returns empty array for whitespace-only input', async () => {
    const results = await geocode('   ');
    expect(results).toEqual([]);
  });

  it('returns geocoding results on successful API response', async () => {
    const mockResponse = [
      {
        lat: '-1.2920659',
        lon: '36.8219462',
        display_name: 'Nairobi, Kenya',
        type: 'city',
        class: 'place',
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      }),
    );

    const results = await geocode('Nairobi');
    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      lat: -1.2920659,
      lng: 36.8219462,
      displayName: 'Nairobi, Kenya',
      type: 'city',
    });
  });

  it('returns empty array when API returns HTTP 500', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      }),
    );

    const results = await geocode('Nairobi');
    expect(results).toEqual([]);
  });

  it('returns empty array on network timeout (AbortError)', async () => {
    const abortError = new DOMException('The operation was aborted.', 'AbortError');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(abortError),
    );

    const results = await geocode('Nairobi');
    expect(results).toEqual([]);
  });

  it('returns empty array when API returns invalid JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.reject(new SyntaxError('Unexpected token')),
      }),
    );

    const results = await geocode('Nairobi');
    expect(results).toEqual([]);
  });

  it('sends a User-Agent carrying contact info, as Nominatim policy requires', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });
    vi.stubGlobal('fetch', fetchMock);

    await geocode('Nairobi');

    const userAgent = fetchMock.mock.calls[0][1].headers['User-Agent'] as string;
    // Policy requires an identifiable contact — a URL or email, not just an app name.
    expect(userAgent).toMatch(/https?:\/\/|@/);
  });

  it('uses NOMINATIM_CONTACT as the User-Agent contact when configured', async () => {
    vi.stubEnv('NOMINATIM_CONTACT', 'https://soil.example.org');

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([]),
    });
    vi.stubGlobal('fetch', fetchMock);

    await geocode('Nairobi');

    const userAgent = fetchMock.mock.calls[0][1].headers['User-Agent'] as string;
    expect(userAgent).toContain('https://soil.example.org');

    vi.unstubAllEnvs();
  });
});
