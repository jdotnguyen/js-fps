# Proposal

## Why

At Priya's death in R08 she and the creature face each other, but the moment its grip takes hold she spins round so the
blade lands in her back: a stab from behind that nobody staged. The scene should earn that: she turns her back on it to
beg Okafor through the glass, and it stabs her from behind, so the player sees her face, the blade coming out of her and
her hands fighting it. Her slam scream also reads wrong, and reaching this moment to judge it takes 75-110 s of rescue
every time.

## What Changes

- When the creature comes in, Priya faces it and backs off a step or two, then turns to the west pane on stepping feet
  (no spin) and bangs on it with both palms, begging Okafor ("Open it, open it, please-", "Tomas, please- please-"),
  glancing back over her shoulder once. Okafor comes to the pane across from her.
- The creature walks up behind her and makes a quick, readable wind-up with its right blade (about 0.35 s), then stabs
  her through the back. The blade comes out of her belly toward the glass, blood sprays on the pane, her back arches and
  one palm stays on the glass.
- Her hands act throughout: both clutch the blade at her belly, her handprint smears down the pane as she is pulled back,
  one hand slips off in the carry, both claw at its wrist when it takes her head, slap flat on the cart at the first
  slam, push weaker at the second with one sliding off, and go slack at the third.
- **BREAKING (scene audio):** her scream as she is slammed (`sec_priya_02`, `react_priya_scream_slam.mp3`) and the choke
  and cut-off cries on the slams are removed. Two recorded screams (OmeroIvey "Female screams" `4.ogg` and `3.ogg`, both
  CC0 originals) play one in each gap between slams, never over an impact. Her impale scream plays only
  `react_priya_scream_01`.
- The stab plays a recorded orchestral accent hit (Pixabay, "Orchestra Suspended Accent Stab 1") as a medbay score
  stinger, over a new, loud ElevenLabs stab that replaces the impale's impact foley.
- A sequence can start at a labelled step, fast-forwarding everything before it to its skip end state, and
  `?level=slice01&debug&slot=scratch&jump=r08_attack` lands one beat before the surgery latch.

## Capabilities

### New Capabilities

- `scene-jumps`: Developer jumps into the middle of a scripted scene: a sequence started at a labelled step, with
  everything before it applied as a skip would, and the debug jump keys that use it.

### Modified Capabilities

- `medbay-attack`: She backs off and then turns to the glass and begs instead of backing to the corner facing it; it
  winds up and impales her from behind, the blade out of her belly; new requirements for her hands on the glass, the
  blade, its wrist and the cart; the slam scream is replaced by screams between the slams; the impale scream is one take;
  the bang prompt ends at the wind-up.
- `adaptive-music`: A score's stinger may be a recorded clip instead of generated audio; the medbay score plays one at
  the stab.

## Impact

- `src/data/kills.json` (`mauled` beats), `src/data/sequences/action_security.json` (the label, Okafor's move, the
  lines), `src/data/levels/slice01/rooms/R08.json` (west-pane stand, the impale mark behind her).
- `src/ai/npcKills.ts`, `src/data/types/kills.ts`: a touch that follows a moving point (blade, attacker joint),
  `toGlass` to a mark, a forward kick, a dragged handprint, the wind-up beat.
- Poses: `src/data/poses/kill.json` (her clutch, brace and slack hands as needed), `src/data/creatures/blade/` (a stab
  wind-up if `attack_windup` does not read).
- Audio: `src/audio/sounds/kills.ts`, `scripts/gore-generate.ts` (new stab prompt), `scripts/vo-reactions.ts` (her
  pools), `src/data/dialogue/slice01_action.json`, `src/data/scores.json` and the score player (recorded stinger),
  `public/assets/vo/`, `public/assets/audio/`, `CREDITS.md`.
- `src/script/runtime.ts` (start at a label), `src/app/session.ts` (`r08_attack` jump), `docs/PLAYTEST.md`.
- Tests: `src/ai/npcKills.test.ts`, `src/script/medbayAttack.test.ts`, a runtime test for starting at a label.
