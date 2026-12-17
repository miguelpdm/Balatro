import { useMemo, useState } from 'react';
import { Layers, X } from 'lucide-react';
import type { CardInstance, Rank, RunState, Suit } from '../types/game';
import { PlayingCardView } from './PlayingCardView';
import { RANK_SHORT_LABELS, SUIT_VISUALS } from './uiHelpers';

export interface DeckViewerModalProps {
  state: RunState;
  highContrastCards: boolean;
  onClose: () => void;
}

const SUITS_ORDER: Suit[] = ['SPADES', 'HEARTS', 'CLUBS', 'DIAMONDS'];
const RANKS_ORDER: Rank[] = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

export function DeckViewerModal({
  state,
  highContrastCards,
  onClose,
}: DeckViewerModalProps) {
  const [viewMode, setViewMode] = useState<'REMAINING' | 'FULL'>('REMAINING');

  const cards = viewMode === 'REMAINING' ? state.drawPile : state.fullDeck;

  const summary = useMemo(() => {
    const suitCounts: Record<Suit, number> = {
      SPADES: 0,
      HEARTS: 0,
      CLUBS: 0,
      DIAMONDS: 0,
    };
    let stoneCount = 0;
    let faceCount = 0;
    let aceCount = 0;
    let enhancedCount = 0;
    let editionCount = 0;
    let sealCount = 0;

    const matrix: Record<Suit, Record<Rank, CardInstance[]>> = {
      SPADES: {} as Record<Rank, CardInstance[]>,
      HEARTS: {} as Record<Rank, CardInstance[]>,
      CLUBS: {} as Record<Rank, CardInstance[]>,
      DIAMONDS: {} as Record<Rank, CardInstance[]>,
    };

    SUITS_ORDER.forEach((s) => {
      RANKS_ORDER.forEach((r) => {
        matrix[s][r] = [];
      });
    });

    cards.forEach((c) => {
      if (c.enhancement !== 'NONE') enhancedCount += 1;
      if (c.edition !== 'NONE') editionCount += 1;
      if (c.seal !== 'NONE') sealCount += 1;
      if (c.enhancement === 'STONE') {
        stoneCount += 1;
        return;
      }
      suitCounts[c.suit] += 1;
      if (c.rank >= 11 && c.rank <= 13) faceCount += 1;
      if (c.rank === 14) aceCount += 1;
      matrix[c.suit][c.rank].push(c);
    });

    return {
      suitCounts,
      stoneCount,
      faceCount,
      aceCount,
      enhancedCount,
      editionCount,
      sealCount,
      matrix,
    };
  }, [cards]);

  return (
    <div className="balatro-modal-backdrop" onClick={onClose}>
      <div
        className="balatro-panel balatro-modal balatro-scroll"
        style={{
          width: 'min(1020px, 95vw)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Layers size={20} color="#ff8a24" />
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.96rem',
              }}
            >
              VISOR DE BARAJA
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className={`balatro-btn ${
                viewMode === 'REMAINING' ? 'balatro-btn--blue' : ''
              }`}
              onClick={() => setViewMode('REMAINING')}
              style={{ padding: '7px 12px', fontSize: '0.76rem' }}
            >
              Por Robar ({state.drawPile.length})
            </button>
            <button
              type="button"
              className={`balatro-btn ${
                viewMode === 'FULL' ? 'balatro-btn--orange' : ''
              }`}
              onClick={() => setViewMode('FULL')}
              style={{ padding: '7px 12px', fontSize: '0.76rem' }}
            >
              Baraja Completa ({state.fullDeck.length})
            </button>
            <button
              type="button"
              className="balatro-btn"
              onClick={onClose}
              style={{ padding: '6px 10px' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: '0.8rem',
            fontWeight: 800,
          }}
        >
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {SUITS_ORDER.map((s) => {
              const meta = SUIT_VISUALS[s];
              return (
                <span
                  key={s}
                  style={{
                    color: highContrastCards
                      ? meta.highContrastColor === '#1f2538'
                        ? '#c5d6e6'
                        : meta.highContrastColor
                      : meta.standardColor === '#23293d'
                        ? '#c5d6e6'
                        : meta.standardColor,
                  }}
                >
                  {meta.symbol} {meta.name}: {summary.suitCounts[s]}
                </span>
              );
            })}
            {summary.stoneCount > 0 && (
              <span style={{ color: '#cfd8df' }}>
                🪨 Piedra: {summary.stoneCount}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', color: '#bdd0db' }}>
            <span>Ases: {summary.aceCount}</span>
            <span>Figuras: {summary.faceCount}</span>
            <span style={{ color: '#7ad4ff' }}>Mejoradas: {summary.enhancedCount}</span>
            <span style={{ color: '#ff96ec' }}>Ediciones: {summary.editionCount}</span>
            <span style={{ color: '#ffe07d' }}>Sellos: {summary.sealCount}</span>
          </div>
        </div>

        {/* Suit × Rank Matrix */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: 10,
            overflowX: 'auto',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              textAlign: 'center',
              fontSize: '0.78rem',
            }}
          >
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '4px 6px', color: '#9ab1bd' }}>
                  Palo
                </th>
                {RANKS_ORDER.map((r) => (
                  <th
                    key={r}
                    style={{
                      padding: '4px 4px',
                      fontFamily: 'var(--font-arcade)',
                      fontSize: '1.1rem',
                      color: '#dfebf2',
                    }}
                  >
                    {RANK_SHORT_LABELS[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SUITS_ORDER.map((s) => {
                const meta = SUIT_VISUALS[s];
                return (
                  <tr key={s}>
                    <td
                      style={{
                        textAlign: 'left',
                        padding: '5px 6px',
                        fontWeight: 900,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {meta.symbol} {meta.name}
                    </td>
                    {RANKS_ORDER.map((r) => {
                      const list = summary.matrix[s][r];
                      const hasSpecial = list.some(
                        (c) =>
                          c.enhancement !== 'NONE' ||
                          c.edition !== 'NONE' ||
                          c.seal !== 'NONE'
                      );
                      return (
                        <td
                          key={r}
                          style={{
                            padding: '4px 3px',
                          }}
                        >
                          <div
                            style={{
                              minWidth: 26,
                              height: 26,
                              borderRadius: 6,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontFamily: 'var(--font-arcade)',
                              fontSize: '1.1rem',
                              background:
                                list.length === 0
                                  ? 'rgba(255,255,255,0.03)'
                                  : hasSpecial
                                    ? 'rgba(245, 184, 46, 0.25)'
                                    : 'rgba(0, 157, 255, 0.22)',
                              border:
                                list.length === 0
                                  ? '1px solid rgba(255,255,255,0.06)'
                                  : hasSpecial
                                    ? '1.5px solid var(--balatro-gold)'
                                    : '1px solid rgba(0, 157, 255, 0.45)',
                              color:
                                list.length === 0
                                  ? 'rgba(255,255,255,0.2)'
                                  : '#ffffff',
                            }}
                          >
                            {list.length}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Visual Compact Card Grid */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            justifyContent: 'center',
            padding: '4px 2px',
          }}
        >
          {cards.map((card) => (
            <PlayingCardView
              key={card.id}
              card={{ ...card, faceDown: false }}
              highContrastCards={highContrastCards}
              compact
              interactive={false}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default DeckViewerModal;
