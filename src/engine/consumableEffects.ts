import {
  CONSUMABLES_BY_ID,
  JOKERS,
  JOKERS_BY_ID,
  PLANETS,
  PLANETS_BY_ID,
  POKER_HANDS_BY_ID,
  SPECTRALS_BY_ID,
  TAROTS,
  TAROTS_BY_ID,
} from '../data';
import type {
  BossBlindId,
  CardEdition,
  CardInstance,
  ConsumableInstance,
  ConsumableType,
  Enhancement,
  JokerEdition,
  JokerInstance,
  JokerRarity,
  PokerHandId,
  PokerHandLevel,
  Rank,
  RunState,
  Suit,
} from '../types/game';
import { nextRandom, pickRandom, randomInt, rollChance, shuffleCards } from './rng';
import {
  getEffectiveHandSize,
  getEffectiveMaxConsumables,
  getEffectiveMaxJokers,
  isFaceCard,
  refreshCardDebuffs,
} from './rulesHelpers';
import { markDiscovered } from './storage';

const ALL_SUITS: readonly Suit[] = ['SPADES', 'HEARTS', 'CLUBS', 'DIAMONDS'];
const ALL_RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const FACE_RANKS: readonly Rank[] = [11, 12, 13];
const NUMBERED_RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const NON_NONE_ENHANCEMENTS: readonly Enhancement[] = [
  'BONUS',
  'MULT',
  'WILD',
  'GLASS',
  'STEEL',
  'STONE',
  'GOLD',
  'LUCKY',
];

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function makeUid(rngState: number, prefix: string): { id: string; rngState: number } {
  const r1 = nextRandom(rngState);
  const r2 = nextRandom(r1.rngState);
  const token =
    Math.floor(r1.value * 0xffffff)
      .toString(36)
      .padStart(4, '0') +
    Math.floor(r2.value * 0xffffff)
      .toString(36)
      .padStart(4, '0');
  return { id: `${prefix}_${token}`, rngState: r2.rngState };
}

export function getEditionCostBonus(edition: JokerEdition | CardEdition): number {
  switch (edition) {
    case 'FOIL':
      return 2;
    case 'HOLO':
      return 3;
    case 'POLYCHROME':
      return 5;
    case 'NEGATIVE':
      return 5;
    default:
      return 0;
  }
}

export function getDiscountFactor(vouchers: readonly string[]): number {
  if (vouchers.includes('v_liquidation')) return 0.5;
  if (vouchers.includes('v_clearance_sale')) return 0.75;
  return 1;
}

export function createJokerInstance(
  defId: string,
  rngState: number,
  options?: {
    edition?: JokerEdition;
    eternal?: boolean;
    perishable?: boolean;
    rental?: boolean;
    discountFactor?: number;
  }
): { joker: JokerInstance; buyCost: number; rngState: number } {
  const def = JOKERS_BY_ID[defId];
  const uid = makeUid(rngState, 'jkr');
  const edition: JokerEdition = options?.edition ?? 'NONE';
  const discountFactor = options?.discountFactor ?? 1;
  const rawCost = (def?.cost ?? 4) + getEditionCostBonus(edition);
  const buyCost = options?.rental ? 1 : Math.max(1, Math.floor(rawCost * discountFactor));
  const sellValue = Math.max(1, Math.floor(buyCost / 2));

  // Canonical initial states for stateful Jokers
  let chipsBonus = def?.initialState?.chipsBonus ?? 0;
  let multBonus = def?.initialState?.multBonus ?? 0;
  let xMultBonus = def?.initialState?.xMultBonus ?? 1;
  const counters: Record<string, number | string> = { ...(def?.initialState?.counters ?? {}) };

  if (defId === 'j_popcorn' && multBonus === 0) multBonus = 20;
  if (defId === 'j_ice_cream' && chipsBonus === 0) chipsBonus = 100;
  if (defId === 'j_ramen' && xMultBonus <= 1) xMultBonus = 2;
  if (defId === 'j_yorick' && counters.discardsLeft === undefined) counters.discardsLeft = 23;
  if (defId === 'j_rocket' && counters.payout === undefined) counters.payout = 1;

  const perishable = Boolean(options?.perishable);

  const joker: JokerInstance = {
    instanceId: uid.id,
    defId,
    edition,
    sellValue,
    chipsBonus,
    multBonus,
    xMultBonus,
    counters,
    eternal: Boolean(options?.eternal),
    perishable,
    perishableRoundsLeft: perishable ? 5 : undefined,
    rental: Boolean(options?.rental),
    debuffed: false,
    faceDown: false,
  };

  markDiscovered([defId]);

  return { joker, buyCost, rngState: uid.rngState };
}

export function createConsumableInstance(
  defId: string,
  type: ConsumableType,
  rngState: number,
  options?: {
    edition?: 'NONE' | 'NEGATIVE';
    discountFactor?: number;
  }
): { consumable: ConsumableInstance; buyCost: number; rngState: number } {
  const def = CONSUMABLES_BY_ID[defId];
  const uid = makeUid(rngState, 'cns');
  const edition = options?.edition ?? 'NONE';
  const discountFactor = options?.discountFactor ?? 1;
  const rawCost = (def?.cost ?? (type === 'SPECTRAL' ? 4 : 3)) + (edition === 'NEGATIVE' ? 5 : 0);
  const buyCost = Math.max(1, Math.floor(rawCost * discountFactor));
  const sellValue = Math.max(1, Math.floor(buyCost / 2));

  markDiscovered([defId]);

  return {
    consumable: {
      instanceId: uid.id,
      defId,
      type,
      edition,
      sellValue,
    },
    buyCost,
    rngState: uid.rngState,
  };
}

export function getOopsAll6sCount(jokers: readonly JokerInstance[]): number {
  return jokers.filter((j) => !j.debuffed && j.defId === 'j_oops').length;
}

export function hasPareidoliaActive(jokers: readonly JokerInstance[]): boolean {
  return jokers.some((j) => !j.debuffed && j.defId === 'j_pareidolia');
}

export function hasShowmanActive(jokers: readonly JokerInstance[]): boolean {
  return jokers.some((j) => !j.debuffed && j.defId === 'j_showman');
}

export function isJokerEligibleForPool(defId: string, state: RunState): boolean {
  const def = JOKERS_BY_ID[defId];
  if (!def || def.rarity === 'LEGENDARY') return false;

  if (defId === 'j_gros_michel' && state.grosMichelExtinct) return false;
  if (defId === 'j_cavendish' && !state.grosMichelExtinct) return false;

  if (defId === 'j_steel_joker') {
    return state.fullDeck.some((c) => c.enhancement === 'STEEL');
  }
  if (defId === 'j_glass' || defId === 'j_glass_joker') {
    return state.fullDeck.some((c) => c.enhancement === 'GLASS');
  }
  if (defId === 'j_lucky_cat') {
    return state.fullDeck.some((c) => c.enhancement === 'LUCKY');
  }
  if (defId === 'j_stone' || defId === 'j_stone_joker') {
    return state.fullDeck.some((c) => c.enhancement === 'STONE');
  }
  if (defId === 'j_golden_ticket') {
    return state.fullDeck.some((c) => c.enhancement === 'GOLD');
  }

  if (!hasShowmanActive(state.jokers)) {
    if (state.jokers.some((j) => j.defId === defId)) return false;
  }

  return true;
}

export function pickEligibleJokerDefId(
  state: RunState,
  rngState: number,
  forcedRarity?: JokerRarity,
  excludeIds?: ReadonlySet<string>
): { defId: string; rngState: number } {
  let rng = rngState;
  let targetRarity: JokerRarity = forcedRarity ?? 'COMMON';

  if (!forcedRarity) {
    const roll = nextRandom(rng);
    rng = roll.rngState;
    if (roll.value < 0.7) targetRarity = 'COMMON';
    else if (roll.value < 0.95) targetRarity = 'UNCOMMON';
    else targetRarity = 'RARE';
  }

  let pool = JOKERS.filter(
    (j) =>
      j.rarity === targetRarity &&
      !excludeIds?.has(j.id) &&
      (targetRarity === 'LEGENDARY'
        ? hasShowmanActive(state.jokers) || !state.jokers.some((owned) => owned.defId === j.id)
        : isJokerEligibleForPool(j.id, state))
  );

  if (pool.length === 0 && targetRarity !== 'LEGENDARY') {
    pool = JOKERS.filter((j) => j.rarity !== 'LEGENDARY' && !excludeIds?.has(j.id) && isJokerEligibleForPool(j.id, state));
  }
  if (pool.length === 0) {
    pool = JOKERS.filter((j) => j.rarity === (forcedRarity ?? 'COMMON'));
  }

  const picked = pickRandom(rng, pool);
  return { defId: picked.item.id, rngState: picked.rngState };
}

export function rollWheelOrAuraEdition(rngState: number): { edition: 'FOIL' | 'HOLO' | 'POLYCHROME'; rngState: number } {
  const r = nextRandom(rngState);
  if (r.value < 0.5) return { edition: 'FOIL', rngState: r.rngState };
  if (r.value < 0.85) return { edition: 'HOLO', rngState: r.rngState };
  return { edition: 'POLYCHROME', rngState: r.rngState };
}

export function levelUpPokerHand(
  handLevels: Record<PokerHandId, PokerHandLevel>,
  handId: PokerHandId,
  deltaLevels = 1
): Record<PokerHandId, PokerHandLevel> {
  const current = handLevels[handId];
  const def = POKER_HANDS_BY_ID[handId];
  const nextLevel = Math.max(1, current.level + deltaLevels);
  const actualDelta = nextLevel - current.level;
  return {
    ...handLevels,
    [handId]: {
      ...current,
      level: nextLevel,
      chips: Math.max(def.baseChips, current.chips + actualDelta * def.levelUpChips),
      mult: Math.max(def.baseMult, current.mult + actualDelta * def.levelUpMult),
      unlocked: true,
    },
  };
}

export function notifyCardsAddedToDeck(state: RunState, addedCards: readonly CardInstance[]): RunState {
  if (addedCards.length === 0) return state;
  const count = addedCards.length;
  const nextJokers = state.jokers.map((j) => {
    if (!j.debuffed && j.defId === 'j_hologram') {
      return {
        ...j,
        xMultBonus: round2(j.xMultBonus + 0.25 * count),
      };
    }
    return j;
  });
  return {
    ...state,
    jokers: nextJokers,
  };
}

export function notifyCardsDestroyed(state: RunState, destroyedCards: readonly CardInstance[]): RunState {
  if (destroyedCards.length === 0) return state;
  const pareidolia = hasPareidoliaActive(state.jokers);
  const faceCount = destroyedCards.filter((c) => isFaceCard(c, pareidolia)).length;
  const glassCount = destroyedCards.filter((c) => c.enhancement === 'GLASS').length;

  if (faceCount === 0 && glassCount === 0) return state;

  const nextJokers = state.jokers.map((j) => {
    if (j.debuffed) return j;
    if (j.defId === 'j_canio' && faceCount > 0) {
      return {
        ...j,
        xMultBonus: round2(j.xMultBonus + 1.0 * faceCount),
      };
    }
    if ((j.defId === 'j_glass' || j.defId === 'j_glass_joker') && glassCount > 0) {
      return {
        ...j,
        xMultBonus: round2(j.xMultBonus + 0.75 * glassCount),
      };
    }
    return j;
  });

  return {
    ...state,
    jokers: nextJokers,
  };
}

function getActiveVisibleHand(state: RunState): {
  cards: CardInstance[];
  selectedIds: string[];
  isPackSample: boolean;
} {
  if (state.phase === 'PACK_OPENING' && state.openPack) {
    return {
      cards: state.openPack.sampleHand,
      selectedIds: state.openPack.selectedSampleCardIds,
      isPackSample: true,
    };
  }
  if (state.phase === 'PLAYING') {
    return {
      cards: state.hand,
      selectedIds: state.selectedCardIds,
      isPackSample: false,
    };
  }
  return {
    cards: [],
    selectedIds: [],
    isPackSample: false,
  };
}

function getActiveBossContext(state: RunState): { bossId: BossBlindId | undefined; bossDisabled: boolean } {
  if (state.phase !== 'PLAYING' || state.currentBlindSlot !== 'BOSS') {
    return { bossId: undefined, bossDisabled: true };
  }
  const bossId = state.anteBlinds.BOSS.bossId;
  const chicotActive = state.jokers.some((j) => !j.debuffed && j.defId === 'j_chicot');
  return {
    bossId,
    bossDisabled: state.roundState.bossDisabled || chicotActive,
  };
}

function syncActiveHandAndDeck(
  state: RunState,
  isPackSample: boolean,
  updatedActiveHand: CardInstance[],
  updatedFullDeck: CardInstance[],
  clearSelected = true
): RunState {
  const { bossId, bossDisabled } = getActiveBossContext(state);
  const refreshedActive =
    state.phase === 'PLAYING' && !isPackSample
      ? refreshCardDebuffs(updatedActiveHand, bossId, bossDisabled, state.jokers, bossDisabled)
      : updatedActiveHand;

  if (isPackSample && state.openPack) {
    const validIds = new Set(refreshedActive.map((c) => c.id));
    return {
      ...state,
      fullDeck: updatedFullDeck,
      openPack: {
        ...state.openPack,
        sampleHand: refreshedActive,
        selectedSampleCardIds: clearSelected
          ? []
          : state.openPack.selectedSampleCardIds.filter((id) => validIds.has(id)),
      },
    };
  }

  const validHandIds = new Set(refreshedActive.map((c) => c.id));
  let forcedId = state.roundState.forcedSelectedCardId;
  let rng = state.rngState;

  if (
    state.phase === 'PLAYING' &&
    bossId === 'cerulean_bell' &&
    !bossDisabled &&
    (!forcedId || !validHandIds.has(forcedId))
  ) {
    if (refreshedActive.length > 0) {
      const picked = pickRandom(rng, refreshedActive);
      forcedId = picked.item.id;
      rng = picked.rngState;
    } else {
      forcedId = null;
    }
  }

  let nextSelected = clearSelected ? [] : state.selectedCardIds.filter((id) => validHandIds.has(id));
  if (forcedId && validHandIds.has(forcedId) && !nextSelected.includes(forcedId)) {
    nextSelected = [forcedId, ...nextSelected].slice(0, 5);
  }

  return {
    ...state,
    rngState: rng,
    fullDeck: updatedFullDeck,
    hand: refreshedActive,
    selectedCardIds: nextSelected,
    roundState: {
      ...state.roundState,
      forcedSelectedCardId: forcedId,
    },
  };
}

export function canUseConsumable(
  state: RunState,
  consumable: ConsumableInstance,
  targetCardIds?: string[]
): { canUse: boolean; reason?: string } {
  const def = CONSUMABLES_BY_ID[consumable.defId];
  if (!def) {
    return { canUse: false, reason: 'Consumible desconocido' };
  }

  const { cards: activeHand, selectedIds: defaultSelected } = getActiveVisibleHand(state);
  const chosenIds = (targetCardIds ?? defaultSelected).filter((id) => activeHand.some((c) => c.id === id));

  const isFromInventory = state.consumables.some((c) => c.instanceId === consumable.instanceId);
  const remainingConsumables = isFromInventory
    ? state.consumables.filter((c) => c.instanceId !== consumable.instanceId)
    : state.consumables;
  const maxConsumablesAfter = getEffectiveMaxConsumables({
    consumableSlots: state.consumableSlots,
    consumables: remainingConsumables,
    vouchers: state.vouchers,
  });
  const openConsumableSlots = maxConsumablesAfter - remainingConsumables.length;
  const maxJokers = getEffectiveMaxJokers(state);

  if (def.type === 'PLANET') {
    return { canUse: true };
  }

  // Target count checks for Tarots & Spectrals
  if (def.minTargets > 0 || def.maxTargets > 0) {
    if (activeHand.length === 0) {
      return { canUse: false, reason: 'Requiere cartas visibles en mano' };
    }
    if (chosenIds.length < def.minTargets) {
      return {
        canUse: false,
        reason:
          def.minTargets === def.maxTargets
            ? `Selecciona exactamente ${def.minTargets} carta${def.minTargets > 1 ? 's' : ''}`
            : `Selecciona entre ${def.minTargets} y ${def.maxTargets} cartas`,
      };
    }
    if (chosenIds.length > def.maxTargets) {
      return {
        canUse: false,
        reason: `Selecciona como máximo ${def.maxTargets} carta${def.maxTargets > 1 ? 's' : ''}`,
      };
    }
  }

  if (def.requiresHandCards && activeHand.length === 0) {
    return { canUse: false, reason: 'Requiere al menos 1 carta en mano' };
  }

  switch (def.id) {
    case 'c_fool': {
      if (!state.lastUsedTarotOrPlanetId || state.lastUsedTarotOrPlanetId === 'c_fool') {
        return { canUse: false, reason: 'Aún no se ha usado ningún Tarot o Planeta' };
      }
      if (openConsumableSlots < 1) {
        return { canUse: false, reason: 'Sin espacio en ranuras de consumibles' };
      }
      return { canUse: true };
    }
    case 'c_high_priestess':
    case 'c_emperor': {
      if (openConsumableSlots < 1) {
        return { canUse: false, reason: 'Sin espacio en ranuras de consumibles' };
      }
      return { canUse: true };
    }
    case 'c_wheel_of_fortune': {
      if (!state.jokers.some((j) => j.edition === 'NONE')) {
        return { canUse: false, reason: 'Requiere un Comodín sin edición especial' };
      }
      return { canUse: true };
    }
    case 'c_temperance': {
      if (state.jokers.length === 0) {
        return { canUse: false, reason: 'Requiere poseer al menos 1 Comodín' };
      }
      return { canUse: true };
    }
    case 'c_judgement':
    case 'c_wraith':
    case 'c_soul': {
      if (state.jokers.length >= maxJokers) {
        return { canUse: false, reason: 'No hay ranuras de Comodín libres' };
      }
      return { canUse: true };
    }
    case 'c_familiar':
    case 'c_grim':
    case 'c_incantation':
    case 'c_sigil':
    case 'c_immolate': {
      if (activeHand.length < 1) {
        return { canUse: false, reason: 'Requiere cartas en mano' };
      }
      return { canUse: true };
    }
    case 'c_ouija': {
      if (activeHand.length < 1) {
        return { canUse: false, reason: 'Requiere cartas en mano' };
      }
      if (getEffectiveHandSize(state) <= 1 || state.baseHandSize <= 1) {
        return { canUse: false, reason: 'El tamaño de mano no puede bajar de 1' };
      }
      return { canUse: true };
    }
    case 'c_aura': {
      const target = activeHand.find((c) => c.id === chosenIds[0]);
      if (!target || target.edition !== 'NONE') {
        return { canUse: false, reason: 'La carta seleccionada ya tiene una Edición' };
      }
      return { canUse: true };
    }
    case 'c_ectoplasm': {
      if (!state.jokers.some((j) => j.edition === 'NONE')) {
        return { canUse: false, reason: 'Requiere un Comodín sin edición especial' };
      }
      const prevEctoplasms = state.jokers.reduce(
        (acc, j) => acc + (typeof j.counters.ectoplasmUsesHere === 'number' ? j.counters.ectoplasmUsesHere : 0),
        0
      );
      const handPenalty = prevEctoplasms + 1;
      if (getEffectiveHandSize(state) - handPenalty < 1 || state.baseHandSize - handPenalty < 1) {
        return { canUse: false, reason: 'Tamaño de mano insuficiente para Ectoplasma' };
      }
      return { canUse: true };
    }
    case 'c_ankh': {
      if (state.jokers.length < 1) {
        return { canUse: false, reason: 'Requiere al menos 1 Comodín' };
      }
      // If all existing Jokers are Eternal, check if there is room for +1 non-negative copy
      const allEternal = state.jokers.every((j) => j.eternal);
      if (allEternal && state.jokers.length >= maxJokers) {
        return { canUse: false, reason: 'Sin espacio para copiar (todos los Comodines son Eternos)' };
      }
      return { canUse: true };
    }
    case 'c_hex': {
      if (!state.jokers.some((j) => j.edition === 'NONE')) {
        return { canUse: false, reason: 'Requiere un Comodín sin edición especial' };
      }
      return { canUse: true };
    }
    default:
      return { canUse: true };
  }
}

export function applyConsumableEffect(
  state: RunState,
  consumable: ConsumableInstance,
  targetCardIds?: string[]
): RunState {
  const check = canUseConsumable(state, consumable, targetCardIds);
  if (!check.canUse) {
    return {
      ...state,
      statusBanner: check.reason ?? 'No se puede usar este consumible ahora',
    };
  }

  const def = CONSUMABLES_BY_ID[consumable.defId];
  if (!def) return state;

  markDiscovered([consumable.defId]);

  const { cards: activeHand, selectedIds: defaultSelected, isPackSample } = getActiveVisibleHand(state);
  const chosenIds = (targetCardIds ?? defaultSelected).filter((id) => activeHand.some((c) => c.id === id));
  const chosenIdSet = new Set(chosenIds);

  // 1. Remove from inventory first if used from player's consumable bar
  const remainingConsumables = state.consumables.filter((c) => c.instanceId !== consumable.instanceId);
  let next: RunState = {
    ...state,
    consumables: remainingConsumables,
    statusBanner: null,
  };

  let rng = next.rngState;
  const oopsCount = getOopsAll6sCount(next.jokers);
  const discountFactor = getDiscountFactor(next.vouchers);

  // Helper to apply a pure card transformation to chosen cards in activeHand + fullDeck
  const transformChosenCards = (baseState: RunState, mutator: (c: CardInstance) => CardInstance): RunState => {
    const updatedActive = activeHand.map((c) => (chosenIdSet.has(c.id) ? mutator(c) : c));
    const updatedById = new Map(updatedActive.filter((c) => chosenIdSet.has(c.id)).map((c) => [c.id, c]));
    const updatedDeck = baseState.fullDeck.map((c) => updatedById.get(c.id) ?? c);
    return syncActiveHandAndDeck(baseState, isPackSample, updatedActive, updatedDeck, true);
  };

  // ==========================================================================
  // PLANET CARDS (12)
  // ==========================================================================
  if (def.type === 'PLANET') {
    const planetDef = PLANETS_BY_ID[def.id] ?? def;
    const nextHandLevels = levelUpPokerHand(next.handLevels, planetDef.handId, 1);
    const uniquePlanets = next.stats.uniquePlanetsUsed.includes(planetDef.id)
      ? next.stats.uniquePlanetsUsed
      : [...next.stats.uniquePlanetsUsed, planetDef.id];

    const nextJokers = next.jokers.map((j) => {
      if (!j.debuffed && j.defId === 'j_constellation') {
        return {
          ...j,
          xMultBonus: round2(j.xMultBonus + 0.1),
        };
      }
      return j;
    });

    const handName = POKER_HANDS_BY_ID[planetDef.handId]?.name ?? planetDef.handId;
    const newLevel = nextHandLevels[planetDef.handId].level;

    return {
      ...next,
      handLevels: nextHandLevels,
      jokers: nextJokers,
      lastUsedTarotOrPlanetId: planetDef.id,
      stats: {
        ...next.stats,
        uniquePlanetsUsed: uniquePlanets,
      },
      statusBanner: `${handName} subió a Nivel ${newLevel}`,
    };
  }

  // ==========================================================================
  // TAROT CARDS (22)
  // ==========================================================================
  if (def.type === 'TAROT') {
    const tarotDef = TAROTS_BY_ID[def.id] ?? def;
    const nextTarotsUsed = next.stats.tarotsUsedCount + 1;
    const nextLastTarotOrPlanet = tarotDef.id === 'c_fool' ? next.lastUsedTarotOrPlanetId : tarotDef.id;

    // Keep Fortune Teller multBonus synced with tarotsUsedCount
    next = {
      ...next,
      lastUsedTarotOrPlanetId: nextLastTarotOrPlanet,
      stats: {
        ...next.stats,
        tarotsUsedCount: nextTarotsUsed,
      },
      jokers: next.jokers.map((j) => (j.defId === 'j_fortune_teller' ? { ...j, multBonus: nextTarotsUsed } : j)),
    };

    switch (tarotDef.id) {
      case 'c_fool': {
        const targetDefId = state.lastUsedTarotOrPlanetId!;
        const targetDef = CONSUMABLES_BY_ID[targetDefId];
        if (!targetDef) return next;
        const created = createConsumableInstance(targetDef.id, targetDef.type, rng, { discountFactor });
        rng = created.rngState;
        return {
          ...next,
          rngState: rng,
          consumables: [...next.consumables, created.consumable],
          statusBanner: `El Loco creó ${targetDef.name}`,
        };
      }

      case 'c_magician':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'LUCKY' }));

      case 'c_high_priestess': {
        const maxSlots = getEffectiveMaxConsumables(next);
        const toSpawn = Math.min(2, Math.max(0, maxSlots - next.consumables.length));
        const spawned: ConsumableInstance[] = [];
        const showman = hasShowmanActive(next.jokers);

        for (let i = 0; i < toSpawn; i++) {
          const heldIds = new Set([...next.consumables.map((c) => c.defId), ...spawned.map((c) => c.defId)]);
          let pool = PLANETS.filter(
            (p) => (!p.isSecret || next.handLevels[p.handId]?.unlocked) && (showman || !heldIds.has(p.id))
          );
          if (pool.length === 0) {
            pool = PLANETS.filter((p) => !p.isSecret || next.handLevels[p.handId]?.unlocked);
          }
          const picked = pickRandom(rng, pool);
          rng = picked.rngState;
          const created = createConsumableInstance(picked.item.id, 'PLANET', rng, { discountFactor });
          rng = created.rngState;
          spawned.push(created.consumable);
        }

        return {
          ...next,
          rngState: rng,
          consumables: [...next.consumables, ...spawned],
        };
      }

      case 'c_empress':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'MULT' }));

      case 'c_emperor': {
        const maxSlots = getEffectiveMaxConsumables(next);
        const toSpawn = Math.min(2, Math.max(0, maxSlots - next.consumables.length));
        const spawned: ConsumableInstance[] = [];
        const showman = hasShowmanActive(next.jokers);

        for (let i = 0; i < toSpawn; i++) {
          const heldIds = new Set([...next.consumables.map((c) => c.defId), ...spawned.map((c) => c.defId)]);
          let pool = TAROTS.filter((t) => showman || !heldIds.has(t.id));
          if (pool.length === 0) pool = [...TAROTS];
          const picked = pickRandom(rng, pool);
          rng = picked.rngState;
          const created = createConsumableInstance(picked.item.id, 'TAROT', rng, { discountFactor });
          rng = created.rngState;
          spawned.push(created.consumable);
        }

        return {
          ...next,
          rngState: rng,
          consumables: [...next.consumables, ...spawned],
        };
      }

      case 'c_hierophant':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'BONUS' }));

      case 'c_lovers':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'WILD' }));

      case 'c_chariot':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'STEEL' }));

      case 'c_justice':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'GLASS' }));

      case 'c_hermit': {
        const gain = Math.min(20, Math.max(0, next.money));
        return {
          ...next,
          money: next.money + gain,
          statusBanner: `El Ermitaño: +$${gain}`,
        };
      }

      case 'c_wheel_of_fortune': {
        const roll = rollChance(rng, 1, 4, oopsCount);
        rng = roll.rngState;
        if (!roll.hit) {
          return {
            ...next,
            rngState: rng,
            statusBanner: '¡Nope!',
          };
        }
        const candidates = next.jokers.filter((j) => j.edition === 'NONE');
        if (candidates.length === 0) {
          return { ...next, rngState: rng };
        }
        const picked = pickRandom(rng, candidates);
        rng = picked.rngState;
        const ed = rollWheelOrAuraEdition(rng);
        rng = ed.rngState;
        const addSell = Math.floor(getEditionCostBonus(ed.edition) / 2);

        return {
          ...next,
          rngState: rng,
          jokers: next.jokers.map((j) =>
            j.instanceId === picked.item.instanceId
              ? { ...j, edition: ed.edition, sellValue: j.sellValue + addSell }
              : j
          ),
          statusBanner: `¡Éxito! Edición ${ed.edition} añadida`,
        };
      }

      case 'c_strength':
        return transformChosenCards(next, (c) => ({
          ...c,
          rank: (c.rank === 14 ? 2 : c.rank + 1) as Rank,
        }));

      case 'c_hanged_man': {
        const destroyed = activeHand.filter((c) => chosenIdSet.has(c.id));
        const remainingActive = activeHand.filter((c) => !chosenIdSet.has(c.id));
        const remainingDeck = next.fullDeck.filter((c) => !chosenIdSet.has(c.id));
        const synced = syncActiveHandAndDeck(next, isPackSample, remainingActive, remainingDeck, true);
        return notifyCardsDestroyed(synced, destroyed);
      }

      case 'c_death': {
        // Leftmost selected card in hand order transforms into a clone of rightmost selected card
        const selectedInOrder = activeHand.filter((c) => chosenIdSet.has(c.id));
        if (selectedInOrder.length !== 2) return next;
        const [leftCard, rightCard] = selectedInOrder;
        const morphedLeft: CardInstance = {
          ...rightCard,
          id: leftCard.id,
        };
        const updatedActive = activeHand.map((c) => (c.id === leftCard.id ? morphedLeft : c));
        const updatedDeck = next.fullDeck.map((c) => (c.id === leftCard.id ? morphedLeft : c));
        return syncActiveHandAndDeck(next, isPackSample, updatedActive, updatedDeck, true);
      }

      case 'c_temperance': {
        const totalSell = next.jokers.reduce((sum, j) => sum + j.sellValue, 0);
        const gain = Math.min(50, Math.max(0, totalSell));
        return {
          ...next,
          money: next.money + gain,
          statusBanner: `La Templanza: +$${gain}`,
        };
      }

      case 'c_devil':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'GOLD' }));

      case 'c_tower':
        return transformChosenCards(next, (c) => ({ ...c, enhancement: 'STONE' }));

      case 'c_star':
        return transformChosenCards(next, (c) => ({ ...c, suit: 'DIAMONDS' }));

      case 'c_moon':
        return transformChosenCards(next, (c) => ({ ...c, suit: 'CLUBS' }));

      case 'c_sun':
        return transformChosenCards(next, (c) => ({ ...c, suit: 'HEARTS' }));

      case 'c_judgement': {
        const pickedDef = pickEligibleJokerDefId(next, rng);
        rng = pickedDef.rngState;
        const created = createJokerInstance(pickedDef.defId, rng, { discountFactor });
        rng = created.rngState;
        const chicotAdded = created.joker.defId === 'j_chicot';
        return {
          ...next,
          rngState: rng,
          jokers: [...next.jokers, created.joker],
          roundState: chicotAdded ? { ...next.roundState, bossDisabled: true } : next.roundState,
          statusBanner: `El Juicio creó ${JOKERS_BY_ID[created.joker.defId]?.name ?? created.joker.defId}`,
        };
      }

      case 'c_world':
        return transformChosenCards(next, (c) => ({ ...c, suit: 'SPADES' }));

      default:
        return next;
    }
  }

  // ==========================================================================
  // SPECTRAL CARDS (18)
  // ==========================================================================
  const spectralDef = SPECTRALS_BY_ID[def.id] ?? def;
  next = {
    ...next,
    stats: {
      ...next.stats,
      spectralsUsedCount: next.stats.spectralsUsedCount + 1,
    },
  };

  // Helper for Familiar / Grim / Incantation
  const destroyOneAndSpawnEnhanced = (rankPool: readonly Rank[], spawnCount: number): RunState => {
    const victimPick = pickRandom(rng, activeHand);
    rng = victimPick.rngState;
    const victim = victimPick.item;

    const spawnedCards: CardInstance[] = [];
    for (let i = 0; i < spawnCount; i++) {
      const rankPick = pickRandom(rng, rankPool);
      rng = rankPick.rngState;
      const suitPick = pickRandom(rng, ALL_SUITS);
      rng = suitPick.rngState;
      const enhPick = pickRandom(rng, NON_NONE_ENHANCEMENTS);
      rng = enhPick.rngState;
      const uid = makeUid(rng, 'card');
      rng = uid.rngState;

      spawnedCards.push({
        id: uid.id,
        rank: rankPick.item,
        suit: suitPick.item,
        enhancement: enhPick.item,
        edition: 'NONE',
        seal: 'NONE',
        bonusChips: 0,
        debuffed: false,
        faceDown: false,
      });
    }

    const updatedActive = [...activeHand.filter((c) => c.id !== victim.id), ...spawnedCards];
    const updatedDeck = [...next.fullDeck.filter((c) => c.id !== victim.id), ...spawnedCards];
    let synced = syncActiveHandAndDeck({ ...next, rngState: rng }, isPackSample, updatedActive, updatedDeck, true);
    synced = notifyCardsDestroyed(synced, [victim]);
    synced = notifyCardsAddedToDeck(synced, spawnedCards);
    return synced;
  };

  switch (spectralDef.id) {
    case 'c_familiar':
      return destroyOneAndSpawnEnhanced(FACE_RANKS, 3);

    case 'c_grim':
      return destroyOneAndSpawnEnhanced([14], 2);

    case 'c_incantation':
      return destroyOneAndSpawnEnhanced(NUMBERED_RANKS, 4);

    case 'c_talisman':
      return transformChosenCards(next, (c) => ({ ...c, seal: 'GOLD' }));

    case 'c_aura': {
      const ed = rollWheelOrAuraEdition(rng);
      rng = ed.rngState;
      return transformChosenCards({ ...next, rngState: rng }, (c) => ({ ...c, edition: ed.edition }));
    }

    case 'c_wraith': {
      const pickedDef = pickEligibleJokerDefId(next, rng, 'RARE');
      rng = pickedDef.rngState;
      const created = createJokerInstance(pickedDef.defId, rng, { discountFactor });
      rng = created.rngState;
      return {
        ...next,
        rngState: rng,
        money: 0,
        jokers: [...next.jokers, created.joker],
        statusBanner: `Espectro creó ${JOKERS_BY_ID[created.joker.defId]?.name ?? created.joker.defId}`,
      };
    }

    case 'c_sigil': {
      const suitPick = pickRandom(rng, ALL_SUITS);
      rng = suitPick.rngState;
      const updatedActive = activeHand.map((c) => ({ ...c, suit: suitPick.item }));
      const mapById = new Map(updatedActive.map((c) => [c.id, c]));
      const updatedDeck = next.fullDeck.map((c) => mapById.get(c.id) ?? c);
      return syncActiveHandAndDeck({ ...next, rngState: rng }, isPackSample, updatedActive, updatedDeck, true);
    }

    case 'c_ouija': {
      const rankPick = pickRandom(rng, ALL_RANKS);
      rng = rankPick.rngState;
      const updatedActive = activeHand.map((c) => ({ ...c, rank: rankPick.item }));
      const mapById = new Map(updatedActive.map((c) => [c.id, c]));
      const updatedDeck = next.fullDeck.map((c) => mapById.get(c.id) ?? c);
      const nextBaseHandSize = Math.max(1, next.baseHandSize - 1);
      return syncActiveHandAndDeck(
        { ...next, rngState: rng, baseHandSize: nextBaseHandSize },
        isPackSample,
        updatedActive,
        updatedDeck,
        true
      );
    }

    case 'c_ectoplasm': {
      const candidates = next.jokers.filter((j) => j.edition === 'NONE');
      if (candidates.length === 0) return next;
      const picked = pickRandom(rng, candidates);
      rng = picked.rngState;

      const prevEctoplasms = next.jokers.reduce(
        (acc, j) => acc + (typeof j.counters.ectoplasmUsesHere === 'number' ? j.counters.ectoplasmUsesHere : 0),
        0
      );
      const penalty = prevEctoplasms + 1;
      const nextBaseHandSize = Math.max(1, next.baseHandSize - penalty);

      const nextJokers = next.jokers.map((j) => {
        if (j.instanceId !== picked.item.instanceId) return j;
        const prevHere = typeof j.counters.ectoplasmUsesHere === 'number' ? j.counters.ectoplasmUsesHere : 0;
        return {
          ...j,
          edition: 'NEGATIVE' as JokerEdition,
          sellValue: j.sellValue + 2,
          counters: {
            ...j.counters,
            ectoplasmUsesHere: prevHere + 1,
          },
        };
      });

      return {
        ...next,
        rngState: rng,
        baseHandSize: nextBaseHandSize,
        jokers: nextJokers,
        statusBanner: `Ectoplasma: Edición Negativa (-${penalty} tamaño de mano)`,
      };
    }

    case 'c_immolate': {
      const shuffled = shuffleCards(rng, activeHand);
      rng = shuffled.rngState;
      const victims = shuffled.items.slice(0, Math.min(5, activeHand.length));
      const victimIds = new Set(victims.map((c) => c.id));
      const remainingActive = activeHand.filter((c) => !victimIds.has(c.id));
      const remainingDeck = next.fullDeck.filter((c) => !victimIds.has(c.id));
      const synced = syncActiveHandAndDeck(
        { ...next, rngState: rng, money: next.money + 20, statusBanner: 'Inmolación: +$20' },
        isPackSample,
        remainingActive,
        remainingDeck,
        true
      );
      return notifyCardsDestroyed(synced, victims);
    }

    case 'c_ankh': {
      if (next.jokers.length === 0) return next;
      const picked = pickRandom(rng, next.jokers);
      rng = picked.rngState;
      const target = picked.item;
      const uid = makeUid(rng, 'jkr');
      rng = uid.rngState;

      // Authentic Balatro: Ankh strips Negative edition from the copy
      const cloneEdition: JokerEdition = target.edition === 'NEGATIVE' ? 'NONE' : target.edition;
      const clonedJoker: JokerInstance = {
        ...target,
        instanceId: uid.id,
        edition: cloneEdition,
        counters: { ...target.counters },
      };

      const survivors = next.jokers.filter((j) => j.instanceId === target.instanceId || j.eternal);
      return {
        ...next,
        rngState: rng,
        jokers: [...survivors, clonedJoker],
        statusBanner: `Anj duplicó ${JOKERS_BY_ID[target.defId]?.name ?? target.defId}`,
      };
    }

    case 'c_deja_vu':
      return transformChosenCards(next, (c) => ({ ...c, seal: 'RED' }));

    case 'c_hex': {
      const candidates = next.jokers.filter((j) => j.edition === 'NONE');
      if (candidates.length === 0) return next;
      const picked = pickRandom(rng, candidates);
      rng = picked.rngState;
      const chosenId = picked.item.instanceId;

      const survivors = next.jokers
        .filter((j) => j.instanceId === chosenId || j.eternal)
        .map((j) =>
          j.instanceId === chosenId
            ? { ...j, edition: 'POLYCHROME' as JokerEdition, sellValue: j.sellValue + 2 }
            : j
        );

      return {
        ...next,
        rngState: rng,
        jokers: survivors,
        statusBanner: `Maleficio mejoró ${JOKERS_BY_ID[picked.item.defId]?.name ?? picked.item.defId} a Policroma`,
      };
    }

    case 'c_trance':
      return transformChosenCards(next, (c) => ({ ...c, seal: 'BLUE' }));

    case 'c_medium':
      return transformChosenCards(next, (c) => ({ ...c, seal: 'PURPLE' }));

    case 'c_cryptid': {
      const sourceCard = activeHand.find((c) => c.id === chosenIds[0]);
      if (!sourceCard) return next;
      const clones: CardInstance[] = [];
      for (let i = 0; i < 2; i++) {
        const uid = makeUid(rng, 'card');
        rng = uid.rngState;
        clones.push({
          ...sourceCard,
          id: uid.id,
        });
      }
      const idx = activeHand.findIndex((c) => c.id === sourceCard.id);
      const updatedActive = [
        ...activeHand.slice(0, idx + 1),
        ...clones,
        ...activeHand.slice(idx + 1),
      ];
      const updatedDeck = [...next.fullDeck, ...clones];
      const synced = syncActiveHandAndDeck({ ...next, rngState: rng }, isPackSample, updatedActive, updatedDeck, true);
      return notifyCardsAddedToDeck(synced, clones);
    }

    case 'c_soul': {
      const legendaries = JOKERS.filter((j) => j.rarity === 'LEGENDARY');
      let pool = legendaries.filter((j) => !next.jokers.some((owned) => owned.defId === j.id));
      if (pool.length === 0) pool = legendaries;
      const picked = pickRandom(rng, pool);
      rng = picked.rngState;
      const created = createJokerInstance(picked.item.id, rng, { discountFactor });
      rng = created.rngState;
      const isChicot = created.joker.defId === 'j_chicot';

      return {
        ...next,
        rngState: rng,
        jokers: [...next.jokers, created.joker],
        roundState: isChicot ? { ...next.roundState, bossDisabled: true } : next.roundState,
        statusBanner: `¡El Alma invocó a ${picked.item.name}!`,
      };
    }

    case 'c_black_hole': {
      let nextHandLevels = { ...next.handLevels };
      for (const handId of Object.keys(nextHandLevels) as PokerHandId[]) {
        nextHandLevels = levelUpPokerHand(nextHandLevels, handId, 1);
      }
      return {
        ...next,
        handLevels: nextHandLevels,
        statusBanner: '¡Agujero Negro! Todas las manos subieron +1 Nivel',
      };
    }

    default: {
      // Unused randomInt reference guard avoided by clean exhaustiveness
      void randomInt;
      return next;
    }
  }
}
