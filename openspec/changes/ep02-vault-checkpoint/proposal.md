# Proposal

## Why

Episode 2's story (docs/characters.md, amendments of 2026-12-03 "The vaults" and 2026-12-04 "the case" and "the vault
guards") has two guards stop Josh at a desk between the specimen vaults as he carries Batch 47 north to Lab B. While he
waits he reads the papers on their desk, which name the creature and show that Director Hale went into the vaults that
morning, sees both creatures pacing in the dim vaults behind their glass, and hears the juggernaut roar, muffled, behind
its door. The previous change (`ep02-synth-lab`) ends with Josh holding Batch 47 and an objective pointing up the spine
to the vault doors, but the vault stretch is empty: no desk (the research-wing change took the box out), no guards, no
way to read anything (no readable-document mechanism exists), empty vaults, and the lobby door north opens for anyone.
This change is the third of six that build Episode 2's story (the arrival, the synthesis lab, **the vault
checkpoint**, the breach, Josh's death, Jay's pass).

## What Changes

- **The guard post.** A white guard desk on the spine's east side just south of the juggernaut's vault door, leaving
  the tunnel walkable: the desk with its monitor, two chairs, a mug, the sign-in clipboard and a spread of papers.
- **Dale Kerrigan and Theo Pruitt**, two vault guards in Jay's body model (look `jay`): Kerrigan, the senior officer,
  standing at the desk; Pruitt seated behind it. New speakers `crew_kerrigan` and `crew_pruitt` (subtitled "Kerrigan"
  and "Pruitt"), cast on male Gemini voices no main character uses.
- **The stop.** When Josh walks up to the desk carrying Batch 47, Kerrigan steps out and stops him: nobody goes north of
  the vaults until the Director signs off. Pruitt jokes ("Director's orders"). Josh says Voss is waiting; Kerrigan tells
  him to wait and calls it in on his radio; Pruitt grumbles that the Director came down with a case and threw them out
  of their own observation room, and Kerrigan shuts him up. Ten short lines (Kerrigan 5, Pruitt 3, Josh 2). Flag
  `wing_vaults_stopped`, checkpoint `cp_wing_vaults`, a waiting objective, and the bus event `wing:vaults_waiting` when
  the conversation ends, for the next change (`ep02-wing-breach`) to start from. The lobby door north (`D_W1_W2`) is
  locked in Josh's act, so the way north stays shut while he waits.
- **Readable papers (new capability `readable-documents`).** A small mechanism: a `document` kit prop (a clipboard, a
  sheet or a spread of papers) names a document; `E` on it pauses the game and opens a flat paper overlay with its
  title and lines, closed with `E`, `Esc` or a click, the way the terminal puzzle overlay opens. Documents are data, in
  the episode that uses them (`src/data/episodes/<episode>/documents.json`). Reading one sets `read:<id>` and emits
  `document:read`, so a later scene can start once the papers are read. Two documents on the desk: the guard post's
  sign-in sheet (with "HALE, D. · DIRECTOR'S INSPECTION · VAULTS A/B" that morning and the guards' initials) and the
  Vault B specimen record (*Hadalophagus* sp. nov. "B-47", a label only, with containment notes in TAG's passive voice).
- **Pacing creatures in the vaults (new capability `scenery-creatures`).** A room may list scenery creatures that walk
  a loop of points in that room at a slow pace on their own gait, with no AI and no collision, drawn only while their
  room is, and hidden or shown by an event or a flag. The juggernaut paces the tall Specimen Vault (`W5b`), the stalker
  the Stalker Vault (`W5a`); both vaults are lit dimly so the creatures read as shapes. Their models load with the
  session only in a level that lists them (`research_wing`).
- **Muffled roars.** A scenery creature may roar: every so often while the player is near, never while anyone is
  speaking or just after, it plays its own roar heavily low-passed and pitched down from where it stands, and acts the
  roar if its rig has one. The juggernaut does, with its own roars (`r16MonsterRoarBlackout`, `r16MonsterRoar`).
- **Debug jump** `josh_vaults`: Batch 47 made and held, in the spine south of the desk facing north, walking up to it.
- **VO** for every new line.

## Capabilities

### New Capabilities
- `readable-documents`: readable papers in the world: the prop, the overlay, the data, the read flag and event.
- `scenery-creatures`: creatures that pace a room as scenery (route, gait, visibility, show/hide), and their muffled
  roars.

### Modified Capabilities
- `research-wing`: the guard post and its guards, the stop at the vault desk, the papers on the desk, the dim vaults
  with their pacing creatures and the juggernaut's roars, the lobby door shut in Josh's act, the `josh_vaults` jump.

## Impact

- Code: new `src/data/types/documents.ts`, `src/world/kit/documents.ts`, `src/ui/documentScreen.ts` (+ CSS),
  `src/world/pacers.ts` (route and roar timing, pure), `src/render/fx/pacerBodies.ts`, `src/app/pacers.ts`; changes in
  `src/game/game.ts` (`openDocument`), `src/app/session.ts` (wiring, jump), `src/ui/menus/screens.ts`,
  `src/data/types/level.ts` (room `pacers`), `src/world/kit/props.ts` (chair `seat`), `src/world/kit/slice.ts`
  (`office_desk` white top), `src/render/fx/juggernaut.ts` (stand without a walk), the kit registry.
- Data: `research_wing`'s `rooms/W2.json` (desk, guards, documents, trigger, anchors), `rooms/W5a.json` and
  `rooms/W5b.json` (dim light, pacers, route anchors), `doors.json` (`D_W1_W2` locked),
  `src/data/episodes/ep02/documents.json`, `sequences/wing_vaults.json`, `dialogue/wing_vaults.json`,
  `objectives.json`; `src/data/dialogue/speakers.json`, `scripts/lib/voCast.ts`; new VO in `public/assets/vo/`.
- Docs: `docs/PLAYTEST.md`, `docs/voice-casting-standard.md`, `AGENTS.md` (where documents live).
- Episode 1: untouched. `src/data/episodes/ep02/episode.json` stays `comingSoon`.
