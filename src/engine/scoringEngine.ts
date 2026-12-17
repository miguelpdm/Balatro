/**
 * Authentic 6-Stage Balatro Scoring Engine (`scoringEngine.ts`).
 *
 * Implements all 6 scoring stages across all 100 Jokers in `docs/CATALOG_SPEC.md`,
 * Observatory voucher (`v_observatory`), Boss Blind modifiers (`the_psychic`, `the_eye`,
 * `the_mouth`, `the_arm`, `the_flint`, `the_tooth`, `the_ox`, `the_hook`), retriggers
 * (Red Seal, Hanging Chad, Sock & Buskin, Hack, Dusk, Mime), cycle-safe Blueprint &
 * Brainstorm copying, Plasma Deck balancing, Glass shattering, and step-by-step
 * Spanish `ScoreEvent[]` emission for animated UI + Web Audio synchronization.
 *
 * Precondition expected from `runReducer` when calling `scorePlayedHand(state)`:
 * - `state.playedCards` holds the 1..5 played cards in left-to-right order.
 * - `state.hand` holds the remaining unplayed cards held in hand.
 * - `state.roundState.handsRemaining` has ALREADY been decremented for this hand
 *   (so `handsRemaining === 0` identifies the final hand of the round for Dusk & Acrobat).
 */

import type {
  CardInstance,
  JokerInstance,
  PlanetId,
  PokerHandId,
  PokerHandLevel,
  RunState,
  ScoreBadgeColor,
  ScoreBreakdown,
  ScoreEvent,
  ScoreEventSource,
  ScoreEventType,
} from '../types/game';
import { DEFAULT_HAND_BASE_STATS, evaluatePokerHand } from './handEvaluator';
import { pickRandom, randomInt, rollChance } from './rng';
import {
  cardMatchesSuit,
  getCardBaseChips,
  getPassiveJokerFlags,
  isFaceCard,
  resolveCopiedJokerIndex,
} from './rulesHelpers';

const POKER_HAND_NAMES_ES: Record<PokerHandId, string> = {
  HIGH_CARD: 'Carta Más Alta',
  PAIR: 'Pareja',
  TWO_PAIR: 'Doble Pareja',
  THREE_OF_A_KIND: 'Trío',
  STRAIGHT: 'Escalera',
  FLUSH: 'Color',
  FULL_HOUSE: 'Full',
  FOUR_OF_A_KIND: 'Póker',
  STRAIGHT_FLUSH: 'Escalera de Color',
  FIVE_OF_A_KIND: 'Quintilla',
  FLUSH_HOUSE: 'Full de Color',
  FLUSH_FIVE: 'Quintilla de Color',
};

const PLANET_ID_BY_HAND: Record<PokerHandId, PlanetId> = {
  HIGH_CARD: 'c_pluto',
  PAIR: 'c_mercury',
  TWO_PAIR: 'c_uranus',
  THREE_OF_A_KIND: 'c_venus',
  STRAIGHT: 'c_saturn',
  FLUSH: 'c_jupiter',
  FULL_HOUSE: 'c_earth',
  FOUR_OF_A_KIND: 'c_mars',
  STRAIGHT_FLUSH: 'c_neptune',
  FIVE_OF_A_KIND: 'c_planet_x',
  FLUSH_HOUSE: 'c_ceres',
  FLUSH_FIVE: 'c_eris',
};

/**
 * Exact set of all 32 Uncommon Jokers from `docs/CATALOG_SPEC.md` (used by `j_baseball`).
 */
const UNCOMMON_JOKER_IDS: ReadonlySet<string> = new Set([
  'j_fibonacci',
  'j_bull',
  'j_bootstraps',
  'j_spare_trousers',
  'j_castle',
  'j_flash',
  'j_constellation',
  'j_hologram',
  'j_vampire',
  'j_steel_joker',
  'j_blackboard',
  'j_card_sharp',
  'j_madness',
  'j_ramen',
  'j_acrobat',
  'j_throwback',
  'j_bloodstone',
  'j_glass',
  'j_lucky_cat',
  'j_sock_and_buskin',
  'j_hack',
  'j_mime',
  'j_dusk',
  'j_four_fingers',
  'j_shortcut',
  'j_smeared',
  'j_pareidolia',
  'j_oops',
  'j_cloud_9',
  'j_rocket',
  'j_to_the_moon',
  'j_burglar',
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundMult(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function formatXMult(x: number): string {
  const r = round2(x);
  return `X${Number.isInteger(r) ? r.toFixed(0) : r} Multi`;
}

function getMostPlayedHandIds(
  handLevels: Record<PokerHandId, PokerHandLevel>
): Set<PokerHandId> {
  let maxPlayed = 0;
  for (const hl of Object.values(handLevels)) {
    if (hl.playedCount > maxPlayed) {
      maxPlayed = hl.playedCount;
    }
  }
  const result = new Set<PokerHandId>();
  if (maxPlayed <= 0) return result;
  for (const hl of Object.values(handLevels)) {
    if (hl.playedCount === maxPlayed) {
      result.add(hl.handId);
    }
  }
  return result;
}

/**
 * Executes the full 6-stage Balatro scoring pipeline for `state.playedCards`,
 * returning the step-by-step `ScoreBreakdown` and the updated `nextState`.
 */
export function scorePlayedHand(state: RunState): {
  breakdown: ScoreBreakdown;
  nextState: RunState;
} {
  let rngState = state.rngState >>> 0;
  let money = state.money;
  const startingMoney = state.money;
  let chips = 0;
  let mult = 0;

  // Shallow-cloned mutable working copies for pure functional output
  const jokers: JokerInstance[] = state.jokers.map((j) => ({
    ...j,
    counters: { ...j.counters },
  }));
  const playedCards: CardInstance[] = state.playedCards.map((c) => ({ ...c }));
  let heldCards: CardInstance[] = state.hand.map((c) => ({ ...c }));
  const discardPile: CardInstance[] = [...state.discardPile];
  let fullDeck: CardInstance[] = state.fullDeck.map((c) => ({ ...c }));
  const handLevels: Record<PokerHandId, PokerHandLevel> = { ...state.handLevels };
  for (const key of Object.keys(handLevels) as PokerHandId[]) {
    handLevels[key] = { ...handLevels[key] };
  }

  const flags = getPassiveJokerFlags(jokers, state.roundState.bossDisabled);
  const bossActive =
    state.currentBlindSlot === 'BOSS' &&
    !state.roundState.bossDisabled &&
    !flags.chicot;
  const bossId = bossActive ? state.anteBlinds.BOSS?.bossId : undefined;

  const events: ScoreEvent[] = [];
  let comboIndex = 0;

  function pushEvent(params: {
    type: ScoreEventType;
    source: ScoreEventSource;
    sourceCardId?: string;
    sourceJokerInstanceId?: string;
    copiedByJokerInstanceId?: string;
    deltaValue?: number;
    badgeText: string;
    badgeColor: ScoreBadgeColor;
    bumpCombo?: boolean;
  }): void {
    const stepIndex = events.length;
    const currentCombo = comboIndex;
    if (params.bumpCombo) {
      comboIndex += 1;
    }
    events.push({
      stepIndex,
      comboIndex: currentCombo,
      type: params.type,
      source: params.source,
      sourceCardId: params.sourceCardId,
      sourceJokerInstanceId: params.sourceJokerInstanceId,
      copiedByJokerInstanceId: params.copiedByJokerInstanceId,
      deltaValue: params.deltaValue,
      chipsAfter: chips,
      multAfter: mult,
      moneyAfter: money,
      badgeText: params.badgeText,
      badgeColor: params.badgeColor,
    });
  }

  function addChips(
    amount: number,
    source: ScoreEventSource,
    opts?: {
      sourceCardId?: string;
      sourceJokerInstanceId?: string;
      copiedByJokerInstanceId?: string;
    }
  ): void {
    if (amount === 0) return;
    chips += amount;
    pushEvent({
      type: 'CHIPS_ADD',
      source,
      sourceCardId: opts?.sourceCardId,
      sourceJokerInstanceId: opts?.sourceJokerInstanceId,
      copiedByJokerInstanceId: opts?.copiedByJokerInstanceId,
      deltaValue: amount,
      badgeText: `+${amount}`,
      badgeColor: 'blue',
      bumpCombo: true,
    });
  }

  function addMult(
    amount: number,
    source: ScoreEventSource,
    opts?: {
      sourceCardId?: string;
      sourceJokerInstanceId?: string;
      copiedByJokerInstanceId?: string;
    }
  ): void {
    if (amount === 0) return;
    mult = roundMult(mult + amount);
    pushEvent({
      type: 'MULT_ADD',
      source,
      sourceCardId: opts?.sourceCardId,
      sourceJokerInstanceId: opts?.sourceJokerInstanceId,
      copiedByJokerInstanceId: opts?.copiedByJokerInstanceId,
      deltaValue: amount,
      badgeText: `+${amount} Multi`,
      badgeColor: 'red',
      bumpCombo: true,
    });
  }

  function applyXMult(
    factor: number,
    source: ScoreEventSource,
    opts?: {
      sourceCardId?: string;
      sourceJokerInstanceId?: string;
      copiedByJokerInstanceId?: string;
      badgeText?: string;
    }
  ): void {
    if (factor <= 1) return;
    mult = roundMult(mult * factor);
    pushEvent({
      type: 'XMULT_APPLY',
      source,
      sourceCardId: opts?.sourceCardId,
      sourceJokerInstanceId: opts?.sourceJokerInstanceId,
      copiedByJokerInstanceId: opts?.copiedByJokerInstanceId,
      deltaValue: factor,
      badgeText: opts?.badgeText ?? formatXMult(factor),
      badgeColor: 'xmult',
      bumpCombo: true,
    });
  }

  function changeMoney(
    delta: number,
    source: ScoreEventSource,
    opts?: {
      sourceCardId?: string;
      sourceJokerInstanceId?: string;
      copiedByJokerInstanceId?: string;
      badgeText?: string;
    }
  ): void {
    if (delta === 0) return;
    money += delta;
    pushEvent({
      type: 'MONEY_CHANGE',
      source,
      sourceCardId: opts?.sourceCardId,
      sourceJokerInstanceId: opts?.sourceJokerInstanceId,
      copiedByJokerInstanceId: opts?.copiedByJokerInstanceId,
      deltaValue: delta,
      badgeText: opts?.badgeText ?? (delta > 0 ? `+$${delta}` : `-$${Math.abs(delta)}`),
      badgeColor: 'gold',
    });
  }

  // Helper to resolve which Joker instance a slot triggers (handling Blueprint/Brainstorm)
  function resolveSlotJoker(slotIdx: number): {
    effective: JokerInstance | null;
    copiedById?: string;
  } {
    const slotJoker = jokers[slotIdx];
    if (!slotJoker || slotJoker.debuffed) return { effective: null };
    if (slotJoker.defId === 'j_blueprint' || slotJoker.defId === 'j_brainstorm') {
      const targetIdx = resolveCopiedJokerIndex(jokers, slotIdx);
      if (targetIdx === null) return { effective: null };
      return { effective: jokers[targetIdx], copiedById: slotJoker.instanceId };
    }
    return { effective: slotJoker };
  }

  // Mark played cards as `playedThisAnte = true` in fullDeck (for The Pillar)
  const playedIdSet = new Set(playedCards.map((c) => c.id));
  fullDeck = fullDeck.map((c) =>
    playedIdSet.has(c.id) ? { ...c, playedThisAnte: true } : c
  );

  // ==========================================================================
  // STAGE 1: HAND IDENTIFICATION, BASE CHIPS/MULT & BOSS BLIND MODIFIERS
  // ==========================================================================

  const evaluatedHand = evaluatePokerHand(playedCards, handLevels, jokers);
  const handId = evaluatedHand.handId;
  const contained = new Set<PokerHandId>(evaluatedHand.containedHands);

  // Check most-played hand BEFORE incrementing playedCount (for The Ox)
  const mostPlayedBefore = getMostPlayedHandIds(handLevels);
  const wasAlreadyPlayedThisRound =
    state.roundState.handTypesPlayedThisRound.includes(handId);

  // Check Boss Blind hand-disallowing restrictions
  let disallowedByBoss = false;
  let disallowedReason: string | undefined;

  if (bossId === 'the_psychic' && playedCards.length < 5) {
    disallowedByBoss = true;
    disallowedReason = 'El Psíquico: debes jugar 5 cartas';
  } else if (bossId === 'the_eye' && wasAlreadyPlayedThisRound) {
    disallowedByBoss = true;
    disallowedReason = 'El Ojo: no puedes repetir manos en esta ronda';
  } else if (
    bossId === 'the_mouth' &&
    state.roundState.lockedHandTypeThisRound !== null &&
    state.roundState.lockedHandTypeThisRound !== handId
  ) {
    disallowedByBoss = true;
    disallowedReason = 'La Boca: solo puedes jugar un tipo de mano esta ronda';
  }

  // The Tooth (-$1 per card played) applies whenever cards are played
  if (bossId === 'the_tooth' && playedCards.length > 0) {
    const loss = playedCards.length;
    money -= loss;
    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      deltaValue: -loss,
      badgeText: `El Diente: -$${loss}`,
      badgeColor: 'gold',
    });
  }

  // The Hook (discards 2 random held cards on play)
  if (bossId === 'the_hook' && heldCards.length > 0) {
    const toDiscardCount = Math.min(2, heldCards.length);
    const hookDiscarded: CardInstance[] = [];
    for (let k = 0; k < toDiscardCount; k++) {
      const pick = pickRandom(rngState, heldCards);
      rngState = pick.rngState;
      hookDiscarded.push(pick.item);
      discardPile.push(pick.item);
      heldCards.splice(pick.index, 1);
    }

    // Authentic Balatro: Hook discards trigger per-card discard Jokers (Ramen, Castle, Yorick)
    for (const disc of hookDiscarded) {
      for (const j of jokers) {
        if (j.debuffed) continue;
        if (j.defId === 'j_ramen') {
          j.xMultBonus = Math.max(1, round2(j.xMultBonus - 0.01));
        } else if (
          j.defId === 'j_castle' &&
          cardMatchesSuit(disc, state.roundState.castleSuit, flags.smeared)
        ) {
          j.chipsBonus += 3;
        } else if (j.defId === 'j_yorick') {
          const left = (typeof j.counters.discardsLeft === 'number' ? j.counters.discardsLeft : 23) - 1;
          if (left <= 0) {
            j.xMultBonus = round2(j.xMultBonus + 1);
            j.counters.discardsLeft = 23;
          } else {
            j.counters.discardsLeft = left;
          }
        }
      }
    }

    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      deltaValue: -toDiscardCount,
      badgeText: `El Gancho: -${toDiscardCount} cartas`,
      badgeColor: 'purple',
    });
  }

  // If disallowed by Boss Blind, emit event and short-circuit with 0 points
  if (disallowedByBoss) {
    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      badgeText: disallowedReason ?? 'Mano no permitida',
      badgeColor: 'red',
    });
    pushEvent({
      type: 'HAND_TOTAL',
      source: 'HAND_BASE',
      deltaValue: 0,
      badgeText: '0 fichas',
      badgeColor: 'muted',
    });

    const breakdown: ScoreBreakdown = {
      evaluatedHand,
      disallowedByBoss: true,
      disallowedReason,
      initialChips: 0,
      initialMult: 0,
      finalChips: 0,
      finalMult: 0,
      plasmaBalanced: false,
      handScore: 0,
      moneyDelta: money - startingMoney,
      shatteredCardIds: [],
      events,
    };

    const nextState: RunState = {
      ...state,
      rngState,
      money,
      hand: heldCards,
      discardPile,
      fullDeck,
      jokers: jokers.filter((j) => !(j.defId === 'j_ramen' && j.xMultBonus <= 1)),
      roundState: {
        ...state.roundState,
        handsPlayedThisRound: state.roundState.handsPlayedThisRound + 1,
      },
      lastScoreBreakdown: breakdown,
      stats: {
        ...state.stats,
        handsPlayedTotal: state.stats.handsPlayedTotal + 1,
        cardsPlayedTotal: state.stats.cardsPlayedTotal + playedCards.length,
      },
    };

    return { breakdown, nextState };
  }

  // The Ox: playing your most played hand sets money to $0
  if (bossId === 'the_ox' && mostPlayedBefore.has(handId) && money !== 0) {
    money = 0;
    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      deltaValue: -startingMoney,
      badgeText: 'El Buey: $0',
      badgeColor: 'gold',
    });
  }

  // The Arm: decreases played poker hand level by 1 (minimum Level 1)
  const currentHandLevel = handLevels[handId];
  if (bossId === 'the_arm' && currentHandLevel.level > 1) {
    const defaults = DEFAULT_HAND_BASE_STATS[handId];
    const newLevel = currentHandLevel.level - 1;
    handLevels[handId] = {
      ...currentHandLevel,
      level: newLevel,
      chips: Math.max(
        defaults.baseChips,
        currentHandLevel.chips - defaults.levelUpChips
      ),
      mult: Math.max(
        defaults.baseMult,
        currentHandLevel.mult - defaults.levelUpMult
      ),
    };
    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      deltaValue: -1,
      badgeText: `El Brazo: Nv.${newLevel}`,
      badgeColor: 'purple',
    });
  }

  // Increment played count & unlock secret hand
  handLevels[handId] = {
    ...handLevels[handId],
    playedCount: handLevels[handId].playedCount + 1,
    unlocked: true,
  };

  chips = handLevels[handId].chips;
  mult = handLevels[handId].mult;

  const initialChipsBeforeFlint = chips;
  const initialMultBeforeFlint = mult;

  pushEvent({
    type: 'HAND_START',
    source: 'HAND_BASE',
    badgeText: `${POKER_HAND_NAMES_ES[handId]} Nv.${handLevels[handId].level}`,
    badgeColor: 'cyan',
  });

  // The Flint: halves base Chips and Mult
  if (bossId === 'the_flint') {
    chips = Math.max(1, Math.floor(chips / 2 + 0.5));
    mult = Math.max(1, Math.floor(mult / 2 + 0.5));
    pushEvent({
      type: 'BOSS_EFFECT',
      source: 'BOSS_BLIND',
      badgeText: 'El Pedernal: ÷2',
      badgeColor: 'purple',
    });
  }

  const initialChips = chips;
  const initialMult = mult;

  // ==========================================================================
  // STAGE 2: ON-PLAY JOKER TRIGGERS & PRE-SCORING SCALING (LEFT-TO-RIGHT)
  // ==========================================================================

  // Keep scoringCards synced with mutable playedCards
  const scoringIdSet = new Set(evaluatedHand.scoringCardIds);
  const scoringCards: CardInstance[] = playedCards.filter((c) => scoringIdSet.has(c.id));
  let dnaCloneSeq = 0;

  for (let i = 0; i < jokers.length; i++) {
    const slotJoker = jokers[i];
    if (slotJoker.debuffed) continue;

    // DNA is Blueprint/Brainstorm compatible on first hand with 1 card
    const { effective, copiedById } = resolveSlotJoker(i);
    if (
      effective &&
      effective.defId === 'j_dna' &&
      state.roundState.handsPlayedThisRound === 0 &&
      playedCards.length === 1
    ) {
      dnaCloneSeq += 1;
      const srcCard = playedCards[0];
      const clone: CardInstance = {
        ...srcCard,
        id: `${srcCard.id}_dna_${state.round}_${dnaCloneSeq}_${rngState}`,
        playedThisAnte: false,
      };
      heldCards.push(clone);
      fullDeck.push({ ...clone });

      pushEvent({
        type: 'CARD_CREATED',
        source: 'JOKER',
        sourceCardId: clone.id,
        sourceJokerInstanceId: effective.instanceId,
        copiedByJokerInstanceId: copiedById,
        badgeText: 'ADN: +1 copia',
        badgeColor: 'cyan',
      });

      // Trigger Hologram (+0.25 XMult per card added to deck)
      for (const holo of jokers) {
        if (!holo.debuffed && holo.defId === 'j_hologram') {
          holo.xMultBonus = round2(holo.xMultBonus + 0.25);
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: holo.instanceId,
            deltaValue: 0.25,
            badgeText: formatXMult(holo.xMultBonus),
            badgeColor: 'xmult',
          });
        }
      }
      continue;
    }

    // Self-scaling Jokers do NOT scale twice via Blueprint/Brainstorm (only their own slot scales)
    if (slotJoker.defId === 'j_blueprint' || slotJoker.defId === 'j_brainstorm') {
      continue;
    }

    switch (slotJoker.defId) {
      case 'j_green_joker':
        slotJoker.multBonus += 1;
        pushEvent({
          type: 'JOKER_SCALE',
          source: 'JOKER',
          sourceJokerInstanceId: slotJoker.instanceId,
          deltaValue: 1,
          badgeText: '+1 Multi',
          badgeColor: 'red',
        });
        break;

      case 'j_ride_the_bus': {
        const hasScoringFace = scoringCards.some((c) =>
          isFaceCard(c, flags.pareidolia)
        );
        if (hasScoringFace) {
          if (slotJoker.multBonus > 0) {
            slotJoker.multBonus = 0;
            pushEvent({
              type: 'JOKER_SCALE',
              source: 'JOKER',
              sourceJokerInstanceId: slotJoker.instanceId,
              deltaValue: 0,
              badgeText: '¡Reiniciado!',
              badgeColor: 'muted',
            });
          }
        } else {
          slotJoker.multBonus += 1;
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: slotJoker.instanceId,
            deltaValue: 1,
            badgeText: '+1 Multi',
            badgeColor: 'red',
          });
        }
        break;
      }

      case 'j_runner':
        if (contained.has('STRAIGHT')) {
          slotJoker.chipsBonus += 15;
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: slotJoker.instanceId,
            deltaValue: 15,
            badgeText: '+15 Fichas',
            badgeColor: 'blue',
          });
        }
        break;

      case 'j_square':
        if (playedCards.length === 4) {
          slotJoker.chipsBonus += 4;
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: slotJoker.instanceId,
            deltaValue: 4,
            badgeText: '+4 Fichas',
            badgeColor: 'blue',
          });
        }
        break;

      case 'j_spare_trousers':
        if (contained.has('TWO_PAIR')) {
          slotJoker.multBonus += 2;
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: slotJoker.instanceId,
            deltaValue: 2,
            badgeText: '+2 Multi',
            badgeColor: 'red',
          });
        }
        break;

      case 'j_vampire': {
        let drained = 0;
        for (const sc of scoringCards) {
          if (!sc.debuffed && sc.enhancement !== 'NONE') {
            sc.enhancement = 'NONE';
            // Persist enhancement removal to fullDeck
            const deckCard = fullDeck.find((d) => d.id === sc.id);
            if (deckCard) deckCard.enhancement = 'NONE';
            drained += 1;
          }
        }
        if (drained > 0) {
          slotJoker.xMultBonus = round2(slotJoker.xMultBonus + 0.1 * drained);
          pushEvent({
            type: 'JOKER_SCALE',
            source: 'JOKER',
            sourceJokerInstanceId: slotJoker.instanceId,
            deltaValue: round2(0.1 * drained),
            badgeText: formatXMult(slotJoker.xMultBonus),
            badgeColor: 'xmult',
          });
        }
        break;
      }

      default:
        break;
    }
  }

  // ==========================================================================
  // STAGE 3: SCORED PLAYED CARDS LEFT-TO-RIGHT WITH RETRIGGERS
  // ==========================================================================

  const firstScoringFaceCard = scoringCards.find(
    (c) => !c.debuffed && isFaceCard(c, flags.pareidolia)
  );
  const firstScoringFaceCardId = firstScoringFaceCard?.id ?? null;

  for (let cardIdx = 0; cardIdx < scoringCards.length; cardIdx++) {
    const card = scoringCards[cardIdx];

    if (card.debuffed) {
      pushEvent({
        type: 'CARD_DEBUFFED',
        source: 'PLAYED_CARD',
        sourceCardId: card.id,
        badgeText: '¡Debilitada!',
        badgeColor: 'muted',
      });
      continue;
    }

    // Build retrigger sources list for this scoring card
    const retriggerSources: Array<{
      source: ScoreEventSource;
      jokerId?: string;
      copiedById?: string;
    }> = [];

    if (card.seal === 'RED') {
      retriggerSources.push({ source: 'PLAYED_CARD' });
    }

    for (let jIdx = 0; jIdx < jokers.length; jIdx++) {
      const { effective, copiedById } = resolveSlotJoker(jIdx);
      if (!effective) continue;

      if (effective.defId === 'j_hanging_chad' && cardIdx === 0) {
        retriggerSources.push({
          source: 'JOKER',
          jokerId: effective.instanceId,
          copiedById,
        });
        retriggerSources.push({
          source: 'JOKER',
          jokerId: effective.instanceId,
          copiedById,
        });
      } else if (
        effective.defId === 'j_sock_and_buskin' &&
        isFaceCard(card, flags.pareidolia)
      ) {
        retriggerSources.push({
          source: 'JOKER',
          jokerId: effective.instanceId,
          copiedById,
        });
      } else if (
        effective.defId === 'j_hack' &&
        card.enhancement !== 'STONE' &&
        (card.rank === 2 || card.rank === 3 || card.rank === 4 || card.rank === 5)
      ) {
        retriggerSources.push({
          source: 'JOKER',
          jokerId: effective.instanceId,
          copiedById,
        });
      } else if (
        effective.defId === 'j_dusk' &&
        state.roundState.handsRemaining === 0
      ) {
        retriggerSources.push({
          source: 'JOKER',
          jokerId: effective.instanceId,
          copiedById,
        });
      }
    }

    const totalTriggers = 1 + retriggerSources.length;

    for (let t = 0; t < totalTriggers; t++) {
      if (t > 0) {
        const src = retriggerSources[t - 1];
        pushEvent({
          type: 'RETRIGGER',
          source: src.source,
          sourceCardId: card.id,
          sourceJokerInstanceId: src.jokerId,
          copiedByJokerInstanceId: src.copiedById,
          badgeText: '¡De nuevo!',
          badgeColor: 'purple',
        });
      }

      // 3a. Card base chips + permanent bonusChips
      const cardChips = getCardBaseChips(card) + card.bonusChips;
      addChips(cardChips, 'PLAYED_CARD', { sourceCardId: card.id });

      // 3b. Card Enhancement
      switch (card.enhancement) {
        case 'BONUS':
          addChips(30, 'PLAYED_CARD', { sourceCardId: card.id });
          break;
        case 'MULT':
          addMult(4, 'PLAYED_CARD', { sourceCardId: card.id });
          break;
        case 'GLASS':
          applyXMult(2, 'PLAYED_CARD', { sourceCardId: card.id });
          break;
        case 'LUCKY': {
          const multRoll = rollChance(rngState, 1, 5, flags.oopsCount);
          rngState = multRoll.rngState;
          let luckyHits = 0;
          if (multRoll.hit) {
            luckyHits += 1;
            addMult(20, 'PLAYED_CARD', { sourceCardId: card.id });
          }
          const moneyRoll = rollChance(rngState, 1, 15, flags.oopsCount);
          rngState = moneyRoll.rngState;
          if (moneyRoll.hit) {
            luckyHits += 1;
            changeMoney(20, 'PLAYED_CARD', { sourceCardId: card.id });
          }
          if (luckyHits > 0) {
            for (const cat of jokers) {
              if (!cat.debuffed && cat.defId === 'j_lucky_cat') {
                cat.xMultBonus = round2(cat.xMultBonus + 0.25 * luckyHits);
                pushEvent({
                  type: 'JOKER_SCALE',
                  source: 'JOKER',
                  sourceJokerInstanceId: cat.instanceId,
                  deltaValue: round2(0.25 * luckyHits),
                  badgeText: formatXMult(cat.xMultBonus),
                  badgeColor: 'xmult',
                });
              }
            }
          }
          break;
        }
        default:
          break;
      }

      // 3c. Gold Seal (+$3)
      if (card.seal === 'GOLD') {
        changeMoney(3, 'PLAYED_CARD', { sourceCardId: card.id });
      }

      // 3d. Card Edition (Foil / Holo / Polychrome)
      if (card.edition === 'FOIL') {
        addChips(50, 'PLAYED_CARD', { sourceCardId: card.id });
      } else if (card.edition === 'HOLO') {
        addMult(10, 'PLAYED_CARD', { sourceCardId: card.id });
      } else if (card.edition === 'POLYCHROME') {
        applyXMult(1.5, 'PLAYED_CARD', { sourceCardId: card.id });
      }

      // 3e. Per-Scored-Card Jokers left-to-right
      for (let jIdx = 0; jIdx < jokers.length; jIdx++) {
        const { effective, copiedById } = resolveSlotJoker(jIdx);
        if (!effective) continue;

        const jOpts = {
          sourceCardId: card.id,
          sourceJokerInstanceId: effective.instanceId,
          copiedByJokerInstanceId: copiedById,
        };

        switch (effective.defId) {
          case 'j_greedy_joker':
            if (cardMatchesSuit(card, 'DIAMONDS', flags.smeared)) {
              addMult(3, 'JOKER', jOpts);
            }
            break;
          case 'j_lusty_joker':
            if (cardMatchesSuit(card, 'HEARTS', flags.smeared)) {
              addMult(3, 'JOKER', jOpts);
            }
            break;
          case 'j_wrathful_joker':
            if (cardMatchesSuit(card, 'SPADES', flags.smeared)) {
              addMult(3, 'JOKER', jOpts);
            }
            break;
          case 'j_gluttonous_joker':
            if (cardMatchesSuit(card, 'CLUBS', flags.smeared)) {
              addMult(3, 'JOKER', jOpts);
            }
            break;
          case 'j_fibonacci':
            if (
              card.enhancement !== 'STONE' &&
              (card.rank === 14 ||
                card.rank === 2 ||
                card.rank === 3 ||
                card.rank === 5 ||
                card.rank === 8)
            ) {
              addMult(8, 'JOKER', jOpts);
            }
            break;
          case 'j_scary_face':
            if (isFaceCard(card, flags.pareidolia)) {
              addChips(30, 'JOKER', jOpts);
            }
            break;
          case 'j_even_steven':
            if (
              card.enhancement !== 'STONE' &&
              (card.rank === 2 ||
                card.rank === 4 ||
                card.rank === 6 ||
                card.rank === 8 ||
                card.rank === 10)
            ) {
              addMult(4, 'JOKER', jOpts);
            }
            break;
          case 'j_odd_todd':
            if (
              card.enhancement !== 'STONE' &&
              (card.rank === 14 ||
                card.rank === 3 ||
                card.rank === 5 ||
                card.rank === 7 ||
                card.rank === 9)
            ) {
              addChips(31, 'JOKER', jOpts);
            }
            break;
          case 'j_scholar':
            if (card.enhancement !== 'STONE' && card.rank === 14) {
              addChips(20, 'JOKER', jOpts);
              addMult(4, 'JOKER', jOpts);
            }
            break;
          case 'j_walkie_talkie':
            if (card.enhancement !== 'STONE' && (card.rank === 10 || card.rank === 4)) {
              addChips(10, 'JOKER', jOpts);
              addMult(4, 'JOKER', jOpts);
            }
            break;
          case 'j_smiley':
            if (isFaceCard(card, flags.pareidolia)) {
              addMult(5, 'JOKER', jOpts);
            }
            break;
          case 'j_wee':
            if (!copiedById && card.enhancement !== 'STONE' && card.rank === 2) {
              effective.chipsBonus += 8;
              pushEvent({
                type: 'JOKER_SCALE',
                source: 'JOKER',
                sourceCardId: card.id,
                sourceJokerInstanceId: effective.instanceId,
                deltaValue: 8,
                badgeText: '+8 Fichas',
                badgeColor: 'blue',
              });
            }
            break;
          case 'j_photograph':
            if (card.id === firstScoringFaceCardId) {
              applyXMult(2, 'JOKER', jOpts);
            }
            break;
          case 'j_ancient':
            if (cardMatchesSuit(card, state.roundState.ancientJokerSuit, flags.smeared)) {
              applyXMult(1.5, 'JOKER', jOpts);
            }
            break;
          case 'j_triboulet':
            if (card.enhancement !== 'STONE' && (card.rank === 13 || card.rank === 12)) {
              applyXMult(2, 'JOKER', jOpts);
            }
            break;
          case 'j_bloodstone':
            if (cardMatchesSuit(card, 'HEARTS', flags.smeared)) {
              const roll = rollChance(rngState, 1, 2, flags.oopsCount);
              rngState = roll.rngState;
              if (roll.hit) {
                applyXMult(1.5, 'JOKER', jOpts);
              }
            }
            break;
          default:
            break;
        }
      }
    }
  }

  // ==========================================================================
  // STAGE 4: HELD-IN-HAND CARDS LEFT-TO-RIGHT WITH RETRIGGERS (RED SEAL / MIME)
  // ==========================================================================

  // Identify lowest-rank non-Stone card in hand for Raised Fist (rightmost tie-breaker)
  let raisedFistTargetCard: CardInstance | null = null;
  for (const hc of heldCards) {
    if (hc.enhancement === 'STONE') continue;
    if (
      raisedFistTargetCard === null ||
      hc.rank <= raisedFistTargetCard.rank
    ) {
      raisedFistTargetCard = hc;
    }
  }
  const raisedFistTargetId = raisedFistTargetCard?.id ?? null;

  const hasAnyRaisedFist = jokers.some((_, idx) => {
    const r = resolveSlotJoker(idx);
    return r.effective?.defId === 'j_raised_fist';
  });
  const hasAnyBaron = jokers.some((_, idx) => {
    const r = resolveSlotJoker(idx);
    return r.effective?.defId === 'j_baron';
  });

  for (const card of heldCards) {
    if (card.debuffed) continue;

    const triggersSteel = card.enhancement === 'STEEL';
    const triggersRaisedFist = hasAnyRaisedFist && card.id === raisedFistTargetId;
    const triggersBaron =
      hasAnyBaron && card.enhancement !== 'STONE' && card.rank === 13;

    if (!triggersSteel && !triggersRaisedFist && !triggersBaron) {
      continue;
    }

    const heldRetriggers = (card.seal === 'RED' ? 1 : 0) + flags.mimeCount;
    const totalHeldTriggers = 1 + heldRetriggers;

    for (let t = 0; t < totalHeldTriggers; t++) {
      if (t > 0) {
        pushEvent({
          type: 'RETRIGGER',
          source: 'HELD_CARD',
          sourceCardId: card.id,
          badgeText: '¡De nuevo!',
          badgeColor: 'purple',
        });
      }

      if (triggersSteel) {
        applyXMult(1.5, 'HELD_CARD', { sourceCardId: card.id });
      }

      for (let jIdx = 0; jIdx < jokers.length; jIdx++) {
        const { effective, copiedById } = resolveSlotJoker(jIdx);
        if (!effective) continue;

        const jOpts = {
          sourceCardId: card.id,
          sourceJokerInstanceId: effective.instanceId,
          copiedByJokerInstanceId: copiedById,
        };

        if (effective.defId === 'j_raised_fist' && card.id === raisedFistTargetId) {
          addMult(2 * getCardBaseChips(card), 'JOKER', jOpts);
        } else if (
          effective.defId === 'j_baron' &&
          card.enhancement !== 'STONE' &&
          card.rank === 13
        ) {
          applyXMult(1.5, 'JOKER', jOpts);
        }
      }
    }
  }

  // ==========================================================================
  // STAGE 5: INDEPENDENT JOKERS LEFT-TO-RIGHT + EDITIONS + BASEBALL + OBSERVATORY
  // ==========================================================================

  // Pre-collect Baseball Card instances (including Blueprint/Brainstorm copying Baseball Card)
  const baseballTriggers: Array<{ effective: JokerInstance; copiedById?: string }> = [];
  for (let jIdx = 0; jIdx < jokers.length; jIdx++) {
    const { effective, copiedById } = resolveSlotJoker(jIdx);
    if (effective && effective.defId === 'j_baseball') {
      baseballTriggers.push({ effective, copiedById });
    }
  }

  for (let jIdx = 0; jIdx < jokers.length; jIdx++) {
    const slotJoker = jokers[jIdx];
    if (slotJoker.debuffed) continue;

    // 5a. Joker's OWN Foil / Holographic edition
    if (slotJoker.edition === 'FOIL') {
      addChips(50, 'JOKER', { sourceJokerInstanceId: slotJoker.instanceId });
    } else if (slotJoker.edition === 'HOLO') {
      addMult(10, 'JOKER', { sourceJokerInstanceId: slotJoker.instanceId });
    }

    // 5b. Main independent Joker effect (resolving Blueprint/Brainstorm)
    const { effective, copiedById } = resolveSlotJoker(jIdx);
    if (effective) {
      const jOpts = {
        sourceJokerInstanceId: effective.instanceId,
        copiedByJokerInstanceId: copiedById,
      };

      switch (effective.defId) {
        case 'j_joker':
          addMult(4, 'JOKER', jOpts);
          break;
        case 'j_jolly':
          if (contained.has('PAIR')) addMult(8, 'JOKER', jOpts);
          break;
        case 'j_zany':
          if (contained.has('THREE_OF_A_KIND')) addMult(12, 'JOKER', jOpts);
          break;
        case 'j_mad':
          if (contained.has('TWO_PAIR')) addMult(10, 'JOKER', jOpts);
          break;
        case 'j_crazy':
          if (contained.has('STRAIGHT')) addMult(12, 'JOKER', jOpts);
          break;
        case 'j_droll':
          if (contained.has('FLUSH')) addMult(10, 'JOKER', jOpts);
          break;
        case 'j_sly':
          if (contained.has('PAIR')) addChips(50, 'JOKER', jOpts);
          break;
        case 'j_wily':
          if (contained.has('THREE_OF_A_KIND')) addChips(100, 'JOKER', jOpts);
          break;
        case 'j_clever':
          if (contained.has('TWO_PAIR')) addChips(80, 'JOKER', jOpts);
          break;
        case 'j_devious':
          if (contained.has('STRAIGHT')) addChips(100, 'JOKER', jOpts);
          break;
        case 'j_crafty':
          if (contained.has('FLUSH')) addChips(80, 'JOKER', jOpts);
          break;
        case 'j_half':
          if (playedCards.length <= 3) addMult(20, 'JOKER', jOpts);
          break;
        case 'j_banner':
          if (state.roundState.discardsRemaining > 0) {
            addChips(30 * state.roundState.discardsRemaining, 'JOKER', jOpts);
          }
          break;
        case 'j_mystic_summit':
          if (state.roundState.discardsRemaining === 0) {
            addMult(15, 'JOKER', jOpts);
          }
          break;
        case 'j_misprint': {
          const roll = randomInt(rngState, 0, 23);
          rngState = roll.rngState;
          if (roll.value > 0) {
            addMult(roll.value, 'JOKER', jOpts);
          }
          break;
        }
        case 'j_abstract':
          addMult(3 * jokers.length, 'JOKER', jOpts);
          break;
        case 'j_popcorn':
          if (effective.multBonus > 0) addMult(effective.multBonus, 'JOKER', jOpts);
          break;
        case 'j_gros_michel':
          addMult(15, 'JOKER', jOpts);
          break;
        case 'j_ice_cream':
          if (effective.chipsBonus > 0) addChips(effective.chipsBonus, 'JOKER', jOpts);
          break;
        case 'j_blue_joker':
          if (state.drawPile.length > 0) {
            addChips(2 * state.drawPile.length, 'JOKER', jOpts);
          }
          break;
        case 'j_stuntman':
          addChips(250, 'JOKER', jOpts);
          break;
        case 'j_bull': {
          const bonus = 2 * Math.max(0, money);
          if (bonus > 0) addChips(bonus, 'JOKER', jOpts);
          break;
        }
        case 'j_bootstraps': {
          const bonus = 2 * Math.floor(Math.max(0, money) / 5);
          if (bonus > 0) addMult(bonus, 'JOKER', jOpts);
          break;
        }
        case 'j_green_joker':
        case 'j_ride_the_bus':
        case 'j_spare_trousers':
        case 'j_red_card':
        case 'j_flash':
          if (effective.multBonus > 0) addMult(effective.multBonus, 'JOKER', jOpts);
          break;
        case 'j_supernova':
          if (handLevels[handId].playedCount > 0) {
            addMult(handLevels[handId].playedCount, 'JOKER', jOpts);
          }
          break;
        case 'j_runner':
        case 'j_square':
        case 'j_wee':
        case 'j_castle':
          if (effective.chipsBonus > 0) addChips(effective.chipsBonus, 'JOKER', jOpts);
          break;
        case 'j_fortune_teller':
          if (state.stats.tarotsUsedCount > 0) {
            addMult(state.stats.tarotsUsedCount, 'JOKER', jOpts);
          }
          break;
        case 'j_swashbuckler': {
          const sum = jokers.reduce(
            (acc, j) => acc + (j.instanceId === effective.instanceId ? 0 : j.sellValue),
            0
          );
          if (sum > 0) addMult(sum, 'JOKER', jOpts);
          break;
        }
        case 'j_constellation':
        case 'j_hologram':
        case 'j_vampire':
        case 'j_madness':
        case 'j_ramen':
        case 'j_canio':
        case 'j_yorick':
        case 'j_glass':
        case 'j_lucky_cat':
          if (effective.xMultBonus > 1) {
            applyXMult(effective.xMultBonus, 'JOKER', jOpts);
          }
          break;
        case 'j_steel_joker': {
          const steelCount = fullDeck.filter((c) => c.enhancement === 'STEEL').length;
          if (steelCount > 0) {
            applyXMult(round2(1 + 0.2 * steelCount), 'JOKER', jOpts);
          }
          break;
        }
        case 'j_blackboard': {
          const allBlack = heldCards.every(
            (c) =>
              c.enhancement !== 'STONE' &&
              (c.enhancement === 'WILD' ||
                c.suit === 'SPADES' ||
                c.suit === 'CLUBS')
          );
          if (allBlack) {
            applyXMult(3, 'JOKER', jOpts);
          }
          break;
        }
        case 'j_cavendish':
          applyXMult(3, 'JOKER', jOpts);
          break;
        case 'j_card_sharp':
          if (wasAlreadyPlayedThisRound) {
            applyXMult(3, 'JOKER', jOpts);
          }
          break;
        case 'j_acrobat':
          if (state.roundState.handsRemaining === 0) {
            applyXMult(3, 'JOKER', jOpts);
          }
          break;
        case 'j_duo':
          if (contained.has('PAIR')) applyXMult(2, 'JOKER', jOpts);
          break;
        case 'j_trio':
          if (contained.has('THREE_OF_A_KIND')) applyXMult(3, 'JOKER', jOpts);
          break;
        case 'j_family':
          if (contained.has('FOUR_OF_A_KIND')) applyXMult(4, 'JOKER', jOpts);
          break;
        case 'j_order':
          if (contained.has('STRAIGHT')) applyXMult(3, 'JOKER', jOpts);
          break;
        case 'j_tribe':
          if (contained.has('FLUSH')) applyXMult(2, 'JOKER', jOpts);
          break;
        case 'j_drivers_license': {
          const enhancedCount = fullDeck.filter((c) => c.enhancement !== 'NONE').length;
          if (enhancedCount >= 16) {
            applyXMult(3, 'JOKER', jOpts);
          }
          break;
        }
        case 'j_throwback': {
          const factor = round2(1 + 0.25 * state.stats.blindsSkippedTotal);
          if (factor > 1) {
            applyXMult(factor, 'JOKER', jOpts);
          }
          break;
        }
        default:
          break;
      }
    }

    // 5c. Baseball Card triggers X1.5 on each Uncommon Joker in left-to-right order
    if (UNCOMMON_JOKER_IDS.has(slotJoker.defId) && baseballTriggers.length > 0) {
      for (const bb of baseballTriggers) {
        applyXMult(1.5, 'JOKER', {
          sourceJokerInstanceId: bb.effective.instanceId,
          copiedByJokerInstanceId: bb.copiedById,
        });
      }
    }

    // 5d. Joker's OWN Polychrome edition (after its own effect)
    if (slotJoker.edition === 'POLYCHROME') {
      applyXMult(1.5, 'JOKER', { sourceJokerInstanceId: slotJoker.instanceId });
    }
  }

  // 5e. Observatory Voucher (`v_observatory`): X1.5 Mult per matching Planet in consumables
  if (state.vouchers.includes('v_observatory')) {
    const targetPlanetId = PLANET_ID_BY_HAND[handId];
    for (const cons of state.consumables) {
      if (cons.type === 'PLANET' && cons.defId === targetPlanetId) {
        applyXMult(1.5, 'DECK', { badgeText: 'Observatorio X1.5' });
      }
    }
  }

  // ==========================================================================
  // STAGE 6: FINAL SCORE, PLASMA DECK BALANCING & POST-HAND CLEANUP
  // ==========================================================================

  let plasmaBalanced = false;
  if (state.deckId === 'plasma') {
    const balanced = Math.floor((chips + mult) / 2);
    chips = balanced;
    mult = balanced;
    plasmaBalanced = true;
    pushEvent({
      type: 'PLASMA_BALANCE',
      source: 'DECK',
      deltaValue: balanced,
      badgeText: `Plasma: ${balanced} × ${balanced}`,
      badgeColor: 'purple',
    });
  }

  const handScore = Math.floor(chips * mult);

  pushEvent({
    type: 'HAND_TOTAL',
    source: 'HAND_BASE',
    deltaValue: handScore,
    badgeText: `${handScore.toLocaleString('es-ES')} fichas`,
    badgeColor: 'cyan',
  });

  // Glass Card shattering (1 in 4 per scored non-debuffed Glass Card)
  const shatteredCardIds: string[] = [];
  for (const sc of scoringCards) {
    if (!sc.debuffed && sc.enhancement === 'GLASS') {
      const breakRoll = rollChance(rngState, 1, 4, flags.oopsCount);
      rngState = breakRoll.rngState;
      if (breakRoll.hit) {
        shatteredCardIds.push(sc.id);
        fullDeck = fullDeck.filter((d) => d.id !== sc.id);
        pushEvent({
          type: 'GLASS_SHATTER',
          source: 'PLAYED_CARD',
          sourceCardId: sc.id,
          badgeText: '¡Vidrio roto!',
          badgeColor: 'red',
        });

        // Scale Glass Joker (+0.75 XMult) and Canio (+1 XMult if face card)
        for (const j of jokers) {
          if (j.debuffed) continue;
          if (j.defId === 'j_glass') {
            j.xMultBonus = round2(j.xMultBonus + 0.75);
            pushEvent({
              type: 'JOKER_SCALE',
              source: 'JOKER',
              sourceJokerInstanceId: j.instanceId,
              deltaValue: 0.75,
              badgeText: formatXMult(j.xMultBonus),
              badgeColor: 'xmult',
            });
          } else if (j.defId === 'j_canio' && isFaceCard(sc, flags.pareidolia)) {
            j.xMultBonus = round2(j.xMultBonus + 1);
            pushEvent({
              type: 'JOKER_SCALE',
              source: 'JOKER',
              sourceJokerInstanceId: j.instanceId,
              deltaValue: 1,
              badgeText: formatXMult(j.xMultBonus),
              badgeColor: 'xmult',
            });
          }
        }
      }
    }
  }

  // Post-hand Ice Cream decay (-5 Chips per hand played; melts at <= 0) & Ramen check
  const survivingJokers = jokers.filter((j) => {
    if (j.defId === 'j_ice_cream' && !j.debuffed) {
      j.chipsBonus -= 5;
      return j.chipsBonus > 0;
    }
    if (j.defId === 'j_ramen' && j.xMultBonus <= 1) {
      return false;
    }
    return true;
  });

  const nextHandTypesPlayed = wasAlreadyPlayedThisRound
    ? state.roundState.handTypesPlayedThisRound
    : [...state.roundState.handTypesPlayedThisRound, handId];

  const breakdown: ScoreBreakdown = {
    evaluatedHand: {
      ...evaluatedHand,
      baseChips: initialChipsBeforeFlint,
      baseMult: initialMultBeforeFlint,
      level: handLevels[handId].level,
    },
    disallowedByBoss: false,
    initialChips,
    initialMult,
    finalChips: chips,
    finalMult: mult,
    plasmaBalanced,
    handScore,
    moneyDelta: money - startingMoney,
    shatteredCardIds,
    events,
  };

  const isNewBest = handScore > state.stats.bestHandScore;

  const nextState: RunState = {
    ...state,
    rngState,
    money,
    hand: heldCards,
    playedCards,
    discardPile,
    fullDeck,
    jokers: survivingJokers,
    handLevels,
    roundState: {
      ...state.roundState,
      roundScore: state.roundState.roundScore + handScore,
      handsPlayedThisRound: state.roundState.handsPlayedThisRound + 1,
      handTypesPlayedThisRound: nextHandTypesPlayed,
      lockedHandTypeThisRound: state.roundState.lockedHandTypeThisRound ?? handId,
      lastPlayedHandId: handId,
    },
    lastScoreBreakdown: breakdown,
    stats: {
      ...state.stats,
      bestHandScore: isNewBest ? handScore : state.stats.bestHandScore,
      bestHandName: isNewBest ? POKER_HAND_NAMES_ES[handId] : state.stats.bestHandName,
      handsPlayedTotal: state.stats.handsPlayedTotal + 1,
      cardsPlayedTotal: state.stats.cardsPlayedTotal + playedCards.length,
    },
  };

  return { breakdown, nextState };
}
