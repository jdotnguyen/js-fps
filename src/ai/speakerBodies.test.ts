import { test } from 'node:test';
import { Group } from 'three';
import { contentFiles } from '../data/contentFolders.ts';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { npcCandidatesForSpeaker, npcIdForSpeaker, wireListenLook, wireSpeechActing } from './speakerBodies.ts';
import type { Humanoid } from '../actors/humanoid.ts';
import '../dialogue/speech.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { SessionServices } from '../app/episodeSession.ts';
import { createCast } from '../app/episodes/ep03/morningCast.ts';
import { roadNick } from '../app/episodes/ep04/roadNick.ts';
import { Morning, stages } from '../game/minaMorning.ts';

test('speakers map to the NPCs that say their lines', () => {
  assert.equal(npcIdForSpeaker('engineer'), 'giles');
  assert.equal(npcIdForSpeaker('medic'), 'okafor');
  assert.equal(npcIdForSpeaker('nurse'), 'priya');
  assert.equal(npcIdForSpeaker('chief'), 'heins');
  assert.equal(npcIdForSpeaker('crew_cook'), 'cook');
  assert.equal(npcIdForSpeaker('crew_lab'), 'researcher_b', 'Voss says her own lines behind the Lab B glass (drop_voss_01)');
  assert.equal(npcIdForSpeaker('director'), 'hale', 'Hale says his office lines from his own head');
  assert.equal(npcIdForSpeaker('nick'), 'nick');
  assert.equal(npcIdForSpeaker('crew_maint'), 'maint_1');
  assert.deepEqual(npcCandidatesForSpeaker('crew_botanist'), ['botanist_1', 'botanist_2', 'botanist_3']);
  assert.deepEqual(npcCandidatesForSpeaker('crew_sung'), ['sung']);
  for (const s of ['player', 'pa', 'infected', 'crew']) assert.equal(npcIdForSpeaker(s), null, s);
});

test('a started line makes its speaker act it, and any ending stops it', () => {
  const bus = new EventBus();
  const calls: string[] = [];
  const body = {
    speak: (text: string, emote: string | null, duration: number, seed: string) => calls.push(`speak ${text}|${emote}|${duration}|${seed}`),
    stopSpeaking: () => calls.push('stop'),
  } as unknown as Humanoid;
  const off = wireSpeechActing(bus, (speaker) => (speaker === 'engineer' ? body : null));
  bus.emit('speech:started', { id: 'l1', speaker: 'engineer', name: 'Giles', text: 'Cover me!', emote: 'urgent', channel: 'local', priority: 'story', duration: 2 });
  bus.emit('speech:started', { id: 'l2', speaker: 'player', name: 'Jay', text: 'Fine.', emote: 'neutral', channel: 'local', priority: 'story', duration: 1 });
  bus.emit('speech:ended', { id: 'l1', speaker: 'engineer', reason: 'interrupted' });
  bus.emit('speech:ended', { id: 'l2', speaker: 'player', reason: 'finished' });
  assert.deepEqual(calls, ['speak Cover me!|urgent|2|l1', 'stop']);
  off();
  bus.emit('speech:started', { id: 'l3', speaker: 'engineer', name: 'Giles', text: 'x', emote: null, channel: 'local', priority: 'story', duration: 1 });
  assert.equal(calls.length, 2, 'unsubscribed');
});

test('a recorded scream\'s loudness goes to the body that screams it (voss-death-scene D11)', () => {
  const bus = new EventBus();
  const got: unknown[] = [];
  wireSpeechActing(bus, () => ({ speak: (...args: unknown[]) => got.push(args[4]), stopSpeaking: () => {} }) as unknown as Humanoid);
  const loudness = { values: new Float32Array([0, 1]), step: 0.005 };
  const line = { id: 's', speaker: 'crew_lab', name: 'Voss', text: '[screaming]', emote: 'scream' as const, channel: 'local' as const, priority: 'story' as const, duration: 5 };
  bus.emit('speech:started', { ...line, loudness });
  bus.emit('speech:started', line);
  assert.deepEqual(got, [loudness, undefined]);
});

test('every local line has a body to speak from (in an episode level or spawned by a scene), or a deliberately disembodied speaker (voice-playback)', async () => {
  const { readFileSync } = await import('node:fs');
  const { DISEMBODIED } = await import('./speakerBodies.ts');
  const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
  // Episode 2's guards stand in its own level, research_wing; Episode 3's Mina and Elias in the stairwell's Signals wing.
  const levels = ['slice01', 'research_wing', 'stairwell'].map((id) => readLevel(id) as { rooms: Array<{ npcs?: Array<{ id: string }> }> });
  const npcIds = new Set(levels.flatMap((level) => level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id))));
  // A scene may spawn the body that speaks (the Freight Storage scientist, spawned for his kill).
  const spawned = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(spawned);
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (o['do'] === 'spawn' && typeof o['npc'] === 'string') npcIds.add(o['npc']);
    Object.values(o).forEach(spawned);
  };
  for (const file of contentFiles('sequences')) spawned(json(file.url.href));
  // Keep session-spawned casts separate so another visit cannot supply a missing speaker.
  const cast = (ids: Set<string>) => ({
    actor: () => null,
    command: (action: string, args: { npc: string }) => { if (action === 'spawn') ids.add(args.npc); },
  });
  const morning = new Set<string>();
  const services = { npcs: cast(morning) } as unknown as SessionServices;
  for (const mina_stage of stages) createCast(services, new Morning(() => ({ mina_stage }))).rebuild();
  assert.deepEqual(npcCandidatesForSpeaker('mina', 'mina_morning'), []);
  assert.deepEqual(npcCandidatesForSpeaker('mina', 'stairwell'), ['mina']);
  assert.deepEqual(npcCandidatesForSpeaker('player', 'mina_morning'), ['jay']);
  const evening = new Set<string>();
  const nick = roadNick({
    npcs: cast(evening),
    level: { roomGroup: () => new Group() },
    game: { flags: { road_stage: 'bell' } },
  } as unknown as SessionServices);
  try {
    nick.update(0, 'bell', null);
  } finally {
    nick.dispose();
  }
  const missing: string[] = [];
  for (const file of contentFiles('dialogue')) {
    const data = json(file.url.href) as { lines?: Array<{ id: string; speaker: string; channel: string }> };
    const isMorning = file.name === 'by_lunch.json';
    const isEvening = file.name === 'one_for_the_road.json';
    const level = isMorning ? 'mina_morning' : isEvening ? 'josh_evening' : null;
    const ids = isMorning ? morning : isEvening ? evening : npcIds;
    for (const line of data.lines ?? []) {
      if (line.channel !== 'local') continue;
      if (isMorning ? line.speaker === 'mina' : DISEMBODIED.has(line.speaker)) continue;
      const candidates = npcCandidatesForSpeaker(line.speaker, level);
      if (!candidates.some(id => ids.has(id))) missing.push(`${line.id} (${line.speaker})`);
    }
  }
  assert.deepEqual(missing, [], `local lines whose speaker has no NPC: ${missing.join(', ')}`);
});

test('a background line turns no bystander, while its speaker still acts it', () => {
  const bus = new EventBus();
  const calls: string[] = [];
  const body = {
    speak: (text: string) => calls.push(`speak ${text}`),
    stopSpeaking: () => calls.push('stop'),
  } as unknown as Humanoid;
  wireSpeechActing(bus, () => body);
  const looks: string[] = [];
  wireListenLook(
    bus,
    { has: () => true, lineStarted: (s) => looks.push(`started ${s}`), lineEnded: (s) => looks.push(`ended ${s}`) },
    (speaker) => npcIdForSpeaker(speaker),
    () => null,
  );
  const line = { id: 'bg', speaker: 'crew_bar_1', name: 'Crew', text: 'So?', emote: 'neutral' as const, channel: 'local' as const, priority: 'background' as const, duration: 1 };
  bus.emit('speech:started', line);
  assert.deepEqual(looks, [], 'nobody is turned');
  assert.deepEqual(calls, ['speak So?']);
  bus.emit('speech:started', { ...line, id: 's', speaker: 'engineer', priority: 'story' });
  assert.deepEqual(looks, ['started giles'], 'other lines turn people as before');
});
