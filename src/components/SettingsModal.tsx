import { Monitor, Palette, Settings, Volume2, VolumeX, X } from 'lucide-react';
import type {
  AnimationSpeed,
  GameSettings,
  SwirlThemeId,
} from '../types/game';
import { soundEngine } from '../audio/soundEngine';

export interface SettingsModalProps {
  settings: GameSettings;
  /** Palette that matches the current game phase (when fondo is dynamic). */
  currentPhaseTheme: SwirlThemeId;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

const SPEEDS: AnimationSpeed[] = [1, 2, 4];

const BACKGROUND_THEMES: {
  id: SwirlThemeId;
  label: string;
  preview: [string, string];
}[] = [
  { id: 'classic', label: 'Clásico', preview: ['#cf302e', '#17616b'] },
  { id: 'shop', label: 'Tienda', preview: ['#21824f', '#c28f24'] },
  { id: 'boss', label: 'Jefe', preview: ['#bd1c33', '#591785'] },
  { id: 'endless', label: 'Infinito', preview: ['#7526cc', '#14a3b0'] },
];

export function SettingsModal({
  settings,
  currentPhaseTheme,
  onUpdateSettings,
  onClose,
}: SettingsModalProps) {
  const activeTheme = settings.lockBackgroundTheme
    ? settings.backgroundTheme
    : currentPhaseTheme;
  return (
    <div className="balatro-modal-backdrop" onClick={onClose}>
      <div
        className="balatro-panel balatro-modal balatro-scroll"
        style={{
          width: 'min(560px, 94vw)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Settings size={20} color="#ff8a24" />
            <h2
              style={{
                margin: 0,
                fontFamily: 'var(--font-pixel)',
                fontSize: '0.96rem',
              }}
            >
              AJUSTES
            </h2>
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

        {/* Game Speed */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
              Velocidad de Juego
            </div>
            <div style={{ fontSize: '0.74rem', color: '#9db4c0' }}>
              Ritmo de las animaciones de puntuación
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                className={`balatro-btn ${
                  settings.gameSpeed === spd ? 'balatro-btn--blue' : ''
                }`}
                onClick={() => {
                  soundEngine.playCardSelect();
                  onUpdateSettings({ gameSpeed: spd });
                }}
                style={{ padding: '7px 14px', fontSize: '0.82rem' }}
              >
                {spd}X
              </button>
            ))}
          </div>
        </div>

        {/* Visual Toggles: CRT Filter + High Contrast Suits */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Monitor size={18} color="#75d3ff" />
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                  Filtro Retro CRT
                </div>
                <div style={{ fontSize: '0.72rem', color: '#9db4c0' }}>
                  Líneas de escaneo y curvatura de monitor arcade
                </div>
              </div>
            </div>
            <button
              type="button"
              className={`balatro-btn ${
                settings.crtEnabled ? 'balatro-btn--green' : ''
              }`}
              onClick={() => {
                soundEngine.playCardSelect();
                onUpdateSettings({ crtEnabled: !settings.crtEnabled });
              }}
              style={{ padding: '7px 14px', fontSize: '0.76rem', minWidth: 96 }}
            >
              {settings.crtEnabled ? 'Activado' : 'Desactivado'}
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Palette size={18} color="#ffe07d" />
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                  Palos en Alto Contraste (4 Colores)
                </div>
                <div style={{ fontSize: '0.72rem', color: '#9db4c0' }}>
                  ♠ Negro · ♥ Rojo · ♣ Verde azulado · ♦ Naranja
                </div>
              </div>
            </div>
            <button
              type="button"
              className={`balatro-btn ${
                settings.highContrastCards ? 'balatro-btn--green' : ''
              }`}
              onClick={() => {
                soundEngine.playCardSelect();
                onUpdateSettings({
                  highContrastCards: !settings.highContrastCards,
                });
              }}
              style={{ padding: '7px 14px', fontSize: '0.76rem', minWidth: 96 }}
            >
              {settings.highContrastCards ? 'Activado' : 'Clásico'}
            </button>
          </div>
        </div>

        {/* Fixed background theme */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                Fondo fijo
              </div>
              <div style={{ fontSize: '0.72rem', color: '#9db4c0' }}>
                Elige una paleta; al fijarla no cambiará en tienda, jefe, etc.
              </div>
            </div>
            <button
              type="button"
              className={`balatro-btn ${
                settings.lockBackgroundTheme ? 'balatro-btn--green' : ''
              }`}
              onClick={() => {
                soundEngine.playCardSelect();
                const willLock = !settings.lockBackgroundTheme;
                onUpdateSettings({
                  lockBackgroundTheme: willLock,
                  ...(willLock
                    ? { backgroundTheme: activeTheme }
                    : {}),
                });
              }}
              style={{ padding: '7px 14px', fontSize: '0.76rem', minWidth: 96 }}
            >
              {settings.lockBackgroundTheme ? 'Fijado' : 'Dinámico'}
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
            }}
          >
              {BACKGROUND_THEMES.map((theme) => {
                const selected = activeTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className={`balatro-btn ${
                      selected ? 'balatro-btn--blue' : ''
                    }`}
                    onClick={() => {
                      soundEngine.playCardSelect();
                      onUpdateSettings({
                        backgroundTheme: theme.id,
                        lockBackgroundTheme: true,
                      });
                    }}
                    style={{
                      padding: '10px 12px',
                      fontSize: '0.78rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      justifyContent: 'flex-start',
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        flexShrink: 0,
                        background: `linear-gradient(135deg, ${theme.preview[0]}, ${theme.preview[1]})`,
                        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.15)',
                      }}
                    />
                    {theme.label}
                  </button>
                );
              })}
          </div>
        </div>

        {/* Audio Sliders */}
        <div
          className="balatro-panel--inset"
          style={{
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
              Audio Sintetizado
            </span>
            <button
              type="button"
              className={`balatro-btn ${
                settings.muted ? 'balatro-btn--red' : 'balatro-btn--green'
              }`}
              onClick={() => onUpdateSettings({ muted: !settings.muted })}
              style={{ padding: '6px 12px', fontSize: '0.74rem' }}
            >
              {settings.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              {settings.muted ? 'Silenciado' : 'Sonido Activo'}
            </button>
          </div>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Volumen General</span>
              <span>{Math.round(settings.masterVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.masterVolume}
              onChange={(e) =>
                onUpdateSettings({ masterVolume: parseFloat(e.target.value) })
              }
            />
          </label>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Música Ambiental</span>
              <span>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: parseFloat(e.target.value) })
              }
            />
          </label>

          <label
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Efectos SFX</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => {
                onUpdateSettings({ sfxVolume: parseFloat(e.target.value) });
                soundEngine.playChipTick(2);
              }}
            />
          </label>
        </div>

        <button
          type="button"
          className="balatro-btn balatro-btn--blue"
          onClick={onClose}
          style={{ width: '100%' }}
        >
          Listo
        </button>
      </div>
    </div>
  );
}

export default SettingsModal;
