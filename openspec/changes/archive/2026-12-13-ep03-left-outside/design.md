# Design

## Context

See proposal.md for why. The facts below were read from the working tree on 2026-12-09.

- **Geometry.** `B01_entry` is one cell, (1, -18), on deck 8. It opens north onto `B01_skybridge` (cells (1, -19) to
  (1, -24)) with no door between them. `D_B01_H01` leads into the gallery and is `closed`, so it opens on use. Nothing is
  built west of the airlock at z -18 and beyond.
- **Set pieces.** `conservatoryEncounter.ts` and `relayClimax.ts` each own a state, send `checkpoint:reached`, and are put
  back by `stairwellCheckpoints.ts`. `CLEARED_CHECKPOINTS` in `conservatoryWiring.ts` lists by hand every checkpoint after
  the dome.
- **Acts.** A level's acts switch on story flags and say whether the player is armed. An unarmed act still carries the
  player's loadout, so an armed act would hand Okafor whatever Jay ended Episode 2 with.
- **Corpse to enemy.** Episode 2's Kerrigan is an NPC body despawned and replaced by an enemy of the same look at the same
  spot (`wing_kerrigan_ambush` in `wing_jay_pass.json`).
- **Full-screen screens.** The terminal, switchboard and Signal Lock screens pause the game. The bio-synthesizer does not:
  it locks the player's controls, keeps the pointer locked and reads mouse movement (`src/app/chemOperate.ts`).
- **Skipping.** A `skippable` sequence runs every remaining step's end state, `emit` included, and then ends.
- **Cast.** Hale's assistant has a body, a pinned voice (`Despina`) and lines in Episode 1. So does the analyst
  `crew_exec_1` (`Zubenelgenubi`), overheard in the admin hall. Both are subtitled "Crew".
- **The welder** is in `docs/characters.md` and in no line of the game.

Constraints: the count of real lights never changes in play (spec `render-lighting`); voices the player character is not on
sound from their device; Giles never says he is afraid and Okafor never says he cares; TAG never speaks in the active voice.

## Goals / Non-Goals

**Goals:**
- Fear by what the player is not looking at: a changed operator, sounds behind him while he stitches, something overhead.
- The player likes Mina by the time the episode ends.
- Nothing in the wing can be failed into a dead end.
- Reuse: acts, sequences, risen crew, Giles's scripted covering fire, checkpoint wiring, hold to skip.

**Non-Goals:**
- A general first aid mechanic. The stitching is played once.
- Companion AI. Mina follows, waits at marks and is never a target.
- The Stalker appearing before Hale's booth. It is only heard.
- Episode 5's scene with the lift. Only its door is built here.

## Decisions

### D1: One set piece with a pure step module

`src/world/setpieces/signalsWing.ts` owns the wing. `signalsWing/steps.ts` holds the order and the rules with no Three.js
in it, so they are unit tested.

```
 sealed --> calls --> knocking --> patient --> stitching --> friend --> aftermath --> breakers --> powered
 (dome)    7 lines    07 played    Mina found  full screen   he rises   he is dead    3 to throw   bridge open
```

- It sends `signals:step { step, silent }` on entry and on restore. Objectives, Giles, Mina and the doors follow it.
- **Alternative:** sequences alone. Rejected: the operator, the breakers and the restore points need state that a list of
  steps does not hold.

### D2: Layout

Four rooms west of the airlock, on deck 8:

| Room | What | Proposed cells |
| --- | --- | --- |
| `E01_signals_hall` | Corridor from the airlock. Breaker 1. | (0, -18) |
| `E02_signals_exchange` | Patch board on one wall, the operator's desk opposite, the dead guard. Breaker 2. | (-3..-1, -20..-18) |
| `E03_front_office` | Hale's front office. His private lift, dark. Breaker 3. | (-6..-4, -19..-18) |
| `E04_waiting_room` | Chairs, a low table, Mina and her friend. | (-5..-4, -21..-20) |

The graybox settles the cells. What has to hold: no existing room moves, column 0 stays empty beside the bridge so its
glass still looks onto water, the board and the operator cannot both be in view from the board, and a 0.4 m agent reaches
every breaker.

A new door `D_B01E_B01`, between `B01_entry` and `B01_skybridge`, is `locked` until `powered`. Hale left over the bridge,
shut this door behind him and cut the power. It caught Mina in the side. That explains her wound and her call ("I'm right
outside").

### D3: The patch board is in the world, not on a screen

Seven sockets, each patched by holding interact. A line's call plays from the board's speaker and the player can walk away
or patch the next, which cuts it off. Lines 01 to 06 go in any order, and 07 lights last.

Read the seven vertical channels from left to right. Each carries a paper number, origin and time above a single large
brass socket. Its amber ring marks a line the player can patch. On patching, that channel's cord moves up from the
parking jack and the green pilot comes on. It shines brighter while the caller speaks. The physical plug stays seated
even in the dark, so the end of a recording, including Medbay's silence, cannot look like a reset. Auxiliary jacks,
gain knobs and switches sit below the pilot and share the channel's existing interaction box.

- **Why in the world:** the operator only works if the player turns round and looks. A full-screen board would hide them.
- **Why patch at all:** the held queue draws the deck's power. Parking the calls frees it. They are still held, so the
  relay's Signal Lock still releases all seven later.

| Line | Time | From | Call |
| --- | --- | --- | --- |
| 01 | 09:21 | Station Ops | The first call for help, still by the book |
| 02 | 09:24 | Hydroponics | A botanist, whispering |
| 03 | 09:27 | Dive Bay | Divers offering to take people out in the water |
| 04 | 09:29 | Medbay | **Not heard.** Okafor patches it and takes his hand away: "Not that one." |
| 05 | 09:33 | Galley | Bram, asking for someone to tell them what is happening |
| 06 | 09:38 | Transit | An evacuation guard, cut off |
| 07 | 09:43 | Director's front office | Mina: "Director, it's me. I'm right outside. You can open the door." |

01 and 04 match `ep03_hale_override_log`, which gains the other five rows. Hale sealed himself at 09:42. Number 04's
recording is not made here: the roadmap keeps it for Episode 4. Each call runs under 8 s. Check 02, 03, 05 and 06 against
Episode 1's speakers before casting, so nobody calls who was already dead on screen.

### D4: The operator changes only when unseen

Four changes, each owed once enough lines are patched: head tilted, chair turned a little, chair turned to the board, head
lifted so his open eyes face the room. An owed change is applied only when the operator has been in view since the last
one, and has now been out of the camera's view for at least 0.5 s. A change nobody could have noticed is therefore never
spent, and none is ever caught happening. No sound marks them. The operator does nothing more in this step.

The last change was first "eyes open". His body is a scan with the eyes painted open in the face texture and no eyelids,
so they cannot open. Until then his head hangs and the eyes look at his lap; lifting the head is what shows them.

They are a seated crew NPC with four poses. At `breakers` the NPC is swapped for an enemy of the same look, as Kerrigan is.

### D5: The stitching screen runs without pausing

`src/game/woundStitch.ts` holds the rules and `src/ui/woundStitch.ts` the picture. The screen closes to black around one
lit wound.

- **Not paused:** Mina talks and her friend dies in real time behind the player. It locks the controls and reads mouse
  movement with the pointer still locked, as the bio-synthesizer does. Pause still opens the pause menu.
- **Steps:** wipe the blood away; pinch the bleed when it shows; five stitches, each in at one mark and out at the other,
  pulled as she breathes out; tie off. About a minute.
- **No failing:** a stitch pulled at the wrong time makes her flinch and has to be done again. There is no timer, no score
  and no death.
- **Picture:** painted layers on a 2D canvas (skin, wound, blood) with the thread, needle and wetness drawn over them.
  **Alternative:** a 3D close-up with hands. Rejected: it needs hands rigged to a needle, the most expensive part, and the
  black surround is what hides the friend.
- **Reduced gore** draws a clean, closed-looking cut with no blood.

It is built first, as `sandbox/wound-stitching.html`, and the rest waits for approval of its look.

- **Approval (task 1.4): not given yet.** On 2026-12-10 the user asked for the whole change to be applied while they were
  out, so the rest was built without waiting. The look and feel still need their answer. Screenshots and a clip are in
  `previews/ep03-wound-stitching/` (not tracked by git). The scene touches the level only through `src/app/woundScene.ts`,
  so its picture can be changed or replaced without touching the wing.
- **After the first playtest:** good, but not obvious enough. A calm panel saying what to do now is added (D16).
- **As built:** the layers are shaded per pixel from height fields in `src/ui/woundPicture.ts`, so nothing is fetched, no
  source needs a credit, and the cut closes under the thread as each stitch is pulled.

### D6: The friend dies by progress, not by the clock

His sounds follow the stitching steps, so a slow player and a fast one both hear them in order:

| Player is | Behind him |
| --- | --- |
| wiping | "I'm fine. See to her first." |
| pinching the bleed | a wet cough, "just tired" |
| stitches 1-3 | breathing that catches and rattles |
| stitch 4 | one long breath out, then nothing |
| stitch 5 and the knot | silence; the creak of a chair |

They come from behind and to the left, and each has a caption when subtitles are on, so a player who cannot hear them still
gets the warning. Mina is talking about Hale throughout and does not notice.

When the picture returns, his chair is empty and he is on his feet across the room. Skipping the stitching lands here too.

### D7: Okafor's pistol is his own

The level gets two more acts after `okafor`: `okafor_armed` (flag `signals_pistol`) and `okafor_disarmed` (flag
`signals_pistol_down`). An act may name a `loadout`. While such an act is in force the weapon runs on it, and the carried
loadout is set aside untouched. Saves record both, and the end-of-episode autosave writes the carried one. Otherwise the
player's Episode 2 ammunition would flood the wing, or Okafor's empty pistol would follow Jay into Episode 4.

- The pistol lies by the dead guard in the Exchange and can only be taken once line 07 has played.
- It holds one magazine and no reserve.
- **As built:** while an act's own loadout is in force, what dies drops no rounds (medkits still drop), or the first kill
  would have handed the pistol a reserve.
- **Nothing depends on a kill.** If it runs dry against the friend, the player is badly hurt (under 45 health), or 20 s
  pass, Giles comes in and finishes it. The
  breakers need throwing, not killing.
- At `powered` Okafor puts it down, so he meets Hale with empty hands whatever is left in it.

### D8: The breakers, in the dark (revised 2026-12-11)

The first playtest found the breakers flat: every room lit, any order, and a player who keeps moving never touched. They
now run as a blackout, decided with the user on 2026-12-11.

```
 EXCHANGE              HALL (empty)                     EXCHANGE (dark)                  then
 Giles: hall first --> throw it: every light dies  --> the risen stand in the dark;  --> the Exchange and office
 and he comes along    controls locked                  each one shrieks and comes       breakers, either order,
                       click, nothing; smack, rattle    once a light finds it            still dark
                       it flickers on, at the floor                                      power back: lights on
                       Okafor: "There it is."
                       the light comes up: empty hall
```

- **Order.** The hall breaker is always first. Its surge trips every light in the wing; the other two, in either order,
  bring the power back. The waiting room door shuts on Mina before it.
- **The flashlight scene.** A sequence, not skippable, about 8-10 s: controls locked, the beam dead, a smack and a
  rattle with a jolt of the view each, a stutter, then on and aimed at the floor; Okafor's "There it is."; the view comes
  up along the empty hall and control returns with the light on. The hands are not drawn: the light, the jolts and three
  new sounds (smack, rattle, buzzing bulb; ElevenLabs, `docs/audio-assets.md`) carry it. The flashlight gains a stutter
  that a sequence can call.
- **The dark.** The wing's lamps go to off through `lightState`, as the Conservatory's do, so the count of lights never
  changes. Emergency light, if any, is too weak to show a face.
- **Lit, then they come.** Most of the dead are already on their feet in the Exchange when the player comes back, and stand
  still. Each starts at the player once a light is on it: the player's beam, or Giles's weapon light (he has one, already
  allocated). It also starts if the player comes within about 3 m, or a few seconds after the player has entered. Each gives
  a shriek or growl as it starts. The rule turns round the operator's (D4): he changed only while unseen; now being seen is
  what moves them. A few stay down and get up behind the player at the later breakers, as before.
- **The rule (10.5, `signalsWing/darkRisen.ts`).** The operator and the Exchange's five dead stand up as the surge ends, while
  the lamps and the beam are out; the front office's three stay down (one gets up at the next breaker, two at the last).
  They stand still facing the hall, silent and no one's target (`Enemy.still`), until the scene is over, then each starts:
  lit, when the middle of a beam has rested on its chest (Okafor's: 17° each side and 14 m, a quarter of a second; Giles's,
  so that his wide light walking in does not start the room: 10° and 8 m, a second and a half; time in a beam adds up and
  drains at one second's worth a second, and nothing counts through a wall); near, within 3 m on his floor; kept waiting,
  the nearest one 5 s after the player first steps into the Exchange or the office, then one more each 3 s without a start;
  shot; or the power coming back. It turns on him with a shriek (its own voice, sliced short and pitched up) for half a
  second, then comes at 2.2 m/s until its first blow or a stagger: faster than a lurch, slower than his walk.
- **Giles stays with Okafor.** He walks to the hall with him, stands beside him in the dark and sweeps his light on the way
  back in. He no longer guards the waiting room door: Mina is behind it and is never a target. He still leaves the player
  most of the kills.
- Each breaker is still a hold of about 2 s that is kept when interrupted, and finishing still needs no kill or bullet.

The earlier version (any order, lights on, Giles guarding the door) replaced the idea of Okafor at a panel while Giles
shoots, because standing still with a pistol in hand is dull. That reason still holds.

### D9: Outside Hale's door

Two sequences, so that a skip still shows the door opening:

1. `hale_door_talk`, `skippable`: Giles kneels at the panel. The player walks the bridge freely. About 75-90 s.
2. `hale_door_open`, not skippable: the clunk, Giles's line, the door, checkpoint `cp_relay_door`.

The second starts on the first one's `sequence:ended`, however it ended, and after 150 s in any case, so the door cannot
stay shut. It also stops the duct sound, since a skip sends the overhead cue along with every other.

Order of the talk: Giles tells Okafor he did right by her; Okafor tells the welder's story to Giles's back; **the duct**;
Mina on Hale; Giles on Mara, said to the lock. The welder comes here and not earlier, because told before the stitching it
gives the friend away.

**Overhead.** One positional source moves along the bridge's crown from the airlock to the gallery over about 9 s, slow and
heavy, with dust falling under it. Everyone stops. "Hull's settling." A scorched vent cover hangs open by the gallery door
from the moment the bridge opens, so a player who skips can still find it.

Nothing the player needs is said only here. That Hale shut his staff out is in call 07 and in the stitching.

### D10: Mina

- **Speaker and name.** A new speaker `mina` ("Mina"), on the assistant's pinned voice, and her Episode 1 body. Episode 1
  and its "Crew" subtitle stay as they are. `elias` ("Elias") does the same for the analyst.
- **Her manner.** She hides behind office politeness and drops it by stages. No hints and no combat lines: those are
  Giles's. She says nothing from her friend's death until the bridge. About 15-20 lines.
- **Her habits.** At marks in the rooms she passes she shuts a drawer or squares a stack of papers.
- **To Hale.** When he begs for the booth to be opened: "I'm sorry, Director. All clearances are paused." It answers her
  Episode 1 line, "I'm sorry, all East Corridor clearances are paused during the routine audit."
- **In the ending** she takes a chair at the cameras beside Giles. Okafor hands her his notebook, and she writes names.

Hale's scene and the ending are being reworked by `ep03-relay-finale-polish`, which makes them follow the speech. Mina's
beats are added to that version and not to the present one.

### D11: The lift

In `E03_front_office`, a narrow door with a brass plate: `DIRECTOR · ONE PERSON`. Using it says there is no power, before
and after the breakers, since it runs on its own battery. Nobody mentions it. Episode 5 builds its own copy of the room
(spec `content-layout`).

### D12: Checkpoints, jumps and restore

| Checkpoint | When | Jump |
| --- | --- | --- |
| `cp_signals_entry` | entering the hall | `signals` |
| `cp_signals_patient` | at Mina, before the stitching | `signals_patient` |
| `cp_signals_friend` | the stitching is done | `signals_friend` |
| `cp_signals_breakers` | the friend is dead | `signals_breakers` |
| `cp_signals_powered` | the bridge is open | `skybridge` (as now) |
| `cp_relay_door` | Hale's door is open | `relay_door` |

They go between `cp_skybridge_airlock` and `cp_relay_gallery` in story order, with `cp_skybridge_entry` after
`cp_signals_powered`. `CLEARED_CHECKPOINTS` becomes a comparison of story order, so a new checkpoint can never again put
the Stalker back in the dome. A restart gives back the ammunition held at its checkpoint.

### D13: Objectives (revised 2026-12-11)

The first version asked to "restore power" at a board where the player patches calls, had no objective while Elias was on
his feet, and listed two breakers the story needs as optional. The rule now: what the story needs is required, and only
what the player may leave undone is optional.

| Objective | Kind | Starts | Ends |
| --- | --- | --- | --- |
| Find another way onto the Skybridge (2026-12-12) | required | the dome cleared (`cp_conservatory_clear`, also on a jump or restore there) | the wing entered (`signals:entered`); marks the side door `D_B01E_E01`, since the bridge door stays locked |
| Signals Exchange: Patch through the held calls | required | `calls` | lines 01-06 patched |
| Signals Exchange: Patch through line 07 | required | lines 01-06 patched | `knocking` |
| Take the dead guard's pistol | optional | 07 played | taken, or dropped at the stitching |
| Find who is knocking | required | `knocking` | `patient` |
| Waiting Room: Treat Mina | required | `patient` | `friend` |
| Stop Elias | required | `friend` | `aftermath` |
| Reset the breaker in the hall | required | `breakers` | the hall breaker thrown |
| Reset the breaker in the Exchange | required | the hall breaker thrown | it is thrown |
| Reset the breaker in Hale's front office | required | the hall breaker thrown | it is thrown |
| Cross to the Surface Relay | required | `powered` | the gallery entered |

Each has its own marker, which the setting added by `ep03-conservatory-blackout` can turn off. The list has no counter
("1 of 3"), so the breakers are three lines rather than one with a count. The board may need a `signals:patched` event
carrying the number patched so far, if `steps.ts` does not send one.

### D14: The dome's rock shelf leaves the wing alone

The playtest saw the "ocean floor" come through a floor. It is not the station's sea floor (36 m down) but the rock shelf
round the Conservatory dome (`buildShelf` in `src/world/kit/conservatory.ts`), a disc 71 m across the dome's centre. Its
`keep` leaves out the dome and the stairwell tower only, since it was written before the wing. Measured from the
shelf's height function on 2026-12-11, its highest point under each room against that room's floor:

| Room | Shelf |
| --- | --- |
| `E01_signals_hall` | 2.46 m below |
| `E02_signals_exchange` | 0.98 m below |
| `E03_front_office` | **0.15 m above**, by the north wall near the breaker |
| `E04_waiting_room` | 2.67 m below |

Its boulders (radius 35-53 m, up to 1.4 scale) ignore the wing as well. It shows only now and then because the shelf is
drawn only while the dome's rooms are in view.

- The shelf and its boulders leave out every cell of every room in the level, with a margin, instead of a hand-drawn
  rectangle. The kit gets the level's cells passed in, or a test-only check compares them.
- A test checks that the shelf's surface and every boulder stay below every room floor they pass under. That is a rule an
  edit could break (the next room built near the dome) and a playtest finds late.

### D15: The rooms are rethought, and the dead bleed

All four rooms are planned again, each for what it is, before anything is placed:

- **Hall.** An enamel Exchange arrow and exposed conduit lead past the hall breaker. Leave the floor clear for the
  flashlight scene (D8).
- **Signals Exchange.** The seven brass sockets face the night operator across an open aisle. Two tape banks, a
  monitor showing the submerged relay, trunking and green-blue ceiling lights frame the board. The desk lamp picks out
  a cream CRT, phone and abandoned headset beside the turning chair. Keep the operator's silhouette clear from every
  channel. The roster gives the operator's name.
- **Hale's front office.** The same equipment now has walnut drawers and a brass reception plate. A director's sign
  over the credenza, the shut lift (D11) and the breaker identify the three sides of Mina's desk.
- **Waiting room.** Mina sits below sunlit travel prints and Elias against amber light through a Venetian blind.
  Cool overhead light falls on cream panels, petrol-blue seats and curled appointment forms. Keep the treatment mark,
  Elias's route and the table with the sign-in sheet clear.

Use the room studies `exchange.png` and `waiting.png` in `public/assets/episodes/ep03/concept-art/` to check the view
from the aisle and the treatment mark. The desk lamps and blind use existing named light slots. The surface glows and
light stripes follow `signals:dark` on the surge and on silent restore. No separate room lights are added.

Props already in the kit are used first (`station_radio`, `radio`, `hardware_rack`, `cable_bundle`, `cable_drum`,
`wall_screen`, `status_board`, `security_monitor`, `whiteboard`, `document`, `mug`, `coat_rack`, `cardigan`,
`coffee_machine` and more). What the kit cannot give goes to the user as a list with checked Sketchfab or Poly Haven links
for them to download, following `docs/imported-props.md`: no restore50 scans, rigged characters only.

**Blood.** About 500 stamps across the wing's 20 cells, against Episode 2's `R16b` at 3,071 in 30 cells, which the user's
GPU struggles with. Most go round the bodies, with drag trails between them and spray on the walls behind the guard and by
Mina's chair. They use `blood_decal` clusters (`count`), as Episode 2 does. Blood decals do not follow reduced gore today
(nothing in the kit reads it); they must before hundreds are added. Checked with `?memprobe` on High against the numbers in `playtest-notes.md`.

**The plan, approved (2026-12-11).** The user approved `room-plan.md` and downloaded all nine models it lists. Their
answers to its questions:

- The operator's and the relief's names: whoever the game named earlier keeps that name; otherwise a name that suits the
  body model's gender and look.
- Coats: the builder's choice. Bare coat stands are fine.
- The duty roster, Hale's diary and a sign-in sheet are readable (`documents.json`) only where that adds to the story;
  otherwise they stay as wall dressing.
- The reel-to-reel recorders stay.
- A shut office door to Hale's own room, or the lift alone: whichever looks better.

### D16: The stitching says what to do now

The playtest found the scene good but not obvious. One calm panel low on the screen, and nothing else added:

- the step and its count ("Stitch 2 of 5") and one plain sentence of what to do;
- while a stitch waits to be pulled, a breathing bar that goes green with "Pull now" as she breathes out and grey with
  "Wait" as she breathes in;
- at the start, how the hand moves ("Move the mouse to the circle"), worded for the input in use;
- bigger, brighter marks on the wound, and a short glow and sound on each success; after a flinch, why it happened.

The rules in `src/game/woundStitch.ts` do not change. Checked in `sandbox/wound-stitching.html`, with reduced gore on and
off, and ideally by someone who has not seen it.

### D17: The pistol and more ammunition wait

The user wants Okafor to have much more ammunition, and the pistol either lost before Hale or kept for Episode 5. Both wait
until Hale's room is overhauled. The working choice is that Okafor gives the pistol to Mina at the end of the talk at the
door, so he meets Hale with empty hands. In Episode 5 she takes it down in the lift, and in Episode 4 her death at `R16a`
over Jay's radio can have shots in it. Episode 5's opening would give Okafor the pistol as its own loadout, so no save needs
to carry it between episodes. More ammunition should come with more risen at the breakers (D8), or the fight gets easier
still. Until then D7 stands.

## Risks / Trade-offs

- [The stitching looks cheap or silly] -> it is the first task, in a sandbox, with a stop for approval before anything else.
- [Players do not notice the operator] -> a change is spent only after they have been seen, the desk is on the way in and
  out, and the last change, his head lifted to the room, is in view from the door.
- [The friend is guessed at once] -> he is funny and well in call 07's background and at the start of the scene; the welder
  is not mentioned until afterwards.
- [Three quiet stretches: board, stitching, bridge] -> each carries its own threat (D4, D6, D9) and the last two can be
  skipped.
- [Hale's scene changes under this one] -> Mina's beats there are their own task group, started once the polish is archived.
- [Memory: new bodies beside the dome] -> measured with `?memprobe`; the staff share the bodies already used for crew.
- [Too much for one change] -> the groups stand alone: without the bridge talk or Mina's relay beats, the wing still plays.
- [The dark Exchange is unplayable or unfair] -> the risen also start by distance and time, so none stands forever, and a
  checkpoint before the hall breaker restarts the scene; checked on Story and Survival, and on Low.
- [Hundreds of decals cost the GPU] -> a quarter of `R16b`'s density, measured with `?memprobe`, and cut back if the frame
  time moves.

## Migration Plan

Surface Relay ships as a playable episode. Preserve the original checkpoint ids. Restoring
`cp_skybridge_entry` or a later checkpoint starts with the Signals wing powered and the route through it complete.
The gallery checkpoint replays Mina's reply. Restoring after the flood skips the confrontation and still includes the
notebook exchange after launch. Acts without a `loadout` retain the original equipment behaviour.
