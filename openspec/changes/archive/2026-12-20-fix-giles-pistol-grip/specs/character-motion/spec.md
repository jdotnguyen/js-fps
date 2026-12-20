# Spec Delta

## MODIFIED Requirements

### Requirement: Squadmates lower their pistols at idle out of combat
When free to return to rest without a combat target, Giles SHALL lower his arms into drawn idle if the squad's drawn state is active and return to empty-handed idle otherwise. Okafor SHALL return to unarmed idle.

#### Scenario: Combat ends and mates return to idle
- **WHEN** combat ends after `gunDrawn` is true and no enemy target or scripted task remains
- **THEN** Giles settles into `idle_pistol` with the prop visible and Okafor returns to unarmed idle

#### Scenario: Before the drawn state
- **WHEN** neither `gunDrawn` nor `drop_done` is active and both squadmates are free to rest
- **THEN** both return to empty-handed idle

## ADDED Requirements

### Requirement: Giles maintains two-hand contact while carrying the prop
When both arms are available, Giles's left hand SHALL maintain visible contact with his right hand or the prop through lowered idle, aim, movement in these poses and blends between them. The hands SHALL move together without visible lag, wrist snapping or clipping. Reloads, scripted contacts and injury reactions SHALL take precedence, with a smooth return to contact when both arms are free again.

#### Scenario: Lowered carry at close range
- **WHEN** the reviewer watches Giles stand and move in drawn idle from above and either side at Episode 1 `jump=r06`
- **THEN** his left hand stays in contact through breathing and body movement, without crossing through his right hand or the prop

#### Scenario: The raised pose follows a moving target
- **WHEN** the reviewer watches Giles track the moving target in `/sandbox/squad-sidearms.html`
- **THEN** the left hand follows the final right-hand pose without trailing behind, flipping the elbow or displacing the right arm

#### Scenario: An action owns the left arm
- **WHEN** the reviewer triggers reload in `/sandbox/squad-sidearms.html`, watches Giles move to panel work at Episode 1 `jump=r06`, or stages a grab in `/sandbox/squad-hits.html`
- **THEN** the authored action can separate the hands and the left hand stays free for the action
- **AND** when Giles resumes two-handed carry his left hand settles back without a pop
