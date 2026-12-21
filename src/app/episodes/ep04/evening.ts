import * as THREE from 'three';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';
import { ROAD } from '../../../world/kit/ep04/road.ts';
import {
  atLeast,
  checkpoints,
  commit,
  finishDinner,
  validPortrait,
  packing,
  packingStage,
  remaining,
  stageOf,
  stages,
  type RoadStage,
} from '../../../game/joshEvening.ts';
import { eveningResult } from '../../../game/eveningResult.ts';
import { drawPaper, PAPERS, badgeTexture } from '../../../cinematic/subDescentPapers.ts';
import { createRoadGames } from './roadGames.ts';
import { roadCamera } from './roadCamera.ts';
import { roadTalk } from './roadTalk.ts';
import { roadPanel, type Choices } from './roadPanel.ts';
import { roadNick } from './roadNick.ts';
import { roadAudio } from './roadAudio.ts';

export const stage = 'scenes';
export const noRevives = true;
export const models = ['josh', 'nick', 'nick_home'];
type Key = keyof typeof ROAD;
const items = {
  folder: 'Research folder · Study',
  buds: 'Earbuds · Under the electricity bill',
  pass: 'Station pass · Kitchen',
  jumper: 'Jumper · Wardrobe',
  phone: 'Personal phone · Sofa',
  case: 'Sealed delivery · Study cupboard',
};
const point = (key: Key) => new THREE.Vector3(...ROAD[key]);
const size = (n: number): [number, number, number] => [n, n, n];

export function wire(s: SessionServices): SessionHooks {
  const { game, player } = s;
  const f = () => game.flags;
  const now = () => stageOf(f());
  const has = (st: RoadStage) => atLeast(now(), st);
  const panel = roadPanel(s),
    talk = roadTalk(s),
    nick = roadNick(s),
    audio = roadAudio(s);
  const sound = audio.sound;
  let portraits: Awaited<ReturnType<typeof roadCamera>> | undefined;
  let loaded = false,
    disposed = false,
    switching = false,
    scope = 0;
  let toastTime = 0;
  let elapsed = 0,
    timer = 0,
    previewAt = 0,
    horn = false,
    seat: (() => void) | undefined;
  const note = document.createElement('div');
  note.className = 'road-caption';
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.122, 0.077),
    new THREE.MeshBasicMaterial({ map: badgeTexture(), side: THREE.DoubleSide })
  );
  const gameCues = new Set(['click', 'print', 'launchNick', 'launchJosh', 'cork', 'plaster', 'wire', 'clear']);
  const games = createRoadGames(s, {
    event(cue) {
      if (cue === 'filed') {
        f().road_filed = true;
        set('bell');
        sound('bell');
        talk.interrupt();
        talk.say('bell');
      } else if (gameCues.has(cue)) {
        sound(cue);
        if (cue === 'launchNick') nick.throwDart();
      } else {
        if (!has('dinner') && ['grad', 'tide', 'record18500', 'recordOther'].includes(cue)) return;
        if (cue === 'decline' && now() === 'darts') set('pack');
        talk.say(cue);
      }
    },
    nickPosition: nick.position,
    nickReady: () => nick.ready(),
    speaking: talk.busy,
    photos: () => portraits?.photos() ?? [],
  });
  const at = (key: Key, r: number) => {
    const [x, , z] = ROAD[key];
    return Math.hypot(player.body.x - x, player.body.z - z) < r;
  };
  const announce = (title: string, detail = '') => s.toasts?.show(title, detail, 3200);
  const show = panel.show;
  const action = (work: () => void) => () => {
    panel.close();
    work();
  };
  const say = (name: string) => {
    if (has('dinner') && !has('stairs')) talk.say(name);
  };
  const off: (() => void)[] = [];
  const available: { key: Key; label: string; enabled: () => boolean }[] = [];
  function use(key: Key, label: string, run: () => void, when: () => boolean = () => !has('stairs'), box = size(0.24)) {
    const [x, y, z] = ROAD[key];
    const enabled = () => loaded && !switching && !panel.active() && !games.active() && !timer && when();
    available.push({ key, label, enabled });
    off.push(
      s.interactions.add({
        id: 'road_' + available.length + '_' + key,
        prompt: label,
        enabled,
        box: { min: [x - box[0], y - box[1], z - box[2]], max: [x + box[0], y + box[1], z + box[2]] },
        use() {
          if (enabled()) {
            sound('click');
            run();
          }
        },
      })
    );
  }
  function result() {
    if (game.evening) {
      const [josh, n] = games.record();
      if (game.evening.josh !== josh || game.evening.nick !== n || game.evening.opened !== !!f().road_champagne)
        game.evening = eveningResult({ ...game.evening, josh, nick: n, opened: !!f().road_champagne });
    }
  }
  function set(st: RoadStage, restore = false) {
    f().road_stage = st;
    elapsed = 0;
    const tracker = s.guidance?.tracker;
    for (const other of stages)
      if (other !== st && tracker?.state('obj_road_' + other) === 'active') tracker.complete('obj_road_' + other);
    const id = 'obj_road_' + st;
    tracker?.start(id);
    if (!restore && checkpoints.some((c) => c === st)) {
      result();
      s.events.emit('checkpoint:reached', { id: 'cp_road_' + st, label: tracker?.def(id).title ?? 'One for the Road' });
    }
  }
  function reset() {
    loaded = switching = horn = false;
    talk.reset();
    panel.close(true);
    games.close();
    nick.reset();
    seat?.();
    seat = undefined;
    scope = timer = previewAt = toastTime = 0;
    note.remove();
    badge.removeFromParent();
    preview?.remove();
  }
  function restore() {
    loaded = true;
    player.control.set({ weapons: false, flashlight: false });
    if (now() === 'start' && !f().road_stood && at('bench', 1.4))
      seat = player.control.push({ seated: true }, 'road_bench');
    if (!f().road_stage) talk.say('start');
    set(now(), !!f().road_stage);
  }
  function target(): Key {
    switch (now()) {
      case 'start':
        return 'bench';
      case 'bell':
      case 'ready':
        return 'door';
      case 'dinner':
      case 'home':
        return 'dinner';
      case 'darts':
        return 'tape';
      case 'pack':
        return remaining(f())[0] ?? 'bag';
      case 'favour':
        return 'bag';
      case 'photo':
        return f().road_worn ? 'pose' : 'bag';
      case 'stairs':
      case 'street':
        return 'carStep';
      default:
        return 'latch';
    }
  }
  function joinDinner() {
    finishDinner(f());
    talk.say('letter', true);
    set('home');
    seat?.();
    seat = player.control.push({ seated: true }, 'road_dinner');
  }
  use(
    'bench',
    'Run stability trial',
    () => games.open('trial'),
    () => now() === 'start',
    size(0.37)
  );
  use(
    'bench',
    'Show Nick the result',
    () => talk.say('show', true),
    () => now() === 'dinner' && !f().heard_show
  );
  use(
    'printer',
    'Read result',
    () => show('Bench trial 047', 'REFERENCE STABLE\nFiled in the research folder.'),
    () => has('bell') && !has('stairs')
  );
  use('computer', 'Use computer', () => games.open('computer'), undefined, size(0.29));
  use(
    'door',
    'Let Nick in',
    () => {
      sound('door');
      talk.interrupt();
      talk.say('welcome', true);
      talk.say('drawer', true);
      f().road_door = true;
      set('dinner');
    },
    () => now() === 'bell',
    [0.92, 1.16, 0.16]
  );
  use(
    'plates',
    'Set two plates',
    () => {
      f().road_plates = true;
      sound('plate');
    },
    () => now() === 'dinner' && !f().road_plates
  );
  use(
    'food',
    'Put out the takeaway',
    () => {
      f().road_food = true;
      sound('plate');
    },
    () => now() === 'dinner' && !f().road_food
  );
  use('dinner', 'Have dinner with Nick', joinDinner, () => now() === 'dinner', [0.71, 0.39, 0.56]);
  use(
    'dinner',
    'Eat and drink',
    () =>
      show('Dinner', 'Save the last spring roll for Nick.', {
        Eat: action(() => {
          f().road_eaten = true;
          sound('plate');
        }),
        Drink: action(() => {
          f().road_sip = true;
          sound('plate');
        }),
      }),
    () => now() === 'home',
    [0.72, 0.35, 0.52]
  );
  function toast() {
    toastTime = 12;
    function invite(choice?: string) {
      toastTime = 0;
      if (f().road_toast) return;
      f().road_toast = choice || 'silent';
      if (choice) talk.say(choice, true);
      talk.say('invite', true);
      set('darts');
    }
    show(
      'To Dr. Josh Burrill',
      'Nick raises his glass.',
      {
        'To forty-seven': () => {
          invite('research');
          panel.close();
        },
        'To the bloke who opened the letters': () => {
          invite('opening');
          panel.close();
        },
        'To paying my own rent': () => {
          invite('paid');
          panel.close();
        },
        'Raise a glass': () => panel.close(),
      },
      undefined,
      () => invite()
    );
  }
  function darts() {
    games.open('darts');
  }
  const canPlay = () => has('darts') && !has('stairs');
  use('darts', 'Play darts', darts, canPlay, [0.19, 0.5, 0.5]);
  use('tape', 'One for the road?', darts, canPlay, [0.58, 1.82, 0.57]);
  function pack(k: keyof typeof items, v: string | boolean = true) {
    if (!commit(f(), k, v)) return;
    sound('pack');
    if (k === 'case') talk.say('favour', true);
    else if (k === 'jumper') say(String(v));
    else say(k);
    const left = remaining(f());
    announce(
      left.length ? 'Packed · ' + (6 - left.length) + ' / 6' : 'Ready for tomorrow',
      left.length ? items[left[0]!] : 'Thalassa Deep'
    );
    if (!has('photo') && now() !== packingStage(f())) set(packingStage(f()));
  }
  const canPack = (key: keyof typeof items) => () => canPlay() && !f()['road_' + key];
  function papers(index = 0) {
    const paper = PAPERS[index]!;
    const canvas = document.createElement('canvas');
    canvas.width = 700;
    canvas.height = 990;
    const high = 'road_highlight_' + index;
    const page = f()[high]
      ? paper
      : { ...paper, lines: paper.lines.map((l) => (typeof l === 'string' ? l : { ...l, highlight: undefined })) };
    drawPaper(canvas.getContext('2d')!, 700, 990, page as typeof paper);
    if (index < 2) say('refusals');
    if (index === PAPERS.length - 1) say('notice');
    show(
      'Research folder',
      paper.heading + '    ·    ' + (index + 1) + ' / ' + PAPERS.length,
      {
        '‹ Previous': () => papers((index + PAPERS.length - 1) % PAPERS.length),
        'Next ›': () => papers((index + 1) % PAPERS.length),
        Highlight: () => {
          f()[high] = true;
          papers(index);
        },
        ...(!f().road_folder && { 'Pack folder': action(() => pack('folder')) }),
      },
      canvas
    );
  }
  use('folder', 'Read and pack papers', () => papers(), canPack('folder'));
  use('buds', 'Lift bill and pack earbuds', () => pack('buds'), canPack('buds'), size(0.19));
  use('phone', 'Pack personal phone', () => pack('phone'), canPack('phone'), size(0.37));
  use('pass', 'Pack provisional pass', () => pack('pass'), canPack('pass'));
  use(
    'jumper',
    'Choose a jumper',
    () =>
      show('Lab B runs cold', 'Lena says to bring a jumper.', {
        'Navy wool': action(() => pack('jumper', 'navy')),
        'Grey university': action(() => pack('jumper', 'grey')),
      }),
    canPlay,
    size(0.38)
  );
  function caseView(angle = 0) {
    show(
      'Laboratory transfer',
      'TAG Industries   /   Station Director only\nDO NOT OPEN',
      {
        'Turn left': () => caseView(angle - 0.56),
        'Turn right': () => caseView(angle + 0.56),
        'Check latch': () => {
          sound('keys');
          talk.say('latch');
          announce('Seal intact');
        },
        'Pack sealed case': action(() => pack('case')),
      },
      portraits?.inspect(angle)
    );
  }
  use(
    'case',
    'TAG delivery',
    () =>
      show('Station Director only', 'The tamper seal is intact.', {
        Examine: () => caseView(),
        'Pack sealed case': action(() => pack('case')),
      }),
    canPack('case'),
    size(0.34)
  );
  function checklist() {
    if (now() === 'darts') {
      set('pack');
      talk.say('packing');
    }
    const list = packing.map((k) => (f()['road_' + k] ? '✓  ' : '○  ') + items[k]).join('\n');
    show('Thalassa   /   14 March', list + '\n\nTransport confirmed   ·   Induction 09:00', {
      ...(f().road_folder && { 'Read papers': () => papers() }),
      ...(now() === 'photo' && !f().road_worn && { 'Wear pass': action(wear) }),
      ...(game.evening && { 'See photograph': action(review) }),
    });
  }
  use('bag', 'Packing checklist', checklist, canPlay, [0.58, 0.41, 0.46]);
  use('fish', 'Automatic feeder', () => {
    const fed = f().road_feed;
    show(
      'Aquarium',
      fed ? 'Fed this evening. Next feed tomorrow morning.' : 'Timer set for tomorrow morning.',
      fed
        ? {}
        : {
            'Feed the fish': action(() => {
              if (commit(f(), 'feed')) sound('feed');
              say('fish');
            }),
          }
    );
    if (fed) say('fish');
  });
  const photo = (key: 'grad' | 'tide', turn = false) => {
    const img = new Image();
    img.src = portraits?.photos()[key === 'grad' ? 0 : 2] ?? '';
    say(key);
    show(
      key === 'grad' ? 'Graduation' : 'University',
      key === 'grad'
        ? 'A suit two sizes too big. A tie covered in dolphins.'
        : turn
          ? 'LOW TIDE · In blue biro.'
          : 'Two soaked friends beside a battered car.',
      key === 'grad'
        ? {}
        : {
            'Turn over': () => photo(key, !turn),
          },
      turn ? undefined : img
    );
  };
  use('grad', 'Graduation picture', () => photo('grad'), undefined, size(0.18));
  use('tide', 'University snapshot', () => photo('tide'), undefined, size(0.17));
  use(
    'tv',
    'Television',
    () => {
      const choose = (n: number, line: string) =>
        action(() => {
          f().road_tv = n;
          talk.interrupt();
          if (n && has('dinner')) talk.say(line, false, true);
        });
      show('Local television', 'Harbour district   /   Evening listings', {
        News: choose(1, 'news'),
        Football: choose(2, 'football'),
        Documentary: choose(3, 'marine'),
        'Volume −': () => {
          f().road_tv_volume = Math.max(0, Number(f().road_tv_volume ?? 1) - 0.2);
          announce('Volume', Math.round(Number(f().road_tv_volume) * 100) + '%');
        },
        'Volume +': () => {
          f().road_tv_volume = Math.min(1, Number(f().road_tv_volume ?? 1) + 0.2);
          announce('Volume', Math.round(Number(f().road_tv_volume) * 100) + '%');
        },
        Off: choose(0, ''),
      });
    },
    undefined,
    [0.58, 0.39, 0.2]
  );
  use('stereo', 'Stereo', () =>
    show(
      'Josh’s records',
      'Choose a side.',
      Object.fromEntries(
        ['Off', 'Sunday Service', 'Atlantic Avenue', 'Static Harbour'].map((label, i) => [
          label,
          action(() => {
            f().road_stereo = i;
            say('music' + i);
          }),
        ])
      )
    )
  );
  use(
    'balcony',
    'Slide balcony door',
    () => {
      f().road_balcony = !f().road_balcony;
      sound('door');
      if (f().road_balcony) say('balcony');
    },
    undefined,
    [0.89, 1, 0.26]
  );
  use(
    'scope',
    'Telescope · cycle zoom',
    () => {
      scope = scope === 0 ? 26 : scope === 26 ? 11 : 0;
      announce(
        scope ? 'Harbour telescope' : 'Telescope lowered',
        scope ? 'Look around. Use again to zoom or walk away.' : ''
      );
    },
    undefined,
    [0.47, 0.6, 0.45]
  );
  const messages = ['landlord', 'recruit', 'old'];
  let msg = 0;
  function machine(play = false) {
    const name = messages[msg]!;
    if (play) {
      talk.interrupt();
      talk.say(name, false, true);
    }
    show('Saved messages   ·   ' + (msg + 1) + ' / 3', s.dialogue.line('road_' + name + '_01').text, {
      [play ? 'Repeat' : 'Play']: () => machine(true),
      Next: () => {
        talk.interrupt();
        msg = (msg + 1) % 3;
        machine();
      },
      Stop: () => {
        talk.interrupt();
        machine();
      },
    });
  }
  use('answer', 'Answering machine', () => machine());
  use(
    'whiteboard',
    'Read annotations',
    () =>
      show(
        'Thermal response',
        'Low peak → increase input\nTail offset → centre with balance\nOvershoot → increase damping\n\nREMEMBER TO EAT SOMETHING   ☺\n— N'
      ),
    undefined,
    [0.2, 0.58, 0.75]
  );
  use(
    'fridge',
    'Open fridge',
    () => {
      f().road_fridge = true;
      const drinks: Choices = {};
      if (now() === 'dinner')
        for (const drink of ['Water', 'Beer'])
          drinks[drink] = action(() => {
            f().road_drink = drink;
            sound('plate');
          });
      if (!f().road_champagne && has('dinner'))
        drinks['Open the bottle'] = action(() => {
          if (commit(f(), 'champagne')) {
            f().road_drink = 'wine';
            sound('wine');
            say('wine');
            result();
          }
        });
      show(
        'Cold shelf',
        f().road_champagne
          ? 'Milk. Three cartons. Something that used to be lettuce.'
          : 'A strip of masking tape around the bottle.\n\nOPEN WHEN SOMEBODY SAYS YES',
        drinks,
        undefined,
        () => {
          f().road_fridge = false;
        }
      );
    },
    undefined,
    [0.49, 0.83, 0.45]
  );
  function keepsake(index = 0) {
    const things = [
      'Student ID   /   J. Burrill',
      'Stopwatch   /   stuck on 03:12',
      'Two tickets, both stubs still attached',
      'Prototype 01   /   a crooked dial',
      'HOUSE DARTS CHAMPION   /   Nick Cousineau',
    ];
    if (index === 4) say('box');
    show('Spare cupboard', things[index]!, {
      Next: () => keepsake((index + 1) % things.length),
      'Turn trophy': () => keepsake(4),
    });
  }
  use('box', 'Look through box', () => keepsake());
  use(
    'laundry',
    'Check wash',
    () =>
      show(
        'Washing machine',
        f().road_washed
          ? 'Cycle complete'
          : 'Final spin   ·   ' + Math.ceil(Math.max(0, 55 - Number(f().road_wash || 0))) + ' s',
        {
          Silence: action(() => {
            f().road_silent = true;
            sound('quietWasher');
          }),
        }
      ),
    undefined,
    size(0.36)
  );
  use(
    'mirror',
    'Look in mirror',
    () => {
      talk.say('mirror');
      show('Dr. Burrill', 'Research Scientist   ·   Lab B', {}, portraits?.portrait(false, 0, 0, true, false));
    },
    undefined,
    [0.48, 0.48, 0.25]
  );
  const preview = document.createElement('canvas');
  preview.width = 512;
  preview.height = 320;
  preview.className = 'road-preview';
  function wear() {
    f().road_worn = true;
    talk.say('picture', true);
    announce('Get in the photograph', 'Stand by Nick and face the phone on the counter.');
  }
  function review() {
    const record = game.evening;
    if (!record) return;
    const img = new Image();
    const source = record.still ?? portraits?.portrait(record.portrait === 'pair', record.offset).toDataURL();
    if (source) {
      img.alt = record.portrait === 'pair' ? 'Nick and Josh by the bookshelves' : 'Josh in his provisional badge';
      img.onerror = () => {
        img.onerror = null;
        if (portraits) img.replaceWith(portraits.portrait(record.portrait === 'pair', record.offset));
        else img.remove();
      };
      img.src = source;
    }
    show('13 March', 'Saved on Nick’s phone.', {}, source ? img : undefined);
  }
  function accept(solo: boolean, offset: number) {
    timer = 0;
    note.remove();
    preview.remove();
    const [josh, n] = games.record();
    portraits?.portrait(!solo, offset);
    game.evening = eveningResult({
      version: 1,
      josh,
      nick: n,
      opened: !!f().road_champagne,
      portrait: solo ? 'solo' : 'pair',
      offset,
      still: portraits?.snapshot(),
    });
    sound('shutter');
    if (!s.settings.get().reducedFlashing)
      s.ui.animate([{ filter: 'brightness(1.4)' }, { filter: 'brightness(1)' }], 170);
    talk.say('delete', true);
    talk.say('late', true);
    set('ready');
    review();
  }
  function photoMenu(missed = false) {
    show(
      missed ? 'Lovely picture of me' : 'Self-timer',
      'Stand by the bookcase facing the phone, or let Nick take your portrait.',
      {
        [missed ? 'Retry' : 'Start timer']: action(() => {
          timer = 10;
        }),
        'Just me': action(() => {
          talk.say('employed', true);
          accept(true, 0);
        }),
      },
      missed ? portraits?.portrait(true, 0, 0, false) : undefined
    );
  }
  use(
    'selfie',
    'Photograph',
    () => photoMenu(),
    () => now() === 'photo' && !!f().road_worn,
    size(0.3)
  );
  use(
    'pose',
    'Set up photograph',
    () => {
      if (!f().road_worn) wear();
      else photoMenu();
    },
    () => now() === 'photo',
    [0.79, 1.25, 0.79]
  );
  function countdown(dt: number) {
    if (now() !== 'photo' || !f().road_worn || panel.active() || games.active()) return;
    if (!nick.inPhoto()) {
      if (timer) {
        timer = 0;
        preview.remove();
        note.remove();
        announce('Give Nick room to stand beside you', 'The timer will start when you are both in position.');
        f().road_retry = false;
      }
      return;
    }
    const distance = Math.hypot(player.body.x - ROAD.pose[0], player.body.z - ROAD.pose[2]);
    const framed = validPortrait(true, distance, 0);
    const dir = point('selfie').sub(s.camera.position);
    const heading = Math.atan2(-dir.x, -dir.z);
    const yaw = Math.atan2(Math.sin(player.yaw - heading), Math.cos(player.yaw - heading));
    const offset = THREE.MathUtils.clamp(
      (player.body.x - ROAD.pose[0]) * 0.5 + (player.body.z - ROAD.pose[2]) * 0.45,
      -0.65,
      0.65
    );
    if (!timer && framed && !talk.busy() && !f().road_retry) {
      timer = 10;
      talk.say('perfect');
    }
    if (!timer) return;
    const old = Math.ceil(timer);
    timer = Math.max(0, timer - dt);
    if (timer < 3 && Math.ceil(timer * 2) % 2 === 1 && Math.ceil((timer + dt) * 2) % 2 === 0) sound('timer');
    if (Math.ceil(timer) !== old) {
      sound('timer');
      if (old === 4) talk.say('employed');
      if (old === 8 && Math.abs(yaw) > 0.72) talk.say('turn');
      if (old === 6 && at('selfie', 1.8)) talk.say('close');
    }
    if (!note.isConnected) {
      if (portraits) s.ui.append(preview);
      s.ui.append(note);
    }
    note.textContent = 'Look towards the phone   ·   ' + Math.ceil(timer);
    if ((previewAt -= dt) <= 0 && portraits) {
      previewAt = 0.1;
      preview.getContext('2d')!.drawImage(portraits.portrait(true, offset, yaw, framed), 0, 0);
    }
    if (timer > 0) return;
    note.remove();
    preview.remove();
    if (validPortrait(nick.inPhoto(), distance, yaw)) accept(false, offset);
    else {
      f().road_retry = true;
      talk.say('miss');
      photoMenu(true);
    }
  }
  use(
    'door',
    'Walk Nick to his car',
    () => {
      result();
      sound('door');
      talk.say('keys', true);
      talk.say('stairs', true);
      f().road_door = true;
      set('stairs');
    },
    () => now() === 'ready',
    [0.86, 1, 0.22]
  );
  use(
    'latch',
    'Head back inside',
    () => {
      switching = true;
      sound('door');
      s.input?.discardActions();
      s.transitionLevel('upper_deck');
    },
    () => now() === 'return',
    [1.1, 1.3, 0.26]
  );
  function cues(dt: number) {
    const flags = f();
    if (has('dinner') && !has('stairs') && !flags.road_washed) {
      flags.road_wash = Number(flags.road_wash || 0) + dt;
      if (flags.road_wash > 55 && !talk.busy()) {
        flags.road_washed = true;
        if (!flags.road_silent) {
          sound('washer');
          say('laundry');
        }
      }
    }
    if (toastTime > 0 && (toastTime -= dt) <= 0) panel.close();
    if (flags.heard_old) say('kept');
    if (now() === 'bell') {
      if (elapsed > 15) talk.say('waitDoor');
      if (elapsed > 32) talk.say('hungry');
    }
    if (now() === 'home' && !flags.road_toast && !panel.active() && !games.active()) {
      if (!flags.heard_letter && !flags.road_talk) talk.say('letter', true);
      if (flags.heard_letter && at('dinner', 4.8)) toast();
    }
    if (now() === 'darts' && at('bag', 2.4)) {
      set('pack');
      talk.say('packing');
    }
    if (flags.heard_favour && !flags.road_asked) {
      flags.road_asked = true;
      if (now() === 'favour') set('photo');
    }
    if (now() === 'photo') {
      if (!flags.road_worn) talk.say('badge', true);
      countdown(dt);
    }
    if (now() === 'stairs' && player.body.z > 34) set('street');
    if (now() === 'street' && at('carStep', 4.4) && nick.nearCar()) talk.say('bye', true);
    if (now() === 'street' && flags.heard_bye) {
      if (!flags.road_car) sound('car');
      flags.road_car = Number(flags.road_car || 0) + dt;
      if (flags.road_car > 2 && !horn) {
        horn = true;
        sound('horn');
      }
      if (flags.road_car > 6) set('return');
    } else if (now() === 'return') flags.road_car = Math.min(15, Number(flags.road_car || 0) + dt);
  }
  off.push(s.events.on('game:restarted', reset));
  return {
    gates: { sidearm: () => false, tutorials: () => false, paFree: () => false },
    controller: (frame) => panel.controller(frame) || games.controller(frame),
    ownsPointer: () => panel.active() || games.ownsPointer(),
    talking: () => !!talk.current,
    afterJump: reset,
    async preload() {
      const lines = s.dialogue.allLines().filter((l) => l.id.startsWith('road_'));
      await Promise.all([
        s.voicePlayer?.loadLines(lines, 3),
        roadCamera()
          .then((r) => {
            if (disposed) r.dispose();
            else portraits = r;
          })
          .catch((error) => console.warn('Portrait renderer unavailable, saving composition only', error)),
      ]);
    },
    objectivePosition(id) {
      if (id !== 'obj_road_' + now()) return null;
      const [x, y, z] = ROAD[target()];
      return { x, y, z };
    },
    view() {
      if (scope && !at('scope', 1.5)) scope = 0;
      if (scope) return { fov: scope };
      if (games.darts() === 'josh' && at('tape', 0.9)) return { fov: 40 };
    },
    update(dt) {
      if (game.mode !== 'playing' || switching || dt <= 0) return;
      if (!loaded) restore();
      elapsed += dt;
      if (seat && (player.velocity.length() > 0.05 || player.crouching || !['start', 'home'].includes(now()))) {
        seat();
        seat = undefined;
        f().road_stood = true;
      }
      if (f().road_worn && s.playerBody && !badge.parent) {
        const chest = s.playerBody.humanoid.bones.chest;
        chest.add(badge);
        badge.position.set(0.083, 0.035, -0.154);
      }
      if (!has('home') || has('darts')) f().road_raised = false;
      games.update(dt);
      talk.update(dt);
      nick.update(dt, talk.group, games.darts());
      audio.update(dt, talk.busy());
      cues(dt);
      result();
      s.events.emit('road:state', { flags: f(), time: game.playTime });
    },
    debug: () => ({
      road: {
        state: () => ({
          stage: now(),
          target: target(),
          line: talk.current,
          nick: nick.position().toArray(),
          timer,
          interactions: available.filter((i) => i.enabled()).map((i) => i.key),
          results: games.record(),
        }),
      },
    }),
    dispose() {
      disposed = true;
      reset();
      off.forEach((fn) => fn());
      games.dispose();
      nick.dispose();
      panel.dispose();
      audio.dispose();
      portraits?.dispose();
      badge.geometry.dispose();
      badge.material.map?.dispose();
      badge.material.dispose();
    },
  };
}
