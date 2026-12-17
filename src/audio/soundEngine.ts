/**
 * Pure Web Audio API Procedural Sound & Music Synthesizer for Balatro
 * Zero external runtime dependencies.
 *
 * Features:
 * - Lazy AudioContext creation & automatic unlock on first user interaction
 * - Persistent Master / SFX / Music volume & mute toggles in localStorage
 * - Dreamy, hypnotic Balatro-inspired procedural FM/Rhodes synth + warm sub-bass
 *   + tape wow/flutter & soft vinyl bed with dynamic modes ('normal', 'shop', 'boss', 'menu')
 * - Full arcade-juicy procedural SFX suite with combo-ascending pitch curves
 */

export type MusicMode = 'normal' | 'shop' | 'boss' | 'menu';

export interface AudioSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  sfxMuted: boolean;
  musicMuted: boolean;
  musicMode: MusicMode;
}

export type AudioSettingsListener = (settings: AudioSettings) => void;

const STORAGE_KEY = 'balatro_audio_settings_v1';

const DEFAULT_SETTINGS: AudioSettings = {
  masterVolume: 0.8,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  muted: false,
  sfxMuted: false,
  musicMuted: false,
  musicMode: 'normal',
};

interface ChordStep {
  rootMidi: number;
  chordMidi: readonly number[];
  arpMidi: readonly number[];
}

// Hypnotic Balatro-esque minor-9th / Dorian / Phrygian-dominant chord loop (in C minor / F Dorian)
const NORMAL_PROGRESSION: readonly ChordStep[] = [
  {
    rootMidi: 36, // C2
    chordMidi: [60, 63, 67, 70, 74], // Cm9
    arpMidi: [72, 74, 75, 79, 75, 74, 70, 67],
  },
  {
    rootMidi: 41, // F2
    chordMidi: [60, 65, 69, 72, 75], // F9 / F7
    arpMidi: [72, 75, 77, 81, 77, 75, 72, 69],
  },
  {
    rootMidi: 44, // Ab2
    chordMidi: [63, 67, 68, 72, 75], // Abmaj7#11/9
    arpMidi: [75, 79, 80, 84, 80, 79, 75, 72],
  },
  {
    rootMidi: 43, // G2
    chordMidi: [59, 62, 65, 68, 74], // G7b9
    arpMidi: [71, 74, 77, 79, 80, 77, 74, 71],
  },
];

const SHOP_PROGRESSION: readonly ChordStep[] = [
  {
    rootMidi: 41, // F2
    chordMidi: [60, 64, 67, 69, 74], // Fmaj9/6 lounge
    arpMidi: [72, 76, 79, 81, 79, 76, 74, 72],
  },
  {
    rootMidi: 38, // D2
    chordMidi: [60, 65, 69, 72, 76], // Dm11
    arpMidi: [72, 74, 77, 81, 77, 76, 72, 69],
  },
  {
    rootMidi: 43, // G2
    chordMidi: [62, 65, 69, 71, 76], // G13
    arpMidi: [74, 76, 77, 81, 79, 76, 74, 71],
  },
  {
    rootMidi: 36, // C2
    chordMidi: [58, 62, 64, 67, 72], // C9
    arpMidi: [70, 72, 76, 79, 76, 74, 72, 67],
  },
];

const BOSS_PROGRESSION: readonly ChordStep[] = [
  {
    rootMidi: 36, // C2
    chordMidi: [60, 63, 66, 70, 75], // Cm(b5)9 tense
    arpMidi: [72, 75, 78, 82, 78, 75, 72, 66],
  },
  {
    rootMidi: 37, // Db2 (Phrygian tension)
    chordMidi: [61, 65, 68, 72, 75], // Dbmaj7#11
    arpMidi: [73, 77, 80, 84, 80, 77, 73, 68],
  },
  {
    rootMidi: 34, // Bb1
    chordMidi: [58, 61, 65, 68, 73], // Bbm9
    arpMidi: [70, 73, 77, 80, 77, 73, 70, 65],
  },
  {
    rootMidi: 31, // G1
    chordMidi: [59, 62, 65, 68, 71], // Gdim7/G7b9
    arpMidi: [71, 74, 77, 80, 83, 80, 77, 74],
  },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private tapeFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private vinylSource: AudioBufferSourceNode | null = null;
  private vinylGain: GainNode | null = null;

  private settings: AudioSettings;
  private listeners: Set<AudioSettingsListener> = new Set();

  private musicTimerId: number | null = null;
  private musicActive = false;
  private nextStepTime = 0;
  private currentStep = 0;

  private lastHoverAt = 0;
  private unlockBound = false;

  constructor() {
    this.settings = this.loadSettings();
    this.bindGlobalUnlock();
  }

  // ---------------------------------------------------------------------------
  // Settings & Persistence
  // ---------------------------------------------------------------------------

  private loadSettings(): AudioSettings {
    if (typeof window === 'undefined') {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      const validMode: MusicMode =
        parsed.musicMode === 'normal' ||
        parsed.musicMode === 'shop' ||
        parsed.musicMode === 'boss' ||
        parsed.musicMode === 'menu'
          ? parsed.musicMode
          : DEFAULT_SETTINGS.musicMode;

      return {
        masterVolume:
          typeof parsed.masterVolume === 'number'
            ? clamp01(parsed.masterVolume)
            : DEFAULT_SETTINGS.masterVolume,
        sfxVolume:
          typeof parsed.sfxVolume === 'number'
            ? clamp01(parsed.sfxVolume)
            : DEFAULT_SETTINGS.sfxVolume,
        musicVolume:
          typeof parsed.musicVolume === 'number'
            ? clamp01(parsed.musicVolume)
            : DEFAULT_SETTINGS.musicVolume,
        muted: Boolean(parsed.muted),
        sfxMuted: Boolean(parsed.sfxMuted),
        musicMuted: Boolean(parsed.musicMuted),
        musicMode: validMode,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private saveSettings(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota or private mode errors
    }
    const snapshot = this.getSettings();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public subscribe(listener: AudioSettingsListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setMasterVolume(volume: number): void {
    this.settings.masterVolume = clamp01(volume);
    this.applyGains();
    this.saveSettings();
  }

  public setSfxVolume(volume: number): void {
    this.settings.sfxVolume = clamp01(volume);
    this.applyGains();
    this.saveSettings();
  }

  public setMusicVolume(volume: number): void {
    this.settings.musicVolume = clamp01(volume);
    this.applyGains();
    this.saveSettings();
  }

  public setMuted(muted: boolean): void {
    this.settings.muted = muted;
    this.applyGains();
    this.saveSettings();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  public setSfxMuted(muted: boolean): void {
    this.settings.sfxMuted = muted;
    this.applyGains();
    this.saveSettings();
  }

  public toggleSfxMute(): boolean {
    this.setSfxMuted(!this.settings.sfxMuted);
    return this.settings.sfxMuted;
  }

  public setMusicMuted(muted: boolean): void {
    this.settings.musicMuted = muted;
    this.applyGains();
    this.saveSettings();
  }

  public toggleMusicMute(): boolean {
    this.setMusicMuted(!this.settings.musicMuted);
    return this.settings.musicMuted;
  }

  // ---------------------------------------------------------------------------
  // Lazy AudioContext Initialization & First-Gesture Unlock
  // ---------------------------------------------------------------------------

  private bindGlobalUnlock(): void {
    if (typeof window === 'undefined' || this.unlockBound) return;
    this.unlockBound = true;

    const handleGesture = () => {
      void this.unlock();
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'click'] as const;
    const onFirstUnlock = () => {
      handleGesture();
      if (this.ctx && this.ctx.state === 'running') {
        events.forEach((evt) => window.removeEventListener(evt, onFirstUnlock, true));
      }
    };

    events.forEach((evt) => {
      window.addEventListener(evt, onFirstUnlock, { capture: true, passive: true });
    });
  }

  public async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Browser still waiting on explicit user interaction
      }
    }
    if (this.musicActive && this.musicTimerId === null && ctx.state === 'running') {
      this.startSchedulerLoop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as WebkitWindow).webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }

      const ctx = this.ctx;

      // Master dynamics compressor prevents clipping during rapid retriggers & XMult stacks
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);
      compressor.connect(ctx.destination);

      const master = ctx.createGain();
      master.connect(compressor);
      this.masterGain = master;

      const sfx = ctx.createGain();
      sfx.connect(master);
      this.sfxBus = sfx;

      // Warm analog tape filter + dreamy stereo-style echo on music bus
      const tapeFilter = ctx.createBiquadFilter();
      tapeFilter.type = 'lowpass';
      tapeFilter.frequency.setValueAtTime(
        this.getTargetFilterFreq(this.settings.musicMode),
        ctx.currentTime
      );
      tapeFilter.Q.setValueAtTime(0.85, ctx.currentTime);
      tapeFilter.connect(master);
      this.tapeFilter = tapeFilter;

      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.375, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.28, ctx.currentTime);
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(1600, ctx.currentTime);
      const delayWet = ctx.createGain();
      delayWet.gain.setValueAtTime(0.22, ctx.currentTime);

      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(tapeFilter);

      const music = ctx.createGain();
      music.connect(tapeFilter);
      music.connect(delay);
      this.musicBus = music;

      this.noiseBuffer = this.createNoiseBuffer(ctx, 2.0);
      this.applyGains();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish warm noise via Paul Kellet filter approximation
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.16;
      data[i] = Math.max(-1, Math.min(1, pink));
    }
    return buffer;
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxBus || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const masterVal = this.settings.muted ? 0 : this.settings.masterVolume;
    const sfxVal = this.settings.sfxMuted ? 0 : this.settings.sfxVolume;
    const musicVal = this.settings.musicMuted ? 0 : this.settings.musicVolume;

    this.masterGain.gain.setTargetAtTime(masterVal, now, 0.02);
    this.sfxBus.gain.setTargetAtTime(sfxVal, now, 0.02);
    this.musicBus.gain.setTargetAtTime(musicVal, now, 0.04);
  }

  private canPlaySfx(): { ctx: AudioContext; bus: GainNode } | null {
    if (this.settings.muted || this.settings.sfxMuted || this.settings.sfxVolume <= 0.001) {
      return null;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return null;
    return { ctx, bus: this.sfxBus };
  }

  // ---------------------------------------------------------------------------
  // Procedural Balatro Background Music Loop
  // ---------------------------------------------------------------------------

  private getTargetFilterFreq(mode: MusicMode): number {
    switch (mode) {
      case 'shop':
        return 1550; // Warm, laid-back lounge muffled Rhodes
      case 'boss':
        return 3600; // Sharp, dramatic, urgent high harmonics
      case 'menu':
        return 1900; // Dreamy floating pad feel
      case 'normal':
      default:
        return 2450; // Hypnotic balanced Balatro table vibe
    }
  }

  public startMusic(mode?: MusicMode): void {
    if (mode) {
      this.settings.musicMode = mode;
      this.saveSettings();
    }
    this.musicActive = true;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.updateTapeFilterForMode(this.settings.musicMode);
    this.startVinylBed(ctx);
    if (this.musicTimerId === null) {
      this.startSchedulerLoop();
    }
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.stopVinylBed();
  }

  public isMusicPlaying(): boolean {
    return this.musicActive;
  }

  public setMusicMode(mode: MusicMode): void {
    if (this.settings.musicMode === mode) return;
    this.settings.musicMode = mode;
    this.updateTapeFilterForMode(mode);
    this.saveSettings();
  }

  private updateTapeFilterForMode(mode: MusicMode): void {
    if (!this.ctx || !this.tapeFilter) return;
    const target = this.getTargetFilterFreq(mode);
    this.tapeFilter.frequency.setTargetAtTime(target, this.ctx.currentTime, 0.35);
    this.tapeFilter.Q.setTargetAtTime(mode === 'boss' ? 1.6 : 0.85, this.ctx.currentTime, 0.35);
  }

  private startVinylBed(ctx: AudioContext): void {
    if (this.vinylSource || !this.noiseBuffer || !this.musicBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(1100, ctx.currentTime);
    band.Q.setValueAtTime(0.9, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.014, ctx.currentTime);

    src.connect(band);
    band.connect(gain);
    gain.connect(this.musicBus);
    src.start();

    this.vinylSource = src;
    this.vinylGain = gain;
  }

  private stopVinylBed(): void {
    if (this.vinylSource && this.ctx && this.vinylGain) {
      try {
        this.vinylGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
        this.vinylSource.stop(this.ctx.currentTime + 0.15);
      } catch {
        // Ignore already-stopped errors
      }
    }
    this.vinylSource = null;
    this.vinylGain = null;
  }

  private startSchedulerLoop(): void {
    if (typeof window === 'undefined' || !this.ctx) return;
    if (this.musicTimerId !== null) return;

    this.nextStepTime = this.ctx.currentTime + 0.06;

    this.musicTimerId = window.setInterval(() => {
      if (!this.musicActive || !this.ctx || !this.musicBus) return;
      if (this.ctx.state !== 'running') return;

      const lookahead = 0.32;
      if (this.nextStepTime < this.ctx.currentTime - 0.5) {
        this.nextStepTime = this.ctx.currentTime + 0.05;
      }

      while (this.nextStepTime < this.ctx.currentTime + lookahead) {
        this.scheduleMusicStep(this.ctx, this.musicBus, this.currentStep, this.nextStepTime);
        const stepDuration = this.getStepDuration(this.settings.musicMode, this.currentStep);
        this.nextStepTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 32; // 4 bars of 8 eighth-steps
      }
    }, 100);
  }

  private getStepDuration(mode: MusicMode, step: number): number {
    // Subtle swing on shop mode, driving pulse on boss mode, hypnotic glide on normal
    if (mode === 'shop') {
      const base = 0.31;
      return step % 2 === 0 ? base * 1.12 : base * 0.88;
    }
    if (mode === 'boss') {
      return 0.245;
    }
    if (mode === 'menu') {
      return 0.34;
    }
    return 0.285;
  }

  private scheduleMusicStep(
    ctx: AudioContext,
    bus: GainNode,
    step: number,
    time: number
  ): void {
    if (this.settings.muted || this.settings.musicMuted || this.settings.musicVolume <= 0.001) {
      return;
    }

    const mode = this.settings.musicMode;
    const barIdx = Math.floor(step / 8) % 4;
    const beatInBar = step % 8;

    const progression =
      mode === 'shop'
        ? SHOP_PROGRESSION
        : mode === 'boss'
          ? BOSS_PROGRESSION
          : NORMAL_PROGRESSION;
    const bar = progression[barIdx];

    // Analog tape slow pitch drift (wow & flutter in cents)
    const tapeDriftCents = Math.sin(time * 0.85) * 6 + Math.sin(time * 2.7) * 2.5;

    // 1. Dreamy detuned FM Rhodes chord swell on beat 0 (and light syncopated stab on beat 5)
    if (beatInBar === 0) {
      const chordDur = mode === 'boss' ? 1.75 : 2.15;
      bar.chordMidi.forEach((midi, idx) => {
        const strumOffset = idx * 0.022;
        this.scheduleRhodesVoice(
          ctx,
          bus,
          midiToFreq(midi),
          time + strumOffset,
          chordDur,
          0.065,
          tapeDriftCents + (idx % 2 === 0 ? 5 : -5),
          mode === 'boss' ? 2.2 : 1.1
        );
      });
    } else if (beatInBar === 5 && mode !== 'menu') {
      bar.chordMidi.slice(1, 4).forEach((midi, idx) => {
        this.scheduleRhodesVoice(
          ctx,
          bus,
          midiToFreq(midi),
          time + idx * 0.015,
          0.65,
          0.036,
          tapeDriftCents - 4,
          mode === 'boss' ? 1.8 : 0.9
        );
      });
    }

    // 2. Warm Sub-Bass pulse
    if (mode === 'boss') {
      // Driving eighth-note octave/root bassline on Boss Blind
      const bassMidi = beatInBar % 4 === 2 ? bar.rootMidi + 12 : bar.rootMidi;
      this.scheduleSubBass(ctx, bus, midiToFreq(bassMidi), time, 0.22, 0.16);
    } else if (mode === 'shop') {
      // Laid-back walking lounge bass on beats 0, 3, 4, 6
      if (beatInBar === 0 || beatInBar === 3 || beatInBar === 4 || beatInBar === 6) {
        const offset = beatInBar === 3 ? 7 : beatInBar === 6 ? 10 : 0;
        this.scheduleSubBass(
          ctx,
          bus,
          midiToFreq(bar.rootMidi + offset),
          time,
          0.42,
          0.13
        );
      }
    } else {
      // Hypnotic deep warm sub sustain on beats 0, 3, 6
      if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
        const fifth = beatInBar === 6 ? 7 : 0;
        const dur = beatInBar === 0 ? 0.75 : 0.45;
        this.scheduleSubBass(
          ctx,
          bus,
          midiToFreq(bar.rootMidi + fifth),
          time,
          dur,
          mode === 'menu' ? 0.1 : 0.14
        );
      }
    }

    // 3. Hypnotic shimmering bell arpeggio
    const playArp =
      mode === 'boss'
        ? true
        : mode === 'menu'
          ? beatInBar % 2 === 0
          : beatInBar !== 4;
    if (playArp) {
      const arpNote = bar.arpMidi[beatInBar % bar.arpMidi.length];
      const arpGain = mode === 'boss' ? 0.042 : mode === 'shop' ? 0.032 : 0.036;
      this.scheduleDreamBell(
        ctx,
        bus,
        midiToFreq(arpNote),
        time,
        mode === 'boss' ? 0.28 : 0.44,
        arpGain,
        tapeDriftCents
      );
    }

    // 4. Soft brushed percussion pulse (muted kick & soft brushed hat)
    if (mode !== 'menu') {
      if (beatInBar === 0 || (mode === 'boss' && beatInBar === 4)) {
        this.scheduleSoftPulseKick(ctx, bus, time, mode === 'boss' ? 0.16 : 0.09);
      }
      if (beatInBar % 2 === 1 || mode === 'boss') {
        this.scheduleBrushHat(
          ctx,
          bus,
          time,
          beatInBar % 2 === 1 ? 0.022 : 0.011
        );
      }
    }
  }

  private scheduleRhodesVoice(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    duration: number,
    peakGain: number,
    detuneCents: number,
    fmAmount: number
  ): void {
    // FM Modulator (2:1 tine bell harmonic)
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, time);
    mod.detune.setValueAtTime(detuneCents, time);

    modGain.gain.setValueAtTime(freq * fmAmount, time);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.12), time + duration * 0.55);

    // Carrier
    const carrier = ctx.createOscillator();
    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(freq, time);
    carrier.detune.setValueAtTime(detuneCents, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.018);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.45, time + duration * 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(bus);

    mod.start(time);
    carrier.start(time);
    mod.stop(time + duration + 0.04);
    carrier.stop(time + duration + 0.04);
  }

  private scheduleSubBass(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    duration: number,
    peakGain: number
  ): void {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const warmSaw = ctx.createOscillator();
    warmSaw.type = 'sawtooth';
    warmSaw.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 3.8, time);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.6, time + duration);
    filter.Q.setValueAtTime(1.4, time);

    const sawMix = ctx.createGain();
    sawMix.gain.setValueAtTime(0.35, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    warmSaw.connect(sawMix);
    sawMix.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(bus);

    sub.start(time);
    warmSaw.start(time);
    sub.stop(time + duration + 0.03);
    warmSaw.stop(time + duration + 0.03);
  }

  private scheduleDreamBell(
    ctx: AudioContext,
    bus: GainNode,
    freq: number,
    time: number,
    duration: number,
    peakGain: number,
    detuneCents: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime(detuneCents + 4, time);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtone.detune.setValueAtTime(detuneCents - 6, time);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + duration * 0.5);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(env);
    overtone.connect(overGain);
    overGain.connect(env);
    env.connect(bus);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.02);
    overtone.stop(time + duration + 0.02);
  }

  private scheduleSoftPulseKick(
    ctx: AudioContext,
    bus: GainNode,
    time: number,
    peakGain: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);

    osc.connect(env);
    env.connect(bus);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private scheduleBrushHat(
    ctx: AudioContext,
    bus: GainNode,
    time: number,
    peakGain: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(5200, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(hp);
    hp.connect(env);
    env.connect(bus);

    const offset = Math.random() * 1.2;
    src.start(time, offset, 0.08);
  }

  // ---------------------------------------------------------------------------
  // Low-level Procedural SFX Helpers
  // ---------------------------------------------------------------------------

  private triggerNoiseBurst(
    ctx: AudioContext,
    bus: GainNode,
    time: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainPeak: number
  ): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), time + duration);
    filter.Q.setValueAtTime(q, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + Math.min(0.008, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(bus);

    const offset = Math.random() * Math.max(0.1, 1.8 - duration);
    src.start(time, offset, duration + 0.04);
  }

  private triggerTone(
    ctx: AudioContext,
    bus: GainNode,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    time: number,
    duration: number,
    gainPeak: number,
    attack = 0.005
  ): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), time);
    if (Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), time + duration);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gainPeak, time + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(env);
    env.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  /**
   * Maps comboIndex (0, 1, 2, ...) to an ascending pitch multiplier
   * that rises smoothly in musical semitone steps without becoming painfully piercing.
   */
  private getComboPitchMultiplier(comboIndex: number): number {
    const idx = Math.max(0, comboIndex);
    // Smooth logarithmic curve: 1 semitone per step up to 16, then gentler micro-steps up to +30 semitones
    const semitones = idx <= 16 ? idx : 16 + Math.log2(1 + (idx - 16)) * 3.5;
    return Math.pow(2, Math.min(30, semitones) / 12);
  }

  // ---------------------------------------------------------------------------
  // Card Handling SFX
  // ---------------------------------------------------------------------------

  public playCardHover(): void {
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowPerf - this.lastHoverAt < 28) return; // Smooth throttle across fanned cards
    this.lastHoverAt = nowPerf;

    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    // Subtle crisp paper brush + soft wooden/felt tap
    this.triggerNoiseBurst(ctx, bus, t, 0.032, 'bandpass', 2400 * jitter, 1400 * jitter, 1.8, 0.08);
    this.triggerTone(ctx, bus, 'sine', 420 * jitter, 290 * jitter, t, 0.028, 0.045, 0.002);
  }

  public playCardSelect(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Snappy upward card flick + crisp tonal pop
    this.triggerNoiseBurst(ctx, bus, t, 0.055, 'bandpass', 1500, 3600, 1.4, 0.18);
    this.triggerTone(ctx, bus, 'triangle', 310, 620, t, 0.075, 0.19, 0.003);
    this.triggerTone(ctx, bus, 'sine', 620, 930, t + 0.012, 0.065, 0.1, 0.003);
  }

  public playCardDeselect(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Soft downward card tuck
    this.triggerNoiseBurst(ctx, bus, t, 0.048, 'bandpass', 2400, 1100, 1.3, 0.13);
    this.triggerTone(ctx, bus, 'triangle', 470, 245, t, 0.07, 0.15, 0.003);
  }

  public playCardDeal(cardIndex = 0): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;
    const pitch = Math.pow(2, Math.min(12, Math.max(0, cardIndex)) / 28);

    // Crisp card-slide snap
    this.triggerNoiseBurst(ctx, bus, t, 0.068, 'bandpass', 1800 * pitch, 3800 * pitch, 1.2, 0.22);
    this.triggerTone(ctx, bus, 'sine', 240 * pitch, 150 * pitch, t + 0.01, 0.045, 0.1, 0.002);
  }

  public playCardDiscard(cardIndex = 0): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;
    const pitch = Math.max(0.75, 1 - cardIndex * 0.03);

    // Breezy paper swoosh away
    this.triggerNoiseBurst(ctx, bus, t, 0.095, 'bandpass', 2600 * pitch, 720 * pitch, 0.9, 0.2);
    this.triggerTone(ctx, bus, 'triangle', 260 * pitch, 125 * pitch, t, 0.08, 0.11, 0.004);
  }

  // ---------------------------------------------------------------------------
  // Core Balatro Scoring SFX (Chips, Mult, XMult, Retrigger)
  // ---------------------------------------------------------------------------

  /**
   * Crisp arcade bell/plink that ascends smoothly in pitch with each consecutive trigger!
   */
  public playChipTick(comboIndex = 0): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    const mult = this.getComboPitchMultiplier(comboIndex);
    const baseFreq = 523.25 * mult; // Starts at bright C5

    // FM glassy arcade bell plink
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(baseFreq * 2.5, t);
    modGain.gain.setValueAtTime(baseFreq * 1.35, t);
    modGain.gain.exponentialRampToValueAtTime(1, t + 0.075);

    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(baseFreq, t);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.26, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(bus);

    mod.start(t);
    carrier.start(t);
    mod.stop(t + 0.18);
    carrier.stop(t + 0.18);

    // Bright upper sparkle click
    this.triggerTone(ctx, bus, 'triangle', baseFreq * 2, baseFreq * 2.02, t, 0.05, 0.09, 0.002);
  }

  /**
   * Punchy warm synth hit ascending smoothly with comboIndex!
   */
  public playMultTick(comboIndex = 0): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    const mult = this.getComboPitchMultiplier(comboIndex);
    const baseFreq = 261.63 * mult; // Starts at punchy C4

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(baseFreq * 1.03, t);
    saw.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.045);

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(baseFreq * 0.5, t);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(12000, baseFreq * 9), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(300, baseFreq * 2.4), t + 0.17);
    filter.Q.setValueAtTime(3.2, t);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.28, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);

    saw.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(bus);

    saw.start(t);
    sub.start(t);
    saw.stop(t + 0.21);
    sub.stop(t + 0.21);
  }

  /**
   * Dramatic resonant power chord / flame impact that hits harder for bigger XMult!
   */
  public playXMultHit(comboIndex = 0, xValue = 1.5): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Scale intensity smoothly from X1.5 up to massive X10+ hits
    const clampedX = Math.max(1.1, xValue);
    const intensity = Math.min(1, Math.log2(clampedX) / 3.2); // ~0.18 at X1.5, ~0.31 at X2, 1.0 at X9.2+
    const duration = 0.28 + intensity * 0.28;
    const gainScale = 0.22 + intensity * 0.16;

    const pitchMult = this.getComboPitchMultiplier(comboIndex);
    const rootFreq = 196.0 * pitchMult; // G3 base power chord

    // Power chord intervals: Root, Fifth (1.5x), Octave (2x), plus Major/Sharp9 shimmer on huge XMult
    const ratios = clampedX >= 3 ? [1, 1.498, 2, 2.52, 3] : [1, 1.498, 2];

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(15000, 3200 + intensity * 7500), t);
    filter.frequency.exponentialRampToValueAtTime(650 + intensity * 900, t + duration);
    filter.Q.setValueAtTime(3.5 + intensity * 3.0, t);

    const chordEnv = ctx.createGain();
    chordEnv.gain.setValueAtTime(0.0001, t);
    chordEnv.gain.linearRampToValueAtTime(gainScale, t + 0.006);
    chordEnv.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    filter.connect(chordEnv);
    chordEnv.connect(bus);

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      const f = rootFreq * ratio;
      osc.frequency.setValueAtTime(f * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * (5 + intensity * 7), t);

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(1 / Math.sqrt(ratios.length), t);
      osc.connect(voiceGain);
      voiceGain.connect(filter);

      osc.start(t);
      osc.stop(t + duration + 0.03);
    });

    // Sub-boom punch + fiery flame whoosh burst
    this.triggerTone(ctx, bus, 'sine', 135 + intensity * 40, 42, t, 0.2 + intensity * 0.12, 0.28 + intensity * 0.12, 0.003);
    this.triggerNoiseBurst(
      ctx,
      bus,
      t,
      0.16 + intensity * 0.18,
      'bandpass',
      2800 + intensity * 2400,
      550,
      1.2,
      0.16 + intensity * 0.16
    );
  }

  public playRetrigger(comboIndex = 0): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;
    const mult = this.getComboPitchMultiplier(Math.min(12, comboIndex));

    // Signature snappy double-chirp "Again! / ¡Otra vez!"
    this.triggerTone(ctx, bus, 'square', 660 * mult, 780 * mult, t, 0.055, 0.12, 0.002);
    this.triggerTone(ctx, bus, 'square', 880 * mult, 1174 * mult, t + 0.052, 0.085, 0.15, 0.002);
  }

  // ---------------------------------------------------------------------------
  // Economy, Shop, Consumables & Special Event SFX
  // ---------------------------------------------------------------------------

  public playCoin(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Gleaming dual-harmonic gold coin clink
    this.triggerTone(ctx, bus, 'sine', 1318.5, 1318.5, t, 0.08, 0.18, 0.002); // E6
    this.triggerTone(ctx, bus, 'sine', 1975.5, 1975.5, t + 0.042, 0.22, 0.22, 0.002); // B6
    this.triggerTone(ctx, bus, 'triangle', 3951.0, 3951.0, t + 0.042, 0.11, 0.07, 0.002);
  }

  public playBuy(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Upbeat cash-register triad + coin shimmer
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.triggerTone(ctx, bus, 'triangle', freq, freq, t + i * 0.038, 0.14, 0.18, 0.003);
    });
    this.triggerTone(ctx, bus, 'sine', 2093, 2093, t + 0.13, 0.22, 0.14, 0.002);
  }

  public playSell(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Downward card slip + double coin clink
    this.triggerNoiseBurst(ctx, bus, t, 0.07, 'bandpass', 2200, 900, 1.1, 0.15);
    this.triggerTone(ctx, bus, 'triangle', 620, 340, t, 0.09, 0.16, 0.003);
    this.triggerTone(ctx, bus, 'sine', 1567.98, 1567.98, t + 0.075, 0.14, 0.17, 0.002);
    this.triggerTone(ctx, bus, 'sine', 2093.0, 2093.0, t + 0.125, 0.2, 0.19, 0.002);
  }

  public playReroll(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Rapid mechanical roulette/slot tumble + fresh chime
    const tumbleFreqs = [392, 440, 523.25, 587.33, 659.25, 783.99];
    tumbleFreqs.forEach((f, idx) => {
      const start = t + idx * 0.034;
      this.triggerTone(ctx, bus, 'triangle', f, f * 1.06, start, 0.055, 0.15, 0.002);
      this.triggerNoiseBurst(ctx, bus, start, 0.024, 'bandpass', 1800 + idx * 250, 1400, 2.0, 0.08);
    });
  }

  public playPackOpen(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Foil wrapper tear + magical sparkling fanfare arpeggio
    this.triggerNoiseBurst(ctx, bus, t, 0.16, 'bandpass', 1400, 5600, 1.3, 0.26);
    const sparkle = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    sparkle.forEach((f, idx) => {
      const start = t + 0.09 + idx * 0.048;
      this.triggerTone(ctx, bus, 'sine', f, f * 1.01, start, 0.28, 0.18, 0.004);
      this.triggerTone(ctx, bus, 'triangle', f * 2, f * 2, start, 0.14, 0.07, 0.003);
    });
  }

  public playTarotUse(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Mystical arcane reversed-swell chord + occult shimmer
    const chord = [293.66, 349.23, 440.0, 554.37, 659.25]; // Mysterious Dmin/maj9 voicing
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.985, t);
      osc.frequency.linearRampToValueAtTime(f, t + 0.22);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.exponentialRampToValueAtTime(0.11, t + 0.18 + idx * 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);

      osc.connect(env);
      env.connect(bus);
      osc.start(t);
      osc.stop(t + 0.6);
    });
    this.triggerNoiseBurst(ctx, bus, t + 0.05, 0.35, 'bandpass', 900, 3400, 2.5, 0.11);
  }

  public playPlanetLevelUp(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Cosmic sci-fi ascending Lydian synth arpeggio + deep celestial bloom
    const notes = [392.0, 493.88, 587.33, 739.99, 783.99, 1174.66]; // Gmaj7#11 cosmic
    notes.forEach((f, idx) => {
      const start = t + idx * 0.055;
      this.triggerTone(ctx, bus, 'sawtooth', f * 0.99, f, start, 0.26, 0.11, 0.008);
      this.triggerTone(ctx, bus, 'sine', f * 2, f * 2, start + 0.01, 0.32, 0.12, 0.005);
    });
    this.triggerTone(ctx, bus, 'sine', 98.0, 196.0, t, 0.55, 0.2, 0.03);
  }

  public playGlassShatter(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Sharp crystalline crack + cascading high-frequency glass shards
    this.triggerNoiseBurst(ctx, bus, t, 0.14, 'highpass', 3600, 7200, 2.2, 0.34);
    const shards = [2850, 3420, 4180, 2340, 4960, 3110, 5420];
    shards.forEach((f, idx) => {
      const start = t + idx * 0.026 + Math.random() * 0.015;
      this.triggerTone(ctx, bus, 'sine', f, f * 0.92, start, 0.085, 0.14, 0.001);
      this.triggerTone(ctx, bus, 'square', f * 1.41, f * 1.35, start, 0.04, 0.05, 0.001);
    });
  }

  public playDebuff(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Flat dissonant "Nope!" buzzer thud
    this.triggerTone(ctx, bus, 'sawtooth', 165, 118, t, 0.18, 0.18, 0.004);
    this.triggerTone(ctx, bus, 'square', 174, 123, t, 0.18, 0.14, 0.004);
  }

  public playBlindWin(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Triumphant upbeat arcade fanfare
    const fanfare = [
      { f: 523.25, at: 0.0, d: 0.14 },
      { f: 659.25, at: 0.08, d: 0.14 },
      { f: 783.99, at: 0.16, d: 0.16 },
      { f: 1046.5, at: 0.25, d: 0.48 },
    ];
    fanfare.forEach((n) => {
      this.triggerTone(ctx, bus, 'triangle', n.f, n.f, t + n.at, n.d, 0.22, 0.004);
      this.triggerTone(ctx, bus, 'sawtooth', n.f * 0.5, n.f * 0.5, t + n.at, n.d, 0.09, 0.005);
    });
  }

  public playBossIntro(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Ominous deep brassy FM horn swell + dramatic sub-impact
    this.triggerTone(ctx, bus, 'sine', 95, 36, t, 0.65, 0.34, 0.008);
    [65.41, 98.0, 130.81, 155.56].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.02, t);
      osc.frequency.linearRampToValueAtTime(f * 0.98, t + 0.75);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 1 : -1) * 9, t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(220, t);
      lp.frequency.exponentialRampToValueAtTime(1600, t + 0.32);
      lp.frequency.exponentialRampToValueAtTime(300, t + 0.85);
      lp.Q.setValueAtTime(2.5, t);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.88);

      osc.connect(lp);
      lp.connect(env);
      env.connect(bus);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public playGameOver(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Melancholic descending tape-slowdown minor progression
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const start = t + idx * 0.19;
      const dur = idx === 3 ? 0.85 : 0.24;
      const endFreq = idx === 3 ? f * 0.88 : f * 0.97;
      this.triggerTone(ctx, bus, 'triangle', f, endFreq, start, dur, 0.2, 0.01);
      this.triggerTone(ctx, bus, 'sawtooth', f * 0.5, endFreq * 0.5, start, dur, 0.1, 0.01);
    });
  }

  public playVictory(): void {
    const audio = this.canPlaySfx();
    if (!audio) return;
    const { ctx, bus } = audio;
    const t = ctx.currentTime;

    // Grand euphoric Ante-8 Victory fanfare (layered synth brass + sparkling bells)
    const melody = [
      { f: 523.25, at: 0.0, d: 0.16 }, // C5
      { f: 659.25, at: 0.12, d: 0.16 }, // E5
      { f: 783.99, at: 0.24, d: 0.16 }, // G5
      { f: 1046.5, at: 0.36, d: 0.26 }, // C6
      { f: 987.77, at: 0.56, d: 0.16 }, // B5
      { f: 1046.5, at: 0.7, d: 0.2 }, // C6
      { f: 1318.51, at: 0.88, d: 0.85 }, // E6
    ];

    melody.forEach((n) => {
      this.triggerTone(ctx, bus, 'triangle', n.f, n.f, t + n.at, n.d, 0.22, 0.006);
      this.triggerTone(ctx, bus, 'sawtooth', n.f * 0.5, n.f * 0.5, t + n.at, n.d, 0.11, 0.008);
    });

    // Final warm major9 chord bloom
    [261.63, 329.63, 392.0, 493.88, 587.33].forEach((f) => {
      this.triggerTone(ctx, bus, 'sine', f, f, t + 0.88, 1.1, 0.11, 0.03);
    });
  }
}

export const soundEngine = new SoundEngine();
export default soundEngine;
