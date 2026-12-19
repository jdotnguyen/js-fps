# Episode 03 playtest notes

Used private Episode 03 builds, a single headless Chromium tab and scratch saves. The browser runs used debug waypoints for the climb and long traversals, keyboard movement on the stairs and north path, and scripted event inputs for the pressure switch, board, treatment, transfer and console. The title reload used Continue. These runs verify scene transitions and state. A real-time input and headphone mix review is still useful.

## Stairwell

- Giles ran ahead through the repeated turns while Tomas could stop. With both actors on the landing, the trace recorded aim, cover, release and collapse in order. At the shot the Stalker was running up 8B. The engineer’s magazine dropped from seven to six. The rail catch and torch check followed. A separate test covers the opposite arrival order and an obstructed firing line.
- Walked down the intact flight, off the collapsing flight with physics on, and off the restored edge with physics off. Each fall raised one local failure. Each retry put the player back at Deck 9 with the spans gone. The Stalker stayed dead on 4B. The gap stayed open without a cable or invisible barrier. The later scenes have no second creature model.

## Conservatory and Signals

- Checked the bright garden on Low and High, the empty potting shed, the seated bench exchange and the north ramp from both ends. Crossing the clearing early released Giles to follow Tomas toward the airlock. Walked the north path with markers disabled. The north door saved once. Continue returned to the airlock facing west. Both `rootworks_filter` and `conservatory_clear` landed at that same checkpoint.
- The phone rang once, followed by music, impact and silence. Checked a muted sprint with reduced effects. The first build merged the handset into the wall. After separating its dynamic root, the same view showed the receiver hanging below the case and the duct buckled. A kit regression test exercises the same separation as the level loader.
- Let Hydroponics play through and checked the warning in the subtitles. Drove the remaining calls and treatment through the event bus and saw the transfer and bridge checkpoints advance.

## Bridge and booth

- The continuous run reached the airlock, hall, waiting room, transfer, powered office, bridge, relay door, gallery and post-flood checkpoint in order. A separate run used the title menu to reload the airlock. In the accelerated run, advancing treatment by events left the treatment overlay up until skip. I checked the bridge independently from its own jump.
- On the unskipped Skybridge run the moving source travelled from z −78.55 past the player to z −95.90 and the lock opened. Skipping also reached `cp_relay_door`. Rechecked the grille flex and the remaining bend after fixing the hinge to preserve its wall orientation. `signals` restored a quiet dangling handset. `relay_door`, `relay_climax` and `relay_post_flood` resumed at the expected stages without a ring.
- The event trace showed the grille opening, successive damage to the two exterior panes, completion of Hale’s plea and Mina’s answer, then the ocean window failing. The gallery stayed dry. The interlock released, the buoy launched and the ending reached `relay:finished` after Mina’s names and notebook beat.

## Verification

- All 374 focused checks, TypeScript, strict OpenSpec validation and the gameplay audio audit passed. A separate global voice catalog test failed. It reports three unassigned recordings outside Episode 03, `ud_hunt_breaker`, `wing_petrakis_cut` and `wing_pruitt_scream`. The catalog check also fails on its own without episode scoping. Left those recordings intact.
