import * as THREE from 'three';
import type { MoveContact, MoveMark } from '../../actors/creature/hybridGait.ts';
import type { P3 } from '../../ai/nav.ts';
import type { SoundName } from '../../audio/sounds.ts';
import type { Stalker } from '../../render/fx/stalker.ts';
import type { SetPiece } from './types.ts';

export interface HideView {
  at: P3;
  look: P3;
  entry: number;
  rise: number;
  sway: number;
  roll: number;
}

interface HideBreath {
  sound: 'freightJoshRun' | 'freightJoshSteady' | 'freightJoshRelief';
  gain: number;
  rate: number;
  offset?: number;
  duration?: number;
}

declare module '../../core/events.ts' {
  interface EventMap {
    'wing:take_cover': Record<string, never>;
    'wing:covered': Record<string, never>;
    'wing:hide_view': HideView | null;
    'wing:hide_breath': HideBreath;
    'wing:clear': Record<string, never>;
    'wing:hide_reset': Record<string, never>;
  }
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// The duct bang gives Josh a second to crouch before the creature starts its move.
const LEAD_IN = 1;
const IN_DUCT = 22.18;
const RELIEF = IN_DUCT + 0.62;
const END = RELIEF + 3.25;
export const HIDE_DURATION = LEAD_IN + END;

// Enter head first. Both feet stay inside the duct until the claws let go.
const duct = v(96.36, 3.83, 75.43);
const hook = { limb: 'arm.R', at: v(95.45, 3.06, 76.05), blend: 0.29 } satisfies MoveContact;
const grip: MoveContact = { limb: 'arm.L', at: v(96.24, 3.04, 76.75), blend: 0.31 };
const reach: MoveContact = { limb: 'arm.L', at: v(96.37, 1.71, 77.07), blend: 0.32 };
const heels: MoveContact[] = [
  { limb: 'leg.R', at: v(95.87, 3.62, 75.89), blend: 0 },
  { limb: 'leg.L', at: v(96.33, 3.53, 76.1), blend: 0 },
];
const landing: MoveContact[] = [
  { limb: 'arm.R', at: v(95.13, 0.49, 77.22), blend: 0.28 },
  { limb: 'arm.L', at: v(96.46, 0.4, 76.85), blend: 0.32 },
  { limb: 'leg.R', at: v(95.58, 0, 76.12), blend: 0.37 },
  { limb: 'leg.L', at: v(96.24, 0, 76.04), blend: 0.34 },
];

// Stop the walking gait from aiming a foot past BS-03 into the return path.
const radioR = { limb: 'leg.R', at: v(99.59, 0, 77.54), blend: 0.35 } satisfies MoveContact;
const radioL = { limb: 'leg.L', at: v(99.84, 0, 76.99), blend: 0.36 } satisfies MoveContact;
const pivotR = { limb: 'leg.R', at: v(99.36, 0, 77.33), blend: 0.33 } satisfies MoveContact;
const pivotL = { limb: 'leg.L', at: v(99.55, 0, 77.95), blend: 0.49 } satisfies MoveContact;
const tankR = { limb: 'leg.R', at: v(97.36, 0, 78.33), blend: 0.37 } satisfies MoveContact;
const rake = { limb: 'arm.R', at: v(96.12, 1.06, 77.48), blend: 1.18 } satisfies MoveContact;

// World-space holds on the north and west lips of W3's hatch. Reuse each
// contact across marks so the claw stays planted while the shoulders rise.
const plantL: MoveContact = { limb: 'leg.L', at: v(95.73, 0, 76.76), blend: 0.32 };
const plantR: MoveContact = { limb: 'leg.R', at: v(96.28, 0, 76.99), blend: 0.22 };
const claw = { limb: 'arm.R', at: v(96.54, 3.04, 75.66), blend: 0.38 } satisfies MoveContact;
const brace: MoveContact = { limb: 'arm.L', at: v(95.43, 3.04, 76.22), blend: 0.25 };
const tuck: MoveContact = { limb: 'leg.L', at: v(95.73, 1.03, 76.48), blend: 0.34 };
const trail: MoveContact = { limb: 'leg.R', at: v(96.29, 0.48, 76.98), blend: 0.28 };
const knee: MoveContact = { limb: 'leg.L', at: v(95.66, 2.28, 76.04), blend: 0.39 };
const kick: MoveContact = { limb: 'leg.R', at: v(96.21, 1.57, 76.62), blend: 0.41 };
const inside: MoveContact = { limb: 'leg.L', at: v(95.8, 3.31, 76.05), blend: 0.32 };
const lastFoot: MoveContact = { limb: 'leg.R', at: v(96.18, 3.39, 76.25), blend: 0.46 };

// Reuse the same contacts between marks so the limbs take the body's weight.
const path: MoveMark[] = [
  { t: 0, pos: duct, yaw: -0.52, contacts: heels },
  { t: 1.27, pos: duct, contacts: [...heels, hook] },
  { t: 1.49, pos: [96.33, 3.43, 75.5], contacts: [...heels, hook, grip] },
  { t: 1.83, pos: [96.31, 2.78, 75.62] },
  // Settle onto the rim, hang for a second, then release the short arm first.
  { t: 2.08, pos: [96.29, 2.26, 75.72] },
  { t: 2.37, pos: [96.29, 2.35, 75.7] },
  { t: 3.08, pos: [96.27, 2.3, 75.73], yaw: -0.46, contacts: [...heels, hook, reach] },
  { t: 3.16, pos: [96.25, 2.23, 75.78], contacts: [
    { limb: 'arm.R', at: v(95.13, 1.58, 77.16), blend: 0.25 },
    reach,
    { limb: 'leg.R', at: v(95.76, 2.51, 75.92), blend: 0.24 },
    { limb: 'leg.L', at: v(96.34, 2.33, 76.06), blend: 0.24 },
  ] },
  { t: 3.4, pos: [96.09, 1.58, 76.02], yaw: -0.24, contacts: landing },
  { t: 3.61, pos: [95.93, 0.62, 76.32], yaw: -0.08 },
  { t: 3.76, pos: [95.81, -0.16, 76.41] },
  { t: 3.95, pos: [95.81, -0.1, 76.41] },
  { t: 4.28, pos: [95.81, -0.1, 76.41], yaw: 0.08, contacts: [] },
  { t: 5.02, pos: [96.53, 0, 76.67], yaw: 1.32 },
  { t: 6.38, pos: [98.94, 0, 77.11], yaw: 1.5, contacts: [radioR] },
  { t: 6.82, pos: [99.48, 0, 77.21], yaw: 1.55, contacts: [radioR, radioL] },
  { t: 7.5, pos: [99.7, 0, 77.26], contacts: [radioR, radioL,
    { limb: 'arm.R', at: v(100.83, 1.02, 77.3), blend: 0.75 }] },
  // Withdraw the claw, open the stance, then step around the planted right foot.
  { t: 9.7, pos: [99.7, 0, 77.26], contacts: [radioR, radioL] },
  { t: 9.96, pos: [99.67, 0, 77.29], yaw: 1.28, contacts: [pivotR, radioL] },
  { t: 10.33, pos: [99.6, 0, 77.39], yaw: 0.31, contacts: [pivotR, pivotL] },
  { t: 11, pos: [99.48, 0, 77.6], yaw: -1.07, contacts: [] },
  { t: 13.9, pos: [97.36, 0, 78.63], yaw: -1.38, contacts: [tankR] },
  { t: 14.6, pos: [97.27, 0, 78.63], contacts: [tankR,
    { limb: 'arm.R', at: v(96.12, 1.41, 77.48), blend: 0.72 }] },
  { t: 15.32, pos: [97.27, 0, 78.63], contacts: [tankR, rake] },
  { t: 17.35, pos: [97.27, 0, 78.63], contacts: [] },
  { t: 18.4, pos: [97.36, 0, 78.09], yaw: -2.9 },
  // Pin the last two steps before the gait looks ahead up the vertical path.
  { t: 19.19, pos: [96.64, 0, 77.36], yaw: -2.67, contacts: [plantL] },
  { t: 19.55, pos: [96.18, 0, 77.04], contacts: [plantL, plantR] },
  { t: 19.78, pos: [96, 0, 76.88], yaw: -2.95 },
  // Coil, extend against the floor, spring just far enough to hook the rim.
  { t: 20.23, pos: [96, 0, 76.88], yaw: -Math.PI, sequence: 'haul', contacts: [plantL, plantR, claw] },
  { t: 20.43, pos: [96, 0, 76.88], contacts: [claw, brace, tuck, plantR] },
  { t: 20.51, pos: [96, 0.21, 76.78], contacts: [claw, brace, tuck, trail] },
  { t: 20.7, pos: [96, 0.49, 76.54] },
  // Catch the weight, pull up hand over hand and scissor the legs through.
  { t: 20.82, pos: [96, 0.42, 76.45] },
  { t: 20.96, pos: [96, 0.64, 76.42], contacts: [claw, brace, knee, trail] },
  { t: 21.13, pos: [96, 1.11, 76.4], contacts: [claw, brace, knee, kick] },
  { t: 21.35, pos: [96, 1.72, 76.37], contacts: [brace, knee, kick,
    { limb: 'arm.R', at: v(96.23, 3.97, 75.77), blend: 0.22 }] },
  { t: 21.52, pos: [96, 2.01, 76.34], contacts: [inside, kick] },
  { t: 21.66, pos: [96, 2.32, 76.31], contacts: [inside, lastFoot] },
  { t: 21.96, pos: [96, 3.01, 76.2] },
  { t: IN_DUCT, pos: [96, 3.45, 76.13] },
];

// Josh stays at the west end. From this corner he can see the radio down
// the north aisle without crossing the room. His gaze can lag behind a sound
// or follow movement while his feet stay put.
type Track = readonly (readonly [number, number, number, number])[];
const eyes: Track = [
  [0, 93.05, 1.04, 79.32],
  [2.2, 92.93, 1.01, 77.5],
  [4.85, 92.93, 1.01, 77.5],
  [6.35, 93.02, 0.98, 77.66],
  [8.9, 93.09, 1.03, 77.55],
  [9.63, 93.09, 1.03, 77.55],
  // One step back into cover, then an uncertain lean around the edge.
  [10.83, 93.07, 0.77, 78.22],
  [11.92, 93.07, 0.77, 78.22],
  [14.55, 92.86, 0.79, 77.64],
  [16.38, 92.86, 0.79, 77.64],
  [18.12, 92.86, 0.78, 77.84],
  [18.65, 92.86, 0.78, 77.84],
  [21.28, 92.8, 0.95, 77.4],
  [RELIEF, 92.8, 0.95, 77.4],
  [RELIEF + 0.8, 92.8, 0.89, 77.4],
  [END, 92.8, 1.7, 77.4],
];

const gaze: Track = [
  [-LEAD_IN, 96, 1.95, 77.6],
  [1.64, 96, 2.68, 76.26],
  // Watch the opening. Let the drop happen before looking down.
  [3.41, 96, 2.15, 76.46],
  [4.74, 96, 1.12, 76.8],
  [6.42, 97.8, 1.56, 76.97],
  [8.87, 100.16, 1.42, 77.24],
  [10.22, 100.16, 1.42, 77.24],
  [11.89, 96.4, 1.26, 77.72],
  [14.95, 96.12, 1.42, 77.48],
  [16.95, 96.12, 1.15, 77.48],
  [18.65, 96.12, 1.15, 77.48],
  [20.49, 96, 1.58, 76.56],
  [22.78, 96, 2.98, 76.2],
  // Keep watching the grate through the sigh. Leave the next turn to Josh.
  [23.96, 96, 2.98, 76.2],
  [END, 96, 2.32, 76.2],
];

function sample(track: Track, t: number): THREE.Vector3 {
  let i = 1;
  while (i < track.length - 1 && t > track[i]![0]) i++;
  const a = track[i - 1]!, b = track[i]!;
  const f = THREE.MathUtils.smoothstep(t, a[0], b[0]);
  const at = (k: 1 | 2 | 3) => THREE.MathUtils.lerp(a[k], b[k], f);
  return v(at(1), at(2), at(3));
}

// Signed weight of each foot plant. No boot sounds or stepping bob on a lean.
const steps: [number, number][] = [
  [0.56, -0.49], [1.06, 0.62], [1.48, -0.51], [1.96, 0.38],
  [10.38, 0.83], [10.81, -0.41], [12.98, 0.34],
];

// Use Josh's own close-mic reactions. Isolate the intake between his two
// pants and leave the scrape and sniff completely clear until he lets go.
const breaths: [number, HideBreath][] = [
  [9.83, { sound: 'freightJoshRun', gain: 0.65, rate: 1.02 }],
  [11.56, { sound: 'freightJoshSteady', gain: 0.5, rate: 0.94, offset: 0.48 }],
  [13.69, { sound: 'freightJoshRun', gain: 0.52, rate: 0.91, offset: 0.54, duration: 0.5 }],
  [RELIEF, { sound: 'freightJoshRelief', gain: 0.53, rate: 0.97 }],
];

function pulse(t: number, peak: number, width: number): number {
  return 1 - THREE.MathUtils.smoothstep(Math.abs(t - peak), 0, width);
}

export function hideView(elapsed: number): HideView {
  const t = elapsed - LEAD_IN;
  // The eye dips just after contact, then rebounds as weight crosses to
  // the other foot. Keep this separate from the body path and aim target.
  let rise = 0, lean = 0;
  for (const [time, weight] of steps) {
    const dt = t - time;
    if (dt < -0.2 || dt > 0.36) continue;
    rise += Math.abs(weight) * (0.009 * pulse(dt, 0.17, 0.14) - 0.019 * pulse(dt, 0.03, 0.115));
    lean += weight * pulse(dt, 0.07, 0.26);
  }
  // A quick intake lifts the eye slightly. Stay braced until the exhale.
  rise += 0.012 * pulse(t, 10.61, 0.36) + 0.01 * pulse(t, 11.94, 0.48)
    + 0.014 * (THREE.MathUtils.smoothstep(t, 13.69, 14.18) - THREE.MathUtils.smoothstep(t, RELIEF, RELIEF + 0.85))
    + 0.012 * pulse(t, RELIEF + 1.23, 0.38);
  return {
    at: sample(eyes, t), look: sample(gaze, t), entry: THREE.MathUtils.smoothstep(elapsed, 0, LEAD_IN),
    rise, sway: lean * 0.016, roll: lean * 0.004,
  };
}

const sounds: [number, SoundName, THREE.Vector3, number, number?][] = [
  [1.05, 'ventCoverBurst', v(96, 3, 76.2), 1.3],
  [1.56, 'stalkerScrapeMetal', hook.at, 0.62],
  [3.15, 'ductScrape', v(96, 3, 76.2), 0.74],
  [3.69, 'stalkerHandSlamConcrete', v(95.3, 0, 77.2), 1.2],
  [3.77, 'stalkerStepBoundConcrete', v(96, 0, 76.1), 0.88],
  [4.04, 'stalkerSnarl', v(96, 0.9, 77), 0.6],
  [6.73, 'stalkerStepProwlConcrete', radioR.at, 0.65],
  [7.18, 'stalkerStepProwlConcrete', radioL.at, 0.55],
  [7.9, 'intercomStatic', v(101, 1, 77.16), 0.65],
  [9, 'stalkerSniff', v(100, 1, 77.16), 0.9],
  [10.29, 'stalkerStepProwlConcrete', pivotR.at, 0.47],
  [10.82, 'stalkerStepProwlConcrete', pivotL.at, 0.65],
  [14.27, 'stalkerStepProwlConcrete', tankR.at, 0.55],
  [15.32, 'stalkerScrapeMetal', rake.at, 0.68],
  [16.2, 'stalkerSniff', v(96.93, 2.05, 78.93), 0.85],
  [17.7, 'ductBang', v(95, 3, 74), 1],
  [20.43, 'stalkerStepBoundConcrete', v(96, 0, 76.88), 1.05],
  [20.71, 'stalkerHandSlamMetal', claw.at, 0.94],
  // Both scrape takes run past the climb. Let the metal settle before the sigh.
  [21.2, 'ductScrape', v(96, 3, 76.2), 0.86, IN_DUCT - 21.2],
  [21.93, 'ductBang', v(96, 3.4, 75.6), 0.64, 0.56],
];

export function createSynthesisHide(load = async (base: string) => (await import('../../render/fx/stalker.ts')).loadStalker(base)): SetPiece {
  return {
    id: 'synthesisHide',
    attach(level) {
      const room = level.roomGroup('W3');
      const cover = level.anchor?.('wing_tank_cover')?.pos;
      if (!room || !cover || level.id !== 'research_wing') return null;
      const events = level.events;
      const lamp = new THREE.PointLight(0x65eaff, 3.5, 8, 2);
      lamp.position.set(95.56, 2.13, 78.97);
      // Keep both lights attached for a stable shader count, including outside W3.
      const accent = new THREE.PointLight(0xffac58, 0, 3.8, 2);
      (level.stageGroup?.() ?? room).add(lamp, accent);
      let epoch = 0;
      let model: Stalker | null = null;
      let armed = false, ready = false, running = false;
      let t = 0, startup = 0;
      const sound = (sound: SoundName, at: P3, gain: number, duration?: number) =>
        events.emit('freight:sound', {
          sound, at, gain, refDistance: 3, reverb: 0.32, occlude: false,
          ...(duration !== undefined ? { duration } : {}),
        });

      function reset(): void {
        epoch++;
        if (running) events.emit('wing:hide_view', null);
        if (armed || running) level.setAmbient?.('W3', null);
        armed = ready = running = false;
        t = startup = 0;
        lamp.intensity = 3.5;
        lamp.position.set(95.56, 2.13, 78.97);
        accent.intensity = 0;
        model?.dispose();
        model = null;
      }

      const arm = (): void => {
        reset();
        armed = true;
        const ticket = epoch;
        level.setAmbient?.('W3', 'dark');
        lamp.intensity = 10;
        lamp.position.z = 77.94;
        void load(level.baseUrl ?? import.meta.env?.BASE_URL ?? '/').catch(() => null).then((actor) => {
          if (epoch !== ticket || running) { actor?.dispose(); return; }
          ready = true;
          if (!actor) return;
          model = actor;
          actor.root.visible = false;
          actor.gait.placeAt(duct, -0.52);
          actor.gait.move(path, { hold: true });
          actor.rig.setPose('crouched_coil', 0);
          actor.driver = {
            update() {},
            late() {
              // Unfold from the hips before the rig solves the world-space grips.
              if (t >= 4.55) return;
              actor.root.rotation.x = 1.1 * (1 - THREE.MathUtils.smoothstep(t, 3.12, 3.74));
              // Lower the short-arm shoulder as the long claw takes the first impact.
              actor.root.rotation.z = -0.2 * (THREE.MathUtils.smoothstep(t, 3.44, 3.76)
                - THREE.MathUtils.smoothstep(t, 4.28, 4.55));
              actor.root.updateMatrixWorld(true);
            },
          };
          actor.onFootfall = (_side, _kind, at) => {
            if (t > 4.28 && t < 20.55) sound('stalkerStepProwlConcrete', at, 0.65);
          };
          room.add(actor.root);
        });
      };

      const offs = [
        events.on('wing:take_cover', arm),
        events.on('wing:hide_reset', reset),
        events.on('game:restarted', reset),
      ];
      return {
        update(dt, feet) {
          if (dt <= 0) return;
          if (armed) {
            startup += dt;
            if (!feet || (!ready && startup < 5) || Math.abs(feet.x - cover.x) > 0.88 ||
                feet.z < cover.z - 0.34 || feet.z > cover.z + 0.84) return;
            armed = false;
            running = true;
            t = -LEAD_IN;
            events.emit('wing:covered', {});
          }
          if (!running) return;
          const prev = t;
          t += dt;
          // Carry the tank's reflected light along the wet counter for the radio close-up.
          const spill = THREE.MathUtils.smoothstep(t, 4, 7) - THREE.MathUtils.smoothstep(t, 10, 13);
          const entry = 1 - THREE.MathUtils.smoothstep(t, 4.28, 6);
          lamp.position.set(95.56 + 1.82 * spill, 2.13, 78.97 - 1.03 * entry);
          // Pick up the alarm light at the hatch on both passes.
          if (t < 4.9 || t >= 17) {
            accent.position.set(95.19, t < 4.9 ? 2.42 : 2.86, 75.72);
            accent.color.setHex(0xff6334);
            accent.intensity = 2.5 * (t < 4.9
              ? THREE.MathUtils.smoothstep(t, 1, 1.4) - THREE.MathUtils.smoothstep(t, 3.95, 4.9)
              : THREE.MathUtils.smoothstep(t, 17, 19.9));
          } else if (t >= 12.5) {
            // Catch the reaching fingers in the tank's glow around the blind corner.
            accent.color.setHex(0x87edff);
            accent.position.set(95.49, 1.72, 77.14);
            accent.intensity = 1.45 * (THREE.MathUtils.smoothstep(t, 12.5, 14.6) - THREE.MathUtils.smoothstep(t, 16.6, 17));
          } else {
            accent.color.setHex(0xffac58);
            accent.position.set(100.53, 1.37, 77.05);
            accent.intensity = 2.1 * (THREE.MathUtils.smoothstep(t, 4.9, 6) - THREE.MathUtils.smoothstep(t, 11, 12.5));
          }
          events.emit('wing:hide_view', hideView(t + LEAD_IN));
          for (const [time, cue] of breaths) {
            if (prev < time && t >= time) events.emit('wing:hide_breath', cue);
          }
          for (const [time, weight] of steps) {
            if (prev < time && t >= time) events.emit('freight:sound', {
              sound: 'footConcrete', gain: 0.095 * Math.abs(weight), reverb: 0.08, rate: weight < 0 ? 0.97 : 1.03,
            });
          }
          for (const [time, name, at, gain, duration] of sounds) {
            if (prev < time && t >= time) sound(name, at, gain, duration);
          }
          if (model && t > 0) {
            const actor = model;
            actor.root.visible = t >= 1.28 && t < IN_DUCT;
            const pose = (time: number, name: string, blend: number) => {
              if (prev < time && t >= time) actor.rig.setPose(name, blend);
            };
            pose(4.28, 'standing_prowl', 0.74);
            pose(6.7, 'sniff_low_r', 0.9);
            pose(9.6, 'standing_prowl', 0.8);
            pose(14, 'listen_cock_l', 1.1);
            pose(17.65, 'standing_prowl', 0.35);
            pose(19.83, 'crouched_coil', 0.38);
            actor.update(Math.min(dt, t));
          }
          if (t >= END) {
            reset();
            events.emit('wing:clear', {});
          }
        },
        reset,
        dispose() {
          for (const off of offs) off();
          reset();
          lamp.removeFromParent();
          lamp.dispose();
          accent.removeFromParent();
          accent.dispose();
        },
      };
    },
  };
}

export const synthesisHide = createSynthesisHide();
