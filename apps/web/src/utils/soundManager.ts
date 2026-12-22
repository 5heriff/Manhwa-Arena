import { getBgmUrl, getSfxUrl } from './assets';

export type BgmName = 'lobby' | 'battle';

export type SfxName =
  | 'ui_click'
  | 'turn_start'
  | 'hit_normal'
  | 'hit_crit'
  | 'heal'
  | 'shield'
  | 'buff'
  | 'debuff'
  | 'ult_cutin'
  | 'unit_die'
  | 'chest_open'
  | 'victory'
  | 'defeat';

export interface AudioSettings {
  bgmMuted: boolean;
  sfxMuted: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
}

type SettingsListener = (settings: AudioSettings) => void;

const STORAGE_KEY = 'manhwa_arena_audio_settings_v2';

const DEFAULT_SETTINGS: AudioSettings = {
  bgmMuted: false,
  sfxMuted: false,
  bgmVolume: 0.24,
  sfxVolume: 0.65,
};

/** ضریب نسبی ولوم برای افکت‌های خاص نسبت به تنظیم sfxVolume کاربر */
const SFX_VOLUME_MULTIPLIER: Partial<Record<SfxName, number>> = {
  ui_click: 0.45,
};

/** واریانت‌های صوتی برای افکت‌های پرتکرار (پخش با No-Repeat Random) */
const SFX_VARIANTS: Partial<Record<SfxName, readonly string[]>> = {
  hit_normal: ['hit_normal', 'hit_normal_2', 'hit_normal_3'],
  hit_crit: ['hit_crit', 'hit_crit_2', 'hit_crit_3'],
  ui_click: ['ui_click', 'ui_click_2', 'ui_click_3'],
};

/** کلیدهایی که هنگام پخش، ولوم BGM را به نرمی کاهش (Duck) می‌دهند */
const DUCKING_SFX = new Set<SfxName>(['ult_cutin', 'victory', 'defeat']);

/** مدت پیش‌فرض Ducking در صورت در دسترس نبودن طول دقیق بافر */
const DUCK_FALLBACK_DURATION_MS: Partial<Record<SfxName, number>> = {
  ult_cutin: 2650,
  victory: 3200,
  defeat: 3250,
};

/** تنظیمات Micro-Variation، AoE Throttle و BGM Ducking */
const PITCH_MIN = 0.91;
const PITCH_MAX = 1.09;
const VOLUME_JITTER = 0.1; // ±10%
const AOE_THROTTLE_WINDOW_MS = 60;
const AOE_STAGGER_STEP_MS = 50;
const AOE_THROTTLED_VOLUME_SCALE = 0.65;
const BGM_DUCK_FACTOR = 0.65; // کاهش ۳۵٪ ولوم BGM نسبت به مقدار تنظیم‌شده
const BGM_DUCK_ATTACK_MS = 180;
const BGM_DUCK_RELEASE_MS = 450;

const ALL_SFX_NAMES: readonly SfxName[] = [
  'ui_click',
  'turn_start',
  'hit_normal',
  'hit_crit',
  'heal',
  'shield',
  'buff',
  'debuff',
  'ult_cutin',
  'unit_die',
  'chest_open',
  'victory',
  'defeat',
];

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function getNowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function loadSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      bgmMuted: typeof parsed.bgmMuted === 'boolean' ? parsed.bgmMuted : DEFAULT_SETTINGS.bgmMuted,
      sfxMuted: typeof parsed.sfxMuted === 'boolean' ? parsed.sfxMuted : DEFAULT_SETTINGS.sfxMuted,
      bgmVolume:
        typeof parsed.bgmVolume === 'number'
          ? clampVolume(parsed.bgmVolume)
          : DEFAULT_SETTINGS.bgmVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? clampVolume(parsed.sfxVolume)
          : DEFAULT_SETTINGS.sfxVolume,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

class SoundManager {
  private settings: AudioSettings = loadSettings();
  private listeners = new Set<SettingsListener>();
  private missingUrls = new Set<string>();

  // Web Audio API state for SFX
  private audioCtx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private bufferLoading = new Map<string, Promise<AudioBuffer | null>>();
  private preloaded = false;

  // No-Repeat Random variant tracking
  private lastVariantIndex = new Map<SfxName, number>();

  // AoE throttle tracking
  private lastSfxTriggerAt = new Map<SfxName, number>();
  private sfxThrottleStreak = new Map<SfxName, number>();

  // Web Audio API BGM state (loaded via fetch/arrayBuffer as .aud, no <audio> element)
  private currentBgmName: BgmName | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGainNode: GainNode | null = null;
  private bgmActiveTrack: BgmName | null = null;
  private bgmRequestId = 0;
  private bgmOffsetSec = 0;
  private bgmStartedAtCtxTime = 0;
  private bgmActiveDurationSec = 0;
  private bgmDuckMultiplier = 1;
  private bgmDuckRaf: number | null = null;
  private bgmDuckHoldTimer: number | null = null;
  private bgmDuckUntilMs = 0;

  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      this.bindUnlockListeners();
    }
  }

  private getOrCreateAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try {
      this.audioCtx = new Ctx();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private ensureContextResumed(): AudioContext | null {
    const ctx = this.getOrCreateAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Autoplay restriction — will resume on next user gesture
      });
    }
    return ctx;
  }

  private bindUnlockListeners(): void {
    const onFirstGesture = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('click', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
      window.removeEventListener('touchstart', onFirstGesture, true);

      this.ensureContextResumed();
      this.preloadSfxBuffers();

      if (this.currentBgmName && !this.settings.bgmMuted) {
        this.startBgmBuffer(this.currentBgmName);
      }
    };

    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('click', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', onFirstGesture, { capture: true, passive: true });
  }

  private preloadSfxBuffers(): void {
    if (this.preloaded) return;
    this.preloaded = true;
    const ctx = this.getOrCreateAudioContext();
    if (!ctx) return;

    for (const name of ALL_SFX_NAMES) {
      const variants = SFX_VARIANTS[name] ?? [name];
      for (const variantKey of variants) {
        void this.loadSfxBuffer(variantKey);
      }
    }
  }

  private async loadSfxBuffer(key: string): Promise<AudioBuffer | null> {
    const url = getSfxUrl(key);
    if (this.missingUrls.has(url)) return null;

    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const existing = this.bufferLoading.get(url);
    if (existing) return existing;

    const ctx = this.getOrCreateAudioContext();
    if (!ctx || typeof fetch === 'undefined') return null;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          if (res.status === 404 || res.status === 410) {
            this.markMissing(url);
          }
          return null;
        }
        const arrayBuffer = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        this.bufferCache.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.bufferLoading.delete(url);
      }
    })();

    this.bufferLoading.set(url, promise);
    return promise;
  }

  /** انتخاب تصادفی واریانت بدون تکرار پشت‌سرهم (No-Repeat Random) */
  private pickVariantKey(name: SfxName): string {
    const variants = SFX_VARIANTS[name];
    if (!variants || variants.length <= 1) {
      return name;
    }

    const prevIndex = this.lastVariantIndex.get(name);
    let nextIndex: number;

    if (prevIndex === undefined || prevIndex < 0 || prevIndex >= variants.length) {
      nextIndex = Math.floor(Math.random() * variants.length);
    } else {
      const offset = 1 + Math.floor(Math.random() * (variants.length - 1));
      nextIndex = (prevIndex + offset) % variants.length;
    }

    this.lastVariantIndex.set(name, nextIndex);
    return variants[nextIndex] ?? name;
  }

  private scheduleBgmVolumeRamp(targetMultiplier: number, durationMs: number): void {
    if (typeof window === 'undefined') return;
    if (this.bgmDuckRaf !== null) {
      window.cancelAnimationFrame(this.bgmDuckRaf);
      this.bgmDuckRaf = null;
    }

    const startMultiplier = this.bgmDuckMultiplier;
    const clampedTarget = Math.max(0, Math.min(1, targetMultiplier));

    if (!this.bgmGainNode || durationMs <= 0 || Math.abs(startMultiplier - clampedTarget) < 0.002) {
      this.bgmDuckMultiplier = clampedTarget;
      this.applyEffectiveBgmVolume();
      return;
    }

    const startTime = getNowMs();
    const tick = () => {
      const elapsed = getNowMs() - startTime;
      const t = Math.max(0, Math.min(1, elapsed / durationMs));
      // easeInOutCubic برای گذار نرم
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      this.bgmDuckMultiplier = startMultiplier + (clampedTarget - startMultiplier) * eased;
      this.applyEffectiveBgmVolume();

      if (t < 1) {
        this.bgmDuckRaf = window.requestAnimationFrame(tick);
      } else {
        this.bgmDuckRaf = null;
      }
    };

    this.bgmDuckRaf = window.requestAnimationFrame(tick);
  }

  private clearBgmDuckTimers(): void {
    if (typeof window === 'undefined') return;
    if (this.bgmDuckRaf !== null) {
      window.cancelAnimationFrame(this.bgmDuckRaf);
      this.bgmDuckRaf = null;
    }
    if (this.bgmDuckHoldTimer !== null) {
      window.clearTimeout(this.bgmDuckHoldTimer);
      this.bgmDuckHoldTimer = null;
    }
    this.bgmDuckUntilMs = 0;
  }

  private triggerBgmDuck(durationMs: number): void {
    if (typeof window === 'undefined') return;
    const safeDuration = Math.max(300, durationMs);
    const targetEnd = getNowMs() + safeDuration;
    this.bgmDuckUntilMs = Math.max(this.bgmDuckUntilMs, targetEnd);

    if (this.bgmDuckHoldTimer !== null) {
      window.clearTimeout(this.bgmDuckHoldTimer);
      this.bgmDuckHoldTimer = null;
    }

    this.scheduleBgmVolumeRamp(BGM_DUCK_FACTOR, BGM_DUCK_ATTACK_MS);

    const remaining = Math.max(0, this.bgmDuckUntilMs - getNowMs());
    this.bgmDuckHoldTimer = window.setTimeout(() => {
      this.bgmDuckHoldTimer = null;
      this.bgmDuckUntilMs = 0;
      this.scheduleBgmVolumeRamp(1, BGM_DUCK_RELEASE_MS);
    }, remaining);
  }

  private applyEffectiveBgmVolume(): void {
    if (!this.bgmGainNode || !this.audioCtx) return;
    const effective = this.settings.bgmMuted
      ? 0
      : clampVolume(this.settings.bgmVolume * this.bgmDuckMultiplier);
    try {
      this.bgmGainNode.gain.setValueAtTime(effective, this.audioCtx.currentTime);
    } catch {
      this.bgmGainNode.gain.value = effective;
    }
  }

  private emit(): void {
    const snapshot = this.getSettings();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private updateSettings(patch: Partial<AudioSettings>): void {
    this.settings = {
      ...this.settings,
      ...patch,
      bgmVolume: patch.bgmVolume !== undefined ? clampVolume(patch.bgmVolume) : this.settings.bgmVolume,
      sfxVolume: patch.sfxVolume !== undefined ? clampVolume(patch.sfxVolume) : this.settings.sfxVolume,
    };
    saveSettings(this.settings);
    this.syncBgmState();
    this.emit();
  }

  private syncBgmState(): void {
    if (this.settings.bgmMuted) {
      this.clearBgmDuckTimers();
      this.bgmDuckMultiplier = 1;
      this.stopBgmNode(false);
      return;
    }

    if (this.bgmSource && this.bgmActiveTrack === this.currentBgmName) {
      this.applyEffectiveBgmVolume();
      return;
    }

    if (this.unlocked && this.currentBgmName) {
      this.startBgmBuffer(this.currentBgmName);
    }
  }

  private markMissing(url: string): void {
    if (!url) return;
    this.missingUrls.add(url);
    this.bufferCache.delete(url);
  }

  private async loadBgmBuffer(name: BgmName): Promise<AudioBuffer | null> {
    const url = getBgmUrl(name);
    if (this.missingUrls.has(url)) return null;

    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const existing = this.bufferLoading.get(url);
    if (existing) return existing;

    const ctx = this.getOrCreateAudioContext();
    if (!ctx || typeof fetch === 'undefined') return null;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          if (res.status === 404 || res.status === 410) {
            this.markMissing(url);
          }
          return null;
        }
        const arrayBuffer = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        this.bufferCache.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.bufferLoading.delete(url);
      }
    })();

    this.bufferLoading.set(url, promise);
    return promise;
  }

  private playBgmFromBuffer(name: BgmName, buffer: AudioBuffer): void {
    const ctx = this.ensureContextResumed();
    if (!ctx) return;

    this.stopBgmNode(false);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gainNode = ctx.createGain();
    const initialVolume = this.settings.bgmMuted
      ? 0
      : clampVolume(this.settings.bgmVolume * this.bgmDuckMultiplier);
    gainNode.gain.value = initialVolume;

    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    const duration = buffer.duration || 0;
    const offset =
      this.bgmActiveTrack === name && duration > 0
        ? ((this.bgmOffsetSec % duration) + duration) % duration
        : 0;

    source.start(0, offset);

    this.bgmSource = source;
    this.bgmGainNode = gainNode;
    this.bgmActiveTrack = name;
    this.bgmActiveDurationSec = duration;
    this.bgmStartedAtCtxTime = ctx.currentTime - offset;
  }

  private startBgmBuffer(name: BgmName): void {
    const url = getBgmUrl(name);
    if (this.missingUrls.has(url)) {
      this.stopBgmNode(true);
      return;
    }

    if (this.bgmSource && this.bgmActiveTrack === name) {
      this.applyEffectiveBgmVolume();
      return;
    }

    const trackChanged = this.bgmActiveTrack !== name;
    if (trackChanged) {
      this.stopBgmNode(true);
    }

    const requestId = ++this.bgmRequestId;
    const cached = this.bufferCache.get(url);
    if (cached) {
      if (this.unlocked && !this.settings.bgmMuted && this.currentBgmName === name) {
        this.playBgmFromBuffer(name, cached);
      }
      return;
    }

    void this.loadBgmBuffer(name).then((buffer) => {
      if (!buffer) return;
      if (this.bgmRequestId !== requestId) return;
      if (!this.unlocked || this.settings.bgmMuted || this.currentBgmName !== name) return;
      this.playBgmFromBuffer(name, buffer);
    });
  }

  private stopBgmNode(resetOffset: boolean): void {
    if (this.bgmSource && this.audioCtx && !resetOffset && this.bgmActiveDurationSec > 0) {
      const elapsed = Math.max(0, this.audioCtx.currentTime - this.bgmStartedAtCtxTime);
      this.bgmOffsetSec = elapsed % this.bgmActiveDurationSec;
    } else if (resetOffset) {
      this.bgmOffsetSec = 0;
      this.bgmActiveTrack = null;
      this.bgmActiveDurationSec = 0;
    }

    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // ignore if already stopped
      }
      this.bgmSource = null;
    }

    if (this.bgmGainNode) {
      try {
        this.bgmGainNode.disconnect();
      } catch {
        // ignore
      }
      this.bgmGainNode = null;
    }
  }

  private stopBgmElement(): void {
    this.bgmRequestId += 1;
    this.clearBgmDuckTimers();
    this.bgmDuckMultiplier = 1;
    this.stopBgmNode(true);
  }

  private scheduleBufferPlayback(
    ctx: AudioContext,
    buffer: AudioBuffer,
    name: SfxName,
    delayMs: number,
    throttleVolumeScale: number,
  ): void {
    if (this.settings.sfxMuted || this.settings.sfxVolume <= 0) return;

    const playbackRate = randomBetween(PITCH_MIN, PITCH_MAX);
    const jitter = randomBetween(1 - VOLUME_JITTER, 1 + VOLUME_JITTER);
    const baseMultiplier = SFX_VOLUME_MULTIPLIER[name] ?? 1;
    const gainValue = clampVolume(
      this.settings.sfxVolume * baseMultiplier * throttleVolumeScale * jitter,
    );

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;

    const gainNode = ctx.createGain();
    gainNode.gain.value = gainValue;

    source.connect(gainNode);
    gainNode.connect(ctx.destination);

    const startAt = ctx.currentTime + Math.max(0, delayMs) / 1000;
    source.start(startAt);

    if (DUCKING_SFX.has(name)) {
      const effectiveDurationMs = (buffer.duration / playbackRate) * 1000 + Math.max(0, delayMs);
      this.triggerBgmDuck(effectiveDurationMs);
    }
  }

  // Public API
  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  isAllMuted(): boolean {
    return this.settings.bgmMuted && this.settings.sfxMuted;
  }

  subscribe(listener: SettingsListener): () => void {
    this.listeners.add(listener);
    listener(this.getSettings());
    return () => {
      this.listeners.delete(listener);
    };
  }

  playBgm(name: BgmName): void {
    if (this.currentBgmName === name) {
      if (this.unlocked && !this.settings.bgmMuted && !this.bgmSource) {
        this.startBgmBuffer(name);
      }
      return;
    }

    this.currentBgmName = name;
    if (!this.unlocked || this.settings.bgmMuted) {
      return;
    }
    this.startBgmBuffer(name);
  }

  stopBgm(): void {
    this.currentBgmName = null;
    this.stopBgmElement();
  }

  playSfx(name: SfxName): void {
    if (typeof window === 'undefined') return;
    if (this.settings.sfxMuted || this.settings.sfxVolume <= 0) return;

    const ctx = this.ensureContextResumed();
    if (!ctx) return;

    // AoE Throttle: اگر همان SFX در کمتر از 60ms دوباره صدا زده شد،
    // با تاخیر پلکانی 50ms و ولوم 65% پخش شود.
    const nowMs = getNowMs();
    const lastAt = this.lastSfxTriggerAt.get(name);
    let delayMs = 0;
    let throttleVolumeScale = 1;

    if (lastAt !== undefined && nowMs - lastAt < AOE_THROTTLE_WINDOW_MS) {
      const streak = (this.sfxThrottleStreak.get(name) ?? 0) + 1;
      this.sfxThrottleStreak.set(name, streak);
      delayMs = streak * AOE_STAGGER_STEP_MS;
      throttleVolumeScale = AOE_THROTTLED_VOLUME_SCALE;
    } else {
      this.sfxThrottleStreak.set(name, 0);
    }
    this.lastSfxTriggerAt.set(name, nowMs);

    const variantKey = this.pickVariantKey(name);
    const variantUrl = getSfxUrl(variantKey);
    const cached = this.bufferCache.get(variantUrl);

    if (cached) {
      this.scheduleBufferPlayback(ctx, cached, name, delayMs, throttleVolumeScale);
      return;
    }

    // در صورت نیاز به Ducking بلافاصله شروع کن تا هنگام دانلود بافر تاخیری حس نشود
    if (DUCKING_SFX.has(name)) {
      const fallbackMs = DUCK_FALLBACK_DURATION_MS[name] ?? 2600;
      this.triggerBgmDuck(fallbackMs + delayMs);
    }

    void this.loadSfxBuffer(variantKey).then(async (buffer) => {
      let resolved = buffer;
      if (!resolved && variantKey !== name) {
        resolved = await this.loadSfxBuffer(name);
      }
      if (!resolved) return;
      this.scheduleBufferPlayback(ctx, resolved, name, delayMs, throttleVolumeScale);
    });
  }

  /** پخش صدای pop کوتاه و فنری هنگام نمایش استیکر انیمیشنی (بدون نیاز به فایل خارجی) */
  playStickerPop(): void {
    if (typeof window === 'undefined') return;
    if (this.settings.sfxMuted || this.settings.sfxVolume <= 0) return;

    const ctx = this.ensureContextResumed();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const peak = clampVolume(this.settings.sfxVolume * 0.28);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);
      osc.frequency.exponentialRampToValueAtTime(470, now + 0.11);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // ignore synthesis errors
    }
  }

  setBgmMuted(muted: boolean): void {
    this.updateSettings({ bgmMuted: muted });
  }

  setSfxMuted(muted: boolean): void {
    this.updateSettings({ sfxMuted: muted });
  }

  setBgmVolume(volume: number): void {
    this.updateSettings({ bgmVolume: volume });
  }

  setSfxVolume(volume: number): void {
    this.updateSettings({ sfxVolume: volume });
  }

  toggleBgmMute(): void {
    this.updateSettings({ bgmMuted: !this.settings.bgmMuted });
  }

  toggleSfxMute(): void {
    this.updateSettings({ sfxMuted: !this.settings.sfxMuted });
  }

  toggleAllMute(): void {
    const muteAll = !(this.settings.bgmMuted && this.settings.sfxMuted);
    this.updateSettings({ bgmMuted: muteAll, sfxMuted: muteAll });
    if (!muteAll) {
      this.playSfx('ui_click');
    }
  }
}

export const soundManager = new SoundManager();
