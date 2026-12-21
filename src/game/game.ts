import * as THREE from 'three';
import { applyBusVolumes } from '../audio/volume.ts';
import type { Interactions } from '../actors/interaction.ts';
import type { Player } from '../actors/player.ts';
import type { AudioEngine } from '../audio/engine.ts';
import type { EventBus } from '../core/events.ts';
import type { SceneTimers } from '../core/sceneTimers.ts';
import type { FreeCamera } from '../core/freeCamera.ts';
import type { Input } from '../core/input.ts';
import type { SettingsStore } from '../core/settings.ts';
import type { DifficultyId, DifficultyTable } from '../data/types/difficulty.ts';
import type { Flashlight } from '../render/flashlight.ts';
import type { Toasts } from '../ui/toast.ts';
import type { CutsceneController } from './cutscene.ts';
import type { PlayerHud } from '../ui/hud/playerHud.ts';
import type { World } from '../world/world.ts';
import type { Inventory } from './inventory.ts';
import { SAVE_VERSION, type SaveData, type SaveKind, type SaveStore } from './save.ts';
import type { SavedActLoadout } from './actLoadout.ts';
import { stockLoadout, weaponsFromFlags, type EpisodeStart, type Loadout } from './loadout.ts';

/** The weapons and ammo the player holds, read from and put back into the session (add-episode-select D5). */
export interface LoadoutPort {
  capture(): Loadout;
  apply(loadout: Loadout): void;
  /** Weapons of the act in force, when it has its own (`actLoadout.ts`); `capture` stays what the player carries. */
  captureAct?(): SavedActLoadout | null;
  /** After a restore put the flags back: the act's weapons as saved. */
  restoreAct?(saved: SavedActLoadout | null): void;
}

/** Map knowledge the save carries (ADR-0024, `ui/mapModel.ts` MapState). */
export interface MapPersistence {
  save(): { seen: string[]; revealed: string[] };
  restore(s: { seen: string[]; revealed: string[] } | null): void;
  clear(): void;
}

export type GameMode = 'title' | 'playing' | 'paused';

declare module '../core/events.ts' {
  interface EventMap {
    /** `from`: the mode left (the shell's own title event has none). A restore keys on `from: 'title'` so a resume from pause restores nothing (checkpoint-restore). */
    'game:mode': { mode: GameMode; from?: GameMode };
    'game:saveStation': Record<string, never>;
    'game:restarted': { checkpoint: string | null };
    /**
     * A set piece reached one of the level's checkpoints in code (as a sequence's `checkpoint` step does): the game takes
     * it once, saving the player where the level authored it.
     */
    'checkpoint:reached': { id: string; label?: string };
    /** The map overlay opened (ADR-0024): the game is paused, the pause menu stays hidden. */
    'game:map': Record<string, never>;
    /** Retro CRT terminal puzzle opened (terminal-puzzle spec): paused, pause menu hidden, mouse free. */
    'game:terminal': { id: string; puzzleId: string };
    /** A command switchboard opened (terminal-switchboard spec): paused, pause menu hidden, mouse free. */
    'game:switchboard': { id: string; switchboardId: string };
    /** An oscilloscope Signal Lock terminal opened (signal-lock-terminal spec): paused, pause menu hidden, mouse free. */
    'game:signal': { id: string; lockId: string };
    /** A readable document opened (readable-documents spec): paused, pause menu hidden, mouse free. */
    'game:document': { id: string };
  }
}

export interface GameDeps {
  events: EventBus;
  settings: SettingsStore;
  saves: SaveStore;
  difficulties: DifficultyTable;
  input: Input;
  /** A modal that intentionally released the cursor already owns the player's input. */
  ownsPointer?: () => boolean;
  camera: THREE.PerspectiveCamera;
  player: Player;
  interactions: Interactions;
  /** Debug fly camera (F1 with ?debug). */
  freeCam: FreeCamera;
  flashlight: Flashlight;
  world: World;
  /** The scene's audio, held while the game is frozen. */
  audio: AudioEngine;
  /** The menu theme and interface sounds (game-pause). */
  menuAudio: Pick<AudioEngine, 'setMasterVolume' | 'setBusVolume'>;
  toasts: Toasts;
  hud: PlayerHud;
  /** Sequencer, cutscene bars and the skip prompt (intro-sequence spec). */
  cutscene: CutsceneController;
  /** Delays counted in play time, cleared when the moment is left (game-pause). */
  timers: Pick<SceneTimers, 'after' | 'clear'>;
  /** Key items held (ADR-0024), saved in `items`. */
  inventory: Inventory;
  /** Map state of the current level (ADR-0024), saved in `map` under the level id. */
  map?: MapPersistence | null | undefined;
  /** Weapons and ammo, saved in `loadout`; absent in sessions without a viewmodel. */
  loadout?: LoadoutPort | null | undefined;
  /** A save's eye moved off space a rebuilt level removed (ep01-commons-rebuild 4.1), or null to keep it as saved. */
  recoverEye?: ((save: SaveData) => { position: readonly number[]; yaw: number; pitch: number } | null) | undefined;
}

/** The episode a playthrough is in when nothing says otherwise. */
export const DEFAULT_EPISODE = 'ep01';
/** Share of the master setting the menu theme and interface sounds play at under a pause screen (audio-mix). */
const PAUSED_MENU_LEVEL = 0.45;
/** Game over: fade to black, hold, then restart from the last checkpoint (ADR-0004). */
const DEATH_FADE = 1.4;
const DEATH_HOLD = 1.0;

/**
 * Session state and mode machine (ADR-0016): title -> playing <-> paused. Owns the
 * current playthrough (slot, difficulty, play time, checkpoint, flags) and saving.
 */
export class Game {
  mode: GameMode = 'title';
  slot = 0;
  difficulty: DifficultyId = 'standard';
  /** The episode being played (`ep01`), saved in `episode`. */
  episode = DEFAULT_EPISODE;
  playTime = 0;
  checkpoint: string | null = null;
  location = '';
  flags: Record<string, string | number | boolean> = {};
  evening: SaveData['evening'];
  /** Map state of every level visited this playthrough, by level id (ADR-0024). */
  private mapSaves: Record<string, { seen: string[]; revealed: string[] }> = {};
  /** Debug fly camera instead of the player. */
  flying = false;
  private readonly d: GameDeps;
  private titleTime = 0;
  private readonly feet = new THREE.Vector3();
  private cancelDeathRestart: (() => void) | null = null;
  private readonly eye = new THREE.Vector3();

  constructor(deps: GameDeps) {
    this.d = deps;
    deps.events.on('input:pointerLock', ({ locked }) => {
      // Esc or alt-tab while playing releases the mouse: that is "pause".
      if (!locked && !this.d.ownsPointer?.() && !this.d.input.controllerActive && this.mode === 'playing') this.pause();
    });
    deps.events.on('player:died', () => this.gameOver());
    // A set piece's checkpoint (the Conservatory blast, the relay gallery): taken once, never by a dead player, and saved
    // at the level's authored spot for it, so a restart lands there whatever the player was doing when it fired.
    deps.events.on('checkpoint:reached', ({ id, label }) => {
      if (this.mode === 'title' || this.flags[`cp:${id}`] || !this.d.player.alive) return;
      this.reachCheckpoint(id, label ?? id, this.d.world.checkpointSpot?.(id) ?? undefined);
    });
  }

  get preset() {
    return this.d.difficulties[this.difficulty];
  }

  showTitle(): void {
    this.setMode('title');
  }

  newGame(slot: number, difficulty: DifficultyId, episode = DEFAULT_EPISODE, start: EpisodeStart | null = null): void {
    this.d.saves.clearSlot(slot);
    this.slot = slot;
    this.difficulty = difficulty;
    this.episode = episode;
    this.playTime = 0;
    this.checkpoint = null;
    this.location = '';
    this.flags = {};
    this.d.inventory.clear();
    this.mapSaves = {};
    this.evening = undefined;
    this.d.map?.clear();
    this.d.world.resetToData?.();
    this.spawnAtStart();
    // The episode's stock loadout (episode-select spec: an episode chosen from the list starts with it).
    if (start) {
      this.d.player.reset(start.health);
      this.d.inventory.restore(start.items);
      this.applyLoadout(start.loadout);
    }
    this.enterPlaying();
    // The opening plays on rails and may be skipped; with none registered, play starts at once.
    this.d.cutscene.playIntro();
  }

  /**
   * Continue a playthrough into the episode after the one `save` finished (`save.next`; episode-progression spec, D7):
   * the same slot and difficulty, the next episode from its beginning with no story flags, carrying the loadout, health
   * and key items the last one ended with.
   */
  startNextEpisode(save: SaveData): void {
    if (!save.next) throw new Error(`slot ${save.slot + 1}: no next episode to continue into`);
    this.startCarried(save, save.next);
  }

  /** Start a fresh visit from the current slot without completing the episode or writing a transition save. */
  startNextLevel(save: SaveData): void {
    if (save.next) throw new Error('An episode end save cannot advance within the episode');
    this.startCarried(save, save.episode);
  }

  private startCarried(save: SaveData, episode: string): void {
    this.d.audio.discardHeld();
    this.d.timers.clear();
    this.cancelRestart();
    this.slot = save.slot;
    this.difficulty = save.difficulty;
    this.episode = episode;
    this.playTime = save.playTime;
    this.checkpoint = null;
    this.location = '';
    this.flags = {};
    this.mapSaves = episode === save.episode ? { ...save.map } : {};
    this.evening = episode === save.episode ? save.evening : undefined;
    this.d.map?.clear();
    this.d.world.resetToData?.();
    this.spawnAtStart();
    this.d.player.reset(save.player.health);
    this.d.inventory.restore(save.items);
    this.applyLoadout(save.loadout);
    this.enterPlaying();
    this.d.cutscene.playIntro();
  }

  /**
   * Load a save from the title menu (Continue / Load game). Rebuilds the playthrough exactly as a
   * death restart does (checkpoint-restore spec), after putting the level back as authored.
   */
  load(save: SaveData, quiet = false): void {
    this.restore(save, { fromTitle: true, toast: quiet ? null : save.kind === 'auto' ? 'Autosave loaded' : 'Save loaded' });
  }

  /**
   * The one restore path (checkpoint-restore spec): title loads and death restarts both end with
   * `game:restarted`, whose listeners reset the cast, enemies, guidance and sequences and put the
   * squad beside Jay. `fromTitle` first returns the level's doors, lights and triggers to their
   * authored state, as a fresh page would have them; a death restart keeps the live level, which
   * the sequences' checkpoint snapshot restores.
   */
  private restore(save: SaveData, opts: { fromTitle: boolean; toast: string | null }): void {
    // Loaded from a pause: drop the held sound and delays first, so nothing of the old moment follows and what the
    // restore itself starts is kept.
    this.d.audio.discardHeld();
    this.d.timers.clear();
    this.cancelRestart();
    this.d.cutscene.cancel();
    if (opts.fromTitle) this.d.world.resetToData?.();
    this.slot = save.slot;
    this.difficulty = save.difficulty;
    this.episode = save.episode;
    this.playTime = save.playTime;
    this.checkpoint = save.checkpoint;
    this.location = save.location;
    this.flags = { ...save.flags };
    this.evening = save.evening;
    this.d.inventory.restore(save.items);
    this.mapSaves = { ...save.map };
    this.d.map?.restore(save.map[this.d.world.id] ?? null);
    const { player } = this.d;
    player.reset(save.player.health);
    const eye = this.d.recoverEye?.(save) ?? save.player;
    player.placeAtEye(new THREE.Vector3().fromArray(eye.position), eye.yaw, eye.pitch);
    this.d.flashlight.on = save.player.flashlightOn;
    // A save loaded from the menus brings its weapons and ammo back; a death restart keeps what is held (D11).
    if (opts.fromTitle) this.applyLoadout(save.loadout);
    // An act's own weapons come back as the save had them, on a restart too (ep03-left-outside D7).
    this.d.loadout?.restoreAct?.(save.actLoadout ?? null);
    this.enterPlaying();
    if (opts.toast) this.d.toasts.show(opts.toast, this.location || 'Section 07');
    this.d.hud.setFade(0, 0.9);
    this.d.events.emit('game:restarted', { checkpoint: this.checkpoint });
  }

  snapshot(kind: SaveKind): SaveData {
    const { player } = this.d;
    const actLoadout = this.d.loadout?.captureAct?.() ?? null;
    return {
      version: SAVE_VERSION,
      kind,
      slot: this.slot,
      savedAt: new Date().toISOString(),
      playTime: this.playTime,
      difficulty: this.difficulty,
      episode: this.episode,
      level: this.d.world.id,
      checkpoint: this.checkpoint,
      location: this.location || 'Section 07',
      player: {
        position: player.standingEye(this.eye).toArray(),
        yaw: player.yaw,
        pitch: player.pitch,
        health: Math.max(1, Math.round(player.vitals.hp)),
        flashlightOn: this.d.flashlight.on,
      },
      flags: { ...this.flags },
      ...(this.evening && { evening: this.evening }),
      items: this.d.inventory.list(),
      map: this.d.map ? { ...this.mapSaves, [this.d.world.id]: this.d.map.save() } : { ...this.mapSaves },
      loadout: this.captureLoadout(),
      ...(actLoadout ? { actLoadout } : {}),
      next: null,
    };
  }

  /** Weapons and ammo held now: from the session, or the weapon flags with stock ammo where there is no viewmodel. */
  captureLoadout(): Loadout {
    if (this.d.loadout) return this.d.loadout.capture();
    return stockLoadout(weaponsFromFlags(this.flags));
  }

  /** Hold these weapons (as `weapon:<w>` flags, which the rest of the game reads) with this ammo. */
  applyLoadout(loadout: Loadout): void {
    for (const w of loadout.weapons) if (w !== 'pistol') this.flags[`weapon:${w}`] = true;
    this.d.loadout?.apply(loadout);
  }

  /**
   * The end-of-episode autosave (episode-progression spec; add-episode-select D5, D6): the finished episode, the one that
   * follows (`next`) and the loadout held at the end. Continue from the title picks the playthrough up from it.
   */
  writeEpisodeEnd(next: string | null): SaveData {
    const save = { ...this.snapshot('auto'), next };
    this.d.saves.write(save);
    return save;
  }

  manualSave(): void {
    this.d.saves.write(this.snapshot('manual'));
    this.d.toasts.show('Game saved', `Slot ${this.slot + 1} · ${this.location || 'Section 07'}`);
  }

  setDifficulty(id: DifficultyId): void {
    if (id === this.difficulty) return;
    this.difficulty = id;
    this.d.toasts.show('Difficulty changed', `${this.preset.label} · applies from now on`);
  }

  pause(): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    this.d.cutscene.paused();
  }

  resume(): void {
    if (this.mode !== 'paused') return;
    this.setMode('playing');
    this.d.input.requestLock();
  }

  quitToTitle(): void {
    this.d.audio.discardHeld();
    this.d.timers.clear();
    this.cancelRestart();
    this.d.cutscene.cancel();
    this.d.hud.setFade(0, 0);
    this.setMode('title');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Map overlay (ADR-0024): pause and free the mouse; the map screen listens for `game:map`. */
  openMap(): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:map', {});
  }

  /** Retro CRT terminal puzzle (terminal-puzzle spec): pause and free the mouse without showing the pause menu. */
  openTerminal(id: string, puzzleId: string): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:terminal', { id, puzzleId });
  }

  /** CRT command switchboard (terminal-switchboard spec): paused and the mouse freed, as for the terminal puzzle. */
  openSwitchboard(id: string, switchboardId: string): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:switchboard', { id, switchboardId });
  }

  /** CRT Signal Lock oscilloscope terminal (signal-lock-terminal spec): paused and mouse freed. */
  openSignal(id: string, lockId: string): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:signal', { id, lockId });
  }

  /** A readable document (readable-documents spec): pause and free the mouse as the terminal does; the page listens for `game:document`. */
  openDocument(id: string): void {
    if (this.mode !== 'playing') return;
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:document', { id });
  }

  openSaveStation(): void {
    this.setMode('paused');
    if (document.pointerLockElement) document.exitPointerLock();
    this.d.events.emit('game:saveStation', {});
  }

  /** ?debug F1: swap between the player and the fly camera. */
  toggleFly(): void {
    const { player, freeCam, camera } = this.d;
    this.flying = !this.flying;
    if (this.flying) {
      freeCam.yaw = player.yaw;
      freeCam.pitch = player.pitch;
    } else {
      player.placeAtEye(camera.position, freeCam.yaw, freeCam.pitch);
    }
    this.d.toasts.show('Debug', this.flying ? 'Free-fly camera (F1 to return)' : 'Player camera');
  }

  /** Fixed-step simulation. */
  update(dt: number): void {
    if (this.mode !== 'playing') return;
    this.playTime += dt;
    if (this.flying) {
      this.d.freeCam.update(dt);
      return;
    }
    const { player, world } = this.d;
    this.d.cutscene.update(dt);
    player.update(dt);
    this.d.hud.tick(dt);
    this.feet.set(player.body.x, player.body.y, player.body.z);
    for (const cp of world.checkpoints) {
      if (!this.flags[`cp:${cp.id}`] && player.alive && cp.reached(this.feet)) this.reachCheckpoint(cp.id, cp.label);
    }
  }

  /** Per rendered frame. */
  render(frameDt: number): void {
    const { player, hud, interactions } = this.d;
    this.d.cutscene.render();
    if (this.mode === 'title') {
      // Attract camera: a slow drift down the corridor behind the title menu.
      this.titleTime += frameDt;
      // Debug: `window.__view = { at: [x, y, z], look: [x, y, z], flashlight?: true }` pins the title camera
      // for screenshots, optionally with the flashlight on (its shadow is a render-lighting check).
      const view = (globalThis as { __view?: { at: [number, number, number]; look: [number, number, number]; flashlight?: boolean } }).__view;
      if (view) {
        this.d.camera.position.set(...view.at);
        this.d.camera.lookAt(...view.look);
        this.d.flashlight.on = view.flashlight === true;
      } else this.d.world.attract(this.titleTime, this.d.camera);
      this.d.input.consumeLook();
      hud.hide();
      return;
    }
    if (this.mode === 'playing') {
      if (this.flying) {
        this.d.freeCam.look(frameDt);
        hud.hide();
        return;
      }
      player.look(frameDt);
      player.applyCamera(frameDt);
      hud.update(player, interactions, frameDt);
    } else {
      this.d.input.consumeLook();
      hud.hide();
    }
  }

  /** Re-apply the master and music / SFX / voice volumes to both outputs. The menu sounds dip under a pause screen. */
  applyVolume(): void {
    const settings = this.d.settings.get();
    const { audio, menuAudio } = this.d;
    audio.setMasterVolume(settings.masterVolume);
    menuAudio.setMasterVolume(settings.masterVolume * (this.mode === 'paused' ? PAUSED_MENU_LEVEL : 1));
    applyBusVolumes(audio, settings);
    applyBusVolumes(menuAudio, settings);
  }

  private spawnAtStart(): void {
    const { player, world } = this.d;
    this.d.cutscene.cancel();
    player.reset();
    player.placeAtEye(world.spawn.position, world.spawn.yaw);
    this.d.flashlight.on = false;
  }

  private gameOver(): void {
    this.cancelRestart();
    this.d.hud.setFade(1, DEATH_FADE);
    this.cancelDeathRestart = this.d.timers.after(DEATH_FADE + DEATH_HOLD, () => this.restartFromCheckpoint());
  }

  /** Back to the slot's last autosave, healed to at least the difficulty's checkpoint heal. */
  restartFromCheckpoint(): void {
    this.cancelDeathRestart = null;
    const auto = this.d.saves.read(this.slot, 'auto').data;
    if (auto) {
      const hp = Math.max(auto.player.health, this.preset.checkpointHeal);
      this.restore({ ...auto, player: { ...auto.player, health: hp } }, { fromTitle: false, toast: 'Restarted' });
      return;
    }
    this.spawnAtStart();
    this.d.toasts.show('Restarted', this.location || 'Section 07');
    this.d.hud.setFade(0, 0.9);
    this.d.events.emit('game:restarted', { checkpoint: this.checkpoint });
  }

  private cancelRestart(): void {
    this.cancelDeathRestart?.();
    this.cancelDeathRestart = null;
  }

  /**
   * Take a checkpoint: flag it, heal, autosave. Also called by sequences (ADR-0009). With `spot` (an eye position and
   * yaw), the save puts the player there rather than where he stands.
   */
  reachCheckpoint(id: string, label: string, spot?: { position: THREE.Vector3; yaw: number }): void {
    this.flags[`cp:${id}`] = true;
    this.checkpoint = id;
    this.location = label;
    this.d.player.vitals.checkpoint();
    const save = this.snapshot('auto');
    if (spot) save.player = { ...save.player, position: spot.position.toArray(), yaw: spot.yaw, pitch: 0 };
    this.d.saves.write(save);
    this.d.toasts.show('Checkpoint', label);
  }

  private enterPlaying(): void {
    this.setMode('playing');
    this.d.input.requestLock();
  }

  private setMode(mode: GameMode): void {
    const from = this.mode;
    this.mode = mode;
    this.applyVolume();
    this.d.events.emit('game:mode', { mode, from });
  }
}
