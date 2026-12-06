# Tasks

| Group | Model, effort |
|---|---|
| 1 (doors, keeper wall) | Sonnet, medium |
| 2 (prop throw) | Opus, high (physics) |
| 3 (shadow at the lab door) | Opus, high (rendering) |
| 4 (office kill audio) | Sonnet, high |
| 5 (freight Stalker) | Sonnet, high |
| 6 (integration) | Sonnet, medium |

Run only the test files touched (`npm test -- <file>`). Browser checks use your own `npm run playtest:serve` with
`?level=research_wing&debug&slot=scratch` and the `josh_*`/`wing_*`/`freight_*` jumps (`docs/PLAYTEST.md`). Another
session may hold uncommitted edits in `W2.json`, `W5b.json`, `wing_jay_pass.json` and `researchWing.test.ts`: edit on
top of them and commit only this change's hunks.

## 1. Scene-locked doors and the keeper wall (D1, D2)

- [x] 1.1 Give `D_W2_W3` and `D_W2_W4` `unlockBy: "script"`, and make every scene that should open them do so
  explicitly. Verify `npm test -- src/world/wingBreach.test.ts src/world/wingOffice.test.ts`.
- [x] 1.2 Add a content test: every door a sequence sets `locked` declares `unlockBy`. Fix violators by declaring their
  current behaviour. Verify the test fails before the fix and passes after.
- [x] 1.3 Add `playerOnly` to `invisible_wall` (D1), with a kit/collision test: an NPC path passes, the player is
  stopped.
- [x] 1.4 Make `W5c`'s wall `playerOnly`, shown by `wing_keeper_open`. Set and clear that flag with the keeper door in
  both guard runs. Extend `src/world/wingVaults.test.ts` or `wingBreach.test.ts`: the flag is set whenever
  `D_W5c_keeper` is open in Josh's act.
- [x] 1.5 Browser check (`josh_vaults`): chase each guard into `W5c`. Josh is stopped at the keeper doorway, and the
  guard passes. In the lab during the hide, [E] at the lab door offers no unlock.

## 2. Throwing carts (D4)

- [x] 2.1 Add the `propThrow` action (schema, physics-on impulse, physics-off tumble, skip/load snap, player-overlap
  refusal) per `docs/physics.md`. Add action tests for all three paths.
- [x] 2.2 Give the spine carts ids. Replace the flag-swapped tipped transfer cart with a thrown one, keeping its rest
  pose. Add the throws to the juggernaut beat in `wing_breach_hide`, with the roar up the spine and the crash sounds on
  the throws. Update the aftermath test (routes clear, rest poses after a load).
- [x] 2.3 Browser check from inside the lab (physics on and off): carts visibly thrown and rolling, then at rest. Load
  `cp_wing_trails`: carts at rest, no sound.

## 3. The shadow at the lab door (D3)

- [x] 3.1 Build a shadow-only creature (no colour, not in depth pre-pass or SSAO, casts shadows) that reuses the W5a
  pacer's Stalker model or the freight one. Add a test that it has no colour output.
- [x] 3.2 Add W2 anchors `stalker_shadow` and the beat in `wing_breach_hide`: walk in, stop at the lab door, `door:rattle`
  on `D_W2_W3`, a snuffle through the wall, walk on (D3). Add the `door:rattle` leaf shake to glass doors.
- [x] 3.3 Browser check from inside the lab at High and Low quality: the shadow is readable on the spine floor in front of
  the door, no body or smudge is visible, and the glass rattles. Screenshot sequence to the scratchpad.

## 4. The office kill (D5)

- [x] 4.1 Generate the new destruction one-shots (`docs/audio-assets.md`), add them to the right sound area, and add
  `CREDITS.md` rows. Verify `npm test -- src/audio/sounds.test.ts src/audio/soundAreas.test.ts`.
- [x] 4.2 Restructure the kill in `wing_breach_hide`: roar, 6–8 s of escalating overlapping destruction placed around
  W4, screams at the end, crunch, Petrakis cut off, silence, all `through: "wall"`. Update `wingBreach.test.ts` for the
  order (destruction before screams, screams last).
- [x] 4.3 Level check: the destruction measures louder than the voices at the lab's far end (scripted measurement or
  browser listen). Record the gains in design.md.

## 5. The freight Stalker (D6)

- [x] 5.1 Remove `stalkerClawScrape` (picker, constants, sound, files, credits, loudness entry). Verify
  `npm test -- src/audio/stalkerAudio.test.ts`.
- [x] 5.2 Occlude Stalker cues and drop their echoes while the player is outside `freight_hall`, and cap their range.
  Add a test: a cue with the player in `W7` is occluded and has no echo copies.
- [x] 5.3 After the gate slam, rest the hunter once unseen, for the rest of Josh's act, including restores at or after
  `cp_wing_service`. Extend `freightHunter.test.ts`/`freightStorage.test.ts`.
- [x] 5.4 Browser check (`freight_*` → exit → `W7`): after the slam, nothing of the Stalker is heard in `W6`/`W7` while
  Heins talks.

## 6. Integration

- [x] 6.1 Run `npm run typecheck` and the touched tests. Play `josh_vaults` → hide → trails → fire → freight → `W7` once
  on your own server. Then `openspec validate ep02-breach-hide-polish --strict`.

## 7. Playtest follow-ups

- [x] 7.1 Drop the alarm's movement lock (scream to Kerrigan's order); the keeper wall holds Josh back. Update the
  guard test.
- [x] 7.2 Remove the Stalker's shadow walk: the `pacerWalk` steps and action, the shadow-only renderer, the Low-tier
  cast disc and the W2 shadow anchors. Keep the glass rattle and snuffle.
- [x] 7.3 Put `wing_josh_radio_neil` on the `local` channel, with a test that no Josh line is on the radio.

## Workflow follow-up

- Archive the change and sync its specs once the user has played it.
