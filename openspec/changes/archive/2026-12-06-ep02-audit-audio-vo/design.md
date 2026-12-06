# Design: Episode 2 audit, audio and VO notes

## Context

The notes touch five scenes that already exist as data: the baked cold open call (`scripts/cold-open-bake.ts`,
`coldOpenCall.json`), the breach heard from the synthesis lab and the lobby fire (`sequences/wing_breach.json`), the
freight Cutscene 2 beats (`src/world/setpieces/freightStorage.ts`, `revealBeats`), the Sector Comms Post and the R16c
end (`sequences/wing_death.json`), and the Security Room scene (`cinematic/security_room.json`). The user was asleep
and asked for decisions to be made and recorded here. Two parallel changes run at the same time: `ep02-audit-fixes`
(props, lights, objectives, office scientists, Neil, Kerrigan, flashlight removal, red light at the call cut-off,
Stalker ambient removal) and `ep02-mezzanine-pause` (a pause bug in the mezzanine). This change keeps out of their
areas.

## Goals / Non-Goals

**Goals:** carry out audit notes 1, 13, 14, 15, 16, 19, 20 and 21 as the user worded them.

**Non-Goals:** the flashlight (the `wing:no_light` emit and `wing_josh_light_lock` stay as they are for
`ep02-audit-fixes` to remove); the call cut-off's lighting; any room's props or lights; the pause bug.

## Decisions

**D1. The cold open is slowed as a whole, after the join.** `Bake` gets `stretch`, an atempo applied to the joined call
before loudnorm, and the cue times are divided by it. Episode 2's is 0.8, so every voice, pause and dropout is 1.25 times
as long and the subtitles stay in step exactly (14.57 s -> 18.20 s). Slowing only the voice fragments (lower per-fragment
tempo) was rejected: the user asked for the 20% on the whole render with times x1.25, and the static would then be out of
proportion. The cold open's timeline already follows `call.duration`, so nothing else moves.

**D2. The throw's roar is `r16MonsterRoarBlackout`.** Episode 1's ending plays `r16MonsterRoar` then the louder
`r16MonsterRoarBlackout` (gain 4.8); the second is the one the user means. It replaces the plain roar on the `carts` beat,
placed at `jugg_step_1` up the spine (a sequence sound is never occlusion-muffled, so it carries down the spine with only
distance falloff) at gain 4. The cart and case impacts go up: `propCartCrash` 2.3 -> 4.2 and 1.9 -> 3.4, `propThud`
1.45 -> 2.4.

**D3. Heins's lab call is one radio line in `dialogue/wing_breach.json`.** `wing_heins_override`, speaker `chief`,
channel `radio`: "This is Chief Heins, to anyone still in the research wing. I'm overriding the locks from here. I've
opened every door I can. If you can hear this, get out through the north door. Now." No codename; "the north door" as
the user wrote it (the objective already names the Security Lobby). It plays after the quiet spell (6 s -> 3 s, then
the line), and the door unlock, `doorUnlocked`, the north objective and the checkpoint follow it. A load after
`wing_trails` skips it (the sequence is `unless: wing_hid` gated and does not restart), so no restore change is needed.

**D4. The lobby explosion is an ElevenLabs one-shot plus a cosmetic debris burst.** New sound `wingLobbyExplosion`
(ambience generator, `wing.ts`): a gas-line blast in a small room through an open doorway. The `wing_lobby_fire` sequence
opens with it, a 0.55 shake over 1.1 s (was 0.18 over 0.5 s), a `fx:debris` burst from the doorway toward the spine and a
strong `light:sparks` burst at the door, then the existing ignition and the seal 0.6 s later. The debris is a new
`DebrisBurst` (`src/render/fx/debrisBurst.ts`): one GPU `Points` system of dark, square chunks and a few glowing embers
thrown ballistically in a cone along a direction, resting on the floor height under the doorway and fading out after a
few seconds, the same pattern as `Sparks`. It is not physics: it never touches the player and costs no step time. Real
props thrown with `propThrow` were rejected because they would mean placing props in the lobby, which is
`ep02-audit-fixes`'s area, and the lobby burns behind a sealed door. A skipped `fx:debris` or `light:sparks` emit draws
nothing (`SKIPS.emit`), and `session.ts` draws neither outside `playing`, so a load never replays it.

**D5. The hoist noise is an ElevenLabs one-shot; the Stalker roars with `stalkerDistractRoar`.** New sound
`freightHoistLurch` (`freight.ts`): a heavy industrial cargo lift lurching into motion, motor whine, gearbox clunk, chain
and steel grinding. At `R_HOIST` it plays at `HOIST_SOUND_AT` at gain 3.2 with the hall's echoes, over the existing
`winchClunk`, and the `stalkerSnarl` at the glass is replaced by `stalkerDistractRoar` (the roar it already gives when
something draws it) from its head, aimed the way it turns. Only that beat's sound calls change; the timing, the head snap
and the vault are untouched, to stay clear of `ep02-mezzanine-pause`.

**D6. The comms post's orders, and where Josh waits.** Josh waits in the Sector Comms Post itself: `D_W0_W6` stays
locked (as it already is until the scene ends) and `D_W7_perim` locks behind Heins, so "stay put" is literal and nothing
new is needed to hold him. Lines (all `local` in the room, then `radio`):

- `wing_heins_wait` (chief, local): "Burrill, stay put and wait for my call. I'm unlocking decon through to the Arrival
  Concourse from the perimeter."
- `wing_josh_wait` (josh, local, whisper): "Okay. Waiting."
- `wing_heins_radio_close` (chief, radio): "Almost there... hold on."
- `wing_heins_radio_open` (chief, radio): "Done, decon's open. Go, Burrill, now!"

The destination is "the Arrival Concourse", the formal name of `R16b` (room `name`), where Josh dies; no codename is
spoken. After Heins is despawned: 2.5 s, the first radio line, 2.5 s, the second, then `wing_comms_done`, the unlock, the
objective and `cp_wing_comms` as before. `wing_heins_split_02` and `wing_josh_split` are retired (removed from the
dialogue file; their recordings kept, as other retired lines are). The `wing:no_light` emit stays between Heins's order
and Josh's answer, where it was, for `ep02-audit-fixes`.

`obj_wing_dispatch`'s title no longer says to wait in the dark: "Arrival Concourse: go through decon to the concourse
door". Only that one entry of `objectives.json` changes.

**D7. The R16c end is tightened, the growl rule kept.** In `wing_josh_death`: the unlock click waits 0.3 s (was 0.6)
before the door opens, the relief starts 0.7 s after it opens (was 1.3), and the black holds 1 s before Jay is placed
(was 1.5). The growl-to-hush span stays at least 2.6 s (the growl's takes are 2.5 s and the spec wants a one-to-two
second hold before the black).

**D8. The cut-off loses Jay's shout and its long gaps.** `wing_cut_jay_01` is removed from the sequence and the dialogue
file (its recording kept). The voices wait 2.6 s after Okafor's "Find a door!" (was 4.2), the door blow comes 3.6 s after
the roar (was 5.4), and the card 0.8 s after the static (was 1.2).

**D9. The Security Room hail.** New line `secroom_heins_05` (chief, radio) in `dialogue/security_room.json`, text as the
user wrote it. `secroom_heins_04` ("...Danny?") is in use again. Both are `prelude.lines` cues, timed from the first
shot: the hail at 0.6 s, "...Danny?" 2 s after the hail ends (measured from its recording). If they do not finish inside
the 12 s opening move, the move is lengthened by whole bars of TAG FM 1 (2 s each, its keys scaled), so `fitPrelude`
still snaps the last shot's end, and the cut to black, to the same downbeat offset as before. The validator already
rejects a cue starting after the shots end.

As built: the hail's take ran 16 s with a 7 s dead pause before its last "Novak."; it is re-cut to 9.19 s. The hail
plays at 0.6 s (gain 0.8) and ends about 9.8 s; "...Danny?" (0.56 s) at 11.9 s (gain 0.65), ending about 12.5 s. That
overruns 12 s, so the opening move is lengthened by exactly one bar, 12 -> 14 s (its last key at 14), and Priya's
hallway walk starts a bar later too (13 -> 15 s), so she is where she was in every later shot. The prelude is 27.8 s
(limit 30). The `securityRoom.test.ts` checks of the roll's call now count only the roll's calls, since the prelude has
calls of its own.

**D10. VO is recorded with the existing pipeline.** `scripts/vo-generate.ts --ids ... --apply`, one request per line,
each speaker on their pinned model (Heins: Kore on 3.1 with her pinned General American accent; Josh: Iapetus on 3.1),
word-checked; `scripts/vo-takes.json` records the takes. `docs/voice-casting-standard.md` gets the new lines in Heins's
and Josh's rows and notes `secroom_heins_04` used again and the retired lines.

## Risks / Trade-offs

- `wing_death.json` and `wingDeath.test.ts` are also edited by `ep02-audit-fixes`. Edits here are line-local, and the
  commit stages only this change's hunks where the other change's hunks are present.
- The `research-wing` requirement "Heins leaves and Josh's flashlight is disabled" is MODIFIED here and may be modified
  by `ep02-audit-fixes` too; whichever syncs second must merge the wording (this change keeps the flashlight sentence).
- Loudness of the new one-shots and gains is set by ear-less judgement in a headless session; the user should listen
  on the next playtest (jumps `josh_hide`/breach, lobby fire, freight reveal, `josh_r16c`, the ending).
