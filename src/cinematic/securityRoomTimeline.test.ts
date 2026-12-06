import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OFFICE_RADIO_BARS } from './securityRoomAudio.ts';
import { loadSecurityRoom, midRollSeconds, shotSeconds } from './securityRoomData.ts';
import { fitMidRoll, fitPrelude, preludeSeconds, samplePrelude } from './securityRoomTimeline.ts';

// ep02-ending-and-credits D8: the cuts are fitted to the radio's bar lines (a rule, whatever the shots' timing).

const d = loadSecurityRoom();

test('prelude: fitted to the radio, the cut to black lands on a bar line and the black holds a bar', () => {
  const bars = { first: 0, bar: 2 };
  const last = d.prelude.shots.at(-1)!;
  const authored = shotSeconds(last);
  for (let trackAt = 0; trackAt < 8; trackAt += 0.137) {
    const p = fitPrelude(d.prelude, trackAt, bars);
    const fitted = { ...d, prelude: p };
    const cut = trackAt + preludeSeconds(fitted) - p.black;
    const offBar = Math.abs(cut / bars.bar - Math.round(cut / bars.bar)) * bars.bar;
    assert.ok(offBar < 1e-9, `from ${trackAt.toFixed(3)} s: black at ${cut.toFixed(3)} s of the track`);
    assert.equal(p.black, 2, 'one bar of black, so the first card lands on a downbeat');
    assert.ok(Math.abs(shotSeconds(p.shots.at(-1)!) - authored) <= bars.bar / 2 + 1e-9, 'the last shot moves by half a bar at most');
    assert.deepEqual(p.shots.slice(0, -1), d.prelude.shots.slice(0, -1), 'the earlier shots keep their timing');
    // The black starts exactly there in the samples.
    const blackAt = preludeSeconds(fitted) - p.black;
    assert.equal(samplePrelude(fitted, blackAt - 1e-6, false).black, false);
    assert.equal(samplePrelude(fitted, blackAt + 1e-6, false).black, true);
  }
  // A move's keys spread with it.
  const move = { ...d.prelude, shots: [d.prelude.shots[0]!] };
  const spread = fitPrelude(move, 0.3, bars).shots[0]!;
  const end = 0.3 + shotSeconds(d.prelude.shots[0]!);
  assert.ok(Math.abs(0.3 + shotSeconds(spread) - Math.round(end / 2) * 2) < 1e-9);
  assert.equal(spread.keys![0]!.at, 0);
});

// ep02-security-room-hails D8: the cut back to the roll lands on a downbeat, as the cut to black does.

test('the snap-cut is fitted to the radio: it ends on a bar line, its hold moved by half a bar at most, and nothing else changes', () => {
  const bars = OFFICE_RADIO_BARS;
  for (const trackAt of [0, 0.3, 1.1, 7.77, 13.9, 63.5]) {
    const m = fitMidRoll(d.midRoll, trackAt, bars);
    const end = trackAt + midRollSeconds(m);
    const off = Math.abs((end - bars.first) / bars.bar - Math.round((end - bars.first) / bars.bar)) * bars.bar;
    assert.ok(off < 1e-9, `ends on a bar line (${off.toFixed(4)} s off) from ${trackAt}`);
    assert.ok(Math.abs(m.hold - d.midRoll.hold) <= bars.bar / 2 + 1e-9, 'the hold moves by half a bar at most');
    assert.deepEqual({ ...m, hold: 0 }, { ...d.midRoll, hold: 0 }, 'only the hold changes');
  }
});
