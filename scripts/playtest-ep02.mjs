/**
 * Episode 02, on a private FULL campaign build. See ep02-menu-to-credits/handoff.md.
 * node scripts/playtest-ep02.mjs 4180 [dock|full|...]
 * Playwright drives the UI and keyboard. The debug scene supplies targeting without native pointer lock.
 *   breach          from josh_breach, detour to the radio before hiding, then verify control returns without damage
 *
 * Freight Storage (ep02-freight-sound-and-escape task 5.5). Every route uses ordinary keys, E and LMB, with debug
 * yaw/pitch for aim only: no teleports, forced flags or injected noises. The Stalker is followed through its live
 * `freight:stalker_pose`; a catch stops a success route with its trail and recent sounds.
 *   freight         from `freight_entry`: both crossings, then the real canister throw from the Mezzanine and a walk out
 *                   (`full` and `late` take this route too)
 *   freight-throw   from `freight_open`: repeat the throw from the open checkpoint
 *   freight-sprint  from `freight_entry`: the old sprint down Lane 2 straight after release; a catch is a valid result
 *   freight-quiet   from `freight_open`: crouched, waits out the stair lamp's investigation and the dispatch search
 *   freight-chute   from `freight_open`: crouched to cover, drops the reject bin, and walks out once it goes for the hopper
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { getChemPuzzle, solveChemPuzzle } from '../src/game/chemPuzzle.ts';

const jumps = {
  lab: 'josh_lab', vault: 'josh_vaults', breach: 'josh_breach', trails: 'josh_trails', late: 'josh_trails', freight: 'freight_entry',
  'freight-throw': 'freight_open', 'freight-sprint': 'freight_entry', 'freight-quiet': 'freight_open', 'freight-chute': 'freight_open',
  service: 'josh_service', jay: 'jay_r16c', pass: 'jay_dock', keeper: 'jay_keeper',
  tunnel: 'jay_tunnel', ending: 'jay_r16a',
};

const [, , port, phase = 'full'] = process.argv;
assert.match(port ?? '', /^418[0-3]$/, 'Pass your private playtest server port');
const { chromium } = await import(process.env.PLAYWRIGHT_CORE
  ? pathToFileURL(join(process.env.PLAYWRIGHT_CORE, 'index.mjs')).href : 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const started = Date.now();
const errors = [];
const log = (...args) => console.log(Math.round((Date.now() - started) / 1000) + 's', ...args);
let page;
try {
  const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await context.addInitScript(() => { Element.prototype.requestPointerLock = async () => {}; });
  page = await context.newPage();
  page.setDefaultTimeout(25000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  page.on('requestfailed', r => {
    if (r.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(r.failure()?.errorText + ' ' + r.url());
  });
  page.on('console', m => {
    if (m.type() === 'error' || /\[credits\].*(failed|skipped)/i.test(m.text())) errors.push(m.text());
    if (/scratch session|session\] ready/.test(m.text())) log(m.text());
  });
  // Native pointer lock stays stubbed. Give the Look tutorial relative mouse input in this page only.
  void tutorials().catch(e => { if (!page.isClosed()) errors.push(e.message); });
  await run();
  assert.deepEqual(errors, []);
  log('PASS', phase);
} catch (err) {
  if (page && !page.isClosed()) {
    log('FAILED', phase, await page.evaluate(() => {
      const s = window.__scene;
      return {
        text: document.body.innerText.slice(-550), mode: s?.game.mode, body: s?.player.body,
        room: s?.level.roomAt(s.camera.position)?.data.id, checkpoint: s?.game.checkpoint,
        focus: s?.interactions.focus?.target.id, flags: Object.keys(s?.game.flags ?? {}).slice(-15),
        freight: window.qaFreight && JSON.stringify({
          hunter: window.qaFreight.hunter, caught: window.qaFreight.caught, impacts: window.qaFreight.impacts,
          trail: window.qaFreight.trail.slice(-12), sounds: window.qaFreight.sounds.slice(-10), controls: window.qaFreight.controls,
        }),
      };
    }).catch(String), errors.slice(0, 5));
    const path = join(tmpdir(), 'ep02-qa-' + process.pid + '.png');
    await page.screenshot({ path, timeout: 4000 }).then(() => log(path), console.warn);
  }
  throw err;
} finally {
  await browser.close();
}

async function tutorials() {
  const card = page.locator('.tutorial:not([hidden]) #tutorial-title');
  const keys = { Move: 'w', Wayfinding: 'Tab', Interact: 'e', Flashlight: 'f', 'Fire / Reload': 'r', 'Bio-Synthesizer': 'e' };
  while (true) {
    await card.waitFor({ timeout: 0 });
    const title = await card.textContent();
    log('tutorial', title);
    if (title === 'Look') {
      await page.evaluate(() => { window.__scene.game.d.input.locked = true; });
      await page.mouse.move(100, 100);
      await page.mouse.move(400, 100);
      await page.evaluate(() => { window.__scene.game.d.input.locked = false; });
    } else {
      assert.ok(keys[title], 'Unexpected tutorial ' + title);
      await page.keyboard.press(keys[title], { delay: 90 });
    }
    await page.waitForTimeout(200);
  }
}

async function run() {
  const button = name => page.getByRole('button', { name });
  const visible = (selector, timeout = 60000) => page.locator(selector).first().waitFor({ timeout });
  const wait = (fn, arg, timeout = 90000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
  const flag = async (id, timeout = 210000) => {
    log('waiting for', id);
    await wait(key => !!window.__scene.game.flags[key], id, timeout);
    log(id);
  };
  const press = key => page.keyboard.press(key, { delay: 90 });
  const use = async (prompt, consumedByTutorial) => {
    await wait(([text, scene]) => {
      if (scene && window.__scene.sequences().isRunning(scene)) return true;
      const { interactions, player } = window.__scene;
      const target = [...interactions.items.values()].find(t => t.prompt.includes(text) && (t.enabled?.() ?? true));
      if (!target) return false;
      const [x, y, z] = target.box.min.map((v, i) => (v + target.box.max[i]) / 2);
      const b = player.body;
      player.yaw = Math.atan2(b.x - x, b.z - z);
      player.pitch = Math.atan2(y - b.y - player.eyeHeight, Math.hypot(b.x - x, b.z - z));
      return interactions.focus?.target === target;
    }, [prompt, consumedByTutorial], 14000);
    if (consumedByTutorial && await page.evaluate(id => window.__scene.sequences().isRunning(id), consumedByTutorial)) return;
    log('E', prompt);
    await press('e');
  };
  // Steer with debug yaw. The ordinary motor, gates, enemies and triggers stay live.
  const navRoute = (x, z) => page.evaluate(([x, z]) => {
    const { body, nav } = window.__scene.player;
    const goal = { x, y: body.y, z };
    if (nav && !nav.direct(body, goal, 0.35)) {
      const path = nav.findPath(body, goal, { radius: 0.35 });
      if (path) return path.map(p => [p.x, p.z]);
    }
    return [[x, z]];
  }, [x, z]);
  async function walk(...points) {
    for (const [x, z, scene] of points) {
      log('W →', x, z);
      const route = await navRoute(x, z);
      for (const point of route) {
        await leg(...point, scene);
        if (scene && await page.evaluate(id => window.__scene.sequences().isRunning(id), scene)) {
          log('Control taken by', scene);
          break;
        }
      }
    }
  }
  async function leg(x, z, scene, tolerance = 0.35, timeout = 18000) {
    const steer = ([x, z, scene, tolerance]) => {
      if (scene && window.__scene.sequences().isRunning(scene)) return true;
      // Caught in Freight: let go of the keys at once, the caller reports it.
      if (window.qaFreight && (window.qaFreight.caught || window.qaFreight.died)) return true;
      const p = window.__scene.player;
      const dx = p.body.x - x, dz = p.body.z - z;
      p.yaw = Math.atan2(dx, dz);
      p.pitch = -0.06;
      return Math.hypot(dx, dz) < tolerance;
    };
    if (await page.evaluate(steer, [x, z, scene, tolerance])) return;
    await page.keyboard.down('w');
    try {
      await page.waitForFunction(steer, [x, z, scene, tolerance], { timeout });
    } finally {
      await page.keyboard.up('w');
    }
  }
  const episode = page.locator('.episode-card.playable').filter({ hasText: 'Research Wing' });
  const url = new URL('http://127.0.0.1:' + port + '/?slot=scratch&debug&nosplash');
  if (phase in jumps) {
    url.searchParams.set('level', 'research_wing');
    url.searchParams.set('jump', jumps[phase]);
  } else assert.ok(['full', 'dock'].includes(phase));
  log(url.href);
  await page.goto(url.href, { waitUntil: 'domcontentloaded' });
  if (phase in jumps) {
    await wait(() => window.__scene?.game.mode === 'playing');
    await press('Enter');
    await wait(() => document.querySelector('.term-switchboard:not([hidden])')
      || (window.__scene.game.playTime > 1 && document.querySelector('#loading-screen')?.hidden !== false));
  } else await opening();

  // The chase gates the platform until the group is cleared. Use live game inputs, with the
  // same headless look assistance as other interactions. Actor points exclude defeated enemies.
  async function clearMaintenance() {
    log('Maintenance encounter: debug steering, mouse clicks, R/V/E');
    await page.mouse.move(480, 270);
    await page.evaluate(() => { window.__scene.game.d.input.locked = true; });
    try {
      for (let i = 0; i < 100; i++) {
        const state = await page.evaluate(() => {
          const { level, player, game, npcs } = window.__scene;
          if (game.flags.wing_jay_w13_done) return { cleared: true };
          const b = player.body;
          const cast = new Set(npcs().ids().map(id => npcs().actor(id, false)?.position));
          const distance = p => Math.hypot(p.x - b.x, p.z - b.z);
          const targets = [...level.actorPoints()].filter(p => !cast.has(p) && distance(p) < 8);
          const target = targets.sort((a, b) => distance(a) - distance(b))[0];
          if (target) {
            player.yaw = Math.atan2(b.x - target.x, b.z - target.z);
            player.pitch = Math.atan2(target.y + 1.35 - b.y - player.eyeHeight, distance(target));
          }
          return { count: targets.length, distance: target && +distance(target).toFixed(2),
            grabbed: player.grabProgress !== null, mag: game.captureLoadout().ammo.pistol.mag,
            mode: game.mode, hp: player.vitals.hp, x: b.x, z: b.z };
        });
        if (state.cleared) return;
        if (i % 8 === 0) log('Maintenance', state);
        assert.equal(state.mode, 'playing');
        if (state.grabbed) {
          await press('v');
          for (let n = 0; n < 6; n++) await press('e');
        } else if (state.mag === 0) {
          await press('r');
          await page.waitForTimeout(1300);
        } else if (state.count) {
          if (state.distance < 1.4 && i % 5 === 0) await press('v');
          await page.mouse.down();
          await page.waitForTimeout(65);
          await page.mouse.up();
        }
        await page.waitForTimeout(170);
      }
      throw new Error('Maintenance encounter still active');
    } finally {
      await page.evaluate(() => { window.__scene.game.d.input.locked = false; });
    }
  }

  async function opening() {
    await button(/^New game$/i).click();
    await episode.waitFor();
    assert.equal(await page.locator('.episode-card.completed').count(), 0);
    await episode.click();
    await button(/^Slot 1.*Empty/i).click();
    await button(/^Story/i).click();
    log('New game → Research Wing → Slot 1 → Story');
    for (const selector of ['.cold-open.run', '.cinematic']) {
      await visible(selector, 120000);
      log(selector, 'hold Space to skip');
      await page.keyboard.down('Space');
      await page.locator(selector).waitFor({ state: 'hidden', timeout: 12000 });
      await page.keyboard.up('Space');
    }
    await flag('wing_docked');
    await page.evaluate(() => {
      const { events } = window.__scene;
      window.qaEvents = [];
      for (const event of ['wing:case_handed', 'wing:radio_taken', 'player:died', 'game:restarted']) {
        events.on(event, () => window.qaEvents.push(event));
      }
    });
    assert.deepEqual(await page.evaluate(() => {
      const { game, level } = window.__scene;
      return [game.episode, game.slot, game.difficulty, level.source.id, !!game.flags.act_jay];
    }), ['ep02', 0, 'story', 'research_wing', false]);
    await use('Hand over the case');
    await wait(() => window.qaEvents.includes('wing:case_handed'), null, 3500);
    await flag('wing_case_given');
    await use('Take the radio');
    await wait(() => window.qaEvents.includes('wing:radio_taken') && window.__scene.game.d.inventory.has('station_radio'), null, 4000);
    assert.equal(await page.evaluate(() => window.__scene.game.d.inventory.has('tag_case')), false);
  }
  if (phase === 'dock') return;
  // W9's dock door is west of its spine door. Turn inside the rinse chamber,
  // clear of both jambs, and use the same route in reverse on Jay's return.
  const dockDoor = [84, 92];
  const rinse = [84, 88];
  const spineDoor = [88, 88];
  const spineNorth = [88, 52];
  const lobbyTurn = [84, 52];
  if (phase === 'full') {
    await flag('wing_hale_gone');
    await walk([94, 92], dockDoor, rinse);
    await flag('cp:cp_wing_spine');
    await walk(spineDoor, [88, 76], [91.3, 76]);
  }
  if (['full', 'lab'].includes(phase)) {
    await flag('wing_lab_met');
    await walk([93, 76.7], [97, 76.7], [99.55, 78]);
    await use('Operate the bio-synthesizer');
    await wait(() => window.__scene.chem()?.active);
    await page.waitForTimeout(1300);
    const variant = await page.evaluate(() => window.__scene.game.flags.chem_variant_bs03);
    assert.ok(Number.isInteger(variant));
    const moves = solveChemPuzzle(getChemPuzzle('ep02_josh_synth', variant));
    for (const { from, to } of moves) {
      await wait(() => !window.__scene.chem().operating.synth.isBusy() && !document.querySelector('.tutorial:not([hidden])'));
      const key = { '01': '1', '10': '2', '12': '3', '21': '4' }['' + from + to];
      log('Batch 47', variant, key);
      await press(key);
    }
    await flag('cp:cp_wing_batch47');
    await flag('obj:obj_wing_to_lab_b');
    await walk([99.5, 76.6], [92, 76], [88, 76]);
  }
  if (['full', 'lab', 'vault'].includes(phase)) {
    await walk([88, 67]);
    await flag('cp:cp_wing_vaults');
    await flag('cp:cp_wing_breach');
    await walk([88, 76], [91.3, 76]);
  }
  if (['full', 'lab', 'vault', 'breach'].includes(phase)) {
    await flag('wing_hid');
    const vital = await page.evaluate(() => window.__scene.player.vitals.hp);
    if (phase === 'breach') {
      await walk([93, 76.7], [97, 76.7], [99.55, 78]);
      assert.equal(await page.evaluate(() => window.__scene.player.control.state.move), 'free');
      await walk([97, 76.7], [93, 76.7]);
    }
    await walk([92, 76], [92.3, 79.35], [93.1, 79.35]);
    await wait(() => {
      const { move, look } = window.__scene.player.control.state;
      return move === 'locked' && look === 'locked';
    }, null, 12000);
    await wait(() => {
      const { move, look } = window.__scene.player.control.state;
      return move === 'free' && look === 'free';
    }, null, 55000);
    assert.equal(await page.evaluate(() => window.__scene.player.vitals.hp), vital);
    if (phase === 'breach') return;
    await flag('cp:cp_wing_trails');
    await walk([92, 76]);
  }
  if (['full', 'lab', 'vault', 'trails', 'late'].includes(phase)) {
    await walk([88, 76], [88, 57.5], spineNorth, lobbyTurn, [83.7, 51.3]);
    await flag('wing_lobby_burning', 5000);
    await use('Pull emergency Freight release', 'wing_freight_release');
    await flag('cp:cp_wing_fire');
    await walk(spineNorth, [88, 72], [84, 72], [78.5, 72]);
    await flag('cp:cp_freight_entry', 5000);
    if (!['full', 'late'].includes(phase)) return;
  }
  if (['full', 'late', 'freight', 'freight-throw', 'freight-sprint', 'freight-quiet', 'freight-chute'].includes(phase)) {
    const route = { 'freight-sprint': 'sprint', 'freight-quiet': 'quiet', 'freight-chute': 'chute' }[phase] ?? 'throw';
    // The way out from the north stair's foot: Lane 2 east behind the racks, then down the east side past dispatch.
    const STAIR_FOOT = [40.85, 72.65];
    const LANE2 = [[42.1, 72.65], [43.5, 71.2], [58.5, 71.15]];
    const DISPATCH = [[61.55, 70.25], [62.85, 67], [64.3, 64.05], [69.5, 64], [72, 64]];
    const CROUCHED = { timeout: 45000 };

    const freightDiag = () => page.evaluate(() => {
      const f = window.qaFreight;
      const { player, game } = window.__scene;
      const b = player.body;
      return JSON.stringify({
        t: +game.playTime.toFixed(1), player: [b.x, b.y, b.z].map(v => +v.toFixed(2)), crouching: player.crouching,
        hunter: f?.hunter, minGap: f?.minGap, travel: f?.travel, lampMin: f?.lampMin, caught: f?.caught, died: f?.died,
        impacts: f?.impacts, bin: f?.bin, controls: f?.controls, trail: f?.trail.slice(-10), sounds: f?.sounds.slice(-10),
      });
    }).catch(String);
    const failFreight = async what => { throw new Error(`Freight ${route}: ${what} ${await freightDiag()}`); };
    const isCaught = () => page.evaluate(() => !!(window.qaFreight.caught || window.qaFreight.died));

    // Record the live encounter in the page: the Stalker's real position every frame, its audible cues, the controls,
    // the throw and the catch. Nothing here drives the encounter.
    await page.evaluate(() => {
      const { events, player, game } = window.__scene;
      const now = () => +game.playTime.toFixed(2);
      const r2 = v => +v.toFixed(2);
      const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
      const HOPPER = { x: 52.5, z: 74.5 };
      const STAIR_CRASH = { x: 42.6, z: 71 };
      const f = window.qaFreight = {
        hunter: null, trail: [], sounds: [], impacts: [], bin: null, hoist: null, parked: false, controls: null, camera: false,
        denied: 0, caught: null, died: null, finished: null, lampAt: null, lampMin: null, marking: false, mark: null,
        minGap: null, travel: 0,
      };
      const landBin = () => { f.bin ??= { t: now(), d0: f.hunter ? r2(flat(f.hunter, HOPPER)) : null }; };
      events.on('freight:stalker_pose', ({ active, at }) => {
        const gap = flat(at, player.body);
        f.hunter = { active, x: r2(at.x), z: r2(at.z), gap: r2(gap), t: now() };
        if (!active) return;
        if (f.marking) {
          f.mark ??= { x: at.x, z: at.z };
          f.minGap = r2(Math.min(f.minGap ?? Infinity, gap));
          f.travel = r2(Math.max(f.travel, flat(at, f.mark)));
        }
        if (f.lampAt !== null) f.lampMin = r2(Math.min(f.lampMin ?? Infinity, flat(at, STAIR_CRASH)));
        const last = f.trail.at(-1);
        if (!last || f.hunter.t - last[0] >= 0.25) {
          f.trail.push([f.hunter.t, f.hunter.x, f.hunter.z, f.hunter.gap]);
          if (f.trail.length > 120) f.trail.shift();
        }
      });
      events.on('freight:sound', ({ sound, at }) => {
        if (sound === 'freightBinCrash') landBin();
        if (!/^(stalker|freightBin|freightLamp|propMetal)/.test(sound)) return;
        f.sounds.push([now(), sound, at ? [r2(at.x), r2(at.z)] : null]);
        if (f.sounds.length > 60) f.sounds.shift();
      });
      events.on('freight:throwImpact', ({ id, x, y, z, speed }) => {
        f.impacts.push({ id, x: r2(x), y: r2(y), z: r2(z), speed: r2(speed), t: now(), d0: f.hunter ? r2(flat(f.hunter, { x, z })) : null });
      });
      events.on('freight:chute_lamp', ({ state }) => { if (state === 'cooldown') landBin(); });
      // Only a moving hoist reaching its park counts; a restore sets the pose instantly.
      events.on('freight:hoist', ({ pose, instant }) => { f.hoist = pose; if (pose === 'parked' && !instant) f.parked = true; });
      events.on('freight:controls', ({ hoist, grille }) => { f.controls = { hoist, grille }; });
      events.on('freight:interlock_denied', () => { f.denied++; });
      events.on('freight:camera', ({ active }) => { f.camera = active; });
      events.on('freight:hopper_lamp', ({ fall }) => { if (fall && f.lampAt === null) f.lampAt = now(); });
      events.on('freight:caught', () => { f.caught ??= { t: now(), player: [r2(player.body.x), r2(player.body.z)], hunter: f.hunter }; });
      events.on('freight:catch_finish', () => { f.finished ??= now(); });
      events.on('player:died', () => { f.died ??= now(); });
      const clear = ({ points, gap }) => {
        const h = f.hunter;
        if (!h || !h.active) return { dormant: true };
        const pts = [{ x: player.body.x, z: player.body.z }, ...points.map(([x, z]) => ({ x, z }))];
        let min = Infinity;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[i + 1] ?? a;
          const n = Math.max(1, Math.ceil(flat(a, b) / 0.5));
          for (let k = 0; k <= n; k++) min = Math.min(min, flat(h, { x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n }));
        }
        return min >= gap && { min: r2(min), hunter: [h.x, h.z] };
      };
      // Page-side tests for `hunterWait`, each a report or false.
      f.tests = {
        clear,
        near: ({ x, z, r }) => f.hunter?.active && flat(f.hunter, { x, z }) <= r && { d: r2(flat(f.hunter, { x, z })) },
        lampFell: () => f.lampAt !== null && { lampAt: f.lampAt },
        afterLamp: ({ after, ...route }) => {
          if (f.lampAt === null || now() - f.lampAt < after) return false;
          // A clear stair while it is still approaching is not a withdrawal.
          if ((f.lampMin ?? Infinity) > 4 && now() - f.lampAt < 18) return false;
          const ok = clear(route);
          return ok && { ...ok, lampMin: f.lampMin, after: r2(now() - f.lampAt) };
        },
        binLanded: () => f.bin ?? false,
        // An audible turn toward the lure: two or more of its steps since, and it has closed on the lure.
        turned: ({ x, z, since, d0 }) => {
          if (!f.hunter?.active) return false;
          const d = flat(f.hunter, { x, z });
          const steps = f.sounds.filter(s => s[0] >= since && /^stalkerStep/.test(s[1])).length;
          return (d <= (d0 ?? 99) - 2.5 || d < 3.5) && steps >= 2 && { d: r2(d), d0, steps, after: r2(now() - since) };
        },
      };
      f.markHunter = () => { f.marking = true; f.mark = null; f.minGap = null; f.travel = 0; };
    });

    /** Wait on a page test against the live hunter. A catch fails at once; a timeout fails unless `optional`. */
    const hunterWait = async (label, test, arg, timeout, optional = false) => {
      log('Freight waits:', label);
      let result;
      try {
        result = await (await page.waitForFunction(([test, arg]) => {
          const f = window.qaFreight;
          if (f.caught || f.died) return 'caught';
          return f.tests[test](arg);
        }, [test, arg], { timeout, polling: 100 })).jsonValue();
      } catch (e) {
        if (!/timeout/i.test(e.message)) throw e;
        if (optional) {
          log('Freight:', label, '- not within', timeout / 1000, 's, going on');
          return null;
        }
        await failFreight(`${label}: not within ${timeout / 1000} s`);
      }
      if (result === 'caught') await failFreight(`caught waiting for: ${label}`);
      log('Freight:', label, JSON.stringify(result));
      return result;
    };
    /** Ordinary walking on the motor; false once caught. `nav` routes each point round static solids. */
    const go = async (points, { nav = false, tolerance = 0.25, timeout = 18000 } = {}) => {
      for (const [x, z] of points) {
        log('Freight', x, z);
        for (const [px, pz] of nav ? await navRoute(x, z) : [[x, z]]) {
          try {
            await leg(px, pz, undefined, tolerance, timeout);
          } catch (e) {
            if (!/timeout/i.test(e.message)) throw e;
            await failFreight(`stuck walking to ${px.toFixed(2)}, ${pz.toFixed(2)}`);
          }
          if (await isCaught()) return false;
        }
      }
      return true;
    };
    const goSafe = async (label, points, options) => {
      if (!await go(points, options)) await failFreight(`caught ${label}`);
    };
    const setCrouch = async on => {
      if (await page.evaluate(() => window.__scene.player.crouching) !== on) await press('c');
      await wait(on => window.__scene.player.crouching === on, on, 4000);
      log(on ? 'Crouched (C)' : 'Standing (C)');
    };
    /** E on a target found by prompt or id, aimed from the real camera (right when crouched too). */
    const useFreight = async (key, byId = false) => {
      try {
        const ready = await wait(([key, byId]) => {
          const { interactions, camera, player } = window.__scene;
          const target = [...interactions.items.values()]
            .find(t => byId ? t.id === key : t.prompt.includes(key) && (t.enabled?.() ?? true));
          if (!target) return false;
          // A fresh freight_open session can show Interact here. Its E key can pick up the canister
          // before the next focus poll. The throw still has to produce a real impact and a turn.
          if (byId && target.enabled?.() === false) return 'picked';
          const [x, y, z] = target.box.min.map((v, i) => (v + target.box.max[i]) / 2);
          const e = camera.position;
          player.yaw = Math.atan2(e.x - x, e.z - z);
          player.pitch = Math.atan2(y - e.y, Math.hypot(e.x - x, e.z - z));
          return interactions.focus?.target === target;
        }, [key, byId], 10000);
        if (await ready.jsonValue() === 'picked') {
          log('Tutorial picked up', key);
          return;
        }
      } catch (e) {
        if (!/timeout/i.test(e.message)) throw e;
        await failFreight(`could not focus ${key}`);
      }
      log('E', key);
      await press('e');
    };

    // Entry, the blackout crossing and the cabin reveal, then release from the booth.
    const toRelease = async () => {
      await walk([68, 72], [64.5, 72], [64.5, 64]);
      await use('Open freight grille');
      await flag('cp:cp_freight_dark');
      // Route around the smashed cage, up the stairs and back down the clear aisle. The navmesh cannot predict the
      // fallen rack. Use the player's motor with tighter steering at the stair foot and the corner of the hopper.
      await goSafe('in the dark', [[64, 64.5], [63, 69.9], [60.6, 71.15], [52.3, 71.15],
        [42.3, 71.15], [42.2, 72.7], [40.85, 72.7], [40.85, 68.2], [40.9, 65.65]], { tolerance: 0.2 });
      await use('Restore power');
      // The parked flag, the ready controls and the hoist's own park now land together at physical parking (D2). Wait
      // for all of them and for the camera to be his again, so Release never meets the interlock.
      try {
        await wait(() => {
          const f = window.qaFreight;
          return f.parked && f.controls?.hoist === 'parked' && !f.camera && !!window.__scene.game.flags.freight_hoist_parked;
        }, null, 45000);
      } catch (e) {
        if (!/timeout/i.test(e.message)) throw e;
        await failFreight('hoist never parked with its flag and controls');
      }
      log('freight_hoist_parked at physical parking');
      await goSafe('in the booth', [[40.9, 63.98]], { tolerance: 0.2 });
      await use('Release grille');
      await wait(() => window.qaFreight.denied > 0 || ['opening', 'open'].includes(window.qaFreight.controls?.grille), null, 5000);
      if (await page.evaluate(() => window.qaFreight.denied)) await failFreight('the interlock denied the release');
      await flag('cp:cp_freight_open', 10000);
      await page.evaluate(() => window.qaFreight.markHunter());
    };

    // Wait on the stair's upper treads (the safe staging) while the dropped lamp is investigated.
    const stairHold = async () => {
      await goSafe('to the stair head', [[40.9, 66.6], [40.85, 68.2], [40.85, 69.15]], CROUCHED);
      await hunterWait('the stair lamp falls', 'lampFell', null, 6000);
      await hunterWait('the lamp search moves off', 'afterLamp',
        { points: [STAIR_FOOT, ...LANE2.slice(0, 2)], gap: 6, after: 4 }, 45000);
    };

    const throwRoute = async () => {
      // A delayed descent: let the opening response play out from the booth first. The throw works without it.
      await hunterWait('the opening response reaches dispatch', 'near', { x: 65.4, z: 64, r: 7 }, 14000, true);
      // Canister B, wherever the climb has nudged it on the deck. Stand 0.9 m short of it on the near side.
      const can = await page.evaluate(() => {
        const { interactions, player } = window.__scene;
        const b = player.body;
        const cans = [...interactions.items.values()]
          .filter(t => t.id.startsWith('freight_throw_can_') && (t.enabled?.() ?? true))
          .map(t => {
            const [x, y, z] = t.box.min.map((v, i) => (v + t.box.max[i]) / 2);
            return { id: t.id, x, y, z, d: Math.hypot(x - b.x, z - b.z) };
          })
          .filter(c => c.y > 1.9 && c.d < 6)
          .sort((p, q) => (q.id === 'freight_throw_can_b') - (p.id === 'freight_throw_can_b') || p.d - q.d);
        return cans[0] && { ...cans[0], from: [b.x, b.z] };
      });
      if (!can) await failFreight('no canister left on the Mezzanine deck');
      log('Canister', can.id, [can.x, can.y, can.z].map(v => +v.toFixed(2)));
      const away = Math.max(0.01, Math.hypot(can.from[0] - can.x, can.from[1] - can.z));
      await goSafe('to the canister', [[can.x + (can.from[0] - can.x) / away * 0.9, can.z + (can.from[1] - can.z) / away * 0.9]], { nav: true });
      await useFreight(can.id, true);
      try {
        await wait(id => {
          const t = [...window.__scene.interactions.items.values()].find(t => t.id === id);
          return t && !(t.enabled?.() ?? true);
        }, can.id, 3000);
      } catch (e) {
        if (!/timeout/i.test(e.message)) throw e;
        await failFreight('the canister was not picked up');
      }
      // The north end of the catwalk: the hall opens to the south-east, clear of the stair and Lane 2.
      // Out through the cabin's north side onto the landing, clear of the stair trigger (z 68.58), and east onto the catwalk.
      await goSafe('to the catwalk', [[40.85, 68.15], [42.3, 68.2], [42.9, 68.15], [42.9, 66.7], [43.55, 66.5]], { tolerance: 0.13 });
      await page.waitForTimeout(300);
      // Aim like a player who knows the arc: search yaw and pitch for a first impact on the south floor, far from the
      // stair, Lane 2 and dispatch, against the level's own solids (13 m/s along the view, 3 m/s up, from the hand).
      const plan = await page.evaluate(() => {
        const { player, camera } = window.__scene;
        const solids = player.world.colliders;
        const e = camera.position;
        const prefer = { x: 50, z: 58.9 };
        const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
        const shoot = (yaw, pitch) => {
          const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
          const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
          const u = [Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)];
          const p = [0, 1, 2].map(i => [e.x, e.y, e.z][i] + 0.24 * r[i] - 0.19 * u[i] + 0.69 * f[i]);
          const v = [f[0] * 13, f[1] * 13 + 3, f[2] * 13];
          const dt = 1 / 60;
          for (let i = 0; i < 240 && p[1] > -1; i++) {
            const d = [v[0] * dt, v[1] * dt - 4.905 * dt * dt, v[2] * dt];
            const len = Math.hypot(...d);
            const hit = solids.raycast(p[0], p[1], p[2], d[0], d[1], d[2], len + 0.08);
            if (hit) return { x: p[0] + d[0] / len * hit.distance, y: p[1] + d[1] / len * hit.distance, z: p[2] + d[2] / len * hit.distance };
            for (let k = 0; k < 3; k++) p[k] += d[k];
            v[1] -= 9.81 * dt;
          }
          return null;
        };
        const base = Math.atan2(e.x - prefer.x, e.z - prefer.z);
        let best = null;
        for (let dy = -0.8; dy <= 0.8; dy += 0.04) {
          for (let pitch = -0.5; pitch <= 0.6; pitch += 0.03) {
            const hit = shoot(base + dy, pitch);
            if (!hit || hit.z > 66 || flat(hit, e) < 6) continue;
            if (flat(hit, { x: 40.85, z: 72.65 }) < 8 || flat(hit, { x: 65.4, z: 64 }) < 9) continue;
            const score = flat(hit, prefer) + (hit.y > 0.6 ? 4 : 0);
            if (!best || score < best.score) best = { yaw: base + dy, pitch, score, hit: [hit.x, hit.y, hit.z].map(v => +v.toFixed(2)) };
          }
        }
        return best && { ...best, from: [e.x, e.y, e.z].map(v => +v.toFixed(2)) };
      });
      if (!plan) await failFreight('no clear throw from the catwalk');
      log('Throw plan', JSON.stringify(plan));
      await page.evaluate(({ yaw, pitch }) => Object.assign(window.__scene.player, { yaw, pitch }), plan);
      await page.waitForTimeout(250);
      // LMB with the same headless lock assistance as the maintenance fight; the mouse stays still, so the view does too.
      await page.mouse.move(480, 270);
      await page.evaluate(({ yaw, pitch }) => {
        Object.assign(window.__scene.player, { yaw, pitch });
        window.__scene.game.d.input.locked = true;
      }, plan);
      try {
        await page.mouse.down();
        await page.waitForTimeout(80);
        await page.mouse.up();
      } finally {
        await page.evaluate(() => { window.__scene.game.d.input.locked = false; });
      }
      log('LMB throw');
      let impact;
      try {
        impact = await (await wait(() => window.qaFreight.impacts[0] ?? false, null, 5000)).jsonValue();
      } catch (e) {
        if (!/timeout/i.test(e.message)) throw e;
        await failFreight('the canister made no throw impact');
      }
      log('Throw impact', JSON.stringify(impact), 'planned', plan.hit);
      if (Math.hypot(impact.x - plan.from[0], impact.z - plan.from[2]) < 4) await failFreight('the canister landed at his feet');
      await hunterWait('the Stalker turns for the canister', 'turned', { x: impact.x, z: impact.z, since: impact.t, d0: impact.d0 }, 12000);
      // Down at a walk; the lamp the stair drops must not outrank the canister (D3).
      await goSafe('descending the north stair', [[42.9, 66.7], [42.9, 68.25], [42.3, 68.25], [40.85, 68.2], [40.85, 69.3], STAIR_FOOT], { tolerance: 0.13 });
      await hunterWait('Lane 2 is clear', 'clear', { points: LANE2, gap: 5 }, 25000);
      await goSafe('in Lane 2', LANE2);
      await hunterWait('dispatch is clear', 'clear', { points: DISPATCH, gap: 4.5 }, 30000);
      await goSafe('crossing dispatch', DISPATCH);
    };

    const quietRoute = async () => {
      await setCrouch(true);
      await stairHold();
      await goSafe('down the north stair', [STAIR_FOOT], CROUCHED);
      await hunterWait('Lane 2 is clear', 'clear', { points: LANE2, gap: 4 }, 40000);
      await goSafe('in Lane 2', LANE2, CROUCHED);
      await hunterWait('the dispatch search moves away', 'clear', { points: DISPATCH, gap: 4 }, 60000);
      await goSafe('crossing dispatch', DISPATCH, CROUCHED);
    };

    const chuteRoute = async () => {
      await setCrouch(true);
      await stairHold();
      await goSafe('down the north stair', [STAIR_FOOT], CROUCHED);
      await hunterWait('Lane 2 is clear', 'clear', { points: LANE2, gap: 4 }, 40000);
      await goSafe('in Lane 2', LANE2, CROUCHED);
      const toCover = [[61.55, 70.25], [62.85, 67], [62.8, 61.75]];
      await hunterWait('the way to cover is clear', 'clear', { points: toCover, gap: 3.5 }, 60000);
      await goSafe('on the way to cover', toCover, { ...CROUCHED, nav: true });
      await useFreight('Drop reject bin');
      const bin = await hunterWait('the reject bin lands', 'binLanded', null, 8000);
      await hunterWait('the Stalker turns for the hopper', 'turned', { x: 52.5, z: 74.5, since: bin.t, d0: bin.d0 }, 12000);
      // Up and out at a walk while it goes for the hopper.
      await setCrouch(false);
      const out = [[64.3, 64.05], [69.5, 64], [72, 64]];
      await hunterWait('the gate is clear', 'clear', { points: out, gap: 4 }, 20000);
      await goSafe('walking out', out, { nav: true });
    };

    // The old experienced sprint, kept as a diagnostic: a catch is a real outcome, never forced either way.
    const sprintRoute = async () => {
      let free = await go([[40.85, 68.2], [40.85, 69.3], STAIR_FOOT, [42.1, 72.65], [43.5, 71.2]], { tolerance: 0.2 });
      if (free) {
        await page.keyboard.down('Shift');
        try {
          free = await go([[58.5, 71.15], ...DISPATCH], { tolerance: 0.2 });
        } finally {
          await page.keyboard.up('Shift');
        }
      }
      if (!free) {
        await wait(() => window.qaFreight.finished !== null || window.qaFreight.died !== null, null, 10000).catch(() => {});
        log('Freight sprint: CAUGHT', await freightDiag());
        return false;
      }
      return true;
    };

    const fromOpen = jumps[phase] === 'freight_open';
    if (fromOpen) {
      await flag('freight_grille_open', 5000);
      await hunterWait('the Stalker is live at freight_open', 'near', { x: 54, z: 66, r: 40 }, 15000);
      await page.evaluate(() => window.qaFreight.markHunter());
    } else await toRelease();
    const started = await page.evaluate(() => window.__scene.game.playTime);
    let escaped = true;
    if (route === 'sprint') escaped = await sprintRoute();
    else await { throw: throwRoute, quiet: quietRoute, chute: chuteRoute }[route]();
    const pursuit = JSON.parse(await freightDiag());
    if (route === 'sprint') {
      log('Freight sprint pursuit: travel', pursuit.travel, 'm, closest', pursuit.minGap, 'm,', escaped ? 'escaped' : 'caught');
      assert.ok(pursuit.travel >= 3, 'The Stalker really moved during the sprint');
      if (!escaped) return;
    }
    await flag('freight_escaped', 10000);
    log(`Freight ${route} escape`, +(pursuit.t - started).toFixed(1), 's after', fromOpen ? 'freight_open' : 'release',
      '- closest', pursuit.minGap, 'm, travel', pursuit.travel, 'm, stair lamp search closest', pursuit.lampMin, 'm');
    // Josh's scripted death in Service comes later: the catch guard in `leg` stays with Freight.
    await page.evaluate(() => { delete window.qaFreight; });
    if (!['full', 'late'].includes(phase)) return;
  }
  if (['full', 'late', 'service'].includes(phase)) {
    await walk([72, 52]);
    await flag('cp:cp_wing_service');
    await walk([69, 52, 'wing_comms_call']);
    await flag('cp:cp_wing_comms');
    await walk([72, 52], [72, 48], [68, 47.5, 'wing_josh_death']);
    await flag('wing_josh_dead');
    await flag('act_jay');
    await flag('cp:cp_wing_jay');
    if (phase === 'service') return;
  }
  if (['full', 'late', 'jay'].includes(phase)) {
    await flag('wing_jay_goal');
    await walk([72, 48], [77, 48.25], [78.6, 48.25], [81.6, 52], lobbyTurn, spineNorth, spineDoor);
  }
  if (['full', 'late', 'jay', 'pass'].includes(phase)) {
    await walk(rinse, dockDoor, [86, 92], [86, 100]);
    await flag('cp:cp_wing_jay_dock');
    await use('Check exit routes');
    await visible('.doc-screen');
    await press('e');
    await flag('read:wing_dock_routes');
    await walk([87.2, 100]);
    await use('Take Track Maintenance Pass');
    await flag('wing_jay_pass_taken');
    await page.keyboard.down('Shift');
    try {
      await walk([86, 92], dockDoor, rinse, spineDoor, spineNorth, [92, 52], [92, 48]);
    } finally {
      await page.keyboard.up('Shift');
    }
    await flag('wing_kerrigan_ambush');
  }
  if (['full', 'late', 'jay', 'pass', 'keeper'].includes(phase)) {
    await walk([88.65, 48], [88.65, 44.5]);
    await flag('wing_jay_tunnel');
  }
  if (phase !== 'ending') {
    if (await page.locator('.term-switchboard').isVisible()) log('Interact tutorial E opened switchboard');
    else await use('Use override terminal');
    await visible('.term-switchboard');
    for (const key of ['1', '2', '3']) await press(key);
    await flag('cp:cp_wing_jay_switch');
  }
  if (phase !== 'ending') {
    log('Platform gate at switch', await page.evaluate(() => window.__scene.level.doorStates().D_maint_R16a));
    await leg(86.8, 44);
    await flag('wing_jay_w13_revealed', 5000);
    await clearMaintenance();
    await flag('wing_jay_w13_done', 5000);
  }
  const gate = await page.evaluate(() => window.__scene.level.doorStates().D_maint_R16a);
  log('Platform gate', gate);
  assert.ok(['closed', 'open'].includes(gate));
  // The train checkpoint starts the boarding sequence. Observe the scripted walk
  // at door close, before the credits can dispose of the level.
  await page.evaluate(() => {
    const { events, level, player } = window.__scene;
    const cab = level.anchor('jay_carb_cab').pos;
    events.on('transit:train_door', ({ carId, open }) => {
      if (carId !== 'r16a_train' || open) return;
      const { x, y, z } = player.body;
      window.qaBoarding = { x, y, z, distance: Math.hypot(x - cab.x, z - cab.z) };
    });
  });
  await leg(84, 44);
  await leg(84, 40, 'wing_jay_heins');
  await flag('cp:cp_wing_jay_train');
  const boarding = await wait(() => window.qaBoarding, null, 120000);
  const position = await boarding.jsonValue();
  log('Car B door closed', position);
  assert.ok(position.distance < 1.5, 'Jay is inside Car B at departure');
  await visible('#credits.interlude .credits-scene-card-title', 120000);
  assert.match(await page.locator('.credits-scene-card-title').textContent(), /security room/i);
  await visible('#credits.interlude canvas.credits-scene');
  log('Security Room prelude');
  await visible('#credits .credits-card.active');
  log('credits');
  // The Security Room returns at roll fraction zero. The scroll track stays hidden during it.
  await visible('#credits.interlude canvas.credits-scene');
  log('Security Room mid-roll');
  await visible('#credits:not(.interlude) .credits-scroll-track');
  await page.keyboard.down('Space');
  await page.locator('#credits').waitFor({ state: 'hidden', timeout: 90000 });
  await page.keyboard.up('Space');
  await button(/^Main menu$/i).click();
  await button(/^Continue.*Episode 2 complete/i).waitFor();
  await button(/^New game$/i).click();
  await episode.locator('.episode-status.done').waitFor();
  assert.equal(await page.locator('.episode-card.completed').count(), 1);
  if (phase === 'full') {
    assert.deepEqual(await page.evaluate(() => window.qaEvents), ['wing:case_handed', 'wing:radio_taken']);
  }
  log('Title autosave and Research Wing completion confirmed');
}
