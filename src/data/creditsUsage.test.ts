/**
 * Each episode credits what it loads (ep02-ending-and-credits D10, end-credits spec "Each episode credits only what it
 * loads"): the model and animation files an episode loads are resolved from its data, mapped to CREDITS.md rows by the
 * asset path in each row's last column, and compared both ways with the 3D Models and Motion Capture parts of its
 * `credits.json`. Failures name the episode and the asset.
 *
 * Sources, in the order `resolveLoads` reads them:
 * - every session: the resident body models (`residentModelIds`), the mocap core and every character's motion pack;
 * - its levels, through `readLevel` and the level validator: kit GLBs for room pieces and props (the kit manifest, which
 *   the imported-props catalogue writes), NPC and scene-spawn bodies (`BodyModelRange`, as the streamer resolves them),
 *   the squad (`squadStart`), spawn looks (`castSpec`), and creatures (room pacers, the Juggernaut's reveal anchor);
 * - its `cinematic/*.json` scenes: what each scene's assets module loads (CINEMATIC_LOADS), plus kit GLBs its dressing
 *   names;
 * - LOADED_IN_CODE: loads no data names, each with a reason.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { residentModelIds } from '../actors/bodyModelLibrary.ts';
import { castSpec } from '../actors/castLooks.ts';
import { GILES, OKAFOR } from '../actors/squadLooks.ts';
import { BodyModelRange, type RangeLevel, type RangeSequence } from '../app/bodyModelRange.ts';
import { SCENE_BODIES as SECURITY_ROOM_BODIES } from '../cinematic/securityRoomAssets.ts';
import { MAIN_STAIRWELL_BODIES } from '../cinematic/mainStairwellAssets.ts';
import { SUB_DESCENT_BODIES } from '../cinematic/subDescentAssets.ts';
import { LOFT_URL, SCENE_BODIES as TOPSIDE_CALL_BODIES } from '../cinematic/topsideCallAssets.ts';
import { validate } from '../core/validate.ts';
import { JUGGERNAUT_REVEAL_ANCHOR, JUGGERNAUT_URL } from '../render/fx/juggernaut.ts';
import { validateSequences } from '../script/schema.ts';
import { KIT_PIECES, KitRegistry, validateKitManifest } from '../world/registry.ts';
import { bodyModelsJson } from './bodyModelFiles.ts';
import { episodeDir, episodeIds } from './contentFolders.ts';
import kitManifestJson from './kit-manifest.json' with { type: 'json' };
import { readLevel } from './levels/readLevel.ts';
import mocapCoreJson from './mocap-core.json' with { type: 'json' };
import { MOCAP_PACKS } from './mocap/packs.ts';
import { levelValidator } from './types/level.ts';
import { validateCredits, type EpisodeCredits } from './types/credits.ts';

/** A load no data names. */
interface CodeLoad {
  /** The served path, as the game asks for it (`assets/...`). */
  file: string;
  reason: string;
}

/** Loads every session makes, whatever the level: in each episode's LOADED_IN_CODE. */
const EVERY_SESSION: readonly CodeLoad[] = [
  { file: 'assets/models/weapons/pistol.glb', reason: 'loadWeaponModels (render/viewmodel/glbWeapons.ts) loads every first-person weapon at session start' },
  { file: 'assets/models/weapons/shotgun.glb', reason: 'loadWeaponModels (render/viewmodel/glbWeapons.ts) loads every first-person weapon at session start' },
  { file: 'assets/models/weapons/squad_pistol.glb', reason: "loadSquadPistolModel (actors/squadPistol.ts), the squad's sidearm, loads at session start" },
  { file: 'assets/models/seabed/ocean_floor_scene.glb', reason: 'preloadSeabed (render/fx/seabed.ts): the sea floor outside the station windows, loaded at session start' },
  { file: 'assets/models/vehicles/kilo_submarine.glb', reason: "preloadSubModel (render/fx/subModel.ts): the supply_sub kit piece's model, loaded at session start" },
];

/** Per episode, the loads no data names. Each entry needs a reason; an entry's file must have a CREDITS.md row. */
const LOADED_IN_CODE: Readonly<Record<string, readonly CodeLoad[]>> = {
  ep01: [...EVERY_SESSION],
  ep02: [...EVERY_SESSION],
  ep04: [
    ...EVERY_SESSION,
    { file: 'assets/models/squad/nick.glb', reason: 'Nick arrives in his jacket and wears it when he leaves' },
    { file: 'assets/models/squad/nick_home.glb', reason: 'Nick hangs up his jacket inside the flat' },
    { file: 'assets/models/weapons/rifle.glb', reason: 'Upper Deck gives Jay the rifle at the Security lockers' },
    { file: 'assets/models/squad/jay.glb', reason: 'Muster watch and Novak wear the security uniform' },
    { file: 'assets/models/squad/heins.glb', reason: 'Upper Deck sections spawn Katie as Jay’s companion' },
    { file: 'assets/models/squad/priya.glb', reason: 'upperDeck spawns Priya at her Commons window seat' },
  ],
  ep05: [
    ...EVERY_SESSION,
    { file: JUGGERNAUT_URL, reason: 'South Line loads B-47 at sl_breach for Arrival and the recovery cradle' },
  ],
  ep03: [
    ...EVERY_SESSION,
    { file: 'assets/models/infected/rusher.glb', reason: 'Episode 3 set pieces (stairwellChase, conservatoryEncounter, relayClimax) load the Stalker directly via loadStalker' },
  ],
};

/**
 * Per episode, files every session loads but the episode never shows: its roll leaves them out (the user's call for
 * Episode 2 on 2026-12-05: credit what appears). An entry may only cover a load every session makes (a resident body or
 * LOADED_IN_CODE); if a room, scene or cinematic of the episode places it, the check fails and the entry has to go.
 */
const NOT_SHOWN: Readonly<Record<string, readonly CodeLoad[]>> = {
  ep04: [
    ...['mechanic', 'doctor', 'sung', 'ruiz', 'bram'].map((id) => ({
      file: `assets/models/squad/${id}.glb`, reason: 'Resident body absent from the Upper Deck and its voice-only calls',
    })),
    { file: 'assets/models/weapons/shotgun.glb', reason: 'No shotgun pickup or stock shotgun on the Upper Deck' },
    { file: 'assets/models/vehicles/kilo_submarine.glb', reason: 'Supply submarine preloaded every session and absent from the Upper Deck' },
  ],
  ep02: [
    ...[
      'assets/models/infected/necromorph_crowd.glb',
      'assets/models/infected/gamechar.glb',
      'assets/models/infected/necromorph_slasher.glb',
    ].map((file) => ({ file, reason: 'a resident infected body (residentModelIds); Episode 2 spawns no infected' })),
    ...[
      'assets/models/squad/mechanic.glb',
      'assets/models/squad/doctor.glb',
      'assets/models/squad/sung.glb',
      'assets/models/squad/ruiz.glb',
      'assets/models/squad/bram.glb',
    ].map((file) => ({ file, reason: 'a resident cast body (residentModelIds); Episode 2 has no squadStart and never places this character' })),
    { file: 'assets/models/weapons/shotgun.glb', reason: "Jay's first-person shotgun: Episode 2's acts are unarmed or pistol only, and it places no shotgun pickup" },
  ],
  ep03: [
    ...[
      'assets/models/infected/necromorph_crowd.glb',
      'assets/models/infected/gamechar.glb',
      'assets/models/infected/necromorph_slasher.glb',
    ].map((file) => ({ file, reason: "a resident infected body (residentModelIds); Episode 3's risen are the Signals staff in their own bodies" })),
    ...[
      'assets/models/squad/priya.glb',
      'assets/models/squad/sung.glb',
      'assets/models/squad/ruiz.glb',
      'assets/models/squad/bram.glb',
    ].map((file) => ({ file, reason: 'a resident cast body (residentModelIds); Episode 3 never places this character' })),
    { file: 'assets/models/weapons/shotgun.glb', reason: "Jay's first-person shotgun: Episode 3 gives Dr. Okafor a pistol and nothing else" },
    { file: 'assets/models/vehicles/kilo_submarine.glb', reason: 'Supply submarine preloaded every session; Episode 3 takes place entirely on the upper decks' },
  ],
};

/** A model built into another file: loading the outer file loads it too. */
const BUILT_INTO: Readonly<Record<string, readonly CodeLoad[]>> = {
  'assets/models/squad/topside.glb': [{ file: 'assets/cinematic/oni_mask.glb', reason: "scripts/fix-topside-glb.mjs builds the Oni mask into Topside's body" }],
};

/** What each post-credits or opening scene's assets module loads, from its own constants. A new scene file adds a row. */
const CINEMATIC_LOADS: Readonly<Record<string, { bodies: readonly string[]; files: readonly string[] }>> = {
  topside_call: { bodies: TOPSIDE_CALL_BODIES, files: [LOFT_URL] },
  kessler_call: { bodies: TOPSIDE_CALL_BODIES, files: [LOFT_URL] },
  sub_descent: { bodies: SUB_DESCENT_BODIES, files: [] },
  security_room: { bodies: SECURITY_ROOM_BODIES, files: [] },
  main_stairwell: { bodies: MAIN_STAIRWELL_BODIES, files: [] },
  surface_packets: { bodies: [], files: [] },
};

/** The data every resolver reads; the fixtures swap parts of it. */
interface Tables {
  /** Body model id -> its definition (`body-models.json` and the cast `body.json` files). */
  bodies: Readonly<Record<string, { url: string; variants: readonly string[]; resident?: boolean; rig?: unknown }>>;
  /** Kit id -> GLB (the kit manifest, written with the imported-props catalogue). */
  kitGlb: Readonly<Record<string, string>>;
  /** Kit id -> the imported models that piece draws itself (`PieceDef.models`: the foliage scatter's plants). */
  pieceModels?: Readonly<Record<string, readonly string[]>>;
  /** Creature id -> its model: a served path, or a body model id. */
  creatures: Readonly<Record<string, string>>;
  /** Mocap source keys the session always loads: the core library's and every character pack's. */
  mocapSources: readonly string[];
  cinematics: typeof CINEMATIC_LOADS;
  builtInto: typeof BUILT_INTO;
}

/** The parts of a validated level the resolvers read. */
interface UsageLevel extends RangeLevel {
  id: string;
  squadStart?: Readonly<Record<string, unknown>> | undefined;
  /** The player's body act by act (first-person-body spec), a body model id. */
  acts?: ReadonlyArray<{ id: string; body?: string | undefined }> | undefined;
  rooms: ReadonlyArray<
    Omit<RangeLevel['rooms'][number], 'spawns'> & {
      pieces?: ReadonlyArray<{ kit: string }> | undefined;
      props?: ReadonlyArray<{ kit: string }> | undefined;
      spawns?: ReadonlyArray<{ id: string; model?: string | undefined; variant?: string | undefined; look?: string | undefined }> | undefined;
      pacers?: ReadonlyArray<{ id: string; creature: string }> | undefined;
      anchors?: ReadonlyArray<{ id: string }> | undefined;
    }
  >;
}

/** What one episode is made of. */
interface EpisodeSources {
  id: string;
  levels: readonly UsageLevel[];
  sequences: readonly RangeSequence[];
  /** Its `cinematic/*.json` scenes, by file name, each with the file's data. */
  cinematics: ReadonlyArray<{ id: string; data: unknown }>;
  code: readonly CodeLoad[];
  /** Loads every session makes that this episode never shows (NOT_SHOWN). */
  notShown?: readonly CodeLoad[];
}

/** Why-strings of the loads every session makes, the only ones a NOT_SHOWN entry may cover. */
const EVERY_SESSION_WHY = /^(resident body model|mocap library|in code: )/;

/** The files an episode loads, each with why (`mocap:<source>` for an animation dataset), and what could not be resolved. */
function resolveLoads(ep: EpisodeSources, t: Tables): { files: Map<string, string[]>; problems: string[] } {
  const files = new Map<string, string[]>();
  const problems: string[] = [];
  const add = (file: string, why: string): void => {
    files.set(file, [...(files.get(file) ?? []), why]);
    for (const inner of t.builtInto[file] ?? []) add(inner.file, `${why}, built in (${inner.reason})`);
  };
  const body = (id: string, why: string): void => {
    const def = t.bodies[id];
    if (def) add(def.url, `${why}: body model "${id}"`);
    else problems.push(`${ep.id}: ${why} names body model "${id}", which no body model file defines`);
  };
  const kit = (id: string, why: string): void => {
    if (t.kitGlb[id]) add(t.kitGlb[id], `${why}: kit "${id}"`);
    for (const m of t.pieceModels?.[id] ?? []) if (t.kitGlb[m]) add(t.kitGlb[m], `${why}: kit "${id}" draws "${m}"`);
  };
  const creature = (id: string, why: string): void => {
    const model = t.creatures[id];
    if (!model) problems.push(`${ep.id}: ${why} names creature "${id}", which has no creature.json`);
    else if (model.includes('/')) add(model, `${why}: creature "${id}"`);
    else body(model, `${why}: creature "${id}"`);
  };

  for (const [id, def] of Object.entries(t.bodies)) if (residentModelIds({ [id]: def as never }).length) body(id, 'resident body model, loaded every session');
  for (const key of t.mocapSources) add(`mocap:${key}`, 'mocap library, loaded every session');

  for (const level of ep.levels) {
    const range = new BodyModelRange(level, ep.sequences, () => true);
    for (const [where, models] of [...range.rooms, ...range.scenes]) for (const m of models) body(m, `${level.id} ${where}`);
    if (level.squadStart) for (const spec of [GILES, OKAFOR]) if (spec.model) body(spec.model, `${level.id} squad (${spec.profile})`);
    for (const act of level.acts ?? []) {
      if (!act.body) continue;
      const model = t.bodies[act.body] ? act.body : castSpec(act.body, act.id).model ?? act.body;
      body(model, `${level.id} act ${act.id}, the player's body`);
    }
    for (const room of level.rooms) {
      const at = `${level.id} ${room.id}`;
      for (const p of room.pieces ?? []) kit(p.kit, `${at} piece`);
      for (const p of room.props ?? []) kit(p.kit, `${at} prop`);
      for (const s of room.spawns ?? []) {
        if (s.model && t.bodies[s.model]) body(s.model, `${at} spawn ${s.id}`);
        else if (s.look) {
          const model = castSpec(s.look, s.id).model;
          if (model) body(model, `${at} spawn ${s.id} look "${s.look}"`);
        }
        // A spawn that names its own body (a `model`, or a look with one) draws nothing from its variant's crowd.
        if (s.model || (s.look && castSpec(s.look, s.id).model)) continue;
        const variant = s.variant ?? 'shambler';
        for (const [id, def] of Object.entries(t.bodies)) if (def.variants.includes(variant)) body(id, `${at} spawn ${s.id} (${variant})`);
      }
      for (const p of room.pacers ?? []) creature(p.creature, `${at} pacer ${p.id}`);
      if ((room.anchors ?? []).some((a) => a.id === JUGGERNAUT_REVEAL_ANCHOR)) add(JUGGERNAUT_URL, `${at} anchor ${JUGGERNAUT_REVEAL_ANCHOR}: the finale Juggernaut`);
    }
  }

  for (const c of ep.cinematics) {
    const loads = t.cinematics[c.id];
    if (!loads) {
      problems.push(`${ep.id}: cinematic/${c.id}.json has no CINEMATIC_LOADS row saying what its scene loads`);
      continue;
    }
    for (const b of loads.bodies) body(b, `cinematic ${c.id}`);
    for (const f of loads.files) add(f, `cinematic ${c.id}`);
    const dressing = (c.data as { dressing?: Array<{ kit?: string }> }).dressing ?? [];
    for (const d of dressing) if (d.kit) kit(d.kit, `cinematic ${c.id} dressing`);
  }

  for (const c of ep.code) add(c.file, `in code: ${c.reason}`);
  return { files, problems };
}

/** A CREDITS.md 3D model or animation row, with the files it covers. */
interface Row {
  table: '3D models' | 'Animations';
  asset: string;
  author: string;
  /** Served paths (`assets/...`), folders ending in `/`, and `mocap:<source>` for an animation dataset. */
  covers: string[];
}

/** The served paths a row's last column names: `public/assets/...`, short `props/x.glb`, and a cast `body.json`'s models. */
function rowPaths(usedAs: string, bodyFile: (path: string) => string[]): string[] {
  const out: string[] = [];
  for (const [, path] of usedAs.matchAll(/`([^`]+)`/g)) {
    const p = path!;
    if (p.startsWith('public/assets/')) out.push(p.slice('public/'.length));
    else if (/^[a-z_]+\/[\w.-]+\.glb$/.test(p)) out.push(`assets/models/${p}`);
    else if (/(^|\/)data\/cast\/[\w-]+\/body\.json$/.test(p)) out.push(...bodyFile(p));
  }
  return out;
}

function creditRows(md: string, bodyFile: (path: string) => string[], mocapTitles: Readonly<Record<string, string>>): Row[] {
  const rows: Row[] = [];
  let table = '';
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('## ')) table = line.slice(3).trim();
    if (table !== '3D models' && table !== 'Animations') continue;
    if (!line.startsWith('| ') || line.startsWith('| Asset') || line.startsWith('|---')) continue;
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    const [asset, author] = cells as [string, string];
    const covers =
      table === '3D models'
        ? rowPaths(cells.at(-1)!, bodyFile)
        : Object.entries(mocapTitles)
            .filter(([, title]) => asset.includes(title))
            .map(([key]) => `mocap:${key}`);
    rows.push({ table, asset, author, covers });
  }
  return rows;
}

/** Does `row` cover `file`? A folder row covers what is under it. */
const covers = (row: Row, file: string): boolean => row.covers.some((c) => c === file || (c.endsWith('/') && file.startsWith(c)));

/**
 * The rows an episode's roll credits: a 3D model by its exact asset name; an animation dataset (the roll words it its own
 * way) when its asset name, or its author's first word, appears in the roll's entries.
 */
function creditedRows(rows: readonly Row[], credits: EpisodeCredits): { rows: Row[]; unknown: string[] } {
  const models = credits.sections.flatMap((s) => ('models' in s ? s.models.map((m) => m.asset) : []));
  const text = credits.sections.flatMap((s) => ('entries' in s ? s.entries.map((e) => `${e.role} ${e.name}`) : [])).join('\n');
  const out = rows.filter((r) => (r.table === '3D models' ? models.includes(r.asset) : text.includes(r.asset) || text.includes(r.author.split(/[ ,(]/)[0]!)));
  const unknown = models.filter((m) => !rows.some((r) => r.table === '3D models' && r.asset === m));
  return { rows: out, unknown };
}

/** Every mismatch between what an episode loads and what its roll credits, one line each. */
function usageProblems(ep: EpisodeSources, credits: EpisodeCredits, rows: readonly Row[], t: Tables): string[] {
  const { files, problems } = resolveLoads(ep, t);
  const out = [...problems];
  for (const n of ep.notShown ?? []) {
    const why = files.get(n.file);
    if (!why) out.push(`${ep.id}: NOT_SHOWN lists ${n.file}, which it does not load`);
    else if (why.some((w) => !EVERY_SESSION_WHY.test(w))) out.push(`${ep.id}: NOT_SHOWN lists ${n.file}, but ${why.find((w) => !EVERY_SESSION_WHY.test(w))} places it`);
    files.delete(n.file);
  }
  const needed = new Map<Row, string[]>();
  for (const [file, why] of files) {
    const row = rows.filter((r) => covers(r, file));
    if (!row.length) out.push(`${ep.id}: loads ${file} (${why[0]}), which no CREDITS.md row names`);
    for (const r of row) needed.set(r, [...(needed.get(r) ?? []), `${file} (${why[0]})`]);
  }
  const credited = creditedRows(rows, credits);
  for (const [row, why] of needed) if (!credited.rows.includes(row)) out.push(`${ep.id}: loads "${row.asset}" but its roll does not credit it: ${why[0]}`);
  for (const row of credited.rows) if (!needed.has(row)) out.push(`${ep.id}: credits "${row.asset}" but loads none of it (${row.covers.join(', ') || 'no asset path in CREDITS.md'})`);
  for (const asset of credited.unknown) out.push(`${ep.id}: credits "${asset}", which is not a CREDITS.md 3D model row`);
  return out;
}

// --- The real data ---

const ROOT = new URL('../', import.meta.url);
const readJson = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));
const md = readFileSync(new URL('../CREDITS.md', ROOT), 'utf8');

const kitManifest = validate(validateKitManifest, kitManifestJson, 'data/kit-manifest.json');
const kitIds = new KitRegistry(kitManifest, undefined).ids();
const mocapTitles: Record<string, string> = {};
const packSources = Object.keys(MOCAP_PACKS).map((name) => readJson(new URL(`data/cast/${name}/mocap.json`, ROOT)) as { sources: Record<string, { title: string }> });
for (const pack of [mocapCoreJson as { sources: Record<string, { title: string }> }, ...packSources]) for (const [key, s] of Object.entries(pack.sources)) mocapTitles[key] = s.title;

const REAL: Tables = {
  bodies: bodyModelsJson as Tables['bodies'],
  kitGlb: kitManifest.glb,
  pieceModels: Object.fromEntries(KIT_PIECES.flatMap((d) => (d.models ? [[d.id, d.models]] : []))),
  creatures: Object.fromEntries(
    readdirSync(new URL('data/creatures/', ROOT)).map((id) => [id, (readJson(new URL(`data/creatures/${id}/creature.json`, ROOT)) as { model: string }).model]),
  ),
  mocapSources: Object.keys(mocapTitles),
  cinematics: CINEMATIC_LOADS,
  builtInto: BUILT_INTO,
};

const bodyFile = (path: string): string[] =>
  Object.values(readJson(new URL(path.replace(/^(src\/)?data\//, 'data/'), ROOT)) as Record<string, { url: string }>).map((d) => d.url);
const ROWS = creditRows(md, bodyFile, mocapTitles);

const jsonFiles = (dir: URL): string[] => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : []);

function episodeSources(id: string): EpisodeSources {
  const dir = episodeDir(id);
  const levelIds = existsSync(new URL('levels/', dir)) ? readdirSync(new URL('levels/', dir)) : [];
  const levels = levelIds.map((l) => ({ ...(validate(levelValidator(kitIds), readLevel(l), `data/episodes/${id}/levels/${l}`) as unknown as UsageLevel), id: l }));
  const seqFiles = Object.fromEntries(jsonFiles(new URL('sequences/', dir)).map((f) => [`episodes/${id}/sequences/${f}`, readJson(new URL(`sequences/${f}`, dir))]));
  const cinematics = jsonFiles(new URL('cinematic/', dir)).map((f) => ({ id: f.replace(/\.json$/, ''), data: readJson(new URL(`cinematic/${f}`, dir)) }));
  return { id, levels, sequences: validateSequences(seqFiles), cinematics, code: LOADED_IN_CODE[id] ?? [], notShown: NOT_SHOWN[id] ?? [] };
}

const creditsOf = (id: string): EpisodeCredits => validate(validateCredits, readJson(new URL('credits.json', episodeDir(id))), `data/episodes/${id}/credits.json`);
const withCredits = episodeIds().filter((id) => existsSync(new URL('credits.json', episodeDir(id))));

for (const id of withCredits) {
  test(`usage: ${id} credits exactly the models and animations it loads`, () => {
    assert.deepEqual(usageProblems(episodeSources(id), creditsOf(id), ROWS, REAL), []);
  });
}

test('usage: CREDITS.md rows parse, with their asset paths', () => {
  const row = (asset: string): Row => ROWS.find((r) => r.asset === asset)!;
  assert.ok(ROWS.length >= 30);
  assert.deepEqual(row('Shotgun Benelli M4').covers, ['assets/models/props/benelli_m4.glb']);
  assert.equal(row('PBR material Biomasse').covers.length, 4, 'short props/ paths');
  assert.deepEqual(row('Male Character in Suit').covers, ['assets/models/squad/topside.glb'], 'a cast body.json');
  assert.deepEqual(row('Location underground laboratory').covers, ['assets/models/lab/'], 'a folder');
  assert.deepEqual(row('Bandai-Namco-Research-Motiondataset-1 and Bandai-Namco-Research-Motiondataset-2').covers.sort(), ['mocap:bandai-1', 'mocap:bandai-2']);
  for (const r of ROWS.filter((r) => r.table === '3D models')) assert.ok(r.covers.length, `"${r.asset}" names its asset path`);
});

test('usage: every LOADED_IN_CODE and BUILT_INTO entry has a reason, exists, and has a CREDITS.md row', () => {
  const entries = [...Object.values(LOADED_IN_CODE).flat(), ...Object.values(BUILT_INTO).flat(), ...Object.values(NOT_SHOWN).flat()];
  for (const e of entries) {
    assert.ok(e.reason.length > 20, `${e.file} gives a reason`);
    assert.ok(existsSync(new URL(`../public/${e.file}`, ROOT)), `${e.file} exists`);
    assert.ok(ROWS.some((r) => covers(r, e.file)), `${e.file} has a CREDITS.md row`);
  }
  for (const id of [...Object.keys(LOADED_IN_CODE), ...Object.keys(NOT_SHOWN)]) assert.ok(episodeIds().includes(id), `names episode ${id}`);
});

test('usage: every cinematic file has a CINEMATIC_LOADS row, and every row a file', () => {
  const files = episodeIds().flatMap((id) => jsonFiles(new URL('cinematic/', episodeDir(id))).map((f) => f.replace(/\.json$/, '')));
  assert.deepEqual(Object.keys(CINEMATIC_LOADS).sort(), files.sort());
});

// --- Fixtures: one per resolver source, and the two kinds of mismatch ---

const FIX: Tables = {
  bodies: {
    crowd: { url: 'assets/models/infected/crowd.glb', variants: ['shambler'] },
    hero: { url: 'assets/models/infected/hero.glb', variants: [], rig: {} },
    clerk: { url: 'assets/models/crew/clerk.glb', variants: [] },
    [castSpec('lab_creature', 'x').model!]: { url: 'assets/models/infected/slasher.glb', variants: [] },
    boss: { url: 'assets/models/squad/boss.glb', variants: [] },
  },
  kitGlb: { crate_a: 'assets/models/props/crate_a.glb', cart_b: 'assets/models/props/cart_b.glb' },
  creatures: { prowler: 'assets/models/infected/prowler.glb', blade: 'hero' },
  mocapSources: ['core-set'],
  cinematics: { stinger: { bodies: ['boss'], files: ['assets/cinematic/set.glb'] } },
  builtInto: { 'assets/models/squad/boss.glb': [{ file: 'assets/cinematic/mask.glb', reason: 'the mask is built into the body' }] },
};

const level = (rooms: UsageLevel['rooms'], extra: Partial<UsageLevel> = {}): UsageLevel => ({ id: 'fx_level', rooms, doors: [], ...extra });
const episode = (parts: Partial<EpisodeSources>): EpisodeSources => ({ id: 'ep09', levels: [], sequences: [], cinematics: [], code: [], ...parts });
const loads = (ep: EpisodeSources): string[] => [...resolveLoads(ep, FIX).files.keys()].sort();
/** The resident bodies (a variant or a rig makes one) and the mocap library. */
const EVERY = ['assets/models/infected/crowd.glb', 'assets/models/infected/hero.glb', 'mocap:core-set'];
const plus = (...files: string[]): string[] => [...EVERY, ...files].sort();

test('fixture: every session loads the resident bodies and the mocap library, and nothing else', () => {
  assert.deepEqual(loads(episode({})), plus());
});

test('fixture: a level loads the kit GLBs its pieces and props name; procedural kit loads nothing', () => {
  const ep = episode({ levels: [level([{ id: 'A', pieces: [{ kit: 'wall_panel' }, { kit: 'cart_b' }], props: [{ kit: 'crate_a' }, { kit: 'chair' }] }])] });
  assert.deepEqual(loads(ep), plus('assets/models/props/crate_a.glb', 'assets/models/props/cart_b.glb'));
});

test('fixture: room NPCs, scene spawns and the squad load their bodies', () => {
  const lv = level([{ id: 'A', npcs: [{ id: 'n1', look: 'crew', model: 'clerk' }] }], { squadStart: { engineer: [0, 0, 0] } });
  // A scene-only actor: in no room's NPC list, spawned by a step at any depth, its body from the cast look its kind names.
  const seq: RangeSequence = { id: 's1', room: 'A', steps: [{ do: 'parallel', steps: [{ do: 'spawn', npc: 'heins_2', kind: 'heins' }] }] };
  const heins = castSpec('heins', 'heins_2').model!;
  const t: Tables = {
    ...FIX,
    bodies: {
      ...FIX.bodies,
      [heins]: { url: 'assets/models/squad/heins.glb', variants: [] },
      [GILES.model!]: { url: 'assets/models/squad/giles.glb', variants: [] },
      [OKAFOR.model!]: { url: 'assets/models/squad/okafor.glb', variants: [] },
    },
  };
  const files = [...resolveLoads(episode({ levels: [lv], sequences: [seq] }), t).files.keys()].sort();
  assert.deepEqual(files, plus('assets/models/crew/clerk.glb', 'assets/models/squad/heins.glb', 'assets/models/squad/giles.glb', 'assets/models/squad/okafor.glb'));
  // Without a squadStart, no squad.
  assert.ok(![...resolveLoads(episode({ levels: [level([{ id: 'A' }])] }), t).files.keys()].includes('assets/models/squad/giles.glb'));
});

test("fixture: an enemy spawn loads its look's body (its variant's bodies are resident already)", () => {
  const ep = episode({ levels: [level([{ id: 'A', spawns: [{ id: 'z1' }, { id: 'z2', variant: 'bladeHunter', look: 'lab_creature' }] }])] });
  assert.deepEqual(loads(ep), plus('assets/models/infected/slasher.glb'));
  assert.ok(resolveLoads(ep, FIX).files.get('assets/models/infected/crowd.glb')!.some((w) => w.includes('spawn z1 (shambler)')), 'the default variant');
});

test('fixture: creatures load from room pacers (a path or a body id) and the Juggernaut from its reveal anchor', () => {
  const ep = episode({ levels: [level([{ id: 'A', pacers: [{ id: 'p1', creature: 'prowler' }, { id: 'p2', creature: 'blade' }], anchors: [{ id: JUGGERNAUT_REVEAL_ANCHOR }] }])] });
  assert.deepEqual(loads(ep), plus('assets/models/infected/prowler.glb', JUGGERNAUT_URL));
  const bad = resolveLoads(episode({ levels: [level([{ id: 'A', pacers: [{ id: 'p3', creature: 'kraken' }] }])] }), FIX);
  assert.deepEqual(bad.problems, ['ep09: fx_level A pacer p3 names creature "kraken", which has no creature.json']);
});

test('fixture: a cinematic loads its bodies, its files, what is built into them, and its dressing; an unknown one fails', () => {
  const ep = episode({ cinematics: [{ id: 'stinger', data: { dressing: [{ kit: 'crate_a' }] } }] });
  assert.deepEqual(loads(ep), plus('assets/models/squad/boss.glb', 'assets/cinematic/mask.glb', 'assets/cinematic/set.glb', 'assets/models/props/crate_a.glb'));
  assert.match(resolveLoads(episode({ cinematics: [{ id: 'harbour', data: {} }] }), FIX).problems[0]!, /harbour\.json has no CINEMATIC_LOADS row/);
});

test("fixture: a level's acts load the player's body", () => {
  const ep = episode({ levels: [level([{ id: 'A' }], { acts: [{ id: 'one', body: 'clerk' }, { id: 'two' }] })] });
  assert.deepEqual(loads(ep), plus('assets/models/crew/clerk.glb'));
});

test('fixture: NOT_SHOWN drops a load every session makes, and fails for one the episode places or does not load', () => {
  const rows: Row[] = [{ table: '3D models', asset: 'Hero', author: 'Ann', covers: ['assets/models/infected/hero.glb'] }, { table: '3D models', asset: 'Crowd', author: 'Al', covers: ['assets/models/infected/crowd.glb'] }];
  const notShown = [{ file: 'assets/models/infected/hero.glb', reason: 'never spawned here' }];
  assert.deepEqual(usageProblems(episode({ notShown }), roll(['Crowd'], []), rows, { ...FIX, mocapSources: [] }), []);
  const placed = episode({ notShown, levels: [level([{ id: 'A', pacers: [{ id: 'p1', creature: 'blade' }] }])] });
  assert.deepEqual(usageProblems(placed, roll(['Crowd'], []), rows, { ...FIX, mocapSources: [] }), [
    'ep09: NOT_SHOWN lists assets/models/infected/hero.glb, but fx_level A pacer p1: creature "blade": body model "hero" places it',
  ]);
  assert.deepEqual(usageProblems(episode({ notShown: [{ file: 'assets/models/props/crate_a.glb', reason: 'x' }] }), roll(['Crowd', 'Hero'], []), rows, { ...FIX, mocapSources: [] }), [
    'ep09: NOT_SHOWN lists assets/models/props/crate_a.glb, which it does not load',
  ]);
});

test('fixture: LOADED_IN_CODE entries load, with their reason', () => {
  const { files } = resolveLoads(episode({ code: [{ file: 'assets/models/weapons/gun.glb', reason: 'the viewmodel loads every gun' }] }), FIX);
  assert.deepEqual(files.get('assets/models/weapons/gun.glb'), ['in code: the viewmodel loads every gun']);
});

const FIX_ROWS: Row[] = [
  { table: '3D models', asset: 'Crowd', author: 'Al Crowder', covers: ['assets/models/infected/crowd.glb'] },
  { table: '3D models', asset: 'Hero', author: 'Ann Artist', covers: ['assets/models/infected/hero.glb'] },
  { table: '3D models', asset: 'Crate', author: 'Bo Builder', covers: ['assets/models/props/crate_a.glb'] },
  { table: '3D models', asset: 'Cart', author: 'Cy Carter', covers: ['assets/models/props/cart_b.glb'] },
  { table: 'Animations', asset: 'Core Set', author: 'Dee Dancer', covers: ['mocap:core-set'] },
];
const roll = (models: string[], entries: Array<{ role: string; name: string }>): EpisodeCredits =>
  ({ headline: [], sections: [{ title: '3D Models', models: models.map((asset) => ({ asset, author: 'x', licence: 'x', usedAs: 'x' })) }, { title: 'Motion Capture', entries }] }) as unknown as EpisodeCredits;
const mocapEntry = [{ role: 'Animation Library', name: 'Dee Dancer (CC0)' }];

test('fixture: a roll matching the loads passes', () => {
  const ep = episode({ levels: [level([{ id: 'A', props: [{ kit: 'crate_a' }] }])] });
  assert.deepEqual(usageProblems(ep, roll(['Crowd', 'Hero', 'Crate'], mocapEntry), FIX_ROWS, FIX), []);
});

test('fixture: an uncredited prop fails, naming the episode, the asset and where it loads', () => {
  const ep = episode({ levels: [level([{ id: 'A', props: [{ kit: 'crate_a' }, { kit: 'cart_b' }] }])] });
  assert.deepEqual(usageProblems(ep, roll(['Crowd', 'Hero', 'Crate'], mocapEntry), FIX_ROWS, FIX), [
    'ep09: loads "Cart" but its roll does not credit it: assets/models/props/cart_b.glb (fx_level A prop: kit "cart_b")',
  ]);
});

test('fixture: a credit for something unused fails, and so does a credit CREDITS.md does not know', () => {
  assert.deepEqual(usageProblems(episode({}), roll(['Crowd', 'Hero', 'Cart', 'Mystery Box'], mocapEntry), FIX_ROWS, FIX), [
    'ep09: credits "Cart" but loads none of it (assets/models/props/cart_b.glb)',
    'ep09: credits "Mystery Box", which is not a CREDITS.md 3D model row',
  ]);
});

test('fixture: a load with no CREDITS.md row fails, and an animation dataset the roll leaves out fails', () => {
  const ep = episode({ code: [{ file: 'assets/models/weapons/gun.glb', reason: 'the viewmodel loads every gun' }] });
  assert.deepEqual(usageProblems(ep, roll(['Crowd', 'Hero'], []), FIX_ROWS, FIX), [
    'ep09: loads assets/models/weapons/gun.glb (in code: the viewmodel loads every gun), which no CREDITS.md row names',
    'ep09: loads "Core Set" but its roll does not credit it: mocap:core-set (mocap library, loaded every session)',
  ]);
});
