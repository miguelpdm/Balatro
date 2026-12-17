import type { DeckId, GameSettings, RunState } from '../types/game';

const ACTIVE_RUN_KEY = 'balatro_local_active_run_v1';
const SETTINGS_KEY = 'balatro_local_settings_v1';
const PROFILE_STATS_KEY = 'balatro_local_profile_stats_v1';

const ALL_DECK_IDS: DeckId[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'black',
  'magic',
  'nebula',
  'ghost',
  'abandoned',
  'checkered',
  'zodiac',
  'painted',
  'anaglyph',
  'plasma',
  'erratic',
];

export interface ProfileStats {
  gamesPlayed: number;
  wins: number;
  bestHandScore: number;
  highestAnte: number;
  unlockedDecks: DeckId[];
  discoveredIds: string[];
}

const SWIRL_THEME_IDS = ['classic', 'shop', 'boss', 'endless'] as const;

function parseSwirlThemeId(value: unknown): GameSettings['backgroundTheme'] {
  if (
    typeof value === 'string' &&
    (SWIRL_THEME_IDS as readonly string[]).includes(value)
  ) {
    return value as GameSettings['backgroundTheme'];
  }
  return 'classic';
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  gameSpeed: 1,
  crtEnabled: true,
  highContrastCards: false,
  lockBackgroundTheme: false,
  backgroundTheme: 'classic',
  masterVolume: 0.8,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  muted: false,
};

export const DEFAULT_PROFILE_STATS: ProfileStats = {
  gamesPlayed: 0,
  wins: 0,
  bestHandScore: 0,
  highestAnte: 1,
  unlockedDecks: [...ALL_DECK_IDS],
  discoveredIds: [],
};

// Fallback in-memory storage when running in headless Node/Vitest without localStorage
const memoryStore = new Map<string, string>();

function readRaw(key: string): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage.getItem(key);
    }
  } catch {
    // Fall back to in-memory store if storage access is restricted
  }
  return memoryStore.get(key) ?? null;
}

function writeRaw(key: string, value: string): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // Fall back to in-memory store
  }
  memoryStore.set(key, value);
}

function removeRaw(key: string): void {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage restriction errors
  }
  memoryStore.delete(key);
}

export function saveActiveRun(state: RunState): void {
  if (state.phase === 'MENU' || state.phase === 'GAME_OVER') {
    return;
  }
  writeRaw(ACTIVE_RUN_KEY, JSON.stringify(state));
}

export function loadActiveRun(): RunState | null {
  const raw = readRaw(ACTIVE_RUN_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as RunState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.ante !== 'number' ||
      !Array.isArray(parsed.fullDeck) ||
      !Array.isArray(parsed.jokers)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveRun(): void {
  removeRaw(ACTIVE_RUN_KEY);
}

export function loadGameSettings(): GameSettings {
  const raw = readRaw(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_GAME_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const speed = parsed.gameSpeed === 2 || parsed.gameSpeed === 4 ? parsed.gameSpeed : 1;
    return {
      gameSpeed: speed,
      crtEnabled: typeof parsed.crtEnabled === 'boolean' ? parsed.crtEnabled : DEFAULT_GAME_SETTINGS.crtEnabled,
      highContrastCards:
        typeof parsed.highContrastCards === 'boolean'
          ? parsed.highContrastCards
          : DEFAULT_GAME_SETTINGS.highContrastCards,
      lockBackgroundTheme:
        typeof parsed.lockBackgroundTheme === 'boolean'
          ? parsed.lockBackgroundTheme
          : DEFAULT_GAME_SETTINGS.lockBackgroundTheme,
      backgroundTheme: parseSwirlThemeId(parsed.backgroundTheme),
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.masterVolume))
          : DEFAULT_GAME_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : DEFAULT_GAME_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.sfxVolume))
          : DEFAULT_GAME_SETTINGS.sfxVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_GAME_SETTINGS.muted,
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  writeRaw(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadProfileStats(): ProfileStats {
  const raw = readRaw(PROFILE_STATS_KEY);
  if (!raw) {
    return {
      ...DEFAULT_PROFILE_STATS,
      unlockedDecks: [...ALL_DECK_IDS],
      discoveredIds: [],
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ProfileStats>;
    const unlockedSet = new Set<DeckId>([
      ...ALL_DECK_IDS,
      ...(Array.isArray(parsed.unlockedDecks) ? parsed.unlockedDecks : []),
    ]);
    return {
      gamesPlayed: typeof parsed.gamesPlayed === 'number' ? parsed.gamesPlayed : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      bestHandScore: typeof parsed.bestHandScore === 'number' ? parsed.bestHandScore : 0,
      highestAnte: typeof parsed.highestAnte === 'number' ? parsed.highestAnte : 1,
      unlockedDecks: Array.from(unlockedSet),
      discoveredIds: Array.isArray(parsed.discoveredIds) ? [...new Set(parsed.discoveredIds)] : [],
    };
  } catch {
    return {
      ...DEFAULT_PROFILE_STATS,
      unlockedDecks: [...ALL_DECK_IDS],
      discoveredIds: [],
    };
  }
}

export function markDiscovered(ids: string[]): ProfileStats {
  const current = loadProfileStats();
  if (ids.length === 0) return current;
  const merged = new Set<string>(current.discoveredIds);
  for (const id of ids) {
    if (id) merged.add(id);
  }
  const updated: ProfileStats = {
    ...current,
    discoveredIds: Array.from(merged),
  };
  writeRaw(PROFILE_STATS_KEY, JSON.stringify(updated));
  return updated;
}

export function recordRunOutcome(state: RunState, won: boolean): ProfileStats {
  const current = loadProfileStats();
  const discovered = new Set<string>(current.discoveredIds);
  discovered.add(state.deckId);
  discovered.add(state.stakeId);
  for (const j of state.jokers) discovered.add(j.defId);
  for (const c of state.consumables) discovered.add(c.defId);
  for (const v of state.vouchers) discovered.add(v);
  for (const b of state.bossesSeen) discovered.add(b);

  const updated: ProfileStats = {
    gamesPlayed: current.gamesPlayed + 1,
    wins: current.wins + (won ? 1 : 0),
    bestHandScore: Math.max(current.bestHandScore, state.stats.bestHandScore),
    highestAnte: Math.max(current.highestAnte, state.ante, state.stats.highestAnteReached),
    unlockedDecks: [...current.unlockedDecks],
    discoveredIds: Array.from(discovered),
  };
  writeRaw(PROFILE_STATS_KEY, JSON.stringify(updated));
  return updated;
}
