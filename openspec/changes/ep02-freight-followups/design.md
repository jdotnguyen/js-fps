# Design

## Context

See proposal.md for the playtest findings. The relevant code as it stands (verified 2026-12-05):

- **Blackout.**
  - `endCutscene1()` (`src/world/setpieces/freightStorage.ts` ~706–726) calls `stationPower(false, false)` and plays `powerDown` at `HOIST_SOUND_AT` (52.5, 5.6, 65.5), with gain 2.6 and `echo: true`.
  - Freight cues go through the cue player in `src/app/session.ts` (~1455–1480). It plays each cue at `cue.at` with the engine's positional defaults: inverse model, refDistance 1.2, rolloff 1.2. Only `stalker*` sounds get `STALKER_REF_DISTANCE` 4.5.
  - From the grille, about 13 m away, the blackout plays at roughly −14 dB.
- **Echoes.**
  - The same cue player places echo copies at `x < 14 ? 27.5 : 0.5` and `z < 11 ? 20.5 : 0.5`. These are walls in the hall's old authored space.
  - In `research_wing` the hall spans x 38–70, z 54–78, so every echo copy lands 40–70 m away.
- **Stalker loudness.**
  - `src/audio/stalkerAudio.test.ts` holds prowl/bound concrete steps, the alert shriek and the arm swing within 9 dB of `stalkerDistractRoar`, using `src/audio/creatureLoudness.json` written by `scripts/creatures-generate.ts --loudness`.
  - `stalkerIdleBed` (gain 2.3, peak −0.2 dB, very spiky), `stalkerIdlePurr` and `stalkerHandSlamConcrete` are not checked.
  - The claw tick is mixed into the prowl/bound step prompts. The hand slam's first take is about 9 dB hotter than the others.
- **Escape.**
  - `onExitTrigger` (`freightStorage.ts` ~937–949) runs off trigger `freight_exit`, box x 68.5–72. It calls `hunter.setDormant(true)`, which sets `model.root.visible = false`, and stops the idle loops.
  - Walking into `freight_entry_hall` re-runs `freight_storage_enter`, which emits `freight:restore`. That reaches `applyStableState`, then `hunter.reset()`, which teleports the Stalker to home or the grille target.
- **Hunt area.**
  - Prowl alternates between home, patrol and grille, all inside the hall.
  - Outside the hall (`outsideHall`, `inExitVestibule`) the hunter updates with no player, so it cannot catch.
- **Wayfinding.**
  - `buildRoomAdjacency(model.doors)` (`src/game/guidance.ts:143`) builds the route graph from `doors.json` only.
  - The hall↔vestibule link is a layout `open` edge (`17,16,e` / `18,16,w`) plus the `freight_grille` prop. So the only way out of `freight_hall` in the graph is `D_freight_entry`.
- **Doors.**
  - `D_W2_freight` (spine↔corridor) is `closed` after the fire.
  - `D_freight_entry` (corridor↔hall) is `closed` and never locked.
- **Objectives.**
  - `obj_freight_exit_try` reads "reach the Dispatch Exit".
  - `obj_freight_power` covers both consoles.
  - `obj_freight_escape` targets `anchor:freight_exit` in the vestibule.

## Goals / Non-Goals

**Goals:**
- Fix the five playtest findings.
- Make the three underlying mistakes fail a test next time.

**Non-Goals:**
- Changing the freight cutscenes, the knockdowns or the catch.
- Letting the Stalker leave the hall and corridor, for example into the vestibule or the spine.
- Changing Episode 1's power sounds beyond declaring their scope.

## Decisions

### D1. Objectives per step [Proposed]

- New `obj_freight_gate`: "Freight Storage: open the freight gate", target `anchor:freight_grille_target`. It replaces `obj_freight_exit_try`, keeping that id's place in the sequence and the restore mapping.
- Then `obj_freight_power`: "Mezzanine Motor Control: restore power", target `anchor:freight_booth`.
- New `obj_freight_release`: "Mezzanine Motor Control: release the gate", targeting the release console (a new anchor at the `freight_release` use box). It is set when the hoist parks (`parkHoist`).
- Then `obj_freight_escape`: "escape through the gate", target retargeted to the grille opening.
- Checkpoint restores set the objective for the step they stand at.

Alternative: one objective with changing text. Rejected, because the objective list's tick marks give a sense of progress.

### D2. Open passages in the route graph

`buildRoomAdjacency` takes the layout's open edges as well as the doors. Each open edge shared by two rooms becomes a link whose marker point is the middle of the shared edge at eye height. Doors and passages are treated alike in the shortest-route search.

The graph is built from the level model the map already has. The source is the same layout `open` edges that `shell.ts` uses to skip walls, so no new data is authored.

Alternative: author a fake door at the gate. Rejected, because it misreports the level to every other consumer.

### D3. Doors at the blackout [Proposed]

At the blackout, `D_W2_freight` goes `locked`. `D_freight_entry` goes `jammed` and is pried about 0.8 open, using the existing `doorPry` action. This happens in the blackout step of the freight sequence, and is set again by the freight restore for every state after `dark`. The pry width is chosen so the Stalker's 0.72 m body passes the frame (freight-storage "never takes a gap narrower than its body").

### D4. Station-wide sounds

As built: each area file lists its own `stationWide` ids and `sounds/index.ts` collects them as `STATION_WIDE_SOUNDS`. `AudioEngine.play` drops the position of one. `FreightSoundCue.at` is optional, and a station-wide cue has none. `src/audio/stationScope.test.ts` scans sequences, cinematics and set piece cue literals. It flagged `lockdownAlarm` with an `at` in `drop.json`, `wing_breach.json` and `wing_death.json`; those positions are removed (the engine ignored them anyway).

Sound definitions gain an optional `scope: 'station'`. `audio.play` drops `position` for a station-scoped sound and plays it centred on the `sfx` bus. A content test walks every sequence `sfx` step and every set-piece cue table it can reach statically (freight cue constants), and fails on any `at` or position given to a station-scoped id.

Scoped from the start:
- `powerDown`
- the new shutdown sound
- `freightBackupOn`
- `trainPowerDown`
- `lockdownAlarm`

Each stays playable on its own. The blackout plays the new shutdown sound together with `powerDown`, both station-wide.

Alternative: raise the gain on the positional cue. Rejected, because it fixes one spot and the next scene repeats the mistake.

### D5. The new shutdown sound [Proposed]

As built: `stationShutdownSlam` is generated (4 s, mean -21.6 dB, peak -4.3 dB, a little louder than `powerDown`) and played with `powerDown` at the blackout, both with no position and no echo copies. The take is the first generation, chosen by measurement, not by ear (the run was unattended).

The new sound is generated with ElevenLabs following `docs/audio-assets.md`, in area file `src/audio/sounds/power.ts`. Proposed id `stationShutdownSlam`, about 3–4 s.

Prompt idea: "massive industrial power failure: heavy breaker relay slam, deep transformer thunk, electrical whine winding down to nothing, large metal building". Recorded in `CREDITS.md`.

### D6. Echoes from the hall's bounds

As built: the set piece takes the room group's box (`Box3.setFromObject`) as the hall bounds and adds it to every cue as `hall`. `freightCuePlays` (`world/setpieces/freight/freightCue.ts`) returns the direct play and the two echo copies, 0.5 m inside the nearest walls; `session.ts` only plays them. A cue with no `hall` has no echo copies.

The set piece computes echo points from the hall room's world bounds (the cells of `freight_hall` in the level it is built in). It passes them to the cue player through the set piece's context instead of constants: the nearest X wall and the nearest Z wall to the cue, inset 0.5 m.

A test builds `research_wing` and asserts every echo copy of a sample cue grid falls inside `freight_hall`'s bounds.

### D7. Stalker sound rework [Proposed]

- **Regenerated sounds** (`scripts/creatures-generate.ts`):
  - `stalkerStepProwlConcrete` and `stalkerStepBoundConcrete` with prompts for deep bass, fleshy, heavy impacts with no claws or ticks.
  - `stalkerHandSlamConcrete` without a tick, and takes levelled within 3 dB.
- **New `stalkerClawScrape`** (3 takes): a slow claw drag on concrete. It plays on a touchdown with a chance of about 1 in 4 during prowl and 1 in 3 during bound, at most once per 1.2 s, at the stepping foot.
- **Gains:**
  - The step gain rises by about 3 dB.
  - `stalkerIdleBed` drops by about 6 dB, from 2.3 to about 1.15, and its takes are peak-limited to −3 dB in the generator.
- **Loudness test.** The test extends to every id with the `stalker` prefix, except `stalkerCatchRoar`, which the spec keeps unchanged and which is the loudest by design. Each is held within 9 dB of the roar with peak ≤ −0.5 dB. The idle bed is additionally held at least 6 dB under the steps.
- **As built (2026-12-05).**
  - The takes were picked by measurement, not by ear (the run was unattended). The steps came out about 1.5 dB louder than the old takes, since the 8 dB limiter reach caps a peaky step below its mean target. The step gain rose from 3.2/4.0 to 4.5/5.6 (+3 dB), kept as `STALKER_STEP_GAIN` in `stalkerAudio.ts`.
  - The idle bed take is compressed (`compress` in the generator), because its spikes kept the -3 dB ceiling from letting it reach a usable level. It lands at -29.9 dB mean with peak -3.7, so its gain is 2.0 (`STALKER_IDLE_BED_GAIN`), about 6.6 dB under the old bed as heard, instead of the 1.15 written above, which assumed the old take.
  - The loudness test cannot hold the quiet loops, the metal and grate sets and the cover impacts to the roar: they are levelled where they play. The test names each exception with its reason and fails on a new `stalker*` id that is neither held nor named. The idle bed is held 6 dB under the steps at the gains they play at. `stalkerBodyCrunch`, `stalkerLowGrowl` and `stalkerCatchRoar` live in `freight.ts`, outside the loudness manifest, and are not measured.
  - The scrape picker is `StalkerScrapePicker` in `stalkerAudio.ts`; the set piece step handler asks it with the piece clock.
- **Metal and grate sets.** These are regenerated the same way only if the playtest shows them pattering. They are untouched by default.

### D8. The Stalker stays in the world; gate charge

As built (2026-12-05):
- `FreightHunter.chargeGate` reuses the knock's run and shoulder ram, in a state of its own (`gate_charge`, which ignores noises like a knock). The approach is `freight_grille_target`; the shoulder lands on the bars' hall face (x 66.8).
- A flank is a lane, a chain of anchors in `freight_hall` from its far end to its corner by the grille, which the racks hide from the vestibule. North: Lane 2 behind the east racks (`freight_gate_lane_n` 52.6, 71.1) to `freight_gate_flank_n` (63.6, 71.1). South: the lane between the east racks' south rows (`freight_gate_lane_s` 57.2, 58.9) to `freight_gate_flank_s` (63.6, 58.9); a blocker box shuts that lane's west mouth, so the south lane is joined from its east end. Unwatched, it tries joining each lane at each of its points, scores each route by how many of its points the player sees (short of the last 3.5 m), then the corner's light, then length, and takes the lowest. A lane leg is run straight when the body fits, since the navmesh is built once with Lane 2 still shut by the cage and routes round it by the centre aisle. Headless (the Stalker lured to the far west end, Josh backing into the vestibule) it runs east along the south-west lane hidden by the racks, crosses the centre aisle about 15 m out, takes Lane 2 and comes into view from the north at the grille. An entry further west, behind the north stair, was tried and dropped: it crawls under the Mezzanine deck in the catwalk spots' light, which is slower and no less seen. The charge may take 20 s.
- The slam is a new kit event `freight:grille_slam` (the shutter bows away from the hall and rattles for 0.75 s), `freightCageSmash` with `stalkerHitMetalRack` at the bars, the alert shriek and strong sparks. No new sound ids.
- After the slam it searches where it stands (the knock's 2.5 s), then prowls. The `escaped` restore puts it at the grille searching, then prowling; it is no longer dormant there. That restore also runs at the cut to Jay (`wing_death`), where the hall is shut off from him.

`onExitTrigger` no longer calls `setDormant(true)`. Instead it sets hunter state `gate_charge` with the grille as goal:

- **In view (D9):** the Stalker paths straight to the grille's hall face.
- **Not in view:** it takes the darker flank lane, whichever of the two hall-side lanes along the walls is less lit and not seen. It comes round to the grille from that side.

On arrival it plays a slam: a lunge pose into the bars, the grille shaking, `freightCageSmash`-class metal impact and the alert shriek. It then backs off and returns to `prowl`.

The idle loops keep running while it is active, and stop only when the player is out of hearing range (existing 50 m max distance). The encounter-complete flag is set as now.

### D9. Seen test, and no instant moves in view

As built (2026-12-05):
- `isSeenByPlayer(view, centre, radius)` lives in `src/world/playerView.ts`; `Level.playerView()` builds the view from the last frame's camera, every live light slot (`base × level`, its range) and the flashlight (`Level.setViewLight`, set by the session). Set pieces reach it as `SetPieceLevel.seen` and `lightAt`.
- No light sampling for stealth exists, so "lit" is an inverse-square falloff windowed to the light's range, at least `LIT_MIN` 0.04, without shadows (a lamp behind a rack still lights). A body within 3.5 m counts as seen in any light. A silhouette against a lit wall is not counted.
- The line of sight tests five points of the body against the collision world and passes see-through partitions (colliders with an `acoustic` marker). The grille's blocker is now marked `glass` for that reason, so sound through its bars also muffles only lightly.
- Restores are always placed at once: every `freight:restore` is a load or a checkpoint (under the load's cover), not only the first frame. `reset(open, live)` guards any other reset: it walks there, or waits until neither end is seen. A Stalker whose model loads, or wakes, where the player sees it stays hidden and still until that place is unseen.
- The stair lunge's staging, the one instant move outside a camera cutscene, now happens as the chain snaps, or at the first moment before the lamp lands that neither its place nor the lane is seen. If none comes, it has no lunge and runs at the crash's noise instead (no stinger).

New helper `isSeenByPlayer(point, radius)`. It is true when all three hold:
- the point is inside the camera frustum;
- a ray from the eye is not blocked by level collision;
- the point is lit, meaning within range and cone of a lit light (including the flashlight), or at least lit enough under the existing light sampling used by stealth/darkness, if one exists. Otherwise light ranges are used.

`hunter.reset()`, `teleport` and any `place()` outside a cutscene check the helper first. If the target is seen they defer the move and path there. Restores at load happen before the first rendered frame, so they are exempt.

### D10. Hunting the corridor

As built (2026-12-05): the level's nav already spans the corridor and passes the pried door (its collider is off past 0.6 open; the opening is 2 m, so the 1.44 m body clears it), so the hunter needed no new nav. `outsideHall` became `outsideHuntArea` (the hall or the corridor, x 70-82, z 70-74). `freight_storage_enter` is `once` and only sets up the arrival; every later state comes from `freight_storage_sync`, which runs on every load and jump.

- The hunter's nav grid gains `freight_entry_hall`'s cells, linked through `D_freight_entry`'s jammed opening.
- Hearing already ignores `outsideHall`.
- `outsideHall` is narrowed so the corridor counts as huntable. Catch is allowed there.
- `freight_storage_enter` gains `once: true`, plus a restore path that runs only on load, never on walking into the corridor.

Then re-entering the corridor no longer runs `applyStableState`, so the Stalker is no longer teleported home.

## Integration check (2026-12-05)

Headless, on a private playtest build (`?level=research_wing&debug&slot=scratch`):

- Objectives: arrival "open the freight gate"; after the blackout "restore power" with the gate step complete; on the open grille "Divert the Stalker and escape through the gate"; after the exit all four complete.
- The blackout plays `stationShutdownSlam` and `powerDown` at Josh, with no position.
- Gate charge, watched (Stalker lured 9 m in front of the grille): it runs straight at the bars and slams once 2.7 s after the exit. Unwatched (lured to the far west end): it runs east hidden by the south-west racks, crosses the lit centre aisle about 15 m out (seen for about a second), runs Lane 2 out of sight, and comes into view from the north at the grille; one slam (cage smash, rack hit, shriek). In both, it stayed shown throughout, with no pose step over 0.09 m per frame.
- Corridor: lured to the inner door and called by Josh's sprint at x 75, it comes through the jammed door and catches him in the corridor 8 s later. The only jump is the existing kill staging at the catch.
- Not checked by eye: the steps and the scrape (the cues fire as events; headless audio is not heard), and the marker after the Mezzanine beyond its tests (group 2) and the marker on the open grille.

## Risks / Trade-offs

- **The seen test misses the flashlight.** The Stalker could appear in the beam. → The test treats the flashlight cone as a light. A headless check walks Josh backward through the grille with the flashlight on.
- **Nav grid growth into the corridor breaks width planning.** → The corridor is 4 m wide. The width test in freight-storage ("never takes a gap narrower than its body") is extended to the jammed doorway.
- **Station scope changes Episode 1.** Episode 1 already plays `powerDown` without a position, so nothing audible changes there. The content test may flag a positional use in Episode 1, which is then fixed.
- **Regenerated steps change Episode 1.** The Stalker sounds are only used in freight (Episode 2) and the sandbox. No Episode 1 impact.

## Open Questions

- The exact ElevenLabs prompts and take choice for the shutdown and scrape are settled when generating, by listening.
