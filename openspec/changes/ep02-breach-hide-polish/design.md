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
