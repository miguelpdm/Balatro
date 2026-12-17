import type {
  BoosterPackKind,
  CardEdition,
  Enhancement,
  JokerEdition,
  JokerInstance,
  JokerRarity,
  Rank,
  RunState,
  ScoreBadgeColor,
  Seal,
  Suit,
} from '../types/game';
import { JOKERS_BY_ID } from '../data';

/**
 * Formats chip/score/mult numbers cleanly in Spanish arcade style,
 * switching to compact scientific notation for astronomical Endless scores.
 */
export function formatScore(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e11) {
    return value.toExponential(2).replace('+', '');
  }
  return Math.round(value).toLocaleString('es-ES');
}

export function formatMult(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Math.abs(value) >= 1e8) {
    return value.toExponential(2).replace('+', '');
  }
  if (Number.isInteger(value)) {
    return value.toLocaleString('es-ES');
  }
  const rounded = Math.round(value * 100) / 100;
  return rounded.toLocaleString('es-ES', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

export interface SuitVisualMeta {
  symbol: string;
  name: string;
  singular: string;
  cssClass: string;
  standardColor: string;
  highContrastColor: string;
}

export const SUIT_VISUALS: Record<Suit, SuitVisualMeta> = {
  SPADES: {
    symbol: '♠',
    name: 'Picas',
    singular: 'Picas',
    cssClass: 'suit-spades',
    standardColor: '#23293d',
    highContrastColor: '#1f2538',
  },
  HEARTS: {
    symbol: '♥',
    name: 'Corazones',
    singular: 'Corazones',
    cssClass: 'suit-hearts',
    standardColor: '#ee3539',
    highContrastColor: '#ee3539',
  },
  CLUBS: {
    symbol: '♣',
    name: 'Tréboles',
    singular: 'Tréboles',
    cssClass: 'suit-clubs',
    standardColor: '#23293d',
    highContrastColor: '#0e8a6d',
  },
  DIAMONDS: {
    symbol: '♦',
    name: 'Diamantes',
    singular: 'Diamantes',
    cssClass: 'suit-diamonds',
    standardColor: '#ee3539',
    highContrastColor: '#ef6c1e',
  },
};

export const RANK_NAMES_ES: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'Jota',
  12: 'Reina',
  13: 'Rey',
  14: 'As',
};

export const RANK_SHORT_LABELS: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export interface ModifierDisplayInfo {
  name: string;
  description: string;
  cssClass: string;
  shortLabel: string;
  badgeClass: string;
}

export const ENHANCEMENT_DISPLAY: Record<Enhancement, ModifierDisplayInfo> = {
  NONE: {
    name: 'Sin mejora',
    description: '',
    cssClass: '',
    shortLabel: '',
    badgeClass: '',
  },
  BONUS: {
    name: 'Carta Adicional',
    description: '+30 Fichas extra al puntuar',
    cssClass: 'enhancement-bonus',
    shortLabel: '+30 Fichas',
    badgeClass: 'badge-chips',
  },
  MULT: {
    name: 'Carta Multi',
    description: '+4 Multi al puntuar',
    cssClass: 'enhancement-mult',
    shortLabel: '+4 Multi',
    badgeClass: 'badge-mult',
  },
  WILD: {
    name: 'Carta Versátil',
    description: 'Cuenta como todos los palos a la vez',
    cssClass: 'enhancement-wild',
    shortLabel: 'Versátil',
    badgeClass: 'badge-tarot',
  },
  GLASS: {
    name: 'Carta de Cristal',
    description: 'X2 Multi al puntuar (1 de 4 de romperse)',
    cssClass: 'enhancement-glass',
    shortLabel: 'X2 Cristal',
    badgeClass: 'badge-xmult',
  },
  STEEL: {
    name: 'Carta de Acero',
    description: 'X1.5 Multi mientras permanece en tu mano',
    cssClass: 'enhancement-steel',
    shortLabel: 'X1.5 Acero',
    badgeClass: 'badge-xmult',
  },
  STONE: {
    name: 'Carta de Piedra',
    description: '+50 Fichas, sin categoría ni palo, siempre puntúa',
    cssClass: 'enhancement-stone',
    shortLabel: '+50 Piedra',
    badgeClass: 'badge-chips',
  },
  GOLD: {
    name: 'Carta de Oro',
    description: '+$3 si permanece en la mano al final de la ronda',
    cssClass: 'enhancement-gold',
    shortLabel: '+$3 Oro',
    badgeClass: 'badge-money',
  },
  LUCKY: {
    name: 'Carta de la Suerte',
    description: '1 de 5 de +20 Multi; 1 de 15 de ganar $20',
    cssClass: 'enhancement-lucky',
    shortLabel: 'Suerte',
    badgeClass: 'badge-money',
  },
};

export const EDITION_DISPLAY: Record<JokerEdition | CardEdition, ModifierDisplayInfo> = {
  NONE: {
    name: 'Base',
    description: '',
    cssClass: '',
    shortLabel: '',
    badgeClass: '',
  },
  FOIL: {
    name: 'Laminada',
    description: '+50 Fichas',
    cssClass: 'edition-foil',
    shortLabel: 'Laminada',
    badgeClass: 'badge-chips',
  },
  HOLO: {
    name: 'Holográfica',
    description: '+10 Multi',
    cssClass: 'edition-holo',
    shortLabel: 'Holográfica',
    badgeClass: 'badge-mult',
  },
  POLYCHROME: {
    name: 'Policroma',
    description: 'X1.5 Multi',
    cssClass: 'edition-polychrome',
    shortLabel: 'Policroma',
    badgeClass: 'badge-xmult',
  },
  NEGATIVE: {
    name: 'Negativa',
    description: '+1 ranura adicional',
    cssClass: 'edition-negative',
    shortLabel: 'Negativa',
    badgeClass: 'badge-spectral',
  },
};

export const SEAL_DISPLAY: Record<Seal, ModifierDisplayInfo> = {
  NONE: {
    name: 'Sin sello',
    description: '',
    cssClass: '',
    shortLabel: '',
    badgeClass: '',
  },
  GOLD: {
    name: 'Sello de Oro',
    description: 'Gana $3 cuando esta carta se juega y puntúa',
    cssClass: 'card-seal--gold',
    shortLabel: 'Sello Oro',
    badgeClass: 'badge-money',
  },
  RED: {
    name: 'Sello Rojo',
    description: 'Reactiva esta carta 1 vez adicional',
    cssClass: 'card-seal--red',
    shortLabel: 'Sello Rojo',
    badgeClass: 'badge-mult',
  },
  BLUE: {
    name: 'Sello Azul',
    description: 'Crea el Planeta de la última mano jugada si queda en mano al ganar',
    cssClass: 'card-seal--blue',
    shortLabel: 'Sello Azul',
    badgeClass: 'badge-planet',
  },
  PURPLE: {
    name: 'Sello Púrpura',
    description: 'Crea una carta de Tarot al ser descartada',
    cssClass: 'card-seal--purple',
    shortLabel: 'Sello Púrpura',
    badgeClass: 'badge-tarot',
  },
};

export const RARITY_DISPLAY: Record<JokerRarity, { label: string; cssClass: string }> = {
  COMMON: { label: 'Común', cssClass: 'rarity-common' },
  UNCOMMON: { label: 'Poco Común', cssClass: 'rarity-uncommon' },
  RARE: { label: 'Raro', cssClass: 'rarity-rare' },
  LEGENDARY: { label: 'Legendario', cssClass: 'rarity-legendary' },
};

export const PACK_KIND_DISPLAY: Record<
  BoosterPackKind,
  { label: string; badgeClass: string; accent: string; icon: string }
> = {
  ARCANA: {
    label: 'Arcano',
    badgeClass: 'badge-tarot',
    accent: '#9e58ff',
    icon: '✦',
  },
  CELESTIAL: {
    label: 'Celestial',
    badgeClass: 'badge-planet',
    accent: '#15c2d6',
    icon: '🪐',
  },
  STANDARD: {
    label: 'Estándar',
    badgeClass: 'badge-chips',
    accent: '#009dff',
    icon: '♠',
  },
  BUFFOON: {
    label: 'Bufón',
    badgeClass: 'badge-mult',
    accent: '#ff4c40',
    icon: '🃏',
  },
  SPECTRAL: {
    label: 'Espectral',
    badgeClass: 'badge-spectral',
    accent: '#4a78ff',
    icon: '◈',
  },
};

export function getScoreBadgeClass(color: ScoreBadgeColor): string {
  switch (color) {
    case 'blue':
      return 'badge-chips';
    case 'red':
      return 'badge-mult';
    case 'xmult':
      return 'badge-xmult';
    case 'gold':
      return 'badge-money';
    case 'purple':
      return 'badge-tarot';
    case 'cyan':
      return 'badge-planet';
    case 'muted':
    default:
      return '';
  }
}

/**
 * Computes a live Spanish status badge for owned or shop Jokers
 * so players immediately see current scaling totals, rotating suits, or copy targets.
 */
export function getJokerLiveBonusText(
  joker: JokerInstance,
  state?: RunState | null
): { text: string; badgeClass: string } | null {
  const id = joker.defId;

  // Rotating suit / rank Jokers
  if (id === 'j_ancient' && state) {
    const s = SUIT_VISUALS[state.roundState.ancientJokerSuit];
    return { text: `${s.symbol} ${s.name}`, badgeClass: 'badge-xmult' };
  }
  if (id === 'j_castle') {
    const suitPart = state
      ? ` · ${SUIT_VISUALS[state.roundState.castleSuit].symbol}`
      : '';
    return {
      text: `+${joker.chipsBonus} Fichas${suitPart}`,
      badgeClass: 'badge-chips',
    };
  }
  if (id === 'j_idol' && state) {
    const t = state.roundState.idolTarget;
    const s = SUIT_VISUALS[t.suit];
    return {
      text: `${RANK_SHORT_LABELS[t.rank]}${s.symbol}`,
      badgeClass: 'badge-xmult',
    };
  }
  if (id === 'j_mail_in_rebate' && state) {
    return {
      text: `Rango: ${RANK_SHORT_LABELS[state.roundState.mailInRebateRank]}`,
      badgeClass: 'badge-money',
    };
  }

  // Copy Jokers (Blueprint / Brainstorm)
  if ((id === 'j_blueprint' || id === 'j_brainstorm') && state) {
    const idx = state.jokers.findIndex((j) => j.instanceId === joker.instanceId);
    if (idx >= 0) {
      const target =
        id === 'j_blueprint'
          ? state.jokers[idx + 1]
          : idx > 0
            ? state.jokers[0]
            : undefined;
      if (!target) {
        return { text: 'Sin objetivo', badgeClass: '' };
      }
      const targetDef = JOKERS_BY_ID[target.defId];
      if (targetDef && !targetDef.blueprintCompatible) {
        return { text: 'Incompatible', badgeClass: '' };
      }
      return {
        text: `Copia: ${target.faceDown ? '???' : targetDef?.name ?? target.defId}`,
        badgeClass: 'badge-planet',
      };
    }
  }

  // Yorick counter + XMult
  if (id === 'j_yorick') {
    const left = joker.counters?.discardsLeft ?? 23;
    return {
      text: `X${formatMult(joker.xMultBonus)} (${left} desc.)`,
      badgeClass: 'badge-xmult',
    };
  }

  // Rocket escalating payout
  if (id === 'j_rocket') {
    const payout = Number(joker.counters?.payout ?? 1);
    return { text: `+$${payout}/ronda`, badgeClass: 'badge-money' };
  }

  // Explicit runtime XMult scaling (Constellation, Hologram, Vampire, Madness, Ramen, Canio, Glass, Lucky Cat...)
  if (
    joker.xMultBonus > 1 ||
    id === 'j_constellation' ||
    id === 'j_hologram' ||
    id === 'j_vampire' ||
    id === 'j_madness' ||
    id === 'j_ramen' ||
    id === 'j_canio' ||
    id === 'j_glass' ||
    id === 'j_glass_joker' ||
    id === 'j_lucky_cat'
  ) {
    return {
      text: `X${formatMult(joker.xMultBonus)} Multi`,
      badgeClass: 'badge-xmult',
    };
  }

  // Explicit runtime +Mult scaling (Green Joker, Ride the Bus, Spare Trousers, Red Card, Flash Card, Popcorn...)
  if (
    joker.multBonus > 0 ||
    id === 'j_green_joker' ||
    id === 'j_ride_the_bus' ||
    id === 'j_spare_trousers' ||
    id === 'j_red_card' ||
    id === 'j_flash' ||
    id === 'j_flash_card' ||
    id === 'j_popcorn'
  ) {
    return {
      text: `+${formatScore(joker.multBonus)} Multi`,
      badgeClass: 'badge-mult',
    };
  }

  // Explicit runtime +Chips scaling (Runner, Square, Wee, Ice Cream...)
  if (
    joker.chipsBonus > 0 ||
    id === 'j_runner' ||
    id === 'j_square' ||
    id === 'j_square_joker' ||
    id === 'j_wee' ||
    id === 'j_wee_joker' ||
    id === 'j_ice_cream'
  ) {
    return {
      text: `+${formatScore(joker.chipsBonus)} Fichas`,
      badgeClass: 'badge-chips',
    };
  }

  // Dynamic state-computed Jokers
  if (state) {
    if (id === 'j_abstract' || id === 'j_abstract_joker') {
      return {
        text: `+${3 * state.jokers.length} Multi`,
        badgeClass: 'badge-mult',
      };
    }
    if (id === 'j_banner') {
      return {
        text: `+${30 * state.roundState.discardsRemaining} Fichas`,
        badgeClass: 'badge-chips',
      };
    }
    if (id === 'j_blue_joker') {
      return {
        text: `+${2 * state.drawPile.length} Fichas`,
        badgeClass: 'badge-chips',
      };
    }
    if (id === 'j_bull') {
      return {
        text: `+${2 * Math.max(0, state.money)} Fichas`,
        badgeClass: 'badge-chips',
      };
    }
    if (id === 'j_bootstraps') {
      return {
        text: `+${2 * Math.floor(Math.max(0, state.money) / 5)} Multi`,
        badgeClass: 'badge-mult',
      };
    }
    if (id === 'j_fortune_teller') {
      return {
        text: `+${state.stats.tarotsUsedCount} Multi`,
        badgeClass: 'badge-mult',
      };
    }
    if (id === 'j_throwback') {
      return {
        text: `X${formatMult(1 + 0.25 * state.stats.blindsSkippedTotal)} Multi`,
        badgeClass: 'badge-xmult',
      };
    }
    if (id === 'j_steel_joker') {
      const count = state.fullDeck.filter((c) => c.enhancement === 'STEEL').length;
      return {
        text: `X${formatMult(1 + 0.2 * count)} Multi`,
        badgeClass: 'badge-xmult',
      };
    }
    if (id === 'j_drivers_license') {
      const count = state.fullDeck.filter((c) => c.enhancement !== 'NONE').length;
      return {
        text: count >= 16 ? 'X3 Multi (Activo)' : `${count}/16 mejoradas`,
        badgeClass: count >= 16 ? 'badge-xmult' : '',
      };
    }
    if (id === 'j_swashbuckler') {
      const sum = state.jokers
        .filter((j) => j.instanceId !== joker.instanceId)
        .reduce((acc, j) => acc + j.sellValue, 0);
      return { text: `+${sum} Multi`, badgeClass: 'badge-mult' };
    }
    if (id === 'j_cloud_9') {
      const nines = state.fullDeck.filter(
        (c) => c.rank === 9 && c.enhancement !== 'STONE'
      ).length;
      return { text: `+$${nines}/ronda`, badgeClass: 'badge-money' };
    }
  }

  return null;
}
