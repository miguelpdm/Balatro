import type { PlanetDef, PlanetId, PokerHandId } from '../types/game';

/**
 * All 12 Planet Cards (9 Standard + 3 Secret Planets) with exact per-level
 * +Chips and +Mult increments and Spanish UI descriptions.
 */
export const PLANETS: PlanetDef[] = [
  {
    id: 'c_pluto',
    type: 'PLANET',
    name: 'Plutón',
    englishName: 'Pluto',
    description: 'Sube de nivel Carta Más Alta (+1 Multi y +10 Fichas).',
    cost: 3,
    handId: 'HIGH_CARD',
    chipsAdd: 10,
    multAdd: 1,
    isSecret: false,
  },
  {
    id: 'c_mercury',
    type: 'PLANET',
    name: 'Mercurio',
    englishName: 'Mercury',
    description: 'Sube de nivel Pareja (+1 Multi y +15 Fichas).',
    cost: 3,
    handId: 'PAIR',
    chipsAdd: 15,
    multAdd: 1,
    isSecret: false,
  },
  {
    id: 'c_uranus',
    type: 'PLANET',
    name: 'Urano',
    englishName: 'Uranus',
    description: 'Sube de nivel Doble Pareja (+1 Multi y +20 Fichas).',
    cost: 3,
    handId: 'TWO_PAIR',
    chipsAdd: 20,
    multAdd: 1,
    isSecret: false,
  },
  {
    id: 'c_venus',
    type: 'PLANET',
    name: 'Venus',
    englishName: 'Venus',
    description: 'Sube de nivel Trío (+2 Multi y +20 Fichas).',
    cost: 3,
    handId: 'THREE_OF_A_KIND',
    chipsAdd: 20,
    multAdd: 2,
    isSecret: false,
  },
  {
    id: 'c_saturn',
    type: 'PLANET',
    name: 'Saturno',
    englishName: 'Saturn',
    description: 'Sube de nivel Escalera (+3 Multi y +30 Fichas).',
    cost: 3,
    handId: 'STRAIGHT',
    chipsAdd: 30,
    multAdd: 3,
    isSecret: false,
  },
  {
    id: 'c_jupiter',
    type: 'PLANET',
    name: 'Júpiter',
    englishName: 'Jupiter',
    description: 'Sube de nivel Color (+2 Multi y +15 Fichas).',
    cost: 3,
    handId: 'FLUSH',
    chipsAdd: 15,
    multAdd: 2,
    isSecret: false,
  },
  {
    id: 'c_earth',
    type: 'PLANET',
    name: 'La Tierra',
    englishName: 'Earth',
    description: 'Sube de nivel Full (+2 Multi y +25 Fichas).',
    cost: 3,
    handId: 'FULL_HOUSE',
    chipsAdd: 25,
    multAdd: 2,
    isSecret: false,
  },
  {
    id: 'c_mars',
    type: 'PLANET',
    name: 'Marte',
    englishName: 'Mars',
    description: 'Sube de nivel Póker (+3 Multi y +30 Fichas).',
    cost: 3,
    handId: 'FOUR_OF_A_KIND',
    chipsAdd: 30,
    multAdd: 3,
    isSecret: false,
  },
  {
    id: 'c_neptune',
    type: 'PLANET',
    name: 'Neptuno',
    englishName: 'Neptune',
    description: 'Sube de nivel Escalera de Color (+4 Multi y +40 Fichas).',
    cost: 3,
    handId: 'STRAIGHT_FLUSH',
    chipsAdd: 40,
    multAdd: 4,
    isSecret: false,
  },
  {
    id: 'c_planet_x',
    type: 'PLANET',
    name: 'Planeta X',
    englishName: 'Planet X',
    description: 'Sube de nivel Quintilla (+3 Multi y +35 Fichas).',
    cost: 3,
    handId: 'FIVE_OF_A_KIND',
    chipsAdd: 35,
    multAdd: 3,
    isSecret: true,
  },
  {
    id: 'c_ceres',
    type: 'PLANET',
    name: 'Ceres',
    englishName: 'Ceres',
    description: 'Sube de nivel Full de Color (+4 Multi y +40 Fichas).',
    cost: 3,
    handId: 'FLUSH_HOUSE',
    chipsAdd: 40,
    multAdd: 4,
    isSecret: true,
  },
  {
    id: 'c_eris',
    type: 'PLANET',
    name: 'Eris',
    englishName: 'Eris',
    description: 'Sube de nivel Quintilla de Color (+3 Multi y +50 Fichas).',
    cost: 3,
    handId: 'FLUSH_FIVE',
    chipsAdd: 50,
    multAdd: 3,
    isSecret: true,
  },
];

export const PLANETS_BY_ID: Record<PlanetId, PlanetDef> = PLANETS.reduce(
  (acc, planet) => {
    acc[planet.id] = planet;
    return acc;
  },
  {} as Record<PlanetId, PlanetDef>
);

export const PLANET_BY_HAND_ID: Record<PokerHandId, PlanetDef> = PLANETS.reduce(
  (acc, planet) => {
    acc[planet.handId] = planet;
    return acc;
  },
  {} as Record<PokerHandId, PlanetDef>
);
