import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { SUPPLY_KINDS, type SupplyKind } from '../data/types/level.ts';
import type { VoiceOptions } from './engine.ts';
import { PICKUP_RATE_MAX, PICKUP_RATE_MIN, PICKUP_SOUNDS, playPickupSounds } from './pickupSounds.ts';
import { SAMPLE_URLS, type SoundName } from './sounds.ts';

interface Played {
  name: SoundName;
  opts: VoiceOptions;
}

function setup(opts: { loaded?: boolean; random?: () => number } = {}) {
  const events = new EventBus();
  const played: Played[] = [];
  const loaded = opts.loaded ?? true;
  const off = playPickupSounds(
    events,
    {
      hasSound: () => loaded,
      play: (name, voice = {}) => {
        if (!loaded) throw new Error(`Sound "${name}" was not rendered`);
        played.push({ name, opts: voice });
        return { setGain: () => {}, stop: () => {} };
      },
    },
    opts.random,
  );
  const take = (kind: SupplyKind, dropped = false) => events.emit('pickup:taken', { id: kind, kind, amount: 1, dropped });
  return { take, played, off };
}

test('each supply kind plays its own sound, placed or dropped', () => {
  const expected = { ammo_pistol: 'pickupPistolAmmo', ammo_shotgun: 'pickupShells', medkit: 'pickupMedkit' } as const;
  for (const [kind, name] of Object.entries(expected) as [SupplyKind, SoundName][]) {
    for (const dropped of [false, true]) {
      const { take, played } = setup();
      take(kind, dropped);
      assert.deepEqual(played.map((p) => p.name), [name], `${kind} dropped=${dropped}`);
    }
  }
});

test('taking the shotgun plays no pickup sound', () => {
  const { take, played } = setup();
  take('weapon_shotgun');
  assert.deepEqual(played, []);
});

test('every supply sound is a registered recording with more than one take', () => {
  const samples: Readonly<Record<string, string | readonly string[]>> = SAMPLE_URLS;
  for (const kind of SUPPLY_KINDS) {
    const name = PICKUP_SOUNDS[kind];
    if (name === null) continue;
    const urls = samples[name];
    assert.ok(Array.isArray(urls) && urls.length > 1, name);
  }
});

test('heard as the player\'s own: SFX bus, no position', () => {
  const { take, played } = setup();
  take('medkit');
  const { opts } = played[0]!;
  assert.equal(opts.bus, 'sfx');
  assert.equal(opts.position, undefined);
  assert.equal(opts.gain, 1);
  assert.equal(opts.reverb, 0.1);
});

test('the playback rate varies within 0.96 to 1.04', () => {
  assert.deepEqual([PICKUP_RATE_MIN, PICKUP_RATE_MAX], [0.96, 1.04]);
  const rolls = [0, 0.5, 0.999999];
  let i = 0;
  const { take, played } = setup({ random: () => rolls[i++]! });
  for (const _ of rolls) take('ammo_pistol');
  const rates = played.map((p) => p.opts.rate!);
  assert.equal(new Set(rates).size, rolls.length);
  for (const r of rates) assert.ok(r >= PICKUP_RATE_MIN && r <= PICKUP_RATE_MAX, `rate ${r}`);
});

test('a recording that is not loaded plays nothing and throws nothing', () => {
  const { take, played } = setup({ loaded: false });
  for (const kind of SUPPLY_KINDS) assert.doesNotThrow(() => take(kind));
  assert.deepEqual(played, []);
});

test('unsubscribing stops the sounds', () => {
  const { take, played, off } = setup();
  off();
  take('medkit');
  assert.deepEqual(played, []);
});
