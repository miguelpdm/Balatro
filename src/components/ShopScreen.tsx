import type { Dispatch } from 'react';
import {
  ArrowRight,
  PackageOpen,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Ticket,
} from 'lucide-react';
import type { GameAction, RunState, ShopCardOffer } from '../types/game';
import { BOOSTER_PACKS_BY_ID, CONSUMABLES_BY_ID, VOUCHERS_BY_ID } from '../data';
import {
  canUseConsumable,
  getEffectiveMaxConsumables,
  getEffectiveMaxJokers,
} from '../engine';
import { soundEngine } from '../audio/soundEngine';
import { HoverTooltip, TooltipCard } from './TooltipCard';
import { JokerCardView } from './JokerCardView';
import { ConsumableCardView } from './ConsumableCardView';
import { PlayingCardView } from './PlayingCardView';
import { PACK_KIND_DISPLAY } from './uiHelpers';

export interface ShopScreenProps {
  state: RunState;
  dispatch: Dispatch<GameAction>;
  highContrastCards: boolean;
}

export function ShopScreen({
  state,
  dispatch,
  highContrastCards,
}: ShopScreenProps) {
  const shop = state.shop;
  if (!shop) return null;

  const maxJokers = getEffectiveMaxJokers(state);
  const maxConsumables = getEffectiveMaxConsumables(state);

  const canAfford = (cost: number) => state.money - cost >= state.minMoneyAllowed;

  const effectiveRerollCost =
    shop.freeRerollsRemaining > 0 ? 0 : shop.rerollCost;
  const canReroll = canAfford(effectiveRerollCost);

  const canBuyCardOffer = (offer: ShopCardOffer): { ok: boolean; reason?: string } => {
    if (offer.sold) return { ok: false, reason: 'Vendido' };
    if (!canAfford(offer.cost)) return { ok: false, reason: 'Sin dinero suficiente' };
    if (offer.kind === 'JOKER') {
      const isNeg = offer.joker.edition === 'NEGATIVE';
      if (!isNeg && state.jokers.length >= maxJokers) {
        return { ok: false, reason: 'Sin espacio de Comodines' };
      }
    }
    if (offer.kind === 'CONSUMABLE') {
      const isNeg = offer.consumable.edition === 'NEGATIVE';
      if (!isNeg && state.consumables.length >= maxConsumables) {
        return { ok: false, reason: 'Sin espacio de Consumibles' };
      }
    }
    return { ok: true };
  };

  const canBuyAndUseConsumable = (offer: ShopCardOffer): boolean => {
    if (offer.sold || offer.kind !== 'CONSUMABLE') return false;
    if (!canAfford(offer.cost)) return false;
    const def = CONSUMABLES_BY_ID[offer.consumable.defId];
    if (!def) return false;
    if (def.type !== 'PLANET' && def.minTargets > 0) return false;
    if (def.type !== 'PLANET' && def.requiresHandCards) return false;
    return canUseConsumable(state, offer.consumable, []).canUse;
  };

  const voucherDef = shop.voucherOffer
    ? VOUCHERS_BY_ID[shop.voucherOffer.voucherId]
    : null;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: '2px 4px',
        overflowY: 'auto',
      }}
      className="balatro-scroll"
    >
      {/* Top Row: Actions Column + Card Offers */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '175px minmax(0, 1fr)',
          gap: 12,
          alignItems: 'stretch',
        }}
      >
        {/* Left Action Stack */}
        <div
          className="balatro-panel balatro-panel--shop"
          style={{
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <button
            type="button"
            className="balatro-btn balatro-btn--red"
            onClick={() => {
              soundEngine.playCardDeal(0);
              dispatch({ type: 'LEAVE_SHOP' });
            }}
            style={{
              width: '100%',
              padding: '14px 10px',
              flexDirection: 'column',
              gap: 4,
              fontSize: '0.86rem',
            }}
          >
            <ArrowRight size={20} />
            Siguiente Ronda
          </button>

          <button
            type="button"
            className="balatro-btn balatro-btn--green"
            disabled={!canReroll}
            onClick={() => {
              if (!canReroll) return;
              soundEngine.playReroll();
              dispatch({ type: 'REROLL_SHOP' });
            }}
            style={{
              width: '100%',
              padding: '12px 10px',
              flexDirection: 'column',
              gap: 2,
              fontSize: '0.82rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <RefreshCw size={15} />
              Renovar
            </span>
            <span
              style={{
                fontFamily: 'var(--font-arcade)',
                fontSize: '1.35rem',
                lineHeight: 0.9,
                color: '#fff6c2',
              }}
            >
              {effectiveRerollCost === 0
                ? 'GRATIS ($0)'
                : `$${effectiveRerollCost}`}
            </span>
          </button>
        </div>

        {/* Shop Card Offers Shelf */}
        <div
          className="balatro-panel"
          style={{
            padding: '10px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.74rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#b7cad4',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <ShoppingBag size={14} />
              Ofertas de la Tienda
            </span>
            <span>{shop.cardOffers.filter((o) => !o.sold).length} disponibles</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              gap: 16,
              flexWrap: 'wrap',
              minHeight: 166,
            }}
          >
            {shop.cardOffers.map((offer) => {
              const buyCheck = canBuyCardOffer(offer);
              const showBuyAndUse = canBuyAndUseConsumable(offer);

              if (offer.sold) {
                return (
                  <div
                    key={offer.slotId}
                    className="balatro-panel--inset"
                    style={{
                      width: 96,
                      height: 144,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: 'rgba(200,220,230,0.35)',
                      textTransform: 'uppercase',
                    }}
                  >
                    Vendido
                  </div>
                );
              }

              return (
                <div
                  key={offer.slotId}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {/* Price Tag */}
                  <span
                    className={`neon-badge ${
                      offer.cost === 0 ? 'badge-shop' : 'badge-money'
                    }`}
                    style={{ fontSize: '0.76rem' }}
                  >
                    {offer.cost === 0 ? 'GRATIS' : `$${offer.cost}`}
                  </span>

                  {/* Card Visual */}
                  {offer.kind === 'JOKER' ? (
                    <JokerCardView joker={offer.joker} state={state} />
                  ) : offer.kind === 'CONSUMABLE' ? (
                    <ConsumableCardView consumable={offer.consumable} />
                  ) : (
                    <PlayingCardView
                      card={offer.card}
                      highContrastCards={highContrastCards}
                      compact
                      interactive={false}
                    />
                  )}

                  {/* Buy Buttons */}
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="balatro-btn balatro-btn--orange"
                      disabled={!buyCheck.ok}
                      title={buyCheck.reason || `Comprar por $${offer.cost}`}
                      onClick={() => {
                        if (!buyCheck.ok) return;
                        soundEngine.playBuy();
                        dispatch({
                          type: 'BUY_SHOP_CARD',
                          slotId: offer.slotId,
                          useImmediately: false,
                        });
                      }}
                      style={{
                        padding: '5px 9px',
                        fontSize: '0.68rem',
                      }}
                    >
                      Comprar
                    </button>

                    {showBuyAndUse && (
                      <button
                        type="button"
                        className="balatro-btn balatro-btn--green"
                        title="Comprar y usar al instante"
                        onClick={() => {
                          const def =
                            offer.kind === 'CONSUMABLE'
                              ? CONSUMABLES_BY_ID[offer.consumable.defId]
                              : undefined;
                          if (def?.type === 'PLANET') {
                            soundEngine.playPlanetLevelUp();
                          } else {
                            soundEngine.playTarotUse();
                          }
                          dispatch({
                            type: 'BUY_SHOP_CARD',
                            slotId: offer.slotId,
                            useImmediately: true,
                          });
                        }}
                        style={{
                          padding: '5px 8px',
                          fontSize: '0.68rem',
                        }}
                      >
                        <Sparkles size={11} />
                        Usar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Voucher Slot + Booster Packs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '240px minmax(0, 1fr)',
          gap: 12,
          alignItems: 'stretch',
        }}
      >
        {/* Voucher Slot */}
        <div
          className="balatro-panel"
          style={{
            padding: '10px 12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.72rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#b7cad4',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Ticket size={14} />
              Vale (Apuesta {state.ante})
            </span>
          </div>

          {shop.voucherOffer && voucherDef && !shop.voucherOffer.purchased ? (
            <HoverTooltip
              content={
                <TooltipCard
                  title={voucherDef.name}
                  subtitle={voucherDef.englishName}
                  badges={[
                    {
                      label: `Nivel ${voucherDef.tier}`,
                      className: voucherDef.tier === 2 ? 'badge-tarot' : 'badge-money',
                    },
                  ]}
                  description={voucherDef.description}
                  footer="Efecto permanente durante toda la partida"
                  accentColor="#f5b82e"
                />
              }
              placement="top"
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 7,
                }}
              >
                <div
                  className="balatro-panel balatro-panel--gold"
                  style={{
                    width: 170,
                    padding: '10px 10px',
                    textAlign: 'center',
                    background:
                      'linear-gradient(160deg, #4f3309 0%, #241604 100%)',
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: 900,
                      textTransform: 'uppercase',
                      color: '#ffd875',
                    }}
                  >
                    VALE PERMANENTE
                  </div>
                  <div
                    style={{
                      fontWeight: 900,
                      fontSize: '0.95rem',
                      color: '#ffffff',
                      marginTop: 3,
                    }}
                  >
                    {voucherDef.name}
                  </div>
                  <div
                    style={{
                      fontSize: '0.7rem',
                      color: '#e8d7b0',
                      marginTop: 4,
                      lineHeight: 1.25,
                    }}
                  >
                    {voucherDef.description}
                  </div>
                </div>

                <button
                  type="button"
                  className="balatro-btn balatro-btn--gold"
                  disabled={!canAfford(shop.voucherOffer.cost)}
                  onClick={() => {
                    if (!shop.voucherOffer || !canAfford(shop.voucherOffer.cost))
                      return;
                    soundEngine.playBuy();
                    dispatch({ type: 'BUY_VOUCHER' });
                  }}
                  style={{ padding: '6px 14px', fontSize: '0.76rem' }}
                >
                  Canjear ${shop.voucherOffer.cost}
                </button>
              </div>
            </HoverTooltip>
          ) : (
            <div
              className="balatro-panel--inset"
              style={{
                width: '100%',
                flex: 1,
                minHeight: 100,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: '0.74rem',
                fontWeight: 700,
                color: 'rgba(200,220,230,0.45)',
                padding: 8,
              }}
            >
              Vale ya canjeado — Nuevo Vale al vencer la Ciega Jefe
            </div>
          )}
        </div>

        {/* Booster Packs Shelf */}
        <div
          className="balatro-panel"
          style={{
            padding: '10px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.72rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              color: '#b7cad4',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <PackageOpen size={14} />
              Sobres Potenciadores
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
              flexWrap: 'wrap',
              flex: 1,
            }}
          >
            {shop.packOffers.map((pack) => {
              const packDef = BOOSTER_PACKS_BY_ID[pack.packDefId];
              const meta = PACK_KIND_DISPLAY[pack.kind];
              const affordable = canAfford(pack.cost);

              if (pack.opened) {
                return (
                  <div
                    key={pack.slotId}
                    className="balatro-panel--inset"
                    style={{
                      width: 122,
                      height: 136,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: 'rgba(200,220,230,0.35)',
                      textTransform: 'uppercase',
                    }}
                  >
                    Abierto
                  </div>
                );
              }

              return (
                <HoverTooltip
                  key={pack.slotId}
                  content={
                    <TooltipCard
                      title={pack.name}
                      subtitle={packDef?.englishName}
                      badges={[
                        { label: meta.label, className: meta.badgeClass },
                        { label: pack.size, className: '' },
                      ]}
                      description={
                        packDef?.description ??
                        `Abre este sobre ${meta.label} para elegir cartas.`
                      }
                      accentColor={meta.accent}
                    />
                  }
                  placement="top"
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <div
                      className="joker-card edition-foil"
                      style={{
                        width: 112,
                        height: 126,
                        borderColor: meta.accent,
                        background: `linear-gradient(155deg, ${meta.accent}66 0%, #15212b 65%, #0c1218 100%)`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 6px',
                        textAlign: 'center',
                      }}
                      onClick={() => {
                        if (!affordable) return;
                        soundEngine.playPackOpen();
                        dispatch({
                          type: 'BUY_AND_OPEN_PACK',
                          slotId: pack.slotId,
                        });
                      }}
                    >
                      <span
                        className={`neon-badge ${meta.badgeClass}`}
                        style={{ fontSize: '0.6rem', padding: '1px 6px' }}
                      >
                        {pack.size}
                      </span>
                      <div style={{ fontSize: '1.9rem', lineHeight: 1 }}>
                        {meta.icon}
                      </div>
                      <div
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 900,
                          color: '#ffffff',
                          textShadow: '0 1.5px 0 #000',
                          lineHeight: 1.15,
                        }}
                      >
                        {pack.name}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="balatro-btn balatro-btn--blue"
                      disabled={!affordable}
                      onClick={() => {
                        if (!affordable) return;
                        soundEngine.playPackOpen();
                        dispatch({
                          type: 'BUY_AND_OPEN_PACK',
                          slotId: pack.slotId,
                        });
                      }}
                      style={{ padding: '5px 12px', fontSize: '0.72rem' }}
                    >
                      Abrir {pack.cost === 0 ? 'GRATIS' : `$${pack.cost}`}
                    </button>
                  </div>
                </HoverTooltip>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ShopScreen;
