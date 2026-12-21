import { arr, bool, num, numRange, obj, oneOf, optional, record, str, tuple3, ValidationError, type Infer, type Validator } from '../../core/validate.ts';
import { AMMO_WEAPONS } from '../../game/loadout.ts';
import { CAST } from '../../actors/castLooks.ts';

/**
 * An episode's manifest (`data/episodes/<id>/episode.json`; episode-content-folders D1, add-episode-select D1): what the
 * New Game list shows, where the episode starts and what the player starts it with. The list is built from these files
 * alone, so adding an episode needs no menu code.
 */

export const EPISODE_STATUSES = ['playable', 'comingSoon'] as const;

const loadoutShape = {
  weapons: arr(oneOf(AMMO_WEAPONS)),
  ammo: record(obj({ mag: numRange(0, 999), reserve: numRange(0, 9999) })),
  health: numRange(1, 1000),
  items: arr(str),
};

const shape = {
  id: str,
  number: numRange(1, 99),
  title: str,
  status: oneOf(EPISODE_STATUSES),
  /** One line under the title on the card. Spoiler-free: only what the episode's first minutes show. */
  description: optional(str),
  /** The Coming soon screen's line; none until it is written. */
  teaser: optional(str),
  /** Card art, a path under `public/` (made by `scripts/capture-episode-art.mjs`). */
  art: str,
  /**
   * Where the art is captured from (`scripts/capture-episode-art.mjs`): an optional debug jump, then the camera at `at` looking at
   * `look`. `settle`: seconds to wait after the session starts before the shot (the script's default when absent), for a subject
   * that arrives late (the Halcyon docking, Episode 6).
   */
  artShot: optional(obj({ level: optional(str), jump: optional(str), at: tuple3(num), look: tuple3(num), settle: optional(numRange(0, 120)) })),
  /** The starting level. Playable episodes only. */
  level: optional(str),
  /** Later visits. Their film plays only during a live change of level, never on a restore or direct URL. */
  additionalLevels: optional(arr(obj({ level: str, cinematic: optional(str) }))),
  /**
   * New Game plays the episode's cold open first (cold-open spec): its text and call are `coldOpen.json` and `coldOpenCall.json`
   * in the episode's folder. A Coming soon episode may carry it, so its opening can be reviewed in a scratch build.
   */
  coldOpen: optional(bool),
  /**
   * A 3D cutscene that plays after the cold open on New Game: the id of a scene in `src/app/openingCinematic.ts`
   * (opening-cinematic spec). Like the cold open, a Coming soon episode may carry it, so it can be reviewed first.
   */
  openingCinematic: optional(str),
  /** The episode title card (episode-title-card spec). */
  card: optional(obj({ title: str, sub: str, s: optional(numRange(0.5, 60)) })),
  /** What a new game of the episode starts with (episode-select spec). */
  startLoadout: optional(obj(loadoutShape)),
  /**
   * Whose body the player has under the camera: a named look in `CAST` (src/actors/castLooks.ts; first-person-body spec,
   * player-body-in-game D4). None: no body and no eye nod. Playable episodes only.
   */
  playerBody: optional(str),
};

export type EpisodeManifest = Infer<typeof shape>;
const manifest = obj(shape);

/** One manifest; `folder` is its folder name, which must be its id. */
export function episodeValidator(folder: string, levels?: ReadonlySet<string>): Validator<EpisodeManifest> {
  return (v, p) => {
    const e = manifest(v, p);
    if (e.id !== folder) throw new ValidationError(`${p} > id`, `"${e.id}" does not match its folder "${folder}"`);
    if (e.status === 'playable') {
      for (const k of ['level', 'card', 'startLoadout'] as const) if (e[k] === undefined) throw new ValidationError(`${p} > ${k}`, 'a playable episode needs one');
      if (levels && !levels.has(e.level!)) throw new ValidationError(`${p} > level`, `no level "${e.level}"`);
      const owned = new Set([e.level!]);
      for (const [i, visit] of (e.additionalLevels ?? []).entries()) {
        const path = `${p} > additionalLevels[${i}]`;
        if (owned.has(visit.level)) throw new ValidationError(path, `duplicate level "${visit.level}"`);
        if (levels && !levels.has(visit.level)) throw new ValidationError(path, `no level "${visit.level}"`);
        owned.add(visit.level);
      }
      if (!e.startLoadout!.weapons.includes('pistol')) throw new ValidationError(`${p} > startLoadout > weapons`, 'the pistol is always carried');
      for (const w of e.startLoadout!.weapons) if (!e.startLoadout!.ammo[w]) throw new ValidationError(`${p} > startLoadout > ammo`, `no ammo for "${w}"`);
      if (e.playerBody !== undefined && !Object.hasOwn(CAST, e.playerBody)) {
        throw new ValidationError(`${p} > playerBody`, `no named look "${e.playerBody}" (src/actors/castLooks.ts)`);
      }
    } else {
      for (const k of ['level', 'additionalLevels', 'startLoadout', 'card', 'playerBody'] as const) {
        if (e[k] !== undefined) throw new ValidationError(`${p} > ${k}`, 'a Coming soon episode has none');
      }
    }
    return e;
  };
}

/** Every manifest, by file, sorted by number; numbers run from 1 with no gaps or repeats. */
export function validateEpisodes(files: Readonly<Record<string, unknown>>, levels?: ReadonlySet<string>): EpisodeManifest[] {
  const list = Object.entries(files).map(([file, raw]) => {
    const folder = file.split(/[\\/]/).slice(-2)[0]!;
    return episodeValidator(folder, levels)(raw, file);
  });
  list.sort((a, b) => a.number - b.number);
  const owners = new Map<string, string>();
  list.forEach((e, i) => {
    if (e.number !== i + 1) throw new ValidationError(`episodes > ${e.id} > number`, `episode numbers run from 1 without gaps or repeats, expected ${i + 1}, got ${e.number}`);
    if (e.level !== undefined) {
      for (const level of [e.level, ...(e.additionalLevels ?? []).map(v => v.level)]) {
        if (owners.has(level)) throw new ValidationError(`episodes > ${e.id}`, `level "${level}" already belongs to ${owners.get(level)}`);
        owners.set(level, e.id);
      }
    }
  });
  return list;
}

/** The episode owning `levelId` (a developer URL names only a level), or null. */
export function episodeOfLevel(list: readonly EpisodeManifest[], levelId: string): EpisodeManifest | null {
  return list.find(e => e.level === levelId || e.additionalLevels?.some(v => v.level === levelId)) ?? null;
}

/** The episode after `id`, or null. */
export function nextEpisode(list: readonly EpisodeManifest[], id: string): EpisodeManifest | null {
  const at = list.findIndex((e) => e.id === id);
  return at >= 0 ? (list[at + 1] ?? null) : null;
}
