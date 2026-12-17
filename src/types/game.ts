/**
 * BALATRO — Edición Local
 * Single Source of Truth for all domain models, catalog definitions,
 * scoring events, runtime state, shop/booster structures, and reducer actions.
 */

// ============================================================================
// 1. PLAYING CARDS, ENHANCEMENTS, EDITIONS & SEALS
// ============================================================================

export type Suit = 'SPADES' | 'HEARTS' | 'CLUBS' | 'DIAMONDS';

/**
 * Numeric rank values:
 * 2..10 = Pip cards
 * 11 = Jack (J), 12 = Queen (Q), 13 = King (K), 14 = Ace (A)
 */
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type RankLabel =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export type Enhancement =
  | 'NONE'
  | 'BONUS' // +30 Fichas
  | 'MULT' // +4 Multi
  | 'WILD' // Cuenta como todos los palos
  | 'GLASS' // X2 Multi, 1 de 4 de romperse tras puntuar
  | 'STEEL' // X1.5 Multi mientras permanece en la mano
  | 'STONE' // +50 Fichas, sin rango ni palo, siempre puntúa
  | 'GOLD' // +$3 si permanece en la mano al final de la ronda
  | 'LUCKY'; // 1 de 5 de +20 Multi; 1 de 15 de +$20

export type CardEdition = 'NONE' | 'FOIL' | 'HOLO' | 'POLYCHROME';

export type JokerEdition = CardEdition | 'NEGATIVE';

export type Edition = JokerEdition;

export type Seal =
  | 'NONE'
  | 'GOLD' // +$3 al puntuar
  | 'RED' // Reactiva la carta 1 vez adicional (jugada o en mano)
  | 'BLUE' // Crea el Planeta de la última mano jugada si queda en mano al ganar
  | 'PURPLE'; // Crea un Tarot al ser descartada

export interface CardInstance {
  id: string;
  suit: Suit;
  rank: Rank;
  enhancement: Enhancement;
  edition: CardEdition;
  seal: Seal;
  /** Fichas extra permanentes acumuladas (p. ej. Excursionista / Hiker +5). */
  bonusChips: number;
  /** Si está debilitada por una Ciega Jefe (no puntúa ni activa efectos). */
  debuffed: boolean;
  /** Si está boca abajo por efecto de Ciega Jefe (La Casa, El Pez, La Rueda, La Marca). */
  faceDown: boolean;
  /** Marcador para "El Pilar" (cartas jugadas previamente en la Apuesta actual). */
  playedThisAnte?: boolean;
}

// ============================================================================
// 2. POKER HANDS & HAND EVALUATION
// ============================================================================

export type PokerHandId =
  | 'HIGH_CARD'
  | 'PAIR'
  | 'TWO_PAIR'
  | 'THREE_OF_A_KIND'
  | 'STRAIGHT'
  | 'FLUSH'
  | 'FULL_HOUSE'
  | 'FOUR_OF_A_KIND'
  | 'STRAIGHT_FLUSH'
  | 'FIVE_OF_A_KIND'
  | 'FLUSH_HOUSE'
  | 'FLUSH_FIVE';

export interface PokerHandExampleCard {
  rank: Rank;
  suit: Suit;
  scoring: boolean;
}

export interface PokerHandDef {
  id: PokerHandId;
  /** Nombre en español para la UI (p. ej. "Escalera de Color"). */
  name: string;
  /** Nombre canónico en inglés (p. ej. "Straight Flush"). */
  englishName: string;
  description: string;
  baseChips: number;
  baseMult: number;
  levelUpChips: number;
  levelUpMult: number;
  planetId: PlanetId;
  isSecret: boolean;
  exampleCards: PokerHandExampleCard[];
}

export interface PokerHandLevel {
  handId: PokerHandId;
  level: number;
  chips: number;
  mult: number;
  playedCount: number;
  /** `true` para las 9 manos base; pasa a `true` en manos secretas al jugarlas por primera vez. */
  unlocked: boolean;
}

export interface EvaluatedHand {
  handId: PokerHandId;
  /** Todos los tipos de mano contenidos (p. ej. FULL_HOUSE contiene THREE_OF_A_KIND, TWO_PAIR, PAIR, HIGH_CARD). */
  containedHands: PokerHandId[];
  /** IDs de las cartas jugadas que puntúan, ordenadas de izquierda a derecha. */
  scoringCardIds: string[];
  /** Instancias de cartas que puntúan, de izquierda a derecha. */
  scoringCards: CardInstance[];
  /** Cartas jugadas que no forman parte de la puntuación (salvo con Salpicadura / Piedra). */
  unscoredCards: CardInstance[];
  baseChips: number;
  baseMult: number;
  level: number;
}

// ============================================================================
// 3. JOKERS (CATALOG DEFINITIONS & RUNTIME INSTANCES)
// ============================================================================

export type JokerId = string;

export type JokerRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'LEGENDARY';

export type JokerTrigger =
  | 'INDEPENDENT'
  | 'ON_PLAY'
  | 'ON_CARD_SCORED'
  | 'ON_CARD_HELD'
  | 'ON_DISCARD'
  | 'ON_ROUND_START'
  | 'ON_ROUND_END'
  | 'ON_BLIND_SELECT'
  | 'ON_BLIND_SKIP'
  | 'ON_SHOP_REROLL'
  | 'ON_PACK_SKIP'
  | 'ON_CARD_ADDED'
  | 'ON_CARD_DESTROYED'
  | 'ON_CONSUMABLE_USED'
  | 'PASSIVE_RULE';

export interface JokerInitialRuntimeState {
  chipsBonus?: number;
  multBonus?: number;
  /** Multiplicador acumulado (por defecto `1`, p. ej. `1.5`, `2`, `3`). */
  xMultBonus?: number;
  counters?: Record<string, number | string>;
}

export interface JokerDef {
  id: JokerId;
  /** Nombre en español para la UI. */
  name: string;
  /** Nombre oficial en inglés como referencia canónica. */
  englishName: string;
  /** Descripción en español (puede incluir placeholders o valores dinámicos). */
  description: string;
  rarity: JokerRarity;
  cost: number;
  triggers: JokerTrigger[];
  blueprintCompatible: boolean;
  eternalCompatible?: boolean;
  perishableCompatible?: boolean;
  unlockCondition?: string;
  initialState?: JokerInitialRuntimeState;
  /** Color o icono opcional para el arte procedural de la carta. */
  accentColor?: string;
  symbol?: string;
}

export interface JokerInstance {
  instanceId: string;
  defId: JokerId;
  edition: JokerEdition;
  sellValue: number;
  /** Fichas acumuladas en comodines escalables (Runner, Square, Wee, Castle, Ice Cream...). */
  chipsBonus: number;
  /** Multi aditivo acumulado (Green Joker, Ride the Bus, Spare Trousers, Red Card, Popcorn...). */
  multBonus: number;
  /** Multiplicador XMulti actual del comodín (base `1` si no aplica o valor escalado como `1.5`, `2.25`...). */
  xMultBonus: number;
  /** Contadores arbitrarios por instancia (p. ej. cartas descartadas de Yorick, manos de Seltzer/Loyalty Card). */
  counters: Record<string, number | string>;
  /** Pegatina Eterno (Pozo Negro+): no se puede vender ni destruir. */
  eternal: boolean;
  /** Pegatina Perecedero (Pozo Naranja+): se debilita tras 5 rondas. */
  perishable?: boolean;
  perishableRoundsLeft?: number;
  /** Pegatina Alquiler (Pozo Oro): cuesta $3 al final de cada ronda. */
  rental?: boolean;
  /** Debilitado por Perecedero agotado o por Corazón Carmesí / Hoja Verdosa. */
  debuffed: boolean;
  /** Volteado boca abajo por Bellota Ámbar (Amber Acorn). */
  faceDown?: boolean;
}

// ============================================================================
// 4. CONSUMABLES (TAROTS, PLANETS & SPECTRALS)
// ============================================================================

export type ConsumableType = 'TAROT' | 'PLANET' | 'SPECTRAL';

export type TarotId = string;
export type PlanetId = string;
export type SpectralId = string;

export interface TarotDef {
  id: TarotId;
  type: 'TAROT';
  /** Número romano del Arcano ("0", "I" .. "XXI"). */
  numeral: string;
  name: string;
  englishName: string;
  description: string;
  cost: number;
  /** Mínimo de cartas seleccionadas en mano requeridas para activarse (`0` si no requiere selección). */
  minTargets: number;
  /** Máximo de cartas seleccionadas en mano permitidas (`0` si no usa cartas objetivo). */
  maxTargets: number;
  /** Si requiere que haya cartas visibles en mano/sobre para usarse. */
  requiresHandCards?: boolean;
}

export interface PlanetDef {
  id: PlanetId;
  type: 'PLANET';
  name: string;
  englishName: string;
  description: string;
  cost: number;
  handId: PokerHandId;
  chipsAdd: number;
  multAdd: number;
  isSecret: boolean;
}

export interface SpectralDef {
  id: SpectralId;
  type: 'SPECTRAL';
  name: string;
  englishName: string;
  description: string;
  cost: number;
  minTargets: number;
  maxTargets: number;
  requiresHandCards?: boolean;
  /** `true` para El Alma (The Soul) y Agujero Negro (Black Hole), que solo aparecen como hallazgos raros en sobres. */
  isSpecialDropOnly?: boolean;
}

export type ConsumableDef = TarotDef | PlanetDef | SpectralDef;

export interface ConsumableInstance {
  instanceId: string;
  defId: string;
  type: ConsumableType;
  edition?: 'NONE' | 'NEGATIVE';
  sellValue: number;
}

// ============================================================================
// 5. VOUCHERS, DECKS, STAKES, BLINDS & SKIP TAGS
// ============================================================================

export type VoucherId = string;

export interface VoucherDef {
  id: VoucherId;
  name: string;
  englishName: string;
  description: string;
  cost: number;
  tier: 1 | 2;
  /** Si es `tier: 2`, ID del Vale base que debe haberse comprado antes en la partida. */
  requiresVoucherId?: VoucherId;
  /** Si es `tier: 1`, ID del Vale mejorado que desbloquea. */
  upgradesToId?: VoucherId;
}

export type DeckId =
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'black'
  | 'magic'
  | 'nebula'
  | 'ghost'
  | 'abandoned'
  | 'checkered'
  | 'zodiac'
  | 'painted'
  | 'anaglyph'
  | 'plasma'
  | 'erratic';

export interface DeckModifiers {
  handsDelta?: number;
  discardsDelta?: number;
  startingMoneyDelta?: number;
  handSizeDelta?: number;
  jokerSlotsDelta?: number;
  consumableSlotsDelta?: number;
  noInterest?: boolean;
  /** Dinero por mano restante al final de ronda (por defecto 1; Baraja Verde = 2). */
  moneyPerRemainingHand?: number;
  /** Dinero por descarte restante al final de ronda (por defecto 0; Baraja Verde = 1). */
  moneyPerRemainingDiscard?: number;
  startingVouchers?: VoucherId[];
  startingConsumables?: Array<{ type: ConsumableType; defId: string }>;
  spectralsInShop?: boolean;
  noFaceCards?: boolean;
  checkeredSuits?: boolean;
  randomizeDeck?: boolean;
  doubleTagOnBossDefeat?: boolean;
  plasmaBalanceScoring?: boolean;
  blindSizeMultiplier?: number;
}

export interface DeckDef {
  id: DeckId;
  name: string;
  englishName: string;
  description: string;
  accentColor: string;
  modifiers: DeckModifiers;
}

export type StakeId =
  | 'white'
  | 'red'
  | 'green'
  | 'black'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'gold';

export interface StakeDef {
  id: StakeId;
  level: number;
  name: string;
  englishName: string;
  description: string;
  color: string;
  /** Nivel de la tabla `getBlindAmount`: 1 (Blanco/Rojo), 2 (Verde/Negro/Azul), 3 (Morado/Naranja/Oro). */
  scalingTier: 1 | 2 | 3;
  smallBlindNoReward: boolean;
  allowEternalJokers: boolean;
  discardsDelta: number;
  allowPerishableJokers: boolean;
  allowRentalJokers: boolean;
}

export type BlindSlot = 'SMALL' | 'BIG' | 'BOSS';

export type BossBlindId =
  | 'the_hook'
  | 'the_ox'
  | 'the_house'
  | 'the_wall'
  | 'the_wheel'
  | 'the_arm'
  | 'the_club'
  | 'the_fish'
  | 'the_psychic'
  | 'the_goad'
  | 'the_water'
  | 'the_window'
  | 'the_manacle'
  | 'the_eye'
  | 'the_mouth'
  | 'the_plant'
  | 'the_serpent'
  | 'the_pillar'
  | 'the_needle'
  | 'the_head'
  | 'the_tooth'
  | 'the_flint'
  | 'amber_acorn'
  | 'verdant_leaf'
  | 'violet_vessel'
  | 'crimson_heart'
  | 'cerulean_bell';

export interface BlindDef {
  id: string;
  slot: BlindSlot;
  bossId?: BossBlindId;
  name: string;
  englishName: string;
  description: string;
  /** Multiplicador sobre las fichas base de la Apuesta (1, 1.5, 2, 4, 6...). */
  scoreMultiplier: number;
  rewardMoney: number;
  minAnte: number;
  /** `true` para los 5 Jefes Finales de Apuesta 8 (Amber Acorn, Verdant Leaf, Violet Vessel, Crimson Heart, Cerulean Bell). */
  isShowdownBoss: boolean;
  color: string;
  debuffSuit?: Suit;
  debuffFaceCards?: boolean;
}

export type SkipTagId = string;

export type SkipTagTiming =
  | 'IMMEDIATE'
  | 'NEXT_SHOP_START'
  | 'NEXT_SHOP_MODIFIER'
  | 'BOSS_DEFEAT'
  | 'HELD_UNTIL_TRIGGER';

export interface SkipTagDef {
  id: SkipTagId;
  name: string;
  englishName: string;
  description: string;
  timing: SkipTagTiming;
  minAnte?: number;
}

export interface OwnedTag {
  instanceId: string;
  tagId: SkipTagId;
}

// ============================================================================
// 6. BOOSTER PACKS & SHOP
// ============================================================================

export type BoosterPackKind =
  | 'ARCANA'
  | 'CELESTIAL'
  | 'STANDARD'
  | 'BUFFOON'
  | 'SPECTRAL';

export type BoosterPackSize = 'NORMAL' | 'JUMBO' | 'MEGA';

export interface BoosterPackDef {
  id: string;
  kind: BoosterPackKind;
  size: BoosterPackSize;
  name: string;
  englishName: string;
  description: string;
  baseCost: number;
  totalCards: number;
  chooseCount: number;
  weight: number;
}

export type ShopCardOffer =
  | {
      slotId: string;
      kind: 'JOKER';
      joker: JokerInstance;
      cost: number;
      isFreeFromTag?: boolean;
      sold: boolean;
    }
  | {
      slotId: string;
      kind: 'CONSUMABLE';
      consumable: ConsumableInstance;
      cost: number;
      isFreeFromTag?: boolean;
      sold: boolean;
    }
  | {
      slotId: string;
      kind: 'PLAYING_CARD';
      card: CardInstance;
      cost: number;
      isFreeFromTag?: boolean;
      sold: boolean;
    };

export interface ShopPackOffer {
  slotId: string;
  packDefId: string;
  kind: BoosterPackKind;
  size: BoosterPackSize;
  name: string;
  cost: number;
  opened: boolean;
}

export interface ShopVoucherOffer {
  voucherId: VoucherId;
  cost: number;
  purchased: boolean;
}

export type PackChoiceOption =
  | {
      optionId: string;
      kind: 'PLAYING_CARD';
      card: CardInstance;
    }
  | {
      optionId: string;
      kind: 'JOKER';
      joker: JokerInstance;
    }
  | {
      optionId: string;
      kind: 'CONSUMABLE';
      consumable: ConsumableInstance;
    };

export interface OpenPackState {
  packDefId: string;
  kind: BoosterPackKind;
  size: BoosterPackSize;
  title: string;
  options: PackChoiceOption[];
  picksRemaining: number;
  /** Muestra de cartas robadas del mazo para usar Tarots o Espectrales dentro del sobre. */
  sampleHand: CardInstance[];
  selectedSampleCardIds: string[];
  /** Fase a la que se regresa al terminar o saltar el sobre (`SHOP` o `BLIND_SELECT` por etiqueta gratuita). */
  returnPhase: 'SHOP' | 'BLIND_SELECT';
}

export interface ShopState {
  cardOffers: ShopCardOffer[];
  packOffers: ShopPackOffer[];
  voucherOffer: ShopVoucherOffer | null;
  /** Coste actual del botón de Renovar en esta visita a la tienda. */
  rerollCost: number;
  rerollsUsedThisShop: number;
  freeRerollsRemaining: number;
}

// ============================================================================
// 7. STEP-BY-STEP SCORING PIPELINE (ANIMATION + AUDIO SYNC)
// ============================================================================

export type ScoreEventType =
  | 'HAND_START'
  | 'BOSS_EFFECT'
  | 'LEVEL_UP'
  | 'CHIPS_ADD'
  | 'MULT_ADD'
  | 'XMULT_APPLY'
  | 'MONEY_CHANGE'
  | 'RETRIGGER'
  | 'JOKER_SCALE'
  | 'CARD_DEBUFFED'
  | 'GLASS_SHATTER'
  | 'CARD_CREATED'
  | 'PLASMA_BALANCE'
  | 'HAND_TOTAL';

export type ScoreEventSource =
  | 'HAND_BASE'
  | 'PLAYED_CARD'
  | 'HELD_CARD'
  | 'JOKER'
  | 'BOSS_BLIND'
  | 'DECK';

export type ScoreBadgeColor =
  | 'blue'
  | 'red'
  | 'xmult'
  | 'gold'
  | 'purple'
  | 'cyan'
  | 'muted';

export interface ScoreEvent {
  stepIndex: number;
  /** Índice ascendente de combo para elevar el tono en `soundEngine.playChipTick / playMultTick / playXMultHit`. */
  comboIndex: number;
  type: ScoreEventType;
  source: ScoreEventSource;
  sourceCardId?: string;
  sourceJokerInstanceId?: string;
  /** Si el efecto fue copiado por Plano (Blueprint) o Lluvia de Ideas (Brainstorm), ID del comodín copiador. */
  copiedByJokerInstanceId?: string;
  /** Valor numérico del paso (+30 fichas, +4 multi, 1.5 XMulti, +$3, etc.). */
  deltaValue?: number;
  chipsAfter: number;
  multAfter: number;
  moneyAfter: number;
  /** Texto corto en español para la insignia flotante (p. ej. "+30", "+4 Multi", "X2 Multi", "+$3", "¡De nuevo!"). */
  badgeText: string;
  badgeColor: ScoreBadgeColor;
}

export interface ScoreBreakdown {
  evaluatedHand: EvaluatedHand;
  /** `true` si una Ciega Jefe anuló la mano (El Psíquico, El Ojo, La Boca). */
  disallowedByBoss: boolean;
  disallowedReason?: string;
  initialChips: number;
  initialMult: number;
  finalChips: number;
  finalMult: number;
  plasmaBalanced: boolean;
  handScore: number;
  moneyDelta: number;
  /** IDs de cartas de Cristal que se rompieron al finalizar la mano. */
  shatteredCardIds: string[];
  events: ScoreEvent[];
}

// ============================================================================
// 8. CASH-OUT SUMMARY
// ============================================================================

export interface CashOutLineItem {
  id: string;
  label: string;
  amount: number;
  sourceJokerInstanceId?: string;
}

export interface CashOutSummary {
  blindSlot: BlindSlot;
  blindName: string;
  blindReward: number;
  handsRemainingBonus: number;
  discardsRemainingBonus: number;
  interestBonus: number;
  jokerAndCardBonus: number;
  rentalDeduction: number;
  totalEarned: number;
  items: CashOutLineItem[];
}

// ============================================================================
// 9. GAME PHASES & FULL RUN STATE
// ============================================================================

export type GamePhase =
  | 'MENU'
  | 'COLLECTION'
  | 'BLIND_SELECT'
  | 'PLAYING'
  | 'SCORING'
  | 'CASH_OUT'
  | 'SHOP'
  | 'PACK_OPENING'
  | 'GAME_OVER'
  | 'VICTORY';

export type BlindStatus = 'UPCOMING' | 'CURRENT' | 'DEFEATED' | 'SKIPPED';

export interface AnteBlindState {
  slot: BlindSlot;
  blindDefId: string;
  bossId?: BossBlindId;
  targetChips: number;
  rewardMoney: number;
  skipTagId?: SkipTagId;
  status: BlindStatus;
}

export interface RoundTrackingState {
  roundScore: number;
  targetChips: number;
  handsRemaining: number;
  discardsRemaining: number;
  handsPlayedThisRound: number;
  discardsUsedThisRound: number;
  handTypesPlayedThisRound: PokerHandId[];
  /** Mano bloqueada por "La Boca" (The Mouth) tras jugar la primera mano de la ronda. */
  lockedHandTypeThisRound: PokerHandId | null;
  /** Última mano de póker jugada en la ronda (usada por Sello Azul). */
  lastPlayedHandId: PokerHandId | null;
  /** Carta seleccionada a la fuerza por "Campana Cerúlea" (Cerulean Bell). */
  forcedSelectedCardId: string | null;
  /** Comodín deshabilitado temporalmente esta mano por "Corazón Carmesí" (Crimson Heart). */
  crimsonHeartDisabledJokerId: string | null;
  /** `true` si el efecto de la Ciega Jefe fue anulado (Chicot, Luchador o venta en Hoja Verdosa). */
  bossDisabled: boolean;
  /** Palo objetivo rotatorio en cada ronda para Comodín Antiguo (Ancient Joker). */
  ancientJokerSuit: Suit;
  /** Palo objetivo rotatorio en cada ronda para Castillo (Castle). */
  castleSuit: Suit;
  /** Carta objetivo rotatoria para El Ídolo (The Idol). */
  idolTarget: { rank: Rank; suit: Suit };
  /** Rango objetivo rotatorio para Reembolso por Correo (Mail-In Rebate). */
  mailInRebateRank: Rank;
  /** Modificador temporal al tamaño de mano en la ronda actual. */
  tempHandSizeDelta: number;
}

export interface RunStats {
  bestHandScore: number;
  bestHandName: string;
  handsPlayedTotal: number;
  cardsPlayedTotal: number;
  cardsDiscardedTotal: number;
  cardsPurchasedTotal: number;
  timesRerolledTotal: number;
  blindsSkippedTotal: number;
  highestAnteReached: number;
  tarotsUsedCount: number;
  uniquePlanetsUsed: PlanetId[];
  spectralsUsedCount: number;
}

export type HandSortMode = 'RANK' | 'SUIT';

export interface RunState {
  seed: string;
  rngState: number;
  phase: GamePhase;
  /** Fase previa al abrir la colección en mitad de una partida. */
  previousPhase?: GamePhase;
  deckId: DeckId;
  stakeId: StakeId;
  ante: number;
  round: number;
  isEndless: boolean;
  hasWonAnte8: boolean;
  money: number;
  /** `0` por defecto; `-20` si el jugador posee Tarjeta de Crédito (Credit Card). */
  minMoneyAllowed: number;
  baseHandsPerRound: number;
  baseDiscardsPerRound: number;
  baseHandSize: number;
  /** Límite base de ranuras de Comodín (5 estándar; los Comodines Negativos suman +1 ranura efectiva cada uno). */
  jokerSlots: number;
  consumableSlots: number;
  /** Mazo completo propiedad del jugador (fuente maestra entre rondas y para visor de baraja). */
  fullDeck: CardInstance[];
  /** Pila de robo restante en la ronda actual. */
  drawPile: CardInstance[];
  /** Cartas actualmente en la mano del jugador. */
  hand: CardInstance[];
  /** Cartas jugadas o descartadas en la ronda actual. */
  discardPile: CardInstance[];
  /** Cartas actualmente sobre el tapete durante la fase `SCORING`. */
  playedCards: CardInstance[];
  /** IDs de las cartas seleccionadas en `hand` (máximo 5). */
  selectedCardIds: string[];
  jokers: JokerInstance[];
  consumables: ConsumableInstance[];
  vouchers: VoucherId[];
  tags: OwnedTag[];
  handLevels: Record<PokerHandId, PokerHandLevel>;
  /** Último Tarot o Planeta usado en la partida (para El Loco / The Fool). */
  lastUsedTarotOrPlanetId: string | null;
  /** `true` si Gros Michel se extinguió solo al final de una ronda, habilitando Cavendish. */
  grosMichelExtinct: boolean;
  /** Historial de Jefes ya aparecidos para no repetirlos hasta agotar la piscina. */
  bossesSeen: BossBlindId[];
  /** Si ya se usó el reroll de Ciega Jefe en esta Apuesta (Director's Cut). */
  bossRerolledThisAnte: boolean;
  /** Vale asignado a la Apuesta actual (persiste durante las 3 tiendas del Ante hasta comprarse). */
  currentAnteVoucherId: VoucherId | null;
  anteBlinds: Record<BlindSlot, AnteBlindState>;
  currentBlindSlot: BlindSlot;
  roundState: RoundTrackingState;
  lastScoreBreakdown: ScoreBreakdown | null;
  cashOutSummary: CashOutSummary | null;
  shop: ShopState | null;
  openPack: OpenPackState | null;
  stats: RunStats;
  handSortMode: HandSortMode;
  statusBanner?: string | null;
}

// ============================================================================
// 10. DISCRIMINATED UNION OF GAME ACTIONS & UI SETTINGS
// ============================================================================

export type GameAction =
  | { type: 'GO_TO_MENU' }
  | { type: 'OPEN_COLLECTION'; returnPhase?: GamePhase }
  | { type: 'CLOSE_COLLECTION' }
  | { type: 'START_RUN'; deckId: DeckId; stakeId: StakeId; seed?: string }
  | { type: 'SELECT_BLIND'; slot: BlindSlot }
  | { type: 'SKIP_BLIND'; slot: 'SMALL' | 'BIG' }
  | { type: 'REROLL_BOSS_BLIND' }
  | { type: 'TOGGLE_SELECT_CARD'; cardId: string }
  | { type: 'CLEAR_SELECTION' }
  | { type: 'SORT_HAND'; mode: HandSortMode }
  | { type: 'REORDER_HAND'; fromIndex: number; toIndex: number }
  | { type: 'REORDER_JOKERS'; fromIndex: number; toIndex: number }
  | { type: 'PLAY_HAND' }
  | { type: 'FINISH_SCORING_ANIMATION' }
  | { type: 'DISCARD_SELECTED' }
  | { type: 'COLLECT_CASH_OUT' }
  | { type: 'BUY_SHOP_CARD'; slotId: string; useImmediately?: boolean }
  | { type: 'BUY_VOUCHER' }
  | { type: 'BUY_AND_OPEN_PACK'; slotId: string }
  | { type: 'REROLL_SHOP' }
  | { type: 'LEAVE_SHOP' }
  | { type: 'TOGGLE_PACK_SAMPLE_CARD'; cardId: string }
  | { type: 'PICK_PACK_OPTION'; optionId: string; targetCardIds?: string[] }
  | { type: 'SKIP_PACK' }
  | { type: 'USE_CONSUMABLE'; instanceId: string; targetCardIds?: string[] }
  | { type: 'SELL_JOKER'; instanceId: string }
  | { type: 'SELL_CONSUMABLE'; instanceId: string }
  | { type: 'ENTER_ENDLESS_MODE' }
  | { type: 'DISMISS_BANNER' }
  | { type: 'LOAD_SAVED_RUN'; state: RunState };

export type AnimationSpeed = 1 | 2 | 4;

/** Swirl background palette presets (menu/play phases map to these when not locked). */
export type SwirlThemeId = 'classic' | 'shop' | 'boss' | 'endless';

export interface GameSettings {
  gameSpeed: AnimationSpeed;
  crtEnabled: boolean;
  highContrastCards: boolean;
  /** When true, background palette stays on `backgroundTheme` instead of following game phase. */
  lockBackgroundTheme: boolean;
  backgroundTheme: SwirlThemeId;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}
