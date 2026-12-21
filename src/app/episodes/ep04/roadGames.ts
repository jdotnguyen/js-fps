import * as THREE from 'three';
import {
  board, clearVisit, commitDart, houseRecord, laneReady, nickAim, releaseError, restoreVisit, saveVisit,
  startDarts, tape, turnFull, type Contact, type Darts,
} from '../../../game/roadDarts.ts';
import type { SessionServices } from '../../episodeSession.ts';
import { controls } from './roadGames/panel.ts';
import { desktop, experiment } from './roadGames/desktop.ts';
import { dartBoard } from './roadGames/board.ts';

type RoadGameOptions = {
  event(cue: string): void;
  nickReady?(): boolean;
  nickPosition?(): THREE.Vector3;
  photos?(): string[];
  speaking?(): boolean;
};

type Flight = { impact: Contact; duration: number; elapsed: number; x: number; y: number; z: number };
type Activity = 'trial' | 'computer' | 'darts';

export function createRoadGames(s: SessionServices, opts: RoadGameOptions) {
  const { event } = opts;
  const ui = controls(s);
  const wall = dartBoard(s.level.group);
  const read = () => houseRecord(s.game.flags);
  const uiScore = document.createElement('div');
  uiScore.className = 'road-oche';
  const ring = document.createElement('div');
  ring.className = 'road-oche-ring';
  const aim = new THREE.Vector3();
  let computer: ReturnType<typeof desktop> | undefined;
  let game: Darts | null = null;
  let flight: Flight | null = null;
  let release: (() => void) | undefined;
  let windup = 0;
  let wait = 0;
  let holding: number | null = null;
  let feedback = '';
  let flash = 0;
  let flags = s.game.flags;

  function one(cue: string) {
    const key = 'road_darts_' + cue;
    if (flags[key]) return;
    flags[key] = true;
    event(cue);
  }
  function draw() {
    wall.score(read(), game);
    wall.landed(game?.landed ?? [], game?.turn ?? 'josh');
  }
  draw();

  function endTurnView() {
    release?.();
    release = undefined;
    flight = null;
    holding = null;
    windup = flash = wait = 0;
    game = null;
    uiScore.remove();
    ring.remove();
    s.input?.discardActions();
    s.resetController();
    draw();
  }
  function close() {
    if (game) endTurnView();
    computer?.stop();
    computer = undefined;
    ui.close();
  }

  function begin(match: Darts) {
    ui.close();
    game = match;
    if (!match.practice) saveVisit(match, flags);
    release = s.player.control.push({ interact: false, weapons: false }, 'road_darts');
    s.ui.append(uiScore, ring);
    windup = 1.1;
    draw();
    if (!match.practice && !match.visits) one('firstThrow');
  }

  function menu(winner?: string) {
    endTurnView();
    const saved = restoreVisit(flags);
    const [j, n] = read();
    const label = winner ? winner + ' wins' : saved ? 'Game in progress' : 'One for the road?';
    ui.title(label, 'HOUSE RECORD     /     JOSH ' + j + '    ·    NICK ' + n, close);
    ui.item('p', 'Three darts each. Three rounds. Highest total wins. In a tie, closest to the bull wins.');
    ui.item('p', 'Stand behind the yellow tape. Aim with your usual look controls. Use the interact button to suspend a game.');
    const instructions = ui.item('p', '');
    instructions.className = 'road-log';
    if (saved) {
      ui.button('Resume', () => begin(saved));
      ui.button('Abandon game', () => {
        saveVisit(null, flags);
        menu();
      });
    } else {
      ui.button(winner ? 'Rematch' : 'Play', () => {
        if (winner === 'Nick' && j + n === 77) one('rematch');
        begin(startDarts());
      });
      ui.button('Practise', () => begin(startDarts(true)));
    }
    const mode = ui.button('', () => {
      flags.road_direct = !flags.road_direct;
      updateMode();
    });
    function updateMode() {
      mode.textContent = flags.road_direct ? 'Use timed throw' : 'Use direct throw';
      instructions.textContent = flags.road_direct ? 'Direct throw · Press fire once.' :
        'Timed throw · Hold fire. Release as the ring closes. Early falls short, late rises.';
    }
    updateMode();
    ui.button(!saved && !winner ? 'Maybe later' : 'Leave', () => {
      if (!saved && !winner && j + n === 76) one('decline');
      close();
    });
  }

  function open(kind: Activity) {
    if (game || ui.active()) return;
    flags = s.game.flags;
    if (kind === 'trial') experiment(ui, flags, event);
    if (kind === 'computer') {
      computer = desktop(ui, flags, event, opts.photos);
      computer.home();
    }
    if (kind === 'darts') {
      one('dartsInvitation');
      menu();
    }
  }

  function launch(target: Contact, nick: boolean) {
    const actor = nick ? opts.nickPosition?.() : s.camera.position;
    // Josh's first visible dart is in flight below the eye. Nick has a short
    // shoulder wind-up before his dart leaves at shoulder height.
    const x = -(actor?.z ?? 0) + (nick ? .19 : .07);
    const y = nick ? -.22 : s.camera.position.y - board.y - .24;
    const z = (actor?.x ?? tape) - board.x - .33;
    flight = { impact: target, x, y, z, elapsed: nick ? -.35 : 0, duration: z / 9.5 };
    event(nick ? 'launchNick' : 'launchJosh');
  }

  function impact(match: Darts, target: Contact) {
    const [j, n] = read();
    const hit = commitDart(match, target, flags);
    if (!hit) return;
    draw();
    const miss = hit.radius > .225;
    const sound = hit.wire ? 'wire' : miss ? 'plaster' : 'cork';
    event(sound);
    feedback = hit.wire ? 'Wire   ·   0' : miss ? 'Miss' : match.round > 3 ?
      Math.round(hit.radius * 1000) + ' mm' : '+' + hit.points;
    uiScore.textContent = feedback;
    flash = turnFull(match) ? 1.24 : .55;
    if (match.practice || j + n > 76) return;
    if (match.winner) one(match.winner === 'josh' ? 'joshWins' : 'nickWins');
    else if (match.turn === 'nick') {
      if (miss) one('nickMiss');
    } else if (miss) one(flags.road_darts_wall ? 'wallAgain' : 'wall');
    else if (hit.points === 1 && !match.visits && match.landed.length === 1) one('one');
    else if (hit.points === 60) one('treble');
    else if (hit.points === 50) one('bull');
    else if (match.landed.length === 3 && match.landed.every(d => d.points >= 15)) one('strong');
  }

  function advance(match: Darts) {
    const [j, n] = read();
    if (match.winner) {
      menu(match.winner === 'nick' ? 'Nick' : 'Josh');
      return;
    }
    clearVisit(match);
    saveVisit(match, flags);
    draw();
    event('clear');
    wait = 0;
    windup = 1.2;
    if (match.practice || j + n > 76) return;
    if (match.visits === 1) one('sixWeeks');
    if (match.visits === 2) one('detective');
    if (match.visits === 3) one('window');
    if (match.visits === 4) one(match.score.josh > match.score.nick ? 'ahead' : match.score.josh < match.score.nick ? 'behind' : 'level');
    if (match.visits === 6) one('tied');
  }

  function updateGame(dt: number, match: Darts) {
    if (s.input?.wasPressed('interact')) {
      if (match.practice) close();
      else if (match.winner) advance(match);
      else menu();
      return;
    }
    const nick = match.turn === 'nick';
    const p = s.player.body;
    const other = opts.nickPosition?.();
    const ready = nick ? laneReady(other ?? { x: tape, z: 0 }, p) && (opts.nickReady?.() ?? true) :
      laneReady(p, other);
    ring.hidden = !ready || nick || !!flight || turnFull(match);
    const label = match.practice ? 'Practice' : 'Josh ' + match.score.josh + '   /   ' + match.score.nick +
      ' Nick    ·    ' + (match.round > 3 ? 'Closest to bull' : 'Round ' + match.round + ' of 3');
    let help = nick ? (ready ? 'Nick to throw' : 'Give Nick the tape · Step back') :
      !ready ? (p.x < tape ? 'Behind the line' : 'Stand just behind the yellow tape') :
      flags.road_direct ? 'Fire to throw' : 'Hold fire and release as the ring closes';
    if (s.input?.controllerActive) help = help.replace('Fire', 'RT').replace('fire', 'RT');
    const message = label + '\n' + (flash > 0 ? feedback : help) + '    ·    ' +
      (s.input?.controllerActive ? 'RB' : 'Interact') + (match.practice ? ' to leave' : ' for menu');
    if (uiScore.textContent !== message) uiScore.textContent = message;
    if (flight) {
      const f = flight;
      f.elapsed += dt;
      if (!ready && f.elapsed <= 0) { flight = null; windup = .85; return; }
      if (f.elapsed < 0) return;
      const t = Math.min(1, f.elapsed / f.duration);
      const x = f.x + (f.impact.x - f.x) * t;
      const y = f.y + (f.impact.y - f.y) * t + 4.9 * f.duration ** 2 * t * (1 - t);
      wall.draw[match.landed.length]?.(match.turn, x, y, f.z * (1 - t), .10 - .22 * t, true);
      if (t === 1) {
        flight = null;
        impact(match, f.impact);
        windup = 1.1;
      }
      return;
    }
    if (flash > 0) { flash -= dt; return; }
    if (turnFull(match)) { advance(match); return; }
    if (!ready) {
      holding = null;
      if (!nick && p.x < tape && !match.practice) one('feet');
      return;
    }
    if (nick) {
      if (opts.speaking?.()) return;
      windup -= dt;
      if (windup <= 0) launch(nickAim(match, read()[0] + read()[1]), true);
      return;
    }
    wait += dt;
    if (wait > 20 && !match.practice) one('wait');
    const input = s.input;
    const direct = !!flags.road_direct;
    if (input?.wasPressed('fire')) holding = 0;
    if (holding !== null && input?.isDown('fire')) holding += dt;
    const error = releaseError(holding ?? 0, direct);
    const size = 6 + Math.round(Math.abs(error) * 380);
    ring.style.width = ring.style.height = size + 'px';
    if (holding === null || (!direct && !input?.wasReleased('fire'))) return;
    holding = null;
    wait = 0;
    s.camera.getWorldDirection(aim);
    if (aim.x >= -.1) return;
    const dist = (board.x - s.camera.position.x) / aim.x;
    const hit = { x: -(s.camera.position.z + aim.z * dist), y: s.camera.position.y + aim.y * dist - board.y + error };
    if (Math.abs(hit.x) > 1.35 || Math.abs(hit.y) > 1.35) {
      feedback = 'Aim at the dartboard';
      flash = .65;
      return;
    }
    launch(hit, false);
  }

  const reset = () => { holding = null; };
  const off = s.events.on('game:mode', reset);
  window.addEventListener('blur', reset);
  return {
    open, close,
    record: read,
    darts: () => game?.turn ?? null,
    active: () => !!game || ui.active(),
    ownsPointer: ui.active,
    controller: ui.controller,
    update(dt: number) {
      if (flags !== s.game.flags) {
        flags = s.game.flags;
        if (game || ui.active()) close();
        draw();
      }
      if (dt <= 0) return;
      if (game) updateGame(dt, game);
      if (ui.active()) computer?.update(dt);
    },
    dispose() {
      if (game) endTurnView();
      computer?.stop();
      ui.dispose();
      wall.dispose();
      window.removeEventListener('blur', reset);
      off();
    },
  };
}
