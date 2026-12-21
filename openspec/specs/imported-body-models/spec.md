# imported-body-models Specification

## Purpose

Turns imported character models (rigged models and unrigged scans) into skinned game bodies whose limbs, neck, head and jaw move cleanly under the game's animation, posing and look-at.

## Requirements

### Requirement: Station crew can use individually assigned low-poly bodies
The nine selected bodies from the 20 NPC Characters Pack SHALL be available as explicit crew model overrides. Each SHALL retain its own diffuse map, map onto the shared skeleton, stand upright facing `-Z`, and keep its head and limb pieces within the crowd budget of fewer than 30,000 prepared triangles per body. They SHALL have no random spawn share.

#### Scenario: A crowd member has a model override
- **WHEN** a room or a shared location assigns a pack body to a crew member
- **THEN** the actor uses that body with its existing identity, placement and dialogue
- **AND** the assignment does not change the default body for other actors with the same look

#### Scenario: A fallen member of the Signals staff rises
- **WHEN** an inactive floor enemy takes over from the corresponding placed body
- **THEN** both appearances use the same model and clothing

### Requirement: Scan bodies move their arms without dragging the torso
A body built from an unrigged scan SHALL skin each arm (upper arm, forearm, hand) separately from the torso below the shoulder. No triangle SHALL join an arm-weighted vertex to a torso-weighted vertex, and arm and torso weights SHALL NOT blend below the armpit.

#### Scenario: Arms raised out to the side
- **WHEN** a scan body's upper arms are rotated 30° away from the body
- **THEN** every torso vertex below the armpit (horizontally closer to the spine than to the arm's bones) stays where it was in the rest pose
- **AND** no edge of 3 mm or longer stretches to more than 2.5 times its rest-pose length (the shoulder blend stretches a little; a fused seam stretched 5-10 times)

#### Scenario: Mixed weights confined to the shoulder
- **WHEN** the prepared body's triangles are checked for vertices with an arm weight between 0.15 and 0.85
- **THEN** every such vertex lies above the armpit (the shoulder blend)
- **AND** triangles touching such vertices make up no more than 3% of the body's triangles

#### Scenario: Intro poses
- **WHEN** a scan body (Ruiz) holds the `lean_back`, `lean_back_mug`, `idle_hips` or `talk_gesture` pose, or walks
- **THEN** neither arm pulls a sheet of coat, coveralls or tool belt away from the torso

### Requirement: Separated arm and torso surfaces are closed
Where a scan body's arm was fused to its torso, the body SHALL close the openings left on the arm's inner side and on the torso's side, using the colour of the cloth or skin around each opening, so that moving an arm never reveals a hole or the inside of the mesh.

#### Scenario: Opening under a raised arm
- **WHEN** a scan body raises an arm and the camera looks at the torso's side under it
- **THEN** the side shows the body's own cloth colour, with no hole and no see-through gap
- **AND** with the arms raised 30°, no open edge round the arms is wider than a scan crack (5 mm)

#### Scenario: Inner side of the arm
- **WHEN** the camera looks at the inner side of a raised arm
- **THEN** the sleeve or skin is closed and shows the sleeve's or skin's colour

### Requirement: The neck joint owns the neck
A scan body SHALL weight the skin between the collar and the underside of the jaw to the neck joint (blending into the head toward the jaw). The chest and spine joints SHALL carry no weight above the collar.

#### Scenario: Chest weight stops at the collar
- **WHEN** the prepared body's vertices above the collar line are checked
- **THEN** none carries chest or spine weight

#### Scenario: Neck has its own skin
- **WHEN** the vertices of the neck between the collar and the jaw are checked
- **THEN** each is weighted mostly to the neck joint, or to the neck and head together

### Requirement: The lower face moves with the head
A scan body SHALL weight the mouth, lips, chin and jaw line only to the head and jaw joints, so turning or nodding the head carries the whole face rigidly while the jaw still opens for speech.

#### Scenario: Look-at turn
- **WHEN** a scan body looks 40° to either side (the head turning 22° and the neck 8°, as the look-at does)
- **THEN** the mouth and chin turn with the rest of the face, and the lips keep their rest-pose shape

#### Scenario: Speaking
- **WHEN** the jaw opens for a spoken line
- **THEN** the lower lip and chin follow the jaw and the upper lip stays with the head

### Requirement: Every named character's body has finger and twist bones
Named characters SHALL have weighted finger bones (three per finger and two per thumb, or one per digit for fused fingers) and a twist bone in each forearm. Preparation SHALL add these bones to 24-bone scans. Unnamed crew and characters whose fused fists or gloves would tear MAY keep the simpler rig.

#### Scenario: Hands without individual finger joints
- **WHEN** a pack crew member or a character with fused fists or half-curled gloves such as Ruiz, Sung or Jay uses the simpler rig
- **THEN** the hand can follow the wrist without adding finger bones

#### Scenario: Rig check
- **WHEN** the prepared body of each named character with a hand rig is checked
- **THEN** each hand has finger bones carrying skin weight and each forearm has a twist bone carrying skin weight

#### Scenario: Fused scan fingers
- **WHEN** a scan body's fingers are fused into one surface
- **THEN** each finger's strip of the surface is weighted to its own finger bone, and curling a finger does not tear the surface (no edge of 3 mm or longer stretches to more than 2.5 times its rest length)

#### Scenario: Thumb and fingers on their own sides
- **WHEN** the prepared body of each named character with finger bones on both hands is checked in its rest pose
- **THEN** on each hand the thumb grows from the index side, and the index-to-pinky direction across the knuckles matches the other hand's, mirrored left to right (within 60°)
- **AND** curling the fingers of either hand closes them toward that hand's palm, never toward the back of the hand

### Requirement: A prepared body's hands rest toward the thighs
Hung in the game's rest pose, a named character's prepared body SHALL turn each palm toward its thigh, within 25°. A model bound with its forearms turned (for example around a prop it holds) SHALL be turned back when it is prepared, with the forearm skin following progressively from elbow to wrist so the wrist does not pinch.

#### Scenario: Okafor's clipboard bind pose
- **WHEN** Okafor's body, bound holding a clipboard with its forearms turned palm-forward, is prepared and hung in the rest pose
- **THEN** both palms face his thighs, so his clips play from that rest and he does not stand with his palms turned out

### Requirement: Fingers follow the character's hands
Finger bones SHALL follow the clip's finger track when the clip has one. Otherwise they SHALL take a grip from the hand's state: relaxed when empty, wrapped around a held prop (mug, pistol, clipboard, penlight), flat when the hand rests on a surface. Grip changes SHALL ease over at least 0.1 s.

#### Scenario: Holding a mug
- **WHEN** a character holds a mug in `lean_back_mug`
- **THEN** the fingers wrap the mug and none passes through it

#### Scenario: Empty hand at rest
- **WHEN** a character stands with empty hands
- **THEN** the fingers rest in a loose natural curl, not straight out

### Requirement: Every named character's hands move in their own way
Each named character SHALL have its own hand personality (tension, stiffness, finger fidget, resting curl) in its motion profile, and no two named characters SHALL share one. Generic crew SHALL get a seeded personality.

#### Scenario: Two characters at rest side by side
- **WHEN** Okafor and Hale stand idle with empty hands
- **THEN** Hale's fingers fidget more and rest tighter than Okafor's

### Requirement: Twist and spine segments share the motion
Twist bones SHALL take a share of their limb's roll (forearm twist about half of the hand's roll about the forearm), so the wrist does not pinch. Where a rig has more spine or neck segments than the shared skeleton, the bend SHALL be spread across them so the back and neck curve instead of kinking at one joint.

#### Scenario: Turning the hand over
- **WHEN** a hand rolls 90° about its forearm
- **THEN** the wrist keeps at least 70% of its rest-pose width (no candy-wrapper pinch)

#### Scenario: Leaning back on a multi-segment spine
- **WHEN** a body whose rig has three or more spine segments holds `lean_back`
- **THEN** each segment bends, and no single segment carries more than half of the total bend

### Requirement: Detail bones stay off the gameplay skeleton
Finger, twist and extra spine and neck bones SHALL only change how the body is skinned. Gore cuts, kills, hand and foot IK, look-at, collision and ragdolls SHALL keep using the shared 21-joint skeleton, and a severed limb SHALL take its detail bones with it.

#### Scenario: Severed forearm
- **WHEN** a named character's forearm is cut off
- **THEN** the severed piece carries its hand and fingers in their last pose, and the stump shows no stretched finger geometry

### Requirement: Secondary limbs never drive a primary limb joint
On an imported body, a limb that does not hang below one of the main arm or leg chains SHALL NOT move with that chain's joints, even if its bones carry names such as "hand", "wrist" or "finger". It SHALL ride the joint of the body part it grows from, rigidly unless the body gives that limb motion of its own, which then SHALL move it only relative to that body part. A primary joint's pivot SHALL come from a bone in that joint's own chain.

#### Scenario: Belly arms stay put while the blades lift
- **WHEN** the four-armed creature raises its blade arms (attack, slam, kill grip)
- **THEN** raising the blades does not carry its small belly arms with them: they stay rooted on the torso, and the skin around their roots shows no stretched geometry

#### Scenario: Blade hand pivots at the wrist
- **WHEN** the four-armed creature's body is prepared
- **THEN** each blade arm's hand joint sits at the end of that blade's forearm, not at belly height, and no belly-arm geometry belongs to a hand piece

#### Scenario: Ordinary rigs are unaffected
- **WHEN** any body whose hand and finger bones all hang below a forearm is prepared
- **THEN** its bones map to the same joints, with the same pivots, as before this rule

### Requirement: Rigid mechanical parts keep their shape
A rigid mechanical part of a named character's body, such as a plate or finger segment of a cybernetic arm, SHALL move with a single joint or finger bone and keep its shape in every pose. A part that runs across a joint, such as a cable, SHALL be able to bend, only near that joint.

#### Scenario: Heins bends her cyber arm
- **WHEN** Heins bends her cybernetic elbow 90 degrees
- **THEN** no rigid part of the forearm or upper arm changes any edge length by more than 2%
- **AND** only parts that run across the elbow bend, near the elbow

#### Scenario: Cyber fingers curl
- **WHEN** Heins closes her cybernetic hand into a grip
- **THEN** each finger segment turns at its joint without stretching

### Requirement: Exporter-prefixed mutant rigs map onto the shared skeleton
An imported rigged enemy model whose bones carry exporter prefixes such as `Bone_SM_` or `_guideBn_` SHALL map its pelvis, spine, neck, head, and all four limbs onto the shared 21-joint skeleton, straighten cleanly facing `-Z` even when bound mid-stride, and preserve severable limb pieces with hit capsules. Unweighted helper bones, such as a `null_` bone sitting on a spine joint, SHALL stay off the gameplay skeleton so every spine segment keeps its length.

#### Scenario: Rusher mutant model prepares cleanly
- **WHEN** the compressed `rusher` GLB model is prepared
- **THEN** every required joint (`pelvis`, `spine`, `chest`, `neck`, `head`, and left/right upper arms, forearms, hands, thighs, shins, and feet) is mapped and stands facing `-Z`
- **AND** every limb has mesh pieces and stays within the crowd triangle budget (< 30,000 triangles)
- **AND** existing imported body models map to the exact same joints and pivots as before

### Requirement: Heins' textures match the cast's resolution
No texture in Heins' body model SHALL be larger than 1024 px on either side, the size the other cast bodies' maps are mostly made at. Her mesh SHALL keep every triangle of its source.

#### Scenario: Rebuilding Heins from her source download
- **WHEN** Heins' body is built from the source model, whose textures are up to 4096 px
- **THEN** every colour and normal map in the built model is at most 1024 px on each side
- **AND** the built model has the source's triangles, plus the caps closing the cuts

### Requirement: Jay's body keeps its source's look in one material
Jay's body SHALL be built from the soldier model's four materials as one material whose colour and normal maps hold every source texture. The colour map SHALL keep the source's texel density, since the body is seen from centimetres away, and repeating textures SHALL still repeat seamlessly.

#### Scenario: Rebuilding Jay from his source download
- **WHEN** Jay's body is built from the source model (four materials, colour maps of 512 and 1024 px, two of them repeating once across their surface)
- **THEN** the built body has one material, a 2048 px colour atlas and a 1024 px normal atlas
- **AND** the sleeves and helmet, whose textures repeat, show no seam or smear where the repeat wraps

#### Scenario: Mesh detail
- **WHEN** the built body is compared with the source
- **THEN** no surface has moved by more than 0.4 mm, and the body has at most 15,000 triangles

### Requirement: Jay's eyes are at the player's eye height
Jay's body SHALL stand 1.85 m to the top of his helmet, so that his eyes are at the player camera's 1.7 m eye height.

#### Scenario: Standing under the camera
- **WHEN** Jay's body stands at the player's feet in its rest pose
- **THEN** its eyes are within 3 cm of the player's 1.7 m eye height

### Requirement: Jay's neck gaiter turns with his head
The neck gaiter and helmet SHALL carry no chest or spine weight above the collar, within 8 cm of the neck's axis (the gaiter puts the neck's surface 6-8 cm out, where a bare neck's is within 4.5 cm).

#### Scenario: Neck check
- **WHEN** Jay's prepared body is checked like the other scan bodies' necks, with an 8 cm column
- **THEN** no vertex in the column carries chest or spine weight, and the lower face moves only with the head and jaw

### Requirement: Ruiz's empty right hand retains its shape from every exposed angle

Ruiz's right hand SHALL show a rounded palm and curled fingers with continuous skin detail where the toolbox handle used to pass through her grip. The hand SHALL retain this shape through her existing gestures.

#### Scenario: Episode 1 checkpoint arm raise

- **WHEN** the player watches Ruiz from the booth in the Episode 1 Docking Ring and arrivals browser check during `intro_shift_change`, from her greeting through raising and lowering her arms
- **THEN** the visible hand keeps a rounded silhouette without a flat cut face, a hole, or any remaining handle
- **AND** the cuff meets the wrist without a visible gap as the hand rotates

#### Scenario: Both hands in the cast motion sandbox

- **WHEN** the viewer follows Ruiz's hands from the palm, edge and back in the talk and walk columns of `/sandbox/cast-motion.html`
- **THEN** the repaired area follows the surrounding skin in colour and shading without a uniform patch or stretched streak
- **AND** both hands stay joined to their cuffs without visible tears or fragments of the tool belt moving with them

### Requirement: Sung's moving sleeve reveals continuous coat fabric

Sung's right sleeve and coat SHALL keep distinct contours below the armpit as his arm swings. The exposed inner sleeve and coat side SHALL show cloth detail continuous with their respective surroundings.

#### Scenario: Sung approaches the checkpoint

- **WHEN** the player watches Sung step forward, speak and walk past the booth in the Episode 1 Docking Ring and arrivals browser check
- **THEN** the sleeve moves with the arm while the coat follows the torso, without a wedge of stretched cloth between them

#### Scenario: Inside of the sleeve in motion

- **WHEN** the viewer observes Sung from the side and rear in the walk and talk columns of `/sandbox/cast-motion.html` as his right arm swings away and returns
- **THEN** both exposed surfaces remain closed and shaded as fabric, without a flat strip, a see-through gap or an exposed interior
- **AND** the shoulder bends continuously as the elbow changes direction
