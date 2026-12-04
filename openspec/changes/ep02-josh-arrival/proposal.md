# Proposal

## Why

The research wing (`research_wing`, openspec `ep02-research-wing`) is a walkable blockout, but nobody lives in it yet.
Episode 2's story (docs/characters.md, amendments of 2026-11-30 to 2026-12-04) is played first as Josh Burrill, then
as Jay, and today the game has no notion of who the player is beyond the episode manifest's `playerBody`, and always
puts a pistol in the player's hand. This change is the first of six that build Episode 2's story (plan: the arrival,
the synthesis lab, the vault checkpoint, the breach, Josh's death, Jay's pass). It gives the level its two acts and
plays the first beat: Josh climbs out of his sub at the moon pool, hands Director Hale the sealed TAG case, and walks
into the wing.

## What Changes

- **A level can name who the player is, act by act.** `level.json` gains an optional `acts` list. Each act names the
  player's body (a named cast look) and whether the player is armed; every act after the first is switched on by a
  story flag. The act in force is read from the flags every frame, so a sequence switches act with a plain `setFlag`,
  and saves, checkpoints, restarts and debug jumps bring the right one back with no extra state. A level without
  `acts` plays exactly as before (the episode's body, the pistol by the existing rules).
- **`research_wing` has Josh's act and Jay's act.** Josh's act (the default): Josh's body (a new cast look `josh` on
  the registered `josh` body model) under the camera and no gun at all: no pistol in view, no firing, no ammo on the
  HUD; the flashlight and freight's throws still work. Jay's act (flag `act_jay`, set by the death cut in a later
  change): Jay's body and his pistol, starting in `R16c` with `D_R16b_R16c` shut behind him.
- **The level now opens at the dock.** Its player start moves from `R16c` to the docking bay beside the sub stand-in.
- **The arrival.** A short fade-in on the dock: Josh has just climbed out of the sub. Director Hale is waiting; he
  asks for the case before anything else, takes it from Josh (the player hands it over at a prompt), gives him a
  station radio, says Voss cannot meet him because Lab B is under quarantine, points him to the synthesis lab and
  walks off into the dock's decontamination room, which cycles for him before he goes on up the spine. Then Josh's
  own pass through decontamination: both doors lock, the room floods with violet light and hisses, and the spine door
  opens. An objective points him to the synthesis lab. As he steps into the spine, Voss's first radio call: she
  welcomes him, apologises for not meeting him, and asks him to run Batch 47 in the synthesis lab and bring it up to
  Lab B.
- **Key items** `tag_case` (the sealed TAG case, carried from the sub and handed to Hale) and `station_radio`.
- **`npcOffer` can run the other way round**: with `receive`, the NPC holds out an empty hand and the player hands a
  key item over, which leaves the inventory. A new `pose` field picks the held-out pose; a new gesture pose
  `offer_hand` (an open hand, no mug) serves both of Hale's hand-offs.
- **Debug jumps** `josh_dock` (the start of Josh's act, the arrival from its first frame), `josh_spine` (in the spine
  just past decontamination, Voss's call starting as he lands) and `jay_r16c` (Jay's act from its start). The
  existing `wing_*` and `freight_*` jumps keep landing where they did; they now play in Josh's act, past the arrival.
- **Lines and VO**: 5 for Hale (`director`), 4 for Josh (`josh`), 3 for Voss (`crew_lab`, on the radio), voiced with
  the cast's existing Gemini voices.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `first-person-body`: the episode's body can be overridden act by act by the level, and an act can play unarmed.
- `research-wing`: the level's two acts, its start at the dock, the arrival, the dock decontamination, Voss's first
  call, and the new jumps.

## Impact

- Code: `src/data/types/level.ts` (the `acts` field and its validation), a new `src/game/playerActs.ts`,
  `src/app/session.ts` (the body swap, the act's arms, the jumps, the pinned body models), `src/actors/castLooks.ts`
  (`josh`), `src/game/inventory.ts` (`take`), `src/script/actions.ts`, `src/script/host.ts`, `src/script/gameHost.ts`
  (`npcOffer` `receive` and `pose`), `src/ai/npcs.ts` (the offer pose), `src/actors/animator.ts` (the new pose's
  overlay), `src/data/poses/gesture.json`.
- Data: `research_wing`'s `level.json` (acts, player start), `rooms/W8.json`, `rooms/W9.json`, `rooms/R16c.json`
  (anchors, walks, a trigger), `src/data/items.json`, `src/data/episodes/ep02/sequences/wing_arrival.json`,
  `src/data/episodes/ep02/dialogue/wing_arrival.json`, `src/data/episodes/ep02/objectives.json`, new VO clips in
  `public/assets/vo/`.
- Docs: `docs/PLAYTEST.md` (the new jumps, the level's start), `docs/voice-casting-standard.md` (the new lines).
- Episode 1: no data change; no level of it has `acts`, so its body, pistol and jumps are untouched.
  `src/data/episodes/ep02/episode.json` stays `comingSoon`.
