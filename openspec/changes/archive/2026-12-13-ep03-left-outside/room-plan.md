# Room plan for the Signals wing (task 10.3, D15)

This is a plan for the user to approve. Nothing is placed yet; task 10.6 places it and task 10.7 adds the blood.

The plan was read from the room files on 2026-12-11. A cell is 4 m. North is -z, towards the bridge. Positions are world
`[x, z]` on deck 8 (floor y 32). "Keep" means the prop stays where it is now.

What every room keeps:

- The doors and a 1.2 m path between them (surface-dressing standard §5), and the 0.4 m walker route to the board, the
  waiting room and the three breakers (test of task 2.1).
- 1.2 m clear in front of each breaker.
- Every body and every risen spawn where it is now. Task 10.5 stages the risen in the dark at these spots.
- The light count. The new lamps are dressing and give no light. Lights belong to task 10.4.

## Hall (`E01_signals_hall`)

**What it is.** The staff way in from the airlock: one 4 m cell, doors east (airlock) and west (Exchange), both on z -72.

**Its story.** People came through here in a hurry, and somebody was dragged. Otherwise it is empty. The flashlight scene
(D8) needs this: the beam comes up along the hall, and the hall must be empty.

**What goes where.**

- North wall: the hall breaker (keep, x -0.9). Nothing else on this wall.
- South wall: the locker (keep), the poster "EVERY CALL IS ANSWERED." (keep), and a `pa_speaker` high up at about x 0.5.
- West wall, over the Exchange door: a `door_sign` for `D_E01_E02` (rot 270). The ceiling is 3.2 m, so it needs a lower
  `y` and `height` (about 2.8 m and 0.45 m) to stay under the ceiling.
- Floor: nothing. A drag trail of blood from the airlock door to the Exchange door (task 10.7). The beam finds it when it
  comes back on at the floor.

**Bodies.** None.

**Keep clear.** The whole floor, except the locker. Nothing at head height on the north or west walls that could read as a
figure in the beam.

## Signals Exchange (`E02_signals_exchange`)

**What it is.** A working switchboard room, 12 x 12 m, ceiling 3.6 m. Doors: hall (east wall, z -72), front office (west
wall, z -72), waiting room (west wall, z -80).

**Its story.** The night shift was working the held calls when the dead came. Two operators ran from the board, one died
at the monitoring desk, one at the receivers. The operator stayed at his desk. The guard sat down against the wall and
died there. Their mugs and coats are still where they left them. The roster on the wall says who they were.

**What goes where.**

- **North wall, the board.** The board stays (x -9.85 to -6.15). In front of it, two board positions: kit `chair`s at
  about (-9.3, -80.4) and (-6.7, -80.4), facing the board. The west one is pushed back and turned. One operator headset
  (new model) lies on each seat. The board spot (-8, -80.5) keeps 0.9 m to each chair.
- **North wall, west of the board.** A `hardware_rack` (width 1.8, rot 180) at about x -12.6: the recorders of the held
  queue. Two reel-to-reel recorders (new model) on its decks.
- **North wall, east of the board.** A second `hardware_rack` (width 1.8, rot 180) at about x -4.4: the receivers. The
  potted plant in that corner goes. Body 4 (-5, -80.2) lies in front of it.
- **Cable runs.** `cable_bundle` from the top of each rack along the ceiling to the board. The `cable_tray` over the room
  stays. `cable_drum` (already imported) in the south-west corner at about (-12.6, -70.8): spare cable for the board.
- **Middle, the operator's desk.** Keep the desk and chair (-8, -74.5 and -75.36). On the desk: an office phone (new
  model), a headset, the call log (`document`, look `papers`, no text), a `mug`, notepads (new model, optional). Nothing
  taller than the desk between his chair and the board, so he can be seen from the board when the player turns round, and
  his last change (head lifted, his open eyes on the room) can be seen from the hall door.
- **Mina's mark in the Exchange** (`signals_mina_desk`, (-10.4, -75.6)) faces east at nothing: the desk is 1.5 m away. Put
  a low filing cabinet (new model) at about (-9.7, -75.7) for her to shut, or move her mark to the desk's west end. It must
  keep 0.6 m from the operator's chair, which turns.
- **East wall, the monitoring desk.** Keep the `console_bank` (width 3) at z -77. Two kit `chair`s at it: one tipped over
  beside body 1 (-3.9, -77.2), one with a `cardigan` on its back. A headset and two `mug`s on the desk, an office phone.
- **East wall, the tea point.** The second `console_bank` (width 2.4 at z -73.9) goes: its south end reaches into the hall
  door. In its place a `kitchen_counter` (width 1.4, no upper cupboards, no sink, rot 90) at about z -74.4, with the
  `coffee_machine` and a `tray` of mugs.
- **South-east corner.** A coat stand (new model) at about (-2.6, -70.6), with the night shift's coats (see the open
  questions).
- **South wall.** The Exchange breaker (keep, x -9.6). The wall clock (keep, 09:42). A duty roster: a `whiteboard`
  (width 1.6) at about x -5.0, `lines` like "NIGHT SHIFT · SIGNALS | 22:00-10:00 | OPERATOR: (name) | RELIEF: (name) |
  09:21 ALL CALLS HELD BY ORDER OF THE DIRECTOR".
- **West wall.** Keep the locker, the "CALLS ARE LOGGED" notice board, the guard and his pistol.

**Bodies.** As now: the operator at his desk; the guard against the west wall (-13.35, -76.9); body 1 by the monitoring
desk; 2 by the office door (-11.9, -74); 3 near Giles's post (-11.2, -78.4); 4 at the receivers; 8 between the hall door
and the operator (-5.2, -73.2). Blood (task 10.7): pools round each, spray on the west wall behind the guard, drag trails
from the board to the waiting room door and from the hall door into the room.

**Keep clear.** The board spot and 2 m in front of the board. The line from the board to the operator, and from the hall
door to the operator. Giles's spots (-10.6, -79.6) and (-10.6, -76.4). 1 m round the pistol. 1.2 m in front of the
breaker. The path from the hall door to both west doors.

## Hale's front office (`E03_front_office`)

**What it is.** The room outside a director's door, 12 x 8 m, entered from the Exchange (east wall, z -72). Mina's desk
is the gatekeeper's. Hale's lift is on the west wall.

**Its story.** People came to the director's office for help, and Mina's desk was as far as they got. One tried the lift.
One went for the breaker. Hale left by the bridge in such a hurry that his coat is still on the stand by his lift.

**What goes where.**

- **Mina's desk.** Keep the desk (facing the door) and her chair. On it: an office phone (new model), notepads and a pen
  cup (new models, optional), a desk lamp (new model, unlit), a stack of papers, a `mug`. Two kit `chair`s in front of the
  desk for visitors, at about (-19.0, -74.0) and (-19.0, -75.2), facing her. Body 5 (-17.4, -74.4) lies just behind them.
- **Mina's mark here** (`signals_mina_tidy`, (-19.5, -73.1), yaw 135) faces south-west, away from her desk. Turn it to face
  the desk (about yaw 60), or put a low surface where it looks without blocking the way to the breaker.
- **West wall.** The lift (keep, x -25.68, z -75.4), with 1.5 m clear in front. The bookshelf (keep). The coat stand (new
  model) in the north-west corner at about (-25.3, -77.3), in place of the fern, with Hale's coat on it.
- **North wall.** The `credenza` (keep) with its coffee service for the director's guests. The sofa and its coffee table go
  (the waiting room is where people sit). In their place two filing cabinets (new model) at about x -18.6 and -17.9, rot
  180. The palm in the north-east corner stays.
- **South wall.** The office breaker (keep, x -22.4). The poster "YOUR DIRECTOR IS LISTENING." (keep). The director's
  diary: a `whiteboard` (width 1.6) at about x -19.4, `lines` like "DIRECTOR · TODAY | 09:00 BOARD CALL | 09:30 OPS REVIEW
  | 10:00 RELAY AUDIT | NO WALK-INS".
- The rug stays.

**Bodies.** As now: 5 by the visitor chairs, 6 by the credenza in front of the lift (-23, -76.2), 7 on the way to the
breaker (-20.2, -71.5). Blood (task 10.7): pools round each, bloody hand marks on the lift door and the floor before it, a
trail from the door to body 7.

**Keep clear.** The path from the door to the breaker along z -71 to -73. 1.5 m in front of the lift. Room round Mina's
chair for her to stand at the desk. The rock shelf comes up near this room's breaker today (D14, task 10.2); nothing here
depends on it.

## Waiting room (`E04_waiting_room`)

**What it is.** 8 x 8 m, one door (east wall, z -80, from the Exchange). Mina sits against the west wall, Elias against the
south wall.

**Its story.** People were told to wait for an appointment with the director. Some packed bags, hoping he would get them
a seat out. They waited, then went to the Exchange to find out why nobody called. Only Mina and Elias were still here.

**What goes where.**

- **West wall.** Mina's chair and the one beside it (keep). Nothing else within 1 m east of her chair: the stitching and
  the treat spot (-20.1, -82.6) need it.
- **South wall.** Elias's chair and the one beside it (keep). A third kit `chair` at about (-19.2, -78.72) with a
  `cardigan` on it. A small `luggage_cluster` beside it: the bags of someone who left them to go and ask.
- **North wall.** The sofa, the coffee table and the clock (keep). On the table: magazines (`document`, look `papers`, no
  text) and two `mug`s.
- **East wall.** The poster "THANK YOU FOR WAITING." (keep). A water cooler (new model) in the north-east corner at about
  (-14.6, -84.8), in place of the fern, with mugs by it.
- A `notice_board` near the door, "APPOINTMENTS · PLEASE WAIT TO BE CALLED".
- The rug and the palm stay.

**Bodies.** No dead here. Mina (alive, hurt) and Elias (alive, then risen). Blood (task 10.7): spray on the wall and floor
by Mina's chair, a trail from the door to her chair (she came in hurt), and Elias's blood where he falls.

**Keep clear.** Elias's chair where it is: his sounds come from behind and to the left of the player at the treat spot
(D6). The space from his chair to where he stands up (-16.3, -80.4), and the line from the treat spot to there, for the
shot. The door and 1.2 m in from it.

## Models the kit does not have

Checked on 2026-12-11 through the Sketchfab and Poly Haven APIs: each page exists, the model is downloadable, and the
licence is as listed. None is a restore50 scan, and none is a character. Triangles are the source's. Import simplifies to
`triBudget` (`docs/imported-props.md`), and each CC BY one needs a `CREDITS.md` row and a line in Episode 3's credits.

| Use | Model | Licence | Source triangles | Why |
| --- | --- | --- | --- | --- |
| Office phone, about 5 | [Office Phone](https://sketchfab.com/3d-models/4176a01b6d0b4d13ad165c0df278a6b5) by maxdragon | CC BY 4.0 | 4,786 (406 KB) | A room of held calls with no phones on the desks reads wrong. Mina's desk, the operator, the monitoring desk |
| Operator headset, about 5 | [Headset Microphone with 3.5mm jack](https://sketchfab.com/3d-models/5948e65b3e3d47829f7966fae1321167) by PolyDavid | CC BY 4.0 | 2,986 | D15 asks for operator seats with headsets. The kit has none |
| Reel-to-reel recorder, 2 | [Reel-to-Reel Tape Recorder](https://sketchfab.com/3d-models/160ba370260b4f2b87effeaa0765f705) by YJ_ | CC BY 4.0 | 24,544 (simplify to about 3,000) | The recorders of the held queue, on the rack west of the board. `hardware_rack` alone reads as a server room |
| Coat stand, 2 | [Tripod Coat Stand](https://sketchfab.com/3d-models/8da273bf2d864e108a959c8cce655a94) by Jerovdl | CC BY 4.0 | 8,736 (297 KB) | The night shift's coats and Hale's coat. The kit's `coat_rack` is a lab coat rack with rubber boots |
| Filing cabinet, 3 | [Filing Cabinet](https://sketchfab.com/3d-models/351f03007fad44afb8ee9a60817ab6df) by Jean-Francois.Bonin | CC BY 4.0 | 3,580 (182 KB) | The front office's staple, and Mina's mark in the Exchange. The kit has lockers, a credenza and shelves only |
| Water cooler, 1 | [Water cooler](https://sketchfab.com/3d-models/4b88c4c4e94c497ca39f831f374e89fc) by tboiston | CC BY 4.0 | 2,188 | Says "waiting room" at once. The kit's only one is inside the canteen's `drink_station` |
| Desk lamp, 2 | [Desk Lamp Arm 01](https://polyhaven.com/a/desk_lamp_arm_01) by Poly Haven | CC0 | 25,710 (simplify to about 2,500) | Mina's desk and the operator's. Unlit |
| Notepads (optional) | [Office Notepads](https://polyhaven.com/a/office_notepads) by Poly Haven | CC0 | 666 | Sticky notes and pads on the two desks. Cheap |
| Pen cup (optional) | [Stationery Supplies](https://polyhaven.com/a/stationery_supplies) by Poly Haven | CC0 | 4,412 | Mina's desk |

Alternatives, if the user prefers another look: phone, [Old Office Phone](https://sketchfab.com/3d-models/e9ace20b5f344a6eb6188b688df04c33)
by Replexx (CC BY 4.0, 2,946); coat stand, [Coat Rack](https://sketchfab.com/3d-models/cb8fc6499d694c789550fe829e573887)
by martn00 (wood, CC BY 4.0, 2,300); filing cabinet, [Red Filing Cabinet](https://sketchfab.com/3d-models/88feff96c833469386f8b35a9c8ebbde)
by baloneysammitch (CC BY 4.0, 4,008); water cooler, [Water-Cooler](https://sketchfab.com/3d-models/52946497074c4c669d620ce5f431a3da)
by GroundZer0 (CC BY 4.0, 1,448).

Left out on purpose: Poly Haven's `vintage_radio_transceiver` (military olive drab, 42,350 triangles), its picture frames
(a portrait of Hale needs a painted picture first), and a security camera (nice, not needed).

## Open questions for the user

1. **The operator's name.** The roster shows it, and nobody has named him yet. Also the relief's name.
2. **Coats.** No downloadable stand comes with coats on it, and the kit's `cardigan` only drapes over a chair. Either the
   coats are drawn by a small new kit piece, a coat model is found, or the coats go over chair backs and the stands stay
   bare (Hale's coat then becomes his jacket on his chair).
3. **Readable papers.** Should the roster, the director's diary or a waiting-room sign-in sheet be readable (a new entry in
   Episode 3's `documents.json` each), or just wall dressing as planned?
4. **The reel-to-reel recorders** are 1970s in look. Keep them for the held queue, or use the kit's rack units alone?
5. **A door to Hale's own office.** The front office has no inner door to a director's room; the lift is the director's
   door. Is that enough, or should a shut, dead-end office door be added on the west wall?
