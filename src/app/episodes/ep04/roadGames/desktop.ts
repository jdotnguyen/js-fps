import { PAPERS, lineText } from '../../../../cinematic/subDescentPapers.ts';
import { Rng } from '../../../../core/rng.ts';
import { dials, trace, trial } from '../../../../game/roadTrial.ts';
import { Breakwater, cave, readBoard } from '../../../../game/roadBreakwater.ts';
import type { Flags } from '../../../../script/types.ts';
import type { Panel } from './panel.ts';

function scope(c: CanvasRenderingContext2D, levels: number[]) {
  c.fillStyle = '#061b22';
  c.fillRect(0, 0, 640, 200);
  c.fillStyle = '#9ad8c516';
  c.fillRect(0, 101, 640, 18);
  for (let i = 0; i < 640; i += 20) c.fillRect(i, 0, 1, 200);
  for (let i = 10; i < 200; i += 20) c.fillRect(0, i, 640, 1);
  for (const target of [true, false]) {
    c.lineWidth = target ? 2 : 3;
    c.setLineDash(target ? [6, 5] : []);
    c.strokeStyle = target ? '#f6b657' : '#6de3cb';
    c.beginPath();
    for (let i = 0; i < 640; i++) c.lineTo(i, 110 - 85 * trace(i / 640, target ? undefined : levels));
    c.stroke();
  }
  c.font = 'bold 14px system-ui';
  c.fillStyle = '#f6b657';
  c.fillText('Reference', 495, 24);
  c.fillStyle = '#6de3cb';
  c.fillText('Trial', 580, 24);
}

export function experiment(ui: Panel, flags: Flags, event: (key: string) => void) {
  const model = trial(flags);
  const render = () => {
    ui.title('Thermal stabilisation study', 'BURRILL RESEARCH    /    BENCH TRIAL 047', () => ui.close());
    const c = ui.screen(200);
    scope(c, model.read());
    if (flags.road_stable) {
      ui.item('p', 'REFERENCE STABLE   ·   Trial 047 saved. The report is in the printer.');
      if (!flags.road_trial_done) ui.button('File results', () => {
        if (!model.file()) return;
        ui.close();
        event('filed');
      });
      ui.button('Leave bench', () => ui.close());
      return;
    }
    ui.item('p', 'Match the amber reference. Adjust the peak, centre the tail and settle the oscillation.');
    const row = ui.item('div', '');
    row.className = 'road-dials';
    const labels = dials.map((name, i) => {
      const group = ui.item('div', '', row);
      const label = ui.item('strong', '', group);
      for (const delta of [-1, 1]) {
        ui.button(delta < 0 ? '−' : '+', () => {
          event('click');
          model.set(i, model.read()[i]! + delta);
          refresh();
        }, group).setAttribute('aria-label', (delta < 0 ? 'Lower ' : 'Raise ') + name);
      }
      return label;
    });
    const feedback = ui.item('p', '');
    feedback.className = 'road-log';
    feedback.role = 'status';
    let checking = false;
    function refresh() {
      const levels = model.read();
      labels.forEach((label, i) => { label.textContent = dials[i] + '   ' + levels[i]; });
      scope(c, levels);
      feedback.textContent = checking ? model.hint() : (model.misses() ? 'Outside the stability window. Adjust and retry.' : '');
    }
    refresh();
    ui.button('Run trial', () => {
      const cue = model.run();
      if (cue) event(cue);
      if (flags.road_stable) event('print');
      render();
    });
    if (model.misses() >= 2) ui.button('Check notes', () => { checking = true; refresh(); });
    if (model.misses() >= 3) ui.button('Use marked settings', () => { model.assist(); checking = true; refresh(); });
    ui.button('Leave bench', () => ui.close());
  };
  render();
}

function drawCabinet(c: CanvasRenderingContext2D, game: Breakwater) {
  const water = c.createLinearGradient(0, 0, 0, 310);
  water.addColorStop(0, '#238499');
  water.addColorStop(1, '#0a3649');
  c.fillStyle = water;
  c.fillRect(0, 0, 640, 310);
  c.fillStyle = '#9df0d8aa';
  for (let i = 0; i < 52; i++) c.fillRect((i * 197 + 640 - (game.scroll * .33 % 640)) % 640, (i * 121) % 310, 2, 2);
  for (let x = 0; x < 640; x += 4) {
    const { top, bottom } = cave(game.scroll + x);
    c.fillStyle = '#185762';
    c.fillRect(x, 0, 4, Math.floor(top));
    c.fillRect(x, Math.floor(bottom), 4, 310);
    c.fillStyle = '#081e2c';
    c.fillRect(x, 0, 4, Math.floor(top) - 7);
    c.fillRect(x, Math.floor(bottom) + 7, 4, 310);
  }
  for (const target of game.targets) {
    const x = target.x - game.scroll;
    c.strokeStyle = target.cell ? '#a2ff8b' : '#ffd764';
    c.lineWidth = 3;
    c.beginPath();
    if (target.cell) {
      c.rect(x - 8, target.y - 10, 16, 20);
      c.moveTo(x, target.y - 5);
      c.lineTo(x, target.y + 5);
      c.moveTo(x - 5, target.y);
      c.lineTo(x + 5, target.y);
    } else c.arc(x, target.y, 9, 0, Math.PI * 2);
    c.stroke();
  }
  c.save();
  c.translate(game.x, game.y);
  c.fillStyle = game.flicker > 0 ? '#ff927a' : '#ffca4d';
  c.fillRect(-23, -9, 6, 18);
  c.fillRect(-8, -15, 12, 6);
  c.beginPath();
  c.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#0a394a';
  c.fillRect(6, -6, 8, 10);
  c.restore();
  c.fillStyle = '#081e2c';
  c.fillRect(0, 0, 640, 30);
  c.fillStyle = '#e6fff5';
  c.font = 'bold 16px monospace';
  c.fillText('SCORE ' + game.score, 12, 21);
  c.fillText('PASSAGE ' + (1 + Math.floor(game.scroll / 900)), 245, 21);
  c.fillText('CELL', 454, 21);
  c.fillStyle = game.power < 20 ? '#ff977b' : '#a2ff8b';
  c.fillRect(502, 11, game.power * 1.25, 8);
}

const albums = ['University', 'Birthdays', 'Fishing trips', 'The old flat'];
const mail = PAPERS.filter(p => ['rejectHalvard', 'rejectNorthern', 'letter', 'email'].includes(p.id));
export function desktop(ui: Panel, flags: Flags, event: (key: string) => void, photos?: () => string[]) {
  let run: Breakwater | null = null;
  let display: CanvasRenderingContext2D | undefined;
  let previous = 0;
  const scores = () => readBoard(flags.road_scores);
  const detail = 'J. BURRILL    /    13 MAR';
  function home() {
    ui.title('Josh’s desktop', detail, () => ui.close());
    ui.button('Mail', () => inbox(0));
    ui.button('Research', () => history(46));
    ui.button('Photographs', () => album(0));
    ui.button('Breakwater', () => records());
    ui.button('Log out', () => ui.close());
  }
  function paging(index: number, count: number, go: (i: number) => void) {
    ui.button('‹ Previous', () => go((index + count - 1) % count));
    ui.button('Next ›', () => go((index + 1) % count)).focus();
    ui.button('Desktop', home);
    ui.button('Exit', () => ui.close());
  }
  function inbox(index: number) {
    const letter = mail[index]!;
    ui.title(letter.heading, 'INBOX    /    ' + letter.banner, home);
    ui.item('p', letter.lines.map(lineText).join('\n'));
    paging(index, mail.length, inbox);
  }
  function history(index: number) {
    const current = index === 46;
    ui.title('Thermal response   /   ' + String(index + 1).padStart(3, '0'), 'RESEARCH    /    REFERENCE OVERLAY', home);
    const rng = new Rng('trial ' + index);
    const levels = current ? trial(flags).read() : [rng.int(1, 9), rng.int(2, 8), rng.int(1, 7)];
    scope(ui.screen(200), levels);
    ui.item('p', (current ? (flags.road_stable ? 'Stable' : 'Pending') : 'Unstable') + '    ·    ' +
      levels.map((value, i) => dials[i] + ' ' + value).join('    ·    '));
    paging(index, 47, history);
  }
  function album(index: number) {
    ui.title(albums[index]!, 'PHOTOGRAPHS    /    ' + (index + 1) + ' OF ' + albums.length, home);
    if (index === 0 || index === 2) event(index === 0 ? 'grad' : 'tide');
    const url = photos?.()[index];
    if (url) {
      const img = ui.item('img', '');
      img.alt = 'Personal photograph · ' + albums[index];
      img.src = url;
    } else ui.item('p', 'The photo could not be opened.');
    paging(index, albums.length, album);
  }
  function records(last?: number) {
    run = null;
    display = undefined;
    ui.title('Breakwater', 'DEEP SEA SURVEY     /     HIGH SCORES', home);
    if (last !== undefined) ui.item('p', 'Battery empty   ·   Score ' + last.toLocaleString('en-US'));
    scores().forEach((r, i) => {
      const row = ui.item('div', (i + 1) + '     ' + r.name);
      row.className = 'road-score';
      ui.item('span', r.score.toLocaleString('en-US'), row);
    });
    ui.item('p', 'Steer with arrows, WASD or left stick. Collect gold survey rings. Green cells replenish power. Avoid the cave walls.');
    ui.button(last === undefined ? 'Start' : 'Retry', () => {
      run = new Breakwater();
      previous = 0;
      ui.title('Breakwater', 'DEEP SEA SURVEY     /     GOLD RINGS +500     /     GREEN CELLS +12', () => records(), true);
      display = ui.screen(310);
      ui.button('End run', () => records());
      ui.button('Exit', () => { stop(); ui.close(); });
    });
    ui.button('Desktop', home);
    ui.button('Exit', () => ui.close());
  }
  function stop() { run = null; display = undefined; }
  function update(dt: number) {
    if (!run || !display) return;
    run.update(dt, ...ui.axes());
    drawCabinet(display, run);
    if (run.score !== previous) event('click');
    previous = run.score;
    const board = scores();
    const result = run.finish(board);
    if (result) {
      flags.road_scores = JSON.stringify(result);
      if (run.score > board[0]!.score) event(run.score === 18500 ? 'record18500' : 'recordOther');
      records(run.score);
    }
  }
  return { home, stop, update };
}
