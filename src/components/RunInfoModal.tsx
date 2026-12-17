import { useState } from 'react';
import { Copy, Check, Layers, Sparkles, Tag, Ticket, X } from 'lucide-react';
import type { PokerHandId, RunState } from '../types/game';
import {
  DECKS_BY_ID,
  POKER_HANDS,
  SKIP_TAGS_BY_ID,
  STAKES_BY_ID,
  VOUCHERS_BY_ID,
} from '../data';
import {
  RANK_SHORT_LABELS,
  SUIT_VISUALS,
  formatMult,
  formatScore,
} from './uiHelpers';

export interface RunInfoModalProps {
  state: RunState;
  onClose: () => void;
}

type RunInfoTab = 'HANDS' | 'VOUCHERS' | 'TAGS_STATS';

export function RunInfoModal({ state, onClose }: RunInfoModalProps) {
  const [tab, setTab] = useState<RunInfoTab>('HANDS');
  const [hoveredHandId, setHoveredHandId] = useState<PokerHandId>('FLUSH');
  const [copiedSeed, setCopiedSeed] = useState(false);

  const deckDef = DECKS_BY_ID[state.deckId];
  const stakeDef = STAKES_BY_ID[state.stakeId];
  const hoveredHandDef = POKER_HANDS.find((h) => h.id === hoveredHandId);

  const handleCopySeed = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(state.seed).catch(() => {});
      setCopiedSeed(true);
      window.setTimeout(() => setCopiedSeed(false), 1500);
    }
  };

  return (
    <div className="balatro-modal-backdrop" onClick={onClose}>
      <div
        className="balatro-panel balatro-modal balatro-scroll"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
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
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-pixel)',
              fontSize: '0.98rem',
              color: '#ffffff',
            }}
          >
            INFORMACIÓN DE LA PARTIDA
          </h2>
          <button
            type="button"
            className="balatro-btn"
            onClick={onClose}
            style={{ padding: '6px 10px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`balatro-btn ${tab === 'HANDS' ? 'balatro-btn--blue' : ''}`}
            onClick={() => setTab('HANDS')}
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
          >
            <Sparkles size={15} />
            Manos de Póker
          </button>
          <button
            type="button"
            className={`balatro-btn ${tab === 'VOUCHERS' ? 'balatro-btn--gold' : ''}`}
            onClick={() => setTab('VOUCHERS')}
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
          >
            <Ticket size={15} />
            Vales ({state.vouchers.length})
          </button>
          <button
            type="button"
            className={`balatro-btn ${tab === 'TAGS_STATS' ? 'balatro-btn--purple' : ''}`}
            onClick={() => setTab('TAGS_STATS')}
            style={{ padding: '8px 14px', fontSize: '0.8rem' }}
          >
            <Tag size={15} />
            Etiquetas, Baraja y Pozo
          </button>
        </div>

        {/* Tab 1: Poker Hands Levels */}
        {tab === 'HANDS' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.45fr) minmax(240px, 0.9fr)',
              gap: 14,
              alignItems: 'start',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {POKER_HANDS.map((def) => {
                const lvl = state.handLevels[def.id];
                const isSecretLocked = def.isSecret && !lvl?.unlocked;
                const isSelected = hoveredHandId === def.id;

                return (
                  <div
                    key={def.id}
                    onMouseEnter={() => !isSecretLocked && setHoveredHandId(def.id)}
                    onClick={() => !isSecretLocked && setHoveredHandId(def.id)}
                    className="balatro-panel--inset"
                    style={{
                      padding: '7px 10px',
                      display: 'grid',
                      gridTemplateColumns: '58px minmax(0, 1fr) 128px 66px',
                      alignItems: 'center',
                      gap: 8,
                      cursor: isSecretLocked ? 'default' : 'pointer',
                      borderColor: isSelected ? 'var(--balatro-gold)' : undefined,
                      opacity: isSecretLocked ? 0.45 : 1,
                    }}
                  >
                    <span className="neon-badge badge-planet" style={{ fontSize: '0.68rem' }}>
                      Nv.{lvl?.level ?? 1}
                    </span>

                    <span style={{ fontWeight: 800, fontSize: '0.86rem' }}>
                      {isSecretLocked ? '??? (Mano Secreta)' : def.name}
                    </span>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        fontFamily: 'var(--font-arcade)',
                        fontSize: '1.25rem',
                      }}
                    >
                      <span
                        style={{
                          background: 'var(--balatro-blue)',
                          padding: '1px 6px',
                          borderRadius: 5,
                          minWidth: 44,
                          textAlign: 'right',
                        }}
                      >
                        {formatScore(lvl?.chips ?? def.baseChips)}
                      </span>
                      <span style={{ color: 'var(--balatro-red)', fontSize: '0.9rem' }}>×</span>
                      <span
                        style={{
                          background: 'var(--balatro-red)',
                          padding: '1px 6px',
                          borderRadius: 5,
                          minWidth: 34,
                          textAlign: 'left',
                        }}
                      >
                        {formatMult(lvl?.mult ?? def.baseMult)}
                      </span>
                    </div>

                    <span
                      style={{
                        textAlign: 'right',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: '#b7cbd6',
                      }}
                    >
                      #{lvl?.playedCount ?? 0}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Right Example Inspector */}
            {hoveredHandDef && (
              <div
                className="balatro-panel--inset"
                style={{
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 900, fontSize: '1.05rem', color: '#fff' }}>
                  {hoveredHandDef.name}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#c8dae3', lineHeight: 1.35 }}>
                  {hoveredHandDef.description}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#8deeff', fontWeight: 700 }}>
                  Por nivel: +{hoveredHandDef.levelUpChips} Fichas y +
                  {hoveredHandDef.levelUpMult} Multi
                </div>

                {/* Example Mini Cards */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 5,
                    paddingTop: 6,
                    flexWrap: 'wrap',
                  }}
                >
                  {hoveredHandDef.exampleCards.map((c, idx) => {
                    const suit = SUIT_VISUALS[c.suit];
                    return (
                      <div
                        key={idx}
                        style={{
                          width: 40,
                          height: 56,
                          borderRadius: 6,
                          background: '#fffdf7',
                          color: suit.highContrastColor,
                          border: c.scoring
                            ? '2px solid var(--balatro-gold)'
                            : '2px solid #3c4852',
                          opacity: c.scoring ? 1 : 0.48,
                          transform: c.scoring ? 'translateY(-4px)' : undefined,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: 'var(--font-arcade)',
                          fontSize: '1.15rem',
                          fontWeight: 900,
                          lineHeight: 0.95,
                        }}
                      >
                        <span>{RANK_SHORT_LABELS[c.rank]}</span>
                        <span style={{ fontSize: '0.9rem' }}>{suit.symbol}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Owned Vouchers */}
        {tab === 'VOUCHERS' && (
          <div>
            {state.vouchers.length === 0 ? (
              <div
                className="balatro-panel--inset"
                style={{
                  padding: 24,
                  textAlign: 'center',
                  color: '#9db3bf',
                  fontWeight: 700,
                }}
              >
                Todavía no has comprado ningún Vale en esta partida.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: 10,
                }}
              >
                {state.vouchers.map((vid) => {
                  const def = VOUCHERS_BY_ID[vid];
                  if (!def) return null;
                  return (
                    <div
                      key={vid}
                      className="balatro-panel balatro-panel--gold"
                      style={{ padding: 12 }}
                    >
                      <div style={{ fontWeight: 900, fontSize: '0.94rem' }}>
                        {def.name}
                      </div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: '#e6d8b5',
                          marginTop: 4,
                        }}
                      >
                        {def.description}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Tags, Deck, Stake & Run Stats */}
        {tab === 'TAGS_STATS' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              <div className="balatro-panel--inset" style={{ padding: 12 }}>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    color: '#9ab1bd',
                    textTransform: 'uppercase',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Layers size={13} /> Baraja Activa
                </div>
                <div style={{ fontWeight: 900, fontSize: '1rem', marginTop: 4 }}>
                  {deckDef?.name ?? state.deckId}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#c8d9e2', marginTop: 4 }}>
                  {deckDef?.description}
                </div>
              </div>

              <div className="balatro-panel--inset" style={{ padding: 12 }}>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    color: '#9ab1bd',
                    textTransform: 'uppercase',
                  }}
                >
                  Pozo / Dificultad
                </div>
                <div style={{ fontWeight: 900, fontSize: '1rem', marginTop: 4 }}>
                  {stakeDef?.name ?? state.stakeId}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#c8d9e2', marginTop: 4 }}>
                  {stakeDef?.description}
                </div>
              </div>

              <div className="balatro-panel--inset" style={{ padding: 12 }}>
                <div
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    color: '#9ab1bd',
                    textTransform: 'uppercase',
                  }}
                >
                  Semilla de la Partida
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 6,
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-arcade)',
                      fontSize: '1.45rem',
                      color: '#ffe07d',
                    }}
                  >
                    {state.seed}
                  </span>
                  <button
                    type="button"
                    className="balatro-btn"
                    onClick={handleCopySeed}
                    style={{ padding: '5px 9px', fontSize: '0.7rem' }}
                  >
                    {copiedSeed ? <Check size={13} /> : <Copy size={13} />}
                    {copiedSeed ? 'Copiada' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>

            {/* Active Skip Tags */}
            <div className="balatro-panel--inset" style={{ padding: 12 }}>
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#9ab1bd',
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                Etiquetas en Cola ({state.tags.length})
              </div>
              {state.tags.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#89a0ad' }}>
                  Ninguna etiqueta pendiente.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {state.tags.map((t) => {
                    const def = SKIP_TAGS_BY_ID[t.tagId];
                    if (!def) return null;
                    return (
                      <div
                        key={t.instanceId}
                        className="balatro-panel"
                        style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                      >
                        <strong style={{ color: '#ffe07d' }}>{def.name}:</strong>{' '}
                        {def.description}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Run Stats */}
            <div
              className="balatro-panel--inset"
              style={{
                padding: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 8,
                textAlign: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '0.68rem', color: '#9ab1bd' }}>MEJOR MANO</div>
                <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.45rem', color: '#75d3ff' }}>
                  {formatScore(state.stats.bestHandScore)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#9ab1bd' }}>MANOS JUGADAS</div>
                <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.45rem' }}>
                  {state.stats.handsPlayedTotal}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#9ab1bd' }}>TAROTS USADOS</div>
                <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.45rem', color: '#c496ff' }}>
                  {state.stats.tarotsUsedCount}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.68rem', color: '#9ab1bd' }}>CIEGAS OMITIDAS</div>
                <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.45rem', color: '#ffe07d' }}>
                  {state.stats.blindsSkippedTotal}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default RunInfoModal;
