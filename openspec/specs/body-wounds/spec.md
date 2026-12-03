# body-wounds Specification

## Purpose
Marks an attack leaves on a character's body (claw streaks, bite marks) that stay on the skin and clothing as the character moves, dry, and fade away, so a wound shows where the blow landed.

## Requirements

### Requirement: A claw hit leaves streaks where it landed
A swipe or grab on a character that shows wounds SHALL leave three parallel claw streaks on the body at the point of contact, running along the swing of the striking arm. A bite SHALL leave a bite mark instead. The mark SHALL face the attacker and SHALL NOT show through to the far side of the body.

#### Scenario: Swipe on the chest
- **WHEN** an infected swipes Giles's chest from his right
- **THEN** three streaks appear on the right front of his chest, angled along the swing, and none on his back

#### Scenario: Bite on the calf
- **WHEN** a crawler bites Okafor's calf
- **THEN** a bite mark appears on that calf and no streaks

### Requirement: A wound moves with the body
A wound mark SHALL stay on the same spot of the body through any pose and motion: walking, aiming, kneeling, the downed pose and getting up.

#### Scenario: Downed and revived
- **WHEN** Giles has a streak on his left forearm and goes down, then gets up
- **THEN** the streak stays on his left forearm throughout

### Requirement: Wounds dry and fade
A new wound SHALL look wet and red, darken to dried brown over about 20 s, and fade out completely by about 90 s after it was made.

#### Scenario: After a fight
- **WHEN** 90 s pass after the last hit on Okafor
- **THEN** no wound marks show on him

### Requirement: At most six wounds per character
A character SHALL show at most six wound marks at once. A seventh SHALL replace the oldest.

#### Scenario: Many hits
- **WHEN** Giles takes seven swipes in a fight
- **THEN** six marks show and the first one has gone

### Requirement: Reduced gore draws wounds without blood
In reduced gore mode, wound marks SHALL be drawn as dark scuffs and tears, with no red.

#### Scenario: Reduced gore swipe
- **WHEN** a swipe lands on Okafor with reduced gore on
- **THEN** a dark scuff mark appears and no red shows

### Requirement: Wounds clear on load and restore
Loading a save, restoring a checkpoint, restarting or leaving to the title SHALL clear every wound mark at once. Pausing SHALL hold them as they are.

#### Scenario: Checkpoint restore
- **WHEN** Jay dies and the game restores the last checkpoint
- **THEN** Giles and Okafor show no wound marks

### Requirement: Squadmates show wounds
Giles and Okafor SHALL show wound marks, on their current body models.

#### Scenario: Both body models
- **WHEN** Giles and Okafor are each swiped once in the sandbox
- **THEN** each shows a streak mark on his own body model at the struck point
