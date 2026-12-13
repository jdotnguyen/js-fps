## Context

R16c links to W0 at (70,48) and opens briefly to R16b at (68,46). Jay comes from W13 at (84,42), looking across a sunken platform at the concourse and the train. The blackout, body search, return and checkpoint depend on these positions.

## Goals / Non-Goals

Match the three panels of docs/concepts/ep02/arrivals-art/triptych.png at player height. Preserve the door geometry, deck changes, actor paths, light slots, sound, flags and restore behaviour. Shared scenes and the other episodes stay outside this change.

## Decisions

- Fit the western dispatch bay with a shallow console. Keep the south body wall and W0 reveal clear.
- Use the six existing pillar footprints for lit fluting and suspend the board above the centre line. Keep the twelve metre opening instead of enclosing the station.
- Frame the platform around its active train. Use enamel, brass, work lights and deck details as real geometry. Only graphics on instruments and signs use flat artwork.
- Bind the six train and beacon IDs to the fixtures the assembled dock provides. Generate the real kit and check fixture ownership and orientation so a layout edit cannot silently drop a beacon.
- On Josh's restore the breach script emits wing:jay_state before checking the act within its listeners. Leave the terminal dark until the Jay-only track switchboard state arrives. Keep pilot lamps separate from the shared static glow material so switching them does not touch other rooms.

## Risks / Trade-offs

Active light changes may leave static practicals conspicuous. Check the dark and restored states. Restrict new trim to existing structure, above headroom or against walls. Verify the walk into the reunion on the campaign build.
