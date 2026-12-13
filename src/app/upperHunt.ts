import * as THREE from 'three';
import type { P3 } from '../ai/nav.ts';
import { PLANT_DOORS } from '../world/setpieces/priyaArmFight.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import { dropAccessCard } from '../world/setpieces/upper/huntCard.ts';
import type { UpperSession } from './upperDeck.ts';

type Phase = 'laundry' | 'entry' | 'ambush' | 'arm' | 'tear' | 'chest' | 'retreat' | 'pursuit'
  | 'quiet' | 'eye' | 'turn' | 'rage' | 'card' | 'power' | 'done';
const channel = 'ud_hunt';
const service = 'D_U12_U13';
const plantNorth = 'D_U13_U14_N';
const lock = 'D_U13_U15';
const operations = 'D_U15_U16';
const point = (x: number, z: number, y = 4) => new THREE.Vector3(x, y, z);
const vec = ({ x, y, z }: P3) => new THREE.Vector3(x, y, z);
/** The access reader beside the Operations Lock, where Priya swipes her stolen card. */
const lockReader = point(53.6, -13.3, 5.1);
const laundryPriya = point(26.2, -25, 5.55);
const reader = point(72.75, -4, 5.1);
/** The radio call from Arrival, in order. It opens with Priya taking the shortcut. */
const callLines = ['shortcut', 'patch', 'mina_04', 'mina_05', 'mina_06', 'mina_07', 'mina_08', 'mina_09'];
/** Okafor answers Priya's second call on reflex, Jay speaks, then Okafor again. */
const laundryLines = ['hear', 'doc', 'know'];
const lureGap = 12;
/** Priya cuts across the route this long after her swipe, so the open lock reads first. */
const cutAcross = 2.5;
const atEye = point(63, -8.3, 4.54);
const distance = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.z - b.z);
const armThreshold = 165;
const chestThreshold = 210;
// The variant scales each individual part, including the torso, to five times base health.
const headBaseHp = 92;

/** The campaign owns this encounter. The standalone arm fight stays dormant during an upper:visit. */
export function wireUpperHunt(o: UpperSession, advance: () => void) {
  const { level, events, speech, player, interactions } = o;
  const flags = o.game.flags;
  const p = player.body;
  const cleanup: (() => void)[] = [];
  let phase: Phase = 'laundry';
  let elapsed = 0;
  let total = 0;
  let lastLure = -Infinity;
  let damage = 0;
  let pending = 0;
  let actor: SetPieceEnemy | null = null;
  let card: ReturnType<typeof dropAccessCard> | null = null;
  let unlock: (() => void) | null = null;
  let entered = false;
  let coffee = false;
  let clouded = false;
  let lastPulse = 0;
  let nextStep = Infinity;
  let pausedUntil = 0;
  let disposed = false;
  let behindLaundry = false;
  let heard = false;
  let calling = false;
  let returnAt = 0;

  function clearLaundry() {
    if (!behindLaundry) return;
    behindLaundry = false;
    void o.npcs.command('despawn', { npc: 'priya' });
  }

  function enter(next: Phase, objective?: string) {
    phase = next;
    elapsed = 0;
    if (objective) o.signal(objective);
  }
  // A single story lane. Ending a phase never stops a take, even on a fast run.
  function say(name: string, source?: THREE.Vector3) {
    pending++;
    const id = source ? name : 'ud_hunt_' + name;
    void speech.say(id, { channel, ...(source ? { at: () => source } : {}) }).done.then(() => pending--);
  }
  function lure(n: number, from: THREE.Vector3) {
    if (pending || total - lastLure < lureGap || actor?.attacking()) return;
    lastLure = total;
    say('armfight_priya_0' + n, from);
  }
  function controls() {
    // Nobody resets the north feed in the campaign. Priya opens the lock with her card.
    events.emit('upper:power', { breaker: false, lift: !!flags.ud_lift_power });
  }
  function clearActor() {
    if (actor?.alive) actor.remove();
    actor = null;
    damage = 0;
    pausedUntil = 0;
  }
  function spawn(model: 'arm' | 'chest' | 'head', at: P3, id: string) {
    const next = o.enemies.spawn('priyaArm', at, Math.atan2(at.x - p.x, at.z - p.z), {
      look: 'priya', model: 'priya_' + model, id: 'ud_hunt_' + id,
      ...(model === 'head' ? { hp: headBaseHp } : {}),
    });
    if (!next) return null;
    clearActor();
    actor = next;
    return next;
  }
  function charge(speed: number) {
    actor?.errand(null);
    actor?.hunt(speed);
    lastPulse = total;
  }
  function release() {
    if (!unlock) return;
    unlock();
    unlock = null;
    player.frameView(null);
  }
  function rupture(head: boolean) {
    if (!actor) return;
    const at = vec(actor.head());
    if (!head) at.y -= 0.36;
    o.burst(at);
    o.sound(head ? 'kill_burst' : 'kill_tear', at);
    events.emit('camera:shake', { amount: head ? 0.31 : 0.17, seconds: 0.34 });
  }
  function dropCard() {
    const at = point(Number(flags.ud_drop_x), Number(flags.ud_drop_z), Number(flags.ud_drop_y));
    card = dropAccessCard(level.roomGroup('U16')!, at, interactions, () => {
      if (phase !== 'card') return;
      flags.ud_card = true;
      card?.dispose();
      card = null;
      o.sound('relayClick', at);
      level.setLight('ud_ops_desk_lamp', 'steady', '#ffcd86');
      enter('power', 'power');
      say('desk');
    });
    enter('card', 'card');
  }

  cleanup.push(
    events.on('enemy:hit', ({ id, amount }) => {
      if (actor?.id === id) damage += amount;
    }),
    events.on('player:died', release),
    events.on('speech:started', ({ id }) => {
      if (id === 'ud_hunt_mina_04') nextStep = total + 1.5;
      if (id === 'ud_hunt_mina_07') nextStep = Infinity;
    }),
    events.on('speech:ended', ({ id, reason }) => {
      if (id === 'ud_hunt_mina_07' && reason === 'finished') o.sound('r16MonsterRoarBlackout', vec(p));
    }),
    interactions.add({
      id: 'ud_lift_power',
      prompt: 'Swipe card to power LIFT 01',
      box: { min: [72.43, 4.6, -4.68], max: [73.1, 5.68, -3.32] },
      hold: 0.55,
      enabled: () => phase === 'power' && !!flags.ud_card,
      use() {
        flags.ud_lift_power = true;
        o.sound('signalsPowerUp', reader);
        level.setLight('ud_ops_board_s', 'steady', '#99ffdc');
        controls();
        enter('done');
      },
    }),
  );

  /** The way Priya opened. `ud_breaker` keeps its name so older saves and the jumps read the lock as open. */
  function openShortcut() {
    flags.ud_breaker = true;
    level.setDoor(plantNorth, 'open');
    level.setDoor(lock, 'open');
    level.setLight('ud_u13_north', 'steady', 'none');
    level.setLight('ud_u13_east', 'steady', '#83efcf');
  }
  function playCall() {
    calling = true;
    for (const line of callLines) say(line);
  }
  /** The chase runs under the call. Jay can reach the lock and Operations before the radio falls quiet. */
  function startCall(live: boolean) {
    enter('pursuit', 'lock');
    openShortcut();
    if (live) {
      o.sound('relayClick', lockReader);
      // A death during the pursuit replays the call, not the Plant Room fight.
      o.checkpoint('cp_ud_ring', 'Operations shortcut');
    }
    returnAt = total + cutAcross;
    playCall();
  }
  // Save the completed call once. A restore at the lock must never replay half a line.
  function endCall() {
    calling = false;
    nextStep = Infinity;
    flags.ud_patch = true;
    level.setLight('ud_u13_south', 'off');
    if (flags.ud_lock) o.checkpoint('cp_ud_lock', 'Operations Lock');
    else o.checkpoint('cp_ud_ring', 'Operations shortcut');
  }
  function restore() {
    controls();
    if (!flags.ud_guided) {
      behindLaundry = true;
      void o.npcs.command('spawn', {
        npc: 'priya', kind: 'priya', at: 'anchor:ud_laundry_priya', model: 'priya_arm', pose: 'priya_blade_stance',
      });
    }
    level.setDoor(service, flags.ud_guided ? 'open' : 'locked');
    if (flags.ud_lock || !(flags.ud_driven || flags.ud_patch)) level.setDoor(lock, 'locked');
    level.setDoor(operations, flags.ud_lock ? 'open' : 'locked');
    level.setDoor('D_U09_U13', 'locked');
    if (flags.ud_lift_power) enter('done');
    else if (flags.ud_card) enter('power', 'power');
    else if (flags.ud_defeated) dropCard();
    else if (flags.ud_lock) {
      enter('quiet', 'finish');
      // A save made past the lock before the radio fell quiet hears the call again, and the eye waits for it.
      if (flags.ud_driven && !flags.ud_patch) playCall();
    } else if (flags.ud_patch) {
      // The call was heard. Older saves waiting at the north breaker find the shortcut open instead.
      openShortcut();
      enter('pursuit', 'lock');
    } else if (flags.ud_driven) startCall(false);
    else if (flags.ud_guided) {
      level.setDoor('D_U13_U14_W', 'open');
      enter('entry', 'plant');
    } else {
      enter('laundry', 'plant');
      level.setLight('ud_u12_far_lamp', 'flicker');
      lure(1, point(16, -22, 5.55));
      say('relay');
      say('guide');
    }
  }
  restore();

  function plant(room: string | null) {
    if (phase === 'laundry') {
      if (pending) return;
      if (!heard) {
        // Her second call always plays before the fight, after the relay and guide, and well clear of the first.
        if (total - lastLure < lureGap) return;
        heard = true;
        lastLure = total;
        say('armfight_priya_02', laundryPriya);
        for (const line of laundryLines) say(line);
        return;
      }
      flags.ud_guided = true;
      level.setLight('ud_u12_far_lamp', 'steady');
      level.setDoor(service, 'open');
      level.setDoor('D_U13_U14_W', 'open');
      enter('entry');
    }
    if (phase === 'entry') {
      if (!entered && (room === 'U13' || room === 'U14')) {
        entered = true;
        clearLaundry();
        say('watch');
        o.checkpoint('cp_ud_plant', 'Service corridors');
      }
      if (room === 'U13' && entered && !pending && !coffee && total - lastLure >= lureGap) {
        lure(3, point(52, -12, 5.55));
        coffee = true;
      }
      if (room !== 'U14' || pending) return;
      // Come through a different opening, preferring the lane outside Jay's view.
      const rank = (d: typeof PLANT_DOORS[number]) =>
        distance(p, d.inside) + (level.seenByPlayer(d.centre, 1) ? 0 : 6);
      const door = PLANT_DOORS.reduce((best, d) => rank(d) > rank(best) ? d : best);
      const priya = spawn('arm', door.outside, 'plant');
      if (!priya) return;
      for (const d of PLANT_DOORS) level.setDoor(d.id, d === door ? 'open' : 'closed');
      priya.errand(door.inside, 1.55, p);
      o.sound('metalKnock', vec(door.centre));
      enter('ambush', 'survive');
      return;
    }
    if (!actor) return;
    if (phase === 'ambush' && elapsed > 2.5) {
      say('listen');
      actor.errand(actor.feet(), 1, p);
      enter('arm');
    } else if (phase === 'arm') {
      if (damage >= armThreshold || !actor.alive) {
        actor.errand(actor.feet(), 1, p);
        level.setLight('ud_u14_b', 'flicker');
        o.sound('kill_crunch', vec(actor.head()));
        enter('tear');
      } else if (elapsed > 1.6 && total - lastPulse > 3) charge(4);
    } else if (phase === 'tear' && elapsed >= 0.55) {
      if (!spawn('chest', actor.feet(), 'ribs')) return;
      rupture(false);
      charge(3.8);
      enter('chest');
    } else if (phase === 'chest') {
      if (damage >= chestThreshold || !actor.alive) {
        actor.errand(point(52, -12), 4.6);
        level.setDoor('D_U13_U14_E', 'open');
        level.setLight('ud_u14_b', 'steady');
        enter('retreat');
      } else if (total - lastPulse > 3) charge(4.4);
    } else if (phase === 'retreat') {
      if (elapsed < 1.2 || (elapsed < 6 && level.seenByPlayer(actor.head(), 0.5))) return;
      if (!level.seenByPlayer(actor.head(), 0.5)) lure(coffee ? 4 : 3, point(36, -20, 5.55));
      flags.ud_driven = true;
      clearActor();
      level.setDoor('D_U13_U14_E', 'closed');
      startCall(true);
    }
  }

  function ring() {
    if (p.x > 54.85 && p.z < -10 && p.z > -14) {
      flags.ud_lock = true;
      clearActor();
      level.setDoor(lock, 'locked');
      level.setDoor(operations, 'open');
      o.sound('floodDoorSlam', point(54, -12));
      enter('quiet', 'finish');
      if (!calling) o.checkpoint('cp_ud_lock', 'Operations Lock');
      return;
    }
    if (!actor) {
      if (total < returnAt) return;
      // Cut across the route to the lock from the blind end of the ring.
      const east = point(52, -19);
      const west = point(36, -20);
      const at = distance(p, east) > 7 && !level.seenByPlayer(east, 1) ? east : west;
      if (!spawn('chest', at, 'ring')) return;
      o.sound('metalKnock', at);
      charge(3.6);
    } else if (damage > 135 && total >= pausedUntil) {
      // Enough time to pass her at a junction and make for the lock.
      actor.errand(actor.feet(), 1, p);
      pausedUntil = total + 2.5;
      damage = 0;
    } else if (total >= pausedUntil && (pausedUntil || total - lastPulse > 2.8)) {
      pausedUntil = 0;
      charge(3.9);
    }
  }

  function finale(room: string | null) {
    if (phase === 'quiet') {
      if (!actor) {
        const priya = spawn('chest', atEye, 'eye');
        if (!priya) return;
        priya.errand(atEye, 1, p);
      }
      // The eye holds Jay's view, so it waits for the call to finish rather than talk over it.
      if (!actor || room !== 'U16' || p.x < 59.3 || pending) return;
      level.setDoor(operations, 'locked');
      unlock = player.control.push({ move: 'locked', look: 'clamped', weapons: false, interact: false }, 'ud_eye');
      const focus = vec(actor.head());
      player.frameView(focus, {
        duration: 0.85, give: 1, hold: 6, returnTime: 0.35, zoom: 7,
        follow(out) {
          if (!actor) return false;
          out.copy(actor.head());
          return true;
        },
      });
      say('last');
      enter('eye');
    }
    if (!actor) return;
    if (phase === 'eye') {
      if (!clouded && elapsed >= 1.85) {
        clouded = true;
        o.cloudEye(actor.id, 1.25);
      }
      if (pending || elapsed < 3.65) return;
      o.sound('fleshTear', vec(actor.head()));
      level.setLight('ud_ops_pendant_nw', 'flicker');
      enter('turn');
    } else if (phase === 'turn' && elapsed > 0.45) {
      const head = spawn('head', actor.feet(), 'head');
      if (!head) return;
      head.errand(head.feet(), 1, p);
      rupture(true);
      enter('rage');
    } else if (phase === 'rage') {
      if (unlock && elapsed > 0.65) {
        release();
        level.setLight('ud_ops_pendant_nw', 'steady');
        say('finish');
        pausedUntil = total + 1.25;
      }
      if (!actor.alive) {
        // Save the exact drop independent of the transient enemy and its death animation.
        const spot = vec(actor.feet());
        flags.ud_defeated = true;
        flags.ud_drop_x = spot.x;
        flags.ud_drop_y = spot.y;
        flags.ud_drop_z = spot.z;
        actor = null;
        dropCard();
      } else if (!unlock && total >= pausedUntil && (pausedUntil || total - lastPulse > 2.2)) {
        pausedUntil = 0;
        charge(5.1);
      }
    }
  }

  let handedOff = false;
  return {
    stage: () => phase,
    update(dt: number) {
      if (disposed || !player.alive || handedOff) return;
      elapsed += dt;
      total += dt;
      if (calling) {
        if (total >= nextStep) {
          o.sound('juggernautStep', vec(p));
          nextStep = total + 0.82;
        }
        if (!pending) endCall();
      }
      const room = level.currentRoomId();
      switch (phase) {
        case 'pursuit':
          ring();
          break;
        case 'quiet':
        case 'eye':
        case 'turn':
        case 'rage':
          finale(room);
          break;
        case 'card':
          card?.update(total);
          break;
        case 'power':
          break;
        case 'done':
          if (pending) return;
          handedOff = true;
          advance();
          break;
        default:
          plant(room);
      }
    },
    dispose() {
      disposed = true;
      clearLaundry();
      for (const off of cleanup) off();
      release();
      clearActor();
      card?.dispose();
      speech.stopChannel(channel);
    },
  };
}
