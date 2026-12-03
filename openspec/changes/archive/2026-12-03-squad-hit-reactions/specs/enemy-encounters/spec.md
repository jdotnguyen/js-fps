## ADDED Requirements

### Requirement: Enemies can grab a squadmate
A standing infected with both arms SHALL be able to grab a squadmate it is attacking, at a lower chance than it grabs Jay. At most one squadmate SHALL be held at a time, and a grab on Jay SHALL be unaffected by a squadmate being held. A downed or scripted squadmate SHALL NOT be grabbed.

#### Scenario: Grab chance
- **WHEN** a shambler's swipe would connect with Giles many times over a simulated fight
- **THEN** some attacks become grabs, and fewer than its grab chance on Jay

#### Scenario: Two squad grabs
- **WHEN** one infected holds Okafor and a second infected's attack on Giles connects
- **THEN** the second infected swipes and does not grab

#### Scenario: Jay and a squadmate
- **WHEN** an infected holds Okafor and another reaches Jay
- **THEN** the one reaching Jay may grab him as before

### Requirement: Legless infected latch onto a squadmate's leg
A crawler or dragger with at least one arm that reaches a squadmate SHALL reach for his ankle or shin and, if it connects, hold on: a crawler bites the calf while it holds, and a dragger claws the shin and pulls him toward one knee. A crawler with no arms SHALL only bite. Crawlers and draggers SHALL still only bite Jay.

#### Scenario: Crawler reaches Okafor
- **WHEN** a crawler with both arms reaches Okafor's feet
- **THEN** it visibly reaches for his ankle, grabs it and bites his calf, and does not just deal damage by being close

#### Scenario: Armless crawler
- **WHEN** a crawler with both arms severed reaches Giles
- **THEN** it bites his leg without latching

#### Scenario: Crawler reaches Jay
- **WHEN** a crawler reaches Jay
- **THEN** it bites low and close and does not grab him, as before

### Requirement: A leg latch is physical and never clips
A crawler or dragger latching a squadmate's leg SHALL stop at reach distance from his feet and SHALL NOT overlap them. Its grabbing hand SHALL be placed on his ankle or shin, at a small contact offset from the bone, and SHALL stay attached while it holds. Its head and torso SHALL stay outside his leg volume. His held foot SHALL be pinned or tugged toward the latcher, never slid through it.

#### Scenario: Crawler holds Okafor's ankle
- **WHEN** a crawler latches Okafor's ankle and holds it for its bites
- **THEN** its hand stays on his ankle, its head and torso stay clear of his legs, and no part of its body passes through his foot, shin or thigh by more than about 3 cm

### Requirement: A leg latch reads as a sequence and releases visibly
A leg latch SHALL play as reach, grip, pull-in, then bite (a crawler) or claw (a dragger). A stomp SHALL break it with a visible release: the hand opens and leaves the leg as the latcher is pushed off.

#### Scenario: The sequence
- **WHEN** a crawler latches Giles's ankle
- **THEN** its arm reaches low, its hand closes on the ankle, it hauls its chest toward the leg, then dips its head to bite the calf

#### Scenario: Okafor stomps it off
- **WHEN** Okafor stomps the crawler holding his ankle
- **THEN** its hand lets go and leaves his leg as it is pushed away, and his foot is free

### Requirement: A crawler or dragger never clips through its target
A crawler or dragger closing on any target (Jay, a squadmate or anyone else) SHALL stop with its root at least a minimum distance from the target's feet, and no part of its body SHALL pass through the target's legs or feet.

#### Scenario: Crawler reaches Jay
- **WHEN** a crawler crawls up to Jay and bites
- **THEN** it stops short of his feet and bites from there, and its body does not pass under or through them
