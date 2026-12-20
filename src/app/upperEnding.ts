import * as THREE from 'three';
import { PLAYER_TUNING } from '../actors/player.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';

const channel = 'ud_ending';
const muster = 'D_U16_U03';
const rail = 'D_U16_U17';
const landing = 'D_U17_U18';
const point = (x: number, z: number) => new THREE.Vector3(x, 4, z);
const repair = ['lift_fault', 'lift_hold', 'lift_tool', 'lift_clear'];
const commons = ['rail_jay', 'rail_where', 'rail_window', 'rail_know', 'rail_knew', 'rail_katie', 'rail_told', 'rail_late'];

type Beat = 'walk' | 'descent' | 'arrived' | 'answer' | 'black' | 'done';

/** Created after the Operations reader accepts the card. Only completed conversations survive a save. */
export function wireUpperEnding(o: UpperSession, advance: () => void) {
  const { level, npcs, player, speech, events } = o;
  const f = o.game.flags;
  const p = player.body;
  const katie = () => npcs.actor('heins', false);
  const post = level.anchor('ud_lift_katie')!;
  const panel = level.anchor('ud_lift_panel')!.pos;
  const doors = level.anchor('ud_lift_focus')!.pos;
  const lobby = level.roomGroup('U18')!;
  const bridge = level.roomGroup('U17')!;
  const button = lobby.getObjectByName('ud_lift_call')!;
  const seam = lobby.getObjectByName('ud_lift_seam')!;
  const goal = new THREE.Vector3(Infinity, 0, 0);
  const entrance = point(79.21, 6.6);
  const inside = point(68, 4.65);
  const listener = new THREE.Vector3();
  let beat: Beat = 'walk';
  let elapsed = 0;
  let rise = 0;
  let deck = 2;
  let called = false;
  let atLift = !!f.ud_landing;
  let pending = 0;
  let disposed = false;
  let quiet = 0;
  let reunion = (!f.ud_rail || !!f.ud_reunion_pending) && !f.ud_rejoined;
  let crossingMuster = !f.ud_rail;
  let reaction = 0;
  let catchUp = 0;
  const jay = new Set(['return_jay', 'return_no', 'rail_jay', 'rail_window', 'rail_knew', 'rail_told',
    'rail_late', 'lift_doc', 'lift_back', 'lift_request', 'lift_what']);
  const car = new Set(['lift_two', 'lift_yours', 'lift_relay', 'lift_distress', 'lift_vessel', 'lift_answering', 'lift_bay']);

  function enter(next: Beat) {
    beat = next;
    elapsed = 0;
  }

  // The bridge PA follows Jay to the landing. Local lines still come from Katie and
  // the passengers' count comes from the intercom at the call station.
  function walkSpeaker() {
    if (level.currentRoomId() === 'U18') return panel;
    listener.set(p.x, 4 + PLAYER_TUNING.eyeHeight, p.z);
    return level.paSpeakerAt(listener) ?? listener;
  }
  function talk(lines: string[], completedFlag?: 'ud_rejoined' | 'ud_window_talk' | 'ud_contact_clear') {
    let interrupted = false;
    for (const line of lines) {
      pending++;
      const follow = completedFlag === 'ud_contact_clear';
      const at = jay.has(line) ? () => p : follow ? walkSpeaker : car.has(line) ? () => panel : () => katie()?.position ?? null;
      void speech.say('ud_' + line, { channel, at, follow }).done.then(reason => {
        if (disposed) return;
        if (reason === 'stopped') interrupted = true;
        if (line === 'rail_knew' && !interrupted) o.score('rail');
        pending--;
        if (!pending && completedFlag && !interrupted) {
          f[completedFlag] = true;
          if (completedFlag === 'ud_rejoined') delete f.ud_reunion_pending;
          quiet = completedFlag === 'ud_window_talk' ? 4.8 : 1.5;
        }
      });
    }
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
    const inHall = atLift || (f.ud_rail && p.z > 42);
    const at = inHall ? post.pos : f.ud_rail ? point(79.21, THREE.MathUtils.clamp(p.z + 1.8, 6.6, 40)) : point(68, 7.65);
    void npcs.command('spawn', { npc: 'heins', kind: 'heins', at: at.toArray() });
    if (f.ud_rail) katie()?.place(at, inHall ? post.yaw : Math.PI);
    level.setDoor(muster, f.ud_rail ? 'locked' : 'open');
    level.setDoor(rail, 'open');
    level.setDoor(landing, 'open');
    o.signal(atLift ? 'lift' : 'rail');
    if (reunion) o.sound('footPlate', at, 1.2);
    if (crossingMuster) lead(inside, 0, 2.8);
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
    if (pending || quiet > 0 || reunion || f.ud_contact_clear) return;
    if (!f.ud_window_talk) {
      if (p.z <= 6) return;
      // A sprint or a restored position can put Jay beyond the last speaker's
      // hearing radius. Let Katie catch up before queuing his first line.
      const companion = katie();
      const distance = companion ? Math.hypot(companion.position.x - p.x, companion.position.z - p.z) : Infinity;
      catchUp += dt;
      if (distance <= 7 || catchUp >= 14) talk(commons, 'ud_window_talk');
    } else if (deck === 9) talk(repair, 'ud_contact_clear');
  }

  function descend() {
    enter('descent');
    talk(['lift_both', 'lift_two', 'lift_doc', 'lift_yours']);
  }
  function walk(dt: number) {
    const room = level.currentRoomId();
    quiet -= dt;
    // The desk response can finish after Jay has already made the turn.
    // Keep the threshold open until Katie's capsule clears its sliding leaf.
    if (crossingMuster) {
      const actor = katie();
      if (actor && actor.position.z > 5.2) {
        lead(inside, 0, 2.8);
        return;
      }
      crossingMuster = false;
    }
    const onWalk = room === 'U17' || room === 'U18';
    const companion = katie();
    const withinCall = companion && Math.hypot(companion.position.x - p.x, companion.position.z - p.z) <= 7;
    if (reunion && elapsed >= 1.15 && (!onWalk || withinCall || elapsed >= 15)) {
      reunion = false;
      o.sound('footPlate', companion?.position ?? entrance);
      talk(['return_katie', 'return_jay', 'return_rail', 'return_no'], 'ud_rejoined');
    }
    if (!f.ud_rail && onWalk) {
      f.ud_rail = true;
      if (!f.ud_rejoined) f.ud_reunion_pending = true;
      level.setDoor(muster, 'locked');
      o.checkpoint('cp_ud_rail', 'Rail Walkway');
    }
    if (onWalk) walkingDialogue(dt);
    // Wait for Jay just past the turn out of Operations. Otherwise a look around
    // the duty desk sends Katie the length of the walk before their first line.
    if (!f.ud_rail) {
      lead(entrance, 0);
      return;
    }
    // Keep her on the poster side on both stretches, including stops to listen
    // to the repair over the PA. Let her go ahead to the call station at the end.
    const alongside = room === 'U17' && p.z < 39;
    if (alongside) {
      const ahead = THREE.MathUtils.clamp(p.z + 1.7, entrance.z, 40);
      if (Math.abs(goal.z - ahead) > 0.85) lead(point(entrance.x, ahead), Math.PI, Math.abs((katie()?.position.z ?? 0) - ahead) > 4 ? 5.8 : 2.65);
    } else if (room === 'U16') {
      lead(point(THREE.MathUtils.clamp(p.x, 66, 77), 4.65), Math.PI);
    }
    if (room === 'U18' && !atLift) {
      atLift = true;
      o.signal('lift');
    }
    if (!alongside && room !== 'U16') {
      const behind = p.z - (katie()?.position.z ?? p.z);
      lead(post.pos, post.yaw, behind > 4 ? 5.8 : 3.2);
    }

    // A fast player may call and go back to the windows. Don't start the descent
    // there or commit a checkpoint that would silently skip unfinished lines.
    if (room !== 'U18' || !f.ud_contact_clear) return;
    if (!f.ud_landing) {
      f.ud_landing = true;
      o.checkpoint('cp_ud_lift', 'Lift 01 Landing');
    }
    if (called) descend();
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
        case 'descent':
          lead(post.pos, post.yaw);
          if (elapsed < (deck === 3 ? 1.35 : 0.83)) return;
          setDeck(deck - 1);
          elapsed = 0;
          o.sound('conservatoryShaftBang', doors);
          events.emit('camera:shake', { amount: deck === 2 ? 0.36 : 0.15, seconds: 0.28 });
          if (deck === 2) {
            enter('arrived');
            level.setLight('ud_lift_wash', 'steady', '#ffedc4');
          }
          break;
        case 'arrived':
          if (pending) return;
          seam.visible = true;
          o.sound('wingRadioBlip', panel);
          talk(['lift_relay', 'lift_back', 'lift_distress', 'lift_vessel', 'lift_here', 'lift_answering',
            'lift_signal', 'lift_request', 'tag_answer', 'lift_what', 'lift_bay']);
          enter('answer');
          break;
        case 'answer':
          if (pending) return;
          reaction += dt;
          if (reaction < 1.85) return;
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
      if (beat !== 'done') o.fade(0, 0);
      level.setLight('ud_lift_wash', 'steady', 'none');
      setDeck(9);
      seam.visible = false;
      button.visible = true;
      void npcs.command('despawn', { npc: 'heins' });
    },
  };
}
