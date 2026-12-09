import * as THREE from 'three';
import type { GUI } from 'three/examples/jsm/libs/lil-gui.module.min.js';
import type { WeaponAccuracy } from '../actors/accuracy.ts';
import { BLADE_BODIES, type HumanoidContext } from '../actors/humanoid.ts';
import { SeverAudioPlayer } from '../audio/severAudio.ts';
import type { Player } from '../actors/player.ts';
import type { AudioEngine } from '../audio/engine.ts';
import type { EventBus } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import enemiesJson from '../data/enemies.json';
import type { World } from '../world/world.ts';
import { ENEMY_VARIANT_IDS, validateEnemyTable, type EnemyVariantId } from './enemyData.ts';
import { EnemyDirector } from './enemyDirector.ts';
import { BladeSteps } from '../audio/bladeSteps.ts';
import { soundForSurface } from '../audio/footsteps.ts';
import { HuntShrieks, SHRIEK_SOUNDS } from './huntShrieks.ts';
import { ZombieVoices } from '../audio/zombieVoices.ts';
import { BLADE_SHRIEK_CARRY, BLADE_SHRIEK_GAIN, BladeVoice } from '../audio/bladeVoice.ts';
import { playerTarget, squadTarget } from './enemyTargets.ts';
import type { P3 } from './nav.ts';
import { spawnPointsOf, type SpawnPointData } from './spawner.ts';

/**
 * Wires the enemy AI (ADR-0007) into the main game: targets (player and squad), player weapon hits,
 * noise from shots, footsteps and shoves, resets on new game / checkpoint restart / title, a little
 * audio, and the `?enemies=` and `?debug` tools. Kept out of main.ts so the shared file only gains
 * a few lines.
 *
 * Try it: `?level=kit_test&enemies=shambler:2,hero,playDead,rusher` spawns those near the player when play
 * starts; `?debug` adds an Enemies folder (spawn in front, kill all, freeze, ignore player).
 * `window.__enemies` is the director (console).
 */

export { spawnPointsOf };

declare module '../core/events.ts' {
  interface EventMap {
    /** Emitted on heavy body shots, limb severs and head explosions (drives close-range visor & weapon blood blowback). */
    'gore:burst': {
      x: number;
      y: number;
      z: number;
      dx: number;
      dy: number;
      dz: number;
      intensity: number;
      kind: 'shot' | 'limbSever' | 'headBurst';
    };
  }
}

export interface EnemyGameDeps {
  events: EventBus;
  ctx: HumanoidContext;
  world: World;
  player: Player;
  camera: THREE.Camera;
  flashlightOn: () => boolean;
  game: { readonly preset: { enemyHp: number; enemyLurchInterval: number }; flags: Record<string, string | number | boolean> };
  audio?: AudioEngine;
  spawns?: SpawnPointData[];
  /** Squadmates (ADR-0011) as hunt targets and obstacles. */
  squad?: { mates: ReadonlyArray<{ id: string; position: THREE.Vector3 }> } | null;
  /** Dynamic player weapon accuracy state (weapon-accuracy spec). */
  accuracy?: WeaponAccuracy;
  /** The head-burst hit-stop (visceral-gore-overhaul D13): asked once per player shot that bursts a living infected's head. */
  hitStop?: { trigger(): boolean };
  search?: string;
}

export interface EnemyGame {
  director: EnemyDirector;
  update(dt: number): void;
  addDebug(gui: GUI): void;
}

const tmp = new THREE.Vector3();
const view = new THREE.Vector3();

export function setupEnemies(d: EnemyGameDeps): EnemyGame {
  const table = validate(validateEnemyTable, enemiesJson, 'data/enemies.json');
  const nav = d.world.navGraph();
  const mates = d.squad?.mates ?? [];
  const obstacles = mates.map((m) => ({ x: 0, z: 0, r: 0.3, m }));
  const director = new EnemyDirector({
    ctx: d.ctx,
    nav,
    colliders: d.world.playerWorld.colliders,
    events: d.events,
    table,
    difficulty: () => d.game.preset,
    seed: `${d.world.id}:enemies`,
    obstacles: () => {
      for (const o of obstacles) {
        o.x = o.m.position.x;
        o.z = o.m.position.z;
      }
      return obstacles;
    },
  });
  director.group.visible = false;
  director.addTarget(playerTarget(d.player, d.flashlightOn));
  // Squadmates take hits through `enemy:attack` (the squad owns their health, ADR-0011).
  for (const m of mates) director.addTarget(squadTarget({ id: m.id, position: () => m.position }));
  if (d.spawns?.length) director.setSpawns(d.spawns);

  const ev = d.events;
  const cleared = (): Set<string> => new Set(director.spawner.groupIds().filter((g) => d.game.flags[`group:${g}`] === 'cleared'));
  let mode = 'title';
  let pendingDebug = parseDebugSpawns(new URLSearchParams(d.search ?? '').get('enemies'));
  ev.on('game:mode', ({ mode: next }) => {
    director.group.visible = next !== 'title';
    if (next === 'title') director.clear();
    else if (next === 'playing' && mode === 'title') {
      director.reset(cleared());
      pendingDebug = parseDebugSpawns(new URLSearchParams(d.search ?? '').get('enemies'));
    }
    mode = next;
  });
  ev.on('game:restarted', () => {
    director.reset(cleared());
    shrieks.reset();
    bladeVoice.reset();
  });
  ev.on('group:cleared', ({ group }) => {
    d.game.flags[`group:${group}`] = 'cleared';
  });

  // Hits and noise.
  ev.on('weapon:fired', ({ weapon }) => {
    d.camera.getWorldPosition(tmp);
    d.camera.getWorldDirection(view);
    const spreadRad = d.accuracy?.spreadRad;
    // Who was alive before the shot: only a living infected's burst head stops the game (not a laid body's).
    const aliveBefore = new Set<unknown>();
    for (const e of director.list) if (e.alive) aliveBefore.add(e.body);
    const { wall, sprays, bodySummaries } = director.playerShot(weapon, tmp, view, d.player.aimBlend, Math.random, spreadRad);
    d.accuracy?.onShot(weapon);
    // Blood from the bodies it hit sprays the walls, floors and ceilings behind them (spec blood-decals; player shots only).
    if (sprays.length) d.ctx.gore.wallSpray(sprays);
    for (const [body, summary] of bodySummaries) {
      if (summary.severed === 'head' && aliveBefore.has(body)) d.hitStop?.trigger();
      // Severs already emit `gore:burst` via `ctx.onSever`; emit here for heavy non-sever impacts (`intensity >= 0.65`).
      if (!summary.severed && summary.intensity >= 0.65) {
        ev.emit('gore:burst', {
          x: summary.point.x,
          y: summary.point.y,
          z: summary.point.z,
          dx: summary.dir.x,
          dy: summary.dir.y,
          dz: summary.dir.z,
          intensity: summary.intensity,
          kind: 'shot',
        });
      }
    }
    if (wall) ev.emit('weapon:impact', { weapon, x: wall.x, y: wall.y, z: wall.z, dx: view.x, dy: view.y, dz: view.z });
  });
  // Crouched steps make no noise the infected can hear.
  ev.on('player:footstep', (f) => {
    if (!f.crouch) director.noise(f.sprint ? 'sprint' : 'footstep', f, 'player');
  });
  ev.on('player:shove', (s) => {
    director.shove(s.origin, s.dir, s.range, s.coneDeg, s.damage, s.push);
    director.noise('impact', { x: s.origin[0], y: s.origin[1], z: s.origin[2] }, 'player');
  });

  // Cheap audio: a groan when one notices you, a heavy knock when a hero slams, wet crunch/burst on severs.
  const audio = d.audio;
  const severAudio = new SeverAudioPlayer();
  const prevOnSever = d.ctx.onSever;
  d.ctx.onSever = (sev) => {
    prevOnSever?.(sev);
    severAudio.play(audio, sev, d.ctx.gore.mode);
    director.drenchBodies(sev.body, sev.point, sev.dir, sev.intensity);
    ev.emit('gore:burst', {
      x: sev.point.x,
      y: sev.point.y,
      z: sev.point.z,
      dx: sev.dir.x,
      dy: sev.dir.y,
      dz: sev.dir.z,
      intensity: sev.intensity,
      kind: sev.region === 'head' ? 'headBurst' : 'limbSever',
    });
  };
  const shrieks = new HuntShrieks();
  // While the game flag `blade_voice` is on (only the R10 ambush sets it) the blade creature shrieks every few seconds
  // for as long as it is alive and shown (src/audio/bladeVoice.ts). Until the recordings have loaded, the Stalker's
  // snarl stands in.
  const bladeVoice = new BladeVoice({
    play: (s) => {
      const name = audio?.hasSound('bladeShriekBurst') ? 'bladeShriekBurst' : audio?.hasSound('stalkerSnarl') ? 'stalkerSnarl' : null;
      if (!name) return;
      audio!.play(name, { bus: 'sfx', gain: BLADE_SHRIEK_GAIN, refDistance: BLADE_SHRIEK_CARRY, rate: s.rate, position: new THREE.Vector3(s.x, s.y, s.z), reverb: 0.4 });
    },
  });
  // Its footfalls, whenever it moves (src/audio/bladeSteps.ts): the boot step of the floor under it, pitched down,
  // with a low-passed copy underneath for weight. Occluded behind sealed glass; a room's live intercom carries them.
  const bladeSteps = new BladeSteps((s) => {
    const surface = d.world.surfaceAt ? d.world.surfaceAt(s.x, s.y, s.z) : d.world.playerWorld.surfaceAt(s.x, s.z);
    const name = soundForSurface(surface);
    if (!audio?.hasSound(name)) return;
    const opts = { bus: 'sfx', rate: 0.78 + Math.random() * 0.06, position: new THREE.Vector3(s.x, s.y + 0.1, s.z), occlude: 'sealed', reverb: 0.25 } as const;
    const gain = s.running ? 0.55 : 0.42;
    audio.play(name, { ...opts, gain });
    audio.play(name, { ...opts, gain: gain * 1.8, rate: opts.rate * 0.75, cutoff: 260 });
  });
  // Recorded zombie voices take turns; until the clips have loaded, an alert falls back to the synthesised moan.
  const zombieVoices = new ZombieVoices({
    play: (c) => {
      if (!audio) return;
      const position = new THREE.Vector3(c.x, c.y, c.z);
      try {
        audio.play('zombieVoice', { bus: 'sfx', gain: c.gain, rate: c.rate, variant: c.variant, offset: c.offset, duration: c.duration, position, reverb: 0.3 });
      } catch {
        audio.play('distantMoan', { bus: 'sfx', gain: 0.55, rate: 1.25 + Math.random() * 0.2, position, reverb: 0.3 });
      }
    },
  });
  if (audio) {
    ev.on('enemy:alerted', (a) => {
      const e = director.list.find((x) => x.id === a.id);
      zombieVoices.alerted({ x: a.x, y: a.y + 1.5, z: a.z }, e?.hero ?? false);
    });
    // The R06 hunter shrieks once, as it rises from its drop into its first burst (ep01-playthrough-audit D11); until
    // the recording has loaded, the Stalker's snarl stands in.
    ev.on('enemy:hunt', (h) => {
      const sound = shrieks.cue(h.id, h.phase);
      if (!sound) return;
      const body = director.list.find((x) => x.id === h.id)?.body;
      if (body) bladeVoice.heard(body);
      const name = audio.hasSound(sound) ? sound : SHRIEK_SOUNDS.burst.fallback;
      audio.play(name, { bus: 'sfx', gain: BLADE_SHRIEK_GAIN, refDistance: BLADE_SHRIEK_CARRY, rate: 0.96 + Math.random() * 0.08, position: new THREE.Vector3(h.x, h.y + 1.6, h.z), reverb: 0.35 });
    });
    ev.on('enemy:slam', (s) => audio.play('metalKnock', { bus: 'sfx', gain: 1, rate: 0.45, position: new THREE.Vector3(s.x, s.y, s.z), reverb: 0.5 }));
  }
  // A drop lands hard: heard at its feet and felt, more the further it fell (enemy-encounters).
  ev.on('enemy:landed', (l) => {
    audio?.play('creatureLand', { bus: 'sfx', gain: 1.2, position: new THREE.Vector3(l.x, l.y, l.z), reverb: 0.4 });
    ev.emit('camera:shake', { amount: Math.min(0.35, 0.08 * l.height), seconds: 0.4 });
  });

  const spawnAhead = (variant: EnemyVariantId, distance = 6, model?: string | null): void => {
    const p = findSpotNear(director, d.player, distance);
    if (!p) return void console.warn('[enemies] no walkable spot found');
    const yaw = Math.atan2(p.x - d.player.body.x, p.z - d.player.body.z);
    director.spawn(variant, p, yaw, model === undefined ? {} : { model });
  };
  const firstModel = (): string | null => {
    const lib = d.ctx.bodyModels;
    return lib ? (Object.keys(lib.table).find((id) => lib.get(id)) ?? null) : null;
  };

  Object.assign(globalThis, { __enemies: director });

  return {
    director,
    update(dt) {
      if (pendingDebug.length) {
        for (const v of pendingDebug) spawnAhead(v, 7 + Math.random() * 6);
        pendingDebug = [];
      }
      d.camera.getWorldPosition(tmp);
      director.update(dt, tmp);
      if (audio && mode === 'playing') zombieVoices.update(dt, director.list, tmp);
      // Only while a scene has turned it on (`blade_voice`, set by r10_ambush); off, it also clears its timers.
      bladeVoice.setEnabled(d.game.flags['blade_voice'] === true);
      if (audio && mode === 'playing') bladeVoice.update(dt, BLADE_BODIES, tmp);
      if (audio && mode === 'playing') bladeSteps.update(dt, BLADE_BODIES, tmp);
    },
    addDebug(gui) {
      const f = gui.addFolder('Enemies');
      const actions = {
        shambler: () => spawnAhead('shambler'),
        hero: () => spawnAhead('hero', 8),
        playDead: () => spawnAhead('playDead', 4),
        rusher: () => spawnAhead('rusher', 9),
        modelShambler: () => {
          const id = firstModel();
          if (id) spawnAhead('shambler', 6, id);
          else console.warn('[enemies] no body model loaded (data/bodyModelFiles.ts)');
        },
        killAll: () => {
          for (const e of director.list) if (e.alive) e.body.hurt('torso', 1e6);
        },
        clear: () => director.clear(),
      };
      f.add(actions, 'shambler').name('spawn shambler ahead');
      f.add(actions, 'hero').name('spawn hero ahead');
      f.add(actions, 'playDead').name('spawn play-dead ahead');
      f.add(actions, 'rusher').name('spawn rusher ahead');
      f.add(actions, 'modelShambler').name('spawn model shambler ahead');
      f.add(actions, 'killAll').name('kill all');
      f.add(actions, 'clear').name('remove all');
      f.add(director, 'frozen').name('freeze AI');
      f.add(director, 'ignorePlayer').name('ignore player');
      const stats = { alive: 0, queued: 0, states: '' };
      f.add(stats, 'alive').listen().disable();
      f.add(stats, 'queued').listen().disable();
      f.add(stats, 'states').listen().disable();
      setInterval(() => {
        stats.alive = director.aliveCount;
        stats.queued = director.spawner.pending();
        stats.states = Object.entries(director.stateCounts()).map(([k, v]) => `${k} ${v}`).join(', ');
      }, 250);
      f.close();
    },
  };
}

/** `?enemies=shambler:2,hero,playDead` -> list of variants. */
export function parseDebugSpawns(param: string | null): EnemyVariantId[] {
  if (!param) return [];
  const out: EnemyVariantId[] = [];
  for (const part of param.split(',')) {
    const [name, n] = part.trim().split(':');
    const v = ENEMY_VARIANT_IDS.find((id) => id.toLowerCase() === (name ?? '').toLowerCase());
    if (!v) {
      console.warn(`[enemies] unknown variant '${name}'. Known: ${ENEMY_VARIANT_IDS.join(', ')}`);
      continue;
    }
    for (let i = 0; i < Math.min(8, Math.max(1, Number(n ?? 1) || 1)); i++) out.push(v);
  }
  return out;
}

/** A nav node about `distance` m from the player, preferring the view direction and a walkable route. */
export function findSpotNear(director: EnemyDirector, player: Player, distance: number): P3 | null {
  const nav = director.nav;
  const feet = { x: player.body.x, y: player.body.y, z: player.body.z };
  const v = player.viewDirection(tmp).setY(0).normalize();
  let best: P3 | null = null;
  let bestScore = Infinity;
  for (const n of nav.nodes) {
    const dx = n.x - feet.x;
    const dz = n.z - feet.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.5 || Math.abs(n.y - feet.y) > 0.5) continue;
    const ahead = dist > 0 ? (dx * v.x + dz * v.z) / dist : 0;
    const taken = director.list.some((e) => Math.hypot(e.motor.x - n.x, e.motor.z - n.z) < 0.8);
    const score = Math.abs(dist - distance) - ahead * 2 + (taken ? 10 : 0) + Math.random() * 0.5;
    if (score < bestScore && nav.findPath(feet, n, { radius: 0.25 })) {
      bestScore = score;
      best = n;
    }
  }
  return best ? { x: best.x, y: best.y, z: best.z } : null;
}
