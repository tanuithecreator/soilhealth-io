import { describe, it, expect, beforeEach } from 'vitest';
import { useDashboardStore } from '../stores/dashboard-store';
import type { MultiSourceQueryResult, SoilQueryResult, SourceId } from '@soilhealth/shared';

function result(source: SourceId): SoilQueryResult {
  return {
    source,
    lat: 0,
    lng: 30,
    properties: {
      ph: { value: 6.1, unit: 'pH', depth: { label: '0-20 cm', from: 0, to: 20 } },
    },
    metadata: { resolution: '250 m', timestamp: '', version: 'v2.0' },
  };
}

function multi(results: SoilQueryResult[], errors: SourceId[] = []): MultiSourceQueryResult {
  return {
    lat: 0,
    lng: 30,
    results,
    errors: errors.map((source) => ({ source, message: 'unavailable', kind: 'failed' as const })),
    cached: false,
  };
}

describe('dashboard store activeSource', () => {
  beforeEach(() => {
    useDashboardStore.setState({ activeSource: 'isda', queryResult: null });
  });

  it('switches to a source that returned data when the active one did not', () => {
    // Outside Africa iSDA is skipped entirely, so the default selection is empty.
    useDashboardStore.getState().setQueryResult(multi([result('soilgrids')]));

    expect(useDashboardStore.getState().activeSource).toBe('soilgrids');
  });

  it('keeps the active source when it returned data', () => {
    useDashboardStore
      .getState()
      .setQueryResult(multi([result('soilgrids'), result('isda')]));

    expect(useDashboardStore.getState().activeSource).toBe('isda');
  });

  it('leaves the selection untouched when no source returned data', () => {
    useDashboardStore.getState().setQueryResult(multi([], ['isda', 'soilgrids']));

    expect(useDashboardStore.getState().activeSource).toBe('isda');
  });

  it('clears nothing when the result is reset to null', () => {
    useDashboardStore.getState().setQueryResult(null);

    expect(useDashboardStore.getState().activeSource).toBe('isda');
  });
});
