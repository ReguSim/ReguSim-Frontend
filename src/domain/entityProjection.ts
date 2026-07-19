const NON_ACTOR_PREFIX = /^(?:dalam\s+hal|apabila|pasal|bab|insiden\b|kegagalan\b|portal\b|penerima\s+laporan\b)/iu;
const TRAILING_CONNECTOR = /\b(?:dan|atau|yang|apabila|dengan)$/iu;

/**
 * Keeps the ordinary entity projection focused on actors that can hold a
 * modeled stance. Rejected labels remain available in analyst provenance.
 */
export function isLikelyEntityActorLabel(label: string): boolean {
  const normalized = label.normalize('NFKC').trim().replace(/\s+/g, ' ');
  if (!normalized || NON_ACTOR_PREFIX.test(normalized)) return false;
  const words = normalized.split(' ');
  return words.length <= 18 && normalized.length <= 160 && !TRAILING_CONNECTOR.test(normalized);
}
