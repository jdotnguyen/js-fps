import { REGIONS, type Region, type SeverableRegion } from '../actors/skeleton.ts';
import * as THREE from 'three';
import { DEFAULT_MOTOR, resolveHorizontal } from '../actors/motor.ts';
import { STEAM_RADIUS } from '../world/kit/upperSteam.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import { dropAccessCard } from '../world/setpieces/upper/huntCard.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { plantCrew } from './upperPlant.ts';
import { showUpperPower, wireUpperPower } from './upperPower.ts';
import { powerState } from '../game/upperPower.ts';
import { restoreDrive, wireUpperAnnex } from './upperAnnex.ts';
import { restoreServices } from './upperServices.ts';

type Phase = 'laundry' | 'card' | 'plant' | 'annex' | 'motor' | 'lock' | 'power' | 'done';
const channel = 'ud_hunt';
const service = 'D_U12_U13';
const washroom = 'D_U09_U13';
const lock = 'D_U13_U15';
const operations = 'D_U15_U16';
const callLines = ['patch', 'mina_04', 'mina_05', 'mina_06', 'mina_07', 'mina_08', 'mina_09'];

function restorePassage(o: UpperSession) {
  const { level, game: { flags } } = o;
  o.events.emit('upper:steam', { isolated: !!flags.ud_isolated });
  level.setDoor('D_U06_U09', 'open');
  level.setDoor('D_U06_U11', flags.ud_open ? 'open' : 'locked');
  level.setDoor(washroom, flags.ud_shortcut ? 'open' : 'locked');
  if (flags.ud_shortcut) level.setLight('ud_u09_service', 'steady', '#83efcf');
  showUpperPower(o);
}

/** Manual saves can follow the swipe back into an earlier room. Restore the
 * physical route without restarting any fights, speeches or objectives. */
export function restorePoweredRoute(o: UpperSession) {
  const { level, game: { flags } } = o;
  flags.ud_card = flags.ud_motor = flags.ud_driven = true;
  restorePassage(o);
  restoreServices(o);
  restoreDrive(o);
  for (const door of [service, 'D_U13_U14_W', 'D_U13_U14_N', 'D_U13_U14_E', lock, operations]) {
    level.setDoor(door, 'open');
  }
  level.setLight('ud_u12_far_lamp', 'steady');
  level.setLight('ud_u13_east', 'steady', '#83efcf');
  level.setLight('ud_ops_desk_lamp', 'steady', '#ffcd86');
}

/** The campaign owns the Laundry encounter. The standalone Plant prototype stays dormant. */
export function wireUpperHunt(o: UpperSession, advance: () => void) {
  const { level, events, speech, player, interactions } = o;
  const flags = o.game.flags;
  const p = player.body;
  const crew = plantCrew(o);
  const jets = level.source.rooms.find(room => room.id === 'U14')?.props
    ?.filter(prop => prop.kit === 'ud_steam_trap').map(prop => new THREE.Vector3(...prop.pos)) ?? [];
  let phase: Phase = 'laundry';
  let total = 0;
  let pending = 0;
  let actor: SetPieceEnemy | null = null;
  let card: ReturnType<typeof dropAccessCard> | null = null;
  let greeted = false;
  let form = flags.ud_form === 2 ? 2 : flags.ud_form === 1 ? 1 : 0;
  let shotDamage = 0;
  let headLost = false;
  let changedAt = -Infinity;
  let awaitingModel = false;
  let hint = -Infinity;
  const models = ['priya_arm', 'priya_chest', 'priya_head'] as const;
  let charging = false;
  let nextRush = 0;
  let nextBurn = 0;
  let nextStep = Infinity;
  let calling = false;
  let disposed = false;
  let handedOff = false;
  let restoring = true;

  function enter(next: Phase) {
    phase = next;
    if (!restoring && next !== 'done') o.signal(next);
  }
  function say(line: string) {
    pending++;
    const local = line.startsWith('armfight_');
    void speech.say(local ? line : 'ud_hunt_' + line, {
      channel,
      ...(local ? { reflection: 0.72, at: () => actor ? new THREE.Vector3().copy(actor.head()) : null } : {}),
    }).done.then(() => pending--);
  }
  const annex = wireUpperAnnex(o, () => {
    showUpperPower(o);
    if (!flags.ud_motor) o.checkpoint('cp_ud_sump', 'Sump running · Lower crossing open');
  }, () => {
    openLock();
    o.checkpoint('cp_ud_motor', 'Motor online · Follow the green lights');
  });

  function spawn(previous?: SetPieceEnemy) {
    const at = level.anchor('ud_laundry_priya')!;
    const pos = previous?.feet() ?? (typeof flags.ud_px === 'number'
      ? new THREE.Vector3(flags.ud_px, 4, Number(flags.ud_pz)) : at.pos);
    const missingLimbs: SeverableRegion[] = [];
    const parts: Partial<Record<Region, number>> = {};
    for (const part of REGIONS) {
      if (part === 'head' && form === 2) continue;
      const hp = flags['ud_part_' + part];
      if (hp === 0 && part !== 'torso') missingLimbs.push(part);
      else if (typeof hp === 'number') parts[part] = hp;
    }
    const yaw = previous?.body?.heading ?? Number(flags.ud_heading ?? at.yaw);
    const next = o.enemies.spawn('priyaArm', pos, yaw, {
      look: 'priya', model: models[form]!, id: 'ud_hunt_laundry', hp: 5, missingLimbs,
      // Shorter recovery as she changes. Leave a readable windup even at the skull.
      attack: { windup: [0.65, 0.58, 0.48][form]!, recover: [0.8, 0.63, 0.48][form]!,
        cooldown: [1.32, 1.05, 0.84][form]!, biteDamage: 16 },
    });
    if (!next) {
      awaitingModel = !!previous;
      return;
    }
    awaitingModel = false;
    actor = next;
    if (next.body) {
      next.body.damage.deathGate = form === 2 ? 'head' : 'protected';
      next.body.damage.restoreParts(parts);
      if (previous?.body) next.body.inheritPose(previous.body);
    }
    previous?.remove();
    if (previous || form || flags.ud_enraged) {
      charging = false;
      rush();
    } else next.errand(at.pos, 1, p);
  }

  function resolveShot() {
    if (!actor?.alive || !shotDamage || awaitingModel) return;
    const feet = actor.feet();
    const at = new THREE.Vector3(feet.x, feet.y + 1.26, feet.z);
    const body = actor.body;
    if (body) for (const part of REGIONS) flags['ud_part_' + part] = body.damage.hpOf(part);
    const damage = Number(flags.ud_wounds ?? 0) + shotDamage;
    shotDamage = 0;
    if (form === 2) {
      if (total - hint > 2) {
        o.toast?.('Exposed skull', 'Aim above the jaw');
        hint = total;
      }
      return;
    }
    if (!headLost && damage < (form ? 43 : 36)) {
      flags.ud_wounds = damage;
      return;
    }
    headLost = false;
    flags.ud_wounds = 0;
    // Stage armour is renewed. Limb damage and human decapitation persist.
    delete flags.ud_part_torso;
    flags.ud_form = ++form;
    changedAt = total;
    o.sound(form === 1 ? 'ribCrush' : 'skullRoar', at, 1.45);
    o.sound('jointSnap', at, 1, 0.85);
    if (form === 2 && !body?.damage.isSevered('head')) body?.setWhiteEyes(true);
    spawn(actor);
  }

  function rush() {
    if (!actor || charging) return;
    charging = true;
    speech.stopChannel(channel);
    actor.errand(null);
    flags.ud_enraged = true;
    actor.hunt(4.1 + form * 0.85);
    nextRush = total + 3 - form * 0.46;
    if (!form) o.score('reveal');
  }

  function laundry() {
    if (!actor) {
      spawn();
      return;
    }
    if (awaitingModel) {
      spawn(actor);
      return;
    }
    if (!actor.alive) {
      defeat();
      return;
    }
    const root = actor.feet();
    flags.ud_px = root.x;
    flags.ud_pz = root.z;
    flags.ud_heading = actor.body?.heading ?? 0;
    if (total - changedAt >= 0.26 && Number.isFinite(changedAt)) {
      actor.body?.convulse('spine', 1.2);
      o.sound('tissueShift', new THREE.Vector3().copy(root), 1.2);
      changedAt = -Infinity;
    }
    if (charging) {
      if (total >= nextRush && !actor.attacking()) {
        actor.hunt(3.9 + form * 0.9);
        nextRush = total + 3 - form * 0.46;
      }
      return;
    }
    const feet = actor.feet();
    const distance = Math.hypot(feet.x - p.x, feet.z - p.z);
    // Rounding the rail right into her or firing early cuts short the remembered words.
    if (distance < 1.45) return rush();
    if (pending || speech.speaking() || (!greeted && speech.queuedIds().some(id => ['ud_reply', 'ud_better'].includes(id)))) return;
    if (!greeted) {
      greeted = true;
      actor.errand(new THREE.Vector3(27.5, 4, -24.9), 0.62, p);
      say('armfight_priya_03');
      pending++;
      void speech.say('ud_sorry', { channel, at: () => p }).done.then(() => pending--);
    } else rush();
  }

  function defeat() {
    if (!actor) return;
    // The uniforms stop Jay but not Priya. Slip the card toward him and resolve
    // it with his collision mask so it never lands inside the hanging clothes.
    const feet = actor.feet();
    const toward = Math.atan2(p.x - feet.x, p.z - feet.z);
    const spot = {
      x: feet.x + 0.72 * Math.sin(toward), z: feet.z + 0.72 * Math.cos(toward),
      y: 4, vy: 0, grounded: true,
    };
    resolveHorizontal(spot, DEFAULT_MOTOR, level.collision.forPlayer);
    flags.ud_defeated = true;
    flags.ud_drop_x = spot.x;
    flags.ud_drop_z = spot.z;
    actor = null;
    speech.stopChannel(channel);
    o.score('loss');
    say('finish');
    say('relay');
    dropCard();
  }

  function dropCard() {
    // The room is flat. Keep the card on the deck even if the final hit knocked her up.
    const at = new THREE.Vector3(Number(flags.ud_drop_x), 4, Number(flags.ud_drop_z));
    card = dropAccessCard(level.roomGroup('U12')!, at, interactions, () => {
      if (phase !== 'card') return;
      flags.ud_card = true;
      card?.dispose();
      card = null;
      o.sound('relayClick', at);
      say('guide');
      openService();
    });
    enter('card');
  }

  function openService() {
    level.setDoor(service, 'open');
    level.setDoor('D_U13_U14_W', 'open');
    // Closed pressure doors normally open on approach. Keep these sealed until
    // the west crossing or the card reader releases the perimeter.
    level.setDoor('D_U13_U14_E', 'locked');
    level.setDoor('D_U13_U14_N', 'locked');
    level.setLight('ud_u12_far_lamp', 'steady');
    if (!flags.ud_driven && !flags.ud_patch && !flags.ud_lock) flags.ud_plant_crew = true;
    if (flags.ud_plant_crew && !flags.ud_lock) crew.deploy();
    enter('plant');
  }

  function saveRoute() {
    // Never restart someone who slipped by the infected in the middle of the pack.
    if (flags.ud_isolated) o.checkpoint('cp_ud_isolated', 'Steam isolated');
    else if (flags.ud_outlet) o.checkpoint('cp_ud_outlet', 'Plant outlet');
    else o.checkpoint('cp_ud_ring', 'Plant Room');
  }

  function openAnnex() {
    flags.ud_driven = flags.ud_breaker = true;
    level.setDoor('D_U13_U14_N', 'open');
    level.setDoor('D_U13_U14_E', 'open');
    annex.restore();
    enter('annex');
    if (flags.ud_annex || flags.ud_motor) enter('motor');
    if (flags.ud_motor) openLock();
    if (!flags.ud_patch) {
      calling = true;
      for (const line of callLines) say(line);
    }
  }

  function openLock() {
    level.setDoor(lock, 'open');
    level.setLight('ud_u13_east', 'steady', '#83efcf');
    enter('lock');
  }

  function atOperations() {
    flags.ud_lock = true;
    level.setDoor(operations, 'open');
    level.setLight('ud_ops_desk_lamp', 'steady', '#ffcd86');
    enter('power');
  }

  function balanced(checkpoint: string) {
    if (flags.ud_balanced) return;
    flags.ud_balanced = true;
    say('desk');
    o.checkpoint(checkpoint, 'Lift transfer ready');
  }

  function restore() {
    // Old saves inside the lock (or on the way to its already open door) have no motor flag.
    if (flags.ud_lock || flags.ud_swiped || (flags.ud_driven && flags['obj:obj_ud_lock'] === 'active')) {
      flags.ud_motor = flags.ud_annex = true;
    }
    // Earlier versions fought Priya beyond Laundry. Preserve that distance, including
    // saves with a now-obsolete card on the floor in Station Operations.
    if (flags.ud_guided || flags.ud_driven || flags.ud_patch || flags.ud_lock) {
      flags.ud_defeated = flags.ud_card = true;
    }
    restorePassage(o);
    level.setDoor(service, 'locked');
    level.setDoor(lock, 'locked');
    level.setDoor(operations, 'locked');
    if (!flags.ud_driven && !flags.ud_patch && !flags.ud_lock) annex.restore();
    if (!flags.ud_card) {
      if (flags.ud_defeated) dropCard();
      else {
        enter('laundry');
        if (!flags.ud_supplied) {
          o.ensureAmmo?.('rifle', 24);
          flags.ud_supplied = true;
        }
        o.score('laundry');
        spawn();
      }
      return;
    }
    openService();
    if (flags.ud_driven || flags.ud_patch || flags.ud_lock) openAnnex();
    if (flags.ud_lock) atOperations();
    if (flags.ud_swiped) enter('done');
  }

  const cleanup = [
    interactions.add({
      id: 'ud_isolate_steam',
      prompt: 'Swipe card to cut steam and open bypass',
      box: { min: [39.38, 4.91, -29.72], max: [40.62, 6.05, -29.31] },
      enabled: () => !!flags.ud_card && !flags.ud_isolated && level.currentRoomId() === 'U13',
      use() {
        if (!flags.ud_card || flags.ud_isolated) return;
        flags.ud_isolated = true;
        events.emit('upper:steam', { isolated: true });
        o.sound('signalsPowerUp', level.anchor('ud_steam_reader')!.pos);
        if (phase === 'plant') {
          openAnnex();
          saveRoute();
        }
      },
    }),
    events.on('enemy:hit', ({ id, killed, amount, severed, by }) => {
      if (actor?.id !== id || awaitingModel) return;
      if (killed) return defeat();
      if (by === 'player') {
        shotDamage += amount;
        if (severed === 'head') headLost = true;
      }
      rush();
    }),
    events.on('enemy:shotResolved', ({ id }) => {
      if (actor?.id === id) resolveShot();
    }),
    events.on('speech:started', ({ id }) => {
      if (id === 'ud_jay') o.sound('doorPound', new THREE.Vector3(20, 5, -14), 1.6);
      if (id === 'ud_stand') o.sound('doorPry', new THREE.Vector3(20, 5, -14), 1.2);
      if (id === 'ud_hunt_mina_04') nextStep = total + 1.5;
      if (id === 'ud_hunt_mina_07') nextStep = Infinity;
    }),
    events.on('speech:ended', ({ id, reason }) => {
      if (id === 'ud_hunt_mina_07' && reason === 'finished') o.sound('r16MonsterRoarBlackout', new THREE.Vector3().copy(p));
    }),
    wireUpperPower(o, balanced, () => enter('done')),
  ];
  restore();
  // Opening doors on a late checkpoint must not replay five completed objectives over the HUD.
  restoring = false;
  enter(phase);

  function serviceWorks(dt: number, room: string | null) {
    crew.update(room);
    if (phase === 'annex' && room === 'U21') {
      flags.ud_annex = true;
      enter('motor');
      o.checkpoint('cp_ud_annex', 'Drive Hall');
    }
    annex.update(dt, room);
    if (room === 'U13') {
      if (!flags.ud_guided) {
        flags.ud_guided = true;
        o.checkpoint('cp_ud_plant', 'Service corridors');
      }
      // The card releases the Washroom from the service side only. Leave it open for return trips.
      if (!flags.ud_shortcut && Math.abs(p.x - 40) < 1.6 && p.z > -13.5) {
        flags.ud_shortcut = true;
        level.setDoor(washroom, 'open');
        level.setLight('ud_u09_service', 'steady', '#83efcf');
        o.sound('relayClick', new THREE.Vector3(40, 5, -10));
      }
    }
    if (room === 'U14') {
      // Reaching the far side always works, even without a single kill.
      if (phase === 'plant' && (crew.cleared() || p.x >= 47.6)) {
        if (!crew.cleared()) flags.ud_outlet = true;
        openAnnex();
        saveRoute();
      }
      if (!flags.ud_isolated && total >= nextBurn) {
        const jet = jets.find(at => Math.hypot(p.x - at.x, p.z - at.z) < STEAM_RADIUS);
        if (jet) {
          nextBurn = total + 0.9;
          player.damage(12, jet);
        }
      }
    }
    if (phase === 'lock' && (room === 'U15' || room === 'U16')) {
      atOperations();
      if (!calling) o.checkpoint('cp_ud_lock', 'Operations Lock');
    }
    // A return to the workshop can clear the overload remotely. Save at
    // the theatre entrance on the way back, where the reader is in reach.
    if (phase === 'power' && room === 'U16' && !flags.ud_balanced && flags.ud_override && powerState(flags).ready) {
      balanced('cp_ud_relinked');
    }
  }

  return {
    stage: () => phase,
    update(dt: number) {
      if (disposed || !player.alive || handedOff) return;
      total += dt;
      if (phase === 'laundry') laundry();
      else if (phase === 'card') card?.update(total);
      else if (phase !== 'done') serviceWorks(dt, level.currentRoomId());
      if (calling) {
        if (total >= nextStep) {
          o.sound('juggernautStep', new THREE.Vector3().copy(p));
          nextStep = total + 0.82;
        }
        if (!pending) {
          calling = false;
          flags.ud_patch = true;
          if (phase === 'power') o.checkpoint('cp_ud_lock', 'Operations Lock');
          else if (phase === 'annex') saveRoute();
        }
      }
      if (phase === 'done' && !pending) {
        flags.ud_lift_power = true;
        handedOff = true;
        advance();
      }
    },
    dispose() {
      disposed = true;
      for (const off of cleanup) off();
      crew.dispose();
      annex.dispose();
      if (actor?.alive) actor.remove();
      card?.dispose();
      speech.stopChannel(channel);
    },
  };
}
