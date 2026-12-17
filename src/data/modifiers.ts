import type {
  BoosterPackDef,
  Enhancement,
  JokerEdition,
  Seal,
} from '../types/game';

export interface ModifierMeta<T extends string> {
  id: T;
  name: string;
  englishName: string;
  description: string;
  extraCost?: number;
}

export const ENHANCEMENT_META: Record<Enhancement, ModifierMeta<Enhancement>> = {
  NONE: {
    id: 'NONE',
    name: 'Sin mejora',
    englishName: 'None',
    description: 'Carta estándar sin mejora.',
  },
  BONUS: {
    id: 'BONUS',
    name: 'Carta Adicional',
    englishName: 'Bonus Card',
    description: '+30 Fichas extra al anotar.',
  },
  MULT: {
    id: 'MULT',
    name: 'Carta Multi',
    englishName: 'Mult Card',
    description: '+4 Multi al anotar.',
  },
  WILD: {
    id: 'WILD',
    name: 'Carta Versátil',
    englishName: 'Wild Card',
    description: 'Cuenta como cualquier palo simultáneamente.',
  },
  GLASS: {
    id: 'GLASS',
    name: 'Carta de Vidrio',
    englishName: 'Glass Card',
    description: 'X2 Multi al anotar; 1 de 4 de probabilidad de romperse tras puntuar.',
  },
  STEEL: {
    id: 'STEEL',
    name: 'Carta de Acero',
    englishName: 'Steel Card',
    description: 'X1.5 Multi mientras esta carta permanece en tu mano.',
  },
  STONE: {
    id: 'STONE',
    name: 'Carta de Piedra',
    englishName: 'Stone Card',
    description: '+50 Fichas; sin categoría ni palo, siempre puntúa al jugarse.',
  },
  GOLD: {
    id: 'GOLD',
    name: 'Carta de Oro',
    englishName: 'Gold Card',
    description: 'Gana $3 si esta carta permanece en tu mano al final de la ronda.',
  },
  LUCKY: {
    id: 'LUCKY',
    name: 'Carta de la Suerte',
    englishName: 'Lucky Card',
    description: '1 de 5 de probabilidad de +20 Multi; 1 de 15 de ganar $20 al anotar.',
  },
};

export const EDITION_META: Record<JokerEdition, ModifierMeta<JokerEdition>> = {
  NONE: {
    id: 'NONE',
    name: 'Base',
    englishName: 'Base',
    description: 'Sin edición especial.',
    extraCost: 0,
  },
  FOIL: {
    id: 'FOIL',
    name: 'Laminada',
    englishName: 'Foil',
    description: '+50 Fichas.',
    extraCost: 2,
  },
  HOLO: {
    id: 'HOLO',
    name: 'Holográfica',
    englishName: 'Holographic',
    description: '+10 Multi.',
    extraCost: 3,
  },
  POLYCHROME: {
    id: 'POLYCHROME',
    name: 'Policroma',
    englishName: 'Polychrome',
    description: 'X1.5 Multi.',
    extraCost: 5,
  },
  NEGATIVE: {
    id: 'NEGATIVE',
    name: 'Negativa',
    englishName: 'Negative',
    description: '+1 ranura de Comodín (o consumible mientras se conserva).',
    extraCost: 5,
  },
};

export const SEAL_META: Record<Seal, ModifierMeta<Seal>> = {
  NONE: {
    id: 'NONE',
    name: 'Sin sello',
    englishName: 'None',
    description: 'Sin sello.',
  },
  GOLD: {
    id: 'GOLD',
    name: 'Sello de Oro',
    englishName: 'Gold Seal',
    description: 'Gana $3 cuando esta carta se juega y anota.',
  },
  RED: {
    id: 'RED',
    name: 'Sello Rojo',
    englishName: 'Red Seal',
    description: 'Reactiva esta carta 1 vez adicional (al anotar o en mano).',
  },
  BLUE: {
    id: 'BLUE',
    name: 'Sello Azul',
    englishName: 'Blue Seal',
    description:
      'Crea la carta de Planeta de la última mano de póker jugada si permanece en tu mano al final de la ronda (debe haber espacio).',
  },
  PURPLE: {
    id: 'PURPLE',
    name: 'Sello Púrpura',
    englishName: 'Purple Seal',
    description: 'Crea una carta de Tarot aleatoria al ser descartada (debe haber espacio).',
  },
};

/**
 * All 15 authentic Booster Pack variants across the 5 pack families.
 * Shop weights follow Balatro v1.0.1f pool weights.
 */
export const BOOSTER_PACKS: BoosterPackDef[] = [
  // ARCANA PACKS
  {
    id: 'pack_arcana_normal',
    kind: 'ARCANA',
    size: 'NORMAL',
    name: 'Paquete Arcano',
    englishName: 'Arcana Pack',
    description: 'Elige 1 de hasta 3 cartas de Tarot para usar de inmediato.',
    baseCost: 4,
    totalCards: 3,
    chooseCount: 1,
    weight: 4,
  },
  {
    id: 'pack_arcana_jumbo',
    kind: 'ARCANA',
    size: 'JUMBO',
    name: 'Paquete Arcano Jumbo',
    englishName: 'Jumbo Arcana Pack',
    description: 'Elige 1 de hasta 5 cartas de Tarot para usar de inmediato.',
    baseCost: 6,
    totalCards: 5,
    chooseCount: 1,
    weight: 2,
  },
  {
    id: 'pack_arcana_mega',
    kind: 'ARCANA',
    size: 'MEGA',
    name: 'Paquete Mega Arcano',
    englishName: 'Mega Arcana Pack',
    description: 'Elige hasta 2 de 5 cartas de Tarot para usar de inmediato.',
    baseCost: 8,
    totalCards: 5,
    chooseCount: 2,
    weight: 0.5,
  },

  // CELESTIAL PACKS
  {
    id: 'pack_celestial_normal',
    kind: 'CELESTIAL',
    size: 'NORMAL',
    name: 'Paquete Celestial',
    englishName: 'Celestial Pack',
    description: 'Elige 1 de hasta 3 cartas de Planeta para usar de inmediato.',
    baseCost: 4,
    totalCards: 3,
    chooseCount: 1,
    weight: 4,
  },
  {
    id: 'pack_celestial_jumbo',
    kind: 'CELESTIAL',
    size: 'JUMBO',
    name: 'Paquete Celestial Jumbo',
    englishName: 'Jumbo Celestial Pack',
    description: 'Elige 1 de hasta 5 cartas de Planeta para usar de inmediato.',
    baseCost: 6,
    totalCards: 5,
    chooseCount: 1,
    weight: 2,
  },
  {
    id: 'pack_celestial_mega',
    kind: 'CELESTIAL',
    size: 'MEGA',
    name: 'Paquete Mega Celestial',
    englishName: 'Mega Celestial Pack',
    description: 'Elige hasta 2 de 5 cartas de Planeta para usar de inmediato.',
    baseCost: 8,
    totalCards: 5,
    chooseCount: 2,
    weight: 0.5,
  },

  // STANDARD PACKS
  {
    id: 'pack_standard_normal',
    kind: 'STANDARD',
    size: 'NORMAL',
    name: 'Paquete Estándar',
    englishName: 'Standard Pack',
    description: 'Elige 1 de hasta 3 cartas de juego para añadir a tu baraja.',
    baseCost: 4,
    totalCards: 3,
    chooseCount: 1,
    weight: 4,
  },
  {
    id: 'pack_standard_jumbo',
    kind: 'STANDARD',
    size: 'JUMBO',
    name: 'Paquete Estándar Jumbo',
    englishName: 'Jumbo Standard Pack',
    description: 'Elige 1 de hasta 5 cartas de juego para añadir a tu baraja.',
    baseCost: 6,
    totalCards: 5,
    chooseCount: 1,
    weight: 2,
  },
  {
    id: 'pack_standard_mega',
    kind: 'STANDARD',
    size: 'MEGA',
    name: 'Paquete Mega Estándar',
    englishName: 'Mega Standard Pack',
    description: 'Elige hasta 2 de 5 cartas de juego para añadir a tu baraja.',
    baseCost: 8,
    totalCards: 5,
    chooseCount: 2,
    weight: 0.5,
  },

  // BUFFOON PACKS
  {
    id: 'pack_buffoon_normal',
    kind: 'BUFFOON',
    size: 'NORMAL',
    name: 'Paquete de Bufón',
    englishName: 'Buffoon Pack',
    description: 'Elige 1 de hasta 2 cartas de Comodín.',
    baseCost: 4,
    totalCards: 2,
    chooseCount: 1,
    weight: 1.2,
  },
  {
    id: 'pack_buffoon_jumbo',
    kind: 'BUFFOON',
    size: 'JUMBO',
    name: 'Paquete de Bufón Jumbo',
    englishName: 'Jumbo Buffoon Pack',
    description: 'Elige 1 de hasta 4 cartas de Comodín.',
    baseCost: 6,
    totalCards: 4,
    chooseCount: 1,
    weight: 0.6,
  },
  {
    id: 'pack_buffoon_mega',
    kind: 'BUFFOON',
    size: 'MEGA',
    name: 'Paquete Mega Bufón',
    englishName: 'Mega Buffoon Pack',
    description: 'Elige hasta 2 de 4 cartas de Comodín.',
    baseCost: 8,
    totalCards: 4,
    chooseCount: 2,
    weight: 0.15,
  },

  // SPECTRAL PACKS
  {
    id: 'pack_spectral_normal',
    kind: 'SPECTRAL',
    size: 'NORMAL',
    name: 'Paquete Espectral',
    englishName: 'Spectral Pack',
    description: 'Elige 1 de hasta 2 cartas Espectrales para usar de inmediato.',
    baseCost: 4,
    totalCards: 2,
    chooseCount: 1,
    weight: 0.6,
  },
  {
    id: 'pack_spectral_jumbo',
    kind: 'SPECTRAL',
    size: 'JUMBO',
    name: 'Paquete Espectral Jumbo',
    englishName: 'Jumbo Spectral Pack',
    description: 'Elige 1 de hasta 4 cartas Espectrales para usar de inmediato.',
    baseCost: 6,
    totalCards: 4,
    chooseCount: 1,
    weight: 0.3,
  },
  {
    id: 'pack_spectral_mega',
    kind: 'SPECTRAL',
    size: 'MEGA',
    name: 'Paquete Mega Espectral',
    englishName: 'Mega Spectral Pack',
    description: 'Elige hasta 2 de 4 cartas Espectrales para usar de inmediato.',
    baseCost: 8,
    totalCards: 4,
    chooseCount: 2,
    weight: 0.07,
  },
];

export const BOOSTER_PACKS_BY_ID: Record<string, BoosterPackDef> = BOOSTER_PACKS.reduce(
  (acc, pack) => {
    acc[pack.id] = pack;
    return acc;
  },
  {} as Record<string, BoosterPackDef>
);
