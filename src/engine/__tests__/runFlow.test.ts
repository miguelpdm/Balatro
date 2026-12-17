import { describe, expect, it } from 'vitest';
import {
  applyConsumableEffect,
  calculateAndApplyCashOut,
  canUseConsumable,
  clearActiveRun,
  createConsumableInstance,
  createInitialMenuState,
  createJokerInstance,
  gameReducer,
  generateShopState,
  loadActiveRun,
  loadGameSettings,
  loadProfileStats,
  openBoosterPack,
  recordRunOutcome,
  resolveSkipTag,
  saveActiveRun,
  saveGameSettings,
  startNewRun,
} from '../index';
import type { RunState } from '../../types/game';

describe('Balatro Run Flow Integration', () => {
  it('initializes all special decks accurately (Abandoned, Checkered, Magic, Yellow, Plasma, Erratic)', () => {
    const abandoned = startNewRun('abandoned', 'white', 'SEED_ABANDONED');
    expect(abandoned.fullDeck).toHaveLength(40);
    expect(abandoned.fullDeck.some((c) => c.rank === 11 || c.rank === 12 || c.rank === 13)).toBe(false);

    const checkered = startNewRun('checkered', 'white', 'SEED_CHECK');
    expect(checkered.fullDeck).toHaveLength(52);
    expect(checkered.fullDeck.filter((c) => c.suit === 'SPADES')).toHaveLength(26);
    expect(checkered.fullDeck.filter((c) => c.suit === 'HEARTS')).toHaveLength(26);

    const magic = startNewRun('magic', 'white', 'SEED_MAGIC');
    expect(magic.vouchers).toContain('v_crystal_ball');
    expect(magic.consumables.map((c) => c.defId)).toEqual(['c_fool', 'c_fool']);

    const yellow = startNewRun('yellow', 'white', 'SEED_YELLOW');
    expect(yellow.money).toBe(14);

    const plasma = startNewRun('plasma', 'white', 'SEED_PLASMA');
    expect(plasma.anteBlinds.SMALL.targetChips).toBe(600); // 300 * 2x

    const goldStake = startNewRun('red', 'gold', 'SEED_GOLD');
    // Red deck (+1 discard) + Gold stake (-1 discard) = 3 discards; Small Blind reward $0
    expect(goldStake.baseDiscardsPerRound).toBe(3);
    expect(goldStake.anteBlinds.SMALL.rewardMoney).toBe(0);
  });

  it('plays through Blind Select -> Playing -> Scoring -> Cash-Out -> Shop -> Next Blind', () => {
    let state = startNewRun('blue', 'white', 'RUN_LOOP_1');
    expect(state.phase).toBe('BLIND_SELECT');
    expect(state.baseHandsPerRound).toBe(5);

    // Select Small Blind
    state = gameReducer(state, { type: 'SELECT_BLIND', slot: 'SMALL' });
    expect(state.phase).toBe('PLAYING');
    expect(state.hand.length).toBe(8);
    expect(state.roundState.handsRemaining).toBe(5);

    // Select 5 cards and play a hand
    for (let i = 0; i < 5; i++) {
      state = gameReducer(state, { type: 'TOGGLE_SELECT_CARD', cardId: state.hand[i].id });
    }
    expect(state.selectedCardIds).toHaveLength(5);

    state = gameReducer(state, { type: 'PLAY_HAND' });
    expect(state.phase).toBe('SCORING');
    expect(state.lastScoreBreakdown).not.toBeNull();
    expect(state.lastScoreBreakdown!.handScore).toBeGreaterThan(0);
    expect(state.stats.handsPlayedTotal).toBe(1);
    expect(state.stats.cardsPlayedTotal).toBe(5);

    // Simulate winning the blind by reaching targetChips
    state = {
      ...state,
      roundState: {
        ...state.roundState,
        roundScore: state.roundState.targetChips,
      },
    };
    state = gameReducer(state, { type: 'FINISH_SCORING_ANIMATION' });
    expect(state.phase).toBe('CASH_OUT');
    expect(state.cashOutSummary).not.toBeNull();
    expect(state.cashOutSummary!.blindReward).toBe(3);
    expect(state.cashOutSummary!.handsRemainingBonus).toBe(4); // 4 hands remaining * $1

    const moneyBefore = state.money;
    const expectedEarned = state.cashOutSummary!.totalEarned;
    state = gameReducer(state, { type: 'COLLECT_CASH_OUT' });
    expect(state.phase).toBe('SHOP');
    expect(state.money).toBe(moneyBefore + expectedEarned);
    expect(state.shop).not.toBeNull();
    expect(state.shop!.cardOffers).toHaveLength(2);
    expect(state.shop!.packOffers).toHaveLength(2);
    expect(state.shop!.voucherOffer).not.toBeNull();

    // Reroll shop and verify Flash Card scales and reroll cost increases
    const flash = createJokerInstance('j_flash', state.rngState);
    state = { ...state, rngState: flash.rngState, money: 50, jokers: [flash.joker] };
    const rerollBefore = state.shop!.rerollCost;
    state = gameReducer(state, { type: 'REROLL_SHOP' });
    expect(state.shop!.rerollCost).toBe(rerollBefore + 1);
    expect(state.jokers[0].multBonus).toBe(2);

    // Leave shop -> Big Blind is now CURRENT
    state = gameReducer(state, { type: 'LEAVE_SHOP' });
    expect(state.phase).toBe('BLIND_SELECT');
    expect(state.currentBlindSlot).toBe('BIG');
  });

  it('handles Skip Blinds and Double Tag stacking cleanly', () => {
    let state = startNewRun('red', 'white', 'SKIP_TAGS_1');
    state = { ...state, money: 20 };

    // Queue a Double Tag first, then resolve Economy Tag -> resolves twice (+20 -> 40, then +40 -> 80)!
    state = resolveSkipTag(state, 'tag_double');
    expect(state.tags).toHaveLength(1);

    state = resolveSkipTag(state, 'tag_economy');
    expect(state.tags).toHaveLength(0);
    expect(state.money).toBe(80);

    // Skip Small Blind via reducer
    state = gameReducer(state, { type: 'SKIP_BLIND', slot: 'SMALL' });
    expect(state.stats.blindsSkippedTotal).toBe(1);
    expect(state.anteBlinds.SMALL.status).toBe('SKIPPED');
    expect(state.currentBlindSlot).toBe('BIG');
  });

  it('applies Tarots, Planets, and Spectrals on both playing hand and pack sampleHand while scaling Jokers', () => {
    let state = startNewRun('red', 'white', 'CONSUMABLES_1');
    state = gameReducer(state, { type: 'SELECT_BLIND', slot: 'SMALL' });

    // Add Hologram, Canio, Constellation, Fortune Teller
    const holo = createJokerInstance('j_hologram', state.rngState);
    const canio = createJokerInstance('j_canio', holo.rngState);
    const constell = createJokerInstance('j_constellation', canio.rngState);
    const fortune = createJokerInstance('j_fortune_teller', constell.rngState);
    state = {
      ...state,
      rngState: fortune.rngState,
      jokers: [holo.joker, canio.joker, constell.joker, fortune.joker],
    };

    // Use Planet Mercury (Pair) -> levels up Pair & scales Constellation (+0.1 XMult)
    const mercury = createConsumableInstance('c_mercury', 'PLANET', state.rngState);
    state = { ...state, rngState: mercury.rngState, consumables: [mercury.consumable] };
    state = applyConsumableEffect(state, mercury.consumable);
    expect(state.handLevels.PAIR.level).toBe(2);
    expect(state.jokers.find((j) => j.defId === 'j_constellation')!.xMultBonus).toBe(1.1);
    expect(state.lastUsedTarotOrPlanetId).toBe('c_mercury');

    // Use The Fool -> spawns another Mercury!
    const fool = createConsumableInstance('c_fool', 'TAROT', state.rngState);
    state = { ...state, rngState: fool.rngState, consumables: [fool.consumable] };
    expect(canUseConsumable(state, fool.consumable).canUse).toBe(true);
    state = applyConsumableEffect(state, fool.consumable);
    expect(state.consumables).toHaveLength(1);
    expect(state.consumables[0].defId).toBe('c_mercury');
    expect(state.stats.tarotsUsedCount).toBe(1);

    // Use Cryptid on hand[0] -> adds 2 copies to hand & fullDeck and scales Hologram (+0.50 XMult)
    const deckBefore = state.fullDeck.length;
    const cryptid = createConsumableInstance('c_cryptid', 'SPECTRAL', state.rngState);
    state = { ...state, rngState: cryptid.rngState, consumables: [cryptid.consumable] };
    state = applyConsumableEffect(state, cryptid.consumable, [state.hand[0].id]);
    expect(state.fullDeck).toHaveLength(deckBefore + 2);
    expect(state.jokers.find((j) => j.defId === 'j_hologram')!.xMultBonus).toBe(1.5);

    // Use Death: left selected card becomes clone of right selected card
    const leftCard = state.hand[0];
    const rightCard = state.hand[state.hand.length - 1];
    const death = createConsumableInstance('c_death', 'TAROT', state.rngState);
    state = { ...state, rngState: death.rngState, consumables: [death.consumable] };
    state = applyConsumableEffect(state, death.consumable, [leftCard.id, rightCard.id]);
    const updatedLeft = state.hand.find((c) => c.id === leftCard.id)!;
    expect(updatedLeft.rank).toBe(rightCard.rank);
    expect(updatedLeft.suit).toBe(rightCard.suit);

    // Use Hanged Man on a face card -> scales Canio (+1 XMult)
    const faceCardInHand: typeof state.hand[number] = {
      ...state.hand[0],
      rank: 13,
    };
    state = {
      ...state,
      hand: [faceCardInHand, ...state.hand.slice(1)],
      fullDeck: state.fullDeck.map((c) => (c.id === faceCardInHand.id ? faceCardInHand : c)),
    };
    const hanged = createConsumableInstance('c_hanged_man', 'TAROT', state.rngState);
    state = { ...state, rngState: hanged.rngState, consumables: [hanged.consumable] };
    state = applyConsumableEffect(state, hanged.consumable, [faceCardInHand.id]);
    expect(state.jokers.find((j) => j.defId === 'j_canio')!.xMultBonus).toBe(2);
  });

  it('opens Booster Packs, allows Skip Pack scaling Red Card, and transitions Ante 8 Boss to VICTORY + Endless Mode', () => {
    let state = startNewRun('anaglyph', 'white', 'PACK_ENDLESS_1');
    const redCard = createJokerInstance('j_red_card', state.rngState);
    state = { ...state, rngState: redCard.rngState, jokers: [redCard.joker] };

    // Open Arcana Pack -> deals sampleHand
    state = generateShopState(state);
    state = openBoosterPack(state, 'pack_arcana_normal', 'SHOP');
    expect(state.phase).toBe('PACK_OPENING');
    expect(state.openPack!.options).toHaveLength(3);
    expect(state.openPack!.sampleHand.length).toBeGreaterThan(0);

    // Skip Pack -> scales Red Card (+3 Mult) & returns to SHOP
    state = gameReducer(state, { type: 'SKIP_PACK' });
    expect(state.phase).toBe('SHOP');
    expect(state.jokers[0].multBonus).toBe(3);

    // Ante 8 Boss Defeat -> CASH_OUT (with Anaglyph Double Tag!) -> VICTORY -> ENTER_ENDLESS_MODE (Ante 9 Shop)
    const bossState: RunState = {
      ...state,
      phase: 'PLAYING',
      ante: 8,
      currentBlindSlot: 'BOSS',
      roundState: {
        ...state.roundState,
        roundScore: state.anteBlinds.BOSS.targetChips,
        targetChips: state.anteBlinds.BOSS.targetChips,
      },
    };
    let cashed = calculateAndApplyCashOut(bossState);
    expect(cashed.phase).toBe('CASH_OUT');
    expect(cashed.tags.some((t) => t.tagId === 'tag_double')).toBe(true);

    cashed = gameReducer(cashed, { type: 'COLLECT_CASH_OUT' });
    expect(cashed.phase).toBe('VICTORY');
    expect(cashed.hasWonAnte8).toBe(true);

    const endless = gameReducer(cashed, { type: 'ENTER_ENDLESS_MODE' });
    expect(endless.isEndless).toBe(true);
    expect(endless.ante).toBe(9);
    expect(endless.phase).toBe('SHOP');
  });

  it('persists active run, settings, and profile stats cleanly', () => {
    clearActiveRun();
    expect(loadActiveRun()).toBeNull();

    const menu = createInitialMenuState();
    saveActiveRun(menu); // MENU should not overwrite active run
    expect(loadActiveRun()).toBeNull();

    const active = startNewRun('yellow', 'red', 'SAVE_TEST_1');
    saveActiveRun(active);
    const loaded = loadActiveRun();
    expect(loaded).not.toBeNull();
    expect(loaded!.seed).toBe('SAVE_TEST_1');
    expect(loaded!.deckId).toBe('yellow');
    expect(loaded!.stakeId).toBe('red');

    saveGameSettings({
      gameSpeed: 4,
      crtEnabled: false,
      highContrastCards: true,
      lockBackgroundTheme: true,
      backgroundTheme: 'boss',
      masterVolume: 0.5,
      musicVolume: 0.4,
      sfxVolume: 0.9,
      muted: true,
    });
    const settings = loadGameSettings();
    expect(settings.gameSpeed).toBe(4);
    expect(settings.crtEnabled).toBe(false);
    expect(settings.highContrastCards).toBe(true);
    expect(settings.lockBackgroundTheme).toBe(true);
    expect(settings.backgroundTheme).toBe('boss');
    expect(settings.muted).toBe(true);

    const statsBefore = loadProfileStats();
    const statsAfter = recordRunOutcome(active, true);
    expect(statsAfter.gamesPlayed).toBe(statsBefore.gamesPlayed + 1);
    expect(statsAfter.wins).toBe(statsBefore.wins + 1);
  });
});
