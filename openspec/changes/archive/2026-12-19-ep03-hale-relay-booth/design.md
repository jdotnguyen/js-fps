# Design

## Context

The `relay_entry` and `hale_booth_stand` marks are 11.9 m apart in plan, with Hale 38.7 degrees right of the entry heading. He currently stands at the far desk. The [arrival](../archive/2026-12-13-ep03-rootworks-to-relay/playtest/journey-cp_relay_gallery.jpg) leaves a broad empty floor and an upright divides the [previous plea](../archive/2026-12-13-ep03-rootworks-to-relay/playtest/late-plea.jpg).

### Findings from the December 19 checks

- **In the browser.** The door released once after a skip. The full plea and answer preceded the flood. From `relay_post_flood` the scope and buoy shared a strong view. Injecting completion twice produced one launch. Preserve these results and verify the real puzzle separately.
- **Unresolved ending.** One Low, debug-assisted run reached `relay:finished` after the camera walk was requested, with no `relay:mina_seated` event. The 12 s safeguard can explain completion. The run did not establish whether pathing, an interruption or the seat transition caused the missing confirmation. Log the requested mark, final position, pose and completion reason before changing timing.
- **Reproduced in isolation.** Resolving an old chair walk after restoring the confrontation cleared Mina’s new gaze and emitted a stale seat response. The existing token check protects the state machine but runs too late to protect her gaze. A stopped or interrupted line can also report completion immediately. Protect actions as well as progress.
- **Limits.** These were diagnostic runs with debug placement and slow software rendering. Capture fresh normal walks for the visual comparisons. The bridge work ends at `cp_relay_door`.

## Goals / Non-Goals

Make the two gallery paintings recognizable from normal play, with player control and the existing character identities. Concentrate detail on the surfaces seen from the aisle. Preserve the dry and flooded room boundary. No forced shot, bespoke renderer, full creature reveal or combat.

## Decisions

### D1. Build from two sightlines

Start with the playable door, capsule, default field of view and seated eye line in the room. Block the desk, lamp, chairs, console, launch tube, both windows and both actors at full scale. Walk from the bridge, then stop beside the microphone. Stage the two poses before connecting the flood. Review both views again with final materials and lighting. Do not spend time on the breach until the pair works.

**A. The Override**

![The Override](../../../public/assets/episodes/ep03/concept-art/hale.png)

From the door, the green analogue scope cuts into the lower left foreground. The orange buoy hangs higher behind it inside a blue cage. A narrow strip of wet tread plate leads past a yellow rail towards a warm, dogged service door. The projecting booth fills the right half. A broad clear bay frames Hale waist-up at his desk with blue water behind his head. His face, desk lamp and microphone must read as a group when he starts speaking. Aim for the first few metres from the player, well clear of the old far wall.

**B. All Clearances Are Paused**

![All Clearances Are Paused](../../../public/assets/episodes/ep03/concept-art/through-glass.webp)

A short step along the same aisle gives an oblique view over Mina's shoulder. Keep her profile and dressed arm on the left, the gooseneck between them, Hale's eyes and spread palm on the right. His hand meets the near glass at her eye level. Leave the blue outer pane and impact star visible beyond his shoulder. The brass lamp and mug remain lower in frame. Keep a sliver of the launch well beyond Mina. Move uprights out of the line between their faces and leave the subtitle area clear.

Use the paintings for composition, materials and expression. Keep the ocean pane intact on arrival so the fracture grows with the dialogue. Capture A again at first impact to compare the star. Preserve the established cast models. Record these differences beside the captures.

### D2. Fit a booth inside the existing rooms

Use the Episode 2 spine as the scale reference. Keep the bridge door, deck height and room IDs. One 4 m grid strip runs north for 12 m, with a 3.5 m ceiling. The 4 × 4 m office occupies the middle bay on its right behind one continuous pressure window, with a 3.2 m ceiling. Sink the watch station and console against the opposite wall. Bring the station forward and turn the desk toward the approach. Form a shallow angled observation front with a return, bevelled steel sill, gaskets, fixings, vents, scuffed kick panels and a continuous brass rail. Use matching solid collision. Tuck the angle inside H02 with an opaque lower plinth covering any water margin. Keep the actual water volume behind the seal and check from both ends. A diagonal decorative window in front of a second flat divider would double reflections and leave Hale's hand floating.

Move the active exterior bay into alignment behind the desk. Use one broad aperture, with side machinery masking the passing silhouette. Keep the desk close enough for an intimate conversation and leave a clear short route around it. Fit both microphones, override, papers, mug, recorder and chair around Hale's reach. Keep the denial display visible. Route the crew behind the player to the camera seats without blocking Mina, documents or the launch controls.

### D3. Light people first

Use the existing lamp slot to shape Hale's face and fingers. Give Mina a warm edge from the aisle with the blue launch well behind. Check her face and bandage from both sides of a standing player, with the flashlight on and off. Keep scratches and salt on the sill and gasket edges away from both faces. Recess or shield overhead panels, lower the apparent ceiling with pipes and let the floor pick up two distinct warm and cool reflections. Keep the outer water bright enough to separate silhouettes. Use glass edge highlights, subtle grime near seals and a clear centre. Avoid a global exposure change that would affect the bridge. Check Low without dynamic shadows.

### D4. Stage the performance before the failure

Keep the existing relay states and revise only the plea that names the vent. Use scene-specific cast poses for the seated intercom, override grip, downward glance and push from the chair. Fit the seat to the hips, feet to the floor and fingers to the controls with the actual rigs. Follow Hale around the desk to palm contact. Keep his hand on the glass as he looks at Mina. Normal playback should wait for their arrival and the end of his plea before her reply. Starting the walk alone cannot establish contact. Give interrupted or obstructed actors a bounded way to recover.

The stairwell pursuer died on 4B. The scrape resonating through the ventilation in Signals and over the bridge travels along the hull. After the denial, fish scatter outside. Keep the blue shafts and deepen the water locally toward the lower sill. Mount a narrow exterior inspection light below the pane. A close, curious Shepherd interrupts the shafts, with only an ivory joint and trailing filaments catching the beam for about half a second. Keep its hood outside the aperture even from the ends of the aisle. Save identification for Episode 5. One contact knocks the light askew and extinguishes it, followed by two pressure cracks. Respect reduced flashing. Hale reacts to something outside. Grow one star on the outer pane, hold it through the complete reply, then clear it on rupture. Keep the inner glass intact. Time the spray, moving debris, lamp failure and Hale’s displacement to the waterline. Let movement subside before the player turns to the released interlock.

### D5. Protect the scene across interruptions

Use the existing delivery tokens. Invalidate outstanding actor work on restore, reset or disposal and check ownership again before each delayed pose, gaze, prop or seat change. A cancelled walk can resolve without reaching its destination. A late callback must leave the new scene alone even when it carries the same character or line ID. Separate actions that can overlap, such as tracking a moving target, from ones that depend on arrival.

Wait for full delivery or the remaining readable subtitle interval when audio fails during a live line. On abandoning the scene, discard the old line and any delayed continuation. Keep bounded recovery for missing actors and missing callbacks. Check both interruption and replay of the same line.

### D6. Finish at the cameras

Preserve the green scope, meters and the orange buoy against the blue shaft from the operating position. Test the real lock with cancel and resume. Keep the release in view without camera control. Carry the eye across to the crew with the camera feed and practical lights after the ascent. Keep Giles and Mina clear of each other, the player and the desks. Give the notebook to Mina within reach and let her settle and begin writing before the credits.

Confirm arrival from the current seat and pose. A completed command, rejected promise or absent actor alone cannot prove anyone sat. Keep the existing bounded exit for genuine failures and distinguish it from a seated ending in the playtest trace. Exercise a player waiting in the aisle and a player following Mina. Fix the route and chair approach before considering a longer wait.

### D7. Leave evidence of the flood

Label the hatch for buoy service. Put a pressure dial and a steady locked indicator on the door beside the launch well. It remains a solid panel. Dress the camera desk with a watch log, cabling and feed status hardware within the existing footprint. Keep both seat approaches, sightlines, documents and controls clear.

Drive loose paper, a personal effect and bubbles from the existing flood state. Lift objects with the water and slow their drift after the surge. Keep them inside H02. Let small beads track the ends of the gasket into the sill. Keep the dry gallery and inner glass intact. A failing instrument inside the booth can briefly try to recover. Keep the main lamps dead and avoid any strobe or cycling in reduced flashing mode. Restore directly to the settled state without repeating the impact or electrical cue. Reset the dry appearance on replay and release all effects with the room.

## Risks / Trade-offs

- A carefully aimed still can hide a weak approach. Save uncropped High and Low frames and a continuous walk at default field of view. Correct mismatches at each pass before moving on.
- A tighter booth can strand companions or expose water seams. Walk past Mina and along both ends of the sill. Verify access to both documents, the microphone, the scope and the camera seats.
- A convincing performance can drift from its lines. Check live voices, subtitle-only playback, interrupted delivery, restores and reduced effects at normal speed.

## Migration Plan

Move anchors, walks, trigger, checkpoints and kit together. Reuse the authored marks and check any duplicated positions in `relayClimax.ts` and `relayClimaxWiring.ts` against them. Bind fracture, spray, light and audio to the same exterior bay. Retain the checkpoint IDs and use the existing dry checkpoint placement for old saves. Verify Continue from `cp_relay_door`, `cp_relay_gallery` and `cp_relay_post_flood` independently. Roll back room data, poses, kit and cue changes together if the walk or flood fails.
