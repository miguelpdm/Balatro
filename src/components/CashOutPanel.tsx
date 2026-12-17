import { useEffect, useState, type Dispatch } from 'react';
import { Coins, Trophy } from 'lucide-react';
import type { GameAction, RunState } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface CashOutPanelProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
}

export function CashOutPanel({ state, dispatch }: CashOutPanelProps) {
  const summary = state.cashOutSummary;
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (!summary) return;
    setVisibleCount(0);
    soundEngine.playBlindWin();

    const timers: number[] = [];
    summary.items.forEach((_, idx) => {
      const t = window.setTimeout(() => {
        setVisibleCount(idx + 1);
        soundEngine.playCoin();
      }, 220 + idx * 170);
      timers.push(t);
    });

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [summary]);

  if (!summary) return null;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        className="balatro-panel balatro-panel--gold anim-score-pop"
        style={{
          width: 'min(520px, 95%)',
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            textAlign: 'center',
          }}
        >
          <Trophy size={24} color="#f5b82e" />
          <div>
            <div
              style={{
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.95rem',
                color: '#ffe07d',
                textShadow: '0 2px 0 #000',
              }}
            >
              ¡CIEGA SUPERADA!
            </div>
            <div
              style={{
                fontSize: '0.82rem',
                fontWeight: 700,
                color: '#cddbe3',
                marginTop: 4,
              }}
            >
              {summary.blindName}
            </div>
          </div>
        </div>

        {/* Itemized Receipt */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxHeight: 260,
            overflowY: 'auto',
          }}
        >
          {summary.items.map((item, idx) => {
            const shown = idx < visibleCount;
            const isNegative = item.amount < 0;
            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  opacity: shown ? 1 : 0.12,
                  transform: shown ? 'translateX(0)' : 'translateX(-8px)',
                  transition: 'opacity 0.2s ease, transform 0.2s ease',
                  borderBottom: '1px dashed rgba(255,255,255,0.12)',
                  paddingBottom: 6,
                }}
              >
                <span
                  style={{
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#e5eff5',
                  }}
                >
                  {item.label}
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-arcade)',
                    fontSize: '1.5rem',
                    lineHeight: 0.9,
                    color: isNegative ? '#ff6961' : 'var(--balatro-gold)',
                    textShadow: '0 2px 0 #000',
                  }}
                >
                  {isNegative ? `-$${Math.abs(item.amount)}` : `+$${item.amount}`}
                </span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="balatro-btn balatro-btn--gold"
          onClick={() => {
            soundEngine.playBuy();
            dispatch({ type: 'COLLECT_CASH_OUT' });
          }}
          style={{
            width: '100%',
            padding: '13px 18px',
            fontSize: '1.05rem',
          }}
        >
          <Coins size={20} />
          Cobrar{' '}
          {summary.totalEarned >= 0
            ? `$${summary.totalEarned}`
            : `-$${Math.abs(summary.totalEarned)}`}
        </button>
      </div>
    </div>
  );
}

export default CashOutPanel;
