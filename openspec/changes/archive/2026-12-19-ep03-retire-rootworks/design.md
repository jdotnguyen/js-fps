# Design

## Context

See the [proposal](proposal.md). The shipped specs describe a roaming hunter. The unarchived grates change describes a lift attack. Today's garden stays calm until Tomas takes the stairs. Design against the live level and express deltas against the current main specs.

## Goals / Non-Goals

Keep movement and camera control through the last flight, garden exit and phone. Preserve the existing level, door endpoints and save format. Leave shared pursuit AI, squad combat balance, player weapons, Episode 04 and the playable Signals puzzle alone. No additional lift, timed escape, phone interaction or visible second creature.

## Decisions

### D1. Run from the first flight

In `stairwellChase.ts`, use the existing sprint pace for the whole lead once the lobby locks hold and the climb starts. Remove both the secured walk limit and the short player-relative destination cap. Raising the sprint constant alone would leave both constraints in place. Keep the short overlapping sections of the lead path because identical turns recur on every deck. Extend before braking and check actual foot speed through joins with the live actor. Let him slow only to negotiate turns and plant at the top.

Tomas still triggers the Deck 4 failure. August cannot start it by running ahead. Keep quiet banter only while the speakers are within earshot, interrupt it on separation or breach, and avoid a distant look-back that stops his run. Retain the chase cues, risers and lethal catch.

### D2. Cover 8B, then lose the span

Use Giles's actual feet on the safe landing to turn him toward the flight. The current `gilesAtDoor` records a dispatched movement command. It can precede arrival by several turns. Observe the Stalker's entry onto the upward 8B leg separately from the existing higher shear threshold. Fire on the first update that both conditions hold, in either arrival order. Stage Giles off the travel line with a clear angle past Tomas. Do not target through Tomas or the rail. Sweep the leg crossing so a long frame cannot bypass the shot.

Use a single short pistol volley with a visible hit reaction while the creature is still running. Route the cue through `stairwellWiring.ts` and the engineer's positional `scriptedFire` used by Signals in `session.ts`. Ensure his weapon is drawn and aim takes precedence over the lead pose. No live combat target or health gate. The shot wounds it. The existing shear, failing grip and final impact on 4B kill it.

Both existing collapse checks must share the same ordering. Allow the first shot to present before shear even with a late Giles. Keep both men clear as a prerequisite for collapse and keep the catch live below Deck 9. No dependency on audio completion. Release aim for the rail brace. Cancel pending shots on interruption. Restore top and later states directly with a motionless body, no breath or vocal loop.

### D2a. Leave the broken edge open

Remove the rising `deck9_arrest_cable` in `deckNineLanding.ts` and the matching `arrestCable` player-only solid and toggles in `kit/stairwell.ts`. Keep the existing fixed rail beside the gap and the bending rail the Stalker catches. An invisible wall would reproduce the movement problem. Let Tomas walk back down intact treads or genuinely fall through the missing flight. Once he drops irrecoverably below the broken lip, use a single local fall death and normal checkpoint retry. Never play the creature catch. Keep the top restart safely on the landing and check active collapse, settled state and restore with physics enabled and disabled.

### D3. Reopen the path the player can see

The central path in `conservatory.ts` already points at `D_C01_B01`. Extend it to a short north ramp rising 1.2 m to the existing landing. Restore continuous perimeter access, fit the rail and kerb around the ramp and join the threshold flush. A second vertical transport would add another floor change between two doors on Deck 9.

Retire R01 and both Rootworks kit pieces, the three cutouts, stair house, shutters, gallery partitions, gates and associated interaction geometry. Rebuild continuous soil, paving, collision and navigation together. Move surviving dome constants and planting exclusions out of `rootworksLayout.ts`. Check undergrowth, sightlines, shared dressing imports and the rock shelf under Signals. Preserve the café, shed and tools. Remove gardener-specific contacts and the seated actor. Remove the pose definition only if unused elsewhere.

Reduce `conservatoryEncounter.ts` and its wiring to the sanctuary and exit. Keep the south pressure cycle. Keep Giles's greeting, Tomas's forest observation, the bench answer and both hails with their static and replies. Drop the roots line and its extra pause. End on Giles's reply about Heins, cutting the route question and answer together. Check bench arrival after the shorter walk dialogue. End the follow marker and point to the north door. An early exit cancels bench movement, pending speech and radio presentation, even before the marker changes. Giles gets up and follows on foot. Keep the threshold clear until both pass.

### D4. Let the phone introduce a different threat

Use `B01_entry` as the safe approach. Its west door opens onto `E01_signals_hall`. Frame an orange wall phone and the duct above it in the forward view through that doorway. Start on the approach from B01 after its checkpoint, using a swept threshold with an entry fallback. Keep the scare independent of call patching. A trigger deep in the Exchange would compete with the board.

1. The phone rings alone. Its indicator pulses and the handset vibrates. Giles stops clear of the doorway.
2. Bring in a low swell from `conservatoryDread` before the first metal noise. A scrape travels along the duct toward the next ring, shifting dust and flexing successive seams. Giles tracks it.
3. The panel directly over the phone buckles inward toward the room. The handset drops and the ringing cuts off on impact. Leave a dent and dangling receiver, a beat of quiet, then Giles follows. No visible limb or attacker.

Reuse the registered `officePhone` and industrial impacts after auditioning them. Include the chosen samples in the episode bank. Own playback handles, captions and animation on the Signals simulation clock. Provide directional captions and visible motion without relying on shake or flashes. On a fast crossing, let the local beat finish during live entry and settle it before board audio. Preserve `sig_call_02` and its warning. A reload at the board starts settled.

### D5. Carry the sound to Hale

Repeat the distinctive scrape and flex in the existing overhead bridge pause and at the booth. Keep the sound moving toward the gallery. Leave bent, clean metal if the conversation is skipped. Replace the visible charred rig, gait, roar and scorch effects with concealed duct impacts and corresponding movement at the window. Keep the exterior pane readable behind Hale. His existing vent panic, Mina's answer and flood interlock retain their dialogue gates. No second enemy simulation or new explanatory VO.

## Risks / Trade-offs

- August can outrun a cautious player → keep the chase tied to Tomas and check both a sprint and a long stop before Deck 4.
- Shortening the walk can start seated dialogue too early → gate seated delivery on arrival and cancel cleanly on departure.
- The airlock is only one cell deep → stage the phone across the doorway, test full-speed traversal and keep the passage unobstructed.
- Earlier changes conflict → the [grates change](../2026-12-19-ep03-under-the-grates/prototype/rootworks/spec.md) would reintroduce retired requirements. The [booth change](../../ep03-hale-relay-booth/specs/skybridge-relay/spec.md) still names a returning burned Stalker. Reconcile overlapping deltas before sync, preserving unrelated booth work and archive history.

## Migration Plan

Normalize old IDs before story ordering, spawn selection, objective reconstruction and trigger rearming in `stairwellOrder.ts` and `stairwellCheckpoints.ts`. Use the existing legacy checkpoint mechanism and corresponding debug aliases. Never trust coordinates below the restored soil or write a replacement save during silent restore.

| Incoming checkpoint or matching jump | Restored state |
| --- | --- |
| `cp_conservatory_entry`, `conservatory`, `conservatory_lift` | Lit garden with Giles and the walk available |
| `cp_conservatory_stealth`, `cp_conservatory_dark`, `cp_rootworks`, `cp_rootworks_filter`, `cp_conservatory_tank`, `cp_conservatory_clear` and matching jumps | `cp_skybridge_airlock` with Giles, Signals marker and the phone ahead |
| `cp_skybridge_airlock` | Same safe approach, phone armed for forward movement |
| `cp_signals_entry` and later | Phone spent, correct wing or relay progress, no garden sequence |

Clear legacy objectives and gardener flags. Save the airlock once on live crossing without waiting for reunion. Preserve the existing `signals:way` handoff. Ship geometry, state changes and aliases together. Roll back as a unit if necessary. Use existing canonical checkpoint IDs so new saves remain intelligible to the previous build.
