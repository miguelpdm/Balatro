import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface TooltipCardProps {
  title: string;
  subtitle?: string;
  description?: string;
  badges?: Array<{ label: string; className?: string }>;
  dynamicHighlight?: { label: string; className?: string } | null;
  warnings?: string[];
  footer?: string;
  accentColor?: string;
}

/**
 * Rich arcade Balatro tooltip content card.
 */
export function TooltipCard({
  title,
  subtitle,
  description,
  badges,
  dynamicHighlight,
  warnings,
  footer,
  accentColor,
}: TooltipCardProps) {
  return (
    <div
      className="balatro-tooltip"
      style={{
        minWidth: 215,
        maxWidth: 285,
        borderColor: accentColor || undefined,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 4,
        }}
      >
        <div
          style={{
            fontWeight: 800,
            fontSize: '0.96rem',
            color: '#ffffff',
            letterSpacing: '0.02em',
            textShadow: '0 2px 0 rgba(0,0,0,0.8)',
          }}
        >
          {title}
        </div>
        {subtitle && (
          <span
            style={{
              fontSize: '0.72rem',
              opacity: 0.72,
              fontWeight: 700,
              textTransform: 'uppercase',
            }}
          >
            {subtitle}
          </span>
        )}
      </div>

      {badges && badges.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 4,
            marginBottom: 6,
          }}
        >
          {badges.map((b, idx) => (
            <span
              key={`${b.label}-${idx}`}
              className={`neon-badge ${b.className ?? ''}`.trim()}
              style={{ fontSize: '0.66rem', padding: '2px 7px' }}
            >
              {b.label}
            </span>
          ))}
        </div>
      )}

      {description && (
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.06)',
            borderRadius: 7,
            padding: '6px 8px',
            fontSize: '0.82rem',
            color: '#e8eff4',
            lineHeight: 1.35,
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {description}
        </div>
      )}

      {dynamicHighlight && (
        <div
          style={{
            marginTop: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            fontSize: '0.78rem',
            fontWeight: 700,
            color: '#d8e6ef',
          }}
        >
          <span>Actual:</span>
          <span
            className={`neon-badge ${dynamicHighlight.className ?? 'badge-chips'}`.trim()}
            style={{ fontSize: '0.72rem' }}
          >
            {dynamicHighlight.label}
          </span>
        </div>
      )}

      {warnings && warnings.length > 0 && (
        <div
          style={{
            marginTop: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          {warnings.map((w, i) => (
            <div
              key={i}
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                color: '#ff857d',
                background: 'rgba(255, 76, 64, 0.14)',
                border: '1px solid rgba(255, 76, 64, 0.4)',
                borderRadius: 6,
                padding: '3px 6px',
              }}
            >
              {w}
            </div>
          ))}
        </div>
      )}

      {footer && (
        <div
          style={{
            marginTop: 6,
            fontSize: '0.73rem',
            color: '#9fb4c2',
            fontWeight: 600,
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
}

export interface HoverTooltipProps {
  content: ReactNode;
  children: ReactNode;
  placement?: 'top' | 'bottom' | 'auto';
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Portal-based hover tooltip wrapper that never gets clipped by `overflow: hidden`
 * containers and clamps smoothly inside the viewport.
 */
export function HoverTooltip({
  content,
  children,
  placement = 'auto',
  disabled = false,
  className,
  style,
}: HoverTooltipProps) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: -9999,
    left: -9999,
  });

  useEffect(() => {
    if (!open || disabled) return;

    const updatePosition = () => {
      const triggerEl = triggerRef.current;
      const tipEl = tooltipRef.current;
      if (!triggerEl) return;

      const rect = triggerEl.getBoundingClientRect();
      const tipW = tipEl?.offsetWidth ?? 245;
      const tipH = tipEl?.offsetHeight ?? 125;
      const margin = 10;

      const preferBottom =
        placement === 'bottom' ||
        (placement === 'auto' && rect.top < tipH + 24);

      let top = preferBottom
        ? rect.bottom + margin
        : rect.top - tipH - margin;

      if (top < 8) {
        top = Math.min(window.innerHeight - tipH - 8, rect.bottom + margin);
      }
      if (top + tipH > window.innerHeight - 8) {
        top = Math.max(8, rect.top - tipH - margin);
      }

      let left = rect.left + rect.width / 2 - tipW / 2;
      left = Math.max(8, Math.min(window.innerWidth - tipW - 8, left));

      setCoords({ top, left });
    };

    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, disabled, placement, content]);

  return (
    <div
      ref={triggerRef}
      className={className}
      style={{ display: 'inline-flex', ...style }}
      onMouseEnter={() => {
        if (!disabled) setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open &&
        !disabled &&
        content &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              zIndex: 9600,
              pointerEvents: 'none',
            }}
          >
            {content}
          </div>,
          document.body
        )}
    </div>
  );
}

export default TooltipCard;
