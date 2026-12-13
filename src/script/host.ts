/**
 * What the interpreter needs from the game (ADR-0009). Everything beyond `events`,
 * `flags` and `resolve` is optional, so the interpreter runs headless in tests and
 * actions whose system does not exist yet (NPCs, glass, water: ADR-0006/0011) degrade to
 * a one-time warning instead of failing the sequence.
 */
import type { Scalar, Flags, TargetRef, Vec3Like } from './types.ts';

/** Flag prefix that records a room's standing-water level for checkpoint saves (`water:R09` = 2.2). */
export const WATER_FLAG = 'water:';

/** Flag that records station power for checkpoint saves (station-power spec): `mains` or `backup`. */
export const POWER_FLAG = 'station_power';

/** The event bus with string names: sequences use names that come from JSON. */
export interface LooseBus {
  on(name: string, fn: (payload: unknown) => void): () => void;
  emit(name: string, payload?: unknown): void;
}

export interface ControlOverride {
  move?: 'free' | 'slow' | 'locked';
  look?: 'free' | 'clamped' | 'locked';
  weapons?: boolean;
  flashlight?: boolean;
  interact?: boolean;
}

/** Where to put the player. `y` is the feet height; omitted keeps the current floor. */
export interface PlaceTarget {
  x: number;
  y: number | undefined;
  z: number;
}

export interface CameraFeedOptions {
  state: 'live' | 'static' | 'off';
  /** Camera position and the point it looks at; null keeps the last ones. */
  from: Vec3Like | null;
  lookAt: Vec3Like | null;
  /** Show the feed over the whole screen instead of (or as well as) on the `feed:<id>` mesh. */
  fullscreen: boolean;
  /** Top-left caption, e.g. "CAM 07  SECURITY OFFICE". */
  label?: string;
  fov?: number;
  /** Rendered frames per second (camera-feeds spec); a feed that never sets it renders at 10. */
  fps?: number;
  /** Render size in pixels; a feed that never sets it renders at 320x180. */
  size?: { w: number; h: number };
  /**
   * CCTV look strength: `monitor` (default) for in-world screens, `fullscreen` for a feed over the whole view,
   * `surveillance` for a whole-view feed left as dark as the room it watches (the Security Room's mid-roll shot).
   */
  look?: FeedLook;
}

export type FeedLook = 'monitor' | 'fullscreen' | 'surveillance';

export interface SpeechLike {
  done: Promise<unknown>;
}

export interface ScriptSpeechOptions {
  overlap?: boolean;
  /** Fixed PA fixture for a staged cue. Roaming announcements use local coverage. */
  fixture?: string;
  /** Optional explicit addressee ('player', an NPC id, or a speaker id) for speaker gaze. */
  to?: string;
  /** The conversation the line belongs to: one per sequence run (dialogue-channels). */
  channel?: string;
  /** `'wall'`: heard through a wall, with the same fixed muffle as an `sfx` step's (in-world-audio). */
  through?: 'wall';
  /** A radio line played by a speaker standing here (someone's handheld, a console), not in the player's own ear. */
  from?: { x: number; y: number; z: number; device: 'handheld' | 'speaker' };
}

/** How a scripted shot's mouse give behaves (intro-sequence spec). */
export interface FrameOptions {
  /** Seconds the give stays where the mouse left it before springing back. Default 0. */
  hold?: number;
  /** Spring-back time constant, seconds. Default about 0.12 (settles in ~0.4 s). */
  returnTime?: number;
  /** Magnification (1: none), a squint at something far off. Eased in, and out again when the shot ends or changes. */
  zoom?: number;
  /** The shot pans steadily from its aim across to this point over its duration. */
  sweep?: Vec3Like;
  /**
   * Which way the view turns onto the target (intro-sequence spec "No full turn to Bram"): it keeps that direction, not
   * the shorter way, until it is within 10 degrees of the target. Omitted: the shorter way.
   */
  turn?: 'left' | 'right';
}

export interface SequenceHost {
  events: LooseBus;
  /** The playthrough's flags (ADR-0016 saves them). A getter: loading replaces the object. */
  flags: Flags;
  /** Replace the flags wholesale (checkpoint restore). */
  setFlags?(flags: Flags): void;
  /** Resolve a target to a world position, or null if it does not exist. */
  resolve(target: TargetRef): Vec3Like | null;
  warn(message: string): void;

  /** Push a control layer; returns its release function. */
  pushControl?(over: ControlOverride, owner: string): () => void;
  lookAt?(at: Vec3Like, duration: number, weight: number): void;
  clampLook?(at: Vec3Like | null, degrees: number): void;
  /** Scripted shot (intro-sequence spec): hold the view on `at` with `give` degrees of mouse give; null releases. */
  frame?(at: Vec3Like | null, duration: number, give: number, follow?: () => Vec3Like | null, opts?: FrameOptions): void;
  /** Heading shot (intro-sequence spec): face along Jay's scripted walk with `give` degrees of leeway. Released by `frame(null)`. */
  frameHeading?(duration: number, give: number, opts?: FrameOptions): void;
  /**
   * Who to look at while `speaker` (a dialogue speaker id such as `medic` or `crew_ruiz`) talks:
   * an `npc:<id>` target, or null for Jay and anyone without a body in the scene. Used by the
   * `playerFrame` "speaker" shot; without it that shot never leaves its initial aim.
   */
  speakerTarget?(speaker: string): TargetRef | null;
  /** Resolves when the player arrives (or is released). */
  walkTo?(at: Vec3Like, speed: number | undefined, via?: string): Promise<void>;
  fade?(level: number, seconds: number): void;
  /** Force the flashlight on or off (`playerFlashlight`), with its click unless `silent`; `stutter`: seconds the beam stutters. */
  setFlashlight?(on: boolean, opts?: { silent?: boolean; stutter?: number }): void;
  /** Teleport the player, cancelling any forced walk (skipped scenes, `playerPlace`). */
  placePlayer?(at: PlaceTarget, yaw: number | undefined, pitch: number | undefined): void;
  cameraShake?(amount: number, seconds: number): void;
  /** Deal damage with hit feedback, optionally clamping resulting HP to at least `minHp` (action-flow-and-r11-climax D2). */
  damagePlayer?(amount: number, opts?: { minHp?: number; source?: Vec3Like | null }): void;
  /** A room intercom on or off (in-world-audio: A live intercom relays a room). False for an unknown id. */
  intercom?(id: string, live: boolean): boolean;
  /** Hold an NPC's local voice at the loudness of `at` m, or end that with null (voice-playback: A scene can project a voice). */
  projectVoice?(npc: string, at: number | null, clear?: boolean): void;
  setTimeScale?(scale: number): void;

  setDoor?(id: string, state: string): boolean;
  doorStates?(): Record<string, string>;
  /**
   * A closed door holding shut while the rooms behind it load their streamed body models (body-model-streaming D6). A
   * `doorState` step that opens it waits for the hold to lift.
   */
  doorHolding?(id: string): boolean;
  /** An NPC with no body yet: its streamed model is still loading (body-model-streaming D4). Steps that show it wait. */
  npcWaiting?(npc: string): boolean;
  /** Stop waiting for an NPC's body: build it now, procedural if its model is still not there (D7 fallback). */
  npcForce?(npc: string): void;
  /** `doorPry` (level-kit spec): force a door's leaves to `open` (0..1) over `seconds`, keeping its state. False for unknown ids. */
  pryDoor?(id: string, open: number, seconds: number): boolean;
  /** `tint`: "emergency", "none" (level colours) or "#rrggbb"; omitted keeps the current colour. */
  setLight?(room: string, pattern: string, tint?: string): boolean;
  /** Knock a room's swinging lamps (render-lighting "Swaying lights"); false when it has none. */
  joltLights?(room: string, strength: number): boolean;
  lightStates?(): Record<string, string>;
  glass?(id: string, state: string): void;
  /**
   * `propThrow` (physical-interaction, ep02-breach-hide-polish D4): throw, tip or roll a named prop away from `from` at
   * `strength` m/s, or with `instant` put it at its resting pose silently. 'overlap' when it overlaps the player at `eye`
   * (not thrown), 'missing' for an unknown prop or one with no resting pose.
   */
  throwProp?(
    id: string,
    opts: { from?: Vec3Like | null; strength?: number; tumble?: 'tip' | 'roll'; seconds?: number; instant?: boolean; eye?: Vec3Like | null },
  ): 'thrown' | 'tumbling' | 'placed' | 'overlap' | 'missing';
  /** A `ceiling_vent` grate's state (closed | open | fallen); `instant` snaps without the swing or fall. */
  ventState?(id: string, state: string, instant: boolean): void;
  /** Security camera feed (render-to-texture, `render/cameraFeed.ts`). */
  cameraFeed?(id: string, opts: CameraFeedOptions): void;
  /** Cosmetic gore at a point (`gore` action): `dir` is the point it is thrown toward. */
  gore?(kind: 'burst' | 'chunks' | 'pool' | 'splash', at: Vec3Like, dir: Vec3Like, count: number | undefined, size: number | undefined, clip?: { axis: 'x' | 'y' | 'z'; at: number; keep: 'above' | 'below' }): void;
  /** The running episode's title card, queued until the player has control and no fight is on, once per playthrough. */
  episodeCard?(): void;
  /** Black title card over the game for `seconds`, then it fades (`titleCard` action). */
  titleCard?(title: string, sub: string, seconds: number): void;
  /** Opening credit card `index` of the headline credits (`credit` action, intro-sequence spec "Opening credits"). */
  credit?(index: number): void;
  /** Remove any opening credit card at once (a skipped `credit`). */
  clearCredits?(): void;
  /** A room's standing water (standing-water spec): to `level` at once or over `seconds`. False when the room has no water. */
  water?(room: string, level: number, seconds: number): boolean;
  /** A room's volumetric floor mist density scale (volumetric-fog spec): to `density` at once or over `seconds`. False when the room has no fog volume. */
  fogVolume?(room: string, density: number, seconds: number): boolean;
  /** Cutscenes watched to the end in this save slot (`skippableAfter`); kept outside checkpoints. */
  seen?(id: string): boolean;
  markSeen?(id: string): void;
  /** One named light (render-lighting spec): pattern, optional tint, and optional auxiliary power scale in [0, 1]. False when no light has that id. */
  light?(id: string, pattern: string, tint?: string, power?: number): boolean;
  /** Station power (station-power spec): every room on main or backup lights. */
  setPower?(state: 'mains' | 'backup'): void;
  /** `beat`: wait for the score's next beat (adaptive-music spec). */
  sfx?(id: string, at: Vec3Like | null, opts?: { beat?: boolean; gain?: number; relay?: boolean; through?: 'wall' | 'handset' }): void;
  /** Adaptive score: load it, set a cue, or play a stinger. */
  score?(id: string, opts: { cue?: string; stinger?: string; load?: boolean }): void;
  music?(id: string | null, level?: number, restart?: boolean): void;
  /** In-world radio (TAG FM): play `track` at `at`, or stop it with null. */
  radio?(track: string | null, at: Vec3Like | null): void;
  ambience?(id: string): void;

  /** Speak a dialogue line. */
  say?(line: string, opts?: ScriptSpeechOptions): SpeechLike | null;
  /** A skipped line must not be repeated by ambient barks. */
  markLinePlayed?(line: string): void;
  /** Cut off every line still playing (a scene was skipped). */
  stopSpeech?(): void;
  /** End one line (the `stopLine` action): stop it if playing, drop it if queued, otherwise nothing. */
  stopLine?(line: string): void;
  /** Drop every line a sequence has queued, on its own channel and its named side channels, and let the one playing finish (scene-presence). */
  stopSceneSpeech?(sequenceId: string): void;
  /** A room scene ended early (scene-presence): these NPCs drop their scripted look and gesture and go back to idle. */
  releaseNpcs?(npcIds: readonly string[]): void;
  /**
   * `hush` action: silence the world's ambience and sound effects and every voice but `speakers` (a fullscreen
   * feed that should carry only its own sound), over about `seconds`; `null` brings it all back.
   */
  hush?(speakers: readonly string[] | null, seconds: number, keep?: readonly 'sfx'[]): void;
  /** Give a key item (ADR-0024). False if unknown or already held. */
  giveItem?(id: string): boolean;
  /** Take a key item from the player (an `npcOffer` with `receive`, ep02-josh-arrival D6). False if not held. */
  takeItem?(id: string): boolean;
  /** Record a checkpoint in the game (autosave, toast). */
  checkpoint?(id: string, label: string | undefined): void;
  /**
   * The running episode is over: record it, autosave, and roll its credits (episode-progression spec). `instant`: the
   * screen is not black, so the credits cover it at the cut (ep02-ending-and-credits D5).
   */
  endEpisode?(opts?: { instant: true }): void;
  /**
   * `endEpisode`'s lead-in (ep02-ending-and-credits D5): start the sound the episode's credits scene carries, fading in
   * over `seconds`, while the session's music and ambience fade out under it.
   */
  leadOut?(seconds: number): void;
  /** Build and load the running episode's credits scene ahead of its end (ep02-ending-and-credits D6). */
  prepareCredits?(): void;
  /**
   * NPC and transform actions (ADR-0006/0011): resolves when the action is finished.
   * A skipped scene sends `instant: true`: apply the end state now (teleport, final pose).
   */
  npc?(action: string, step: Readonly<Record<string, unknown>>): Promise<void> | void;
  /** Enemy spawn groups (ADR-0007): trigger one (false if unknown or already triggered), remove one, ask if cleared. */
  /** `from`: `npc:<id>` whose place the group's enemies take (the NPC is removed). */
  spawnGroup?(group: string, from?: string): boolean;
  /** Is this a spawn group of the level, triggered or not? Tells an unknown group from a repeat (`unlessSpawned`). */
  hasSpawnGroup?(group: string): boolean;
  despawnGroup?(group: string): boolean;
  /** Wake every living member of a spawn group toward the player; false for an unknown group. */
  alertGroup?(group: string): boolean;
  groupCleared?(group: string): boolean;
  /** `squadRegroup` (squad-tasks spec): bring far, unseen squadmates near Jay; returns the ids moved. */
  squadRegroup?(distance?: number): string[];
  /** `gatherIn` (scene-gathering spec): is Jay or a squadmate inside the room? Unknown rooms count as inside. */
  /** Is this a room of the loaded level? Absent when there is no level (a sequence `room` is then not checked). */
  hasRoom?(room: string): boolean;
  inRoom?(who: 'player' | 'giles' | 'okafor', room: string): boolean;
  /** The room that lists the level trigger `id`, or null (sequence-triggers spec: a held scene starts only there). */
  triggerRoom?(id: string): string | null;
  /** Arm a one-shot level trigger again (openspec ep02-wing-pacing D1). */
  rearmTrigger?(id: string): boolean;
  /** `gatherIn` timed out or skipped: put squadmates still outside the room near Jay; returns the ids moved. */
  squadPlaceIn?(room: string): string[];
  /** `squadCatchUpIn` (morning-briefing spec): move unseen squadmates outside the room inside it without popping in view. */
  squadCatchUpIn?(room: string, entry?: Vec3Like | null, force?: boolean): string[];
}

export type { Scalar };
