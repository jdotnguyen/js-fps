# Spec Delta

## ADDED Requirements

### Requirement: R06 entry threshold ceiling-grate ambush
Inside `R06` above the `D_R05_R06` entry threshold (`trig_r06_enter`), a recessed duct and breakable grate (`r06_entry_vent`) SHALL trigger a one-time ambush when Jay enters `R06` after `contact_done`. The grate SHALL blast onto the floor while a clawed arm lunges from the dark duct, deals non-lethal swipe damage (floor `>= 15 HP`) with a jolt and shriek, and retracts — keeping Jay's controls unlocked and `R05` enemy-free.

#### Scenario: Stepping into R06 after the contact blackout
- **WHEN** Jay walks through `D_R05_R06` into `R06` for the first time after `contact_done`
- **THEN** the threshold ceiling grate blasts loose onto the floor, a clawed arm lunges out of the recessed duct cavity and swipes across view, Jay takes non-lethal damage (remaining at >= 15 HP), and Jay retains full movement, look, and weapon control throughout

#### Scenario: Looking up after the ambush
- **WHEN** Jay looks up at the `R06` entry ceiling after the ambush
- **THEN** he sees a torn-open recessed dark duct cavity above him and the detached grate lying on the floor below

#### Scenario: Only once and restored cleanly
- **WHEN** Jay walks back over `trig_r06_enter`, or loads a save made after the ambush
- **THEN** the ambush does not replay, and on a post-ambush reload the entry grate rests already fallen on the floor
