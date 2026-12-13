# Freight Storage and transfer corridors

## Director pass • door request

Hub change to `doors.json` requested for **D_freight_entry** at x70 z72. Add `"params": { "porthole": "twin" }` to the existing pressure slide. The current door loader maps this to two cut-through glazed inspection lights and retains both moving leaves and the jammed state. These are taller than the square painted windows. Keep D_W2_freight at x82 z72 and the W6 door unchanged. The freight room kit supplies the surrounding bolted reveal, skirting and illuminated sign. No changes to the shared doors or the W2 turnout in this assignment.

## Director pass • changes and checks

The last campaign frames are the **before** images for this pass. The [corridor](../../../../previews/ep02-rebuild/cargo/campaign/corridor.png) had opaque leaves, a pale sign and a dark reflective deck. The [hall entrance](../../../../previews/ep02-rebuild/cargo/campaign/normal-doors.png) framed a cart and two full-height rack ends, hiding the painted suspended load. The [transfer bay](../../../../previews/ep02-rebuild/cargo/campaign/essential-vestibule.png) showed the monitor almost edge on.

- **22 • Entry.** Lower-glare mint sign in a brass rim. Curved steel cross ribs tie the paired service runs to the side walls. Drag marks and a lighter satin concrete finish break up the deck.
- **23 • Storage.** B1 steps down to a 1.45 m receiving bench for the first 2.28 m. The visible steel and the collider both step down. The mail cage, shadow slats and overhead load stay on their scripted marks. A new 3D bonded bay occupies the south shutter, including a lit stack behind a steel grille, two bollards and bent conduit. Its nearest collision face starts at z75.839. The two working tip racks now carry braced steel frames, banded cases and ribbed drums on the existing pivots, with all 20 original physics bindings.
- **24 • Controls.** The chute lamp has a shorter diffuser and a guarded button. The original warning, discharge and cooldown signals drive it. The two booth controls and interaction coordinates stay fixed.
- **25 • Transfer.** The amber grille advances 0.38 m toward the viewer, with new jambs, side returns and denser crossbars. The monitor swivels 12° toward the entry. The W6 turn is unchanged.

All 18 checks passed with `npm.cmd test -- ep02 src/world/kit/doors.test.ts src/sandbox/ep02/freight/clearance.test.ts src/world/kit/freightRack.test.ts`. A lightweight check using `readLevel` and the Episode 02 registry matched all 4, 28 and 3 light slots respectively and checked the new bay bounds.

## Director pass • live review

The [paired gallery](../../../../previews/ep02-director/freight/index.html) uses the private Episode 02 build on port 4182. The 18 [captures](../../../../previews/ep02-director/freight/campaign/) use scratch saves, pointer lock stubbed and positioned cameras with the HUD hidden. The six pairs match their previous campaign eyes, rotations, 80° field of view, exposure 0.95 and 1280 × 720 buffer exactly. The remaining images show supporting angles and power states. The flashlight stayed off in both blackout samples including `search-light.png`.

The [threshold](../../../../previews/ep02-director/freight/campaign/normal-doors.png) now shows the right end of the container and the new left grille. The [turn](../../../../previews/ep02-director/freight/campaign/normal-turn.png) reveals the load and the new C1 frame. The [transfer desk](../../../../previews/ep02-director/freight/campaign/essential-vestibule.png) now shows the waveform and the gate behind it. The deck is still darker and the suspended container farther away than in the paintings. The working dispatch exit stays on the right for the route, with bonded stores on the left. A few practical lights still flare when viewed directly, particularly in the reverse grille view. The [entry](../../../../previews/ep02-director/freight/campaign/corridor.png) still has solid leaves in this build. The shared door file is owned by the hub.

The separate [keyboard trace](../../../../previews/ep02-director/freight/route.txt) from `node --experimental-strip-types scripts/playtest-ep02.mjs 4182 freight` passed. It reached blackout at 35 s, parked the hoist at 55 s, opened the grille at 60 s and escaped at 71 s using the player's motor. The two sequential headless sessions closed and the private server confirmed it stopped. All 24 gallery links resolve.

## Room requirements

From the existing player eyes, the three rooms shall use a machined and painted industrial shell, with warm shielded lamps, worn painted concrete, steel deck joints, visible structural connections and distinct cargo silhouettes. The entry shall lead between banded timber and a bank of ventilated lockers under curved frames and copper services. The storage hall shall frame a suspended ochre load, chain tackle, stencilled cross girder, numbered bays, a rolling mail cage and a working dispatch grille. The booth shall retain two operable controls and the shutter reveal. The transfer room shall contrast a caged amber equipment bay with a pale instrument desk, a green CRT and numbered lockers.

Keep W2, D_freight_entry, D_W6_freight, the open join, all five closures, hinged racks, actor paths and blackout, hoist, gate and checkpoint transitions. Preserve the scripts/playtest-ep02.mjs route. Keep the door leaves in the shared door kit. The hub can opt for twin portholes on D_freight_entry to approximate the two lights in the painted door without moving the frame. No endpoint edits requested.

## Evidence contract

Compare the original gallery rows 22–25 against [the hall](../../../../docs/concepts/ep02/freight-storage.png) and [the middle and bottom connector panels](../../../../docs/concepts/ep02/connectors.png). Retain matched campaign views at the same eyes and field of view, a reveal after turning and a reverse view of the real grille. Verify the walk and mechanics separately.

## Previous pass • implementation

All three room layouts use dedicated floor, wall and ceiling definitions from `src/world/kit/ep02/freight/shell.ts`. The hall has paired truss chords and deep steel flanges. The connectors have rolled knees, two painted wall courses, copper services and caged pendants. Concrete cuts vary by pour. A generated wear field varies across individual metal parts, with chipped paint concentrated around the locker hardware.

The new rack frames retain the slatted light bay and the toppling pair's original hinges and latched loads. A double wire mail trolley replaces the cage fill. The separately driven light bridge and the suspended container each keep their own movement. Four slings contract as the marked casing tilts clear of the floor. The grille still uses the original slam, status signal, blocker and acoustic opening. The desk has six flanking gauges, three central gauges and guards beside the two live actuators. No change to door geometry, actor paths, voice, encounter scripts, game saves, shared registration or scripts/playtest-ep02.mjs.

The camera cannot see the entire painted composition from one spot. The shared entry opens toward the mail cage in lane two. The hoist hangs in lane three. Dispatch is back on the entrance wall. The amber grille at the blind end of the vestibule protects equipment. The working dispatch gate is behind the player there, with service through the left wall.

## Gallery map

[Compare the paintings and campaign passes](../../../../previews/ep02-rebuild/cargo/index.html). Each file below maps to the same filename in `previews/ep02-overhaul/05-freight/campaign/` and `previews/ep02-rebuild/cargo/campaign/`.

| Original row | Matched file | Additional evidence |
| --- | --- | --- |
| 22 Entry corridor | corridor.png | normal-doors.png |
| 23 Freight storage | normal-doors.png | normal-turn.png, normal-load.png, normal-side.png, normal-aisle.png, normal-dispatch.png |
| 24 Mezzanine controls | essential-booth.png | dark.png, blackout-booth.png, essential-open.png |
| 25 Exit vestibule | essential-vestibule.png | essential-dispatch.png, closed.png |

## Previous pass • iteration and verification

The first 31-test run caught two issues. Changing the kit ID on a hinged rack changed the seed for the dimensions and launch impulses of its cargo. The new corridor also pinched the hunter's path. The six fixed bays now use the new frames, the two falling racks keep the original kit and loads, and shallower cases and lockers leave over two metres down the centre. After these changes all 13 encounter tests passed, including physical contact with spilled cargo and pursuit into the corridor.

The first private campaign pass is in `previews/ep02-rebuild/cargo/first/`. The reel behind B1 and the lowered shutter caught a bright reflection. The control labels and transfer desk fell into heavy shadow on backup. Moved and dimmed the rack lights, roughened the shutter, added neutral diffusers to the powered indicators, raised an actual handle on the park lever, lit the legends and redistributed the transfer practicals.

The second pass resolved the glare on B1 and the labels stayed readable with the shutter down. It also overlit the entry sign and the vestibule ceiling. The last adjustment lowers and offsets those three connector light sources and reduces their intensity. Geometry, collision and the route are unchanged by that lighting adjustment.

On the third private build I recaptured the approach, opening, turn, apron, dispatch and transfer views. The sign is legible and the ceiling lamp guard is clear. The reverse view still shows some bright essential spotlights through the closed grille. The park handle is hard to distinguish in the dark, though the legends remain readable. The shared entrance leaves lack the two painted portholes. The flash-off blackout frame records the intended low visibility. All 14 gallery pairs have matching eye coordinates and field of view. All private servers and headless sessions are closed and the cargo lock was released.

- [Input trace](../../../../previews/ep02-rebuild/cargo/route.txt) from `node --experimental-strip-types scripts/playtest-ep02.mjs 4180 freight` on the second private Episode 02 build. The scratch run used the keyboard and the original runner with pointer lock stubbed. It reached dark at 35 s, parked at 53 s, open at 58 s and `freight_escaped` at 69 s. No teleport, fallback or event injection in this route. Matched photography used the separate debug jumps and positioned the camera.
- [31 focused checks](../../../../previews/ep02-rebuild/cargo/tests.txt) passed. These cover the connector clearances, slot contents, lift travel, grille, vestibule, moving racks and encounter, including checkpoint restores. The hub owns full typecheck, campaign and menu validation.
- The high preset at 1280 × 720, vertical FOV 80° and exposure 0.95 matched the previous review. The 10.5 s load view sample measured 631 intervals with a 16.67 ms mean, 59.52 fps low 1%, median 1,085 draws and 1,111,690 triangles. The previous load sample was 1,068 draws and 1,605,230 triangles. The brief timing metadata on the other views is for identifying the camera and buffer only.
