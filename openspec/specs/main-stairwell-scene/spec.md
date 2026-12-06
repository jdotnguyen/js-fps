# main-stairwell-scene Specification

## Purpose

Defines Episode 3's opening 3D cutscene (`main_stairwell`): August Giles and Dr. Tomas Okafor on the Main Stairwell
lower landing during the tail end of Episode 2's `R16a` radio call, bridging the parallel timeline into their climb
toward the Surface Relay as the Vault A Stalker reaches their sealed stairwell door.

## Requirements

### Requirement: It is Episode 3's opening cinematic
Episode 3's manifest SHALL name Main Stairwell (`main_stairwell`) as its opening cinematic (`opening-cinematic`). It
SHALL play after Episode 3's cold open on New Game and last about 50–55 s from its first picture to the cut to black.

#### Scenario: Episode 3 new game
- **WHEN** a new game of Episode 3 starts from the episode list and its cold open ends
- **THEN** Main Stairwell plays, then the game fades into play

### Requirement: Setting and staging on the stairwell landing
Every main-camera shot SHALL stay on the Deck 1 lobby (`12 m x 12 m`) of the canonical 8-deck open-grate switchback
tower (`src/world/stairwellTower.ts`). The lobby SHALL show always-closed `LIFT 01` doors beneath
`MAIN STAIRWELL · DECK 1`, rising open-grate stairs beside a 32 m shaft, angled down-and-across dynamic lights, a
sealed pressure door with red beacon, and a wall surveillance terminal, with Giles and Okafor in their cast bodies.

#### Scenario: Opening frame establishes the landing
- **WHEN** the cinematic fades in from black
- **THEN** Giles and Okafor are in the Deck 1 lobby with the always-closed `LIFT 01` doors, the 8-deck open metal-grate switchback stairs, the sealed pressure door, and the wall surveillance terminal readable in the environment

### Requirement: Context overlap with Episode 2's platform call
The scene SHALL open by overlapping the last three lines of Episode 2's `R16a` call, reusing their existing plain VO
recordings: Jay (`wing_train_jay_02`), Okafor (`wing_train_okafor_02`), and Heins (`wing_heins_train_03`). Jay and Heins
SHALL play through a handheld-radio filter with Heins degrading into static, while Okafor speaks live on stage with jaw
animation before switching off and pocketing the radio.

#### Scenario: Parallel timeline handoff
- **WHEN** the opening overlap plays
- **THEN** Jay and Heins sound filtered through Okafor's handheld radio, Okafor speaks live on stage with jaw movement, and the radio drops to static after Heins's line

### Requirement: Giles leads the climb and they misread the rumble
Once the radio drops, Giles SHALL lay out the six-deck climb past the dead lift up through the upper dome to the surface
relay, and Okafor SHALL resolve to climb rather than wait on TAG. A low rumble and subtle shake SHALL then roll through
the stairwell, which Giles dismisses as the concourse creature behind hull steel and Okafor counters with Lab B. Neither
SHALL mention Hale as alive at the relay or name the bloom.

#### Scenario: Misdirection before the reveal
- **WHEN** the low rumble and subtle shake play
- **THEN** Giles dismisses the threat as the creature back in the concourse behind four inches of steel, dust sifts from above, and Okafor replies that four inches was not enough in Lab B

### Requirement: Motion-alert chirp and live Stalker CCTV reveal
Immediately after Okafor's Lab B line, the wall terminal SHALL chirp with a red motion alert, drawing both characters'
eyes. The scene SHALL cut to a sharp close-up of the terminal's live CCTV monitor showing the real 3D Vault A Stalker
charging down the approach corridor toward the camera, paired with a dread stinger, and Giles SHALL realize it is not
the concourse creature.

#### Scenario: Surveillance reveal on the monitor
- **WHEN** the terminal chirps and the camera cuts to the monitor
- **THEN** the screen glow shifts to red alert, the live CCTV feed clearly shows the lean Vault A Stalker charging toward the stairwell door, and Giles states it is not the big one

### Requirement: Pressure-door slam, PA integrity warning, and launch into play
Right after Giles's line, a heavy metallic slam SHALL jolt the pressure door with dust, a muffled Stalker roar, and the
overhead red beacon. The Station PA SHALL then calmly announce 80% stairwell bulkhead integrity in passive voice while
the terminal displays 80%. A second slam SHALL land as Giles orders Okafor up the stairs, followed by a hard cut to
black whose sound tail finishes within 4 s before fading into play.

#### Scenario: Door slam and percentage countdown setup
- **WHEN** the Stalker hits the sealed pressure door
- **THEN** the impact jolts the landing, the overhead beacon activates, the Station PA calmly announces 80% bulkhead integrity, a second slam lands, Giles orders Okafor up the stairs, and the scene cuts hard to black

### Requirement: Filmic framing and depth of field
The scene SHALL cut among distinct framings without repeating a framing across a cut or cutting within 0.6 s before a
spoken line starts. Character shots SHALL use shallow depth of field keeping the speaker sharp, while the surveillance
monitor close-up SHALL keep the screen sharp and legible.

#### Scenario: Distinct framings and monitor clarity
- **WHEN** the scene cuts from a character shot to the surveillance terminal close-up
- **THEN** the framing changes cleanly without cutting just before a line, and the terminal feed and status readout are sharp

### Requirement: Reduced motion and reduced flashing
With reduced motion on, camera slides, pans, and impact jolts SHALL be suppressed while holding each shot's final
framing and keeping actor animation, focus, and lighting cues active. With reduced flashing on, the overhead beacon and
lift light SHALL hold steady without strobing or rapid flicker.

#### Scenario: Reduced motion and reduced flashing
- **WHEN** reduced motion and reduced flashing are enabled
- **THEN** camera slides, pans, and impact jolts do not move the camera, and no beacon or lift light flickers or strobes

### Requirement: Sound mix and subtitles
Stairwell ambience (hull pressure groans, subtle drips, faint lift hum) SHALL run underneath the scene so no beat falls
dead before the final cut. Dialogue SHALL remain intelligible over ambience, impacts, and stingers at default volumes.
With subtitles on, every spoken line SHALL show its speaker's subtitle name, and radio lines from Jay and Heins SHALL be
distinguishable as radio traffic.

#### Scenario: Dialogue intelligibility
- **WHEN** the scene plays at default audio volumes with subtitles on
- **THEN** every line from Jay, Okafor, Heins, Giles, and Station PA is clearly audible and subtitled in sync with its audio

### Requirement: Standalone sandbox review page
A standalone sandbox page (`sandbox/main-stairwell.html`) SHALL play Main Stairwell on its own, from the start or from
any chosen shot, with controls for shot scrubbing, reduced motion, reduced flashing, an 8-deck look-up preview, a Deck 5
look-down preview, and a floor-by-floor deck lighting blackout demo (`D1 -> D8`), without requiring a save slot or a
playable Episode 3 level.

#### Scenario: Reviewing shots in the sandbox
- **WHEN** a developer opens `sandbox/main-stairwell.html`, selects the surveillance monitor shot, and plays from there
- **THEN** the cinematic plays from that shot with its live Stalker CCTV feed, audio, and subtitles
