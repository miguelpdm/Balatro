import { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import type { JokerRarity } from '../types/game';
import {
  BOSS_BLINDS,
  DECKS,
  JOKERS,
  PLANETS,
  SKIP_TAGS,
  SPECTRALS,
  TAROTS,
  VOUCHERS,
} from '../data';
import { JokerCardView } from './JokerCardView';
import { ConsumableCardView } from './ConsumableCardView';
import { RARITY_DISPLAY } from './uiHelpers';

export interface CollectionModalProps {
  discoveredIds: string[];
  onClose: () => void;
}

type CollectionTab =
  | 'JOKERS'
  | 'DECKS'
  | 'TAROTS'
  | 'PLANETS'
  | 'SPECTRALS'
  | 'VOUCHERS'
  | 'BOSSES'
  | 'TAGS';

export function CollectionModal({
  discoveredIds,
  onClose,
}: CollectionModalProps) {
  const [tab, setTab] = useState<CollectionTab>('JOKERS');
  const [query, setQuery] = useState('');
  const [rarityFilter, setRarityFilter] = useState<JokerRarity | 'ALL'>('ALL');

  const discoveredSet = useMemo(() => new Set(discoveredIds), [discoveredIds]);
  const q = query.trim().toLowerCase();

  const matchesSearch = (name: string, english: string, desc: string) => {
    if (!q) return true;
    return (
      name.toLowerCase().includes(q) ||
      english.toLowerCase().includes(q) ||
      desc.toLowerCase().includes(q)
    );
  };

  const filteredJokers = useMemo(
    () =>
      JOKERS.filter(
        (j) =>
          (rarityFilter === 'ALL' || j.rarity === rarityFilter) &&
          matchesSearch(j.name, j.englishName, j.description)
      ),
    [q, rarityFilter]
  );

  const filteredDecks = useMemo(
    () => DECKS.filter((d) => matchesSearch(d.name, d.englishName, d.description)),
    [q]
  );
  const filteredTarots = useMemo(
    () => TAROTS.filter((t) => matchesSearch(t.name, t.englishName, t.description)),
    [q]
  );
  const filteredPlanets = useMemo(
    () => PLANETS.filter((p) => matchesSearch(p.name, p.englishName, p.description)),
    [q]
  );
  const filteredSpectrals = useMemo(
    () => SPECTRALS.filter((s) => matchesSearch(s.name, s.englishName, s.description)),
    [q]
  );
  const filteredVouchers = useMemo(
    () => VOUCHERS.filter((v) => matchesSearch(v.name, v.englishName, v.description)),
    [q]
  );
  const filteredBosses = useMemo(
    () => BOSS_BLINDS.filter((b) => matchesSearch(b.name, b.englishName, b.description)),
    [q]
  );
  const filteredTags = useMemo(
    () => SKIP_TAGS.filter((t) => matchesSearch(t.name, t.englishName, t.description)),
    [q]
  );

  const tabs: Array<{ id: CollectionTab; label: string; count: number }> = [
    { id: 'JOKERS', label: 'Comodines', count: JOKERS.length },
    { id: 'DECKS', label: 'Barajas', count: DECKS.length },
    { id: 'TAROTS', label: 'Tarots', count: TAROTS.length },
    { id: 'PLANETS', label: 'Planetas', count: PLANETS.length },
    { id: 'SPECTRALS', label: 'Espectrales', count: SPECTRALS.length },
    { id: 'VOUCHERS', label: 'Vales', count: VOUCHERS.length },
    { id: 'BOSSES', label: 'Ciegas Jefe', count: BOSS_BLINDS.length },
    { id: 'TAGS', label: 'Etiquetas', count: SKIP_TAGS.length },
  ];

  return (
    <div className="balatro-modal-backdrop" onClick={onClose}>
      <div
        className="balatro-panel balatro-modal balatro-scroll"
        style={{
          width: 'min(1120px, 95vw)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={20} color="#c38cff" />
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.96rem',
              }}
            >
              COLECCIÓN COMPLETA
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 10,
                  color: '#8da6b5',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre o efecto..."
                style={{
                  padding: '7px 10px 7px 30px',
                  borderRadius: 8,
                  border: '2px solid #3a4f59',
                  background: '#0d151a',
                  color: '#ffffff',
                  fontFamily: 'var(--font-ui)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  width: 240,
                  outline: 'none',
                }}
              />
            </div>

            <button
              type="button"
              className="balatro-btn"
              onClick={onClose}
              style={{ padding: '6px 10px' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`balatro-btn ${tab === t.id ? 'balatro-btn--purple' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ padding: '7px 11px', fontSize: '0.74rem' }}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        {/* Rarity Filter for Jokers */}
        {tab === 'JOKERS' && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#9ab1bd' }}>
              Rareza:
            </span>
            {(['ALL', 'COMMON', 'UNCOMMON', 'RARE', 'LEGENDARY'] as const).map(
              (rar) => (
                <button
                  key={rar}
                  type="button"
                  className={`balatro-btn ${
                    rarityFilter === rar ? 'balatro-btn--blue' : ''
                  }`}
                  onClick={() => setRarityFilter(rar)}
                  style={{ padding: '4px 10px', fontSize: '0.7rem' }}
                >
                  {rar === 'ALL' ? 'Todos' : RARITY_DISPLAY[rar].label}
                </button>
              )
            )}
            <span style={{ marginLeft: 'auto', fontSize: '0.76rem', color: '#9ab1bd' }}>
              Mostrando {filteredJokers.length} de {JOKERS.length}
            </span>
          </div>
        )}

        {/* Grid Content */}
        <div
          className="balatro-panel--inset balatro-scroll"
          style={{
            padding: 12,
            flex: 1,
            overflowY: 'auto',
            minHeight: 340,
          }}
        >
          {tab === 'JOKERS' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
                gap: 10,
              }}
            >
              {filteredJokers.map((j) => {
                const discovered = discoveredSet.has(j.id);
                return (
                  <div
                    key={j.id}
                    className="balatro-panel"
                    style={{
                      padding: 10,
                      display: 'flex',
                      gap: 10,
                      alignItems: 'center',
                      borderColor: discovered ? 'var(--balatro-gold)' : undefined,
                    }}
                  >
                    <JokerCardView defOverride={j} compact hideTooltip />
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <div style={{ fontWeight: 900, fontSize: '0.86rem' }}>
                        {j.name}
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <span
                          className={`neon-badge ${RARITY_DISPLAY[j.rarity].cssClass}`}
                          style={{ fontSize: '0.6rem', padding: '1px 6px' }}
                        >
                          {RARITY_DISPLAY[j.rarity].label}
                        </span>
                        <span
                          className="neon-badge badge-money"
                          style={{ fontSize: '0.6rem', padding: '1px 6px' }}
                        >
                          ${j.cost}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: '#d2e0e8',
                          lineHeight: 1.28,
                        }}
                      >
                        {j.description}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'DECKS' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              {filteredDecks.map((d) => (
                <div
                  key={d.id}
                  className="balatro-panel"
                  style={{
                    padding: 12,
                    borderColor: d.accentColor,
                    background: `linear-gradient(155deg, ${d.accentColor}30 0%, #141f27 100%)`,
                  }}
                >
                  <div style={{ fontWeight: 900, fontSize: '0.94rem' }}>{d.name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#a5bbc7', marginBottom: 5 }}>
                    {d.englishName}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#e4eef4', lineHeight: 1.3 }}>
                    {d.description}
                  </div>
                </div>
              ))}
            </div>
          )}

          {(tab === 'TAROTS' || tab === 'PLANETS' || tab === 'SPECTRALS') && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              {(tab === 'TAROTS'
                ? filteredTarots
                : tab === 'PLANETS'
                  ? filteredPlanets
                  : filteredSpectrals
              ).map((c) => (
                <div
                  key={c.id}
                  className="balatro-panel"
                  style={{
                    padding: 10,
                    display: 'flex',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <ConsumableCardView defOverride={c} compact hideTooltip />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                    <div style={{ fontWeight: 900, fontSize: '0.88rem' }}>{c.name}</div>
                    <div style={{ fontSize: '0.68rem', color: '#9bb3bf' }}>
                      {c.englishName} · ${c.cost}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#d7e4ec', lineHeight: 1.3 }}>
                      {c.description}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'VOUCHERS' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))',
                gap: 10,
              }}
            >
              {filteredVouchers.map((v) => (
                <div
                  key={v.id}
                  className="balatro-panel balatro-panel--gold"
                  style={{ padding: 12 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span style={{ fontWeight: 900, fontSize: '0.9rem' }}>{v.name}</span>
                    <span
                      className={`neon-badge ${
                        v.tier === 2 ? 'badge-tarot' : 'badge-money'
                      }`}
                      style={{ fontSize: '0.62rem' }}
                    >
                      Nivel {v.tier}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#cbb98f', marginTop: 2 }}>
                    {v.englishName}
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: '#f2e8cf',
                      marginTop: 6,
                      lineHeight: 1.3,
                    }}
                  >
                    {v.description}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'BOSSES' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))',
                gap: 10,
              }}
            >
              {filteredBosses.map((b) => (
                <div
                  key={b.id}
                  className="balatro-panel"
                  style={{
                    padding: 12,
                    borderColor: b.color,
                    background: `linear-gradient(155deg, ${b.color}33 0%, #161d24 100%)`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span style={{ fontWeight: 900, fontSize: '0.92rem' }}>{b.name}</span>
                    <span className="neon-badge badge-mult" style={{ fontSize: '0.62rem' }}>
                      {b.isShowdownBoss ? 'Final Ante 8' : `Ante ${b.minAnte}+`} ·{' '}
                      {b.scoreMultiplier}X
                    </span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#b4c6cf', marginTop: 2 }}>
                    {b.englishName} · Recompensa ${b.rewardMoney}
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: '#f0f5f8',
                      marginTop: 6,
                      lineHeight: 1.3,
                    }}
                  >
                    {b.description}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'TAGS' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                gap: 10,
              }}
            >
              {filteredTags.map((t) => (
                <div key={t.id} className="balatro-panel" style={{ padding: 12 }}>
                  <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#ffe07d' }}>
                    {t.name}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#a0b6c2', marginTop: 2 }}>
                    {t.englishName}
                  </div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: '#e5eff5',
                      marginTop: 6,
                      lineHeight: 1.3,
                    }}
                  >
                    {t.description}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CollectionModal;
