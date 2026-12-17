import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { AnimationSpeed, GameSettings, RunState } from './types/game';
import {
  clearActiveRun,
  createInitialMenuState,
  gameReducer,
  loadActiveRun,
  loadGameSettings,
  loadProfileStats,
  markDiscovered,
  recordRunOutcome,
  saveActiveRun,
  saveGameSettings,
  type ProfileStats,
} from './engine';
import { soundEngine, type MusicMode } from './audio/soundEngine';
import { SwirlBackground, type SwirlTheme } from './components/SwirlBackground';
import { MainMenu } from './components/MainMenu';
import { LeftSidebarHud } from './components/LeftSidebarHud';
import { JokerTray } from './components/JokerTray';
import { ConsumableTray } from './components/ConsumableTray';
import { PlayTableArena } from './components/PlayTableArena';
import { useScoringPlayback } from './components/ScoringAnimator';
import { BlindSelectScreen } from './components/BlindSelectScreen';
import { CashOutPanel } from './components/CashOutPanel';
import { ShopScreen } from './components/ShopScreen';
import { PackOpeningModal } from './components/PackOpeningModal';
import { RunInfoModal } from './components/RunInfoModal';
import { DeckViewerModal } from './components/DeckViewerModal';
import { CollectionModal } from './components/CollectionModal';
import { SettingsModal } from './components/SettingsModal';
import { EndRunOverlay } from './components/EndRunOverlay';

const ACTIVE_RUN_PHASES = new Set<RunState['phase']>([
  'BLIND_SELECT',
  'PLAYING',
  'SCORING',
  'CASH_OUT',
  'SHOP',
  'PACK_OPENING',
]);

export function App() {
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    createInitialMenuState
  );

  const [settings, setSettings] = useState<GameSettings>(() =>
    loadGameSettings()
  );
  const [profile, setProfile] = useState<ProfileStats>(() =>
    loadProfileStats()
  );
  const [savedRun, setSavedRun] = useState<RunState | null>(() =>
    loadActiveRun()
  );

  const [showRunInfo, setShowRunInfo] = useState(false);
  const [showDeckViewer, setShowDeckViewer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const recordedEndPhaseRef = useRef<string | null>(null);

  // Sync audio settings to soundEngine & start ambient synth loop on first gesture
  useEffect(() => {
    soundEngine.setMasterVolume(settings.masterVolume);
    soundEngine.setMusicVolume(settings.musicVolume);
    soundEngine.setSfxVolume(settings.sfxVolume);
    soundEngine.setMuted(settings.muted);
    saveGameSettings(settings);
  }, [settings]);

  useEffect(() => {
    const startOnFirstInteraction = () => {
      void soundEngine.unlock();
      if (!soundEngine.isMusicPlaying()) {
        soundEngine.startMusic('menu');
      }
    };
    window.addEventListener('pointerdown', startOnFirstInteraction, {
      once: true,
      passive: true,
    });
    window.addEventListener('keydown', startOnFirstInteraction, {
      once: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('pointerdown', startOnFirstInteraction);
      window.removeEventListener('keydown', startOnFirstInteraction);
    };
  }, []);

  // Determine dynamic SwirlBackground theme & SoundEngine music mode
  const isBossPhase =
    (state.phase === 'PLAYING' ||
      state.phase === 'SCORING' ||
      state.phase === 'CASH_OUT') &&
    state.currentBlindSlot === 'BOSS';

  const phaseSwirlTheme: SwirlTheme =
    state.phase === 'MENU' || state.phase === 'COLLECTION'
      ? 'classic'
      : state.isEndless
        ? 'endless'
        : state.phase === 'SHOP' || state.phase === 'PACK_OPENING'
          ? 'shop'
          : isBossPhase
            ? 'boss'
            : 'classic';

  const swirlTheme: SwirlTheme = settings.lockBackgroundTheme
    ? settings.backgroundTheme
    : phaseSwirlTheme;

  const musicMode: MusicMode =
    state.phase === 'MENU' || state.phase === 'COLLECTION'
      ? 'menu'
      : state.phase === 'SHOP' || state.phase === 'PACK_OPENING'
        ? 'shop'
        : isBossPhase
          ? 'boss'
          : 'normal';

  useEffect(() => {
    soundEngine.setMusicMode(musicMode);
  }, [musicMode]);

  // Auto-save active run & update discovered collection + profile outcomes
  useEffect(() => {
    if (ACTIVE_RUN_PHASES.has(state.phase)) {
      recordedEndPhaseRef.current = null;
      saveActiveRun(state);
      setSavedRun(state);

      // Mark owned Jokers, Consumables, Vouchers, Tags as discovered
      const idsToMark: string[] = [
        ...state.jokers.map((j) => j.defId),
        ...state.consumables.map((c) => c.defId),
        ...state.vouchers,
        ...state.tags.map((t) => t.tagId),
      ];
      if (idsToMark.length > 0) {
        markDiscovered(idsToMark);
      }
    } else if (state.phase === 'GAME_OVER' || state.phase === 'VICTORY') {
      const endKey = `${state.seed}-${state.phase}-${state.round}`;
      if (recordedEndPhaseRef.current !== endKey) {
        recordedEndPhaseRef.current = endKey;
        const updated = recordRunOutcome(state, state.phase === 'VICTORY');
        setProfile(updated);
      }
      if (state.phase === 'GAME_OVER') {
        clearActiveRun();
        setSavedRun(null);
      }
    } else if (state.phase === 'MENU') {
      setSavedRun(loadActiveRun());
      setProfile(loadProfileStats());
    }
  }, [state]);

  // Auto-dismiss transient statusBanner after 3.8s
  useEffect(() => {
    if (!state.statusBanner) return;
    const t = window.setTimeout(() => {
      dispatch({ type: 'DISMISS_BANNER' });
    }, 3800);
    return () => window.clearTimeout(t);
  }, [state.statusBanner]);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleCycleSpeed = useCallback(() => {
    soundEngine.playCardSelect();
    setSettings((prev) => {
      const nextSpeed: AnimationSpeed =
        prev.gameSpeed === 1 ? 2 : prev.gameSpeed === 2 ? 4 : 1;
      return { ...prev, gameSpeed: nextSpeed };
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setSettings((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  // Choreographed Scoring Playback Hook
  const playback = useScoringPlayback(state, settings.gameSpeed, dispatch);

  const isMenuView =
    state.phase === 'MENU' ||
    (state.phase === 'COLLECTION' &&
      (!state.previousPhase || state.previousPhase === 'MENU'));

  return (
    <div className="balatro-app">
      {/* Psychedelic WebGL Swirl Background */}
      <SwirlBackground
        theme={swirlTheme}
        crtCurvature={settings.crtEnabled}
        spinSpeed={
          settings.lockBackgroundTheme
            ? 0
            : state.phase === 'SCORING'
              ? 1.55
              : 1.0
        }
      />

      {/* Toggleable CRT Scanlines & Vignette Overlay */}
      <div
        className={`crt-overlay ${settings.crtEnabled ? '' : 'crt-overlay--off'}`.trim()}
      />

      {/* Transient Status Toast Banner */}
      {state.statusBanner && (
        <div
          className="balatro-panel balatro-panel--gold anim-score-pop"
          onClick={() => dispatch({ type: 'DISMISS_BANNER' })}
          style={{
            position: 'fixed',
            top: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 8500,
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            fontWeight: 800,
            fontSize: '0.86rem',
            color: '#fff6d1',
          }}
        >
          <span>{state.statusBanner}</span>
          <X size={14} />
        </div>
      )}

      {/* Main Menu vs Active Game Table */}
      {isMenuView ? (
        <MainMenu
          savedRun={savedRun}
          profile={profile}
          dispatch={dispatch}
          onOpenSettings={() => setShowSettings(true)}
        />
      ) : (
        <main className="balatro-table">
          {/* Left HUD Sidebar */}
          <LeftSidebarHud
            state={state}
            settings={settings}
            playback={playback}
            dispatch={dispatch}
            onOpenRunInfo={() => setShowRunInfo(true)}
            onOpenSettings={() => setShowSettings(true)}
            onToggleMute={handleToggleMute}
            onCycleSpeed={handleCycleSpeed}
          />

          {/* Right Main Felt Stage */}
          <section className="balatro-stage">
            {/* Top Shelf: Jokers & Consumables */}
            <div className="balatro-top-shelf">
              <JokerTray
                state={state}
                dispatch={dispatch}
                activeScoreEvent={playback.isScoring ? playback.activeEvent : null}
              />
              <ConsumableTray state={state} dispatch={dispatch} />
            </div>

            {/* Phase-Driven Center + Bottom Stage */}
            {state.phase === 'PLAYING' || state.phase === 'SCORING' ? (
              <PlayTableArena
                state={state}
                dispatch={dispatch}
                playback={playback}
                highContrastCards={settings.highContrastCards}
                onOpenDeckViewer={() => setShowDeckViewer(true)}
              />
            ) : (
              <div
                style={{
                  gridRow: '2 / 4',
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                {state.phase === 'BLIND_SELECT' && (
                  <BlindSelectScreen state={state} dispatch={dispatch} />
                )}
                {state.phase === 'CASH_OUT' && (
                  <CashOutPanel state={state} dispatch={dispatch} />
                )}
                {state.phase === 'SHOP' && (
                  <ShopScreen
                    state={state}
                    dispatch={dispatch}
                    highContrastCards={settings.highContrastCards}
                  />
                )}
                {state.phase === 'PACK_OPENING' && (
                  <PackOpeningModal
                    state={state}
                    dispatch={dispatch}
                    highContrastCards={settings.highContrastCards}
                  />
                )}
              </div>
            )}
          </section>
        </main>
      )}

      {/* Modals & Overlays */}
      {showRunInfo && (
        <RunInfoModal state={state} onClose={() => setShowRunInfo(false)} />
      )}

      {showDeckViewer && (
        <DeckViewerModal
          state={state}
          highContrastCards={settings.highContrastCards}
          onClose={() => setShowDeckViewer(false)}
        />
      )}

      {state.phase === 'COLLECTION' && (
        <CollectionModal
          discoveredIds={profile.discoveredIds}
          onClose={() => dispatch({ type: 'CLOSE_COLLECTION' })}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          currentPhaseTheme={phaseSwirlTheme}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {(state.phase === 'VICTORY' || state.phase === 'GAME_OVER') && (
        <EndRunOverlay state={state} dispatch={dispatch} />
      )}
    </div>
  );
}

export default App;
