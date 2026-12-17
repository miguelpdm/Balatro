import type { Dispatch } from 'react';
import { DollarSign, Sparkles } from 'lucide-react';
import type { GameAction, RunState } from '../types/game';
import { canUseConsumable, getEffectiveMaxConsumables } from '../engine';
import { CONSUMABLES_BY_ID } from '../data';
import { soundEngine } from '../audio/soundEngine';
import { ConsumableCardView } from './ConsumableCardView';

export interface ConsumableTrayProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
}

export function ConsumableTray({ state, dispatch }: ConsumableTrayProps) {
  const maxConsumables = getEffectiveMaxConsumables(state);
  const canInteract = state.phase !== 'SCORING';

  const activeTargetIds =
    state.phase === 'PACK_OPENING' && state.openPack
      ? state.openPack.selectedSampleCardIds
      : state.selectedCardIds;

  return (
    <div
      className="balatro-panel consumable-tray"
      style={{
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: 6,
        minWidth: 210,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          fontWeight: 800,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: '#b7cad4',
        }}
      >
        <span>
          Consumibles{' '}
          <span style={{ color: '#ffffff' }}>
            {state.consumables.length} / {maxConsumables}
          </span>
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: state.consumables.length === 0 ? 'center' : 'flex-start',
          gap: 10,
          minHeight: 'var(--joker-height)',
        }}
      >
        {state.consumables.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'rgba(210, 226, 236, 0.42)',
              fontSize: '0.76rem',
              fontWeight: 700,
              padding: '0 8px',
            }}
          >
            Tarots, Planetas y Espectrales
          </div>
        ) : (
          state.consumables.map((c) => {
            const def = CONSUMABLES_BY_ID[c.defId];
            const check = canUseConsumable(state, c, activeTargetIds);
            const canUseNow = canInteract && check.canUse;

            return (
              <div
                key={c.instanceId}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <ConsumableCardView
                  consumable={c}
                  reasonHint={!check.canUse ? check.reason : undefined}
                />

                <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <button
                    type="button"
                    disabled={!canUseNow}
                    onClick={() => {
                      if (!canUseNow) return;
                      if (def?.type === 'PLANET') {
                        soundEngine.playPlanetLevelUp();
                      } else {
                        soundEngine.playTarotUse();
                      }
                      dispatch({
                        type: 'USE_CONSUMABLE',
                        instanceId: c.instanceId,
                        targetCardIds: activeTargetIds,
                      });
                    }}
                    title={
                      check.canUse
                        ? `Usar ${def?.name ?? ''}`
                        : check.reason ?? 'No se puede usar ahora'
                    }
                    style={{
                      height: 20,
                      padding: '0 7px',
                      borderRadius: 5,
                      border: '1.5px solid #9df7b2',
                      background: canUseNow ? '#29a84a' : '#2d3b42',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.64rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2,
                      cursor: canUseNow ? 'pointer' : 'not-allowed',
                      opacity: canUseNow ? 1 : 0.48,
                    }}
                  >
                    <Sparkles size={10} />
                    Usar
                  </button>

                  <button
                    type="button"
                    disabled={!canInteract}
                    onClick={() => {
                      if (!canInteract) return;
                      soundEngine.playSell();
                      dispatch({
                        type: 'SELL_CONSUMABLE',
                        instanceId: c.instanceId,
                      });
                    }}
                    title={`Vender por $${c.sellValue}`}
                    style={{
                      height: 20,
                      padding: '0 5px',
                      borderRadius: 5,
                      border: '1.5px solid #ffd875',
                      background: '#c9880b',
                      color: '#1a1000',
                      fontWeight: 800,
                      fontSize: '0.64rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      cursor: canInteract ? 'pointer' : 'not-allowed',
                      opacity: canInteract ? 1 : 0.45,
                    }}
                  >
                    <DollarSign size={10} />
                    {c.sellValue}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default ConsumableTray;
