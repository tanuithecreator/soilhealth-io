import { NextResponse } from 'next/server';

/**
 * GET /api/health
 *
 * Reports whether each source is usable by this deployment. This is a
 * configuration check, not an upstream ping — the endpoint is public and
 * pinging SoilGrids on every call would spend an upstream request per hit.
 */
export async function GET() {
  const isdaConfigured = Boolean(process.env.ISDA_EMAIL && process.env.ISDA_PASSWORD);

  const sources = {
    isda: isdaConfigured
      ? { status: 'ok', message: 'Credentials configured — live iSDAsoil v2 API' }
      : {
          status: 'unconfigured',
          message: 'Set ISDA_EMAIL and ISDA_PASSWORD to enable iSDAsoil',
        },
    soilgrids: { status: 'ok', message: 'Live ISRIC SoilGrids v2 API — no credentials required' },
    hwsd: {
      status: 'unavailable',
      message: 'HWSD v2 has not been ingested — no live data path',
    },
  };

  const health = {
    status: sources.soilgrids.status === 'ok' ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    sources,
  };

  return NextResponse.json(health, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
