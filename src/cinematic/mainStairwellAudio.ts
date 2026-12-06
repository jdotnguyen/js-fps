import type { MainStairwellClips } from './mainStairwellAssets.ts';
import type { MainStairwellSchedule } from './mainStairwellTimeline.ts';
import { SceneAudioGraph, type SceneAudioOutput, type SceneSound } from './sceneAudio.ts';

/**
 * Main Stairwell sound graph (openspec ep03-opening-and-cold-open D4, main-stairwell-scene spec):
 * - Live stairwell bus (dry + metallic stairwell reverb) for Giles & Okafor on stage.
 * - Handheld radio bus (350-3000 Hz bandpass + soft-clip) for Jay & Heins, with static crackle fading in as Heins drops out.
 * - Station PA bus (hallway band-limit + stairwell echo) for `stairwell_pa_01` preceded by the PA chime.
 * - Continuous stairwell/deep-sea ambience bed, occasional groans & drips, deep rumble, motion-alert chirp, Stalker dread
 *   stinger, two heavy pressure-door impacts, muffled Stalker roar through steel, and subtle red-beacon alarm tail.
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
  const musicBus = g.bus(output.volumes.music);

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

  // Station PA bus (slightly brighter, wider reverb tail for overhead speaker)
  const paHp = g.keep(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 340, Q: 0.7 }));
  const paLp = g.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 4200, Q: 0.7 }));
  const paGain = g.keep(new GainNode(ctx, { gain: 0.9 }));
  paHp.connect(paLp).connect(paGain);
  paGain.connect(voiceBus);
  paGain.connect(stairwellIr);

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
    else if (cue.id === plan.paLine) src.connect(paHp);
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
    src.start(t0);
    src.stop(t0 + cutDt + BED_FADE_OUT + 0.05);
    return src;
  };
  const tailBed = scheduleBed(clips.ambience, 0.24);
  scheduleBed(clips.deep, 0.2);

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
    for (const [idx, at] of [7.8, 15.4, 25.1, 35.6].entries()) {
      oneShot(clips.drip[idx % clips.drip.length]!, at, 0.16);
    }
  }

  // Handheld radio static crackle as Heins degrades and drops off
  oneShot(clips.static, plan.radioDegradeFrom, 0.34, voiceBus);

  // Deep rumble under the grates (t = 30.8)
  if (from < plan.rumbleAt + plan.rumbleDuration + 0.4) {
    const rumbleSrc = g.source(clips.rumble, false);
    const rumbleLp = g.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 240, Q: 0.7 }));
    const rumbleGain = g.keep(new GainNode(ctx, { gain: 0.55 }));
    rumbleSrc.connect(rumbleLp).connect(rumbleGain).connect(sfxBus);
    if (startAt(rumbleSrc, clips.rumble, plan.rumbleAt)) {
      rumbleSrc.stop(t0 + Math.max(0.05, plan.rumbleAt + plan.rumbleDuration + 0.4 - from));
    }
  }

  // Sharp terminal motion-alert chirp (t = 41.1)
  oneShot(clips.chirp, plan.alertAt, 0.55);

  // Stalker dread musical stinger on the CCTV reveal (t = 41.6)
  oneShot(clips.stinger, plan.stingerAt, 0.52, musicBus);

  // Pressure-door slams + muffled Stalker roar through steel
  const muffledRoarLp = g.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 620, Q: 0.9 }));
  const muffledRoarGain = g.keep(new GainNode(ctx, { gain: 0.65 }));
  muffledRoarLp.connect(muffledRoarGain).connect(sfxBus);

  plan.impacts.forEach((hit, i) => {
    const slamBuf = clips.slam[i % clips.slam.length];
    if (slamBuf) oneShot(slamBuf, hit.at, 0.78 * hit.strength);
    oneShot(clips.heavySlam, hit.at + 0.02, 0.68 * hit.strength);
    if (hit.roar && clips.roar.length > 0) {
      oneShot(clips.roar[0]!, hit.at + 0.14, 0.72 * hit.strength, muffledRoarLp);
    }
  });

  // PA chime + low warning beacon tone from first impact through the black tail
  oneShot(clips.paChime, plan.paChimeAt, 0.48, voiceBus);
  const firstHit = plan.impacts[0]!.at;
  if (from < plan.end) {
    const beaconSrc = g.source(clips.beacon, true);
    const beaconEnv = g.keep(new GainNode(ctx, { gain: 0 }));
    const startDt = Math.max(0, firstHit - from);
    const cutDt = Math.max(startDt, plan.cut - from);
    const endDt = Math.max(cutDt + 0.05, plan.end - from);
    beaconEnv.gain.setValueAtTime(from > firstHit ? 0.14 : 0, t0 + startDt);
    if (from <= firstHit) beaconEnv.gain.linearRampToValueAtTime(0.14, t0 + startDt + 0.25);
    beaconEnv.gain.setValueAtTime(0.14, t0 + cutDt);
    beaconEnv.gain.linearRampToValueAtTime(0, t0 + Math.max(cutDt, endDt - 0.05));
    beaconSrc.connect(beaconEnv).connect(sfxBus);
    beaconSrc.start(t0 + startDt);
    beaconSrc.stop(t0 + endDt);
  }

  g.tail(tailBed);
  return g;
}
