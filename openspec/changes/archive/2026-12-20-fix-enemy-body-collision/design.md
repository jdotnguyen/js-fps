# Design

## Context

`Enemy.commit` and `Enemy.push` use a 0.3 m radius around the feet. `EnemyDirector` shifts the separation circle towards a crawler’s head for interactions with actors, then removes that offset before world collision. The fall itself moves the head and chest even when the motor stays still. The cabinet already has a solid box. `fireShot` correctly limits its ray to the nearest solid.

A controlled headless reproduction used the shipped hunter in slice01 at x/z (0.40, 32.10), facing +X, with Jay at (1.20, 33.20). Damage to the left thigh started a fall. Over six seconds at 60 Hz the head or chest joint was inside the cabinet on 147 steps. The chest reached about 42 cm inside. These figures describe the failing setup, not acceptance thresholds.

## Goals / Non-Goals

Keep one authoritative body position for movement, aiming and rendering. Bound work per fixed step and reuse the existing enemy collision query with optional physics on or off. Leave standing navigation, scripted actors, loose limbs and settled corpses alone. Full contact simulation for individual fingers and blades is outside this change.

## Decisions

### D1. Follow the living body through the fall

Keep the motor responsible for ground support, gravity and root movement. Add a shared clearance check using short, connected volumes along the pelvis, chest and head, sized from the rig. Check the actual pose as soon as leg damage starts a fall and throughout crawl and drag. A larger standing cylinder would block narrow routes and still miss changes in posture. A separate rigid body would make combat depend on the optional physics backend.

### D2. Resolve changes in pose as well as position

Record the last clear body samples. Check the swept space to the proposed samples against nearby enabled enemy solids, including turns in place and pushes outside normal steering. Respect vertical overlap and floor support. Subdivide large turns to cover the arc. Use bounded iterations and reusable scratch storage. Checking just the final points could miss a thin panel.

After actor separation and motor movement, evaluate the animated pose once. Slide along the contact surface or back off through the motor, checking that any correction also clears adjacent solids and the target’s feet. Where translation alone cannot fit a fall, redirect it towards free floor or limit the blocked rotation. Retain a safe pose when no correction fits. Synchronize the motor, model, world transforms, hit volumes and attack origin before combat queries. Avoid advancing animation or triggering events twice. Clear saved samples on removal, reset or explicit relocation.

### D3. Navigate around the obstruction

Feed blocked motion into the existing progress, sidestep and path refresh logic. Measure actual progress towards clear floor so oscillation against a corner cannot keep a stale path alive. Use the existing target separation and latch limits. Check the path from the attacking mouth or hand to the target before contact. Preserve shot occlusion, damage and the unreachable-group timers. Moving the cabinet or allowing bullets through it would leave the same failure at the next obstacle.

## Risks / Trade-offs

- A correction against one face can push the body through another. Exercise inside corners, thin panels and pushes with a second actor nearby.
- Camera distance or a missing model can change pose sampling. Check both the shipped model and procedural fallback, including a camera away from the fight.
- A movement fix can mask a stalled encounter. Require pursuit and a normal kill in separate runs and reject any cull. Retain the existing unreachable fixtures as controls.

## Migration Plan

No persisted state changes. Ship the shared check with its integration and regression tests. Reverting the movement changes restores the previous behavior without altering levels or saves.
