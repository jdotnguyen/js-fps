# Design

## Context

See [the proposal](proposal.md) for the paintings. The gallery lives independently of the playable rooms. The five images can remain available through review and any later rollback.

The opening already drives the Halcyon, PA, two passenger groups, arch and camera. R01a is a holding room behind the inner door. The clinical scenes have authored staging on both sides of glass, with an existing light budget, scripted damage and separate work on Priya’s motion.

## Goals / Non-Goals

**Goals**

- Match the paintings at room scale, in motion and up close. Redesign every major surface and furnishing group, including areas behind the reference camera.
- Make the transfer route understandable in the uninterrupted opening from Jay’s eye height.
- Give the player a place to remember at breakfast and two unobstructed views of people beyond their reach.
- Preserve collision, glass acoustics, door states, route clearance, actor marks and timing.

**Non-Goals**

- A playable sub interior, a new passenger walk inside the vessel, a new cutscene or changes to dialogue and character animation.
- Global lighting changes, a new gallery UI, a replacement episode selection card or a dependency on downloaded models.

## Decisions

### D1. Berth broadside, with a single transfer axis

Use the revised Arrivals painting for geometry. The earlier bow-on study sells the lights but leaves the exit ambiguous. Keep its moving headlamp pools and dark water. Orient the bow toward the right and align a station-side collar with a socket on the near flank. The sub’s longitudinal centre can sit off the door axis.

```text
Top view, ocean above

       [ socket ===== Halcyon =====> bow ]
            ║ sealed collar
       (outer hatch)       | dock windows |
       [R01a airlock]      |              |
          D_dock           |              |
            └──> counter ──────> arch ──────> station
                   Jay
```

Keep the current offscreen staging. Show the shut outer hatch behind the passengers as the existing inner door opens. This gives a plausible pressure boundary without adding an exterior walk. Use matching bands on the socket and the hatch to connect the two views. Check the silhouette from the scripted camera before adding bolts, signs, radio, logbook or other foreground detail.

### D2. Attach the collar to the existing docking state

Keep the sleeve on the station and the socket on the moving hull. Derive extension from the final clamp phase so the parts cannot slide sideways through one another. Use the same pose calculation for the watched, skipped and restored dock. An independent timer could drift from the PA or restart on restore. Check both the loaded model and the fallback hull. Keep the change local to passenger berths.

### D3. Build the whole terminal around the passenger route

Treat the pressure-window wall as the largest object in the opening. Model the deep reveals, rounded metal lips, seals and fastening lines around the broad panes. Carry the cream panels and dark green lower band around corners, through the door surrounds and behind the booth. Follow ceiling seams with conduit runs and practical lights. Break up the deck’s reflected light with raised rubber tread and painted lane markings.

Give the Halcyon a dark blue silhouette, a readable yellow band and warm cabin lights. Check the height of the hull above the sill and the sightline past the arch before tuning underwater light. The arrivals passage needs its own repeated ribs, lights and handrails. Build the counter, radio, lamp, mug, ledger and control wall at arm’s length. Keep the lane rails, detector and service gate consistent with the actual route and scan feedback.

### D4. Organise the Commons around breakfast

Work from the serving line outward. Stack the stainless counter, trays, crockery and urn at working height. Group round timber tables, tubular chairs and amber pendants around the existing crew marks. Use suspended acoustic panels to divide the ceiling at the same rhythm. Carry a warm speckled floor from the serving line to the windows. Give the quieter end plants, books, upholstered seating and crew notices. Set the booth into the wall with olive cushions, a pedestal table and a vented base.

Use R02’s simulated windows for the dawn skyline, with raised slats and a little light falling across the seat. A real exterior opening would contradict the depth of the station. Reserve the booth for two outside ambient seating assignments. Keep traffic, breakfast clusters, counter service, coffee hand-off, door signs and the central walking route intact.

### D5. Build two rooms on either side of the Lab B glass

Start at the observation wall. Give it real depth, rounded brushed steel surrounds, green lower access panels and a legible Lab B plaque. Finish the lounge with a vented panel ceiling, warm recessed fixtures, timber sideboard, brass reading lamp, sea print, rug and fabric armchairs. Keep a clear route between the briefing area and the window.

Across the glass, layer bright ceiling panels, steel benches, illuminated cabinets, microscopy equipment and transparent specimen vessels. Let the viewer see work surfaces in front of the far wall and leave a quiet background behind Voss. Protect the existing blinds, drop staging and breakable floor. Check both the ordinary briefing and the later disturbance.

### D6. Give the ward a working layout

Build R07 around the control desk, communications panel and deep observation surround. Continue the slate and steel finishes around its other walls and doorways. Use the dim post as a foreground for the brighter ward. In R08, repeat the ceiling lights, curtain tracks, folded fabric, wheeled bed frames, linens and bedside services along the patient side. Balance them with the worktop, supply shelves, under-shelf lighting, instrument cart and personal effects on the staff side. Leave an uninterrupted view to the surgery door.

Keep the existing clean white tile, teal upper band, office ceiling and lab tile specified by `security-medbay`. Translate the painting’s reflective floor through the tile finish. Keep the coffee and cardigan readable without moving Priya from her performance marks. Preserve backup lighting, glass damage and timed blood reveals.

### D7. Rebuild visible geometry within the playable layout

Start each location with the largest shapes in the player’s view. Check the height and depth of windows, ceiling breaks, furniture masses and the space between them before modelling hardware. Replace generic kit geometry when its silhouette or proportions prevent the match. Carry seams, trim and light sources across corners, through returns and onto reverse faces. Check colliders against visible boundaries and keep navigation, actor marks, door sockets and interaction volumes clear.

Use the modular grid, surface dressing rules, opt-in kit variants and room-local material choices. Keep glass acoustics, visibility and blinds attached to the real openings. Model thick edges and important silhouettes. Use material maps for finer grain, fabric and surface relief. Match roughness to each material under moving light. Merge static detail, reuse repeated meshes, and work within the existing light pools. Custom models can fill gaps. If a third-party asset is chosen later, follow the import and credit standards.

### D8. Agree on the real-time result at the dock first

For each view, show the painting beside a baseline and rebuilt capture at the same game position, field of view, resolution, quality setting and story beat. Use the closest playable angle to the painting and label unavoidable differences. Include an ordinary movement pass, a side view and a reverse view. A single staged screenshot cannot establish the finish of the room.

Review the following questions for each location.

| Check | Evidence |
| --- | --- |
| Shape and scale | Compare the large silhouettes, spacing, depth and proportion of the occupied room at eye height. |
| Materials and construction | Inspect floor, walls, overheads, fixtures, furniture and junctions from nearby and from the opposite side. |
| Light and atmosphere | Compare bright and dark areas, colour separation, shadow contact, reflections and the visibility of faces in motion. |
| Story and play | Follow the actual action and routes. Check sightlines, legible controls and the details that identify the people using the room. |

Record each significant gap, its cause and the proposed fix or accepted difference. If the existing room still dominates once small props are hidden, revisit the architecture. Show the New Game approach against First Light and the occupied berth against Arrivals. Pause for the user’s comparison and agreement on the achievable finish before starting R02, R03/R04 or R07/R08. Use that decision to guide the remaining reviews.

## Risks / Trade-offs

- **Hull or text lost in glare** → Check the berth, sign and faces at the actual opening exposure before increasing light intensity. Keep the ocean near black.
- **Readable close-up, hidden from play** → Review moving player-height views and the existing scripted camera. Check both approaches to the glass, including the moments when squadmates enter the frame.
- **Changed assignments or frame cost** → Compare occupied seats, route clearance, active lights, draw calls and frame time at matching settings on the same private build setup. Simplify dressing before adding rendering work.
- **Overlapping episode work** → Review current room data and shared kit edits when implementation starts. The saved gameplay patch is an unapproved experiment. Its capture tooling and test edits are outside the proposed visual work.

## Migration Plan

Apply one location at a time after review. Compare against the same starting view before moving on. Roll back a location by removing its authored changes and any unused optional kit pieces. Existing saves and the title gallery require no migration.
