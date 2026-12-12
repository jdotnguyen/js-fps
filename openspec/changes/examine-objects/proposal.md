# Proposal

## Why

Episode 4 needs Jay to open his own way once Okafor goes quiet (between beats 6 and 7, `docs/episode-roadmap.md`), and the game has
nothing the player handles with their own hands in the world: every puzzle so far is a terminal that pauses the game behind a
full-screen overlay. A held, turnable object that keeps the world running gives the hunt a new kind of fear (turning a part
while Priya is out there) and gives any episode a way to hide a key item inside an object. Episode 4 has only three grey
rooms built, so the mechanism is built now, for any episode, and tried in a sandbox and a test level; placing it in Episode 4
is a later change.

## What Changes

- **Examine objects:** the player uses an examinable, the weapon lowers and the object floats in front of the camera in the
  live world (no hands, no pause), lit by a faint light of its own. Mouse or right stick turns it; the screen-centre dot
  targets a part, which gets a rim light and a one-word verb; left click or RT/A acts on it; the wheel or LB/RB twists one
  notch. Aim, movement, interact again, pause or B put it away and raise the gun.
- **Six part types, assembled in data:** `press`, `twist`, `slide`, `hinge`, `take` and `notice`. Parts may depend on
  other parts' states ("shows when the lid is open", "moves when the dial reads 7"). No failure, no timers; a soft glint
  marks the next part after a while without progress, sooner on Story.
- **Wear is the hint:** each object's wear map (paint rubbed to bare metal, a polished button, worn dial digits) points at
  its solution. A `notice` part makes Jay say one line once, when that face has been turned toward the camera.
- **Results:** the last `take` gives a key item (`data/items.json`, kind `tool`), sets a flag, or both; doors and
  lockers keep gating with `requires` as today.
- **Progress is kept:** each object's part states are saved with the game until a level restart, so putting an object
  away mid-solve loses nothing.
- **Seen by no one:** while examining, the player sees nothing for scene logic (`seen` checks report false), so Priya's
  "she comes in where he is not looking" treats him as looking at no door, and her existing 2.5 s door-to-blade guarantee
  is the fairness rule.
- **Clue words in subtitles:** a line's text may mark words with `*...*`; the subtitle shows them bold and in a clue
  yellow distinct from every speaker colour. Any speaker may use it.
- **Three test objects**, shapes built in code and textured from the game's own sets with hand-made wear maps: Novak's ID
  holder (turn, press, hinge, take), the Operations Lock release capsule (twist, press, slide, take) and a three-dial
  padlock (twist to worn digits, take). They are tried in `sandbox/examine.html` and in the `kit_test` level.
- Out of scope: an inventory screen or re-examining items from a menu, combining items, hands holding the object, Jay's
  recorded lines (placeholder text and the emote fallback until Episode 4 places the objects), controller rumble, and
  placing anything in Episode 4's level.

## Capabilities

### New Capabilities

- `examine-objects`: holding, turning and working an examinable object in the live world: entering and leaving, input,
  targeting, the six part types and their dependencies, hints, notice lines, results, saving, being unseen while
  examining, data validation, and the sandbox.

### Modified Capabilities

- `voice-playback`: subtitles show words a line marks as a clue in bold clue yellow.
- `sandbox-smoke`: the smoke check also opens the examine objects sandbox.

## Impact

- New: `src/game/examine/` (object data, part state machine, controller), `src/render/examine/` (object builder, wear
  maps, held view, rim light), `src/data/examine/` (object definitions), `src/data/types/examine.ts` (validator),
  `sandbox/examine.html` with `src/sandbox/examineSandbox.ts`.
- Changed: `src/render/viewmodel/viewmodel.ts` (an examine held slot beside the power cell and radio),
  `src/app/session.ts` (wiring, input routing, interactable), `src/world/level.ts` (`seenByPlayer` while examining; room
  data entry for examinables), `src/data/types/level.ts` (the room entry), `src/game/save.ts` (part states),
  `src/ui/hud/subtitles.ts` (clue words), `src/data/items.json` (the test objects' key items), `src/data/levels/kit_test.json`
  (three test placements), sound area `src/audio/sounds/examine.ts`.
- No new dependency. Textures reuse `public/assets/textures/`; wear maps are drawn in code.
