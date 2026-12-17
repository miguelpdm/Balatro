import type { VoucherDef, VoucherId } from '../types/game';

/**
 * All 32 authentic Balatro Vouchers (16 Tier-1 Base + 16 Tier-2 Upgraded Pairs),
 * ensuring full coverage of all shop upgrades and every starting Deck voucher
 * (`Magic`, `Nebula`, `Zodiac`).
 */
export const VOUCHERS: VoucherDef[] = [
  // 1. Overstock / Overstock Plus
  {
    id: 'v_overstock',
    name: 'Excedente',
    englishName: 'Overstock',
    description: '+1 ranura de cartas disponible en la tienda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_overstock_plus',
  },
  {
    id: 'v_overstock_plus',
    name: 'Súper Excedente',
    englishName: 'Overstock Plus',
    description: '+1 ranura adicional de cartas disponible en la tienda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_overstock',
  },

  // 2. Clearance Sale / Liquidation
  {
    id: 'v_clearance_sale',
    name: 'Liquidación',
    englishName: 'Clearance Sale',
    description: 'Todas las cartas y paquetes de la tienda cuestan un 25% menos.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_liquidation',
  },
  {
    id: 'v_liquidation',
    name: 'Rebajas Totales',
    englishName: 'Liquidation',
    description: 'Todas las cartas y paquetes de la tienda cuestan un 50% menos.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_clearance_sale',
  },

  // 3. Hone / Glow Up
  {
    id: 'v_hone',
    name: 'Perfeccionamiento',
    englishName: 'Hone',
    description: 'Las cartas Laminadas, Holográficas y Policromas aparecen 2X más a menudo.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_glow_up',
  },
  {
    id: 'v_glow_up',
    name: 'Resplandor',
    englishName: 'Glow Up',
    description: 'Las cartas Laminadas, Holográficas y Policromas aparecen 4X más a menudo.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_hone',
  },

  // 4. Reroll Surplus / Reroll Glut
  {
    id: 'v_reroll_surplus',
    name: 'Exceso de Renovación',
    englishName: 'Reroll Surplus',
    description: 'Las renovaciones (rerolls) de la tienda cuestan $2 menos.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_reroll_glut',
  },
  {
    id: 'v_reroll_glut',
    name: 'Gula de Renovación',
    englishName: 'Reroll Glut',
    description: 'Las renovaciones (rerolls) de la tienda cuestan $2 adicionales menos.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_reroll_surplus',
  },

  // 5. Crystal Ball / Omen Globe
  {
    id: 'v_crystal_ball',
    name: 'Bola de Cristal',
    englishName: 'Crystal Ball',
    description: '+1 ranura de consumibles.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_omen_globe',
  },
  {
    id: 'v_omen_globe',
    name: 'Globo de Augurio',
    englishName: 'Omen Globe',
    description: 'Las cartas Espectrales pueden aparecer en cualquiera de los Paquetes Arcanos.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_crystal_ball',
  },

  // 6. Telescope / Observatory
  {
    id: 'v_telescope',
    name: 'Telescopio',
    englishName: 'Telescope',
    description:
      'Los Paquetes Celestiales siempre contienen la carta de Planeta de tu mano de póker más jugada.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_observatory',
  },
  {
    id: 'v_observatory',
    name: 'Observatorio',
    englishName: 'Observatory',
    description:
      'Las cartas de Planeta en tu área de consumibles otorgan X1.5 Multi para su mano de póker específica.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_telescope',
  },

  // 7. Grabber / Nacho Tong
  {
    id: 'v_grabber',
    name: 'Pinza',
    englishName: 'Grabber',
    description: 'Gana permanentemente +1 mano en cada ronda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_nacho_tong',
  },
  {
    id: 'v_nacho_tong',
    name: 'Pinzas de Nachos',
    englishName: 'Nacho Tong',
    description: 'Gana permanentemente +1 mano adicional en cada ronda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_grabber',
  },

  // 8. Wasteful / Recyclomancy
  {
    id: 'v_wasteful',
    name: 'Derrochador',
    englishName: 'Wasteful',
    description: 'Gana permanentemente +1 descarte en cada ronda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_recyclomancy',
  },
  {
    id: 'v_recyclomancy',
    name: 'Reciclomancia',
    englishName: 'Recyclomancy',
    description: 'Gana permanentemente +1 descarte adicional en cada ronda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_wasteful',
  },

  // 9. Tarot Merchant / Tarot Tycoon
  {
    id: 'v_tarot_merchant',
    name: 'Mercader de Tarot',
    englishName: 'Tarot Merchant',
    description: 'Las cartas de Tarot aparecen 2X más a menudo en la tienda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_tarot_tycoon',
  },
  {
    id: 'v_tarot_tycoon',
    name: 'Magnate del Tarot',
    englishName: 'Tarot Tycoon',
    description: 'Las cartas de Tarot aparecen 4X más a menudo en la tienda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_tarot_merchant',
  },

  // 10. Planet Merchant / Planet Tycoon
  {
    id: 'v_planet_merchant',
    name: 'Mercader de Planetas',
    englishName: 'Planet Merchant',
    description: 'Las cartas de Planeta aparecen 2X más a menudo en la tienda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_planet_tycoon',
  },
  {
    id: 'v_planet_tycoon',
    name: 'Magnate de Planetas',
    englishName: 'Planet Tycoon',
    description: 'Las cartas de Planeta aparecen 4X más a menudo en la tienda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_planet_merchant',
  },

  // 11. Seed Money / Money Tree
  {
    id: 'v_seed_money',
    name: 'Capital Semilla',
    englishName: 'Seed Money',
    description: 'Aumenta el límite de interés ganado en cada ronda a $10.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_money_tree',
  },
  {
    id: 'v_money_tree',
    name: 'Árbol del Dinero',
    englishName: 'Money Tree',
    description: 'Aumenta el límite de interés ganado en cada ronda a $20.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_seed_money',
  },

  // 12. Blank / Antimatter
  {
    id: 'v_blank',
    name: 'En Blanco',
    englishName: 'Blank',
    description: '¿No hace nada?',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_antimatter',
  },
  {
    id: 'v_antimatter',
    name: 'Antimateria',
    englishName: 'Antimatter',
    description: '+1 ranura de Comodín permanente.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_blank',
  },

  // 13. Magic Trick / Illusion
  {
    id: 'v_magic_trick',
    name: 'Truco de Magia',
    englishName: 'Magic Trick',
    description: 'Las cartas de juego pueden comprarse directamente en la tienda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_illusion',
  },
  {
    id: 'v_illusion',
    name: 'Ilusión',
    englishName: 'Illusion',
    description: 'Las cartas de juego en la tienda pueden tener Mejoras, Ediciones y/o Sellos.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_magic_trick',
  },

  // 14. Hieroglyph / Petroglyph
  {
    id: 'v_hieroglyph',
    name: 'Jeroglífico',
    englishName: 'Hieroglyph',
    description: '-1 a la Apuesta (Ante) actual, -1 mano en cada ronda.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_petroglyph',
  },
  {
    id: 'v_petroglyph',
    name: 'Petroglifo',
    englishName: 'Petroglyph',
    description: '-1 a la Apuesta (Ante) actual, -1 descarte en cada ronda.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_hieroglyph',
  },

  // 15. Director's Cut / Retcon
  {
    id: 'v_directors_cut',
    name: 'Corte del Director',
    englishName: "Director's Cut",
    description: 'Cambia (reroll) la Ciega Jefe 1 vez por Apuesta, $10 por cambio.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_retcon',
  },
  {
    id: 'v_retcon',
    name: 'Retrocontinuidad',
    englishName: 'Retcon',
    description: 'Cambia (reroll) la Ciega Jefe veces ilimitadas, $10 por cambio.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_directors_cut',
  },

  // 16. Paint Brush / Palette
  {
    id: 'v_paint_brush',
    name: 'Brocha',
    englishName: 'Paint Brush',
    description: '+1 al tamaño de mano.',
    cost: 10,
    tier: 1,
    upgradesToId: 'v_palette',
  },
  {
    id: 'v_palette',
    name: 'Paleta',
    englishName: 'Palette',
    description: '+1 adicional al tamaño de mano.',
    cost: 10,
    tier: 2,
    requiresVoucherId: 'v_paint_brush',
  },
];

export const VOUCHERS_BY_ID: Record<VoucherId, VoucherDef> = VOUCHERS.reduce(
  (acc, voucher) => {
    acc[voucher.id] = voucher;
    return acc;
  },
  {} as Record<VoucherId, VoucherDef>
);
