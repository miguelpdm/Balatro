import type { Dispatch } from 'react';
import { Check, FastForward, PackageOpen } from 'lucide-react';
import type { GameAction, PackChoiceOption, RunState } from '../types/game';
import { CONSUMABLES_BY_ID } from '../data';
import { canUseConsumable, getEffectiveMaxJokers } from '../engine';
import { soundEngine } from '../audio/soundEngine';
import { PlayingCardView } from './PlayingCardView';
import { JokerCardView } from './JokerCardView';
import { ConsumableCardView } from './ConsumableCardView';
import { PACK_KIND_DISPLAY } from './uiHelpers';

export interface PackOpeningModalProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
  highContrastCards: boolean;
}

export function PackOpeningModal({
  state,
  dispatch,
  highContrastCards,
}: PackOpeningModalProps) {
  const pack = state.openPack;
  if (!pack) return null;

  const meta = PACK_KIND_DISPLAY[pack.kind];
  const maxJokers = getEffectiveMaxJokers(state);
  const hasRedCard = state.jokers.some((j) => j.defId === 'j_red_card');
  const selectedSampleSet = new Set(pack.selectedSampleCardIds);

  const checkOption = (
    opt: PackChoiceOption
  ): { ok: boolean; reason?: string; actionLabel: string } => {
    if (opt.kind === 'PLAYING_CARD') {
      return { ok: true, actionLabel: 'Añadir' };
    }
    if (opt.kind === 'JOKER') {
      const isNeg = opt.joker.edition === 'NEGATIVE';
      if (!isNeg && state.jokers.length >= maxJokers) {
        return {
          ok: false,
          reason: 'Sin ranuras de Comodín',
          actionLabel: 'Elegir',
        };
      }
      return { ok: true, actionLabel: 'Elegir' };
    }
    // Consumable inside pack is used immediately
    const check = canUseConsumable(
      state,
      opt.consumable,
      pack.selectedSampleCardIds
    );
    return {
      ok: check.canUse,
      reason: check.reason,
      actionLabel: 'Usar',
    };
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 12,
        padding: '4px 6px',
      }}
    >
      {/* Top Pack Banner + Options */}
      <div
        className="balatro-panel"
        style={{
          padding: '12px 16px',
          borderColor: meta.accent,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          flex: pack.sampleHand.length > 0 ? '0 0 auto' : 1,
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <PackageOpen size={20} color={meta.accent} />
            <div>
              <div
                style={{
                  fontWeight: 900,
                  fontSize: '1.05rem',
                  color: '#ffffff',
                }}
              >
                {pack.title}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#bfd2dc' }}>
                Elige{' '}
                <strong style={{ color: '#ffe07d' }}>
                  {pack.picksRemaining}
                </strong>{' '}
                {pack.picksRemaining === 1 ? 'opción' : 'opciones'}
                {pack.sampleHand.length > 0
                  ? ' · Selecciona cartas de tu mano abajo para aplicar Tarots/Espectrales'
                  : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="balatro-btn balatro-btn--red"
            onClick={() => {
              soundEngine.playCardDiscard(0);
              dispatch({ type: 'SKIP_PACK' });
            }}
            style={{ padding: '7px 14px', fontSize: '0.76rem' }}
          >
            <FastForward size={14} />
            Omitir Sobre{hasRedCard ? ' (+3 Multi)' : ''}
          </button>
        </div>

        {/* Options Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            flexWrap: 'wrap',
            padding: '4px 0',
          }}
        >
          {pack.options.map((opt) => {
            const status = checkOption(opt);

            return (
              <div
                key={opt.optionId}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {opt.kind === 'PLAYING_CARD' ? (
                  <PlayingCardView
                    card={opt.card}
                    highContrastCards={highContrastCards}
                    interactive={false}
                  />
                ) : opt.kind === 'JOKER' ? (
                  <JokerCardView joker={opt.joker} state={state} />
                ) : (
                  <ConsumableCardView
                    consumable={opt.consumable}
                    reasonHint={!status.ok ? status.reason : undefined}
                  />
                )}

                <button
                  type="button"
                  className="balatro-btn balatro-btn--green"
                  disabled={!status.ok}
                  title={status.reason || status.actionLabel}
                  onClick={() => {
                    if (!status.ok) return;
                    if (opt.kind === 'CONSUMABLE') {
                      const def = CONSUMABLES_BY_ID[opt.consumable.defId];
                      if (def?.type === 'PLANET') {
                        soundEngine.playPlanetLevelUp();
                      } else {
                        soundEngine.playTarotUse();
                      }
                    } else {
                      soundEngine.playBuy();
                    }
                    dispatch({
                      type: 'PICK_PACK_OPTION',
                      optionId: opt.optionId,
                      targetCardIds: pack.selectedSampleCardIds,
                    });
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '0.74rem',
                  }}
                >
                  <Check size={13} />
                  {status.actionLabel}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Sample Hand for Arcana & Spectral Packs */}
      {pack.sampleHand.length > 0 && (
        <div
          className="balatro-hand-zone"
          style={{ paddingTop: 10 }}
        >
          <div
            style={{
              fontSize: '0.78rem',
              fontWeight: 800,
              color: '#d9e8f0',
              letterSpacing: '0.03em',
            }}
          >
            Mano de Muestra — Seleccionadas: {pack.selectedSampleCardIds.length}
          </div>

          <div
            className="card-fan"
            style={{
              maxWidth: '100%',
              overflowX: 'auto',
              overflowY: 'hidden',
              paddingTop: 32,
              paddingBottom: 8,
              marginTop: -14,
            }}
          >
            {pack.sampleHand.map((card) => {
              const isSelected = selectedSampleSet.has(card.id);
              return (
                <PlayingCardView
                  key={card.id}
                  card={card}
                  highContrastCards={highContrastCards}
                  selected={isSelected}
                  onClick={() => {
                    if (isSelected) {
                      soundEngine.playCardDeselect();
                    } else {
                      soundEngine.playCardSelect();
                    }
                    dispatch({
                      type: 'TOGGLE_PACK_SAMPLE_CARD',
                      cardId: card.id,
                    });
                  }}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default PackOpeningModal;
