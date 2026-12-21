import * as THREE from 'three';
import type { LoopHandle, VoiceOptions } from '../../../audio/engine.ts';
import type { SampleName } from '../../../audio/sounds.ts';
import { Rng } from '../../../core/rng.ts';
import type { SessionServices } from '../../episodeSession.ts';

const records = ['roadSunday', 'roadAtlantic', 'roadHarbour'] as const;
const effects = [
  'officePrinter', 'pressurePing', 'examinePress', 'examineLatch', 'examineHinge', 'examineTake',
  'examineSlide', 'examineClunk', 'examineTick', 'propThud', 'propMetal', 'propGlass', 'tableClink',
  'paperRustle', 'relayClick', 'medBeep', 'monitorBeep', 'hydroDrip',
  'misterSpray', 'trainPullout', 'roadReeds',
] as const;
const ambience = [
  'consoleHum', 'cultureBubble', 'murmurA', 'murmurB', 'murmurC',
  'roadWindowRain', 'roadDrizzle', 'roadQuay', 'roadCarPass',
] as const;
const tv = ['murmurA', 'murmurB', 'murmurC'] as const;
const pos = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const door = pos(0, 1.2, 6);
const street = pos(5, -11, 37);
const board = pos(-9.7, 1.73, 0);
const cabinet = pos(-5.77, .9, -1.5);
const set = pos(-4.65, 1.36, -1.61);
const aquarium = pos(-3.18, 1.24, -1.5);
const bench = pos(.94, .9, -1.36);
const washer = pos(5.29, .79, .38);
const upstairs = pos(-4, 4, 4);
const glass = pos(-6, 1.6, -2);
const nextDoor = pos(2, -6, 21);
const ferry = pos(-3, 1, -42);

/** Original records, positional layers from the game's recorded banks and one-shots.
 * The shared audio engine owns pause, the volume groups, occlusion and room sends. */
export function roadAudio(s: SessionServices) {
  const { audio } = s;
  const rng = new Rng('harbour');
  const voices = new Map<string, { clip: SampleName; gain: number; handle: LoopHandle }>();
  const playing: { handle: LoopHandle; until: number; chime: boolean }[] = [];
  let vessel = 14, passing = 8, neighbour = 7;
  let requested = -1;
  let elapsed = 0;
  let disposed = false;
  s.audioStreamer?.promote([...effects, ...ambience]);

  function loop(id: string, clip: SampleName | undefined, gain: number, opts: VoiceOptions) {
    const prev = voices.get(id);
    if (prev && (prev.clip !== clip || gain <= 0)) {
      prev.handle.stop(.18);
      voices.delete(id);
    }
    if (!clip || gain <= 0 || !audio.hasSample(clip)) return;
    const current = voices.get(id);
    if (current) {
      if (current.gain !== gain) {
        current.gain = gain;
        current.handle.setGain(gain, .17);
      }
      return;
    }
    const handle = audio.loop(clip, { bus: 'ambience', ...opts, gain: 0 });
    handle.setGain(gain, .12);
    voices.set(id, { clip, gain, handle });
  }

  function one(clip: SampleName, gain: number, opts: VoiceOptions = {}, chime = false) {
    if (!audio.hasSample(clip) || disposed) return;
    const handle = audio.play(clip, { bus: 'sfx', gain, reverb: .14, ...opts });
    playing.push({ handle, until: elapsed + (opts.delay ?? 0) + (opts.duration ?? 8) / (opts.rate ?? 1), chime });
  }

  function sound(name: string) {
    if (disposed || s.game.mode !== 'playing') return;
    switch (name) {
      case 'bell':
        for (const delay of [0, .38]) one('pressurePing', .54, {
          position: door, rate: delay ? .96 : 1.25, delay, duration: .84, refDistance: 5, occlude: false,
        });
        break;
      case 'door':
        one('examineLatch', .68, { rate: .72 });
        one('examineHinge', .4, { rate: .7, delay: .09 });
        break;
      case 'keys':
        for (let i = 0; i < 3; i++) one('propMetal', .24, { rate: 1.52 + .16 * i, delay: .08 * i, duration: .29 });
        break;
      case 'car':
        one('propThud', .61, { position: street, rate: .7, refDistance: 3 });
        one('trainPullout', .23, { position: street, delay: .18, rate: 1.46, duration: 5, cutoff: 730, refDistance: 4 });
        break;
      case 'horn':
        for (const delay of [0, .23]) one('roadReeds', .29, { position: street, refDistance: 5, delay, duration: .14 });
        break;
      case 'timer': one('medBeep', .34, { rate: 1.3, duration: .18 }); break;
      case 'shutter':
        one('relayClick', .55, { duration: .22 });
        one('examinePress', .5, { delay: .072, rate: 1.25 });
        break;
      case 'washer':
        for (const [i, interval] of [0, 4, 7, 12, 7, 9, 12, 16, 12].entries()) {
          one('monitorBeep', .33, { position: washer, refDistance: 6, delay: i * .19,
            rate: .64 * 2 ** (interval / 12), duration: i === 8 ? .52 : .14 }, true);
        }
        break;
      case 'quietWasher':
        for (const voice of playing) if (voice.chime) voice.handle.stop();
        break;
      case 'click': one('examineTick', .44); break;
      case 'plate': one('tableClink', .7); break;
      case 'pack': one('paperRustle', .44, { rate: .85 }); break;
      case 'feed':
        one('relayClick', .49, { position: aquarium });
        for (const delay of [.19, .3, .38]) one('hydroDrip', .24, { position: aquarium, delay, rate: rng.range(1.34, 1.9) });
        break;
      case 'print': one('officePrinter', .54, { position: bench }); break;
      case 'launchJosh': case 'launchNick':
        one('examineSlide', .26, { duration: .29, delay: name === 'launchNick' ? .35 : 0, rate: 1.8 });
        break;
      case 'cork':
        one('propThud', .68, { position: board, rate: 1.62, refDistance: 2.3, duration: .4 });
        break;
      case 'wine':
        one('examineClunk', .78, { rate: 1.4 });
        one('misterSpray', .19, { delay: .09, duration: 1.36 });
        one('propGlass', .25, { delay: .81 });
        break;
      case 'plaster': one('examineClunk', .73, { position: board, refDistance: 2.3, duration: .32 }); break;
      case 'wire': one('propMetal', .52, { position: board, refDistance: 2.3, rate: 1.27 }); break;
      case 'clear':
        for (const delay of [0, .1, .2]) one('examineTake', .22, { position: board, refDistance: 2.3, delay, rate: 1.75, duration: .25 });
        break;
    }
  }

  function update(dt: number, speaking: boolean) {
    if (disposed || dt <= 0 || s.game.mode !== 'playing') return;
    elapsed += dt;
    for (let i = playing.length - 1; i >= 0; i--) if (playing[i]!.until < elapsed) playing.splice(i, 1);
    const f = s.game.flags;
    const room = s.level.currentRoomId();
    const home = room === 'JE_FLAT';
    const outside = room === 'JE_STREET';
    const open = !!f.road_balcony || s.player.body.z < -2;
    const track = Number(f.road_stereo ?? 0);
    const record = records[track - 1];
    if (requested !== track) {
      requested = track;
      if (record) s.audioStreamer?.promote([record]);
    }
    loop('record', record, home ? speaking ? .46 : 1.16 : 0,
      { bus: 'music', offset: 0, position: cabinet, refDistance: 3.6, reverb: .18 });
    const channel = Number(f.road_tv ?? 0);
    const volume = typeof f.road_tv_volume === 'number' ? f.road_tv_volume : 1;
    loop('tv', tv[channel - 1], home ? (speaking ? .032 : .12) * volume : 0,
      { position: set, refDistance: 2, handset: true });
    loop('fan', 'consoleHum', home ? .11 : 0, { position: bench });
    loop('tank', 'cultureBubble', home ? .22 : 0, { position: aquarium });
    // Glass is local to the flat. Let the quay through the balcony door, then leave
    // only light drizzle and open water under the goodbye on the pavement.
    const weather = speaking ? .68 : 1;
    loop('rain', 'roadWindowRain', home ? .33 * weather : 0,
      { position: glass, refDistance: 5, cutoff: 5900, reverb: .08 });
    loop('drizzle', 'roadDrizzle', (outside ? .22 : home && open ? .34 : 0) * weather, { reverb: 0 });
    loop('harbour', 'roadQuay', (outside ? .21 : home && open ? .15 : .028) * weather, { reverb: 0 });
    loop('neighbours', 'murmurB', room === 'JE_STAIR' ? .23 : 0, { position: nextDoor, refDistance: 5, cutoff: 1100 });

    if ((vessel -= dt) < 0) {
      vessel = rng.range(38, 66);
      one('roadReeds', outside ? .095 : .048, { bus: 'ambience', rate: .27,
        position: outside ? pos(-20, -10, 62) : ferry, refDistance: 25, cutoff: 750, reverb: .44 });
    }
    if ((passing -= dt) < 0) {
      passing = rng.range(16, 34);
      if (outside || home) one('roadCarPass', (outside ? .19 : open ? .12 : .072) * weather, {
        bus: 'ambience', rate: rng.range(.91, 1.06), position: outside ? pos(-5, -11, 39) : glass,
        refDistance: 5, cutoff: outside ? 9600 : open ? 4600 : 950, reverb: .05,
      });
    }
    if ((neighbour -= dt) < 0) {
      neighbour = rng.range(32, 64);
      if (home && !track && !speaking) {
        if (!audio.hasSample('roadHarbour')) s.audioStreamer?.promote(['roadHarbour']);
        else one('roadHarbour', .28, { bus: 'music', position: upstairs, refDistance: 3,
          duration: 7, offset: rng.range(0, 48), cutoff: 830 });
      }
    }
  }

  return {
    sound, update,
    dispose() {
      disposed = true;
      for (const voice of playing) voice.handle.stop();
      for (const voice of voices.values()) voice.handle.stop();
      voices.clear();
      playing.length = 0;
    },
  };
}
