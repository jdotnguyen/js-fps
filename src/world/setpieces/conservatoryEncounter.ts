import * as THREE from 'three';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import { loadStalker, type Stalker } from '../../render/fx/stalker.ts';
import { conservatoryDomeWaypoints } from '../kit/conservatory.ts';
import { hearsFootstep } from './conservatory/hearing.ts';
import { rampMistFog } from './conservatory/mist.ts';
import type { SetPiece, SetPieceInstance, SetPieceLevel } from './types.ts';

/**
 * Episode 3 Conservatory encounter set piece (`conservatoryEncounter`, openspec ep03-conservatory D3).
 *
 * Manages Beat 4 inside `C01_conservatory` (world center [4, 32, -24]):
 * - `breather`: lush bright sanctuary banter with Giles & Okafor.
 * - `reveal_cutscene`: scripted freeze-in-full-light walk-past showing the Vault A Stalker is blind.
 * - `stealth`: blind Stalker patrols the wooded pathways; it hears `player:footstep` by floor and gait
 *   (`conservatory/hearing.ts`, ep03-conservatory-overhaul D6); 15 s mist sprinklers mask footsteps (all but a close
 *   sprint) & bulkhead pressurization and white the dome out (`conservatory/mist.ts`, D7); loud noise in quiet windows
 *   alerts the Stalker (one-hit kill on contact).
 * - `tank_blast` -> `cleared`: O2 manifold purge lures the Stalker beside the tank and ignites
 *   (`fire:ignite` + `conservatory:tank_blast`), seemingly killing it and unlocking `D_C01_B01`.
 */

export type ConservatoryState = 'breather' | 'reveal_cutscene' | 'stealth' | 'tank_blast' | 'cleared';

export interface ConservatorySoundCue {
  sound: SoundName;
  at?: P3;
  gain?: number;
  rate?: number;
  reverb?: number;
}

export interface ConservatoryRestorePayload {
  state: ConservatoryState;
  pressurized?: boolean;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'conservatory:entered': Record<string, never>;
    'conservatory:clearing_reached': Record<string, never>;
    'conservatory:mist_toggle': Record<string, never>;
    'conservatory:mist_state': { active: boolean; remaining: number };
    'conservatory:pressurize': Record<string, never>;
    'conservatory:pressurized': Record<string, never>;
    'conservatory:ignite_tank': Record<string, never>;
    'conservatory:tank_blast': { instant?: boolean };
    'conservatory:cutscene': { active: boolean };
    'conservatory:state': { state: ConservatoryState; silent?: boolean };
    'conservatory:restore': ConservatoryRestorePayload;
    'conservatory:caught': Record<string, never>;
    'conservatory:sound': ConservatorySoundCue;
    'conservatory:bark': { id: string };
    'door:unlock': { id: string };
    'checkpoint:reached': { id: string; label?: string };
  }
}

const ROOM = 'C01_conservatory';
const DOME_CENTER: readonly [number, number, number] = [4.0, 32.0, -24.0];
const CONSOLE_WORLD: P3 = { x: 9.2, y: 32.0, z: -33.8 };
const TANK_WORLD: P3 = { x: -0.6, y: 32.0, z: -30.2 };
const VALVE_WORLD: P3 = { x: 10.2, y: 32.0, z: -24.0 };

export const MIST_DURATION = 15.0;
export const PRESSURIZE_DURATION = 6.0;
export const REVEAL_DURATION = 7.2;
export const TANK_LURE_DURATION = 2.2;
const CATCH_RADIUS = 1.45;
/** How long a heard footstep holds the Stalker on its spot (s). */
const FOOTSTEP_ALERT_SECONDS = 5.0;

export interface ConservatoryEncounterOptions {
  loadModel?: (baseUrl?: string) => Promise<Stalker | null>;
}

export function createConservatoryEncounter(opts: ConservatoryEncounterOptions = {}): SetPiece {
  return {
    id: 'conservatory_encounter',
    attach(level: SetPieceLevel): SetPieceInstance | null {
      const room = level.roomGroup(ROOM);
      if (!room) return null;

      const waypoints = conservatoryDomeWaypoints().map((w) => ({
        ...w,
        world: new THREE.Vector3(w.pos[0] + DOME_CENTER[0], w.pos[1] + DOME_CENTER[1], w.pos[2] + DOME_CENTER[2]),
      }));
      const patrolIndices = waypoints
        .map((w, i) => (w.ring === 'forest' || w.ring === 'clearing' || w.id === 'ring_e' || w.id === 'ring_w' ? i : -1))
        .filter((i) => i >= 0);

      const unsubs: Array<() => void> = [];
      let state: ConservatoryState = 'breather';
      let disposed = false;

      // Encounter timers & flags
      let revealTimer = 0;
      let revealValvePlayed = false;
      let mistRemaining = 0;
      let pressurizing = false;
      let pressurizeTimer = 0;
      let pressurized = false;
      let tankLureTimer = 0;

      // Stalker patrol & acoustic alert state
      let stalker: Stalker | null = null;
      let stalkerLoading = false;
      const stalkerPos = new THREE.Vector3(DOME_CENTER[0] - 4.5, DOME_CENTER[1], DOME_CENTER[2] - 5.5);
      let stalkerYaw = 0;
      let patrolCursor = 0;
      let alertTarget: THREE.Vector3 | null = null;
      let alertTimer = 0;
      let strideTimer = 0;
      let stridePhase = 0;
      let caughtEmitted = false;

      const emitSound = (sound: SoundName, at?: P3, gain = 0.85, rate = 1): void => {
        level.events.emit('conservatory:sound', { sound, ...(at ? { at } : {}), gain, rate, reverb: 0.65 });
      };

      const enterState = (next: ConservatoryState, silent = false): void => {
        state = next;
        level.events.emit('conservatory:state', { state, silent });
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
          stalker = loaded;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.y = stalkerYaw;
          stalker.root.visible = state === 'reveal_cutscene' || state === 'stealth' || state === 'tank_blast';
          stalker.rig.setPose('standing_prowl');
          stalker.rig.resetSprings();
          room.add(stalker.root);
        });
      };

      /** Send the Stalker to `target`. It roars as it turns, unless it was already hunting (`roar: false`). */
      const alertStalkerTo = (target: P3, duration = 6.0, roar = true): void => {
        alertTarget = new THREE.Vector3(target.x, target.y, target.z);
        alertTimer = duration;
        if (roar) emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 0.8, 1.05);
      };

      /**
       * The mist sprinklers start (D6, D7): `seconds` of masking, the Stalker loses its trail, and the dome whites out.
       * The one entry for anything that starts a burst.
       */
      const startMist = (seconds = MIST_DURATION): void => {
        mistRemaining = seconds;
        alertTarget = null; // Loud white-noise mist drowns out acoustic tracking
        level.events.emit('conservatory:mist_state', { active: true, remaining: mistRemaining });
        rampMistFog(level, ROOM, true);
      };

      /** The mist stops: masking ends at once and the dome clears over `MIST_FOG.rampOut`, or at once with `instant`. */
      const endMist = (instant = false): void => {
        mistRemaining = 0;
        level.events.emit('conservatory:mist_state', { active: false, remaining: 0 });
        rampMistFog(level, ROOM, false, instant);
      };

      const detonateTank = (instant = false): void => {
        pressurized = true;
        pressurizing = false;
        endMist(instant);
        level.events.emit('conservatory:tank_blast', { instant });
        level.events.emit('fire:ignite', { id: 'cons_tank_fire', delay: 0, grow: instant ? 0 : 0.4 });
        level.events.emit('door:unlock', { id: 'D_C01_B01' });
        if (stalker) stalker.root.visible = false;
        enterState('cleared', instant);
        if (!instant) {
          emitSound('floodDoorSlam', TANK_WORLD, 1.0, 0.72);
          emitSound('stalkerCatchRoar', TANK_WORLD, 0.95, 0.88);
          level.events.emit('conservatory:bark', { id: 'cons_giles_04' });
          level.events.emit('checkpoint:reached', { id: 'cp_conservatory_clear', label: 'The Conservatory' });
        }
      };

      const reset = (): void => {
        state = 'breather';
        revealTimer = 0;
        revealValvePlayed = false;
        mistRemaining = 0;
        pressurizing = false;
        pressurizeTimer = 0;
        pressurized = false;
        tankLureTimer = 0;
        patrolCursor = 0;
        alertTarget = null;
        alertTimer = 0;
        caughtEmitted = false;
        stalkerPos.set(DOME_CENTER[0] - 4.5, DOME_CENTER[1], DOME_CENTER[2] - 5.5);
        if (stalker) {
          stalker.root.visible = false;
          stalker.root.position.copy(stalkerPos);
        }
        level.events.emit('conservatory:cutscene', { active: false });
        endMist(true);
      };

      const restore = (p: ConservatoryRestorePayload): void => {
        reset();
        if (p.pressurized) {
          pressurized = true;
          level.events.emit('conservatory:pressurized', {});
        }
        if (p.state === 'cleared') {
          detonateTank(true);
        } else if (p.state === 'stealth') {
          enterState('stealth', true);
          ensureStalkerLoaded();
          if (stalker) stalker.root.visible = true;
        } else {
          enterState(p.state, true);
        }
      };

      unsubs.push(
        level.events.on('conservatory:entered', () => {
          if (state !== 'breather') return;
          level.events.emit('conservatory:bark', { id: 'cons_giles_01' });
        }),
        level.events.on('conservatory:clearing_reached', () => {
          if (state !== 'breather') return;
          revealTimer = 0;
          revealValvePlayed = false;
          stalkerPos.set(DOME_CENTER[0] - 2.6, DOME_CENTER[1], DOME_CENTER[2] - 4.5);
          enterState('reveal_cutscene');
          ensureStalkerLoaded();
          if (stalker) stalker.root.visible = true;
          level.events.emit('conservatory:cutscene', { active: true });
        }),
        level.events.on('conservatory:mist_toggle', () => {
          if (state !== 'stealth' || mistRemaining > 0) return;
          startMist();
          emitSound('archPass', CONSOLE_WORLD, 0.7, 0.9);
        }),
        // Footsteps carry by floor and gait (D6): the walkway is loud, the soil quiet, the mist masks all but a close sprint.
        level.events.on('player:footstep', (step) => {
          if (state !== 'stealth' || caughtEmitted) return;
          if (!hearsFootstep(step, stalkerPos, mistRemaining > 0)) return;
          alertStalkerTo({ x: step.x, y: step.y, z: step.z }, FOOTSTEP_ALERT_SECONDS, alertTarget === null);
        }),
        level.events.on('conservatory:pressurize', () => {
          if (state !== 'stealth' || pressurized || pressurizing) return;
          pressurizing = true;
          pressurizeTimer = PRESSURIZE_DURATION;
          emitSound('powerDown', CONSOLE_WORLD, 0.8, 1.15);
          // Operating noisy machinery during a quiet window immediately draws the blind Stalker!
          if (mistRemaining <= 0) {
            alertStalkerTo(CONSOLE_WORLD, 7.5);
          }
        }),
        level.events.on('conservatory:ignite_tank', () => {
          if (state !== 'stealth' || !pressurized) return;
          tankLureTimer = TANK_LURE_DURATION;
          enterState('tank_blast');
          alertStalkerTo(TANK_WORLD, 5.0);
          level.events.emit('conservatory:bark', { id: 'cons_okafor_02' });
        }),
        level.events.on('conservatory:restore', (p) => restore(p)),
        level.events.on('level:reset', () => reset()),
      );

      const moveStalkerToward = (target: THREE.Vector3, speed: number, dt: number): number => {
        const dx = target.x - stalkerPos.x;
        const dz = target.z - stalkerPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const step = Math.min(dist, speed * dt);
          stalkerPos.x += (dx / dist) * step;
          stalkerPos.z += (dz / dist) * step;
          stalkerYaw = Math.atan2(dx, dz);
        }
        strideTimer -= dt;
        if (strideTimer <= 0) {
          strideTimer = speed > 4.0 ? 0.24 : 0.48;
          stridePhase++;
        }
        if (stalker) {
          stalker.root.visible = true;
          stalker.root.position.copy(stalkerPos);
          stalker.root.rotation.y = stalkerYaw;
          stalker.rig.setPose(speed > 4.0 ? (stridePhase % 2 === 0 ? 'charge_pump_l' : 'charge_pump_r') : 'standing_prowl');
          stalker.rig.update(dt);
        }
        return dist;
      };

      const instance: SetPieceInstance = {
        update(rawDt, playerFeet) {
          if (disposed) return;
          const dt = Math.min(Math.max(rawDt, 0), 0.1);

          // 1. Scripted bright-light walk-past blindness reveal cutscene
          if (state === 'reveal_cutscene') {
            revealTimer += dt;
            if (revealTimer < 2.8) {
              // Stalker steps near the central clearing and pauses in full grow-light
              moveStalkerToward(new THREE.Vector3(DOME_CENTER[0] - 0.8, DOME_CENTER[1], DOME_CENTER[2] - 2.2), 1.6, dt);
            } else if (revealTimer < 4.2) {
              if (!revealValvePlayed) {
                revealValvePlayed = true;
                emitSound('archAlarm', VALVE_WORLD, 0.75, 1.3);
              }
              // Turns head sharply toward the hissing east irrigation valve
              stalkerYaw = Math.atan2(VALVE_WORLD.x - stalkerPos.x, VALVE_WORLD.z - stalkerPos.z);
              if (stalker) {
                stalker.root.rotation.y = stalkerYaw;
                stalker.rig.update(dt);
              }
            } else if (revealTimer < REVEAL_DURATION) {
              moveStalkerToward(new THREE.Vector3(VALVE_WORLD.x, VALVE_WORLD.y, VALVE_WORLD.z), 2.4, dt);
            } else {
              level.events.emit('conservatory:cutscene', { active: false });
              level.events.emit('conservatory:bark', { id: 'cons_giles_02' });
              enterState('stealth');
            }
            return;
          }

          // 2. Active mist sprinkler countdown & bulkhead pressurization progress
          if (mistRemaining > 0) {
            mistRemaining = Math.max(0, mistRemaining - dt);
            if (mistRemaining === 0) endMist();
          }
          if (pressurizing) {
            pressurizeTimer -= dt;
            if (pressurizeTimer <= 0) {
              pressurizing = false;
              pressurized = true;
              level.events.emit('conservatory:pressurized', {});
              level.events.emit('conservatory:bark', { id: 'cons_giles_03' });
            }
          }

          // 3. Acoustic bright-light blind-Stalker stealth loop
          if (state === 'stealth') {
            if (playerFeet) {
              // Hearing runs on `player:footstep` (above); here only contact.
              const distToPlayer = Math.hypot(playerFeet.x - stalkerPos.x, playerFeet.z - stalkerPos.z);
              // One-hit kill on contact during stealth
              if (distToPlayer <= CATCH_RADIUS && !caughtEmitted) {
                caughtEmitted = true;
                emitSound('stalkerCatchRoar', { x: stalkerPos.x, y: stalkerPos.y + 1.4, z: stalkerPos.z }, 1.0);
                level.events.emit('conservatory:caught', {});
                return;
              }
            }

            if (alertTarget) {
              alertTimer -= dt;
              const rem = moveStalkerToward(alertTarget, 5.2, dt);
              if (rem < 0.6 || alertTimer <= 0) alertTarget = null;
            } else if (patrolIndices.length > 0) {
              const wp = waypoints[patrolIndices[patrolCursor % patrolIndices.length]!]!;
              const rem = moveStalkerToward(wp.world, 2.2, dt);
              if (rem < 0.7) patrolCursor++;
            }
            return;
          }

          // 4. O2 tank purge lure & detonation climax
          if (state === 'tank_blast') {
            tankLureTimer -= dt;
            moveStalkerToward(new THREE.Vector3(TANK_WORLD.x, TANK_WORLD.y, TANK_WORLD.z), 5.6, dt);
            if (tankLureTimer <= 0) {
              detonateTank(false);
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
        },
      };

      return instance;
    },
  };
}

export const conservatoryEncounter: SetPiece = createConservatoryEncounter();
