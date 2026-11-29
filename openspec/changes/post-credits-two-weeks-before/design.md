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
  - **Right arm:** mostly abducted (72°) and only a little behind him (-25°), nearly straight, so it lies along the back's
    top without twisting.
  - **Left arm:** out and a little forward (10°, -45°) with the elbow bent 28°, so the forearm lies along the armrest.
  - **Legs:** knees and ankles about hip-width apart (23 and 28 cm) with the thighs barely abducted (±6°), so the shins no
    longer splay.
  - **Hands:** `handPhysics.ts` gives `sitArmsOut` the `surface` hand shape, so both hands lie open on the cushions
    rather than curling into claws.
  - **Contact:** placed at (-0.15, 0.10, -2.32) facing +z, the seat takes 2.2 cm of his weight, the right hand rests on
    the back's top and the calves touch the seat's front by 2.5 cm.
- **Hale:** stands past the end of the coffee table at about (0.8, 0.10, -0.1), about 2.4 m from the masked man on a
  diagonal (revised 2026-11-29 at the user's request; it was 1.4 m), so the shots take in the room. He uses his mocap idle
  with acting gestures from `planSpeech`.
- All positions are starting values. They are tuned in the browser against the real bodies.

### D6. Shots, camera and focus

Times are approximate. The final times come from the recorded VO.

| Shot | Time | Camera | Focus (depth of field) |
|---|---|---|---|
| Card | 0-4 s | — | "TWO WEEKS BEFORE" on black (DOM), fades in and out |
| **A** | 4-30 s | Fades in from black. An 8-10 s rising arc around Hale from his right at about 0.55 m high (about 1.3 m behind him) to his left at about 1.6 m (about 1.95 m behind him, 0.6 m to his left), ease-out, settling with Hale on the right third. The room reads: tall shoji, L-couch, painting, lantern. Lens 32 mm equivalent | Bokeh starts large and falls to its resting value as the arc ends (both are driven by the same eased progress); focus distance follows the mask |
| **B** | 30-60 s | Over the masked man's left shoulder: on the line from Hale's head through that shoulder, 0.3 m behind it and 0.2 m above, looking at Hale against the lit shoji wall. Lens 40 mm | Starts with focus at 0.4 m (all soft), then pulls to Hale's head distance over 1.5 s, finishing before his first line in the shot. Shallow range, so the shoulder, hair and mask edge stay soft |
| **A'** | 60-75 s | The A framing, static | Focus on the mask |
| **C** | 75-85 s | Hale's eye line, about 0.7 m from the mask and slightly low; a push-in of about 5% over the last line | Focus on the mask, with the painting soft behind it. The head tilts about 6° toward the lens on "appreciates you" |
| Black | 85 s | Hard cut on the bass hit | — |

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

### D7. Speech and jaw
Hale's and Topside's lines play as plain `AudioBufferSourceNode`s on a small graph the scene owns: voice, music, crowd
(D9) and bass buses into one master. Subtitles use the game's subtitle DOM styling. Hale's jaw and gestures come from
`planSpeech(text, emote, duration, id)` sampled each frame. Topside's jaw is never seen, but his head and hands use the
same gesture plan, so he moves while he talks.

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
- **Word check:** the bake runs the word check (`scripts/lib/voCompare.ts`) on every output clip and refuses to ship a
  clip that fails. The chain's values are recorded in `docs/voice-casting-standard.md`.

*Alternative:* process the voice live in Web Audio. This was rejected because the word check could not cover what
players actually hear, and pitch shifting with formants kept is not available live.

### D9. Music and the bass hit
- **Lounge track:** `tag-fm-02` comes from the same numpy renderer as TAG FM 01: slower (about 84 BPM), darker voicings,
  a quote of the 01 hook re-harmonised. It plays dry through a gentle room reverb at about −24 LUFS, under the −16 LUFS
  dialogue.
- **Crowd beyond the shoji (added 2026-11-29 at the user's request):** the Commons' recorded murmur bed (`ambCommons`,
  `assets/audio/ambience/bed-commons-murmur.mp3`, already in `src/audio/sounds/ambience.ts`) loops on its own bus.
  - It passes through a lowpass at about 700 Hz (Q 0.7) and a small room reverb, so it reads as people in the next room
    through paper walls: a murmur with no words.
  - It sits at about −34 LUFS, 10 dB under the lounge track, and fades up with the picture.
  - No new asset is needed; `cinematic.ts` (task 3.5) only names the existing file for the scene to load.
- **Bass hit:** a generated sub hit at about 38 Hz with a pitch drop and a 4 s tail, plus a short low-mid transient so it
  reads on laptop speakers.
- **The ending:** on the bass hit, the lounge track's and the crowd's gains drop to zero within 10 ms on the same
  audio-clock time as the hit and the black frame. All three are scheduled against `AudioContext.currentTime`, not
  timers.

### D10. Music handoff in the shell
- **Fading the score:** `showCredits({ fromSlice })` already holds the menu theme and carries the surveillance score. The
  shell fades the score to silence over 3 s, starting when the last headline card begins its fade-out.
- **"Pressure" for the scroll:** when the interlude resolves (bass hit plus 2 s, or a skip), the shell releases the menu
  theme hold with a 3 s fade, so "Pressure" carries the scroll and is already playing when the title appears.
- **Credits from the title menu:** these are unchanged.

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
