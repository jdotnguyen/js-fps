import type { SessionJump, SessionJumpTable } from '../../episodeSession.ts';

// These jumps used to follow the station finale in one cumulative table. Preserve the flags saved by those landings.
const carried = {
  introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true,
  contact_done: true, cover_done: true, 'weapon:shotgun': true, armory_open: true, glass_near: true, sec_done: true,
  medlab_open: true, tunnel_started: true, valve_done: true, station_power: 'backup', r11_powered: true, climax_done: true,
  r15a_ready_to_depart: true, r15a_boarded: true, transit_ride_done: true, r16_finale_done: true,
};

const steps: ReadonlyArray<readonly [string, string, Record<string, boolean>]> = [
  ['stairwell_secured', 'cp_stairwell_secured', {}],
  // Both jumps restart at the secured foot. This one goes straight into the Deck 4 pursuit.
  ['stairwell_climb', 'anchor:stair_d4_chase', {}],
  ['stairwell_top', 'cp_stairwell_top', {}],
  ['conservatory', 'cp_conservatory_entry', {}],
  ['conservatory_lift', 'anchor:cons_bench_player', {}],
  ['skybridge_airlock', 'cp_skybridge_airlock', {}],
  ['conservatory_stealth', 'cp_skybridge_airlock', {}],
  ['conservatory_dark', 'cp_skybridge_airlock', {}],
  ['rootworks', 'cp_skybridge_airlock', {}],
  ['rootworks_filter', 'cp_skybridge_airlock', {}],
  ['conservatory_tank', 'cp_skybridge_airlock', {}],
  ['conservatory_clear', 'cp_skybridge_airlock', {}],
  // The Signals wing at each of its checkpoints (ep03-left-outside D12); from the patient on Okafor has the guard's pistol.
  ['signals', 'cp_signals_entry', {}],
  ['signals_patient', 'cp_signals_patient', { signals_pistol: true }],
  ['signals_friend', 'cp_signals_friend', {}],
  ['signals_breakers', 'cp_signals_breakers', {}],
  ['skybridge', 'cp_skybridge_entry', { signals_pistol_down: true }],
  ['relay_door', 'cp_relay_door', {}],
  ['relay_climax', 'cp_relay_gallery', {}],
  ['relay_post_flood', 'cp_relay_post_flood', {}],
];

const jumps: Record<string, SessionJump> = {};
const flags = { ...carried };
for (const [name, target, add] of steps) {
  Object.assign(flags, add);
  jumps[name] = target.startsWith('anchor:')
    ? { anchor: target.slice(7), flags: { ...flags } }
    : { anchor: null, checkpoint: target, flags: { ...flags } };
}

export const stairwellJumps: SessionJumpTable = { jumps, clearFlags: [], takeItems: [], delayMs: 400 };
