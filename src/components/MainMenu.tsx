import { useState, type Dispatch } from 'react';
import {
  BookOpen,
  Dice5,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {
  DeckId,
  GameAction,
  RunState,
  StakeId,
} from '../types/game';
import { DECKS, DECKS_BY_ID, STAKES, STAKES_BY_ID } from '../data';
import type { ProfileStats } from '../engine';
import { soundEngine } from '../audio/soundEngine';
import { formatScore } from './uiHelpers';

export interface MainMenuProps {
  savedRun: RunState | null;
  profile: ProfileStats;
  dispatch: Dispatch<GameAction>;
  onOpenSettings: () => void;
}

export function MainMenu({
  savedRun,
  profile,
  dispatch,
  onOpenSettings,
}: MainMenuProps) {
  const [showNewRunSetup, setShowNewRunSetup] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<DeckId>('red');
  const [selectedStakeId, setSelectedStakeId] = useState<StakeId>('white');
  const [seedInput, setSeedInput] = useState('');

  const selectedDeck = DECKS_BY_ID[selectedDeckId] ?? DECKS[0];
  const selectedStake = STAKES_BY_ID[selectedStakeId] ?? STAKES[0];

  const savedDeckName = savedRun
    ? DECKS_BY_ID[savedRun.deckId]?.name ?? savedRun.deckId
    : '';
  const savedStakeName = savedRun
    ? STAKES_BY_ID[savedRun.stakeId]?.name ?? savedRun.stakeId
    : '';

  const handleStartNewRun = () => {
    soundEngine.unlock();
    soundEngine.playPackOpen();
    dispatch({
      type: 'START_RUN',
      deckId: selectedDeckId,
      stakeId: selectedStakeId,
      seed: seedInput.trim() || undefined,
    });
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        position: 'relative',
        zIndex: 2,
      }}
    >
      {/* Hero Logo + Decorative Floating Cards */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          marginBottom: 24,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            className="playing-card suit-spades anim-idle-bob"
            style={{
              width: 66,
              height: 92,
              transform: 'rotate(-11deg)',
              cursor: 'default',
            }}
          >
            <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.3rem', fontWeight: 900 }}>
              A♠
            </div>
            <div style={{ fontSize: '2rem', textAlign: 'center', lineHeight: 1 }}>♠</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <h1
              className="crt-aberration"
              style={{
                margin: 0,
                fontFamily: 'var(--font-pixel)',
                fontSize: 'clamp(2.2rem, 5vw, 4rem)',
                letterSpacing: '0.1em',
                color: '#ffffff',
                lineHeight: 1.05,
              }}
            >
              BALATRO
            </h1>
            <span
              className="neon-badge badge-xmult"
              style={{ fontSize: '0.78rem', padding: '4px 14px' }}
            >
              <Sparkles size={13} />
              EDICIÓN LOCAL · 100 COMODINES · 15 BARAJAS
            </span>
          </div>

          <div
            className="joker-card edition-polychrome anim-idle-bob"
            style={{
              width: 66,
              height: 92,
              transform: 'rotate(11deg)',
              cursor: 'default',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: '#ff94e8',
            }}
          >
            <div style={{ fontSize: '2rem', lineHeight: 1 }}>🃏</div>
            <div style={{ fontSize: '0.58rem', fontWeight: 900, marginTop: 4 }}>
              COMODÍN
            </div>
          </div>
        </div>
      </div>

      {/* Main Action Card */}
      <div
        className="balatro-panel"
        style={{
          width: 'min(540px, 94vw)',
          padding: '18px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Continue Active Run */}
        {savedRun && (
          <button
            type="button"
            className="balatro-btn balatro-btn--green"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playBuy();
              dispatch({ type: 'LOAD_SAVED_RUN', state: savedRun });
            }}
            style={{
              width: '100%',
              padding: '13px 16px',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '1.05rem' }}>
              <RotateCcw size={18} />
              Continuar Partida
            </span>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                textTransform: 'none',
                color: '#eaffef',
              }}
            >
              {savedDeckName} · {savedStakeName} · Apuesta {savedRun.ante}
              {savedRun.isEndless ? ' ∞' : '/8'} · ${savedRun.money}
            </span>
          </button>
        )}

        {/* Primary Menu Buttons */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="balatro-btn balatro-btn--blue"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playCardSelect();
              setShowNewRunSetup(true);
            }}
            style={{
              gridColumn: '1 / -1',
              padding: '14px 18px',
              fontSize: '1.08rem',
            }}
          >
            <Play size={19} />
            Nueva Partida
          </button>

          <button
            type="button"
            className="balatro-btn balatro-btn--purple"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playCardSelect();
              dispatch({ type: 'OPEN_COLLECTION', returnPhase: 'MENU' });
            }}
            style={{ padding: '11px 14px' }}
          >
            <BookOpen size={17} />
            Colección
          </button>

          <button
            type="button"
            className="balatro-btn balatro-btn--orange"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playCardSelect();
              onOpenSettings();
            }}
            style={{ padding: '11px 14px' }}
          >
            <Settings size={17} />
            Ajustes
          </button>
        </div>

        {/* Profile Stats Strip */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: '10px 12px',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 8,
            textAlign: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.66rem', color: '#9ab1bd', fontWeight: 800 }}>
              PARTIDAS
            </div>
            <div style={{ fontFamily: 'var(--font-arcade)', fontSize: '1.45rem' }}>
              {profile.gamesPlayed}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.66rem', color: '#9ab1bd', fontWeight: 800 }}>
              VICTORIAS
            </div>
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.45rem',
                color: 'var(--balatro-gold)',
              }}
            >
              {profile.wins}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.66rem', color: '#9ab1bd', fontWeight: 800 }}>
              MEJOR MANO
            </div>
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.45rem',
                color: '#75d3ff',
              }}
            >
              {formatScore(profile.bestHandScore)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '0.66rem', color: '#9ab1bd', fontWeight: 800 }}>
              MAYOR ANTE
            </div>
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.45rem',
                color: '#ff968f',
              }}
            >
              {profile.highestAnte}
            </div>
          </div>
        </div>
      </div>

      {/* New Run Setup Modal (15 Decks + 8 Stakes + Custom Seed) */}
      {showNewRunSetup && (
        <div
          className="balatro-modal-backdrop"
          onClick={() => setShowNewRunSetup(false)}
        >
          <div
            className="balatro-panel balatro-modal balatro-scroll"
            style={{
              width: 'min(1040px, 95vw)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Trophy size={22} color="#f5b82e" />
                <h2
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-pixel)',
                    fontSize: '1rem',
                    color: '#ffffff',
                  }}
                >
                  CONFIGURAR NUEVA PARTIDA
                </h2>
              </div>

              <button
                type="button"
                className="balatro-btn"
                onClick={() => setShowNewRunSetup(false)}
                style={{ padding: '6px 10px' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Deck Selection Grid (All 15 Decks) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: '#c2d5df',
                }}
              >
                <span>1. Elige una Baraja ({DECKS.length} disponibles)</span>
                <span style={{ color: '#ffe07d' }}>{selectedDeck.name}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                  gap: 8,
                }}
              >
                {DECKS.map((deck) => {
                  const active = deck.id === selectedDeckId;
                  return (
                    <button
                      key={deck.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playCardSelect();
                        setSelectedDeckId(deck.id);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '9px 10px',
                        borderRadius: 10,
                        border: active
                          ? '3px solid var(--balatro-gold)'
                          : `2px solid ${deck.accentColor}88`,
                        background: active
                          ? `linear-gradient(155deg, ${deck.accentColor}55 0%, #192630 100%)`
                          : `linear-gradient(155deg, ${deck.accentColor}26 0%, #121c24 100%)`,
                        boxShadow: active
                          ? '0 0 16px rgba(245, 184, 46, 0.45)'
                          : '0 3px 0 rgba(0,0,0,0.6)',
                        color: '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <span style={{ fontWeight: 900, fontSize: '0.84rem' }}>
                          {deck.name}
                        </span>
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: deck.accentColor,
                            border: '1.5px solid #fff',
                            flexShrink: 0,
                          }}
                        />
                      </div>
                      <span
                        style={{
                          fontSize: '0.7rem',
                          color: '#d2e0e8',
                          lineHeight: 1.25,
                        }}
                      >
                        {deck.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stake Selection Row (All 8 Stakes) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: '#c2d5df',
                }}
              >
                <span>2. Elige el Pozo / Dificultad ({STAKES.length} pozos)</span>
                <span style={{ color: '#ffe07d' }}>{selectedStake.name}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))',
                  gap: 8,
                }}
              >
                {STAKES.map((stake) => {
                  const active = stake.id === selectedStakeId;
                  return (
                    <button
                      key={stake.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playCardSelect();
                        setSelectedStakeId(stake.id);
                      }}
                      style={{
                        padding: '8px 8px',
                        borderRadius: 10,
                        border: active
                          ? '3px solid var(--balatro-gold)'
                          : '2px solid rgba(255,255,255,0.2)',
                        background: active
                          ? 'rgba(245, 184, 46, 0.2)'
                          : 'rgba(14, 22, 28, 0.85)',
                        color: '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        textAlign: 'center',
                      }}
                    >
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: stake.color,
                          border: '3px dashed rgba(255,255,255,0.75)',
                          boxShadow: '0 2px 6px rgba(0,0,0,0.6)',
                        }}
                      />
                      <span style={{ fontWeight: 800, fontSize: '0.74rem' }}>
                        {stake.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                className="balatro-panel--inset"
                style={{
                  padding: '8px 12px',
                  fontSize: '0.8rem',
                  color: '#dfeaf0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  <strong>{selectedStake.name}:</strong> {selectedStake.description}
                </span>
                <span className="neon-badge badge-chips">
                  Escalado Nivel {selectedStake.scalingTier}
                </span>
              </div>
            </div>

            {/* Optional Custom Seed + Launch Button */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                paddingTop: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flex: 1,
                  minWidth: 220,
                }}
              >
                <Dice5 size={18} color="#9ec2d4" />
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
                  placeholder="Semilla opcional (ej. BALATRO77)"
                  maxLength={20}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 8,
                    border: '2px solid #3a4f59',
                    background: '#0d151a',
                    color: '#ffffff',
                    fontFamily: 'var(--font-ui)',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    outline: 'none',
                  }}
                />
              </div>

              <button
                type="button"
                className="balatro-btn balatro-btn--green"
                onClick={handleStartNewRun}
                style={{ padding: '12px 26px', fontSize: '1rem' }}
              >
                <Play size={18} />
                ¡Comenzar Partida!
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MainMenu;
