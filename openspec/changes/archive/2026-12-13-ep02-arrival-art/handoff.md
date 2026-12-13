# Episode 02 arrival rooms

## Integration

The hub registered `pieces` from `src/world/kit/ep02/arrival-art/campaign.ts` once. W8 and W1 are the only changed campaign data. No shared opening, actor, cue, sequence, checkpoint, pickup or flag changes. Both painted interiors were available. The private kit uses geometry, procedural lettering and a section drawing. The paintings are references only.

## W8 · Docking Bay

The lifting bridge now spans the PS-3 broadside to W9. The hull keeps its original pressure shell, scale and hatch cue. Yellow deck rails, bow lamps and shore power depart with the boat. The permanent coaming still guards the water when Jay returns. The water uses animated normals and analytic highlights from the work lights, without a second scene render. The working console, pass and ammunition stay at the original south counter. The deck, travel markings, aft office and overhead pipes fit around Hale's exit through D_W9_W8.

## W1 · Security Lobby

The six CCTV screens (one showing static) and sign stack over the security desk. A steel arch and gates frame the route from D_W0_W1 to D_W1_W2. South-west seating remains at the scripted ignition sites. The extra counter pieces, sign, clock, journal and wall print have matched act_jay charred copies. The W6 and W9 panes retain their existing acoustic and visibility settings.

## Verification

- Strict validation of ep02-arrival-art, npm.cmd run typecheck and the final combined run of all 22 focused tests passed.
- The scoped researchWing and wingArrival suites passed 15 checks including hook clearance, pass visibility, Hale's exit and dialogue, and decontamination.
- Both local campaign tests passed for deck collision, navigation and footstep parity, plus per-material batching and independent charring. The gated desk fittings dropped from 151 meshes to 10 per state. The header, table journal and the removable PS-3 rig also batch locally.
- The hub shifted the W8 framed print clear of a wall rib and confirmed the research wing passed wallClearance.
- The five wingLobby checks passed, including 1.4 m clearance through the arch in both acts and the fog light budget with all four fires and the flashlight.
- Reviewed two private Episode 02 builds in headless Chromium with scratch saves and native pointer lock disabled. Checked the live opening with Hale, wing_dock, wing_lobby, jay_lobby and jay_dock. Triggered the existing wing:lobby_approach event from josh_trails to inspect the fire from W1 and through W6. The second pass confirmed the revised lighting on Hale and PS-3 through W9.
- At the counter in jay_dock, E opened the route screen, Escape closed it and E collected the maintenance pass. The game resumed with both read:wing_dock_routes and wing_jay_pass_taken set.
- A third private build covered the W9, W0 and W2 entrances at 1.62 m in checkerboard and nopost modes. The main deck and lobby squares continued across the tiles without visible resets. All browser sessions and private servers were closed and the shared lock released.

## Visual review

Open [the local gallery](../../../previews/ep02-overhaul/arrival-art/review.html) for the references, 1280 × 720 campaign captures and counter interactions. The gallery and its capture scripts live in the ignored previews folder. Opus 5.5 High drafted the counter geometry. I adapted it to the campaign and verified both states.

These are staged player-height views and targeted interactions. The hub owns the continuous menu-to-ending run. PS-3 fills more of the opening than in the study and obscures much of the office from W9, which makes the office easier to see from the side walkway. Work lights still bloom at grazing angles. The lobby keeps its offset doorways, six CCTV screens and seating at the fire cues, so its layout differs from the straight-on painting.
