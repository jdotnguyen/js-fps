# Design

## Context

See proposal.md for the motivation. These facts were measured or read from the code during exploration (2026-12-04):

- **Freight hall frame.** 4 m cells 10–17 × 14–19 put the west wall's inner face at world x 38.25. The Mezzanine
  (`freight_booth`, placed at [42, 0, 64.8], rot 180) maps local x to world `42 − x` and local z to `64.8 − z`. Its
  deck spans world x 38.26–42.48, z 61.64–68.62, underside 1.94 m (the catwalk to x 44.1, underside 2.0 m). The north
  stair (local x 0.55–2.35, rails to 2.47) is world x 39.53–41.57 including rails, z 68.62–72.02. That leaves a
  **1.28 m** gap to the wall.
- **Stalker body.** `STALKER_BODY_CFG.radius` is 0.72 (a 1.44 m body) and the waypoint nudge uses 0.88. `approach()`,
  `knockPath()` and `searchAround()` all call the nav with `radius = 0.42`, so routes go through gaps the body cannot
  fit. The model stands 2.35 m (`creature.json` `height`); the motor capsule is 1.85 m, so the deck at 1.94 m never
  stops it, and the upright model passes through the deck.
- **Cart.** The `freight_cart` at (47.2, 64.8) has a 2.08 × 1.08 m collider spanning x 46.16–48.24. The
  `freight_patrol` anchor (46.5, 64.8) is inside it.
- **Knockdown #2.** `rack_b` (46.8, 68.8; world x 43.3–50.3, z 68.0–69.6) hinges on its north rail. `RACK_B_KNOCK`
  approaches from the south (46.8, 66.3), but the Stalker starts the knock from the north lane after lunging at the
  lamp crash (41.87, 71), which is 0.3 m from the stair rail. The short route south passes a 0.82 m gap between the
  rack's west end and the Mezzanine columns.
- **Motion.** Turn rates are prowl 6, charge 8 and bound 10 rad/s (`hybridGait.ts` gait specs). `frantic_sweep` takes
  0.83 s from wind-up to the end of the left swing, with arcs blended in 0.13–0.16 s and tremble 1.6–3.5.
- **Sound levels** (ffmpeg `volumedetect`, average / peak): roar −6.1 / −0.3 dB, hand slam −5.8 / −1.2, prowl step
  −13.3 / −2.9, run step −15.2 / −1.6, chitter −15.0 / −2.0, arm swing −18.5 / −5.5. Positional sounds default to
  `refDistance` 1.2 m and `rolloffFactor` 1.2 (inverse model), so a step 10 m away is about 20 dB down before its
  gain. The master limiter (−8 dB threshold, ratio 12) squashes short peaks over the music and beds.
- **Physics helpers.** `PlayerPusher` (`src/physics/interaction.ts`) is a kinematic capsule that follows a pair of feet
  each fixed step. `PhysicsProps.knock(from, travel, reach, strength, done)` throws loose props sideways off a moving
  body, once each per `done` set. Rack cargo is latched (`pb.latchedProp`) and released by the `freight:rack_knock`
  event with per-item impulses.

## Goals / Non-Goals

**Goals:**
- Every route the Stalker plans fits its body, and every space it can enter (behind the stair, under the deck) fits it.
- Its hunt movement reads as a 2.35 m creature; its sounds are heard.
- One mechanism for each new behaviour (headroom, pushing, flail), not freight-only hacks, because the Stalker appears
  in other places.

**Non-Goals:**
- Ragdolls or a physics-driven rack fall: the rack keeps its scripted hinge, so the fall is the same every run,
  restores cleanly from a checkpoint and has a known fallen collider for the nav.
- Retiming kill choreography (`strike`, `pin`, `drag`, `haul`), which is synced to victims.
- Changing `stalkerCatchRoar`, the idle bed, the purr or the distraction roar.

## Decisions

### D1. Narrow the stair, not move it
The stair narrows to 1.2 m by moving its wall-side edge (local `STAIR_X1` 2.35 → 1.75), and the hall-side edge stays.
The gap to the wall becomes 1.88 m. Moving the stair or the cabin toward the hall would squeeze the 1.7 m lane between
the stair and the racks' west ends, which both Josh and the Stalker use. Growing the hall by a cell column would ripple
into walls, dressing and neighbouring rooms. The rails, stringers, posts and their colliders move with `STAIR_X1`.
The stair lamp (`STAIR_LAMP_AT`, piece `stair_n` at x 42.05) hangs over the stair's hall-side edge and stays.

### D2. Plan routes with the body's radius
`approach()`, `knockPath()` and the search `canReach` use `STALKER_BODY_CFG.radius` (0.72) for nav queries in place
of `radius = 0.42`. The waypoint nudge stays at 0.88. If the nav graph has no edge wide enough for a route the level
needs (the stair-to-rack lane is 1.7 m, so it should), the fix is in the level, not a smaller radius. A
`freightHunter` test asserts that no planned path segment comes closer than 0.72 m to a collider.
- *Alternative:* keep 0.42 and rely on the per-frame push-out. Rejected: the push-out is what makes it stall and
  clip; it can only stop it, not route it.

### D3. Headroom crouch in the gait, from a collider probe
`HybridGait` gets an optional `headroom(x, z) → number` (metres of clear height above the floor at a point, or
Infinity). The hunter supplies it from the `ColliderQuery`: the lowest underside of any solid whose footprint covers
the point and whose bottom is above the floor. The gait samples it slightly ahead of the root along its heading. When
headroom is below the standing head height plus a margin, it blends a crouch: the root lowers and pitches, the
`crouched_coil` torso pose layers in, and speed is capped at prowl speed. The upright-charge minimum (85%) applies
only while headroom allows. Scripted moves skip the probe.
- *Alternative:* authored low-ceiling zones in room data. Rejected: it duplicates geometry that already exists as
  colliders, and must be kept in step by hand when the deck changes (it is about to).

### D4. Heavy turns and slower hunt sequences
The gait spec turn rates become prowl 2.2, charge 3.5 and bound 4.5 rad/s. With slower turns the charge needs wider
corner arcs, so the gait's corner look-ahead grows with speed ÷ turn rate. Otherwise it overshoots corners into racks,
which the push-out would catch as false "impacts". `frantic_sweep`, `freeze_coil` and `shoulder_charge` blends and
holds scale by about 1.6, and their tremble halves. `snap` is unchanged. The hunter's `orient` timers (0.38–0.7 s)
grow to cover the slower coil before it departs.

### D5. The flail is a sweep aimed at a point, and Knockdown #2 uses it
A new gait move `flail(point)` turns the body toward the point, plays a new `rage_flail` sequence (wind-up, right
claw, left claw, right claw, each arc at least 0.25 s), and reports a `blow` (kind `flail`) when the first claw reaches
the point, plus an `armSwing` cue and the claw's world position on each swing. `FreightHunter.knock()` takes
`style: 'charge' | 'flail'`. A flail knock runs to its approach point as before, then flails instead of
shoulder-charging. `RACK_B_KNOCK` becomes a flail from the north lane (approach about (45.4, 70.8), face on the rack's
north face at z 69.6). The stair lamp's crash point moves east to about x 42.6, clear of the rail, and
`STAIR_LUNGE_FROM` keeps its 2.5 m lunge.

### D6. The rack's hinge side is a param
`freight_rack` gets `fall: 'north' | 'south'` (default `north`, so `rack_a` is unchanged). For `south` the pivot sits
on the south rail, the rotation sign flips, the fallen collider mirrors to the south, and the cargo spill impulses
mirror. A rack falling south into the 6.2 m centre aisle lies flatter than one tipping onto a neighbour, so its fallen
angle and collider are set for the floor (about 4.8 m of reach), and the cart moves out of that footprint (D8).

### D7. The creature pusher reuses `PlayerPusher`
`PlayerPusher` is generalised (renamed `BodyPusher`, with `PlayerPusher` kept as an alias) to take a radius and
height. The freight scene owns one for the Stalker (radius 0.72, height 1.85) when physical interaction is on, and
updates it each fixed step from the Stalker's root (crouch height included). A kinematic body pushes dynamic ones and
is never pushed back, which gives "never slowed" for free. A push sounds through the existing loose-object impact
sounds. Per flail swing the scene calls `PhysicsProps.knock(claw, swingDir, 1.1, strength, doneThisSwing)`. The rack's
own latched cargo is released at the blow by `freight:rack_knock` with south impulses, and the swing's knock then adds
the swing's direction to what is in reach.

### D8. Freight data moves
- `freight_cart` and `freight_throw_can_c` move off the centre aisle, out of `rack_b`'s fallen footprint (about z
  63.2–68), to the aisle's south side near the Mezzanine's south end. The exact spot is chosen in the browser, clear
  of the patrol route.
- `freight_patrol` moves to open floor in the centre aisle, at least 1 m from any collider.
- Tests that pin the cart or canister position (`freightThrows.test.ts`, `freightStorage.test.ts`) follow.

### D9. Sounds: new sets, the same names, louder in the mix
New ElevenLabs entries in `scripts/creatures-generate.ts`, generated by `npm run creatures:generate -- --id`:

| Sound name | Takes | Direction |
|---|---|---|
| `stalkerStepProwlConcrete` (regenerated) | 4 | a heavy fleshy foot taking real weight on concrete: deep thud, wet skin, short claw tick, no hoof clack; lighter than `juggernautStep` |
| `stalkerStepBoundConcrete` (regenerated) | 4 | the same at a run: harder slam, grit, more low end |
| `stalkerAlertShriek` (new) | 3 | a loud, piercing, ragged shriek of a big predator locking onto a sound, with a throaty low body under it |
| `stalkerArmSwing` (regenerated) | 3 | one beat of a huge dragon's wing: a deep whump of displaced air, a leathery membrane snap, no whistle or swish; highs cut after generating |

Keeping the step and swing names means every caller (`stalkerAudio.ts`, freight, the sandbox, session preloads)
changes with no code edits. The metal and grate steps stay as they are: no floor in the game uses them for a live
Stalker today. Targets are an average of about −8 dB for steps and swings and about −6 dB for the shriek, peak −1 dB.

Playback: every Stalker sound (freight wiring and `stalkerAudio` callers) uses `refDistance` 4.5 m. The alert shriek
plays on the hunter's `hear()` success (entering `orient`), gated by `ALERT_SHRIEK_GAP` 3 s in the hunter, before any
distraction roar. A throw plays the shriek, then the roar 0.35 s later.

A level test reads the generated files' loudness from a small committed JSON manifest written by the generate script
(average and peak per file). It asserts that steps, shriek and swings sit no more than 9 dB below
`stalkerDistractRoar`, so the mix cannot quietly sink again without the test noticing.

## Risks / Trade-offs

- [Slower turns make the hunt easier to escape] → The charge speed is unchanged. Playtest the Act 4 hunt; raise
  charge/bound turn rates toward 4/5 rad/s if it loses its threat.
- [Nav radius 0.72 cuts routes the hunt relied on] → The `freightHunter` tests already path to the rack approaches,
  the chute and the grille. Run them first after D2; widen a level gap rather than shrink the radius.
- [The headroom probe costs a collider query per frame] → One point query a frame, cached while the root moves less
  than 0.25 m.
- [A south fall lands on spilled `rack_a` cargo or blocks Josh's route] → `rack_a` spills into the south return lane,
  not the centre aisle. Josh leaves the stair along the north lane, so a south fall leaves his route open. The fallen
  collider is checked against the walk tests.
- [Kill sequences look fast beside the slower hunt] → Review both in the cast motion sandbox; retime kills in a
  follow-up if needed, never in step with this change.
- [ElevenLabs takes miss the brief (the swing still sounds thin)] → Listen to each take before committing; regenerate
  with `--force`, and add a low-pass in the script for the swing.

## Migration Plan

No save migration: checkpoints already reset both racks, spills and the Stalker. A save taken after Knockdown #2
restores `rack_b` fallen with `instant: true`, which now lies south. Rollback is a revert of the change.
