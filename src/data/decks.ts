import type { DeckDef, DeckId } from '../types/game';

/**
 * All 15 playable authentic Balatro Decks with Spanish UI translations
 * and exact starting run modifiers.
 */
export const DECKS: DeckDef[] = [
  {
    id: 'red',
    name: 'Baraja Roja',
    englishName: 'Red Deck',
    description: '+1 descarte en cada ronda.',
    accentColor: '#ff4c40',
    modifiers: {
      discardsDelta: 1,
    },
  },
  {
    id: 'blue',
    name: 'Baraja Azul',
    englishName: 'Blue Deck',
    description: '+1 mano en cada ronda.',
    accentColor: '#009dff',
    modifiers: {
      handsDelta: 1,
    },
  },
  {
    id: 'yellow',
    name: 'Baraja Amarilla',
    englishName: 'Yellow Deck',
    description: 'Comienza la partida con $10 extra.',
    accentColor: '#f5b82e',
    modifiers: {
      startingMoneyDelta: 10,
    },
  },
  {
    id: 'green',
    name: 'Baraja Verde',
    englishName: 'Green Deck',
    description:
      'Al final de cada ronda: $2 por mano restante y $1 por descarte restante. No ganas interés.',
    accentColor: '#34c759',
    modifiers: {
      noInterest: true,
      moneyPerRemainingHand: 2,
      moneyPerRemainingDiscard: 1,
    },
  },
  {
    id: 'black',
    name: 'Baraja Negra',
    englishName: 'Black Deck',
    description: '+1 ranura de Comodín, -1 mano en cada ronda.',
    accentColor: '#3a414a',
    modifiers: {
      jokerSlotsDelta: 1,
      handsDelta: -1,
    },
  },
  {
    id: 'magic',
    name: 'Baraja Mágica',
    englishName: 'Magic Deck',
    description: 'Comienza con el vale Bola de Cristal y 2 copias de El Loco.',
    accentColor: '#9e58ff',
    modifiers: {
      startingVouchers: ['v_crystal_ball'],
      startingConsumables: [
        { type: 'TAROT', defId: 'c_fool' },
        { type: 'TAROT', defId: 'c_fool' },
      ],
    },
  },
  {
    id: 'nebula',
    name: 'Baraja Nebulosa',
    englishName: 'Nebula Deck',
    description: 'Comienza con el vale Telescopio y -1 ranura de consumibles.',
    accentColor: '#15c2d6',
    modifiers: {
      startingVouchers: ['v_telescope'],
      consumableSlotsDelta: -1,
    },
  },
  {
    id: 'ghost',
    name: 'Baraja Fantasma',
    englishName: 'Ghost Deck',
    description:
      'Las cartas Espectrales pueden aparecer en la tienda; comienza con una carta de Maleficio (Hex).',
    accentColor: '#7b8cde',
    modifiers: {
      spectralsInShop: true,
      startingConsumables: [{ type: 'SPECTRAL', defId: 'c_hex' }],
    },
  },
  {
    id: 'abandoned',
    name: 'Baraja Abandonada',
    englishName: 'Abandoned Deck',
    description: 'Comienza la partida sin cartas de figura (J, Q, K) en tu baraja (40 cartas).',
    accentColor: '#b5845b',
    modifiers: {
      noFaceCards: true,
    },
  },
  {
    id: 'checkered',
    name: 'Baraja a Cuadros',
    englishName: 'Checkered Deck',
    description: 'Comienza la partida con 26 Picas y 26 Corazones en tu baraja.',
    accentColor: '#e04f5f',
    modifiers: {
      checkeredSuits: true,
    },
  },
  {
    id: 'zodiac',
    name: 'Baraja Zodiacal',
    englishName: 'Zodiac Deck',
    description: 'Comienza con Mercader de Tarot, Mercader de Planetas y Excedente.',
    accentColor: '#6c5ce7',
    modifiers: {
      startingVouchers: ['v_tarot_merchant', 'v_planet_merchant', 'v_overstock'],
    },
  },
  {
    id: 'painted',
    name: 'Baraja Pintada',
    englishName: 'Painted Deck',
    description: '+2 al tamaño de mano, -1 ranura de Comodín.',
    accentColor: '#ff7f50',
    modifiers: {
      handSizeDelta: 2,
      jokerSlotsDelta: -1,
    },
  },
  {
    id: 'anaglyph',
    name: 'Baraja Anaglifo',
    englishName: 'Anaglyph Deck',
    description: 'Después de derrotar a cada Ciega Jefe, gana una Etiqueta Doble.',
    accentColor: '#00d2d3',
    modifiers: {
      doubleTagOnBossDefeat: true,
    },
  },
  {
    id: 'plasma',
    name: 'Baraja de Plasma',
    englishName: 'Plasma Deck',
    description:
      'Equilibra las Fichas y el Multi al calcular la puntuación de la mano jugada. Tamaño base de la Ciega X2.',
    accentColor: '#ff6bcb',
    modifiers: {
      plasmaBalanceScoring: true,
      blindSizeMultiplier: 2,
    },
  },
  {
    id: 'erratic',
    name: 'Baraja Errática',
    englishName: 'Erratic Deck',
    description: 'Todas las categorías y palos de la baraja inicial son completamente aleatorios.',
    accentColor: '#fdcb6e',
    modifiers: {
      randomizeDeck: true,
    },
  },
];

export const DECKS_BY_ID: Record<DeckId, DeckDef> = DECKS.reduce(
  (acc, deck) => {
    acc[deck.id] = deck;
    return acc;
  },
  {} as Record<DeckId, DeckDef>
);
