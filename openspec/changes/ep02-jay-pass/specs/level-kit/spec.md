# Spec Delta

## ADDED Requirements

### Requirement: A prop shown by a flag is used only while shown
A prop with `shownWhen` or `hiddenWhen` that the player can use (an `[E]` prompt) SHALL offer its prompt only while it is
drawn.

#### Scenario: A paper that is not there yet
- **WHEN** a `document` prop is `shownWhen` a flag that is not set, and the player aims at where it would lie
- **THEN** no prompt shows, and once the flag is set and the prop drawn the prompt shows

### Requirement: The TAG case prop
A `tag_case` prop SHALL be a small hard case with a TAG plate on its lid, closed or open (`open`), its foam with or
without an object in its cut-out (`empty`), and its tamper seal across the latch intact or cut (`seal`). It SHALL offer
no prompt.

#### Scenario: Open, empty, its seal cut
- **WHEN** a level places `tag_case` with `open`, `empty` and `seal: cut`
- **THEN** its lid stands back, the foam's cut-out is bare, and the seal's two ends hang apart

### Requirement: A smouldering fire
A `fire` prop with `flames: false` SHALL draw no flames, only thin smoke rising from the floor to the ceiling and a dim
ember glow.

#### Scenario: After the fire
- **WHEN** a burnt-out room has smouldering `fire` props
- **THEN** smoke rises from them with no flame showing

### Requirement: A tipped chair
A `chair` with `tipped: true` SHALL lie on its back on the floor, with a low collider.

#### Scenario: A wrecked desk
- **WHEN** a desk's chairs are placed `tipped`
- **THEN** they lie on the floor and the player can step around them
