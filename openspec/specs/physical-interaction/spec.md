# physical-interaction Specification

## Purpose

Defines how the player and the world act on physical bodies: walking into debris, props that are allowed to move, and scripted kills knocking loose objects over.

## Requirements

### Requirement: The player pushes loose bodies
With physical interaction on, the player's movement SHALL push severed pieces and small dynamic props aside. The pieces SHALL NOT slow, block or lift the player.

#### Scenario: Walking through limbs
- **WHEN** the player walks over a severed arm on the floor
- **THEN** the arm is nudged aside and the player's speed and height are unchanged

### Requirement: Only named props move
A prop SHALL be dynamic only when its level or kit data marks it as dynamic. Every other prop SHALL keep its authored static colliders. A dynamic prop's movement SHALL NOT block any path the level's walk tests require.

#### Scenario: Unmarked prop
- **WHEN** a shotgun blast hits a cabinet not marked as dynamic
- **THEN** the cabinet does not move

#### Scenario: Trolley pushed into a doorway
- **WHEN** a dynamic trolley is pushed into a doorway on a required path
- **THEN** the player can still pass, either by pushing it through or because it cannot fill the doorway

### Requirement: Lab B is furnished with loose lab objects
Lab B SHALL have a loaded prep cart standing on Dr. Voss's way to the gallery glass, loose glassware and instruments on the bench beside her, and glassware and instruments on its other benches. The objects SHALL be visible from the gallery whether or not physics is on.

#### Scenario: Seen from the gallery with physics off
- **WHEN** the player looks into Lab B before the kill with every physics feature switched off
- **THEN** the loaded cart and the objects on the benches are there, standing still

#### Scenario: At rest before the kill
- **WHEN** Lab B has been loaded with physical interaction on and nothing has touched it
- **THEN** every loose object is still where it was placed, with none sunk, jittering or fallen

#### Scenario: Her bench
- **WHEN** Lab B loads with physical interaction on
- **THEN** the glassware and instruments on the bench beside Voss are loose objects

### Requirement: Scripted kills knock loose objects over
During her kill, Dr. Voss SHALL sweep the bench beside her clear and pull the prep cart over, each at an authored moment of her run. The cart SHALL go over on the same frame of the kill on every run, whether or not physics is on. With physical interaction on, the swept and spilled objects SHALL fall by physics; with it off they SHALL appear at authored resting spots at the moment they would be thrown. A kill that is restored or skipped SHALL leave the cart and those objects at their resting spots and move nothing.

#### Scenario: Played kill
- **WHEN** the Voss kill plays with physical interaction on and she sweeps the bench and pulls the cart
- **THEN** the bench glassware and the cart's load are thrown or topple, and land on the floor or furniture without passing through it or the glass

#### Scenario: The cart on its frame
- **WHEN** the kill plays once with physics on and once with every physics feature off
- **THEN** the cart starts going over at the same time after Okafor's question ends in both runs, to within one frame, and comes to rest in the same pose

#### Scenario: Physics off
- **WHEN** the kill plays with every physics feature switched off
- **THEN** at the sweep and at the cart's fall, the swept and spilled objects appear at their authored resting spots and stay there

#### Scenario: Restored kill
- **WHEN** the level is restored from a checkpoint taken after the kill
- **THEN** the cart and the swept objects lie at their resting spots, and no loose object is moved by the restored kill

#### Scenario: Restart before the kill
- **WHEN** the player restarts from a checkpoint taken before the kill
- **THEN** every loose object is back where it was placed

### Requirement: Loose objects never block movement
A loose object SHALL NOT be an obstacle to the player, squad or enemies, standing or fallen, and SHALL NOT delay a scripted walk.

#### Scenario: Fallen objects on her path
- **WHEN** objects lie on the floor between Dr. Voss and the glass
- **THEN** she reaches the glass as she does with physics off

### Requirement: Loose objects are heard when they hit something
A loose object SHALL make a sound suited to what it is when it is struck or lands, from where it is, louder for a harder hit. Many objects hitting at once SHALL stay within a fixed number of sounds. Objects at rest, a room settling as it loads, a restored kill and a restart SHALL be silent. A scripted crash SHALL play one designed sound at its scripted time, and the impacts of the objects it throws SHALL play quieter beneath it.

#### Scenario: The cart goes over
- **WHEN** Dr. Voss pulls the cart over
- **THEN** one designed cart crash plays from the cart at the scripted moment, and the glassware it spills is heard clinking more quietly, from where it lands

#### Scenario: Quiet room
- **WHEN** the room loads, or a save made past the kill is loaded
- **THEN** no impact sound plays

#### Scenario: Physics off
- **WHEN** the cart goes over with every physics feature switched off
- **THEN** the designed cart crash still plays at the scripted moment

### Requirement: Scripted impacts throw loose objects
With physical interaction on, a kill's impact SHALL be able to throw the loose objects within a set reach of it,
upward and away from the impact, with an authored strength. Each impact SHALL throw each object at most once. A kill
that is skipped or restored SHALL throw nothing.

#### Scenario: Impact throws what is near
- **WHEN** a kill impact with a 0.6 m reach lands beside three loose objects 0.3 m away and one 1 m away
- **THEN** the three near objects are thrown upward and away from the impact, and the far one does not move

#### Scenario: Stronger impact throws further
- **WHEN** the same object is thrown by an impact of strength 1 and, in another run, of strength 2
- **THEN** it travels further from the impact in the second run

#### Scenario: Skipped kill
- **WHEN** a kill with impacts is skipped
- **THEN** no loose object is thrown by its impacts

### Requirement: A scripted pose can be given to loose objects
A skipped or restored kill SHALL be able to put named loose objects at authored resting poses, so the scene shows its
aftermath. The objects SHALL then rest there without moving, whether or not physics is on, until something knocks
them.

#### Scenario: Skipped scene
- **WHEN** a kill that authors resting poses for its loose objects is skipped with physical interaction on
- **THEN** each named object is at its authored pose and stays still

#### Scenario: Physics off
- **WHEN** the same kill is skipped with every physics feature switched off
- **THEN** each named object is drawn at its authored pose

### Requirement: Breakable vent grates and service panels fall under physics
A breakable ceiling vent grate or recessed wall service panel SHALL stay flush in its frame until torn loose (`fallen`). With physical interaction on, tearing it loose SHALL release it as a loose rigid body with an outward/downward blast impulse, metal collision sounds, and underfoot player pushing, without blocking movement or navmesh. With physics off it SHALL fall via ballistic fallback, and on `instant: true` it SHALL snap silently to rest on the floor.

#### Scenario: Grate blasted loose with physics on
- **WHEN** a `ventState` step sets a ceiling vent or wall service panel to `fallen` with physical interaction enabled
- **THEN** the grate or panel detaches as a loose rigid body, tumbles onto the floor or nearby geometry with metal impact clatter, and can be nudged underfoot without impeding player movement

#### Scenario: Grate blasted loose with physics off
- **WHEN** a `ventState` step sets a ceiling vent or wall service panel to `fallen` with every physics feature switched off
- **THEN** the grate or panel falls smoothly via its ballistic fallback to its resting spot on the floor

#### Scenario: Instant restore or skip
- **WHEN** a checkpoint restore or sequence skip sets a ceiling vent or wall service panel to `fallen` with `instant: true`
- **THEN** the grate or panel appears at rest on the floor with no physics impulse and no impact sound

### Requirement: A creature's body pushes loose objects aside
With physical interaction on, a live hunting creature's body SHALL push loose objects and severed pieces out of its way as it moves, harder the faster it moves. The objects SHALL NOT slow, block, lift or turn the creature. Each push SHALL be heard as the object's own impact sound. With physical interaction off, the creature SHALL move as it did before.

#### Scenario: Running through spilled cargo
- **WHEN** the Stalker charges through crates and drums spilled on the floor
- **THEN** the crates and drums are shoved aside from its path and clatter, and no object stays inside its body
- **AND** the Stalker's speed and path are the same as without the objects

#### Scenario: Walking past a loose canister
- **WHEN** the prowling Stalker passes a loose canister lying in its path
- **THEN** the canister is nudged aside and rolls, more gently than when it runs

### Requirement: A creature's claw swings throw loose objects
With physical interaction on, each claw swing of a creature's flail SHALL throw the loose objects within reach of that claw, along the direction of the swing and upward, each object at most once per swing. Objects latched to a shelf SHALL be released when thrown. With physical interaction off, the flail SHALL play the same without moving any object.

#### Scenario: Clawing a stocked shelf
- **WHEN** the Stalker's flail swings its right claw across a shelf holding latched crates
- **THEN** the crates within the claw's reach are released and thrown in the direction of the swing
- **AND** the crates out of reach stay on the shelf until something else moves them


### Requirement: A scene can throw, tip or roll a named prop
A sequence step SHALL be able to throw, tip or roll a named movable prop (such as a cart) from a given direction with
an authored strength. With physical interaction on, the prop SHALL move as a physical body and come to rest where it
lands. With every physics feature off, it SHALL play a scripted tumble to an authored resting pose.

#### Scenario: Physics on
- **WHEN** a scene throws a cart sideways with physical interaction on
- **THEN** the cart is knocked over, tumbles and rolls, and settles where physics leaves it

#### Scenario: Physics off
- **WHEN** the same step runs with every physics feature off
- **THEN** the cart tips and rolls along a scripted path to its authored resting pose

### Requirement: A thrown prop is placed silently on skip or load
A skipped scene or a restored checkpoint SHALL place a prop a scene throws at its resting pose, with no motion and no
sound. A scene SHALL never throw a prop while it overlaps the player.

#### Scenario: After a load
- **WHEN** a checkpoint after the throw is loaded
- **THEN** the cart is already lying at its resting pose and makes no sound

#### Scenario: The player beside the cart
- **WHEN** a throw step runs while the player stands overlapping the cart
- **THEN** the cart is not thrown, and the scene carries on
