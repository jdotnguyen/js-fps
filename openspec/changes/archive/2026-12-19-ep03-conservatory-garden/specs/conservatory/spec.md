## ADDED Requirements

### Requirement: Garden paths and furniture fit the clearing

The stone walks SHALL join the circular clearing continuously. The planting, seating, café and potting shed SHALL leave the paths usable and show contact with their supporting surfaces.

#### Scenario: Following the side walks
- **WHEN** Tomas walks into the circle from either side in the `conservatory` browser check
- **THEN** paving meets the circle without a strip of exposed soil
- **AND** light filters through spreading branches over the path while moss, exposed roots and flower beds stay clear of his route

#### Scenario: Visiting the café and shed
- **WHEN** Tomas inspects the terrace and workbench at walking height in the `conservatory` browser check
- **THEN** café chairs face their tables, benches open onto usable standing space and the trowel and watering can rest on the worktop
- **AND** furniture and tools cast shadows on the surfaces beneath them

#### Scenario: Viewing the garden studies
- **WHEN** the player opens The Window Bench, The Potting Shed or The Café Terrace in the Episode 3 title gallery browser check
- **THEN** each study has its own preview, full image, caption and accessible description, including earlier ideas that no longer appear in the playable garden

### Requirement: Giles makes both calls from the bench

Giles SHALL turn and sit on the bench before drawing his radio. He SHALL hold it at his mouth for both unanswered calls and put it away before rising. The player SHALL retain control throughout.

#### Scenario: Watching Giles sit and stand
- **WHEN** Tomas stays near the bench for the full exchange in the `stairwell_top` browser check
- **THEN** Giles faces out into the clearing, steps back, braces and settles on the seat with both soles on the paving
- **AND** he shifts his weight forward and stands before walking away

#### Scenario: Hearing the two hails
- **WHEN** Giles calls Heins and then tries Jay and Heins in the `conservatory` browser check
- **THEN** one handset follows his hand from his belt to his mouth and stays raised through the second hail
- **AND** static follows each unanswered hail through the handset
- **AND** Tomas and Giles speak locally after the radio comes down, with Giles using “she” for Heins in both audio and subtitles

#### Scenario: Following the HUD through the garden
- **WHEN** Tomas stays until the exchange ends
- **THEN** `obj_cons_follow` gives way to `obj_cons_exit` at the north door without a second active garden objective
- **AND** entering the airlock clears the garden target even if Tomas left before the first call

#### Scenario: Interrupting the exchange
- **WHEN** Tomas walks ahead during a hail or restores a checkpoint while Giles is seated in the `conservatory` browser check
- **THEN** no abandoned handset, seat shadow or delayed hail remains after departure or restore
- **AND** Giles can follow Tomas without completing the remaining lines
