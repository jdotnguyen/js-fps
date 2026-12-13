# level-kit Specification Delta

## MODIFIED Requirements

### Requirement: Cracked glass stays on its pane
A `glass_cracks` overlay SHALL render pane-wide procedural laminated safety-glass fractures (impact hubs with jagged stress fractures, connecting craze webs, multi-layer depth parallax, and Fresnel internal-reflection edges). Every fracture SHALL lie strictly inside the pane rectangle without reaching the frame, sill, header, or wall. It SHALL stay hidden while `intact`, support progressive `glass:set` states (`intact`, `hairline`, `cracked`, `critical`, `shattered`, `breached`), and reset to `intact` on `level:reset`.

#### Scenario: The cracked observation glass
- **WHEN** the player looks at a cracked glass partition from either side
- **THEN** the cracks are on the glass and inside its frame, and the wall above and below the window is clean

#### Scenario: Close up
- **WHEN** the player walks up to the cracked pane
- **THEN** the cracks show depth and catch the light like the cracks on the medbay glass where Priya died

#### Scenario: Every fracture stays strictly inside the pane rectangle
- **WHEN** `glass_cracks` builds overlays across pane sizes and seeds for every non-intact state (`hairline`, `cracked`, `critical`, `shattered`)
- **THEN** every generated fracture mesh and mark corner lies wholly within the pane rectangle with zero overhang onto the surrounding frame, sill, header, or wall

#### Scenario: Progressive states and reset
- **WHEN** `glass:set` transitions a `glass_cracks` overlay through `hairline` -> `cracked` -> `critical` -> `shattered` -> `breached` and then `level:reset` fires
- **THEN** each state displays only its stage's geometry (with `breached` hiding the intact pane overlay cleanly) and `level:reset` restores the overlay to hidden `intact`

#### Scenario: Large ocean and vault panes look fractured up close
- **WHEN** the player inspects `H02_hale_booth`'s ocean window during `?jump=relay_climax` or `W5b`'s Juggernaut vault glass in the browser
- **THEN** connected stress fractures span the glass with Fresnel specular ridges and laminated depth, catching room and ocean lighting without repeating isolated circular stamps
