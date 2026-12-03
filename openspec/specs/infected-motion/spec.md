# infected-motion Specification

## Purpose
Defines how infected crew move when they are not walking: rising from the floor, crawling and dragging after losing legs, and keeping their skin intact in floor poses, so these moves read as captured human motion and not as blended key poses.

## Requirements

### Requirement: Infected rise with captured motion matched to how they lie
An infected crew body that gets up from the floor SHALL play a captured get-up that starts from the way it lies: face down, on its back or on its side. It SHALL NOT roll or flip through another lying pose to start the rise.

#### Scenario: Lying on the back
- **WHEN** an infected crew body lying on its back is woken
- **THEN** it rises with a get-up captured from lying on the back
- **AND** at no point during the rise does its chest turn to face the floor

#### Scenario: Emerging from a vent
- **WHEN** an infected crew body emerges from a vent or lands from a drop
- **THEN** it rises with the face-down captured get-up

### Requirement: An infected rise is quick and twitching
An infected rise SHALL take no more than 3 s from the first movement to standing, and SHALL vary in pace between bodies. Spasms SHALL play over the captured motion without replacing it.

#### Scenario: Two corpses woken together
- **WHEN** two infected crew bodies lying the same way are woken at the same moment
- **THEN** each stands within 3 s
- **AND** their rises differ in pace and are the same for each body every run

#### Scenario: A shortened rise breaks into a run
- **WHEN** review finds the 2.2–3.0 s rise does not look realistic and the shortened rise is used
- **THEN** the body comes up within about 1.5 s and breaks straight into a run toward its target with its arms flailing

#### Scenario: Twitching during the rise
- **WHEN** an infected crew body rises
- **THEN** visible spasms play on top of the rise and the body carries on with the captured motion

### Requirement: A rise ends in the infected gait without a pop
An infected body that finishes rising SHALL blend into its infected idle or walk with no joint snapping. Its feet SHALL end on the floor where it rose, and it SHALL come up hunting as before.

#### Scenario: Standing up and walking off
- **WHEN** an infected crew body finishes its rise with the player in sight
- **THEN** it blends into the zombie walk over at least 0.3 s and comes at the player
- **AND** no part of the body sinks into the floor during the rise or the blend

### Requirement: Infected that lose a leg crawl with captured motion
An infected crew body that has lost one leg SHALL crawl with captured hands-and-knees motion. The pace of the motion SHALL follow its speed over the floor, and the lost leg SHALL trail behind rather than kneel.

#### Scenario: One leg shot off
- **WHEN** an infected crew body's thigh is severed while it walks
- **THEN** it falls, then crawls on its hands and remaining knee toward its target
- **AND** its hands stay planted without visible sliding while they bear weight

#### Scenario: Crawling and turning
- **WHEN** a crawling infected turns toward a target behind it
- **THEN** it turns on the floor with its arms reaching round, and the captured crawl resumes once it heads the target

### Requirement: Infected that lose both legs drag themselves
An infected crew body that has lost both legs SHALL drag itself along the floor with its arms, chest low, without its torso or arms passing through the floor.

#### Scenario: Both legs lost
- **WHEN** an infected crew body loses both legs
- **THEN** it hauls itself forward with both arms, its chest no higher than 0.4 m off the floor
- **AND** no part of its torso or arms dips below the floor

### Requirement: Missing infected clips fall back to authored poses
If an infected body's library lacks the clip for its rise or crawl, the body SHALL rise or crawl with the authored poses instead. The game SHALL log one warning per missing clip and SHALL NOT stop, freeze or throw.

#### Scenario: Get-up clip missing
- **WHEN** a body is woken and its library has no get-up clip for how it lies
- **THEN** it rises with the authored get-up poses
- **AND** one warning names the missing clip

### Requirement: Crowd bodies keep their skin in floor poses
The imported infected crowd bodies SHALL keep their skin intact through every rise, crawl and drag frame. No edge of 3 mm or longer SHALL stretch past 2.5 times its rest length, and no body part SHALL pass through another.

#### Scenario: Measured floor poses
- **WHEN** each crowd body model is posed at sampled frames of each get-up, the crawl and the drag
- **THEN** no edge of 3 mm or longer stretches past 2.5 times its rest-pose length

### Requirement: The creature and the squad keep their own rises
The blade creature SHALL keep its own unfolding rise, and squadmates SHALL keep their own get-up from being downed. Neither SHALL play the infected captured get-up.

#### Scenario: The creature lands from the R06 duct
- **WHEN** the blade creature drops into R06 and gets up
- **THEN** it unfolds with its own creature poses, as before this change
