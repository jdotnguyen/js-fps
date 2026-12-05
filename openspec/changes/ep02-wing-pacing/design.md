# Design

## Context

This change covers items #1–#10 of the 2026-12-05 playtest notes. The causes below were traced in the code during the
exploration:

| # | Symptom | Cause |
|---|---|---|
| 1 | Neil explains the puzzle like a hint | `wing_neil_valves`: "Five moves if you're clever. I usually take nine." The batch is random from pool `ep02_josh_synth` (`src/game/chemPuzzle.ts`), so the count is not even true for every batch. |
| 2 | The guards' stop plays over Neil and Voss | Josh crosses W2's one-shot trigger `wing_vault_desk` on the way to the lab, before Batch 47. `SequenceRuntime` holds `wing_vaults_stop` (`src/script/runtime.ts:364-430`). `releaseHeld` starts it the moment `wing_batch47_done` is set, in the lab, while `wing_batch47` is still speaking. Its lock and `playerLookAt npc:kerrigan` then aim the camera at a wall. |
| 3 | The stop locks Josh for about 26 s | The lock (`wing_vaults.json` idx 0 to 13) also covers Kerrigan's 1.1 m/s walk back (`wait: true`) and his radio call. |
| 4 | Pruitt walks slowly and vanishes in view | `wing_breach_alarm` idx 13–18: 1.6–1.7 m/s (walk clip; a jog needs at least 2.75 m/s, `src/actors/mocap.ts:441`). He goes west through `D_W1_W2`, then `despawn` runs instantly while the wire-glass door is still dropping. |
| 5 | Kerrigan's exit locks Josh for about 20 s | 12.4 s of lines before he moves, then the bulkhead's 1.8 s rise, then despawn in view. |
| 6 | Dale goes the wrong way | The keeper's hatch is east (`D_W2_W5c` → `W5c` → `D_W5c_keeper` → `W10` → `D_W5b_keeper`). The archived `ep02-wing-breach` D1/D2 sent both guards north. The juggernaut screens (`specimen_screen`, W2 east wall, x 89.64, z 55.4/56.6) have no state hook (`src/world/kit/specimenScreen.ts`). |
| 7 | The analysts sit calmly through the PA | No step moves them. No cower pose exists in `src/data/poses`. |
| 8, 9 | The deaths are inaudible | Their lines reach W3 by the voice path through two glass doors along about 20 m, at roughly 0.17. The kill's `sfx` play with `occlude: 'sealed'` (`src/script/gameHost.ts:322-326`), so they ignore the wall at gain 1.5–1.7 and drown the voices. |
| 10 | The fire locks Josh with no cue | `wing_lobby_fire`: about 20 s locked, a 0.8 s look at the door, and the old objective is left showing. |

The current behaviour is in `openspec/specs/research-wing/spec.md` and `openspec/specs/sequence-triggers/spec.md`.

## Goals / Non-Goals

**Goals**

- Keep the story beats and the existing VO where they are not wrong.
- Lock movement only while a line is aimed at Josh.
- Never take an NPC away in view.

**Non-Goals**

- Freight Storage (`ep02-freight-followups`).
- Josh's act after the fire.
- W4's wall decals (`ep02-playtest-fixes`).
- A visible juggernaut in Josh's act.
- Fire as a hazard.

## Decisions

### D1. Held triggers start only in the trigger's room, and re-arm otherwise (engine)

`SequenceRuntime` keeps, for each held sequence, the id of the level trigger that fired it (`trigger:fired` already
carries `id`). When the `requires` flag is set (`releaseHeld`), the sequence starts only if the host reports the player
inside the room that declares that trigger. The host gets the room from the level, which knows each trigger's room
from the room file that lists it.

Otherwise the hold is dropped and the runtime asks the level to re-arm the trigger. A new host call,
`rearmTrigger(id)`, clears `fired` (`src/world/level.ts:3034-3035`). A one-shot trigger can then fire again, and the
sequence is decided under the flags as they then stand. A sequence whose trigger sets `"anywhere": true` keeps today's
behaviour.

**Episode 1.** The spec's examples `armory_auto` and `sec_glass_near` no longer exist. Every Episode 1 sequence that a
one-shot level trigger starts and that has a `requires` flag is given `"anywhere": true`, so Episode 1 plays exactly as
before.

**Alternatives**

- A room-bound scene (scene-presence `room`): it would also end the stop's tail, Pruitt's grumble and the
  `wing:vaults_waiting` emit, if Josh walked off.
- Making `wing_vault_desk` `once: false`: this fixes one trigger and leaves the class of bug.
- Starting the scene when the player next enters the room: it would start the stop at the lab door, 15 m from Kerrigan.

### D2. Episode 2's story scenes share one exclusive group

`exclusive: "wing_story"` (an existing field, `src/script/types.ts:67`; a second scene is queued, `runtime.ts:431`) is
given to `wing_lab_meet`, `wing_batch47`, `wing_vaults_stop`, `wing_breach_alarm`, `wing_breach_hide` and
`wing_lobby_fire`. Together with D1, nothing of Josh's can talk over or lock against another of his scenes. A test
asserts that every Episode 2 sequence with a `playerControl` lock is in the group.

The queued scene's flags must still be checked when it is dequeued (task 1.3 verifies this). If it does not start,
the trigger re-arms as in D1.

**As built (group 1).** Before this change a dequeued scene always started as if forced, so neither its flags nor its
`once` were checked again. Now `SequenceManager` remembers how each queued scene was started. A forced start (debug,
code) still starts as it is. A scene an event reached is decided again when its turn comes: its `unless` set drops it,
its `requires` cleared drops it and re-arms its trigger, and one a one-shot level trigger reached (without `anywhere`)
also needs the player in that trigger's room, else the trigger re-arms. Episode 1's queued scenes (the `rails` group:
`sec_glass` has `anywhere`, the others come from bus events whose flags do not change while they wait) start as before. The D2 test covers the files of Josh's act from the lab to the fire (`wing_lab`, `wing_vaults`,
`wing_breach`): every scene there that locks movement must be in `wing_story`, and the group is exactly the six named.
The earlier and later locking scenes (`wing_arrival`, `wing_comms_call`, `wing_josh_light_lock`, `wing_josh_death`, Jay's
act) are outside this change's scope (non-goal: Josh's act after the fire) and are not in the group. Because the scenes
queue, `wing_breach_alarm` (started by the stop's last step) now starts the moment the stop ends, and the hiding waits
for the alarm to end if Josh reaches the lab first.

### D3. Neil's intro, and the Bio-Synthesizer card

[Proposed] lines, re-recorded with Neil's pinned voice and model (Fenrir, `gemini-3.8-flash-tts`, one request per line,
per `docs/voice-casting-standard.md`):

- `wing_neil_machine`: "This is the BS-03. Three-chamber equilibrium synthesis. The catalyst only forms if all three
  volumes sit on the line."
- `wing_neil_valves`: "I've been chasing equilibrium on this batch for six weeks. It drifts every time. Maybe it just
  needs fresh hands."

Josh's reply `wing_josh_batch` ("Three years on this catalyst. I think I can manage.") still fits and is kept.

The card is a new `PromptId` `synthesizer` in `src/ui/tutorials.ts`. It is `spotlight: true`, titled
"Bio-Synthesizer", with [Proposed] items:

| Heading | Detail |
|---|---|
| Goal | Bring all three chambers to the same volume. The reactor fires when they match. |
| Pouring | Liquid only flows into a neighbouring chamber, until the source is empty or the other is full. |
| Controls | Aim at a switch and click, or press 1–4. R resets. E steps back. |

`ChemOperate` emits `chem:operating {id}` once its glide-in ends. `TutorialPrompts` triggers `synthesizer` on the
first one. The queue already obeys the tutorial-prompts setting. The card is dismissed by `interact` and does not
pause the glide-out logic.

### D4. The guards' stop, shorter

The lock ends after `wing_kerrigan_wait`. The `playerControl reset` moves before the `call` tag. Kerrigan walks back at
1.6 m/s (no `wait` for the lines) and his radio call plays with control returned. The objective, flag and checkpoint
steps follow the reset, as now. `wing:vaults_waiting` still fires after the grumble.

### D5. The guards go east, jogging, and leave unseen

**Pruitt.** At the beeps the sequence emits `screen:state {id: "w2_jugg_tele", state: "fault"}`. The W2 juggernaut
telemetry screen gets the id `w2_jugg_tele`. `specimenScreen.ts` gains a `fault` state: the trace drawn flat, the readout
and frame red, "SIGNAL LOST" blinking. The restore and Jay-state sequences re-emit it whenever `wing_vaults_done` is
set.

Pruitt then does the following, with no movement lock:

1. Flag `wing_guards_east` shows a W5c `invisible_wall` across `D_W5c_keeper`'s opening (kit `invisible_wall`, as in
   `W7.json`; `hiddenWhen: "wing_hid"`).
2. `D_W2_W5c` and `D_W5c_keeper` are opened by the script.
3. Pruitt jogs (speed 3.0, accel 6) along a new walk `guard_east` (W2 post → `D_W2_W5c` → W5c → `D_W5c_keeper`) to a
   W10 anchor `guard_keeper`, the last leg with `whenUnseen: true`.
4. `D_W5c_keeper` returns to `locked` and he is despawned.

**Kerrigan.** The alarm's lock now runs from `wing_pruitt_scream` to `wing_kerrigan_lab`. The PA (`wing_pa_breach`)
runs in a `parallel` with the sirens and lights rather than before Josh's line. Kerrigan then runs the same route at
3.4 m/s, accel 8. Control returns as he starts running: the wall stops Josh following.

`D_W2_W5c` goes back to `closed` after both guards have gone. Josh may still read the papers.

**Alternatives.** Keeping the lobby route and only hiding the pop was rejected: the lines send Pruitt to the keeper's
hatch.

**As built (group 3).**

- The fault is a module-level state in `specimenScreen.ts` (`setSpecimenScreenState`), set by a session subscriber to
  `screen:state` (the `emit` action carries it; no new action) and cleared when a session starts. The restore sequence
  re-emits it. Jay's states need no re-emit of their own: every Jay jump and load plays `wing_breach_restore`.
- The invisible wall shares the player's colliders with the NPCs, so a wall standing across the hatch would block the
  guard too. `wing_guards_east` is therefore set only once the guard is through (just before the door locks) and cleared
  before Kerrigan's run; both doors are opened at the start of each run so the guard never meets a closing leaf.
- The last leg is a real jog through the open hatch door, not a `whenUnseen` placement: `whenUnseen` teleports the NPC
  to its target the moment he is unseen, and leaves him standing in view when he is not, which is worse than the walk.
  The guard is despawned 1.5 s after the hatch door has locked, behind it, so he is never removed in view.
- The alarm's lock now starts at the scream and ends after `wing_kerrigan_lab`; the PA is still the first branch of the
  analysts' `parallel` (group 4). The objective and `cp_wing_breach` come with the release, while Kerrigan is still on
  his way out (a load removes both guards), and the lab hiding, if Josh reached the lab already, waits in its queue for
  Kerrigan's exit (`wing_story`). `wing_kerrigan_radio_gone` was re-recorded 2026-12-05 and its tail trimmed 0.05 s after
  his last word.
- Pruitt's blood is three `blood_decal` props in W10 by `D_W5b_keeper` (the hatch the Specimen Vault is entered by);
  the pre-existing `wingBreach.test.ts` failure (`sfx propMetal`, a sound the hide never played) was a stale name and is
  fixed.

### D6. Kerrigan dies, and the guards' remains

[Proposed] `wing_kerrigan_radio_gone` becomes: "Theo's gone. There's just blood back here. The hatch is open, it went
back in through the—". The recording is cut off. The sequence then plays `r16MonsterRoar` unpositioned (as heard over
his radio) and `intercomStatic`, and the radio goes dead. It is re-recorded with Kerrigan's pinned voice and
model (Sadaltager, `gemini-3.8-flash-tts`), direction "whispering into a radio, frightened, cut off mid-word".

Kerrigan's body stays where the spec puts it, in W5b beside the forced door (he followed it into the vault). Pruitt is
killed at the keeper's hatch and dragged north. W10 gets `blood_decal` props by `D_W5b_keeper`: a pool, a spray and a
drag smear through the hatch. They are `shownWhen: "act_jay"` and follow the dressing standard's wall offset.

### D7. The analysts take cover

A new shared pose family `src/data/poses/cower.json`, listed in `src/data/poseFiles.ts`, holds `cowerDesk_0` and
`cowerDesk_1`. Both are a deep crouch, head down, forearms over the head, one shoulder to the desk side. The names are
added to the `npcAnim` list in `src/ai/npcActor.ts`.

At the PA step, a `parallel`:

1. Each analyst moves off their chair (`npcMoveTo` speed 2.6 to new W4 anchors `hartley_cover` / `petrakis_cover` on
   the desks' east side, away from the window), playing `panic_brace` for about 0.8 s.
2. They then take `cowerDesk_0` / `cowerDesk_1`.

Leaving the seat frees it (scene-presence "Walked away"). `wing_breach_restore` places them at those anchors in the
pose when `wing_breach` is set and `wing_office_dead` is not.

As built (group 4): `cowerDesk_0` is a squat on both feet with the forearms crossed over the back of the head (Hartley);
`cowerDesk_1` is down on the right knee with the right forearm over the head and the left hand at the raised knee
(Petrakis). Both are also in `WORK_POSES`, so the cowering bodies are not pushed apart. The anchors are
`petrakis_cover` [97.8, 0, 69.95] yaw 285 and `hartley_cover` [97.65, 0, 70.9] yaw 255, just east of the desk block's
side panel (x 97.26), facing east with their backs to it. In the `parallel`, each analyst's branch is a one-pass
`loop`: `panic_brace`, 0.8 s, then `npcMoveTo` at speed 2.6 with `settle` set to the cower pose. Hartley starts
0.4 s after Petrakis so they don't move as one. The PA `say` is the parallel's first branch, which group 3 can rework.
The restore uses `npcMoveTo` with `instant: true` and `settle` in an `else` of the existing `wing_office_dead` `if`,
not a re-spawn. The poses were checked on `office2` and `botanist2` in the pose bench (`sandbox/poses.html?models=`)
rather than the cast motion sandbox, because neither body is a named cast member with a motion profile.

### D8. The deaths are heard through the wall

There is a new step option `through: "wall"` on `say` and `sfx`. The host plays the sound positionally at its source,
with straight-line distance falloff, and one fixed wall muffle in place of the voice path or the sealed-glass occlusion:
a low-pass at 900 Hz and ×0.55 gain, the same for voices and effects. Each voice line also gets `gain: 1.6` so it sits
above the effects.

The kill in `wing_breach_hide` becomes:

1. `wing_petrakis_vent`.
2. `ventCoverBurst`.
3. One `parallel`:
   - `wingOfficeThrash` (new, about 8 s);
   - `stalkerCatchRoar`;
   - `wing_hartley_scream`;
   - `wing_petrakis_scream` (new, once the clips exist);
   - two `stalkerBodyCrunch`;
   - `chairScrape`.
4. `wing_petrakis_cut` near the end.

Every step is marked `through: "wall"`.

**The new sounds** go in `src/audio/sounds/wing.ts` and are generated with `npm run ambience:generate`
(`docs/audio-assets.md`). [Proposed] prompts:

| Sound | File | Prompt |
|---|---|---|
| `wingOfficeThrash` | `public/assets/audio/ambience/oneshot-wing-office-thrash.mp3` | Violent creature tearing apart a small office: steel desks slammed and overturned, chairs hurled into walls, monitors and glass shattering, metal shelving collapsing, wet heavy impacts, a large predator's snarls and a roar, chaotic and continuous for eight seconds. |
| `wingLobbyDeskSmash` | `public/assets/audio/ambience/oneshot-wing-lobby-desk-smash.mp3` | A huge creature crushing a steel security desk, monitors exploding, live wiring arcing and crackling with a buzzing short that fizzes out. |

**As built (group 5).**

- `through` is an option of `VoiceOptions` (engine) and of `SayOptions` (speech). `throughWall()` in `occlusion.ts` gives an
  effect the 900 Hz / ×0.55 treatment and turns world occlusion off; `throughWallVoice()` gives a voice the same pair
  from the session's `hearing` function (the panner supplies the distance falloff for both), and is `audible` always.
- The kill's steps are in one `parallel`: the thrash, the roar and Hartley's scream (an `overlap` line, so it sits beside
  the effects, not behind another line on the sequence's channel) start together; a loop times the crunches and the chair,
  and another delays Petrakis's last words to 5.4 s, over the thrash's tail. The bodies are laid down after the parallel.
- ElevenLabs's one-shot generations fade out after about 4.5 s whatever the prompt asks. `wingOfficeThrash` is therefore
  a 0.5 s crossfade of two generations of the same prompt, 8 s long, with a lull at about 3 s. The desk smash is a single
  generation (about 2 s of sound in a 4 s file).
- The aftermath's snarl and duct scrape in W4 are `through: "wall"` too, so no sound of the kill is unmuffled. The
  restore puts the lobby light back to `flicker` between the smash and the fire.

**As built (group 7).** `react_petrakis_scream_01.mp3` is 1.46 s after the leading silence is cut (the original is 1.61 s), lowered 7 dB
(mean -17.6 dB, peak -7.3 dB) to sit with Priya's and Voss's screams, into a -1 dB limiter. `wing_petrakis_scream` plays
0.5 s into the thrash as an `overlap` line, so it sits beside Hartley's scream; Petrakis's last words follow at 5.4 s.
The `CREDITS.md` row says "source page not recorded".

**As built (group 8, browser).** The first-use Bio-Synthesizer card never opened in the browser: the close-up locks the
body, `Player.onRails` is true while `move` is locked, and the tutorial queue holds every card while the player is on
rails. `session.ts` now counts the player as on rails for the tutorials only when the bio-synthesizer is not being
operated (`chemOperate.operating`). On a fresh profile the generic Interact card comes first, then the Bio-Synthesizer
card over the close-up; `E` closes it without stepping back, and a second operation shows no card. In the vault scene
the player's movement is locked for about 26 s (the six lines of the stop) and about 23 s at the alarm (Pruitt's scream
to Kerrigan's order); both are the conversation itself, and Kerrigan's and Pruitt's walks run with control returned.

**The screams** are recordings, not TTS (`docs/voice-casting-standard.md`: screams are recordings). The user decided
on them on 2026-12-05:

- **Petrakis**: the user-supplied `freesound_community-man-screaming-6958.mp3`. It is a Pixabay download, mono,
  48 kHz, 1.61 s, and is in the user's Downloads folder.
  - It is copied to `public/assets/vo/react_petrakis_scream_01.mp3`, made mono at 44.1 kHz, with leading silence
    trimmed and level-matched to the other reaction clips into a −1 dB limiter.
  - It is the only clip in the pool of a new line `wing_petrakis_scream`: speaker `crew_petrakis`, text "[screaming]",
    emote `scream`, channel `local`.
  - It gets a `CREDITS.md` row in the same form as the other `freesound_community` Pixabay clips: Pixabay Content
    License, no attribution required, credited anyway. The source page link is added if the user gives it; otherwise
    the row says "source page not recorded", like the `zombie choking` row.
- **Hartley**: Priya's existing screams, with no new file. `wing_hartley_scream`'s pool becomes
  `react_priya_scream_02.mp3` and `react_priya_scream_03.mp3`.
  - Episode 1 plays these two only over the radio (`slice01.json`), never in a room, and Episode 2 does not use them.
  - The `react_priya_cutoff_*` clips Hartley uses today are dropped from her pool.
  - [Proposed] Only `react_priya_choke_01.mp3` is referenced nowhere, and it is a choke, not a scream, so it is not used
    here.
- `react_petrakis_scream_01.mp3` is listed in `CREDITED_REACTION_CLIPS` in `scripts/vo-reactions.ts`, so no batch
  overwrites it.

### D9. The juggernaut starts the fire, and the fire never locks

**During the hide.** After the lobby door is forced, `wingLobbyDeskSmash` plays at `anchor:wing_fire_core` before the
roar. `W1`'s light goes to `flicker`.

**The objective.** [Proposed] `obj_wing_trail` now reads "Security Lobby: get out north through the lobby".

**`wing_lobby_fire` has no `playerControl` or `playerLookAt`.** On `wing:lobby_approach` (the existing W2 box, 4.5 m or
more short of the door, so the door is ahead of Josh):

1. Ignite, desk first, as now.
2. The door goes `sealed` 0.6 s later, so the shutter falls while he is still short of it.
3. The PA, then Josh's line.
4. The objective switches to `obj_wing_freight`, with its unlock and checkpoint.

## Risks / Trade-offs

- **[Risk]** Re-arming changes behaviour for every held trigger. → All existing Episode 1 held sequences are opted out
  (D1), and `script.test.ts` covers held, re-armed and anywhere triggers.
- **[Risk]** `whenUnseen` never fires if Josh stares at the door. → The last leg is behind `D_W5c_keeper`, which closes
  after the guard passes. A 6 s fallback despawns him once the door is closed.
- **[Risk]** A louder through-wall kill may clip with the alarm. → Check it in the browser at the lab door and the lab's
  far end. Tune the gains, not the muffle.
- **[Risk]** `dialogue/wing_breach.json` has another agent's uncommitted edits. → Edit on top of the working tree, and
  stage only this change's hunks (memory: shared git index).

## Migration Plan

Old saves: `cp_wing_vaults` and later restore through the restore sequences, which now place the analysts and the
fault screen. Nothing else is migrated. Rollback is reverting the change's commit.
