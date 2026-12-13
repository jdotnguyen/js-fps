# Design

## Context

The existing `wireUpperEnding` starts when `ud_lift_power` hands control over from the hunt. It starts the car at 09, queues the contact repair under a lock on panel use and targets an absolute camera point. The ten-cell bridge has a masked crossing. The existing landing checkpoint and `ud_lift` jump seed `ud_landing`, with no repair flag. See proposal.md for motivation.

## Goals / Non-Goals

Make the rail journey, lift status and voices agree at walking and sprinting speeds. Keep the existing `UpperSession`, room and door IDs, checkpoint locations, `rail` → `lift` → `arrival` stages and `advance()` callback. Leave the earlier power interaction, story text, recordings, credits, shared kit and save format with their current owners.

## Decisions

### D1. Keep the two thresholds and build the distance in depth

Keep `D_U16_U17` at the west entry, `D_U17_U18` at the south exit and both checkpoint approaches on x=80. Build from the existing `wall_rail_window`, `ud_rail_tunnel` and `ud_lift_face` registrations. Widen the landing to the east on the modular grid, with southward depth as needed. Preserve 1.2 m of clear travel, door leaves, Katie's route and the saved standing positions. Extending the entire rail line to scale would add travel time and stress navigation.

Use I1's tall, lightly framed glass on Jay's left, guide stripe, handrail, cream pressure ribs, petrol panels, caged lamps and distance plate. Layer rails, sleepers, traction wire, truss arches, deep service galleries and diminishing points of light inside a closed concrete shell. Bake work lights into the distant geometry. Give each room an independently culled mesh at the same world transform, sharing the geometry and material. This keeps the track visible even before story setup or when the room behind Jay is hidden. Keep the glazing solid and exclude sea effects.

Use I2's returned glazing, clear landing, timber bench and flask, bronze 02, enamel legend, paired steel leaves and teal band. Follow the Episode 3 horizontal lamp housing and Episode 1 transit finishes using local geometry. Keep `ud_lift_panel`, `ud_lift_katie` and `ud_lift_jay` aligned with the fixture, with a local named focus for the camera replacing the hard-coded aim. Bind the prompt and marker to the same panel and retain `ud_lift_call`, `ud_lift_seam`, `ud_deck_2` through `ud_deck_9` and `ud_lift_wash`.

### D2. Run the powered return and dialogue alongside the walk

Show power returning the car upwards on a visible U17 repeater linked to the landing lamps. Signal 09 before the fault is discussed. A landing-only counter would hide the return. Use existing sound cues and elapsed simulation time for machinery. Keep Katie in earshot and clear of the panel across the existing travel cut.

Serialize reunion, all four `ud_rail_*` lines, then `ud_lift_fault`, `hold`, `tool` and `clear` on the existing ending channel. Use actual speech completion, including subtitle-only playback, to advance groups. Use the walking intercom source along the route, keeping Katie local and the engineers remote. Keep movement free outside the masked crossing. A fixed speech timer would truncate longer takes.

### D3. Accept one call, then hold only for the finish

On entry expose the button and lift objective. If used early, acknowledge the call once, signal arrival and remember it locally. Continue free movement until clearance and Jay's return to a safe landing approach. Start the guided step and framing together with the descent. Play `ud_lift_both` and `ud_lift_two` during the count. Wait for both 02 and the reply before the signal, request and TAG answer. Keep the leaves closed. Advance once after the answer finishes and the screen fades. Disabling the button until speech ends would leave a fast player with an apparently dead control.

### D4. Save completed groups and restore a usable panel

Keep the crossing independent of speech. Record completed Commons and repair groups in additive ending flags only when finished. Distinguish an unfinished new walk from a legacy landing with a missing progress field. Take `cp_ud_rail` on entry and defer `cp_ud_lift` until the repair is complete and Jay is on the landing, before any hold. A manual save in the interim can resume its unfinished group. A legacy `ud_landing` or fresh `ud_lift` starts ready at 09. A restored pending call or descent returns to player control with a usable button. No saved promises, locks or partially elapsed timers.

Guard async completions against disposal. Remove the interaction, stop the channel, reset both indicators and the landing light, clear any abandoned fade, walk and framing, release control and despawn Katie once. Preserve the final credits fade when complete.

## Risks / Trade-offs

- A sprint can take Jay through the crossing during speech → run progress independently of position after each trigger and exercise early call, departure and return with long takes.
- The landing may expose seams or distant geometry may vanish in fog → check both directions, the threshold and oblique window views on Low and High in the coordinated review.
- Prior saves carry player positions → retain the original walking corridor and clear entry footprints. Check the actual button's world position against the use ray and the restored approach.

## Migration Plan

Ship the two rooms, kit and controller together. The existing jumps and legacy saves use the same identifiers. Rolling back the area files together leaves additive progress flags unused. No registry or save migration is required.
