# Design

## Context

See proposal.md (Why). The facts that shape the approach:

- **The session is gone when the scene plays.** `endSlice` opens the credits (`src/script/gameHost.ts:324`) and quits to
  the title as soon as they cover the screen. The station's renderer, scene and audio graph are disposed by the time the
  headline cards end (about 16 s in). Keeping the station alive for the scene would hold 1.5-2 GB for a 90 s room of two
  people.
- **There is a precedent for a 3D view outside the session.** The shell builds a renderer for the lab
  (`src/app/shell.ts:93`), and `src/sandbox/halePortrait.ts` builds Hale as a standalone `Humanoid` from
  `PoseLibrary`, `BodyModelLibrary` and the mocap packs, with no game around him.
- **The credits are a DOM overlay** (`src/ui/credits.ts`): `runSequence` shows the headline cards, then `startScroll`.
  The shell owns the music handoff (`showCredits`, `endCreditsScore`, `menuMusic.hold`).
- **Speech acting is pure.** `planSpeech` and `mouthCues` (`src/actors/speechActing.ts`) turn a line's text, emote and
  duration into jaw cues and gestures, with no speech manager needed.
- **Post-processing** already uses the `postprocessing` library (`src/render/post.ts`), which ships a depth-of-field
  effect.
- **The source loft** (`loft_16_interior.glb`, dasy444, Sketchfab Standard) has 5,860 triangles, 36 meshes and 11
  textures (several 0.5-0.8 MB PNGs). It has three walls, and the side at +X is open. One unit is about 0.39 m: the couch
  back is about 1.8 units tall and the ceiling about 8.4.
- **The cast table has no free Gemini voice:** all 30 prebuilt voices are in use (`docs/voice-casting-standard.md` §2).

## Goals / Non-Goals

**Goals**
- One self-contained, lazily loaded module that owns the scene's renderer, assets, timeline and audio from start to
  dispose, and that the credits call into at one point.
- A timeline written as data (shots, camera keys, focus keys, lines, cues), so the scene can be retimed without code.
- Reuse the game's body pipeline (rigging, poses, mocap, jaw acting), not a parallel one.

**Non-Goals**
- No general cinematic system or editor. A second scene that needs one can extract it from this module later.
- No physics, collision, AI or sequence engine in the scene. The bodies are posed and animated directly.
- No change to the opening credits or the title menu's credits.

## Decisions

### D1. A standalone scene module after the session, not a session sequence
The scene lives in `src/cinematic/twoWeeksBefore.ts`, with its timeline in `src/cinematic/twoWeeksBeforeTimeline.ts` and
its data in `src/data/cinematic/two_weeks_before.json`. It is imported with `import()` only when the slice's credits
open. It creates its own `THREE.WebGLRenderer` on the `#game` canvas, which the session has released, and disposes it at
the end.

*Alternatives:*
- **Keep the session alive and run a `src/data/sequences/` scene:** this holds the whole station in memory and fights the
  end-credits rule that the game is gone once the credits cover it.
- **A pre-rendered video:** it would be large, fixed to one resolution, ignore the quality and reduced-motion settings,
  and need a separate video pipeline.

### D2. The credits pause for the scene through one hook
`EndCredits.show` gains an optional `interlude: () => Promise<void>`. `runSequence` awaits it between the last headline
card and `startScroll`. While the interlude runs, the credits' visor canvas and controls are hidden, and the scene's canvas
shows beneath a black DOM layer that the scene fades.

The shell passes the hook only from `endSlice`'s `fromSlice` path. Escape calls `hide()` as today, and `hide()` also
aborts the interlude through an `AbortSignal`, so the scene stops its sound and disposes itself. A rejected interlude
(assets failed) is logged and the scroll starts.

*Alternative:* the scene opens its own overlay and reopens the credits after it. This was rejected because the credits
would close and reopen, and Escape and the music handoff would be duplicated.

### D3. Loading during the headline cards
When the slice's credits open, the shell starts `prepare()`, which loads the module and its assets in parallel (loft,
two bodies, mask, mocap pack, lounge track, VO, bass hit) and compiles shaders with `renderer.compileAsync`. The four cards
give about 16 s. If `prepare()` is still running when the cards end, the screen holds black and the scene starts when it
resolves. A 20 s ceiling skips the scene.

### D4. Assets and their sizes

| Asset | Source | Becomes | Budget |
|---|---|---|---|
| Loft | `loft_16_interior.glb` | `public/assets/cinematic/loft16.glb`, scaled 0.39 in the file (metres), cameras and lights dropped | Textures cut to 1024 px max (walls, floor), 512 px for small pieces |
| Fourth wall | — | A plane at the open +X side in the loft's dark wall material (`Material.003`), with a doorway frame | — |
| Mask | `oni_mask.glb` (MadeByYeshe, CC BY 4.0) | `public/assets/cinematic/oni_mask.glb`, prop conventions (metres, pivot at the centre of the back, front -Z) | 13k tris; textures 512 px |
| Masked man | "Male Character in Suit" (sthaarpit, CC BY), unrigged, 97.5k tris | `src/data/cast/topside/body.json`, prepared by the body pipeline with finger and twist bones | Decimate to about 40k tris; textures 1024 px (body), 512 px (head) |
| Hale | Existing `hale` body | Reused as is | — |

The loft is a whole environment, not a kit prop. It is converted with the same texture and glTF steps as
`docs/imported-props.md`, but it is not registered as a level prop, so the level budgets and the stand-in rule do not
apply. The mask is fixed to the masked man's `head` joint as a rigid attachment, the way held props ride a hand
(`src/actors/heldProps.ts`). The face under it is hidden by a mask-shaped cut of the head mesh, or by scaling the face
vertices in toward the skull, so nothing pokes through when the head turns.

As built (2026-11-29, tasks 2.3-2.4):
- The suit source is rigged, not unrigged: the same avatar exporter as Hale's body, with finger chains and two forearm twist
  bones a side, all weighted. `scripts/fix-topside-glb.mjs` keeps the artist's weights, as `fix-hale-glb.mjs` does, and
  decimates to about 38k triangles of body (the hands keep all of theirs).
- The mask is built into the body GLB as a mesh weighted wholly to `Head`, not attached at runtime. `bodyModel.ts` turns the
  head when it stands the spine up, so an offset taken from the bind pose would have put the mask off the face. Built in,
  it moves exactly with the face, and the face and hair are pushed back against the mask's real inner surface in the same
  frame. `oni_mask.glb` is the script's input. The scene loads only the body.
- The mask sits 3 cm further back than the nose allows, so its rim lies on the cheeks. The face under it is a near-black
  surface, and the eyes, teeth and lashes are dropped, so the alpha-cut eye holes and mouth slit show darkness. The strap
  is left off: set this close, its ends came out through the back of the hair.
- `topsideBody.test.ts` checks the rig, the triangle count, the mask's weights and that nothing comes out in front of the
  mask with the head turned ±30° and tilted 10°.

### D5. Staging (loft coordinates in metres after the 0.39 scale; source units in brackets)

```
            PAINTING WALL  z = -2.92 [-7.47]   painting x -1.44..+1.39, y 1.34..2.90
  +--------------------------------------------------------------------+
  | couch back                                    | arm  |   [lantern] |
  |   seat x -1.75..0       (M) masked man        | rest |             |  added
  |                         ~(-0.15, -2.32), faces +z x 0.15..0.45     |  fourth
  |       +--- coffee table ---+                                       |  wall at
  |       | x -1.10..+0.20     |       H  Hale ~(0.8, -0.1)            |  x = +2.85
  |       +--------------------+        faces the masked man           |
  |                                                                    |
  +--------------------------------------------------------------------+
            SHOJI WALL  z = +2.55 [+6.53], glowing paper
```

- **Masked man:** on the seat in front of the painting, close to the armrest. His left arm lies on the armrest and his
  right along the couch back. (Facing +z, the armrest at +x is on his left.) This is a new pose, `sitArmsOut`, in
  `src/data/cast/topside/poses.json`; it moves to the shared sit family only if another character uses it.

  As built (2026-11-29, task 2.5, reworked the same day at the user's request: the first version arched his back, twisted
  his right arm and splayed his shins).
  - **The couch:** the converted loft's floor in the middle of the room is a pit at y = 0.10. The seat top is at 0.47
    (0.37 m over the pit floor). The back cushion's face rises from the seat at z -2.45 to its top (0.75) at -2.70, about
    40° from vertical, with a flat top behind it to -2.95. The armrest bolster at x 0.15..0.45 rises to 0.81.
  - **Back:** `sitArmsOut` reclines him from the pelvis (57°) with the spine and chest gently rounded (-8°, -4°), not
    bent back, so his back lies along the cushion's face. Measured 5 cm bands from 0.55 to 0.70 m up sit 0-3 cm off it.
    His neck and head bend forward (-23°, -17°) to bring the mask round to Hale.
  - **Right arm:** abducted 53° and well behind him (-45°), so it slopes down from the shoulder (y 0.91) onto the back
    cushion. The elbow is bent 15° and the forearm turned up 11°, so the forearm lies on the cushion's face just below its
    top. The hand bends up 20° and rests on the cushion.

    Revised 2026-11-29 at the user's request. At 72° the arm stuck straight out at shoulder height, and the ceiling
    strip's shadow fell on the cushion's face well below it, so the arm read as floating. Measure the gap in the scene
    itself, with the look layer turning him to Hale. That turn brings the arm about 5 cm forward, down the cushion's
    slope. A headless fit without it put the arm on the cushion when, in the scene, it was 6-9 cm above. Measured in the
    scene in 5 cm strips straight down to the loft, the forearm's underside is now 0-1.5 cm from the cushion. The
    fingertips press up to 3 cm in. Near the shoulder, the upper arm still clears the cushion by 7-16 cm, as a shoulder
    held above a couch back does.
  - **Left arm:** out and a little forward (10°, -45°) with the elbow bent 28°, so the forearm lies along the armrest.
  - **Legs:** knees and ankles about hip-width apart (23 and 28 cm) with the thighs barely abducted (±6°), so the shins no
    longer splay.
  - **Hands:** `handPhysics.ts` gives `sitArmsOut` the `surface` hand shape, so both hands lie open on the cushions
    rather than curling into claws.
  - **Contact:** placed at (-0.15, 0.10, -2.32) facing +z, the seat takes 2.2 cm of his weight, the right forearm and
    hand rest on the back cushion and the calves touch the seat's front by 2.5 cm.
- **Masked man in shot C (added 2026-11-29 at the user's request):** he sits up straight in a second pose, `sitUpright`,
  in the same `src/data/cast/topside/poses.json`. It is switched in with no blend on the cut to C, so the cut hides the
  change. His back comes off the cushion, his spine and neck stand straight and his head faces +z, level, so the straight-on
  camera (D6) sees the mask square. His seat stays where it is on the cushion. His left forearm stays on the armrest, as
  in the wide shots, and his right hand comes off the couch back to rest on his right thigh.

  As built (2026-11-29, task 2.6), measured at the same mark as `sitArmsOut`:
  - **Torso:** pelvis 8° and spine, chest, neck and head summing to 0°, so the head faces +z with 0° pitch and yaw. The
    head joint is at y 1.25 (1.10 in `sitArmsOut`). His back stands 6-12 cm off the cushion's face, and the seat takes
    1.5 cm of his weight (pelvis offset -0.475).
  - **Legs:** the thighs keep `sitArmsOut`'s angle to the world (92° from vertical), so the knees and feet do not move on
    the cut.
  - **Left arm:** the upper arm hangs 27° out and turned 25°, with the elbow bent 76°, so the forearm lies on the armrest's
    inner edge and the hand on its cushion (1.4 cm into it).
  - **Right hand:** the upper arm is turned 25° and the elbow bent 48°, with the wrist flexed 15°, so the fingers and the
    heel of the hand rest on the right thigh (none deeper than 0.9 cm) and the palm arches over it.
  - **Hands:** `handPhysics.ts` gives `sitUpright` the `surface` hand shape, like `sitArmsOut`.
  - **The look target:** the scene clears Topside's look target in shot C. Otherwise it turns the level head toward Hale
    and away from the lens.
- **Hale:** stands past the end of the coffee table, facing the masked man on a diagonal. He uses his mocap idle with
  acting gestures from `planSpeech`.
  - **First:** 1.4 m from him.
  - **Then:** at (0.8, 0.10, -0.1), 2.4 m from him, so the shots take in the room (revised 2026-11-29 at the user's
    request).
  - **Now:** about 1 m further back, toward the shoji wall, at about (1.0, 0.10, 0.7), 3.2 m from him (revised again
    2026-11-29 at the user's request, with the shot list in D6). This frees the master shot to centre on the masked man.
    From the master camera, Hale is then a dark shoulder and head at the right edge of the frame.

  Check that his feet stand on the pit floor at the new mark (`previews/topside/floor-map.ts`).

  As built (2026-11-29, task 4.5): at (1.0, 0.7) his right foot stood 2.2 cm above the floor. The rug (top 0.104)
  ends at x 1.035 and the floor beyond it is at 0.082. He stands at **(0.82, 0.104, 0.72), yaw 17.8°**, with both feet on
  the rug, 3.2 m from the masked man. His head mark is measured again at the mark: (0.79, 1.645, 0.645).
- **Masked man lowered (2026-11-29, task 4.5, at the user's request: he looked as if he floated on the couch).** The
  measured contact was right (2.2 cm into the seat), but a couch gives under a seated man, and his didn't.
  - `sitArmsOut` drops the pelvis 4 cm more (pelvis offset -0.49), so the seat takes about 6 cm of his weight. His mark
    moves 2 cm forward to (-0.15, 0.104, -2.30), so his back sits only 1.6 cm into the back cushion.
  - The legs' foot planting keeps his feet on the floor, and the knees bend more.
  - The arms are raised to keep their contact: the left arm `[16, 0, -55]` with the elbow at 30°, and the right
    abducted 59°. In the scene, with the look turn, the right forearm stays 1.4 cm into the cushion to 1.2 cm above it.
    Both hands press 2-3 cm less than before. The left forearm sits about 1 cm deeper in the armrest's bolster.
  - The T7 hand lift still clears the armrest by 10 cm. The seated mask mark moves with the head, to
    (-0.075, 1.149, -2.62).
  - `sitUpright` (shot C) is unchanged: the close-up does not show the seat.
- All positions are starting values. They are tuned in the browser against the real bodies.

### D6. Shots, camera and focus

Times are approximate. The final times come from the recorded VO.

**Revised 2026-11-29 at the user's request: more angles, tighter timing.**

The first build had four shots in 89 s, and the flow felt wrong:
- Shot B held on Hale for 37 s and ten lines, five of them the masked man's. So his best lines ("The fourth was warm.",
  "They're resting.", "Then it was routine.") played to the back of his head.
- The 54 s of speech had 28 s of gaps around it (1.5 s on average, 4.3 s at the cut to B while its focus pull ran) and
  5 s before the first line.
- The settled shot A aimed past the masked man at the painting, with Hale's back filling the right half of the frame.

The revision cuts the way a film does: on who matters in the moment, not always on who is speaking. The scene stays on
the masked man and cuts to Hale for his key questions. It holds on Hale's face while two of the masked man's worst
answers play, and cuts back to the wide master for the exchanges.

It uses four framings (starting values, measured in the probe at `previews/topside/probe.ts`; tuned in task 4.5):
- **M, the master:** shot A's settled framing, moved.
  - The camera stands about 0.5 m further left, at about (0.55, 1.5, 1.9), and aims at the mask (-0.12, 1.0, -2.4),
    not at the painting. Lens 45 mm.
  - With Hale moved back (D5), the masked man sits in the centre under the painting, and Hale is a dark foreground
    shoulder at the right edge.
- **T, the masked man's single:** from about Hale's eyeline, looking down at him, at about (0.55, 1.35, -0.6). Lens 50 mm.
  A slow push-in of a few percent where the shot is long (shot 2).
- **T+, a tighter single:** T on a longer lens (about 65 mm), for the short, cold lines.
- **B, the reverse onto Hale:** over the masked man's left shoulder, as before, with a longer lens (about 50 mm). Hale now
  stands 3.2 m away, and the longer lens keeps his face readable against the shoji.

Shot list (times in seconds, from the start of the card; line times from the shot's start; T = the masked man, H = Hale):

| # | Shot | Start | Length | Lines (at) | Notes |
|---|---|---|---|---|---|
| 1 | A | 4.0 | 10.1 | T1 (3.0), H1 (5.6), T2 (7.6) | Fades in; the arc of the first build, ending on M. The blur clears as it settles. Hale's shoulder moves on H1 |
| 2 | T | 14.1 | 7.2 | T3 (0.3) "Eleven days on the trench wall…" | Slow push-in through the monologue |
| 3 | M | 21.3 | 4.0 | T4 (0.3) "…Three were mud." | |
| 4 | B | 25.3 | 2.1 | H2 (0.8) "And the fourth?" | The only slow focus pull: soft to Hale over 0.1-0.7 s, before his line |
| 5 | T+ | 27.4 | 3.2 | T5 (1.0) "The fourth was warm." | The held pause plays on his mask |
| 6 | B | 30.6 | 4.4 | H3 (0.3), T6 (2.7) "They're resting." | Stays on Hale's reaction while T6 plays. The masked man's shoulder moves on it |
| 7 | M | 34.9 | 3.9 | H4 (0.4) "Lab B isn't rated…" | Hale speaks as the foreground edge, and his shoulder and head move |
| 8 | T | 38.8 | 5.3 | T7 (0.3) "Then don't rate it… Quietly." | |
| 9 | M | 44.1 | 7.0 | H5 (0.3), T8 (2.6) "…Approved… pending." | |
| 10 | B | 51.1 | 5.1 | H6 (0.3), T9 (2.9) "Then it was routine." | Stays on Hale's reaction. The masked man's shoulder moves on T9 |
| 11 | M | 56.2 | 8.4 | H7 (1.3) "…What do I get?", T10 (3.8) | The held pause before H7 |
| 12 | T+ | 64.6 | 2.9 | T11 (0.3) "…comes down on the Halcyon." | |
| 13 | B | 67.5 | 2.8 | H8 (1.3) "…Yes." | The held pause plays on Hale |
| 14 | C | 70.3 | about 6.2 | T12 (1.0) | As before: `sitUpright`, straight on, push-in and head tilt. The bass hit about 1.4 s after the line ends, at about 76.5 |

- **Timing:** lines follow each other with a 0.5 s gap. There are deliberate longer pauses before T5 (1.2 s), H7
  (1.5 s) and H8 (1.5 s), and 0.6-0.9 s around the cut into shot 4. The first line comes 3 s after the fade-in, not
  5 s.
- **Length:** the scene runs about 76.5 s to the bass hit, against 92.7 s, with a cut every 2-10 s.
- **No two shots in a row share a framing.** Shot 7 is on M, not B, so it does not jump-cut from shot 6.
- **Shot B's focus:** only the first cut to B (shot 4) opens soft and pulls focus, over 0.6 s instead of 1.5 s. Later
  cuts to B open with Hale already sharp; a second pull would read as a mistake.
- **Shot C** follows Hale's "…Yes." on B, not a return to the wide framing.
- **Who moves over the shoulder:** whoever speaks as the foreground edge of a shot visibly moves (D7). This is the
  masked man in shots 6 and 10, and Hale in shots 1, 7, 9 and 11.
- **Reduced motion:** each shot holds its last camera key, as before. The arc and the push-ins in shots 2 and 14 drop,
  and the focus changes and the masked man's movements still play.

As built (2026-11-29, task 4.3):
- **Shot ids:** `A`, `T1`, `M1`, `B1`, `T+1`, `B2`, `M2`, `T2`, `M3`, `B3`, `M4`, `T+2`, `B4`, `C`. The times are the
  table's, and the bass hit is at 76.5 s.
- **Arc:** shot A takes M's 45 mm lens, since a shot has one lens and it settles on M. It aims at M's target all the way,
  from (2.0, 0.55, 1.9) through (1.4, 1.05, 2.1) to M.
- **T and B:** T aims at M's target, and shot 2 pushes in 4%. B's camera is at (-0.074, 1.022, -3.008), recomputed for
  Hale's new mark. His head mark, (0.981, 1.615, 0.564), is the old measurement moved and turned with him, not measured
  again. All camera positions and marks are for task 4.5 to tune.
- **Same camera:** the validator rejects neighbouring shots that share a lens and any key's position and target.
- **Gap before the last line:** the table leaves about 1.8 s between "...Yes." (a 0.73 s recording) and "Thank you,
  Director.", more than the 0.5 s of "No dead air between lines". The table's times are used.

As built (2026-11-29, task 4.5; framed with `previews/topside/frame.ts` and `shoot-frame.mjs`, local):
- **M:** the camera stands at (0.30, 1.6, 2.25), aiming at (-0.12, 1.02, -2.4), on a 45 mm lens.
  - The mask sits at the centre of the frame (0.50, 0.47 of its width and height). Hale's head and shoulder are the
    right edge (head at about 0.92, 0.22), with the lantern between them.
  - Shot A's arc runs from (1.82, 0.55, 1.95) through (1.2, 1.1, 2.15) to M, with every key aimed at M's target.
- **T:** on Hale's eyeline, 2.25 m from the mask: from his head mark toward the seated mask, at (0.499, 1.475, -0.469),
  aiming at (-0.11, 0.98, -2.42) on 50 mm. The mask sits in the upper third (0.53, 0.38). Shot 2 pushes in 4%, to
  (0.474, 1.455, -0.547).
- **T+:** T's camera and target on 65 mm. The mask sits at (0.55, 0.34), with its horns inside the frame.
- **B:** on the line from Hale's head through the masked man's left shoulder, 0.3 m behind the shoulder and 0.2 m above
  it, at (-0.057, 0.961, -2.984). It aims at (0.79, 1.4, 0.645) on 60 mm, longer than the 50 mm planned: Hale stands
  3.8 m away, and 60 mm keeps his face readable against the shoji. His head is in the centre of the frame. The mask's rim
  and the shoulder are soft at the right edge, and the fourth wall closes the left.
- **Fourth wall:** shot B looks out of the open +X side, so the wall is built now (task 6.2 still owns its lighting and
  the doorway question).
  - A 6.4 × 3.2 m plane at x = 2.86, centred at y 1.857 (the other walls run from 0.26 to 3.45), faces into the room.
  - It uses its own `FrontSide` copy of `Material.003` and shares the loft's textures. The stage frees its geometry
    and material.
- **Focus on Hale follows his face (fixed 2026-11-29 at the user's report: in shot B it did not stay on his face).**
  - Keys `on: haleHead` focused on the fixed mark, his head joint. That joint sits inside the skull, 10-12 cm behind his
    face, and his face moves with his idle and his lines. So the focus fell 8-19 cm behind it, and with B's 0.35 m
    range his face took 12-56% of the full blur, changing from moment to moment.
  - Now the timeline takes an optional `liveMark` resolver. The module resolves `haleHead` to his face as it is now:
    `TwoWeeksStage.haleFace()`, the point (0, 0.04, -0.124) in his head bone's frame, between the eyes and the nose
    bridge.
  - Through all four cuts to B the focus now stays within 2 cm of his face. The one exception is 7.5 cm, for an instant
    as he turns his head.
  - The look and the data keep the fixed mark.
- **Checks:**
  - No frame of the 14 shots, first or last, shows empty space: drawn with a green sky, none has a green pixel.
  - Hale's feet stand on the rug: 0 to -0.2 cm from it.
  - In the master, Hale's head moves 46-83 px on screen (1280 × 720) through H1, H4, H5 and H7, and his shoulder
    32-70 px. Standing idle, he moves about 10 px.

The table below is the first build's shot plan. Shot A's arc, shot B's camera and shot C still hold as written; its times
and its A' are replaced by the list above.

| Shot | Time | Camera | Focus (depth of field) |
|---|---|---|---|
| Card | 0-4 s | — | "TWO WEEKS BEFORE" on black (DOM), fades in and out |
| **A** | 4-30 s | Fades in from black. An 8-10 s rising arc around Hale from his right at about 0.55 m high (about 1.3 m behind him) to his left at about 1.6 m (about 1.95 m behind him, 0.6 m to his left), ease-out, settling with Hale on the right third. The room reads: tall shoji, L-couch, painting, lantern. Lens 32 mm equivalent | Bokeh starts large and falls to its resting value as the arc ends (both are driven by the same eased progress); focus distance follows the mask |
| **B** | 30-60 s | Over the masked man's left shoulder: on the line from Hale's head through that shoulder, 0.3 m behind it and 0.2 m above, looking at Hale against the lit shoji wall. Lens 40 mm | Starts with focus at 0.4 m (all soft), then pulls to Hale's head distance over 1.5 s, finishing before his first line in the shot. Shallow range, so the shoulder, hair and mask edge stay soft |
| **A'** | 60-75 s | The A framing, static | Focus on the mask |
| **C** | 75-85 s | Straight on to the mask and level with it, about 0.5 m in front of it on the line it faces (+z), so the whole mask shows from the horn tips to the chin, above the subtitle, with the collar below (revised 2026-11-29 at the user's request; the first build stood 0.3 m off and cut off the lower mask). Topside sits up straight (`sitUpright`, D5). Lens 35 mm; a push-in of about 5% over the last line | Focus on the mask, with the couch back and the painting's lower edge soft behind it. The head leans about 6° forward, toward the lens, on "appreciates you" |
| Black | 85 s | Hard cut on the bass hit | — |

  As built (2026-11-29, task 4.1; `src/data/cinematic/two_weeks_before.json`, checked by `data/types/cinematic.ts`):
  - **Times (first build, replaced by the revised shot list above):** the card holds 0-4 s, A starts at 4, B at 32.5,
    A' at 69.7 and C at 86.3. The bass hit is at 92.7 s and black holds for 2 s. Every recording ends inside its shot.
  - **Shot A's focus:** keeping focus on the mask would leave the mask sharp from the first frame, however large the
    bokeh. So A opens focused at 0.4 m and eases onto the mask, with the bokeh falling from 6 to 2.5 on the same eased
    progress as the camera (0-9 s).
  - **Shot B's camera:** 0.3 m behind the shoulder is z = -3.01, about 9 cm behind the painting wall's face (-2.91). The
    wall must be drawn one-sided, or the camera must come forward (see "As built (task 5.1)" below).
  - **Marks:** the focus and look points (Hale's head, the mask seated and upright) were measured on the posed bodies,
    headless, so Hale's is from the fallback idle, not his mocap idle. Task 6.2 tunes them with the camera keys.

- **Depth of field:** `postprocessing`'s `DepthOfFieldEffect`, with `worldFocusDistance`, `worldFocusRange` and
  `bokehScale` keyed by the timeline. It sits alongside a small tone-mapping and vignette pass, not the game's full
  `createPost` chain. That chain is built around the station's grade and hit marks.
- **Quality setting:** lowers the depth-of-field resolution scale; the look is kept.
- **Reduced motion:** each shot holds its last camera key, and the focus keys and the head tilt still run.
- **Lighting (revised 2026-11-29 at the user's request):** every glowing surface of the loft lights the room for real,
  not only as an emissive texture. The glowing surfaces share `Material.005`; their positions were measured off the
  converted loft:
  - **Light from outside, through the shoji** (spec "Light comes in through the shoji"). A shadow-casting `SpotLight`
    stands behind each shoji and shines in through it:
    - the shoji wall's spot at (0, 2.9, 5.95), aiming at (-0.3, 0.9, -1.0), half-angle 0.78 rad;
    - the tall shoji's spot at (-5.38, 2.6, -2.35), aiming at (-0.4, 0.7, -2.35), half-angle 0.62 rad.

    The glowing mesh casts no shadow, so the paper lets the light through. Each spot's `map` is the shoji itself: the
    panel's triangles, cut from the glowing mesh, are rendered with their paper texture from the spot's position through
    its shadow camera's projection (fov = 2 × angle, aspect 1), so only the paper passes light and the lattice's shadow
    falls into the room. Starting values: 320 cd and 200 cd.
  - `RectAreaLight`s for the paper's own soft glow: the shoji wall (z = 2.53, 5.5 × 3.1 m) and the tall shoji (x = -2.76,
    1.1 × 3.1 m), both facing the room at 1 nit. The ceiling strip over the painting (y = 3.42, 5.7 × 1.05 m) faces
    down at 4 nits.
  - Shadow-casting `PointLight`s inside the two paper lanterns, at (0.94, 0.72, -2.41) and (-2.5, 0.92, 1.8).
  - Area lights cast no shadows, so one soft shadow-casting `SpotLight` stands in for the strip, at (-0.2, 3.35, -2.3)
    aiming down and forward. It puts the bodies' contact shadows on the couch and floor.
  - A near-zero hemisphere light for the night. There is no added key or fill.
  - The emissive maps stay, so the panels themselves still glow.
  - Bodies cast shadows through `Humanoid.update(dt, cameraPosition)`, as in the game. Setting `castShadow` and
    `receiveShadow` on every object in a humanoid made its procedural fallback body draw instead of the model (found in the
    staging preview).
  - Other starting values (preview, ACES, exposure 1): lanterns 1.6 and 1.2 cd, strip shadow light 6. Shadows use
    `PCFShadowMap`: three removed `PCFSoftShadowMap`.
  - On Low quality the lantern shadows may drop. That is measured in task 6.3.
- **Fourth wall:** a 6.4 × 3.2 m plane at x = 2.86 in the wall material (`Material.003`). The reverse shot B sees it.

  As built (2026-11-29, task 5.1; `src/cinematic/twoWeeksBefore.ts` with `…Assets`, `…Stage`, `…Audio` and `…Picture`):
  - **Walls one-sided:** the converted loft marks every material double-sided, so shot B was black: the painting wall
    stood in front of the lens. The wall faces point out of the room, so the stage draws `Material.003` with `BackSide`
    (the room looks the same, and the camera behind the wall sees through) and keeps `shadowSide` double. **Task 6.2:**
    the fourth wall needs its own copy of that material, or must face out of the room too.
  - **Bokeh scale:** `DepthOfFieldEffect` blurs by texels of its own buffer, so the data's `bokeh` is multiplied by that
    buffer's rows / 540 (1080p at half resolution). The look is then the same on every screen and tier. Resolution
    scales: Low 0.5, Medium 0.75, High 1.
  - **No look target (shot C):** an NPC with no look target gets an idle gaze that wanders up to about 10°. So
    `look: null` turns his head to a point level with his eyes, far ahead.
  - **Own copies:** the scene builds its own clip library (not the shared one, which the title screen may be filling)
    and gives the two bodies no gore system (nobody is hurt, so it is never called).
  - **Interface (tasks 5.2, 5.3):** `new TwoWeeksBefore({ canvas, audio, quality, reducedMotion, subtitles })`.
    `canvas()` resolves with `#game` once the session has released it. `audio` is the menu engine's context and master
    with the voice, music and SFX volumes. `prepare()` rejects after 20 s or on a failed asset; `play(signal)` resolves
    at the end or on abort and rejects when it cannot play; `dispose()` is safe at any time. The shell also loads
    `ui/styles/twoWeeks.css`. The overlay and the raised canvas sit above the credits (z 55 and 60).
  - **Ending:** the picture and the assets are freed when the 2 s of black end. The bass hit rings on into the scroll,
    and its audio nodes go when it ends, or at once on `dispose()`.

### D7. Speech and jaw
Hale's and Topside's lines play as plain `AudioBufferSourceNode`s on a small graph the scene owns: voice, music, crowd
(D9) and bass buses into one master. Subtitles use the game's subtitle DOM styling. Hale's jaw and gestures come from
`planSpeech(text, emote, duration, id)` sampled each frame. Topside's jaw is never seen, but his head and hands use the
same gesture plan, so he moves while he talks.

**Revised 2026-11-29 with the shot list (D6): movement over the shoulder.** Whoever speaks as the foreground edge of a
shot must visibly move, or the voice seems to come from nowhere.
- **Hale:** his speech movement (head nods, the talk capture on his trunk and his arm gestures) should already show from
  behind. Check it in shots 1, 7, 9 and 11, where he is the edge of the master. If it reads too little from behind,
  raise his gesture scale for the scene.
- **Topside, the generic gestures:** turn his arm gestures off. His couch poses are not in the animator's `ARMS_BUSY`
  set, so generic gestures would lift his arms off the couch back and the armrest (D5 fits them to the cushions). His
  speech nod and trunk motion may stay if they keep his arms on the cushions.
- **Topside, placed by hand:** a few small movements on his lines, keyed in the scene data like the close-up's head
  tilt. Each eases in and back out over about 0.4-0.8 s. Starting set:
  - T6 "They're resting." (shot 6, over his shoulder): his head turns about 8° toward Hale and settles.
  - T9 "Then it was routine." (shot 10, over his shoulder): a slight chin lift and a settle back into the cushion.
  - T3, the monologue (shot 2): a slow tilt of the head, about 4°, across the line.
  - T7, on "Quietly." (shot 8): his left hand lifts off the armrest and settles, the fingers spreading.
  - T11 (shot 12): a slow lean of the head toward the lens, short of shot C's tilt.

  The data carries a list of these per shot. Each entry names the line, a time into it, a duration, and a head
  turn, tilt or nod in degrees, or the left hand's lift. The validator rejects an entry that runs past its shot.
  The stage applies them after the pose and look, as it does the head tilt.

As built (2026-11-29, task 4.4):
- **Data:** a shot's `moves` list. Each entry has `line` (one of that shot's), `at`, `duration` and exactly one of
  `turn` (+ toward his left, where Hale stands), `tilt` (+ toward the left shoulder), `nod` (+ forward, toward the
  lens) or `lift` (metres). It eases in over the first half of `duration` and back out over the second, so the short
  ones take 0.7 s each way and the monologue's tilt runs its whole line.
- **Starting set:** T3 tilt 4° over 6.2 s; T6 turn 8°; T9 nod -5°; T7 lift 0.08, starting in the recording's pause
  before "Quietly." (3.4-4.1 s into it) and highest as the word starts; T11 nod 4°.
- **Arm gestures:** off through his motion profile (`data/cast/topside/motion.json`, `talkArms` 0). With them on, his
  right hand left the cushion by 27 cm. The existing idle sway still slides both arms up to about 4 cm along the
  cushions.
- **Hand lift:** the forearm swings up about the elbow, which stays on the armrest, and the left fingers spread about
  their splay axes. The stage hands each moved bone back before the body's next step, so nothing adds up.
- **Probe** (`previews/topside/shoot-moves.mjs`, local): through every line the arms keep their contact (each hand's
  and forearm's gap to the loft varies by about 3 cm at most), and the left hand goes from on the armrest to 6 cm clear
  of it and back.

### D8. The masked voice
- **Speaker:** a new `topside` speaker with `"name": "Topside"` in `speakers.json`, and an entry in `voCast.ts` pinned
  to `gemini-3.8-flash-tts`.
- **Source voice:** borrowed from an overheard-only speaker (first audition `Iapetus`, then `Alnilam`). Recorded one line
  per request (the 3.8 two-speaker limit).
- **Bake:** a new `scripts/topside-voice-bake.ts` reads the plain takes and writes the shipped clips. The chain is
  `rubberband=pitch=P:formant=preserved` (starting at P = 0.75, about −5 semitones, tuned by ear toward 0.5) →
  `equalizer=f=700:t=q:w=1.2:g=6` (the hollow lacquer) → `aecho=0.8:0.6:4:0.35` (the early reflection inside the mask) →
  `lowpass=f=4000` → mixed with 25% of the pitched, unmasked signal → the project's VO tail (`highpass=f=75`, fades,
  `loudnorm=I=-16:TP=-1.5:LRA=11`).
- **Picked by ear (2026-11-29):** the user chose `Alnilam` and P = 0.85 (about −3 semitones), shallower than the
  starting value. `Alnilam` is also the Dock Guard's voice, which is not overheard-only. All 12 lines are recorded.
- **Plain takes (as built 2026-11-29):** the generator writes Topside's takes to `scripts/vo-plain/` (`takeDir` in
  `voCast.ts`), so the bake can be rerun at another pitch without processing its own output.
- **Noise after every line (fixed 2026-11-29):** the 3.8 model replies with a whole WAV file ending in a C2PA
  content-credentials chunk. The generator wrapped it again, so the chunk played as 0.16 s of noise. Both generators
  now cut clips from the speech alone (`scripts/lib/voWav.ts`), and all 12 takes were cut again from their saved
  recordings and rebaked.
- **Word check:** the bake runs the word check (`scripts/lib/voCompare.ts`) on every output clip and refuses to ship a
  clip that fails. The chain's values are recorded in `docs/voice-casting-standard.md`.

*Alternative:* process the voice live in Web Audio. This was rejected because the word check could not cover what
players actually hear, and pitch shifting with formants kept is not available live.

### D9. Music and the bass hit
- **Lounge track:** `tag-fm-02`: slower than TAG FM 01 (about 84 BPM), darker voicings, a quote of the 01 hook
  re-harmonised. It plays dry through a gentle room reverb at about −24 LUFS, under the −16 LUFS dialogue. Revised
  2026-11-29 at the user's choice: 01's numpy renderer was never in the repo and could not be found, so
  `scripts/cinematic-audio-render.ts` (TypeScript, in the repo) renders it, and the bass hit, following the notes in the
  TAG FM README.
- **Crowd beyond the shoji (added 2026-11-29 at the user's request):** the Commons' recorded murmur bed (`ambCommons`,
  `assets/audio/ambience/bed-commons-murmur.mp3`, already in `src/audio/sounds/ambience.ts`) loops on its own bus.
  - It passes through a lowpass at about 700 Hz (Q 0.7) and a small room reverb, so it reads as people in the next room
    through paper walls: a murmur with no words.
  - It sits at about −34 LUFS, 10 dB under the lounge track, and fades up with the picture.
  - No new asset is needed; `cinematic.ts` (task 3.5) only names the existing file for the scene to load.
- **Bass hit (revised 2026-11-29 at the user's request):** an ominous, instant blackout sound with no hitting noise and
  next to no high frequency. A generated drone sinks from about 46 to 34 Hz, held for 0.7 s and gone by 4.5 s: two tones
  slightly apart over a low rumble, with quiet second and third harmonics for small speakers, all lowpassed at about
  220 Hz. The first version's low-mid knock was removed.
- **The ending:** on the bass hit, the lounge track's and the crowd's gains drop to zero within 10 ms on the same
  audio-clock time as the hit and the black frame. All three are scheduled against `AudioContext.currentTime`, not
  timers.

### D10. Music handoff in the shell
- **Fading the score:** `showCredits({ fromSlice })` already holds the menu theme and carries the surveillance score. The
  shell fades the score to silence over 3 s, starting when the last headline card begins its fade-out.
- **"Pressure" for the scroll:** when the interlude resolves (bass hit plus 2 s, or a skip), the shell releases the menu
  theme hold with a 3 s fade, so "Pressure" carries the scroll and is already playing when the title appears.
- **Credits from the title menu:** these are unchanged.

As built (2026-11-29, tasks 5.2 and 5.3; `src/ui/credits.ts`, `src/app/creditsRun.ts`):
- **Hook shape (D2):** `interlude` is `{ lastCardOut?(), play(signal) }`, not a bare function: the shell has to hear of
  the last card's fade to start the score's. Each showing has its own `AbortSignal`, so a closed interlude that ends late
  cannot start the scroll of a later showing.
- **Black before the card:** the whole credits screen (backdrop, visor, controls) fades to black together with the last
  card (`#credits.fading`; revised 2026-11-29 at the user's request, it used to cut). The scene starts only when the
  score's 3 s fade is over, so about 1.9 s of black follows. The black then fades off the scroll over 1.2 s.
- **Keys:** during the interlude every key but Escape is swallowed. The title menu under the credits takes focus when the
  session ends, so Enter would otherwise start a game behind the scene.
- **Title preparation waits:** from the slice's credits opening until the interlude ends or the credits close, the shell
  holds the title's background preparation (`IdleGate.hold`), so it cannot stall the scene's loading or its frames.
- **Music:** the theme is held from the opening even when no score is left playing, until the scene ends or is skipped.

### D11. Script (draft agreed in exploration; wording can still change)

Every callback is to a line already in the game. The last line is fixed.

| Shot | Speaker | Line | Pays off |
|---|---|---|---|
| A | Topside | You came a long way to stand, Director. | |
| A | Hale | I won't be staying long. | |
| A | Topside | No. You'll be going back down. | |
| A | Topside | Eleven days on the trench wall. There's a vent down there that's been closed longer than we've had words. | Sung: "Mud from the trench" |
| A | Topside | We brought up four cores. Three were mud. | Boardroom: "column four" |
| B | Hale | And the fourth? | |
| B | Topside (off) | The fourth was warm. | Giles: the coolant was warm |
| B | Hale | What happened to the dive team? | |
| B | Topside (off) | They're resting. | |
| B | Hale | Lab B isn't rated for live culture. | |
| B | Topside (off) | Then don't rate it. Doctor Voss will culture it. Quietly. | Voss, day −10 |
| B | Hale | Okafor will ask questions. | |
| B | Topside (off) | Then he'll be answered. Approved... pending. | Okafor's three requests |
| B | Hale | And if it gets out of Lab B? | |
| B | Topside (off) | Then it was routine. | "Routine quarantine" |
| A' | Hale | ...What do I get? | |
| A' | Topside | A seat up here. A window that isn't holding back the sea. | |
| A' | Topside | The second core comes down on the Halcyon. | Cold open: "It's in the hull" |
| A' | Hale | ...Yes. | |
| C | Topside | Thank you, Director. TAG appreciates you. | Hale's own sign-off |

Hale's register: smooth and rehearsed, cracking only at "And if it gets out of Lab B?" and "...Yes." Topside: unhurried,
quiet and amused; he never raises his voice.

## Risks / Trade-offs

- **The masked man is too heavy (97.5k tris, unrigged)** → decimate before rigging and check the hands and sleeve cuffs
  in the cast motion sandbox. If auto-rigging tears the suit at the shoulders, fall back to Q.SARDOR's Mixamo-rigged
  "Business Man" body under the same mask.
- **The couch pose sinks into the cushions** → the black suit on the black couch hides small overlaps, by design. Pose
  against the couch's measured seat height (about 0.4 m above the floor) and back plane, and check from all four camera positions.
- **The mask clips the face or hair** → hide or pull in the face vertices (D4), and check while the head turns and tilts
  for shot C.
- **The Sketchfab Standard licence forbids handing out the file** → the user has accepted this. The GLB is still served
  publicly. It is credited by title and author, and `credits.test.ts` accepts the licence by name, not by pattern.
- **Depth of field costs too much on weak GPUs** → it runs at half resolution on Low quality; the scene has nothing else
  heavy.
- **Two WebGL contexts at once** → the session's renderer is disposed before the interlude starts. The scene checks for
  this and waits for it.
- **A full octave drop sounds synthetic or fails the word check** → the bake stops at the deepest setting that passes,
  and tuning stays in the user's hands by ear.

## Migration Plan

No data migration. The scene sits behind the slice's credits only. Rolling back means not passing the interlude hook, and
the credits return to their current behaviour.

## Open Questions

- **The lounge track's key and tempo** are set at render time, by ear against the dialogue.
- **The exact pitch factor** for the voice is tuned by ear, within the limit set by the word check.
- **Whether the fourth wall gets a doorway:** this is decided while framing shot B, depending on whether its edge is in
  the frame.
