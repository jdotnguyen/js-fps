import * as THREE from 'three';
import type { EventBus } from '../core/events.ts';
import type { Humanoid } from '../actors/humanoid.ts';
import type { Interactable } from '../actors/interaction.ts';
import type { StalledLiftCar } from '../world/stairwellLiftCar.ts';
import type { StairwellAction, StairwellChannel, StairwellChaseState, StairwellSoundCue } from '../world/setpieces/stairwellChase.ts';
import { APPROACH_DURATION } from '../world/stairwellApproach.ts';
import { SCREEN } from '../world/stairwellConsole.ts';

declare module '../core/events.ts' {
  interface EventMap {
    'stairwell:wheel': { side: 'left' | 'right'; fraction: number };
    'stairwell:blow': { resisted: boolean };
  }
}

interface EncounterDeps {
  events: EventBus;
  liftCar: Pick<StalledLiftCar, 'setLit' | 'setBagSettle'>;
  hasPicture(): boolean;
  losePicture(): void;
  say(id: string): void;
  toast(title: string, detail: string): void;
  light(on: boolean): void;
  faceDoor(): void;
  beginPull(): () => void;
  onSeated(): void;
  operator?(): Pick<Humanoid, 'handTargets' | 'handTargetNormals' | 'handTargetWeights'> | undefined;
  giles(): { position: { x: number; z: number }; body: Pick<Humanoid, 'handTargets' | 'handTargetNormals' | 'handTargetWeights'> } | undefined;
  root: THREE.Object3D;
}

const DOOR = { x: -5.7, y: 1.35, z: -1.6 };
const LEFT = { x: -4.95, y: 0, z: -0.56 };
const RIGHT = { x: -5.41, y: 1.06, z: -2.64 };
const GILES_TURN = 1.9;
const panelNormal = new THREE.Vector3(0, 0, 1);
const doorNormal = new THREE.Vector3(1, 0, 0);
const smooth = (t: number): number => THREE.MathUtils.smoothstep(t, 0, 1);

/** Separate from the live screen so a player standing away can see the pending alarm. */
function buildBadge(root: THREE.Object3D) {
  if (typeof document === 'undefined') return;
  const monitor = root.getObjectByProperty('name', 'feed:stair_desk')?.parent;
  if (!monitor) return;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.077), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  badge.position.set(0.27, 0.22, 0.008);
  badge.visible = false;
  monitor.add(badge);
  return {
    show(text: string) {
      badge.visible = !!text;
      if (!text) return;
      const motion = text === 'MOTION';
      badge.scale.x = motion ? 0.5 : 1;
      badge.position.x = motion ? 0.385 : 0.27;
      ctx.fillStyle = motion ? '#711f0b' : '#ffb452';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = motion ? '#ffb160' : '#270d05';
      ctx.textAlign = 'center';
      ctx.font = 'bold 38px monospace';
      ctx.save();
      if (motion) ctx.scale(2, 1);
      ctx.fillText(text, motion ? 96 : 192, 46);
      ctx.restore();
      map.needsUpdate = true;
    },
    dispose() {
      badge.removeFromParent();
      badge.geometry.dispose();
      badge.material.dispose();
      map.dispose();
    },
  };
}

/**
 * Deck 1 (ep03-main-stairwell-refinement D3–5). The set piece validates each action and owns the
 * state. This performance runs on playing time only. No speech or animation promise can block it,
 * or finish it after a restart. Only time actually watching the required channel counts as a view.
 */
export class StairwellEncounter {
  private readonly d: EncounterDeps;
  private readonly badge: ReturnType<typeof buildBadge>;
  private readonly offs: Array<() => void>;
  private readonly target = new THREE.Vector3();
  private readonly grip = new THREE.Vector3();
  private state: StairwellChaseState | null = null;
  private channel: StairwellChannel = null;
  private elapsed = 0;
  private requested = false;
  private watched = 0;
  private carFault = false;
  private alarmFault = false;
  private lost = false;
  private leftTime = 0;
  private pullTime = 0;
  private release: (() => void) | null = null;
  private interrupted = false;
  private kicked = false;
  private seated = false;
  private holdTime = 0;

  constructor(d: EncounterDeps) {
    this.d = d;
    this.badge = buildBadge(d.root);
    const reset = (): void => this.reset();
    this.offs = [
      d.events.on('stairwell:state', ({ state, silent }) => this.enter(state, !!silent)),
      d.events.on('stairwell:camera', ({ channel }) => {
        this.channel = channel;
        if (this.state === 'inspect' && channel === 1 && !this.requested) {
          this.requested = true;
          this.elapsed = 0;
        }
        if (channel === 2 && this.lost) this.d.losePicture();
        this.updateBadge();
      }),
      d.events.on('stairwell:giles_lead', ({ on }) => {
        if (on && this.state === 'inspect') this.d.light(false);
      }),
      d.events.on('level:reset', reset),
      d.events.on('player:died', reset),
      d.events.on('game:mode', ({ mode }) => { if (mode === 'title') reset(); }),
    ];
  }

  private updateBadge(): void {
    const alert = this.state === 'motion_alert' || this.state === 'approach';
    if (this.channel === 2 && this.lost) this.badge?.show('SIGNAL LOST');
    else if (this.channel === 1 && this.carFault) this.badge?.show('CAM 01 FAULT');
    else if (this.channel === 2 && this.alarmFault) this.badge?.show('CAM 02 FAULT');
    else if (alert && this.channel === 2) this.badge?.show('MOTION');
    else this.badge?.show(alert ? 'MOTION · CAM 02' : '');
  }

  private action(action: StairwellAction): void {
    this.d.events.emit('stairwell:action', { action });
  }

  private sound(cue: StairwellSoundCue): void {
    this.d.events.emit('stairwell:sound', cue);
  }

  private enter(state: StairwellChaseState, silent: boolean): void {
    if (state === 'inspect' || silent) this.reset();
    if (state === this.state) return;
    this.state = state;
    this.elapsed = this.watched = 0;
    this.updateBadge();
    if (state === 'secured') {
      this.finishPull();
      this.freeGiles();
      this.d.light(true);
    }
    if (silent) return;
    switch (state) {
      case 'car_lit':
        this.sound({ sound: 'signalsPowerUp', gain: 0.58, at: SCREEN });
        break;
      case 'car_confirmed':
        this.d.say(this.carFault ? 'stair_lobby_car_fault' : 'stair_lobby_empty');
        break;
      case 'motion_alert':
        this.freeGiles();
        this.d.events.emit('stairwell:giles_move', {
          track: [{ x: -3.6, y: 0, z: -4.12 }], speed: 2.65, watch: { ...SCREEN, y: 0 },
        });
        this.sound({ sound: 'intercomClick', at: SCREEN });
        this.d.toast('Motion on CAM 02', 'Concourse approach');
        break;
      case 'assist':
        this.blow(false);
        this.d.faceDoor();
        this.d.events.emit('stairwell:giles_move', {
          track: [{ x: -3.64, y: 0, z: LEFT.z }, LEFT], speed: 3.2, watch: { ...LEFT, x: -5.7 },
        });
        break;
      case 'secured':
        this.d.toast('Mechanical locks engaged', 'Both wheels seated');
        this.d.say('stair_lobby_hold');
        break;
    }
  }

  update(dt: number): void {
    const before = this.elapsed;
    this.elapsed += dt;
    const crossed = (at: number): boolean => before < at && this.elapsed >= at;
    switch (this.state) {
      case 'inspect':
        this.panel();
        if (!this.requested) return;
        if (crossed(0.85)) this.d.say('stair_lobby_light');
        if (crossed(3.65)) this.action('light');
        break;
      case 'car_lit':
        this.panel();
        this.d.liftCar.setLit(smooth(this.elapsed / 0.62));
        if (this.channel !== 1) return;
        this.watched += dt;
        this.d.liftCar.setBagSettle(smooth((this.watched - 0.6) / 0.64));
        if (this.watched >= 1.85) {
          this.carFault = !this.d.hasPicture();
          if (this.carFault) this.fault(1);
          this.action('confirm');
        }
        break;
      case 'car_confirmed': {
        const rumble = this.carFault ? 3.85 : 2.75;
        if (crossed(rumble)) {
          this.sound({ sound: 'hullGroan', gain: 0.8, at: DOOR });
          this.d.events.emit('stairwell:rumble', { amount: 0.003, seconds: 0.42 });
        }
        if (crossed(rumble + 0.85)) this.d.say('stairwell_giles_02');
        if (crossed(rumble + 6.7)) this.d.say('stairwell_okafor_02');
        if (crossed(rumble + 9.85)) this.action('alert');
        break;
      }
      case 'approach': {
        // Leaving mid-run holds the picture. Once the lens breaks, the blow is inevitable.
        if (this.channel !== 2 && !this.lost) return;
        const last = this.watched;
        this.watched += dt;
        if (last < 0.62 && this.watched >= 0.62) {
          this.alarmFault = !this.d.hasPicture();
          if (this.alarmFault) this.fault(2);
          this.d.say(this.alarmFault ? 'stair_lobby_alarm_fault' : 'stairwell_giles_03');
        }
        if (!this.lost && this.watched >= APPROACH_DURATION) {
          this.lost = true;
          this.action('signal_lost');
          this.d.losePicture();
          this.updateBadge();
          this.sound({ sound: 'intercomStatic', at: SCREEN, gain: 0.65 });
        }
        if (this.watched >= APPROACH_DURATION + 0.42) this.action('impact');
        break;
      }
      case 'assist':
        if (crossed(0.72)) this.d.say('stair_lobby_wheel');
        this.workLocks(dt);
        break;
    }
  }

  private fault(channel: 1 | 2): void {
    this.updateBadge();
    this.d.toast('CAM 0' + channel + ' fault', channel === 1 ? 'Checking car load' : 'Approach sensor active');
  }

  private panel(): void {
    const actor = this.d.giles();
    if (!actor) return;
    const { body } = actor;
    const switching = this.requested && this.elapsed > 2.9 && this.state === 'inspect';
    // Keep the fingertips on the switch row below the wiring.
    const y = switching ? 1.13 - smooth((this.elapsed - 3.35) / 0.29) * 0.08 : 1.12 + 0.03 * Math.sin(this.elapsed * 2);
    this.target.set(-0.35, y, -5.60);
    body.handTargets.R = this.target;
    body.handTargetNormals.R = panelNormal;
    body.handTargetWeights.R = this.state === 'car_lit' ? 1 - smooth(this.elapsed / 0.8) : 1;
  }

  private freeGiles(): void {
    const body = this.d.giles()?.body;
    if (!body) return;
    for (const side of ['L', 'R'] as const) {
      if (body.handTargets[side] !== this.target) continue;
      body.handTargetWeights[side] = 1;
      body.handTargets[side] = body.handTargetNormals[side] = null;
    }
  }

  private blow(resisted: boolean): void {
    this.sound({ sound: 'stairwellBulkheadHit', at: DOOR, rate: resisted ? 0.74 : 1, gain: resisted ? 0.72 : 1 });
    this.d.events.emit('stairwell:blow', { resisted });
    this.d.events.emit('stairwell:rumble', { amount: resisted ? 0.004 : 0.012, seconds: resisted ? 0.14 : 0.24 });
  }

  interactable(): Interactable {
    const enabled = (): boolean => this.state === 'assist' && this.elapsed >= 0.72 && !this.release && !this.seated;
    return {
      id: 'stairwell_right_lock',
      box: { min: [-5.72, 0.61, -3.09], max: [-5.28, 1.67, -2.19] },
      prompt: 'Turn right wheel',
      enabled,
      use: () => {
        if (!enabled()) return;
        this.pullTime = 0;
        this.kicked = false;
        this.release = this.d.beginPull();
      },
    };
  }

  /** Releasing a partial turn frees the script control layer. A seated wheel stays seated. */
  cancel(): boolean {
    if (!this.release || this.seated) return false;
    this.finishPull();
    this.d.events.emit('stairwell:wheel', { side: 'right', fraction: 0 });
    return true;
  }

  private finishPull(): void {
    const body = this.d.operator?.();
    if (body?.handTargets.R === this.grip) {
      body.handTargets.R = body.handTargetNormals.R = null;
      body.handTargetWeights.R = 1;
    }
    this.release?.();
    this.release = null;
  }

  private workLocks(dt: number): void {
    // Use contact where possible. A missing actor or a blocked mark must still finish Giles's side.
    const actor = this.d.giles();
    const arrived = actor && Math.hypot(actor.position.x - LEFT.x, actor.position.z - LEFT.z) < 0.24;
    if (this.leftTime > 0 || arrived || this.elapsed > 3.4) {
      const last = this.leftTime;
      this.leftTime += dt;
      const fraction = THREE.MathUtils.smoothstep(this.leftTime, 0.48, GILES_TURN);
      if (last < GILES_TURN) this.d.events.emit('stairwell:wheel', { side: 'left', fraction });
      // Held mates' IK is cleared on every squad step. Keep his palm on the grip until release.
      if (actor && arrived) {
        const angle = fraction * Math.PI * 0.5;
        this.target.set(-5.41, 1.06 + Math.cos(angle) * 0.32, LEFT.z + Math.sin(angle) * 0.32);
        actor.body.handTargets.L = this.target;
        actor.body.handTargetNormals.L = doorNormal;
        actor.body.handTargetWeights.L = smooth(this.leftTime / 0.48);
      }
      if (last < GILES_TURN && this.leftTime >= GILES_TURN) {
        this.sound({ sound: 'batteryLeverLock', at: { ...RIGHT, z: LEFT.z } });
        this.action('left_latched');
      }
    }
    if (!this.release) return;
    if (this.seated) {
      const last = this.holdTime;
      this.holdTime += dt;
      if (last < 0.68 && this.holdTime >= 0.68) this.blow(true);
      if (this.holdTime >= 1.55) this.action('right_latched');
      return;
    }
    const last = this.pullTime;
    this.pullTime += dt;
    const t = this.pullTime;
    if (last < 0.69 && t >= 0.69) this.sound({ sound: 'valveTurn', at: RIGHT, gain: 0.66 });
    if (!this.interrupted && t >= 1.17) {
      this.blow(false);
      this.kicked = this.interrupted = true;
    }
    // The crank kicks back in the doctor's hand. The blow never replays on a retry.
    const kick = this.kicked ? 0.18 * smooth((t - 1.17) / 0.1) * (1 - smooth((t - 1.33) / 0.4)) : 0;
    const travel = 0.82 + 0.18 * smooth((this.leftTime - GILES_TURN) / 0.46);
    const fraction = Math.min(travel, smooth((t - 0.64) / 1.8) - kick);
    this.d.events.emit('stairwell:wheel', { side: 'right', fraction });
    const angle = -fraction * Math.PI * 0.5;
    const reach = smooth((t - 0.3) / 0.44);
    // Use the same arm and sleeve as walking around the lobby. The crank
    // remains operable with the player body disabled or still loading.
    const body = this.d.operator?.();
    if (body) {
      // Aim the wrist below the pad, easing up as the arm straightens
      // so the palm stays over the handle through the bottom of the turn.
      this.grip.set(
        RIGHT.x + 0.27,
        RIGHT.y - 0.09 + 0.065 * fraction + 0.32 * Math.cos(angle),
        RIGHT.z + 0.067 + 0.32 * Math.sin(angle),
      );
      body.handTargets.R = this.grip;
      body.handTargetNormals.R = doorNormal;
      body.handTargetWeights.R = reach;
    }
    if (fraction === 1) {
      this.seated = true;
      this.d.onSeated();
      this.sound({ sound: 'signalsHaleLock', at: RIGHT });
    }
  }

  private reset(): void {
    this.finishPull();
    this.freeGiles();
    this.state = this.channel = null;
    this.elapsed = this.watched = this.leftTime = this.pullTime = this.holdTime = 0;
    this.requested = this.carFault = this.alarmFault = this.lost = this.interrupted = this.seated = false;
    this.d.liftCar.setLit(0);
    this.d.liftCar.setBagSettle(0);
    this.updateBadge();
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.reset();
    this.badge?.dispose();
  }
}
