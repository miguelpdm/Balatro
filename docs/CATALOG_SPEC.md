# Balatro — Complete Content & Catalog Specification (`CATALOG_SPEC.md`)

> **Purpose:** Implementation-ready canonical catalog specification for Phase 2 (`src/data/*`).
> Every entry includes a stable **canonical English ID**, **English reference name**, **Spanish UI display name (`nameEs`)**, **Spanish UI description (`descEs`)**, exact numeric parameters, shop costs, trigger timings, and edge-case rules matching authentic *Balatro* (v1.0.1f).

---

## 0. Shared Modifiers & Card Metadata Reference

To ensure all Jokers, Tarots, Spectrals, Vouchers, Decks, and Tags reference consistent identifiers, all card modifiers use the following canonical IDs:

### 0.1 Card Enhancements (`EnhancementId`)
A playing card may hold **at most 1 Enhancement** (applying a new one overwrites the previous enhancement).

| ID | English Name | Nombre UI (ES) | Descripción UI (ES) | Exact Effect & Formula |
| :--- | :--- | :--- | :--- | :--- |
| `bonus` | Bonus Card | Carta Adicional | `+30` Fichas extra al anotar | `+30 Chips` when scored. |
| `mult` | Mult Card | Carta Multi | `+4` Multi al anotar | `+4 Mult` when scored. |
| `wild` | Wild Card | Carta Versátil | Cuenta como cualquier palo | Counts as all 4 suits (`Spades`, `Hearts`, `Clubs`, `Diamonds`) simultaneously—including for suit-debuff Boss Blinds! |
| `glass` | Glass Card | Carta de Vidrio | `X2` Multi al anotar; `1 de 4` de prob. de romperse | `X2 Mult` when scored; `1/4` base probability (`probNumerator: 1, probDenominator: 4`) to shatter after hand finishes scoring. |
| `steel` | Steel Card | Carta de Acero | `X1.5` Multi mientras permanece en tu mano | `X1.5 Mult` triggered during the `ON_HELD_IN_HAND` phase while remaining in hand. |
| `stone` | Stone Card | Carta de Piedra | `+50` Fichas; sin categoría ni palo | `+50 Chips`; always scores when played regardless of poker hand; has no rank and no suit. |
| `gold` | Gold Card | Carta de Oro | Gana `$3` si está en tu mano al final de la ronda | Grants `+$3` at end of round (`ON_ROUND_END_HELD`) if still held in hand. |
| `lucky` | Lucky Card | Carta de la Suerte | `1 de 5` de prob. de `+20` Multi; `1 de 15` de ganar `$20` | Rolled independently when scored: `1/5` chance for `+20 Mult` and `1/15` chance for `+$20` (both can trigger on the same score event; each trigger counts separately for `j_lucky_cat`). |

### 0.2 Card & Joker Editions (`EditionId`)
A playing card or Joker may hold **at most 1 Edition** (`base`, `foil`, `holo`, `polychrome`, or `negative`).

| ID | English Name | Nombre UI (ES) | Descripción UI (ES) | Exact Effect & Cost Impact |
| :--- | :--- | :--- | :--- | :--- |
| `base` | Base | Base | Sin edición especial | Standard appearance, `+$0` cost. |
| `foil` | Foil | Laminada | `+50` Fichas | Playing card: `+50 Chips` when scored. Joker: `+50 Chips` right before/with Joker evaluation. Shop cost `+$2`. |
| `holo` | Holographic | Holográfica | `+10` Multi | Playing card: `+10 Mult` when scored. Joker: `+10 Mult` on Joker evaluation. Shop cost `+$3`. |
| `polychrome` | Polychrome | Policroma | `X1.5` Multi | Playing card: `X1.5 Mult` when scored. Joker: `X1.5 Mult` after Joker's own effect. Shop cost `+$5`. |
| `negative` | Negative | Negativa | `+1` ranura de Comodín (o consumible) | Joker: grants `+1` max Joker slot (`+$5` shop cost). Consumable (via `j_perkeo`): grants `+1` consumable slot while held. |

### 0.3 Card Seals (`SealId`)
A playing card may hold **at most 1 Seal**.

| ID | English Name | Nombre UI (ES) | Descripción UI (ES) | Exact Trigger & Effect |
| :--- | :--- | :--- | :--- | :--- |
| `gold_seal` | Gold Seal | Sello de Oro | Gana `$3` cuando esta carta se juega y anota | `ON_CARD_SCORED`: instantly grants `+$3` every time the card is scored (including retriggers). |
| `red_seal` | Red Seal | Sello Rojo | Reactiva esta carta `1` vez adicional | Adds `+1` retrigger to all `ON_CARD_SCORED` and `ON_HELD_IN_HAND` effects on this card. |
| `blue_seal` | Blue Seal | Sello Azul | Crea la carta de Planeta de la última mano jugada si queda en mano al final de la ronda | `ON_ROUND_END_HELD`: spawns the `Planet` card matching the winning poker hand of the round (requires open consumable slot). |
| `purple_seal` | Purple Seal | Sello Púrpura | Crea una carta de Tarot al descartarse | `ON_CARD_DISCARDED`: spawns 1 random `Tarot` card when discarded (requires open consumable slot; does not trigger on The Hook forced discard unless treated as discard—in authentic Balatro The Hook DOES trigger Purple Seal!). |

### 0.4 Booster Packs (`PackType`)
| ID | English Name | Nombre UI (ES) | Cost | Choices / Shown | Contents |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `pack_arcana_normal` | Arcana Pack | Paquete Arcano | `$4` | Choose 1 of 3 | Tarot cards (usable immediately against a temporary 8-card hand draw). |
| `pack_arcana_jumbo` | Jumbo Arcana Pack | Paquete Arcano Jumbo | `$6` | Choose 1 of 5 | Tarot cards. |
| `pack_arcana_mega` | Mega Arcana Pack | Paquete Mega Arcano | `$8` | Choose 2 of 5 | Tarot cards. |
| `pack_celestial_normal` | Celestial Pack | Paquete Celestial | `$4` | Choose 1 of 3 | Planet cards (`Telescope` forces slot 1 = most played poker hand's Planet). |
| `pack_celestial_jumbo` | Jumbo Celestial Pack | Paquete Celestial Jumbo | `$6` | Choose 1 of 5 | Planet cards. |
| `pack_celestial_mega` | Mega Celestial Pack | Paquete Mega Celestial | `$8` | Choose 2 of 5 | Planet cards. |
| `pack_standard_normal` | Standard Pack | Paquete Estándar | `$4` | Choose 1 of 3 | Playing cards (may randomly carry Enhancements, Editions, and Seals). |
| `pack_standard_jumbo` | Jumbo Standard Pack | Paquete Estándar Jumbo | `$6` | Choose 1 of 5 | Playing cards. |
| `pack_standard_mega` | Mega Standard Pack | Paquete Mega Estándar | `$8` | Choose 2 of 5 | Playing cards. |
| `pack_buffoon_normal` | Buffoon Pack | Paquete de Bufón | `$4` | Choose 1 of 2 | Jokers. |
| `pack_buffoon_jumbo` | Jumbo Buffoon Pack | Paquete de Bufón Jumbo | `$6` | Choose 1 of 4 | Jokers. |
| `pack_buffoon_mega` | Mega Buffoon Pack | Paquete Mega Bufón | `$8` | Choose 2 of 4 | Jokers. |
| `pack_spectral_normal` | Spectral Pack | Paquete Espectral | `$4` | Choose 1 of 2 | Spectral cards (`0.3%` chance per slot for `The Soul` or `Black Hole`). |
| `pack_spectral_jumbo` | Jumbo Spectral Pack | Paquete Espectral Jumbo | `$6` | Choose 1 of 4 | Spectral cards. |
| `pack_spectral_mega` | Mega Spectral Pack | Paquete Mega Espectral | `$8` | Choose 2 of 4 | Spectral cards. |

---

## 1. Playable Decks (15 Authentic Decks)

**Base Run Defaults** (before Deck & Stake modifiers):
- Starting Deck: Standard 52 cards (4 suits × 13 ranks `2..10, J, Q, K, A`)
- Hands per Round: `4` | Discards per Round: `3` | Hand Size: `8`
- Joker Slots: `5` | Consumable Slots: `2` | Shop Card Slots: `2`
- Starting Money: `$4` | Interest Rate: `$1` per `$5` held (max `$5` at `$25`)

| # | Canonical ID | English Name | Nombre UI (ES) | Descripción UI (ES) | Exact Starting Modifiers & Rules |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `deck_red` | Red Deck | Baraja Roja | `+1` descarte en cada ronda | `discardsPerRound: +1` (starts with `4` discards). |
| 2 | `deck_blue` | Blue Deck | Baraja Azul | `+1` mano en cada ronda | `handsPerRound: +1` (starts with `5` hands). |
| 3 | `deck_yellow` | Yellow Deck | Baraja Amarilla | Comienza con `$10` extra | `startingMoneyDelta: +10` (starts with `$14`). |
| 4 | `deck_green` | Green Deck | Baraja Verde | Al final de la ronda: `$2` por mano restante y `$1` por descarte restante. No ganas interés | `noInterest: true`, `moneyPerRemainingHand: 2` (replaces default `$1`), `moneyPerRemainingDiscard: 1`. Seed Money / To the Moon give `$0` interest on this deck. |
| 5 | `deck_black` | Black Deck | Baraja Negra | `+1` ranura de Comodín, `-1` mano en cada ronda | `jokerSlotsDelta: +1` (`6` slots), `handsPerRoundDelta: -1` (`3` hands). |
| 6 | `deck_magic` | Magic Deck | Baraja Mágica | Comienza con el vale **Bola de Cristal** y `2` copias de **El Loco** | Pre-activates voucher `v_crystal_ball` (`3` consumable slots) and places `['c_fool', 'c_fool']` in consumable inventory. |
| 7 | `deck_nebula` | Nebula Deck | Baraja Nebulosa | Comienza con el vale **Telescopio** y `-1` ranura de consumibles | Pre-activates voucher `v_telescope` and sets `consumableSlotsDelta: -1` (`1` consumable slot). |
| 8 | `deck_ghost` | Ghost Deck | Baraja Fantasma | Las cartas Espectrales pueden aparecer en la tienda; comienza con **Maleficio** (`Hex`) | Enables Spectral cards in normal shop card pool (`spectralShopRate: 2`) and starts with `['c_hex']` in consumable inventory. |
| 9 | `deck_abandoned` | Abandoned Deck | Baraja Abandonada | Comienza la partida sin cartas de figura en tu baraja | Removes all `J`, `Q`, `K` from initial deck (`40` cards: `A` and `2..10` across all 4 suits). |
| 10 | `deck_checkered` | Checkered Deck | Baraja a Cuadros | Comienza con `26` Picas y `26` Corazones en tu baraja | Converts all initial `Clubs -> Spades` and `Diamonds -> Hearts` (`26` Spades + `26` Hearts, `2` copies of each rank per suit). |
| 11 | `deck_zodiac` | Zodiac Deck | Baraja Zodiacal | Comienza con **Mercader de Tarot**, **Mercader de Planetas** y **Excedente** | Pre-activates vouchers `v_tarot_merchant`, `v_planet_merchant`, and `v_overstock` (`3` shop card slots, higher Tarot/Planet shop weight). |
| 12 | `deck_painted` | Painted Deck | Baraja Pintada | `+2` al tamaño de mano, `-1` ranura de Comodín | `handSizeDelta: +2` (`10` hand size), `jokerSlotsDelta: -1` (`4` Joker slots). |
| 13 | `deck_anaglyph` | Anaglyph Deck | Baraja Anaglifo | Después de derrotar a cada Ciega Jefe, gana una **Etiqueta Doble** | `ON_BOSS_BLIND_DEFEATED`: appends `tag_double` to player's active tag queue. |
| 14 | `deck_plasma` | Plasma Deck | Baraja de Plasma | Equilibra las Fichas y el Multi al calcular la puntuación de la mano jugada. Tamaño base de la Ciega `X2` | `balanceChipsAndMult: true` (after all scoring & Joker steps finish, `balanced = Math.floor((chips + mult) / 2)`; final hand score = `balanced * balanced`), `blindRequirementMultiplier: 2.0`. |
| 15 | `deck_erratic` | Erratic Deck | Baraja Errática | Todas las categorías y palos de la baraja inicial son aleatorios | Generates `52` cards where each card independently rolls a uniform random suit (`1..4`) and uniform random rank (`2..A`) using run RNG seed. |

---

## 2. Stakes / Difficulties (5 Cumulative Playable Stakes)

Stakes are **cumulative**: selecting a higher Stake applies all modifiers from lower Stakes.

### 2.1 Base Ante Blind Target Table (`getBlindBaseAmount(ante, scalingTier)`)
- **Small Blind:** `1.0 × Base` (Reward: `$3`, or `$0` on `stake_red`+)
- **Big Blind:** `1.5 × Base` (Reward: `$4`)
- **Standard Boss Blind:** `2.0 × Base` (Reward: `$5`; Showdown Ante 8 Bosses grant `$8`; `bl_needle` = `1.0 × Base`, `bl_wall` = `4.0 × Base`, `bl_violet_vessel` = `6.0 × Base`)
- *Note:* On `deck_plasma`, multiply the resulting blind target by `2`.

| Ante | Tier 1 (`stake_white`, `stake_red`) | Tier 2 (`stake_green`, `stake_black`) | Tier 3 (`stake_gold` / Purple+ Scaling) |
| :---: | :---: | :---: | :---: |
| **Ante 1** | `300` | `300` | `300` |
| **Ante 2** | `800` | `900` | `1,000` |
| **Ante 3** | `2,000` | `2,600` | `3,200` |
| **Ante 4** | `5,000` | `8,000` | `9,000` |
| **Ante 5** | `11,000` | `20,000` | `25,000` |
| **Ante 6** | `20,000` | `36,000` | `60,000` |
| **Ante 7** | `35,000` | `60,000` | `110,000` |
| **Ante 8** | `50,000` | `100,000` | `200,000` |
| **Endless (`ante > 8`)** | Formula below (`a = 50,000`) | Formula below (`a = 100,000`) | Formula below (`a = 200,000`) |

**Authentic Endless Scaling Formula (`ante > 8`):**
Let `a = baseTable[8]`, `c = ante - 8`, `d = 1 + 0.2 * c`, `raw = Math.floor(a * Math.pow(1.6 + Math.pow(0.75 * c, d), c))`. Round down to 2 significant digits: `raw - (raw % Math.pow(10, Math.floor(Math.log10(raw)) - 1))`.

### 2.2 The 5 Playable Stakes

| Order | Canonical ID | English Name | Nombre UI (ES) | Descripción UI (ES) | Cumulative Mechanical Rules |
| :---: | :--- | :--- | :--- | :--- | :--- |
| 1 | `stake_white` | White Stake | Pozo Blanco | Dificultad base | `scalingTier: 1`, `smallBlindReward: 3`, `discardsDelta: 0`, `eternalChance: 0`, `rentalChance: 0`. |
| 2 | `stake_red` | Red Stake | Pozo Rojo | La Ciega Pequeña no otorga dinero de recompensa | Inherits White + `smallBlindReward: 0` (remaining hand `$1` bonus & end-of-round Joker/Gold payouts still apply!). |
| 3 | `stake_green` | Green Stake | Pozo Verde | La puntuación requerida escala más rápido en cada Apuesta Inicial (Ante) | Inherits Red + `scalingTier: 2`. |
| 4 | `stake_black` | Black Stake | Pozo Negro | La tienda puede tener Comodines **Eternos** (no pueden venderse ni destruirse) | Inherits Green + `eternalChance: 0.30` on shop/pack Jokers (excluding self-destructing food Jokers like `j_gros_michel`, `j_ice_cream`, `j_cavendish`, `j_popcorn`, `j_ramen`). |
| 5 | `stake_gold` | Gold Stake | Pozo Dorado | Escalado extremo de puntuación (Nivel Púrpura/Oro) y `-1` descarte por ronda | Inherits Black + `scalingTier: 3` + `discardsDelta: -1` (starts with `2` base discards). *(Optional engine stickers supported: `perishableChance: 0.30` [debuffed after 5 rounds] & `rentalChance: 0.30` [$1 buy cost, -$3 at end of round] if full Gold stickers toggle is enabled; core Gold Stake rule enforces Tier 3 scaling + `-1` discard + Eternal Jokers).* |

---

## 3. Authentic Jokers (100 Jokers Across All 4 Rarities)

### 3.1 Rarity Weights, Pricing & Trigger Phases
- **Rarity Distribution in Shop/Buffoon Packs:** `common` (`70%`), `uncommon` (`25%`), `rare` (`5%`), `legendary` (`0%` in shop — spawned exclusively by Spectral card `c_soul`, base value `$20`, sell value `$10`).
- **Sell Value Formula:** `Math.max(1, Math.floor(totalBuyCost / 2)) + extraSellValue` (where `totalBuyCost` includes Edition bonus, before Clearance/Liquidation discount, or discounted buy price per standard `Math.max(1, Math.floor(cost / 2))`).
- **Canonical Trigger Timings (`JokerTrigger`):**
  1. `PASSIVE_RULE`: Alters hand evaluation, deck/shop rules, hand size, hands/discards, or probabilities (`Four Fingers`, `Shortcut`, `Smeared Joker`, `Splash`, `Pareidolia`, `Juggler`, `Drunkard`, `Chaos the Clown`, `Chicot`, `Oops! All 6s`, `Stuntman`).
  2. `ON_BLIND_SELECT`: Fires when entering Small/Big/Boss Blind (`Burglar`, `Madness`).
  3. `ON_HAND_PLAYED_BEFORE_SCORE`: Fires once when hand is committed, before individual cards score (`Green Joker`, `Ride the Bus`, `Runner`, `Square Joker`, `Spare Trousers`, `Vampire`, `DNA`, `Space/Supernova prep`).
  4. `ON_CARD_SCORED`: Fires left-to-right for each scoring played card (and repeats on card retriggers) (`Greedy/Lusty/Wrathful/Gluttonous`, `Fibonacci`, `Scary Face`, `Even Steven`, `Odd Todd`, `Scholar`, `Walkie Talkie`, `Smiley Face`, `Wee Joker`, `Photograph`, `Ancient Joker`, `Triboulet`, `Bloodstone`).
  5. `ON_CARD_RETRIGGER`: Modifies retrigger count of scoring played cards (`Hanging Chad`, `Sock and Buskin`, `Hack`, `Dusk`).
  6. `ON_HELD_IN_HAND`: Fires left-to-right for cards remaining unplayed in hand (`Raised Fist`, `Baron`), with `Mime` adding `+1` retrigger to each held-in-hand card trigger.
  7. `ON_JOKER_EVAL`: Standard left-to-right Joker bar evaluation after card scoring & held-in-hand triggers finish (`+Chips`, `+Mult`, `XMult`, `Baseball Card`, `Blueprint`, `Brainstorm`).
  8. `ON_DISCARD`: Fires per discarded card or discard action (`Green Joker`, `Castle`, `Ramen`, `Yorick`).
  9. `ON_ROUND_END`: Fires when a Blind is defeated (`Popcorn`, `Gros Michel`, `Cavendish`, `Golden Joker`, `Cloud 9`, `Rocket`, `Delayed Gratification`, `To the Moon`, `Egg`, `Ancient Joker` & `Castle` suit rotation).
  10. `ON_EVENT`: Reactive scaling hooks (`ON_TAROT_USED`, `ON_PLANET_USED`, `ON_PACK_SKIPPED`, `ON_SHOP_REROLL`, `ON_SHOP_EXIT`, `ON_CARD_ADDED_TO_DECK`, `ON_CARD_DESTROYED`, `ON_LUCKY_TRIGGER`, `ON_BLIND_SKIPPED`).
- **Blueprint / Brainstorm Compatibility (`bp`):** `true` means `Blueprint` (copies Joker to its right) and `Brainstorm` (copies leftmost Joker) replicate its active scoring/trigger effect (`false` for purely passive slot/economy/self-scaling state mutations).

### 3.2 Category A — Classic `+Mult` & `+Chips` Jokers (35 Jokers)

| # | ID | English Name | Nombre UI (ES) | Rarity | Cost | Trigger | `bp` | Descripción UI (ES) | Exact Formula & Implementation Rules |
| :-: | :--- | :--- | :--- | :---: | :---: | :--- | :-: | :--- | :--- |
| 1 | `j_joker` | Joker | Comodín | `common` | `$2` | `ON_JOKER_EVAL` | Y | `+4` Multi | Adds `+4 Mult`. |
| 2 | `j_greedy_joker` | Greedy Joker | Comodín Codicioso | `common` | `$5` | `ON_CARD_SCORED` | Y | Las cartas jugadas del palo `♦` Diamantes dan `+3` Multi al anotar | If scored card matches suit `Diamonds` (respecting `Wild` & `Smeared`), `+3 Mult`. |
| 3 | `j_lusty_joker` | Lusty Joker | Comodín Lujurioso | `common` | `$5` | `ON_CARD_SCORED` | Y | Las cartas jugadas del palo `♥` Corazones dan `+3` Multi al anotar | If scored card matches suit `Hearts`, `+3 Mult`. |
| 4 | `j_wrathful_joker` | Wrathful Joker | Comodín Iracundo | `common` | `$5` | `ON_CARD_SCORED` | Y | Las cartas jugadas del palo `♠` Picas dan `+3` Multi al anotar | If scored card matches suit `Spades`, `+3 Mult`. |
| 5 | `j_gluttonous_joker` | Gluttonous Joker | Comodín Glotón | `common` | `$5` | `ON_CARD_SCORED` | Y | Las cartas jugadas del palo `♣` Tréboles dan `+3` Multi al anotar | If scored card matches suit `Clubs`, `+3 Mult`. |
| 6 | `j_jolly` | Jolly Joker | Comodín Alegre | `common` | `$3` | `ON_JOKER_EVAL` | Y | `+8` Multi si la mano jugada contiene una **Pareja** | `+8 Mult` if played cards contain a Pair (includes Full House, Two Pair, 3oak, 4oak, 5oak). |
| 7 | `j_zany` | Zany Joker | Comodín Chiflado | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+12` Multi si la mano jugada contiene un **Trío** | `+12 Mult` if played cards contain Three of a Kind (includes Full House, 4oak, 5oak). |
| 8 | `j_mad` | Mad Joker | Comodín Demente | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+10` Multi si la mano jugada contiene una **Doble Pareja** | `+10 Mult` if played cards contain Two Pair (includes Full House / Flush House). |
| 9 | `j_crazy` | Crazy Joker | Comodín Loco | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+12` Multi si la mano jugada contiene una **Escalera** | `+12 Mult` if played cards contain a Straight (includes Straight Flush). |
| 10 | `j_droll` | Droll Joker | Comodín Gracioso | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+10` Multi si la mano jugada contiene un **Color** | `+10 Mult` if played cards contain a Flush (includes Straight Flush, Flush House, Flush Five). |
| 11 | `j_sly` | Sly Joker | Comodín Astuto | `common` | `$3` | `ON_JOKER_EVAL` | Y | `+50` Fichas si la mano jugada contiene una **Pareja** | `+50 Chips` if played cards contain a Pair. |
| 12 | `j_wily` | Wily Joker | Comodín Ladino | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+100` Fichas si la mano jugada contiene un **Trío** | `+100 Chips` if played cards contain Three of a Kind. |
| 13 | `j_clever` | Clever Joker | Comodín Ingenioso | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+80` Fichas si la mano jugada contiene una **Doble Pareja** | `+80 Chips` if played cards contain Two Pair (authentic 1.0.1f rule). |
| 14 | `j_devious` | Devious Joker | Comodín Retorcido | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+100` Fichas si la mano jugada contiene una **Escalera** | `+100 Chips` if played cards contain a Straight. |
| 15 | `j_crafty` | Crafty Joker | Comodín Mañoso | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+80` Fichas si la mano jugada contiene un **Color** | `+80 Chips` if played cards contain a Flush. |
| 16 | `j_half` | Half Joker | Medio Comodín | `common` | `$5` | `ON_JOKER_EVAL` | Y | `+20` Multi si la mano jugada contiene `3` o menos cartas | `+20 Mult` if `playedCards.length <= 3` (counts total played cards, not just scoring cards). |
| 17 | `j_banner` | Banner | Estandarte | `common` | `$5` | `ON_JOKER_EVAL` | Y | `+30` Fichas por cada descarte restante | `+30 * discardsRemaining` Chips. |
| 18 | `j_mystic_summit` | Mystic Summit | Cumbre Mística | `common` | `$5` | `ON_JOKER_EVAL` | Y | `+15` Multi cuando quedan `0` descartes | `+15 Mult` if `discardsRemaining === 0`. |
| 19 | `j_misprint` | Misprint | Errata | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+0` a `+23` Multi aleatorio | Adds uniform integer `randInt(0, 23)` Mult each hand. |
| 20 | `j_raised_fist` | Raised Fist | Puño en Alto | `common` | `$5` | `ON_HELD_IN_HAND` | Y | Añade el doble del valor de la carta más baja en tu mano al Multi | Finds lowest-rank non-Stone card held in hand (Ace = 11, J/Q/K = 10, 2..10 = face value; tie-breaker: rightmost lowest card in Balatro, or first lowest) and triggers `+2 * chipValue` Mult on that card (retriggered by Red Seal / `Mime` unless debuffed!). |
| 21 | `j_fibonacci` | Fibonacci | Fibonacci | `uncommon` | `$8` | `ON_CARD_SCORED` | Y | Cada **As**, **2**, **3**, **5** u **8** jugado da `+8` Multi al anotar | If scored card rank is in `['A', '2', '3', '5', '8']` (and not Stone), `+8 Mult`. |
| 22 | `j_scary_face` | Scary Face | Cara Aterradora | `common` | `$4` | `ON_CARD_SCORED` | Y | Las cartas de figura jugadas dan `+30` Fichas al anotar | If `isFaceCard(card)` (`J, Q, K`, or any non-Stone/all card when `Pareidolia` is active), `+30 Chips`. |
| 23 | `j_abstract` | Abstract Joker | Comodín Abstracto | `common` | `$4` | `ON_JOKER_EVAL` | Y | `+3` Multi por cada Comodín que tengas | `+3 * ownedJokers.length` Mult (includes itself). |
| 24 | `j_even_steven` | Even Steven | Par-fecto | `common` | `$4` | `ON_CARD_SCORED` | Y | Las cartas jugadas con valor par (`10, 8, 6, 4, 2`) dan `+4` Multi al anotar | If scored card rank is in `['2', '4', '6', '8', '10']`, `+4 Mult` (excludes face cards). |
| 25 | `j_odd_todd` | Odd Todd | Impar-able | `common` | `$4` | `ON_CARD_SCORED` | Y | Las cartas jugadas con valor impar (`A, 9, 7, 5, 3`) dan `+31` Fichas al anotar | If scored card rank is in `['A', '3', '5', '7', '9']`, `+31 Chips` (excludes face cards). |
| 26 | `j_scholar` | Scholar | Erudito | `common` | `$4` | `ON_CARD_SCORED` | Y | Los **Ases** jugados dan `+20` Fichas y `+4` Multi al anotar | If scored card rank is `'A'`, adds `+20 Chips` and `+4 Mult`. |
| 27 | `j_walkie_talkie` | Walkie Talkie | Walkie-Talkie | `common` | `$4` | `ON_CARD_SCORED` | Y | Cada **10** o **4** jugado da `+10` Fichas y `+4` Multi al anotar | If scored card rank is `'10'` or `'4'`, adds `+10 Chips` and `+4 Mult`. |
| 28 | `j_smiley` | Smiley Face | Cara Sonriente | `common` | `$4` | `ON_CARD_SCORED` | Y | Las cartas de figura jugadas dan `+5` Multi al anotar | If `isFaceCard(card)`, `+5 Mult`. |
| 29 | `j_popcorn` | Popcorn | Palomitas | `common` | `$5` | `ON_JOKER_EVAL` + `ON_ROUND_END` | Y | `+20` Multi. Pierde `-4` Multi por cada ronda jugada | State `mult = 20`. Adds `+state.mult` on eval; at `ON_ROUND_END` `state.mult -= 4`; if `state.mult <= 0`, self-destructs ("¡Comido!"). Cannot be Eternal. |
| 30 | `j_gros_michel` | Gros Michel | Gros Michel | `common` | `$5` | `ON_JOKER_EVAL` + `ON_ROUND_END` | Y | `+15` Multi. `1 de 6` de prob. de destruirse al final de la ronda | Adds `+15 Mult`. At `ON_ROUND_END`, rolls `1/6` (affected by `Oops! All 6s`); if destroyed ("¡Extinto!"), sets `runFlags.grosMichelExtinct = true` (removes `j_gros_michel` from pool and unlocks `j_cavendish`!). Cannot be Eternal. |
| 31 | `j_ice_cream` | Ice Cream | Helado | `common` | `$5` | `ON_JOKER_EVAL` | Y | `+100` Fichas. Pierde `-5` Fichas por cada mano jugada | State `chips = 100`. Adds `+state.chips` on eval, then after hand finishes `state.chips -= 5`; self-destructs ("¡Derretido!") at `<= 0`. Cannot be Eternal. |
| 32 | `j_blue_joker` | Blue Joker | Comodín Azul | `common` | `$5` | `ON_JOKER_EVAL` | Y | `+2` Fichas por cada carta restante en tu mazo | `+2 * drawPile.length` Chips (counts cards currently remaining in draw pile). |
| 33 | `j_stuntman` | Stuntman | Doble de Riesgo | `rare` | `$7` | `ON_JOKER_EVAL` + `PASSIVE_RULE` | Y | `+250` Fichas, `-2` al tamaño de mano | Adds `+250 Chips` (`bp: true` copies `+250 Chips`, not the `-2` hand size penalty); passively applies `handSizeDelta: -2`. |
| 34 | `j_bull` | Bull | Toro | `uncommon` | `$6` | `ON_JOKER_EVAL` | Y | `+2` Fichas por cada `$1` que tengas | `+2 * Math.max(0, money)` Chips. |
| 35 | `j_bootstraps` | Bootstraps | Tirantes | `uncommon` | `$7` | `ON_JOKER_EVAL` | Y | `+2` Multi por cada `$5` que tengas | `+2 * Math.floor(Math.max(0, money) / 5)` Mult. |

### 3.3 Category B — Scaling Jokers (16 Jokers)

| # | ID | English Name | Nombre UI (ES) | Rarity | Cost | Trigger | `bp` | Descripción UI (ES) | Exact Scaling Formula & Implementation Rules |
| :-: | :--- | :--- | :--- | :---: | :---: | :--- | :-: | :--- | :--- |
| 36 | `j_green_joker` | Green Joker | Comodín Verde | `common` | `$4` | `ON_HAND_PLAYED` / `ON_DISCARD` / `ON_JOKER_EVAL` | Y | `+1` Multi por mano jugada, `-1` Multi por descarte | State `mult = 0`. `ON_HAND_PLAYED_BEFORE_SCORE`: `mult += 1`. `ON_DISCARD` (once per discard action, not per card): `mult = Math.max(0, mult - 1)`. Evaluates `+state.mult`. |
| 37 | `j_ride_the_bus` | Ride the Bus | Al Autobús | `common` | `$6` | `ON_HAND_PLAYED` + `ON_JOKER_EVAL` | Y | Gana `+1` Multi por mano consecutiva jugada sin cartas de figura que anoten | State `mult = 0`. Before scoring: if any **scoring** card in played hand `isFaceCard` (debuffed scoring face cards still count as face cards!), resets `mult = 0`; else `mult += 1`. Evaluates `+state.mult`. |
| 38 | `j_supernova` | Supernova | Supernova | `common` | `$5` | `ON_JOKER_EVAL` | Y | Añade al Multi el número de veces que se ha jugado esta mano de póker en la partida | Adds `+handPlayCounts[currentHandType]` Mult (includes the hand currently being played). |
| 39 | `j_runner` | Runner | Corredor | `common` | `$5` | `ON_HAND_PLAYED` + `ON_JOKER_EVAL` | Y | Gana `+15` Fichas si la mano jugada contiene una **Escalera** | State `chips = 0`. If played hand contains a Straight, permanently `state.chips += 15` before eval. Evaluates `+state.chips`. |
| 40 | `j_square` | Square Joker | Comodín Cuadrado | `common` | `$4` | `ON_HAND_PLAYED` + `ON_JOKER_EVAL` | Y | Gana `+4` Fichas si la mano jugada tiene exactamente `4` cartas | State `chips = 0`. If `playedCards.length === 4` (total cards played, regardless of how many score), `state.chips += 4`. Evaluates `+state.chips`. |
| 41 | `j_spare_trousers` | Spare Trousers | Pantalones de Repuesto | `uncommon` | `$6` | `ON_HAND_PLAYED` + `ON_JOKER_EVAL` | Y | Gana `+2` Multi si la mano jugada contiene una **Doble Pareja** | State `mult = 0`. If played hand contains Two Pair (or Full House), `state.mult += 2` before eval. Evaluates `+state.mult`. |
| 42 | `j_wee` | Wee Joker | Comodín Pequeñín | `rare` | `$8` | `ON_CARD_SCORED` + `ON_JOKER_EVAL` | Y | Este Comodín gana `+8` Fichas cuando cada **2** jugado anota | State `chips = 0`. On each scored `'2'` (including retriggers, not Blueprint-copied for scaling), `state.chips += 8`. Evaluates `+state.chips` (`bp: true` copies the `+state.chips` output). |
| 43 | `j_castle` | Castle | Castillo | `uncommon` | `$6` | `ON_DISCARD` + `ON_JOKER_EVAL` + `ON_ROUND_END` | Y | Gana `+3` Fichas por cada carta descartada del palo objetivo (cambia en cada ronda) | State `chips = 0`, `targetSuit` picked weighted by suits currently in full deck (defaults to `'Spades'` if empty) at creation & `ON_ROUND_END`. Each discarded card matching `targetSuit` adds `state.chips += 3`. Evaluates `+state.chips`. |
| 44 | `j_red_card` | Red Card | Tarjeta Roja | `common` | `$5` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `+3` Multi cuando se omite cualquier Paquete Potenciador | State `mult = 0`. `ON_PACK_SKIPPED`: `state.mult += 3` (even if 1 of 2 choices in a Mega Pack was already taken!). Evaluates `+state.mult`. |
| 45 | `j_fortune_teller` | Fortune Teller | Adivino | `common` | `$6` | `ON_JOKER_EVAL` | Y | `+1` Multi por cada carta de Tarot usada en esta partida | Retroactive run counter: `+runStats.tarotsUsed` Mult. |
| 46 | `j_flash` | Flash Card | Tarjeta Didáctica | `uncommon` | `$5` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `+2` Multi por cada renovación (*reroll*) en la tienda | State `mult = 0`. `ON_SHOP_REROLL`: `state.mult += 2` (includes free rerolls from `Chaos the Clown` / `D6 Tag`). Evaluates `+state.mult`. |
| 47 | `j_constellation` | Constellation | Constelación | `uncommon` | `$6` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `X0.1` Multi por cada carta de Planeta usada | State `xMult = 1.0`. `ON_PLANET_USED`: `state.xMult = round2(state.xMult + 0.1)`. Evaluates `X(state.xMult)` when `> 1.0`. |
| 48 | `j_hologram` | Hologram | Holograma | `uncommon` | `$7` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `X0.25` Multi cada vez que se añade una carta de juego a tu baraja | State `xMult = 1.0`. `ON_CARD_ADDED_TO_DECK` (Standard Pack, `DNA`, `Cryptid`, `Familiar`, `Grim`, `Incantation`, Magic Trick shop buy): `state.xMult += 0.25`. Evaluates `X(state.xMult)`. |
| 49 | `j_vampire` | Vampire | Vampiro | `uncommon` | `$7` | `ON_HAND_PLAYED` + `ON_JOKER_EVAL` | Y | Gana `X0.1` Multi por cada carta Mejorada que anote; elimina la mejora de la carta | State `xMult = 1.0`. Before card scoring (`ON_HAND_PLAYED_BEFORE_SCORE`), iterates non-debuffed scoring cards with an active `enhancement`: strips `card.enhancement = null` and adds `state.xMult = round2(state.xMult + 0.1)` per stripped card. Evaluates `X(state.xMult)`. |
| 50 | `j_swashbuckler` | Swashbuckler | Espadachín | `common` | `$4` | `ON_JOKER_EVAL` | Y | Añade al Multi el valor de venta total de todos los demás Comodines que poseas | Adds `+sum(otherJokers.map(j => j.sellValue))` Mult. |
| 51 | `j_egg` | Egg | Huevo | `common` | `$4` | `ON_ROUND_END` | N | Gana `+$3` de valor de venta al final de cada ronda | `ON_ROUND_END`: `extraSellValue += 3`. Synergizes with `Temperance` and `Swashbuckler`. |

### 3.4 Category C — `XMult` Powerhouses (24 Jokers)

| # | ID | English Name | Nombre UI (ES) | Rarity | Cost | Trigger | `bp` | Descripción UI (ES) | Exact Formula & Implementation Rules |
| :-: | :--- | :--- | :--- | :---: | :---: | :--- | :-: | :--- | :--- |
| 52 | `j_steel_joker` | Steel Joker | Comodín de Acero | `uncommon` | `$7` | `ON_JOKER_EVAL` | Y | Da `X0.2` Multi adicional por cada **Carta de Acero** en tu baraja completa | Evaluates `X(1 + 0.2 * countFullDeck(c => c.enhancement === 'steel'))`. Only appears in shop if full deck has `>= 1` Steel Card. |
| 53 | `j_blackboard` | Blackboard | Pizarra | `uncommon` | `$6` | `ON_JOKER_EVAL` | Y | `X3` Multi si todas las cartas que quedan en tu mano son `♠` Picas o `♣` Tréboles | Checks `heldInHandCards`: if every card is `Spades`, `Clubs`, or `Wild` (and no `Hearts`, `Diamonds`, or `Stone` cards are held; an empty hand of 0 cards ALSO satisfies this!), gives `X3 Mult`. |
| 54 | `j_cavendish` | Cavendish | Cavendish | `common` | `$4` | `ON_JOKER_EVAL` + `ON_ROUND_END` | Y | `X3` Multi. `1 de 1000` de prob. de destruirse al final de la ronda | Evaluates `X3 Mult`. At `ON_ROUND_END`, rolls `1/1000` to self-destruct. Only spawns in shop/packs when `runFlags.grosMichelExtinct === true`. Cannot be Eternal. |
| 55 | `j_card_sharp` | Card Sharp | Tahúr | `uncommon` | `$6` | `ON_JOKER_EVAL` | Y | `X3` Multi si la mano de póker jugada ya se jugó antes en esta misma ronda | Checks `roundHandTypesPlayed` (prior hands in current Blind): if `currentHandType` was already played earlier this round, gives `X3 Mult`. |
| 56 | `j_madness` | Madness | Locura | `uncommon` | `$7` | `ON_BLIND_SELECT` + `ON_JOKER_EVAL` | Y | Al seleccionar Ciega Pequeña o Grande, gana `X0.5` Multi y destruye un Comodín al azar | State `xMult = 1.0`. On **Small or Big Blind** select (NOT Boss Blind!), always gains `state.xMult += 0.5`, then picks 1 random other non-Eternal Joker (if any exist) and destroys it. Evaluates `X(state.xMult)`. |
| 57 | `j_baseball` | Baseball Card | Carta de Béisbol | `rare` | `$8` | `ON_JOKER_EVAL` | Y | Los Comodines **Poco Comunes** otorgan cada uno `X1.5` Multi | For each owned Joker with `rarity === 'uncommon'`, triggers `X1.5 Mult` in left-to-right Joker order (i.e. `X(1.5 ^ uncommonCount)`). |
| 58 | `j_ancient` | Ancient Joker | Comodín Antiguo | `rare` | `$8` | `ON_CARD_SCORED` + `ON_ROUND_END` | Y | Cada carta jugada del palo elegido da `X1.5` Multi al anotar (el palo cambia al final de la ronda) | State `targetSuit` picked uniformly from the 3 suits other than current `targetSuit` at `ON_ROUND_END` (note: unlike `Castle`, picks uniformly from all 4 suits regardless of deck composition!). Each matching scored card gives `X1.5 Mult`. |
| 59 | `j_ramen` | Ramen | Ramen | `uncommon` | `$6` | `ON_DISCARD` + `ON_JOKER_EVAL` | Y | `X2` Multi. Pierde `X0.01` Multi por cada carta descartada | State `xMult = 2.0`. For each individual card discarded, `state.xMult = round2(state.xMult - 0.01)`; if `state.xMult <= 1.0`, self-destructs ("¡Comido!"). Evaluates `X(state.xMult)`. Cannot be Eternal. |
| 60 | `j_acrobat` | Acrobat | Acróbata | `uncommon` | `$6` | `ON_JOKER_EVAL` | Y | `X3` Multi en la última mano de la ronda | Gives `X3 Mult` when `handsRemaining === 0` (i.e. final hand being resolved). |
| 61 | `j_photograph` | Photograph | Fotografía | `common` | `$5` | `ON_CARD_SCORED` | Y | La primera carta de figura jugada da `X2` Multi al anotar | Identifies the leftmost scoring card where `isFaceCard(card) === true`; gives `X2 Mult` whenever that specific card scores (including on its retriggers from `Hanging Chad`, `Red Seal`, `Sock and Buskin`, `Dusk`!). |
| 62 | `j_baron` | Baron | Barón | `rare` | `$8` | `ON_HELD_IN_HAND` | Y | Cada **Rey** (`K`) que permanezca en tu mano da `X1.5` Multi | During `ON_HELD_IN_HAND`, each non-debuffed, non-Stone card with `rank === 'K'` held in hand triggers `X1.5 Mult` (retriggered by `Red Seal` and `Mime`). |
| 63 | `j_triboulet` | Triboulet | Triboulet | `legendary` | `$20` | `ON_CARD_SCORED` | Y | Los **Reyes** (`K`) y **Reinas** (`Q`) jugados dan cada uno `X2` Multi al anotar | On scored card: if `rank === 'K' || rank === 'Q'` (and not Stone), gives `X2 Mult`. Spawned via `c_soul`. |
| 64 | `j_canio` | Canio | Canio | `legendary` | `$20` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `X1` Multi cuando se destruye una carta de figura | State `xMult = 1.0`. `ON_CARD_DESTROYED`: for each destroyed playing card where `isFaceCard(card)` (`Hanged Man`, `Immolate`, `Familiar/Grim/Incantation`, shattered `Glass` face card), `state.xMult += 1.0`. Evaluates `X(state.xMult)`. |
| 65 | `j_yorick` | Yorick | Yorick | `legendary` | `$20` | `ON_DISCARD` + `ON_JOKER_EVAL` | Y | Este Comodín gana `X1` Multi cada `23` cartas descartadas | State `xMult = 1.0`, `discardsLeft = 23`. For each discarded card: `discardsLeft -= 1`; when `discardsLeft === 0`, `state.xMult += 1.0` and resets `discardsLeft = 23`. Evaluates `X(state.xMult)`. |
| 66 | `j_duo` | The Duo | El Dúo | `rare` | `$8` | `ON_JOKER_EVAL` | Y | `X2` Multi si la mano jugada contiene una **Pareja** | `X2 Mult` if played cards contain a Pair. |
| 67 | `j_trio` | The Trio | El Trío | `rare` | `$8` | `ON_JOKER_EVAL` | Y | `X3` Multi si la mano jugada contiene un **Trío** | `X3 Mult` if played cards contain Three of a Kind. |
| 68 | `j_family` | The Family | La Familia | `rare` | `$8` | `ON_JOKER_EVAL` | Y | `X4` Multi si la mano jugada contiene un **Póker** | `X4 Mult` if played cards contain Four of a Kind (includes 5oak / Flush Five). |
| 69 | `j_order` | The Order | La Orden | `rare` | `$8` | `ON_JOKER_EVAL` | Y | `X3` Multi si la mano jugada contiene una **Escalera** | `X3 Mult` if played cards contain a Straight. |
| 70 | `j_tribe` | The Tribe | La Tribu | `rare` | `$8` | `ON_JOKER_EVAL` | Y | `X2` Multi si la mano jugada contiene un **Color** | `X2 Mult` if played cards contain a Flush. |
| 71 | `j_drivers_license` | Driver's License | Carné de Conducir | `rare` | `$7` | `ON_JOKER_EVAL` | Y | `X3` Multi si tienes al menos `16` cartas Mejoradas en tu baraja completa | Counts cards in full deck where `card.enhancement !== null`; if `>= 16`, gives `X3 Mult`. |
| 72 | `j_throwback` | Throwback | Retrospectiva | `uncommon` | `$6` | `ON_JOKER_EVAL` | Y | `X0.25` Multi adicional por cada Ciega omitida en esta partida | Retroactive run counter: `X(1 + 0.25 * runStats.blindsSkipped)` Mult. |
| 73 | `j_bloodstone` | Bloodstone | Heliotropo | `uncommon` | `$7` | `ON_CARD_SCORED` | Y | `1 de 2` de prob. de que las cartas jugadas de `♥` Corazones den `X1.5` Multi al anotar | When a scored card matches `Hearts`, rolls `1/2` (`probNumerator: 1, probDenominator: 2`, guaranteed `2/2` with `Oops! All 6s`) to give `X1.5 Mult`. |
| 74 | `j_glass` | Glass Joker | Comodín de Vidrio | `uncommon` | `$6` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `X0.75` Multi por cada **Carta de Vidrio** que se destruya | State `xMult = 1.0`. `ON_CARD_DESTROYED`: if destroyed card had `enhancement === 'glass'` (whether shattered on score or destroyed by `Hanged Man`/`Immolate`), `state.xMult += 0.75`. Requires `>= 1` Glass Card in deck to spawn. |
| 75 | `j_lucky_cat` | Lucky Cat | Gato de la Suerte | `uncommon` | `$6` | `ON_EVENT` + `ON_JOKER_EVAL` | Y | Gana `X0.25` Multi cada vez que una **Carta de la Suerte** se activa con éxito | State `xMult = 1.0`. `ON_LUCKY_TRIGGER`: increments `state.xMult += 0.25` for each successful `+20 Mult` roll AND each successful `+$20` roll (`+0.50` if both hit on the same card). Requires `>= 1` Lucky Card in deck to spawn. |

### 3.5 Category D — Retrigger, Copy, Rule-Bending & Economy Jokers (25 Jokers)

| # | ID | English Name | Nombre UI (ES) | Rarity | Cost | Trigger | `bp` | Descripción UI (ES) | Exact Formula & Implementation Rules |
| :-: | :--- | :--- | :--- | :---: | :---: | :--- | :-: | :--- | :--- |
| 76 | `j_blueprint` | Blueprint | Plano | `rare` | `$10` | `DYNAMIC_COPY` | Y | Copia la habilidad del Comodín situado inmediatamente a su derecha | Resolves target `jokers[myIndex + 1]` (chains through multiple `Blueprint`/`Brainstorm` safely with cycle detection; if cycle or `target.bp === false`, does nothing). |
| 77 | `j_brainstorm` | Brainstorm | Lluvia de Ideas | `rare` | `$10` | `DYNAMIC_COPY` | Y | Copia la habilidad del Comodín situado más a la izquierda | Resolves target `jokers[0]` (if `myIndex === 0`, cannot copy self; chains safely with cycle detection). |
| 78 | `j_hanging_chad` | Hanging Chad | Papel Perforado | `common` | `$4` | `ON_CARD_RETRIGGER` | Y | Reactiva `2` veces adicionales la primera carta jugada que anote | Adds `+2` retriggers to `scoringCards[0]` (authentic 1.0.1f buff). |
| 79 | `j_sock_and_buskin` | Sock and Buskin | Comedia y Tragedia | `uncommon` | `$6` | `ON_CARD_RETRIGGER` | Y | Reactiva todas las cartas de figura jugadas `1` vez adicional | Adds `+1` retrigger to every scoring card where `isFaceCard(card) === true`. |
| 80 | `j_hack` | Hack | Comediante | `uncommon` | `$6` | `ON_CARD_RETRIGGER` | Y | Reactiva cada **2**, **3**, **4** o **5** jugado `1` vez adicional | Adds `+1` retrigger to every scoring card with rank in `['2', '3', '4', '5']`. |
| 81 | `j_mime` | Mime | Mimo | `uncommon` | `$5` | `ON_HELD_IN_HAND_RETRIGGER` | Y | Reactiva todas las habilidades de las cartas que permanecen en tu mano | Adds `+1` retrigger to every `ON_HELD_IN_HAND` and `ON_ROUND_END_HELD` card ability (`Steel`, `Baron`, `Raised Fist`, `Gold Card`, `Blue Seal`). |
| 82 | `j_dusk` | Dusk | Atardecer | `uncommon` | `$5` | `ON_CARD_RETRIGGER` | Y | Reactiva todas las cartas jugadas en la última mano de la ronda | When `handsRemaining === 0`, adds `+1` retrigger to all scoring played cards. |
| 83 | `j_four_fingers` | Four Fingers | Cuatro Dedos | `uncommon` | `$7` | `PASSIVE_RULE` | N | Todos los **Colores** y **Escaleras** pueden hacerse con `4` cartas | Hand evaluator requires `4` cards instead of `5` for Flush, Straight, Straight Flush (any 4-card Straight + any 4-card Flush in the 5 played cards counts as Straight Flush!), and Flush Five/Flush House suit check (`>= 4` matching suit). |
| 84 | `j_shortcut` | Shortcut | Atajo | `uncommon` | `$7` | `PASSIVE_RULE` | N | Permite hacer **Escaleras** con huecos de `1` rango (ej: `10-8-6-5-3`) | Straight evaluator accepts consecutive steps of difference `1` or `2` (Ace can still act as `14` high or `1` low, e.g. `A-3-5-7-9` or `Q-10-9-7-5`; no wrap-around `K-A-2`). |
| 85 | `j_smeared` | Smeared Joker | Comodín Borroso | `uncommon` | `$7` | `PASSIVE_RULE` | N | `♥` Corazones y `♦` Diamantes cuentan como el mismo palo; `♠` Picas y `♣` Tréboles cuentan como el mismo palo | Red cards satisfy both `Hearts` and `Diamonds` checks (including suit-debuff Boss Blinds!); Black cards satisfy both `Spades` and `Clubs` checks. |
| 86 | `j_splash` | Splash | Salpicadura | `common` | `$3` | `PASSIVE_RULE` | N | Cada carta jugada cuenta en la puntuación | Marks all played cards as `scoringCards` regardless of the poker hand formed. |
| 87 | `j_pareidolia` | Pareidolia | Pareidolia | `uncommon` | `$5` | `PASSIVE_RULE` | N | Todas las cartas se consideran cartas de figura | `isFaceCard(card)` returns `true` for all playing cards (including Stone/numbered cards; note: `The Plant` and `The Mark` Boss Blinds will also treat all cards as face cards!). |
| 88 | `j_oops` | Oops! All 6s | ¡Todos Seises! | `uncommon` | `$4` | `PASSIVE_RULE` | N | Duplica todas las probabilidades listadas (ej: `1 de 4` pasa a `2 de 4`) | Multiplies `probNumerator` by `2^oopsCount` for all probability checks (`Lucky`, `Glass` shatter, `Wheel of Fortune`, `Bloodstone`, `Gros Michel`, `Cavendish`, `The Wheel` boss blind!). |
| 89 | `j_golden` | Golden Joker | Comodín Dorado | `common` | `$6` | `ON_ROUND_END` | N | Gana `$4` al final de la ronda | Adds `+$4` to round-end cash-out summary. |
| 90 | `j_cloud_9` | Cloud 9 | Séptimo Cielo | `uncommon` | `$7` | `ON_ROUND_END` | N | Gana `$1` por cada **9** en tu baraja completa al final de la ronda | Adds `+$1 * countFullDeck(c => c.rank === '9' && c.enhancement !== 'stone')` to round-end cash-out. |
| 91 | `j_rocket` | Rocket | Cohete | `uncommon` | `$6` | `ON_ROUND_END` | N | Gana `$1` al final de la ronda. El pago aumenta en `+$2` al derrotar a la Ciega Jefe | State `payout = 1`. When Boss Blind is defeated (before cash-out calculation or right on Boss win—in Balatro it upgrades to `$3` immediately upon defeating the first Boss Blind!), `state.payout += 2`, then pays `+state.payout` at cash-out. |
| 92 | `j_delayed_grat` | Delayed Gratification | Gratificación Aplazada | `common` | `$4` | `ON_ROUND_END` | N | Gana `$2` por ranura de descarte si no se usó ningún descarte en la ronda | If `discardsUsedThisRound === 0`, pays `+$2 * startingRoundDiscards` at cash-out (if `The Water` set starting discards to `0` or `Burglar` removed discards, pays `$0`). |
| 93 | `j_to_the_moon` | To the Moon | A la Luna | `uncommon` | `$5` | `ON_ROUND_END` | N | Gana `$1` extra de interés por cada `$5` que tengas al final de la ronda | Increases interest rate per `$5` step by `+$1` (base `$1` + `$1` = `$2` per `$5` chunk, up to max chunks allowed by interest cap: max `$5 + $5 = $10` base, `$20` with `Seed Money`, `$40` with `Money Tree`; `$0` on `Green Deck`). |
| 94 | `j_burglar` | Burglar | Ladrón | `uncommon` | `$6` | `ON_BLIND_SELECT` | Y | Al seleccionar una Ciega, gana `+3` manos y pierde todos los descartes | `ON_BLIND_SELECT`: `handsRemaining += 3`, `discardsRemaining = 0` (`Blueprint`/`Brainstorm` copying `Burglar` on blind select adds another `+3` hands!). Overrides `The Needle` (`1 + 3 = 4` hands!). |
| 95 | `j_dna` | DNA | ADN | `rare` | `$8` | `ON_HAND_PLAYED` | Y | Si la primera mano de la ronda tiene solo `1` carta, añade una copia permanente a la baraja y róbala a la mano | If `handsPlayedThisRound === 0 && playedCards.length === 1`: clones `playedCards[0]` (preserving rank, suit, enhancement, edition, seal), adds clone to full deck AND places it directly into `heldInHandCards` (triggers `Hologram`!). |
| 96 | `j_chaos` | Chaos the Clown | Caos el Payaso | `common` | `$4` | `PASSIVE_RULE` | N | `1` renovación (*reroll*) gratis por tienda | Grants `+1` free `$0` reroll each time a shop is entered (stacks if duplicated). |
| 97 | `j_juggler` | Juggler | Malabarista | `common` | `$4` | `PASSIVE_RULE` | N | `+1` al tamaño de mano | Passively applies `handSizeDelta: +1`. |
| 98 | `j_drunkard` | Drunkard | Borracho | `common` | `$4` | `PASSIVE_RULE` | N | `+1` descarte en cada ronda | Passively applies `discardsPerRoundDelta: +1`. |
| 99 | `j_chicot` | Chicot | Chicot | `legendary` | `$20` | `PASSIVE_RULE` | N | Desactiva el efecto de todas las Ciegas Jefe | Passively suppresses all Boss Blind modifiers (reverts `The Wall`/`Violet Vessel` to `2.0x` base target, restores `The Needle` hands & `The Water` discards, clears all Boss debuffs/flips). |
| 100 | `j_perkeo` | Perkeo | Perkeo | `legendary` | `$20` | `ON_EVENT` (`ON_SHOP_EXIT`) | Y | Crea una copia **Negativa** de `1` carta consumible aleatoria que poseas al salir de la tienda | When clicking "Siguiente Ronda" (`ON_SHOP_EXIT`), if `consumables.length > 0`, picks 1 random held consumable, clones it with `edition: 'negative'` (`+1` consumable slot while held), and adds it to consumables (`Blueprint`-compatible!). |

---

## 4. Tarot Cards (All 22 Major Arcana)

- **Shop Cost:** `$3` | **Base Sell Value:** `$1`
- **Target Selection Rules:**
  - `targetMode: 'NONE'` (`minTargets: 0, maxTargets: 0`): Usable anytime (in Shop, in Arcana Pack, or during a Blind) provided precondition holds (e.g., `The Fool` requires a last-used Tarot/Planet; `The Wheel of Fortune` requires `>= 1` base-edition Joker; `The High Priestess` / `The Emperor` / `Judgement` require `>= 1` open slot, noting that using the card from your own consumable bar frees its own slot first!).
  - `targetMode: 'HAND_CARDS'` (`minTargets: 1, maxTargets: N`): Requires `minTargets..maxTargets` cards currently selected in hand (during a Blind or against the temporary 8-card hand dealt when opening an Arcana/Spectral Pack).
  - `Death` (`c_death`) requires **exact** `minTargets: 2, maxTargets: 2` (`leftSelectedCard` transforms into an exact clone of `rightSelectedCard` by screen X-order in hand!).

| Numeral | Canonical ID | English Name | Nombre UI (ES) | Targets (`min..max`) | Descripción UI (ES) | Exact Effect & Edge-Case Rules |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| `0` | `c_fool` | The Fool | El Loco | `0` | Crea una copia de la última carta de Tarot o Planeta usada en esta partida (excepto **El Loco**) | Spawns `runState.lastTarotOrPlanetId` into consumable slots. Disabled if `lastTarotOrPlanetId === null` or no slot available (using `c_fool` from inventory frees its own slot). |
| `I` | `c_magician` | The Magician | El Mago | `1..2` | Mejora hasta `2` cartas seleccionadas a **Cartas de la Suerte** | Sets `card.enhancement = 'lucky'` on `1` or `2` selected cards. |
| `II` | `c_high_priestess` | The High Priestess | La Suma Sacerdotisa | `0` | Crea hasta `2` cartas de Planeta aleatorias (debe haber espacio) | Spawns up to `2` random unlocked `Planet` cards into open consumable slots. |
| `III` | `c_empress` | The Empress | La Emperatriz | `1..2` | Mejora hasta `2` cartas seleccionadas a **Cartas Multi** (`+4` Multi) | Sets `card.enhancement = 'mult'` on `1` or `2` selected cards. |
| `IV` | `c_emperor` | The Emperor | El Emperador | `0` | Crea hasta `2` cartas de Tarot aleatorias (debe haber espacio) | Spawns up to `2` random `Tarot` cards into open consumable slots. |
| `V` | `c_hierophant` | The Hierophant | El Hierofante | `1..2` | Mejora hasta `2` cartas seleccionadas a **Cartas Adicionales** (`+30` Fichas) | Sets `card.enhancement = 'bonus'` on `1` or `2` selected cards. |
| `VI` | `c_lovers` | The Lovers | Los Enamorados | `1..1` | Mejora `1` carta seleccionada a **Carta Versátil** | Sets `card.enhancement = 'wild'` on `1` selected card. |
| `VII` | `c_chariot` | The Chariot | El Carro | `1..1` | Mejora `1` carta seleccionada a **Carta de Acero** | Sets `card.enhancement = 'steel'` on `1` selected card. |
| `VIII` | `c_justice` | Justice | La Justicia | `1..1` | Mejora `1` carta seleccionada a **Carta de Vidrio** | Sets `card.enhancement = 'glass'` on `1` selected card. |
| `IX` | `c_hermit` | The Hermit | El Ermitaño | `0` | Duplica tu dinero (máximo `+$20`) | `money += Math.min(20, Math.max(0, money))` (if money is negative, grants `$0`). |
| `X` | `c_wheel_of_fortune` | The Wheel of Fortune | La Rueda de la Fortuna | `0` | `1 de 4` de prob. de añadir edición **Laminada**, **Holográfica** o **Policroma** a un Comodín al azar | Requires `>= 1` owned Joker with `edition === 'base'`. Rolls `1/4` (affected by `Oops! All 6s`): on success, picks 1 random `base`-edition Joker and assigns `foil` (`50%`), `holo` (`35%`), or `polychrome` (`15%`); on miss, displays `"¡Nope!"`. |
| `XI` | `c_strength` | Strength | La Fuerza | `1..2` | Aumenta la categoría de hasta `2` cartas seleccionadas en `1` nivel | Advances rank by `+1` in cycle `2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> J -> Q -> K -> A -> 2` (Stone cards still advance underlying rank if un-stoned later). |
| `XII` | `c_hanged_man` | The Hanged Man | El Colgado | `1..2` | Destruye hasta `2` cartas seleccionadas | Permanently removes `1` or `2` selected cards from hand & full deck (fires `ON_CARD_DESTROYED` for `Canio` and `Glass Joker`!). |
| `XIII` | `c_death` | Death | La Muerte | `2..2` | Selecciona `2` cartas; convierte la carta **izquierda** en una copia exacta de la carta **derecha** | Copies `rank`, `suit`, `enhancement`, `edition`, and `seal` from the rightmost selected card in hand onto the leftmost selected card (preserves unique card UUID). |
| `XIV` | `c_temperance` | Temperance | La Templanza | `0` | Otorga el valor total de venta de todos tus Comodines actuales (máximo `$50`) | `money += Math.min(50, sum(ownedJokers.map(j => j.sellValue)))`. Usable even if sum is `$0` (check `ownedJokers.length > 0`). |
| `XV` | `c_devil` | The Devil | El Diablo | `1..1` | Mejora `1` carta seleccionada a **Carta de Oro** | Sets `card.enhancement = 'gold'` on `1` selected card. |
| `XVI` | `c_tower` | The Tower | La Torre | `1..1` | Mejora `1` carta seleccionada a **Carta de Piedra** | Sets `card.enhancement = 'stone'` on `1` selected card. |
| `XVII` | `c_star` | The Star | La Estrella | `1..3` | Convierte hasta `3` cartas seleccionadas a `♦` **Diamantes** | Sets `card.suit = 'Diamonds'` on `1..3` selected cards. |
| `XVIII` | `c_moon` | The Moon | La Luna | `1..3` | Convierte hasta `3` cartas seleccionadas a `♣` **Tréboles** | Sets `card.suit = 'Clubs'` on `1..3` selected cards. |
| `XIX` | `c_sun` | The Sun | El Sol | `1..3` | Convierte hasta `3` cartas seleccionadas a `♥` **Corazones** | Sets `card.suit = 'Hearts'` on `1..3` selected cards. |
| `XX` | `c_judgement` | Judgement | El Juicio | `0` | Crea una carta de Comodín aleatoria (debe haber espacio) | Rolls a random non-Legendary Joker (70% Common / 25% Uncommon / 5% Rare, no Eternal/Rental stickers!) into an open Joker slot. |
| `XXI` | `c_world` | The World | El Mundo | `1..3` | Convierte hasta `3` cartas seleccionadas a `♠` **Picas** | Sets `card.suit = 'Spades'` on `1..3` selected cards. |

---

## 5. Planet Cards & Poker Hand Scaling (All 12 Planets)

- **Shop Cost:** `$3` | **Base Sell Value:** `$1` | **Targets:** `0` (`targetMode: 'NONE'`)
- **Level Formula:** At Level `L` (`L >= 1`, starting at `1`):
  - `handChips(L) = baseChips + (L - 1) * levelChips`
  - `handMult(L)  = baseMult  + (L - 1) * levelMult`
  - *(Note: Boss Blind `The Arm` cannot reduce a poker hand below Level `1`).*
- **Secret Hands Rule (`isSecret: true`):** `Planet X`, `Ceres`, and `Eris` are excluded from shop, Celestial Packs, and `The High Priestess` **until** their corresponding secret poker hand has been played at least once during the current run (`handPlayCounts[handId] >= 1`). (`Black Hole` still upgrades all 12 hands even while secret!).

| # | Planet ID | Planet Name (EN) | Nombre Planeta (ES) | Poker Hand ID | Poker Hand (EN / ES) | Lvl 1 Base (`Chips × Mult`) | Per Level (`+Chips`, `+Mult`) | Secret? | Descripción UI (ES) |
| :-: | :--- | :--- | :--- | :--- | :--- | :---: | :---: | :-: | :--- |
| 1 | `c_pluto` | Pluto | Plutón | `HIGH_CARD` | High Card / Carta Alta | `5 × 1` | `+10` Fichas, `+1` Multi | No | Sube de nivel **Carta Alta** (`+1` Multi y `+10` Fichas) |
| 2 | `c_mercury` | Mercury | Mercurio | `PAIR` | Pair / Pareja | `10 × 2` | `+15` Fichas, `+1` Multi | No | Sube de nivel **Pareja** (`+1` Multi y `+15` Fichas) |
| 3 | `c_uranus` | Uranus | Urano | `TWO_PAIR` | Two Pair / Doble Pareja | `20 × 2` | `+20` Fichas, `+1` Multi | No | Sube de nivel **Doble Pareja** (`+1` Multi y `+20` Fichas) |
| 4 | `c_venus` | Venus | Venus | `THREE_OF_A_KIND` | Three of a Kind / Trío | `30 × 3` | `+20` Fichas, `+2` Multi | No | Sube de nivel **Trío** (`+2` Multi y `+20` Fichas) |
| 5 | `c_saturn` | Saturn | Saturno | `STRAIGHT` | Straight / Escalera | `30 × 4` | `+30` Fichas, `+3` Multi | No | Sube de nivel **Escalera** (`+3` Multi y `+30` Fichas) |
| 6 | `c_jupiter` | Jupiter | Júpiter | `FLUSH` | Flush / Color | `35 × 4` | `+15` Fichas, `+2` Multi | No | Sube de nivel **Color** (`+2` Multi y `+15` Fichas) |
| 7 | `c_earth` | Earth | La Tierra | `FULL_HOUSE` | Full House / Full | `40 × 4` | `+25` Fichas, `+2` Multi | No | Sube de nivel **Full** (`+2` Multi y `+25` Fichas) |
| 8 | `c_mars` | Mars | Marte | `FOUR_OF_A_KIND` | Four of a Kind / Póker | `60 × 7` | `+30` Fichas, `+3` Multi | No | Sube de nivel **Póker** (`+3` Multi y `+30` Fichas) |
| 9 | `c_neptune` | Neptune | Neptuno | `STRAIGHT_FLUSH` | Straight Flush / Escalera de Color | `100 × 8` | `+40` Fichas, `+4` Multi | No | Sube de nivel **Escalera de Color** (`+4` Multi y `+40` Fichas) |
| 10 | `c_planet_x` | Planet X | Planeta X | `FIVE_OF_A_KIND` | Five of a Kind / Quintilla | `120 × 12` | `+35` Fichas, `+3` Multi | **Yes** | Sube de nivel **Quintilla** (`+3` Multi y `+35` Fichas) |
| 11 | `c_ceres` | Ceres | Ceres | `FLUSH_HOUSE` | Flush House / Full de Color | `140 × 14` | `+40` Fichas, `+4` Multi | **Yes** | Sube de nivel **Full de Color** (`+4` Multi y `+40` Fichas) |
| 12 | `c_eris` | Eris | Eris | `FLUSH_FIVE` | Flush Five / Quintilla de Color | `160 × 16` | `+50` Fichas, `+3` Multi | **Yes** | Sube de nivel **Quintilla de Color** (`+3` Multi y `+50` Fichas) |

---

## 6. Spectral Cards (All 18 Authentic Spectral Cards)

- **Shop Cost (Ghost Deck):** `$4` | **Base Sell Value:** `$2`
- **Availability:**
  - Standard 16 Spectrals (`c_familiar` .. `c_cryptid`): Found in **Spectral Packs**, **Arcana Packs** when `Omen Globe` voucher is active (`20%` chance per slot), and directly in the **Shop** on `Ghost Deck`.
  - Ultra-Rare Secret Spectrals (`c_soul` and `c_black_hole`): **Never** appear in the shop; `0.3%` independent chance per card slot inside Arcana Packs (`c_soul`), Celestial Packs (`c_black_hole`), and Spectral Packs (both `c_soul` and `c_black_hole`).

| # | Canonical ID | English Name | Nombre UI (ES) | Targets (`min..max`) | Descripción UI (ES) | Exact Effect & Edge-Case Rules |
| :-: | :--- | :--- | :--- | :---: | :--- | :--- |
| 1 | `c_familiar` | Familiar | Familiar | `0` (req hand `>= 1`) | Destruye `1` carta aleatoria de tu mano; añade `3` cartas de **figura** Mejoradas aleatorias a tu mano | Destroys `1` random card in hand (`ON_CARD_DESTROYED`), then creates `3` random `J/Q/K` cards with random Enhancements (any of the 8 enhancements) into hand & full deck (`ON_CARD_ADDED_TO_DECK` ×3). |
| 2 | `c_grim` | Grim | Lúgubre | `0` (req hand `>= 1`) | Destruye `1` carta aleatoria de tu mano; añade `2` **Ases** Mejorados aleatorios a tu mano | Destroys `1` random card in hand, then creates `2` random `'A'` cards with random Enhancements into hand & full deck (`ON_CARD_ADDED_TO_DECK` ×2). |
| 3 | `c_incantation` | Incantation | Encantamiento | `0` (req hand `>= 1`) | Destruye `1` carta aleatoria de tu mano; añade `4` cartas **numeradas** Mejoradas aleatorias a tu mano | Destroys `1` random card in hand, then creates `4` random `2..10` cards with random Enhancements into hand & full deck (`ON_CARD_ADDED_TO_DECK` ×4). |
| 4 | `c_talisman` | Talisman | Talismán | `1..1` | Añade un **Sello de Oro** a `1` carta seleccionada de tu mano | Sets `card.seal = 'gold_seal'` on `1` selected card. |
| 5 | `c_aura` | Aura | Aura | `1..1` | Añade edición **Laminada**, **Holográfica** o **Policroma** a `1` carta seleccionada en mano | Requires selected card to have `edition === 'base'`. Assigns `foil` (`50%`), `holo` (`35%`), or `polychrome` (`15%`). |
| 6 | `c_wraith` | Wraith | Espectro | `0` | Crea un Comodín **Raro** aleatorio y deja tu dinero en `$0` | Requires open Joker slot. Spawns 1 random `rare` Joker and sets `money = 0` (if `money < 0`, raises debt to `$0`!). |
| 7 | `c_sigil` | Sigil | Sigilo | `0` (req hand `>= 1`) | Convierte todas las cartas de tu mano actual a un único **palo** aleatorio | Picks 1 uniform random suit (`Spades`, `Hearts`, `Clubs`, `Diamonds`) and sets `card.suit` on every card currently in hand. |
| 8 | `c_ouija` | Ouija | Ouija | `0` (req hand `>= 1`, handSize `> 1`) | Convierte todas las cartas de tu mano a una única **categoría** aleatoria, pero `-1` al tamaño de mano | Picks 1 uniform random rank (`2..A`), sets `card.rank` on every card currently in hand, and permanently applies `handSizeDelta -= 1`. |
| 9 | `c_ectoplasm` | Ectoplasm | Ectoplasma | `0` | Añade edición **Negativa** a un Comodín aleatorio, pero reduce permanentemente el tamaño de mano (`-1`, luego `-2`, `-3`...) | Requires `>= 1` owned Joker with `edition === 'base'`. Sets `joker.edition = 'negative'` (`+1` Joker slot) and reduces permanent hand size by `runState.ectoplasmUses + 1` (1st use `-1`, 2nd use `-2`, 3rd use `-3`), then increments `ectoplasmUses`. |
| 10 | `c_immolate` | Immolate | Inmolación | `0` (req hand `>= 1`) | Destruye `5` cartas aleatorias de tu mano; gana `$20` | Destroys `Math.min(5, hand.length)` random cards from hand (fires `ON_CARD_DESTROYED` for each!) and adds `money += 20`. |
| 11 | `c_ankh` | Ankh | Anj | `0` | Crea una copia de `1` Comodín aleatorio y destruye todos los demás Comodines | Requires `>= 1` owned Joker (and `< maxJokers` only if all Jokers are `Eternal`!). Picks 1 random owned Joker, destroys all *other* **non-Eternal** Jokers, and adds a clone of the chosen Joker (note: if the cloned Joker had `negative`, `Ankh` strips `negative` back to `base` in authentic Balatro!). |
| 12 | `c_deja_vu` | Deja Vu | Déjà Vu | `1..1` | Añade un **Sello Rojo** a `1` carta seleccionada de tu mano | Sets `card.seal = 'red_seal'` on `1` selected card. |
| 13 | `c_hex` | Hex | Maleficio | `0` | Añade **Policroma** (`X1.5` Multi) a un Comodín aleatorio y destruye todos los demás | Requires `>= 1` owned Joker with `edition === 'base'`. Picks 1 random `base`-edition Joker, sets `edition = 'polychrome'`, and destroys all *other* **non-Eternal** Jokers. |
| 14 | `c_trance` | Trance | Trance | `1..1` | Añade un **Sello Azul** a `1` carta seleccionada de tu mano | Sets `card.seal = 'blue_seal'` on `1` selected card. |
| 15 | `c_medium` | Medium | Médium | `1..1` | Añade un **Sello Púrpura** a `1` carta seleccionada de tu mano | Sets `card.seal = 'purple_seal'` on `1` selected card. |
| 16 | `c_cryptid` | Cryptid | Críptido | `1..1` | Crea `2` copias exactas de `1` carta seleccionada en tu mano | Clones the selected card twice (preserving rank, suit, enhancement, edition, seal), adding both to current hand AND full deck (`ON_CARD_ADDED_TO_DECK` ×2). |
| 17 | `c_soul` | The Soul | El Alma | `0` *(Pack Secret 0.3%)* | Crea un Comodín **Legendario** (`Triboulet`, `Canio`, `Yorick`, `Chicot` o `Perkeo`). Debe haber espacio | Requires open Joker slot. Picks 1 unowned Legendary Joker (or random among the 5 if all owned) and spawns it. |
| 18 | `c_black_hole` | Black Hole | Agujero Negro | `0` *(Pack Secret 0.3%)* | Mejora **todas** las manos de póker (incluidas las secretas) en `1` nivel | Increments level of all 12 poker hands by `+1` (does NOT count as a Planet card for `Constellation` or `The Fool`). |

---

## 7. Vouchers (All 16 Authentic Base + Upgraded Pairs = 32 Vouchers; Core 16 Highlighted)

- **Base Cost:** `$10` (reduced to `$7` or `$8` rounded with `Clearance Sale` -> `Math.max(1, Math.floor(10 * 0.75)) = $7` or `Math.round`, `$5` with `Liquidation`).
- **Shop Slot Rule:** 1 Voucher spawns at the start of Ante 1 (and refreshes at the start of every new Ante after defeating the Boss Blind, unless extra Vouchers are added via `Voucher Tag`). Once purchased, a Voucher is permanently active for the rest of the run and never reappears; its Tier-2 upgrade becomes eligible to spawn in future Antes.
- **Core 16 Set (`core16: true`) vs Full 32 Set:** Pairs 1–11 below cover all 16 core vouchers PLUS every deck-referenced voucher (`Crystal Ball` for Magic Deck, `Telescope` for Nebula Deck, `Overstock` + `Tarot Merchant` + `Planet Merchant` for Zodiac Deck). Implementing all 16 pairs (32 entries) in `src/data/vouchers.ts` is trivial and ensures 100% deck & shop completeness!

| Pair | Tier 1 ID & Name (EN / ES) | Tier 1 Effect & Descripción UI (ES) | Tier 2 ID (`requires: tier1`) & Name (EN / ES) | Tier 2 Effect & Descripción UI (ES) | Core? |
| :-: | :--- | :--- | :--- | :--- | :-: |
| 1 | `v_overstock`<br>Overstock / **Excedente** | `+1` ranura de cartas en la tienda (`2 -> 3` slots) | `v_overstock_plus`<br>Overstock Plus / **Súper Excedente** | `+1` ranura adicional de cartas en la tienda (`3 -> 4` slots) | **Core** |
| 2 | `v_clearance_sale`<br>Clearance Sale / **Liquidación** | Todas las cartas y paquetes de la tienda cuestan un `25%` menos (incluye vales futuros) | `v_liquidation`<br>Liquidation / **Rebajas Totales** | Todas las cartas y paquetes de la tienda cuestan un `50%` menos | **Core** |
| 3 | `v_hone`<br>Hone / **Perfeccionamiento** | Las cartas Laminadas, Holográficas y Policromas aparecen `2X` más a menudo | `v_glow_up`<br>Glow Up / **Resplandor** | Las cartas Laminadas, Holográficas y Policromas aparecen `4X` más a menudo | **Core** |
| 4 | `v_reroll_surplus`<br>Reroll Surplus / **Exceso de Renovación** | Las renovaciones (*rerolls*) cuestan `$2` menos (base `$5 -> $3`) | `v_reroll_glut`<br>Reroll Glut / **Gula de Renovación** | Las renovaciones cuestan `$2` adicionales menos (base `$3 -> $1`) | **Core** |
| 5 | `v_crystal_ball`<br>Crystal Ball / **Bola de Cristal** | `+1` ranura de consumibles *(usado por Baraja Mágica)* | `v_omen_globe`<br>Omen Globe / **Globo de Augurio** | Las cartas Espectrales pueden aparecer en Paquetes Arcanos (`20%` prob.) | **Core** |
| 6 | `v_telescope`<br>Telescope / **Telescopio** | Los Paquetes Celestiales siempre contienen el Planeta de tu mano de póker más jugada *(Baraja Nebulosa)* | `v_observatory`<br>Observatory / **Observatorio** | Las cartas de Planeta en tu área de consumibles dan `X1.5` Multi para su mano de póker específica | **Core** |
| 7 | `v_grabber`<br>Grabber / **Pinza** | Gana permanentemente `+1` mano por ronda | `v_nacho_tong`<br>Nacho Tong / **Pinzas de Nachos** | Gana permanentemente `+1` mano adicional por ronda | **Core** |
| 8 | `v_wasteful`<br>Wasteful / **Derrochador** | Gana permanentemente `+1` descarte por ronda | `v_recyclomancy`<br>Recyclomancy / **Reciclomancia** | Gana permanentemente `+1` descarte adicional por ronda | **Core** |
| 9 | `v_seed_money`<br>Seed Money / **Capital Semilla** | Aumenta el límite de interés ganado en cada ronda a `$10` (con `$50`) | `v_money_tree`<br>Money Tree / **Árbol del Dinero** | Aumenta el límite de interés ganado en cada ronda a `$20` (con `$100`) | Ext |
| 10 | `v_blank`<br>Blank / **En Blanco** | *¿No hace nada?* | `v_antimatter`<br>Antimatter / **Antimateria** | `+1` ranura de Comodín permanente | Ext |
| 11 | `v_directors_cut`<br>Director's Cut / **Corte del Director** | Permite cambiar (*reroll*) la Ciega Jefe `1` vez por Ante por `$10` | `v_retcon`<br>Retcon / **Retrocontinuidad** | Permite cambiar la Ciega Jefe veces **ilimitadas** por `$10` cada vez | Ext |
| 12 | `v_paint_brush`<br>Paint Brush / **Brocha** | `+1` al tamaño de mano | `v_palette`<br>Palette / **Paleta** | `+1` adicional al tamaño de mano | Ext |
| 13 | `v_tarot_merchant`<br>Tarot Merchant / **Mercader de Tarot** | Las cartas de Tarot aparecen `2X` más a menudo en la tienda *(Baraja Zodiacal)* | `v_tarot_tycoon`<br>Tarot Tycoon / **Magnate del Tarot** | Las cartas de Tarot aparecen `4X` más a menudo en la tienda | Deck |
| 14 | `v_planet_merchant`<br>Planet Merchant / **Mercader de Planetas** | Las cartas de Planeta aparecen `2X` más a menudo en la tienda *(Baraja Zodiacal)* | `v_planet_tycoon`<br>Planet Tycoon / **Magnate de Planetas** | Las cartas de Planeta aparecen `4X` más a menudo en la tienda | Deck |
| 15 | `v_hieroglyph`<br>Hieroglyph / **Jeroglífico** | `-1` al Ante actual, `-1` mano por ronda | `v_petroglyph`<br>Petroglyph / **Petroglifo** | `-1` al Ante actual, `-1` descarte por ronda | Ext |
| 16 | `v_magic_trick`<br>Magic Trick / **Truco de Magia** | Las cartas de juego normales pueden comprarse en la tienda (`$4`) | `v_illusion`<br>Illusion / **Ilusión** | Las cartas de juego en la tienda pueden tener Mejoras, Ediciones y Sellos | Ext |

---

## 8. Boss Blinds (22 Regular + 5 Showdown = 27 Boss Blinds) & Skip Tags (18 Tags)

### 8.1 Regular Boss Blinds (Antes 1–7, and Antes 9+ except every 8th Ante)
- **No-Repeat Rule:** A Boss Blind cannot repeat within the same run until all eligible Boss Blinds have been seen.
- **Debuffed Card Rule:** A debuffed playing card contributes **`0` Chips**, triggers **no** Enhancements, Editions, Seals, or `ON_CARD_SCORED` / `ON_HELD_IN_HAND` Joker abilities, **but STILL retains its Rank and Suit for forming Poker Hands** (e.g., 5 debuffed Hearts still make a Flush and award the Flush's base Chips × Mult!).
- **Chicot Interaction:** If `j_chicot` is owned, all Boss Blind effects are disabled and `scoreMultiplier` is clamped to `2.0` (or `2.0` for `The Needle`? No: in Balatro `Chicot` disables `The Needle`'s 1-hand limit AND keeps its `1.0x` target, while lowering `The Wall` `4x -> 2x` and `Violet Vessel` `6x -> 2x`!).

| # | Canonical ID | English Name | Nombre UI (ES) | Min Ante | Mult (`×V`) | Reward | Theme Hex | Descripción UI (ES) | Exact Mechanical Rule |
| :-: | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| 1 | `bl_hook` | The Hook | El Gancho | `1` | `2.0×` | `$5` | `#a84024` | Descarta `2` cartas aleatorias de tu mano por cada mano jugada | Immediately upon committing a played hand, discards `2` random unplayed cards from remaining hand (triggers `Purple Seal` & `Castle`/`Yorick`/`Ramen`, does NOT trigger `Green Joker`). |
| 2 | `bl_club` | The Club | El Garrote | `1` | `2.0×` | `$5` | `#b9cb92` | Todas las cartas de `♣` Tréboles están debilitadas | Debuffs all `Clubs` (and `Wild` cards; and `Spades` if `Smeared Joker` is owned). |
| 3 | `bl_goad` | The Goad | El Aguijón | `1` | `2.0×` | `$5` | `#b95c96` | Todas las cartas de `♠` Picas están debilitadas | Debuffs all `Spades` (and `Wild` cards; and `Clubs` if `Smeared Joker` is owned). |
| 4 | `bl_window` | The Window | La Ventana | `1` | `2.0×` | `$5` | `#a9a295` | Todas las cartas de `♦` Diamantes están debilitadas | Debuffs all `Diamonds` (and `Wild` cards; and `Hearts` if `Smeared Joker` is owned). |
| 5 | `bl_head` | The Head | La Cabeza | `1` | `2.0×` | `$5` | `#ac9db4` | Todas las cartas de `♥` Corazones están debilitadas | Debuffs all `Hearts` (and `Wild` cards; and `Diamonds` if `Smeared Joker` is owned). |
| 6 | `bl_manacle` | The Manacle | El Grillete | `1` | `2.0×` | `$5` | `#575757` | `-1` al tamaño de mano durante esta ronda | Temporarily applies `roundHandSizeDelta: -1` for the duration of the Boss Blind. |
| 7 | `bl_pillar` | The Pillar | El Pilar | `1` | `2.0×` | `$5` | `#7e6752` | Las cartas jugadas anteriormente en este Ante están debilitadas | Tracks `cardsPlayedThisAnte` (by unique card `uid` across Small & Big Blind of current Ante); debuffs any card whose `uid` is in that set. |
| 8 | `bl_house` | The House | La Casa | `2` | `2.0×` | `$5` | `#5186a8` | La primera mano se roba boca abajo | Initial opening hand draw sets `card.faceDown = true` on all drawn cards (subsequent draws are face-up). |
| 9 | `bl_wall` | The Wall | El Muro | `2` | `4.0×` | `$5` | `#8a59a5` | Ciega extra grande (`4X` puntuación base) | Target score is `4.0 × getBlindBaseAmount(ante)`. |
| 10 | `bl_wheel` | The Wheel | La Rueda | `2` | `2.0×` | `$5` | `#50bf7c` | `1 de 7` cartas se roban boca abajo | Every card drawn during the round independently rolls `1/7` (`probNumerator: 1, probDenominator: 7`, doubled to `2/7` by `Oops! All 6s`) to set `card.faceDown = true`. |
| 11 | `bl_arm` | The Arm | El Brazo | `2` | `2.0×` | `$5` | `#6865f3` | Disminuye el nivel de la mano de póker jugada en `1` | Before scoring the played hand, if `handLevels[handType] > 1`, decrements `handLevels[handType] -= 1` permanently! |
| 12 | `bl_fish` | The Fish | El Pez | `2` | `2.0×` | `$5` | `#3e85bd` | Las cartas robadas tras jugar una mano se roban boca abajo | Replacement cards drawn after **playing a hand** have `faceDown = true`; cards drawn after **discarding** are drawn face-up! |
| 13 | `bl_psychic` | The Psychic | El Psíquico | `2` | `2.0×` | `$5` | `#efc03c` | Debes jugar `5` cartas (manos de menos de 5 no puntúan) | If `playedCards.length < 5`, the hand is **not allowed to score** (`0` points, consumes 1 hand, displays "¡Debes jugar 5 cartas!"). |
| 14 | `bl_water` | The Water | El Agua | `2` | `2.0×` | `$5` | `#c6e0eb` | Comienza la ronda con `0` descartes | Sets `discardsRemaining = 0` at start of Boss Blind. |
| 15 | `bl_mouth` | The Mouth | La Boca | `2` | `2.0×` | `$5` | `#ae718e` | Solo se puede jugar `1` tipo de mano de póker en esta ronda | Locks `lockedHandType = firstHandTypePlayed`; any subsequent hand evaluating to a different `PokerHandId` fails to score (`0` points, consumes 1 hand). |
| 16 | `bl_needle` | The Needle | La Aguja | `2` | `1.0×` | `$5` | `#5c6e31` | Juega solo `1` mano (`1X` puntuación base) | Target score is `1.0 × Base`; sets `handsRemaining = 1` at blind start (`Burglar` adds `+3` on top -> `4` hands!). |
| 17 | `bl_flint` | The Flint | El Pedernal | `2` | `2.0×` | `$5` | `#e56a2f` | Las Fichas base y el Multi base se reducen a la mitad | Before card scoring begins, `chips = Math.max(1, Math.round(baseHandChips / 2))` and `mult = Math.max(1, Math.round(baseHandMult / 2))` (or `Math.floor(x / 2 + 0.5)`). |
| 18 | `bl_tooth` | The Tooth | El Diente | `3` | `2.0×` | `$5` | `#b52d2d` | Pierde `$1` por cada carta jugada | Deducts `-$1` per card in `playedCards` when hand is played (can drive `money` into negative debt!). |
| 19 | `bl_eye` | The Eye | El Ojo | `3` | `2.0×` | `$5` | `#4b71e4` | No se pueden repetir tipos de mano de póker en esta ronda | Tracks `roundHandTypesPlayed`; if `currentHandType` was already played this round, hand fails to score (`0` points, consumes 1 hand). |
| 20 | `bl_plant` | The Plant | La Planta | `4` | `2.0×` | `$5` | `#709284` | Todas las cartas de figura están debilitadas | Debuffs every playing card where `isFaceCard(card) === true` (debuffs entire deck if `Pareidolia` is owned!). |
| 21 | `bl_serpent` | The Serpent | La Serpiente | `5` | `2.0×` | `$5` | `#439a4f` | Después de jugar o descartar, siempre robas `3` cartas | Overrides normal draw-to-hand-size refill after any Play or Discard action to draw strictly `Math.min(3, drawPile.length)` cards (can exceed normal max `handSize`!). |
| 22 | `bl_ox` | The Ox | El Buey | `6` | `2.0×` | `$5` | `#b95b08` | Jugar tu mano de póker más jugada deja tu dinero en `$0` | Captures `mostPlayedHandType` at Blind start; playing that hand type sets `money = 0` immediately before scoring. |

### 8.2 Showdown Final Boss Blinds (Ante 8, 16, 24...)
On Ante `8` (and every multiple of `8` in Endless Mode), the Boss Blind is drawn exclusively from these **5 Finisher Boss Blinds** (`Reward: $8`):

| # | Canonical ID | English Name | Nombre UI (ES) | Mult (`×V`) | Reward | Theme Hex | Descripción UI (ES) | Exact Mechanical Rule |
| :-: | :--- | :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| 23 | `bl_amber_acorn` | Amber Acorn | Bellota Ámbar | `2.0×` | `$8` | `#fda200` | Voltea y baraja todas las cartas de Comodín | At Blind start, sets `joker.faceDown = true` on all owned Jokers and Fisher-Yates shuffles their left-to-right order (player can still drag-reorder them while face-down!). Unflips at round end. |
| 24 | `bl_verdant_leaf` | Verdant Leaf | Hoja Verdosa | `2.0×` | `$8` | `#56a786` | Todas las cartas están debilitadas hasta que se venda `1` Comodín | Sets `allCardsDebuffed = true` at Blind start; the instant the player sells any `1` Joker during the round, clears `allCardsDebuffed = false` permanently for the round. |
| 25 | `bl_violet_vessel` | Violet Vessel | Vasija Violeta | `6.0×` | `$8` | `#8a71e1` | Ciega enormemente grande (`6X` puntuación base) | Target score is `6.0 × getBlindBaseAmount(ante)` (`300,000` on White Stake Ante 8; `600,000` on Green; `1,200,000` on Gold/Purple). |
| 26 | `bl_crimson_heart` | Crimson Heart | Corazón Carmesí | `2.0×` | `$8` | `#ac3232` | `1` Comodín aleatorio queda desactivado en cada mano | At Blind start and after each hand played, picks `1` random owned Joker (preferring a different one than the previous hand if `>= 2` Jokers exist) and sets `joker.debuffed = true` for that hand. |
| 27 | `bl_cerulean_bell` | Cerulean Bell | Campana Cerúlea | `2.0×` | `$8` | `#009cfd` | Fuerza a que `1` carta esté siempre seleccionada | On initial deal and after every Play/Discard refill (or if the forced card is destroyed by Tarot/Spectral), randomly marks `1` card in hand as `forcedSelected: true` (cannot be deselected by player). |

### 8.3 Skip Tags (18 Authentic Tags — Core 16 + 2 Bonus)

When skipping a Small or Big Blind, the player forfeits playing that Blind (and its shop visit), increments `runStats.blindsSkipped += 1` (for `Throwback` & `Speed Tag`), and triggers the Blind's assigned Skip Tag. If the player holds `N` queued `Double Tags` (`tag_double`) and collects any non-Double Tag, that Tag's effect resolves `1 + N` times and consumes the queued `Double Tags`!

| # | Canonical ID | English Name | Nombre UI (ES) | Min Ante | Timing | Descripción UI (ES) | Exact Mechanical Resolution |
| :-: | :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | `tag_uncommon` | Uncommon Tag | Etiqueta Poco Común | `1` | `NEXT_SHOP` | La próxima tienda tiene un Comodín **Poco Común** gratis | Forces 1 shop slot in next shop to be an `uncommon` Joker with `cost = $0`. |
| 2 | `tag_rare` | Rare Tag | Etiqueta Rara | `1` | `NEXT_SHOP` | La próxima tienda tiene un Comodín **Raro** gratis | Forces 1 shop slot in next shop to be a `rare` Joker with `cost = $0`. |
| 3 | `tag_negative` | Negative Tag | Etiqueta Negativa | `2` | `NEXT_SHOP_JOKER` | El próximo Comodín de edición base en la tienda es gratis y se vuelve **Negativo** | Next base-edition shop Joker becomes `edition = 'negative'` (`+1` Joker slot) and `cost = $0`. |
| 4 | `tag_foil` | Foil Tag | Etiqueta Laminada | `1` | `NEXT_SHOP_JOKER` | El próximo Comodín de edición base en la tienda es gratis y se vuelve **Laminado** | Next base-edition shop Joker becomes `edition = 'foil'` (`+50` Chips) and `cost = $0`. |
| 5 | `tag_holo` | Holographic Tag | Etiqueta Holográfica | `1` | `NEXT_SHOP_JOKER` | El próximo Comodín de edición base en la tienda es gratis y se vuelve **Holográfico** | Next base-edition shop Joker becomes `edition = 'holo'` (`+10` Mult) and `cost = $0`. |
| 6 | `tag_polychrome` | Polychrome Tag | Etiqueta Policroma | `1` | `NEXT_SHOP_JOKER` | El próximo Comodín de edición base en la tienda es gratis y se vuelve **Policromo** | Next base-edition shop Joker becomes `edition = 'polychrome'` (`X1.5` Mult) and `cost = $0`. |
| 7 | `tag_investment` | Investment Tag | Etiqueta de Inversión | `1` | `AFTER_BOSS_BLIND` | Después de derrotar a la Ciega Jefe, gana `$25` | Queues `+$25` payout upon defeating the current Ante's Boss Blind. |
| 8 | `tag_voucher` | Voucher Tag | Etiqueta de Vale | `1` | `NEXT_SHOP` | Añade `1` Vale adicional a la próxima tienda | Spawns `+1` extra purchasable Voucher in the next shop (`$10` base price). |
| 9 | `tag_boss` | Boss Tag | Etiqueta de Jefe | `1` | `IMMEDIATE` | Cambia (*rerolls*) la Ciega Jefe actual | Immediately rerolls the current Ante's upcoming Boss Blind to a different unseen Boss Blind. |
| 10 | `tag_standard` | Standard Tag | Etiqueta Estándar | `2` | `IMMEDIATE` | Abre gratis un **Paquete Mega Estándar** | Immediately opens a free `pack_standard_mega` (choose 2 of 5 playing cards). |
| 11 | `tag_charm` | Charm Tag | Etiqueta de Hechizo | `1` | `IMMEDIATE` | Abre gratis un **Paquete Mega Arcano** | Immediately opens a free `pack_arcana_mega` (choose 2 of 5 Tarot cards against 8-card hand). |
| 12 | `tag_meteor` | Meteor Tag | Etiqueta de Meteoro | `2` | `IMMEDIATE` | Abre gratis un **Paquete Mega Celestial** | Immediately opens a free `pack_celestial_mega` (choose 2 of 5 Planet cards). |
| 13 | `tag_buffoon` | Buffoon Tag | Etiqueta de Bufón | `2` | `IMMEDIATE` | Abre gratis un **Paquete Mega Bufón** | Immediately opens a free `pack_buffoon_mega` (choose 2 of 4 Jokers). |
| 14 | `tag_ethereal` | Ethereal Tag | Etiqueta Etérea | `2` | `IMMEDIATE` | Abre gratis un **Paquete Espectral** | Immediately opens a free `pack_spectral_normal` (choose 1 of 2 Spectral cards against 8-card hand). |
| 15 | `tag_coupon` | Coupon Tag | Etiqueta de Cupón | `1` | `NEXT_SHOP` | Las cartas iniciales y Paquetes Potenciadores de la próxima tienda son gratis (`$0`) | Sets initial shop card slots and initial booster packs in next shop to `cost = $0` (excludes Vouchers and post-reroll cards). |
| 16 | `tag_double` | Double Tag | Etiqueta Doble | `1` | `ON_NEXT_TAG` | Otorga una copia de la **siguiente** Etiqueta seleccionada (excluyendo Etiqueta Doble) | Stays queued in player's tag tray until any non-`tag_double` tag is earned, duplicating it (`Anaglyph Deck` grants this after every Boss Blind). |
| 17 | `tag_economy` | Economy Tag | Etiqueta Económica | `1` | `IMMEDIATE` | Duplica tu dinero actual (máximo `+$40`) | Immediately grants `money += Math.min(40, Math.max(0, money))`. |
| 18 | `tag_juggle` | Juggle Tag | Etiqueta de Malabares | `1` | `NEXT_ROUND` | `+3` al tamaño de mano en la próxima ronda | Applies temporary `roundHandSizeDelta += 3` for the very next Blind played (stacks if doubled!). |

---

## 9. Catalog Counts & Phase 2 (`src/data/*`) Module Blueprint

| Domain | Count | Target Phase 2 File | Exported Identifier Convention |
| :--- | :---: | :--- | :--- |
| **Card Modifiers & Packs** | `8` Enhancements, `5` Editions, `4` Seals, `15` Pack Variants | `src/data/modifiers.ts` | `ENHANCEMENTS`, `EDITIONS`, `SEALS`, `BOOSTER_PACKS` |
| **Playable Decks** | **15** Authentic Decks | `src/data/decks.ts` | `DECKS` (`deck_red` .. `deck_erratic`) |
| **Stakes (Difficulties)** | **5** Cumulative Playable Stakes + Ante 1–8/Endless tables | `src/data/stakes.ts` | `STAKES` (`stake_white` .. `stake_gold`), `ANTE_BASE_CHIPS` |
| **Authentic Jokers** | **100** Jokers (`49` Common, `32` Uncommon, `14` Rare, `5` Legendary) | `src/data/jokers.ts` | `JOKERS` (`j_joker` .. `j_perkeo`), `JOKERS_BY_ID` |
| **Tarot Cards** | **22** Major Arcana (`0` .. `XXI`) | `src/data/tarots.ts` | `TAROTS` (`c_fool` .. `c_world`) |
| **Planet Cards** | **12** Planets (`9` Standard + `3` Secret) | `src/data/planets.ts` | `PLANETS` (`c_pluto` .. `c_eris`), `POKER_HAND_BASE_STATS` |
| **Spectral Cards** | **18** Spectrals (`16` Standard + `2` Ultra-Rare 0.3%) | `src/data/spectrals.ts` | `SPECTRALS` (`c_familiar` .. `c_black_hole`) |
| **Vouchers** | **32** Vouchers (`16` Base + `16` Tier-2 Upgrades; Core 16 tagged) | `src/data/vouchers.ts` | `VOUCHERS` (`v_overstock` .. `v_illusion`) |
| **Boss Blinds & Skip Tags** | **27** Boss Blinds (`22` Regular + `5` Showdown) & **18** Skip Tags | `src/data/blindsAndTags.ts` | `BOSS_BLINDS` (`bl_hook` .. `bl_cerulean_bell`), `SKIP_TAGS` (`tag_uncommon` .. `tag_juggle`) |
