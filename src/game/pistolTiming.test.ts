import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PISTOL_RELOAD } from './pistolTiming.ts';

/** The length of a GLB animation: the longest of its samplers' input (time) accessors. */
function glbClipLength(file: URL, name: string): number {
  const buf = readFileSync(file);
  assert.equal(buf.toString('ascii', 0, 4), 'glTF', 'a binary glTF');
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen)) as {
    animations?: Array<{ name?: string; samplers: Array<{ input: number }> }>;
    accessors: Array<{ max?: number[] }>;
  };
  const clip = gltf.animations?.find((a) => a.name === name || a.name?.endsWith(`|${name}`));
  assert.ok(clip, `the GLB has a ${name} clip`);
  return Math.max(...clip.samplers.map((s) => gltf.accessors[s.input]?.max?.[0] ?? 0));
}

const PISTOL = new URL('../../public/assets/models/weapons/pistol.glb', import.meta.url);

test('PISTOL_RELOAD.duration is the pistol GLB Reload clip length, within one frame at 30 fps', () => {
  const len = glbClipLength(PISTOL, 'Reload');
  assert.ok(Math.abs(len - PISTOL_RELOAD.duration) <= 1 / 30, `clip ${len.toFixed(3)} s, constant ${PISTOL_RELOAD.duration} s`);
  // The check would catch a constant that drifted by 0.1 s.
  assert.ok(Math.abs(len - (PISTOL_RELOAD.duration + 0.1)) > 1 / 30);
});

test('the reload cues fall inside the reload, in order', () => {
  const { magOut, magIn, slide, duration } = PISTOL_RELOAD;
  assert.ok(0 < magOut && magOut < magIn && magIn < slide && slide < duration);
});
