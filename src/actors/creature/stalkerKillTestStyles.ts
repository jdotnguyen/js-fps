/**
 * Test-only Stalker `mauled` styles and the marks they play on (stalker-motion-and-kills): the unit tests
 * (`stalkerAttacker.test.ts`) and the creature rig sandbox's kill preview play these. Shared test data, not an episode's kills.
 */

export type Spot = { x: number; y: number; z: number };

/**
 * The victim stands at the origin facing -Z; the Stalker starts 5 m behind her facing her. It takes hold from `reach`,
 * drags her toward +Z to `hole` (back-pedalling, facing her), and a glass breaks at `glassFall`, off to her left.
 */
export const STALKER_KILL_MARKS: Record<string, Spot> = {
  sci: { x: 0, y: 0, z: 0 },
  reach: { x: 0.3, y: 0, z: 1.2 },
  hole: { x: 0.3, y: 0, z: 6.2 },
  glassFall: { x: -3.5, y: 1.0, z: -1.5 },
  // stalkerFullTest: she crawls away (toward -Z) to crawlEnd while it charges to lungeFrom, then it drags her 5 m to drop.
  crawlEnd: { x: 0, y: 0, z: -1.4 },
  lungeFrom: { x: 0, y: 0, z: 0.55 },
  drop: { x: 0.3, y: 0, z: 5.2 },
};

/** Test-only Stalker styles (shared test data: not an episode's kills). */
export const STALKER_PIN_STYLE = {
  kind: 'mauled',
  attackerRig: 'stalker',
  noticed: { kind: 'orient', at: 2.5, hold: 0.8, target: 'glassFall' },
  beats: [
    {
      id: 'freeze', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 6, max: 7,
      events: [{ t: 0, do: 'attackerPose', pose: 'standing_prowl' }, { t: 0, do: 'haulTo', mark: 'reach', faceMark: 'sci', speed: 1.0 }],
    },
    {
      id: 'strike', startWhen: 'inReach', reach: 1.4, poses: ['kill_grabbed'], convulse: 0.3, until: 'time', s: 1.2, max: 1.5,
      events: [{ t: 0, do: 'attackerPerf', perf: 'strike' }, { t: 0.4, do: 'attackerPose', pose: 'pin_hold', blend: 0.3 }],
    },
    {
      id: 'pin', poses: ['corpseSupine'], convulse: 0.5, until: 'time', s: 3, max: 3.5,
      events: [
        { t: 0, do: 'grip', hand: 'R', joint: 'chest', lift: 0.1 },
        { t: 0.8, do: 'gore', kind: 'burst', joint: 'chest', count: 60 },
        { t: 1.2, do: 'gore', kind: 'pool', joint: 'chest', size: 0.6 },
      ],
    },
    { id: 'still', poses: ['corpseSupine'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0, do: 'grip', release: true }, { t: 0, do: 'die', pose: 'corpseSupine', blend: 0.5 }] },
  ],
};

export const STALKER_DRAG_STYLE = {
  kind: 'mauled',
  attackerRig: 'stalker',
  beats: [
    {
      id: 'freeze', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 4, max: 5,
      events: [{ t: 0, do: 'attackerPose', pose: 'standing_prowl' }, { t: 0, do: 'haulTo', mark: 'reach', faceMark: 'sci', speed: 1.0 }],
    },
    {
      id: 'grab', startWhen: 'inReach', reach: 1.4, poses: ['kill_dragged'], convulse: 0.3, until: 'time', s: 1.5, max: 2,
      events: [{ t: 0, do: 'attackerPose', pose: 'grab_low_r', blend: 0.25 }, { t: 0.2, do: 'grip', hand: 'R', joint: 'foot_R' }],
    },
    {
      id: 'drag', poses: ['kill_dragged'], convulse: 0.1, until: 'time', s: 6, max: 6.5,
      events: [{ t: 0, do: 'attackerPose', pose: 'drag_backpedal', blend: 0.3 }, { t: 0, do: 'drag', mark: 'hole', speed: 1.0 }],
    },
    {
      // Dragged face down, pinned face down: she is not flipped over under it.
      id: 'pin', poses: ['corpseProne'], convulse: 0.4, until: 'time', s: 2, max: 2.5,
      events: [{ t: 0, do: 'attackerPose', pose: 'pin_hold', blend: 0.3 }, { t: 0, do: 'grip', hand: 'R', joint: 'chest', lift: 0.1 }],
    },
    { id: 'still', poses: ['corpseProne'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0, do: 'grip', release: true }, { t: 0, do: 'die', pose: 'corpseProne', blend: 0.5 }] },
  ],
};

/**
 * The whole Stalker kill end to end (stalker-motion-and-kills task 6.1), on `freight_sci_a`'s captured motion: she crawls
 * away on hands and knees (`freight_sci_a_crawl`) as it charges in, arriving as she tires; it lunges onto her ankle (the claw
 * comes to her: she is not drawn in), drags her 5 m face down (`kill_dragged` with the arm-clawing layer, D11) held at arm's
 * length in front of it, then pounces onto her back and pins her there.
 */
export const STALKER_FULL_STYLE = {
  kind: 'mauled',
  attackerRig: 'stalker',
  beats: [
    {
      id: 'crawl', poses: ['crawl'], clip: 'freight_sci_a_crawl', blend: 0.3, convulse: 0, until: 'time', s: 3.2, max: 3.5,
      route: [{ mark: 'crawlEnd', t: 3.2 }],
      events: [
        { t: 0, do: 'attackerPose', pose: 'standing_prowl' },
        { t: 1.5, do: 'attackerPose', pose: 'charge_run', blend: 0.3 },
        { t: 1.5, do: 'haulTo', mark: 'lungeFrom', faceMark: 'crawlEnd', speed: 4.5 },
      ],
    },
    {
      id: 'lunge', startWhen: 'inReach', reach: 2, poses: ['crawl'], blend: 0.15, convulse: 0.4, until: 'time', s: 0.85, max: 1.2,
      events: [
        { t: 0, do: 'attackerPose', pose: 'lunge_reach', blend: 0.1, charge: 1 },
        { t: 0.06, do: 'grip', hand: 'R', joint: 'foot_R' },
        { t: 0.42, do: 'attackerPose', pose: 'grab_low_r', blend: 0.2, charge: 0 },
      ],
    },
    {
      id: 'drag', poses: ['kill_dragged'], blend: 0.3, convulse: 0.15, until: 'time', s: 5.5, max: 6,
      layer: {
        poses: ['freight_sci_a_claw_0', 'freight_sci_a_claw_3', 'freight_sci_a_claw_1', 'freight_sci_a_claw_2'],
        period: 0.32,
        blend: 0.12,
        joints: ['shoulder_L', 'upperArm_L', 'foreArm_L', 'hand_L', 'shoulder_R', 'upperArm_R', 'foreArm_R', 'hand_R'],
      },
      events: [
        { t: 0, do: 'attackerPose', pose: 'drag_backpedal', blend: 0.3 },
        { t: 0, do: 'drag', mark: 'drop', speed: 1.1 },
      ],
    },
    {
      id: 'pin', poses: ['corpseProne'], convulse: 0.4, until: 'time', s: 2.5, max: 3,
      events: [
        { t: 0, do: 'attackerPose', pose: 'pin_hold', blend: 0.3 },
        { t: 0, do: 'grip', hand: 'R', joint: 'chest', lift: 0.1 },
        { t: 0.6, do: 'gore', kind: 'burst', joint: 'chest', count: 60 },
      ],
    },
    { id: 'still', poses: ['corpseProne'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0, do: 'grip', release: true }, { t: 0, do: 'die', pose: 'corpseProne', blend: 0.5 }] },
  ],
};

/** The kill step for a style: the victim `sci`, the attacker `stalker`, every mark as an anchor of the same name. */
export const stalkerKillStep = (kind: string, npc = 'sci') => ({
  npc,
  kind,
  attacker: 'stalker',
  marks: Object.fromEntries(Object.keys(STALKER_KILL_MARKS).map((k) => [k, `anchor:${k}`])),
});

/** The styles the creature rig sandbox's kill preview offers beside the Stalker kills in `kills.json`. */
export const STALKER_PREVIEW_STYLES = { stalkerPinTest: STALKER_PIN_STYLE, stalkerDragTest: STALKER_DRAG_STYLE, stalkerFullTest: STALKER_FULL_STYLE };
