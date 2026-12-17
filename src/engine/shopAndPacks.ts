import {
  BOOSTER_PACKS,
  BOOSTER_PACKS_BY_ID,
  BOSS_BLINDS,
  BOSS_BLINDS_BY_ID,
  DECKS_BY_ID,
  JOKERS,
  JOKERS_BY_ID,
  PLANETS,
  SKIP_TAGS_BY_ID,
  SPECTRALS,
  STAKES_BY_ID,
  TAROTS,
  VOUCHERS,
  VOUCHERS_BY_ID,
  getBlindBaseChips,
} from '../data';
import type {
  BoosterPackDef,
  BossBlindId,
  CardEdition,
  CardInstance,
  CashOutLineItem,
  CashOutSummary,
  ConsumableInstance,
  Enhancement,
  JokerEdition,
  JokerInstance,
  PackChoiceOption,
  PokerHandId,
  Rank,
  RunState,
  Seal,
  ShopCardOffer,
  ShopPackOffer,
  ShopVoucherOffer,
  SkipTagId,
  Suit,
  VoucherId,
} from '../types/game';
import {
  createConsumableInstance,
  createJokerInstance,
  getDiscountFactor,
  getEditionCostBonus,
  getOopsAll6sCount,
  hasShowmanActive,
  makeUid,
  pickEligibleJokerDefId,
  round2,
} from './consumableEffects';
import { nextRandom, pickRandom, rollChance, shuffleCards } from './rng';
import { getEffectiveHandSize, getEffectiveMaxConsumables } from './rulesHelpers';
import { markDiscovered } from './storage';

const ALL_SUITS: readonly Suit[] = ['SPADES', 'HEARTS', 'CLUBS', 'DIAMONDS'];
const ALL_RANKS: readonly Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const ENHANCEMENTS: readonly Enhancement[] = [
  'BONUS',
  'MULT',
  'WILD',
  'GLASS',
  'STEEL',
  'STONE',
  'GOLD',
  'LUCKY',
];
const SEALS: readonly Seal[] = ['GOLD', 'RED', 'BLUE', 'PURPLE'];

const FOOD_JOKER_IDS = new Set([
  'j_gros_michel',
  'j_cavendish',
  'j_popcorn',
  'j_ice_cream',
  'j_ramen',
  'j_turtle_bean',
  'j_seltzer',
]);

export const PACK_TAG_TO_PACK_ID: Record<string, string> = {
  tag_standard: 'pack_standard_mega',
  tag_charm: 'pack_arcana_mega',
  tag_meteor: 'pack_celestial_mega',
  tag_buffoon: 'pack_buffoon_mega',
  tag_ethereal: 'pack_spectral_normal',
};

function getHoneMultiplier(vouchers: readonly VoucherId[]): number {
  if (vouchers.includes('v_glow_up')) return 4;
  if (vouchers.includes('v_hone')) return 2;
  return 1;
}

function rollJokerEdition(rngState: number, vouchers: readonly VoucherId[]): { edition: JokerEdition; rngState: number } {
  const r = nextRandom(rngState);
  const mult = getHoneMultiplier(vouchers);
  const negChance = 0.003;
  const polyChance = 0.003 * mult;
  const holoChance = 0.014 * mult;
  const foilChance = 0.02 * mult;

  if (r.value < negChance) return { edition: 'NEGATIVE', rngState: r.rngState };
  if (r.value < negChance + polyChance) return { edition: 'POLYCHROME', rngState: r.rngState };
  if (r.value < negChance + polyChance + holoChance) return { edition: 'HOLO', rngState: r.rngState };
  if (r.value < negChance + polyChance + holoChance + foilChance) return { edition: 'FOIL', rngState: r.rngState };
  return { edition: 'NONE', rngState: r.rngState };
}

function rollCardEdition(rngState: number, vouchers: readonly VoucherId[]): { edition: CardEdition; rngState: number } {
  const r = nextRandom(rngState);
  const mult = getHoneMultiplier(vouchers);
  const polyChance = 0.006 * mult;
  const holoChance = 0.028 * mult;
  const foilChance = 0.04 * mult;

  if (r.value < polyChance) return { edition: 'POLYCHROME', rngState: r.rngState };
  if (r.value < polyChance + holoChance) return { edition: 'HOLO', rngState: r.rngState };
  if (r.value < polyChance + holoChance + foilChance) return { edition: 'FOIL', rngState: r.rngState };
  return { edition: 'NONE', rngState: r.rngState };
}

function rollStakeStickers(
  defId: string,
  state: RunState,
  rngState: number
): { eternal: boolean; perishable: boolean; rental: boolean; rngState: number } {
  let rng = rngState;
  const stake = STAKES_BY_ID[state.stakeId];
  const def = JOKERS_BY_ID[defId];

  let eternal = false;
  let perishable = false;
  let rental = false;

  const canBeEternal = stake.allowEternalJokers && def?.eternalCompatible !== false && !FOOD_JOKER_IDS.has(defId);
  const canBePerishable = stake.allowPerishableJokers && def?.perishableCompatible !== false;

  if (canBeEternal) {
    const r = nextRandom(rng);
    rng = r.rngState;
    if (r.value < 0.3) eternal = true;
  }

  if (!eternal && canBePerishable) {
    const r = nextRandom(rng);
    rng = r.rngState;
    if (r.value < 0.3) perishable = true;
  }

  if (stake.allowRentalJokers) {
    const r = nextRandom(rng);
    rng = r.rngState;
    if (r.value < 0.3) rental = true;
  }

  return { eternal, perishable, rental, rngState: rng };
}

export function generateRandomPlayingCard(
  state: RunState,
  rngState: number,
  allowModifiers: boolean
): { card: CardInstance; buyCost: number; rngState: number } {
  let rng = rngState;
  const rankPick = pickRandom(rng, ALL_RANKS);
  rng = rankPick.rngState;
  const suitPick = pickRandom(rng, ALL_SUITS);
  rng = suitPick.rngState;
  const uid = makeUid(rng, 'card');
  rng = uid.rngState;

  let enhancement: Enhancement = 'NONE';
  let edition: CardEdition = 'NONE';
  let seal: Seal = 'NONE';

  if (allowModifiers) {
    const enhRoll = nextRandom(rng);
    rng = enhRoll.rngState;
    if (enhRoll.value < 0.4) {
      const ePick = pickRandom(rng, ENHANCEMENTS);
      rng = ePick.rngState;
      enhancement = ePick.item;
    }

    const edRoll = rollCardEdition(rng, state.vouchers);
    rng = edRoll.rngState;
    edition = edRoll.edition;

    const sealRoll = nextRandom(rng);
    rng = sealRoll.rngState;
    if (sealRoll.value < 0.2) {
      const sPick = pickRandom(rng, SEALS);
      rng = sPick.rngState;
      seal = sPick.item;
    }
  }

  const discountFactor = getDiscountFactor(state.vouchers);
  const rawCost = 1 + (enhancement !== 'NONE' ? 1 : 0) + getEditionCostBonus(edition) + (seal !== 'NONE' ? 2 : 0);
  const buyCost = Math.max(1, Math.floor(rawCost * discountFactor));

  return {
    card: {
      id: uid.id,
      rank: rankPick.item,
      suit: suitPick.item,
      enhancement,
      edition,
      seal,
      bonusChips: 0,
      debuffed: false,
      faceDown: false,
    },
    buyCost,
    rngState: rng,
  };
}

export function rollNextAnteVoucher(
  ownedVouchers: readonly VoucherId[],
  rngState: number,
  excludeId?: VoucherId | null
): { voucherId: VoucherId | null; rngState: number } {
  const ownedSet = new Set(ownedVouchers);
  const eligible = VOUCHERS.filter((v) => {
    if (ownedSet.has(v.id)) return false;
    if (excludeId && v.id === excludeId) return false;
    if (v.tier === 2 && v.requiresVoucherId && !ownedSet.has(v.requiresVoucherId)) return false;
    return true;
  });
  if (eligible.length === 0) return { voucherId: null, rngState };
  const picked = pickRandom(rngState, eligible);
  return { voucherId: picked.item.id, rngState: picked.rngState };
}

function getBaseRerollCost(vouchers: readonly VoucherId[]): number {
  let cost = 5;
  if (vouchers.includes('v_reroll_surplus')) cost -= 2;
  if (vouchers.includes('v_reroll_glut')) cost -= 2;
  return Math.max(1, cost);
}

function getShopCardSlotCount(vouchers: readonly VoucherId[]): number {
  let count = 2;
  if (vouchers.includes('v_overstock')) count += 1;
  if (vouchers.includes('v_overstock_plus')) count += 1;
  return count;
}

function rollShopCardOffers(
  state: RunState,
  rngState: number,
  slotCount: number
): { offers: ShopCardOffer[]; rngState: number } {
  let rng = rngState;
  const deck = DECKS_BY_ID[state.deckId];
  const discountFactor = getDiscountFactor(state.vouchers);
  const showman = hasShowmanActive(state.jokers);

  const jokerWeight = 20;
  const tarotWeight = state.vouchers.includes('v_tarot_tycoon')
    ? 32
    : state.vouchers.includes('v_tarot_merchant')
      ? 9.6
      : 4;
  const planetWeight = state.vouchers.includes('v_planet_tycoon')
    ? 32
    : state.vouchers.includes('v_planet_merchant')
      ? 9.6
      : 4;
  const playingCardWeight = state.vouchers.includes('v_magic_trick') ? 4 : 0;
  const spectralWeight = deck.modifiers.spectralsInShop ? 2 : 0;
  const totalWeight = jokerWeight + tarotWeight + planetWeight + playingCardWeight + spectralWeight;

  const offers: ShopCardOffer[] = [];
  const usedJokerDefIds = new Set<string>();
  const usedConsumableDefIds = new Set<string>(showman ? [] : state.consumables.map((c) => c.defId));

  for (let i = 0; i < slotCount; i++) {
    const slotUid = makeUid(rng, 'slot');
    rng = slotUid.rngState;
    const roll = nextRandom(rng);
    rng = roll.rngState;
    const target = roll.value * totalWeight;

    if (target < jokerWeight) {
      const defPick = pickEligibleJokerDefId(state, rng, undefined, showman ? undefined : usedJokerDefIds);
      rng = defPick.rngState;
      usedJokerDefIds.add(defPick.defId);

      const ed = rollJokerEdition(rng, state.vouchers);
      rng = ed.rngState;
      const stickers = rollStakeStickers(defPick.defId, state, rng);
      rng = stickers.rngState;

      const created = createJokerInstance(defPick.defId, rng, {
        edition: ed.edition,
        eternal: stickers.eternal,
        perishable: stickers.perishable,
        rental: stickers.rental,
        discountFactor,
      });
      rng = created.rngState;

      offers.push({
        slotId: slotUid.id,
        kind: 'JOKER',
        joker: created.joker,
        cost: created.buyCost,
        sold: false,
      });
    } else if (target < jokerWeight + tarotWeight) {
      let pool = TAROTS.filter((t) => showman || !usedConsumableDefIds.has(t.id));
      if (pool.length === 0) pool = [...TAROTS];
      const picked = pickRandom(rng, pool);
      rng = picked.rngState;
      usedConsumableDefIds.add(picked.item.id);

      const created = createConsumableInstance(picked.item.id, 'TAROT', rng, { discountFactor });
      rng = created.rngState;
      offers.push({
        slotId: slotUid.id,
        kind: 'CONSUMABLE',
        consumable: created.consumable,
        cost: created.buyCost,
        sold: false,
      });
    } else if (target < jokerWeight + tarotWeight + planetWeight) {
      let pool = PLANETS.filter(
        (p) => (!p.isSecret || state.handLevels[p.handId]?.unlocked) && (showman || !usedConsumableDefIds.has(p.id))
      );
      if (pool.length === 0) {
        pool = PLANETS.filter((p) => !p.isSecret || state.handLevels[p.handId]?.unlocked);
      }
      const picked = pickRandom(rng, pool);
      rng = picked.rngState;
      usedConsumableDefIds.add(picked.item.id);

      const created = createConsumableInstance(picked.item.id, 'PLANET', rng, { discountFactor });
      rng = created.rngState;
      offers.push({
        slotId: slotUid.id,
        kind: 'CONSUMABLE',
        consumable: created.consumable,
        cost: created.buyCost,
        sold: false,
      });
    } else if (target < jokerWeight + tarotWeight + planetWeight + playingCardWeight) {
      const allowIllusion = state.vouchers.includes('v_illusion');
      const gen = generateRandomPlayingCard(state, rng, allowIllusion);
      rng = gen.rngState;
      offers.push({
        slotId: slotUid.id,
        kind: 'PLAYING_CARD',
        card: gen.card,
        cost: gen.buyCost,
        sold: false,
      });
    } else {
      let pool = SPECTRALS.filter((s) => !s.isSpecialDropOnly && (showman || !usedConsumableDefIds.has(s.id)));
      if (pool.length === 0) pool = SPECTRALS.filter((s) => !s.isSpecialDropOnly);
      const picked = pickRandom(rng, pool);
      rng = picked.rngState;
      usedConsumableDefIds.add(picked.item.id);

      const created = createConsumableInstance(picked.item.id, 'SPECTRAL', rng, { discountFactor });
      rng = created.rngState;
      offers.push({
        slotId: slotUid.id,
        kind: 'CONSUMABLE',
        consumable: created.consumable,
        cost: created.buyCost,
        sold: false,
      });
    }
  }

  return { offers, rngState: rng };
}

function pickWeightedPack(rngState: number, excludeIds?: ReadonlySet<string>): { pack: BoosterPackDef; rngState: number } {
  const pool = BOOSTER_PACKS.filter((p) => !excludeIds?.has(p.id));
  const candidates = pool.length > 0 ? pool : BOOSTER_PACKS;
  const totalWeight = candidates.reduce((acc, p) => acc + Math.max(0.05, p.weight), 0);
  const r = nextRandom(rngState);
  let cursor = r.value * totalWeight;
  for (const p of candidates) {
    cursor -= Math.max(0.05, p.weight);
    if (cursor <= 0) return { pack: p, rngState: r.rngState };
  }
  return { pack: candidates[candidates.length - 1], rngState: r.rngState };
}

function rollShopPackOffers(state: RunState, rngState: number): { packs: ShopPackOffer[]; rngState: number } {
  let rng = rngState;
  const discountFactor = getDiscountFactor(state.vouchers);
  const packs: ShopPackOffer[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < 2; i++) {
    const picked = pickWeightedPack(rng, usedIds);
    rng = picked.rngState;
    usedIds.add(picked.pack.id);
    const slotUid = makeUid(rng, 'pack');
    rng = slotUid.rngState;
    packs.push({
      slotId: slotUid.id,
      packDefId: picked.pack.id,
      kind: picked.pack.kind,
      size: picked.pack.size,
      name: picked.pack.name,
      cost: Math.max(1, Math.floor(picked.pack.baseCost * discountFactor)),
      opened: false,
    });
  }

  return { packs, rngState: rng };
}

export function generateShopState(state: RunState): RunState {
  let rng = state.rngState;
  const discountFactor = getDiscountFactor(state.vouchers);
  const slotCount = getShopCardSlotCount(state.vouchers);

  const rolledCards = rollShopCardOffers(state, rng, slotCount);
  rng = rolledCards.rngState;
  let cardOffers = rolledCards.offers;

  const rolledPacks = rollShopPackOffers(state, rng);
  rng = rolledPacks.rngState;
  let packOffers = rolledPacks.packs;

  // Determine Voucher offer for this shop
  let voucherId = state.currentAnteVoucherId;
  let voucherAlreadyOwned = !voucherId || state.vouchers.includes(voucherId);

  // Consume NEXT_SHOP tags
  const remainingTags = [...state.tags];
  const consumedTagIndices = new Set<number>();

  let couponActive = false;

  for (let i = 0; i < remainingTags.length; i++) {
    const tagId = remainingTags[i].tagId;
    if (tagId === 'tag_coupon') {
      couponActive = true;
      consumedTagIndices.add(i);
    } else if (tagId === 'tag_uncommon' || tagId === 'tag_rare') {
      const rarity = tagId === 'tag_uncommon' ? 'UNCOMMON' : 'RARE';
      const defPick = pickEligibleJokerDefId(state, rng, rarity);
      rng = defPick.rngState;
      const stickers = rollStakeStickers(defPick.defId, state, rng);
      rng = stickers.rngState;
      const created = createJokerInstance(defPick.defId, rng, {
        eternal: stickers.eternal,
        perishable: stickers.perishable,
        rental: stickers.rental,
        discountFactor,
      });
      rng = created.rngState;
      const slotUid = makeUid(rng, 'slot_tag');
      rng = slotUid.rngState;
      cardOffers = [
        {
          slotId: slotUid.id,
          kind: 'JOKER',
          joker: created.joker,
          cost: 0,
          isFreeFromTag: true,
          sold: false,
        },
        ...cardOffers.slice(0, Math.max(0, cardOffers.length - 1)),
      ];
      consumedTagIndices.add(i);
    } else if (
      tagId === 'tag_negative' ||
      tagId === 'tag_foil' ||
      tagId === 'tag_holo' ||
      tagId === 'tag_polychrome'
    ) {
      const targetEdition: JokerEdition =
        tagId === 'tag_negative'
          ? 'NEGATIVE'
          : tagId === 'tag_foil'
            ? 'FOIL'
            : tagId === 'tag_holo'
              ? 'HOLO'
              : 'POLYCHROME';
      const baseJokerIdx = cardOffers.findIndex(
        (o) => o.kind === 'JOKER' && o.joker.edition === 'NONE' && !o.isFreeFromTag
      );
      if (baseJokerIdx >= 0) {
        const offer = cardOffers[baseJokerIdx];
        if (offer.kind === 'JOKER') {
          const addSell = Math.floor(getEditionCostBonus(targetEdition) / 2);
          cardOffers = cardOffers.map((o, idx) =>
            idx === baseJokerIdx && o.kind === 'JOKER'
              ? {
                  ...o,
                  cost: 0,
                  isFreeFromTag: true,
                  joker: {
                    ...o.joker,
                    edition: targetEdition,
                    sellValue: o.joker.sellValue + addSell,
                  },
                }
              : o
          );
          consumedTagIndices.add(i);
        }
      }
    } else if (tagId === 'tag_voucher') {
      if (voucherAlreadyOwned) {
        const nextV = rollNextAnteVoucher(state.vouchers, rng, voucherId);
        rng = nextV.rngState;
        if (nextV.voucherId) {
          voucherId = nextV.voucherId;
          voucherAlreadyOwned = false;
          consumedTagIndices.add(i);
        }
      }
    }
  }

  if (couponActive) {
    cardOffers = cardOffers.map((o) => ({ ...o, cost: 0, isFreeFromTag: true }));
    packOffers = packOffers.map((p) => ({ ...p, cost: 0 }));
  }

  const nextTags = remainingTags.filter((_, idx) => !consumedTagIndices.has(idx));

  let voucherOffer: ShopVoucherOffer | null = null;
  if (voucherId && !voucherAlreadyOwned && VOUCHERS_BY_ID[voucherId]) {
    const vDef = VOUCHERS_BY_ID[voucherId];
    voucherOffer = {
      voucherId,
      cost: Math.max(1, Math.floor(vDef.cost * discountFactor)),
      purchased: false,
    };
  }

  const chaosCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'j_chaos').length;
  const rerollCost = getBaseRerollCost(state.vouchers);

  return {
    ...state,
    rngState: rng,
    phase: 'SHOP',
    tags: nextTags,
    currentAnteVoucherId: voucherId,
    shop: {
      cardOffers,
      packOffers,
      voucherOffer,
      rerollCost,
      rerollsUsedThisShop: 0,
      freeRerollsRemaining: chaosCount,
    },
  };
}

export function rerollShopState(state: RunState): RunState {
  if (state.phase !== 'SHOP' || !state.shop) return state;

  const isFree = state.shop.freeRerollsRemaining > 0;
  const cost = isFree ? 0 : state.shop.rerollCost;
  if (!isFree && state.money - cost < state.minMoneyAllowed) {
    return {
      ...state,
      statusBanner: 'Dinero insuficiente para renovar la tienda',
    };
  }

  const slotCount = getShopCardSlotCount(state.vouchers);
  const rolled = rollShopCardOffers(state, state.rngState, slotCount);

  // Flash Card (+2 Mult per shop reroll, including free rerolls)
  const nextJokers = state.jokers.map((j) =>
    !j.debuffed && j.defId === 'j_flash' ? { ...j, multBonus: j.multBonus + 2 } : j
  );

  return {
    ...state,
    rngState: rolled.rngState,
    money: state.money - cost,
    jokers: nextJokers,
    stats: {
      ...state.stats,
      timesRerolledTotal: state.stats.timesRerolledTotal + 1,
    },
    shop: {
      ...state.shop,
      cardOffers: rolled.offers,
      rerollsUsedThisShop: state.shop.rerollsUsedThisShop + 1,
      freeRerollsRemaining: isFree ? state.shop.freeRerollsRemaining - 1 : state.shop.freeRerollsRemaining,
      rerollCost: isFree ? state.shop.rerollCost : state.shop.rerollCost + 1,
    },
    statusBanner: null,
  };
}

export function getMostPlayedPokerHand(state: RunState): PokerHandId {
  let bestHand: PokerHandId = 'HIGH_CARD';
  let bestCount = -1;
  for (const [handId, data] of Object.entries(state.handLevels) as Array<[PokerHandId, RunState['handLevels'][PokerHandId]]>) {
    if (data.playedCount > bestCount) {
      bestCount = data.playedCount;
      bestHand = handId;
    }
  }
  return bestHand;
}

export function openBoosterPack(
  state: RunState,
  packDefId: string,
  returnPhase: 'SHOP' | 'BLIND_SELECT'
): RunState {
  const packDef = BOOSTER_PACKS_BY_ID[packDefId];
  if (!packDef) return state;

  let rng = state.rngState;
  const discountFactor = getDiscountFactor(state.vouchers);
  const showman = hasShowmanActive(state.jokers);
  const options: PackChoiceOption[] = [];
  const usedDefIds = new Set<string>();

  for (let i = 0; i < packDef.totalCards; i++) {
    const optUid = makeUid(rng, 'opt');
    rng = optUid.rngState;

    if (packDef.kind === 'ARCANA') {
      // 0.3% chance for The Soul
      const soulRoll = nextRandom(rng);
      rng = soulRoll.rngState;
      if (soulRoll.value < 0.003 && !usedDefIds.has('c_soul')) {
        usedDefIds.add('c_soul');
        const created = createConsumableInstance('c_soul', 'SPECTRAL', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }

      // Omen Globe: 20% chance for a Spectral in Arcana Pack
      const omenRoll = nextRandom(rng);
      rng = omenRoll.rngState;
      if (state.vouchers.includes('v_omen_globe') && omenRoll.value < 0.2) {
        let sPool = SPECTRALS.filter((s) => !s.isSpecialDropOnly && (showman || !usedDefIds.has(s.id)));
        if (sPool.length === 0) sPool = SPECTRALS.filter((s) => !s.isSpecialDropOnly);
        const picked = pickRandom(rng, sPool);
        rng = picked.rngState;
        usedDefIds.add(picked.item.id);
        const created = createConsumableInstance(picked.item.id, 'SPECTRAL', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }

      let tPool = TAROTS.filter((t) => showman || !usedDefIds.has(t.id));
      if (tPool.length === 0) tPool = [...TAROTS];
      const picked = pickRandom(rng, tPool);
      rng = picked.rngState;
      usedDefIds.add(picked.item.id);
      const created = createConsumableInstance(picked.item.id, 'TAROT', rng, { discountFactor });
      rng = created.rngState;
      options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
    } else if (packDef.kind === 'CELESTIAL') {
      // Telescope forces first option to be most played hand's Planet
      if (i === 0 && state.vouchers.includes('v_telescope')) {
        const favHand = getMostPlayedPokerHand(state);
        const favPlanet = PLANETS.find((p) => p.handId === favHand) ?? PLANETS[0];
        usedDefIds.add(favPlanet.id);
        const created = createConsumableInstance(favPlanet.id, 'PLANET', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }

      // 0.3% chance for Black Hole
      const bhRoll = nextRandom(rng);
      rng = bhRoll.rngState;
      if (bhRoll.value < 0.003 && !usedDefIds.has('c_black_hole')) {
        usedDefIds.add('c_black_hole');
        const created = createConsumableInstance('c_black_hole', 'SPECTRAL', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }

      let pPool = PLANETS.filter(
        (p) => (!p.isSecret || state.handLevels[p.handId]?.unlocked) && (showman || !usedDefIds.has(p.id))
      );
      if (pPool.length === 0) pPool = PLANETS.filter((p) => !p.isSecret || state.handLevels[p.handId]?.unlocked);
      const picked = pickRandom(rng, pPool);
      rng = picked.rngState;
      usedDefIds.add(picked.item.id);
      const created = createConsumableInstance(picked.item.id, 'PLANET', rng, { discountFactor });
      rng = created.rngState;
      options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
    } else if (packDef.kind === 'STANDARD') {
      const gen = generateRandomPlayingCard(state, rng, true);
      rng = gen.rngState;
      options.push({ optionId: optUid.id, kind: 'PLAYING_CARD', card: gen.card });
    } else if (packDef.kind === 'BUFFOON') {
      const defPick = pickEligibleJokerDefId(state, rng, undefined, showman ? undefined : usedDefIds);
      rng = defPick.rngState;
      usedDefIds.add(defPick.defId);
      const ed = rollJokerEdition(rng, state.vouchers);
      rng = ed.rngState;
      const stickers = rollStakeStickers(defPick.defId, state, rng);
      rng = stickers.rngState;
      const created = createJokerInstance(defPick.defId, rng, {
        edition: ed.edition,
        eternal: stickers.eternal,
        perishable: stickers.perishable,
        rental: stickers.rental,
        discountFactor,
      });
      rng = created.rngState;
      options.push({ optionId: optUid.id, kind: 'JOKER', joker: created.joker });
    } else {
      // SPECTRAL PACK: 0.3% chance for Soul, 0.3% chance for Black Hole
      const specialRoll = nextRandom(rng);
      rng = specialRoll.rngState;
      if (specialRoll.value < 0.003 && !usedDefIds.has('c_soul')) {
        usedDefIds.add('c_soul');
        const created = createConsumableInstance('c_soul', 'SPECTRAL', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }
      if (specialRoll.value >= 0.003 && specialRoll.value < 0.006 && !usedDefIds.has('c_black_hole')) {
        usedDefIds.add('c_black_hole');
        const created = createConsumableInstance('c_black_hole', 'SPECTRAL', rng, { discountFactor });
        rng = created.rngState;
        options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
        continue;
      }

      let sPool = SPECTRALS.filter((s) => !s.isSpecialDropOnly && (showman || !usedDefIds.has(s.id)));
      if (sPool.length === 0) sPool = SPECTRALS.filter((s) => !s.isSpecialDropOnly);
      const picked = pickRandom(rng, sPool);
      rng = picked.rngState;
      usedDefIds.add(picked.item.id);
      const created = createConsumableInstance(picked.item.id, 'SPECTRAL', rng, { discountFactor });
      rng = created.rngState;
      options.push({ optionId: optUid.id, kind: 'CONSUMABLE', consumable: created.consumable });
    }
  }

  // Deal temporary sample hand from fullDeck when opening Arcana or Spectral packs
  let sampleHand: CardInstance[] = [];
  if (packDef.kind === 'ARCANA' || packDef.kind === 'SPECTRAL') {
    const shuffled = shuffleCards(rng, state.fullDeck);
    rng = shuffled.rngState;
    const drawCount = Math.min(getEffectiveHandSize(state), shuffled.items.length);
    sampleHand = shuffled.items.slice(0, drawCount).map((c) => ({ ...c, debuffed: false, faceDown: false }));
  }

  return {
    ...state,
    rngState: rng,
    phase: 'PACK_OPENING',
    openPack: {
      packDefId: packDef.id,
      kind: packDef.kind,
      size: packDef.size,
      title: packDef.name,
      options,
      picksRemaining: packDef.chooseCount,
      sampleHand,
      selectedSampleCardIds: [],
      returnPhase,
    },
    statusBanner: null,
  };
}

export function calculateAndApplyCashOut(state: RunState): RunState {
  let rng = state.rngState;
  const deck = DECKS_BY_ID[state.deckId];
  const blindState = state.anteBlinds[state.currentBlindSlot];
  const isBoss = state.currentBlindSlot === 'BOSS';
  const oopsCount = getOopsAll6sCount(state.jokers);
  const discountFactor = getDiscountFactor(state.vouchers);

  const items: CashOutLineItem[] = [];

  // 1. Blind reward
  const blindReward = blindState.rewardMoney;
  if (blindReward > 0) {
    items.push({
      id: 'blind_reward',
      label:
        state.currentBlindSlot === 'SMALL'
          ? 'Ciega Pequeña'
          : state.currentBlindSlot === 'BIG'
            ? 'Ciega Grande'
            : BOSS_BLINDS_BY_ID[blindState.bossId!]?.name ?? 'Ciega Jefe',
      amount: blindReward,
    });
  }

  // 2. Remaining hands bonus
  const perHand = deck.modifiers.moneyPerRemainingHand ?? 1;
  const handsRemainingBonus = state.roundState.handsRemaining * perHand;
  if (handsRemainingBonus > 0) {
    items.push({
      id: 'hands_remaining',
      label: `Manos restantes (${state.roundState.handsRemaining} × $${perHand})`,
      amount: handsRemainingBonus,
    });
  }

  // 3. Remaining discards bonus (Green Deck + Delayed Gratification)
  const perDiscard = deck.modifiers.moneyPerRemainingDiscard ?? 0;
  let discardsRemainingBonus = state.roundState.discardsRemaining * perDiscard;
  if (discardsRemainingBonus > 0) {
    items.push({
      id: 'discards_remaining',
      label: `Descartes restantes (${state.roundState.discardsRemaining} × $${perDiscard})`,
      amount: discardsRemainingBonus,
    });
  }

  const delayedGratCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'j_delayed_grat').length;
  if (delayedGratCount > 0 && state.roundState.discardsUsedThisRound === 0 && state.roundState.discardsRemaining > 0) {
    const dgAmount = delayedGratCount * state.roundState.discardsRemaining * 2;
    discardsRemainingBonus += dgAmount;
    items.push({
      id: 'delayed_grat',
      label: 'Gratificación Aplazada',
      amount: dgAmount,
    });
  }

  // 4. Interest
  let interestBonus = 0;
  if (!deck.modifiers.noInterest && state.money >= 5) {
    const maxUnits = state.vouchers.includes('v_money_tree')
      ? 20
      : state.vouchers.includes('v_seed_money')
        ? 10
        : 5;
    const toTheMoonCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'j_to_the_moon').length;
    const units = Math.min(maxUnits, Math.floor(state.money / 5));
    interestBonus = units * (1 + toTheMoonCount);
    if (interestBonus > 0) {
      items.push({
        id: 'interest',
        label: `Interés ($${maxUnits * (1 + toTheMoonCount)} máx.)`,
        amount: interestBonus,
      });
    }
  }

  // 5. Held-in-hand Gold cards & Blue Seals (with Red Seal + Mime retriggers!)
  const mimeCount = state.jokers.filter((j) => !j.debuffed && j.defId === 'j_mime').length;
  let goldCardTotal = 0;
  let nextConsumables = [...state.consumables];

  for (const card of state.hand) {
    if (card.debuffed) continue;
    const triggers = 1 + (card.seal === 'RED' ? 1 : 0) + mimeCount;
    if (card.enhancement === 'GOLD') {
      goldCardTotal += 3 * triggers;
    }
    if (card.seal === 'BLUE' && state.roundState.lastPlayedHandId) {
      const planetDef = PLANETS.find((p) => p.handId === state.roundState.lastPlayedHandId);
      if (planetDef) {
        for (let t = 0; t < triggers; t++) {
          const maxCons = getEffectiveMaxConsumables({
            consumableSlots: state.consumableSlots,
            consumables: nextConsumables,
            vouchers: state.vouchers,
          });
          if (nextConsumables.length < maxCons) {
            const created = createConsumableInstance(planetDef.id, 'PLANET', rng, { discountFactor });
            rng = created.rngState;
            nextConsumables = [...nextConsumables, created.consumable];
          }
        }
      }
    }
  }

  let jokerAndCardBonus = 0;
  if (goldCardTotal > 0) {
    jokerAndCardBonus += goldCardTotal;
    items.push({
      id: 'gold_cards',
      label: 'Cartas de Oro en mano',
      amount: goldCardTotal,
    });
  }

  // 6. End-of-round Joker economy, scaling, decay & stickers
  let grosMichelExtinct = state.grosMichelExtinct;
  let rentalDeduction = 0;
  let bannerMsg: string | null = null;
  let giftCardTriggers = 0;

  const survivingJokers: JokerInstance[] = [];

  for (const j of state.jokers) {
    let updated: JokerInstance = {
      ...j,
      faceDown: false,
      // Clear temporary Crimson Heart debuff (perishable debuff stays!)
      debuffed: Boolean(j.perishable && (j.perishableRoundsLeft ?? 0) <= 0),
      counters: { ...j.counters },
    };

    if (!j.debuffed) {
      if (j.defId === 'j_golden') {
        jokerAndCardBonus += 4;
        items.push({ id: `j_${j.instanceId}`, label: 'Comodín Dorado', amount: 4, sourceJokerInstanceId: j.instanceId });
      } else if (j.defId === 'j_cloud_9') {
        const nines = state.fullDeck.filter((c) => c.rank === 9 && c.enhancement !== 'STONE').length;
        if (nines > 0) {
          jokerAndCardBonus += nines;
          items.push({
            id: `j_${j.instanceId}`,
            label: `Séptimo Cielo (${nines}×9)`,
            amount: nines,
            sourceJokerInstanceId: j.instanceId,
          });
        }
      } else if (j.defId === 'j_rocket') {
        let payout = typeof updated.counters.payout === 'number' ? updated.counters.payout : 1;
        if (isBoss) {
          payout += 2;
          updated.counters.payout = payout;
        }
        jokerAndCardBonus += payout;
        items.push({
          id: `j_${j.instanceId}`,
          label: 'Cohete',
          amount: payout,
          sourceJokerInstanceId: j.instanceId,
        });
      } else if (j.defId === 'j_satellite') {
        const uniquePlanets = state.stats.uniquePlanetsUsed.length;
        if (uniquePlanets > 0) {
          jokerAndCardBonus += uniquePlanets;
          items.push({
            id: `j_${j.instanceId}`,
            label: 'Satélite',
            amount: uniquePlanets,
            sourceJokerInstanceId: j.instanceId,
          });
        }
      } else if (j.defId === 'j_egg') {
        updated.sellValue += 3;
      } else if (j.defId === 'j_gift_card') {
        giftCardTriggers += 1;
      } else if (j.defId === 'j_popcorn') {
        updated.multBonus -= 4;
        if (updated.multBonus <= 0) {
          bannerMsg = '¡Palomitas comidas!';
          continue; // Self-destructs
        }
      } else if (j.defId === 'j_gros_michel') {
        const roll = rollChance(rng, 1, 6, oopsCount);
        rng = roll.rngState;
        if (roll.hit) {
          grosMichelExtinct = true;
          bannerMsg = '¡Gros Michel extinto!';
          continue;
        }
      } else if (j.defId === 'j_cavendish') {
        const roll = rollChance(rng, 1, 1000, oopsCount);
        rng = roll.rngState;
        if (roll.hit) {
          bannerMsg = '¡Cavendish extinto!';
          continue;
        }
      }
    }

    // Stake stickers: Rental (-$3) & Perishable (-1 round)
    if (updated.rental) {
      rentalDeduction += 3;
    }
    if (updated.perishable && !updated.debuffed) {
      const left = Math.max(0, (updated.perishableRoundsLeft ?? 5) - 1);
      updated.perishableRoundsLeft = left;
      if (left <= 0) updated.debuffed = true;
    }

    survivingJokers.push(updated);
  }

  // Apply Gift Card sellValue boost across all surviving Jokers & Consumables
  const finalJokers =
    giftCardTriggers > 0
      ? survivingJokers.map((j) => ({ ...j, sellValue: j.sellValue + giftCardTriggers }))
      : survivingJokers;
  if (giftCardTriggers > 0) {
    nextConsumables = nextConsumables.map((c) => ({ ...c, sellValue: c.sellValue + giftCardTriggers }));
  }

  // Investment Tags pay +$25 each upon Boss Blind defeat
  let nextTags = [...state.tags];
  if (isBoss) {
    const invTags = nextTags.filter((t) => t.tagId === 'tag_investment');
    if (invTags.length > 0) {
      const invAmount = invTags.length * 25;
      jokerAndCardBonus += invAmount;
      items.push({
        id: 'tag_investment',
        label: `Etiqueta de Inversión (×${invTags.length})`,
        amount: invAmount,
      });
      nextTags = nextTags.filter((t) => t.tagId !== 'tag_investment');
    }

    // Anaglyph Deck grants a Double Tag after every Boss Blind!
    if (deck.modifiers.doubleTagOnBossDefeat) {
      const tagUid = makeUid(rng, 'tag');
      rng = tagUid.rngState;
      nextTags = [...nextTags, { instanceId: tagUid.id, tagId: 'tag_double' }];
    }
  }

  if (rentalDeduction > 0) {
    items.push({
      id: 'rental_deduction',
      label: 'Comodines de Alquiler',
      amount: -rentalDeduction,
    });
  }

  const totalEarned =
    blindReward + handsRemainingBonus + discardsRemainingBonus + interestBonus + jokerAndCardBonus - rentalDeduction;

  // Rotate round-end Joker suit/rank targets
  const otherSuits = ALL_SUITS.filter((s) => s !== state.roundState.ancientJokerSuit);
  const nextAncient = pickRandom(rng, otherSuits);
  rng = nextAncient.rngState;

  const nonStoneDeck = state.fullDeck.filter((c) => c.enhancement !== 'STONE');
  let nextCastleSuit: Suit = 'SPADES';
  let nextIdol = state.roundState.idolTarget;
  let nextMailRank: Rank = state.roundState.mailInRebateRank;
  if (nonStoneDeck.length > 0) {
    const castlePick = pickRandom(rng, nonStoneDeck);
    rng = castlePick.rngState;
    nextCastleSuit = castlePick.item.suit;

    const idolPick = pickRandom(rng, nonStoneDeck);
    rng = idolPick.rngState;
    nextIdol = { rank: idolPick.item.rank, suit: idolPick.item.suit };

    const mailPick = pickRandom(rng, nonStoneDeck);
    rng = mailPick.rngState;
    nextMailRank = mailPick.item.rank;
  }

  const summary: CashOutSummary = {
    blindSlot: state.currentBlindSlot,
    blindName:
      state.currentBlindSlot === 'SMALL'
        ? 'Ciega Pequeña'
        : state.currentBlindSlot === 'BIG'
          ? 'Ciega Grande'
          : BOSS_BLINDS_BY_ID[blindState.bossId!]?.name ?? 'Ciega Jefe',
    blindReward,
    handsRemainingBonus,
    discardsRemainingBonus,
    interestBonus,
    jokerAndCardBonus,
    rentalDeduction,
    totalEarned,
    items,
  };

  // Mark current blind as DEFEATED
  const updatedBlinds = {
    ...state.anteBlinds,
    [state.currentBlindSlot]: {
      ...blindState,
      status: 'DEFEATED' as const,
    },
  };

  return {
    ...state,
    rngState: rng,
    phase: 'CASH_OUT',
    jokers: finalJokers,
    consumables: nextConsumables,
    tags: nextTags,
    grosMichelExtinct,
    anteBlinds: updatedBlinds,
    cashOutSummary: summary,
    roundState: {
      ...state.roundState,
      crimsonHeartDisabledJokerId: null,
      forcedSelectedCardId: null,
      tempHandSizeDelta: 0,
      ancientJokerSuit: nextAncient.item,
      castleSuit: nextCastleSuit,
      idolTarget: nextIdol,
      mailInRebateRank: nextMailRank,
    },
    statusBanner: bannerMsg ?? state.statusBanner,
  };
}

export function rollBossBlindForAnte(
  ante: number,
  bossesSeen: readonly BossBlindId[],
  rngState: number,
  excludeBossId?: BossBlindId
): { bossId: BossBlindId; bossesSeen: BossBlindId[]; rngState: number } {
  const isShowdown = ante > 0 && ante % 8 === 0;
  const eligibleBase = BOSS_BLINDS.filter((b) =>
    isShowdown ? b.isShowdownBoss : !b.isShowdownBoss && b.minAnte <= ante
  );
  const seenSet = new Set(bossesSeen);
  let pool = eligibleBase.filter((b) => b.bossId && !seenSet.has(b.bossId) && b.bossId !== excludeBossId);

  let nextSeen = [...bossesSeen];
  if (pool.length === 0) {
    // Reset unseen pool for this category once all have been seen
    pool = eligibleBase.filter((b) => b.bossId && b.bossId !== excludeBossId);
    if (pool.length === 0) pool = eligibleBase;
    nextSeen = excludeBossId ? [excludeBossId] : [];
  }

  const picked = pickRandom(rngState, pool);
  const bossId = picked.item.bossId ?? ('the_hook' as BossBlindId);
  if (!nextSeen.includes(bossId)) nextSeen.push(bossId);
  markDiscovered([bossId]);

  return { bossId, bossesSeen: nextSeen, rngState: picked.rngState };
}

export function rerollCurrentAnteBoss(state: RunState): RunState {
  const currentBoss = state.anteBlinds.BOSS.bossId;
  const rolled = rollBossBlindForAnte(state.ante, state.bossesSeen, state.rngState, currentBoss);
  const bossDef = BOSS_BLINDS_BY_ID[rolled.bossId];
  const stake = STAKES_BY_ID[state.stakeId];
  const deck = DECKS_BY_ID[state.deckId];
  const baseChips = getBlindBaseChips(state.ante, stake.scalingTier);
  const deckMult = deck.modifiers.blindSizeMultiplier ?? 1;
  const targetChips = Math.floor(baseChips * bossDef.scoreMultiplier * deckMult);

  return {
    ...state,
    rngState: rolled.rngState,
    bossesSeen: rolled.bossesSeen,
    anteBlinds: {
      ...state.anteBlinds,
      BOSS: {
        ...state.anteBlinds.BOSS,
        blindDefId: bossDef.id,
        bossId: rolled.bossId,
        targetChips,
        rewardMoney: bossDef.rewardMoney,
      },
    },
  };
}

export function resolveSkipTag(state: RunState, tagId: SkipTagId): RunState {
  const tagDef = SKIP_TAGS_BY_ID[tagId];
  if (!tagDef) return state;
  markDiscovered([tagId]);

  let rng = state.rngState;

  // Double Tag simply appends itself to the tag queue
  if (tagId === 'tag_double') {
    const uid = makeUid(rng, 'tag');
    return {
      ...state,
      rngState: uid.rngState,
      tags: [...state.tags, { instanceId: uid.id, tagId: 'tag_double' }],
    };
  }

  // Non-Double Tag consumes ALL queued Double Tags and resolves `1 + doubleCount` times!
  const doubleCount = state.tags.filter((t) => t.tagId === 'tag_double').length;
  const remainingTags = state.tags.filter((t) => t.tagId !== 'tag_double');
  const triggerCount = 1 + doubleCount;

  let next: RunState = {
    ...state,
    tags: remainingTags,
  };

  if (tagId === 'tag_economy') {
    let money = next.money;
    for (let i = 0; i < triggerCount; i++) {
      money += Math.min(40, Math.max(0, money));
    }
    return {
      ...next,
      money,
      statusBanner: `Etiqueta Económica (×${triggerCount}): +$${money - next.money}`,
    };
  }

  if (tagId === 'tag_boss') {
    for (let i = 0; i < triggerCount; i++) {
      next = rerollCurrentAnteBoss(next);
    }
    const newBossName = BOSS_BLINDS_BY_ID[next.anteBlinds.BOSS.bossId!]?.name ?? 'Ciega Jefe';
    return {
      ...next,
      statusBanner: `Nueva Ciega Jefe: ${newBossName}`,
    };
  }

  // Immediate free pack tags
  const immediatePackId = PACK_TAG_TO_PACK_ID[tagId];
  if (immediatePackId) {
    // Queue any extra doubled pack copies to open consecutively when this pack finishes
    const extraCopies = [];
    for (let i = 1; i < triggerCount; i++) {
      const uid = makeUid(rng, 'tag');
      rng = uid.rngState;
      extraCopies.push({ instanceId: uid.id, tagId });
    }
    next = {
      ...next,
      rngState: rng,
      tags: [...next.tags, ...extraCopies],
    };
    return openBoosterPack(next, immediatePackId, 'BLIND_SELECT');
  }

  // Queued tags (NEXT_SHOP, BOSS_DEFEAT, NEXT_ROUND)
  const queued = [...next.tags];
  for (let i = 0; i < triggerCount; i++) {
    const uid = makeUid(rng, 'tag');
    rng = uid.rngState;
    queued.push({ instanceId: uid.id, tagId });
  }

  // unused JOKERS import guard
  void JOKERS;
  void round2;

  return {
    ...next,
    rngState: rng,
    tags: queued,
    statusBanner: triggerCount > 1 ? `${tagDef.name} ×${triggerCount}` : tagDef.name,
  };
}
