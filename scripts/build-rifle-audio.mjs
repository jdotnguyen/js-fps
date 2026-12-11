// Builds the SCAR's sounds (ep04-scar-rifle D8) from two Pixabay downloads by freesound_community, replacing the ElevenLabs
// generations of scripts/weapons-generate.ts. Raw downloads live in ../audio-src/weapons/ (they do not ship):
//   freesound_community-m1-garand-rifle-80192.mp3      one gunshot at 0.05 s, tail to ~1 s
//   freesound_community-m4-rifle-reload-103528.mp3     magazine release 1.25-1.45 s, magazine in 3.10-3.35 s,
//                                                      charging handle pulled 6.35 s, let go 7.60-8.05 s
// The charge clip ends on the magazine-in double clack again (3.06-3.46 s, the cock-back; its first clack is about 0.75 s in, 4.25 s into the 4.58 s Reload clip), the cock-back at the end of an empty reload.
// Each reload clip starts on its transient, because the viewmodel plays it at its cue (CUES.rifle in viewmodel.ts).
//   node scripts/build-rifle-audio.mjs [srcDir] [outDir]
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const [srcDir = '../audio-src/weapons', outDir = 'public/assets/audio/weapons'] = process.argv.slice(2);
const SHOT = 'freesound_community-m1-garand-rifle-80192.mp3';
const RELOAD = 'freesound_community-m4-rifle-reload-103528.mp3';
// 48 kHz mono VBR mp3 like the other weapon files. The limiter's level is a ceiling in linear gain.
const limit = (db) => `alimiter=limit=${10 ** (db / 20)}:level=disabled`;
const CLIPS = [
  // The shot overshoots 0 dB in decode, so lower it first; 0.6 s as before so a 10-a-second burst overlaps cleanly.
  { src: SHOT, out: 'rifle-shot.mp3', filter: `atrim=0.04:0.64,asetpts=PTS-STARTPTS,volume=-8.5dB,afade=t=out:st=0.35:d=0.25` },
  { src: RELOAD, out: 'rifle-mag-out.mp3', filter: `atrim=1.20:1.55,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=0.25:d=0.1,volume=-6dB,${limit(-6)}` },
  { src: RELOAD, out: 'rifle-mag-in.mp3', filter: `atrim=3.06:3.46,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=0.3:d=0.1,volume=-6dB,${limit(-6)}` },
  {
    src: RELOAD,
    out: 'rifle-charge.mp3',
    filter: `[0:a]atrim=6.30:6.50,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=0.15:d=0.05[pull];[0:a]atrim=7.58:8.10,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=0.4:d=0.12[home];[0:a]atrim=3.06:3.46,asetpts=PTS-STARTPTS,afade=t=in:d=0.004,afade=t=out:st=0.3:d=0.1[last];[pull][home][last]concat=n=3:v=0:a=1,volume=-6dB,${limit(-6)}`,
  },
];
for (const { src, out, filter } of CLIPS) {
  const complex = filter.startsWith('[');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(srcDir, src), complex ? '-filter_complex' : '-af', filter, '-ar', '48000', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '4', join(outDir, out)]);
  console.log(`${src} -> ${join(outDir, out)}`);
}
