## ADDED Requirements

### Requirement: She backs off, then begs at the glass
When the creature comes through the surgery door, Priya SHALL face it and step back once or twice with her hands raised,
then turn on stepping feet, never spinning in place, and go to the pane at the west end of the medical bay. There she
SHALL bang on the glass with both palms, facing the security office, until the stab. She SHALL NOT be moved instantly.

#### Scenario: Faces it first
- **WHEN** the creature enters the medical bay
- **THEN** within 1 s Priya faces it within 45 degrees and moves away from it by 0.3-1.2 m with her hands raised

#### Scenario: Turns to the glass
- **WHEN** she has stepped back from it
- **THEN** she turns to face the glass, her heading never changing more than 0.2 rad between two frames, and walks to within 0.7 m of the west pane

#### Scenario: Bangs on it
- **WHEN** she stands at the west pane before the stab
- **THEN** her palms strike the glass in turn, each strike thudding on the pane and leaving a print, and she faces the security office within 30 degrees

### Requirement: She begs Okafor by name
At the glass, Priya SHALL plead to be let out and then beg Okafor by name: "Open it, open it, please-" as she reaches the
glass and "Tomas, please- please-" while she bangs. Once, between them, she SHALL glance back over her shoulder toward the
creature and turn back to the glass.

#### Scenario: Her lines at the glass
- **WHEN** she bangs on the west pane
- **THEN** "Open it, open it, please-" plays, then "Tomas, please- please-", both starting before the stab; if she is still saying one when the stab comes, it is cut off for her scream

#### Scenario: One glance back
- **WHEN** she bangs on the west pane
- **THEN** her head turns toward the creature once by at least 60 degrees and back to the glass, while her palms stay on the pane

### Requirement: Okafor comes to her pane
When Priya goes to the west pane, Okafor SHALL go to the security office side of that pane, facing her through the glass,
and stay there until the creature carries her away from it.

#### Scenario: Face to face through the glass
- **WHEN** Priya bangs on the west pane
- **THEN** Okafor stands within 1.2 m of the glass across from her, facing it within 30 degrees

### Requirement: It winds up behind her
The creature SHALL come up behind Priya while she faces the glass and stop within reach of her back. Before the stab it
SHALL make a quick wind-up the player can read: its right blade drawn back and its shoulders coiled, for 0.25-0.5 s. She
SHALL start to look back as it winds up, her palms still on the glass.

#### Scenario: Behind her
- **WHEN** the wind-up begins
- **THEN** the creature stands within 0.9 m of Priya, on the side of her away from the glass, facing her back within 45 degrees

#### Scenario: A readable wind-up
- **WHEN** the wind-up plays
- **THEN** the creature's right hand moves back, away from her, by at least 0.25 m, and the stab begins 0.25-0.5 s after the wind-up began

### Requirement: Her hands fight the blade
At the stab one of her palms SHALL stay on the glass while her back arches; then both her hands SHALL take hold of the
blade where it comes out of her belly and stay on it as it moves. As she is pulled back from the pane, the palm left on
the glass SHALL smear a bloody print down it.

#### Scenario: On the blade
- **WHEN** the creature lifts her after the stab
- **THEN** both her hands are within 8 cm of the blade, and stay within 8 cm of it while it moves, until the first lets go

#### Scenario: The smear
- **WHEN** she is pulled back from the pane after the stab
- **THEN** a bloody print longer than it is wide is left on the glass where her palm was

### Requirement: Her hands let go one at a time
During the carry one hand SHALL slip off the blade and hang. When the creature takes her by the head, her other hand SHALL
let go of the blade, and both hands SHALL claw at the creature's wrist until the first slam.

#### Scenario: One slips in the carry
- **WHEN** the carry beat plays
- **THEN** one of her hands leaves the blade, by more than 15 cm, before the carry ends, while the other stays on it

#### Scenario: At its wrist
- **WHEN** the creature grips her head, before the first slam
- **THEN** both her hands are within 12 cm of the creature's gripping wrist

### Requirement: Her hands react to each slam
On the first slam her hands SHALL slap flat on the cart top. On the second she SHALL push against the cart, weaker, and one
hand SHALL slide off its edge. On the third her hands SHALL go slack.

#### Scenario: Flat on the cart
- **WHEN** the first slam lands
- **THEN** both her hands are on the cart top within 0.15 s

#### Scenario: One slides off
- **WHEN** the second slam has landed
- **THEN** one of her hands leaves the cart top past its edge before the third slam

#### Scenario: Slack
- **WHEN** the third slam has landed
- **THEN** neither hand moves toward the cart or the creature again before the throw

### Requirement: She screams between the slams, not on them
Priya SHALL make no sound at the head grab or on any slam impact. One scream SHALL play between the first and second slams
and a different one between the second and third, each ending before the next impact. Nothing SHALL play from her after
the third.

#### Scenario: Two screams in the gaps
- **WHEN** the slam beat plays
- **THEN** exactly two of her vocal clips play, one starting after each of the first two impacts and each ending before the next impact

#### Scenario: Silent on the hits
- **WHEN** a slam impact lands
- **THEN** none of her vocal clips is playing at that moment

### Requirement: The stab is one loud hit
The stab SHALL play one stab impact sound from her body as the blade goes in, louder than any other sound from her body
and at least as loud as the loudest cart slam, and her impale scream SHALL always be the same take.

#### Scenario: Same scream every time
- **WHEN** the stab plays in two separate runs of the scene
- **THEN** the same impale scream clip plays in both

#### Scenario: The loudest hit
- **WHEN** the stab plays
- **THEN** its impact sound's peak is higher than that of every other sound played from her body, and no lower than the loudest cart slam's

## MODIFIED Requirements

### Requirement: Banging on the glass changes nothing
From the start of the scene until the creature's wind-up, an interact prompt on the medical bay glass SHALL let the player bang on it and shout any number of times.
Each bang SHALL thud on the glass and shake the view a little. A bang SHALL also play a short shout from Jay from a small
pool of lines, at most one every 2.5 s, and the shouts SHALL NOT use Priya's name. Apart from the attacker noticing him
(below), banging SHALL have no effect.

#### Scenario: Banging changes nothing
- **WHEN** the player bangs on the glass five times before the wind-up
- **THEN** five thuds play from the glass and the view shakes each time
- **AND** the glass does not crack, Priya is not saved, and the scene's beats up to the wind-up start at the same times as with no bangs; the wind-up comes as soon as the creature reaches her back, so a stare the bangs bring on holds it back by the stare, and every beat after it keeps its spacing

#### Scenario: Shouts do not pile up
- **WHEN** the player bangs three times within 2 s
- **THEN** three thuds play and at most one shout from Jay plays

#### Scenario: Prompt goes with the impale
- **WHEN** the creature's wind-up before the impale begins
- **THEN** the bang prompt is no longer offered

### Requirement: It reaches her by walking
The creature SHALL get to Priya by walking the whole way. While the attack runs, it SHALL never be moved instantly or appear
somewhere it did not walk to. The wind-up and the stab SHALL begin only when it stands within reach of her back.

#### Scenario: No jump
- **WHEN** the creature's position is sampled every frame from its entry to the end of the attack
- **THEN** it never moves more than 0.3 m between two frames

#### Scenario: In reach first
- **WHEN** the wind-up begins
- **THEN** the creature is already standing within arm's reach of Priya, behind her, on the side away from the glass

### Requirement: It impales her
At the west pane the creature SHALL drive its claw into Priya's back so that it comes out of her belly toward the glass,
with an impact sound, heavy blood from the wound and blood sprayed on the pane. It SHALL then carry her on its arm to the
instrument cart, leaving a trail of blood on the floor. She SHALL NOT turn round on the blade: she already faces away from
it.

#### Scenario: The impale
- **WHEN** the impale beat plays
- **THEN** an impale sound plays from her body, blood sprays and runs from the wound, blood lands on the west pane, and her body is held on the creature's arm

#### Scenario: The blade goes through her
- **WHEN** the creature holds her after the impale
- **THEN** one blade passes through her torso from her back, with its tip showing beyond her belly toward the glass, and her belly on the blade within 10 cm

#### Scenario: No turn on the blade
- **WHEN** the impale beat plays
- **THEN** her heading changes by less than 30 degrees from the frame the stab begins to the start of the carry

#### Scenario: Carried to the cart
- **WHEN** the creature walks from the west end to the cart
- **THEN** Priya stays held on its arm with her feet off the floor or trailing, and blood drips onto the floor along the way

## REMOVED Requirements

### Requirement: She backs away with her hands up
**Reason**: She no longer backs all the way to the west end facing the creature; she steps back once or twice and then
turns her back on it to beg at the glass.
**Migration**: See "She backs off, then begs at the glass" and "She begs Okafor by name".
