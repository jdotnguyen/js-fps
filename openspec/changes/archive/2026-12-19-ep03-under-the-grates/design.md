# Design

This design records the prototype. The [final scope](proposal.md#final-scope) keeps the shared hails and retires the encounter.

## Context

The episode already has a lift countdown tied to dialogue, a radio insert, crouch clearance, gate motion and an oxygen interlock. The shortest current filter tunnel spans only 2.4 m and has a standing bypass. The hunter can spend the crossing elsewhere. See [proposal](proposal.md) and the [previous crawl view](../2026-12-13-ep03-rootworks-to-relay/playtest/high-crouch.jpg).

## Goals / Non-Goals

Aim for about two minutes of player-led tension from separation to blast on a cautious first pass. Waiting in cover can take as long as the player likes. Spend animation effort on steel under load and a brief curl of fingers. No new locomotion, simulated destruction, creature sounds or general stealth system.

## Decisions

### D1. Prove one bay first

Use the existing `rootworks` start and build one short, repeatable section in the lower room. A low pipe ahead forces a crouch. Beyond it the floor falls slightly so the grating ahead sits just above eye level. Put a pipe joint in the light one bay ahead. The pipe spits, two blows answer at that point, one edge lifts, the panel jerks out of sight and water falls into the newly open stripe of light. Leave the hole open. Dark baffles hide the upper void from either end, including with the flashlight.

Use the [low view](../../../../public/assets/episodes/ep03/concept-art/under-the-pipes.webp) for wet surfaces, depth and silhouette. Review a normal crouched approach and a stationary view with and without audio. If the player must aim straight up or the opening looks like a door operating itself, change the slope, load, pause and light here before duplicating anything. No creature needed for this review.

### D2. Constrain the walk, retain the connections

Keep C01's shell as scenery and keep the pressure lock, lower deck and reunion endpoints in place. Bound a short path with dense planting, benches and service walls. The dome can still look vast. Avoid moving the whole station or rebuilding the exterior. Reposition lift, shutter and stair approach around the clearing as needed. Preserve the bench dialogue and shared hails. The doors give at nine, foliage snaps, lights fail and the shutter closes. Backlight Giles at the pane. The existing hand radio goes dark. A lit rail leads down without another switch.

Reuse R01's floor and stairs. Screen unused space with plant housings, close bypasses and eliminate unnecessary routes. Keep roots, water and a yellow rail visible from below. Use existing crouch height and a fixed pipe or frame above the low route even under removed panels. Keep landing pads and the oxygen controls at full standing clearance. A prone stance would require new movement, camera and save behavior.

### D3. Stage proximity with a short sequence

Use ordered progress crossings and local elapsed simulation time in `conservatoryEncounter.ts`. Test swept crossings so a fast move cannot skip a beat. Late arrivals find settled scenery. Do not queue scares on a single timer that can finish while Tomas is on the stairs.

| Where | What the player sets off | How it ends |
| --- | --- | --- |
| Stair foot | A load travels overhead. Pump noise coasts down, a lamp sways, grit falls. | The first panel tears at the burst pipe ahead. Waiting is safe. |
| Under the next intact bay | One loose fitting rings. Weight stops above it. A stripe of light vanishes and the steel flexes. | A few fingers curl through the forward slots for roughly two seconds, withdraw and light returns. No catch. |
| Beyond the shelter | Giles powers the latch. The exit opens with a bang. | Successive panels lift from behind. Reach the open threshold before the last impact. |
| Oxygen room | Open the valve, cross behind cover and throw the breaker once the vessel takes a blow. | A diffuse mass falls in the flash. The way up opens. Three knocks lead to Giles. |

Keep movement and look free. Stage the hand in the forward view with a short sightline down the trench. Use a single cropped hand behind bars on a fixed local pivot, no walking actor. A fast player can miss the fingers. Finish earlier motion before the escape, with no stop to watch or automatic camera turn. Trigger the last bang only after reaching the escape approach. Cancel any stale effects on teardown.

### D4. One hazard and one retry

Use the existing caught and checkpoint flow. Start the escape clock only once the exit visibly clears and control is live. Budget for ordinary crouch travel plus reaction time on every difficulty. A lit threshold and the moving line of impacts communicate the deadline even when muted. On a tie, crossing wins. Close and dent the door only after the player clears it. Catch once if still inside at the final impact. Pause freezes the clock. Retry on the standing pad before the escape, with no countdown until the player moves forward again. No earlier scripted clink can cause a death.

Keep `StealthSteps`' valve and breaker ordering, retiring the lights interaction. Use a short deterministic purge followed by a sustained ready indication in place of the live hunter's attack state. Early use trips harmlessly. Frost, muted backlight and a moving opaque shape suggest weight behind the partition. Hide the source from all sides. Preserve the blast and fire without a visible body or ragdoll.

### D5. Reuse local effects

Animate the same rigid grate with a loaded tilt, lift and removal. Keep collision on stationary framing. Reuse the spatial sound pattern from the bridge with existing shaft impacts, cable strain, pipe burst, metal buckle and latch cues. Space sounds around silence. Remove the purr, vocal, warning, hearing and chase hooks for this stretch only. Pair each essential sound with visible motion or light and an environmental caption. Keep reduced flashing and motion legible without shake. Retire unused garden-only patrol code and tests after checking imports. Leave the shared creature and stairwell chase alone.

## Risks / Trade-offs

- Predictable on replay → let players keep moving, with no compulsory listening delay or repeated attacks.
- Old checkpoints can put a standing player under steel → restore at clear pads by checkpoint identity and reset transient events.
- Removed scenery can expose a shortcut or the adjacent wing → walk both directions, inspect sightlines and retain room boundaries.

## Migration Plan

Keep jump names and checkpoint order in `stairwellCheckpoints.ts`, `conservatoryWiring.ts` and level data. Reuse the existing objective and restore machinery. Resolve obsolete flags and unsafe saved coordinates before granting control.

| Jump / corresponding cp_ suffix | Safe state |
| --- | --- |
| conservatory / conservatory_lift | Entry / start of climb, lit, Giles present. Retry the climb from entry. |
| conservatory_stealth | Immediately after shutter, dark, radio off, way down open |
| conservatory_dark | Head of descent, same separation state |
| rootworks | Standing at lower entrance before first disturbance |
| rootworks_filter | Standing recess after hand, before escape trigger |
| conservatory_tank | Safe beyond shut door, valve closed |
| conservatory_clear | Blast settled, exit open, reunion pending |
| skybridge_airlock and later | Reunion complete, no residual chase, cues or replay |

Ship geometry, encounter and restores together. Roll back these Episode 3 changes together if needed. Preserve identifiers and save format throughout.
