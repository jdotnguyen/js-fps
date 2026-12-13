import type { MainStairwellScene } from './mainStairwellData.ts';
import { lineCues, sampleShots, type SampleOptions, type SceneEnds, type ShotsSample } from './timeline.ts';

/**
 * Main Stairwell timeline (openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec): lays stairwell-specific
 * state over the shared `sampleShots` timeline. Pure maths — no Three.js, no Web Audio, deterministic at any `t`.
 */

export interface MainStairwellSample extends ShotsSample {
  stow: number;
  powered: boolean;
  rise: number;
  turn: number;
}

export interface MainStairwellSampleOptions extends SampleOptions {
  reducedFlashing: boolean;
}

export interface MainStairwellSchedule {
  lines: Array<{ id: string; at: number }>;
  radioLines: ReadonlySet<string>;
  radioDegradeFrom: number;
  radioOffAt: number;
  panelAt: number;
  powerAt: number;
  cut: number;
  end: number;
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
function ease(t: number, start: number, duration: number): number {
  const u = clamp01((t - start) / duration);
  return u * u * (3 - 2 * u);
}

export function mainStairwellEnds(scene: Pick<MainStairwellScene, 'cut' | 'blackSeconds'>): SceneEnds {
  return { cut: scene.cut, end: scene.cut + scene.blackSeconds };
}

export function mainStairwellSchedule(scene: MainStairwellScene): MainStairwellSchedule {
  return {
    lines: lineCues(scene),
    radioLines: new Set(scene.radio.lines),
    radioDegradeFrom: scene.radio.degradeFrom,
    radioOffAt: scene.radio.offAt,
    panelAt: scene.panelAt,
    powerAt: scene.powerAt,
    cut: scene.cut,
    end: scene.cut + scene.blackSeconds,
  };
}

export function sampleMainStairwell(scene: MainStairwellScene, t: number, options: MainStairwellSampleOptions): MainStairwellSample {
  const ends = mainStairwellEnds(scene);
  const base = sampleShots(scene, t, ends, options);
  return {
    ...base,
    stow: ease(t, scene.radio.offAt - 0.15, 0.95),
    powered: t >= scene.powerAt,
    rise: ease(t, scene.standAt, 0.94),
    turn: ease(t, scene.standAt + 1.05, 1.55),
  };
}
