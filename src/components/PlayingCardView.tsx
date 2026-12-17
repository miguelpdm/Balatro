import { useState, type CSSProperties, type DragEvent, type MouseEvent } from 'react';
import { Bell, ChevronLeft, ChevronRight } from 'lucide-react';
import type { CardInstance, ScoreEvent } from '../types/game';
import { getCardBaseChips } from '../engine';
import { soundEngine } from '../audio/soundEngine';
import { HoverTooltip, TooltipCard } from './TooltipCard';
import {
  EDITION_DISPLAY,
  ENHANCEMENT_DISPLAY,
  RANK_NAMES_ES,
  RANK_SHORT_LABELS,
  SEAL_DISPLAY,
  SUIT_VISUALS,
  getScoreBadgeClass,
} from './uiHelpers';

export interface PlayingCardViewProps {
  card: CardInstance;
  highContrastCards?: boolean;
  selected?: boolean;
  forcedSelected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  interactive?: boolean;
  rotationDeg?: number;
  activeScoreEvent?: ScoreEvent | null;
  shattered?: boolean;
  onClick?: () => void;
  canMoveLeft?: boolean;
  canMoveRight?: boolean;
  onMoveLeft?: () => void;
  onMoveRight?: () => void;
  draggable?: boolean;
  onDragStart?: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: DragEvent<HTMLDivElement>) => void;
  hideTooltip?: boolean;
}

export function PlayingCardView({
  card,
  highContrastCards = true,
  selected = false,
  forcedSelected = false,
  disabled = false,
  compact = false,
  interactive = true,
  rotationDeg = 0,
  activeScoreEvent = null,
  shattered = false,
  onClick,
  canMoveLeft = false,
  canMoveRight = false,
  onMoveLeft,
  onMoveRight,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  hideTooltip = false,
}: PlayingCardViewProps) {
  const [tilt, setTilt] = useState<{ x: number; y: number } | null>(null);
  const [hovered, setHovered] = useState(false);

  const isStone = card.enhancement === 'STONE';
  const suitMeta = SUIT_VISUALS[card.suit];
  const rankLabel = RANK_SHORT_LABELS[card.rank];
  const rankNameEs = RANK_NAMES_ES[card.rank];

  const enhInfo = ENHANCEMENT_DISPLAY[card.enhancement];
  const edInfo = EDITION_DISPLAY[card.edition];
  const sealInfo = SEAL_DISPLAY[card.seal];

  const suitColor = highContrastCards
    ? suitMeta.highContrastColor
    : suitMeta.standardColor;

  const isTriggered =
    activeScoreEvent !== null && activeScoreEvent.sourceCardId === card.id;

  const isXMultEvent =
    isTriggered && activeScoreEvent?.type === 'XMULT_APPLY';

  const classes = [
    'playing-card',
    !card.faceDown && !isStone ? suitMeta.cssClass : '',
    selected ? 'is-selected' : '',
    card.faceDown ? 'is-facedown' : '',
    card.debuffed ? 'is-debuffed' : '',
    !card.faceDown ? enhInfo.cssClass : '',
    !card.faceDown ? edInfo.cssClass : '',
    isTriggered && !isXMultEvent ? 'anim-score-pop' : '',
    isXMultEvent ? 'anim-xmult-flame' : '',
    shattered ? 'anim-card-shatter' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardStyle: CSSProperties = {
    ...(compact
      ? {
          width: 68,
          height: 96,
          padding: '4px 5px',
          borderRadius: 7,
        }
      : {}),
    color: !card.faceDown && !isStone ? suitColor : undefined,
    cursor: interactive && !disabled ? 'pointer' : 'default',
    ...(tilt
      ? ({
          '--tilt-x': `${tilt.x.toFixed(1)}deg`,
          '--tilt-y': `${tilt.y.toFixed(1)}deg`,
        } as CSSProperties)
      : {}),
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!interactive || disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: -py * 16, y: px * 16 });
  };

  const handleMouseEnter = () => {
    setHovered(true);
    if (interactive && !disabled) {
      soundEngine.playCardHover();
    }
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setTilt(null);
  };

  // Build Spanish tooltip
  const tooltipBadges: Array<{ label: string; className?: string }> = [];
  if (!card.faceDown) {
    if (card.enhancement !== 'NONE') {
      tooltipBadges.push({
        label: enhInfo.name,
        className: enhInfo.badgeClass,
      });
    }
    if (card.edition !== 'NONE') {
      tooltipBadges.push({
        label: `${edInfo.name} (${edInfo.description})`,
        className: edInfo.badgeClass,
      });
    }
    if (card.seal !== 'NONE') {
      tooltipBadges.push({
        label: sealInfo.name,
        className: sealInfo.badgeClass,
      });
    }
  }

  const baseChips = getCardBaseChips(card);
  const descParts: string[] = [];
  if (card.faceDown) {
    descParts.push('Esta carta está boca abajo por el efecto de la Ciega Jefe.');
  } else {
    descParts.push(
      `+${baseChips} Fichas base${card.bonusChips > 0 ? ` (+${card.bonusChips} extra permanentes)` : ''}.`
    );
    if (card.enhancement !== 'NONE') {
      descParts.push(`${enhInfo.name}: ${enhInfo.description}.`);
    }
    if (card.seal !== 'NONE') {
      descParts.push(`${sealInfo.name}: ${sealInfo.description}.`);
    }
  }

  const warnings: string[] = [];
  if (card.debuffed) {
    warnings.push('Debilitada: no otorga fichas ni activa mejoras/sellos.');
  }
  if (forcedSelected) {
    warnings.push('Campana Cerúlea: selección obligatoria.');
  }

  const tooltipContent = (
    <TooltipCard
      title={
        card.faceDown
          ? 'Carta Boca Abajo'
          : isStone
            ? 'Carta de Piedra'
            : `${rankNameEs} de ${suitMeta.name}`
      }
      subtitle={card.faceDown || isStone ? undefined : suitMeta.symbol}
      badges={tooltipBadges}
      description={descParts.join(' ')}
      warnings={warnings}
    />
  );

  const showReorderControls =
    !compact && (canMoveLeft || canMoveRight) && (hovered || selected);

  const cardElement = (
    <div
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        transform: rotationDeg ? `rotate(${rotationDeg}deg)` : undefined,
        transition: 'transform 0.16s ease',
      }}
      draggable={draggable && !disabled}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Floating Score Event Badge during SCORING */}
      {isTriggered && activeScoreEvent && (
        <div
          key={`ev-${activeScoreEvent.stepIndex}`}
          className={`floating-score-badge ${getScoreBadgeClass(activeScoreEvent.badgeColor)}`}
          style={{
            background:
              activeScoreEvent.badgeColor === 'muted' ? '#3a4a54' : undefined,
          }}
        >
          {activeScoreEvent.badgeText}
        </div>
      )}

      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive && !disabled ? 0 : undefined}
        aria-pressed={selected}
        className={classes}
        style={cardStyle}
        onClick={() => {
          if (interactive && !disabled && onClick) {
            onClick();
          }
        }}
        onKeyDown={(e) => {
          if (interactive && !disabled && onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        {/* Wax Seal */}
        {!card.faceDown && card.seal !== 'NONE' && (
          <div
            className={`card-seal ${sealInfo.cssClass}`}
            title={sealInfo.name}
          />
        )}

        {/* Cerulean Bell Forced Selection Badge */}
        {forcedSelected && (
          <div
            style={{
              position: 'absolute',
              top: 4,
              left: '50%',
              transform: 'translateX(-50%)',
              background: '#009cfd',
              color: '#ffffff',
              borderRadius: 999,
              padding: '2px 5px',
              fontSize: '0.62rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 2,
              zIndex: 8,
              border: '1.5px solid #ffffff',
              boxShadow: '0 2px 6px rgba(0,0,0,0.6)',
            }}
            title="Seleccionada a la fuerza por Campana Cerúlea"
          >
            <Bell size={10} />
          </div>
        )}

        {card.faceDown ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: '66%',
                height: '66%',
                borderRadius: 6,
                border: '2px solid rgba(255, 245, 224, 0.72)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-pixel)',
                fontSize: compact ? '0.65rem' : '0.85rem',
                color: '#fff4de',
                textShadow: '0 2px 0 rgba(0,0,0,0.75)',
                background: 'rgba(18, 24, 34, 0.35)',
              }}
            >
              ?
            </div>
          </div>
        ) : isStone ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: compact ? '1.3rem' : '1.75rem',
                fontWeight: 900,
                color: '#eef4f8',
                textShadow: '0 2px 0 #1e242a',
              }}
            >
              +50
            </div>
            <div
              style={{
                fontSize: compact ? '0.58rem' : '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#cfd8df',
              }}
            >
              PIEDRA
            </div>
          </div>
        ) : (
          <>
            {/* Top-left corner index */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                lineHeight: 0.95,
                zIndex: 2,
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-arcade)',
                  fontSize: compact ? '1.2rem' : '1.55rem',
                  fontWeight: 900,
                  letterSpacing: '-0.02em',
                }}
              >
                {rankLabel}
              </span>
              <span style={{ fontSize: compact ? '0.8rem' : '1rem' }}>
                {suitMeta.symbol}
              </span>
            </div>

            {/* Center Art */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
                zIndex: 2,
              }}
            >
              <div
                style={{
                  fontSize: compact
                    ? card.rank >= 11
                      ? '1.55rem'
                      : '1.7rem'
                    : card.rank >= 11
                      ? '2.35rem'
                      : '2.55rem',
                  lineHeight: 1,
                  filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.12))',
                }}
              >
                {suitMeta.symbol}
              </div>
              {card.rank >= 11 && card.rank <= 13 && !compact && (
                <span
                  style={{
                    fontSize: '0.6rem',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    opacity: 0.78,
                    marginTop: -2,
                  }}
                >
                  {card.rank === 11 ? 'JOTA' : card.rank === 12 ? 'REINA' : 'REY'}
                </span>
              )}
            </div>

            {/* Bottom tags: Enhancement / Bonus Chips / Inverted corner */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                zIndex: 2,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {card.enhancement !== 'NONE' && !compact && (
                  <span
                    style={{
                      fontSize: '0.56rem',
                      fontWeight: 900,
                      textTransform: 'uppercase',
                      background: 'rgba(12, 18, 24, 0.84)',
                      color: '#ffffff',
                      padding: '1px 4px',
                      borderRadius: 4,
                      letterSpacing: '0.03em',
                    }}
                  >
                    {enhInfo.shortLabel}
                  </span>
                )}
                {card.bonusChips > 0 && !compact && (
                  <span
                    style={{
                      fontSize: '0.56rem',
                      fontWeight: 900,
                      background: 'var(--balatro-blue)',
                      color: '#ffffff',
                      padding: '1px 4px',
                      borderRadius: 4,
                    }}
                  >
                    +{card.bonusChips}
                  </span>
                )}
              </div>

              <span
                style={{
                  fontFamily: 'var(--font-arcade)',
                  fontSize: compact ? '0.95rem' : '1.15rem',
                  fontWeight: 900,
                  lineHeight: 0.9,
                  transform: 'rotate(180deg)',
                }}
              >
                {rankLabel}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Left / Right Hand Reorder Controls (crucial for Death, Hanging Chad, Photograph) */}
      {showReorderControls && (
        <div
          style={{
            position: 'absolute',
            bottom: -14,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: 4,
            zIndex: 35,
          }}
        >
          <button
            type="button"
            disabled={!canMoveLeft}
            onClick={(e) => {
              e.stopPropagation();
              onMoveLeft?.();
            }}
            title="Mover carta a la izquierda"
            style={{
              width: 22,
              height: 20,
              borderRadius: 5,
              border: '1.5px solid rgba(255,255,255,0.45)',
              background: '#1c2a33',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canMoveLeft ? 'pointer' : 'not-allowed',
              opacity: canMoveLeft ? 1 : 0.35,
              padding: 0,
            }}
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            disabled={!canMoveRight}
            onClick={(e) => {
              e.stopPropagation();
              onMoveRight?.();
            }}
            title="Mover carta a la derecha"
            style={{
              width: 22,
              height: 20,
              borderRadius: 5,
              border: '1.5px solid rgba(255,255,255,0.45)',
              background: '#1c2a33',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canMoveRight ? 'pointer' : 'not-allowed',
              opacity: canMoveRight ? 1 : 0.35,
              padding: 0,
            }}
          >
            <ChevronRight size={13} />
          </button>
        </div>
      )}
    </div>
  );

  if (hideTooltip) return cardElement;

  return (
    <HoverTooltip content={tooltipContent} placement="top">
      {cardElement}
    </HoverTooltip>
  );
}

export default PlayingCardView;
