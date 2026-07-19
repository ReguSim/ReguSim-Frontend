import { describe, expect, it } from 'vitest';
import { isLikelyEntityActorLabel } from './entityProjection';

describe('entity projection', () => {
  it('shows actors and hides concepts in ordinary views', () => {
    expect(isLikelyEntityActorLabel('Otoritas Jasa Keuangan')).toBe(true);
    expect(isLikelyEntityActorLabel('Perusahaan Perasuransian dan Dana Pensiun')).toBe(true);
    expect(isLikelyEntityActorLabel('Insiden Siber')).toBe(false);
    expect(isLikelyEntityActorLabel('Portal Terpadu')).toBe(false);
    expect(isLikelyEntityActorLabel('Penerima laporan')).toBe(false);
  });
});
