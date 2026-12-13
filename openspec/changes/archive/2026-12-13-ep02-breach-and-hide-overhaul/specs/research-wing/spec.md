# Spec Delta

## MODIFIED Requirements

### Requirement: Pruitt is killed on the radio
Pruitt SHALL call through Kerrigan's handheld, report the hatch and finish requesting release before the impact. A physical impact at Vault B and a coincident handset sound SHALL precede Kerrigan calling for him. Josh SHALL retain control and see no body.

#### Scenario: On air
- **WHEN** the guard departs in josh_vaults
- **THEN** the complete request is audible before the vault shudders and the alarm follows

### Requirement: The analysts take cover at the alarm
Hartley and Petrakis SHALL react separately, one trying to admit Josh and the other checking the readings, visible on the return. A restore before the attack SHALL keep both alive and the exit usable if Josh was inside.

#### Scenario: At the PA
- **WHEN** Josh returns during josh_vaults
- **THEN** the office reaction reads through the glass and both analysts remain inside

#### Scenario: Loading during the breach
- **WHEN** the alarm checkpoint is restored in josh_vaults
- **THEN** the surviving analysts are by the locked door and the instruments

### Requirement: The offices lock at the alarm
The offices SHALL lock at the alarm unless Josh is inside, in which case the door SHALL allow his exit and lock behind him.

#### Scenario: At the alarm
- **WHEN** Josh leaves during the alarm in josh_vaults
- **THEN** he can reach the lab and cannot reenter the offices

### Requirement: Josh hides in the synthesis lab
The synthesis lab SHALL include the illuminated specimen tank from the gallery. Kerrigan SHALL send Josh there and go after Theo. Josh SHALL enter on foot and retain movement until reaching cover behind the tank. The locked lab SHALL darken. A directed first-person scene SHALL move Josh low around cover opposite the Stalker, show it at the radio and leaving toward the offices, then return control safely. No death, new stealth instructions or early explanation of its senses SHALL occur. The alarm, forced doors, duct passage, office attack, Neil's request, Kerrigan's final report, northbound collapse, trails and Heins's unlock SHALL persist in narrative order. A restart SHALL release staged control and clear transient actors.

#### Scenario: Reach cover in josh_breach
- **WHEN** Josh walks to cover
- **THEN** the cyan tank illuminates the dark room, the camera follows the creature from cover and movement returns after it departs

#### Scenario: Watching from the west corner in josh_breach
- **WHEN** the player watches the encounter in the browser from the tank
- **THEN** Josh watches the vent and BS-03 from the same corner, ducks behind the solid cabinet as the Stalker turns and sees only its claw round the edge
- **AND** Josh holds his breath through the scrape and the climb, then gives a shaky sigh after the last foot clears the hatch
- **AND** the player regains control facing the vent, with no forced turn toward the exit

#### Scenario: Interrupted scene
- **WHEN** Josh reloads the previous checkpoint during the scene
- **THEN** no duplicate Stalker, stale camera lock or blocked progression persists

#### Scenario: Into the lab
- **WHEN** Josh steps inside the lab in josh_breach
- **THEN** the door locks and the objective points behind the lit tank before direction begins

#### Scenario: Trying the door
- **WHEN** Josh looks at the lab door or the offices' door and presses the interact key while the breach plays
- **THEN** neither offers to unlock, neither opens, and he stays in the lab

#### Scenario: Something at the door
- **WHEN** Josh watches the lab's glass door from inside as the Stalker goes by
- **THEN** the glass rattles and he hears it snuffle at the door, and neither its body nor its shadow is seen

#### Scenario: Josh is never held still at the alarm
- **WHEN** Pruitt calls for release and Kerrigan orders Josh to the lab
- **THEN** Josh can move the whole time, and if he follows Kerrigan he is stopped at the keeper door

#### Scenario: Josh answers Neil in his own voice
- **WHEN** Josh answers Neil's radio call from the lab
- **THEN** Neil's lines sound through a radio and Josh's line is heard clearly, unfiltered

#### Scenario: Overhead collapse in the spine
- **WHEN** the Juggernaut breaks loose in josh_breach
- **THEN** Josh hears a heavy roar and sees the damaged services collapse north along the spine

#### Scenario: Kerrigan finishes his report
- **WHEN** Kerrigan reports finding Theo in josh_breach
- **THEN** he finishes his sentence and the channel stays open for the approaching impact before he falls silent

#### Scenario: It goes quiet
- **WHEN** the dragging stops in josh_breach
- **THEN** Heins calls and the lab opens toward the release checkpoint

### Requirement: The analysts' deaths are heard clearly through the wall
The analysts SHALL finish their warning before the attack. The vent, destruction and cries SHALL sound through the shared wall before a moment of quiet. No death SHALL interrupt a spoken sentence.

#### Scenario: Hiding in the lab
- **WHEN** the Stalker reaches the office
- **THEN** speech is intelligible and the office changes out of view

#### Scenario: The order of the kill
- **WHEN** the vent opens in josh_breach
- **THEN** the warning has ended before the furniture breaks and the screams subside

### Requirement: Heins opens the lab over the radio
Heins SHALL direct Josh to Security for the Freight release and unlock the lab after the collapse. Josh SHALL know Neil needs help before he leaves.

#### Scenario: The lab unlocks
- **WHEN** Heins calls
- **THEN** the door unlocks and guidance leads to the release

### Requirement: The lobby fire behind the fire door
Josh SHALL activate a Freight release by Security. The damaged desk SHALL ignite, the door SHALL seal and the fire SHALL spread through the lobby furnishings with rising smoke, without taking movement or look control. The PA SHALL report the fire. Smoke and fire SHALL remain visible through the glazing and the charred aftermath SHALL persist for Jay.

#### Scenario: Security in josh_trails
- **WHEN** Josh operates the release
- **THEN** the lobby erupts and seals, leaving Josh free to return to Freight

#### Scenario: Following the wide trail
- **WHEN** Josh follows the wide trail in josh_trails
- **THEN** he reaches the release outside Security and the desk erupts on activation

#### Scenario: Told where to go
- **WHEN** Josh reaches the release in josh_trails
- **THEN** the instructions change from opening Freight to finding Neil as the fire door seals

#### Scenario: The smoke builds
- **WHEN** Josh keeps watching through the fire door's window after it seals
- **THEN** the lobby is clear at first but for the flames, and over about twenty seconds dark smoke banks down from the
  ceiling until the far wall is lost above head height

#### Scenario: From the service corridor during Heins's call
- **WHEN** Josh looks from `W7` or the service corridor through the glass partition into the lobby
- **THEN** the lobby is packed with dark smoke, the waiting area's furniture burns low down through a haze, and the
  smoke flickers orange over the fires

### Requirement: The way into freight opens after the fire
The Freight door SHALL remain locked until the release and fire. The objective SHALL guide Josh to Neil, save the fire checkpoint and complete on entry to the freight corridor. Reload SHALL preserve access without replaying the blast.

#### Scenario: Into freight
- **WHEN** Josh follows the trail back after the fire
- **THEN** the door admits him and Freight takes over once

#### Scenario: Before the fire
- **WHEN** Josh tries the freight door before the lobby fire
- **THEN** it stays shut
