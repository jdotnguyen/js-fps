# Design

## Context

The story in `src/app/upperDeck.ts` already moves Jay to the landing, frames the booth, switches two lights, removes Priya and restores control. The view crosses a real shared window at grid edge 8,2 south. U10C still has a rectangular 20-cell shell. The current R02 read through `readLevel('slice01')` has 16 cells, a recessed west wall and a shorter display behind the booth. E1–E3 guide composition within these constraints.

## Goals / Non-Goals

Keep the glass, both seats, the daylight projection and both traversable thresholds aligned in world space. Preserve the earlier `upper-deck` window and crew quarters release behaviours. Exclude runtime dependencies on Episode 1, changes to the player camera or narrative, new interactions and extra light controllers.

## Decisions

### D1. Keep the existing stair and shared aperture

Retain U10’s deck connection, two-metre drop, stair collision, separate lower well and mutual visibility with U10C. Dress the gate, bent steel, red well fixture and polished rail in `upperCommons.ts`. Place the closure notice on the gate and the bronze number beside the shared reveal. Carry a little amber light onto the sill and landing against the cooler overhead practical. Keep rubble behind the gate. Moving the pane to improve the shot would break alignment with the room on the other side.

### D2. Match R02 by hand inside Episode 4

Copy the current R02 footprint through grid column 8, including the south screen at 5 and the pair at 7 and 8 flanking the sealed Dive Bay portal at 6. Remove the obsolete 4,6 bay and clip the simulated shafts, haze and motes to the actual asymmetric screen runs. Use the shared breakfast screen and `commons_booth` at (20.45, 0, 24.825). For the café floor expose the existing `commonsFloor(m, true)` helper through a distinct local tile in `UPPER_COMMONS_PIECES`. This avoids a duplicate global `floor_cafe` registration and keeps scoped Episode 4 independent.

Recreate the round dining groups, planted lounge, bar, palm and galley pass with available kit. Retain the higher view-only ceiling for the pane head at 3.72 m. Omit the full-height breakfast extractor, which would cut the elevated sightline. Keep a low stainless pass. Use closed decorative portals and no connecting doors, crew spawns or live map station.

### D3. Keep the existing reveal contract

Shift `ud_window_priya`, `ud_window_focus`, `ud_window_seat_empty`, booth pendant and its light pool together with the bench. Verify the sightline from `ud_window_view` through both sides of the recess, keeping Priya's concealed side away from Jay. Keep both `ud_commons_booth` and `ud_commons_pendant_booth` addressable and bind the latter to the correct pendant after regrouping fixtures. Keep the other shades dark. Adjust obstructing baffles or furniture locally before considering any changes to the landing mark. Enlarging Priya or changing the camera would undermine the scale of the room.

### D4. Keep a single pair of working handles

The existing `buildRelease` rig lives in U06 and owns both moving handles, rods, hand targets and bolt. Keep its approaches and travel clear at `D_U06_U11`. A static copy inside U11 would suggest a second interaction. In `upper_service_passage` carry the warm threshold into cool ribs, cable trays, pipes, a recessed reel and worn floor plates. Frame the open `D_U11_U12` with a legible Laundry sign, hazard line and restrained red practical. Preserve the real view into U12, without duplicating its blue lamps, machines or clothing. The controller retains the crossing plane at z = −14 and sole ownership of the drop.

## Risks / Trade-offs

- A clear centre ray can still leave the empty seat hidden by the recess. Check both seat sightlines and review the complete camera movement at `ud_window`.
- The shorter screen could leave floating light over the west wall. Check from both ends of the landing after the dip.
- U06 owns the lever silhouettes and U12 owns the distant view. Review the complete `ud_release` shot centrally and route any changes outside the passage to their owners.
