import { useEffect, type Dispatch } from 'react';
import confetti from 'canvas-confetti';
import { Home, Infinity as InfinityIcon, RotateCcw, Skull, Trophy } from 'lucide-react';
import type { GameAction, RunState } from '../types/game';
import { BLINDS_BY_ID, DECKS_BY_ID, STAKES_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { JokerCardView } from './JokerCardView';
import { formatScore } from './uiHelpers';

export interface EndRunOverlayProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
}

export function EndRunOverlay({ state, dispatch }: EndRunOverlayProps) {
  const isVictory = state.phase === 'VICTORY';
  const isGameOver = state.phase === 'GAME_OVER';

  useEffect(() => {
    if (isVictory) {
      soundEngine.playVictory();
      // Celebratory confetti bursts
      void confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#f5b82e', '#009dff', '#ff4c40', '#9e58ff', '#34c759'],
      });
      const t = window.setTimeout(() => {
        void confetti({
          particleCount: 70,
          angle: 60,
          spread: 55,
          origin: { x: 0.1, y: 0.65 },
        });
        void confetti({
          particleCount: 70,
          angle: 120,
          spread: 55,
          origin: { x: 0.9, y: 0.65 },
        });
      }, 360);
      return () => window.clearTimeout(t);
    } else if (isGameOver) {
      soundEngine.playGameOver();
    }
  }, [isVictory, isGameOver]);

  if (!isVictory && !isGameOver) return null;

  const deckDef = DECKS_BY_ID[state.deckId];
  const stakeDef = STAKES_BY_ID[state.stakeId];
  const currentBlindState = state.anteBlinds[state.currentBlindSlot];
  const blindDef = currentBlindState
    ? BLINDS_BY_ID[currentBlindState.blindDefId]
    : undefined;

  return (
    <div className="balatro-modal-backdrop">
      <div
        className={`balatro-panel balatro-modal anim-score-pop ${
          isVictory ? 'balatro-panel--gold' : 'balatro-panel--boss'
        }`}
        style={{
          width: 'min(640px, 94vw)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          textAlign: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {isVictory ? (
            <Trophy size={34} color="#f5b82e" />
          ) : (
            <Skull size={34} color="#ff5d52" />
          )}
          <h2
            className="crt-aberration"
            style={{
              margin: 0,
              fontFamily: 'var(--font-pixel)',
              fontSize: 'clamp(1.1rem, 2.5vw, 1.45rem)',
              color: isVictory ? '#ffe27a' : '#ff8a82',
            }}
          >
            {isVictory ? '¡VICTORIA!' : 'FIN DE LA PARTIDA'}
          </h2>
        </div>

        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#dce8ef' }}>
          {isVictory
            ? `Has derrotado la Apuesta 8 con ${deckDef?.name ?? state.deckId} (${stakeDef?.name ?? state.stakeId}).`
            : `Derrotado por ${blindDef?.name ?? 'la Ciega'} en la Apuesta ${state.ante}, Ronda ${state.round}.`}
        </div>

        {/* Champion Jokers Showcase */}
        {state.jokers.length > 0 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 8,
              flexWrap: 'wrap',
              padding: '4px 0',
            }}
          >
            {state.jokers.map((j) => (
              <JokerCardView key={j.instanceId} joker={j} state={state} compact />
            ))}
          </div>
        )}

        {/* Run Summary Stats */}
        <div
          className="balatro-panel--inset"
          style={{
            width: '100%',
            padding: 12,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 10,
            textAlign: 'left',
          }}
        >
          <div>
            <div style={{ fontSize: '0.68rem', color: '#9ab1bd', fontWeight: 800 }}>
              MEJOR MANO
            </div>
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.65rem',
                color: '#75d3ff',
                lineHeight: 1,
              }}
            >
              {formatScore(state.stats.bestHandScore)}
            </div>
            {state.stats.bestHandName && (
              <div style={{ fontSize: '0.72rem', color: '#c4d5de' }}>
                {state.stats.bestHandName}
              </div>
            )}
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: '#9ab1bd', fontWeight: 800 }}>
              APUESTA / RONDA
            </div>
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.65rem',
                color: '#ffe07d',
                lineHeight: 1,
              }}
            >
              Ante {state.ante} · R{state.round}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#c4d5de' }}>
              Semilla: {state.seed}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: '#9ab1bd', fontWeight: 800 }}>
              MANOS / CARTAS JUGADAS
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>
              {state.stats.handsPlayedTotal} manos · {state.stats.cardsPlayedTotal}{' '}
              cartas
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.68rem', color: '#9ab1bd', fontWeight: 800 }}>
              COMPRAS / RENOVACIONES
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>
              {state.stats.cardsPurchasedTotal} compras ·{' '}
              {state.stats.timesRerolledTotal} rerolls
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          {isVictory && (
            <button
              type="button"
              className="balatro-btn balatro-btn--purple"
              onClick={() => {
                soundEngine.playPackOpen();
                dispatch({ type: 'ENTER_ENDLESS_MODE' });
              }}
              style={{ flex: 1, minWidth: 190, padding: '12px 16px' }}
            >
              <InfinityIcon size={18} />
              Modo Infinito (Ante 9+)
            </button>
          )}

          <button
            type="button"
            className="balatro-btn balatro-btn--blue"
            onClick={() => {
              soundEngine.playPackOpen();
              dispatch({
                type: 'START_RUN',
                deckId: state.deckId,
                stakeId: state.stakeId,
              });
            }}
            style={{ flex: 1, minWidth: 160, padding: '12px 16px' }}
          >
            <RotateCcw size={16} />
            Nueva Partida
          </button>

          <button
            type="button"
            className="balatro-btn"
            onClick={() => dispatch({ type: 'GO_TO_MENU' })}
            style={{ padding: '12px 16px' }}
          >
            <Home size={16} />
            Menú Principal
          </button>
        </div>
      </div>
    </div>
  );
}

export default EndRunOverlay;
