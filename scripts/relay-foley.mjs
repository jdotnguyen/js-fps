// Rebuild the two ocean-window cues from the game's recordings with ffmpeg.
import { execFileSync } from 'node:child_process';

function mix(name, layers, envelope) {
  const dir = 'public/assets/audio/';
  const inputs = layers.flatMap(([file]) => ['-i', dir + file + '.mp3']);
  const tracks = layers.map(([, filters], i) =>
    `[${i}:a]aformat=channel_layouts=mono,aresample=48000,${filters}[a${i}]`);
  const sum = layers.map((_, i) => `[a${i}]`).join('') +
    `amix=inputs=${layers.length}:normalize=0,highpass=f=32,${envelope},alimiter=limit=0.87:level=false:latency=true`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs,
    '-filter_complex', [...tracks, sum].join(';'), '-b:a', '160k', dir + 'ambience/oneshot-signals-' + name + '.mp3']);
}

// Displaced water swells into the strike at 1.25 s. A lower, slower wash
// carries on past it. Leave room above the rush for Hale on the intercom.
mix('shepherd-pass', [
  ['ambience/emitter-water-rumble', 'atrim=start=1.6:end=4.6,asetpts=PTS-STARTPTS,lowpass=f=480,volume=1.55'],
  ['ambience/oneshot-sub-pass', 'asetrate=55200,aresample=48000,lowpass=f=250,volume=0.8'],
], 'atrim=end=3,afade=t=in:d=1.25:curve=qua,afade=t=out:st=1.32:d=1.68:curve=qua');

// Short glass attack over a much longer, muffled structural impact.
mix('shepherd-impact', [
  ['gore/body-glass-hit', 'asetrate=43200,aresample=48000,lowpass=f=2200,volume=0.68'],
  ['ambience/oneshot-stair-bulkhead-hit-2', 'lowpass=f=420,volume=0.66'],
], 'atrim=end=1.24,afade=t=out:st=0.19:d=1.05:curve=qua');
