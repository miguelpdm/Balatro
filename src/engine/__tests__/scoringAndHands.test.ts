import { describe, expect, it } from 'vitest';
import type {
  BossBlindId,
  CardInstance,
  JokerInstance,
  PokerHandId,
  PokerHandLevel,
  Rank,
  RunState,
  Suit,
} from '../../types/game';
import {
  DEFAULT_HAND_BASE_STATS,
  evaluatePokerHand,
  previewSelectedHand,
} from '../handEvaluator';
import {
  hashSeed,
  nextRandom,
  pickRandom,
  randomInt,
  rollChance,
  shuffleCards,
} from '../rng';
import {
  cardMatchesSuit,
  getCardBaseChips,
  getEffectiveHandSize,
  getEffectiveMaxConsumables,
  getEffectiveMaxJokers,
  getPassiveJokerFlags,
  getRankLabel,
  isFaceCard,
  refreshCardDebuffs,
  resolveCopiedJokerIndex,
} from '../rulesHelpers';
import { scorePlayedHand } from '../scoringEngine';

let nextCardUid = 1;
function makeCard(
  rank: Rank,
  suit: Suit,
  overrides: Partial<CardInstance> = {}
): CardInstance {
  return {
    id: `card_${nextCardUid++}`,
    suit,
    rank,
    enhancement: 'NONE',
    edition: 'NONE',
    seal: 'NONE',
    bonusChips: 0,
    debuffed: false,
    faceDown: false,
    ...overrides,
  };
}

let nextJokerUid = 1;
function makeJoker(
  defId: string,
  overrides: Partial<JokerInstance> = {}
): JokerInstance {
  return {
    instanceId: `joker_${nextJokerUid++}`,
    defId,
    edition: 'NONE',
    sellValue: 3,
    chipsBonus: 0,
    multBonus: 0,
    xMultBonus: 1,
    counters: {},
    eternal: false,
    debuffed: false,
    ...overrides,
  };
}

function makeHandLevels(
  overrides: Partial<Record<PokerHandId, Partial<PokerHandLevel>>> = {}
): Record<PokerHandId, PokerHandLevel> {
  const levels = {} as Record<PokerHandId, PokerHandLevel>;
  for (const handId of Object.keys(DEFAULT_HAND_BASE_STATS) as PokerHandId[]) {
    const base = DEFAULT_HAND_BASE_STATS[handId];
    const ov = overrides[handId];
    const level = ov?.level ?? 1;
    levels[handId] = {
      handId,
      level,
      chips: ov?.chips ?? base.baseChips + (level - 1) * base.levelUpChips,
      mult: ov?.mult ?? base.baseMult + (level - 1) * base.levelUpMult,
      playedCount: ov?.playedCount ?? 0,
      unlocked: ov?.unlocked ?? !['FIVE_OF_A_KIND', 'FLUSH_HOUSE', 'FLUSH_FIVE'].includes(handId),
    };
  }
  return levels;
}

function makeBaseRunState(overrides: Partial<RunState> = {}): RunState {
  const playedCards = overrides.playedCards ?? [];
  const hand = overrides.hand ?? [];
  const fullDeck = overrides.fullDeck ?? [...playedCards, ...hand];

  return {
    seed: 'TEST_SEED',
    rngState: hashSeed('TEST_SEED'),
    phase: 'SCORING',
    deckId: 'red',
    stakeId: 'white',
    ante: 1,
    round: 1,
    isEndless: false,
    hasWonAnte8: false,
    money: 10,
    minMoneyAllowed: 0,
    baseHandsPerRound: 4,
    baseDiscardsPerRound: 3,
    baseHandSize: 8,
    jokerSlots: 5,
    consumableSlots: 2,
    fullDeck,
    drawPile: [],
    hand,
    discardPile: [],
    playedCards,
    selectedCardIds: [],
    jokers: [],
    consumables: [],
    vouchers: [],
    tags: [],
    handLevels: makeHandLevels(),
    lastUsedTarotOrPlanetId: null,
    grosMichelExtinct: false,
    bossesSeen: [],
    bossRerolledThisAnte: false,
    currentAnteVoucherId: null,
    anteBlinds: {
      SMALL: {
        slot: 'SMALL',
        blindDefId: 'small_blind',
        targetChips: 300,
        rewardMoney: 3,
        status: 'CURRENT',
      },
      BIG: {
        slot: 'BIG',
        blindDefId: 'big_blind',
        targetChips: 450,
        rewardMoney: 4,
        status: 'UPCOMING',
      },
      BOSS: {
        slot: 'BOSS',
        blindDefId: 'the_wall',
        bossId: 'the_wall',
        targetChips: 1200,
        rewardMoney: 5,
        status: 'UPCOMING',
      },
    },
    currentBlindSlot: 'SMALL',
    roundState: {
      roundScore: 0,
      targetChips: 300,
      handsRemaining: 3,
      discardsRemaining: 3,
      handsPlayedThisRound: 0,
      discardsUsedThisRound: 0,
      handTypesPlayedThisRound: [],
      lockedHandTypeThisRound: null,
      lastPlayedHandId: null,
      forcedSelectedCardId: null,
      crimsonHeartDisabledJokerId: null,
      bossDisabled: false,
      ancientJokerSuit: 'HEARTS',
      castleSuit: 'SPADES',
      idolTarget: { rank: 14, suit: 'SPADES' },
      mailInRebateRank: 10,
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
    ...overrides,
  };
}

function withBoss(
  state: RunState,
  bossId: BossBlindId,
  extraRoundState: Partial<RunState['roundState']> = {}
): RunState {
  return {
    ...state,
    currentBlindSlot: 'BOSS',
    anteBlinds: {
      ...state.anteBlinds,
      BOSS: {
        ...state.anteBlinds.BOSS,
        blindDefId: bossId,
        bossId,
        status: 'CURRENT',
      },
    },
    roundState: {
      ...state.roundState,
      ...extraRoundState,
    },
  };
}

describe('rng.ts — Deterministic Mulberry32 PRNG', () => {
  it('produces identical sequences for identical seeds', () => {
    const s1 = hashSeed('BALATRO_2026');
    const s2 = hashSeed('BALATRO_2026');
    expect(s1).toBe(s2);

    const a1 = nextRandom(s1);
    const a2 = nextRandom(s2);
    expect(a1).toEqual(a2);
    expect(a1.value).toBeGreaterThanOrEqual(0);
    expect(a1.value).toBeLessThan(1);
  });

  it('randomInt, pickRandom, and shuffleCards preserve determinism and elements', () => {
    let s = hashSeed('SHUFFLE_TEST');
    for (let i = 0; i < 30; i++) {
      const r = randomInt(s, 3, 7);
      s = r.rngState;
      expect(r.value).toBeGreaterThanOrEqual(3);
      expect(r.value).toBeLessThanOrEqual(7);
    }

    const items = ['A', 'B', 'C', 'D', 'E'];
    const picked = pickRandom(s, items);
    expect(items).toContain(picked.item);
    expect(items[picked.index]).toBe(picked.item);

    const shuf = shuffleCards(s, items);
    expect(shuf.items).toHaveLength(5);
    expect([...shuf.items].sort()).toEqual(items);
  });

  it('rollChance respects Oops! All 6s doubling', () => {
    const s = hashSeed('OOPS_TEST');
    // 1 in 4 with 2x Oops! All 6s -> 4 in 4 = guaranteed hit
    const guaranteed = rollChance(s, 1, 4, 2);
    expect(guaranteed.hit).toBe(true);
    // 1 in 2 with 1x Oops! All 6s -> 2 in 2 = guaranteed hit
    expect(rollChance(s, 1, 2, 1).hit).toBe(true);
  });
});

describe('rulesHelpers.ts — Card Properties, Limits, Debuffs & Blueprint Resolution', () => {
  it('computes base chips, rank labels, face cards, and suit matching', () => {
    expect(getRankLabel(11)).toBe('J');
    expect(getRankLabel(14)).toBe('A');
    expect(getCardBaseChips(makeCard(14, 'SPADES'))).toBe(11);
    expect(getCardBaseChips(makeCard(13, 'HEARTS'))).toBe(10);
    expect(getCardBaseChips(makeCard(7, 'CLUBS'))).toBe(7);
    expect(getCardBaseChips(makeCard(2, 'DIAMONDS', { enhancement: 'STONE' }))).toBe(50);

    const seven = makeCard(7, 'CLUBS');
    const king = makeCard(13, 'SPADES');
    const stone = makeCard(13, 'SPADES', { enhancement: 'STONE' });
    expect(isFaceCard(seven, false)).toBe(false);
    expect(isFaceCard(seven, true)).toBe(true);
    expect(isFaceCard(king, false)).toBe(true);
    expect(isFaceCard(stone, false)).toBe(false);
    expect(isFaceCard(stone, true)).toBe(true);

    const heart = makeCard(9, 'HEARTS');
    const wild = makeCard(9, 'CLUBS', { enhancement: 'WILD' });
    expect(cardMatchesSuit(heart, 'DIAMONDS', false)).toBe(false);
    expect(cardMatchesSuit(heart, 'DIAMONDS', true)).toBe(true);
    expect(cardMatchesSuit(wild, 'DIAMONDS', false)).toBe(true);
    expect(cardMatchesSuit(stone, 'SPADES', true)).toBe(false);
  });

  it('calculates effective Joker, Consumable, and Hand Size limits', () => {
    const state = makeBaseRunState({
      jokerSlots: 5,
      consumableSlots: 2,
      baseHandSize: 8,
      vouchers: ['v_antimatter', 'v_crystal_ball', 'v_paint_brush', 'v_palette'],
      jokers: [
        makeJoker('j_joker', { edition: 'NEGATIVE' }),
        makeJoker('j_juggler'),
        makeJoker('j_stuntman'),
      ],
      consumables: [
        { instanceId: 'c1', defId: 'c_pluto', type: 'PLANET', edition: 'NEGATIVE', sellValue: 1 },
      ],
    });

    expect(getEffectiveMaxJokers(state)).toBe(7); // 5 + 1 antimatter + 1 negative
    expect(getEffectiveMaxConsumables(state)).toBe(4); // 2 + 1 crystal ball + 1 negative
    // 8 + 1 paint_brush + 1 palette + 1 juggler - 2 stuntman = 9
    expect(getEffectiveHandSize(state)).toBe(9);

    const manacleState = withBoss(state, 'the_manacle');
    expect(getEffectiveHandSize(manacleState)).toBe(8);
  });

  it('refreshes Boss Blind debuffs and respects Chicot, Smeared, Wild, and Verdant Leaf', () => {
    const cards = [
      makeCard(13, 'HEARTS'),
      makeCard(5, 'DIAMONDS'),
      makeCard(9, 'CLUBS', { enhancement: 'WILD' }),
      makeCard(2, 'SPADES', { enhancement: 'STONE' }),
    ];

    // The Head debuffs Hearts + Wild; with Smeared also Diamonds; never Stone
    const smearedDebuffed = refreshCardDebuffs(cards, 'the_head', false, [
      makeJoker('j_smeared'),
    ]);
    expect(smearedDebuffed.map((c) => c.debuffed)).toEqual([true, true, true, false]);

    // Chicot clears all debuffs
    const chicotCleared = refreshCardDebuffs(cards, 'the_head', false, [
      makeJoker('j_chicot'),
    ]);
    expect(chicotCleared.every((c) => !c.debuffed)).toBe(true);

    // Verdant Leaf debuffs all until satisfied
    expect(
      refreshCardDebuffs(cards, 'verdant_leaf', false, [], false).every((c) => c.debuffed)
    ).toBe(true);
    expect(
      refreshCardDebuffs(cards, 'verdant_leaf', false, [], true).every((c) => !c.debuffed)
    ).toBe(true);
  });

  it('resolves Blueprint/Brainstorm chains and safely breaks cycles', () => {
    const j1 = makeJoker('j_blueprint');
    const j2 = makeJoker('j_brainstorm');
    expect(resolveCopiedJokerIndex([j1, j2], 0)).toBeNull();
    expect(resolveCopiedJokerIndex([j1, j2], 1)).toBeNull();

    const jBaron = makeJoker('j_baron');
    const jBp = makeJoker('j_blueprint');
    const jBs = makeJoker('j_brainstorm');
    // [Baron, Blueprint -> Brainstorm -> Baron]
    expect(resolveCopiedJokerIndex([jBaron, jBp, jBs], 1)).toBe(0);
    expect(resolveCopiedJokerIndex([jBaron, jBp, jBs], 2)).toBe(0);

    // Blueprint copying Mime increases passive mimeCount
    const flags = getPassiveJokerFlags([makeJoker('j_blueprint'), makeJoker('j_mime')]);
    expect(flags.mimeCount).toBe(2);
  });
});

describe('handEvaluator.ts — All 12 Poker Hands & Rule-Bending Jokers', () => {
  const levels = makeHandLevels();

  it('identifies all 12 Poker Hands accurately', () => {
    expect(previewSelectedHand([], levels, [])).toBeNull();

    // High Card
    expect(
      evaluatePokerHand([makeCard(14, 'SPADES'), makeCard(7, 'HEARTS')], levels, []).handId
    ).toBe('HIGH_CARD');

    // Pair
    expect(
      evaluatePokerHand([makeCard(9, 'SPADES'), makeCard(9, 'HEARTS')], levels, []).handId
    ).toBe('PAIR');

    // Two Pair
    expect(
      evaluatePokerHand(
        [
          makeCard(9, 'SPADES'),
          makeCard(9, 'HEARTS'),
          makeCard(4, 'CLUBS'),
          makeCard(4, 'DIAMONDS'),
        ],
        levels,
        []
      ).handId
    ).toBe('TWO_PAIR');

    // Three of a Kind
    expect(
      evaluatePokerHand(
        [makeCard(7, 'SPADES'), makeCard(7, 'HEARTS'), makeCard(7, 'CLUBS')],
        levels,
        []
      ).handId
    ).toBe('THREE_OF_A_KIND');

    // Ace-low Straight (A-2-3-4-5)
    expect(
      evaluatePokerHand(
        [
          makeCard(14, 'SPADES'),
          makeCard(2, 'HEARTS'),
          makeCard(3, 'CLUBS'),
          makeCard(4, 'DIAMONDS'),
          makeCard(5, 'SPADES'),
        ],
        levels,
        []
      ).handId
    ).toBe('STRAIGHT');

    // No wrap-around Straight (Q-K-A-2-3 is High Card)
    expect(
      evaluatePokerHand(
        [
          makeCard(12, 'SPADES'),
          makeCard(13, 'HEARTS'),
          makeCard(14, 'CLUBS'),
          makeCard(2, 'DIAMONDS'),
          makeCard(3, 'SPADES'),
        ],
        levels,
        []
      ).handId
    ).toBe('HIGH_CARD');

    // Flush
    expect(
      evaluatePokerHand(
        [
          makeCard(2, 'HEARTS'),
          makeCard(5, 'HEARTS'),
          makeCard(8, 'HEARTS'),
          makeCard(11, 'HEARTS'),
          makeCard(14, 'HEARTS'),
        ],
        levels,
        []
      ).handId
    ).toBe('FLUSH');

    // Full House (contains TWO_PAIR)
    const fh = evaluatePokerHand(
      [
        makeCard(10, 'SPADES'),
        makeCard(10, 'HEARTS'),
        makeCard(10, 'CLUBS'),
        makeCard(6, 'DIAMONDS'),
        makeCard(6, 'SPADES'),
      ],
      levels,
      []
    );
    expect(fh.handId).toBe('FULL_HOUSE');
    expect(fh.containedHands).toContain('TWO_PAIR');

    // Four of a Kind (does NOT contain TWO_PAIR)
    const foak = evaluatePokerHand(
      [
        makeCard(13, 'SPADES'),
        makeCard(13, 'HEARTS'),
        makeCard(13, 'CLUBS'),
        makeCard(13, 'DIAMONDS'),
        makeCard(2, 'SPADES'),
      ],
      levels,
      []
    );
    expect(foak.handId).toBe('FOUR_OF_A_KIND');
    expect(foak.containedHands).not.toContain('TWO_PAIR');

    // Straight Flush
    expect(
      evaluatePokerHand(
        [
          makeCard(10, 'SPADES'),
          makeCard(11, 'SPADES'),
          makeCard(12, 'SPADES'),
          makeCard(13, 'SPADES'),
          makeCard(14, 'SPADES'),
        ],
        levels,
        []
      ).handId
    ).toBe('STRAIGHT_FLUSH');

    // Five of a Kind (Secret)
    expect(
      evaluatePokerHand(
        [
          makeCard(14, 'SPADES'),
          makeCard(14, 'HEARTS'),
          makeCard(14, 'CLUBS'),
          makeCard(14, 'DIAMONDS'),
          makeCard(14, 'SPADES'),
        ],
        levels,
        []
      ).handId
    ).toBe('FIVE_OF_A_KIND');

    // Flush House (Secret)
    expect(
      evaluatePokerHand(
        [
          makeCard(13, 'HEARTS'),
          makeCard(13, 'HEARTS'),
          makeCard(13, 'HEARTS'),
          makeCard(12, 'HEARTS'),
          makeCard(12, 'HEARTS'),
        ],
        levels,
        []
      ).handId
    ).toBe('FLUSH_HOUSE');

    // Flush Five (Secret)
    expect(
      evaluatePokerHand(
        [
          makeCard(14, 'SPADES'),
          makeCard(14, 'SPADES'),
          makeCard(14, 'SPADES'),
          makeCard(14, 'SPADES'),
          makeCard(14, 'SPADES'),
        ],
        levels,
        []
      ).handId
    ).toBe('FLUSH_FIVE');
  });

  it('supports Four Fingers, Shortcut, Smeared Joker, Splash, and Stone cards', () => {
    // Four Fingers hybrid Straight Flush: 5♠ 6♠ 7♠ 8♥ K♠ (4-card straight + 4-card flush => Straight Flush, all 5 score!)
    const hybrid = evaluatePokerHand(
      [
        makeCard(5, 'SPADES'),
        makeCard(6, 'SPADES'),
        makeCard(7, 'SPADES'),
        makeCard(8, 'HEARTS'),
        makeCard(13, 'SPADES'),
      ],
      levels,
      [makeJoker('j_four_fingers')]
    );
    expect(hybrid.handId).toBe('STRAIGHT_FLUSH');
    expect(hybrid.scoringCards).toHaveLength(5);

    // Shortcut gap-1 straight (2-4-6-8-10)
    const shortcutHand = evaluatePokerHand(
      [
        makeCard(2, 'SPADES'),
        makeCard(4, 'HEARTS'),
        makeCard(6, 'CLUBS'),
        makeCard(8, 'DIAMONDS'),
        makeCard(10, 'SPADES'),
      ],
      levels,
      [makeJoker('j_shortcut')]
    );
    expect(shortcutHand.handId).toBe('STRAIGHT');

    // Smeared Joker red flush
    const smearedHand = evaluatePokerHand(
      [
        makeCard(2, 'HEARTS'),
        makeCard(5, 'DIAMONDS'),
        makeCard(9, 'HEARTS'),
        makeCard(11, 'DIAMONDS'),
        makeCard(14, 'HEARTS'),
      ],
      levels,
      [makeJoker('j_smeared')]
    );
    expect(smearedHand.handId).toBe('FLUSH');

    // Splash scores kickers; Stone always scores
    const splashHand = evaluatePokerHand(
      [makeCard(14, 'SPADES'), makeCard(4, 'HEARTS'), makeCard(2, 'CLUBS')],
      levels,
      [makeJoker('j_splash')]
    );
    expect(splashHand.handId).toBe('HIGH_CARD');
    expect(splashHand.scoringCards).toHaveLength(3);

    const allStone = evaluatePokerHand(
      [
        makeCard(2, 'SPADES', { enhancement: 'STONE' }),
        makeCard(2, 'HEARTS', { enhancement: 'STONE' }),
      ],
      levels,
      []
    );
    expect(allStone.handId).toBe('HIGH_CARD');
    expect(allStone.scoringCards).toHaveLength(2);
  });
});

describe('scoringEngine.ts — Authentic 6-Stage Scoring Pipeline', () => {
  it('enforces left-to-right Joker ordering (+Mult before XMult beats XMult before +Mult)', () => {
    const played = [makeCard(10, 'SPADES'), makeCard(10, 'HEARTS')]; // Pair: 10x2 + 10 + 10 = 30 chips, 2 mult

    const stateGoodOrder = makeBaseRunState({
      playedCards: played,
      jokers: [makeJoker('j_joker'), makeJoker('j_cavendish')], // (2 + 4) * 3 = 18 mult -> 540
    });
    const stateBadOrder = makeBaseRunState({
      playedCards: played,
      jokers: [makeJoker('j_cavendish'), makeJoker('j_joker')], // (2 * 3) + 4 = 10 mult -> 300
    });

    const good = scorePlayedHand(stateGoodOrder).breakdown;
    const bad = scorePlayedHand(stateBadOrder).breakdown;

    expect(good.finalChips).toBe(30);
    expect(good.finalMult).toBe(18);
    expect(good.handScore).toBe(540);
    expect(bad.finalMult).toBe(10);
    expect(bad.handScore).toBe(300);
  });

  it('triggers Hanging Chad + Red Seal + Photograph retriggers authentically', () => {
    // High Card King with Red Seal + Hanging Chad + Photograph:
    // Base High Card: 5 chips, 1 mult.
    // Triggers on King: 1 (base) + 1 (Red Seal) + 2 (Hanging Chad) = 4 triggers!
    // Chips: 5 + 4 * 10 = 45. Mult: 1 * 2^4 = 16. Total = 720!
    const king = makeCard(13, 'SPADES', { seal: 'RED' });
    const state = makeBaseRunState({
      playedCards: [king],
      jokers: [makeJoker('j_hanging_chad'), makeJoker('j_photograph')],
    });

    const { breakdown } = scorePlayedHand(state);
    expect(breakdown.finalChips).toBe(45);
    expect(breakdown.finalMult).toBe(16);
    expect(breakdown.handScore).toBe(720);
  });

  it('triggers held-in-hand Steel + Baron + Mime + Red Seal + Raised Fist', () => {
    // Played: single Ace (High Card: 5 + 11 = 16 chips, 1 mult)
    // Held: Steel King with Red Seal (triggers 1 + 1 Red Seal + 1 Mime = 3 times!)
    // Raised Fist also targets the King (only card in hand): +20 Mult per trigger!
    // Each trigger applies Steel (X1.5) then Baron (X1.5) then Raised Fist (+20) in Joker order [Baron, Raised Fist]?
    // Let's put [Raised Fist, Baron, Mime]:
    // Trigger 1: 1 * 1.5 (Steel) = 1.5 -> +20 (Raised Fist) = 21.5 -> * 1.5 (Baron) = 32.25
    // Trigger 2: 32.25 * 1.5 = 48.375 -> +20 = 68.375 -> * 1.5 = 102.563
    // Trigger 3: 102.563 * 1.5 = 153.845 -> +20 = 173.845 -> * 1.5 = 260.768
    const ace = makeCard(14, 'SPADES');
    const steelKing = makeCard(13, 'HEARTS', { enhancement: 'STEEL', seal: 'RED' });
    const state = makeBaseRunState({
      playedCards: [ace],
      hand: [steelKing],
      jokers: [makeJoker('j_raised_fist'), makeJoker('j_baron'), makeJoker('j_mime')],
    });

    const { breakdown } = scorePlayedHand(state);
    expect(breakdown.finalChips).toBe(16);
    expect(breakdown.finalMult).toBeCloseTo(260.768, 2);
    expect(breakdown.handScore).toBe(Math.floor(16 * breakdown.finalMult));
  });

  it('balances Chips and Mult on Plasma Deck', () => {
    // Stuntman (+250 Chips) on High Card Ace (5 + 11 = 16) -> 266 Chips, 1 Mult
    // Plasma Deck balances: floor((266 + 1) / 2) = 133 -> 133 * 133 = 17,689!
    const state = makeBaseRunState({
      deckId: 'plasma',
      playedCards: [makeCard(14, 'SPADES')],
      jokers: [makeJoker('j_stuntman')],
    });

    const { breakdown } = scorePlayedHand(state);
    expect(breakdown.plasmaBalanced).toBe(true);
    expect(breakdown.finalChips).toBe(133);
    expect(breakdown.finalMult).toBe(133);
    expect(breakdown.handScore).toBe(17689);
  });

  it('applies Observatory voucher X1.5 per matching Planet and Baseball Card per Uncommon Joker', () => {
    const state = makeBaseRunState({
      playedCards: [makeCard(8, 'SPADES'), makeCard(8, 'HEARTS')], // Pair: 10 + 16 = 26 chips, 2 mult
      jokers: [
        makeJoker('j_baseball'), // Rare
        makeJoker('j_acrobat'), // Uncommon (not last hand -> doesn't fire X3, but Baseball fires X1.5!)
      ],
      vouchers: ['v_observatory'],
      consumables: [
        { instanceId: 'p1', defId: 'c_mercury', type: 'PLANET', sellValue: 1 }, // Pair planet -> X1.5
        { instanceId: 'p2', defId: 'c_pluto', type: 'PLANET', sellValue: 1 }, // Non-matching
      ],
    });

    const { breakdown } = scorePlayedHand(state);
    // Mult: 2 * 1.5 (Baseball on Acrobat) * 1.5 (Observatory Mercury) = 4.5
    expect(breakdown.finalChips).toBe(26);
    expect(breakdown.finalMult).toBe(4.5);
    expect(breakdown.handScore).toBe(117);
  });

  it('executes DNA + Hologram, Glass Shatter + Glass Joker + Canio, and Ice Cream decay', () => {
    const glassKing = makeCard(13, 'SPADES', { enhancement: 'GLASS' });
    const state = makeBaseRunState({
      playedCards: [glassKing],
      fullDeck: [glassKing],
      jokers: [
        makeJoker('j_dna'),
        makeJoker('j_hologram', { xMultBonus: 1 }),
        makeJoker('j_glass', { xMultBonus: 1 }),
        makeJoker('j_canio', { xMultBonus: 1 }),
        makeJoker('j_oops'),
        makeJoker('j_oops'), // 2x Oops -> 4/4 guaranteed Glass shatter!
        makeJoker('j_ice_cream', { chipsBonus: 5 }), // Will melt to 0 after hand!
      ],
    });

    const { breakdown, nextState } = scorePlayedHand(state);
    // DNA cloned glassKing into hand & fullDeck; Hologram scaled to 1.25x BEFORE Stage 5!
    expect(nextState.hand).toHaveLength(1);
    expect(nextState.jokers.find((j) => j.defId === 'j_hologram')?.xMultBonus).toBe(1.25);
    // Glass King shattered -> removed from fullDeck (leaving only the DNA clone!), Glass Joker +0.75, Canio +1
    expect(breakdown.shatteredCardIds).toEqual([glassKing.id]);
    expect(nextState.fullDeck).toHaveLength(1);
    expect(nextState.jokers.find((j) => j.defId === 'j_glass')?.xMultBonus).toBe(1.75);
    expect(nextState.jokers.find((j) => j.defId === 'j_canio')?.xMultBonus).toBe(2);
    // Ice Cream melted from 5 -> 0 and was removed
    expect(nextState.jokers.find((j) => j.defId === 'j_ice_cream')).toBeUndefined();
  });

  it('enforces Boss Blinds (Psychic, Flint, Arm, Tooth, Ox, Hook) and Chicot suppression', () => {
    // The Psychic blocks < 5 cards
    const psychicState = withBoss(
      makeBaseRunState({ playedCards: [makeCard(14, 'SPADES')] }),
      'the_psychic'
    );
    const psychicRes = scorePlayedHand(psychicState);
    expect(psychicRes.breakdown.disallowedByBoss).toBe(true);
    expect(psychicRes.breakdown.handScore).toBe(0);

    // Chicot suppresses The Psychic
    const chicotPsychic = scorePlayedHand({
      ...psychicState,
      jokers: [makeJoker('j_chicot')],
    });
    expect(chicotPsychic.breakdown.disallowedByBoss).toBe(false);
    expect(chicotPsychic.breakdown.handScore).toBe(16);

    // The Arm downgrades Level 3 Pair (40x4 -> Level 2 Pair 25x3)
    const armState = withBoss(
      makeBaseRunState({
        playedCards: [makeCard(5, 'SPADES'), makeCard(5, 'HEARTS')],
        handLevels: makeHandLevels({ PAIR: { level: 3 } }),
      }),
      'the_arm'
    );
    const armRes = scorePlayedHand(armState);
    expect(armRes.nextState.handLevels.PAIR.level).toBe(2);
    expect(armRes.breakdown.initialChips).toBe(25);
    expect(armRes.breakdown.initialMult).toBe(3);

    // The Flint halves base chips & mult (Pair Lvl 1: 10x2 -> 5x1)
    const flintState = withBoss(
      makeBaseRunState({
        playedCards: [makeCard(4, 'SPADES'), makeCard(4, 'HEARTS')],
      }),
      'the_flint'
    );
    const flintRes = scorePlayedHand(flintState);
    expect(flintRes.breakdown.initialChips).toBe(5);
    expect(flintRes.breakdown.initialMult).toBe(1);
    expect(flintRes.breakdown.handScore).toBe((5 + 8) * 1);

    // The Tooth deducts $1 per played card
    const toothState = withBoss(
      makeBaseRunState({
        money: 10,
        playedCards: [makeCard(4, 'SPADES'), makeCard(4, 'HEARTS')],
      }),
      'the_tooth'
    );
    expect(scorePlayedHand(toothState).nextState.money).toBe(8);

    // The Hook discards 2 held cards before Stage 4
    const hookState = withBoss(
      makeBaseRunState({
        playedCards: [makeCard(14, 'SPADES')],
        hand: [makeCard(2, 'HEARTS'), makeCard(3, 'CLUBS'), makeCard(4, 'DIAMONDS')],
      }),
      'the_hook'
    );
    const hookRes = scorePlayedHand(hookState);
    expect(hookRes.nextState.hand).toHaveLength(1);
    expect(hookRes.nextState.discardPile).toHaveLength(2);
  });
});
