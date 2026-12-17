import { useMemo, type Dispatch } from 'react';
import {
  BookOpen,
  Flame,
  Gauge,
  Home,
  Info,
  Settings,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AnimationSpeed,
  GameAction,
  GameSettings,
  RunState,
} from '../types/game';
import { BLINDS_BY_ID, POKER_HANDS_BY_ID } from '../data';
import { previewSelectedHand } from '../engine';
import type { ScoringPlaybackState } from './ScoringAnimator';
import { formatMult, formatScore } from './uiHelpers';

export interface LeftSidebarHudProps {
  state: RunState;
  settings: GameSettings;
  playback: ScoringPlaybackState;
  dispatch: Dispatch<GameAction>;
  onOpenRunInfo: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onCycleSpeed: () => void;
}

export function LeftSidebarHud({
  state,
  settings,
  playback,
  dispatch,
  onOpenRunInfo,
  onOpenSettings,
  onToggleMute,
  onCycleSpeed,
}: LeftSidebarHudProps) {
  const currentBlindSlotState = state.anteBlinds[state.currentBlindSlot];
  const blindDef = currentBlindSlotState
    ? BLINDS_BY_ID[currentBlindSlotState.blindDefId]
    : undefined;

  const isBoss = state.currentBlindSlot === 'BOSS';
  const isShop = state.phase === 'SHOP' || state.phase === 'PACK_OPENING';
  const isBlindSelect = state.phase === 'BLIND_SELECT';

  // Live selected hand preview during PLAYING
  const selectedCards = useMemo(() => {
    const idSet = new Set(state.selectedCardIds);
    return state.hand.filter((c) => idSet.has(c.id));
  }, [state.hand, state.selectedCardIds]);

  const previewHand = useMemo(() => {
    if (state.phase !== 'PLAYING' || selectedCards.length === 0) return null;
    return previewSelectedHand(selectedCards, state.handLevels, state.jokers);
  }, [state.phase, selectedCards, state.handLevels, state.jokers]);

  // Determine displayed hand name, level, Chips, and Mult
  let displayHandName = '—';
  let displayLevel: number | null = null;
  let displayChips = 0;
  let displayMult = 0;

  if (playback.isScoring && state.lastScoreBreakdown) {
    const evalHand = state.lastScoreBreakdown.evaluatedHand;
    const def = POKER_HANDS_BY_ID[evalHand.handId];
    displayHandName = def?.name ?? evalHand.handId;
    displayLevel = evalHand.level;
    displayChips = playback.liveChips;
    displayMult = playback.liveMult;
  } else if (previewHand) {
    const def = POKER_HANDS_BY_ID[previewHand.handId];
    displayHandName = def?.name ?? previewHand.handId;
    displayLevel = previewHand.level;
    displayChips = previewHand.baseChips;
    displayMult = previewHand.baseMult;
  }

  const targetChips = Math.max(1, state.roundState.targetChips);
  const progressPct = Math.min(
    100,
    Math.round((state.roundState.roundScore / targetChips) * 100)
  );

  const isFireScore =
    playback.isScoring &&
    displayChips * displayMult >= targetChips &&
    displayChips * displayMult > 0;

  const chipPulse =
    playback.activeEvent?.type === 'CHIPS_ADD' ? 'anim-score-pop' : '';
  const multPulse =
    playback.activeEvent?.type === 'XMULT_APPLY' || isFireScore
      ? 'anim-xmult-flame'
      : playback.activeEvent?.type === 'MULT_ADD'
        ? 'anim-score-pop'
        : '';

  const headerPanelClass = isShop
    ? 'balatro-panel balatro-panel--shop'
    : isBoss && !isBlindSelect
      ? 'balatro-panel balatro-panel--boss'
      : 'balatro-panel';

  return (
    <aside className="balatro-sidebar">
      {/* 1. Blind / Shop Header Card */}
      <div
        className={headerPanelClass}
        style={{
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        {isShop ? (
          <div style={{ textAlign: 'center', padding: '4px 0' }}>
            <div
              className="crt-aberration"
              style={{
                fontFamily: 'var(--font-pixel)',
                fontSize: '1.1rem',
                color: '#7dff9e',
                letterSpacing: '0.08em',
              }}
            >
              TIENDA
            </div>
            <div
              style={{
                fontSize: '0.76rem',
                color: '#bfe8c9',
                marginTop: 4,
                fontWeight: 700,
              }}
            >
              Mejora tu baraja antes de la siguiente Ciega
            </div>
          </div>
        ) : isBlindSelect ? (
          <div style={{ textAlign: 'center', padding: '4px 0' }}>
            <div
              style={{
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.82rem',
                color: '#ffd670',
                letterSpacing: '0.05em',
              }}
            >
              ELIGE TU CIEGA
            </div>
            <div
              style={{
                fontSize: '0.76rem',
                color: '#c9d7e0',
                marginTop: 4,
                fontWeight: 700,
              }}
            >
              Apuesta {state.ante} {state.isEndless ? '(Modo Infinito)' : 'de 8'}
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
              }}
            >
              <span
                className={`neon-badge ${isBoss ? 'badge-mult' : 'badge-chips'}`}
                style={{ fontSize: '0.68rem' }}
              >
                {isBoss ? 'CIEGA JEFE' : state.currentBlindSlot === 'BIG' ? 'CIEGA GRANDE' : 'CIEGA PEQUEÑA'}
              </span>
              {currentBlindSlotState && (
                <span
                  className="neon-badge badge-money"
                  style={{ fontSize: '0.68rem' }}
                >
                  ${currentBlindSlotState.rewardMoney}
                </span>
              )}
            </div>

            <div
              style={{
                fontWeight: 900,
                fontSize: '1.08rem',
                color: '#ffffff',
                textShadow: '0 2px 0 rgba(0,0,0,0.75)',
                lineHeight: 1.15,
              }}
            >
              {blindDef?.name ?? 'Ciega Actual'}
            </div>

            {isBoss && blindDef && (
              <div
                style={{
                  background: state.roundState.bossDisabled
                    ? 'rgba(52, 199, 89, 0.16)'
                    : 'rgba(255, 76, 64, 0.16)',
                  border: `1.5px solid ${
                    state.roundState.bossDisabled
                      ? 'rgba(52, 199, 89, 0.5)'
                      : 'rgba(255, 76, 64, 0.5)'
                  }`,
                  borderRadius: 7,
                  padding: '5px 7px',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  color: state.roundState.bossDisabled ? '#9bf5b2' : '#ffcbc7',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 5,
                }}
              >
                <ShieldAlert size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  {state.roundState.bossDisabled
                    ? 'Efecto del Jefe anulado'
                    : blindDef.description}
                </span>
              </div>
            )}

            <div
              className="balatro-panel--inset"
              style={{
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#9db3bf',
                  textTransform: 'uppercase',
                }}
              >
                Al menos
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-arcade)',
                  fontSize: '1.65rem',
                  lineHeight: 1,
                  color: '#ff6d63',
                  textShadow: '0 2px 0 #000',
                }}
              >
                {formatScore(state.roundState.targetChips)}
              </span>
            </div>
          </>
        )}
      </div>

      {/* 2. Round Score Panel */}
      <div
        className="balatro-panel"
        style={{
          padding: '8px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 5,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.72rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            color: '#a9bcc7',
          }}
        >
          <span>Puntuación de ronda</span>
          {!isShop && !isBlindSelect && (
            <span style={{ color: progressPct >= 100 ? '#5ce67d' : '#f5b82e' }}>
              {progressPct}%
            </span>
          )}
        </div>

        <div
          className="balatro-panel--inset"
          style={{
            padding: '5px 10px',
            textAlign: 'right',
            fontFamily: 'var(--font-arcade)',
            fontSize: '1.95rem',
            lineHeight: 1,
            color: '#ffffff',
            textShadow: '0 2px 0 #000',
          }}
        >
          {formatScore(state.roundState.roundScore)}
        </div>

        {!isShop && !isBlindSelect && (
          <div
            style={{
              height: 6,
              borderRadius: 999,
              background: '#0b1217',
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                background:
                  progressPct >= 100
                    ? 'linear-gradient(90deg, #28c754, #87ff9f)'
                    : 'linear-gradient(90deg, #009dff, #ff4c40)',
                transition: 'width 0.35s ease',
              }}
            />
          </div>
        )}
      </div>

      {/* 3. Iconic Poker Hand + Blue Chips × Red Mult Box */}
      <div
        className="balatro-panel"
        style={{
          padding: '10px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            minHeight: 24,
          }}
        >
          <span
            style={{
              fontWeight: 900,
              fontSize: '0.96rem',
              color: '#ffffff',
              textShadow: '0 2px 0 #000',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {displayHandName}
          </span>
          {displayLevel !== null && (
            <span
              className="neon-badge badge-planet"
              style={{ fontSize: '0.68rem', padding: '2px 7px' }}
            >
              Nv.{displayLevel}
            </span>
          )}
        </div>

        <div className="chips-mult-row">
          <div
            key={`chips-${playback.stepNumber}`}
            className={`chip-box ${chipPulse}`.trim()}
          >
            {formatScore(displayChips)}
          </div>
          <div className="mult-operator">
            {isFireScore ? <Flame size={18} color="#ff8a24" /> : 'X'}
          </div>
          <div
            key={`mult-${playback.stepNumber}`}
            className={`mult-box ${multPulse}`.trim()}
          >
            {formatMult(displayMult)}
          </div>
        </div>
      </div>

      {/* 4. Action Buttons & Core Run Counters */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
        }}
      >
        <button
          type="button"
          className="balatro-btn balatro-btn--red"
          onClick={onOpenRunInfo}
          style={{ padding: '9px 8px', fontSize: '0.78rem' }}
        >
          <Info size={14} />
          Info Partida
        </button>
        <button
          type="button"
          className="balatro-btn balatro-btn--orange"
          onClick={onOpenSettings}
          style={{ padding: '9px 8px', fontSize: '0.78rem' }}
        >
          <Settings size={14} />
          Ajustes
        </button>
      </div>

      {/* Hands & Discards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
        }}
      >
        <div
          className="balatro-panel"
          style={{
            padding: '6px 8px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.66rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#8fd5ff',
            }}
          >
            Manos
          </div>
          <div
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '2rem',
              lineHeight: 0.95,
              color: 'var(--balatro-blue)',
              textShadow: '0 2px 0 #000',
            }}
          >
            {state.roundState.handsRemaining}
          </div>
        </div>

        <div
          className="balatro-panel"
          style={{
            padding: '6px 8px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.66rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#ffaba5',
            }}
          >
            Descartes
          </div>
          <div
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '2rem',
              lineHeight: 0.95,
              color: 'var(--balatro-red)',
              textShadow: '0 2px 0 #000',
            }}
          >
            {state.roundState.discardsRemaining}
          </div>
        </div>
      </div>

      {/* Gold Money Box */}
      <div
        className="balatro-panel balatro-panel--gold"
        style={{
          padding: '6px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            color: '#ffe59c',
          }}
        >
          Dinero
        </span>
        <span
          style={{
            fontFamily: 'var(--font-arcade)',
            fontSize: '2.15rem',
            lineHeight: 0.95,
            color: state.money < 0 ? '#ff6961' : 'var(--balatro-gold)',
            textShadow: '0 2px 0 #000',
          }}
        >
          {state.money < 0 ? `-$${Math.abs(state.money)}` : `$${state.money}`}
        </span>
      </div>

      {/* Ante & Round */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
        }}
      >
        <div
          className="balatro-panel"
          style={{ padding: '6px 8px', textAlign: 'center' }}
        >
          <div
            style={{
              fontSize: '0.65rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#ffd08f',
            }}
          >
            Apuesta
          </div>
          <div
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '1.65rem',
              lineHeight: 1,
              color: '#ff9d3b',
              textShadow: '0 2px 0 #000',
            }}
          >
            {state.ante}
            <span style={{ fontSize: '1rem', color: '#b4c6cf' }}>
              {state.isEndless ? ' ∞' : '/8'}
            </span>
          </div>
        </div>

        <div
          className="balatro-panel"
          style={{ padding: '6px 8px', textAlign: 'center' }}
        >
          <div
            style={{
              fontSize: '0.65rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#ffd08f',
            }}
          >
            Ronda
          </div>
          <div
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '1.65rem',
              lineHeight: 1,
              color: '#ffffff',
              textShadow: '0 2px 0 #000',
            }}
          >
            {state.round}
          </div>
        </div>
      </div>

      {/* Bottom Quick Bar: Speed, Mute, Collection, Menu */}
      <div
        style={{
          marginTop: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 6,
        }}
      >
        <button
          type="button"
          className="balatro-btn"
          onClick={onCycleSpeed}
          title="Cambiar velocidad de animación (1X / 2X / 4X)"
          style={{ padding: '7px 4px', fontSize: '0.72rem' }}
        >
          <Gauge size={13} />
          {settings.gameSpeed as AnimationSpeed}X
        </button>

        <button
          type="button"
          className="balatro-btn"
          onClick={onToggleMute}
          title={settings.muted ? 'Activar sonido' : 'Silenciar'}
          style={{ padding: '7px 4px', fontSize: '0.72rem' }}
        >
          {settings.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>

        <button
          type="button"
          className="balatro-btn"
          onClick={() =>
            dispatch({ type: 'OPEN_COLLECTION', returnPhase: state.phase })
          }
          title="Abrir Colección"
          style={{ padding: '7px 4px', fontSize: '0.72rem' }}
        >
          <BookOpen size={14} />
        </button>

        <button
          type="button"
          className="balatro-btn"
          onClick={() => dispatch({ type: 'GO_TO_MENU' })}
          title="Volver al Menú Principal (la partida se guarda)"
          style={{ padding: '7px 4px', fontSize: '0.72rem' }}
        >
          <Home size={14} />
        </button>
      </div>
    </aside>
  );
}

export default LeftSidebarHud;
