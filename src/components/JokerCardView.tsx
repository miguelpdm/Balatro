import type { CSSProperties } from 'react';
import { Lock, Clock, DollarSign } from 'lucide-react';
import type { JokerDef, JokerInstance, RunState, ScoreEvent } from '../types/game';
import { JOKERS_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { HoverTooltip, TooltipCard } from './TooltipCard';
import {
  EDITION_DISPLAY,
  RARITY_DISPLAY,
  getJokerLiveBonusText,
  getScoreBadgeClass,
} from './uiHelpers';

export interface JokerCardViewProps {
  joker?: JokerInstance;
  defOverride?: JokerDef;
  state?: RunState | null;
  activeScoreEvent?: ScoreEvent | null;
  compact?: boolean;
  onClick?: () => void;
  hideTooltip?: boolean;
}

const RARITY_BORDER: Record<JokerDef['rarity'], string> = {
  COMMON: '#4dafff',
  UNCOMMON: '#38d16a',
  RARE: '#ff5d52',
  LEGENDARY: '#f7c143',
};

export function JokerCardView({
  joker,
  defOverride,
  state,
  activeScoreEvent = null,
  compact = false,
  onClick,
  hideTooltip = false,
}: JokerCardViewProps) {
  const def: JokerDef | undefined =
    defOverride ?? (joker ? JOKERS_BY_ID[joker.defId] : undefined);

  if (!def) return null;

  const isFaceDown = Boolean(joker?.faceDown);
  const isDebuffed = Boolean(joker?.debuffed);
  const edition = joker?.edition ?? 'NONE';
  const edInfo = EDITION_DISPLAY[edition];
  const rarityInfo = RARITY_DISPLAY[def.rarity];

  const isDirectTrigger =
    Boolean(joker && activeScoreEvent) &&
    activeScoreEvent?.sourceJokerInstanceId === joker?.instanceId;
  const isCopiedTrigger =
    Boolean(joker && activeScoreEvent) &&
    activeScoreEvent?.copiedByJokerInstanceId === joker?.instanceId;
  const isTriggered = isDirectTrigger || isCopiedTrigger;

  const liveBonus = joker && !isFaceDown ? getJokerLiveBonusText(joker, state) : null;

  const accent = def.accentColor || RARITY_BORDER[def.rarity];
  const symbol = def.symbol || '🃏';

  const cardClasses = [
    'joker-card',
    !isFaceDown ? edInfo.cssClass : '',
    isDebuffed ? 'is-debuffed' : '',
    isTriggered ? 'anim-joker-trigger' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardStyle: CSSProperties = {
    ...(compact ? { width: 78, height: 110 } : {}),
    borderColor: isFaceDown ? '#fda200' : accent,
    background: isFaceDown
      ? 'repeating-linear-gradient(135deg, #6e4500 0px, #6e4500 7px, #472a00 7px, #472a00 14px)'
      : `linear-gradient(165deg, ${accent}33 0%, #1d2932 45%, #11181f 100%)`,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: compact ? '5px 5px' : '6px 6px',
  };

  // Tooltip details
  const badges: Array<{ label: string; className?: string }> = [];
  if (!isFaceDown) {
    badges.push({ label: rarityInfo.label, className: rarityInfo.cssClass });
    if (edition !== 'NONE') {
      badges.push({
        label: `${edInfo.name} (${edInfo.description})`,
        className: edInfo.badgeClass,
      });
    }
    if (joker?.eternal) {
      badges.push({ label: 'Eterno', className: 'badge-tarot' });
    }
    if (joker?.perishable) {
      badges.push({
        label: `Perecedero (${joker.perishableRoundsLeft ?? 0}r)`,
        className: 'badge-planet',
      });
    }
    if (joker?.rental) {
      badges.push({ label: 'Alquiler -$3/ronda', className: 'badge-money' });
    }
  }

  const warnings: string[] = [];
  if (isDebuffed) {
    warnings.push('Deshabilitado: no se activa en esta mano.');
  }
  if (joker?.eternal) {
    warnings.push('No se puede vender ni destruir.');
  }

  const tooltip = (
    <TooltipCard
      title={isFaceDown ? 'Comodín Oculto' : def.name}
      subtitle={isFaceDown ? 'Bellota Ámbar' : def.englishName}
      badges={badges}
      description={
        isFaceDown
          ? 'Volteado boca abajo por Bellota Ámbar. Aún puedes arrastrarlo o reordenarlo.'
          : def.description
      }
      dynamicHighlight={
        liveBonus ? { label: liveBonus.text, className: liveBonus.badgeClass } : null
      }
      warnings={warnings}
      footer={
        joker
          ? `Valor de venta: $${joker.sellValue}`
          : `Coste base: $${def.cost}`
      }
      accentColor={accent}
    />
  );

  const cardNode = (
    <div style={{ position: 'relative', display: 'inline-flex' }}>
      {/* Floating Score Event Badge */}
      {isTriggered && activeScoreEvent && (
        <div
          key={`jev-${activeScoreEvent.stepIndex}-${joker?.instanceId}`}
          className={`floating-score-badge ${getScoreBadgeClass(activeScoreEvent.badgeColor)}`}
          style={{
            background:
              activeScoreEvent.badgeColor === 'muted' ? '#3a4a54' : undefined,
          }}
        >
          {isCopiedTrigger && !isDirectTrigger
            ? '¡Copia!'
            : activeScoreEvent.badgeText}
        </div>
      )}

      <div
        className={cardClasses}
        style={cardStyle}
        onClick={onClick}
        onMouseEnter={() => soundEngine.playCardHover()}
      >
        {/* Top Stickers Row */}
        {!isFaceDown && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 3,
              zIndex: 3,
            }}
          >
            <span
              className={rarityInfo.cssClass}
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,0.7)',
                flexShrink: 0,
              }}
              title={rarityInfo.label}
            />
            <div style={{ display: 'flex', gap: 2 }}>
              {joker?.eternal && (
                <span
                  title="Eterno"
                  style={{
                    background: '#7b35d6',
                    borderRadius: 4,
                    padding: '1px 3px',
                    display: 'inline-flex',
                  }}
                >
                  <Lock size={9} />
                </span>
              )}
              {joker?.perishable && (
                <span
                  title={`Perecedero: ${joker.perishableRoundsLeft ?? 0} rondas`}
                  style={{
                    background: '#0e788a',
                    borderRadius: 4,
                    padding: '1px 3px',
                    fontSize: '0.58rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Clock size={8} />
                  {joker.perishableRoundsLeft ?? 0}
                </span>
              )}
              {joker?.rental && (
                <span
                  title="Alquiler (-$3 al final de ronda)"
                  style={{
                    background: '#c4860a',
                    color: '#160f00',
                    borderRadius: 4,
                    padding: '1px 2px',
                    display: 'inline-flex',
                  }}
                >
                  <DollarSign size={9} />
                </span>
              )}
            </div>
          </div>
        )}

        {/* Center Emblem */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            zIndex: 2,
            gap: 2,
          }}
        >
          {isFaceDown ? (
            <>
              <div
                style={{
                  fontFamily: 'var(--font-pixel)',
                  fontSize: '1.1rem',
                  color: '#ffe099',
                  textShadow: '0 2px 0 #000',
                }}
              >
                ?
              </div>
              <div
                style={{
                  fontSize: '0.58rem',
                  fontWeight: 800,
                  color: '#ffd17a',
                  textTransform: 'uppercase',
                }}
              >
                Oculto
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  fontSize: compact ? '1.35rem' : '1.65rem',
                  lineHeight: 1,
                  filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.65))',
                }}
              >
                {symbol}
              </div>
              <div
                style={{
                  fontSize: compact ? '0.62rem' : '0.68rem',
                  fontWeight: 800,
                  lineHeight: 1.12,
                  color: '#ffffff',
                  textShadow: '0 1.5px 0 rgba(0,0,0,0.9)',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  padding: '0 2px',
                }}
              >
                {def.name}
              </div>
            </>
          )}
        </div>

        {/* Bottom Dynamic Bonus Pill */}
        {!isFaceDown && liveBonus && (
          <div
            style={{
              textAlign: 'center',
              fontSize: '0.58rem',
              fontWeight: 900,
              background: 'rgba(8, 14, 19, 0.88)',
              border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: 5,
              padding: '1px 4px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              zIndex: 3,
              color: '#fff6d6',
            }}
          >
            {liveBonus.text}
          </div>
        )}
      </div>
    </div>
  );

  if (hideTooltip) return cardNode;

  return (
    <HoverTooltip content={tooltip} placement="bottom">
      {cardNode}
    </HoverTooltip>
  );
}

export default JokerCardView;
