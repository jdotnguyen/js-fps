# Design

## Context

The comms call, power loss, Heins's exit, tunnel switch and worker encounter depend on the existing room IDs, light slots, walk anchors, doors and terminal. The platform and W6 share the openings defined by the hub.

## Goals / Non-Goals

Compose in metres from the player's eye. Preserve stage blocking, saves and the mechanical state of the train. Keep work within the four rooms and their private kit. No new route, sequence or shared texture changes.

## Decisions

1. Mirror the comms study to keep the camera bank north at the actual call source. Leave the centre of the west door free through both lock anchors. Fit a sealed inner face into the west wall of the stub with contrasting light visible briefly from the east.
2. Use the real track, stairs, terminal, grille and train. Add metal shoulders around the grille and cabling around the switch, above or beside the player path. Maintain the 0.6 m difference in deck heights.
3. Fit the work bay painting to the L-shaped plan. Lead the eye from the deeper south bay to the north door. Keep the west cabinets, east bench details and suspended services out of the worker routes.
4. Use merged kit forms, room palettes, localized wear, printed instrument faces and warm lights. Keep references outside runtime assets. Use the existing episode registration point through the hub.

## Risks / Trade-offs

- Fixed openings constrain ideal camera placement. Review from the actual jumps and from inside the work bay.
- Static lamps can compete with red backup. Keep W7 primary lighting on both scripted slots.
- Extra depth can obscure a screen or obstruct a spawn. Check the live terminal, actor exit and platform door in a private build.
