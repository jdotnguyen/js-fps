import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import type { SetPiece, SetPieceBodyModels, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Skybridge, Director Hale Confrontation, Charred Stalker Breach & Surface Relay Climax
 * (`relayClimax`, openspec ep03-skybridge-and-relay D4).
 *
 * State spine:
 * - `skybridge`: crossing B01_skybridge (24 m ocean-glass tube), deep-sea pressure groans & quiet dialogue.
 * - `hale_confrontation`: entering H01_relay_gallery; cold/defensive Director Hale sealed in H02_hale_booth
 *   refuses to drop Tokyo's 1.9 s hold until Okafor calls out Topside's Halcyon abandonment.
 * - `stalker_breach`: charred, limping Stalker bursts into H02_hale_booth, lunges past Hale, and escalates
 *   the exterior ocean window through `hairline` -> `cracked` -> `critical` -> `breached`.
 * - `flooding`: pressurized ocean spray jet, glass shards, sparks, sub-bass water-inrush roar, and rising
 *   standing water (`WaterBody.setLevel(35.8, 3.8)`) kill both behind the intact observation glass and trip
 *   the flood interlock, unlocking the Relay Console.
 * - `relay_ready`: post-flood stillness; player operates `relay_signal_console` (Signal Lock oscilloscope).
 * - `buoy_launched` -> `complete`: `signal:completed` launches the exterior distress buoy, plays surface static
 *   and closing dialogue (stranded alive upstairs), and emits `relay:finished` to enter Episode 3's ambient credits.
 */

export type RelayClimaxState =
  | 'skybridge'
  | 'hale_confrontation'
  | 'stalker_breach'
  | 'flooding'
  | 'relay_ready'
  | 'buoy_launched'
  | 'complete';

export interface RelaySoundCue {
  sound: SoundName;
  at?: P3;
  gain?: number;
  rate?: number;
  reverb?: number;
}

export interface RelayRestorePayload {
  state: RelayClimaxState;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'relay:skybridge_entered': Record<string, never>;
    'relay:gallery_entered': Record<string, never>;
    'relay:state': { state: RelayClimaxState; silent?: boolean };
    'relay:restore': RelayRestorePayload;
    'relay:console_state': { status: 'locked' | 'ready' | 'flushed' };
    'relay:interlock_state': { unlocked: boolean };
    'relay:buoy_launch': { instant?: boolean };
    'relay:sound': RelaySoundCue;
    'relay:bark': { id: string };
    'relay:shake': { intensity: number; duration: number };
    'relay:finished': Record<string, never>;
    'glass:set': { id: string; state: string };
  }
}

const GALLERY_ROOM = 'H01_relay_gallery';
const BOOTH_ROOM = 'H02_hale_booth';

const HALE_STAND: P3 = { x: 12.6, y: 32.0, z: -104.2 };
const STALKER_ENTRY: P3 = { x: 16.2, y: 32.0, z: -100.2 };
const OCEAN_WINDOW_POS: P3 = { x: 12.4, y: 33.4, z: -109.6 };
const BUOY_POS: P3 = { x: 4.0, y: 33.5, z: -116.0 };

/**
 * The climax's staging points and the room each must lie in (ep03-conservatory-overhaul D1: they moved 32 m north
 * with the rooms). The buoy rises outside the gallery's north glass, so it names no room. A level-contract test checks
 * these against the level.
 */
export const RELAY_STAGING: readonly { id: string; room: string | null; pos: P3 }[] = [
  { id: 'hale_stand', room: BOOTH_ROOM, pos: HALE_STAND },
  { id: 'stalker_entry', room: BOOTH_ROOM, pos: STALKER_ENTRY },
  { id: 'ocean_window', room: BOOTH_ROOM, pos: OCEAN_WINDOW_POS },
  { id: 'charred_approach', room: BOOTH_ROOM, pos: { x: 13.2, y: 32.0, z: -106.5 } },
  { id: 'charred_window', room: BOOTH_ROOM, pos: { x: 12.6, y: 32.0, z: -108.7 } },
  { id: 'hale_drag_end', room: BOOTH_ROOM, pos: { x: HALE_STAND.x, y: 32.0, z: -99.8 } },
  { id: 'skybridge_groan', room: 'B01_skybridge', pos: { x: 4.0, y: 34.0, z: -86.0 } },
  { id: 'gallery_pass', room: BOOTH_ROOM, pos: { x: 10.0, y: 34.5, z: -104.0 } },
  { id: 'buoy', room: null, pos: BUOY_POS },
];

export const CONFRONTATION_DURATION = 16.5;
export const BREACH_DURATION = 5.2;
export const FLOOD_DURATION = 4.2;
export const ENDING_HOLD_DURATION = 10.5;
export const BOOTH_DRY_WATER_Y = 31.85;
export const BOOTH_FLOODED_WATER_Y = 35.8;

const EMBER_GLOW = 0.35;

/**
 * Apply a charred, soot-blackened material overlay with faint ember crevices onto the Stalker mesh; `keep` is the share
 * of its own colour left. `embers` scales their glow (1 as applied, 0 cold); `undo` gives it its own materials back and
 * frees the charred ones.
 */
export function applyCharredStalkerLook(root: THREE.Object3D, keep = 0.14): { embers(k: number): void; undo(): void } {
  const undo: (() => void)[] = [];
  const glowing: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = o.material as THREE.Material | THREE.Material[];
    const remap = (m: THREE.Material): THREE.Material => {
      const std = m as THREE.MeshStandardMaterial;
      if (!std || typeof std.clone !== 'function') return m;
      const charred = std.clone();
      if (charred.color) charred.color.multiplyScalar(keep);
      if ('roughness' in charred) charred.roughness = 0.86;
      if ('metalness' in charred) charred.metalness = 0.08;
      if (charred.emissive) {
        charred.emissive.setHex(0x3a1206);
        charred.emissiveIntensity = EMBER_GLOW;
        glowing.push(charred);
      }
      charred.name = `${m.name || 'stalker'}:charred`;
      return charred;
    };
    o.material = Array.isArray(o.material) ? o.material.map(remap) : remap(o.material);
    const burnt = [o.material].flat() as THREE.Material[];
    undo.push(() => {
      o.material = own;
      const kept = [own].flat();
      for (const m of burnt) if (!kept.includes(m)) m.dispose();
    });
  });
  return {
    embers(k) {
      for (const m of glowing) m.emissiveIntensity = EMBER_GLOW * k;
    },
    undo() {
      for (const f of undo.splice(0)) f();
    },
  };
}

function createHaleFallbackMesh(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hale_fallback_body';
  const suitMat = new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.65, metalness: 0.1 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99f84, roughness: 0.72 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.68, 0.24), suitMat);
  torso.position.y = 1.18;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.25), shirtMat);
  collar.position.y = 1.32;
  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.84, 0.22), suitMat);
  legs.position.y = 0.42;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
  head.position.y = 1.66;
  g.add(legs, torso, collar, head);
  return g;
}

export interface RelayClimaxOptions {
  loadModel?: (baseUrl?: string) => Promise<Stalker | null>;
  loadHale?: (baseUrl?: string) => Promise<THREE.Object3D | null>;
}

async function defaultLoadHale(baseUrl = '/'): Promise<THREE.Object3D | null> {
  try {
    const { createGltfLoader } = await import('../../render/gltf.ts');
    const url = baseUrl.replace(/\/?$/, '/') + 'assets/models/squad/hale.glb';
    const gltf = await (await createGltfLoader()).loadAsync(url);
    return gltf.scene;
  } catch {
    return null;
  }
}

export function createRelayClimax(opts: RelayClimaxOptions = {}): SetPiece {
  return {
    id: 'relay_climax',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const gallery = level.roomGroup(GALLERY_ROOM);
      const booth = level.roomGroup(BOOTH_ROOM);
      if (!gallery || !booth) return null;

      const unsubs: Array<() => void> = [];
      let state: RelayClimaxState = 'skybridge';
      let disposed = false;

      let stateTimer = 0;
      let groanTimer = 4.5;
      let confrontationBeat = 0;
      let breachStage = 0;
      let endingBeat = 0;
      let waterDisturbTimer = 0;

      // Director Hale container inside H02_hale_booth
      const haleGroup = new THREE.Group();
      haleGroup.name = 'relay_director_hale';
      haleGroup.position.set(HALE_STAND.x, HALE_STAND.y, HALE_STAND.z);
      haleGroup.rotation.y = -Math.PI / 2;
      let haleVisual: THREE.Object3D = createHaleFallbackMesh();
      let haleLoading = false;
      let haleLoaded = false;
      haleGroup.add(haleVisual);
      booth.add(haleGroup);

      const ensureHaleLoaded = (): void => {
        if (haleLoaded || haleLoading || disposed) return;
        haleLoading = true;
        const loader = opts.loadHale ?? defaultLoadHale;
        void loader(level.baseUrl).then((scene) => {
          haleLoading = false;
          if (disposed || !scene) return;
          haleLoaded = true;
          scene.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          haleGroup.remove(haleVisual);
          haleVisual = scene;
          haleGroup.add(haleVisual);
        });
      };

      // Pressurized ocean spray cone + shard burst group at H02's ruptured north ocean window
      const sprayMat = new THREE.MeshBasicMaterial({
        color: 0xc8f4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const sprayCone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 5.4, 16, 1, true), sprayMat);
      sprayCone.name = 'h02_ocean_spray';
      sprayCone.position.set(OCEAN_WINDOW_POS.x, OCEAN_WINDOW_POS.y - 0.1, OCEAN_WINDOW_POS.z + 2.5);
      sprayCone.rotation.x = -Math.PI / 2;
      sprayCone.visible = false;
      booth.add(sprayCone);

      // Flying glass shards released on ocean-window breach
      const shardGeo = new THREE.BoxGeometry(0.18, 0.14, 0.02);
      const shardMat = new THREE.MeshStandardMaterial({
        color: 0xd8f6ff,
        emissive: 0x3b788e,
        emissiveIntensity: 0.35,
        roughness: 0.1,
        transparent: true,
        opacity: 0.85,
      });
      const shards: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3 }> = [];
      const shardGroup = new THREE.Group();
      shardGroup.name = 'h02_glass_shards';
      shardGroup.visible = false;
      for (let i = 0; i < 18; i++) {
        const mesh = new THREE.Mesh(shardGeo, shardMat);
        shardGroup.add(mesh);
        shards.push({
          mesh,
          vel: new THREE.Vector3(((i % 5) - 2) * 1.1, 1.4 + (i % 3) * 0.85, 4.2 + (i % 4) * 1.1),
          rot: new THREE.Vector3(3 + (i % 4), 4 + (i % 3), 2 + (i % 5)),
        });
      }
      booth.add(shardGroup);

      // Charred, wounded Stalker inside H02_hale_booth
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      const stalkerPos = new THREE.Vector3(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
      let stalkerYaw = 0;
      let limpPhase = 0;

      const emitSound = (sound: SoundName, at?: P3, gain = 0.85, rate = 1): void => {
        level.events.emit('relay:sound', { sound, ...(at ? { at } : {}), gain, rate, reverb: 0.7 });
      };

      const enterState = (next: RelayClimaxState, silent = false): void => {
        state = next;
        stateTimer = 0;
        level.events.emit('relay:state', { state, silent });
      };

      const ensureStalkerLoaded = (): void => {
        if (stalker || stalkerLoading || disposed) return;
        stalkerLoading = true;
        const loader = opts.loadModel ?? ((base) => loadStalker(base));
        void loader(level.baseUrl).then((loaded) => {
          stalkerLoading = false;
          if (disposed || !loaded) {
            loaded?.dispose();
            return;
          }
          applyCharredStalkerLook(loaded.root);
          stalker = loaded;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.y = stalkerYaw;
          stalker.root.visible = state === 'stalker_breach' || state === 'flooding';
          stalker.rig.setPose('standing_prowl');
          stalker.rig.resetSprings();
          booth.add(stalker.root);
        });
      };

      const resetShards = (): void => {
        shardGroup.visible = false;
        for (let i = 0; i < shards.length; i++) {
          const s = shards[i]!;
          s.mesh.position.set(
            OCEAN_WINDOW_POS.x + ((i % 6) - 2.5) * 0.55,
            OCEAN_WINDOW_POS.y + (Math.floor(i / 6) - 1) * 0.55,
            OCEAN_WINDOW_POS.z + 0.12,
          );
          s.mesh.rotation.set(0, 0, 0);
        }
      };

      const setBoothFloodedInstant = (): void => {
        haleGroup.visible = false;
        if (stalker) stalker.root.visible = false;
        sprayCone.visible = false;
        sprayMat.opacity = 0;
        shardGroup.visible = false;
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
        level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'shattered' });
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, 0);
        level.setLight?.('hale_booth_l0', 'dying', '#3a7c8c', 0.35);
        level.setLight?.('hale_booth_l1', 'off', '#285c6b', 0.15);
        level.events.emit('relay:interlock_state', { unlocked: true });
      };

      const reset = (): void => {
        state = 'skybridge';
        stateTimer = 0;
        groanTimer = 4.5;
        confrontationBeat = 0;
        breachStage = 0;
        endingBeat = 0;
        waterDisturbTimer = 0;
        haleGroup.visible = true;
        haleGroup.position.set(HALE_STAND.x, HALE_STAND.y, HALE_STAND.z);
        haleGroup.rotation.set(0, -Math.PI / 2, 0);
        stalkerPos.set(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
        if (stalker) {
          stalker.root.visible = false;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.set(0, 0, 0);
        }
        sprayCone.visible = false;
        sprayMat.opacity = 0;
        resetShards();
        level.setWaterLevel?.(BOOTH_ROOM, BOOTH_DRY_WATER_Y, 0);
        level.setLight?.('hale_booth_l0', 'steady', '#ffd8a6', 1);
        level.setLight?.('hale_booth_l1', 'steady', '#c8e6f6', 1);
        level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'intact' });
        level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'intact' });
        level.events.emit('relay:interlock_state', { unlocked: false });
        level.events.emit('relay:console_state', { status: 'locked' });
      };

      const restore = (p: RelayRestorePayload): void => {
        reset();
        if (p.state === 'skybridge') {
          enterState('skybridge', true);
          return;
        }
        if (p.state === 'hale_confrontation') {
          ensureHaleLoaded();
          ensureStalkerLoaded();
          enterState('hale_confrontation', true);
          return;
        }
        if (p.state === 'stalker_breach') {
          ensureHaleLoaded();
          ensureStalkerLoaded();
          if (stalker) stalker.root.visible = true;
          enterState('stalker_breach', true);
          return;
        }
        if (p.state === 'flooding' || p.state === 'relay_ready') {
          setBoothFloodedInstant();
          level.events.emit('relay:console_state', { status: 'ready' });
          enterState('relay_ready', true);
          return;
        }
        setBoothFloodedInstant();
        level.events.emit('relay:console_state', { status: 'flushed' });
        level.events.emit('relay:buoy_launch', { instant: true });
        enterState(p.state, true);
      };

      unsubs.push(
        level.events.on('relay:skybridge_entered', () => {
          if (state !== 'skybridge') return;
          emitSound('hullGroan', { x: 4.0, y: 34.0, z: -86.0 }, 0.78, 0.86);
          level.events.emit('relay:shake', { intensity: 0.018, duration: 1.1 });
          level.events.emit('relay:bark', { id: 'relay_giles_01' });
          level.events.emit('checkpoint:reached' as never, { id: 'cp_skybridge_entry', label: 'Ocean Glass Skybridge' } as never);
        }),
        level.events.on('relay:gallery_entered', () => {
          if (state !== 'skybridge') return;
          ensureHaleLoaded();
          ensureStalkerLoaded();
          confrontationBeat = 0;
          enterState('hale_confrontation');
          level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_gallery', label: 'Surface Relay Gallery' } as never);
        }),
        level.events.on('signal:completed', (payload) => {
          if (payload.lockId !== 'relay_tokyo_hold' || state !== 'relay_ready') return;
          endingBeat = 0;
          level.events.emit('relay:console_state', { status: 'flushed' });
          level.events.emit('relay:buoy_launch', { instant: false });
          emitSound('archPass', BUOY_POS, 0.9, 0.82);
          emitSound('hullGroan', BUOY_POS, 0.65, 0.9);
          enterState('buoy_launched');
        }),
        level.events.on('relay:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const moveCharredStalkerToward = (target: P3, speed: number, dt: number): number => {
        const dx = target.x - stalkerPos.x;
        const dz = target.z - stalkerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const step = Math.min(dist, speed * dt);
          stalkerPos.x += (dx / dist) * step;
          stalkerPos.z += (dz / dist) * step;
          stalkerYaw = Math.atan2(dx, dz);
        }
        limpPhase += dt * (speed * 2.1);
        if (stalker) {
          stalker.root.visible = true;
          stalker.root.position.set(stalkerPos.x, stalkerPos.y, stalkerPos.z);
          stalker.root.rotation.y = stalkerYaw;
          // Visible wounded limp & hunch after surviving the Conservatory O2 tank explosion
          stalker.root.rotation.z = Math.sin(limpPhase) * 0.14;
          stalker.root.rotation.x = 0.08 + Math.abs(Math.sin(limpPhase)) * 0.06;
          stalker.rig.setPose(Math.sin(limpPhase) >= 0 ? 'charge_pump_l' : 'standing_prowl');
          stalker.rig.update(dt);
        }
        return dist;
      };

      const instance: SetPieceInstance = {
        setBodyModels(_models: SetPieceBodyModels) {
          ensureHaleLoaded();
        },
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);
          stateTimer += dt;

          // 1. Skybridge ambient deep-sea hull flexes while crossing B01_skybridge
          if (state === 'skybridge') {
            groanTimer -= dt;
            if (groanTimer <= 0 && playerFeet && playerFeet.z < -74 && playerFeet.z > -98) {
              groanTimer = 8.5;
              emitSound('hullGroan', { x: 4.0, y: 34.0, z: playerFeet.z - 2 }, 0.62, 0.78);
              level.events.emit('relay:shake', { intensity: 0.012, duration: 0.85 });
            }
            return;
          }

          // 2. Director Hale cold/defensive confrontation -> fracturing over Halcyon abandonment
          if (state === 'hale_confrontation') {
            if (confrontationBeat === 0 && stateTimer >= 0.4) {
              confrontationBeat = 1;
              level.events.emit('relay:bark', { id: 'relay_hale_01' });
            } else if (confrontationBeat === 1 && stateTimer >= 4.8) {
              confrontationBeat = 2;
              level.events.emit('relay:bark', { id: 'relay_okafor_01' });
            } else if (confrontationBeat === 2 && stateTimer >= 9.0) {
              confrontationBeat = 3;
              level.events.emit('relay:bark', { id: 'relay_hale_02' });
            } else if (confrontationBeat === 3 && stateTimer >= 13.0) {
              confrontationBeat = 4;
              level.events.emit('relay:bark', { id: 'relay_okafor_02' });
            } else if (stateTimer >= CONFRONTATION_DURATION) {
              breachStage = 0;
              stalkerPos.set(STALKER_ENTRY.x, STALKER_ENTRY.y, STALKER_ENTRY.z);
              ensureStalkerLoaded();
              if (stalker) stalker.root.visible = true;
              emitSound('concourseMetalTear', STALKER_ENTRY, 0.95, 0.85);
              emitSound('stalkerCatchRoar', STALKER_ENTRY, 0.95, 0.82);
              level.events.emit('relay:shake', { intensity: 0.035, duration: 0.75 });
              level.events.emit('relay:bark', { id: 'relay_hale_03' });
              enterState('stalker_breach');
            }
            return;
          }

          // 3. Charred, wounded Stalker bursts into H02 and smashes the exterior ocean window
          if (state === 'stalker_breach') {
            if (stateTimer < 1.6) {
              moveCharredStalkerToward({ x: 13.2, y: 32.0, z: -106.5 }, 2.9, dt);
              // Hale recoils backward toward the west glass in panic
              haleGroup.position.x = THREE.MathUtils.lerp(haleGroup.position.x, 11.4, Math.min(1, dt * 3));
              haleGroup.rotation.y = THREE.MathUtils.lerp(haleGroup.rotation.y, 0.4, Math.min(1, dt * 4));
            } else {
              moveCharredStalkerToward({ x: 12.6, y: 32.0, z: -108.7 }, 3.4, dt);
            }

            if (breachStage === 0 && stateTimer >= 1.6) {
              breachStage = 1;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'hairline' });
              emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 0.9, 1.12);
              level.events.emit('relay:shake', { intensity: 0.028, duration: 0.45 });
            } else if (breachStage === 1 && stateTimer >= 3.0) {
              breachStage = 2;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'cracked' });
              level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'hairline' });
              emitSound('stalkerCatchRoar', OCEAN_WINDOW_POS, 1.0, 0.88);
              emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 1.0, 0.92);
              level.events.emit('relay:shake', { intensity: 0.042, duration: 0.55 });
            } else if (breachStage === 2 && stateTimer >= 4.2) {
              breachStage = 3;
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'critical' });
              level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'cracked' });
              emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 1.2);
              level.setLight?.('hale_booth_l0', 'failing', '#ffd8a6', 0.8);
              level.events.emit('relay:shake', { intensity: 0.055, duration: 0.65 });
            } else if (stateTimer >= BREACH_DURATION) {
              // Violent exterior ocean window breach!
              level.events.emit('glass:set', { id: 'h02_ocean_window', state: 'breached' });
              level.events.emit('glass:set', { id: 'h02_ocean_window_e', state: 'shattered' });
              sprayCone.visible = true;
              sprayMat.opacity = 0.68;
              resetShards();
              shardGroup.visible = true;
              level.setWaterLevel?.(BOOTH_ROOM, BOOTH_FLOODED_WATER_Y, 3.8);
              level.disturbWater?.(BOOTH_ROOM, OCEAN_WINDOW_POS.x, OCEAN_WINDOW_POS.z + 1.2, 1.8, -0.45);
              level.setLight?.('hale_booth_l0', 'dying', '#4ea0b5', 0.4);
              level.setLight?.('hale_booth_l1', 'off', '#285c6b', 0.15);
              emitSound('concourseMetalTear', OCEAN_WINDOW_POS, 1.0, 0.72);
              emitSound('floodDoorSlam', OCEAN_WINDOW_POS, 1.0, 0.64);
              emitSound('hullGroan', OCEAN_WINDOW_POS, 1.0, 0.62);
              level.events.emit('relay:shake', { intensity: 0.085, duration: 1.6 });
              enterState('flooding');
            }
            return;
          }

          // 4. Violent contained booth flood inside H02_hale_booth
          if (state === 'flooding') {
            const u = Math.min(1, stateTimer / FLOOD_DURATION);
            // Animate shards & pressurized water spray cone
            if (shardGroup.visible) {
              for (const s of shards) {
                s.mesh.position.addScaledVector(s.vel, dt);
                s.vel.y -= 9.8 * dt;
                s.mesh.rotation.x += s.rot.x * dt;
                s.mesh.rotation.y += s.rot.y * dt;
                s.mesh.rotation.z += s.rot.z * dt;
              }
              if (stateTimer > 1.8) shardGroup.visible = false;
            }
            sprayMat.opacity = Math.max(0, 0.68 * (1 - u * 0.92));
            sprayCone.rotation.z += dt * 4.5;

            // Sweep Hale & charred Stalker back under the rising dark surge
            haleGroup.position.z = THREE.MathUtils.lerp(HALE_STAND.z, -99.8, u);
            haleGroup.position.y = HALE_STAND.y + Math.sin(u * Math.PI) * 0.4 - u * 0.65;
            haleGroup.rotation.x = u * 1.45;
            if (stalker) {
              stalker.root.position.z = THREE.MathUtils.lerp(-108.5, -101.0, u);
              stalker.root.rotation.x = u * 1.3;
              stalker.rig.update(dt);
            }

            waterDisturbTimer -= dt;
            if (waterDisturbTimer <= 0) {
              waterDisturbTimer = 0.25;
              level.disturbWater?.(BOOTH_ROOM, 12.2 + Math.sin(stateTimer * 7) * 1.6, -107.5 + u * 4.0, 1.4, -0.35);
            }

            if (stateTimer >= FLOOD_DURATION) {
              haleGroup.visible = false;
              if (stalker) stalker.root.visible = false;
              sprayCone.visible = false;
              sprayMat.opacity = 0;
              shardGroup.visible = false;
              level.events.emit('relay:interlock_state', { unlocked: true });
              level.events.emit('relay:console_state', { status: 'ready' });
              emitSound('archPass', { x: 10.0, y: 34.5, z: -104.0 }, 0.85, 0.95);
              level.events.emit('relay:bark', { id: 'relay_giles_02' });
              level.events.emit('checkpoint:reached' as never, { id: 'cp_relay_post_flood', label: 'Surface Relay' } as never);
              enterState('relay_ready');
            }
            return;
          }

          // 5. Buoy launched -> surface static & quiet stranded closing exchange -> ambient credits
          if (state === 'buoy_launched') {
            if (endingBeat === 0 && stateTimer >= 1.2) {
              endingBeat = 1;
              level.events.emit('relay:bark', { id: 'relay_okafor_03' });
            } else if (endingBeat === 1 && stateTimer >= 5.5) {
              endingBeat = 2;
              level.events.emit('relay:bark', { id: 'relay_giles_03' });
            } else if (stateTimer >= ENDING_HOLD_DURATION) {
              enterState('complete');
              level.events.emit('relay:finished', {});
            }
          }
        },
        reset,
        dispose() {
          if (disposed) return;
          disposed = true;
          for (const off of unsubs) off();
          unsubs.length = 0;
          stalker?.dispose();
          stalker = null;
          haleGroup.removeFromParent();
          sprayCone.geometry.dispose();
          sprayMat.dispose();
          sprayCone.removeFromParent();
          shardGeo.dispose();
          shardMat.dispose();
          shardGroup.removeFromParent();
        },
      };

      reset();
      return instance;
    },
  };
}

export const relayClimax: SetPiece = createRelayClimax();
