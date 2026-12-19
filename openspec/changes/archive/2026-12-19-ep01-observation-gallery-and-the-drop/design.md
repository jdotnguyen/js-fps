# Design

## Context

[The five paintings](proposal.md#visual-targets-in-story-order) span two visits to one wall. The gallery already has a furnished lounge, a sealed partition, working blinds, staged lab equipment and a vent. The return from The Last Normal Morning (`ep01-the-last-normal-morning`) ends at this threshold. Keep that change independent. Both visits must work from New Game, and the return must also work from the settled `drop` jump.

## Goals / Non-Goals

- Use the same walking route to establish who stands at the glass, what the barrier prevents and how the creature escapes it. Keep each clue legible on Low as well as High.
- Keep the existing cast and four-armed creature, dialogue, route, attack choreography, audio mix and progression. The paintings guide composition, contact, light and attention. Their exact faces, props and creature anatomy are illustrative.
- Add no Jay hand, arm, reflection, reaching animation or camera cue. Leave the existing pistol draw and combat viewmodel alone. Use a capture-only viewmodel hide for a clean aftermath comparison and review the normal armed view too.

## Decisions

### D1. Establish the window twice

| Grab a Wall | The Blinds Are Up |
| --- | --- |
| [![Heins briefs the team](../../../../public/assets/episodes/ep01/concept-art/thumbs/grab-a-wall.webp)](../../../../public/assets/episodes/ep01/concept-art/grab-a-wall.png) | [![Voss at the bench](../../../../public/assets/episodes/ep01/concept-art/thumbs/observation-gallery.webp)](../../../../public/assets/episodes/ep01/concept-art/observation-gallery.png) |

Use the same normal-FOV position, height and bearing for two captures. Start at the open Commons threshold around (13.76, 15.35), then move to the [recorded aisle mark](playtest.md) that includes the lamp and centre bay. Check for silence before crossing x 13.7. The matched aisle view can be taken during Voss’s existing scratch hold. A fixed camera or a paused scene would conceal an occluded approach.

Keep `brief_heins`, `brief_okafor` and `brief_giles` as the starting formation in R03. Use Heins’s relaxed weight against the blind surround, the doctor’s acknowledgement and Giles’s turn on the pump exchange. Reuse `briefing_gallery.json` speech and gaze cues. Keep Hale’s screen, live objectives, walk-out, skip and the rear route to R05 clear. The clipboard is optional. Change framing through staging first, then adjust existing gallery lounge props or finishes only where the pair shows a problem. Keep the window, door and collision planes fixed.

### D2. Let the doctor approach from the side

| The Other Side | The Glass Holds |
| --- | --- |
| [![Voss and Okafor at the pane](../../../../public/assets/episodes/ep01/concept-art/thumbs/other-side.webp)](../../../../public/assets/episodes/ep01/concept-art/other-side.png) | [![A blow against the same pane](../../../../public/assets/episodes/ep01/concept-art/thumbs/glass-holds.webp)](../../../../public/assets/episodes/ep01/concept-art/glass-holds.png) |

In `drop.json` keep the two catch-up attempts, conditional seal and the end of Okafor’s question as the start of Voss’s run. Cue a short, interruptible approach on `kill:panic` after squad gathering. Aim for an off-centre R03 position on the doctor’s side, outside Voss’s silhouette and Heins’s later route to `heins_glass`. Give Okafor an eyeline and forward lean at `kill:glass`, then a recoil at the change. Use the existing pose and gaze channels, keeping the kill’s contact poses in charge of Voss’s arms. If Jay blocks the space, keep the gaze and cancel the step. Waiting for arrival or snapping into an ideal close-up would compromise the free walk.

Let the player find the close view by moving to the side. Leave the middle open for the cart, Voss’s face and chest, the fall and both upright blades. Respect the existing victim key, red alarm and floor mist. Keep the reading lamp identifiable until lights-out. The red painting describes the impact during the alarm, before the escape. Keep the actual post-drop lighting separate from this target.

### D3. Use the physical contacts on the lab face of the pane

`src/data/kills.json` already authors alternating palm contacts. `src/ai/npcKills.ts` projects them onto the partition and enforces a clear band for blood. Reuse the projected contacts and distinguish the marks of moisture from blood. Keep a small breath patch close to Voss’s mouth during the glass beat, fading by the arch. Let repeated contacts refresh one residual wet impression per hand. Preserve the existing blood, sounds and stingers. Avoid a second set of painted hands and any permanent obstruction of the clear band.

The existing `creature:pound` tells the score when a flurry starts. Keep it unchanged. Report the two separate wrist positions from the landing path that plays `creature_glass_hit`, before averaging them for sound. Sample the striking pose at contact, project onto the lab face and clamp the spray to the middle bay. Do not sample the raised wrists at windup. Use a small optional presentation callback or typed contact event with actor, partition and world positions. Filter to this encounter, with no episode imports in shared kill code. A timer would drift during variable pauses. Audio playback itself is unreliable as a trigger when muted.

Own the response in an Episode 1 set piece beside `labBFloor`, registered in `src/world/episodes/ep01.ts`. Use a bounded set of pane-local transparent patches and short droplet trails, shared materials, depth testing and no depth writes. Reuse existing pane detail and a restrained lamp glint. Full scene reflections would incur another scene render and could show Jay. No new light, physical body, per-hit texture allocation or change to glass collision, cracks or sound transmission. Keep the primary shapes visible without post-processing. Clear transient effects at blackout, reset and disposal, detach listeners and release owned resources.

### D4. Direct attention through sound, then restore the evidence

[![Above Us, Giles listens as Okafor looks into the lab](../../../../public/assets/episodes/ep01/concept-art/thumbs/above-us.webp)](../../../../public/assets/episodes/ep01/concept-art/above-us.png)

Keep the true blackout and the existing short control hold. Use the current grate rip, first bang, `duct_r04` scrape and receding `duct_r05_1` and `duct_r05_2` bangs to direct Giles’s attention upward and along the route. Stage the reaction so it is readable when the light returns. Okafor stays focused low on Voss. Clear reactions before Heins moves to the glass and looks at `labb_vent`. No new pause, repeated bang or extra grab of the camera.

The painting leaves the floor ambiguous. The `infection-kills` requirement keeps Voss’s body beside the glass. Preserve it and the overturned cart under the mist. Keep the neutral-white Lab B fixtures required by `lab-wing` and the existing emergency cues in `drop.json` and `quiet_restore.json`. Use the current red alarm spill and contrast to frame the hanging grille. Avoid a persistent red recolour of the work lights.

Derive the two settled impressions from the same pane-relative contact layout on completion and on the existing instant `grownInside` restore for `drop_done`. Replace the prior pair in place. Instant restore must bypass live pulses, sounds and reactions. Reset to a clean pane before the drop, including on death during the scene. This keeps legacy saves compatible without serialising transient particles or AI targets.

## Risks / Trade-offs

- **Crowding at the glass** → Test both side approaches, Jay standing on the intended mark and late squad arrivals. Prefer a shorter approach over a new delay.
- **Glare or marks hide the performance** → Check the face, burst and wrists from the centre and both side panes at normal exposure. Reduce opacity and extent first.
- **Effects leak to another kill or survive a reload** → Exercise another glass encounter, double restore, reset and disposal. Keep the observer scoped to Lab B.
- **A still hides a mistimed response** → Save a real-time clip with sound alongside the five matched frames. Review with the camera turned away as well.

## Migration Plan

Ship the briefing and matched approach first, then the contact response and the restored aftermath. The new state is visual and derived. Roll back by removing the local listener, contact reporting and staging changes together. Existing saves, art and story flags remain usable.
