# Design

## Context

The causes below were traced on 2026-12-05 after the second playtest.

- **Keeper wall.**
  - `W5c.json:34` places `invisible_wall` at (92, 0, 50.75), `shownWhen: wing_guards_east`, `hiddenWhen: wing_hid`.
  - `wing_breach_alarm` (`wing_breach.json`) opens `D_W5c_keeper` (steps 14 and 51) before the guard runs, and sets
    `wing_guards_east` only after he has passed (17 and 54).
  - It clears the flag again before Kerrigan runs (49).
  - So the doorway is open and unblocked for the whole of each run. The kit wall (`src/world/kit/slice.ts:2236`) blocks
    NPCs too, which is why it was deferred.
- **Lab door.**
  - `D_W2_W3` and `D_W2_W4` (`doors.json`) have no `unlockBy`, so `Level` defaults them to `'player'`
    (`src/world/level.ts:2510`, `:2525`, `:3098`).
  - `wing_breach_hide` step 1 sets the lab door `locked`, and the player is then offered "Unlock door".
  - Once out, Josh watched steps 54–72 (Specimen Vault door pried, lobby door opened, `wing_trails`) from the spine.
- **The hide today is sound only.**
  - The Stalker's snarls play at `wing_w5a_door` and `wing_lab_door` (steps 12–14).
  - `cartRattle`/`propCartCrash`/`propThud` are played at anchors (38–42), and the carts change only by
    `swapUnseen` flag props.
  - The W2 spine lights all cast shadows, including `spine_l_lab_door`, slot 7.
  - The W5a pacer `vault_a_stalker` (a loaded Stalker model) is hidden at `wing_hid`, the first step of the hide.
  - There is no sequence action to move a prop. `physical-interaction` has kill impacts that throw loose objects and
    authored resting poses for skips.
- **Office kill (step 26).** A single `parallel` starts `wingOfficeThrash`, `stalkerCatchRoar` and both screams
  together, all through the wall. The thrash is one 8 s crossfade of two generations, and it drowns in the screams and
  the roar.
- **Freight Stalker.**
  - `freightStorage.ts:475-476` plays `stalkerClawScrape` from a `StalkerScrapePicker` on steps.
  - Every Stalker cue is `occlude: false`, and the echo copies in `freightCue.ts:97-98` are too.
  - Since `ep02-freight-followups` the hunter is no longer made dormant on escape, so its steps (ref 4.5 m, gains 3–4)
    carry unoccluded into `W6`/`W7`.

## Goals / Non-Goals

**Goals:** the behaviours in the spec deltas, built as small generic mechanisms where the engine lacks one: a
player-only collider, a prop-throw step, a shadow-only creature, and a scene-locked door test.

**Non-Goals:**
- The random pauses: tutorial cards opening late and pointer-lock loss. They are deferred to their own change.
- Any fail state while hiding. The shadow beat is scripted and never kills.
- Changing Jay's act beyond keeping the two doors open there.

## Decisions

### D1. Player-only invisible wall

- `invisible_wall` gains `params.playerOnly: true`. Its collider is put in a collision group (or tagged) that only the
  player controller tests against. NPC movement, `npcMoveTo` and the nav planner ignore it.
- Wherever the collision world has no groups, the fallback is an `isPlayerOnly` flag checked by the NPC/creature
  movement query. The implementer picks whichever `src/world/collision.ts` supports more cleanly, and documents it in
  `docs/physics.md` if a physics body is involved.
- `W5c.json`'s wall becomes `playerOnly` and is shown by a new flag `wing_keeper_open`. `wing_breach_alarm` sets it in
  the same step that opens `D_W5c_keeper` and clears it when the door locks, for both guards.
- `wing_guards_east` keeps its other uses.
- Alternative: keep the guard-blocking wall and time it around the guards. Rejected: there is always a window.

### D2. Doors a scene locks declare who unlocks them

- `D_W2_W3` and `D_W2_W4` get `unlockBy: "script"`. Every scene that should open them does so explicitly:
  - the end of `wing_breach_hide` sets the lab door `closed`, as today;
  - Jay's `wing_jay_state` opens the offices;
  - check also the offices scenes that used to rely on the player unlocking.
- A content test walks every sequence `doorState … locked` (all episodes) and fails on a door with no `unlockBy`. Doors
  the player is meant to unlock get `"unlockBy": "player"` written out. Episode 1 violators are fixed the same way, by
  declaring the behaviour they have today.

### D3. The Stalker's shadow at the lab door

> **Removed after playtest (2026-12-05).** The shadow read badly where it fell on the floor, so the walk, the
> shadow-only renderer, the Low-tier cast disc, the `pacerWalk` step and the W2 shadow anchors were taken out. The
> door's glass rattle and the snuffle stay: the Stalker at the door is heard, not seen. The notes below record what
> was built.

- A shadow caster is the W5a pacer's Stalker model, reused so no second model is loaded, or the freight Stalker's GLB
  if the pacer can't be borrowed.
  - It is drawn with `colorWrite: false` and `depthWrite: false`, and `castShadow: true`, so it puts only a shadow in
    the shadow maps.
  - It is animated on its walk clip along a new W2 anchor path `stalker_shadow` (W5a door → past the lab door → toward
    the duct end).
- The light that must throw the shadow onto the floor in front of the glass is `spine_l_lab_door` (shadow on).
  [Proposed] The path runs between that light and the floor about 1.5–3 m outside the door, so the shadow stretches
  across the doorway.
- Beat, replacing today's snarl at `wing_lab_door`:
  1. The shadow walks in (about 2 s).
  2. It stops at the door for about 2.5 s.
  3. The glass door rattles: a new door event `door:rattle` gives a small leaf shake and plays `doorRattle` or an
     existing metal rattle, through the glass.
  4. A low snuffle plays through the wall (`stalkerSniff`, or `stalkerLowGrowl` at low gain).
  5. It walks on, and the duct bangs follow.
- Because only the shadow is drawn, the "never seen" rule holds by construction. A test asserts the caster has no
  colour output.
- If the spine's red `dying` pattern makes the shadow unreadable, the lab-door light holds `steady` red for the beat.
  [Proposed]
- As built (group 3):
  - The creature is the W5a pacer's Stalker, walked by a new `pacerWalk` step (`pacer:walk`, src/app/pacers.ts) along
    three W2 anchors, `stalker_shadow_in` → `stalker_shadow_door` (stops) → `stalker_shadow_out`, then hidden and put
    back on its own lap. `ShadowOnlySwap` (src/render/fx/shadowOnly.ts) draws it.
  - The light over the door is `spine_l_desk` (84, 4.2, 76); no light named `spine_l_lab_door` exists. In `dying`
    it leaves the shadow pool, so the step before the walk holds it `steady` red, and the duct bangs set it back to
    `dying`. The fallback above is taken.
  - Three draws the shadow maps inside the frame's first render (the AO scene). `AoSplit` took every mesh that writes
    no depth out of that render, so a shadow-only mesh cast nothing. Meshes marked `userData.shadowOnly` now stay in
    it and are kept out of the later passes (render/post.ts).
  - Low has no shadow lights or atlas (render/tiers.ts), so no shadow map draws it there. The walk names the lamp it
    passes under (`castFrom`), and its contact disc is cast from that lamp: stretched away from it as long as a 1.7 m
    body's shadow and darkened to 0.95 (`ContactSample.cast`, render/contactShadows.ts). Where a shadow light covers
    the spot (High, Medium), the real shadow shows the body and the disc keeps only its soft contact edge.
  - Checked from inside the lab (scratchpad screenshots): at High a Stalker-shaped shadow sits on the floor in front of
    the glass, and toggling the caster's `castShadow` shows it is all of the change. No body or smudge is visible. At
    Low the shadow is the cast disc, an elongated dark shape that moves and stops at the door.

### D4. A prop-throw step

- New action `propThrow { id, from: [x,z] | anchor, strength, tumble?: "tip"|"roll", rest: {pos, rot} }` on props that
  have an `id`.
  - With physics on, it makes the prop a dynamic body (as kill impacts do with loose objects, `physical-interaction`)
    and applies an impulse away from `from`. When the body sleeps, its pose is recorded in the flag state for loads.
  - With physics off, it tweens a scripted tumble to `rest`.
  - On skip or load, it snaps to `rest` (physics on: the recorded pose, or `rest` as a fallback) with no sound.
- It refuses while the prop's bounds overlap the player.
- Spine carts gain ids. Candidates, checked from the lab door in the browser:
  - [Proposed] the transfer cart (82.95, 74.55), right across from the lab door;
  - and two commercial carts at z ≈ 63–65.
- Today's flag-swapped tipped transfer cart is replaced by the thrown one, keeping its tipped rest pose for Jay and
  loads.
- The juggernaut beat in `wing_breach_hide` (steps 54–72) gains, in order:
  1. its roar placed up the spine;
  2. a cart thrown south past the lab door;
  3. a second cart tipped further up;
  4. the existing `propCartCrash`/`cartRattle` sounds moved onto the throws.

### D5. A louder, layered office kill

- Generate 4–6 new ElevenLabs one-shots per `docs/audio-assets.md`:
  - a steel desk flipped and dragged;
  - CRT/LCD monitors bursting;
  - a metal shelving rack toppling with spilled hardware;
  - a window or glass partition shattering;
  - chairs hurled into a wall;
  - a heavy body slammed into a desk.
- Each is placed at a different W4 anchor (desks, racks, archive shelf, window) and marked `through: "wall"`.
- Kill order in `wing_breach_hide`:
  1. `wing_petrakis_vent`.
  2. Vent burst.
  3. `stalkerCatchRoar`.
  4. The destruction layers, overlapping and escalating over 6–8 s (gains rising, the existing `wingOfficeThrash` bed
     under them).
  5. `wing_hartley_scream` and `wing_petrakis_scream` together near the end.
  6. A crunch (`stalkerBodyCrunch`) and `wing_petrakis_cut`.
  7. Silence.
- Loudness: the through-wall muffle stays the same, and gains are raised until the destruction is clearly heard at the
  lab's far end, checked by level measurement against the voices. [Proposed] Aim for the destruction peaking about 3 dB
  over the screams before the muffle.
- As built (group 4): six one-shots (`wingKill*`, src/audio/sounds/wing.ts), generated mono with a bass shelf and
  compressed, so their level holds through the 900 Hz through-wall low-pass. They sit at five W4 anchors
  (`w4_kill_desk`, `_chairs`, `_monitors`, `_glass`, `_shelf`) and `w4_desks`.
- Measured with a script, as the game plays it: the sfx panner's inverse distance (ref 1.2, rolloff 1.2), the
  through-wall ×0.55 and 900 Hz low-pass, and the line gain 1.6 for voices. The ear stands at the lab's far end
  (96, 1.62, 81.5). Levels are RMS over each file's loud part, in dBFS:

  | Cue | Gain | Distance | At the ear |
  |---|---|---|---|
  | `stalkerCatchRoar` | (as before) | 11.1 m | -32.8 |
  | `wingOfficeThrash` (bed) | 1.6 | 11.1 m | -34.4 |
  | `wingKillDeskFlip` | 5.3 | 11.2 m | -27.9 |
  | `wingKillChairHurl` | 9.2 | 9.4 m | -26.0 |
  | `wingKillMonitorBurst` | 10 | 9.7 m | -37.8 (a thin crackle over the others) |
  | `wingKillGlassShatter` | 14.7 | 10.9 m | -24.0 |
  | `wingKillBodySlam` | 7.4 | 11.1 m | -22.5 |
  | `wingKillShelfTopple` | 20 (the cap) | 9.2 m | -23.3 |
  | `wing_hartley_scream` | line | 11.1 m | -33.0 |
  | `wing_petrakis_scream` | line | 11.1 m | -24.6 |
  | `wing_petrakis_cut` | line | 11.1 m | -24.5 |
  | `stalkerBodyCrunch` | 20 (the cap) | 11.1 m | -53.6 |

  - The destruction rises from -27.9 to -22.5 dB. That is about 2 dB over Petrakis's scream and 10 dB over Hartley's,
    short of the 3 dB aim. The shelf topple is at the action's gain cap.
  - The gains don't rise in step, because the files differ in density, so the test checks the last layer is far over
    the first rather than that every gain rises.
  - The crunch file is quiet and stays far under the voices even at the cap. It reads as a dull thud after the screams;
    a louder crunch would need a new file.

### D6. Freight Stalker: no scrape, walls and distance, rest after the gate

- Remove `stalkerClawScrape`:
  - the picker and its constants in `stalkerAudio.ts`;
  - the sound and its files;
  - its `CREDITS.md` row;
  - its loudness-manifest entry and test exception.
- Stalker cues use world occlusion (`occlude: true`) whenever the player is outside `freight_hall`. The echo copies are
  dropped when the player is outside the hall.
  - [Proposed] Also cap their audible range: `maxDistance` about 30 m, or the rolloff raised once the player is beyond
    the connectors.
- After the gate slam, the hunter turns back into the hall. Once the seen test says it is unseen, it goes dormant
  (`setDormant(true)`, `stalker_pose` inactive, loops stopped) for the rest of Josh's act.
  - A restore at or after `cp_wing_service` starts it dormant.
  - The corridor hunt before the escape is unchanged.
- As built (group 5):
  - `freightCuePlays` (freight/freightCue.ts) gives a Stalker cue `occlude: true` and no echo copies whenever the
    listener is outside the hall's floor plan. The existing `stalkerReach` fade is the range cap: full out to 8 m
    beyond the hall, silent by 16 m. No separate `maxDistance` was needed.
  - From the exit vestibule the slam is heard through the grille, whose blocker counts as glass (×0.75, 2.5 kHz), so it
    is still clear.
  - `FreightHunter.restOnceUnseen()` is ordered as the grille closes. Once the charge or knock is over and the seen test
    says its place is unseen, the hunter goes dormant. A reset or a wake cancels the order.
  - The `escaped` restore, which only loads after the escape reach (`freight_escaped`, so `cp_wing_service` and later),
    sets it dormant and its pose inactive.
  - Browser check (`freight_cover`, exit trigger, camera in the vestibule, then in `W7`): one slam; while watched it
    prowls on, breathing; with the camera in `W7`, no Stalker sound plays over the next 15 s and its loops stop.

## Playtest follow-ups (group 7)

- The alarm no longer locks Josh's movement from Pruitt's scream to Kerrigan's order. The player-only keeper wall (D1)
  already keeps him from following the guards. The look toward Kerrigan stays as a short turn.
- The shadow walk is removed (see D3).
- `wing_josh_radio_neil` moves from the `radio` channel to `local`: Josh is the player, so his voice is heard clearly
  and only Neil's lines are filtered. A test keeps every Josh line off the radio channel.

## Verification (group 6)

Run headless on the production build (`npm run playtest:serve`), with screenshots and logs in the session scratchpad:

- Keeper wall: Josh was put behind Pruitt in `W5c` and held W toward the hatch. Pruitt walked on into `W10` (z 47.7) and
  the flag cleared behind him. Josh slid along the wall and never got past z 50.6.
- Lab door: during the hide the prompt reads "[E] Check locked door". E only sends `door:denied` for `D_W2_W3`.
- Carts: seen from the lab glass with physics on and off, they are thrown and tumble, then rest. A `josh_trails` load
  shows them at rest and plays no cart sound.
- Josh's act chained from `josh_vaults`: the desk stop, the alarm, into the lab, the hide, `cp_wing_trails`, the lobby
  fire, `cp_wing_fire`, with no errors.
- Freight to `W7`: the freight puzzles were jumped (`freight_cover`) and the fire's flag set, then the exit, the
  service corridor (`cp_wing_service`) and Heins's call in `W7`. No Stalker sound played from the service corridor on.

## Risks / Trade-offs

- [Shadow-only rendering may still write to the depth pre-pass or SSAO and leave a dark smudge] → Exclude the caster
  from every pass but the shadow map (a layer used only by the shadow camera). Check in the browser at High and Low
  quality.
- [Point-light cube shadows are expensive] → `spine_l_lab_door` already casts. No new shadow-casting light is added.
- [A physics cart could roll into the lab door or block the aisle] → Clamp the strength. The rest pose is checked
  against the spec's "routes clear" by the existing aftermath test.
- [Occluding Stalker sounds could make it too quiet inside the hall] → Occlusion applies only while the player is
  outside `freight_hall`.
- [Another session's uncommitted W2/W5b edits] → Edit on top of them, and stage only this change's hunks (memory:
  shared git index).
