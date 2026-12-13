# Staging the surface relay

## Context

H01 and H02 share a 12 m partition on Deck 9. The entrance points north at the terminal. Hale stands about 62 degrees east of that sightline. The setpiece loads his GLB directly and moves its root. The private playtest showed his arms extended in bind pose. Four opening clips total 39.75 seconds, while the breach starts at 16.5 seconds. The session already supplies speech completion to the relay wiring, which currently discards it.

## Goals / Non-Goals

Design for three positions a player occupies naturally: crossing the threshold, standing at the partition and operating Signal Lock. The two-room pressure boundary, existing story, seven-packet puzzle and stranded ending define the scope. The Conservatory has its own active overhaul.

## Decisions

1. **Block the room at eye level.** Carry the bridge ribs into three wider faceted bays. Angle the operator bench to draw the eye toward Hale, close to the first clear booth bay. Seat the console off the buoy sightline. Keep the Deck 9 floor at y = 32 m, approachable controls and clear paths for Okafor and Giles. A forced camera turn would conceal a weak arrival composition and take control away from the player.
2. **Let the body tell the story.** Use the established cast body and motion path that poses Hale on the Episode 2 dock. His override hand, glance down at the Halcyon departure denial and hand against the glass give the existing lines physical actions. Build the intercom, manual switch and status display within his reach. Follow the actual speech lifecycle through the opening, panic and closing beats, with a subtitle-duration fallback and invalidation of pending callbacks on reset, restore and disposal. Extending one countdown would drift whenever delivery changes.
3. **Give each pane a distinct job.** Study Episode 1's R08 surgery from the observer side. Keep the gallery dim enough to see through the near pane. A bolted sill and depth marks locate it within arm's reach. Put the vent and cold exterior light behind Hale so the charred Stalker crosses his silhouette on the way to the sea window. A shielded work lamp gives his face shape. Water rises past a headset and extinguishes the lamp. Concentrate the interlock indicator beside its switch so the long glowing header no longer dominates the aftermath.
4. **Build a room that can carry Episode 4.** Adapt Episode 2 W7's console banks, labeled CCTV and work surfaces. Put the existing requisition ledger and override dossier on accessible surfaces. Give Giles a reachable camera desk and select a recognizable feed of Jay and Katie's route for the final line. Use existing camera-feed presentation where possible. The launch window needs height above the cradle: frame the clamps, orange hull and service lamp so the beacon remains visible as it rises into darkness. Carry that composition into the existing ambient credits prelude.
5. **Review geometry and acting together before dressing.** Lead the environment pass with `threejs-aaa-graphics-builder`, use `threejs-gameplay-systems` for cue ordering and staging, and `threejs-qa-release` for the final player-height captures and renderer checks. Build repeated structural pieces with the existing material and static-geometry systems. Reserve dynamic geometry for equipment, glass, water and actors whose state changes.

## Art direction after the playable pass

The bridge frame looks north from the airlock. The pressure tube supplies its own vaulted ceiling. The glass curves upward above the spring line, leaving the walking width and north vent clear. Amber paint, caged lamps and a lifering locate the player inside. Beyond the rail, schools turn between the glazing and the pressure stacks. The stacks stand outside the playable rooms and fade into seawater with distance. Group their geometry by material and animate the fish in a single instanced draw.

The relay frame translates into two player positions. From the partition the brass lamp and desk equipment give a scale for the waterline. A cold reflection and sharp facets localize the three strikes on the far glass. The facets follow the existing damage events and disappear on breach or reset. The headset, interlock lever and warm lamp still respond to the original staging. From the operating position, a green trace, illuminated meters and tuning controls frame the current queue. The launch well's open quadrant faces this position so the orange hull and flashing beacon remain visible against blue water as they climb. The visual pass preserves the original story cues and controls.

## Risks / Trade-offs

- Glare or overlapping transparent surfaces can erase Hale's face and the flood line. Check from the gallery with the flashlight off and on, including a lower quality setting where room lights compete for the shared pool.
- A taller exterior view may reveal the limit of the buoy animation or disagree with the separate credits prelude. Review the transition after an actual seven-packet flush.
- A disabled voice channel or an old completion after restore could strand or skip the scene. Exercise these as state transitions and replay the post-flood checkpoint directly.

## Migration Plan

Task 3.1 in `ep03-conservatory-overhaul` owns the one-time move of the airlock, bridge and both relay rooms eight cells north. Its 60 m dome meets the airlock at z = −70 m. The bridge begins at −74 m and meets the gallery at −98 m. Start the relay graybox from that relocated layout. The offset is already included in its authored positions.

Resolve Hale's stance and retreat, the Stalker's vent-to-window path, and the console approach from the relocated room anchors. Place the strike, spray and impact audio at the exterior pane. Use the exterior cradle as the origin for the buoy and its launch sound. This lets the actor paths and effects follow later staging adjustments while the dry gallery, sealed booth and ocean retain distinct physical boundaries.

Retain the existing room, checkpoint, puzzle and completion identifiers. Build the first pass around the saved entry and post-flood states and verify both against the revised anchors. Keep the relay art and local cue changes scoped so they can be reverted together.
