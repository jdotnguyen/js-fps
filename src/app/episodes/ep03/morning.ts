import * as THREE from 'three';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import type { SoundName } from '../../../audio/sounds.ts';
import type { Interactable } from '../../../actors/interaction.ts';
import { minaLines, type MinaExchange } from '../../../data/episodes/ep03/minaLines.ts';
import { extensions, Morning, saves, stages, visitors, type Contact, type MorningStage } from '../../../game/minaMorning.ts';
import { morningAudio } from './morningAudio.ts';
import { createCast } from './morningCast.ts';
import { createDesk } from './morningDesk.ts';
import { createProps } from './morningProps.ts';
import { npcCandidatesForSpeaker } from '../../../ai/speakerBodies.ts';
import { liftArrival } from '../../../world/kit/conservatory.ts';
import { setCommonsLunch } from '../../../world/commonsLunch.ts';

declare module '../../../core/events.ts' {
  interface EventMap {
    'conservatory:lift_deck': { deck: number };
  }
}

export const stage = 'scenes';
export const noRevives = true;
export const models = ['assistant','botanist1','botanist2','botanist3','hale','jay','office1','office2','office3','sung','ruiz','guard1','mechanic','doctor','bram'];
type Point = [number, number, number];
const samples = ['officePhone','signalsKnock','signalsPatchIn','signalsPatchOut','signalsPapers','signalsDrawer',
  'signalsHaleLock','intercomClick','conservatoryRadioStatic','stairwellBulkheadHit','stairwellDoorSlam','topsidePhoneEnd',
  'topsideLounge','officePrinter','lockdownAlarm','freightLift','freightDescent'] as const;
const reception: Point = [36.56,.91,11.59];
const telephone: Point = [4.835,32.85,-74.5];
const board: Point = [44.74,.79,-1.58];
const hall: Point = [-2.48,33.3,-72];
const desk = [52.04,.815,4.08] as const;
const lift: Point = [81.4,5.32,49.226];
const indicator: Point = [78.51,5.4,50.95];

export function wire(s: SessionServices): SessionHooks {
  const { game, player, level } = s;
  const m = new Morning(() => game.flags);
  const people = createCast(s, m);
  const activity = morningAudio(s.audio, () => visitors.flatMap(id => {
    const p = people.actor(id)?.position;
    return p && id !== 'abara' ? [[p.x, p.y + 0.85, p.z] as Point] : [];
  }));
  const props = createProps(s, m);
  const landing = liftArrival(level.group);
  const controls: Interactable[] = [];
  const cleanup: (() => void)[] = [];
  const notify = (title: string, detail = '') => s.toasts?.show(title, detail);
  const sound = (name: SoundName, position?: Point, gain = .65) => {
    if (s.audio.hasSound(name)) s.audio.play(name, { bus: 'sfx', gain, ...(position && { position: new THREE.Vector3(...position) }) });
  };
  const panel = createDesk(s, m, { dial, hangUp: cancel, key: () => sound('intercomClick'), reviewSound: sound });
  let loaded = false;
  let busy = false;
  let queued = false;
  let switching = false;
  let current = '';
  let generation = 0;
  let release: (() => void) | undefined;
  let stand: (() => void) | undefined;
  let timer: { seconds: number; resolve: () => void } | undefined;
  let ring = 0;
  let fm: ReturnType<typeof s.audio.loop> | undefined;
  const hudParent = s.ui.parentElement;
  hudParent?.classList.add('mina-morning');
  let time = 0;
  let descent = 0;
  let previousDeck = 9;
  let last = '';
  const cancelled = Symbol('cancelled');
  const wait = (seconds: number) => new Promise<void>(resolve => { timer = { seconds, resolve }; });
  function cancel() {
    activity.stopLift();
    generation++;
    busy = queued = false;
    if (current) s.speech?.stop(current);
    current = '';
    timer?.resolve();
    timer = undefined;
    release?.();
    release = undefined;
    props.reset();
  }
  const near = (x: number, z: number, d: number) => Math.hypot(player.body.x - x, player.body.z - z) < d;
  // All exits, including a hang-up during a digit, invalidate this run before it can commit a flag.
  type Run = { say: (scene: MinaExchange, start?: number, end?: number) => Promise<void>; pause: (t: number) => Promise<void> };
  function run(work: (run: Run) => Promise<void>, hold = false) {
    if (busy || switching) return;
    busy = true;
    const stamp = ++generation;
    if (hold) release = player.control.push({ move: 'locked', weapons: false, interact: false }, 'mina_action');
    function check() { if (stamp !== generation) throw cancelled; }
    async function pause(t: number) { check(); await wait(t); check(); }
    async function say(scene: MinaExchange, start = 0, end?: number) {
      for (const line of minaLines[scene].slice(start, end)) {
        check();
        current = line;
        const spoken = s.dialogue.line(line);
        const source = spoken.channel === 'local' ? npcCandidatesForSpeaker(spoken.speaker, 'mina_morning')[0] : undefined;
        await s.speech?.say(line, {
          channel: 'by_lunch', ...(source && { at: () => s.npcs?.head(source) ?? null }),
          ...(scene === 'gone' && { through: 'wall' as const }),
          stillValid: () => stamp === generation,
        }).done;
        check();
        current = '';
      }
    }
    void work({ pause, say }).catch(error => {
      if (error !== cancelled) console.error('By Lunch', error);
    }).finally(() => {
      if (stamp !== generation) return;
      release?.();
      release = undefined;
      busy = false;
    });
  }
  function sync() {
    const id = 'obj_mina_' + m.stage;
    const tracker = s.guidance?.tracker;
    for (const stage of stages) {
      const old = 'obj_mina_' + stage;
      if (old !== id && tracker?.state(old) === 'active') tracker.complete(old);
    }
    tracker?.start(id);
    game.flags.mina_stage = m.stage;
    game.flags.mina_gallery = m.has('staff');
    if (!last || m.stage === 'staff') setCommonsLunch(level, m.has('staff'));
    if (saves.some(st => st === m.stage)) {
      s.events.emit('checkpoint:reached', { id: 'cp_mina_' + m.stage, label: tracker?.def(id).title ?? 'By Lunch' });
    }
    ring = 0;
    time = 0;
    last = m.stage;
  }
  function next() { if (m.advance(m.stage)) sync(); }
  function reset() {
    activity.reset();
    cancel();
    descent = 0;
    previousDeck = 9;
    if (landing) landing.passenger = null;
    stand?.();
    stand = undefined;
    fm?.stop();
    fm = undefined;
    panel.close(true);
    people.clear();
    switching = loaded = false;
    last = '';
  }
  function restore() {
    loaded = true;
    people.rebuild();
    player.control.set({ weapons: false, flashlight: false });
    for (const id of ['D_R14b_MSTAFF','D_MSTAFF_U06']) level.setDoor(id, m.has('walk') ? 'open' : 'locked');
    level.setDoor('D_MCAR', m.stage === 'ride' ? 'open' : 'locked');
    level.setDoor('D_E01_E02', m.has('register') ? 'locked' : 'open');
    level.setDoor('D_B01E_B01', m.has('bridge') ? 'open' : 'locked');
    if (m.stage === 'walk' || m.stage === 'garden') people.follow();
    if (m.has('garden') && game.flags.mina_departed) s.events.emit('conservatory:lift_deck', { deck: 3 });
    if (m.stage === 'ride') game.flags.mina_bag = false;
    if (m.stage === 'desk' && !game.flags.mina_stood && near(37.33,11.89,.18)) {
      stand = player.control.push({ seated: true }, 'mina_seat');
    }
    if (m.stage === 'desk' && !game.flags.mina_arrived) {
      const eye = player.standingEye(new THREE.Vector3());
      player.placeAtEye(eye, 1.16, -.34);
      game.flags.mina_arrived = true;
      sound('officePrinter',[40.5,1,7.5]);
    }
    sync();
  }
  function dial(contact: Contact) {
    run(async ({ say, pause }) => {
      if (contact === 'director') {
        for (let i = 1; i <= 4; i++) {
          await pause(.24);
          sound('intercomClick');
          panel.display(extensions.director.slice(0, i));
        }
      }
      sound('signalsPatchIn');
      panel.status('●   ' + contact.toUpperCase() + '   /   Line active');
      let message: string;
      if (contact === 'operations') {
        sound('topsidePhoneEnd');
        await pause(1.25);
        message = 'Operations engaged';
      } else if (contact === 'medbay') {
        panel.status('Medbay   /   Ringing…');
        for (let i = 0; i < 2; i++) { sound('officePhone'); await pause(2.25); }
        message = 'Medbay   /   No answer';
      } else {
        await say(contact);
        if (contact === 'security') sound('conservatoryRadioStatic');
        message = contact === 'security' ? 'Security   /   Static · line lost' : 'Director   /   Disconnected';
      }
      if (!m.connect(contact)) return;
      sound('signalsPatchOut');
      if (contact === 'director' || contact === 'medbay') {
        panel.status(message);
        await pause(.5);
        panel.close(false, true);
        if (contact === 'medbay') notify(message, 'Tell Duval in the waiting room');
        else notify(message);
        sync();
      } else panel.phone(message);
    });
  }
  const primary = new Map<MorningStage, { item: Interactable; point: () => Point }[]>();
  function action(at: MorningStage | null, id: string, prompt: string, pos: Point | (() => Point), use: () => void,
    enabled: () => boolean = () => true, size: Point = [.24,.19,.24], hold?: number) {
    const point = typeof pos === 'function' ? pos : () => pos;
    const item: Interactable = {
      id: 'mina_' + id, prompt, hold,
      get box(): Interactable['box'] {
        const [x,y,z] = point();
        return { min: [x-size[0],y-size[1],z-size[2]], max: [x+size[0],y+size[1],z+size[2]] };
      },
      enabled: () => loaded && !panel.active && !switching && (!busy || (id === 'jay' && current.startsWith('byl_visitor'))) &&
        (!at || m.stage === at) && enabled(),
      use: () => { if (item.enabled?.()) use(); },
    };
    if (at) primary.set(at, [...(primary.get(at) ?? []), { item, point }]);
    cleanup.push(s.interactions.add(item));
    controls.push(item);
  }
  const actorPoint = (id: string) => (): Point => {
    const p = people.actor(id)?.position;
    return p ? [p.x, p.y + 1.24, p.z] : [0,-100,0];
  };
  const person: Point = [.39,.72,.39];
  action('desk', 'desk', 'Answer the telephone', reception, () => run(async ({ say }) => {
    sound('signalsPatchIn');
    props.counter.answering = true;
    await say('desk');
    props.counter.answering = false;
    sound('signalsPatchOut');
    people.face('elias');
    await say('coffee');
    next();
  }, true));
  action('card', 'card', 'Examine the envelope', [36.68,.82,11.0], () => {
    panel.inspect('card', () => {
      next();
      people.actor('elias')?.lookAt(null);
      people.route('elias', [[36,0,8],[38.6,0,8],[44.2,0,5.6]]);
    });
  }, undefined, [.16,.1,.15]);
  action(null, 'sip', 'Take a sip', props.counter.sipTarget, () => run(async ({ say, pause }) => {
    props.counter.drinking = true;
    await pause(.96);
    await say('sip');
    props.counter.drinking = false;
    game.flags.mina_sip = true;
  }), () => m.has('card') && !m.has('staff') && !game.flags.mina_sip, [.09,.11,.09]);
  action(null, 'interrupt', 'Ask Elias about the phone', actorPoint('elias'), () => run(async ({ say }) => {
    await say('interrupt');
    game.flags.mina_interrupt = true;
  }), () => m.stage === 'card' && !game.flags.mina_interrupt, [.28,.54,.28]);
  action(null, 'forms', 'Square the forms', [36.62,.84,10.63], () => {
    sound('signalsPapers');
    game.flags.mina_forms = true;
  }, () => !m.has('visitor') && !game.flags.mina_forms, [.16,.09,.12]);
  for (const [id, title, point] of [
    ['photo','Look at the photograph',[36.36,.94,9.99]], ['drawer','Check the figures drawer',[36.88,.58,10.35]],
    ['callbacks','Read the callback list',[36.62,.81,10.31]], ['diary','Check the diary',[36.28,.83,10.94]],
  ] as const) action(null,'inspect_' + id,title,[...point],() => panel.inspect(id),() => !m.has('staff'), [.15,.13,.13]);
  action('place', 'place', 'Place card', [...desk], () => panel.inspect('place', () => {
    people.move('hale', [52.95,0,4.55], 1.1, 'sit_hale');
    people.welcome();
    people.route('elias', [[38,0,8],[36,0,8],[35.82,0,11.19]]);
    next();
  }), () => !!game.flags.mina_pending, [.4,.26,.42]);
  function officer() {
    if (busy) { queued = true; return; }
    run(async ({ say, pause }) => {
      people.face('jay');
      await say('officer');
      for (const id of ['elias','visit_giles','visit_okafor','jay']) people.actor(id)?.lookAt(null);
      people.route('jay', [[37.8,0,8],[44,0,5.9],[49,0,4],[51.24,0,4.12]], 0, 1.95);
      people.route('elias',[[36,0,8],[38.6,0,8],[44.2,0,5.6]]);
      people.face('visit_giles');
      people.move('visit_okafor',[36,0,9]);
      await say('squad',0,1);
      people.actor('visit_giles')?.lookAt(null);
      people.move('visit_giles',[36,0,8.5]);
      await say('squad',1);
      people.move('visit_giles',[44,0,5]);
      people.move('visit_okafor',[42,0,6]);
      await say('jayHale',0,1);
      props.covered = true;
      await say('jayHale',1,4);
      props.collected = true;
      await say('jayHale',4);
      people.route('jay', [[49,0,4],[38,0,8],[34.4,0,11]]);
      props.carryCase = true;
      people.route('hale',[[49,0,4],[44,0,5.9],[38.5,0,8],[36.7,0,8.65]],0,1.95);
      for (let n = 0; n < 24 && people.walking('hale'); n++) {
        const actor = people.actor('hale');
        if (actor && near(actor.position.x,actor.position.z,4)) break;
        await pause(.45);
      }
      people.halt('hale');
      people.face('hale');
      await say('departure');
      people.move('hale',[34,0,11]);
      people.route('elias',[[44,0,3],[44,0,1],[45.96,0,.24]]);
      next();
    });
  }
  action('officer','jay','Speak to the officer',actorPoint('jay'), officer, () => !queued, person);
  action('manifest','boardroom','Talk to Elias',actorPoint('elias'), () => run(async ({ say }) => {
    people.halt('elias');
    people.face('elias');
    await say('boardroom');
    next();
  }), () => level.currentRoomId() === 'R14d', person);
  action('pages','pages','Examine the Halcyon manifest',board, () => {
    panel.inspect('manifest', () => {
      if (!game.flags.mina_revision) return;
      run(async ({ say, pause }) => {
        await say('manifest',0,9);
        await pause(1.3);
        await say('manifest',9);
        people.route('elias',[[44,0,1],[44,0,4],[38,0,8],[35.5,0,11.32]]);
        next();
      });
    });
  }, undefined, [.52,.2,.54]);
  action('greeting','greeting','Answer the telephone', reception, () => run(async ({ say, pause }) => {
    props.counter.answering = true;
    sound('signalsPatchIn');
    await say('greeting');
    props.dim(true);
    await pause(.35);
    people.leave();
    people.remove('analyst');
    people.remove('clerk');
    people.place('elias',[35.5,0,11.32],-1.57);
    props.dim(false);
    props.counter.answering = false;
    await say('announcement');
    await say('upstairs');
    next();
  }, true));
  action('staff','diary','Collect the Director’s diary',[36.28,.83,10.94], () => {
    sound('signalsPapers');
    people.route('elias',[[36,0,8],[38,0,8],[44,0,8.7],[46.8,0,9]]);
    next();
  });
  action('stairs','reader','Use staff reader',[46.52,1.35,9.55], () => {
    sound('signalsPatchIn');
    level.setDoor('D_R14b_MSTAFF','open');
    level.setDoor('D_MSTAFF_U06','open');
    people.follow();
    next();
  },undefined,[.35,.46,.54]);
  action('lift','lift','Call Lift 01',lift, () => {
    sound('signalsPatchIn');
    level.setDoor('D_MCAR','open');
    people.route('elias', [[80,4,49],[80.85,4,52.45]]);
    next();
  }, undefined, [.38,.42,.38]);
  action('ride','nine','Select Deck 9',indicator, () => {
    if (player.body.z < 50.64) { notify('Step inside the car'); return; }
    const elias = people.actor('elias');
    if (!elias || elias.position.z < 50.6) {
      notify('Wait for Elias', 'Keep the doorway clear');
      return;
    }
    run(async ({ say, pause }) => {
      level.setDoor('D_MCAR','locked');
      sound('signalsHaleLock');
      sound('freightLift', undefined, .25);
      activity.travel(false);
      props.bagDown = true;
      game.flags.mina_bag = true;
      for (let i = 2; i <= 9; i++) {
        props.floor(i);
        await pause(.8);
      }
      props.dim(true);
      await pause(.35);
      activity.stopLift();
      const spot = level.checkpointSpot('cp_mina_garden')!;
      player.placeAtEye(spot.position,spot.yaw);
      next();
      people.rebuild();
      props.dim(false);
      sound('lockdownAlarm', undefined, .4);
      await say('alarm');
      people.follow();
    },true);
  }, undefined, [.29,.5,.38]);
  action('phone','hydro','Answer the desk phone',telephone, () => run(async ({ say, pause }) => {
    sound('signalsPatchIn');
    await say('hydro');
    sound('stairwellBulkheadHit');
    sound('conservatoryRadioStatic');
    notify('Static', 'Line lost');
    await pause(1.1);
    await say('hello');
    next();
    panel.phone();
  },true));
  action('dial','dial','Dial an extension',telephone, () => panel.phone());
  action(null,'medbay','Ring Medbay',telephone, () => panel.phone(), () => m.canCallMedbay);
  action('list','list','Take the clipboard',[4.81,32.85,-75.47], () => panel.inspect('list', () => run(async ({ pause }) => {
    props.takeList();
    props.dim(true);
    await pause(.35);
    people.arrivals();
    // The same cut accounts for Elias taking up his post by the glass.
    people.place('elias',[-3.6,32,-71.12],-1.57);
    level.setDoor('D_E01_E02','locked');
    next();
    props.dim(false);
    notify('Waiting Room', 'Register in any order   ·   L / X to review the list');
  },true)));
  const table: Point = [-9.88,32.53,-74.72];
  for (const who of visitors) {
    if (who === 'abara') continue;
    action('register',who,'Speak to ' + who[0]!.toUpperCase() + who.slice(1),actorPoint(who), () => run(async ({ say }) => {
      people.face(who);
      await say(who);
      if (m.interview(who)) {
        const count = visitors.filter(v => m.listed(v)).length + ' of 6 signed in';
        panel.inspect('entry',() => {
          if (who === 'duval' && m.stage !== 'door') {
            s.toasts?.show(count, panel.duvalNote(), 6000);
          } else notify('Appointments', count);
        },visitors.indexOf(who));
        if (m.stage === 'door') {
          people.arrivals();
          people.move('elias',[-3.6,32,-71.12]);
          sync();
        }
      }
    }), () => !m.listed(who), person);
  }
  action(null,'report','Tell Duval about Medbay',actorPoint('duval'), () => run(async ({ say }) => {
    await say('medbay');
    game.flags.mina_reported = true;
  }), () => m.canReport, person);
  action(null,'review','Review appointments',table, panel.clipboard,
    () => m.has('register') && !m.has('sign'), [.45,.24,.45]);
  action('door','release','Hold to release the door',hall, () => run(async ({ say, pause }) => {
    level.setDoor('D_E01_E02','open');
    sound('signalsPatchIn');
    people.move('elias',[-3.34,32,-71.35]);
    await pause(.55);
    const survivor = people.actor('abara');
    const inside = { x:-3.75, y:32, z:-72.85 };
    void survivor?.moveTo(inside,{ speed:2.15, track:[{ x:-2.47,y:32,z:-72.25 },inside] });
    await pause(1.8);
    const a = people.actor('abara');
    if (a && a.position.x > -2.55) people.place('abara',[-3.75,32,-72.85],1.57);
    level.setDoor('D_E01_E02','locked');
    sound('stairwellDoorSlam');
    props.shadow();
    notify('Heavy footsteps', 'Beyond the glass');
    for (let i = 0; i < 2; i++) { sound('stairwellBulkheadHit',[-.6,33,-72],.48); await pause(.8); }
    people.face('abara');
    await say('abara');
    m.interview('abara');
    sync();
    // Duval may have been the last interview, just as the knocks started.
    panel.inspect('entry',() => {
      const note = panel.duvalNote();
      if (note) s.toasts?.show('Before signing', note, 5000);
    },visitors.indexOf('abara'));
  },true), () => !!game.flags.mina_knock && player.body.x < -2.65, [.29,.71,.78], .85);
  action('sign','sign','Sign M.C. and leave the list',table, () => panel.inspect('sign', () => run(async ({ say }) => {
    props.signed = true;
    people.spawn('hale','hale',[-1.2,32,-76],1.57);
    // Address the group from the front of the line, clear of Abara and the guard.
    people.route('hale',[[-3.38,32,-76],[-3.38,32,-74.55]]);
    // Start clearing the Exchange on “Bring them through” while Mina asks about Tokyo.
    await say('nine', 0, 7);
    people.halt('hale');
    level.setDoor('D_B01E_B01','open');
    people.beginCrossing();
    await say('nine', 7);
    next();
  })),undefined,[.44,.24,.44]);
  action('wait','acknowledge','Acknowledge',actorPoint('hale'), () => run(async ({ say }) => {
    await say('acknowledge');
    if (switching) return;
    switching = true;
    sound('signalsHaleLock');
    s.transitionLevel('stairwell');
  },true),undefined,person);
  function cues(room: string | null) {
    switch (m.stage) {
      case 'place':
        if (!game.flags.mina_pending && (room === 'R14c' || near(51,4,2.5))) run(async ({ say }) => {
          await say('haleDesk',0,1);
          people.face('hale');
          await say('haleDesk',1);
          game.flags.mina_pending = true;
        });
        else if (!game.flags.mina_variance && near(44,5.6,3.8)) run(async ({ say }) => {
          s.toasts?.show('Optional', 'Stay near Elias to hear more', 6000);
          await say('variance');
          game.flags.mina_variance = true;
          if (near(44,5.6,2.4)) { people.face('elias'); await say('management'); }
        });
        break;
      case 'visitor':
        if (room === 'R14a' && near(36.5,10.8,3.6)) {
          next();
          run(async ({ say }) => {
            game.flags.mina_forms = true;
            await say('visitor');
            people.actor('visitor')?.lookAt(null);
            people.move('visitor',[34,0,12]);
          });
        } else if (room === 'R14b' && !game.flags.mina_gone) run(async ({ say }) => {
          await say('gone');
          game.flags.mina_gone = true;
        });
        break;
      case 'officer':
        if (queued) { queued = false; officer(); }
        break;
      case 'walk':
        if (room === 'U18') {
          people.halt('elias');
          people.route('elias',[[79,4,48]]);
          next();
        } else if (room === 'U04' && !game.flags.mina_drill) run(async ({ say }) => {
          await say('drill');
          game.flags.mina_drill = true;
          people.move('drill_guard',[54,4,9]);
        });
        else if ((room === 'U16' || room === 'U17') && !game.flags.mina_forest) run(async ({ say }) => {
          await say('forest');
          game.flags.mina_forest = true;
        });
        break;
      case 'garden':
        if (landing?.closed && !game.flags.mina_departed) {
          run(async ({ say }) => {
            activity.travel(true);
            sound('freightDescent', [-4,33,-10], .4);
            notify('Lift 01', 'Descending');
            await say('bag');
            activity.stopLift();
            game.flags.mina_departed = true;
          });
        } else if (room === 'E02_signals_exchange' || room === 'E03_front_office') {
          next();
          people.move('elias',[-3,32,-74.7]);
          notify('09:26   /   Signals Exchange','Deck 9');
        }
        break;
      case 'door':
        if (!game.flags.mina_knock) run(async ({ say, pause }) => {
          if (!s.settings.get().reducedFlashing) props.dip();
          notify('Two knocks', 'Signals Hall');
          for (let i = 0; i < 2; i++) { sound('signalsKnock',hall); await pause(.74); }
          await say('knock');
          game.flags.mina_knock = true;
        });
        break;
      case 'bridge':
        if (!game.flags.mina_lunch && player.body.z < -80) run(async ({ say }) => {
          await say('lunch');
          game.flags.mina_lunch = true;
        });
        else if (game.flags.mina_lunch && player.body.z < -91 && people.gathered()) run(async ({ say }) => {
          people.face('hale');
          await say('wait');
          next();
        });
        break;
    }
  }
  function target(): Point {
    if (m.stage === 'manifest') return [45.96,1.2,.24];
    if (m.stage === 'walk') return lift;
    if (m.stage === 'garden') return telephone;
    if (m.stage === 'visitor') return reception;
    if (m.stage === 'bridge') return [4,33,-95];
    const list = primary.get(m.stage);
    return (list?.find(a => a.item.enabled?.()) ?? list?.[0])?.point() ?? reception;
  }
  cleanup.push(s.events.on('game:restarted',reset));
  function review() {
    if (!loaded || busy || switching || game.mode !== 'playing' || panel.active ||
        s.guidance?.mapOpen || !m.has('register') || m.has('bridge')) return false;
    panel.clipboard();
    return true;
  }
  const reviewKey = (e: KeyboardEvent) => {
    if (!e.repeat && e.code === 'KeyL' && review()) e.preventDefault();
  };
  window.addEventListener('keydown',reviewKey);
  cleanup.push(() => window.removeEventListener('keydown',reviewKey));
  return {
    gates: { sidearm: () => false, tutorials: () => false, paFree: () => false },
    controller: frame => panel.controller(frame) || (frame.pressed.has('X') && review()),
    ownsPointer: () => panel.active,
    talking: () => !!current,
    afterJump: reset,
    afterActors: () => props.pose(current),
    afterGameRender: props.review.restoreHeading,
    view: ({ dt }) => {
      if (!loaded || dt <= 0) return;
      props.counter.view();
      if (panel.review) props.review.view(panel.review);
    },
    async preload() {
      s.audioStreamer?.promote(samples);
      const lines = new Set(Object.values(minaLines).flat());
      await s.voicePlayer?.loadLines(s.dialogue.allLines().filter(l => lines.has(l.id)),3);
    },
    objectivePosition(id) {
      if (id !== 'obj_mina_' + m.stage) return null;
      const [x,y,z] = target();
      return { x,y,z };
    },
    update(dt) {
      if (game.mode !== 'playing' || switching) return;
      if (!loaded) restore();
      if (stand && (m.stage !== 'desk' || player.crouching || !near(37.33,11.89,.18) || player.body.y > .1)) {
        stand();
        stand = undefined;
        game.flags.mina_stood = true;
      }
      if (!fm && !m.has('staff') && s.audio.hasSound('topsideLounge')) {
        fm = s.audio.loop('topsideLounge',{bus:'sfx',gain:.18,position:new THREE.Vector3(40,1.2,7.5)});
      } else if (fm && m.has('staff')) {
        fm.stop(.45);
        fm = undefined;
      }
      time += dt;
      if (timer && (timer.seconds -= dt) <= 0) {
        const done = timer.resolve;
        timer = undefined;
        done();
      }
      people.update(dt);
      activity.update(dt, s.camera.position, m.stage, !m.has('staff') && !!people.actor('clerk'),
        !!current || !!s.speech?.speaking(), busy || panel.active);
      if (landing && m.stage === 'garden') {
        landing.passenger = people.actor('elias')?.position ?? null;
        if (landing.closed && !game.flags.mina_departed) {
          const deck = Math.max(3, 9 - Math.floor((descent += dt) / .8));
          if (deck === 3) activity.stopLift();
          if (deck !== previousDeck) {
            s.events.emit('conservatory:lift_deck', { deck });
            previousDeck = deck;
          }
        }
      }
      if (m.has('walk') && !m.has('sign')) people.catchUp(level.currentRoomId());
      if (m.stage === 'manifest' && level.currentRoomId() === 'R14d' && people.walking('elias')) {
        people.recover('elias',[45.96,0,.24]);
      }
      props.update(dt,current);
      if (panel.updateReview(dt)) {
        props.review.reset();
        panel.close();
      }
      if (busy || panel.active) return;
      if (last !== m.stage) sync();
      if (m.stage === 'desk' || m.stage === 'greeting' || m.stage === 'phone') {
        ring -= dt;
        if (ring <= 0) {
          sound('officePhone',m.stage === 'phone' ? telephone : reception);
          if (time < 1) notify('Telephone ringing',m.stage === 'phone' ? 'Front office' : 'Reception');
          ring = 5.8;
        }
      }
      cues(level.currentRoomId());
    },
    debug: () => ({ morning: { state: () => ({ stage: m.stage, busy, current, target: target(), gathered: people.gathered(),
      pending: controls.filter(i => i.enabled?.()).map(i => i.id) }) } }),
    dispose() {
      reset();
      for (const off of cleanup) off();
      panel.dispose();
      props.dispose();
      hudParent?.classList.remove('mina-morning');
    },
  };
}
