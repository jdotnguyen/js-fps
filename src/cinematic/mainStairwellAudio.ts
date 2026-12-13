import type { MainStairwellClips } from './mainStairwellAssets.ts';
import type { MainStairwellSchedule } from './mainStairwellTimeline.ts';
import { SceneAudioGraph, type SceneAudioOutput, type SceneSound } from './sceneAudio.ts';

/**
 * Main Stairwell sound graph (openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec):
 * - Live stairwell bus (dry + metallic stairwell reverb) for Giles & Okafor on stage.
 * - Handheld radio bus (350-3000 Hz bandpass + soft-clip) for Jay & Heins, with static crackle fading in as Heins drops out.
 * - Hull ambience, water and the two local relay sounds.
 */

const BED_FADE_IN = 0.8;
const BED_FADE_OUT = 1.2;

export function startMainStairwellAudio(
  output: SceneAudioOutput,
  clips: MainStairwellClips,
  after: (ms: number, fn: () => void) => void,
  t0: number,
  plan: MainStairwellSchedule,
  from = 0,
): SceneSound {
  const g = new SceneAudioGraph(output, after);
  const { ctx } = g;

  const voiceBus = g.bus(output.volumes.voice);
  const sfxBus = g.bus(output.volumes.sfx);

  // Live stairwell reverb send for Giles & Okafor
  const stairwellDry = g.keep(new GainNode(ctx, { gain: 0.96 }));
  stairwellDry.connect(voiceBus);
  const stairwellWet = g.keep(new GainNode(ctx, { gain: 0.24 }));
  const stairwellIr = g.keep(new ConvolverNode(ctx, { buffer: g.room('metal_corridor', 'main-stairwell') }));
  stairwellIr.connect(stairwellWet).connect(voiceBus);
  const liveVoice = g.keep(new GainNode(ctx, { gain: 1 }));
  liveVoice.connect(stairwellDry);
  liveVoice.connect(stairwellIr);

  // Handheld radio filter bus for Jay & Heins
  const radioGain = g.keep(new GainNode(ctx, { gain: 0.82 }));
  radioGain.connect(voiceBus);
  const radioIn = g.phoneLine(radioGain);

  const startAt = (src: AudioBufferSourceNode, buffer: AudioBuffer, sceneTime: number): boolean => {
    const dt = sceneTime - from;
    if (dt >= 0) {
      src.start(t0 + dt);
      return true;
    }
    const offset = -dt;
    if (offset < buffer.duration - 0.05) {
      src.start(t0, offset);
      return true;
    }
    return false;
  };

  // Route every spoken line to its matching bus
  for (const cue of plan.lines) {
    const buffer = clips.lines.get(cue.id);
    if (!buffer) continue;
    const src = g.source(buffer, false);
    if (plan.radioLines.has(cue.id)) src.connect(radioIn);
    else src.connect(liveVoice);
    startAt(src, buffer, cue.at);
  }

  // Continuous stairwell hull hum + deep-sea bed (never silent before the cut)
  const scheduleBed = (buffer: AudioBuffer, level: number): AudioBufferSourceNode => {
    const src = g.source(buffer, true);
    const env = g.keep(new GainNode(ctx, { gain: 0 }));
    const cutDt = Math.max(0, plan.cut - from);
    const fadeInEnd = Math.max(0.05, Math.min(BED_FADE_IN, cutDt));
    env.gain.setValueAtTime(from > BED_FADE_IN ? level : 0, t0);
    if (from <= BED_FADE_IN) env.gain.linearRampToValueAtTime(level, t0 + fadeInEnd);
    env.gain.setValueAtTime(level, t0 + cutDt);
    env.gain.linearRampToValueAtTime(0, t0 + cutDt + BED_FADE_OUT);
    src.connect(env).connect(sfxBus);
    src.start(t0, from % buffer.duration);
    src.stop(t0 + cutDt + BED_FADE_OUT + 0.05);
    return src;
  };
  const tailBed = scheduleBed(clips.ambience, 0.24);
  scheduleBed(clips.deep, 0.2);
  scheduleBed(clips.lift, 0.075);

  // Subtle stairwell pressure groans and water drips
  const oneShot = (buffer: AudioBuffer, at: number, gain: number, dest: AudioNode = sfxBus): AudioBufferSourceNode | null => {
    const src = g.source(buffer, false);
    const vol = g.keep(new GainNode(ctx, { gain }));
    src.connect(vol).connect(dest);
    return startAt(src, buffer, at) ? src : null;
  };
  if (clips.groan.length > 0) {
    oneShot(clips.groan[0]!, 4.2, 0.22);
    oneShot(clips.groan[clips.groan.length - 1]!, 22.5, 0.24);
  }
  if (clips.drip.length > 0) {
    for (const [idx, at] of [7.8, 15.4, 25.1].entries()) {
      oneShot(clips.drip[idx % clips.drip.length]!, at, 0.16);
    }
  }

  // Handheld radio static crackle as Heins degrades and drops off
  if (from < plan.radioOffAt) {
    const off = t0 + plan.radioOffAt - from;
    const fade = t0 + Math.max(0, plan.radioDegradeFrom - from);
    radioGain.gain.setValueAtTime(0.82, fade);
    radioGain.gain.linearRampToValueAtTime(0, off);
    oneShot(clips.static, plan.radioDegradeFrom, 0.34, voiceBus)?.stop(off);
  } else radioGain.gain.value = 0;

  oneShot(clips.panel, plan.panelAt, 0.46);
  oneShot(clips.power, plan.powerAt, 0.54);
  g.tail(tailBed);
  return g;
}
