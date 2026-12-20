import type { SessionJump, SessionJumpTable } from '../../episodeSession.ts';

const steps: ReadonlyArray<readonly [string, string, Record<string, boolean | number | string>, { seq: string; at: string }?]> = [
  ['r05', 'cp_first_contact', {}],
  ['r06_entry', 'anchor:r06_entry_start', { contact_done: true }],
  ['r06', 'cp_cover_me', { contact_done: true }],
  ['r07', 'cp_security', { cover_done: true }],
  // One beat before the surgery latch in R08 (openspec priya-backstab-at-glass D11): the rescue fast-forwarded to its
  // end state, Jay holding the armory's shotgun.
  ['r08_attack', 'anchor:r07_glass_jay', { 'weapon:shotgun': true }, { seq: 'sec_glass', at: 'r08_creature_in' }],
  ['r09', 'cp_flooded', { armory_open: true, glass_near: true, sec_done: true, medlab_open: true, 'weapon:shotgun': true }],
  // Just before the valve and the flood cutscene (overhaul-flooded-tunnel): an anchor, not a checkpoint.
  ['r10_flood', 'anchor:r10_valve_stand', { tunnel_started: true }],
  // Right after the valve slam, facing the R09/R11 doors just outside trig_r10_ambush.
  ['r10_ambush', 'anchor:r10_run_stop', { valve_done: true }],
  ['r11', 'cp_climax', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, 'weapon:shotgun': true }],
  // Just after the Power Bay: Jay at its exit with the squad, `r11:walk_to_train` started so the R13d banter and the boarding play.
  ['r13d', 'anchor:r11_jay_end', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, climax_done: true, 'weapon:shotgun': true }],
  ['r15a', 'anchor:r15a_platform', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, 'weapon:shotgun': true }],
  ['transit_ride', 'anchor:r15a_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, 'weapon:shotgun': true }],
  ['r16', 'anchor:r16_train_exit', { tunnel_started: true, valve_done: true }],
  ['r16b', 'anchor:r16_concourse', { tunnel_started: true, valve_done: true }],
  ['r16_finale', 'anchor:r16_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, r15a_boarded: true, transit_ride_done: true, 'weapon:shotgun': true }],
  ['stinger_priya', 'anchor:r16_train_inside', { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, r15a_ready_to_depart: true, r15a_boarded: true, transit_ride_done: true, r16_finale_done: true, 'weapon:shotgun': true }],
];

const jumps: Record<string, SessionJump> = {
  drop: { anchor: 'kitchen_stand', flags: { introSeen: true, priya_met: true, briefingSeen: true, rounds_done: true } },
  hydro: { anchor: 'cp_round_hydro', fallbackAnchor: 'hydro_entry', flags: { introSeen: true, briefingSeen: true } },
};
const flags = { introSeen: true, briefingSeen: true, rounds_done: true, drop_started: true, drop_done: true };
for (const [key, target, add, scene] of steps) {
  Object.assign(flags, add);
  const landing = target.startsWith('anchor:') ? { anchor: target.slice(7) } : { anchor: null, checkpoint: target };
  const audioScenes = ['action_restore'];
  if (scene) audioScenes.push(scene.seq);
  if (key === 'r10_ambush') audioScenes.push('flood_alarm_restore');
  if (key === 'stinger_priya') audioScenes.push('stinger_priya');
  if (key === 'r16_finale') audioScenes.push('r16_restore');
  jumps[key] = {
    ...landing, flags: { ...flags }, audioScenes,
    ...(scene ? { scene } : {}),
    ...(key === 'r11' ? { entryScenes: (search: string) => new URLSearchParams(search).get('power') !== 'on' ? ['r11_power_bay'] : [] } : {}),
  };
}

export const stationJumps: SessionJumpTable = { jumps, clearFlags: [], takeItems: [], delayMs: 400, openingPlayed: false };
