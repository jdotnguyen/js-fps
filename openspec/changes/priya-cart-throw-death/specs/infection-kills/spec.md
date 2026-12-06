# Spec Delta

## MODIFIED Requirements

### Requirement: The attacker is in contact with the victim
From the impale beat until the toss releases her, and again from the stab until the throw releases her, the attacker's body
SHALL stand within arm's reach of the victim's body. No blood from the attack SHALL start at a point more than 0.4 m from
the victim's body.

#### Scenario: No attack from across the room
- **WHEN** the distance between the attacker's holding blade or claw and the victim's body is sampled at each frame of the impale, carry, stab and roar beats, once the hold has drawn her in
- **THEN** it never exceeds 0.25 m

#### Scenario: Blood starts on her
- **WHEN** any spray, spurt or chunk is thrown during a `mauled` kill
- **THEN** it starts within 0.4 m of the victim's body

## ADDED Requirements

### Requirement: The victim's voice follows the beats
A `mauled` kill SHALL let each beat name the victim's line or sound. In the R08 kill she SHALL scream as she is thrown,
cut off as she lands; whimper as she crawls; scream once at the down-stab; and make no voiced sound from the roar to the
end of the kill.

#### Scenario: Cut off by the landing
- **WHEN** her body lands from the toss
- **THEN** any line she is speaking stops within 0.2 s

#### Scenario: Silent on the blade
- **WHEN** the roar beat begins
- **THEN** no scream, whimper or word from her plays for the rest of the kill

### Requirement: The attacker holds the victim on its blade
While the attacker holds the victim, the held part of her body SHALL stay at the attacker's hand or claw, and the rest of her
body SHALL hang from that point. In the R08 kill she SHALL be held impaled through the torso on its blade during impale and
carry, and pinned on its blade by the back during stab and roar.

#### Scenario: Carried on the claw
- **WHEN** the attacker lifts her during the carry beat
- **THEN** the victim's torso stays within 0.1 m of the attacker's blade at every frame

#### Scenario: Raised for the roar
- **WHEN** the roar beat plays
- **THEN** the victim's torso stays within 0.1 m of the attacker's blade while the blade rises, and her body is lifted off the floor

### Requirement: Mauled kill beats play in their authored order
The R08 `mauled` kill SHALL play these beats in order: plead, beg, windup, impale, carry, toss, crawl, stab, roar, throw,
still. During plead the victim backs away and the attacker walks to her. The toss SHALL throw her off the attacker's blade
onto the floor; it SHALL NOT strike glass. Other `mauled` styles (such as the Stalker's) SHALL play their own authored
beats in the order their data lists them. As with other kinds, a sequence step SHALL be able to start when each beat
begins.

#### Scenario: Beat order
- **WHEN** the R08 kill runs from start to end
- **THEN** the beats begin in the order plead, beg, windup, impale, carry, toss, crawl, stab, roar, throw, still

#### Scenario: Tossed onto the floor
- **WHEN** a toss event names a floor mark and a flight time
- **THEN** the victim's body leaves the attacker's hold, follows an arc to that mark over that time, never moving more than 0.5 m between two frames, and rests on the floor there
- **AND** her landing counts as an impact: her voice is cut and a sequence step waiting on the impact runs within the same frame

#### Scenario: Script reacts to an impact
- **WHEN** an impact lands
- **THEN** a sequence step waiting on that impact runs within the same frame

#### Scenario: Another mauled style
- **WHEN** a Stalker `mauled` style lists the beats freeze, strike, pin, still
- **THEN** they begin in that order, each when the one before it ends


### Requirement: The view to her stays clear
Until the throw beat, no blood on the centre pane SHALL cover the straight line from the middle of the viewing strip to the
victim's head where she lands from the toss and where she crawls. Gore SHALL stop at the pane's own face and never show on
the player's side.

#### Scenario: Watching the crawl
- **WHEN** the player looks through the centre pane at her from the viewing strip during the crawl and the stab
- **THEN** her head and the attacker's arm are not hidden by blood on the glass

#### Scenario: Nothing on Jay's side
- **WHEN** any blood is thrown during the R08 kill
- **THEN** none of it appears on the corridor side of the medbay glass

## REMOVED Requirements

### Requirement: The view to the slam stays clear
**Reason**: There is no slam. The view to her is kept clear by "The view to her stays clear" below.
**Migration**: "The view to her stays clear".


### Requirement: Mauled kill beats play in order
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "Mauled kill beats play in their authored order".

### Requirement: The attacker holds the victim
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "The attacker holds the victim on its blade".

### Requirement: The victim's voice worsens with each beat
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "The victim's voice follows the beats".
