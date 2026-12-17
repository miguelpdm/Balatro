/**
 * Core rules helpers: card rank/suit/face logic, passive Joker rule flags,
 * slot & hand-size limits, Blueprint/Brainstorm copy resolution, and Boss Blind debuffs.
 */

import type {
  BossBlindId,
  CardInstance,
  JokerInstance,
  Rank,
  RankLabel,
  RunState,
  Suit,
} from '../types/game';

/**
 * Set of Joker `defId`s whose effects cannot be copied by Blueprint (`j_blueprint`)
 * or Brainstorm (`j_brainstorm`), matching `bp: false` in `docs/CATALOG_SPEC.md`.
 */
export const NON_BLUEPRINT_COMPATIBLE_JOKERS: ReadonlySet<string> = new Set([
  'j_egg',
  'j_four_fingers',
  'j_shortcut',
  'j_smeared',
  'j_splash',
  'j_pareidolia',
  'j_oops',
  'j_golden',
  'j_cloud_9',
  'j_rocket',
  'j_delayed_grat',
  'j_to_the_moon',
  'j_chaos',
  'j_juggler',
  'j_drunkard',
  'j_chicot',
]);

/**
 * Resolves the target Joker index copied by `j_blueprint` (immediately to its right)
 * or `j_brainstorm` (leftmost slot `0`), chaining safely with cycle detection.
 * Returns `null` if the Joker at `index` is not a copier, is debuffed, points out of bounds,
 * hits a cycle, or lands on a debuffed / Blueprint-incompatible target.
 */
export function resolveCopiedJokerIndex(
  jokers: readonly JokerInstance[],
  startIndex: number
): number | null {
  const start = jokers[startIndex];
  if (!start || start.debuffed) return null;
  if (start.defId !== 'j_blueprint' && start.defId !== 'j_brainstorm') {
    return null;
  }

  const visited = new Set<number>([startIndex]);
  let cursor = startIndex;

  while (true) {
    const current = jokers[cursor];
    if (!current || current.debuffed) return null;

    let nextIdx: number;
    if (current.defId === 'j_blueprint') {
      nextIdx = cursor + 1;
    } else if (current.defId === 'j_brainstorm') {
      nextIdx = 0;
    } else {
      // Reached a concrete non-copy Joker
      if (NON_BLUEPRINT_COMPATIBLE_JOKERS.has(current.defId)) {
        return null;
      }
      return cursor;
    }

    if (nextIdx < 0 || nextIdx >= jokers.length) return null;
    if (visited.has(nextIdx)) return null; // Cycle (e.g. Blueprint at 0 + Brainstorm at 1)
    visited.add(nextIdx);
    cursor = nextIdx;
  }
}

export interface PassiveJokerFlags {
  fourFingers: boolean;
  shortcut: boolean;
  smeared: boolean;
  splash: boolean;
  pareidolia: boolean;
  chicot: boolean;
  oopsCount: number;
  /** Total active `j_mime` triggers (including Blueprint/Brainstorm copies of `j_mime`). */
  mimeCount: number;
  jugglerCount: number;
  drunkardCount: number;
  stuntmanCount: number;
  chaosCount: number;
  /** Passive hand size delta from active Jokers (`+1 * juggler - 2 * stuntman`). */
  handSizeDelta: number;
  /** Passive discards per round delta from active Jokers (`+1 * drunkard`). */
  discardsDelta: number;
  /** Free rerolls granted per shop entry (`+1 * chaos`). */
  freeRerolls: number;
}

/**
 * Extracts active rule-bending and passive modifiers from owned non-debuffed Jokers.
 */
export function getPassiveJokerFlags(
  jokers: readonly JokerInstance[],
  _bossDisabled = false
): PassiveJokerFlags {
  let fourFingers = false;
  let shortcut = false;
  let smeared = false;
  let splash = false;
  let pareidolia = false;
  let chicot = false;
  let oopsCount = 0;
  let mimeCount = 0;
  let jugglerCount = 0;
  let drunkardCount = 0;
  let stuntmanCount = 0;
  let chaosCount = 0;

  for (let i = 0; i < jokers.length; i++) {
    const j = jokers[i];
    if (j.debuffed) continue;

    switch (j.defId) {
      case 'j_four_fingers':
        fourFingers = true;
        break;
      case 'j_shortcut':
        shortcut = true;
        break;
      case 'j_smeared':
      case 'j_smeared_joker':
        smeared = true;
        break;
      case 'j_splash':
        splash = true;
        break;
      case 'j_pareidolia':
        pareidolia = true;
        break;
      case 'j_chicot':
        chicot = true;
        break;
      case 'j_oops':
      case 'j_oops_all_6s':
        oopsCount += 1;
        break;
      case 'j_mime':
        mimeCount += 1;
        break;
      case 'j_juggler':
        jugglerCount += 1;
        break;
      case 'j_drunkard':
        drunkardCount += 1;
        break;
      case 'j_stuntman':
        stuntmanCount += 1;
        break;
      case 'j_chaos':
        chaosCount += 1;
        break;
      case 'j_blueprint':
      case 'j_brainstorm': {
        const targetIdx = resolveCopiedJokerIndex(jokers, i);
        if (targetIdx !== null && jokers[targetIdx]?.defId === 'j_mime') {
          mimeCount += 1;
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    fourFingers,
    shortcut,
    smeared,
    splash,
    pareidolia,
    chicot,
    oopsCount,
    mimeCount,
    jugglerCount,
    drunkardCount,
    stuntmanCount,
    chaosCount,
    handSizeDelta: jugglerCount - 2 * stuntmanCount,
    discardsDelta: drunkardCount,
    freeRerolls: chaosCount,
  };
}

/**
 * Converts numeric `Rank` (`2..14`) to its display label (`'2'..'10' | 'J' | 'Q' | 'K' | 'A'`).
 */
export function getRankLabel(rank: Rank): RankLabel {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    default:
      return String(rank) as RankLabel;
  }
}

/**
 * Returns the nominal base chip value of a playing card (`50` for Stone, `11` for Ace,
 * `10` for J/Q/K, `2..10` for pip cards). Does not include `card.bonusChips` or Foil/Bonus enhancement.
 */
export function getCardBaseChips(card: CardInstance): number {
  if (card.enhancement === 'STONE') {
    return 50;
  }
  if (card.rank === 14) {
    return 11;
  }
  if (card.rank >= 11) {
    return 10;
  }
  return card.rank;
}

/**
 * Returns `true` if `card` counts as a face card (`J`, `Q`, `K`, or any card when `pareidolia` is active).
 * Stone cards without Pareidolia have no rank and are not face cards.
 */
export function isFaceCard(card: CardInstance, pareidolia = false): boolean {
  if (pareidolia) {
    return true;
  }
  if (card.enhancement === 'STONE') {
    return false;
  }
  return card.rank === 11 || card.rank === 12 || card.rank === 13;
}

/**
 * Checks whether `card` satisfies `targetSuit` considering `STONE` (no suit),
 * `WILD` (all 4 suits), and `Smeared Joker` (Hearts == Diamonds, Spades == Clubs).
 */
export function cardMatchesSuit(
  card: CardInstance,
  targetSuit: Suit,
  smeared = false
): boolean {
  if (card.enhancement === 'STONE') {
    return false;
  }
  if (card.enhancement === 'WILD') {
    return true;
  }
  if (!smeared) {
    return card.suit === targetSuit;
  }
  const isCardRed = card.suit === 'HEARTS' || card.suit === 'DIAMONDS';
  const isTargetRed = targetSuit === 'HEARTS' || targetSuit === 'DIAMONDS';
  return isCardRed === isTargetRed;
}

/**
 * Computes effective maximum Joker capacity:
 * `state.jokerSlots` (base deck slots, e.g. 5, 6 on Black Deck, 4 on Painted Deck)
 * + `1` if `v_antimatter` voucher is owned
 * + `1` per owned Joker with `edition === 'NEGATIVE'`.
 *
 * Note: Keep `state.jokerSlots` as the deck's base slot count; do not mutate `state.jokerSlots`
 * when acquiring `v_antimatter` or Negative Jokers.
 */
export function getEffectiveMaxJokers(
  state: Pick<RunState, 'jokerSlots' | 'jokers' | 'vouchers'>
): number {
  const antimatterBonus = state.vouchers.includes('v_antimatter') ? 1 : 0;
  let negativeCount = 0;
  for (const j of state.jokers) {
    if (j.edition === 'NEGATIVE') {
      negativeCount += 1;
    }
  }
  return Math.max(0, state.jokerSlots + antimatterBonus + negativeCount);
}

/**
 * Computes effective maximum Consumable capacity:
 * `state.consumableSlots` (base deck slots, e.g. 2, or 1 on Nebula Deck)
 * + `1` if `v_crystal_ball` voucher is owned
 * + `1` per held Consumable with `edition === 'NEGATIVE'` (e.g. from `j_perkeo`).
 *
 * Note: Keep `state.consumableSlots` as the deck's base slot count; do not mutate `state.consumableSlots`
 * when acquiring `v_crystal_ball` or Negative consumables.
 */
export function getEffectiveMaxConsumables(
  state: Pick<RunState, 'consumableSlots' | 'consumables' | 'vouchers'>
): number {
  const crystalBallBonus = state.vouchers.includes('v_crystal_ball') ? 1 : 0;
  let negativeCount = 0;
  for (const c of state.consumables) {
    if (c.edition === 'NEGATIVE') {
      negativeCount += 1;
    }
  }
  return Math.max(0, state.consumableSlots + crystalBallBonus + negativeCount);
}

/**
 * Computes effective hand size for the current round:
 * `state.baseHandSize` (starts at 8, +2 Painted Deck, reduced permanently by Ouija/Ectoplasm)
 * + `v_paint_brush` (+1) + `v_palette` (+1)
 * + passive Joker delta (`+1` per `j_juggler`, `-2` per `j_stuntman`)
 * + `state.roundState.tempHandSizeDelta` (e.g. Juggle Tag `+3`)
 * - `1` during active Boss Blind `the_manacle` (unless boss is disabled or `j_chicot` is active).
 */
export function getEffectiveHandSize(
  state: Pick<
    RunState,
    'baseHandSize' | 'jokers' | 'vouchers' | 'roundState' | 'anteBlinds' | 'currentBlindSlot'
  >
): number {
  const flags = getPassiveJokerFlags(state.jokers, state.roundState.bossDisabled);
  const paintBrushBonus = state.vouchers.includes('v_paint_brush') ? 1 : 0;
  const paletteBonus = state.vouchers.includes('v_palette') ? 1 : 0;

  const isBossActive =
    state.currentBlindSlot === 'BOSS' &&
    !state.roundState.bossDisabled &&
    !flags.chicot;
  const manaclePenalty =
    isBossActive && state.anteBlinds.BOSS?.bossId === 'the_manacle' ? -1 : 0;

  const total =
    state.baseHandSize +
    paintBrushBonus +
    paletteBonus +
    flags.handSizeDelta +
    state.roundState.tempHandSizeDelta +
    manaclePenalty;

  return Math.max(1, total);
}

/**
 * Recomputes `card.debuffed` on an array of playing cards for the current Boss Blind.
 * Respects `bossDisabled`, `j_chicot`, `j_smeared`, `j_pareidolia`, `WILD`/`STONE` cards,
 * `playedThisAnte` (`the_pillar`), and `verdantLeafSatisfied` (`verdant_leaf`).
 */
export function refreshCardDebuffs(
  cards: readonly CardInstance[],
  bossId: BossBlindId | undefined,
  bossDisabled: boolean,
  jokers: readonly JokerInstance[],
  verdantLeafSatisfied = false
): CardInstance[] {
  const flags = getPassiveJokerFlags(jokers, bossDisabled);
  const suppressed = !bossId || bossDisabled || flags.chicot;

  return cards.map((card) => {
    if (suppressed) {
      return card.debuffed ? { ...card, debuffed: false } : card;
    }

    let shouldDebuff = false;
    switch (bossId) {
      case 'the_club':
        shouldDebuff =
          card.enhancement !== 'STONE' &&
          (card.enhancement === 'WILD' || cardMatchesSuit(card, 'CLUBS', flags.smeared));
        break;
      case 'the_goad':
        shouldDebuff =
          card.enhancement !== 'STONE' &&
          (card.enhancement === 'WILD' || cardMatchesSuit(card, 'SPADES', flags.smeared));
        break;
      case 'the_window':
        shouldDebuff =
          card.enhancement !== 'STONE' &&
          (card.enhancement === 'WILD' || cardMatchesSuit(card, 'DIAMONDS', flags.smeared));
        break;
      case 'the_head':
        shouldDebuff =
          card.enhancement !== 'STONE' &&
          (card.enhancement === 'WILD' || cardMatchesSuit(card, 'HEARTS', flags.smeared));
        break;
      case 'the_plant':
        shouldDebuff = isFaceCard(card, flags.pareidolia);
        break;
      case 'the_pillar':
        shouldDebuff = Boolean(card.playedThisAnte);
        break;
      case 'verdant_leaf':
        shouldDebuff = !verdantLeafSatisfied;
        break;
      default:
        shouldDebuff = false;
        break;
    }

    return card.debuffed === shouldDebuff ? card : { ...card, debuffed: shouldDebuff };
  });
}
