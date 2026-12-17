import type { CSSProperties } from 'react';
import type { ConsumableDef, ConsumableInstance } from '../types/game';
import { CONSUMABLES_BY_ID, POKER_HANDS_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { HoverTooltip, TooltipCard } from './TooltipCard';

export interface ConsumableCardViewProps {
  consumable?: ConsumableInstance;
  defOverride?: ConsumableDef;
  compact?: boolean;
  onClick?: () => void;
  hideTooltip?: boolean;
  reasonHint?: string;
}

export function ConsumableCardView({
  consumable,
  defOverride,
  compact = false,
  onClick,
  hideTooltip = false,
  reasonHint,
}: ConsumableCardViewProps) {
  const def: ConsumableDef | undefined =
    defOverride ?? (consumable ? CONSUMABLES_BY_ID[consumable.defId] : undefined);
  if (!def) return null;

  const isNegative = consumable?.edition === 'NEGATIVE';

  const typeConfig =
    def.type === 'TAROT'
      ? {
          label: 'Tarot',
          badgeClass: 'badge-tarot',
          accent: '#a96bff',
          bg: 'linear-gradient(165deg, #3c1f63 0%, #1c102e 100%)',
          icon: def.numeral,
        }
      : def.type === 'PLANET'
        ? {
            label: 'Planeta',
            badgeClass: 'badge-planet',
            accent: '#18d4e8',
            bg: 'linear-gradient(165deg, #104959 0%, #0b202b 100%)',
            icon: '🪐',
          }
        : {
            label: 'Espectral',
            badgeClass: 'badge-spectral',
            accent: '#5988ff',
            bg: 'linear-gradient(165deg, #1d2f6e 0%, #0d1430 100%)',
            icon: '◈',
          };

  const badges: Array<{ label: string; className?: string }> = [
    { label: typeConfig.label, className: typeConfig.badgeClass },
  ];
  if (isNegative) {
    badges.push({ label: 'Negativa (+1 ranura)', className: 'badge-spectral' });
  }
  if (def.type === 'PLANET') {
    const hand = POKER_HANDS_BY_ID[def.handId];
    if (hand) {
      badges.push({ label: hand.name, className: 'badge-chips' });
    }
  } else if (def.maxTargets > 0) {
    badges.push({
      label:
        def.minTargets === def.maxTargets
          ? `Objetivo: ${def.minTargets} carta${def.minTargets > 1 ? 's' : ''}`
          : `Objetivo: ${def.minTargets}-${def.maxTargets} cartas`,
      className: '',
    });
  }

  const tooltip = (
    <TooltipCard
      title={def.name}
      subtitle={def.englishName}
      badges={badges}
      description={def.description}
      warnings={reasonHint ? [reasonHint] : undefined}
      footer={
        consumable
          ? `Valor de venta: $${consumable.sellValue}`
          : `Coste: $${def.cost}`
      }
      accentColor={typeConfig.accent}
    />
  );

  const cardStyle: CSSProperties = {
    ...(compact ? { width: 76, height: 108 } : {}),
    background: typeConfig.bg,
    borderColor: typeConfig.accent,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    padding: '6px 6px',
    textAlign: 'center',
  };

  const node = (
    <div
      className={`consumable-card ${isNegative ? 'edition-negative' : ''}`.trim()}
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={() => soundEngine.playCardHover()}
    >
      <div
        style={{
          fontSize: '0.58rem',
          fontWeight: 900,
          textTransform: 'uppercase',
          letterSpacing: '0.07em',
          color: typeConfig.accent,
        }}
      >
        {typeConfig.label}
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
        }}
      >
        <div
          style={{
            fontFamily: def.type === 'TAROT' ? 'var(--font-arcade)' : undefined,
            fontSize: def.type === 'TAROT' ? '1.35rem' : '1.45rem',
            lineHeight: 1,
            color: '#ffffff',
            textShadow: '0 2px 6px rgba(0,0,0,0.8)',
          }}
        >
          {typeConfig.icon}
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
          }}
        >
          {def.name}
        </div>
      </div>

      {def.type === 'PLANET' && (
        <div
          style={{
            fontSize: '0.56rem',
            fontWeight: 800,
            background: 'rgba(0,0,0,0.55)',
            borderRadius: 4,
            padding: '1px 3px',
            color: '#8cf3ff',
          }}
        >
          +{def.chipsAdd} / +{def.multAdd}
        </div>
      )}
    </div>
  );

  if (hideTooltip) return node;

  return (
    <HoverTooltip content={tooltip} placement="bottom">
      {node}
    </HoverTooltip>
  );
}

export default ConsumableCardView;
