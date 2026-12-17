/**
 * Authentic Balatro 12-Poker-Hand Evaluator (`handEvaluator.ts`).
 * Supports all 9 standard hands + 3 secret hands (`FIVE_OF_A_KIND`, `FLUSH_HOUSE`, `FLUSH_FIVE`),
 * `Four Fingers`, `Shortcut`, `Smeared Joker`, `Splash`, `Wild` cards, `Stone` cards, and debuffed cards.
 */

import type {
  CardInstance,
  EvaluatedHand,
  JokerInstance,
  PokerHandId,
  PokerHandLevel,
  Rank,
  Suit,
} from '../types/game';
import { getPassiveJokerFlags } from './rulesHelpers';

export const DEFAULT_HAND_BASE_STATS: Record<
  PokerHandId,
  { baseChips: number; baseMult: number; levelUpChips: number; levelUpMult: number }
> = {
  FLUSH_FIVE: { baseChips: 160, baseMult: 16, levelUpChips: 50, levelUpMult: 3 },
  FLUSH_HOUSE: { baseChips: 140, baseMult: 14, levelUpChips: 40, levelUpMult: 4 },
  FIVE_OF_A_KIND: { baseChips: 120, baseMult: 12, levelUpChips: 35, levelUpMult: 3 },
  STRAIGHT_FLUSH: { baseChips: 100, baseMult: 8, levelUpChips: 40, levelUpMult: 4 },
  FOUR_OF_A_KIND: { baseChips: 60, baseMult: 7, levelUpChips: 30, levelUpMult: 3 },
  FULL_HOUSE: { baseChips: 40, baseMult: 4, levelUpChips: 25, levelUpMult: 2 },
  FLUSH: { baseChips: 35, baseMult: 4, levelUpChips: 15, levelUpMult: 2 },
  STRAIGHT: { baseChips: 30, baseMult: 4, levelUpChips: 30, levelUpMult: 3 },
  THREE_OF_A_KIND: { baseChips: 30, baseMult: 3, levelUpChips: 20, levelUpMult: 2 },
  TWO_PAIR: { baseChips: 20, baseMult: 2, levelUpChips: 20, levelUpMult: 1 },
  PAIR: { baseChips: 10, baseMult: 2, levelUpChips: 15, levelUpMult: 1 },
  HIGH_CARD: { baseChips: 5, baseMult: 1, levelUpChips: 10, levelUpMult: 1 },
};

const ALL_SUITS: readonly Suit[] = ['SPADES', 'HEARTS', 'CLUBS', 'DIAMONDS'];

/**
 * Suit matching specifically for hand formation:
 * - Stone cards have no suit.
 * - Debuffed cards retain their printed `card.suit`, but a debuffed `WILD` card loses its Wild ability.
 * - Active (non-debuffed) `WILD` cards match every suit.
 * - `smeared` merges Hearts/Diamonds and Spades/Clubs.
 */
function cardMatchesSuitForHand(card: CardInstance, targetSuit: Suit, smeared: boolean): boolean {
  if (card.enhancement === 'STONE') {
    return false;
  }
  if (card.enhancement === 'WILD' && !card.debuffed) {
    return true;
  }
  if (!smeared) {
    return card.suit === targetSuit;
  }
  const cardRed = card.suit === 'HEARTS' || card.suit === 'DIAMONDS';
  const targetRed = targetSuit === 'HEARTS' || targetSuit === 'DIAMONDS';
  return cardRed === targetRed;
}

/**
 * Finds the best Flush subset among non-Stone cards (`>= 5`, or `>= 4` with `Four Fingers`).
 */
function findBestFlush(
  rankSuitCards: readonly CardInstance[],
  minLen: number,
  smeared: boolean
): CardInstance[] | null {
  if (rankSuitCards.length < minLen) return null;

  let best: CardInstance[] | null = null;
  let bestRankSum = -1;

  for (const suit of ALL_SUITS) {
    const matching = rankSuitCards.filter((c) => cardMatchesSuitForHand(c, suit, smeared));
    if (matching.length >= minLen) {
      const rankSum = matching.reduce((acc, c) => acc + c.rank, 0);
      if (
        best === null ||
        matching.length > best.length ||
        (matching.length === best.length && rankSum > bestRankSum)
      ) {
        best = matching;
        bestRankSum = rankSum;
      }
    }
  }

  return best;
}

/**
 * Finds the best Straight subset among non-Stone cards (`>= 5`, or `>= 4` with `Four Fingers`),
 * allowing rank gaps of `2` (1 skipped rank) when `Shortcut` is active.
 * Ace (`rank === 14`) may act as low (`1`) or high (`14`), without wrap-around (`K-A-2` is invalid).
 */
function findBestStraight(
  rankSuitCards: readonly CardInstance[],
  minLen: number,
  shortcut: boolean
): CardInstance[] | null {
  if (rankSuitCards.length < minLen) return null;

  // Map virtual rank values 1..14 -> cards with that rank (1 and 14 both map to Aces)
  const byValue = new Map<number, CardInstance[]>();
  for (const c of rankSuitCards) {
    const list = byValue.get(c.rank) ?? [];
    list.push(c);
    byValue.set(c.rank, list);
    if (c.rank === 14) {
      const lowAceList = byValue.get(1) ?? [];
      lowAceList.push(c);
      byValue.set(1, lowAceList);
    }
  }

  const presentValues: number[] = [];
  for (let v = 1; v <= 14; v++) {
    if ((byValue.get(v)?.length ?? 0) > 0) {
      presentValues.push(v);
    }
  }

  if (presentValues.length < minLen) return null;

  const maxDiff = shortcut ? 2 : 1;

  // Find all valid strictly increasing chains of present rank values with step <= maxDiff.
  // Because playedCards <= 5, presentValues has at most 6 entries (5 ranks + low Ace),
  // so DFS over chains is tiny (< 32 paths) and exact even for overlapping Shortcut gaps.
  let bestChain: number[] | null = null;

  function dfs(index: number, chain: number[]): void {
    // Check if current chain is valid (guard against using the same single Ace as both 1 and 14)
    if (chain.length >= minLen) {
      const usesBothAceEnds = chain[0] === 1 && chain[chain.length - 1] === 14;
      const aceCount = byValue.get(14)?.length ?? 0;
      if (!usesBothAceEnds || aceCount >= 2) {
        if (
          bestChain === null ||
          chain.length > bestChain.length ||
          (chain.length === bestChain.length &&
            chain[chain.length - 1] > bestChain[bestChain.length - 1])
        ) {
          bestChain = [...chain];
        }
      }
    }

    const lastVal = chain[chain.length - 1];
    for (let nextIdx = index + 1; nextIdx < presentValues.length; nextIdx++) {
      const nextVal = presentValues[nextIdx];
      const diff = nextVal - lastVal;
      if (diff >= 1 && diff <= maxDiff) {
        chain.push(nextVal);
        dfs(nextIdx, chain);
        chain.pop();
      } else if (diff > maxDiff) {
        break;
      }
    }
  }

  for (let i = 0; i < presentValues.length; i++) {
    dfs(i, [presentValues[i]]);
  }

  if (!bestChain) return null;

  const chosenIds = new Set<string>();
  const result: CardInstance[] = [];
  const winningChain: number[] = bestChain;
  for (const v of winningChain) {
    const cardsAtRank = byValue.get(v) ?? [];
    for (const card of cardsAtRank) {
      if (!chosenIds.has(card.id)) {
        chosenIds.add(card.id);
        result.push(card);
      }
    }
  }

  return result;
}

/**
 * Evaluates 1..5 played cards into the highest-priority Balatro `EvaluatedHand`,
 * computing `containedHands`, left-to-right `scoringCards`, and `unscoredCards`.
 */
export function evaluatePokerHand(
  playedCards: readonly CardInstance[],
  handLevels: Record<PokerHandId, PokerHandLevel>,
  jokers: readonly JokerInstance[]
): EvaluatedHand {
  const flags = getPassiveJokerFlags(jokers);

  if (playedCards.length === 0) {
    const fallbackLevel = handLevels.HIGH_CARD;
    return {
      handId: 'HIGH_CARD',
      containedHands: [],
      scoringCardIds: [],
      scoringCards: [],
      unscoredCards: [],
      baseChips: fallbackLevel?.chips ?? DEFAULT_HAND_BASE_STATS.HIGH_CARD.baseChips,
      baseMult: fallbackLevel?.mult ?? DEFAULT_HAND_BASE_STATS.HIGH_CARD.baseMult,
      level: fallbackLevel?.level ?? 1,
    };
  }

  const rankSuitCards: CardInstance[] = [];
  const stoneCards: CardInstance[] = [];

  for (const card of playedCards) {
    if (card.enhancement === 'STONE') {
      stoneCards.push(card);
    } else {
      rankSuitCards.push(card);
    }
  }

  // Group non-Stone cards by rank
  const rankMap = new Map<Rank, CardInstance[]>();
  for (const card of rankSuitCards) {
    const group = rankMap.get(card.rank) ?? [];
    group.push(card);
    rankMap.set(card.rank, group);
  }

  // Sort groups by count descending, then rank descending
  const groups = Array.from(rankMap.entries())
    .map(([rank, cards]) => ({ rank, cards }))
    .sort((a, b) => b.cards.length - a.cards.length || b.rank - a.rank);

  const fiveGroup = groups.find((g) => g.cards.length >= 5);
  const fourGroup = groups.find((g) => g.cards.length >= 4);
  const threeGroups = groups.filter((g) => g.cards.length >= 3);
  const pairGroups = groups.filter((g) => g.cards.length >= 2);

  const minLen = flags.fourFingers ? 4 : 5;
  const flushCards = findBestFlush(rankSuitCards, minLen, flags.smeared);
  const straightCards = findBestStraight(rankSuitCards, minLen, flags.shortcut);

  const hasFive = Boolean(fiveGroup);
  const hasFour = Boolean(fourGroup);
  const hasThree = threeGroups.length >= 1;
  const hasTwoPair = pairGroups.length >= 2;
  const hasPair = pairGroups.length >= 1;
  const hasFullHouse = threeGroups.length >= 1 && pairGroups.length >= 2;
  const hasFlush = flushCards !== null;
  const hasStraight = straightCards !== null;

  const fullHouseCards: CardInstance[] | null = hasFullHouse
    ? [
        ...threeGroups[0].cards.slice(0, 3),
        ...(pairGroups.find((g) => g.rank !== threeGroups[0].rank)?.cards.slice(0, 2) ?? []),
      ]
    : null;

  // Build containedHands in priority order
  const containedHands: PokerHandId[] = [];
  if (hasFive && hasFlush) containedHands.push('FLUSH_FIVE');
  if (hasFullHouse && hasFlush) containedHands.push('FLUSH_HOUSE');
  if (hasFive) containedHands.push('FIVE_OF_A_KIND');
  if (hasStraight && hasFlush) containedHands.push('STRAIGHT_FLUSH');
  if (hasFour) containedHands.push('FOUR_OF_A_KIND');
  if (hasFullHouse) containedHands.push('FULL_HOUSE');
  if (hasFlush) containedHands.push('FLUSH');
  if (hasStraight) containedHands.push('STRAIGHT');
  if (hasThree) containedHands.push('THREE_OF_A_KIND');
  if (hasTwoPair) containedHands.push('TWO_PAIR');
  if (hasPair) containedHands.push('PAIR');
  containedHands.push('HIGH_CARD');

  const handId: PokerHandId = containedHands[0];

  // Determine core scoring cards for the winning hand before Splash / Stone additions
  let coreScoring: CardInstance[] = [];
  switch (handId) {
    case 'FLUSH_FIVE':
      coreScoring = [...(fiveGroup?.cards.slice(0, 5) ?? []), ...(flushCards ?? [])];
      break;
    case 'FLUSH_HOUSE':
      coreScoring = [...(fullHouseCards ?? []), ...(flushCards ?? [])];
      break;
    case 'FIVE_OF_A_KIND':
      coreScoring = fiveGroup?.cards.slice(0, 5) ?? [];
      break;
    case 'STRAIGHT_FLUSH':
      // Union of straight cards and flush cards (critical for Four Fingers 5-card Straight Flushes)
      coreScoring = [...(straightCards ?? []), ...(flushCards ?? [])];
      break;
    case 'FOUR_OF_A_KIND':
      coreScoring = fourGroup?.cards.slice(0, 4) ?? [];
      break;
    case 'FULL_HOUSE':
      coreScoring = fullHouseCards ?? [];
      break;
    case 'FLUSH':
      coreScoring = flushCards ?? [];
      break;
    case 'STRAIGHT':
      coreScoring = straightCards ?? [];
      break;
    case 'THREE_OF_A_KIND':
      coreScoring = threeGroups[0]?.cards.slice(0, 3) ?? [];
      break;
    case 'TWO_PAIR':
      coreScoring = [
        ...(pairGroups[0]?.cards.slice(0, 2) ?? []),
        ...(pairGroups[1]?.cards.slice(0, 2) ?? []),
      ];
      break;
    case 'PAIR':
      coreScoring = pairGroups[0]?.cards.slice(0, 2) ?? [];
      break;
    case 'HIGH_CARD': {
      if (rankSuitCards.length > 0) {
        let highest = rankSuitCards[0];
        for (let i = 1; i < rankSuitCards.length; i++) {
          if (rankSuitCards[i].rank > highest.rank) {
            highest = rankSuitCards[i];
          }
        }
        coreScoring = [highest];
      } else {
        coreScoring = [];
      }
      break;
    }
  }

  const scoringIdSet = new Set<string>();
  if (flags.splash) {
    for (const c of playedCards) {
      scoringIdSet.add(c.id);
    }
  } else {
    for (const c of coreScoring) {
      scoringIdSet.add(c.id);
    }
    // Stone cards always count as scoring cards when played
    for (const stone of stoneCards) {
      scoringIdSet.add(stone.id);
    }
  }

  const scoringCards: CardInstance[] = [];
  const unscoredCards: CardInstance[] = [];
  for (const card of playedCards) {
    if (scoringIdSet.has(card.id)) {
      scoringCards.push(card);
    } else {
      unscoredCards.push(card);
    }
  }

  const levelInfo = handLevels[handId];
  const defaults = DEFAULT_HAND_BASE_STATS[handId];
  const level = levelInfo?.level ?? 1;
  const baseChips =
    levelInfo?.chips ?? defaults.baseChips + (level - 1) * defaults.levelUpChips;
  const baseMult =
    levelInfo?.mult ?? defaults.baseMult + (level - 1) * defaults.levelUpMult;

  return {
    handId,
    containedHands,
    scoringCardIds: scoringCards.map((c) => c.id),
    scoringCards,
    unscoredCards,
    baseChips,
    baseMult,
    level,
  };
}

/**
 * Live hand preview while the player selects 1..5 cards in hand.
 * Returns `null` when 0 cards are selected.
 */
export function previewSelectedHand(
  selectedCards: readonly CardInstance[],
  handLevels: Record<PokerHandId, PokerHandLevel>,
  jokers: readonly JokerInstance[]
): EvaluatedHand | null {
  if (selectedCards.length === 0) {
    return null;
  }
  return evaluatePokerHand(selectedCards, handLevels, jokers);
}
