# Proposal

## Why

Episode 2's story (docs/characters.md: 2026-12-03 "Jay's pass", and the whole 2026-12-04 amendment, "who is in the
wing, and the case") ends Josh's prologue and returns to Jay, who "starts inside `R16c` with that door shut behind him
and crosses the same wing, its lobby burnt out and its halls bloodied, to uncover more of the story". The 2026-12-04
amendment decides what he uncovers: the sealed TAG case Josh carried down went to Director Hale, who used its contents
as a catalyst to release both vault creatures, on orders. Josh never learns it; the player does, as Jay: the case lies
open and empty in the vault observation room, its tamper seal cut, and the vault console holds a TAG directive to Hale
in TAG's passive voice: "The contents are to be introduced to both specimens on receipt. Staff are not to be informed."
Nothing names what the contents were.

The previous change (`ep02-josh-death`) ends on the cut to Jay: Jay in `R16c` with his pistol, Josh's body slumped
against the south wall, "Ah, hell... Poor bastard.", checkpoint `cp_wing_jay`, every wing door opened (as the old
`jay_r16c` jump did) and nothing more to do. There is no goal, the body cannot be searched, the lobby's fire door simply
stands open, the guard desk is as Josh left it, the Specimen Vault is shut, there is no observation room anywhere in
the level (the guards only mention it), and the sub still stands in the dock. This change is the last of six that
build Episode 2's story (the arrival, the synthesis lab, the vault checkpoint, the breach, Josh's death, **Jay's
pass**).

## What Changes

- **A goal.** A few seconds after Jay's first line he says the concourse is locked down behind him and that the
  research wing has its own dock; the objective becomes "Docking Bay: find the research wing's dock" ([Proposed]: the
  story decides no goal for Jay here).
- **Josh's body.** Jay can search it: "Search the body" opens Josh's provisional badge as a readable page (THALASSA
  DEEP · BURRILL, J. · LAB B, "PHOTO PENDING", as in the sub's dossier), and Jay says one dry line. Beside it lies the
  Batch 47 vial, cracked through ([Proposed]: broken, after Josh's "Batch 47's still in one piece"); its label is a
  readable page too.
- **The route.** `R16c` → decontamination (red, failed open) → the security lobby, burnt out: no flames, soot on the
  floor and walls, two smouldering heaps sending thin smoke to the ceiling, a low brown light. The fire door into the
  spine is jammed three-quarters up, so Jay walks in under its leaf. The spine: sirens still turning, red light, the
  trails dried, the guard desk wrecked (both chairs over), its sign-in sheet and specimen record still readable.
- **The guards.** [Proposed] Kerrigan's body lies inside the Specimen Vault by its forced door: he went in after Theo.
  Pruitt is never found: his drag trail ends in `R16c`'s dark west end. No new gore beyond a corpse pose and its blood.
- **The vault observation room** (new room `W5c`, two cells north of the Specimen Vault, off the spine's north-east
  corner, opposite the lobby door): its door locked in Josh's act ("kicked us out of our own observation room"), open
  in Jay's. A sealed glass wall looks down into the vault. On the console against the glass: the TAG case, open and
  empty, its tamper seal cut; the console's screen shows a message header, and "Read the screen" opens the directive
  to Hale (TO: Director D. Hale · FROM: (blank) · RE: Delivery, Research Wing; signed "TAG appreciates you."). Reading
  it sets `wing_case_found`; Jay: "Hale did this. On orders."; checkpoint.
- **The Specimen Vault** stands open in Jay's act (its forced door pried up further), dark and empty, its observation
  glass onto the spine cracked from inside.
- **The dock.** Through the dock's decontamination room into the docking bay: the sub is gone (the stand-in hidden in
  Jay's act), the moon pool empty. Jay: "Sub's gone. Course it is."; the objective completes; checkpoint
  `cp_wing_jay_dock`. This is where the built part of Episode 2 ends for now: no `endEpisode`, `episode.json` stays
  `comingSoon`, and the ending is an open question.
- **Engine, kept small:** a prop shown by a flag can be used only while it is shown (so the body's prompts appear only
  in Jay's act); a `tag_case` prop (closed or open, sealed or cut, full or empty); `document` looks `badge`, `vial` and
  `screen` (a page shown on another prop's screen); a `fire` without flames (smouldering: smoke and embers); a tipped
  `chair`.
- **Debug jumps** `jay_lobby` (the burnt lobby), `jay_vaults` (the spine outside the open vault, the observation room
  door in reach) and `jay_dock` (the dock's decontamination room facing the bay). `jay_r16c` now also sets the goal as
  the cut does. Every earlier jump keeps working.
- **VO** for Jay's four new lines.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `research-wing`: Jay's pass (goal, the body, the route, the observation room and the reveal, the open vault, the
  guards' fates, the dock), its loads and jumps; the wing gains the vault observation room; the aftermath in Jay's act
  changes (fire door jammed, desk wrecked, vault open); `jay_r16c` sets the goal.
- `level-kit`: a prop shown by a flag is used only while shown; the `tag_case` prop; a smouldering `fire`; a tipped
  `chair`.
- `readable-documents`: the `badge`, `vial` and `screen` looks.

## Impact

- Code: `src/world/level.ts` (gated props' interactions), `src/world/kit/tagCase.ts` (new) and `src/world/registry.ts`,
  `src/world/kit/documents.ts`, `src/world/kit/fire.ts`, `src/world/kit/props.ts` (chair), `src/app/session.ts`
  (story flags, objective, documents, three jumps, `jay_r16c`'s objective).
- Data: `research_wing` `level.json` (room `W5c`), `doors.json` (`D_W2_W5c`), rooms `W5c.json` (new), `W5b.json`,
  `W2.json`, `W1.json`, `R16c.json`, `W8.json`, `W9.json`; `src/data/episodes/ep02/sequences/wing_jay_pass.json` (new),
  `wing_death.json` (`wing_jay_state` no longer opens the fire door; the cut hands on to the goal),
  `wing_breach.json` (the restore hands on to the goal); `dialogue/wing_jay_pass.json` (new); `documents.json`;
  `objectives.json`; VO in `public/assets/vo/`.
- Tests: new `src/world/wingJayPass.test.ts`; `src/world/researchWing.test.ts` (the new room, door and window),
  `src/world/wingDeath.test.ts` (the fire door in Jay's act), `src/world/flagProps.test.ts`,
  `src/world/kit/documents.test.ts`, `src/world/kit/fire.test.ts`, a test for `tag_case`.
- Docs: `docs/PLAYTEST.md`.
- Episode 1: untouched. `src/data/episodes/ep02/episode.json` stays `comingSoon`. The freight set piece is unchanged.
