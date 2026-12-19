## ADDED Requirements

### Requirement: Priya can die on the first shot
Laundry SHALL contain the only live campaign encounter with Priya. Her existing human voice fragments SHALL give way to a lunge if Jay hesitates. Damage SHALL interrupt her and a direct headshot SHALL kill her immediately.

#### Scenario: Take the initiative
- **WHEN** Jay circles the hanging uniforms from ud_laundry in the browser and fires before speech finishes
- **THEN** the actual enemy takes damage, a lethal head hit ends the fight, machinery continues and a single accessible card drops

### Requirement: The card survives the fight
The drop SHALL survive reload until collected. Jay SHALL use the card to reach Operations and restore lift power once.

#### Scenario: Survive
- **WHEN** Jay waits at ud_laundry in the browser
- **THEN** Priya attacks, defeat ends her appearances, Okafor reacts and the card enables the service route without another fight with Priya

## REMOVED Requirements

### Requirement: Okafor guides Jay to the Plant Room
**Reason**: The fight moves to Laundry.
**Migration**: Keep completed progress and use the new route for unfinished visits.

### Requirement: A pursuit interrupts the route to Operations
**Reason**: The service route opens with the recovered card.
**Migration**: Keep completed progress and use the new route for unfinished visits.

### Requirement: The last human eye and the card
**Reason**: Defeat is final in Laundry.
**Migration**: Keep completed progress and use the new route for unfinished visits.
