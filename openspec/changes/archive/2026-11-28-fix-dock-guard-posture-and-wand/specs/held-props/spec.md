# Spec Delta

## ADDED Requirements

### Requirement: The scanning wand sits in the character's palm grip
When a character holds the scanning wand in any wand pose (`idle_wand`, `wand_attend`, `wand_up`, `wand_down`, `wand_place`, and character variants), the wand's handle SHALL sit against the character's right palm along the knuckle row, with the paddle extending forward past the thumb and index side rather than projecting straight out past the fingertips. For a body with finger bones, the grip frame SHALL be derived from that rig's own palm and knuckle joints without per-character offset tuning.

#### Scenario: Guard holds the wand
- **WHEN** the dock guard (`guard1`) holds `idle_wand`, `wand_up`, or `wand_down`
- **THEN** the wand's handle sits against his right palm along his knuckle row and the paddle extends past the thumb/index side

### Requirement: Fingers and thumb wrap a held scanning wand without entering it
For a character whose body has finger bones (including `guard1`), holding the scanning wand SHALL close the fingers and opposing thumb around the wand handle. Every finger and thumb phalanx SHALL curl inward toward the palm without bending backwards, SHALL stay outside the wand's handle (allowing at most 3 mm of skin overlap), and the index, middle, ring, and thumb tips SHALL close within 1 cm of the handle's surface.

#### Scenario: Guard grips the wand cleanly
- **WHEN** the dock guard (`guard1`) has held `idle_wand` for 1 s
- **THEN** all finger and thumb phalanges curl inward around the handle with at most 3 mm penetration
- **AND** the index, middle, ring, and thumb tips each lie within 1 cm of the handle's surface
