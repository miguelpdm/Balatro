/**
 * Pure, deterministic Mulberry32 PRNG utilities for Balatro — Edición Local.
 * Every function takes an unsigned 32-bit `rngState` and returns the next `rngState`
 * without mutating any global or external state.
 */

/**
 * Hashes an arbitrary seed string into a non-zero unsigned 32-bit integer (FNV-1a + avalanche).
 */
export function hashSeed(seed: string): number {
  const normalized = seed.trim() || 'BALATRO';
  let h = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Final Murmur3-style avalanche mix
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  const result = h >>> 0;
  return result === 0 ? 0x6d2b79f5 : result;
}

/**
 * Advances `rngState` by one step using Mulberry32 and returns a float in `[0, 1)`.
 */
export function nextRandom(rngState: number): { value: number; rngState: number } {
  const nextState = ((rngState >>> 0) + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, rngState: nextState };
}

/**
 * Generates a uniform random integer in `[minInclusive, maxInclusive]`.
 */
export function randomInt(
  rngState: number,
  minInclusive: number,
  maxInclusive: number
): { value: number; rngState: number } {
  const min = Math.ceil(minInclusive);
  const max = Math.floor(maxInclusive);
  if (max <= min) {
    const step = nextRandom(rngState);
    return { value: min, rngState: step.rngState };
  }
  const step = nextRandom(rngState);
  const span = max - min + 1;
  const value = min + Math.floor(step.value * span);
  return { value: Math.min(max, value), rngState: step.rngState };
}

/**
 * Picks a uniform random element from a non-empty readonly array.
 */
export function pickRandom<T>(
  rngState: number,
  items: readonly T[]
): { item: T; index: number; rngState: number } {
  if (items.length === 0) {
    throw new Error('pickRandom called with an empty array');
  }
  const { value: index, rngState: nextState } = randomInt(rngState, 0, items.length - 1);
  return { item: items[index], index, rngState: nextState };
}

/**
 * Pure Fisher-Yates shuffle returning a new shuffled array and updated `rngState`.
 */
export function shuffleCards<T>(
  rngState: number,
  items: readonly T[]
): { items: T[]; rngState: number } {
  const copy = [...items];
  let state = rngState >>> 0;
  for (let i = copy.length - 1; i > 0; i--) {
    const step = randomInt(state, 0, i);
    state = step.rngState;
    const j = step.value;
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { items: copy, rngState: state };
}

/**
 * Rolls an authentic Balatro `numerator in denominator` probability check.
 * Each active `Oops! All 6s` (`j_oops`) doubles the effective numerator (`numerator * 2^oopsAll6sCount`).
 */
export function rollChance(
  rngState: number,
  numerator: number,
  denominator: number,
  oopsAll6sCount = 0
): { hit: boolean; rngState: number } {
  const step = nextRandom(rngState);
  if (denominator <= 0 || numerator <= 0) {
    return { hit: false, rngState: step.rngState };
  }
  const multiplier = Math.pow(2, Math.max(0, oopsAll6sCount));
  const effectiveNumerator = numerator * multiplier;
  if (effectiveNumerator >= denominator) {
    return { hit: true, rngState: step.rngState };
  }
  return {
    hit: step.value < effectiveNumerator / denominator,
    rngState: step.rngState,
  };
}
