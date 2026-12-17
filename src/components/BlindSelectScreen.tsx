import type { Dispatch } from 'react';
import { FastForward, Play, RefreshCw, ShieldAlert, Tag } from 'lucide-react';
import type { BlindSlot, GameAction, RunState } from '../types/game';
import { BLINDS_BY_ID, SKIP_TAGS_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { HoverTooltip, TooltipCard } from './TooltipCard';
import { formatScore } from './uiHelpers';

export interface BlindSelectScreenProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
}

const SLOTS: BlindSlot[] = ['SMALL', 'BIG', 'BOSS'];

export function BlindSelectScreen({ state, dispatch }: BlindSelectScreenProps) {
  const hasDirectorsCut = state.vouchers.includes('v_directors_cut');
  const hasRetcon = state.vouchers.includes('v_retcon');
  const canRerollBoss =
    (hasRetcon || (hasDirectorsCut && !state.bossRerolledThisAnte)) &&
    state.money - 10 >= state.minMoneyAllowed &&
    state.anteBlinds.BOSS.status !== 'DEFEATED';

  const doubleTagCount = state.tags.filter((t) => t.tagId === 'tag_double').length;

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
        padding: '6px 8px',
      }}
    >
      {/* Active Queued Tags Strip */}
      {state.tags.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#c9d8e2',
            }}
          >
            Etiquetas activas:
          </span>
          {state.tags.map((owned) => {
            const def = SKIP_TAGS_BY_ID[owned.tagId];
            if (!def) return null;
            return (
              <HoverTooltip
                key={owned.instanceId}
                content={
                  <TooltipCard
                    title={def.name}
                    subtitle={def.englishName}
                    description={def.description}
                    accentColor="#f5b82e"
                  />
                }
              >
                <span className="neon-badge badge-money">
                  <Tag size={11} />
                  {def.name}
                </span>
              </HoverTooltip>
            );
          })}
        </div>
      )}

      {/* 3-Column Blind Cards */}
      <div
        style={{
          width: '100%',
          maxWidth: 940,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 14,
          alignItems: 'stretch',
        }}
      >
        {SLOTS.map((slot) => {
          const blindState = state.anteBlinds[slot];
          const blindDef = BLINDS_BY_ID[blindState.blindDefId];
          const skipTagDef = blindState.skipTagId
            ? SKIP_TAGS_BY_ID[blindState.skipTagId]
            : undefined;

          const isCurrent = blindState.status === 'CURRENT';
          const isDefeated = blindState.status === 'DEFEATED';
          const isSkipped = blindState.status === 'SKIPPED';
          const isBoss = slot === 'BOSS';

          const statusLabel = isCurrent
            ? 'ACTUAL'
            : isDefeated
              ? 'DERROTADA'
              : isSkipped
                ? 'OMITIDA'
                : 'PRÓXIMA';

          const accentColor =
            blindDef?.color ||
            (isBoss ? '#ff4c40' : slot === 'BIG' ? '#f5b82e' : '#009dff');

          return (
            <div
              key={slot}
              className={`balatro-panel ${isBoss ? 'balatro-panel--boss' : isCurrent ? 'balatro-panel--gold' : ''}`}
              style={{
                padding: '14px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 12,
                opacity: isDefeated || isSkipped ? 0.56 : isCurrent ? 1 : 0.84,
                transform: isCurrent ? 'translateY(-4px)' : undefined,
                transition: 'transform 0.2s ease, opacity 0.2s ease',
              }}
            >
              {/* Top Status & Slot Header */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  textAlign: 'center',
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
                  <span
                    className={`neon-badge ${
                      isCurrent
                        ? 'badge-money'
                        : isDefeated
                          ? 'badge-shop'
                          : ''
                    }`}
                    style={{ fontSize: '0.66rem' }}
                  >
                    {statusLabel}
                  </span>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: '#a8bec9',
                      textTransform: 'uppercase',
                    }}
                  >
                    {slot === 'SMALL'
                      ? 'Pequeña'
                      : slot === 'BIG'
                        ? 'Grande'
                        : blindDef?.isShowdownBoss
                          ? 'Jefe Final'
                          : 'Ciega Jefe'}
                  </span>
                </div>

                {/* Emblem Circle */}
                <div
                  style={{
                    margin: '4px auto 0',
                    width: 64,
                    height: 64,
                    borderRadius: '50%',
                    background: `radial-gradient(circle at 35% 30%, ${accentColor}, #11181f 85%)`,
                    border: `3px solid ${accentColor}`,
                    boxShadow: `0 0 18px ${accentColor}66`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-pixel)',
                    fontSize: isBoss ? '0.9rem' : '0.85rem',
                    color: '#ffffff',
                    textShadow: '0 2px 0 #000',
                  }}
                >
                  {isBoss ? (
                    <ShieldAlert size={28} />
                  ) : slot === 'BIG' ? (
                    '1.5X'
                  ) : (
                    '1X'
                  )}
                </div>

                <div
                  style={{
                    fontWeight: 900,
                    fontSize: '1.15rem',
                    color: '#ffffff',
                    textShadow: '0 2px 0 #000',
                  }}
                >
                  {blindDef?.name ?? slot}
                </div>

                {isBoss && blindDef && (
                  <div
                    style={{
                      background: 'rgba(255, 76, 64, 0.16)',
                      border: '1.5px solid rgba(255, 76, 64, 0.45)',
                      borderRadius: 8,
                      padding: '6px 8px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: '#ffd2ce',
                      lineHeight: 1.3,
                    }}
                  >
                    {blindDef.description}
                  </div>
                )}

                {/* Target Chips & Reward */}
                <div
                  className="balatro-panel--inset"
                  style={{
                    padding: '8px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      color: '#9db4c0',
                    }}
                  >
                    Puntúa al menos
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-arcade)',
                      fontSize: '2rem',
                      lineHeight: 0.95,
                      color: '#ff6d63',
                      textShadow: '0 2px 0 #000',
                    }}
                  >
                    {formatScore(blindState.targetChips)}
                  </div>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      color:
                        blindState.rewardMoney > 0
                          ? 'var(--balatro-gold)'
                          : '#95a5ad',
                    }}
                  >
                    Recompensa:{' '}
                    {blindState.rewardMoney > 0
                      ? '$'.repeat(Math.min(8, blindState.rewardMoney)) +
                        ` ($${blindState.rewardMoney})`
                      : 'Sin recompensa ($0)'}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <button
                  type="button"
                  className={`balatro-btn ${
                    isBoss ? 'balatro-btn--red' : 'balatro-btn--orange'
                  }`}
                  disabled={!isCurrent}
                  onClick={() => {
                    if (!isCurrent) return;
                    if (isBoss) {
                      soundEngine.playBossIntro();
                    } else {
                      soundEngine.playCardDeal(0);
                    }
                    dispatch({ type: 'SELECT_BLIND', slot });
                  }}
                  style={{ width: '100%', padding: '10px 12px' }}
                >
                  <Play size={15} />
                  {isCurrent
                    ? 'Seleccionar'
                    : isDefeated
                      ? 'Superada'
                      : isSkipped
                        ? 'Omitida'
                        : 'Bloqueada'}
                </button>

                {/* Skip Blind + Skip Tag */}
                {!isBoss && skipTagDef && (
                  <HoverTooltip
                    content={
                      <TooltipCard
                        title={skipTagDef.name}
                        subtitle={skipTagDef.englishName}
                        description={skipTagDef.description}
                        badges={
                          doubleTagCount > 0 && skipTagDef.id !== 'tag_double'
                            ? [
                                {
                                  label: `Se duplicará ×${doubleTagCount + 1}`,
                                  className: 'badge-money',
                                },
                              ]
                            : undefined
                        }
                        accentColor="#f5b82e"
                      />
                    }
                    placement="top"
                    style={{ width: '100%' }}
                  >
                    <button
                      type="button"
                      className="balatro-btn balatro-btn--blue"
                      disabled={!isCurrent}
                      onClick={() => {
                        if (!isCurrent) return;
                        soundEngine.playCoin();
                        dispatch({
                          type: 'SKIP_BLIND',
                          slot: slot as 'SMALL' | 'BIG',
                        });
                      }}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        fontSize: '0.74rem',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <FastForward size={13} />
                        Saltar Ciega
                      </span>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: '#ffe59c',
                          textTransform: 'none',
                        }}
                      >
                        {skipTagDef.name}
                        {doubleTagCount > 0 && skipTagDef.id !== 'tag_double'
                          ? ` (×${doubleTagCount + 1})`
                          : ''}
                      </span>
                    </button>
                  </HoverTooltip>
                )}

                {/* Reroll Boss Blind (Director's Cut / Retcon) */}
                {isBoss && (hasDirectorsCut || hasRetcon) && (
                  <button
                    type="button"
                    className="balatro-btn balatro-btn--purple"
                    disabled={!canRerollBoss}
                    onClick={() => {
                      if (!canRerollBoss) return;
                      soundEngine.playReroll();
                      dispatch({ type: 'REROLL_BOSS_BLIND' });
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      fontSize: '0.74rem',
                    }}
                  >
                    <RefreshCw size={13} />
                    Cambiar Jefe ($10)
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default BlindSelectScreen;
