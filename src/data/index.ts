import type { ConsumableDef } from '../types/game';
import { PLANETS_BY_ID } from './planets';
import { SPECTRALS_BY_ID } from './spectrals';
import { TAROTS_BY_ID } from './tarots';

export { POKER_HANDS, POKER_HANDS_BY_ID } from './pokerHands';
export {
  ENHANCEMENT_META,
  EDITION_META,
  SEAL_META,
  BOOSTER_PACKS,
  BOOSTER_PACKS_BY_ID,
} from './modifiers';
export type { ModifierMeta } from './modifiers';
export { DECKS, DECKS_BY_ID } from './decks';
export { STAKES, STAKES_BY_ID, ANTE_BASE_CHIPS, getBlindBaseChips } from './stakes';
export { JOKERS, JOKERS_BY_ID } from './jokers';
export { TAROTS, TAROTS_BY_ID } from './tarots';
export { PLANETS, PLANETS_BY_ID, PLANET_BY_HAND_ID } from './planets';
export { SPECTRALS, SPECTRALS_BY_ID } from './spectrals';
export { VOUCHERS, VOUCHERS_BY_ID } from './vouchers';
export {
  SMALL_BLIND_DEF,
  BIG_BLIND_DEF,
  BOSS_BLINDS,
  BOSS_BLINDS_BY_ID,
  BLINDS_BY_ID,
  SKIP_TAGS,
  SKIP_TAGS_BY_ID,
} from './blindsAndTags';

/**
 * Combined lookup map of all 52 Consumables (22 Tarots + 12 Planets + 18 Spectrals).
 */
export const CONSUMABLES_BY_ID: Record<string, ConsumableDef> = {
  ...TAROTS_BY_ID,
  ...PLANETS_BY_ID,
  ...SPECTRALS_BY_ID,
};
