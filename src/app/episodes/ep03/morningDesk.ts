import type { SessionServices } from '../../episodeSession.ts';
import type { GamepadFrame } from '../../../core/gamepad.ts';
import { extensions, type Morning, type Contact } from '../../../game/minaMorning.ts';
import { duvalNote as reminder, manifestRows, registerRows } from './morningForms.ts';
import { papers } from './morningDetails.ts';
import { DeskReview, type ReviewItem } from './morningReview.ts';
import './morningDesk.css';

type DeskActions = {
  dial: (contact: Contact) => void;
  hangUp: () => void;
  key: () => void;
  reviewSound: (name: 'signalsDrawer' | 'signalsPapers') => void;
};

export function createDesk(s: SessionServices, morning: Morning, actions: DeskActions) {
  const panel = document.createElement('section');
  panel.role = 'dialog';
  panel.className = 'mina-paper';
  let release: (() => void) | undefined;
  let finish: (() => void) | undefined;
  let digits = '';
  let telephone = false;
  let ringing = false;
  let review: DeskReview | undefined;
  let leaf: HTMLElement;
  let back: HTMLElement;
  let line: HTMLElement;
  let display: HTMLElement;
  const close = (abort = false, completed = false) => {
    if (!release) return;
    if (ringing && !completed) actions.hangUp();
    telephone = ringing = false;
    const automatic = review?.automatic;
    review = undefined;
    panel.remove();
    release();
    release = undefined;
    s.resetController();
    s.input?.discardMovement();
    const done = finish;
    finish = undefined;
    if (!abort) {
      if (!automatic) s.input?.requestLock();
      done?.();
    }
  };
  const element = (tag: string, text: string, parent = panel) => {
    const item = document.createElement(tag);
    item.textContent = text;
    parent.append(item);
    return item;
  };
  const button = (label: string, click: () => void, parent = panel) => {
    const el = element('button', label, parent);
    el.onclick = click;
    return el;
  };
  function open(kind: ReviewItem | 'phone', label: string, done?: () => void) {
    if (!release) {
      release = s.player.control.push({ move: 'locked', look: 'locked', interact: false, weapons: false }, 'mina_desk');
      s.resetController();
      s.ui.append(panel);
      if (!review?.automatic && document.pointerLockElement) document.exitPointerLock();
    }
    panel.replaceChildren();
    panel.hidden = false;
    panel.dataset.kind = kind;
    panel.scrollTop = 0;
    panel.setAttribute('aria-label', label);
    panel.classList.toggle('switchboard', telephone);
    finish = done;
    panel.classList.toggle('in-hand',!!review);
    if (review) return;
    const header = element('small', '');
    const mark = document.createElement('img');
    mark.src = '/assets/brand/tag-mark.svg';
    mark.alt = '';
    header.append(mark);
    element('span', telephone ? 'THALASSA  /  SIGNALS' : 'THALASSA  /  ADMINISTRATION', header);
    element('span', '14 MAR', header);
    element('h2', label);
  }
  function turn(delta = 1) {
    if (!review?.turn(delta)) return;
    if (review.item !== 'callbacks') actions.reviewSound('signalsPapers');
    line.textContent = (review.index + 1) + ' / ' + review.count;
    if (review.item === 'manifest') {
      leaf.textContent = review.index ? '← →  Original' : '← →  Revision B';
      line.setAttribute('aria-label',review.index ? 'Revision B. Both passenger rows crossed out.' : 'Original');
    }
  }
  function putBack() {
    if (!review) return close();
    if (review.automatic || review.closing) return;
    if (review.item === 'card' && !review.ready) finish = undefined;
    review.closing = true;
    panel.hidden = true;
  }
  function inspect(id: ReviewItem, done?: () => void, row = -1) {
    review = new DeskReview(id,row);
    const label = id === 'clipboard' ? ['Director’s office · Appointments',
      ...registerRows(morning).filter(Boolean),duvalNote()].join(' · ') :
      id === 'manifest' ? [papers.manifest[0],...manifestRows.map(row => row.join(' '))].join(' · ') :
      id === 'place' || id === 'entry' || id === 'sign' || id === 'list' ? id : papers[id].join(' · ');
    open(id,label,done);
    if (review.automatic) {
      panel.hidden = true;
      return;
    }
    if (review.count > 1) {
      line = element('span','1 / ' + review.count);
      line.setAttribute('aria-live','polite');
      const verb = id === 'photo' ? 'Flip photo' : id === 'callbacks' ? 'Next entry' :
        id === 'manifest' ? 'Revision B' : 'Turn page';
      leaf = button('← →  ' + verb,() => turn());
      line.hidden = leaf.hidden = true;
    }
    const action = id === 'drawer' ? 'Close drawer' : id === 'clipboard' ? 'Put away' :
      id === 'card' ? 'Cancel' : 'Put down';
    back = button('E / B  ' + action,putBack);
    back.focus();
  }
  function updateReview(dt: number) {
    if (!review) return false;
    const ready = review.ready;
    const finished = review.step(dt,actions.reviewSound);
    if (review.sawRevision) s.game.flags.mina_revision = true;
    if (!ready && review.ready && !review.automatic) {
      if (review.item === 'card') back.textContent = 'E / B  Take pass';
      if (review.count > 1) {
        line.hidden = leaf.hidden = false;
        leaf.focus();
      }
    }
    return finished;
  }
  function duvalNote() {
    return reminder(morning);
  }
  function clipboard() { inspect('clipboard'); }
  const status = (text: string) => { line.textContent = text; };
  function press(key: string) {
    if (ringing) return;
    actions.key();
    if (key === '⌫') digits = digits.slice(0, -1);
    else if (key === 'Clear') digits = '';
    else digits = (digits.length === 4 ? '' : digits) + key;
    display.textContent = digits.padEnd(4, '–');
    status('Dial four digits');
    if (digits.length < 4) return;
    const contact = morning.contact(digits);
    if (!contact || contact === 'director') status('Unlisted number   /   Try again');
    else connect(contact);
  }
  function connect(contact: Contact) {
    if (ringing) return;
    ringing = true;
    status('Connecting…');
    actions.dial(contact);
  }
  function phone(message = 'Dial four digits') {
    digits = '';
    telephone = true;
    ringing = false;
    open('phone', 'Front office    /    Local lines');
    const directory = element('div', '');
    directory.className = 'directory';
    for (const name of ['operations', 'security', 'medbay'] as const) {
      const attempted = s.game.flags[name === 'operations' ? 'mina_ops' : 'mina_' + name];
      const entry = element('div', (attempted ? '✓ ' : '') + name, directory);
      element('span', extensions[name], entry);
      if (name === 'medbay' && morning.canCallMedbay) entry.className = 'requested';
    }
    display = element('output', '––––');
    line = element('strong', message);
    line.setAttribute('aria-live', 'polite');
    const pad = element('div', '');
    pad.className = 'digits';
    for (const key of [...'123456789', 'Clear', '0', '⌫']) button(key, () => press(key), pad);
    const director = morning.stage === 'dial' && morning.directorReady;
    const first = director ? button('Call Director', () => connect('director')) : pad.firstElementChild as HTMLElement;
    button('Hang up', () => close());
    first.focus();
  }
  const buttons = () => Array.from(panel.querySelectorAll('button'));
  function navigate(delta: number) {
    const all = buttons();
    const index = all.findIndex(b => b === document.activeElement);
    all[(index + delta + all.length) % all.length]?.focus();
  }
  function keyboard(e: KeyboardEvent) {
    if (!release) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat) return;
    if (e.key === 'Escape' || (review && e.code === 'KeyE') || (review?.item === 'clipboard' && e.code === 'KeyL')) putBack();
    else if (review && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) turn(e.key === 'ArrowLeft' ? -1 : 1);
    else if (telephone && /^\d$/.test(e.key)) press(e.key);
    else if (telephone && e.key === 'Backspace') press('⌫');
    else if (e.key === 'Enter' || e.key === ' ') buttons().find(b => b === document.activeElement)?.click();
    else if (e.key === 'Tab') navigate(e.shiftKey ? -1 : 1);
    else if (e.key.startsWith('Arrow')) navigate((['ArrowLeft','ArrowUp'].includes(e.key) ? -1 : 1) *
      (telephone && ['ArrowDown','ArrowUp'].includes(e.key) ? 3 : 1));
  }
  window.addEventListener('keydown', keyboard, true);
  return {
    inspect, updateReview, clipboard, phone, status, close, duvalNote,
    get review() { return review; },
    get active() { return !!release; },
    display(number: string) { display.textContent = number.padEnd(4, '–'); },
    controller({ pressed }: GamepadFrame) {
      if (!release) return false;
      if (pressed.has('B') || (review?.item === 'clipboard' && pressed.has('X'))) putBack();
      else if (review && (pressed.has('Left') || pressed.has('Right'))) turn(pressed.has('Left') ? -1 : 1);
      else if (pressed.has('A')) buttons().find(b => b === document.activeElement)?.click();
      else if (pressed.has('X') && telephone) press('⌫');
      else if (pressed.has('Left')) navigate(-1);
      else if (pressed.has('Right')) navigate(1);
      else if (pressed.has('Down')) navigate(telephone ? 3 : 1);
      else if (pressed.has('Up')) navigate(telephone ? -3 : -1);
      return true;
    },
    dispose() {
      close(true);
      window.removeEventListener('keydown', keyboard, true);
    },
  };
}
