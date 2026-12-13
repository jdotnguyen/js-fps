# Tasks

## 1. Security Hall and local kit

- [x] 1.1 Add `src/world/kit/upperOffice.ts` with `UPPER_OFFICE_PIECES` and unique `ud_office_` IDs for central registration. Check the export by importing it in the focused kit test.
- [x] 1.2 Dress U04 with the B1 enamel panels, framed signs, pipework, rail, fixtures and contrasting pools of light. Keep all three openings clear. Check the new trim adds no blocking volumes in `src/world/kit/upperOffice.test.ts` and review B1 at `ud_security` and `ud_quarters` in the coordinated browser pass.

## 2. Watch desk and safe

- [x] 2.1 Build the enamel watch desk and cabinet around the existing feed interfaces. Cover desk collision compatibility and dynamic feed identity in `src/world/kit/upperOffice.test.ts`. Run `npm test -- ep04 src/world/kit/upperOffice.test.ts`.
- [x] 2.2 Fit U05 with the workstation, duty board, clock, lighting and finishes. Retain the safe, locker, radios, chair, evidence and encounter clearances. Review the room from the locker end at `ud_security` against B2 and the Episode 2 staging, including the failed screens and correct hinge and reader sides.

## 3. Integrated review

- [x] 3.1 Once central registration lands, run `npm test -- ep04 src/app/upperOpening.test.ts src/world/upperDeck.test.ts` to check progression, level assembly and route connectivity.
- [x] 3.2 In the coordinated private Episode 4 browser pass, compare B1 and B2 at player height and off axis on Low and High. At `ud_security` check the locked exit, safe prompt, Novak's space, locker and return with Katie. At `ud_quarters` walk through the unlocked exit. Record results and resolve any clipping or legibility issues.
