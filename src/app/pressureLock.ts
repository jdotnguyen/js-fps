import * as THREE from 'three';
import type { EventBus } from '../core/events.ts';
import type { Humanoid } from '../actors/humanoid.ts';
import type { Level } from '../world/level.ts';
import { GILES_DOOR } from '../world/setpieces/stairwellChase.ts';
import { reached } from './stairwellOrder.ts';

type Phase = 'idle' | 'entry' | 'joining' | 'sealing' | 'ready' | 'cycling' | 'open' | 'past';
const OUTER = 'D_S01_S02';
const INNER = 'D_S02_C01';
const WORK = { x: 4.81, y: 32, z: -8.27 };
const VALVE = { x: 5.27, y: 33.09, z: -8.07 };
const NORMAL = new THREE.Vector3(-1, 0, 0);
const SWITCH_NORMAL = new THREE.Vector3(0.682, 0.731, 0);
const OBJECTIVE = 'obj:obj_stair_equalise';

declare module '../core/events.ts' {
  interface EventMap {
    'pressure_lock:ready': Record<string, never>;
    'pressure_lock:pressed': Record<string, never>;
    'pressure_lock:phase': { phase: Phase };
  }
}

interface LockDeps {
  events: EventBus;
  level: Pick<Level, 'setDoor' | 'pryDoor' | 'doorOpenness'>;
  operator?(): Pick<Humanoid, 'handTargets' | 'handTargetNormals' | 'handTargetWeights'> | undefined;
  flags(): Record<string, unknown>;
  giles(): { position: { x: number; y: number; z: number }; body: Pick<Humanoid, 'handTargets' | 'handTargetNormals' | 'handTargetWeights'> } | null;
  light(on: boolean): void;
  press(): () => void;
  toast(title: string, detail: string): void;
}

/** Deck 9. Giles owns the manifold, Okafor the palm switch. Neither pressure door is proximity-operated. */
export class PressureLock {
  private readonly d: LockDeps;
  private readonly offs: Array<() => void>;
  private readonly palm = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();
  private phase: Phase = 'idle';
  private elapsed = 0;
  private release: (() => void) | null = null;
  private ownsGiles = false;
  private travelled = 0;
  private lastStep: THREE.Vector3 | null = null;

  constructor(d: LockDeps) {
    this.d = d;
    this.offs = [
      d.events.on('stairwell:exit_open', () => {
        if (this.phase === 'idle') this.enter('entry');
      }),
      d.events.on('game:restarted', ({ checkpoint }) => this.restore(checkpoint)),
      d.events.on('level:reset', () => this.clear()),
      d.events.on('player:died', () => this.clear()),
      d.events.on('game:mode', ({ mode }) => { if (mode === 'title') this.clear(); }),
      d.events.on('pressure_lock:pressed', () => {
        if (this.phase !== 'ready') return;
        this.enter('cycling');
        this.release = d.press();
      }),
      d.events.on('conservatory:entered', () => {
        if (this.phase !== 'past') {
          this.releaseGiles();
          this.enter('past');
        }
      }),
    ];
  }

  private enter(phase: Phase): void {
    this.phase = phase;
    this.elapsed = 0;
    this.d.events.emit('pressure_lock:phase', { phase });
  }

  private releaseGiles(): void {
    if (!this.ownsGiles) return;
    this.ownsGiles = false;
    const body = this.d.giles()?.body;
    if (body && body.handTargets.R === this.palm) {
      body.handTargets.R = body.handTargetNormals.R = null;
      body.handTargetWeights.R = 1;
    }
    this.d.events.emit('stairwell:giles_lead', { on: false });
  }

  private freeHand(): void {
    const body = this.d.operator?.();
    if (body?.handTargets.L === this.wrist) {
      body.handTargets.L = body.handTargetNormals.L = null;
      body.handTargetWeights.L = 1;
    }
    this.release?.();
    this.release = null;
  }

  private clear(): void {
    this.freeHand();
    this.releaseGiles();
    this.lastStep = null;
    this.travelled = 0;
    this.enter('idle');
  }

  /** The top checkpoint replays the lock. From the sanctuary on, never re-stage Giles or announce it. */
  restore(checkpoint: string | null): void {
    this.clear();
    const past = reached(checkpoint, 'cp_conservatory_entry');
    const top = checkpoint === 'cp_stairwell_top';
    if (past) this.d.flags()[OBJECTIVE] = 'done';
    else delete this.d.flags()[OBJECTIVE];
    // Snap without a travel sound, then return the doors to normal script control.
    for (const id of [OUTER, INNER]) {
      const open = id === INNER ? past : top;
      this.d.level.pryDoor(id, open ? 1 : 0, 0);
      this.d.level.setDoor(id, open ? 'open' : 'locked');
    }
    if (top) {
      this.ownsGiles = true;
      this.d.events.emit('stairwell:giles_lead', { on: true });
      this.d.events.emit('stairwell:giles_move', {
        track: [GILES_DOOR], speed: 1.8, instant: true, watch: { x: 4.6, y: 32, z: -3.8 },
      });
    }
    if (top || past) this.enter(top ? 'entry' : 'past');
  }

  update(dt: number, feet: { x: number; y: number; z: number }): void {
    if (this.phase === 'idle' || this.phase === 'past') return;
    const { events, level } = this.d;
    const before = this.elapsed;
    this.elapsed += dt;
    const inside = Math.abs(feet.y - 32) < 1.5 && Math.abs(feet.x - 4) < 2 && feet.z <= -6.96;
    if (this.phase === 'entry') {
      if (!inside || (level.doorOpenness(OUTER) ?? 0) < 0.94) return;
      this.ownsGiles = true;
      events.emit('stairwell:giles_lead', { on: true });
      this.d.light(false);
      events.emit('stairwell:giles_move', {
        track: [{ x: 4.24, y: 32, z: -5.25 }, { x: 4.4, y: 32, z: -6.73 }, WORK],
        speed: 1.85, watch: { ...VALVE, y: 32 },
      });
      this.enter('joining');
      return;
    }
    const giles = this.d.giles();
    if (this.phase === 'joining') {
      const at = giles?.position;
      const arrived = at && Math.hypot(at.x - WORK.x, at.z - WORK.z, at.y - WORK.y) < 0.24;
      if (at && !arrived) {
        if (this.lastStep) this.travelled += Math.hypot(at.x - this.lastStep.x, at.z - this.lastStep.z);
        if (this.travelled >= 0.77) {
          events.emit('stairwell:sound', { sound: 'footGrate', gain: 0.38, at: { ...at } });
          this.travelled = 0;
        }
        this.lastStep ??= new THREE.Vector3();
        this.lastStep.copy(at);
      }
      // A stalled move cannot strand the player. Keep the door open if Okafor doubled back.
      if (!inside || (!arrived && this.elapsed < 4.6)) return;
      if (at && !arrived) events.emit('stairwell:giles_move', { track: [WORK], watch: { ...VALVE, y: 32 }, speed: 1, instant: true });
      level.setDoor(OUTER, 'locked');
      this.enter('sealing');
      return;
    }
    if (this.phase === 'sealing') {
      if (!inside) {
        level.setDoor(OUTER, 'open');
        this.enter('joining');
        return;
      }
      if (level.doorOpenness(OUTER) !== 0) return;
      this.enter('ready');
      events.emit('pressure_lock:ready', {});
    }
    if (this.phase === 'ready' || this.phase === 'cycling') {
      const k = this.phase === 'ready' ? 0 : THREE.MathUtils.smoothstep(this.elapsed, 0.55, 2.2);
      if (giles) {
        this.palm.set(VALVE.x, VALVE.y + 0.083 * Math.cos(k * 2.5), VALVE.z + 0.083 * Math.sin(k * 2.5));
        giles.body.handTargets.R = this.palm;
        giles.body.handTargetNormals.R = NORMAL;
        giles.body.handTargetWeights.R = this.phase === 'ready' ? Math.min(1, this.elapsed / 0.42) : 1;
      }
    }
    if (this.phase !== 'cycling') return;
    const operator = this.d.operator?.();
    if (this.release && operator) {
      const t = this.elapsed;
      const reach = THREE.MathUtils.smoothstep(t, 0.19, 0.5) - THREE.MathUtils.smoothstep(t, 0.68, 1.02);
      const press = THREE.MathUtils.smoothstep(t, 0.46, 0.58) - THREE.MathUtils.smoothstep(t, 0.69, 0.8);
      this.wrist.set(2.94 - 0.017 * press, 33.14 - 0.018 * press, -7.35);
      operator.handTargets.L = this.wrist;
      operator.handTargetNormals.L = SWITCH_NORMAL;
      operator.handTargetWeights.L = reach;
    }
    if (before < 1.05 && this.elapsed >= 1.05) {
      this.freeHand();
    }
    if (this.elapsed < 4.35) return;
    this.releaseGiles();
    level.setDoor(INNER, 'open');
    this.enter('open');
    this.d.toast('Pressure equalised', 'Enter the Conservatory');
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.clear();
  }
}
