# Tasks

**Recommended model and effort per group:**

| Group | Model, effort |
|---|---|
| 1 (trigger engine) | Opus, high |
| 2 (lab and card) | Sonnet, medium |
| 3 (guards) | Sonnet, high |
| 4 (cower pose) | Opus, high |
| 5 (through-wall audio and sounds) | Sonnet, high |
| 6 (fire) | Sonnet, medium |
| 7 (screams) | Sonnet, low |
| 8 (integration) | Sonnet, medium |

Run only the test files you touch (AGENTS.md, Shared Machine). Browser checks use your own
`npm run playtest:serve` copy with `?level=research_wing&debug&slot=scratch` and the jumps in `docs/PLAYTEST.md`.

## 1. Held triggers and story scenes (engine)

- [x] 1.1 Implement D1 and cover it with new `src/script/script.test.ts` cases:
  - record the firing trigger's id with each held sequence in `src/script/runtime.ts`;
  - start the sequence on release only if the player is in that trigger's room, otherwise drop the hold and call a new
    host `rearmTrigger(id)` (`src/world/level.ts` clears `fired`);
  - add an optional `anywhere` field to the trigger schema (`src/script/schema.ts`, `src/script/types.ts`).

  Verify with these cases: start in the room, re-arm when outside then fire on the next entry, `anywhere` starting from
  elsewhere, and `unless` set while held.
- [x] 1.2 Add `"anywhere": true` to every Episode 1 sequence that a one-shot level trigger starts and that has a
  `requires` flag, so Episode 1 is unchanged. Verify with a test that lists them and asserts the field, and with
  `npm test -- src/script/script.test.ts src/world/labWing.test.ts`.
- [x] 1.3 Put `wing_lab_meet`, `wing_batch47`, `wing_vaults_stop`, `wing_breach_alarm`, `wing_breach_hide` and
  `wing_lobby_fire` in `exclusive: "wing_story"`, and confirm a dequeued scene re-checks its `requires`/`unless` flags
  (fix in `runtime.ts` if it does not). Verify with a `researchWing.test.ts` assertion that every Episode 2 sequence
  with a `playerControl` lock is in the group, and a script test that a queued scene whose `unless` became set does
  not start.
- [x] 1.4 Verify with a `wingVaults.test.ts` case: Josh enters `wing_vault_desk` before Batch 47, `chem:solved` fires
  with him in W3, `wing_vaults_stop` does not run, and it runs on his next entry into the trigger.
- [x] 1.5 Browser check (`josh_lab` jump): walk through the vault desk to the lab, solve the BS-03. Neil and Voss speak
  alone, nothing locks or turns the view, and walking back to the guards starts the stop.

## 2. Neil's intro and the Bio-Synthesizer card

- [x] 2.1 Rewrite `wing_neil_machine` and `wing_neil_valves` in `src/data/episodes/ep02/dialogue/wing_lab.json` (D3),
  re-record both with `node --experimental-strip-types scripts/vo-generate.ts --ids wing_neil_machine,wing_neil_valves
  --apply` (Fenrir, `gemini-3.8-flash-tts`, one request per line), and update `scripts/vo-takes.json` and Neil's row in
  `docs/voice-casting-standard.md`. Verify: the Episode 2 VO test passes, no line in `wing_lab.json` contains a move
  count (a `wingLab.test.ts` assertion), and the clips have been listened to.
- [x] 2.2 Add the `synthesizer` spotlight prompt to `src/ui/tutorials.ts` (D3), emit `chem:operating {id}` from
  `src/app/chemOperate.ts` when the glide-in ends, and trigger the prompt from it in `src/ui/tutorialPrompts.ts`. Verify
  with a tutorials test: the card queues on the first `chem:operating` under "First time only", not on the second, and
  never under "Off".
- [ ] 2.3 Browser check: the card opens over the close-up on first use, closes with [E], and does not return.

## 3. The guards: shorter stop, east route, Kerrigan's death

- [x] 3.1 Move `wing_vaults_stop`'s `playerControl reset` to after `wing_kerrigan_wait`, and walk Kerrigan back at
  1.6 m/s with control returned (D4). Verify with a `wingVaults.test.ts` assertion that the lock ends before the
  `call` tag and that `wing:vaults_waiting` still fires after the grumble.
- [x] 3.2 Add a `fault` state to `src/world/kit/specimenScreen.ts`, driven by `screen:state {id, state}`, give the W2
  juggernaut telemetry screen the id `w2_jugg_tele`, emit `fault` at the beeps, and re-emit it in the restore and Jay
  state sequences (D5). Verify with a kit test that the fault state redraws flat and red, and a `wingBreach.test.ts`
  assertion that the beeps emit it.
- [x] 3.3 Author the east route:
  - W2 walk `guard_east`;
  - W10 anchor `guard_keeper`;
  - a W5c `invisible_wall` across `D_W5c_keeper`, `shownWhen: "wing_guards_east"`, `hiddenWhen: "wing_hid"`;
  - rewrite `wing_breach_alarm`'s Pruitt leg: no lock, doors opened and relocked, jog 3.0 m/s with accel 6, the last
    leg `whenUnseen`, a 6 s fallback once the door has closed, then despawn.

  Verify with `wingBreach.test.ts` assertions: no `playerControl` in Pruitt's leg, his speed is at least 2.75, he never
  goes through `D_W1_W2`, and `D_W5c_keeper` ends locked. Also verify `wallClearance`/`researchWing` tests pass.
- [x] 3.4 Shorten the alarm lock to `wing_pruitt_scream` through `wing_kerrigan_lab`, move the PA into a `parallel`
  with the sirens, and send Kerrigan the same way at 3.4 m/s with accel 8, unseen, returning control as he starts to run
  (D5). Verify with a `wingBreach.test.ts` assertion that the lock spans only those steps, and in the browser that he
  never vanishes on screen (jump `josh_vaults`, wait for the alarm).
- [x] 3.5 Rewrite `wing_kerrigan_radio_gone` (D6) on top of the uncommitted working-tree edits in
  `dialogue/wing_breach.json`, add its roar and `intercomStatic` cut-off in `wing_breach_hide`, and re-record it
  (Sadaltager, `gemini-3.8-flash-tts`). Verify: the VO test passes, the clip ends cut off, and its row in
  `docs/voice-casting-standard.md` is updated.
- [x] 3.6 Add Pruitt's blood at the keeper's hatch in `W10.json` (`shownWhen: "act_jay"`) (D6). Verify with a
  `wingJayPass.test.ts` assertion and a browser check with the `jay_keeper` jump.
- [x] 3.7 Update `docs/PLAYTEST.md` where it describes the guards leaving north. Verify by reading the section against
  the new route.

## 4. The analysts take cover

- [x] 4.1 Author `src/data/poses/cower.json` (`cowerDesk_0`, `cowerDesk_1`), list it in `src/data/poseFiles.ts`, and add
  both names to `npcActor.ts`'s `npcAnim` list (D7). Verify: the pose-loading tests pass with no duplicate names, and
  the poses look right on `office2` and `botanist2` in the cast motion sandbox (`docs/cast-motion-sandbox.md`).
- [x] 4.2 Add W4 anchors `hartley_cover` and `petrakis_cover`, the panic-and-cover `parallel` at the breach PA, and the
  cover placement in `wing_breach_restore` (D7). Verify with `wingOffice.test.ts`/`wingBreach.test.ts` assertions,
  and in the browser (jump `josh_vaults`, wait for the alarm, watch through the glass; then load `cp_wing_breach`).

## 5. Deaths through the wall, and the new sounds

- [x] 5.1 Add `through: "wall"` to the `say` and `sfx` step schemas and implement it in `src/script/gameHost.ts` and the
  voice player: straight-line distance, a 900 Hz low-pass and ×0.55, never muffled within 0.6 m (D8). Verify with
  `gameHostSfx.test.ts` and voice-player tests that voice and sfx get the same filter and gain, and that unmarked steps
  are unchanged.
- [x] 5.2 Add `wingOfficeThrash` and `wingLobbyDeskSmash` to the ambience generator's manifest and
  `src/audio/sounds/wing.ts`, then generate them with `npm run ambience:generate -- --id <id>` (D8 prompts,
  `docs/audio-assets.md`). Verify: the files exist, the sounds test resolves both names, and you have listened to them.
- [x] 5.3 Restructure the kill in `wing_breach_hide` into the D8 `parallel`, mark every step `through: "wall"`, give
  the analysts' lines `gain: 1.6`, and add `wingLobbyDeskSmash` plus `W1` `flicker` after the lobby door is forced (D9).
  Verify with a `wingBreach.test.ts` assertion that every step of the kill is through the wall, and in the browser
  from inside W3 (jump `josh_breach`): every line is clearly heard, muffled alike with the thrash.

## 6. The lobby fire without a lock

- [x] 6.1 Change `obj_wing_trail`'s text (D9) and remove `playerControl` and `playerLookAt` from `wing_lobby_fire`, with
  the door sealing 0.6 s after ignition. Verify with a `wingLobby.test.ts` assertion of no lock or look steps and the
  objective switch, and in the browser (jump `josh_trails`): the fire flares at the desk ahead, the shutter falls before
  Josh reaches it, then the PA, then the freight objective, with no loss of control.

## 7. The analysts' screams (D8)

- [ ] 7.1 Wire the screams:
  - Copy `C:\Users\justi\Downloads\freesound_community-man-screaming-6958.mp3` to
    `public/assets/vo/react_petrakis_scream_01.mp3` (mono, 44.1 kHz, leading silence trimmed, level-matched into a
    −1 dB limiter).
  - Add `wing_petrakis_scream` with that clip to `dialogue/wing_breach.json`, on top of the uncommitted edits there, and
    to the kill's `parallel`.
  - Point `wing_hartley_scream` at `react_priya_scream_02.mp3` and `react_priya_scream_03.mp3`.
  - List the new clip in `CREDITED_REACTION_CLIPS` and give it a Pixabay `CREDITS.md` row like the other
    `freesound_community` clips.

  Verify: the Episode 2 VO and credits tests pass, and a browser listen in W3.

## 8. Integration

- [ ] 8.1 Play from `josh_lab` to the freight door in one session. Verify there is no overlapping dialogue, no lock
  longer than the lines aimed at Josh, no NPC vanishing in view, and the loads `cp_wing_vaults`, `cp_wing_breach`,
  `cp_wing_trails` and `cp_wing_fire` restore the new states.
- [ ] 8.2 Run `npm run typecheck` and the touched test files. Verify both pass.

## Workflow follow-up

- Sync the delta specs and archive the change once group 7 is done or explicitly deferred.
