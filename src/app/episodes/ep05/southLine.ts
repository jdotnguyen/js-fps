import * as THREE from 'three';
import type { Interactions } from '../../../actors/interaction.ts';
import type { NpcDirector } from '../../../ai/npcs.ts';
import type { Squad } from '../../../ai/squad.ts';
import { PLAYER_TUNING, type Player } from '../../../actors/player.ts';
import type { EventBus } from '../../../core/events.ts';
import type { SpeechManager } from '../../../dialogue/speech.ts';
import type { Game } from '../../../game/game.ts';
import { available, beforeRoom, complete, nextAction, optionalRooms, stationDoor, stationFlag, stations } from '../../../game/southLine.ts';
import type { Juggernaut } from '../../../render/fx/juggernaut.ts';
import type { Level } from '../../../world/level.ts';
import type { SoundName } from '../../../audio/sounds.ts';
import { createArrivalCameras } from '../../arrivalCameras.ts';

declare module '../../../core/events.ts' {
  interface EventMap {
    'south:shepherd': { line: 'sl_shepherd_01' | 'sl_shepherd_02' };
  }
}

interface SouthSession {
  squad: Squad;
  npcs: NpcDirector;
  level: Level;
  game: Game;
  events: EventBus;
  interactions: Interactions;
  player: Player;
  camera: THREE.Camera;
  ui: HTMLElement;
  speech: SpeechManager;
  hasLine(id: string): boolean;
  excerpt(id: string, offset: number, duration: number): (() => void) | undefined;
  creature: Juggernaut | null;
  jump: string | null;
  sound(id: SoundName, gain: number): void;
  ending(): void;
}

/** The playable route uses the same E ray, timers, dialogue and checkpoint flags as the other levels. */
export function wireSouthLine(o: SouthSession) {
  const { game, level, speech, events, player, creature } = o;
  const clean: (() => void)[] = [];
  const label = document.createElement('div');
  label.style.cssText = 'position:absolute;top:6%;left:4%;padding:8px 14px;border-left:2px solid #e0ac55;background:#071417ad;color:#eee8d4;font:14px system-ui;pointer-events:none';
  o.ui.append(label);
  const title = document.createElement('div');
  title.style.cssText = 'position:absolute;inset:0;background:black;color:#e4efef;align-items:center;justify-content:center;font:500 2vw system-ui;letter-spacing:.25em;pointer-events:none;display:none';
  o.ui.prepend(title);
  const view = (id: string) => level.anchor('sl_view_' + id)!;
  const done = (key: string) => !!game.flags[stationFlag(key)];
  const controls = new Map(level.source.rooms.map(r => [r.id, level.anchor('sl_control_' + r.id)!.pos]));
  const review = createArrivalCameras(o.ui);
  const archive = document.createElement('div');
  archive.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:#020e10bb;z-index:60';
  const report = document.createElement('pre');
  report.style.cssText = 'margin:0;padding:3em;border:4px solid #37504b;border-radius:1em;color:#b4ebce;background:repeating-linear-gradient(#0a2420,#0a2420 2px,#081e1b 3px,#081e1b 4px);font:clamp(10px,min(1.55vw,2.5vh),24px)/1.55 monospace;text-shadow:0 0 5px #6ea98966';
  report.textContent = [
    'KESSLER DEEP    /    HYDROPHONE 09         ● LIVE',
    'Last remote access     TOKYO     14 MAR',
    '────────────────────────────────────────────────',
    '  1   Borehole 4     Knocks and first voice',
    '  2   Crew tape      Frank’s birthday',
    '  3   Halcyon        Distress traffic  ·  03:12',
    '  4   Halcyon        Contact resumed   ·  03:19',
    '',
    'ANVIL   /   MERIDIAN              ANOMALY REPORT',
    '“Hello up there.” Voice match to Evan at Kessler.',
    'Meridian received the same words years after his',
    'death. Tokyo closed the report as contamination',
    'of the archive.',
    '────────────────────────────────────────────────',
    '1–4   Play recording                  Esc   Back',
  ].join('\n');
  archive.append(report);
  o.ui.append(archive);
  let release: (() => void) | null = null;
  function unlock() {
    review.close();
    archive.style.display = 'none';
    release?.();
    release = null;
    label.hidden = false;
  }
  function lock() {
    release ??= player.control.push({ move: 'locked', look: 'locked', weapons: false, interact: false, flashlight: false }, 'south-scene');
  }
  let room = '';
  let active = '';
  let reaction: string | undefined;
  function stopReaction() {
    if (reaction) speech.stop(reaction);
    reaction = undefined;
  }
  let group = '';
  let waiting = false;
  let generation = 0;
  let line = 0;
  let wait = 0;
  let pending: string[] = [];
  let finish: (() => void) | null = null;
  let stopExcerpt: (() => void) | undefined;
  function cancelExcerpt() {
    stopExcerpt?.();
    stopExcerpt = undefined;
  }
  clean.push(cancelExcerpt);
  // The intake of breath after "hears this" in the original distress call.
  // Play exactly those samples before the second call's last question and its replay.
  function inhale() {
    cancelExcerpt();
    stopExcerpt = o.excerpt('sl_call12_02', 2.29, 0.23);
  }
  let lastAction = '';
  let age = 0;
  let start: 'new' | 'restore' | null = 'new';
  const playerEye = new THREE.Vector3();
  let travelling = false;
  let following: ReturnType<NpcDirector['actor']> = null;
  const sounds: { time: number; gain: number }[] = [];
  const knock = (count: number, gain: number, after = 0) => {
    for (let i = 0; i < count; i++) sounds.push({ time: after + i * 0.36, gain });
  };
  const blackout = (text: string | null) => {
    title.style.display = text == null ? 'none' : 'flex';
    title.textContent = text;
  };
  function place(id: string) {
    const mark = view(id);
    const eye = mark.pos.clone();
    eye.y += PLAYER_TUNING.eyeHeight;
    player.placeAtEye(eye, mark.yaw);
  }
  function sync(action?: string) {
    events.emit('south:state', { flags: game.flags, room, ...(action ? { action } : {}) });
  }
  function restore() {
    stopReaction();
    cancelExcerpt();
    unlock();
    travelling = false;
    following = null;
    generation++;
    speech.stopChannels(c => c === 'south');
    waiting = false;
    finish = null;
    room = active = group = lastAction = '';
    line = age = wait = 0;
    sounds.length = 0;
    pending = [];
    blackout(null);
    creature?.hide();
    for (const door of level.source.doors) {
      if (door.state === 'locked') level.setDoor(door.id, stationDoor(game.flags, door));
    }
  }
  clean.push(events.on('game:restarted', () => {
    start = 'restore';
    restore();
  }));
  clean.push(events.on('south:sound', ({ id, gain }) => o.sound(id, gain)));
  clean.push(events.on('south:shepherd', ({ line }) => {
    if (game.flags.sl_shepherd_lost || done('shepherd')) return;
    if (room !== (line === 'sl_shepherd_01' ? 'K12' : 'K12B')) return;
    stopReaction();
    reaction = line;
    void speech.say(line, { channel: 'south' }).done.then(() => {
      if (reaction === line) reaction = undefined;
    });
  }));
  function play(key: string, groups: string[], after: () => void) {
    active = key;
    pending = [...groups];
    finish = after;
    waiting = false;
    line = 0;
    group = '';
    wait = 0.1;
    if (key === 'breath') {
      inhale();
      wait = 0.62;
    }
  }
  function moveCreature(start: THREE.Vector3, end: THREE.Vector3) {
    creature?.reveal({ pos: start, yaw: 0 }, { pos: end, yaw: 0 }, o.camera.position);
  }
  function cue(id: string) {
    if (id === 'sl_opening_01') { knock(3, 0.9, 2); knock(4, 0.54, 3.8); }
    if (id === 'sl_arrival_05') {
      const breach = level.anchor('sl_breach')!.pos;
      lock();
      player.placeAtEye(o.camera.position.clone(), Math.atan2(player.body.x - breach.x, player.body.z - breach.z), 0.24);
      moveCreature(breach, breach.clone().add(new THREE.Vector3(-2.8, 0, 0)));
    }
    if (id === 'sl_arrival_07') { creature?.act('roar_full'); blackout(''); }
    if (id === 'sl_descent_02') sync('arrived');
    if (id === 'sl_party_01') { knock(6, 0.48, 2); knock(3, 0.25, 4.45); }
    if (id === 'sl_call19_01') o.sound('relayClick', 0.55);
    if (id === 'sl_docking_05') o.sound('subDockingClamps', 0.65);
    if (id === 'sl_welcome_02') blackout('');
  }
  function nextLine() {
    while (active) {
      // Stop before Okafor declares the platform clear. Skipping the briefing
      // still opens the feeds and never spends the one seat.
      if (active === 'briefing' && line === 9) group = '';
      if (!group) {
        group = pending.shift() ?? '';
        line = 0;
        if (!group) {
          const callback = finish;
          active = '';
          finish = null;
          callback?.();
          return;
        }
      }
      const id = 'sl_' + group + '_' + String(++line).padStart(2, '0');
      if (!o.hasLine(id)) { group = ''; continue; }
      const token = generation;
      cue(id);
      waiting = true;
      void speech.say(id, { channel: 'south' }).done.then(() => {
        if (generation !== token) return;
        waiting = false;
        wait = id === 'sl_opening_01' ? 3.1 : id === 'sl_opening_04' ? 2 : id === 'sl_party_01' ? 4 : id === 'sl_docking_05' ? 3 : 0.16;
        if (id === 'sl_call19_06' || id === 'sl_breath_04') {
          inhale();
          wait = 0.34;
        }
      });
      return;
    }
  }
  function skip(e: KeyboardEvent) {
    if (e.code !== 'KeyN' || e.repeat || game.mode !== 'playing') return;
    stopReaction();
    if (!active) return;
    cancelExcerpt();
    generation++;
    speech.stopChannels(c => c === 'south');
    pending.length = sounds.length = 0;
    waiting = false;
    group = '';
    wait = 0;
  }
  window.addEventListener('keydown', skip);
  function chooseTape(e: KeyboardEvent) {
    if (archive.style.display === 'none' || game.mode !== 'playing') return;
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') { unlock(); return; }
    const group = ['opening', 'party', 'call12', 'call19'][Number(e.key) - 1];
    if (!group) return;
    unlock();
    play('replay', [group], () => {
      if (group === 'party') knock(1, 0.65, 2.2);
    });
  }
  window.addEventListener('keydown', chooseTape, true);
  const box = (p: THREE.Vector3, w: number, h = 0.6) => ({
    min: [p.x - w, Math.max(0, p.y - h), p.z - w] as const,
    max: [p.x + w, p.y + h, p.z + w] as const,
  });
  // Bind each step to its actual moving part, including authored prop rotation.
  const targets = new Map<string, ReturnType<typeof box>>();
  const desk = level.roomGroup('K14')!.getObjectByName('control-display')!;
  // Positions on the tilted deck in the circular display's local frame.
  for (const [key, x] of [['booth', 0.58], ['condition', -0.62], ['batch', 0.98], ['sea', 0]] as const) {
    targets.set(key, box(desk.localToWorld(new THREE.Vector3(x, -0.55, 0.64)), 0.24, 0.23));
  }
  targets.set('breach', box(desk.getWorldPosition(new THREE.Vector3()), 0.49, 0.48));
  for (const [id, parts] of [
    ['K06', ['wheel-left', 'wheel-right']],
    ['K12', ['flood-switch-1', 'flood-switch-2', 'flood-switch-3', 'flood-switch-4', 'flood-switch-5']],
  ] as const) {
    parts.forEach((part, i) => {
      const at = level.roomGroup(id)!.getObjectByName(part)!.getWorldPosition(new THREE.Vector3());
      targets.set(stations[id]![i]!.key, id === 'K06' ? box(at, 0.3, 0.33) : box(at, 0.165, 0.28));
    });
  }
  for (const [id, point] of controls) {
    const next = () => nextAction(game.flags, id);
    const door = level.source.doors.find(d => d.between[0] === id);
    const panel = box(point, 0.61);
    clean.push(o.interactions.add({
      id: 'sl_use_' + id,
      get box() { return targets.get(next()?.key ?? '') ?? panel; },
      get prompt() { return next()?.prompt ?? ''; },
      get hold() { return next()?.hold; },
      enabled: () => !active && !release && wait <= 0 && id === room && available(game.flags, id) && !!next(),
      use() {
        const step = next();
        if (!step) return;
        if (step.key === 'seat') {
          lock();
          play('briefing', ['seat'], () => {
            label.hidden = true;
            review.open(() => {
              review.close();
              label.hidden = false;
              play('seat', [], () => {
                unlock();
                if (complete(game.flags, id, 'seat')) {
                  if (door) level.setDoor(door.id, stationDoor(game.flags, door));
                  place('SL02');
                }
              });
              group = 'seat';
              line = 9;
            }, unlock);
          });
          return;
        }
        // Keep the current perspective until the cut. A save made during
        // either scene must still be able to trigger it after loading.
        const defer = step.key === 'arrival' || step.key === 'docking';
        if (step.key === 'docking') {
          lock();
          const panel = level.roomGroup('K15')!.getObjectByName('control-display')!.getWorldPosition(new THREE.Vector3());
          player.placeAtEye(o.camera.position.clone(), Math.atan2(player.body.x - panel.x, player.body.z - panel.z), 0);
        }
        if (!defer && !complete(game.flags, id, step.key)) return;
        if (step.key === 'shepherd') stopReaction();
        lastAction = step.key;
        age = 0;
        sync(step.key);
        const centre = () => level.anchor('sl_cradle')!.pos.clone();
        if (step.key === 'breach') moveCreature(level.anchor('sl_shaft')!.pos, centre().add(new THREE.Vector3(0, 0, -3.5)));
        if (step.key === 'condition') moveCreature(centre().add(new THREE.Vector3(0, 0, -3.5)), centre());
        if (step.key === 'batch') creature?.sit(centre(), Math.PI / 2);
        if (step.key === 'sea') moveCreature(centre(), centre().add(new THREE.Vector3(-5.2, 0, 0)));
        play(step.key, step.groups, () => {
          if (defer) {
            unlock();
            if (!complete(game.flags, id, step.key)) return;
            sync();
          }
          if (door && !next() && !optionalRooms.has(id)) level.setDoor(door.id, 'open');
          if (step.key === 'party') knock(1, 0.65, 2.2);
          if (step.key === 'south') sync('arrived');
          if (step.key === 'arrival') {
            creature?.hide();
            blackout('EPISODE FIVE   /   SOUTH LINE');
            place('SL04');
            wait = 2.5;
          }
          if (step.key === 'sea') creature?.hide();
          if (step.key === 'docking') { blackout(''); o.ending(); }
        });
      },
    }));
  }
  clean.push(o.interactions.add({
    id: 'sl_archive', prompt: 'Browse the tape archive',
    box: box(level.anchor('sl_archive')!.pos, 0.5),
    enabled: () => room === 'K10' && !active && !release && done('ward3'),
    use() {
      lock();
      label.hidden = true;
      archive.style.display = 'flex';
    },
  }));
  for (const [npc, key, prompt] of [
    ['sl_car_giles', 'mara', 'Ask Giles about the photo'],
    ['sl_car_okafor', 'notebook', 'Look at the notebook'],
    ['sl_car_heins', 'coffee', 'Talk to Heins'],
  ] as const) {
    const at = level.source.rooms.find(r => r.id === 'SL04')!.npcs!.find(n => n.id === npc)!.at;
    if (!Array.isArray(at)) continue;
    clean.push(o.interactions.add({
      id: 'sl_talk_' + key, prompt, box: box(new THREE.Vector3(at[0], 1.35, at[2]), 0.4),
      enabled: () => room === 'SL04' && !active && !done(key),
      use() { play(key, [key], () => { game.flags[stationFlag(key)] = true; }); },
    }));
  }
  clean.push(o.interactions.add({
    id: 'sl_thursday', prompt: 'Let Okafor dress Giles’s hand',
    box: box(controls.get('K14')!, 0.6),
    enabled: () => room === 'K14' && !active && done('sea') && !done('thursday'),
    use() { play('thursday', ['thursday'], () => { game.flags[stationFlag('thursday')] = true; }); },
  }));
  function enter(id: string) {
    stopReaction();
    room = id;
    sync();
    const cp = level.source.checkpoints.find(c => c.room === room);
    if (cp && !game.flags['cp:' + cp.id]) events.emit('checkpoint:reached', { id: cp.id, label: level.source.rooms.find(r => r.id === id)!.name });
    if (room === 'SL04' && !done('car') && !active) {
      blackout(null);
      play('car', ['car'], () => { game.flags[stationFlag('car')] = true; });
    }
    if (room === 'K14' && done('breach') && !done('sea')) {
      const p = level.anchor('sl_cradle')!.pos.clone();
      if (done('batch')) creature?.sit(p, Math.PI / 2);
      else creature?.stand(p.add(new THREE.Vector3(0, 0, done('condition') ? 0 : -3.5)), 0);
    }
  }
  return {
    // The opening uses the seated cast. On arrival (also after loading or
    // jumping), return both mates to their AI and bring Heins from Dispatch.
    squadReady() {
      if (!done('south')) return false;
      const npc = 'sl_heins_dispatch';
      const heins = o.npcs.actor(npc, false);
      if (travelling && following === heins) return true;
      if (!travelling) {
        travelling = true;
        for (const mate of o.squad.mates) mate.body.group.visible = true;
        o.squad.requestPlacement();
        for (const id of ['sl_car_okafor', 'sl_car_giles', 'sl_car_heins', 'sl_doctor_arrival', 'sl_relay_giles', 'sl_castell']) {
          void o.npcs.command('despawn', { npc: id });
        }
      }
      following = heins;
      const { x, y, z } = player.body;
      const nav = level.navGraph();
      const spots = nav.nodes.filter(p => {
        const d = Math.hypot(x - p.x, z - p.z);
        return d >= 1.2 && d < 3.5 && Math.abs(p.y - y) < 0.3 && nav.direct({ x, y, z }, p, 0.35);
      });
      const behind = (p: typeof spots[number]) => (p.x - x) * Math.sin(player.yaw) + (p.z - z) * Math.cos(player.yaw);
      const near = spots.sort((a, b) => behind(b) - behind(a))[0];
      if (near) void o.npcs.command('npcMoveTo', { npc, to: [near.x, near.y, near.z], instant: true });
      // A queued follow becomes an instant placement when a streamed body loads.
      // Wait for the actor so the director preserves the walkable spot above.
      if (heins) void o.npcs.command('npcFollow', { npc, target: 'player' });
      return true;
    },
    update(dt: number) {
      if (start) {
        const jump = start === 'new' ? o.jump : null;
        start = null;
        if (jump && Object.hasOwn(stations, jump)) {
          Object.assign(game.flags, beforeRoom(jump));
          restore();
          place(jump);
          enter(jump);
          return;
        }
        if (!game.flags.sl_opened && !game.flags.sl_mina) {
          blackout('KESSLER DEEP    /    SIX YEARS EARLIER');
          play('opening', ['opening'], () => {
            game.flags.sl_opened = true;
            blackout('SITE SEALED    /    REPLACEMENT APPROVED');
            wait = 2.6;
          });
        }
      }
      age += dt;
      wait -= dt;
      if (wait <= 0 && !active && !done('docking')) blackout(null);
      // The last rendered room can still be the one we left before a load or cut.
      const here = level.roomAt(player.standingEye(playerEye))?.data.id;
      if (here && here !== room && wait <= 0) enter(here);
      if (room === 'K12B') {
        if (game.flags.sl_shepherd_lost) stopReaction();
        events.emit('south:aim', { camera: o.camera });
      }
      for (let i = sounds.length - 1; i >= 0; i--) {
        const beat = sounds[i]!;
        beat.time -= dt;
        if (beat.time <= 0) { o.sound('signalsKnock', beat.gain); sounds.splice(i, 1); }
      }
      if (active && !waiting && wait <= 0) nextLine();
      const action = nextAction(game.flags, room);
      const point = controls.get(room);
      const distance = point ? Math.round(o.camera.position.distanceTo(point)) : 0;
      const name = level.source.rooms.find(r => r.id === room)?.name ?? '';
      const hint = action ? (optionalRooms.has(room) ? 'Optional · ' : '') + action.prompt + '  /  ' + distance + ' m'
        : room === 'K10' ? 'Optional · Tape archive at the reels'
        : room === 'K14' && done('sea') ? 'Docking Control · Ring 02' : 'Continue through the pressure door';
      const msg = active ? 'N   Skip scene' : name + '    ·    ' + hint;
      if (label.textContent !== msg) label.textContent = msg;
      if (lastAction === 'sea' && age > 4) creature?.hide();
    },
    dispose() {
      stopReaction();
      generation++;
      unlock();
      review.dispose();
      for (const off of clean) off();
      window.removeEventListener('keydown', skip);
      window.removeEventListener('keydown', chooseTape, true);
      archive.remove();
      label.remove();
      title.remove();
    },
  };
}
