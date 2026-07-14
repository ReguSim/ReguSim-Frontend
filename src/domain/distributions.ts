import type { Distribution } from './models';

export function distributionCenter(distribution: Distribution): number {
  switch (distribution.type) {
    case 'fixed':
      return distribution.value;
    case 'uniform':
      return (distribution.min + distribution.max) / 2;
    case 'triangular':
      return distribution.mode;
    case 'categorical':
      return distribution.values.reduce((best, candidate) =>
        candidate.probability > best.probability ? candidate : best,
      ).value;
  }
}

export function distributionSummary(distribution: Distribution | null): string {
  if (!distribution) return 'Belum diketahui';
  const percent = (value: number) => `${Math.round(value * 100)}%`;
  switch (distribution.type) {
    case 'fixed':
      return `Tetap ${percent(distribution.value)}`;
    case 'uniform':
      return `Rentang ${percent(distribution.min)}–${percent(distribution.max)}`;
    case 'triangular':
      return `${percent(distribution.min)} / ${percent(distribution.mode)} / ${percent(distribution.max)}`;
    case 'categorical':
      return `${distribution.values.length} kategori`;
  }
}
