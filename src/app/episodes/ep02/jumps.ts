/**
 * Episode 2's debug jumps (`?jump=<key>` under `?debug`; ep02-research-wing D7, ep02-josh-arrival D7), moved out of the
 * play session (episode-session-contract task 2.1). Freight jumps land in the hall with its encounter flags, wing jumps
 * land inside a room with every wing door open but the vaults', and story jumps land at a point in one act's story.
 * Every one of them first clears Episode 2's story, then sets the flags before its landing.
 */
import type { SessionJump, SessionJumpTable } from '../../episodeSession.ts';

/** The freight encounter's jumps (ep02-freight-storage): the anchor each lands at and the encounter flags it sets. */
const FREIGHT_JUMPS: Readonly<Record<string, { anchor: string; flags: Record<string, boolean> }>> = {
  freight_entry: { anchor: 'freight_entry', flags: {} },
  freight_dark: { anchor: 'freight_drag_view', flags: { freight_blackout: true } },
  freight_booth: { anchor: 'freight_booth', flags: { freight_blackout: true } },
  freight_open: { anchor: 'freight_booth', flags: { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true } },
  freight_cover: { anchor: 'freight_cover', flags: { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true } },
};

/** The research wing's jumps (ep02-research-wing D7): the anchor each lands at, inside its room facing into it. */
const WING_JUMPS: Readonly<Record<string, string>> = {
  wing_dock: 'wing_dock_jump',
  wing_lab: 'wing_lab_jump',
  wing_offices: 'wing_offices_jump',
  wing_vaults: 'wing_vaults_jump',
  wing_lobby: 'wing_lobby_jump',
  wing_service: 'wing_service_jump',
  wing_comms: 'wing_comms_jump',
  wing_decon: 'wing_decon_jump',
  wing_dock_decon: 'wing_dock_decon_jump',
  wing_r16c: 'r16_dispatch',
  // The keeper perimeter, the cold feed room, the south track tunnel and the track maintenance room (ep02-keeper-and-track-escape D1).
  wing_keeper: 'wing_keeper_jump',
  wing_prep: 'wing_prep_jump',
  wing_tunnel: 'wing_tunnel_jump',
  wing_maint: 'wing_maint_jump',
};

/**
 * The doors a wing jump opens, so the whole blockout can be walked from any landing. The vault doors, the comms post's
 * perimeter door and the concourse door stay shut (ep02-heins-call-and-josh-end D6).
 */
const WING_DOORS = [
  'D_R16c_W0', 'D_W0_W1', 'D_W0_W6', 'D_W1_W2', 'D_W2_W4', 'D_W2_W3', 'D_W2_W9', 'D_W9_W8', 'D_W2_freight', 'D_freight_entry', 'D_W6_freight', 'D_W6_W7',
  // The keeper perimeter's service doors; the vault hatch and the platform door stay shut (D_W5b_keeper, D_maint_R16a).
  'D_W5c_keeper', 'D_keeper_prep', 'D_keeper_tunnel', 'D_tunnel_maint',
];

/**
 * Episode 2's story flags in play order (the shared vocabulary of the Episode 2 story changes; ep02-josh-arrival D7).
 * A story jump clears them all, then sets those of everything before its landing.
 */
export const WING_STORY_FLAGS = [
  'wing_docked', 'wing_case_given', 'wing_voss_called', 'wing_hale_gone', 'wing_decon_done', 'wing_lab_met', 'wing_batch47_done',
  'wing_vaults_stopped', 'wing_vaults_done', 'wing_breach', 'wing_hid', 'wing_office_dead', 'wing_spine_wrecked', 'wing_trails', 'wing_lobby_burning', 'wing_fire', 'wing_service', 'wing_heins_out', 'wing_comms_done', 'wing_josh_dead', 'act_jay',
  // Jay's pass (ep02-jay-pass D11): his goal, the badge read, the spine entered (the archive search starts, ep02-w4-story-archives D7),
  // the directive read, the dock reached; then the optional archive search done, which no jump's `upTo` reaches.
  'wing_jay_goal', 'wing_jay_badge', 'wing_jay_spine', 'wing_case_found', 'wing_jay_dock',
  // The escape (ep02-keeper-and-track-escape D3): the pass taken, Kerrigan risen and dealt with on the way back up the spine
  // (ep02-jay-encounters D3), the tunnel entered, the switchboard done, the W13 workers dealt with (D4), Heins met.
  'wing_jay_pass_taken', 'wing_kerrigan_ambush', 'wing_kerrigan_done', 'wing_jay_tunnel', 'wing_jay_switched', 'wing_jay_w13_cued', 'wing_jay_w13_revealed', 'wing_jay_w13_done', 'wing_jay_heins', 'wing_jay_archives',
] as const;
/**
 * The flags a wing or freight jump sets: the arrival and the lab meeting count as played, so neither replays where it
 * lands, Neil is at his bench and the bio-synthesizer is ready (ep02-josh-arrival D7, ep02-synth-lab D8).
 */
const WING_ARRIVAL_FLAGS = ['wing_docked', 'wing_case_given', 'wing_voss_called', 'wing_hale_gone', 'wing_decon_done', 'wing_lab_met'] as const;
/** The story's items and hand-off flags, cleared by every story jump and given back by those past them. */
const WING_ARRIVAL_ITEMS = ['tag_case', 'station_radio', 'batch47', 'track_maint_pass'] as const;
/** The wing story's objectives, cleared by every story jump and set again by the jump that lands on one. */
const WING_OBJECTIVES = [
  'obj_wing_synth_lab', 'obj_wing_batch47', 'obj_wing_to_lab_b', 'obj_wing_vault_wait', 'obj_wing_hide', 'obj_wing_stay', 'obj_wing_trail', 'obj_wing_freight', 'obj_wing_comms', 'obj_wing_dispatch', 'obj_wing_jay_dock', 'obj_wing_jay_console', 'obj_wing_jay_pass', 'obj_wing_jay_tunnel', 'obj_wing_jay_switch', 'obj_wing_jay_train', 'opt_wing_archives',
] as const;
/** The wing's readable papers (ep02-vault-checkpoint D4): story jumps forget they were read. */
const WING_DOCUMENTS = [
  'wing_vault_signin', 'wing_vault_b_record', 'wing_josh_badge', 'wing_batch47_label', 'wing_hale_directive',
  'wing_vault_transfers', 'wing_core_segregation', 'wing_b47_acquisition', 'wing_tokyo_uplink', 'wing_dock_routes',
] as const;
/** The freight encounter's own flags, cleared by every jump. */
const FREIGHT_FLAGS = ['freight_blackout', 'freight_sweep', 'freight_hoist_parked', 'freight_grille_open', 'freight_escaped'] as const;
/** Freight storage played through to its escape (ep02-josh-death D9): the jumps out of freight set its four flags. */
const FREIGHT_DONE = { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true, freight_escaped: true } as const;

/** The story flags up to and including `flag`, all set. */
export const upTo = (flag: (typeof WING_STORY_FLAGS)[number]): Record<string, boolean> => {
  const last = WING_STORY_FLAGS.indexOf(flag);
  if (last < 0) throw new Error(`'${flag}' is not one of Episode 2's story flags`);
  return Object.fromEntries(WING_STORY_FLAGS.slice(0, last + 1).map((f) => [f, true]));
};

/**
 * The story jumps of Episode 2's acts (ep02-josh-arrival D7): `josh_*` in Josh's act, `jay_*` in Jay's. `anchor: null`
 * restarts `restart` from its first step, which places the player itself; `then` starts a sequence (or several, in order) once he has landed
 * (ep02-wing-breach D9: the breach's restore puts the wing as it was, doors included; ep02-josh-death D6, D9).
 */
const STORY_JUMPS: Readonly<Record<string, { anchor: string | null; flags: Record<string, boolean>; items?: readonly string[]; objectives?: readonly string[]; restart?: string; then?: string | readonly string[] }>> = {
  josh_dock: { anchor: null, flags: {}, restart: 'wing_arrival' },
  josh_spine: { anchor: 'josh_spine_jump', flags: upTo('wing_decon_done'), items: ['station_radio'], objectives: ['obj_wing_synth_lab'] },
  josh_lab: { anchor: 'josh_lab_jump', flags: upTo('wing_decon_done'), items: ['station_radio'], objectives: ['obj_wing_synth_lab'] },
  josh_batch47: { anchor: 'josh_batch47_jump', flags: upTo('wing_batch47_done'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_to_lab_b'] },
  // Batch 47 made, walking up the spine to the vault desk, whose guards stop him (ep02-vault-checkpoint D8).
  josh_vaults: { anchor: 'josh_vaults_jump', flags: upTo('wing_batch47_done'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_to_lab_b'] },
  // The breach (ep02-wing-breach D9): just inside the synthesis lab as the hiding starts, and on the spine once the trails are there.
  josh_breach: { anchor: 'josh_breach_jump', flags: upTo('wing_breach'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_hide'], then: 'wing_breach_restore' },
  josh_trails: { anchor: 'josh_trails_jump', flags: upTo('wing_trails'), items: ['station_radio', 'batch47'], objectives: ['obj_wing_trail'], then: 'wing_breach_restore' },
  // Out of freight (ep02-josh-death D9): the service corridor as he comes out of the vestibule; just inside the comms
  // post, where Heins's scene starts as he lands; and R16c in the dark as he steps in, his light off and held off
  // (ep02-heins-call-and-josh-end D6).
  josh_service: { anchor: 'wing_service_jump', flags: { ...upTo('wing_fire'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], then: 'wing_breach_restore' },
  josh_comms: { anchor: 'josh_comms_jump', flags: { ...upTo('wing_service'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_comms'], then: 'wing_breach_restore' },
  josh_r16c: { anchor: 'josh_r16c_jump', flags: { ...upTo('wing_comms_done'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_dispatch'], then: 'wing_breach_restore' },
  // The restore's `wing:jay_state` opens the wing's doors and lays down Josh's body, as the cut to Jay does (ep02-josh-death D6).
  jay_r16c: { anchor: 'jay_act_start', flags: upTo('act_jay'), then: 'wing_breach_restore' },
  // Jay's pass (ep02-jay-pass D11): the burnt lobby, the spine outside the open Specimen Vault, and the dock's
  // decontamination room with the directive read; the restore's `wing:jay_state` puts the wing as a load would.
  jay_lobby: { anchor: 'jay_lobby_jump', flags: upTo('wing_jay_goal'), objectives: ['obj_wing_jay_dock'], then: 'wing_breach_restore' },
  // The spine has been entered by then, so the optional archive search is open (ep02-w4-story-archives D7).
  jay_vaults: { anchor: 'jay_vaults_jump', flags: upTo('wing_jay_spine'), objectives: ['obj_wing_jay_dock', 'opt_wing_archives'], then: 'wing_breach_restore' },
  // The escape (ep02-keeper-and-track-escape D3): the keeper's hall and the tunnel's switchboard with the pass in hand, and
  // the maintenance room facing the unlocked platform door with the train lit; the restore's `wing:jay_state` puts the wing as a load would.
  jay_keeper: { anchor: 'jay_keeper_jump', flags: { ...upTo('wing_kerrigan_done'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_tunnel', 'opt_wing_archives'], then: 'wing_breach_restore' },
  jay_tunnel: { anchor: 'jay_tunnel_jump', flags: { ...upTo('wing_jay_tunnel'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_switch', 'opt_wing_archives'], then: 'wing_breach_restore' },
  jay_r16a: { anchor: 'jay_r16a_jump', flags: { ...upTo('wing_jay_w13_done'), 'read:wing_hale_directive': true }, items: ['track_maint_pass'], objectives: ['obj_wing_jay_train', 'opt_wing_archives'], then: 'wing_breach_restore' },
  // The ending (ep02-ending-and-credits D7): on the platform after the reunion, as a load at its checkpoint lands; the wing's state first.
  jay_ending: { anchor: 'jay_ending_jump', flags: { ...upTo('wing_jay_heins'), 'read:wing_hale_directive': true, 'cp:cp_wing_jay_train': true }, items: ['track_maint_pass'], then: ['wing_breach_restore', 'wing_ep02_ending_restore'] },
  jay_dock: { anchor: 'jay_dock_jump', flags: { ...upTo('wing_case_found'), 'read:wing_hale_directive': true }, objectives: ['obj_wing_jay_dock', 'opt_wing_archives'], then: 'wing_breach_restore' },
};

const arrival = Object.fromEntries(WING_ARRIVAL_FLAGS.map((f) => [f, true]));

/** A wing or freight jump: the arrival counts as played, Hale and Heins are sent away. */
function roomJump(anchor: string, flags: Record<string, boolean>, rest: Partial<SessionJump>): SessionJump {
  return { anchor, flags: { ...arrival, ...flags }, despawn: ['hale', 'heins'], ...rest };
}

/** A story jump: its own flags only. Heins waits at the comms post only for a jump in Josh's act that lands before her scene. */
function storyJump(story: (typeof STORY_JUMPS)[string]): SessionJump {
  const heinsWaits = !story.flags['wing_comms_done'] && !story.flags['act_jay'];
  // Past Batch 47 in Josh's act, the observation room is put as that point has it before he lands.
  const observation = story.flags['wing_batch47_done'] && !story.flags['act_jay'];
  const scenes = [...(story.restart ? [story.restart] : []), ...(typeof story.then === 'string' ? [story.then] : (story.then ?? []))];
  return {
    anchor: story.anchor,
    flags: story.flags,
    despawn: heinsWaits ? ['hale'] : ['hale', 'heins'],
    ...(observation ? { before: ['wing_observation_restore'] } : {}),
    ...(story.items ? { items: story.items } : {}),
    ...(story.objectives ? { objectives: story.objectives } : {}),
    ...(scenes.length ? { scenes } : {}),
  };
}

function jumpTable(): Record<string, SessionJump> {
  const jumps: Record<string, SessionJump> = {};
  const add = (key: string, jump: SessionJump): void => {
    if (jumps[key]) throw new Error(`Episode 2 jump '${key}' is defined twice`);
    jumps[key] = jump;
  };
  // The freight jump puts the encounter as its flags have it (`freight:sync`, which plays `freight_storage_sync`).
  for (const [key, { anchor, flags }] of Object.entries(FREIGHT_JUMPS)) {
    add(key, roomJump(anchor, flags, { emit: ['freight:sync'], audioScenes: ['freight_storage_sync'] }));
  }
  for (const [key, anchor] of Object.entries(WING_JUMPS)) add(key, roomJump(anchor, {}, { doors: WING_DOORS }));
  for (const [key, story] of Object.entries(STORY_JUMPS)) add(key, storyJump(story));
  return jumps;
}

/** Episode 2's jumps, as its research wing session module carries them. */
export const EP02_JUMPS: SessionJumpTable = {
  initialFlags: { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true },
  snapPacers: true,
  clearFlags: [
    ...FREIGHT_FLAGS,
    ...WING_STORY_FLAGS,
    ...WING_ARRIVAL_ITEMS.flatMap((it) => [`gave:${it}`, `held:${it}`]),
    ...WING_OBJECTIVES.map((id) => `obj:${id}`),
    ...WING_DOCUMENTS.map((id) => `read:${id}`),
  ],
  takeItems: WING_ARRIVAL_ITEMS,
  jumps: jumpTable(),
};
