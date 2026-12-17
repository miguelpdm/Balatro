import type { StakeDef, StakeId } from '../types/game';

/**
 * Exact base Small Blind chip requirements for Antes 1..8 across Balatro v1.0.1f's
 * 3 scaling tiers (index 0 = Ante 1, index 7 = Ante 8).
 */
export const ANTE_BASE_CHIPS: Record<1 | 2 | 3, readonly number[]> = {
  1: [300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
  2: [300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
  3: [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
};

/**
 * Authentic `get_blind_amount(ante)` from Balatro `misc_functions.lua` (v1.0.1f),
 * including the polynomial-exponential Endless Mode formula for Antes > 8
 * rounded down to 2 significant digits.
 */
export function getBlindBaseChips(ante: number, scalingTier: 1 | 2 | 3): number {
  if (ante < 1) {
    return 100;
  }
  const table = ANTE_BASE_CHIPS[scalingTier] ?? ANTE_BASE_CHIPS[1];
  if (ante <= 8) {
    return table[ante - 1];
  }

  const k = 0.75;
  const a = table[7]; // Ante 8 base chips
  const b = 1.6;
  const c = ante - 8;
  const d = 1 + 0.2 * c;
  const raw = Math.floor(a * Math.pow(b + Math.pow(k * c, d), c));
  if (!Number.isFinite(raw) || raw <= 0) {
    return Number.MAX_SAFE_INTEGER;
  }
  const sigStep = Math.pow(10, Math.floor(Math.log10(raw)) - 1);
  return raw - (raw % sigStep);
}

/**
 * All 8 cumulative Balatro Stakes (`white` through `gold`).
 */
export const STAKES: StakeDef[] = [
  {
    id: 'white',
    level: 1,
    name: 'Pozo Blanco',
    englishName: 'White Stake',
    description: 'Dificultad base.',
    color: '#e8ecf2',
    scalingTier: 1,
    smallBlindNoReward: false,
    allowEternalJokers: false,
    discardsDelta: 0,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'red',
    level: 2,
    name: 'Pozo Rojo',
    englishName: 'Red Stake',
    description: 'La Ciega Pequeña no otorga dinero de recompensa. Aplica pozos anteriores.',
    color: '#ff4c40',
    scalingTier: 1,
    smallBlindNoReward: true,
    allowEternalJokers: false,
    discardsDelta: 0,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'green',
    level: 3,
    name: 'Pozo Verde',
    englishName: 'Green Stake',
    description: 'La puntuación requerida escala más rápido en cada Apuesta. Aplica pozos anteriores.',
    color: '#34c759',
    scalingTier: 2,
    smallBlindNoReward: true,
    allowEternalJokers: false,
    discardsDelta: 0,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'black',
    level: 4,
    name: 'Pozo Negro',
    englishName: 'Black Stake',
    description:
      'La tienda puede tener Comodines Eternos (no pueden venderse ni destruirse). Aplica pozos anteriores.',
    color: '#4a5568',
    scalingTier: 2,
    smallBlindNoReward: true,
    allowEternalJokers: true,
    discardsDelta: 0,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'blue',
    level: 5,
    name: 'Pozo Azul',
    englishName: 'Blue Stake',
    description: '-1 descarte en cada ronda. Aplica pozos anteriores.',
    color: '#009dff',
    scalingTier: 2,
    smallBlindNoReward: true,
    allowEternalJokers: true,
    discardsDelta: -1,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'purple',
    level: 6,
    name: 'Pozo Púrpura',
    englishName: 'Purple Stake',
    description: 'La puntuación requerida escala aún más rápido en cada Apuesta. Aplica pozos anteriores.',
    color: '#9e58ff',
    scalingTier: 3,
    smallBlindNoReward: true,
    allowEternalJokers: true,
    discardsDelta: -1,
    allowPerishableJokers: false,
    allowRentalJokers: false,
  },
  {
    id: 'orange',
    level: 7,
    name: 'Pozo Naranja',
    englishName: 'Orange Stake',
    description:
      'La tienda puede tener Comodines Perecederos (se debilitan tras 5 rondas). Aplica pozos anteriores.',
    color: '#ff9500',
    scalingTier: 3,
    smallBlindNoReward: true,
    allowEternalJokers: true,
    discardsDelta: -1,
    allowPerishableJokers: true,
    allowRentalJokers: false,
  },
  {
    id: 'gold',
    level: 8,
    name: 'Pozo Dorado',
    englishName: 'Gold Stake',
    description:
      'La tienda puede tener Comodines de Alquiler (cuestan $1 y restan $3 al final de cada ronda). Aplica pozos anteriores.',
    color: '#f5b82e',
    scalingTier: 3,
    smallBlindNoReward: true,
    allowEternalJokers: true,
    discardsDelta: -1,
    allowPerishableJokers: true,
    allowRentalJokers: true,
  },
];

export const STAKES_BY_ID: Record<StakeId, StakeDef> = STAKES.reduce(
  (acc, stake) => {
    acc[stake.id] = stake;
    return acc;
  },
  {} as Record<StakeId, StakeDef>
);
