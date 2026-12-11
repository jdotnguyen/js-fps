import type { EventBus } from './events.ts';

/** Setting `tutorialPrompts` (ADR-0025): First time only / Always / Off. */
export const TUTORIAL_MODES = ['first', 'always', 'off'] as const;
export type TutorialMode = (typeof TUTORIAL_MODES)[number];

/** Setting `frameRateCap`: the most frames a second the game runs; 0 = no cap (the display's rate). */
export const FRAME_RATE_CAPS = [0, 60, 30] as const;
export type FrameRateCap = (typeof FRAME_RATE_CAPS)[number];

/** Physics features (adopt-physics-engine, design D9). */
export const PHYSICS_FEATURES = ['debris', 'ragdoll', 'powered', 'interact'] as const;
export type PhysicsFeature = (typeof PHYSICS_FEATURES)[number];
export type PhysicsSwitches = Readonly<Record<PhysicsFeature, boolean>>;
export const PHYSICS_OFF: PhysicsSwitches = Object.freeze({ debris: false, ragdoll: false, powered: false, interact: false });
/**
 * What a player starts with: severed debris, physical interaction and ragdolls (the Conservatory Stalker's death,
 * ep03-conservatory-blackout D18). Powered ragdolls are not built.
 */
export const PHYSICS_DEFAULT: PhysicsSwitches = Object.freeze({ debris: true, ragdoll: true, powered: false, interact: true });
/**
 * Saved beside the settings, and bumped when a physics default changes: a save records every switch, so without this
 * one written under the old default would keep the feature off. Revision 1 saves keep every switch but `ragdoll`, which
 * did nothing then and so takes the default.
 */
export const PHYSICS_REVISION = 2;
/**
 * Saved beside the settings. A save without it was written when the skip hold was twice as long (default 3 s, range
 * 1.5-6 s), so its skip hold time is halved once on load (intro-sequence spec).
 */
export const SKIP_HOLD_REVISION = 1;
/**
 * Saved beside the settings. A save without it was written when the frame-rate cap defaulted to none, so a stored 0
 * (no cap) becomes 60 once on load; after that a 0 is the player's own choice (render-quality spec, mac-gpu-performance D9).
 */
export const FRAME_CAP_REVISION = 1;

/** Player settings persisted to localStorage. Grows with ADR-0012. */
export interface Settings {
  mouseSensitivity: number;
  invertY: boolean;
  fov: number;
  quality: 'low' | 'medium' | 'high';
  /** Frames a second at most (60 or 30), or 0 for the display's own rate. */
  frameRateCap: FrameRateCap;
  /** The scene renders below the tier's pixel ratio while frames miss their target (render-quality spec). */
  dynamicResolution: boolean;
  subtitles: boolean;
  reducedFlashing: boolean;
  reducedMotion: boolean;
  masterVolume: number;
  /** Bus volumes 0..1 (spec audio-mix: Volume settings). SFX covers sfx, ambience and ui. */
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  filmGrain: boolean;
  /** Exposure follows how bright the view is (post-processing spec "Eye adaptation"); off keeps it fixed. */
  eyeAdaptation: boolean;
  /** Seconds the skip key is held to skip a cutscene (intro-sequence spec). */
  skipHoldSeconds: number;
  /** One press starts the skip countdown instead of holding the key (intro-sequence spec). */
  skipAssist: boolean;
  /** Tutorial pop-ups: first time only (per profile), always, or off (ADR-0025). */
  tutorialPrompts: TutorialMode;
  /** The visor HUD's strength, 0.4..1 (visor-hud spec "HUD settings"). */
  hudOpacity: number;
  /** The visor HUD's size, 0.75..1.5. */
  hudScale: number;
  /** The panels dim when nothing is happening. */
  calmHud: boolean;
  /** Draw objective markers in the world, with their arrows at the screen's edge (hud-wayfinding spec). */
  objectiveMarkers: boolean;
  /** Physics feature switches; a `?physics=` URL flag overrides them for one session (`physics/switches.ts`). */
  physics: PhysicsSwitches;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  mouseSensitivity: 1,
  invertY: false,
  fov: 80,
  quality: 'medium',
  frameRateCap: 60,
  dynamicResolution: true,
  subtitles: true,
  reducedFlashing: false,
  reducedMotion: false,
  masterVolume: 0.8,
  musicVolume: 1,
  sfxVolume: 1,
  voiceVolume: 1,
  filmGrain: true,
  eyeAdaptation: true,
  skipHoldSeconds: 1.5,
  skipAssist: false,
  tutorialPrompts: 'first',
  hudOpacity: 0.85,
  hudScale: 1,
  calmHud: true,
  objectiveMarkers: true,
  physics: PHYSICS_DEFAULT,
});

const STORAGE_KEY = 'js-fps:settings:v1';

/** Numbers that only count inside their range; a stored value outside it falls back to the default. */
export const SETTING_RANGES = {
  skipHoldSeconds: [0.75, 3],
  hudOpacity: [0.4, 1],
  hudScale: [0.75, 1.5],
} as const;

/**
 * Keep stored values only when they have the same type as the default
 * (and are a known option for string unions), so a bad save can't break boot.
 */
export function mergeSettings(stored: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS, physics: { ...PHYSICS_DEFAULT } };
  if (typeof stored !== 'object' || stored === null) return out;
  const src = stored as Record<string, unknown>;
  const qualities: readonly string[] = ['low', 'medium', 'high'];
  for (const key of Object.keys(DEFAULT_SETTINGS) as Array<keyof Settings>) {
    if (key === 'physics') continue;
    let v = src[key];
    if (key === 'skipHoldSeconds' && typeof v === 'number' && src['skipHoldRevision'] !== SKIP_HOLD_REVISION) v = v / 2;
    if (key === 'frameRateCap' && v === 0 && src['frameCapRevision'] !== FRAME_CAP_REVISION) v = DEFAULT_SETTINGS.frameRateCap;
    if (typeof v !== typeof DEFAULT_SETTINGS[key]) continue;
    if (key === 'quality' && !qualities.includes(v as string)) continue;
    if (key === 'tutorialPrompts' && !(TUTORIAL_MODES as readonly unknown[]).includes(v)) continue;
    if (key === 'frameRateCap' && !(FRAME_RATE_CAPS as readonly unknown[]).includes(v)) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    if (key.endsWith('Volume') && ((v as number) < 0 || (v as number) > 1)) continue;
    const range = (SETTING_RANGES as Partial<Record<keyof Settings, readonly [number, number]>>)[key];
    if (range && ((v as number) < range[0] || (v as number) > range[1])) continue;
    (out as unknown as Record<string, unknown>)[key] = v;
  }
  const revision = src['physicsRevision'];
  const savedSwitches = src['physics'];
  out.physics = mergePhysicsSwitches(
    revision === PHYSICS_REVISION
      ? savedSwitches
      : revision === 1 && typeof savedSwitches === 'object' && savedSwitches !== null
        ? { ...savedSwitches, ragdoll: PHYSICS_DEFAULT.ragdoll }
        : undefined,
  );
  return out;
}

/** Field by field: only known features with boolean values survive; the rest keep their default. */
export function mergePhysicsSwitches(stored: unknown): PhysicsSwitches {
  const out: Record<PhysicsFeature, boolean> = { ...PHYSICS_DEFAULT };
  if (typeof stored !== 'object' || stored === null) return out;
  const src = stored as Record<string, unknown>;
  for (const f of PHYSICS_FEATURES) if (typeof src[f] === 'boolean') out[f] = src[f];
  return out;
}

export class SettingsStore {
  private value: Settings;
  private readonly events: EventBus;

  constructor(events: EventBus) {
    this.events = events;
    let stored: unknown = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      stored = null; // storage blocked or corrupt: use defaults
    }
    this.value = mergeSettings(stored);
  }

  get(): Readonly<Settings> {
    return this.value;
  }

  set<K extends keyof Settings>(key: K, v: Settings[K]): void {
    this.value = { ...this.value, [key]: v };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...this.value, physicsRevision: PHYSICS_REVISION, skipHoldRevision: SKIP_HOLD_REVISION, frameCapRevision: FRAME_CAP_REVISION }));
    } catch {
      /* not persisted; fine for this session */
    }
    this.events.emit('settings:changed', { key });
  }
}
