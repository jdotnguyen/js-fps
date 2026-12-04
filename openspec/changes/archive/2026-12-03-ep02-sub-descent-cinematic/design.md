# Design

## Context

**The post-credits Topside call** (`src/cinematic/topsideCall*`, `src/data/episodes/ep01/cinematic/topside_call.json`):
- It is the one cutscene in the game with depth of field, ACES tone mapping and a vignette.
- It has timed camera and focus keys, hand IK onto props, scheduled VO with a phone-line filter, and a lifecycle of
  `prepare()`, `play()` and `dispose()`.
- It creates its own renderer, only once the play session is gone (`shell.ts`).
- Its scene types (`src/data/types/cinematic.ts`) are written around one actor, `topside`.

**Episode 1's cold open** (`src/ui/coldOpen.ts`, `src/ui/coldOpenTimeline.ts`, `src/app/coldOpenClips.ts`):
- It is DOM, CSS and Web Audio on black, so the session can load underneath without stutter.
- Its lead lines and "THREE DAYS LATER" are constants in `coldOpenTimeline.ts`.
- Its call and cues are baked by `scripts/cold-open-bake.ts` into `src/data/episodes/ep01/coldOpenCall.json`.

**The station's exterior** (`src/render/fx/`) is already built:
- `exteriorLight.ts`: water colour and fog to black by about 30 m, shadowless spot lamps (`MAX_EXTERIOR_LAMPS`).
- `shafts.ts`: light shafts.
- `oceanLife.ts`: instanced swimming fish, plankton and bubbles, in one draw call each.
- `abyss.ts`: marine snow, light rays and a large silhouette on a 52 s cycle.
- `subModel.ts`: the Halcyon (a 14.5 m Kilo-class boat).

**Josh**:
- He already has a voice cast entry (`scripts/lib/voCast.ts`: `josh`, Gemini `Iapetus`, `gemini-3.1-flash-tts-preview`)
  and a speaker entry, from `ep02-freight-storage`.
- His body model (Renderpeople "Nathan Animated 003", CC BY 4.0) is in the user's Downloads folder and not imported.

## Goals / Non-Goals

**Goals:**
- A New Game of Episode 2 never shows a loading screen on a machine that loads within the cold open.
- One cinematic player that both scenes run on, so the next cutscene is mostly data and a stage.
- The post-credits scene looks and sounds exactly as it does today after the split.
- The cold open becomes data, so each later episode's call is a data file and a bake, not code.

**Non-Goals:**
- Cutscenes inside play: in-engine sequences stay as they are, without depth of field.
- The cold opens of Episodes 3-5. Only the ladder and its days are fixed here.
- Lip sync beyond what Josh's rig allows (see Risks).

## Decisions

### D1. Cold open, then the cinematic on the loaded session, then play

```
 New Game (Ep2) -> signal loss -> COLD OPEN (2D, on black)        -> cinematic -> black -> fade into play
                                  session loads underneath,
                                  incl. a "cinematic" stage
```

- The session loads under the cold open exactly as Episode 1's does. One extra loading stage loads the cinematic's
  assets and compiles its programs on the session's renderer (D3).
- When the cold open hands off, the session stays paused (no simulation, no game audio, no HUD), and the cinematic
  draws its own scene through its own composer on the session's renderer and canvas.
- At the end it cuts to black, its sound tails out, and the session unpauses and fades in.
- *Why*: there is no loading screen anywhere on a normal load, and there is only one WebGL context. The cinematic can
  build its exterior from the same modules the station uses.
- *Alternatives*:
  - The cinematic on its own renderer before the session (the first draft of this change). Rejected: it leaves a
    loading screen after the cutscene.
  - The cold open covering the cinematic's load, and audio on black covering the session's. Rejected: a slow machine
    still lands on a loading screen, and the black stretch has to last as long as the load.

### D2. A shared cinematic player, split out of `topsideCall*`
- **Shared** (`src/cinematic/`):
  - the picture: composer, depth of field, tone mapping, vignette, and SMAA by tier;
  - the timeline sampler: shots, camera and focus keys, eases, reduced motion;
  - the scene audio scheduler: lines, cues, beds, filters, buses;
  - the title card on black, skip handling, and the `prepare`/`play`/`dispose` lifecycle.
- **Two ways to get a renderer**:
  - the picture either creates its own (the post-credits scene, after the session is gone);
  - or takes the session's renderer and canvas and does not dispose them (Sub Descent).
  - Either way it restores the renderer's state it changes (tone mapping, output colour space, size, clear colour,
    shadow map settings) when it ends.
- **Per scene**: a stage module (rooms, cast, props, lights, look and hand placement), a props module, an assets list
  and the scene JSON.
- **Types**:
  - each shot's `topside` becomes `cast: { <actorId>: { pose, look } }`, and staging's `topside` becomes
    `cast: { <actorId>: mark }`;
  - a shot may also name a `set` (`cabin` or `exterior`; design D5), so one scene holds more than one stage;
  - `topside_call.json` is migrated in the same commit.
- **Regression gate**: the existing `topsideCall*.test.ts` pass with only renames, and `scripts/topside-call-frames.mjs`
  frames taken before and after the split match by eye at every shot middle.

### D3. The cinematic as a loading stage
- `episode.json` gets `openingCinematic: "<scene id>"`. Episode 2's is `"sub_descent"`.
- The session's loading pipeline adds a stage, after the level's own warm-up, that:
  - imports the scene module lazily and loads its assets;
  - builds its sets off screen and runs the project's warm step (`src/render/warm.ts`) on them, so every program the
    cinematic uses is compiled before the handoff.
- Assets the session already holds are shared, not loaded twice. If Episode 2's player body is Josh, his body model is
  one of them.
- **On failure**: the stage logs, drops the cinematic and lets the load complete. The cold open then hands off straight
  into play.
- **After the cinematic**: `dispose()` frees what only it loaded, and its programs stay warm with the session's
  ("Warmed shader programs last the session").

### D4. The cold open as episode data
- `src/data/episodes/<ep>/coldOpen.json` holds the lead lines, the aftermath line, the card text ("THREE DAYS LATER"),
  and which baked call it plays. The constants leave `coldOpenTimeline.ts`.
- Episode 1's values move unchanged, and its tests keep passing.
- `src/app/coldOpenClips.ts` loads the episode's own call clip. The static and squelch stay shared.
- `scripts/cold-open-bake.ts` takes the episode as an argument and writes that episode's `coldOpenCall.json`.

### D5. One set: the cabin, with the ocean scrolling past its viewport
*Revised 2026-12-03 after the user's first play-through. The first build had two sets, an exterior around the hull and
the cabin, shown one at a time. Inside, Josh's arms bent wrongly holding the phone to his face, his mouth stopped before
his lines did, and one close-up showed his arm twisted behind him. The scene now stays inside, keeps his face out of
frame until the end, and gives his hands nothing to hold.*

- **One set, drawn whole every frame**: the cabin, with Josh, the case, the phone and the papers, and outside its
  forward viewport the ocean. There is no `set` switching and no outside shot. The hull is never seen from outside.
- **The ocean scrolls; the sub stays still.** This is the transit ride's logic (`transitSeaTunnelRig` in
  `src/world/kit/transit.ts`, driven by `src/game/transitRide.ts`):
  - The train stands still while nine tunnel segments scroll past it and wrap. Black fog at both ends hides the wrap,
    and the speed ramps up, cruises and slows down.
  - Here the cabin and its bow lamps stay at the origin, and the ocean around them is a loop of segments scrolling up
    and back along the descent. The water's own fog to black (`exteriorLight.ts`, about 30 m) hides the wrap, so no
    extra fog card is needed.
  - Each segment holds what passes the sub: marine snow, plankton and a fish school or two (`oceanLife`, re-seeded as a
    segment wraps), and rock outcrops of the trench wall on one side. The wall is the cold open's: the dive team was on
    it.
  - The bow lamps and their beams (`createExteriorBeamMaterial`, snow off) are fixed to the sub, so the life streams
    through still beams.
- **The shape** rides the scroll on its own path. A cue moves it along the fringe of the beams ahead of the sub over
  about 3 s. It is never fully lit, it is soft in focus, it has its own low moan, and the station's 52 s clock is
  untouched.
  *Revised 2026-12-03 after the user watched the rework: "so quick and didn't feel significant or enough bass".* The
  pass takes about 6 s and comes close: it comes up from behind between the sub and the trench wall (the
  portholes' side), its flank filling a porthole for about 3 s, then crosses ahead through the beams and is gone into
  the open dark. Its scale is sold by time
  and nearness, not by showing more of it: it is still never whole, never sharp. While it passes, the bow beams dim
  where its body blocks them (their intensity follows its nearness to the beam), the snow nearest it is pushed and
  swirled, and the cabin rocks a little (a slow roll of about 1° on the cabin and the camera, one cycle).
- **The station**: like the transit rig's gate, it is armed late and rides in on the scroll. Its window strips and
  floodlights appear ahead and grow. The scroll slows to a stop as the moon pool's shaft comes down around the sub,
  which rises into it (the last shot, D12).
- **Budget**: everything is drawn every frame: about 150k triangles for the cabin, Josh and props, and 100k for the
  ocean, the shape and the station. That is still well under a station room's frame.
- **As built (2026-12-03, group 13)**, in `src/cinematic/subDescentOcean.ts`:
  - Ten 10 m segments loop round the sub (100 m, more than twice the water's visible distance of about 33 m, where
    its fog reaches 99.5%). The sub's path is integrated from the cues once, at 1/120 s, so a segment's place at any
    time is exact and repeatable; a segment re-laid for a new lap is re-seeded from its index and lap. A test walks
    the whole scene at 30 fps and checks every re-laid segment's rock is beyond the visible distance before and after.
  - The descent is pitched 16° down while cruising and levels off over the 6 s before the slow, so the sub arrives
    level under the deck.
  - The trench wall is 5.5 m to the sub's left: near enough to be seen at the viewport's edge and through the
    portholes. Its outcrops stand off it and never enter the sub's own volume.
  - Thalassa is armed at 30.0 s, while no shot looks forward (`caseEcu`, `phoneDrop`), with its nearest surface more
    than the visible distance away (tested). It is first seen in `viewportStation`. Ahead of the sub, under the deck,
    two habitat modules lie across the approach either side of it, with rows of small round lit windows; a first,
    flat block of window strips read as a lit plate filling the viewport and was replaced.
  - The shape's path is about 10 m ahead of the bow and level with the lower beams, so its back crosses the bottom of
    the viewport as a dark mass that cuts off the beams. Its ends are out of every shot: it waits on the open-water
    side, beyond the viewport's edge, and leaves into the wall's side.
- **As built (2026-12-03, group 14)**: the cue is 8 s from 33.0 s, and the shape is in a shot for about 5.5 of them
  (33.5-39.0 s). Its track comes up from below and behind on the portholes' side, about 2 m off the hull, and crosses
  the bow 4-5 m ahead of the viewport, low, then sinks away into the wall's side. Its speed is (1 + 0.6 cos 2πu)
  times its average: fast through the dark at both ends, slowest as it crosses the bow. Measured with each shot's
  camera, it is in the porthole from 33.5 s at 1.5-2 m and in the viewport from 36.5 to 38.5 s at about 5 m; at 10 m,
  where the first track crossed, the water hid it. Its skin is matte: with roughness 0.7, the flank lamp just under the
  porthole (lamp and lens almost together, 1 m from the body) made one white specular oval of it. The flank lamp is
  also halved to 10, for the same pool of light. The moan is at 0.25 of the pass. Beams it fills dim to 0.4, the snow
  within 3.2 m of its spine is pushed aside, and the cabin rolls 1.1° and lifts 12 mm once, from 0.22 of the pass over
  3.6 s (none with reduced motion).
- **Revised after the second watch (2026-12-03, group 15)**: the porthole shot is gone. Its first 0.4 s framed bare,
  flat-shaded trench rock before the shape arrived, and the camera against the glass, focused 1.9 m out, blurred the
  porthole into a grey disc with nothing in it that read as a creature. The pass is seen only through the viewport over
  his shoulder (`shapeViewport`, from 33.0 s, D12). The porthole-side half of the pass is now heard and felt (the
  swell, the roll, a dimming beam) before the mass crosses the bow.
  - *As built (group 15)*: the track is unchanged, but the cue moved from 33.0 s to 35.3 s (8 s, the user's choice
    after the first build). At 33.0 s the shape's porthole-side half was already in the viewport from 34.1 s: it
    passes ahead and to the left of the bow, in the lower bow beam, so that beam lit it. The swell, the moan and the
    pass moved with the cue. The roll now starts a tenth of the way through the pass (`ROCK.from` 0.1, from 0.22), as
    the body comes alongside the hull. Measured with the shot's lens, through the viewport's opening, on points a bow
    lamp lights: the swell starts at 34.3 s, a beam dims at 35.9 s, the roll starts at 36.1 s, and the mass is first
    in the picture at 36.4 s. The roll settles at 39.7 s, before the cut to `glance` at 39.8 s. The shape is still
    crossing at the cut (to 41.3 s), out of `glance`'s picture. The pass ends at 43.3 s, before the call drops at
    45.4 s.

### D6. The sub cabin
- **Art direction first**: a concept sheet (`threejs-image-generator`) of the cabin and the sub's exterior together.
  The cabin is cramped and round-ribbed in steel, with a padded bench and one or two portholes. It has instrument panels
  in amber and red, cable runs, a grab rail, worn TAG decals and condensation.
- **Source, in order**:
  1. A Sketchfab interior with a checked CC BY or CC0 licence, converted as `loft16` was.
  2. A procedural build with a PBR material set (`threejs-aaa-graphics-builder`).
  3. Generated meshes (`threejs-3d-generator`), only for single props: the case, a panel cluster.
- **The case**: a small hard case with a TAG mark and a tamper seal. A prop, not part of the room.
- **Budget**: about 150k triangles for the cabin and props, and 100k for the sub's exterior. Textures at most 1024 px
  (512 for small pieces), as WebP.
- **What was done (2026-12-02, tasks 6.1-6.5)**: every piece is built procedurally, in code.
  - *Concept sheet (6.1):* not made. The project's Gemini key has no image quota on the free tier: both image models
    answered 429 with a limit of 0. The sets were built from D5-D7's written direction, and the sheet still needs the
    user's approval.
  - *Sketchfab (6.2):* the search turned up nothing usable whose licence could be checked, and there are no download
    credentials on this machine. Candidates seen, licences not verified:
    - a yellow research submarine (YRS-03);
    - a personal submergence vehicle;
    - a manned research submersible marked NoAI, which rules it out;
    - the NR-1 control room and consoles;
    - a generic cabin interior.
    None was imported.
  - *Generated meshes (6.4, 6.5):* none, since there is no Tripo key.
  - *What exists instead:*
    - the cabin, its textures and the porthole view: `src/cinematic/subDescentCabin.ts` and `subDescentTextures.ts`;
    - the phone and the sealed case: `subDescentProps.ts`;
    - the personnel sub, the shape and the moon pool: `subDescentExterior.ts`.
  - *Consequences:*
    - Nothing is written to `public/assets/cinematic/`.
    - Textures are canvas textures drawn at load, at most 1024 px; the budget test reads their sizes from `userData`.
    - `src/cinematic/subDescent.test.ts` checks the budgets.
    - `CREDITS.md` records the sets as original work.
  - *If a licensed or generated model replaces any piece later:* it goes through `scripts/import-cinematic.ts` as D5
    says, and the stage swaps that set's group.
- **The rework (2026-12-03, D5)** changes the set:
  - *The front end*: a forward viewport, wide and rounded, with a thick frame; a console under it carrying the
    instrument panels; and a padded front seat facing it, where Josh sits. The rear bench stays, with the papers on it.
  - *The papers*: three sheets lying loose and overlapping, each a canvas texture at 1024 px so their headings read in
    the drift (D12):
    - his TAG offer letter: TAG Industries letterhead, his name, the post at Thalassa Deep and a start date;
    - a missing-persons notice for the dive team of the cold open (D11), with their names and the date of the dive;
    - a lab report, its findings blacked out, naming no organism, sample source or origin.
    The wording is written into the textures' source with the scene, and checked against `docs/characters.md`.
  - *The dossier* (revised 2026-12-03 after the user watched the rework): the papers are a spill, not a row. A manila
    folder with a TAG stamp lies open on the bench, slid half off its edge, and the papers fan out of it overlapping and
    at angles, one half under the folder, one with a paperclip. In it:
    - the offer letter, on top of three grant rejection letters ("We regret to inform you…"), from the Halvard
      Institute of Marine Sciences, the University of Cresswell and the Northern Research Council, dated across three
      years. The institutions are invented; a test checks the sheets name no real one from a short list;
    - the missing-persons notice as text only: no photographs and no empty photo boxes;
    - the blacked-out lab report;
    - Dr. Lena Voss's welcome email, printed: "From: Dr. Lena Voss, Lab B · Subject: Welcome aboard", and "Josh, glad
      to have you. Lab B runs cold, so bring a jumper. See you at the dock. Lena." [Proposed wording].
  - *The badge*: a provisional station pass on a lanyard, lying on the folder: "THALASSA DEEP · BURRILL, J. · LAB B ·
    PROVISIONAL", and where a photo would be, "PHOTO PENDING". No photo, so it never shows his face early (D8).
  - *The manifest*: the sub's passenger manifest on a small clipboard fixed to the console beside the phone:
    "PERSONNEL TRANSFER · PS-2 · PAX 1: BURRILL, J. (Dr.) · DEST: THALASSA DEEP · BAGGAGE: 1 HOLDALL · CARGO: NIL".
  - *As built (group 14)*, in `subDescentPapers.ts` and `subDescentCabin.ts` (`DOSSIER`): the folder lies wholly on the
    bench, open, its tab "BURRILL, J." toward the hull, with the report half under it. The badge and its lanyard lie
    on its left panel, and Voss's email is clipped in it. The notice has slid out to its right. The three rejections
    are fanned past it, with the offer letter over them and their letterheads showing above it. The rejections are
    dated 3 June, 19 January and 8 September, with no years. The manifest reads, line by line: "Vessel: PS-2 personnel
    sub · Pilot: Autonomous · From: Surface support · To: Thalassa Deep · Moon pool 1 · PAX 1: BURRILL, J. (Dr.) ·
    Baggage: 1 holdall · Cargo: NIL · Checked: ____". It is clipped on the console's panel face, which stands 12 mm
    above its top. A test checks the folder, the papers, the badge and the manifest are clear of Josh, the case and
    the phone.
    The case beside him is not on it. Nothing points this out (`sub-descent-scene`, "The manifest"): it is seen only
    at the end of the phone's shot, when focus moves to it, and the cargo line is one line among the rest.
  - *The earbud*: a small wireless bud in his right ear, on the head bone. A cable from his ear to the phone would have
    to follow every turn of his head.
  - *The phone* lies face-up on the console; its in-call screen is unchanged (D7).
  - *The case* sits on the seat beside him, under a dim pool of light from a small fitting overhead.
  - *Dropped*: the outside hull, its lamps' mounts and the moon pool seen from below (`subDescentExterior.ts`'s sub).
    The porthole's emissive station plate gives way to the real station in the scroll (D5).

### D7. Lighting
*Revised 2026-12-03 (D5): the cabin is the only set, and the light outside is the ocean's.*
- **Cabin**:
  - a warm key from the instrument panel (spot, shadows);
  - cold spill back through the viewport from the lamps' beams (a wide, dim, shadowless spot);
  - one dim warm overhead practical (no shadows);
  - a dim pool over the case from a small fitting (spot, no shadows), the reading light found in the frames;
  - the phone's screen on the console, a small, short-range point light (no shadows) on his hands and the console.
- **The docking light**: the moon pool's floodlight, a spot (shadows) above and ahead of the viewport. In the last shot
  it moves down as the sub rises, so its light comes through the viewport and runs down Josh's face from brow to chin
  (`sub-descent-scene`, "It ends on his face"). Until then it is at intensity 0.
- At most 2 shadow-casting lights: the panel key and the docking light.
- **Every light stays in the scene from the first frame to the last.** One that is not needed is dimmed, never hidden or
  removed. three.js builds a program per set of lights, so a light leaving the scene rebuilds every program mid-scene.
  The profile found exactly that (Risks): the phone's light, hidden with Josh, rebuilt the exterior's programs on its
  first shot. A test checks that every frame counts the warm-up's lights.
- **The phone's screen** (`sub-descent-scene`):
  - It is lit for the whole call and lies face-up on the console.
  - It shows an in-call screen: a running call timer, signal bars and an end-call button.
  - It shows no caller name, number, photo or label.
  - It is drawn as a small canvas texture on the phone prop, with the timer driven by the scene's clock.
  - At the dropout, the bars fall to none and the timer stops.
- **Outside**: the bow lamps follow `exteriorLight.ts`'s lamp style and water colour, so the view through the viewport
  looks like the station's windows. The camera's own lamp (below) goes with the outside shots.
- **The flicker** at signal loss: a cue that dips the panel, the overhead and the case's pool for about 0.3 s, never a
  strobe, and skipped with reduced flashing on.
- The look is tuned with `threejs-aaa-graphics-builder`'s lighting and budget guidance, then frozen into stage
  constants.
- **Tuning found in the rework's frames (2026-12-03)**, in `CABIN_LIGHT` (`subDescentCabin.ts`) and the timeline:
  - *Docking power:* after the flicker the cabin settles to 12% of its light (`DOCKING_POWER`), the sub's thrusters
    taking the rest. At 30% the panel key still lit his face before the docking light reached it, so the reveal had
    nothing to reveal. With reduced flashing the light only settles to it, without the dip.
  - *The docking light:* 24 cd, a 6° cone with a hard-ish edge (penumbra 0.3), moved from high over the viewport aimed
    over his head to just over it aimed at his chest (`DOCKING_TRAVEL`), so its edge runs from his brow past his chin
    over 2.2 s from the docking. At 60 cd it flattened his face.
  - *Overhead practical:* 2 cd, over the gap between the seat and the bench, so the papers read and the back of his
    head has a rim. The case's reading pool is 10 cd: the case is black.
  - *Glass:* the viewport's and portholes' glass is rough (0.4), so the cabin's lamps are not mirrored in it as two
    points of light that read as lights outside.
  - *The phone's glow* sits 9 cm off the glass, so it is not a hot spot on its own screen.
- **Revised after the second watch (2026-12-03, group 15)**. At the docking a crescent of light swept the hull behind
  his head (49.4-49.9 s) before the light reached his face: the 6° cone, aimed over his head, landed on the aft hull in
  the reveal's frame, cut to a sliver by the viewport frame's shadow. And his face was readable from the shot's first
  frame, lit by the panel at 12%, so the light brightened a face already seen. Now:
  - *Dark until it arrives:* on the cut to `reveal`, the lights in front of him (the panel key, the panel glow and the
    phone's glow) go to 0 rather than `DOCKING_POWER`. The cut hides the change, and `viewportStation` keeps its warm
    edge. The overhead and the reading light keep a rim on his head and the hull dimly in view, so he is a silhouette.
  - *A soft edge:* the docking light's penumbra is about 0.8 (from 0.3), its cone widened as needed, and its travel
    (`DOCKING_TRAVEL`) starts with the edge at his brow, so none of it lands on the hull above or behind him before his
    face. The sweep reads more as his face rising out of the dark than as a hard line running down it; the user chose
    that.
  - *As built (group 15)*: the cool spill from the viewport goes dark with the panel (the stage's `front`), as well as
    the three lights listed: measured at the `eyes` mark facing the lens, the panel key gave his face 0.24 and the spill
    0.41, so with the spill on he was still lit. Before the docking light his face takes 0.007 against a floor of 0.05
    (`FACE_DARK`); the docking light gives it about 1.4. The docking light is a 0.2 rad cone (11.5°) with penumbra 0.8.
    It moves from 2.2 m to 2.15 m high, 4.6 m ahead of the bow, and its aim runs from 2.05 m to 1.35 m over his seat:
    its light through the viewport reaches his brow at 49.4 s, his eyes at 49.4-49.5 s and his chin at 49.8 s, and holds
    on his face from 50.6 s. At 2.55 m the viewport's top edge shaded his brow until after his eyes and chin. Sunk to
    1.85 m, it let light over his head onto the aft hull. No docking light lands on the hull over and beside his head in
    the reveal's frame (the `aftHull` mark and a grid of hull points, tested). One crescent was left in the frames on
    the aft bulkhead's top: rays skimming the ceiling leaked past the bow bulkhead's shadow, whose rim was flush with
    the hull. The bow bulkhead now reaches 15 cm past the hull, out of sight, and the crescent is gone.
- **Tuning found in the first build's sandbox frames (2026-12-02)**, kept as history; the outside shots it tuned are gone:
  - *The camera's own lamp:* outside, the bow lamps light the water ahead and not the hull, so the sub read as nothing
    in `subArrive`. The exterior adds a soft, wide lamp just over the lens, aimed at the hull, as on an ROV filming a
    sub in deep-sea footage. It is one of the exterior lamps (`CAMERA_LAMP` in `subDescentExterior.ts`).
  - *Beam snow off:* the station's beam shader draws marine snow as cells on the cone's surface. With the lens close to
    or inside a beam, the cells show as large shards. `createExteriorBeamMaterial` gained a `snow` switch (default on;
    the station is unchanged), and the cinematic turns it off. The snow is its own rising points instead.
  - *Fish hidden in `shapePass`:* the shape's shot hides `oceanLife`'s fish, which have fled it. They also read as paper
    that close to the lens. Plankton and snow remain.
  - *The shape's path:* the shape passes about 10 m ahead of the bow, low through the lower beams' fringe, so that only
    its back catches the light. At 16 m the water's fog hid it completely.
  - *Hull ribs:* the ribs stand clear of the portholes (`RIB_STATIONS`, with a test).
  - *Cabin fill:* the overhead practical is 0.5 cd and the hemisphere 0.08, so the case close-up reads.

### D8. Josh's body and staging
- Imported through the body-model pipeline into `src/data/cast/josh/body.json`, and listed in
  `src/data/bodyModelFiles.ts`. The 19 MB diffuse is reduced to WebP. A `CREDITS.md` row and an Episode 2
  `credits.json` entry go with it.
- *Revised 2026-12-03 (D5)*: one pose, `subSitFront`. He sits in the front seat facing the viewport, his hands resting
  on his thighs, held by the pose itself: no hand is placed on a prop by IK. The phone poses `subSitPhone` and
  `subSitLook` and their hand placements leave the scene.
- Life on the body: breathing, small head turns on lines, and one turn of the head toward the case. In the last shot he
  looks up into the light.
- He speaks only while his face is out of frame, so his jaw's speech acting is never judged on camera. In the last shot
  he is silent.

### D9. Josh's lines
- In `src/data/episodes/ep02/dialogue/sub_descent.json`, as `sub_descent_josh_NN`. Generated by `scripts/vo-generate.ts`
  on his pinned model, one test batch first, and checked by `scripts/vo-check.ts`.
- A draft (the wording is set in the dialogue file):
  1. "Sorry, yes, I'm here. Signal gets worse the deeper we go."
  2. "No, honestly, thank you. Three years of grant rejections and you just... said yes."
  3. "Batch 47 first. Understood." *(pause)* "And the readings come to you. Not through Dr. Voss."
  4. "I'm not going to ask what it's for." *(pause, small laugh)* "No. Of course not."
  5. "It's sealed. I haven't opened it."
  6. "Hello? I think I'm losing y—" *(cut off by the dropout)*
- The cabin's small-room sound is an early-reflection send in the scene's audio graph, not baked into the clip.

### D10. The caller's murmur
- **The script**: a hidden caller script, written to fit Josh's pauses. It lives only in the bake's input and is never
  in the dialogue file.
- **The voice**: spoken in Topside's voice and masked with `scripts/topside-voice-bake.ts`'s chain.
- **The bleed**: an earpiece-bleed bake band-limits it to about 300-1800 Hz, lowpasses and smears it, lightly distorts
  it, and sits it 20-24 dB under Josh.
- **Inverted word check**: a clip ships only if the speech model cannot recover its words
  (`scripts/lib/voCompare.ts`, run the other way round).
- **In the scene**: each murmur is a line captioned `[Indistinct voice on the line]`, with no speaker name, played from
  his earbud (D6) as bleed heard in the cabin.
- **Its level in the mix** (2026-12-03, after the user heard none of it): baked 22 dB under Josh, the murmur sat about
  8 dB under the hull water bed in its own 300-1800 Hz band, masked whole. The scene raises it 14 dB (`SUB_MIX.murmur`
  5, on a gain of its own so the dropout keeps its level): about 6 dB over the water in that band, about 11 dB under
  Josh, still unintelligible (the bake's word check is about the words, not the level).
- **The sub's one-shots after "Batch 47 first"** (the user's note, 2026-12-03: "there's random other sounds after he
  says batch 47 that sound so stupid. Remove those"; "I'm ok with the submarine ping"): the creak at 24.1 s, the
  groans at 28.0 and 35.4 s, the creak at 38.6 s and the ballast hiss at 47.6 s are gone. The pings at 19.4 and 41.8 s
  stay; before that line the ping at 2.6 s, the creak at 9.6 s and the groan at 15.2 s stay.

### D11. Episode 2's cold open: the trench dive team
- **The channel**: helmet comms between two divers on the trench wall and their surface control, on the expedition's
  last day (day -17).
- **Lead lines** (decided): "TAG SURVEY VESSEL · DIVE CONTROL" / "DAY 11 · TRENCH WALL · HELMET CHANNEL 2".
- **The call** (draft, about 14 s): regulator breath and static.
  > "...core four's up. Bagging it." / "Hold on. It's warm. Through the glove, it's—" / "Control, are you getting my
  > temp?" / *(silence on an open channel)* / "Something's on the wall. Bring the lights over—" *(cut)*
- **After the call**: the aftermath line (decided) "CORES RECOVERED: 4 · DIVE TEAM: NOT RECOVERED", then "SEVENTEEN
  DAYS LATER".
- **Voices**: new speakers `diver_a`, `diver_b` and `dive_control`, cast per `docs/voice-casting-standard.md` (Gemini,
  each on a pinned model), radio-processed by the same chain as the Halcyon's call.
- **The ladder** (`cold-open`): Meridian ("FOUR MONTHS LATER"), Anvil ("ONE YEAR LATER"), Kessler Deep ("SIX YEARS
  LATER"). These are recorded in `docs/characters.md` as the plan, and not built here.

### D12. Shot plan (the timing lives in `sub_descent.json`)
*Revised a third time 2026-12-03 after the user's second watch: "some of these shots seem a bit too on the
nose/relevant to the speech". Six of Josh's eight lines cut, 0.2-0.5 s ahead of the line, to a close-up of the thing it
names: the phone on the signal, the rejection letters on "grant rejections" (with a pull to the offer letter on "said
yes"), REF. B-47 on "Batch 47", Voss's email on "Dr. Voss", the case on "what it's for" and the seal on "It's sealed".
The shots that worked showed what he does not say: the missing-persons notice, the manifest, the shape under his laugh.
The user chose fewer, longer shots that stay on Josh while he speaks. The VO and its timing are unchanged.*

- **No shot cuts in on the line that names its subject.**
- **While Josh speaks, the camera is on him**: the back of his head, his ear and earbud, his shoulder, the viewport
  past him. A shot of an object starts under the caller's murmur or a silence. It may carry into his next line, but it
  never holds in focus what a line playing over it names.
- **Cuts land on a murmur's onset or mid-line**, never in the 0.6 s before one of his lines.
- **The papers are hints.** One run: a wide of the table, then four close-ups back to back, each on a phrase TAG's
  bars missed (revised after the user's notes, 2026-12-03; see the notes below the table). The manifest is seen soft at the console's edge, never in focus (`The manifest`).
- **No shot pulls focus.** Each holds one subject, measured from the camera each frame, so a slow move keeps it sharp.

```
 t (s)  shot             lens  under                          camera                              focus
 -----  ---------------  ----  -----------------------------  ----------------------------------  ---------------------------
  0.5   viewportWide     28    murmur 1, "Signal gets         over his right shoulder, slow       the back of his head, the beams
                               worse..."                      drift                               soft past him; fades in from black
 10.3   tableWide        42    murmur 2                       from the aisle over the table,      none: all sharp
                                                              still
 12.05  insertReport     50    "Three years of grant          over "temperature above"            none: all sharp
                               rejections..."
 13.55  insertCircular   50    (the line goes on)             over "logged, not reported"         none: all sharp
 15.05  insertEmail      50    (the line goes on)             over "Lab B runs cold"              none: all sharp
 16.5   insertNotice     50    "...said yes"                  over "NOT RECOVERED", ringed        none: all sharp
 18.0   phoneTexts       50    murmur 3, "Batch 47 first.     over his phone on the table, still: none: all sharp
                               Understood.", murmur 4,        Nick's texts, the warning arrives
                               "...Not through Dr. Voss."     at 23.0 s
 28.0   phoneCall        50    "I'm not going to ask what     over his phone, still: Nick         none: all sharp
                               it's for."                     calling, the red flash
 32.3   phoneBattery     50    murmur 5                       tight on the 1%, blinking; it dies  none: all sharp
 34.8   caseWide         24    the laugh                      high over his right shoulder and    his head and shoulder; the
                                                              the seat back: the case in its pool case in frame, not in focus
 37.3   console          50    murmur 6                       over the console, slow push-in      the phone's call screen;
                                                                                                  the manifest soft at the edge
 39.8   glance           60    "It's sealed. I haven't        behind his left shoulder: his       the back of his head
                               opened it."                    head turns down to the case
 41.9   phoneDrop        85    murmur 7, "losing y-"          static                              the screen: bars fail,
                                                                                                  flicker, timer stops
 45.5   viewportStation  35    silence                        over his shoulder, slow push-in     the station's lights
 49.0   reveal           40    silence                        from the console, facing him        his eyes, dark until the
                                                                                                  docking light reaches them,
                                                                                                  dark again as it moves on
 55.5   (black)          -     clamps; tail <= 4 s, then fade into play
```

- The times marked `~` are placed from the measured lines when built: a cut mid-line, not in the 0.6 s before one.
- `shapeViewport` replaces `shapePorthole` (D5). It holds 6.8 s, and the shape is not in it until about 36.5 s: the
  swell, the roll and a dimming beam come first.
- `glance` replaces `sealEcu`: something he does, not the thing he names. It is behind his left shoulder, so his turn
  toward the case on his right never shows his face.
- The case is on screen while he talks about it (the first watch's note), as part of a wide shot of him, not an insert.
- The phone is first seen sharp in `console`, so `phoneDrop` pays it off.
- Ten shots instead of fourteen: `badge`, `letters`, `notice`, `report` and `vossEmail` become `benchDrift`;
  `phoneConsole` becomes `console`, after the papers; `shapePorthole` and `sealEcu` go; `earbud` and `glance` are new.
- **As built (2026-12-03, group 15)**: every line keeps its time.
  - *The cuts:* `earbud` at 17.9 s, in the pause before "said yes", and `caseWide` at 28.55 s, in line 4's pause. Both
    shots are on him. No cut is within 0.6 s before one of his lines, and a shot without him in it starts while he is
    silent (tested).
  - *What the lines name:* a table in the tests gives each of his lines the staging marks it names: the phone, the
    rejection and offer letters, the report, Voss's email, the case and its seal. None of them is in the picture and in
    focus while that line plays, checked at 30 fps.
  - *`benchDrift`:* slides along the bench's length rather than across it, 55 mm from 1.35 m to 1.07 m along the
    bench, with a 5 cm focus on the notice. Looking along the papers puts them at different depths, so the letters pass
    soft in front and the badge, the report and the email lie soft beyond. The notice's heading is sharp throughout,
    and is held for the last 3 s. Across the bench the papers all lay at about the notice's distance, and only a near
    still camera kept them soft.
  - *`caseWide`:* the front seat's back stands between the bench's end and the case, so from behind him no lens shows
    the case. The shot is 24 mm, from high over his right shoulder and the seat back (1.7 m), and focuses on the back of
    his head (`head`). The case lies below in its pool, 0.34 m beyond the focus and soft, with its seal in view. His
    face stays 134° or more off the lens.
  - *`glance`:* 60 mm from behind his left shoulder. His look turns from the beams to the case 0.05 s into the shot,
    over 0.8 s (`lookTo`, eased). His head goes from 74° to 29° off the case, and his face stays 139° or more off the
    lens.
  - *`shapeViewport`:* with the shape's cue at 33.0 s its lit flank was in this shot from 34.1 s. Group 14's shot
    started at 36.4 s and saw only the crossing, and turning off the flank lamp changed nothing, because the bow beam
    lights it. The user chose to move the cue to 35.3 s (D5's as-built note). The shape is now first seen at 36.4 s,
    after the swell, a dimming beam and the roll (tested), and the shot cuts away while it is still crossing.
  - *Focus, after the third watch (2026-12-03):* "Josh is entirely blurry throughout." Three causes. `viewportWide`
    and `shapeViewport` focused out of the viewport (the beams, the crossing) with him in the foreground while he spoke.
    The shots on him (`earbud`, `caseWide`, `glance`) had ranges of 6-10 cm, and the effect's range is where the
    blur is *full* (`CircleOfConfusionMaterial`: `smoothstep(0, range, |d - focus|)`), so half of it is already half
    blurred and a head (about 16 cm deep) could not be sharp; the near field's spread then softened the rest. And the
    tests counted a mark within `range / 2` as sharp, so they passed. Now: while he speaks and is in the picture the
    focus is on him (`head`, `earbud`, `eyes`), with a 0.45 m range, which keeps 8 cm in front of and behind the mark
    under a tenth of the full blur (`blurAt`, `SHARP` in `timeline.ts`, the shader's own curve, which the tests now
    use). Past him the viewport goes soft: the beams in `viewportWide` at bokeh 2.5, the shape in `shapeViewport` at
    bokeh 1.5, soft but still a mass (D5: never sharp). `viewportStation` keeps the station: he is silent and a
    silhouette there. `caseWide` keeps the case soft (0.34 m beyond the focus, 85% of the full blur).

  - *The papers, after the fourth note (2026-12-03):* "For the shots with the documents, can you dump depth of field? I
    just want it all sharp." `benchDrift` has no depth of field (`bokeh` 0): every sheet it passes is sharp, and it
    still settles on the notice. With no bokeh the picture opens the focus range to `NO_FOCUS_RANGE` (`picture.ts`), so
    the circle of confusion is 0 everywhere and the effect never mixes in its lower-resolution blur buffer. The
    rejection letters are out of the picture before "Three years of grant rejections" (12.7 s), so the line-names rule
    still holds. The manifest in `console` is unchanged: soft at the edge (`The manifest`).
  - *The fan and the ending, after the fifth note (2026-12-03):* "Slow down the light reveal of his face, also have the
    lights keep going down so it eventually blacks his face out again. Also, make the document shot have more papers
    fanned out so as the camera pans we see more. It's too messy right now."
    - *The papers (D6):* eleven sheets in one row along the bench, 10 cm apart, each a little lower and turned a little
      further than the last and lying over the right half of the one before, so every letterhead and heading shows
      (tested): five rejections (Halvard, Cresswell, Northern, and now the Aldmoor Oceanographic Trust and the Dunmere
      Institute of Ocean Studies), the offer, a TAG confidentiality agreement and a medical clearance, the lab report,
      Voss's email and the notice on top. The open folder lies under the start and the badge on the rejections, its
      lanyard coiled at about half its old size (at full size its loop ran across the pan's first frames).
    - *`benchDrift`:* from the aisle, 0.98 m up, looking down at the bench so the sheets read upright; it pans 0.87 m
      along the fan, eased in and out, from the rejections to the notice. The rejections and the offer are first, under
      the murmur, but the pan is still crossing them when "Three years of grant rejections" begins (12.7 s), and no pan
      long enough to show the fan clears them in the murmur's 2.4 s. The line-names rule now reads "hold": a frame with
      the camera moving faster than 0.05 m/s passes over what is in it; one slower than that must not show a named
      thing sharp. The pan has settled well past them.
    - *Then the table (the user's next note, 2026-12-03):* "can the documents be fanned out in a half circle on a table in
      there? somewhat dim light shining on it. Then random cuts focusing on specific highlighted and redacted words which
      give the user random hints to bad things that happened". Chosen with the user: the close-ups scattered through the
      call (not one run); Josh's own highlighter marking what mattered to him, while the hints are what TAG's bars missed or
      left plain; two rejections at the edge of the fan; no hint that points at Giles (that storyline is cancelled) and
      none naming the cores, the Halcyon or what is in the lab. This replaces the bench fan and `benchDrift` below.
      - *The table (D6):* a half-round leaf, 0.72 m radius, folded down from the hull on the portholes' side aft of the
        rear porthole (x 1.0), its top at 0.72 m, banded in steel on two stays, under a small shaded lamp on an arm (a
        no-shadow spot, 2.4 cd, in the cabin's power like the overhead and reading lights). Seven sheets in a half circle
        round a point near its round edge, 0.3 m out, from aft (8 deg) to the bow (164 deg): Halvard, Northern, the offer,
        the report, the circular, Voss's email, the notice on top. Each lies over the edge of the one before; every heading
        and every close-up's phrase is clear (tested). The folder lies open and empty on the bench; the badge on the table
        in front of the fan.
      - *The papers:* the offer and Voss's email keep their words, with his highlighter on "Research Scientist", "Batch
        47" and "Lab B runs cold, / so bring a jumper." The report keeps one line where the bar falls short of "temperature
        above". New: a station circular of 12 March, in TAG's passive, "Coolant readings above normal / are to be logged,
        not reported.", Lab B's routine quarantine, and his highlighted induction on 14 March. The notice's "NOT
        RECOVERED" is ringed twice in red. The nda, the medical clearance and three rejections are gone.
      - *Detail patches:* a sheet's 1024 px texture is too soft a hand's breadth from the lens, and `TEXTURE_MAX` is the
        limit, so each close-up's lines are drawn again on two 1024 px patches over that part of the sheet (`DETAILS`,
        `detailTextures`), with the same seed so they match it, their edges between lines. About three times as sharp.
      - *The shots:* `tableWide` (10.3-12.05 s, under murmur 2; lens 42 from the aisle, a slow push), then the close-ups,
        each 1.4-1.75 s on a 50 mm lens 15-19 cm over its phrase, tipped toward the sheet's foot so it reads upright:
        `insertReport` 19.6 s (murmur 3; away before "Batch 47 first"), `insertEmail` 24.4 s (murmur 4; away before
        "Not through Dr. Voss"), `insertCircular` 32.3 s (murmur 5), `insertNotice` 47.6 s (after the signal goes, in the
        cabin's 12% power, just before his face). To make room: `earbud` runs 12.05-19.6 s over "Three years of grant
        rejections", `master` (the opening framing, still) carries "Batch 47 first" at 21.35 s, `console` starts at
        26.05 s, `shapeViewport` at 33.95 s and `viewportStation` holds 2.1 s. Fifteen shots.
    - *Then one run (the user's next note, 2026-12-03):* "I want the document cuts all to happen at the same time, not
      between shots of Josh." No silence in the call is long enough for five shots, so the run takes the old drift's
      place: `tableWide` under murmur 2 (10.3 s), then `insertReport` (12.05 s), `insertCircular` (13.55 s),
      `insertEmail` (15.05 s) and `insertNotice` (16.5-18.0 s), about 1.5 s each, under "Three years of grant
      rejections... said yes", which names the rejections and the offer: no close-up shows either (the report's is
      framed 12 cm across, so the offer's corner beside it stays out). The notice now plays at full power, before the
      signal goes. `earbud` (18.0 s), `console` (24.4 s), `caseWide`, `shapeViewport` (33.0 s) and
      `viewportStation` (3.5 s) are back at their times before the table; `master` is gone. Fourteen shots.
    - *Then still (the user's next note, 2026-12-03):* "I want just static shots of the documents highlighting the
      words, no panning. That's distracting." `tableWide` and the four close-ups each hold one camera key: the wide
      from the aisle at 1.42 m, each close-up square over its phrase at the distance that framed it mid-move before.
    - *Dark steel (D6, the user's next note, 2026-12-03):* "Are the walls around him all transparent glass? Can we not
      have it closed off? I just want a front window." They were steel, but painted a pale cream that, lit from the
      panel and the overhead in the dark, read as frosted glass round him. The hull is now dark steel (`hullPaint`:
      a #3b3f43 base, darker grime and rust, near-black seams, steel rivets, scuffs worn bright; roughness 0.6,
      metalness 0.55) and the frames inside it a darker steel; the viewport stays the one bright opening ahead of him.
      The portholes on his left stay, dark in the steel.
    - *His own phone (the user's notes, 2026-12-03):* "keep the current document shots but I'm fine with replacing
      whatever afterwards to show a second phone (personal) and him receiving a text from someone named Nick
      Cousineau"; Nick is a detective. The texts were settled with the user: older, under "Yesterday", "I looked into
      that TAG company you mentioned." / "Something's not right with them, Josh." / 10 missed calls / "Call me back.";
      then "I just got some information on the sample you said you were bringing down there. DO NOT GO." Then Nick
      calls; the screen "flash[es] red", then "a cut to a tight still of the 1% flashing", and it dies. The phone lies
      face-up on the table in front of the fan, right of his badge (`staging.props.personal`, `personal` in the data:
      `wake` 17.9, the message 20.4, the call 33.3, the red 36.0, dead 38.7). Three still, all-sharp shots:
      `phoneTexts` (18.0, after the papers' run, under murmur 3 and "Batch 47 first. Understood."), and `phoneCall`
      (33.0) and `phoneBattery` (37.3) in place of `shapeViewport` (the user: it "didn't evoke any emotion") and
      before the glance. The earbud shot gave way to `phoneTexts`; the console shot stays, the TAG handset against his
      own. "I'm not going to ask what it's for" now comes straight after the warning about the sample. The buzz is
      Episode 1's `topsidePhoneBuzz` at 0.2 (the recording is about -10 LUFS), bursts of 0.22 s for the text and
      0.8 s every 1.5 s for the call. The screen's glow sits past its top edge: over the glass it showed as a hot
      spot in the straight-down close-ups. The shape's pass is no longer seen: its swell and moan fall under the call,
      and its rock, which now falls wholly in the phone's shots, is held off every all-sharp insert.
    - *The phone in one run (the user's next note, 2026-12-03):* "the initial shot of the text messages should be
      longer and go straight to the call. I want to be able to read them." `phoneTexts` now runs 18.0-28.0 s: 5 s
      on the older messages, the new one at 23.0 s, 5 s to read it; then `phoneCall` (28.0 s, Nick from 28.3 s, red at
      31.0 s), `phoneBattery` (32.3 s, dead at 33.6 s), and back to him: `caseWide` (34.8 s) and `console` (37.3 s),
      each pushing in over 2.5 s. The lines keep their times. The shape's swell rises over the dead screen (34.3 s),
      its moan and the rock fall on the case wide and the console, and the rock moves them as before.
    - *A line's subtitle across a cut (2026-12-03):* "Three years of grant rejections" starts in the report's
      close-up and runs through four cuts; its subtitle vanished at the first, because the timeline captioned only
      the shot's own lines. `sampleShots` now captions the line playing, whichever shot it started in.
    - *The reveal (D7):* the cut moves from 53.0 to 55.5 s (the scene is 55 s, the spec's most). The docking light comes
      up over 3 s, and its aim runs from over his head down past his chest (to 0.32 m) on keys (`DOCKING_LIGHT`): to his
      eyes as it is full, a slow drift over his face for about a second, then on down. His face goes from the first
      glimmer to lit over about 2.5 s (49.5-52.2 s), stays lit to about 53.2 s, and is dark again from 54.4 s (brow) to
      54.9 s (chin), held dark into the clamps (tested: at least 2 s to light, at least 1.5 s lit, dark 0.5 s or more
      before the cut). The rise into the moon pool runs to the cut, so it slows with it; `reveal`'s push-in runs the
      whole 6.5 s.
*The plan below is group 14's, kept as history.*
*Revised again 2026-12-03 after the user watched the rework: the phone's shot never settled its focus on the phone, the
slide over the papers blurred them at random (its focus keys were seconds apart while the camera moved, so the focus
plane swept across the papers), the case was not on screen when he talked about it, and the stretch before it was
over-the-shoulder shots with nothing new to see. Every shot now holds one subject sharp for the whole shot; the two
pulls happen with the camera still. The VO and its timing are unchanged.*

```
 t (s)  shot             lens  camera                               focus
 -----  ---------------  ----  -----------------------------------  ----------------------------------------------
  0.5   viewportWide     28    over his right shoulder, slow drift   the beams; fades in from black
  4.8   phoneConsole     50    above the console, slow push-in       the phone from the first frame; the manifest
                                                                     beside it in the last second (camera still)
 10.2   badge            60    over the bench, slow slide            the badge on the folder
 12.6   letters          55    over the bench, still                 the rejection letters -> the offer letter on
                                                                     "said yes" (camera still)
 17.6   notice           55    over the bench, slow push-in          the notice's heading
 21.8   report           60    over the bench, still                 "REF. B-47"
 24.4   vossEmail        55    over the bench, slow slide            her email, on "Not through Dr. Voss."
 29.8   caseWide         40    from the bench's end, slow push-in    the case in its pool, on "what it's for"
 33.4   shapePorthole    35    at the porthole, still                the flank sliding past the glass
 36.4   shapeViewport    35    over his left shoulder, still         the beams' fringe as its tail goes through
 39.2   sealEcu          70    slow slide over the lid               the seal, on "It's sealed. I haven't opened it."
 41.6   phoneDrop        85    static                                the screen: bars fail, flicker, timer stops
 45.5   viewportStation  35    over his shoulder, slow push-in       the station's lights growing ahead
 49.0   reveal           40    from the console, facing him          his eyes, as the light runs down his face
 53.0   (black)          -     clamps; tail <= 4 s, then fade into play
```

- A focus key's subject is measured from the camera each frame, so a slow slide keeps it sharp. Two keys blend over
  the whole time between them, so a pull is written as two keys a second or less apart, with the shot's subject held
  until the first. A test samples every
  shot at 30 fps and checks that its subject's mark stays inside the sharp zone, except during the two pulls.
- The shape's pass moves to 33.4-39.2 s (cue at 33.2, about 6 s), under the laugh and the murmur. Its sub-bass swell
  starts at about 32.4 s.
- **As built (group 14)**: `letters` starts at 12.2 s, `notice` at 19.7 s and `caseWide` at 30.3 s, where the
  measured lines fall. The shape's cue is at 33.0 s for 8 s, and its swell starts at 32.0 s. A shot whose focus pulls is
  linear: the timeline eases a focus track as a whole, not key by key, so an eased track began its pull seconds early.
  The pulls are `phoneConsole`, from the phone to the manifest at 4.4-5.1 s, and `letters`, from the rejections to
  the offer letter at 6.1-6.8 s. `caseWide` looks from past the front seat's end, beside the hull: behind the seat
  back, the back hid the case. `shapePorthole` focuses on the `flank` mark, 1.9 m from the lens, where the body passes.
  `shapeViewport` focuses on the `crossing` mark, about 5 m out.
  The swell (`renderSwell` in `subDescentAudio.ts`) is rendered once into a 9.5 s buffer, so a test can check it:
  a 28-40-30 Hz sine sweep, a 64-76-66 Hz layer at 0.32 for small speakers, and low-passed noise at 0.45. It rises
  over 2.6 s and falls over 3.4 s, peaking at 0.9. It plays dry, not through the hull's muffle, whose low-pass
  leaves nothing under 80 Hz changed. The cut stops it.

*The plan below is the rework's first (13.9), kept as history.*
*Revised 2026-12-03 (D5): every shot is inside, and his face is first seen in the last one. The VO and its timing are
unchanged.*

```
 t (s)  shot             lens  camera                              focus
 -----  ---------------  ----  ----------------------------------  ------------------------------------------
  0.0   viewportWide     28    over his right shoulder, slow drift  the beams ahead; fades in from black
  5.0   phoneConsole     85    slow slide along the console         the screen's timer -> out to the viewport (pull)
 10.0   papers           50    slow drift along the rear bench      offer letter -> notice -> lab report (pulls)
 24.0   shoulderTight    65    behind his head, slow push-in        his ear and earbud; the viewport soft
 30.0   shapePass        35    over his left shoulder, static       the beams' fringe; the shape soft
 34.0   caseEcu          70    slow slide over the lid              the seal in its dim pool of light
 40.0   phoneDrop        85    static                               the screen: bars fail, flicker, timer stops
 45.5   viewportStation  35    over his shoulder, slow push-in      the station's lights growing ahead
 49.0   reveal           50    from the console, facing him         his eyes, as the light runs down his face
 53.0   (black)          -     clamps; tail <= 4 s, then fade into play
```

- The offer letter is in focus over "Three years of grant rejections and you just... said yes."; the notice and the
  lab report over the Batch 47 and Dr. Voss lines.
- The shape passes while he keeps talking through line 4's pause and laugh.
- His last line is cut off by the dropout in `phoneDrop`; `viewportStation` and `reveal` are silent but for the sub, the
  ballast, the rising water and the clamps.
- **As built (2026-12-03)**: `phoneConsole` starts at 4.8 s on a 40 mm lens, low over the console so the phone is in
  the foreground and the viewport behind it; `phoneDrop` starts at 41.6 s, after `caseEcu`'s last line; `reveal` is
  a 40 mm lens from just inside the viewport, head and shoulders. The `eyes` and `earbud` marks were measured on his
  skin in the sandbox (`subDescent.probe()`), and each paper's focus mark is on its heading. Every frame of every
  shot was checked with the probe: none of his skin is inside the seat, the console or the case, and his face is in
  frame only in `reveal`.

### D13. Sandbox
`sandbox/sub-descent.html` and `src/sandbox/subDescentSandbox.ts`:
- mirror the Topside call's sandbox: play from the start or a chosen shot, toggle subtitles, reduced motion and reduced
  flashing, and expose a `probe()` for a frames script;
- without a session, the page creates a renderer for the picture to draw on, the same way the post-credits scene does;
- run on a private dev server (`AGENTS.md`, Shared Machine).

## Risks / Trade-offs

- [Peak memory is the session plus the cinematic] → It shares assets it can. Measure with `?slot=scratch&memprobe` on
  High. If the peak is too high, load the exterior and cabin sets' textures at 512 px.
- [Sharing a renderer can leak state into play: tone mapping, shadow map type, size] → The picture restores what it
  changes (D2). A test checks the renderer's settings before and after a cinematic.
- [The warm stage misses a program, which then compiles mid-shot] → Warm every set from every shot's camera, and log
  first compiles in developer sessions, as the session already does.
  *Profiled 2026-12-02 (task 12.1)*, on a production build with every WebGL draw and program link counted:
  - Found: the phone's screen light hung under Josh's hand, so hiding him in the exterior shots changed the scene's light
    set. Every exterior program was then rebuilt on the first exterior shot, under the fade-in. The moon pool's were
    rebuilt on `surfacing`, a 150 ms stall on screen. The light now sits at the scene's root and follows the phone; it is
    dark outside (`SubDescentStage.follow`). A test checks that every frame counts the warm-up's lights.
  - Found: the warm-up's unseen frame is drawn from the first camera, outside. Frustum culling left the cabin and Josh
    out, so their buffers and skin were first uploaded on the first cabin cut (an 83 ms frame). The warm-up now draws
    everything, on camera or not (`reveal`), and a test checks it.
  - After both: on Medium and High the scene runs at the display's 60 fps (p50 16.7 ms, p99 16.9 ms), links no program
    while it plays, and draws about 33 calls and 33k triangles a frame (at most about 105 calls and 64k). It adds
    about 120 MB of GPU textures and 120 MB of heap to the loaded session (`?memprobe`), all freed when it ends.
  - Left: in the handoff, under the black after the cut, the session builds two of its own programs (`steelBrushed+ao`
    and a plain `+ao` standard material, a 50 ms frame). Their defines match programs it built while loading, so they
    were released in between, not missed. Episode 1's cold open handoff shows the same pattern (a `MeshDepthMaterial`).
    It belongs to the session's warm-up, not to this scene.
  *Profiled again 2026-12-03 (task 13.11)*, Episode 2's New Game on a scratch production build, every program link
  counted and named:
  - Play-through, Medium and High: every frame at the headless browser's own rate (p50 17.5 ms, p99 18.5 ms, worst
    18.8 ms, nothing over 20 ms; an empty page there runs at 17.7 ms), and no program linked from the first picture to the cut. The one link after it is the session's handoff noted above.
  - Throttled load (150 ms, 3 MB/s): the session took 28 s; the scene waited under the black and then played the same.
  - Skipping the cold open 6 s in, then holding skip in the cinematic: the cinematic still plays and the hold goes to
    play. Left: when the cold open is skipped before the scene's warm-up has drawn its unseen frame, the picture's
    depth-of-field passes (`CircleOfConfusionMaterial`, `KawaseBlurMaterial`, four `BokehMaterial`,
    `EffectMaterial`) are linked on the scene's first frame instead, about 0.1 s in, one 0.2 s frame. It is on black,
    before the first picture at 0.5 s, with the sound on its own clock, so nothing shows or is heard. On the
    play-through they are linked 16 s earlier, under the cold open. It is the shared player's (D2), not this scene's.
- [Josh's rig may have no jaw or face bones] → Inspected on import (task 5.2): it has them. Renderpeople's rig carries a
  jaw weighted by the artist (the chin and lower lip, about 870 vertices mostly on it), plus mouth-corner, eye, eyelid and
  brow bones. The rig mapper maps the jaw to the game's jaw joint (its hinge at the mouth's height, about 6 cm behind the
  lips) and folds the other face bones into the head. So his jaw is driven by the speech acting (ADR-0027, `speak`) as
  the other cast bodies' jaws are, and D9 and D12 need no special framing: the `single` (16-24 s) and `singleTight`
  (28-33 s) may hold on lines he speaks, from either side. Only the jaw moves: no lip shapes, so the tightest lens
  (`phoneEcu`, 85 mm) stays on the phone and his eye, not his mouth. `bodyModel.test.ts` checks his jaw weights.
  *Seen in the play-through (2026-12-03):* his mouth stopped moving well before some lines ended. It was not diagnosed;
  the rework (D8, D12) keeps his face out of frame while he speaks, so it no longer shows. Any later scene that shows him
  talking needs it fixed first.
- [The split breaks the post-credits scene] → Tests plus before-and-after frames at every shot (D2).
- [The murmur is intelligible on good headphones] → The inverted word check (D10), and listening before shipping.
- [The shape reads as a cheap scare] → One pass, soft, never whole, and silent apart from a low moan and a sub-bass
  swell. *Revised 2026-12-03:* the 3 s pass read as too quick and slight to the user, so it is about 6 s and close (D5).
- [The personnel sub looks like a toy next to the Halcyon] → Gone with the rework (D5): the hull is never seen from
  outside. The first build's white, code-built hull read closer to a model than a working sub.
- [The scroll does not read as a descent, or shows its wrap] → The trench wall's rock passing at the side gives the
  motion a scale; life is re-seeded as a segment wraps behind the fog; the frames are checked for pops and repeats.
- [Both sets every frame costs too much] → About 250k triangles in all (D5), checked by the budget test and the profile.
- [The papers cannot be read, or read as filler] → 1024 px textures, a slow drift with a focus pull per sheet, and
  their headings checked in sandbox frames. Their wording is checked against `docs/characters.md`.
- [The back of his head is the hero of most shots] → His hair and ear are the closest surfaces; light them by the
  viewport's rim and keep the lens soft on them except in `shoulderTight`.
- [The reveal lands as a lighting trick] → One continuous move of the docking light, timed to the sub's rise, held on his
  silent face to the clamps.

## Migration Plan

- The cold open's constants move into `src/data/episodes/ep01/coldOpen.json`, and the cinematic types migrate with
  `topside_call.json`, each in the same commit as its code. Neither ever runs on a half-migrated format.
- Episode 2 stays Coming soon. Its cold open and cinematic are reviewed through a scratch build and the sandbox.
- Rollback is reverting the change; no save refers to it.
