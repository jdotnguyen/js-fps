# Design

## Context

See proposal.md for why. What the code already offers:

- `src/render/viewmodel/viewmodel.ts` already holds camera-space props without hands: `setHeldProp('power_cell' |
  'station_radio')` lowers the weapon and raises the prop from below the screen, with bob, sway and breath, on the
  viewmodel layer (kept out of AO like the guns).
- `src/actors/interaction.ts` is the E-to-use ray (2 m) that every door, locker and pickup registers with.
- Key items (`src/game/inventory.ts`, `data/items.json`) are saved and satisfy door and locker `requires`.
- Scene logic asks `level.seen(centre, radius)` (`SetPieceLevel.seen`, backed by `Level.seenByPlayer`) whether Jay sees a
  body. Priya's arm fight picks a door with it (`priyaArmFight.ts` `pickDoor`) and keeps 2.5 s from a door opening to her
  blade landing.
- Subtitles render plain text (`src/ui/hud/subtitles.ts`); speaker colours include Giles's `#ffc27a`.
- Save data has `flags: record(scalar)`, restored with checkpoints. No rumble support exists.
- Difficulty ids are `story`, `standard`, `survival`.

## Goals / Non-Goals

**Goals:**
- One mechanism, data-driven, usable by any episode, with logic that runs headless (testable without three.js).
- The live world keeps running while examining; nothing in the game pauses for it.
- Three test objects good enough to judge the feel: shape, wear, sound, notice lines.

**Non-Goals:**
- An inventory screen, re-examining from a menu, combining items, hands, rumble.
- Recorded VO for the test lines (they play the emote fallback with their subtitles).
- Placing anything in Episode 4's level; that change authors the Security Room, `U13` cabinet, `U15` door and closet.

## Decisions

### D1. Held in the viewmodel's held slot, not an overlay
The examined object is a third held-prop kind, `examine`, whose model is set per use (`setHeldExamine(object3d | null)`),
reusing the lower-weapon, raise-prop path and the viewmodel layer. Its pose is centred and closer than the battery's
(about 0.42 m ahead, slightly below centre) and it skips bob and sway while held still, so turning reads cleanly; breath
stays, scaled by reduced motion. A point light parented to the object, on the viewmodel layer only, lights it.
- *Size and focus (task 5.1):* at the game's 80° vertical FOV, 0.42 m left the capsule about a tenth of the screen tall
  and the padlock's digits a few pixels. The distance is now fitted per object (`render/examine/fit.ts`): its farthest
  vertex from the centre at rest fills 46% of half the view height (the object about 40% of the screen tall), unless its
  farthest vertex over the rest and fully-out poses would then pass 92% of it (the capsule's handle slides 6 cm out, the
  ID holder's back swings open), which sets the distance instead, so it stays whole in frame in every state and turn.
  The flat ID holder comes out smaller for it (about a quarter of the height, its width more). The distance follows the
  live FOV (0.2-0.3 m for the test objects), so every FOV setting gives the same size. While
  examining the camera also eases to a 1.25x focus zoom (80° to about 68°; `Player.focusZoom`, none with reduced
  motion): the unseen world narrows a little and the object sits farther back, with less close-up distortion. The
  hands' fill light fades out meanwhile, and the object's light reaches only just past the object (its range cut,
  its strength kept), so the room stays as dark as it is. three.js has no per-mesh lights; a wall within about half a
  metre of the eye catches a trace of it.
- *Alternative:* a full-screen overlay with its own scene and renderer (like the terminals). Rejected by the user: it
  pauses tension away.

### D2. Pure logic in `src/game/examine/`, geometry in `src/render/examine/`
`ExamineObjectDef` (validated in `src/data/types/examine.ts`, one JSON per object in `src/data/examine/<id>.json`, listed
in `src/data/examine/index.ts`) holds parts and their logic and motion:

```
part: { id, kind: press|twist|slide|hinge|take|notice,
        notches?, start?, latch?,                      // twist: notches and start; press: latches or springs
        axis?, travel?, angle?,                        // motion for slide (m), hinge (deg), twist (axis)
        requires?: [{ part, state }], hiddenUntil?: [{ part, state }],
        opens?: { part, state },                       // e.g. the shackle opens only at a combination: see D4
        result?: { item?, flag? },                     // take parts
        line?, cone?, face? }                          // notice parts: dialogue line id, cone (deg), face normal
```

`ExamineState` (plain numbers per part) and `ExamineLogic` (canAct, act, visible, next part for a hint, solved) never touch
three.js. A builder per object id (`src/render/examine/objects/<id>.ts`) makes a `Group` with one named child per part id
at its rest pose; a shared animator maps part state to motion from the def (slide along axis, hinge about axis, twist by
`360 / notches` per notch, press depth), easing over about 0.15 s.
- *Alternative:* GLB models with named nodes. Rejected for now: the user asked for shapes built in code with our textures,
  and a code builder keeps parts, pivots and wear UVs exact.

### D3. Input routing
While examining, the session takes the frame's look delta and turns the object instead of the camera: yaw about camera
up, pitch about camera right, a free trackball (quaternion), with a little damping; the left stick and movement keys end
it (spec: movement ends examining). Actions: `fire` acts; wheel and controller LB/RB twist; `aim`, `interact`, `pause`,
any move action and controller B end it; `jump`, `crouch`, `sprint`, `reload`, weapon switch and `shove` do nothing.
Controller A acts as well as RT. No new keymap actions: examining reinterprets existing ones.

### D4. Targeting, and dials that open things
Each frame a ray from the camera centre hits the held object's part meshes (only parts that can act now and are visible).
The hit part gets the rim and the verb label (a small HUD element under the crosshair). A twist part may name a
combination: a part with `requires` on several twist states (the padlock shackle requires dial A = 3, B = 7, C = 1) is a
take or press that acts only when all are met; acting when unmet plays a dull clunk and changes nothing (no failure).
- *Magnetism (task 7 playtest):* the object turns about its own centre, so an off-centre part (the ID holder's back stud,
  about 14% of the screen's height off the dot with the back toward the camera) needed a steep turn; when the centre ray
  hits no part that can act, the actable part showing the camera an unoccluded, eye-facing surface whose projected point
  is nearest the screen centre, within 15% of the screen's height, is targeted (`game/examine/pick.ts`).

### D5. Rim and glint
Try `src/render/highlightOverlay.ts` first for the rim on the viewmodel layer; if it cannot draw there, use a fresnel
rim added through `onBeforeCompile` to the targeted part's material clone. The glint is the same rim, pulsed and
whiter, on the part `ExamineLogic.nextPart()` returns (first part on a shortest action path from the current state to an
untaken take part). Hint period: 20 s without progress on Standard and Survival, 10 s on Story; progress resets it.
- *Built (task 5.2):* neither path as written. `HighlightOverlay` pushes 15 mm along the normals (more than the 6 mm
  catch), has only the wayfinding colours and always pulses; an `onBeforeCompile` rim would fight the viewmodel's
  spot clamp for the program cache key. `render/examine/rim.ts` uses the overlay's technique on the part itself: each
  of its meshes drawn again as a child copy with an additive fresnel material (edges only for the rim, so a face turned
  to the eye keeps its wear readable; a pulsed white sheen for the glint). Progress is a new low in the number of
  actions left to a take, so twisting a dial back and forth does not hold the glint off.

### D6. Textures and wear maps
Base textures come from `public/assets/textures/` (`steelBrushed`, `paintDark`, `rubber`, `rustHeavy`, `woodPanel` and so
on). Wear is a per-object canvas map (at most 512 px) drawn in code over the base colour and roughness: paint rubbed to
bare metal where a thumb goes, a polished low-roughness spot on a much-pressed button, worn dial digits. The wear sits
exactly on the solution, so it is authored per object, not noise. Canvases and textures are disposed with the object.
If `steelBrushed` reads too clean at 0.4 m, the user is offered one or two worn-metal CC0 textures to download.

### D7. Saving in flags
Part states are save flags `examine.<object>.<part>` (numbers; a taken part is its taken state) and said notice lines
`examine.<object>.said.<part>` (true). Flags already ride checkpoints, so restore and "level restart resets" come for free
and the save format needs no new version.
- *Alternative:* a new `examine` save field. Rejected: a migration for no gain.

### D8. Unseen while examining
`Level` gets an `examining` switch set by the session; `seenByPlayer` returns false while it is on. Every consumer (Priya's
door choice and lines, swap-unseen props, the Stalker) gets the rule from one place.

### D9. Notice lines
A notice part names a dialogue line id. The test lines live in the shared test dialogue folder (`src/data/dialogue/`,
speaker `player`) with clue-word marks; they have no recording, so they play the emote fallback with their subtitle. They
go through the speech manager at bark priority (dialogue-channels "Barks and hints give way to audible story"). The 0.6 s
facing test uses the face normal in camera space against the view direction within the part's cone.

### D10. Placing in rooms
Rooms gain `examinables: [{ id, object, pos, yaw?, hideFlag? }]`. The level builds the object's model at `pos` (current part
states shown), registers an interactable "Examine" on its bounds, hides the world copy while it is held and shows it in
its new state after. A finished object stays in the world, no longer usable. Ids are unique across the level; unknown
object ids fail validation.

### D11. Clue yellow
`#ffe94d`, bold, chosen to sit apart from Giles's `#ffc27a` and the visor colour. Parsing is a pure function
(`*word*` pairs into spans), so unpaired asterisks fall through unchanged. Judged in the sandbox.

### D12. Sounds
A new sound area `src/audio/sounds/examine.ts` (listed in its `index.ts`), made and credited by `docs/audio-assets.md`:
raise, lower, press click, latch, ratchet tick, slide, hinge pop, take, dull clunk. Notice lines and these sounds play
close and dry (the object is in Jay's hands).

### D13. Test objects and their keys
`id_holder` (Novak's ID holder: turn over, press the back stud, the back hinges open, take `locker_key`), `release_capsule`
(notice the worn cap, twist the cap to the mark, press the polished catch, slide the T-handle out, take `ops_release`),
`padlock3` (notice the worn digits, twist three dials to the worn digits, take the shackle: flag `examine_padlock3_open`).
`locker_key` and `ops_release` join `data/items.json` as `tool`s, named for their later Episode 4 use. `kit_test` gets the
three on a table, with one door requiring `ops_release`, for the in-game check with `?enemies=shambler:2`.

### D14. Sandbox
`sandbox/examine.html` + `src/sandbox/examineSandbox.ts` (dev server only, like the other sandboxes): a dark corner of
room with the three objects in a list, the real examine controller and input, the subtitles and verb label, difficulty
switch (Story / Standard) for the glint, a "reset object" button, and a slow light sweeping the wall behind so the object's
own light can be judged against a lit and an unlit background.

## Risks / Trade-offs

- [The object reads poorly in very dark rooms or against the flashlight's hotspot] -> its own light (D1), tuned in the
  sandbox against both backgrounds.
- [Mouse deltas meant for the camera leak a frame into the view on entering or leaving] -> the session swaps where the
  delta goes at the start of the frame, before the camera step.
- [Controller A is jump; acting and jumping on one button] -> jump is ignored while examining (D3).
- [Another agent edits `session.ts` or `level.ts` at the same time] -> commit with the shared-index procedure: stage the
  working copy minus others' hunks and typecheck the staged tree.
- [The rim cannot be drawn on the viewmodel layer by the overlay] -> fresnel fallback (D5).
- [Priya behaves unfairly in a corridor where no door guards the 2.5 s] -> out of scope here; her hunt AI is not built.
  The Episode 4 placement change must keep the 2.5 s from her first being able to reach Jay while he examines.

## Migration Plan

Additive. No save version change (D7). Rolling back removes the room entry and the items; saves keep harmless flags.

## Open Questions

- Exact hold distance and the object's light strength: tuned in the sandbox.
- Whether `highlightOverlay` serves the rim or the fresnel fallback is needed (D5): found while building.
