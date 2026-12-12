# concept-art Specification

## Purpose

Players can browse concept art by episode from the title menu, including work for upcoming episodes, without starting a game or changing a save.

## Requirements

### Requirement: Concept Art on the title menu

**Concept Art** SHALL list episodes with a nonempty art catalogue in episode-number order, regardless of release or completion status. The list SHALL warn about spoilers before the player opens a collection. Each entry SHALL show the episode number, title, cover and image count.

#### Scenario: Browsing on a fresh profile
- **WHEN** the player opens Concept Art in the title gallery check in `docs/PLAYTEST.md`
- **THEN** the spoiler notice and available collections appear, including Coming soon episodes
- **AND** selecting a collection opens its first image without a radio call, slot choice or change to progress

### Requirement: Episode-owned catalogues

Each participating episode SHALL supply an ordered `conceptArt.json` alongside its manifest and a `cover.webp` in its own `concept-art` asset directory. Each entry SHALL provide a title, caption, descriptive alt text and a distinct image path in that directory.

#### Scenario: An episode supplies a catalogue
- **WHEN** an episode gains a catalogue, cover and images
- **THEN** its collection uses the manifest's number and title, and browsing follows the catalogue order

#### Scenario: An episode has no catalogue
- **WHEN** an episode supplies only its New Game card
- **THEN** it has no entry in Concept Art

### Requirement: Pictures load on demand

The title SHALL defer the gallery and its catalogues until Concept Art is chosen. Opening the list SHALL fetch only covers for previews. Full images SHALL load as they are viewed. A failed cover or image SHALL leave navigation usable.

#### Scenario: Opening the collection list
- **WHEN** the title gallery check starts with an empty browser cache and the player opens Concept Art
- **THEN** no gallery pictures load before selection and no full image loads until the player opens a collection

#### Scenario: Missing artwork
- **WHEN** a cover fails to load
- **THEN** the collection remains selectable by its text
- **WHEN** an individual image fails to load
- **THEN** the viewer reports that the image is unavailable and the player can move to another image or go back

### Requirement: Browse and enlarge artwork

The viewer SHALL fit the whole image without cropping, show its title, caption and position in the collection, and expose its alt text. Previous and Next buttons, left and right arrow keys, and horizontal controller navigation SHALL wrap within the selected episode. Activating the image SHALL enlarge it and hide the surrounding controls.

#### Scenario: Wrapping within an episode
- **WHEN** the player moves left from the first picture in the title gallery check
- **THEN** the last picture appears with its own title, caption and position
- **AND** moving right returns to the first picture

#### Scenario: Returning from an enlarged picture
- **WHEN** the player changes pictures while enlarged and activates the image again or presses Escape or controller B
- **THEN** the captioned viewer shows the current picture
- **AND** backing out again focuses the collection that was open, and Back from the collection list returns to the title
