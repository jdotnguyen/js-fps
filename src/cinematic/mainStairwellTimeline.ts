import type { MainStairwellScene } from './mainStairwellData.ts';
import { lineCues, sampleShots, type SampleOptions, type SceneEnds, type ShotsSample, type Vec3 } from './timeline.ts';

/**
 * Main Stairwell timeline (openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec): lays stairwell-specific
 * state over the shared `sampleShots` timeline. Pure maths — no Three.js, no Web Audio, deterministic at any `t`.
 */

export interface MainStairwellSample extends ShotsSample {
  /** True while Okafor still holds the handheld radio up before pocketing it. */
  holdingRadio: boolean;
  /** Radio static intensity 0..1 as Heins's call degrades into dropout. */
  radioStatic: number;
  /** Camera shake/jolt offset in metres (zero when reducedMotion is on). */
  shake: Vec3;
  /** True once the wall surveillance terminal fires its motion-alert chirp. */
  terminalAlert: boolean;
  /** Terminal bulkhead integrity percentage readout (`100` before first impact, `80` after). */
  integrity: number;
  /** Overhead red warning beacon intensity 0..1 (steady when reducedFlashing is on). */
  beacon: number;
  /** Lift shaft dim lamp intensity 0..1 (steady when reducedFlashing is on). */
  liftLamp: number;
  /** Pressure-door rattle offset along +X in metres right after an impact. */
  doorRattle: number;
  /** Dust intensity 0..1 during the rumble and door impacts. */
  dust: number;
  /** Live CCTV Stalker state in the off-stage corridor. */
  stalker: {
    active: boolean;
    /** 0..1 progress from `stalkerFeed.from` to `stalkerFeed.to`. */
    progress: number;
    position: Vec3;
  };
}

export interface MainStairwellSampleOptions extends SampleOptions {
  reducedFlashing: boolean;
}

export interface MainStairwellSchedule {
  lines: Array<{ id: string; at: number }>;
  radioLines: ReadonlySet<string>;
  paLine: string;
  radioDegradeFrom: number;
  radioOffAt: number;
  rumbleAt: number;
  rumbleDuration: number;
  alertAt: number;
  stingerAt: number;
  impacts: ReadonlyArray<{ at: number; strength: number; roar: boolean }>;
  paChimeAt: number;
  cut: number;
  end: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

export function mainStairwellEnds(scene: Pick<MainStairwellScene, 'cut' | 'blackSeconds'>): SceneEnds {
  return { cut: scene.cut, end: scene.cut + scene.blackSeconds };
}

export function mainStairwellSchedule(scene: MainStairwellScene): MainStairwellSchedule {
  return {
    lines: lineCues(scene),
    radioLines: new Set(scene.radio.lines),
    paLine: scene.pa.line,
    radioDegradeFrom: scene.radio.degradeFrom,
    radioOffAt: scene.radio.offAt,
    rumbleAt: scene.rumble.at,
    rumbleDuration: scene.rumble.duration,
    alertAt: scene.terminal.alertAt,
    stingerAt: scene.stingerAt,
    impacts: scene.impacts,
    paChimeAt: scene.pa.chimeAt,
    cut: scene.cut,
    end: scene.cut + scene.blackSeconds,
  };
}

function impactEnvelope(t: number, at: number, duration: number): number {
  const dt = t - at;
  if (dt < 0 || dt > duration) return 0;
  return Math.exp(-dt * (5.5 / duration)) * (1 - dt / duration);
}

export function sampleMainStairwell(scene: MainStairwellScene, t: number, options: MainStairwellSampleOptions): MainStairwellSample {
  const ends = mainStairwellEnds(scene);
  const base = sampleShots(scene, t, ends, options);

  const holdingRadio = t < scene.radio.offAt;
  const radioStatic =
    t < scene.radio.degradeFrom || t >= scene.radio.offAt
      ? 0
      : clamp01((t - scene.radio.degradeFrom) / Math.max(0.05, scene.radio.offAt - scene.radio.degradeFrom));

  // Rumble envelope (smooth swell and fall).
  let rumbleEnv = 0;
  if (t >= scene.rumble.at && t <= scene.rumble.at + scene.rumble.duration) {
    const u = (t - scene.rumble.at) / scene.rumble.duration;
    rumbleEnv = Math.sin(u * Math.PI);
  }

  // Impact envelopes (sharp camera jolt + door rattle + dust burst).
  let jolt = 0;
  let rattle = 0;
  let impactDust = 0;
  for (const hit of scene.impacts) {
    const e = impactEnvelope(t, hit.at, 0.55) * hit.strength;
    jolt += e;
    rattle += impactEnvelope(t, hit.at, 0.4) * hit.strength;
    impactDust = Math.max(impactDust, impactEnvelope(t, hit.at, 2.2) * hit.strength);
  }

  let shake: Vec3 = [0, 0, 0];
  if (!options.reducedMotion && base.view) {
    const amp = rumbleEnv * scene.rumble.amplitude + jolt * 0.045;
    if (amp > 1e-5) {
      shake = [
        Math.sin(t * 47.3) * amp,
        Math.cos(t * 61.1) * amp * 0.85,
        Math.sin(t * 38.7 + 1.3) * amp * 0.6,
      ];
    }
  }

  const terminalAlert = t >= scene.terminal.alertAt;
  const integrity = t >= scene.terminal.integrityDropAt ? scene.terminal.integrityAfter : 100;
  const firstImpactAt = scene.impacts[0]!.at;
  const beaconOn = t >= firstImpactAt;
  const beacon = !beaconOn
    ? 0
    : options.reducedFlashing
      ? 0.85
      : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((t - firstImpactAt) * 7.5));

  const liftLamp = options.reducedFlashing
    ? 0.65
    : 0.55 + 0.2 * Math.sin(t * 4.3) + (Math.sin(t * 29.1) > 0.92 ? -0.35 : 0);

  const doorRattle = rattle > 1e-4 ? Math.sin(t * 85) * rattle * 0.018 : 0;
  const dust = clamp01(Math.max(rumbleEnv * 0.65, impactDust));

  const feed = scene.stalkerFeed;
  const feedActive = t >= feed.start && t <= feed.end + 0.4;
  const progress = clamp01((t - feed.start) / Math.max(0.05, feed.end - feed.start));
  const position: Vec3 = [
    lerp(feed.from[0], feed.to[0], progress),
    lerp(feed.from[1], feed.to[1], progress),
    lerp(feed.from[2], feed.to[2], progress),
  ];

  // Apply shake directly onto sampled camera when present so the stage renders it seamlessly.
  const view =
    base.view && (shake[0] !== 0 || shake[1] !== 0 || shake[2] !== 0)
      ? {
          ...base.view,
          camera: {
            ...base.view.camera,
            position: [
              base.view.camera.position[0] + shake[0],
              base.view.camera.position[1] + shake[1],
              base.view.camera.position[2] + shake[2],
            ] as Vec3,
            target: [
              base.view.camera.target[0] + shake[0] * 0.6,
              base.view.camera.target[1] + shake[1] * 0.6,
              base.view.camera.target[2] + shake[2] * 0.6,
            ] as Vec3,
          },
        }
      : base.view;

  return {
    ...base,
    view,
    holdingRadio,
    radioStatic,
    shake,
    terminalAlert,
    integrity,
    beacon,
    liftLamp,
    doorRattle,
    dust,
    stalker: { active: feedActive, progress, position },
  };
}
