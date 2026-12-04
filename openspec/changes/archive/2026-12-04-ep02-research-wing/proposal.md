# Proposal

## Why

Episode 2 has an opening (the radio cold open and the sub descent), a vial puzzle that lives only in a sandbox, and a
freight hall that is a level of its own, connected to nothing. Josh's day, and Jay's later pass, need one place that
holds them all: TAG's research wing, a clean all-white annex reached through `R16c` behind the door Episode 1 keeps
shut. The user wants to walk the whole wing at true size before any of it is dressed, so this change builds the wing
as a blockout first, with the real freight hall joined to it, and records the story it is built for.

## What Changes

- **The research wing is Episode 2's own level, `research_wing`**, in `src/data/episodes/ep02/levels/research_wing/`
  (user, 2026-12-03: each episode owns its levels; spec `content-layout`). It keeps the station's grid, so its rooms
  stand south of where `R16c` stands in Episode 1, and it holds its own copy of `R16c`. Episode 1's `slice01` stays in
  Episode 1's folder, unchanged, its door `D_R16b_R16c` a shut dead end. Eight new rooms, untextured (the kit's plain pieces, white where a finish is needed), sized and
  connected as the design's grid says:
  - W0 Decontamination, `R16c`'s east cell, the only way in from the station (user, 2026-12-03);
  - W1 Security Lobby, opening off W0;
  - W2 the spine, a white hall 8 m wide and 36 m long from the lobby south to the dock's decontamination room, W9;
  - the juggernaut's vault (8 m tall) and the stalker's vault, facing each other across the spine, each with
    observation glass from floor to ceiling onto it;
  - W4 offices and break room, and W3 the synth lab, east of the spine;
  - W8 the docking bay at the spine's south end, with the moon pool's opening and a plain block standing in it for Josh's docked sub;
  - W6 a service corridor from the freight exit north into W0.
- **The wing is sterile white** (user, 2026-12-03): every wing surface in clean white; freight keeps its dark look.
- **Freight storage moves into the wing.** Its three rooms, props, anchors, lights, sequences and setpiece leave the
  `freight_storage` level and are placed in `research_wing`, turned 180°, so its entry hall opens off the spine and its
  exit leads back to `R16c`. Its encounter keeps working where it now stands. The `freight_storage` level is removed.
- **Episode 2's `R16c` is a copy.** Episode 1's `R16c` is not changed. Episode 2's copy gives its east cell to W0 and
  has one door into it; its north door `D_R16b_R16c` leads to no room in Episode 2's level and stays shut. Jay's
  later pass starts inside `R16c` with that door behind him (user, 2026-12-03), so Episode 2 needs no concourse room.
- **`slice01` stays in Episode 1's folder.** An earlier step of this change had moved it to the shared levels folder
  and put the wing into it; that is undone (design D2).
- **Debug jumps for every part of the wing** (`?debug&level=research_wing&jump=wing_dock` and so on), so the blockout can be
  walked on a private playtest server. The existing freight jumps keep working.
- **The story the wing is built for is recorded** (design and `docs/characters.md`), to be built in later changes:
  - Josh docks, Voss calls him on the radio from Lab B, and he runs the vial puzzle in the synth lab to make Batch 47;
  - carrying it north toward the train and Lab B, he is stopped by two guards (Jay's body model) at the vaults; he reads
    papers on their desk naming the creature, and hears the juggernaut roar, muffled, behind its door; both vaults are
    dimly lit, each creature only just seen pacing;
  - radio calls: a guard checks the juggernaut's vault, finds it empty, and is killed on air with its roar; Neil Ashby,
    a scientist, says he is going to hide in the freight room;
  - Josh comes back into the spine to two blood trails, one into the freight entry hall and a wide one north into the
    lobby; following the north one, a fire breaks out in the lobby and a fire shutter drops, so he takes the freight
    route (the freight scenes as built, Neil first seen in cutscene 1);
  - out through the service corridor into `R16c`, where the juggernaut, whose trail led through the lobby to the
    concourse, kills him by `D_R16b_R16c`;
  - Episode 2 then cuts to Jay, who has come through that door (he starts inside `R16c`, the door shut behind him) and
    crosses the wing again, burnt and bloodied, to uncover more of the story.

## Capabilities

### New Capabilities

- `research-wing`: TAG's research wing as Episode 2's own level: its rooms, their size and order, how they connect to
  each other, to its copy of `R16c` and to freight storage, that Episode 1's level holds none of it, and the debug
  jumps that reach it.

### Modified Capabilities

- `freight-storage`: Josh reaches the freight hall from the research wing's spine and leaves it toward `R16c`, rather
  than from a standalone entry hallway into a standalone vestibule.
- `content-layout` (amended directly in `openspec/specs/`, 2026-12-03): each episode owns its levels; a later episode
  copies the rooms it needs instead of moving or sharing an earlier episode's level.

## Impact

- Level data: a new level `src/data/episodes/ep02/levels/research_wing/` (`level.json`, `doors.json`, the wing rooms,
  the freight rooms re-placed, a copy of `R16c`); `src/data/episodes/ep02/levels/freight_storage/` removed.
  `src/data/episodes/ep01/levels/slice01/` as in HEAD.
- Code: `src/app/session.ts` (freight checks keyed to the freight rooms, not the `freight_storage` level id, the freight
  jumps, new wing jumps), `src/world/setpieces/freightStorage.ts` and `src/world/kit/freight.ts` (any position written
  in code rather than read from an anchor), and the tests that read `freight_storage`.
- Episode 1's load does not change.
- Docs: `docs/characters.md` (the story above), `docs/PLAYTEST.md` (the wing's jumps).
