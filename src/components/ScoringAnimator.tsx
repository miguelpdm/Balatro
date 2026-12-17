import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import { FastForward, Flame } from 'lucide-react';
import type {
  AnimationSpeed,
  GameAction,
  RunState,
  ScoreEvent,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { PlayingCardView } from './PlayingCardView';
import { formatMult, formatScore } from './uiHelpers';

export interface ScoringPlaybackState {
  isScoring: boolean;
  activeEvent: ScoreEvent | null;
  liveChips: number;
  liveMult: number;
  liveHandScore: number | null;
  shatteredCardIds: Set<string>;
  stepNumber: number;
  totalSteps: number;
  skipAnimation: () => void;
}

/**
 * Choreographs step-by-step Balatro scoring animation synchronized across
 * LeftSidebarHud, JokerTray, Played Cards, Held Cards, and Web Audio SFX.
 */
export function useScoringPlayback(
  state: RunState,
  gameSpeed: AnimationSpeed,
  dispatch: Dispatch<GameAction>
): ScoringPlaybackState {
  const isScoring =
    state.phase === 'SCORING' && state.lastScoreBreakdown !== null;
  const breakdown = state.lastScoreBreakdown;

  const [eventIdx, setEventIdx] = useState<number>(-1);
  const [showTotalBurst, setShowTotalBurst] = useState<boolean>(false);
  const [shatteredCardIds, setShatteredCardIds] = useState<Set<string>>(
    () => new Set()
  );

  const finishedRef = useRef<boolean>(false);

  const finishOnce = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    dispatch({ type: 'FINISH_SCORING_ANIMATION' });
  }, [dispatch]);

  // Reset playback whenever a new SCORING phase starts
  useEffect(() => {
    if (!isScoring || !breakdown) {
      finishedRef.current = false;
      setEventIdx(-1);
      setShowTotalBurst(false);
      setShatteredCardIds(new Set());
      return;
    }

    finishedRef.current = false;
    setEventIdx(-1);
    setShowTotalBurst(false);
    setShatteredCardIds(new Set());

    const events = breakdown.events;
    const stepMs = Math.max(95, Math.round(600 / gameSpeed));
    const finishPauseMs = Math.max(280, Math.round(780 / gameSpeed));

    if (events.length === 0) {
      const t = window.setTimeout(() => finishOnce(), finishPauseMs);
      return () => window.clearTimeout(t);
    }

    let current = 0;
    let timerId: number | null = null;

    const triggerEventAudio = (ev: ScoreEvent) => {
      switch (ev.type) {
        case 'CHIPS_ADD':
          soundEngine.playChipTick(ev.comboIndex);
          break;
        case 'MULT_ADD':
        case 'JOKER_SCALE':
          soundEngine.playMultTick(ev.comboIndex);
          break;
        case 'XMULT_APPLY':
          soundEngine.playXMultHit(ev.comboIndex, ev.deltaValue ?? 1.5);
          break;
        case 'MONEY_CHANGE':
          soundEngine.playCoin();
          break;
        case 'RETRIGGER':
          soundEngine.playRetrigger(ev.comboIndex);
          break;
        case 'GLASS_SHATTER':
          soundEngine.playGlassShatter();
          if (ev.sourceCardId) {
            setShatteredCardIds((prev) => {
              const next = new Set(prev);
              next.add(ev.sourceCardId!);
              return next;
            });
          }
          break;
        case 'CARD_DEBUFFED':
        case 'BOSS_EFFECT':
          soundEngine.playDebuff();
          break;
        case 'LEVEL_UP':
          soundEngine.playPlanetLevelUp();
          break;
        case 'PLASMA_BALANCE':
          soundEngine.playXMultHit(ev.comboIndex + 3, 2.5);
          break;
        case 'HAND_TOTAL':
          soundEngine.playChipTick(ev.comboIndex + 5);
          break;
        default:
          break;
      }
    };

    const advance = () => {
      if (finishedRef.current) return;
      if (current < events.length) {
        const ev = events[current];
        setEventIdx(current);
        triggerEventAudio(ev);
        current += 1;
        timerId = window.setTimeout(advance, stepMs);
      } else {
        setShowTotalBurst(true);
        if (breakdown.shatteredCardIds.length > 0) {
          setShatteredCardIds(new Set(breakdown.shatteredCardIds));
        }
        timerId = window.setTimeout(() => {
          finishOnce();
        }, finishPauseMs);
      }
    };

    // Start first step quickly
    timerId = window.setTimeout(advance, Math.min(180, stepMs));

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [isScoring, breakdown, gameSpeed, finishOnce]);

  // Spacebar shortcut to skip scoring animation
  useEffect(() => {
    if (!isScoring) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        finishOnce();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isScoring, finishOnce]);

  const activeEvent =
    isScoring && breakdown && eventIdx >= 0 && eventIdx < breakdown.events.length
      ? breakdown.events[eventIdx]
      : null;

  const liveChips = !breakdown
    ? 0
    : showTotalBurst
      ? breakdown.finalChips
      : activeEvent
        ? activeEvent.chipsAfter
        : breakdown.initialChips;

  const liveMult = !breakdown
    ? 0
    : showTotalBurst
      ? breakdown.finalMult
      : activeEvent
        ? activeEvent.multAfter
        : breakdown.initialMult;

  return {
    isScoring,
    activeEvent,
    liveChips,
    liveMult,
    liveHandScore: showTotalBurst && breakdown ? breakdown.handScore : null,
    shatteredCardIds,
    stepNumber: Math.max(0, eventIdx + 1),
    totalSteps: breakdown?.events.length ?? 0,
    skipAnimation: finishOnce,
  };
}

export interface ScoringArenaProps {
  state: RunState;
  playback: ScoringPlaybackState;
  highContrastCards: boolean;
}

export function ScoringAnimator({
  state,
  playback,
  highContrastCards,
}: ScoringArenaProps) {
  const breakdown = state.lastScoreBreakdown;
  if (!breakdown) return null;

  const scoringIdSet = new Set(breakdown.evaluatedHand.scoringCardIds);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 14,
        position: 'relative',
      }}
    >
      {/* Disallowed by Boss Banner */}
      {breakdown.disallowedByBoss && (
        <div
          className="balatro-panel balatro-panel--boss anim-score-pop"
          style={{
            padding: '10px 18px',
            textAlign: 'center',
            fontWeight: 900,
            color: '#ffd2cf',
            fontSize: '1rem',
          }}
        >
          ⚠ {breakdown.disallowedReason || 'Mano anulada por la Ciega Jefe (0 fichas)'}
        </div>
      )}

      {/* Final Hand Score Burst */}
      {playback.liveHandScore !== null ? (
        <div
          className="balatro-panel balatro-panel--gold anim-xmult-flame"
          style={{
            padding: '10px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <Flame size={24} color="#ff8a24" />
          <div
            style={{
              fontFamily: 'var(--font-arcade)',
              fontSize: '2.4rem',
              lineHeight: 1,
              color: '#fff4c4',
              textShadow: '0 3px 0 #000',
            }}
          >
            +{formatScore(playback.liveHandScore)}
          </div>
          {breakdown.plasmaBalanced && (
            <span className="neon-badge badge-tarot">Plasma Equilibrado</span>
          )}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            minHeight: 34,
          }}
        >
          {playback.activeEvent && (
            <span
              className="neon-badge badge-chips"
              style={{ fontSize: '0.8rem', padding: '4px 12px' }}
            >
              {playback.activeEvent.badgeText} · {formatScore(playback.liveChips)} ×{' '}
              {formatMult(playback.liveMult)}
            </span>
          )}
        </div>
      )}

      {/* Played Cards Row */}
      <div
        className="card-fan"
        style={{
          gap: 12,
          padding: '12px 16px',
        }}
      >
        {state.playedCards.map((card) => {
          const isScoringCard = scoringIdSet.has(card.id);
          return (
            <div
              key={card.id}
              style={{
                transform: isScoringCard ? 'translateY(-10px)' : 'translateY(8px)',
                opacity: isScoringCard ? 1 : 0.62,
                transition: 'transform 0.2s ease, opacity 0.2s ease',
              }}
            >
              <PlayingCardView
                card={card}
                highContrastCards={highContrastCards}
                interactive={false}
                activeScoreEvent={playback.activeEvent}
                shattered={playback.shatteredCardIds.has(card.id)}
              />
            </div>
          );
        })}
      </div>

      {/* Skip Animation Control */}
      <button
        type="button"
        className="balatro-btn"
        onClick={playback.skipAnimation}
        style={{
          padding: '6px 14px',
          fontSize: '0.78rem',
        }}
      >
        <FastForward size={14} />
        Saltar animación (Espacio)
      </button>
    </div>
  );
}

export default ScoringAnimator;
