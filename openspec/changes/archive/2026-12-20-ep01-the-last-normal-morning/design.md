# Design

## Context

The [six paintings](proposal.md#what-changes) describe views within a continuous walk. The order of the middle scenes is illustrative. Jay returns through R02 from three directions. R02 and Episode 4’s U10C share `thalassa/commons`. Episode 3 reuses the bodies of the unnamed assistant and analyst. These continuities matter more than incidental details such as the shape of the TAG logo.

## Goals / Non-Goals

- Give each view a clear subject and a secondary detail the player can notice while doing the existing job. Make the difference between the two Commons views legible with the sound off.
- Keep Jay’s hands and forearms out of the six first-person interactions. Show what moves in the room, including the crew’s own gestures.
- Keep the existing crew, accessible routes, combat boundary, spoken lines and objective cadence. Avoid new cutaways, explanations, time limits, map markers or required inspections. Leave episode-specific future reveals in their own visits.

## Decisions

### D1. Keep the promise at the counter and reveal the table on foot

| Breakfast | Return |
| --- | --- |
| [![Priya offering coffee](../../../public/assets/episodes/ep01/concept-art/thumbs/one-cup.webp)](../../../public/assets/episodes/ep01/concept-art/one-cup.png) | [![Vacant booth set for lunch](../../../public/assets/episodes/ep01/concept-art/thumbs/two-places.webp)](../../../public/assets/episodes/ep01/concept-art/two-places.png) |

The staged aisle walk made Priya appear to jump across the room when the view returned from Okafor. Her outstretched hand also pointed across several possible seats. Keep Jay at `kitchen_stand` and Priya at the counter throughout “That’s my line” and “I know. I’ve been practising.” Allow only the original short step into handing distance, visible to Jay. Keep her there until she finishes “Window seat. Don’t be late.” Let the existing recording carry the invitation, with her free arm relaxed.

Use the counter staging before `8be3824` as a reference. Restore R02’s nearby `priya_offer` and counter `cp_intro` marks. Remove the aisle route, the unseen move to the offer, Jay’s scripted follow and the fixed booth framing. Frame Priya for the offer and resume speaker framing for the exchange. Use the ordinary mug offer and release, removing the intro pose override and the held window gesture. Preserve the six-second timeout, the walk towards the gallery after her reply and the unseen removal on that exit. Leave the shared NPC movement commands intact.

Check the booth from the dining aisle once Jay has control, then from the same aisle on the final return. Keep the booth reachable from each approach, both seats vacant and the shared shell, display and pendant fixed. Retain the R02 change that replaces breakfast dressing with two lunch settings without stacking props or altering U10C. The earlier aisle hand-off captures in [playtest.md](playtest.md) document the superseded staging.

### D2. Let progress drive the room

Use one Episode 1 presentation state derived from existing flags, read by the visit, crew and sound systems. Timers and room-entry counters diverge on detours and reloads.

| Completed errands | What changes in R02 |
| --- | --- |
| None | Breakfast crowd, occupied groups, no lunch setting. |
| One | A table empties. Retain the TV, Bram’s reset, quarantine repeat and once-only researcher crossing. |
| Two | More used places stand empty. Reduce chatter through occupancy. Keep both voiced pairs and Bram’s routine available. |
| Three | Remaining diners and Bram are gone. Two places appear under the pendant. Lower the surrounding light, leave the pass unattended and send the two officers away on first live entry. |

Count distinct `round_hydro_done`, `round_dive_done` and `round_admin_done`. Treat `rounds_done` or a later drop state as complete even without individual flags, as in the `drop` jump. Honour `commons_changed_1` and `commons_changed_2` as minimum stages for legacy saves. In `rounds.json` the checkpoint step precedes `rounds:progress` and the final return sequence. Ensure a checkpoint has enough information to restore its stage and the final objective, blinds and approach without emitting completion a second time. Reconcile on load in the quiet restore path and after debug placement. Leave the PA, Giles and the drop with their existing owners.

Change occupancy while Jay is away, releasing seats, conversation membership and reservations together. If still visible through a doorway, walk a departing actor out or wait for occlusion. Interrupt Bram’s brew and stop scheduling kitchen and diner sounds when their sources go. Keep radio choice, room tone and other wings independent. Setting `drop_started` early would silence the whole station and change gameplay. Keep the officers transient, clear of doorways and outside the researcher’s path. A reload goes straight to the settled view. Entering R03 immediately retires the crossing without delaying the seal.

### D3. Give the two working rooms different actions

| R12b | R13b |
| --- | --- |
| [![Wen and the filter](../../../public/assets/episodes/ep01/concept-art/thumbs/catch-screen.webp)](../../../public/assets/episodes/ep01/concept-art/catch-screen.png) | [![A light across the damaged ROV](../../../public/assets/episodes/ep01/concept-art/thumbs/grooves.webp)](../../../public/assets/episodes/ep01/concept-art/grooves.png) |

- **Grow Hall.** Place a second, distinct use point on the sink beside the log. A use tips the screen under the lamp and returns it. Two telescoping posts in the basin lift the wet mesh on side pivots. Move a small patch of fine strands relative to the lamp’s footprint and let droplets fall into the basin. Aim at the log to sign at any time. The screen stays local to the sink, avoiding a modal puzzle or a persistent carried item. Stage Wen (`botanist_2`) at the far side during the approach. Give greeting and existing speech gaze priority, then let her attend to the mesh and release the work spot. Repeated use cannot pin her there.
- **Launch Hall.** Work on the existing cradle and vehicle. Give the near casing broken edges, exposed metal and recesses that catch a moving penlight. Use the existing crouching `maint_1`, keeping `diver_1` within conversation range. Retain the core basket, drips, case and gantry. Match the painting’s warm yellow focus through paint and local light while retaining neutral work lights, clean construction, blue trunk and 1.2 m routes. The distant wall hatch in the painting does not replace the sealed vertical lock. No new creature cue or gate on Sung’s sequence.

### D4. Let the people at TAG carry the warning

| R14a | R14c |
| --- | --- |
| [![The visitor at reception](../../../public/assets/episodes/ep01/concept-art/thumbs/callback-list.webp)](../../../public/assets/episodes/ep01/concept-art/callback-list.png) | [![Hale and the photograph](../../../public/assets/episodes/ep01/concept-art/thumbs/close-the-door.webp)](../../../public/assets/episodes/ep01/concept-art/close-the-door.png) |

Move the existing visitor from the sofa to the badge presentation. Stage the actual `exec_1` with `assistant` for the first visit, then return him to `admin_hall` in R14b. Suspend his hall pairing until he is physically back. A second body would allow the same voice to be heard in two rooms. The seated assistant stays at her desk. Preserve their Episode 1 identities and “Crew” subtitles.

Give the existing four `overheard_reception_1` lines to the room-bound `admin_moment`, ahead of the direction to Hale. Remove the duplicate ambient source. Use local story priority for this performance only. Preserve the old heard flag and the existing scene’s once state. On leaving, let the current line fade, cancel queued replies, settle the props and return Elias without an on-screen teleport. Keep the monitor line independent. This avoids gambling on the quiet interval required for background speech.

Replace Hale’s standing gesture with a seated phone pose and a desk-relative folder movement. Put the card and partially exposed core photograph on separate surfaces within the current reach. Start concealment on entry, independent of speech duration. On exit or restore, settle the phone, folder, gaze and seated idle using the scene’s completion state. Derive card visibility solely from collection. Keep the office conversation room-bound and the existing security feed optional.

## Risks / Trade-offs

- **Players hurry past** → Keep the filter, gouges, exposed photo edge and lunch setting readable on a return. Accept a missed performance without replaying it.
- **Crew or audio reappear after a load** → Apply occupancy before ambient updates and reapply after actor rebuilds. Test saves around the third completion, mid-brew and mid-conversation.
- **Painting detail competes with interaction** → Compare first-person captures at the normal FOV, then walk past each work surface off axis. Check prompts and clearance with the squad present. Use local lighting and existing assets before adding render cost.

## Migration Plan

Ship the data, poses and runtime handling together. No save conversion is required. Check pre-change scratch saves at breakfast and partway through rounds, plus the completed-rounds jump. Roll back the Episode 1 staging and associated scheduling together if needed. Existing objective, checkpoint and visit identifiers remain valid. The six gallery entries are independent of the playable change.
