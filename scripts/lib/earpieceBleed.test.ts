import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { chapterFiles, contentFile } from '../../src/data/contentFolders.ts';
import type { DialogueChapter } from '../../src/data/types/dialogue.ts';
import { DialogueLibrary } from '../../src/dialogue/library.ts';
import { BAND_HIGH, BAND_LOW, bleedFilters, DB_UNDER, gainTo, murmurLeaks, readMurmurScript, TEMPO } from './earpieceBleed.ts';
import { maskGraph, PITCH } from './topsideMask.ts';

const chapters = chapterFiles().map((f) => ({ key: f.key, raw: readFileSync(f.url, 'utf8') }));
const lines = chapters.flatMap((c) => (JSON.parse(c.raw) as DialogueChapter).lines);
const speakers = JSON.parse(readFileSync(contentFile('dialogue', 'speakers.json'), 'utf8')) as Record<string, { name: string }>;
const script = readMurmurScript();
/** Every word, any length, lower-case, apostrophes dropped. */
const allWords = (s: string): string[] => s.toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);

test('inverted word check: a murmur whose words are heard does not ship', () => {
  const hidden = 'Good man. Most people can\'t help asking.';
  assert.deepEqual(murmurLeaks(hidden, ''), []);
  assert.deepEqual(murmurLeaks(hidden, '[MUSIC]'), [], 'a sound note is not a word');
  assert.deepEqual(murmurLeaks(hidden, 'Thank you.'), [], 'a stock hallucination shares no word');
  assert.ok(murmurLeaks(hidden, 'Good man. Most people can\'t help asking.').includes('says its hidden line'));
  assert.match(murmurLeaks(hidden, 'Amen. More people can help.').join(';'), /words heard: people, help/);
  assert.match(murmurLeaks('And our case? Still sealed?', 'And our case still will field.').join(';'), /% of its line heard/);
  assert.deepEqual(murmurLeaks('Are you still with me?', 'you'), [], 'common words the model invents in noise do not count');
});

test('earpiece bleed: band-limited to the earpiece, quickened, then dropouts and a cut in seconds of the quickened take', () => {
  assert.equal(BAND_LOW, 300);
  assert.equal(BAND_HIGH, 1800);
  assert.ok(DB_UNDER >= 20 && DB_UNDER <= 24, 'design D10: 20-24 dB under Josh');
  const plain = bleedFilters({}, 2);
  assert.ok(plain.startsWith(`atempo=${TEMPO},highpass=f=300,highpass=f=300,lowpass=f=1800,lowpass=f=1800,`));
  assert.match(plain, /aecho=/);
  assert.match(plain, /asoftclip/);
  assert.doesNotMatch(plain, /atrim|volume=0:/);
  const cut = bleedFilters({ dropouts: [[0.5, 0.6]], cut: 0.8, tempo: 1.25 }, 2.5);
  assert.ok(cut.startsWith('atempo=1.25,'));
  assert.match(cut, /volume=0:enable='between\(t,1\.000,1\.200\)'/);
  assert.ok(cut.endsWith(',atrim=0:1.600'));
  assert.equal(gainTo(-18, -40), -22);
});

test('Topside\'s mask is unchanged by its move into a shared module', () => {
  assert.equal(PITCH, 0.85);
  assert.equal(
    maskGraph(0.85, 'loudnorm=I=-16'),
    "[0:a]rubberband=pitch=0.85:formant=preserved,asplit=2[plain][in];[in]equalizer=f=700:t=q:w=1.2:g=6,aecho=0.8:0.6:4:0.35,lowpass=f=4000[masked];[masked][plain]amix=inputs=2:weights='0.75 0.25':normalize=0,loudnorm=I=-16[out]",
  );
});

test('sub_descent: the hidden script has one line for each murmur line, and every murmur ships as a baked clip', () => {
  const murmurs = lines.filter((l) => l.speaker === 'sub_caller');
  assert.equal(murmurs.length, 7);
  assert.deepEqual(script.map((l) => l.id).sort(), murmurs.map((l) => l.id).sort());
  for (const l of murmurs) {
    assert.equal(l.audio, `assets/vo/${l.id}.mp3`, l.id);
    assert.ok(existsSync(new URL(`../../public/${l.audio}`, import.meta.url)), `${l.id}: no clip`);
  }
});

test('sub_descent: no murmur line carries its words as subtitle text, and the caller has no subtitle name', () => {
  assert.equal(speakers['sub_caller']?.name, '');
  const library = new DialogueLibrary(speakers, Object.fromEntries(chapters.map((c) => [c.key, JSON.parse(c.raw)])));
  assert.equal(library.speaker('sub_caller').name, '');
  const hiddenWords = new Set(script.flatMap((l) => allWords(l.text)));
  for (const l of lines.filter((x) => x.speaker === 'sub_caller')) {
    assert.match(l.text, /^\[.*\]$/, `${l.id}: a murmur is captioned by a bracketed description`);
    assert.equal(l.text, '[Indistinct voice on the line]', l.id);
    const shared = allWords(l.text).filter((w) => hiddenWords.has(w));
    assert.deepEqual(shared, [], `${l.id}: its caption shares words with the hidden script`);
  }
  // The hidden lines are written nowhere in the dialogue, in any line's text or direction.
  for (const c of chapters) for (const h of script) assert.ok(!c.raw.includes(h.text), `${c.key} contains the hidden line ${h.id}`);
});

test('sub_descent: Josh never says "Topside" or names the bloom', () => {
  const josh = lines.filter((l) => l.id.startsWith('sub_descent_josh_'));
  assert.equal(josh.length, 8);
  for (const l of josh) {
    assert.doesNotMatch(l.text, /topside|bloom/i, l.id);
    assert.equal(l.speaker, 'josh');
    assert.equal(l.audio, `assets/vo/${l.id}.mp3`, l.id);
  }
  assert.match(josh.at(-1)!.text, /—$/, 'the last line is cut off');
});
