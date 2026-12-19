# The Observation Gallery · paired visits

## Before staging

Episode 1 private scratch build, 1280 × 720, Medium, vertical FOV 80°, regular standing eye with overlays hidden. New Game with the dock intro skipped and the briefing playing normally, then a separate `&jump=drop` return. All coordinates are metres in (x, y, z) order.

| Briefing | Return |
| --- | --- |
| [![Closed blinds](playtest/before-briefing.jpg)](playtest/before-briefing.jpg) | [![Raised blinds](playtest/before-return.jpg)](playtest/before-return.jpg) |

The paired aisle view uses (8.10, 1.70, 15.32) looking towards (8.62, 1.35, 20.70), slightly east of south. The blind gaps show bright bands of lab equipment. Giles [crosses the view of Heins](playtest/before-crossing.jpg) on the way to his mark. On the return, Heins stands directly between Jay and the cart route.

The [open threshold](playtest/before-threshold.jpg) uses (14.12, 1.70, 16.06) looking towards (7.75, 1.34, 20.98). The return objective was still active, with no drop started. The previous 13.4 m suggestion is inside the entry trigger, whose eastern edge is 13.7 m. The [back route to R05](playtest/before-route.jpg) is visible from (11.35, 1.70, 15.94) looking towards (2, 1.38, 16).

## After staging

The rebuilt scratch copy uses the same aisle mark, bearing, standing eye, FOV and Medium preset as above. The browser check placed Jay at the marks while the scenes played in real time. The game leaves the player in control throughout both views.

| [Grab a Wall](../../../../public/assets/episodes/ep01/concept-art/grab-a-wall.png) | [The Blinds Are Up](../../../../public/assets/episodes/ep01/concept-art/observation-gallery.png) |
| --- | --- |
| [![Heins giving Jay his rounds between Okafor and Giles](playtest/grab-a-wall.jpg)](playtest/grab-a-wall.jpg) | [![Voss and the cart visible through the middle bay with Heins by the console](playtest/the-blinds-are-up.jpg)](playtest/the-blinds-are-up.jpg) |

### Briefing

Heins rests one hand at her hip. The warm slats hide the equipment behind her. Okafor acknowledges the med checks and Giles turns for [the pump exchange](playtest/pump.jpg). The reading lamp, seascape and chairs stay in view. The cast motion sandbox check covered the three poses and their release.

As the listeners turn to [Hale’s screen](playtest/hale.jpg), Heins [steps towards the console](playtest/watch.jpg). The [aisle to R05](playtest/route.jpg) stays open. Normal dismissal sets the three rounds and saves `cp_briefing`.

Restarting during Hale’s message restored the briefing objective. On replay, Jay walked through the unlocked door during the med checks and heard Giles reply from the Commons. Skipping there and reloading [restored the closed blinds and Heins by the console](playtest/restored.jpg). The three rounds were active and both squadmates followed Jay out. The door can close when Jay stands away from it. Neither visit added first-person gestures.

### Return

At the middle of the doorway the upright can hide Voss. From (13.76, 1.70, 15.35) facing (6.44, 1.42, 26.64), [her figure clears the upright](playtest/threshold.jpg). The return objective remained active and no speech or drop event fired. The first line fired on entry. Her [arm hold](playtest/arm.jpg) is easier to read from (7.1, 1.70, 19.55) facing (8, 1.45, 22). From there the [cart tips](playtest/cart.jpg) in clear view as she approaches the glass.

The matched shots use the existing lounge, lights and window frames. Heins changes position between visits. The door and entry trigger stay fixed.

## The Other Side

| Painting | Live game |
| --- | --- |
| [![The Other Side concept art](../../../../public/assets/episodes/ep01/concept-art/thumbs/other-side.webp)](../../../../public/assets/episodes/ep01/concept-art/other-side.png) | [![Okafor beside Jay and Voss holding both palms against the partition](playtest/the-other-side.jpg)](playtest/the-other-side.jpg) |

Private Episode 1 scratch build with `&jump=drop`, Medium, 1280 × 720, 80° vertical FOV. The painting crops in tightly. The game keeps the normal field of view, so the bench and fallen cart are still visible. The browser check moved Jay between standing viewpoints with the action running.

- From the [centre](playtest/centre-contact.jpg) at (8.10, 1.70, 20.02), Okafor approaches on the left as Voss runs. He turns towards her head and leans in. The close view above is from (8.83, 1.70, 20.43) towards (8.49, 1.52, 22.15). From [another step in](playtest/close-contact.jpg), her eyes and the centre of her chest stay clear.
- Voss finishes 12 cm nearer the glass so both hands can reach it. Her existing white key turns from the bench to the pane. In the centre run the four sound calls and the four contacts coincided at 18.22, 18.62, 19.02 and 19.42 seconds on the game clock. The intercom was live. The second pair refreshed the first two marks. Her breath cleared by the arch, leaving the impressions in the alarm light.
- Okafor recoiled, then backed out of Heins’s route. Heins took the window, the intercom closed and the game saved `cp_drop`. This pass checks live impressions. Restoring them on a later load belongs to **Above Us**.
- For the two alternate runs the browser used 832 × 468 at the same FOV. With Jay [occupying the approach](playtest/occupied-approach.jpg) at (9.04, 20.93), Okafor stayed near (10.21, 18.29), turned to Voss and reacted there. With both companions initially near x 27 in the Commons, Jay faced the blank screen from (8.2, 17.6). Both companions caught up and the door sealed. All four hits still played in each run, with no camera turn during the plea.
- Checked the audio from the centre, the occupied mark and facing away. Voss’s scream overlaps the strikes. The sound log confirms all four and the sealed-glass tests distinguish the clear pane hits from the muffled bench, cart and burst.

### Verification for The Other Side

The Episode 1 checks passed, including the final contact and reach tests, along with typechecking and strict OpenSpec validation. Reviewed Okafor’s lean and recoil and Voss’s alternating reach in the cast motion sandbox.

Two checks outside the scene need follow-up. The all-episode set-piece inventory rejects the unrelated helper `stairwellBuild.ts`. The standard sandbox smoke run passed cast motion, poses, creature rig and examine. Actors and blade creature reported missing hand bones. Both loaded on a private Vite retry with Three.js excluded from dependency optimisation and deduplicated. The project configuration is unchanged.

## The Glass Holds

| Painting | Live game |
| --- | --- |
| [![The Glass Holds painting](../../../../public/assets/episodes/ep01/concept-art/thumbs/glass-holds.webp)](../../../../public/assets/episodes/ep01/concept-art/glass-holds.png) | [![Both wrists throw beads of water across the lab face of the glass](playtest/glass-holds.jpg)](playtest/glass-holds.jpg) |

Private Episode 1 scratch build with `&jump=drop`, 1152 × 648, standing eye at 1.70 m, normal 80° vertical FOV. Jay moved between positions during the flurries. The close view above is from (8.10, 20.74). At that distance the frame and the lamp are outside the view. The middle and side views below show where the water stops.

| View from (x, z) | High with sound | Low with master volume at zero |
| --- | --- | --- |
| Close | [High](playtest/glass-holds.jpg) | [Low](playtest/glass-close-low.jpg) |
| Centre (8.03, 19.83) | [High](playtest/glass-centre-high.jpg) | [Low](playtest/glass-centre-low.jpg) |
| West (4.86, 19.21) | [High](playtest/glass-west-high.jpg) | [Low](playtest/glass-west-low.jpg) |
| East (11.08, 19.45) | [High](playtest/glass-east-high.jpg) | [Low](playtest/glass-east-low.jpg) |
| Aisle (8.10, 15.36) | [High](playtest/glass-wide-high.jpg) | [Low](playtest/glass-wide-low.jpg) |
| Reading lamp (11.50, 17.80), 960 × 540 | [High](playtest/glass-lamp-high.jpg) | [Low](playtest/glass-lamp-low.jpg) |

High gives the creature a darker outline against the red floor mist. On Low the mist is thinner, the lounge is brighter and the body and cart are easier to see. The reading lamp is small on the left of the aisle view. From the west, Heins stands on the right edge of the centre bay. Both angles keep the creature in view. The lab stays sealed and Jay’s hands stay out of frame.

### Verification for The Glass Holds

- Listened to the High mix at normal speed and reviewed the first flurry frame by frame on both tiers. The initial windup stays dry. The blades rise above both wrists, the two fans appear together and the water falls and clears between blows. The recorded Low mix was silent.
- The first pass caught the creature turning to listen to Heins. That moved one wrist 14.5 cm from the glass. With conversation gaze suppressed during pounding, the largest measured gap was 8.1 cm on either tier. Both contacts matched the animated wrists in x and y on every thud.
- High had four flurries. The first three blows landed at 26.85, 27.42 and 27.98 seconds. Twelve blows shed water before lights-out at 38.10. One more thud at 38.22, before despawn, left the pane dark. Low had three flurries and all thirteen blows shed water before lights-out at 38.18. Counts vary with the pauses between flurries.
- Repeated lights-out from the reading lamp with the HUD fade enabled. Hiding the HUD for clean captures also hides this fade. Both tiers reached full opacity over the entire viewport. With debug overlays hidden, every pixel was black. On Low the cut interrupted a burst already in flight.
- All 56 focused checks passed across `npcKills`, `labBRun`, `labBSealed` and `labBPane`. Typechecking and strict change validation passed.

## Above Us

| Painting | Live game |
| --- | --- |
| [![Above Us painting](../../../../public/assets/episodes/ep01/concept-art/thumbs/above-us.webp)](../../../../public/assets/episodes/ep01/concept-art/above-us.png) | [![Giles follows the duct while Okafor looks down through the window](playtest/above-us.jpg)](playtest/above-us.jpg) |

Private Episode 1 scratch build, `&jump=drop`, 1152 × 648, standing eye at 1.70 m, 80° vertical FOV. In the walkable gallery the men are on opposite sides to the painting. Giles is on the right near the console and Okafor is on the left by the lounge. The [High aisle view](playtest/above-us-high.jpg) is from (7.92, 16.27). The [close view](playtest/above-glass.jpg) keeps Voss, the cart and the impressions in the same frame. The [grate](playtest/above-grate.jpg) is easiest to see near the pane, against the ceiling lights. Its hinge now faces the room so the slats show across the window. The central bay stays intact.

The paired shot uses Low at (7.95, 16.47). The brighter lounge makes Giles’s [turn towards the junction](playtest/above-turn.jpg) easier to see. Okafor keeps his eyes down until [both release](playtest/above-release.jpg). The [Low close-up](playtest/above-grate-low.jpg) shows the louvres against the bright lab ceiling.

### Escape and handoff

In the High replay the cover tore away at 41.20 seconds and the pistol came out on the first bang at 42.08. The lights returned at 42.67. Giles looked up towards the grate, then followed the scrape over the lab and the bangs towards Lab Junction. The sound positions moved from x 10 to 5, 1 and −1.5. Okafor kept watching Voss on the floor. Both actors released their scripted looks and returned to idle before Heins walked up. Reviewed each pose and its release in the cast motion sandbox. The comparison shots hide the weapon for capture only. The normal draw crossed the view as the light came back. Free look and movement returned on the scrape.

### Checkpoint comparison

| Live | Restart at `cp_drop` | Later manual save |
| --- | --- | --- |
| [![Live aftermath](playtest/above-live.jpg)](playtest/above-live.jpg) | [![After checkpoint restart](playtest/above-checkpoint.jpg)](playtest/above-checkpoint.jpg) | [![After loading the manual slot](playtest/above-manual.jpg)](playtest/above-manual.jpg) |

All three High captures use (7.85, 20.39) looking towards (8.20, 1.61, 22.65). The emergency lights pulse, so exposure varies. On each load Voss was down, the cart was on its side, the vent was open, Heins was beside the pane and the same two palm marks remained. No creature, breath or droplets appeared. The six escape sound calls stayed at six through the checkpoint restart, the manual load and a repeat with `gunDrawn` and `drop_started` removed. Both companions crossed the rear door behind Jay and reached R05. The next bangs started in the contact sequence.

For the interruption test the browser used a scratch pre-drop checkpoint in the Commons, sent the player death event while both looks were active and restarted. The pane cleared, the grate closed and both temporary targets disappeared. The first pass found the cart still on its side. On the final pass it returned to (7.171, 0, 23.674) and the entire encounter played again. The level test also resets the bench items and cart load.

A separate New Game run without a jump started with the vent shut and the pane clean. At `cp_intro` Voss was alive, the cart was upright and neither companion had an escape target. Calling the low-level new-game method directly inside a running session skips the title’s cast teardown, so the fresh-start check used the regular session startup.

All 51 focused tests passed across `quiet`, `labBRun`, `labBPane`, `labWing`, `slice01Gallery` and `ceilingVent`. Typechecking and strict OpenSpec validation passed. The private build reported a session chunk of 1,502.1 kB against the 1,500 kB warning threshold.

## Final review

The private Episode 1 scratch run started at New Game with no jump. The browser skipped the dock, placed Jay at walking and interaction marks and used the normal Use key for the irrigation log, sample case pickup and stow, and Hale’s card. The briefing ran to completion. All three assignments were active at `cp_briefing`. Collecting the card last set the return objective and saved `cp_round_admin`. This checks progression across the visits. The travel between marks was automated and does not measure walking time or path clearance.

Back in the Commons, the open threshold still offered a silent view of Voss. Both companions were inside when the gallery sealed. Jay could look away during the plea and the blows. At `cp_drop` the rear door was unlocked, both companions were following again and the controls were free. The two marks remained. The earlier skip and pre-drop reload runs above reached the same assignments and aftermath. No new first-person limbs appeared.

[Watch the plea through the escape with sound](playtest/plea-to-escape.mp4) · [Clean aisle view](playtest/above-us.jpg) · [Existing pistol view after the draw](playtest/armed.jpg)

The 46-second recording starts at the threshold on a separate Low `drop` run at 864 × 486 and 80° FOV. It keeps the live blackout and the browser’s original timing, including a few short rendering stalls during the alarm. Only the comparison capture hides the weapon. The linked armed frame uses the normal viewmodel from the New Game run.

All 142 focused tests passed across 11 files in the shared checkout. The same files passed in an isolated gallery snapshot with 135 tests, excluding unrelated pending work. TypeScript and strict change validation passed. Both private servers were stopped after review.
