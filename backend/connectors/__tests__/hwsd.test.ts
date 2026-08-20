import { describe, it, expect } from 'vitest';
import { queryHWSD } from '../hwsd';

describe('queryHWSD', () => {
  it('throws because HWSD v2 has no live data path yet', async () => {
    await expect(queryHWSD(-1.28, 36.82)).rejects.toThrow(/not yet available/i);
  });

  it('does not fabricate soil values for global coordinates', async () => {
    await expect(queryHWSD(51.5, -0.12)).rejects.toThrow();
  });
});
