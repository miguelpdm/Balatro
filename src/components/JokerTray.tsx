import { useState, type Dispatch } from 'react';
import { ChevronLeft, ChevronRight, DollarSign } from 'lucide-react';
import type { GameAction, RunState, ScoreEvent } from '../types/game';
import { getEffectiveMaxJokers } from '../engine';
import { soundEngine } from '../audio/soundEngine';
import { JokerCardView } from './JokerCardView';

export interface JokerTrayProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
  activeScoreEvent?: ScoreEvent | null;
}

export function JokerTray({
  state,
  dispatch,
  activeScoreEvent = null,
}: JokerTrayProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [selectedJokerId, setSelectedJokerId] = useState<string | null>(null);

  const maxJokers = getEffectiveMaxJokers(state);
  const canInteract = state.phase !== 'SCORING';

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (
      toIndex < 0 ||
      toIndex >= state.jokers.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    soundEngine.playCardSelect();
    dispatch({ type: 'REORDER_JOKERS', fromIndex, toIndex });
  };

  return (
    <div
      className="balatro-panel joker-tray"
      style={{
        position: 'relative',
        justifyContent: 'space-between',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 6,
        overflow: 'visible',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          fontWeight: 800,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: '#b7cad4',
        }}
      >
        <span>
          Comodines{' '}
          <span style={{ color: '#ffffff' }}>
            {state.jokers.length} / {maxJokers}
          </span>
        </span>
        {state.jokers.length > 1 && (
          <span style={{ fontSize: '0.66rem', opacity: 0.72 }}>
            Arrastra o usa ◀ ▶ para reordenar (+Multi izq. → XMulti der.)
          </span>
        )}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          minHeight: 'var(--joker-height)',
          flexWrap: 'nowrap',
          overflowX: 'auto',
          overflowY: 'hidden',
          paddingTop: 12,
          paddingBottom: 4,
          marginTop: -8,
        }}
        className="balatro-scroll"
      >
        {state.jokers.length === 0 ? (
          <div
            style={{
              flex: 1,
              textAlign: 'center',
              color: 'rgba(210, 226, 236, 0.45)',
              fontSize: '0.82rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            Sin Comodines — Compra Comodines en la Tienda para potenciar tus manos
          </div>
        ) : (
          state.jokers.map((joker, idx) => {
            const isSelected = selectedJokerId === joker.instanceId;
            return (
              <div
                key={joker.instanceId}
                draggable={canInteract}
                onDragStart={(e) => {
                  setDragIndex(idx);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragIndex !== null && dragIndex !== idx) {
                    handleMove(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  opacity: dragIndex === idx ? 0.55 : 1,
                  flexShrink: 0,
                }}
              >
                <JokerCardView
                  joker={joker}
                  state={state}
                  activeScoreEvent={activeScoreEvent}
                  onClick={() => {
                    if (!canInteract) return;
                    soundEngine.playCardSelect();
                    setSelectedJokerId(isSelected ? null : joker.instanceId);
                  }}
                />

                {/* Inline Reorder & Sell Controls */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  {state.jokers.length > 1 && (
                    <button
                      type="button"
                      disabled={!canInteract || idx === 0}
                      onClick={() => handleMove(idx, idx - 1)}
                      title="Mover a la izquierda"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 5,
                        border: '1.5px solid rgba(255,255,255,0.28)',
                        background: '#1e2c34',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: canInteract && idx > 0 ? 'pointer' : 'not-allowed',
                        opacity: canInteract && idx > 0 ? 1 : 0.35,
                        padding: 0,
                      }}
                    >
                      <ChevronLeft size={12} />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!canInteract || joker.eternal}
                    onClick={() => {
                      if (!canInteract || joker.eternal) return;
                      soundEngine.playSell();
                      dispatch({
                        type: 'SELL_JOKER',
                        instanceId: joker.instanceId,
                      });
                      if (selectedJokerId === joker.instanceId) {
                        setSelectedJokerId(null);
                      }
                    }}
                    title={
                      joker.eternal
                        ? 'Comodín Eterno: no se puede vender'
                        : `Vender por $${joker.sellValue}`
                    }
                    style={{
                      height: 20,
                      padding: '0 6px',
                      borderRadius: 5,
                      border: '1.5px solid #ffd875',
                      background: joker.eternal ? '#463859' : '#c9880b',
                      color: joker.eternal ? '#cbb8e6' : '#1a1000',
                      fontWeight: 800,
                      fontSize: '0.64rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 1,
                      cursor:
                        canInteract && !joker.eternal ? 'pointer' : 'not-allowed',
                      opacity: !canInteract || joker.eternal ? 0.5 : 1,
                    }}
                  >
                    {joker.eternal ? (
                      'Eterno'
                    ) : (
                      <>
                        <DollarSign size={10} />
                        {joker.sellValue}
                      </>
                    )}
                  </button>

                  {state.jokers.length > 1 && (
                    <button
                      type="button"
                      disabled={!canInteract || idx === state.jokers.length - 1}
                      onClick={() => handleMove(idx, idx + 1)}
                      title="Mover a la derecha"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 5,
                        border: '1.5px solid rgba(255,255,255,0.28)',
                        background: '#1e2c34',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor:
                          canInteract && idx < state.jokers.length - 1
                            ? 'pointer'
                            : 'not-allowed',
                        opacity:
                          canInteract && idx < state.jokers.length - 1 ? 1 : 0.35,
                        padding: 0,
                      }}
                    >
                      <ChevronRight size={12} />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default JokerTray;
