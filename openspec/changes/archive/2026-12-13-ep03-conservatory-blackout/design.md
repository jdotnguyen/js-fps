# Design

## Context

See proposal.md for why. The facts below were measured in a private build of `8e7cbe8` on 2026-12-09.

- **The Stalker.** `conservatoryEncounter.ts` moves its root by hand and holds the pose `standing_prowl`. Its feet stayed
  0.24-0.27 m apart over 186 m, and its planted foot skidded for 98% of the distance. It never uses `stalker.gait`
  (`HybridGait`), which every loaded Stalker carries and which `freightHunter.ts` and `stairwellChase.ts` drive.
- **Giles.** His legs do step, but `applyCrouchWalk` layers the walk over the kneeling pose `crouchWork`. His planted foot
  skidded for 48% of the distance.
- **Routes.** The patrol is 12 anchors around the whole dome, on and off the walkway, with no stops. Giles re-plans every
  1.5 s to stay 8-14 m from it. He was given 4 destinations in the first 5 s.
- **The jump.** After `?jump=conservatory_stealth` Giles stood in `idle_pistol` for 85 s. Through `conservatory_lift` he
  enters shadow mode correctly.
- **Doors.** The surround is the default `paintDark`, a chipped paint, stretched over a 4 m frame
  (`frameSurround` in `src/world/kit/doors.ts`). Both dome doors have it.
- **Light.** The dome's brightness comes mostly from its ambient preset (`conservatory`: intensity 3.4, key 2.6,
  exposure 2.6), not its 9 pooled lights. Switching the lamps off alone would not darken it.
- **Guidance.** Markers, edge arrows, glows and hint tiers exist and work from `objectives.json`. Episode 3 has one
  objective, the stairwell climb. No setting turns markers off.

Constraints: the count of real lights never changes in play (spec `render-lighting`), Low has 12 fill lights, and calls
and voices the player character is not on sound from the device or the speaker in the room.

## Goals / Non-Goals

**Goals:**
- A player who only follows the marker finishes the section without reading or remembering anything.
- The Stalker is readable: the player can see it, predict its loop and tell what it is about to do.
- Reuse what exists: `HybridGait`, the objectives and hints, named lights, the fire, the checkpoint wiring.

**Non-Goals:**
- Changing the breather, the lift climb or the walk-past, beyond moving the walk-past's Stalker onto its gait.
- A general stealth or cover AI.
- The relay scene's Stalker, which also holds `standing_prowl`. It belongs to `ep03-relay-finale-polish`.
- Optional bait speakers. The nature speakers stay dead after the first bang.

## Decisions

### D1: Four steps inside `stealth`, in one pure module

`conservatory/steps.ts` holds the order and the rules. The encounter asks it what is allowed, and it has no Three.js in it,
so the rules are unit tested.

```
 walk-past ends
      |
      v
  [lights] --cut grow lights--> [tank] --open valve--> [breaker] --throw--> tank_blast --> cleared
      |                            |                       |
  full light                  dark, 2 spots          dark, Stalker held at the tank
```

- `ConservatoryState` keeps its values. The encounter sends `conservatory:step { step, silent }` on entry and on restore,
  and the objectives start and finish on it.
- **Why the power matters:** the tank's heater and the grow lights share a supply, and the valve is locked while that
  supply is live. Cutting the grow lights frees the valve. Throwing the breaker sends the supply back through the heater
  into pure oxygen. The blast takes the supply with it and drops the north door's lock. Giles says this in two
  short lines, and nobody has to understand it to finish.
- **Alternative: several hits from several objects until it dies.** Rejected as a requirement: the player would have to
  learn how much damage is enough. The other objects stay as optional help (D7).

### D2: Light

- **Ambient.** `SetPieceLevel` gains `setAmbient(roomId, preset | null)`, eased like any other change of preset. A new
  preset `conservatory_dark` is cool and dim, with its own low `exposure` so eye adaptation does not lift the dark back
  up. It sets `ownCircuit`, like the lit one, because Episode 3 runs on backup power.
- **Lamps.** `cons_sun` and `cons_ring_1`-`8` go off one after another over about 2 s and stay off, after the blast too
  (D17). With the `reducedFlashing` setting they ease.
- **Spotlights.** Two named lights, `cons_spot_north` and `cons_spot_south`, above the doors. They aim down the centre
  path toward each other, flicker on about 1 s after the dark, and stay steady. They are the two shadow lights while the
  sun is off.
- **Budget.** The dome goes from 9 pooled lights to 12 with the tank's fire (D17), and the last three are lit only while the
  other nine are off.
- **Outside.** The ocean zones and floodlights are not room lights, so they stay as they are. They give the rim of the
  dome its silhouette light.
- **Seeing the Stalker.** It carries one dim light, as in the stairwell (`STALKER_GLOW`), built with the level and parked
  when unused, so the light count is constant. The target is that it can be picked out at 25 m on every quality tier with
  the flashlight off.
- **Alternative: the `black` room tint.** Rejected: it takes the ambient to zero, and the player would lose the trees.

### D3: Layout

```
                    NORTH DOOR
                      [spot]
                        |
     TANK   o           |                      o  CONSOLE
   (-14.6, -43.8)       |                    (22.6, -43.8)
                        |    o valve            o elec. box
          o BREAKER     |   (9.6, -43)        (25.2, -46.4)
        (behind cover)  |
                        |
                      [spot]
                    SOUTH DOOR
```

- The console, tank, irrigation valve and electrical box stay where they are.
- **The breaker is new.** It stands on its own raised pad joined to a path, 10-16 m from the tank, with a clear view of the
  tank above waist height and solid cover below it. The exact spot is chosen in the browser. The forest keeps off it by
  the rule that already protects paths and pads.
- **Finding things in the dark.** The current step's machine is the only one with a lit screen or lamp. The tank carries a
  red warning lamp and a HIGH PRESSURE sign from the start, and is the only red light in the dark dome.
- The console loses its mist and pressurization controls. It has one button.

### D4: The Stalker runs on `HybridGait`

The encounter stops moving the root and stops setting poses. It picks a behaviour, the gait moves the creature, and the
encounter reads its position back.

| Behaviour | Gait mode | When |
| --- | --- | --- |
| Patrol | `prowl(path)` at about 1.1 m/s | walking its loop |
| Listen | `standing`, breathing and turning its head | 3-5 s at each stop |
| Warn | `snap(point)`, then `coil(point)`, with a growl | a noise while it has a warning to give, or a short turn when it has none (D6) |
| Look | `prowl` to short of the noise, then `search` clear of it | the warning ends with nothing more heard |
| Charge | `charge(path, speed)` with `followFloor` | a second noise during or just after the warning, or the end of the short turn |
| Search | `search(center, radius, time)` | after a charge that found nobody |
| Second look | `prowl` to short of a place it heard the player, then `standing` | the end of a listening stop, once per place (D6) |
| Investigate | `snap` with a growl, `prowl` to short of the console, then `search` clear of it | the grow lights are cut (D6) |
| Lured | `charge` to the tank, or `prowl` back to it after a charge | the valve is open |
| Attack the tank | `flail` and `sweep` at the tank | until the breaker is thrown |
| Alert at the tank | `snap` with a growl, then `flail` again | a noise it hears at the tank (D6) |
| Shocked | a stagger, then a slower `prowl` | the electrical box (D7) |

- Paths still come from `planStalkerRoute`, round the trees. `gait.update` runs before `rig.update`, and `postUpdate`
  after, as `Stalker.update` does.
- The walk-past uses the same gait for its walk, pause and turn. Its timing and its beats to the sequence do not change.
- Footfalls and voice come from the gait's callbacks through `stalkerAudio.ts`, so the player hears where it is.

### D5: Set loops and listening stops

- **One loop per step.** Each is authored anchors on the paved paths and forest gaps, closed, with at least two listening
  stops. The `lights` loop covers the west and centre. The `tank` loop covers the centre and east. Each crosses the lit
  centre path at least once a lap.
- **Gaps.** No point of the route a step's loop walks comes within 7 m of the machine that step needs (`LOOP_GAP`). The
  first loops kept 10 m, and a player who walked straight at the marker finished in under a minute without meeting the
  Stalker (`playtest-notes.md`, 8.1).
- **Pressure stops.** The `lights` and `tank` loops each pass once within 10 m of their machine (`CAMP_RADIUS`), along the
  path the player takes to it, with a stop there that listens for 2 s at most (`CAMP_LISTEN`). The way there is contested,
  and the Stalker never camps on it. The gap, the pass, the short listen and the centre crossing are unit-tested on the
  level data.
- In the `breaker` step it is at the tank. Its loop there is the tank's ring without the pressure stop, kept clear of the
  breaker.
- The walkway anchors are dropped, so the Stalker stays on the forest floor unless a noise draws it up.
- After a distraction it walks to the nearest point of its loop and carries on.
- **Alternative: a patrol that follows the player around.** Rejected: it is what makes a stealth section feel unfair. Its
  memory (D6) holds only places it heard the player, so a silent player is never tracked.

### D6: Noise, warning and death

- Hearing keeps the radius by surface and gait (`conservatory/hearing.ts`), without the mist cases.
- A new difficulty value `stalkerHearing` scales the radius: 0.6 on Story, 1 on Standard, 1.15 on Survival.
- **Soil is quiet, never silent.** Every gait on soil has a radius above zero on every difficulty. A crouch there carries
  1.6 m on Standard, a little past its reach, and the test bounds it at 2 m. Only the ordering and these bounds are rules.
  The radii themselves are tuned in the browser.
- **Warning.** The first noise heard starts about 2.5 s of warning. Noises in its first second are the same stumble. If
  the player stays quiet, it walks to 2.8 m short of the noise, searches there for a few seconds with every search leg
  kept at least 1.75 m from the spot, and returns to its loop. A player who froze where they were heard is passed over. A
  later noise in the warning, or one while it looks or searches, makes it charge the place the noise came from.
- **Repeated mistakes.** The same `stalkerHearing` value picks how forgiving it is (`leniency`). Story gives two warnings
  and holds each against the player for 30 s. Standard gives one for 50 s, and Survival one for 75 s. A noise heard with
  no warning left gets a 0.8 s turn toward the sound, shorter than the stumble's second, and then a charge. A charge
  follows fresh noises for 6 s, then runs on to the last of them and searches, so a player who keeps moving can break
  away.
- **Memory.** It keeps up to four places where it heard the player, each for 60 s. A noise within 6 m of one draws it to
  1.8 m short before it searches, which is still more than its 1.45 m reach. At the end of a listening stop it goes back
  once for a second look at the latest place heard at least 18 s earlier and within 22 m, stops 1.8 m short and listens
  for 3 s. Hearing the player at that place again makes it due for another look. A restart clears all of it, warnings
  included.
- **The blackout.** The lamps dying are a noise of machinery. Heard while it patrols, listens, searches or takes a second
  look, the cut turns it to the console with a growl held at least 1.5 s. It reaches 5 m from the console no sooner than
  6 s after the cut, searches there with every leg 3.2 m clear of the console, and goes back to its loop. A player at the
  console has time to leave and is passed over if they stay.
- **Contact** kills, as now. It does not catch the player while it is warning or turning, so standing still after a first
  noise always works.
- **While lured** it ignores the player, and is dangerous only on the tank's own pad.
- **At the tank** it hears at 0.6 of its radius. A noise lifts its head with a growl for 3 s, and it is still at the tank
  for the breaker. A further noise more than a second into that breaks it off into a charge, lethal anywhere. After its
  search it walks back to the tank at 2.6 m/s, deaf until it is there. The tank's pull holds it for the whole step, so
  however it is drawn off, it ends at the tank and the breaker can still be thrown.
- **A fair head start.** The hiss builds for 3 s, and the Stalker arrives no sooner than 8 s after the valve opens. If its
  path is shorter than that, it roars and turns first.

### D7: The optional machines

Both are optional objectives in the optional colour. They start with the `tank` step, and each works once per life.

- **Electrical box:** one press arms it, and it sparks and buzzes loudly for 3 s. The Stalker comes to it and is shocked.
  For the rest of the section it walks and charges at 70% speed with a limp.
- **Irrigation valve:** one press bursts it. The Stalker is drawn there and searches it for 20 s. For that time the noise
  also halves the radius at which it hears the player. Water soaks the bed without filling the air.
- Finishing the section completes or drops them quietly.

### D8: The kill

The player throws the breaker whenever they are ready: the Stalker keeps attacking the tank until then, and goes back to it
after any charge that a noise draws it into (D6). If the breaker is thrown before it reaches the tank, or while it is off
the tank on such a charge, the breaker trips and resets, and Giles says to wait. So the blast can never be wasted.

Order at the throw: the breaker clunks, arcs run along the pipe to the tank (about 0.8 s), the blast, and the Stalker
runs burning for the centre path and goes down beside it (D16). The dome stays dark (D17). `fire:ignite`, the scorch, the unlocked
door and `cp_conservatory_clear` stay as they are.

### D9: Giles

- **Walk.** A crouched walk from motion capture replaces the kneel while he moves. `77_29` (creeping walk, hips lowered,
  0.7 m/s) is the first choice in `docs/mocap-sources.md`. It is baked as a loop with its stride, so ground speed drives
  its phase. He moves at up to 1.2 m/s, down from 1.8. `crouchWork` stays for when he is still.
- **Places.** One authored hiding place per step, at cover near the player's next machine, plus one fallback each. He moves
  when the step changes, or when the Stalker comes within 6 m. The continuous 8-14 m planner goes.
- In the `breaker` step his place is beside the breaker, and he waves the player in.
- **The jump.** Find why a restore to `stealth` leaves him out of shadow mode, and fix that cause. The likely one is that
  the restore fires before he is ready.

### D10: Objectives, hints and lines

- Four required objectives in Episode 3's `objectives.json`, started and finished by `conservatory:step`: "Cut the grow
  lights", "Reach the oxygen tank" (finished on arrival), "Open the tank valve", "Throw the breaker". Two optional ones for
  D7. Each has a target and a highlight, so it gets a marker, an edge arrow and a glow.
- "Reach the oxygen tank" and "Open the tank valve" share the `tank` step. Arrival is its own event.
- Each required objective has two hint lines from Giles through the existing hint system. Its delays are already shorter
  on Story.
- Giles points the tank out during the walk in: one new line in the sanctuary sequence.
- Rewritten: `cons_giles_02`, `cons_giles_03`, `cons_okafor_02`, `cons_giles_whisper_mist`. All speech is recorded by
  `docs/voice-casting-standard.md`, and Giles's whispers play from where he is.

### D11: The marker setting

`objectiveMarkers: boolean`, default `true`, in the settings menu beside the HUD options. Off hides the in-world markers and
their edge arrows. The objective list, the compass and the glow on the object stay, so the player is never left with
nothing. It applies at once.

### D12: Music

Two recorded loops of the same length and tempo, made with the method used for the stairwell music: `conservatoryDread`
(low drones, sparse metal, no melody) and `conservatoryHunt` (pulse and strings). Both start together at the `lights` step
and the hunt loop sits silent. It fades in while the Stalker warns or charges and while it attacks the tank. The breaker
cuts both, so the blast lands in silence, then a short low tail plays. Both stop on death, reset and `cleared`.

- **Alternative: a generated score** (spec `adaptive-music`). More flexible, but the calm music before it and the stairwell
  music are recorded loops, and two layers need no more than this.

### D13: Doors

A room palette for the dome with clean `doorSurround`, `doorPanel` and `metal` keys, as the research wing does. `split` on
both doors keeps the far side in its own room's look.

### D14: Checkpoints and jumps

- New checkpoints: `cp_conservatory_stealth` (the walk-past is over), `cp_conservatory_dark` (the lights are cut, at the
  console) and `cp_conservatory_tank` (the player has reached the tank, valve shut). Dying in the `breaker` step restarts
  at the tank.
- They join `STAIRWELL_LEVEL_CHECKPOINTS` in story order, and the restore payload gains `step`.
- New jumps `conservatory_dark` and `conservatory_tank`. `conservatory_stealth` starts at the `lights` step.
- The first patrol after the bench heads to the east crossing from the end of the walk-past. A restart starts at the
  current route's crossing if it is at least 12 m away. Otherwise it uses the farthest safe listening stop. Starting
  every patrol at the farthest stop let someone walk both paths in the open without ever hearing a warning.
- A regular footfall on the wet stone carries 6.5 m on Standard. The blackout draws a quicker approach to the console
  than a footstep does, retaining the six-second minimum and the stand-off at the console.
- The optional machines reset with the checkpoint.

### D15: Shadows and depth (after the first playtest)

The dome read flat. Its sun did cast, but three things hid that:

- **Bias.** A shadow bias is a fixed step of map depth. With the pool's 0.1 m near plane and a lamp 25 m up, it spanned
  about 4.5 m, so no bench, plant or person shadowed the floor. A light slot can now carry its own `optics` (`near`,
  `decay`, `penumbra`); slots without it are unchanged.
- **Fill.** The ambient, the shadowless key light and the ring lamps gave most of the light. They are cut to a third or
  less, and the sun carries the room. Its light falls off with plain distance, as from a reflector.
- **Direction.** The sun hung over the middle, so shadows lay under their own crowns. It now hangs 15 m off centre:
  trunks have a lit and a dark side, and shadows cross the paths. This replaces `ep03-conservatory-overhaul` D3's
  centred lamp. It is still one shadowed light, so the light budget does not change.

Every plant drawn casts. Where no shadow light reaches, and on Low, which has none, the shade is baked: each scatter layer
lays one soft sheet over the ground, painted from its own plants, and plants darken toward their roots.

In the dark, the two emergency spots use the same optics and reach across the clearing.

### D16: The body stays

The burned Stalker lies charred where it fell, half on the centre path, so the way out leads past it. It goes only once
the player is 35 m from the dome's middle, where the airlock's doorway hides the spot. It has to go: it drags through the
Signals wing's ducts and comes back at Hale's booth. `cp_conservatory_clear` restores it lying there; later checkpoints
have no body.

Before it goes down, the gait lets go of its feet and stride (`StalkerMover.letGo`). Left planted, they bent the lying pose
and the body hovered.

How it lies is D18. It first used `haul_reach_up`, the lift-shaft climb's reach, which raises only the left arm and kept
the standing crouch's bent knees, so the body landed lopsided with its feet in the air. A hand-made `dead_prone` pose
tipped forward came next, but it fell stiff and hovered over the floor.

### D17: The power stays off

The grow lights used to come back with the blast. They stay off instead, so the burning Stalker is the brightest thing in
the dome, its body lies in the north spot's beam, and the dome stays uneasy until the player has left. The emergency spots
stay on and lead to the door. No line had said the lights come back.

The flames gave no light of their own, so the dome has a twelfth light over the tank (`cons_tank_glow`, pattern `fire`),
out until the blast. It looks down and across the forest, so trunks throw long shadows away from it. It ranks above the
spots for a shadow light: on Medium, which has two, the farther spot goes without. It bursts at full strength and sinks to
0.6; with `reducedFlashing` it eases up. Only its strength flickers, never its place, so its shadow map is drawn once and not
every frame. The light the Stalker carries burns brighter and reaches 18 m.

Twelve is also Low's whole fill pool, so the dome has no room for a thirteenth light.

### D18: It falls as a ragdoll

Out of its run the Stalker goes down as a Rapier ragdoll (`CreatureRagdoll`, `STALKER_RAGDOLL`, `stalkerFall`): fourteen
bodies over its rig, fitted to its hunched mesh, with ball joints limited about its own axes and the rig's own elbow and
knee hinges, folding less far than the rig lets them. It keeps the run's speed, pitched forward. A fall left to itself
ended on its side or back as often as on its face, so two helpers shape it: its shoulders hold the arms raised past the
head until it has landed (2.5 s), so it lies reaching for the way it ran, and its hips are turned face down along the run
for the first 0.8 s. Then it is limp. Tuned headless on the stairwell's own forest floor over runs of 4-15 m: face down,
both hands level with its head or ahead of it, only claw tips and toes dipping a few centimetres into the floor. Its light
follows its hips and the flames its bones. Once it lies still (every body asleep, or 5 s) its bodies go and the pose
stays.

It uses the `ragdoll` switch, now on by default (`PHYSICS_REVISION` 2: revision 1 saves take the new default for it
alone). With the switch off, before the engine has loaded, and when `cp_conservatory_clear` restores the body, it lies
in the pose a ragdoll fall came to rest in, recorded headless (`dead_sprawl`, written by `stalkerRagdoll.test.ts` with
`STALKER_RAGDOLL_RECORD=1`), its root turned and moved as that fall left it. That fall runs on a flat floor, which matches
the stones where it lies. Without the ragdoll the recorded rest eases in over the fall's 1.3 s.

## Risks / Trade-offs

- [The dark is too dark on some screens, or eye adaptation lifts it to grey] → tune `conservatory_dark` and its exposure
  against measured shots on High, Medium and Low, and keep the 25 m visibility target as the test.
- [The Stalker's gait is tuned for flat floors; the dome has ramps, steps and pads] → use `followFloor`, which the
  stairwell already relies on, and keep the loops on the forest floor.
- [The capture does not fit Giles's crouch, or its feet slide at 1.2 m/s] → slow him to the capture's pace, since he now has
  far less ground to cover. `77_31` is the second choice.
- [The markers remove the tension] → the fear comes from the dark, the sound and the crossing. Markers can be turned off.
- [Two sessions edit the same files: `docs/episode-roadmap.md` and the main `conservatory` spec] → stage only this change's
  hunks, and archive after `ep03-conservatory-overhaul`.
- [New dialogue and music cost generation credits] → write and check every line and prompt first, and generate once.

## Migration Plan

Episode 3 is still `comingSoon`, so no player save stands at these checkpoints. The old ids are all kept. Rolling back is
reverting the commits.


## Migration notes

The current specification already omits these retired requirements.

### Climate Console 15-second white-noise mist masking and blind-Stalker stealth
**Reason**: The mist blinded the player, and its timed cover and the pressurization step made the section hard to follow.
**Migration**: The console now cuts the grow lights. The blind Stalker's hearing, its warning and its one-hit kill are in "The Stalker warns before it charges". Optional noise cover comes from the irrigation valve.

### The mist blinds the player while it masks sound
**Reason**: Playtest feedback: the whiteout is too blinding.
**Migration**: None. The sprinklers and their mist are gone from the dome.
