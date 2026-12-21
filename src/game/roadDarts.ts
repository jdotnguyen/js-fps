import { Rng } from '../core/rng.ts';

// All contact coordinates in metres relative to the bull, positive y up.
export const sectors = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const rings = [.00635, .0159, .099, .107, .162, .17] as const;
export const step = Math.PI / 10;
export const tape = -7.33;
export const board = { x: -9.70, y: 1.73, z: 0 };
type Place = { x: number; z: number };
export type Thrower = 'josh' | 'nick';
export type Contact = { x: number; y: number };
export type Dart = Contact & { wire: boolean; points: number; radius: number };

export function laneReady(at: Place, other?: Place) {
  return at.x >= tape && at.x <= tape + .86 && Math.abs(at.z) < .58 &&
    !(other && other.x < at.x + .25 && other.x > board.x && Math.abs(other.z) < .82);
}

export function impact(at: Contact): Dart {
  const { x, y } = at;
  const r = Math.hypot(x, y);
  const a = Math.atan2(x, y);
  const i = Math.floor(a / step + .5);
  const bed = sectors[(i + 20) % 20]!;
  const [bull, outer, t0, t1, d0, d1] = rings;
  const edge = step / 2 - Math.abs(a - i * step);
  const wire = rings.some(ring => Math.abs(ring - r) < .00045) ||
    (r > outer && r <= d1 && r * Math.sin(edge) < .00045);
  const points = wire || r > d1 ? 0 : r < bull ? 50 : r < outer ? 25 :
    bed * (r > d0 ? 2 : r > t0 && r < t1 ? 3 : 1);
  return { x, y, wire, points, radius: r };
}

export function releaseError(seconds: number, direct: boolean) {
  return direct ? 0 : Math.min(.05, (seconds - .68) * .155);
}

export type Darts = {
  practice: boolean;
  turn: Thrower;
  round: number;
  score: Record<Thrower, number>;
  landed: Dart[];
  joshDistance: number | null;
  winner: Thrower | null;
  visits: number;
};

export function startDarts(practice = false): Darts {
  return { practice, turn: 'josh', round: 1, score: { josh: 0, nick: 0 },
    landed: [], joshDistance: null, winner: null, visits: 0 };
}

export function nickAim(game: Darts, match: number): Contact {
  // Save/load cannot reroll a throw. The target and scatter never depend on the player's score.
  const rng = new Rng(['flat', match, game.visits, game.landed.length].join('/'));
  const scatter = rng.chance(.12) ? .19 : rng.range(.022, .085);
  const radius = Math.sqrt(rng.next()) * scatter;
  const theta = rng.range(0, Math.PI * 2);
  return { x: radius * Math.cos(theta), y: radius * Math.sin(theta) +
    (game.round > 3 || rng.chance(.28) ? 0 : .103) };
}

// Only commits the instant the dart arrives. Clearing for the next turn is a separate
// boundary, so saves during retrieval keep all the holes until the thrower changes.
export function turnFull(game: Darts) {
  return game.landed.length >= (game.round > 3 ? 1 : 3);
}

export function land(game: Darts, dart: Dart) {
  if (game.winner || turnFull(game)) return false;
  game.landed.push(dart);
  if (game.round <= 3) game.score[game.turn] += dart.points;
  if (!turnFull(game) || game.practice) return true;
  if (game.round > 3) {
    // A bounce never beats a dart sticking in the board. Two bounces repeat the pair.
    const distance = dart.wire || dart.radius > .225 ? 1 : dart.radius;
    if (game.turn === 'josh') game.joshDistance = distance;
    else if (game.joshDistance !== null && Math.abs(distance - game.joshDistance) > 1e-7) {
      game.winner = game.joshDistance < distance ? 'josh' : 'nick';
    }
  } else if (game.turn === 'nick' && game.round === 3 && game.score.josh !== game.score.nick) {
    game.winner = game.score.josh > game.score.nick ? 'josh' : 'nick';
  }
  return true;
}

export function clearVisit(game: Darts) {
  if (!turnFull(game) || game.winner) return;
  game.landed = [];
  game.visits++;
  if (game.practice) game.score.josh = 0;
  else if (game.turn === 'josh') game.turn = 'nick';
  else {
    game.turn = 'josh';
    game.round++;
    game.joshDistance = null;
  }
}

type Flags = Record<string, string | boolean | number>;
export function houseRecord(flags: Flags): [number, number] {
  return [Number(flags.road_josh_wins ?? 38), Number(flags.road_nick_wins ?? 38)];
}

export function saveVisit(game: Darts | null, flags: Flags) {
  if (!game || game.practice || game.winner) delete flags.road_match;
  else flags.road_match = JSON.stringify(game);
}

export function restoreVisit(flags: Flags): Darts | null {
  if (typeof flags.road_match !== 'string' || flags.road_match.length > 2048) return null;
  try {
    const raw = JSON.parse(flags.road_match) as Darts;
    if (!raw || raw.winner || raw.practice || !Array.isArray(raw.landed) ||
        !['nick', 'josh'].includes(raw.turn) || !Number.isSafeInteger(raw.round) || raw.round < 1 ||
        !Number.isSafeInteger(raw.visits) || raw.visits !== (raw.round - 1) * 2 + Number(raw.turn === 'nick') ||
        raw.landed.length > (raw.round > 3 ? 1 : 3) ||
        raw.landed.some(d => !Number.isFinite(d.x) || !Number.isFinite(d.y)) ||
        ![raw.score.josh, raw.score.nick].every(n => Number.isInteger(n) && n >= 0 && n <= 540)) return null;
    return { ...raw, landed: raw.landed.map(impact) };
  } catch { return null; }
}

export function commitDart(game: Darts, at: Contact, flags: Flags) {
  const dart = impact(at);
  if (!land(game, dart)) return null;
  if (game.winner) {
    const [j, n] = houseRecord(flags);
    if (game.winner === 'josh') flags.road_josh_wins = j + 1;
    else flags.road_nick_wins = n + 1;
  }
  saveVisit(game, flags);
  return dart;
}
