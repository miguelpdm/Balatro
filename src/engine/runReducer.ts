import {
  BIG_BLIND_DEF,
  BOSS_BLINDS_BY_ID,
  DECKS_BY_ID,
  POKER_HANDS,
  SKIP_TAGS,
  SMALL_BLIND_DEF,
  STAKES_BY_ID,
  TAROTS,
  VOUCHERS_BY_ID,
  getBlindBaseChips,
} from '../data';
import type {
  AnteBlindState,
  BlindSlot,
  CardInstance,
  DeckId,
  GameAction,
  HandSortMode,
  JokerInstance,
  PokerHandId,
  PokerHandLevel,
  Rank,
  RunState,
  SkipTagId,
  StakeId,
  Suit,
} from '../types/game';
import {
  applyConsumableEffect,
  canUseConsumable,
  createConsumableInstance,
  getDiscountFactor,
  getOopsAll6sCount,
  levelUpPokerHand,
  makeUid,
  notifyCardsAddedToDeck,
  notifyCardsDestroyed,
  round2,
} from './consumableEffects';
import { evaluatePokerHand } from './handEvaluator';
import { hashSeed, pickRandom, rollChance, shuffleCards } from './rng';
import {
  cardMatchesSuit,
  getEffectiveHandSize,
  getEffectiveMaxConsumables,
  getEffectiveMaxJokers,
  isFaceCard,
  refreshCardDebuffs,
} from './rulesHelpers';
import { scorePlayedHand } from './scoringEngine';
import {
  PACK_TAG_TO_PACK_ID,
  calculateAndApplyCashOut,
  generateShopState,
  openBoosterPack,
  rerollCurrentAnteBoss,
  rerollShopState,
  resolveSkipTag,
  rollBossBlindForAnte,
  rollNextAnteVoucher,
} from './shopAndPacks';
import { clearActiveRun, markDiscovered, recordRunOutcome } from './storage';

const ALL_SUITS: readonly Suit[] = ['SPADES', 'HEARTS', 'CLUBS', 'DIAMONDS'];
const ALL_RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const SUIT_SORT_ORDER: Record<Suit, number> = {
  SPADES: 0,
  HEARTS: 1,
  CLUBS: 2,
  DIAMONDS: 3,
};

function generateSeedString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seed = '';
  let n = Date.now() ^ Math.floor(Math.random() * 0xffffffff);
  for (let i = 0; i < 8; i++) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    seed += chars[n % chars.length];
  }
  return seed;
}

function createInitialHandLevels(): Record<PokerHandId, PokerHandLevel> {
  const levels = {} as Record<PokerHandId, PokerHandLevel>;
  for (const def of POKER_HANDS) {
    levels[def.id] = {
      handId: def.id,
      level: 1,
      chips: def.baseChips,
      mult: def.baseMult,
      playedCount: 0,
      unlocked: !def.isSecret,
    };
  }
  return levels;
}

function buildStartingDeck(deckId: DeckId, rngState: number): { deck: CardInstance[]; rngState: number } {
  const deckDef = DECKS_BY_ID[deckId];
  let rng = rngState;
  const cards: CardInstance[] = [];

  if (deckDef.modifiers.randomizeDeck) {
    // Erratic Deck: 52 cards with randomized ranks and suits
    for (let i = 0; i < 52; i++) {
      const rPick = pickRandom(rng, ALL_RANKS);
      rng = rPick.rngState;
      const sPick = pickRandom(rng, ALL_SUITS);
      rng = sPick.rngState;
      const uid = makeUid(rng, 'c');
      rng = uid.rngState;
      cards.push({
        id: uid.id,
        suit: sPick.item,
        rank: rPick.item,
        enhancement: 'NONE',
        edition: 'NONE',
        seal: 'NONE',
        bonusChips: 0,
        debuffed: false,
        faceDown: false,
      });
    }
    return { deck: cards, rngState: rng };
  }

  const suitsToBuild: Suit[] = deckDef.modifiers.checkeredSuits
    ? ['SPADES', 'HEARTS', 'SPADES', 'HEARTS']
    : [...ALL_SUITS];

  const ranksToBuild: Rank[] = deckDef.modifiers.noFaceCards
    ? [2, 3, 4, 5, 6, 7, 8, 9, 10, 14]
    : [...ALL_RANKS];

  let idx = 0;
  for (const suit of suitsToBuild) {
    for (const rank of ranksToBuild) {
      idx += 1;
      cards.push({
        id: `base_${idx}_${suit}_${rank}`,
        suit,
        rank,
        enhancement: 'NONE',
        edition: 'NONE',
        seal: 'NONE',
        bonusChips: 0,
        debuffed: false,
        faceDown: false,
      });
    }
  }

  return { deck: cards, rngState: rng };
}

function pickSkipTagForAnte(ante: number, rngState: number, excludeId?: SkipTagId): { tagId: SkipTagId; rngState: number } {
  let pool = SKIP_TAGS.filter((t) => (t.minAnte ?? 1) <= ante && t.id !== excludeId);
  if (pool.length === 0) pool = [...SKIP_TAGS];
  const picked = pickRandom(rngState, pool);
  return { tagId: picked.item.id, rngState: picked.rngState };
}

function buildAnteBlinds(
  ante: number,
  deckId: DeckId,
  stakeId: StakeId,
  bossesSeen: readonly RunState['bossesSeen'][number][],
  rngState: number
): {
  anteBlinds: Record<BlindSlot, AnteBlindState>;
  bossesSeen: RunState['bossesSeen'];
  rngState: number;
} {
  let rng = rngState;
  const stake = STAKES_BY_ID[stakeId];
  const deck = DECKS_BY_ID[deckId];
  const baseChips = getBlindBaseChips(ante, stake.scalingTier);
  const deckMult = deck.modifiers.blindSizeMultiplier ?? 1;

  const smallTag = pickSkipTagForAnte(ante, rng);
  rng = smallTag.rngState;
  const bigTag = pickSkipTagForAnte(ante, rng, smallTag.tagId);
  rng = bigTag.rngState;

  const bossRoll = rollBossBlindForAnte(ante, bossesSeen, rng);
  rng = bossRoll.rngState;
  const bossDef = BOSS_BLINDS_BY_ID[bossRoll.bossId];

  const anteBlinds: Record<BlindSlot, AnteBlindState> = {
    SMALL: {
      slot: 'SMALL',
      blindDefId: SMALL_BLIND_DEF.id,
      targetChips: Math.floor(baseChips * SMALL_BLIND_DEF.scoreMultiplier * deckMult),
      rewardMoney: stake.smallBlindNoReward ? 0 : SMALL_BLIND_DEF.rewardMoney,
      skipTagId: smallTag.tagId,
      status: 'CURRENT',
    },
    BIG: {
      slot: 'BIG',
      blindDefId: BIG_BLIND_DEF.id,
      targetChips: Math.floor(baseChips * BIG_BLIND_DEF.scoreMultiplier * deckMult),
      rewardMoney: BIG_BLIND_DEF.rewardMoney,
      skipTagId: bigTag.tagId,
      status: 'UPCOMING',
    },
    BOSS: {
      slot: 'BOSS',
      blindDefId: bossDef.id,
      bossId: bossRoll.bossId,
      targetChips: Math.floor(baseChips * bossDef.scoreMultiplier * deckMult),
      rewardMoney: bossDef.rewardMoney,
      status: 'UPCOMING',
    },
  };

  return {
    anteBlinds,
    bossesSeen: bossRoll.bossesSeen,
    rngState: rng,
  };
}

function sortCards(cards: readonly CardInstance[], mode: HandSortMode): CardInstance[] {
  return [...cards].sort((a, b) => {
    if (mode === 'SUIT') {
      const suitDiff = SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
      if (suitDiff !== 0) return suitDiff;
      return b.rank - a.rank;
    }
    const rankDiff = b.rank - a.rank;
    if (rankDiff !== 0) return rankDiff;
    return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
  });
}

function moveArrayItem<T>(arr: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || fromIndex >= arr.length || toIndex < 0 || toIndex >= arr.length || fromIndex === toIndex) {
    return [...arr];
  }
  const copy = [...arr];
  const [item] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, item);
  return copy;
}

function resolveCopyTargetDefId(jokers: readonly JokerInstance[], startIdx: number): string | null {
  const visited = new Set<number>();
  let idx = startIdx;
  while (idx >= 0 && idx < jokers.length && !visited.has(idx)) {
    visited.add(idx);
    const j = jokers[idx];
    if (j.debuffed) return null;
    if (j.defId === 'j_blueprint') {
      idx = idx + 1;
    } else if (j.defId === 'j_brainstorm') {
      idx = 0;
    } else {
      return j.defId;
    }
  }
  return null;
}

function countCopiedTrigger(jokers: readonly JokerInstance[], targetDefId: string): number {
  let count = 0;
  for (let i = 0; i < jokers.length; i++) {
    if (jokers[i].debuffed) continue;
    const resolved = resolveCopyTargetDefId(jokers, i);
    if (resolved === targetDefId) count += 1;
  }
  return count;
}

function computeMinMoneyAllowed(jokers: readonly JokerInstance[]): number {
  return jokers.some((j) => !j.debuffed && j.defId === 'j_credit_card') ? -20 : 0;
}

function applyVoucherSideEffects(state: RunState, voucherId: string): RunState {
  let next: RunState = {
    ...state,
    vouchers: [...state.vouchers, voucherId],
  };

  if (voucherId === 'v_hieroglyph') {
    next = {
      ...next,
      ante: Math.max(1, next.ante - 1),
      baseHandsPerRound: Math.max(1, next.baseHandsPerRound - 1),
    };
  } else if (voucherId === 'v_petroglyph') {
    next = {
      ...next,
      ante: Math.max(1, next.ante - 1),
      baseDiscardsPerRound: Math.max(0, next.baseDiscardsPerRound - 1),
    };
  } else if ((voucherId === 'v_clearance_sale' || voucherId === 'v_liquidation') && next.shop) {
    const newDiscount = getDiscountFactor(next.vouchers);
    const prevDiscount = getDiscountFactor(state.vouchers);
    const ratio = newDiscount / prevDiscount;
    next = {
      ...next,
      shop: {
        ...next.shop,
        cardOffers: next.shop.cardOffers.map((o) =>
          o.sold || o.isFreeFromTag ? o : { ...o, cost: Math.max(1, Math.floor(o.cost * ratio)) }
        ),
        packOffers: next.shop.packOffers.map((p) =>
          p.opened ? p : { ...p, cost: Math.max(1, Math.floor(p.cost * ratio)) }
        ),
      },
    };
  } else if ((voucherId === 'v_reroll_surplus' || voucherId === 'v_reroll_glut') && next.shop) {
    next = {
      ...next,
      shop: {
        ...next.shop,
        rerollCost: Math.max(1, next.shop.rerollCost - 2),
      },
    };
  }

  return next;
}

function advanceToNextAnte(state: RunState): RunState {
  const nextAnte = state.ante + 1;
  const cleanedDeck = state.fullDeck.map((c) => ({
    ...c,
    debuffed: false,
    faceDown: false,
    playedThisAnte: false,
  }));
  const built = buildAnteBlinds(nextAnte, state.deckId, state.stakeId, state.bossesSeen, state.rngState);
  const nextVoucher = rollNextAnteVoucher(state.vouchers, built.rngState);

  return {
    ...state,
    rngState: nextVoucher.rngState,
    ante: nextAnte,
    fullDeck: cleanedDeck,
    bossesSeen: built.bossesSeen,
    bossRerolledThisAnte: false,
    currentAnteVoucherId: nextVoucher.voucherId,
    anteBlinds: built.anteBlinds,
    currentBlindSlot: 'SMALL',
    stats: {
      ...state.stats,
      highestAnteReached: Math.max(state.stats.highestAnteReached, nextAnte),
    },
  };
}

function closePackAndContinue(state: RunState): RunState {
  const returnPhase = state.openPack?.returnPhase ?? 'SHOP';
  const base: RunState = {
    ...state,
    openPack: null,
    phase: returnPhase,
  };

  // If returning to BLIND_SELECT and there are additional queued immediate pack tags (from Double Tag), open the next one!
  if (returnPhase === 'BLIND_SELECT') {
    const nextPackTagIdx = base.tags.findIndex((t) => Boolean(PACK_TAG_TO_PACK_ID[t.tagId]));
    if (nextPackTagIdx >= 0) {
      const nextTag = base.tags[nextPackTagIdx];
      const remainingTags = base.tags.filter((_, i) => i !== nextPackTagIdx);
      return openBoosterPack(
        { ...base, tags: remainingTags },
        PACK_TAG_TO_PACK_ID[nextTag.tagId],
        'BLIND_SELECT'
      );
    }
  }

  return base;
}

export function startNewRun(deckId: DeckId, stakeId: StakeId, seed?: string): RunState {
  const finalSeed = (seed?.trim() || generateSeedString()).toUpperCase();
  let rng = hashSeed(finalSeed);
  const deckDef = DECKS_BY_ID[deckId];
  const stakeDef = STAKES_BY_ID[stakeId];

  const builtDeck = buildStartingDeck(deckId, rng);
  rng = builtDeck.rngState;

  const startingVouchers = [...(deckDef.modifiers.startingVouchers ?? [])];
  const startingConsumables = [];
  const discountFactor = getDiscountFactor(startingVouchers);
  for (const item of deckDef.modifiers.startingConsumables ?? []) {
    const created = createConsumableInstance(item.defId, item.type, rng, { discountFactor });
    rng = created.rngState;
    startingConsumables.push(created.consumable);
  }

  const ante1 = buildAnteBlinds(1, deckId, stakeId, [], rng);
  rng = ante1.rngState;

  const voucher1 = rollNextAnteVoucher(startingVouchers, rng);
  rng = voucher1.rngState;

  const ancientPick = pickRandom(rng, ALL_SUITS);
  rng = ancientPick.rngState;
  const castlePick = pickRandom(rng, ALL_SUITS);
  rng = castlePick.rngState;

  markDiscovered([deckId, stakeId, ...startingVouchers, ...startingConsumables.map((c) => c.defId)]);

  return {
    seed: finalSeed,
    rngState: rng,
    phase: 'BLIND_SELECT',
    deckId,
    stakeId,
    ante: 1,
    round: 0,
    isEndless: false,
    hasWonAnte8: false,
    money: 4 + (deckDef.modifiers.startingMoneyDelta ?? 0),
    minMoneyAllowed: 0,
    baseHandsPerRound: Math.max(1, 4 + (deckDef.modifiers.handsDelta ?? 0)),
    baseDiscardsPerRound: Math.max(0, 3 + (deckDef.modifiers.discardsDelta ?? 0) + stakeDef.discardsDelta),
    baseHandSize: Math.max(1, 8 + (deckDef.modifiers.handSizeDelta ?? 0)),
    jokerSlots: Math.max(1, 5 + (deckDef.modifiers.jokerSlotsDelta ?? 0)),
    consumableSlots: Math.max(0, 2 + (deckDef.modifiers.consumableSlotsDelta ?? 0)),
    fullDeck: builtDeck.deck,
    drawPile: [],
    hand: [],
    discardPile: [],
    playedCards: [],
    selectedCardIds: [],
    jokers: [],
    consumables: startingConsumables,
    vouchers: startingVouchers,
    tags: [],
    handLevels: createInitialHandLevels(),
    lastUsedTarotOrPlanetId: null,
    grosMichelExtinct: false,
    bossesSeen: ante1.bossesSeen,
    bossRerolledThisAnte: false,
    currentAnteVoucherId: voucher1.voucherId,
    anteBlinds: ante1.anteBlinds,
    currentBlindSlot: 'SMALL',
    roundState: {
      roundScore: 0,
      targetChips: ante1.anteBlinds.SMALL.targetChips,
      handsRemaining: Math.max(1, 4 + (deckDef.modifiers.handsDelta ?? 0)),
      discardsRemaining: Math.max(0, 3 + (deckDef.modifiers.discardsDelta ?? 0) + stakeDef.discardsDelta),
      handsPlayedThisRound: 0,
      discardsUsedThisRound: 0,
      handTypesPlayedThisRound: [],
      lockedHandTypeThisRound: null,
      lastPlayedHandId: null,
      forcedSelectedCardId: null,
      crimsonHeartDisabledJokerId: null,
      bossDisabled: false,
      ancientJokerSuit: ancientPick.item,
      castleSuit: castlePick.item,
      idolTarget: { rank: 14, suit: 'SPADES' },
      mailInRebateRank: 14,
      tempHandSizeDelta: 0,
    },
    lastScoreBreakdown: null,
    cashOutSummary: null,
    shop: null,
    openPack: null,
    stats: {
      bestHandScore: 0,
      bestHandName: '',
      handsPlayedTotal: 0,
      cardsPlayedTotal: 0,
      cardsDiscardedTotal: 0,
      cardsPurchasedTotal: 0,
      timesRerolledTotal: 0,
      blindsSkippedTotal: 0,
      highestAnteReached: 1,
      tarotsUsedCount: 0,
      uniquePlanetsUsed: [],
      spectralsUsedCount: 0,
    },
    handSortMode: 'RANK',
    statusBanner: null,
  };
}

export function createInitialMenuState(): RunState {
  const base = startNewRun('red', 'white', 'MENU0001');
  return {
    ...base,
    phase: 'MENU',
  };
}

export function gameReducer(state: RunState, action: GameAction): RunState {
  switch (action.type) {
    case 'GO_TO_MENU':
      return {
        ...state,
        phase: 'MENU',
        statusBanner: null,
      };

    case 'OPEN_COLLECTION':
      return {
        ...state,
        previousPhase: action.returnPhase ?? (state.phase === 'COLLECTION' ? state.previousPhase ?? 'MENU' : state.phase),
        phase: 'COLLECTION',
      };

    case 'CLOSE_COLLECTION':
      return {
        ...state,
        phase: state.previousPhase ?? 'MENU',
      };

    case 'DISMISS_BANNER':
      return {
        ...state,
        statusBanner: null,
      };

    case 'LOAD_SAVED_RUN':
      return action.state;

    case 'START_RUN':
      return startNewRun(action.deckId, action.stakeId, action.seed);

    case 'SELECT_BLIND': {
      if (state.phase !== 'BLIND_SELECT') return state;
      const slot = action.slot;
      if (slot !== state.currentBlindSlot) return state;

      let rng = state.rngState;
      const blind = state.anteBlinds[slot];
      const isBoss = slot === 'BOSS';
      const bossId = isBoss ? blind.bossId : undefined;
      const chicotActive = state.jokers.some((j) => !j.debuffed && j.defId === 'j_chicot');
      const bossDisabled = !isBoss || chicotActive;

      // Calculate target chips (Chicot reduces Wall 4x / Violet Vessel 6x back to 2x!)
      let targetChips = blind.targetChips;
      if (isBoss && chicotActive && bossId) {
        const bossDef = BOSS_BLINDS_BY_ID[bossId];
        if (bossDef && bossDef.scoreMultiplier > 2) {
          const stake = STAKES_BY_ID[state.stakeId];
          const deck = DECKS_BY_ID[state.deckId];
          const base = getBlindBaseChips(state.ante, stake.scalingTier);
          targetChips = Math.floor(base * 2 * (deck.modifiers.blindSizeMultiplier ?? 1));
        }
      }

      // Compute starting hands & discards
      let handsRemaining =
        state.baseHandsPerRound +
        (state.vouchers.includes('v_grabber') ? 1 : 0) +
        (state.vouchers.includes('v_nacho_tong') ? 1 : 0);

      const drunkardCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'j_drunkard').length;
      let discardsRemaining =
        state.baseDiscardsPerRound +
        (state.vouchers.includes('v_wasteful') ? 1 : 0) +
        (state.vouchers.includes('v_recyclomancy') ? 1 : 0) +
        drunkardCount;

      if (isBoss && !bossDisabled) {
        if (bossId === 'the_needle') handsRemaining = 1;
        if (bossId === 'the_water') discardsRemaining = 0;
      }

      // Consume Juggle Tags (+3 hand size for this round)
      const juggleTags = state.tags.filter((t) => t.tagId === 'tag_juggle').length;
      const nextTags = juggleTags > 0 ? state.tags.filter((t) => t.tagId !== 'tag_juggle') : state.tags;
      const tempHandSizeDelta = juggleTags * 3;

      // Process ON_BLIND_SELECT Jokers: Burglar & Madness
      let nextJokers = [...state.jokers];
      const burglarTriggers = countCopiedTrigger(nextJokers, 'j_burglar');
      if (burglarTriggers > 0) {
        handsRemaining += 3 * burglarTriggers;
        discardsRemaining = 0;
      }

      if (!isBoss) {
        // Madness gains +0.5 XMult on Small/Big Blind and destroys 1 random other non-Eternal Joker
        const madnessIds = nextJokers.filter((j) => !j.debuffed && j.defId === 'j_madness').map((j) => j.instanceId);
        for (const mId of madnessIds) {
          nextJokers = nextJokers.map((j) =>
            j.instanceId === mId ? { ...j, xMultBonus: round2(j.xMultBonus + 0.5) } : j
          );
          const destroyable = nextJokers.filter((j) => j.instanceId !== mId && !j.eternal);
          if (destroyable.length > 0) {
            const victim = pickRandom(rng, destroyable);
            rng = victim.rngState;
            nextJokers = nextJokers.filter((j) => j.instanceId !== victim.item.instanceId);
          }
        }
      }

      // Boss Blind Joker disruptions: Amber Acorn & Crimson Heart
      let crimsonHeartDisabledJokerId: string | null = null;
      if (isBoss && !bossDisabled) {
        if (bossId === 'amber_acorn' && nextJokers.length > 0) {
          const shuffledJokers = shuffleCards(rng, nextJokers);
          rng = shuffledJokers.rngState;
          nextJokers = shuffledJokers.items.map((j) => ({ ...j, faceDown: true }));
        }
        if (bossId === 'crimson_heart' && nextJokers.length > 0) {
          const picked = pickRandom(rng, nextJokers);
          rng = picked.rngState;
          crimsonHeartDisabledJokerId = picked.item.instanceId;
          nextJokers = nextJokers.map((j) =>
            j.instanceId === crimsonHeartDisabledJokerId ? { ...j, debuffed: true } : j
          );
        }
      }

      // Build roundState draft so getEffectiveHandSize works with tempHandSizeDelta & boss
      const draftRoundState = {
        ...state.roundState,
        roundScore: 0,
        targetChips,
        handsRemaining: Math.max(1, handsRemaining),
        discardsRemaining: Math.max(0, discardsRemaining),
        handsPlayedThisRound: 0,
        discardsUsedThisRound: 0,
        handTypesPlayedThisRound: [] as PokerHandId[],
        lockedHandTypeThisRound: null,
        lastPlayedHandId: null,
        forcedSelectedCardId: null as string | null,
        crimsonHeartDisabledJokerId,
        bossDisabled,
        tempHandSizeDelta,
      };

      const handSize = getEffectiveHandSize({
        baseHandSize: state.baseHandSize,
        jokers: nextJokers,
        vouchers: state.vouchers,
        roundState: draftRoundState,
        anteBlinds: state.anteBlinds,
        currentBlindSlot: slot,
      });

      // Shuffle fullDeck and deal opening hand
      const resetDeck = state.fullDeck.map((c) => ({ ...c, debuffed: false, faceDown: false }));
      const shuffled = shuffleCards(rng, resetDeck);
      rng = shuffled.rngState;

      const drawCount = Math.min(handSize, shuffled.items.length);
      let openingHand = shuffled.items.slice(0, drawCount);
      const drawPile = shuffled.items.slice(drawCount);

      const oopsCount = getOopsAll6sCount(nextJokers);
      if (isBoss && !bossDisabled) {
        if (bossId === 'the_house') {
          openingHand = openingHand.map((c) => ({ ...c, faceDown: true }));
        } else if (bossId === 'the_wheel') {
          openingHand = openingHand.map((c) => {
            const roll = rollChance(rng, 1, 7, oopsCount);
            rng = roll.rngState;
            return roll.hit ? { ...c, faceDown: true } : c;
          });
        }
      }

      openingHand = refreshCardDebuffs(openingHand, bossId, bossDisabled, nextJokers, bossDisabled);
      openingHand = sortCards(openingHand, state.handSortMode);

      let selectedCardIds: string[] = [];
      let forcedSelectedCardId: string | null = null;
      if (isBoss && !bossDisabled && bossId === 'cerulean_bell' && openingHand.length > 0) {
        const picked = pickRandom(rng, openingHand);
        rng = picked.rngState;
        forcedSelectedCardId = picked.item.id;
        selectedCardIds = [forcedSelectedCardId];
      }

      return {
        ...state,
        rngState: rng,
        phase: 'PLAYING',
        round: state.round + 1,
        jokers: nextJokers,
        minMoneyAllowed: computeMinMoneyAllowed(nextJokers),
        tags: nextTags,
        drawPile,
        hand: openingHand,
        discardPile: [],
        playedCards: [],
        selectedCardIds,
        lastScoreBreakdown: null,
        cashOutSummary: null,
        roundState: {
          ...draftRoundState,
          forcedSelectedCardId,
        },
        statusBanner: null,
      };
    }

    case 'SKIP_BLIND': {
      if (state.phase !== 'BLIND_SELECT') return state;
      const slot = action.slot;
      if (slot !== state.currentBlindSlot) return state;
      const blind = state.anteBlinds[slot];
      const nextSlot: BlindSlot = slot === 'SMALL' ? 'BIG' : 'BOSS';

      const updatedBlinds = {
        ...state.anteBlinds,
        [slot]: {
          ...blind,
          status: 'SKIPPED' as const,
        },
        [nextSlot]: {
          ...state.anteBlinds[nextSlot],
          status: 'CURRENT' as const,
        },
      };

      let next: RunState = {
        ...state,
        anteBlinds: updatedBlinds,
        currentBlindSlot: nextSlot,
        stats: {
          ...state.stats,
          blindsSkippedTotal: state.stats.blindsSkippedTotal + 1,
        },
      };

      if (blind.skipTagId) {
        next = resolveSkipTag(next, blind.skipTagId);
      }

      return next;
    }

    case 'REROLL_BOSS_BLIND': {
      if (state.phase !== 'BLIND_SELECT') return state;
      const hasRetcon = state.vouchers.includes('v_retcon');
      const hasDirectorsCut = state.vouchers.includes('v_directors_cut');
      if (!hasRetcon && (!hasDirectorsCut || state.bossRerolledThisAnte)) {
        return {
          ...state,
          statusBanner: 'No puedes cambiar la Ciega Jefe',
        };
      }
      if (state.money - 10 < state.minMoneyAllowed) {
        return {
          ...state,
          statusBanner: 'Necesitas $10 para cambiar la Ciega Jefe',
        };
      }
      const rerolled = rerollCurrentAnteBoss(state);
      return {
        ...rerolled,
        money: rerolled.money - 10,
        bossRerolledThisAnte: true,
        statusBanner: `Nueva Ciega Jefe: ${BOSS_BLINDS_BY_ID[rerolled.anteBlinds.BOSS.bossId!]?.name ?? ''}`,
      };
    }

    case 'TOGGLE_SELECT_CARD': {
      if (state.phase !== 'PLAYING') return state;
      const exists = state.hand.some((c) => c.id === action.cardId);
      if (!exists) return state;

      const isSelected = state.selectedCardIds.includes(action.cardId);
      if (isSelected) {
        if (state.roundState.forcedSelectedCardId === action.cardId) {
          return {
            ...state,
            statusBanner: 'Campana Cerúlea impide deseleccionar esta carta',
          };
        }
        return {
          ...state,
          selectedCardIds: state.selectedCardIds.filter((id) => id !== action.cardId),
        };
      }

      if (state.selectedCardIds.length >= 5) return state;
      return {
        ...state,
        selectedCardIds: [...state.selectedCardIds, action.cardId],
      };
    }

    case 'CLEAR_SELECTION': {
      if (state.phase !== 'PLAYING') return state;
      const forced = state.roundState.forcedSelectedCardId;
      return {
        ...state,
        selectedCardIds: forced && state.hand.some((c) => c.id === forced) ? [forced] : [],
      };
    }

    case 'SORT_HAND': {
      return {
        ...state,
        handSortMode: action.mode,
        hand: sortCards(state.hand, action.mode),
      };
    }

    case 'REORDER_HAND': {
      return {
        ...state,
        hand: moveArrayItem(state.hand, action.fromIndex, action.toIndex),
      };
    }

    case 'REORDER_JOKERS': {
      return {
        ...state,
        jokers: moveArrayItem(state.jokers, action.fromIndex, action.toIndex),
      };
    }

    case 'PLAY_HAND': {
      if (state.phase !== 'PLAYING') return state;
      if (state.selectedCardIds.length < 1 || state.selectedCardIds.length > 5) return state;
      if (state.roundState.handsRemaining <= 0) return state;

      const selectedSet = new Set(state.selectedCardIds);
      // Preserve left-to-right hand order for playedCards and remaining held cards
      const playedCards = state.hand.filter((c) => selectedSet.has(c.id));
      const remainingHand = state.hand.filter((c) => !selectedSet.has(c.id));
      if (playedCards.length === 0) return state;

      // scorePlayedHand expects playedCards populated, held cards in hand, and handsRemaining already decremented by 1
      const preScoredState: RunState = {
        ...state,
        fullDeck: state.fullDeck.map((c) => (selectedSet.has(c.id) ? { ...c, playedThisAnte: true } : c)),
        hand: remainingHand,
        playedCards,
        roundState: {
          ...state.roundState,
          handsRemaining: state.roundState.handsRemaining - 1,
        },
      };

      const { breakdown, nextState } = scorePlayedHand(preScoredState);

      // Ensure shattered Glass cards are removed from fullDeck
      const shatteredSet = new Set(breakdown.shatteredCardIds);
      const cleanedFullDeck =
        shatteredSet.size > 0 ? nextState.fullDeck.filter((c) => !shatteredSet.has(c.id)) : nextState.fullDeck;

      return {
        ...nextState,
        phase: 'SCORING',
        fullDeck: cleanedFullDeck,
        lastScoreBreakdown: breakdown,
      };
    }

    case 'FINISH_SCORING_ANIMATION': {
      if (state.phase !== 'SCORING') return state;

      const shatteredSet = new Set(state.lastScoreBreakdown?.shatteredCardIds ?? []);
      const survivingPlayed = state.playedCards.filter((c) => !shatteredSet.has(c.id));

      let next: RunState = {
        ...state,
        discardPile: [...state.discardPile, ...survivingPlayed],
        playedCards: [],
        selectedCardIds: [],
      };

      // 1. Check round win
      if (next.roundState.roundScore >= next.roundState.targetChips) {
        return calculateAndApplyCashOut(next);
      }

      // 2. Check out of hands -> Mr. Bones save or Game Over
      if (next.roundState.handsRemaining <= 0) {
        const mrBonesIdx = next.jokers.findIndex((j) => !j.debuffed && j.defId === 'j_mr_bones');
        if (mrBonesIdx >= 0 && next.roundState.roundScore >= next.roundState.targetChips * 0.25) {
          const withoutBones = next.jokers.filter((_, i) => i !== mrBonesIdx);
          return calculateAndApplyCashOut({
            ...next,
            jokers: withoutBones,
            statusBanner: '¡Sr. Huesos te salvó de la derrota!',
          });
        }

        const gameOverState: RunState = {
          ...next,
          phase: 'GAME_OVER',
        };
        recordRunOutcome(gameOverState, false);
        clearActiveRun();
        return gameOverState;
      }

      // 3. Continue round: refill hand from drawPile
      let rng = next.rngState;
      const isBoss = next.currentBlindSlot === 'BOSS';
      const bossId = isBoss ? next.anteBlinds.BOSS.bossId : undefined;
      const bossDisabled = !isBoss || next.roundState.bossDisabled;
      const oopsCount = getOopsAll6sCount(next.jokers);

      const handSize = getEffectiveHandSize(next);
      const drawCount =
        isBoss && !bossDisabled && bossId === 'the_serpent'
          ? Math.min(3, next.drawPile.length)
          : Math.min(Math.max(0, handSize - next.hand.length), next.drawPile.length);

      let drawn = next.drawPile.slice(0, drawCount).map((c) => ({ ...c, faceDown: false }));
      const nextDrawPile = next.drawPile.slice(drawCount);

      if (isBoss && !bossDisabled) {
        if (bossId === 'the_fish') {
          drawn = drawn.map((c) => ({ ...c, faceDown: true }));
        } else if (bossId === 'the_wheel') {
          drawn = drawn.map((c) => {
            const roll = rollChance(rng, 1, 7, oopsCount);
            rng = roll.rngState;
            return roll.hit ? { ...c, faceDown: true } : c;
          });
        }
      }

      // Rotate Crimson Heart disabled Joker for the next hand
      let nextJokers = next.jokers;
      let nextCrimsonId = next.roundState.crimsonHeartDisabledJokerId;
      if (isBoss && !bossDisabled && bossId === 'crimson_heart' && nextJokers.length > 0) {
        const candidates =
          nextJokers.length > 1 ? nextJokers.filter((j) => j.instanceId !== nextCrimsonId) : nextJokers;
        const picked = pickRandom(rng, candidates);
        rng = picked.rngState;
        nextCrimsonId = picked.item.instanceId;
        nextJokers = nextJokers.map((j) => ({
          ...j,
          debuffed:
            j.instanceId === nextCrimsonId || Boolean(j.perishable && (j.perishableRoundsLeft ?? 0) <= 0),
        }));
      }

      let nextHand = [...next.hand, ...drawn];
      nextHand = refreshCardDebuffs(nextHand, bossId, bossDisabled, nextJokers, bossDisabled);
      nextHand = sortCards(nextHand, next.handSortMode);

      let forcedId: string | null = null;
      let selectedCardIds: string[] = [];
      if (isBoss && !bossDisabled && bossId === 'cerulean_bell' && nextHand.length > 0) {
        const picked = pickRandom(rng, nextHand);
        rng = picked.rngState;
        forcedId = picked.item.id;
        selectedCardIds = [forcedId];
      }

      return {
        ...next,
        rngState: rng,
        phase: 'PLAYING',
        jokers: nextJokers,
        drawPile: nextDrawPile,
        hand: nextHand,
        selectedCardIds,
        roundState: {
          ...next.roundState,
          crimsonHeartDisabledJokerId: nextCrimsonId,
          forcedSelectedCardId: forcedId,
        },
      };
    }

    case 'DISCARD_SELECTED': {
      if (state.phase !== 'PLAYING') return state;
      if (state.selectedCardIds.length < 1 || state.selectedCardIds.length > 5) return state;
      if (state.roundState.discardsRemaining <= 0) return state;

      let rng = state.rngState;
      const selectedSet = new Set(state.selectedCardIds);
      const discarded = state.hand.filter((c) => selectedSet.has(c.id));
      const keptHand = state.hand.filter((c) => !selectedSet.has(c.id));
      const isFirstDiscard = state.roundState.discardsUsedThisRound === 0;

      let nextMoney = state.money;
      let nextConsumables = [...state.consumables];
      let nextHandLevels = state.handLevels;
      let nextFullDeck = state.fullDeck;
      let destroyedCards: CardInstance[] = [];
      const discountFactor = getDiscountFactor(state.vouchers);

      // 1. Purple Seal on discarded cards -> spawn random Tarot
      for (const card of discarded) {
        if (!card.debuffed && card.seal === 'PURPLE') {
          const maxCons = getEffectiveMaxConsumables({
            consumableSlots: state.consumableSlots,
            consumables: nextConsumables,
            vouchers: state.vouchers,
          });
          if (nextConsumables.length < maxCons) {
            const picked = pickRandom(rng, TAROTS);
            rng = picked.rngState;
            const created = createConsumableInstance(picked.item.id, 'TAROT', rng, { discountFactor });
            rng = created.rngState;
            nextConsumables = [...nextConsumables, created.consumable];
          }
        }
      }

      // 2. Discard Jokers
      const smeared = state.jokers.some((j) => !j.debuffed && j.defId === 'j_smeared');
      const pareidolia = state.jokers.some((j) => !j.debuffed && j.defId === 'j_pareidolia');
      const nextJokers: JokerInstance[] = [];

      for (const j of state.jokers) {
        if (j.debuffed) {
          nextJokers.push(j);
          continue;
        }
        let updated: JokerInstance = { ...j, counters: { ...j.counters } };

        if (j.defId === 'j_green_joker') {
          updated.multBonus = Math.max(0, updated.multBonus - 1);
        } else if (j.defId === 'j_ramen') {
          updated.xMultBonus = round2(updated.xMultBonus - 0.01 * discarded.length);
          if (updated.xMultBonus <= 1.0) {
            continue; // Ramen eaten!
          }
        } else if (j.defId === 'j_castle') {
          const matches = discarded.filter((c) => cardMatchesSuit(c, state.roundState.castleSuit, smeared)).length;
          updated.chipsBonus += matches * 3;
        } else if (j.defId === 'j_yorick') {
          let left = typeof updated.counters.discardsLeft === 'number' ? updated.counters.discardsLeft : 23;
          for (let i = 0; i < discarded.length; i++) {
            left -= 1;
            if (left <= 0) {
              updated.xMultBonus = round2(updated.xMultBonus + 1.0);
              left = 23;
            }
          }
          updated.counters.discardsLeft = left;
        } else if (j.defId === 'j_mail_in_rebate') {
          const matches = discarded.filter(
            (c) => c.enhancement !== 'STONE' && c.rank === state.roundState.mailInRebateRank
          ).length;
          nextMoney += matches * 5;
        } else if (j.defId === 'j_faceless') {
          const faces = discarded.filter((c) => isFaceCard(c, pareidolia)).length;
          if (faces >= 3) nextMoney += 5;
        } else if (j.defId === 'j_trading_card' && isFirstDiscard && discarded.length === 1) {
          const victim = discarded[0];
          nextFullDeck = nextFullDeck.filter((c) => c.id !== victim.id);
          destroyedCards = [victim];
          nextMoney += 3;
        } else if (j.defId === 'j_burnt' && isFirstDiscard) {
          const evaluated = evaluatePokerHand(discarded, nextHandLevels, state.jokers);
          nextHandLevels = levelUpPokerHand(nextHandLevels, evaluated.handId, 1);
        }

        nextJokers.push(updated);
      }

      // 3. Refill hand from drawPile
      const isBoss = state.currentBlindSlot === 'BOSS';
      const bossId = isBoss ? state.anteBlinds.BOSS.bossId : undefined;
      const bossDisabled = !isBoss || state.roundState.bossDisabled;
      const oopsCount = getOopsAll6sCount(nextJokers);

      const handSize = getEffectiveHandSize({
        ...state,
        jokers: nextJokers,
      });
      const drawCount =
        isBoss && !bossDisabled && bossId === 'the_serpent'
          ? Math.min(3, state.drawPile.length)
          : Math.min(Math.max(0, handSize - keptHand.length), state.drawPile.length);

      let drawn = state.drawPile.slice(0, drawCount).map((c) => ({ ...c, faceDown: false }));
      const nextDrawPile = state.drawPile.slice(drawCount);

      if (isBoss && !bossDisabled && bossId === 'the_wheel') {
        drawn = drawn.map((c) => {
          const roll = rollChance(rng, 1, 7, oopsCount);
          rng = roll.rngState;
          return roll.hit ? { ...c, faceDown: true } : c;
        });
      }

      let nextHand = [...keptHand, ...drawn];
      nextHand = refreshCardDebuffs(nextHand, bossId, bossDisabled, nextJokers, bossDisabled);
      nextHand = sortCards(nextHand, state.handSortMode);

      let forcedId: string | null = null;
      let selectedCardIds: string[] = [];
      if (isBoss && !bossDisabled && bossId === 'cerulean_bell' && nextHand.length > 0) {
        const picked = pickRandom(rng, nextHand);
        rng = picked.rngState;
        forcedId = picked.item.id;
        selectedCardIds = [forcedId];
      }

      const survivingDiscards = destroyedCards.length > 0 ? [] : discarded;

      let next: RunState = {
        ...state,
        rngState: rng,
        money: nextMoney,
        fullDeck: nextFullDeck,
        drawPile: nextDrawPile,
        hand: nextHand,
        discardPile: [...state.discardPile, ...survivingDiscards],
        selectedCardIds,
        jokers: nextJokers,
        consumables: nextConsumables,
        handLevels: nextHandLevels,
        roundState: {
          ...state.roundState,
          discardsRemaining: state.roundState.discardsRemaining - 1,
          discardsUsedThisRound: state.roundState.discardsUsedThisRound + 1,
          forcedSelectedCardId: forcedId,
        },
        stats: {
          ...state.stats,
          cardsDiscardedTotal: state.stats.cardsDiscardedTotal + discarded.length,
        },
      };

      if (destroyedCards.length > 0) {
        next = notifyCardsDestroyed(next, destroyedCards);
      }

      return next;
    }

    case 'COLLECT_CASH_OUT': {
      if (state.phase !== 'CASH_OUT' || !state.cashOutSummary) return state;
      const earned = state.cashOutSummary.totalEarned;
      const isBoss = state.currentBlindSlot === 'BOSS';

      let next: RunState = {
        ...state,
        money: state.money + earned,
        cashOutSummary: null,
        hand: [],
        drawPile: [],
        discardPile: [],
        playedCards: [],
        selectedCardIds: [],
        fullDeck: state.fullDeck.map((c) => ({ ...c, debuffed: false, faceDown: false })),
      };

      if (isBoss) {
        // Check Ante 8 Victory!
        if (next.ante === 8 && !next.hasWonAnte8) {
          const victoryState: RunState = {
            ...next,
            hasWonAnte8: true,
            phase: 'VICTORY',
          };
          recordRunOutcome(victoryState, true);
          return victoryState;
        }

        next = advanceToNextAnte(next);
        return generateShopState(next);
      }

      const nextSlot: BlindSlot = state.currentBlindSlot === 'SMALL' ? 'BIG' : 'BOSS';
      next = {
        ...next,
        currentBlindSlot: nextSlot,
        anteBlinds: {
          ...next.anteBlinds,
          [nextSlot]: {
            ...next.anteBlinds[nextSlot],
            status: 'CURRENT',
          },
        },
      };
      return generateShopState(next);
    }

    case 'ENTER_ENDLESS_MODE': {
      if (state.phase !== 'VICTORY') return state;
      const advanced = advanceToNextAnte({
        ...state,
        isEndless: true,
      });
      return generateShopState(advanced);
    }

    case 'BUY_SHOP_CARD': {
      if (state.phase !== 'SHOP' || !state.shop) return state;
      const offer = state.shop.cardOffers.find((o) => o.slotId === action.slotId && !o.sold);
      if (!offer) return state;

      if (state.money - offer.cost < state.minMoneyAllowed) {
        return { ...state, statusBanner: 'Dinero insuficiente' };
      }

      if (offer.kind === 'JOKER') {
        const maxJokers = getEffectiveMaxJokers(state);
        // Negative Joker brings its own +1 slot
        const effectiveSlots = maxJokers + (offer.joker.edition === 'NEGATIVE' ? 1 : 0);
        if (state.jokers.length >= effectiveSlots) {
          return { ...state, statusBanner: 'No hay ranuras de Comodín disponibles' };
        }
        const nextJokers = [...state.jokers, offer.joker];
        return {
          ...state,
          money: state.money - offer.cost,
          jokers: nextJokers,
          minMoneyAllowed: computeMinMoneyAllowed(nextJokers),
          stats: {
            ...state.stats,
            cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
          },
          shop: {
            ...state.shop,
            cardOffers: state.shop.cardOffers.map((o) =>
              o.slotId === offer.slotId ? { ...o, sold: true } : o
            ),
          },
          statusBanner: null,
        };
      }

      if (offer.kind === 'PLAYING_CARD') {
        const addedState = notifyCardsAddedToDeck(
          {
            ...state,
            money: state.money - offer.cost,
            fullDeck: [...state.fullDeck, offer.card],
            stats: {
              ...state.stats,
              cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
            },
            shop: {
              ...state.shop,
              cardOffers: state.shop.cardOffers.map((o) =>
                o.slotId === offer.slotId ? { ...o, sold: true } : o
              ),
            },
            statusBanner: null,
          },
          [offer.card]
        );
        return addedState;
      }

      // CONSUMABLE
      if (action.useImmediately) {
        const check = canUseConsumable(state, offer.consumable);
        if (!check.canUse) {
          return { ...state, statusBanner: check.reason ?? 'No se puede usar ahora' };
        }
        const paid: RunState = {
          ...state,
          money: state.money - offer.cost,
          stats: {
            ...state.stats,
            cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
          },
          shop: {
            ...state.shop,
            cardOffers: state.shop.cardOffers.map((o) =>
              o.slotId === offer.slotId ? { ...o, sold: true } : o
            ),
          },
        };
        return applyConsumableEffect(paid, offer.consumable);
      }

      const maxCons = getEffectiveMaxConsumables(state);
      if (state.consumables.length >= maxCons) {
        return { ...state, statusBanner: 'No hay ranuras de consumibles disponibles' };
      }

      return {
        ...state,
        money: state.money - offer.cost,
        consumables: [...state.consumables, offer.consumable],
        stats: {
          ...state.stats,
          cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
        },
        shop: {
          ...state.shop,
          cardOffers: state.shop.cardOffers.map((o) =>
            o.slotId === offer.slotId ? { ...o, sold: true } : o
          ),
        },
        statusBanner: null,
      };
    }

    case 'BUY_VOUCHER': {
      if (state.phase !== 'SHOP' || !state.shop?.voucherOffer || state.shop.voucherOffer.purchased) {
        return state;
      }
      const vOffer = state.shop.voucherOffer;
      if (state.money - vOffer.cost < state.minMoneyAllowed) {
        return { ...state, statusBanner: 'Dinero insuficiente para el Vale' };
      }
      markDiscovered([vOffer.voucherId]);

      const paid: RunState = {
        ...state,
        money: state.money - vOffer.cost,
        stats: {
          ...state.stats,
          cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
        },
        shop: {
          ...state.shop,
          voucherOffer: { ...vOffer, purchased: true },
        },
        statusBanner: `Vale adquirido: ${VOUCHERS_BY_ID[vOffer.voucherId]?.name ?? vOffer.voucherId}`,
      };
      return applyVoucherSideEffects(paid, vOffer.voucherId);
    }

    case 'BUY_AND_OPEN_PACK': {
      if (state.phase !== 'SHOP' || !state.shop) return state;
      const offer = state.shop.packOffers.find((p) => p.slotId === action.slotId && !p.opened);
      if (!offer) return state;
      if (state.money - offer.cost < state.minMoneyAllowed) {
        return { ...state, statusBanner: 'Dinero insuficiente para este paquete' };
      }

      const paid: RunState = {
        ...state,
        money: state.money - offer.cost,
        stats: {
          ...state.stats,
          cardsPurchasedTotal: state.stats.cardsPurchasedTotal + 1,
        },
        shop: {
          ...state.shop,
          packOffers: state.shop.packOffers.map((p) =>
            p.slotId === offer.slotId ? { ...p, opened: true } : p
          ),
        },
      };
      return openBoosterPack(paid, offer.packDefId, 'SHOP');
    }

    case 'REROLL_SHOP':
      return rerollShopState(state);

    case 'LEAVE_SHOP': {
      if (state.phase !== 'SHOP') return state;
      let rng = state.rngState;
      let nextConsumables = [...state.consumables];

      // Perkeo: creates a Negative copy of 1 random owned consumable upon leaving shop (Blueprint-compatible!)
      const perkeoTriggers = countCopiedTrigger(state.jokers, 'j_perkeo');
      for (let i = 0; i < perkeoTriggers; i++) {
        if (nextConsumables.length > 0) {
          const picked = pickRandom(rng, nextConsumables);
          rng = picked.rngState;
          const uid = makeUid(rng, 'cns_neg');
          rng = uid.rngState;
          nextConsumables = [
            ...nextConsumables,
            {
              ...picked.item,
              instanceId: uid.id,
              edition: 'NEGATIVE',
            },
          ];
        }
      }

      return {
        ...state,
        rngState: rng,
        consumables: nextConsumables,
        shop: null,
        phase: 'BLIND_SELECT',
        statusBanner: null,
      };
    }

    case 'TOGGLE_PACK_SAMPLE_CARD': {
      if (state.phase !== 'PACK_OPENING' || !state.openPack) return state;
      const exists = state.openPack.sampleHand.some((c) => c.id === action.cardId);
      if (!exists) return state;
      const selected = state.openPack.selectedSampleCardIds;
      const isSelected = selected.includes(action.cardId);
      const nextSelected = isSelected
        ? selected.filter((id) => id !== action.cardId)
        : selected.length < 5
          ? [...selected, action.cardId]
          : selected;
      return {
        ...state,
        openPack: {
          ...state.openPack,
          selectedSampleCardIds: nextSelected,
        },
      };
    }

    case 'PICK_PACK_OPTION': {
      if (state.phase !== 'PACK_OPENING' || !state.openPack) return state;
      const option = state.openPack.options.find((o) => o.optionId === action.optionId);
      if (!option) return state;

      let next: RunState = state;

      if (option.kind === 'PLAYING_CARD') {
        next = notifyCardsAddedToDeck(
          {
            ...next,
            fullDeck: [...next.fullDeck, option.card],
          },
          [option.card]
        );
      } else if (option.kind === 'JOKER') {
        const maxJokers = getEffectiveMaxJokers(next) + (option.joker.edition === 'NEGATIVE' ? 1 : 0);
        if (next.jokers.length >= maxJokers) {
          return { ...next, statusBanner: 'No hay ranuras de Comodín disponibles' };
        }
        const nextJokers = [...next.jokers, option.joker];
        next = {
          ...next,
          jokers: nextJokers,
          minMoneyAllowed: computeMinMoneyAllowed(nextJokers),
        };
      } else {
        const targetIds = action.targetCardIds ?? next.openPack?.selectedSampleCardIds ?? [];
        const check = canUseConsumable(next, option.consumable, targetIds);
        if (!check.canUse) {
          return { ...next, statusBanner: check.reason ?? 'Selecciona cartas objetivo primero' };
        }
        next = applyConsumableEffect(next, option.consumable, targetIds);
      }

      if (!next.openPack) return next;
      const remainingPicks = next.openPack.picksRemaining - 1;
      const remainingOptions = next.openPack.options.filter((o) => o.optionId !== option.optionId);

      if (remainingPicks <= 0 || remainingOptions.length === 0) {
        return closePackAndContinue(next);
      }

      return {
        ...next,
        openPack: {
          ...next.openPack,
          options: remainingOptions,
          picksRemaining: remainingPicks,
        },
      };
    }

    case 'SKIP_PACK': {
      if (state.phase !== 'PACK_OPENING' || !state.openPack) return state;
      // Red Card gains +3 Mult whenever any Booster Pack is skipped!
      const nextJokers = state.jokers.map((j) =>
        !j.debuffed && j.defId === 'j_red_card' ? { ...j, multBonus: j.multBonus + 3 } : j
      );
      return closePackAndContinue({
        ...state,
        jokers: nextJokers,
      });
    }

    case 'USE_CONSUMABLE': {
      const consumable = state.consumables.find((c) => c.instanceId === action.instanceId);
      if (!consumable) return state;
      return applyConsumableEffect(state, consumable, action.targetCardIds);
    }

    case 'SELL_JOKER': {
      const joker = state.jokers.find((j) => j.instanceId === action.instanceId);
      if (!joker) return state;
      if (joker.eternal) {
        return {
          ...state,
          statusBanner: 'Los Comodines Eternos no pueden venderse',
        };
      }

      const nextJokers = state.jokers.filter((j) => j.instanceId !== action.instanceId);
      let next: RunState = {
        ...state,
        money: state.money + joker.sellValue,
        jokers: nextJokers,
        minMoneyAllowed: computeMinMoneyAllowed(nextJokers),
        statusBanner: null,
      };

      // Selling any Joker during Verdant Leaf (or selling Luchador during any Boss) disables the Boss Blind!
      if (next.phase === 'PLAYING' && next.currentBlindSlot === 'BOSS' && !next.roundState.bossDisabled) {
        const bossId = next.anteBlinds.BOSS.bossId;
        if (bossId === 'verdant_leaf' || joker.defId === 'j_luchador') {
          const refreshedHand = refreshCardDebuffs(next.hand, bossId, true, nextJokers, true);
          next = {
            ...next,
            hand: refreshedHand,
            roundState: {
              ...next.roundState,
              bossDisabled: true,
            },
            statusBanner: '¡Ciega Jefe desactivada!',
          };
        }
      }

      return next;
    }

    case 'SELL_CONSUMABLE': {
      const consumable = state.consumables.find((c) => c.instanceId === action.instanceId);
      if (!consumable) return state;
      return {
        ...state,
        money: state.money + consumable.sellValue,
        consumables: state.consumables.filter((c) => c.instanceId !== action.instanceId),
        statusBanner: null,
      };
    }

    default:
      return state;
  }
}
