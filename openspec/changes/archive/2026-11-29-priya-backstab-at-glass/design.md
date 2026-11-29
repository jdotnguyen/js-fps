# Design

## Context

The attack is the `mauled` kill style in `src/data/kills.json`, run by `KillDirector` (`src/ai/npcKills.ts`), and started
from `sec_glass` (`src/data/sequences/action_security.json`) at the third branch of its main parallel. Today:

- `plead` runs `backTo cower`, which turns her toward the attacker every frame (`npcKills.ts` `backTo` handling), while
  the creature rushes along `surgeryOut, surgeryIn, back, lane2` to `r08_impale`, which is east of her and faces her.
- `impale` starts on `inReach` and grips `chest` on the blade at 0.45. `applyGrip` turns her to hang away from the hand
  at up to 0.25 rad a frame. That turn is the accidental back-stab.
- `slam` plays `lines: [sec_priya_02, sec_priya_03, sec_priya_07, ""]`: a downloaded scream at the grab, then a choke and a
  cut-off cry after the first two impacts. A victim's voice is cut on each impact.
- `touch` aims a hand or other part at a fixed point or slides it on a plane. Nothing can follow a moving point.
- The stare (`noticed`) is only checked during the first beat (`k.run.beat === beats[0]`), with `at` in that beat's time.
- Every score stinger is generated (`adaptive-music` "The score is generated"). The medbay score's one stinger, `stab`,
  plays at `emerge`.
- No sequence can start part-way through. Skipping applies each step's end state (`skipStep`, the `skip` handlers in
  `src/script/actions.ts`), and a step with no handler just runs, so `emit` and `setFlag` still happen.
- `label` is already a step field: the checkpoint step uses it for the save's display name.

Geometry (R08, the glass on z = 45.72, the medical bay toward +z): the panes run x = -6 to 2, `priya_cower` is at
(-4.9, 47.1), and `r07_glass_beds` is the security office spot across from it, at (-5.3, 45.1).

## Goals / Non-Goals

**Goals:**
- Make every motion in the attack staged, not a side effect of the grip.
- Give her hands a target at every moment, from entry to the third slam.
- Make starting at a tagged step a general sequence feature, with the R08 jump as its first user.

**Non-Goals:**
- No change to the rescue, the carry route, the slams' physics or scatter, the throw, the aftermath, or the skip and
  restore end states. She still ends at `priya_rest`.
- No new dialogue VO. Her lines at the glass are the existing `sec_priya_05` and `sec_priya_04`.
- No change to the CAM 04 stinger's scream pool (`stinger_priya_03`).

## Decisions

### D1. The beats

| Beat | Starts | Her | It |
|---|---|---|---|
| `plead` | entry | faces it, hands up, `backTo recoil` (a new mark 0.6 m back from `priya_cower`), about 0.9 s | `haulTo` along the existing route, now ending at `r08_behind` |
| `beg` | time | `toGlass` with `mark: pound`, then `kill_glass_0/1` with prints and `palm_glass_hit`, lines `sec_priya_05` then `sec_priya_04`, one `look` back at it | still walking |
| `windup` | `inReach` | `look` toward it, palms held on the pane | `attack_windup` (D6), a hiss, about 0.35 s |
| `impale` | time | grip `spine`, hands to the blade (D2), palm held on the glass | `maul_impale` |
| `carry`, `slam`, `throw`, `still` | as now | hands per D4, voice per D7 | as now |

New R08 anchors:
- `priya_recoil`.
- `priya_pound`: about (-4.9, 0, 46.27), so 0.55 m off the pane (the style's `glassStand`).
- `r08_behind`: about (-4.9, 0, 46.97), 0.7 m behind `priya_pound`, facing -z.

`r08_impale` stays, for the restore marks.

- `toGlass` gains an optional `mark`: the stand point comes from that mark and the yaw from the glass. This is the only
  way to use the west pane, because the glass's own stand is the centre pane.
- Her turn from `plead` to `beg` is a `moveTo` with a yaw, which turns her as she walks, so the "no spin" rule (heading
  change capped per frame) holds through the motion system as it already does for "Turn around.".
- `sec_glass` today plays `sec_priya_05` and `sec_priya_04` itself (on `kill:plead`, and 1.6 s after `kill:noticed`).
  Both move into the `beg` beat's `lines`, so they come from her head at the right moment and are never doubled.
- Alternative considered: keep one long `plead` and drive the turn with timed events. Rejected because `windup` needs its
  own `inReach` start, and `kill:beg` gives the sequence a hook for Okafor (D9).

### D2. A touch that follows a moving point

`touch` gains `follow`, which is one of:
- `{ blade: 'L' | 'R', at: number }`: a point a fraction along the attacker's blade (`bladePoint`).
- `{ attacker: <joint> }`: one of the attacker's joints.

The target is recomputed every frame, before her limb IK, and blend, hold and release behave as now.
- Her two hands use different fractions along the blade (about 0.55 and 0.65), so they don't stack on one point.
- The arm reach limit already in the IK keeps an unreachable target from pulling her shoulder out. Within reach, the spec
  requires 8 cm.
- Alternative considered: author clutch poses with the hands where the blade will be. Rejected because the carry sways
  her on the blade, so a fixed pose drifts through it.

### D3. The stab from behind

- The grip moves from `chest` to `spine` (her belly), with the blade at the fraction that puts its tip about 15 cm past
  her belly.
- Because the attacker is behind her, `applyGrip`'s "hang away from the hand" heading is already her heading, so she
  doesn't turn. A test pins the turn under 30 degrees.
- `kick` gains `forward` (her own -Z) for the impact.
- The gore burst at the stab is aimed toward the glass (`toward`), and the existing glass clip puts the spray on the pane.
- `closeIn` (the fallback when the beat before runs out of time) gains a `side: 'back'` option, so it closes in behind
  her rather than wherever the attacker happens to be.

### D4. Her hands, beat by beat

All of this uses `touch` and `follow`, timed in beat time:

- **`impale` at 0:** `hand_L` holds on the glass (`mark: glass`, `hold`).
- **`impale` at about 0.25:** both hands follow the blade, `hand_L` releasing from the glass. When she is pulled back,
  the release leaves a smeared print (D5).
- **`carry`, about 1.8 s in:** `hand_R` releases and hangs in the carried pose.
- **`slam` at 0, the head grab:** both hands follow `attacker: hand_R` (its wrist).
- **Each slam impact** (`t` + wind-up + strike):
  - Impact 1: both hands slap onto `cart` on a sliding plane at the top's height.
  - Impact 2: one hand goes to a new mark, `cartEdge`, past the edge and lower, then releases.
  - Impact 3: everything releases, and `convulse` drops so the hands stay slack.

Slam 2 moves from t = 1.35 to 1.5 (D7). The gaps become about 1.0 s and 1.73 s, which still keeps "The slams build in
rhythm" (the third gap is at least 0.3 s longer).

### D5. The smear

A glass print gains a `drag` form. While a hand touch on the glass releases, the print stretches along the hand's travel
across the pane for up to 0.4 s, and then stops.

If the glass decal can't stretch, the fallback is three or four overlapping prints laid along the path. That's a choice
inside the task, not a spec change.

### D6. The wind-up pose

First try the creature's combat `attack_windup` through `attackerPose`, checked in the cast motion sandbox
(`docs/cast-motion-sandbox.md`). If it reads as a slash rather than a stab drawn back, author `maul_stab_windup` in
`src/data/creatures/blade/`: the right forearm drawn back at hip height, blade level and pointing at her, shoulders
turned. The spec's measure is the hand moving back at least 0.25 m.

### D7. Her voice

- **Slams:** `lines: ["", "sec_priya_21", "sec_priya_22", ""]`, two new non-verbal lines (`[screaming]`).
  - `sec_priya_21` plays `react_priya_scream_slam_01.mp3`, cut from 4.ogg (0.92 s). It goes after impact 1, in the
    1.0 s gap.
  - `sec_priya_22` plays `react_priya_scream_slam_02.mp3`, cut from 3.ogg (1.31 s). It goes after impact 2, in the
    1.73 s gap.
  - Both are trimmed and short-faded and loudness-matched to her other screams. They're registered in `LINE_POOLS` and
    `CREDITED_REACTION_CLIPS` so no batch overwrites them.
  - These takes are byte-for-byte Voss's `react_voss_scream_01/02`, but nothing plays those (`crew_lab_scream_01` is
    unreferenced), so nothing is heard twice.
- **Removed:**
  - `react_priya_scream_slam.mp3` is deleted, along with its `CREDITS.md` row. Its `sec_priya_02` line goes too, if
    nothing else uses it.
  - `sec_priya_03` and `sec_priya_07` come off the slams. Their lines are deleted only if unreferenced afterwards.
- **Impale scream:** `sec_priya_06` plays only `react_priya_scream_01.mp3`. That means the dialogue `audio` becomes a
  single path, and `LINE_POOLS` a single entry.
- Alternative considered: Gemini TTS grunts in her own voice. The author chose the recorded screams.

### D8. The stab's sound

- **Foley:** add `impale_backstab` to `scripts/gore-generate.ts` (ElevenLabs, about 1.0 s). The prompt asks for a
  heavy claw driven through a back and out the front of a torso in one stroke: a deep wet punch, ribs cracking, a gush,
  dry foley.
  - Level it to a -1 dB peak through the limiter, the loudest of her death's sounds, and play it with a gain above 1.
  - The impale's first `sfx` becomes `['impale_backstab']` alone. `impale_choke` and `impale_wet` stay.
  - `impale_blade`, `impale_stab` and `kill_tear` come off the impale. Their files are removed only if nothing else uses
    them.
- **Stinger:** a score stinger may be `{ "file": "<path>", "gain": <n> }` instead of a generated name. The score player
  decodes it with the score's audio and plays it like a rendered stinger, on the music bus, so it's the same wherever the
  player stands.
  - The medbay score names `impale`, played from the `impale` beat at 0 (`do: stinger`, which emits `score:stinger`).
  - The file is `public/assets/audio/music/stinger-orchestra-stab.mp3`, prepared as follows:
    - Taken from the Pixabay "Orchestra Suspended Accent Stab 1" download.
    - Leading silence trimmed, kept stereo, peak -1 dB.
    - Credited with its source page and the Pixabay Content License.
  - A skipped or instant kill emits no stinger, as now.
- Alternative considered: play the hit as an in-world `sfx`. Rejected because it would come from her chest behind
  sealed glass and be muffled, and it's music, not a sound in the room.

### D9. Okafor at her pane

On `kill:beg`, `sec_glass` runs Okafor to `r07_glass_beds`, facing the glass. His door try and "Sealed. Lockdown." still
play at the creature's entry, on `kill:plead`, so he tries the door first and then runs to her, about 9 m in about 2.3 s.
On `kill:carry` he returns to the west end of the viewing strip, which keeps "Staged in plain sight".

The bang prompt's removal moves from `kill:impale` to `kill:windup`. His "Priya!" stays on `kill:impale`.

### D10. The stare across beats

`noticed` gains `until: '<beat id>'`. The stare may then begin in any beat before that one, and `at` counts from the
kill's start rather than the first beat's. The mauled style sets `until: 'windup'`, and its first bang still brings the
stare forward. `inReach` already refuses to start while it stares.

### D11. Starting at a tag

- **The tag field:** a step may carry `tag` (a string, unique in its sequence and checked by `validateSequences`). The
  name isn't `label`, which is taken.
- **The API:** `sequences.start(id, { at: tag })` finds the path to the tag through `parallel`, `loop`, and `if`
  branches. Each step list on that path skips (`skipStep`) the steps before it on the path. A `parallel` on the path
  fast-forwards the branch holding the tag first, recording what it emits, then starts its other branches. What the
  fast-forward emitted is in the past, and so is whatever it set off: a sibling applies, as skipped, every `waitFor`
  those events satisfy and the steps between, and plays live from the first wait they don't. A loop that ends on one of
  them has ended. So `medbay:sit` leaves Priya sitting at `priya_sit` and Okafor stooped at `r07_glass_beds`, as a full
  run does by the latch. (Found in the browser: with siblings fully live, she was still walking from the door when the
  creature came.) An `if` on the path takes the branch holding the tag. A `loop` on the path runs its first pass from
  the tag.
- **The jump:** `DEBUG_JUMPS` entries gain an optional `{ seq, at }`. `r08_attack` sets the flags for `r07` plus
  `weapon:shotgun` (so Jay holds what the armory gave him), lands at `anchor:r07_glass_jay`, and starts `sec_glass` at
  `r08_creature_in`. That tag sits on the parallel holding `waitPlayerIn R07`, the latch and the spawn.
- **The generic URL:** `?debug&seq=<id>&at=<tag>` uses the same path for any scene.
- Alternative considered: split the attack into its own sequence started by an event. Rejected because its setup
  (Priya, Okafor, Giles, doors, intercom, score) would be a hand-written copy of the rescue's end state and would drift.
  Skipping reuses the end states the "Skip and restore" requirement already tests.

## Risks / Trade-offs

- **Skip end states that place NPCs where the live scene never would:** a skip handler may differ from where the live
  scene leaves an NPC. → `scene-jumps` "Straight to the creature" checks the cast's rooms and doors, and the browser check
  compares a jump with a full run.
- **A follow target out of reach in the carry pose:** IK clamps the reach, which could leave a hand short of the blade.
  → Tune the blade fractions and the carried pose in the sandbox; the spec's 8 cm is tested in `npcKills.test.ts`.
- **The new beats shift the kill's timing:** the creature still has to walk the whole way, and the begging has to last
  long enough to read. → Keep the route and the speed. Check that `beg` lasts at least 2.5 s before `windup` in an
  unbanged run, and tune `r08_behind` or the speed if not.
- **Recorded stingers add a load to the score:** → They load with the score, never block it, and play nothing if
  missing (the modified requirement).
- **The 4.ogg scream is 0.92 s for a 1.0 s gap:** this is tight if slam timing drifts. → A test asserts that each clip
  ends before the next impact, and a 60 ms fade-out guards the cut.
