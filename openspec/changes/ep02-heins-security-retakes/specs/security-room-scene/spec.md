## MODIFIED Requirements

### Requirement: Heins's radio call comes over the credits
Seven seconds after the cut to black, with the first headline card showing and the room off screen, Heins SHALL call again over the desk radio. She SHALL still sound worried after "...Danny?" as she quietly asks Novak to get the spare card. No one SHALL answer. Only the opening move along the desk SHALL have speech before the credits. The hold on the hand and the zoom on Priya SHALL have none.

#### Scenario: Over the credits
- **WHEN** the first headline card has been showing for about 5 s in the Episode 2 `jay_ending` browser check
- **THEN** the desk radio squelches and Heins says "We're on Car B, coming to you. Get the spare card out of the safe." Her voice stays low and strained through the request, which finishes over TAG FM 1 with the room off screen.

#### Scenario: Nothing said before the credits
- **WHEN** the pre-credits shots after the opening move play in the `jay_ending` browser check
- **THEN** only TAG FM 1 is heard

### Requirement: Heins hails Novak during the opening pan
As the camera tracks along the desk, Heins SHALL radio "Novak, I repeat, we're headed to Security for the access card. I repeat, headed to Security for the access card. Novak, what's your status?" Her steady voice SHALL soften with worry on the question. After about two seconds without a reply she SHALL say "...Danny?" more quietly. Both calls SHALL finish before the cut to black. The shot MAY gain whole bars of TAG FM 1 to cut on a downbeat.

#### Scenario: Before the credits
- **WHEN** the camera moves along the desk in the Episode 2 `jay_ending` browser check
- **THEN** the desk radio squelches and Heins lowers her voice on the last "Novak". The full status question is clear over the static. After a pause with no answer she says "...Danny?" and both calls finish before the cut to black on a downbeat.
