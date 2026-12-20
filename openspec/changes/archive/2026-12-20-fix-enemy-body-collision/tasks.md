# Tasks

## 1. Reproduce the cabinet collision

- [x] 1.1 Extend `src/world/labWingFights.test.ts` using one shared headless slice01 build and the shipped model from `bladeTestKit.ts`. Set up the case in the design, injure the leg with the normal hit path and check head, torso and pelvis clearance every step. Verify `npm test -- ep01 src/world/labWingFights.test.ts` fails on penetration before the fix.
- [x] 1.2 Add the cabinet check to `docs/PLAYTEST.md`. On a private `npm run playtest:serve -- ep01` copy, use `/?level=slice01&debug&slot=scratch&nosplash&jump=r06`, draw the hunter beside the electrical cabinet, shoot its legs and circle the corner. Record where the body and shots disappear.

## 2. Keep the injured body outside solids

- [x] 2.1 Implement the shared swept clearance query for connected body volumes. Add focused tests beside it for a stationary root, rotation past a thin barrier, two adjoining faces, floor support, disabled doors and player-only blockers. Run the new file with `npm test -- ep01` followed by its path.
- [x] 2.2 Integrate the query with the leg-loss transition, normal movement, separation and pushes. Keep the corrected pose and hit regions synchronized and clear previous samples on reset. Cover crawl and drag with the procedural body and the shipped hunter. Run `npm test -- ep01 src/ai/enemy.test.ts src/world/labWingFights.test.ts` and verify clearance even when the camera looks away.
- [x] 2.3 Check blocked attacks, unobstructed bites and squad latches, plus clear and occluded weapon rays against the corrected pose. Extend the combat tests and run `npm test -- ep01 src/ai/enemy.test.ts src/ai/hunt.test.ts`. Preserve weapon damage and hunter health.

## 3. Recover and finish the fight

- [x] 3.1 Connect blocked movement to steering and path recovery. Exercise pursuit around a prop and through a reopened door in `src/ai/enemySim.test.ts`. Require a reachable target to come within attack range without a cull and retain existing unreachable-enemy checks. Run `npm test -- ep01 src/ai/enemySim.test.ts`.
- [x] 3.2 Add a second R06 run in `src/world/labWingFights.test.ts` that finishes the injured hunter with normal pistol hits. Require a death and exactly one group clear, without a forced shove or cull. Run `npm test -- ep01 src/world/labWingFights.test.ts`.
- [x] 3.3 Repeat the private R06 cabinet check after rebuilding, with default settings and `&physics=off`. Check the fall, turn, pursuit, visible hits and bypass through the door opening. Check the peaceful `&jump=r11` Power Bay scene and the `&jump=r09` flooded tunnel fight for regressions, then stop the server and close the browser. Run `npm run typecheck` and `openspec validate fix-enemy-body-collision --strict`.
