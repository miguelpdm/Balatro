import { useState, type Dispatch } from 'react';
import {
  ArrowDownWideNarrow,
  Layers,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { GameAction, RunState } from '../types/game';
import { POKER_HANDS_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { PlayingCardView } from './PlayingCardView';
import { ScoringAnimator, type ScoringPlaybackState } from './ScoringAnimator';

export interface PlayTableArenaProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
  playback: ScoringPlaybackState;
  highContrastCards: boolean;
  onOpenDeckViewer: () => void;
}

export function PlayTableArena({
  state,
  dispatch,
  playback,
  highContrastCards,
  onOpenDeckViewer,
}: PlayTableArenaProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const isPlaying = state.phase === 'PLAYING';
  const isScoring = state.phase === 'SCORING';
  const selectedSet = new Set(state.selectedCardIds);

  const canPlay =
    isPlaying &&
    state.selectedCardIds.length > 0 &&
    state.selectedCardIds.length <= 5 &&
    state.roundState.handsRemaining > 0;

  const canDiscard =
    isPlaying &&
    state.selectedCardIds.length > 0 &&
    state.selectedCardIds.length <= 5 &&
    state.roundState.discardsRemaining > 0;

  const currentBlind = state.anteBlinds[state.currentBlindSlot];
  const bossId =
    state.currentBlindSlot === 'BOSS' && !state.roundState.bossDisabled
      ? currentBlind?.bossId
      : undefined;

  const handleToggleCard = (cardId: string) => {
    if (!isPlaying) return;
    const isCurrentlySelected = selectedSet.has(cardId);
    if (isCurrentlySelected && state.roundState.forcedSelectedCardId === cardId) {
      soundEngine.playDebuff();
      return;
    }
    if (!isCurrentlySelected && state.selectedCardIds.length >= 5) {
      soundEngine.playDebuff();
      return;
    }
    if (isCurrentlySelected) {
      soundEngine.playCardDeselect();
    } else {
      soundEngine.playCardSelect();
    }
    dispatch({ type: 'TOGGLE_SELECT_CARD', cardId });
  };

  const handleMoveCard = (fromIndex: number, toIndex: number) => {
    if (
      !isPlaying ||
      toIndex < 0 ||
      toIndex >= state.hand.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    soundEngine.playCardSelect();
    dispatch({ type: 'REORDER_HAND', fromIndex, toIndex });
  };

  return (
    <>
      {/* Center Felt Table Arena */}
      <div className="balatro-arena">
        {isScoring ? (
          <ScoringAnimator
            state={state}
            playback={playback}
            highContrastCards={highContrastCards}
          />
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              textAlign: 'center',
              padding: '8px 16px',
            }}
          >
            {/* Contextual Boss Warnings */}
            {bossId === 'the_psychic' && (
              <div className="neon-badge badge-mult" style={{ fontSize: '0.82rem' }}>
                El Psíquico: Debes jugar exactamente 5 cartas ({state.selectedCardIds.length}/5)
              </div>
            )}
            {bossId === 'the_mouth' && state.roundState.lockedHandTypeThisRound && (
              <div className="neon-badge badge-mult" style={{ fontSize: '0.82rem' }}>
                La Boca: Solo puedes jugar{' '}
                {POKER_HANDS_BY_ID[state.roundState.lockedHandTypeThisRound]?.name}
              </div>
            )}
            {bossId === 'the_eye' &&
              state.roundState.handTypesPlayedThisRound.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 6,
                    maxWidth: 620,
                  }}
                >
                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#ffb5af' }}>
                    Ya jugadas (El Ojo):
                  </span>
                  {state.roundState.handTypesPlayedThisRound.map((hid) => (
                    <span
                      key={hid}
                      className="neon-badge badge-mult"
                      style={{ fontSize: '0.68rem' }}
                    >
                      {POKER_HANDS_BY_ID[hid]?.name ?? hid}
                    </span>
                  ))}
                </div>
              )}
            {bossId === 'verdant_leaf' && (
              <div className="neon-badge badge-mult" style={{ fontSize: '0.82rem' }}>
                Hoja Verdosa: Vende 1 Comodín arriba para eliminar la debilitación
              </div>
            )}

            {/* Helpful selection prompt */}
            <div
              style={{
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'rgba(225, 238, 245, 0.72)',
                letterSpacing: '0.04em',
              }}
            >
              {state.selectedCardIds.length === 0
                ? 'Selecciona hasta 5 cartas de tu mano para jugar o descartar'
                : `${state.selectedCardIds.length} / 5 cartas seleccionadas`}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Hand Fan + Action Controls + Deck Pile Button */}
      <div className="balatro-hand-zone">
        {/* Hand Cards Fan */}
        <div
          className="card-fan"
          style={{
            maxWidth: '100%',
            overflowX: 'auto',
            overflowY: 'hidden',
            paddingTop: 32,
            paddingBottom: 18,
            marginTop: -18,
          }}
        >
          {state.hand.map((card, idx) => {
            const count = state.hand.length;
            const center = (count - 1) / 2;
            const arcDeg = count > 1 ? (idx - center) * 1.4 : 0;

            return (
              <PlayingCardView
                key={card.id}
                card={card}
                highContrastCards={highContrastCards}
                selected={selectedSet.has(card.id)}
                forcedSelected={state.roundState.forcedSelectedCardId === card.id}
                disabled={!isPlaying}
                interactive={isPlaying}
                rotationDeg={arcDeg}
                activeScoreEvent={isScoring ? playback.activeEvent : null}
                shattered={isScoring && playback.shatteredCardIds.has(card.id)}
                onClick={() => handleToggleCard(card.id)}
                canMoveLeft={isPlaying && idx > 0}
                canMoveRight={isPlaying && idx < state.hand.length - 1}
                onMoveLeft={() => handleMoveCard(idx, idx - 1)}
                onMoveRight={() => handleMoveCard(idx, idx + 1)}
                draggable={isPlaying}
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
                    handleMoveCard(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
              />
            );
          })}
        </div>

        {/* Bottom Controls Bar */}
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ width: 96 }} />

          {/* Main Play / Sort / Discard Buttons */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="balatro-btn balatro-btn--blue"
              disabled={!canPlay}
              onClick={() => {
                if (!canPlay) return;
                soundEngine.playCardDeal(0);
                dispatch({ type: 'PLAY_HAND' });
              }}
              style={{ minWidth: 148, padding: '11px 18px' }}
            >
              <Play size={16} />
              Jugar Mano
            </button>

            <div
              className="balatro-panel"
              style={{
                padding: '4px 6px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: '#9db3bf',
                  paddingLeft: 4,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <ArrowDownWideNarrow size={13} />
                Ordenar
              </span>
              <button
                type="button"
                className={`balatro-btn ${
                  state.handSortMode === 'RANK' ? 'balatro-btn--orange' : ''
                }`}
                disabled={!isPlaying}
                onClick={() => {
                  soundEngine.playCardDeal(1);
                  dispatch({ type: 'SORT_HAND', mode: 'RANK' });
                }}
                style={{ padding: '6px 10px', fontSize: '0.74rem' }}
              >
                Categoría
              </button>
              <button
                type="button"
                className={`balatro-btn ${
                  state.handSortMode === 'SUIT' ? 'balatro-btn--orange' : ''
                }`}
                disabled={!isPlaying}
                onClick={() => {
                  soundEngine.playCardDeal(2);
                  dispatch({ type: 'SORT_HAND', mode: 'SUIT' });
                }}
                style={{ padding: '6px 10px', fontSize: '0.74rem' }}
              >
                Palo
              </button>
            </div>

            {isPlaying && state.selectedCardIds.length > 0 && (
              <button
                type="button"
                className="balatro-btn"
                onClick={() => {
                  soundEngine.playCardDeselect();
                  dispatch({ type: 'CLEAR_SELECTION' });
                }}
                title="Deseleccionar cartas"
                style={{ padding: '10px 10px', fontSize: '0.78rem' }}
              >
                <RotateCcw size={15} />
              </button>
            )}

            <button
              type="button"
              className="balatro-btn balatro-btn--red"
              disabled={!canDiscard}
              onClick={() => {
                if (!canDiscard) return;
                soundEngine.playCardDiscard(0);
                dispatch({ type: 'DISCARD_SELECTED' });
              }}
              style={{ minWidth: 140, padding: '11px 18px' }}
            >
              <Trash2 size={16} />
              Descartar
            </button>
          </div>

          {/* Deck Pile Button -> Opens DeckViewerModal */}
          <button
            type="button"
            className="balatro-btn"
            onClick={() => {
              soundEngine.playCardSelect();
              onOpenDeckViewer();
            }}
            title="Ver baraja restante y completa"
            style={{
              padding: '8px 12px',
              flexDirection: 'column',
              gap: 2,
              minWidth: 96,
              background:
                'linear-gradient(155deg, #a62428 0%, #6e1215 100%)',
              borderColor: '#f5efe0',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Layers size={14} />
              <span style={{ fontSize: '0.7rem' }}>Baraja</span>
            </div>
            <span
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.25rem',
                lineHeight: 0.9,
              }}
            >
              {state.drawPile.length}/{state.fullDeck.length}
            </span>
          </button>
        </div>
      </div>
    </>
  );
}

export default PlayTableArena;
