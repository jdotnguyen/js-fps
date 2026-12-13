## MODIFIED Requirements

### Requirement: Phased generator startup rumble and progression to R13d
During the `R11` power-up sequence, Giles SHALL throw the Phase 1 breaker with an audible click, react with a confused line while diagnosing the fault at his console, and only then cue Jay; Phase 1 SHALL pause until Giles cues Jay via VO to the small terminal right of his console and Jay solves its circuit-routing puzzle, energizing Bank 1 (`r11_bank_1a`/`1b`) with `generatorPhase1`. Phase 2 SHALL pause until Giles calls out the dead battery via VO, turning toward `platform_trolley` with his arms at his sides (no pointing gesture), while Jay pulls the dock lever to drop the dead battery and inserts the fresh cell (auto-locking the lever), energizing Bank 2 (`r11_bank_2a`/`2b`) with `generatorPhase2`. If Jay inserts the cell while Giles's dead-battery line is still playing, that line SHALL stop at once and his Phase 2 line SHALL follow without waiting for it. `D_R13d_R11` SHALL NOT open before Giles's Phase 3 line has played. Phase 3 SHALL run automatically to energize Bank 3 (`r11_bank_3a`/`3b`) with `generatorPhase3`, set `r11_powered`, open `D_R13d_R11`, save `cp_r11_powered`, and guide the player east through `R13d` toward `R15a` Departure Boarding Bay with no combat spawns.

#### Scenario: Three-phase generator rumble synchronized with light banks
- **WHEN** `r11_power_bay` progresses through Phase 1 (terminal circuit solved), Phase 2 (battery swap locked), and Phase 3 (automatic energization)
- **THEN** phases 1, 2, and 3 each play their dedicated low-rumbling generator startup SFX alongside the west-to-east overhead light banks energizing and turbine rotors spinning up

#### Scenario: Phase 1 gated by the right-side circuit terminal
- **WHEN** Giles diagnoses the phase-relay lockout in `R11` and cues Jay to the small terminal to his right
- **THEN** the right-side terminal becomes interactable, solving its bottom-left to top-right circuit puzzle fades back to `R11`, and Bank 1 energizes alongside `generatorPhase1`

#### Scenario: Giles is puzzled before he calls Jay over
- **WHEN** Giles throws the Phase 1 breaker
- **THEN** the click plays, he voices his confusion and diagnoses the fault, and only after that tells Jay to use the small terminal

#### Scenario: The spare cell rests on the trolley
- **WHEN** Jay looks at the spare power cell before picking it up
- **THEN** it sits on the `platform_trolley` deck without floating above it

#### Scenario: The bulkhead waits for the Phase 3 line
- **WHEN** Jay inserts the fresh cell into the dock
- **THEN** Phase 2 and Phase 3 play out, including Giles's Phase 3 line, before `D_R13d_R11` opens

#### Scenario: Phase 2 gated by Giles pointing and the lever battery swap
- **WHEN** Phase 1 stabilizes and Phase 2 faults on the dead battery
- **THEN** Giles delivers his dead-battery VO, turned toward the south platform trolley, standing with his arms at his sides and making no pointing gesture
- **AND** once Jay pulls the dock lever to drop the dead cell and inserts the fresh cell (automatically locking the lever down), Bank 2 energizes alongside `generatorPhase2`

#### Scenario: The cell goes in mid-line
- **WHEN** Jay inserts the fresh cell while Giles's dead-battery line is still playing
- **THEN** that line stops at once, with its subtitle, and "Phase two. Rail bus taking load." plays next without waiting for the rest of it

#### Scenario: Proceeding from energized Power Bay into Maintenance Corridor
- **WHEN** Phase 2 completes and Phase 3 automatically finishes energizing Bank 3
- **THEN** `r11_powered` is set, `D_R13d_R11` opens with no `rusher` or enemy spawns (never sealed behind the squad), a checkpoint (`cp_r11_powered`) saves, and the objective directs Jay through `R13d` to `R15a` Departure Boarding Bay

#### Scenario: Post-power checkpoint restore
- **WHEN** the game loads `cp_r11_powered`
- **THEN** `R11` is energized, the Phase 1 terminal is marked solved, the Phase 2 dock holds the live green cell with lever locked down and dead cell settled on the floor, and no combat enemies are active

### Requirement: Massacre flicker reveal, horror audio pacing, and cabin banter
On platform blood discovery, a smooth-onset low-bass horror hit (`r16HorrorHit`, 80 ms fade-in) SHALL play, followed by quiet `r16Build` rising under `r16_jay_01` and a `3.8 s` pan up. 2.8 s into the pan, before it reaches eye level, full `r16HorrorHit` and 3x overhead flickers (`reducedFlashing` safe) SHALL start revealing `R16b` as Jay backs up to `r16_train_back`, while the pan finishes at its own speed, with no body drag (`r16_pillar_body` stays put). Speaker-tracked cabin banter (`r16_giles_01`, then `r16_okafor_01`) SHALL fade to black with `r16Cut` as `r16_okafor_01` ends, leaving surveillance score-free.

#### Scenario: Blood discovery, slow pan up, and flicker reveal
- **WHEN** the downward auxiliary lights expose blood on the `R16a` platform floor
- **THEN** `r16HorrorHit` hits smoothly, `r16Build` fades in quietly under `r16_jay_01` and the `3.8 s` pan up, and 2.8 s into the pan the full hit and the 3x overhead flicker start revealing the `R16b` massacre as Jay backs up without dragging `r16_pillar_body`

#### Scenario: Speaker-tracked cabin banter and cut to black
- **WHEN** the flicker drops back to pitch black and cabin dialogue begins
- **THEN** Jay's view tracks each speaker (`r16_giles_01` trimmed to a ~`0.35 s` internal pause; Giles lines generated individually), and the view fades to black with `r16Cut` as `r16_okafor_01` ends so weapon-draw transitions stay hidden
