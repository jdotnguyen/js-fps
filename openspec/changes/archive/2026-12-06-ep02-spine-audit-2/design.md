# Design: Episode 2 spine audit, second pass

## Context

Three audit notes on the research spine (`W2`) and the breach heard from the synthesis lab (`W3`). The data lives in
`rooms/W2.json` and `sequences/wing_breach.json`; the previous passes are `ep02-audit-fixes` and `ep02-audit-audio-vo`
(both archived 2026-12-06). Another agent has uncommitted edits in `wing_breach.json` (the lobby fire's step order);
this change touches other steps only and commits only its own hunks.

## Goals / Non-Goals

**Goals:** a warm spine with the guards well lit; a thump that cuts Pruitt off; an audible roar with a shake on the
carts beat.

**Non-Goals:** Kerrigan's own cut-off (`wing_kerrigan_radio_gone`), the earlier roar at the Specimen Vault's door, the
spine's alarm and dying light patterns, any other room.

## Decisions

**D1. Every spine light takes the existing warm white `#ffd9ac`.** Four of the nine ceiling lights were already
`#ffd9ac`; the other five (`#d6e6ee`, `#cfe4f0`) change to it. Intensities, ranges and shafts are kept. The twelve red
siren lights are emergency lights, not part of the spine's lighting, and stay red.

**D2. A slotted `pendant_light` in front of each vault door.** The guards stand with their backs to the bulkheads
(`kerrigan_post` 89.45, 60; `pruitt_post` 82.55, 56) between the ceiling fixtures, so each gets a lamp of its own,
hung 1.4 m out from the wall in front of his door, so the pool falls on his front and not only his head:
`pendant_light` with `slots: true` at (88.6, 60) and (83.4, 56), ceiling 4.5, drop 1.5 (bulb about 2.95 m up, clear of
the bulkhead frame and of heads), the same prop Hale's lamp in the
docking bay uses. Their `pendant` slots are claimed by two warm (`#ffd9ac`) shadowed lights, `spine_l_kerrigan` and
`spine_l_pruitt`, intensity 30 (a first try at 14, then 22, left Kerrigan dim in the headless screenshots) and range 6, so the pool lands on the guard and the door behind him. A pendant slot
shines down (its cone) by default, which is the "aimed down" the note asks for. Both follow the room's light patterns
(alarm, flicker, dying) like the rest. A wall lamp mounted above the door was considered; no wall-lamp kit offers a
light slot without new code, and the pendant reads the same from the spine.

**D3. Pruitt's thump is `juggernautStep`, the juggernaut's own heavy footfall, timed to the end of his take.** There is
no separate "thump" sample; the juggernaut's touchdown (`juggernautStep`, the gait sound Episode 1 and the R16c death
use) is its heavy thump. It plays non-positional at gain 3.2 (twice the R16c steps) so it reads clearly over the radio
channel wherever Josh stands. `wing_pruitt_scream.mp3` is 3.26 s and its voice runs to about 3.25 s, cut hard (no
trailing silence). The radio channel starts a take 0.07 s after the squelch, so the voice stops about 3.32 s after
the line starts; `say` itself resolves only after the closing squelch's tail (+0.16 s) and the next frame, about 0.1 s
late. So the beat becomes a `parallel`: one branch waits for `speech:started` of `wing_pruitt_scream`, waits 3.3 s and
plays the thump; the other says the line. The waiting branch is listed first so it is listening before the line can
start (a parallel starts its branches in order, synchronously). The waitFor has a 3 s timeout, so a dropped line still
gets its thump. The `alarm` tag moves onto the parallel block. The roar before the scream stays as it was.

**D4. The carts roar plays non-positional at gain 4.8, with a 0.22 shake over 0.9 s.** It stays
`r16MonsterRoarBlackout`: Episode 1's ending (`action_climax.json`) plays `r16MonsterRoar` at 3.2 and then the louder
`r16MonsterRoarBlackout` at 4.8, and the second is the one meant. Its `at: anchor:jugg_step_1` is dropped, so it plays
at the listener at the gain Episode 1's ending uses, and a `cameraShake` (0.22 over 0.9 s, smaller than the door
forcing's 0.25 and the lobby blast's 0.55) starts with it.

**Why it was inaudible.** Loading was not the problem: every level loads every gameplay sample
(`loadGameplaySamples`), and `r16MonsterRoarBlackout` is a priority sample decoded before the level opens. The cause is
distance falloff. A positioned sequence sound goes through an `inverse` panner with a 1.2 m reference distance and a
rolloff of 1.2 (`engine.ts` `voice`). `jugg_step_1` (87, 58) is 18-25 m from anywhere in the synthesis lab (x 90-102,
z 74-82), where Josh is during the beat: 1.2 / (1.2 + 1.2 x 20) is about 0.05, so gain 4 came out near 0.2, some 27 dB
below Episode 1's 4.8 played non-positional, under the cart crashes (4.2 and 3.4, placed only a few metres from the
lab door) that follow it half a second later. Sequence sounds are never wall-muffled, so walls did not add to it.
The earlier note's design (`ep02-audit-audio-vo` D2) counted on the roar carrying "with only distance falloff"; at that
distance the falloff is the whole problem.

## Risks / Trade-offs

- Loudness is judged without listening in a headless session; the browser check logs that the sounds play, at which
  gain and with which position, and the user should listen at the next playtest (jump to the `alarm` and `carts` tags
  of `wing_breach_alarm`).
- Two more shadowed lights in `W2` raise the level's shadow-light peak by two at High.
