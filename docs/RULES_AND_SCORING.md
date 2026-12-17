# BALATRO — Reglas Auténticas y Motor de Puntuación (`RULES_AND_SCORING.md`)

Este documento es la especificación técnica y matemática oficial para el motor (`src/engine/*`) y la interfaz (`src/components/*`) de **BALATRO — Edición Local** (interfaz por defecto en español, mecánicas 100% fieles a Balatro v1.0.1f).

---

## 1. Bucle Principal de Partida (Core Run Loop)

1. **Configuración de Partida (`MENU` → `BLIND_SELECT`)**:
   - Selección de **Baraja (`DeckId`)** y **Pozo / Dificultad (`StakeId`)**, más semilla opcional (`seed`).
   - Estado inicial base (antes de modificadores de Baraja/Pozo):
     - **Apuesta Inicial (`ante`)**: `1` (Victoria al superar la Ciega Jefe de la **Apuesta 8**; opción de continuar en **Modo Infinito / Endless Mode** en Apuestas `9+`).
     - **Dinero (`money`)**: `$4` (`+$10` en Baraja Amarilla = `$14`).
     - **Manos por ronda (`handsPerRound`)**: `4`
     - **Descartes por ronda (`discardsPerRound`)**: `3`
     - **Tamaño de mano (`handSize`)**: `8`
     - **Máximo de cartas jugadas o descartadas por acción**: `5` (mínimo `1`).
     - **Ranuras de Comodín (`jokerSlots`)**: `5` (`+1` por cada comodín con edición **Negativa**).
     - **Ranuras de Consumibles (`consumableSlots`)**: `2` (`+1` con vale *Bola de Cristal / Crystal Ball*, `-1` en Baraja Nebulosa).
     - **Baraja estándar**: 52 cartas (4 palos × 13 rangos: `2..10, J, Q, K, A`), modificada según la Baraja elegida (p. ej. Abandonada = 40 cartas sin figuras; Ajedrezada = 26 Picas + 26 Corazones; Errática = 52 cartas con palo y rango aleatorios).

2. **Estructura de cada Apuesta (`Ante`)**:
   Cada Apuesta consta de **3 Ciegas** en orden fijo:
   - **Ciega Pequeña (`SMALL`)**: Multiplicador `1.0x`, recompensa base `$3` (`$0` en Pozo Rojo o superior). **Se puede saltar (`Skip`)** a cambio de una **Etiqueta (`SkipTag`)**.
   - **Ciega Grande (`BIG`)**: Multiplicador `1.5x`, recompensa base `$4`. **Se puede saltar (`Skip`)** a cambio de una **Etiqueta (`SkipTag`)**.
   - **Ciega Jefe (`BOSS`)**: Multiplicador `2.0x` estándar (excepciones abajo), recompensa base `$5` (`$8` en Jefes Finales / Showdown de Apuesta 8). **No se puede saltar** e impone una regla/penalización activa.
   - Al derrotar a la Ciega Jefe:
     - Si `ante === 8` y aún no se había ganado la partida: se alcanza el estado **`VICTORY`**, permitiendo elegir **"Modo Infinito" (`ENDLESS`)** o **"Nueva Partida / Menú"**.
     - Se incrementa `ante += 1`, se regenera el **Vale (`Voucher`)** de la tienda para la nueva Apuesta y se sortean nuevas Etiquetas de salto y nueva Ciega Jefe.

3. **Fase de Juego de la Ciega (`PLAYING` ↔ `SCORING`)**:
   - Se baraja el mazo completo al iniciar la ronda y se roban cartas hasta alcanzar `handSize` (modificado por Juggler, Troubadour, The Manacle, Serpent, etc.).
   - El jugador selecciona entre `1` y `5` cartas para **Jugar Mano (`PLAY_HAND`, consume 1 mano)** o **Descartar (`DISCARD`, consume 1 descarte y roba la misma cantidad de cartas)**.
   - El jugador puede **reordenar libremente**:
     - Las cartas en su mano (y las cartas seleccionadas, de izquierda a derecha: crucial para *Hanging Chad*, *Photograph*, *Raised Fist*, *Shoot the Moon*, *Baron*, etc.).
     - Sus **Comodines (`Jokers`)** de izquierda a derecha (crucial para sumar `+Mult` antes de `XMult`, y para *Blueprint* / *Brainstorm*).
   - **Condición de victoria de la ronda**: `roundScore >= targetChips` en cualquier momento tras resolver una mano → pasa inmediatamente a `CASH_OUT` (no se pierden las manos restantes; otorgan `$1` cada una).
   - **Condición de derrota (`GAME_OVER`)**: Si tras resolver una mano `roundScore < targetChips` y `handsRemaining === 0` (salvo que *Mr. Bones* esté activo y `roundScore >= 0.25 * targetChips`, en cuyo caso salva la ronda y se autodestruye).

---

## 2. Escalado Exacto de Fichas por Apuesta (`getBlindAmount`)

Los requisitos base de fichas provienen directamente de `get_blind_amount(ante)` en Balatro `1.0.1f`, según el nivel de escalado del Pozo (`stakeScalingLevel`: `1`, `2` o `3`):

### Tabla Base de Fichas (Apuestas 1 a 8)

| Apuesta (`Ante`) | Nivel 1 (Pozo Blanco / Rojo) | Nivel 2 (Pozo Verde / Negro / Azul) | Nivel 3 (Pozo Morado / Naranja / Oro) |
| :---: | :---: | :---: | :---: |
| **1** | `300` | `300` | `300` |
| **2** | `800` | `900` | `1,000` |
| **3** | `2,000` | `2,600` | `3,200` |
| **4** | `5,000` | `8,000` | `9,000` |
| **5** | `11,000` | `20,000` | `25,000` |
| **6** | `20,000` | `36,000` | `60,000` |
| **7** | `35,000` | `60,000` | `110,000` |
| **8** | `50,000` | `100,000` | `200,000` |

### Fórmula Exacta para Modo Infinito (`Ante > 8`)

Para cualquier `ante > 8`, partiendo de `a = baseAmounts[8]` (es decir, `50000`, `100000` o `200000`):

```ts
const k = 0.75;
const a = baseAmounts[8];
const b = 1.6;
const c = ante - 8;
const d = 1 + 0.2 * c;
const raw = Math.floor(a * Math.pow(b + Math.pow(k * c, d), c));
// Redondeo a 2 cifras significativas hacia abajo (idéntico al Lua original):
const sigStep = Math.pow(10, Math.floor(Math.log10(raw) - 1));
const baseBlindChips = raw - (raw % sigStep);
```

*(Valores resultantes en Nivel 1: Apuesta 9 = `110,000`, Apuesta 10 = `560,000`, Apuesta 11 = `7,200,000`, Apuesta 12 = `300,000,000`, escalando exponencialmente en notación científica `e` para cifras `>= 1e11`).*

### Multiplicadores de Ciega y Baraja de Plasma

```ts
const deckFactor = deckId === 'plasma' ? 2 : 1;
const targetChips = Math.floor(baseBlindChips * blindMultiplier * deckFactor);
```

| Tipo de Ciega | Multiplicador (`blindMultiplier`) | Notas |
| :--- | :---: | :--- |
| **Ciega Pequeña (`SMALL`)** | `1.0x` | Saltable por Etiqueta |
| **Ciega Grande (`BIG`)** | `1.5x` | Saltable por Etiqueta |
| **Ciega Jefe Estándar (`BOSS`)** | `2.0x` | La mayoría de Jefes |
| **La Aguja (`the_needle`)** | `1.0x` | Solo puedes jugar **1 mano** en la ronda |
| **El Muro (`the_wall`)** | `4.0x` | Ciega extra grande |
| **Vasija Violeta (`violet_vessel`)** | `6.0x` | Jefe Final (Apuesta 8+) |

---

## 3. Las 12 Manos de Póker y Escalado de Planetas

Todas las manos empiezan en **Nivel 1**. Las **3 manos secretas** (`FIVE_OF_A_KIND`, `FLUSH_HOUSE`, `FLUSH_FIVE`) están ocultas en la tabla de manos y sus Planetas (`Planet X`, `Ceres`, `Eris`) **solo entran en la piscina de tienda/sobres celestiales una vez que el jugador ha jugado esa mano al menos una vez en la partida actual**.

Fórmula para cualquier mano en nivel $L \ge 1$:
$$\text{Chips}(L) = \text{baseChips} + (L - 1) \times \text{levelUpChips}$$
$$\text{Mult}(L) = \text{baseMult} + (L - 1) \times \text{levelUpMult}$$
*(Nota: "El Brazo / The Arm" reduce el nivel de la mano jugada en `-1`, pero **nunca por debajo de Nivel 1**).*

| Prioridad | ID (`PokerHandId`) | Nombre (ES) | Planeta | Nivel 1 (Chips × Mult) | Subida por Nivel (+Chips / +Mult) | Cartas que Puntúan (`scoringCards`) |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| **1** | `FLUSH_FIVE` | Quintilla de Color *(Secreta)* | **Eris** | `160 × 16` | `+50 / +3` | Las 5 cartas del mismo rango y palo |
| **2** | `FLUSH_HOUSE` | Full de Color *(Secreta)* | **Ceres** | `140 × 14` | `+40 / +4` | Las 5 cartas (trío + pareja del mismo palo) |
| **3** | `FIVE_OF_A_KIND` | Quintilla *(Secreta)* | **Planet X** | `120 × 12` | `+35 / +3` | Las 5 cartas del mismo rango |
| **4** | `STRAIGHT_FLUSH` | Escalera de Color | **Neptuno** | `100 × 8` | `+40 / +4` | Las cartas que forman la escalera de color (5, o 4 con *Four Fingers* + unión) |
| **5** | `FOUR_OF_A_KIND` | Póker | **Marte** | `60 × 7` | `+30 / +3` | Las 4 cartas del mismo rango |
| **6** | `FULL_HOUSE` | Full | **Tierra** | `40 × 4` | `+25 / +2` | Las 5 cartas (3 de un rango + 2 de otro) |
| **7** | `FLUSH` | Color | **Júpiter** | `35 × 4` | `+15 / +2` | Las cartas del palo del color (5, o 4 con *Four Fingers*) |
| **8** | `STRAIGHT` | Escalera | **Saturno** | `30 × 4` | `+30 / +3` | Las cartas que componen la escalera (5, o 4 con *Four Fingers*) |
| **9** | `THREE_OF_A_KIND` | Trío | **Venus** | `30 × 3` | `+20 / +2` | Las 3 cartas del mismo rango |
| **10** | `TWO_PAIR` | Doble Pareja | **Urano** | `20 × 2` | `+20 / +1` | Las 4 cartas (ambas parejas) |
| **11** | `PAIR` | Pareja | **Mercurio** | `10 × 2` | `+15 / +1` | Las 2 cartas del mismo rango |
| **12** | `HIGH_CARD` | Carta Más Alta | **Plutón** | `5 × 1` | `+10 / +1` | La única carta de mayor rango jugada |

### Reglas Especiales de Identificación de Mano y Comodines que Alteran Reglas

1. **Prioridad de evaluación**: Siempre se evalúa de mayor a menor prioridad (`FLUSH_FIVE` → `HIGH_CARD`).
2. **Manos contenidas (`containedHands`)**:
   - Muchos Comodines preguntan si la mano **"contiene"** un tipo (p. ej. *Jolly Joker* "si contiene Pareja", *The Duo* "si contiene Pareja", *Spare Trousers* "si contiene Doble Pareja", *The Trio* "si contiene Trío").
   - Regla exacta de contención:
     - `PAIR` está contenida en: `PAIR`, `TWO_PAIR`, `THREE_OF_A_KIND`, `FULL_HOUSE`, `FOUR_OF_A_KIND`, `FIVE_OF_A_KIND`, `FLUSH_HOUSE`, `FLUSH_FIVE`.
     - `TWO_PAIR` está contenida en: `TWO_PAIR`, `FULL_HOUSE`, `FLUSH_HOUSE` *(en Balatro oficial, un Póker `AAAA` NO contiene Doble Pareja porque requiere dos rangos distintos)*.
     - `THREE_OF_A_KIND` está contenida en: `THREE_OF_A_KIND`, `FULL_HOUSE`, `FOUR_OF_A_KIND`, `FIVE_OF_A_KIND`, `FLUSH_HOUSE`, `FLUSH_FIVE`.
     - `FOUR_OF_A_KIND` está contenida en: `FOUR_OF_A_KIND`, `FIVE_OF_A_KIND`, `FLUSH_FIVE`.
     - `STRAIGHT` está contenida en: `STRAIGHT`, `STRAIGHT_FLUSH`.
     - `FLUSH` está contenida en: `FLUSH`, `STRAIGHT_FLUSH`, `FLUSH_HOUSE`, `FLUSH_FIVE` (y cualquier otra mano cuyas cartas cumplan la condición de Color, p. ej. 4 cartas del mismo palo con *Four Fingers* jugando Póker).
3. **As en Escaleras**:
   - El As (`14`) puede actuar como bajo (`A-2-3-4-5`) o alto (`10-J-Q-K-A`), pero **no** da la vuelta (`Q-K-A-2-3` **no** es escalera).
4. **Comodines modificadores de reglas**:
   - **Cuatro Dedos (`four_fingers`)**: Todos los `FLUSH` y `STRAIGHT` pueden hacerse con **4 cartas**. Además, una `STRAIGHT_FLUSH` se logra si la mano contiene una Escalera (de ≥4 cartas) **y** contiene un Color (de ≥4 cartas), aunque no sean exactamente las mismas 4 cartas (p. ej. `5♠ 6♠ 7♠ 8♥ K♠` tiene Escalera `5-6-7-8` y Color `4x♠` → ¡es Escalera de Color y puntúan las 5!).
   - **Atajo (`shortcut`)**: Permite huecos de **1 rango** al formar Escaleras (p. ej. `2-4-6-8-10` o `A-3-4-6-8`).
   - **Comodín Borroso (`smeared_joker`)**: `Corazones` y `Diamantes` cuentan como el mismo palo rojo; `Picas` y `Tréboles` cuentan como el mismo palo negro (afecta a Colores, Comodines de palo y penalizaciones de Jefes de palo).
   - **Salpicadura (`splash`)**: **Todas las cartas jugadas** cuentan como cartas que puntúan (`scoringCards`), incluso las cartas acompañantes ("kickers") que no forman parte de la pareja/carta alta.
   - **Pareidolia (`pareidolia`)**: **Todas las cartas** se consideran cartas de **Figura** (`J, Q, K`) tanto para beneficios (*Scary Face*, *Smiley Face*, *Sock and Buskin*, *Photograph*, *Canio*) como para penalizaciones (*The Plant*, *The Mark*).
5. **Cartas especiales en la evaluación**:
   - **Carta de Piedra (`STONE`)**: **No tiene rango ni palo**. Nunca ayuda a formar parejas, escaleras ni colores, **pero SIEMPRE cuenta como carta que puntúa (`scoringCard`)** cuando se juega, sumándose a las cartas puntuables de la mano identificada.
   - **Carta Salvaje (`WILD`)**: Cuenta simultáneamente como **los 4 palos** (`♠, ♥, ♣, ♦`) si no está debilitada. (Atención: por contar como los 4 palos, es debilitada por *cualquier* Ciega Jefe que debilite un palo: *The Club*, *The Goad*, *The Head*, *The Window*).
   - **Cartas Debilitadas (`debuffed`)**: **Sí** conservan su rango y palo base para formar la mano de póker (p. ej. un Rey debilitado sigue completando una Pareja de Reyes o una Escalera), pero durante la Fase 3 de puntuación **no aportan sus fichas base, ni mejoras, ni ediciones, ni sellos, ni activan Comodines por carta puntuada** (y si está en mano durante Fase 4, no activa Acero, Oro, Sello Azul ni Baron/Shoot the Moon).

---

## 4. Valores Base de las Cartas de Juego

- **Números (`2` a `10`)**: Aportan su valor nominal en fichas (`2` → `+2`, ..., `10` → `+10`).
- **Figuras (`J`, `Q`, `K`)**: Aportan **`+10` fichas** cada una. Consideradas cartas de figura (`isFaceCard = true`).
- **As (`A`, valor interno de rango `14`)**: Aporta **`+11` fichas**. No es figura (salvo con *Pareidolia*).
- **Fichas extra permanentes (`bonusChips`)**: Acumuladas por efectos como *Hiker / Excursionista* (`+5` fichas permanentes a cada carta puntuada). Se suman directamente a las fichas base de la carta cuando puntúa.

---

## 5. Orden Exacto de Puntuación en 6 Fases (Pipeline Animado)

Este orden es **sagrado** en Balatro: sumar `+Mult` ocurre **antes** de multiplicar `×Mult` según la posición de cartas y comodines de izquierda a derecha. El motor debe emitir una lista ordenada de **`ScoreEvent`** para que la interfaz anime cada golpe en sincronía con `soundEngine`.

### Fase 1: Identificación de Mano, Base y Modificadores de Ciega Jefe
1. Se evalúan las cartas jugadas → se obtiene `PokerHandId`, `scoringCards` (ordenadas de **izquierda a derecha** según fueron jugadas) y `unscoredPlayedCards`.
2. Se incrementa el contador `handsPlayedCount[handId] += 1` de la partida (y se desbloquea el Planeta secreto si es una mano secreta).
3. Se verifican **anulaciones de Ciega Jefe** (si *Chicot* **no** está activo):
   - **El Psíquico (`the_psychic`)**: Si se jugaron `< 5` cartas → **la mano no puntúa (`0` puntos)**, aunque consume 1 mano.
   - **El Ojo (`the_eye`)**: Si `handId` ya fue jugada antes en esta misma ronda → **la mano no puntúa (`0` puntos)**.
   - **La Boca (`the_mouth`)**: Si ya se jugó una mano en esta ronda y `handId !== lockedHandId` → **la mano no puntúa (`0` puntos)**.
   - **El Diente (`the_tooth`)**: Pierdes `$1` por cada carta jugada al pulsar Jugar.
   - **El Gancho (`the_hook`)**: Descarta `2` cartas aleatorias de las que quedaron en mano al pulsar Jugar (activa efectos de descarte como Sello Morado).
   - **El Buey (`the_ox`)**: Si `handId` es la mano más jugada de la partida → pone el dinero actual a `$0`.
   - **El Brazo (`the_arm`)**: Si `level > 1`, reduce permanentemente el nivel de `handId` en `1` antes de leer sus fichas/multi base.
4. Se leen `chips` y `mult` iniciales del nivel actual de `handId`.
5. **El Pedernal (`the_flint`)**: Divide a la mitad las fichas base y el multi base de la mano:
   - `chips = Math.max(1, Math.round(chips * 0.5))` *(en Balatro Lua: mitad redondeada al medio superior / entero, mínimo 0 o 1; usamos `Math.floor(chips / 2 + 0.5)`)* y `mult = Math.max(1, Math.floor(mult / 2 + 0.5))`.

### Fase 2: Disparadores "Al Jugar Mano" (`on_play`) y Escalado Pre-Puntuación
De **izquierda a derecha** entre los Comodines activos:
- *Space Joker* (1 de 4 de subir nivel de `handId`, actualizando `chips` y `mult` actuales).
- Escaladores por mano jugada antes de puntuar cartas:
  - *Green Joker* (`+1 Mult` al jugar mano),
  - *Ride the Bus* (`+1 Mult` si ninguna carta que puntúa es figura; si hay una figura que puntúa, se **reinicia a `0`**),
  - *Runner* (`+15 Chips` si contiene Escalera),
  - *Square Joker* (`+4 Chips` si se jugaron **exactamente 4 cartas**, aunque no todas puntúen),
  - *Spare Trousers* (`+2 Mult` si contiene Doble Pareja),
  - *Vampire* (absorbe la Mejora de cada carta puntuada no-base y gana `+0.1 XMult` por mejora eliminada),
  - *DNA* (si es la **primera mano de la ronda** y se jugó **exactamente 1 carta**, crea una copia exacta en la mano).

### Fase 3: Cartas Jugadas que Puntúan (`scoringCards`, de Izquierda a Derecha)
Para cada `card` en `scoringCards` (de izquierda a derecha):
1. Si `card.debuffed === true`: emite evento `card_debuffed` y pasa a la siguiente carta (0 efectos).
2. Calcular **número total de activaciones** (`1 + retriggers`):
   - Base: `1` activación.
   - **Sello Rojo (`RED`)** en la carta: `+1` retrigger.
   - Comodines de retrigger (de izquierda a derecha, incluyendo copias de *Blueprint* / *Brainstorm*):
     - *Hanging Chad*: `+2` retriggers si es la **primera** carta que puntúa.
     - *Sock and Buskin*: `+1` retrigger si la carta es de **figura** (`J, Q, K` o *Pareidolia*).
     - *Hack*: `+1` retrigger si el rango de la carta es `2, 3, 4` o `5`.
     - *Dusk*: `+1` retrigger si es la **última mano de la ronda** (`handsRemaining === 0` tras restar la mano jugada).
     - *Seltzer*: `+1` retrigger a todas las cartas jugadas (dura 10 manos).
3. Por cada activación (ejecutada secuencialmente antes de pasar a la siguiente carta):
   - **3a. Fichas de la carta**:
     - Si `enhancement === 'STONE'`: `+50 Chips` (+ `card.bonusChips`).
     - Si no: `+rankBaseChips + card.bonusChips`.
   - **3b. Mejora de la carta (`Enhancement`)**:
     - `BONUS`: `+30 Chips`
     - `MULT`: `+4 Mult`
     - `GLASS`: `×2 Mult` (se marca para chequeo de rotura `1 de 4` al terminar la mano; *Oops! All 6s* duplica numeradores `1/4 → 2/4`).
     - `LUCKY`: Dos tiradas independientes: `1 de 5` → `+20 Mult`; `1 de 15` → `+$20` inmediato (si acierta cualquiera, *Lucky Cat* escala `+0.25 XMult`).
   - **3c. Sello de Oro (`GOLD`)**: `+$3` inmediato.
   - **3d. Edición de la carta (`CardEdition`)**:
     - `FOIL` (Laminada): `+50 Chips`
     - `HOLO` (Holográfica): `+10 Mult`
     - `POLYCHROME` (Policroma): `×1.5 Mult`
   - **3e. Comodines "Por Carta Puntuada" (`on_card_scored`), de izquierda a derecha**:
     - *Greedy / Lusty / Wrathful / Gluttonous Joker* (`+3 Mult` por palo `♦ / ♥ / ♠ / ♣`).
     - *Fibonacci* (`+8 Mult` si es `A, 2, 3, 5, 8`).
     - *Even Steven* (`+4 Mult` si es par `2, 4, 6, 8, 10`).
     - *Odd Todd* (`+31 Chips` si es impar `A, 3, 5, 7, 9`).
     - *Scholar* (`+20 Chips` y `+4 Mult` si es `A`).
     - *Walkie Talkie* (`+10 Chips` y `+4 Mult` si es `10` o `4`).
     - *Scary Face* (`+30 Chips` si es figura).
     - *Smiley Face* (`+5 Mult` si es figura).
     - *Photograph* (`×2 Mult` en la **primera** carta de figura que puntúa; ¡se re-activa si esa primera figura tiene retriggers!).
     - *Ancient Joker* (`×1.5 Mult` si coincide con el palo activo de la ronda).
     - *Bloodstone* (`1 de 2` de `×1.5 Mult` si es `♥`).
     - *Rough Gem* (`+$1` si es `♦`), *Onyx Agate* (`+7 Mult` si es `♣`), *Arrowhead* (`+50 Chips` si es `♠`).
     - *Triboulet* (`×2 Mult` si es `K` o `Q`).
     - *Wee Joker* (`+8 Chips` permanentes al comodín si es un `2`).
     - *Hiker* (`+5 bonusChips` permanentes a la propia carta).

### Fase 4: Cartas Retenidas en Mano (`heldCards`, de Izquierda a Derecha)
Para cada `card` que **permanece en la mano** (no fue jugada), de izquierda a derecha:
1. Si `card.debuffed === true`: se omite.
2. Calcular activaciones (`1 + retriggers`):
   - Base: `1`.
   - **Sello Rojo (`RED`)** en esa carta en mano: `+1` retrigger.
   - Comodín **Mimo (`mime`)** (y copias *Blueprint* / *Brainstorm*): `+1` retrigger por cada *Mime*.
3. Por cada activación (solo si la carta tiene algún efecto en mano):
   - **4a. Carta de Acero (`STEEL`)**: `×1.5 Mult`.
   - **4b. Comodines "En Mano" (`on_card_held`), de izquierda a derecha**:
     - *Raised Fist* (Puño en Alto): Suma **`2 × rankBaseChips` como `+Mult`** únicamente en la carta de **menor rango** en mano (si hay empate de rango mínimo, la más a la derecha o primera encontrada no-Piedra; el As cuenta como alto `11` → `+22 Mult`).
     - *Shoot the Moon*: `+13 Mult` por cada Reina (`Q`) en mano.
     - *Baron*: `×1.5 Mult` por cada Rey (`K`) en mano.

### Fase 5: Comodines Independientes (`independent`, de Izquierda a Derecha)
Para cada Comodín `joker` en `jokers` de **izquierda a derecha**:
1. **Edición del propio Comodín y Efecto del Comodín**:
   En Balatro oficial, en cada ranura de Comodín:
   - Si tiene edición **`FOIL` (`+50 Chips`)** o **`HOLO` (`+10 Mult`)**, se aplica en la posición del Comodín (antes de `POLYCHROME`).
   - Se ejecuta el efecto principal del Comodín (si es de tipo independiente: `+Chips`, `+Mult`, o `×Mult`, incluyendo *Blueprint* que copia al Comodín inmediatamente a su **derecha** y *Brainstorm* que copia al Comodín del **extremo izquierdo**, resolviendo cadenas de copia hasta profundidad máxima 5 sin bucles infinitos; nota: *Blueprint/Brainstorm* copian el efecto del Comodín objetivo, **no** su edición).
   - Si el Comodín es de rareza **Inusual (`UNCOMMON`)** y *Baseball Card* está presente, *Baseball Card* otorga `×1.5 Mult` por cada Comodín Inusual en su turno/al pasar por ese Comodín.
   - Si el Comodín tiene edición **`POLYCHROME`**: aplica **`×1.5 Mult`** justo después del efecto del propio Comodín.

### Fase 6: Cálculo Final de la Mano, Baraja de Plasma y Post-Mano
1. **Baraja de Plasma (`plasma`)**:
   Si `deckId === 'plasma'`, antes de multiplicar se equilibran Fichas y Multi:
   ```ts
   const balanced = Math.floor((chips + mult) / 2);
   chips = balanced;
   mult = balanced;
   ```
2. **Puntuación de la Mano**:
   ```ts
   const handScore = Math.floor(chips * mult);
   roundScore += handScore;
   ```
3. **Limpieza Post-Mano**:
   - **Rotura de Cristal (`GLASS`)**: Cada carta de Cristal que puntuó tira `1 de 4` (con *Oops! All 6s*: `2 de 4`). Si se rompe, se destruye permanentemente del mazo (emite evento `glass_shatter`, activa *Glass Joker* `+0.75 XMult` y *Canio* `+1 XMult` si era figura).
   - Comodines que decaen por mano jugada: *Ice Cream* (`-5 Chips`), *Popcorn* (`-4 Mult`), *Ramen* (`-0.01 XMult` por carta descartada, no jugada), *Seltzer* (`-1` mano restante).
   - Las cartas jugadas (no rotas) van a la pila de descartes de la ronda.
   - Si `roundScore >= targetChips` → Fin de Ronda Exitoso (`winRound`).
   - Si no y `handsRemaining > 0` → Se roban cartas del mazo hasta completar `handSize` (excepción: *The Serpent* siempre roba exactamente `3` cartas tras jugar o descartar).

---

## 6. Efectos de Fin de Ronda y Descarte

### Al Descartar (`DISCARD`):
- **Sello Morado (`PURPLE`)**: Si la carta descartada (no debilitada) tiene Sello Morado y hay hueco libre en `consumables`, genera `1` carta de **Tarot** aleatoria.
- Comodines de descarte:
  - *Green Joker*: `-1 Mult` por acción de descarte (mínimo `0`).
  - *Ramen*: `-0.01 XMult` por **cada carta** descartada (se destruye si llega a `1.0x`).
  - *Castle*: `+3 Chips` por cada carta descartada del palo activo.
  - *Yorick*: Cuenta cartas descartadas (`+1 XMult` cada `23` cartas descartadas).
  - *Trading Card*: Si es el primer descarte de la ronda y tiene `1` sola carta, la destruye y da `+$3`.
  - *Burnt Joker*: Si es el primer descarte de la ronda, sube `+1` nivel la mano de póker formada por las cartas descartadas.
  - *Mail-In Rebate* / *Faceless Joker* / *Hit the Road*: otorgan su bono respectivo.

### Al Ganar la Ronda (Antes de `CASH_OUT`):
1. Cartas que quedaron **en mano** al ganar (de izquierda a derecha, con retriggers de **Sello Rojo** y **Mimo / Mime**):
   - **Carta de Oro (`GOLD` enhancement)**: `+$3` por activación.
   - **Sello Azul (`BLUE` seal)**: Genera el **Planeta** correspondiente a la **última mano de póker jugada** en la ronda (si hay hueco en consumibles).
2. Comodines de fin de ronda:
   - *Gros Michel*: `1 de 6` de destruirse al final de la ronda (si se destruye de esta forma, **desbloquea *Cavendish*** en la piscina de Comodines Comunes para el resto de la partida).
   - *Cavendish*: `1 de 1000` de destruirse al final de la ronda.
   - *Egg*: `+$3` a su `sellValue`.
   - *Gift Card*: `+$1` al `sellValue` de todos los Comodines y Consumibles actuales.
   - *Rocket*: `+$2` de pago al derrotar a una Ciega Jefe.
   - **Comodines de Alquiler (`rental`, Pozo Oro)**: Restan `$3` cada uno al final de la ronda.
   - **Comodines Perecederos (`perishable`, Pozo Naranja+)**: Reducen su contador de `5` rondas en `-1`; al llegar a `0` quedan permanentemente debilitados (`debuffed = true`).

---

## 7. Economía y Pantalla de Cobro (`CASH_OUT`)

Al superar una Ciega se desglosa el pago total:

1. **Recompensa de la Ciega (`blindReward`)**:
   - Pequeña: `$3` (`$0` en Pozo Rojo+).
   - Grande: `$4`.
   - Jefe: `$5` (`$8` en Jefes Finales de Apuesta 8).
2. **Manos Restantes (`handsRemainingBonus`)**:
   - Estándar: **`$1` por cada mano restante** (`$2` en **Baraja Verde**).
3. **Descartes Restantes (`discardsRemainingBonus`)**:
   - Estándar: `$0` (`$1` por descarte restante en **Baraja Verde**; o *Delayed Gratification* `+$2` por descarte si no se usó ningún descarte en toda la ronda).
4. **Interés (`interest`)**:
   - En **Baraja Verde**: Siempre `$0` (no genera interés).
   - En todas las demás barajas (si `money >= 5`):
     - `$1` de interés por cada `$5` completos en posesión al momento del cobro: `Math.min(maxInterestUnits, Math.floor(money / 5)) * interestPerUnit`.
     - Límite base: **`$5` de interés máximo** (con `$25+` ahorrados → `maxInterestUnits = 5`).
     - Con vale *Capital Semilla (`Seed Money`)*: límite sube a **`$10`** (`$50+` ahorrados → `maxInterestUnits = 10`).
     - Con vale *Árbol del Dinero (`Money Tree`)*: límite sube a **`$20`** (`$100+` ahorrados → `maxInterestUnits = 20`).
     - Con comodín *To the Moon*: `+$1` extra de interés por cada `$5` (`interestPerUnit = 2`).
5. **Comodines Económicos (`jokerEconomyBonus`)**:
   - *Golden Joker*: `+$4`.
   - *Cloud 9*: `+$1` por cada `9` en el mazo completo.
   - *Rocket*: `+$1` base (sube `+$2` cada vez que derrotas a una Ciega Jefe).
   - *Satellite*: `+$1` por cada tipo único de Planeta usado en la partida.

*(Límite de deuda: `money` no puede bajar de `$0` al comprar, salvo que se posea **Credit Card / Tarjeta de Crédito**, que permite endeudarse hasta **`-$20`**; efectos como *The Tooth*, *The Ox* o *Rental* sí pueden restar dinero).*

---

## 8. La Tienda, Vales y Sobres Potenciadores (`SHOP` y `PACK_OPENING`)

### Estructura de la Tienda
1. **Ranuras individuales de cartas (`cardSlots`)**:
   - Por defecto **`2` ranuras** (`3` con *Overstock*, `4` con *Overstock Plus*).
   - **Pesos de aparición** por ranura:
     - Comodines (`Joker`): peso `20` (~71.4%)
     - Tarot: peso `4` (~14.3%; sube a `9.6` con *Tarot Merchant*, `32` con *Tarot Tycoon*)
     - Planeta: peso `4` (~14.3%; sube a `9.6` con *Planet Merchant*, `32` con *Planet Tycoon*)
     - Carta de juego estándar: peso `0` (`4` con *Magic Trick*)
     - Espectral: peso `0` (`2` en **Baraja Fantasma / Ghost Deck**)
   - **Rareza de Comodines en tienda**:
     - `COMMON`: `70%`
     - `UNCOMMON`: `25%`
     - `RARE`: `5%`
     - `LEGENDARY`: `0%` en tienda normal (solo aparece mediante la carta espectral **El Alma / The Soul**).
   - **Sin duplicados**: No pueden aparecer cartas o comodines que el jugador ya posea actualmente (salvo que tenga el comodín **Showman**).
   - **Probabilidad de Edición natural en Comodines de tienda**:
     - `FOIL`: `2%`, `HOLO`: `1.4%`, `POLYCHROME`: `0.3%`, `NEGATIVE`: `0.3%` (*Hone* multiplica Foil/Holo/Poly ×2; *Glow Up* ×4).

2. **Sobres Potenciadores (`2` ranuras por visita a la tienda)**:
   - No se regeneran al hacer *Reroll* (solo se regeneran las ranuras individuales de cartas).
   - **Pesos de tamaño de sobre**: Normal = `4` (`$4`), Jumbo = `2` (`$6`), Mega = `0.5` (`$8`).

| Tipo de Sobre | Normal (`$4`) | Jumbo (`$6`) | Mega (`$8`) | Regla de Selección |
| :--- | :---: | :---: | :---: | :--- |
| **Sobre Arcano (`ARCANA`)** | Elige `1` de `3` Tarots | Elige `1` de `5` Tarots | Elige `2` de `5` Tarots | Se usan al instante sobre una muestra de `handSize` cartas robadas del mazo |
| **Sobre Celestial (`CELESTIAL`)** | Elige `1` de `3` Planetas | Elige `1` de `5` Planetas | Elige `2` de `5` Planetas | Se usan al instante *(con *Telescope*, el 1.º siempre es el Planeta de tu mano más jugada)* |
| **Sobre Estándar (`STANDARD`)** | Elige `1` de `3` Cartas | Elige `1` de `5` Cartas | Elige `2` de `5` Cartas | Se añade permanentemente al mazo (puede traer mejora, edición y/o sello) |
| **Sobre de Bufón (`BUFFOON`)** | Elige `1` de `2` Comodines | Elige `1` de `4` Comodines | Elige `2` de `4` Comodines | Va directo a tus ranuras de Comodín |
| **Sobre Espectral (`SPECTRAL`)** | Elige `1` de `2` Espectrales | Elige `1` de `4` Espectrales | Elige `2` de `4` Espectrales | Se usa al instante sobre muestra de mano o Comodines *(peso menor: `0.6` frente a `4` de los demás)* |

   - El jugador siempre puede **Saltar Sobre (`SKIP_PACK`)** (activa *Red Card* `+3 Mult` por sobre saltado).

3. **Vale (`Voucher`, `1` por Apuesta)**:
   - Cuesta **`$10`** base.
   - Aparece 1 Vale al inicio de cada Apuesta y **persiste** en las tiendas de esa Apuesta hasta que se compre o se derrote a la Ciega Jefe.
   - Los Vales de Nivel 2 (mejorados) **solo** pueden aparecer si ya se compró su Vale base correspondiente en la partida.

4. **Renovación (`Reroll`) y Precios / Venta**:
   - **Coste inicial de Reroll**: **`$5`** por visita a la tienda (`$3` con *Reroll Surplus*, `$1` con *Reroll Glut*; primera renovación gratis `1` vez por tienda con *Chaos the Clown* o Etiqueta D6).
   - Cada renovación adicional **dentro de la misma tienda** sube el precio en **`+$1`** (`$5 → $6 → $7...`), y se reinicia al entrar en la siguiente tienda.
   - **Descuentos**: *Clearance Sale* reduce todos los precios de tienda (incluidos sobres y vales) un `25%` (`Math.max(1, Math.floor(cost * 0.75))`); *Liquidation* un `50%` (`Math.max(1, Math.floor(cost * 0.5))`).
   - **Valor de Venta (`sellValue`)**:
     - Todo Comodín o Consumible tiene `sellValue = Math.max(1, Math.floor(currentCost / 2))` al adquirirse, más cualquier bono acumulado (*Egg*, *Gift Card*).
     - Los Comodines con pegatina **Eterno (`eternal`)** **no pueden venderse ni destruirse** bajo ninguna circunstancia (*Ankh*, *Hex*, *Madness*, *Ceremonial Dagger* no los destruyen).
