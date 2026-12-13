import * as THREE from 'three';
import { PLAYER_TUNING } from '../actors/player.ts';
import type { UpperSession } from './upperDeck.ts';

const channel = 'ud_ending';
const muster = 'D_U16_U03';
const rail = 'D_U16_U17';
const landing = 'D_U17_U18';
const point = (x: number, z: number) => new THREE.Vector3(x, 4, z);
const repair = ['lift_fault', 'lift_hold', 'lift_tool', 'lift_clear'];
const commons = ['rail_jay', 'rail_where', 'rail_window', 'rail_katie'];

type Beat = 'walk' | 'crossing' | 'descent' | 'arrived' | 'answer' | 'black' | 'done';

/** Created after the Operations reader accepts the card. Only completed conversations survive a save. */
export function wireUpperEnding(o: UpperSession, advance: () => void) {
  const { level, npcs, player, speech, events } = o;
  const f = o.game.flags;
  const p = player.body;
  const katie = () => npcs.actor('heins', false);
  const post = level.anchor('ud_lift_katie')!;
  const panel = level.anchor('ud_lift_panel')!.pos;
  const doors = level.anchor('ud_lift_focus')!.pos;
  const jay = level.anchor('ud_lift_jay')!.pos;
  const lobby = level.roomGroup('U18')!;
  const bridge = level.roomGroup('U17')!;
  const button = lobby.getObjectByName('ud_lift_call')!;
  const seam = lobby.getObjectByName('ud_lift_seam')!;
  const goal = new THREE.Vector3(Infinity, 0, 0);
  const listener = new THREE.Vector3();
  let beat: Beat = 'walk';
  let elapsed = 0;
  let rise = 0;
  let deck = 2;
  let called = false;
  let atLift = !!f.ud_landing;
  let pending = 0;
  let disposed = false;
  let unlock: (() => void) | null = null;

  function enter(next: Beat) {
    beat = next;
    elapsed = 0;
  }

  // The bridge PA follows Jay through the cut. Local lines still come from Katie and
  // the passengers' count comes from the intercom at the call station.
  function walkSpeaker() {
    if (level.currentRoomId() === 'U18') return panel;
    listener.set(p.x, 4 + PLAYER_TUNING.eyeHeight, p.z);
    return level.paSpeakerAt(listener) ?? listener;
  }
  function talk(lines: string[], completedFlag?: 'ud_window_talk' | 'ud_contact_clear') {
    for (const line of lines) {
      pending++;
      const follow = completedFlag === 'ud_contact_clear';
      const at = follow ? walkSpeaker : () => line === 'lift_two' ? panel : katie()?.position ?? null;
      void speech.say('ud_' + line, { channel, at, follow }).done.then(reason => {
        if (disposed) return;
        pending--;
        if (!pending && completedFlag && reason === 'finished') f[completedFlag] = true;
      });
    }
  }
  function hold() {
    unlock = player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, channel);
  }
  function setDeck(n: number) {
    deck = n;
    for (let i = 2; i <= 9; i++) {
      lobby.getObjectByName('ud_deck_' + i)!.visible = i === n;
      bridge.getObjectByName('ud_return_' + i)!.visible = i === n;
      bridge.getObjectByName('ud_far_' + i)!.visible = i === n;
    }
  }
  function lead(pos: THREE.Vector3, yaw: number, speed = 3.2) {
    const actor = katie();
    if (!actor || (goal.distanceToSquared(pos) < 0.04 && (actor.moving || actor.position.distanceToSquared(pos) < 0.16))) return;
    goal.copy(pos);
    void actor.moveTo(pos, { speed, yaw });
  }
  function join() {
    // Older landing saves and the ud_lift jump already have a working call station.
    if (f.ud_landing) f.ud_window_talk = f.ud_contact_clear = true;
    setDeck(f.ud_car_up || f.ud_contact_clear || f.ud_window_talk ? 9 : 2);
    const inHall = atLift || (f.ud_crossed && p.z > 42);
    const at = inHall ? post.pos : f.ud_rail ? point(79.21, THREE.MathUtils.clamp(p.z + 1.8, 6.6, 40)) : point(68, 7.65);
    void npcs.command('spawn', { npc: 'heins', kind: 'heins', at: at.toArray() });
    if (f.ud_rail) katie()?.place(at, inHall ? post.yaw : Math.PI);
    level.setDoor(muster, f.ud_rail ? 'locked' : 'open');
    level.setDoor(rail, f.ud_crossed ? 'locked' : 'open');
    level.setDoor(landing, f.ud_crossed ? 'open' : 'locked');
    o.signal(atLift ? 'lift' : 'rail');
    if (!f.ud_rail) talk(['return_katie', 'return_jay', 'return_rail']);
  }

  function walkingDialogue(dt: number) {
    if (deck < 9) {
      rise += dt;
      if (rise >= 0.5) {
        rise = 0;
        setDeck(deck + 1);
        if (deck === 9) {
          f.ud_car_up = true;
          o.sound('wingRadioBlip', walkSpeaker().clone());
        }
      }
    }
    if (pending || f.ud_contact_clear) return;
    if (!f.ud_window_talk) {
      if (p.z > 6 || f.ud_crossed) talk(commons, 'ud_window_talk');
    } else if (deck === 9) talk(repair, 'ud_contact_clear');
  }

  function descend() {
    hold();
    enter('descent');
    void player.walkTo(jay, 1.95);
    player.frameView(doors, { duration: 1.4, give: 9, zoom: 1.14 });
    talk(['lift_both', 'lift_two']);
  }
  function walk(dt: number) {
    const room = level.currentRoomId();
    if (!f.ud_rail && room === 'U17') {
      f.ud_rail = true;
      level.setDoor(muster, 'locked');
      o.checkpoint('cp_ud_rail', 'Rail Walkway');
    }
    if (!f.ud_rail) {
      if ((katie()?.position.z ?? 7) > 5.45) lead(point(68, 4.92), -Math.PI / 2);
      else lead(point(79.65, 4), Math.PI);
      return;
    }

    if (room === 'U17' || room === 'U18') walkingDialogue(dt);
    if (!f.ud_crossed) {
      if (room !== 'U17') {
        lead(point(79.65, 4), Math.PI);
        return;
      }
      lead(point(79.21, Math.max(6.6, Math.round(p.z) + 2)), Math.PI, 3.8);
      if (p.z < 29) return;
      hold();
      enter('crossing');
      o.fade(1, 0.55);
      return;
    }
    if (room === 'U18' && !atLift) {
      atLift = true;
      o.signal('lift');
    }
    if (atLift || p.z >= 39) lead(post.pos, post.yaw, 3.8);
    else lead(point(79.21, Math.max(6.6, Math.round(p.z) + 2)), Math.PI, 3.8);

    // A fast player may call and go back to the windows. Don't start the shot
    // there or commit a checkpoint that would silently skip unfinished lines.
    if (room !== 'U18' || !f.ud_contact_clear) return;
    if (!f.ud_landing) {
      f.ud_landing = true;
      o.checkpoint('cp_ud_lift', 'Lift 01 Landing');
    }
    if (called) descend();
  }

  function crossing() {
    if (elapsed < 0.68) return;
    if (!f.ud_crossed) {
      f.ud_crossed = true;
      // The same bays stand for the far end of the line. The long-distance
      // sign is behind Jay. The final distance plate is still ahead of him.
      player.placeAtEye(new THREE.Vector3(80.26, 4 + PLAYER_TUNING.eyeHeight, 9.4), Math.PI);
      katie()?.place(point(79.21, 11.2), Math.PI);
      level.setDoor(muster, 'locked');
      level.setDoor(rail, 'locked');
      level.setDoor(landing, 'open');
      o.sound('railCreak', point(82, 11));
    }
    if (elapsed >= 1.35) {
      o.fade(0, 0.62);
      unlock?.();
      unlock = null;
      enter('walk');
    }
  }

  const removePanel = o.interactions.add({
    id: 'ud_call_lift',
    prompt: 'Call Lift 01',
    box: { min: [panel.x - 0.24, panel.y - 0.24, panel.z - 0.12], max: [panel.x + 0.24, panel.y + 0.52, panel.z + 0.1] },
    enabled: () => beat === 'walk' && atLift && !called && player.alive && level.currentRoomId() === 'U18',
    use() {
      if (beat !== 'walk' || called || disposed) return;
      called = true;
      o.signal('arrival');
      button.visible = false;
      o.sound('signalsDeadButton', panel);
      if (f.ud_landing) descend();
    },
  });
  seam.visible = false;
  button.visible = true;
  join();

  return {
    update(dt: number) {
      if (disposed || !player.alive) return;
      elapsed += dt;
      switch (beat) {
        case 'walk': walk(dt); break;
        case 'crossing': crossing(); break;
        case 'descent':
          lead(post.pos, post.yaw);
          if (elapsed < (deck === 3 ? 1.35 : 0.83)) return;
          setDeck(deck - 1);
          elapsed = 0;
          o.sound('conservatoryShaftBang', doors);
          events.emit('camera:shake', { amount: deck === 2 ? 0.36 : 0.15, seconds: 0.28 });
          if (deck === 2) {
            enter('arrived');
            player.cancelWalk();
            level.setLight('ud_lift_wash', 'steady', '#ffedc4');
          }
          break;
        case 'arrived':
          if (pending) return;
          seam.visible = true;
          player.frameView(doors, { duration: 0.8, give: 4, zoom: 1.38 });
          o.sound('wingRadioBlip', panel);
          talk(['lift_signal', 'lift_request', 'tag_answer']);
          enter('answer');
          break;
        case 'answer':
          if (pending) return;
          o.sound('signalsHaleLock', doors);
          o.fade(1, 0.56);
          enter('black');
          break;
        case 'black':
          if (elapsed >= 1.3) {
            enter('done');
            advance();
          }
          break;
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      removePanel();
      speech.stopChannel(channel);
      if (unlock) {
        player.cancelWalk();
        player.frameView(null);
        unlock();
        if (beat !== 'done') o.fade(0, 0);
      }
      level.setLight('ud_lift_wash', 'steady', 'none');
      setDeck(9);
      seam.visible = false;
      button.visible = true;
      void npcs.command('despawn', { npc: 'heins' });
    },
  };
}
