// Layer existing credited recordings. Run from the repository root with ffmpeg.
import { execFileSync } from 'node:child_process';

function cut(id, duration, layers) {
  const dir = 'public/assets/audio/gore/';
  const inputs = layers.flatMap(([name]) => ['-i', dir + name + '.mp3']);
  const filters = layers.map(([, pitch, delay, lowpass], i) =>
    `[${i}]aresample=48000,asetrate=${Math.round(48000 * pitch)},aresample=48000,lowpass=f=${lowpass},adelay=${delay}:all=1[a${i}]`);
  filters.push(layers.map((_, i) => '[a' + i + ']').join('') +
    `amix=inputs=${layers.length}:normalize=0,alimiter=limit=0.88,afade=t=out:st=${duration - 0.12}:d=0.12`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filters.join(';'),
    '-ac', '1', '-t', String(duration), '-b:a', '128k', dir + id + '.mp3']);
}

// The shared glass bank also serves the Medbay palm smear.
cut('glass-squeak', 1.6, [['../ambience/oneshot-signals-chair-creak', 1.28, 0, 4400],
  ['blood-splat-glass-2', 0.57, 45, 1200], ['impale-wet-1', 0.79, 310, 920]]);
for (const i of [1, 2]) {
  cut('joint-' + i, 0.51, [['kill-crunch-' + i, 1.34, 0, 8500], ['kill-crunch-3', 0.95, 102, 2400]]);
  cut('rib-' + i, 1.16, [['kill-crunch-' + (i + 2), 0.71, 0, 1850], ['impale-wet-' + i, 0.68, 56, 920], ['kill-tear', 0.83, 145, 1350]]);
}
cut('tissue', 1.36, [['impale-wet-2', 0.55, 0, 1150], ['kill-burst', 0.76, 215, 1550]]);
cut('breath', 1.25, [['impale-choke', 0.84, 0, 4400]]);
cut('skull', 2.7, [['../creatures/stalker-distract-roar-1', 0.68, 0, 4000],
  ['../creatures/blade-shriek-burst-2', 1.12, 170, 6100], ['kill-tear', 0.57, 24, 2500]]);
