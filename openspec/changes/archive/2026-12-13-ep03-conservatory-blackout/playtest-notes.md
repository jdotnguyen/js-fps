# Playtest notes

## 2026-12-12 · Deck 9 revision

Private production copy, High, scratch profile, headless Chromium, normal movement, look and use inputs. On the first Standard run the player could walk the whole east and west route before encountering the hunter. The farthest patrol start was keeping it in the wrong quadrant. The opening leg now crosses the east path, with a safe starting distance on reload.

Repeating that direct walk from `conservatory_stealth` produced a warning at x 6.7 and a catch at x 15, before the console. In the Story run from New Game, crouching straight up to the creature as it crossed at x 15 also got the player caught. Restart returned to the lit clearing. Waiting for the crossing to clear and crouching along the path let the player reach the console, change the lighting, cross the dark clearing, open the tank valve, move behind the breaker cover and finish. Both intermediate checkpoints fired. The north ramp led through the unlocked airlock and into Signals.

These are navigation and state checks by a scripted player. They do not measure first-time player difficulty. The old timings below predate the revised hearing and initial patrol.

## Original pass

2026-12-10, on a private copy of the build, with a scripted player that walks the nav route with W held and presses E at
each machine. It sees the marker and nothing else, so it does not judge pacing or dread. Nobody has listened to the section.

## The whole section (8.1)

| Run | From | Deaths | Closest the Stalker came | Time from the stealth's start to the blast |
| --- | --- | --- | --- | --- |
| Story, required steps only, walking | `conservatory` to the airlock | 0 | 2.1 m, in the scripted walk-past (not measured apart for the stealth) | about 40 s |
| Standard, required steps only, walking | `conservatory` to the airlock, and again from `conservatory_stealth` | 0 | 10.1 m in the stealth | about 45 s |
| Standard, both optional machines | `conservatory_dark` to the blast | 0 | 2.2 m | 2 min |
| Survival, both optional machines, part crouched | `conservatory_stealth` to the airlock | 0 (2 before the fix below) | 1.7 m | 1 min |

- One required objective is up at a time, its marker on the machine, and the next starts as it closes. The two optional ones
  close with the blast. Idling on any step plays Giles's two hints for it (about 60 s and 105 s on Story).
- A straight walk that ignores the Stalker finishes in under a minute on Story and Standard, because the loops keep 10 m
  from the machine in hand. Whether that is tense enough is for a person to say.

Found and fixed while playing:

- The electrical box and the irrigation valve brought the Stalker at a run straight away, on top of whoever had used them.
  It now turns and growls first and arrives no sooner than 6 s (the tank's rule in D6 is 8 s).
- After a death and restart the dread and hunt music stayed silent and Giles stopped following his hiding places: the
  restart handler ran after the checkpoint's restore and undid it.
- Giles's creep was a careful walk at full height. No take we have is a crouch, so the bake lowers the hips and solves the
  legs for the same footfalls. It comes from `77_31`, not `77_29` (which slid 13-36%). His planted feet slide 6-7% in the dome
  and 10% in the sandbox, and his knees stay above 0.25 m.
- The markers hung near the floor in front of the machines; they now sit on them.
- On Low the emergency spots burnt the door walls out to white.
- Giles's "get to that console" could play after the console was used.

After the first playtest (D15-D17): the dome got its shadows, the body stays, and the power stays off after the blast. On High,
Medium and Low every frame from 5 s before the blast to 8.5 s after it took 16.7 ms (the 60 fps cap).

Still to judge by ear: following the Stalker with eyes shut (3.2), and the two music loops (6.3).

## Memory and frame rate (8.2)

`conservatory_stealth`, 1600x900, the build before this change (655cfc0) and this one measured in turn, twice each, on the
same PC with other work running. Mean frame time in ms at the bench, the centre and the east side.

| Build | High | Low | JS heap | Textures | Audio |
| --- | --- | --- | --- | --- | --- |
| Before | 20.0 / 21.6 / 20.2, then 19.6 / 20.9 / 17.5 | 20.1 / 18.4 / 21.1, then 19.4 / 18.4 / 19.5 | 227-300 MB | 462 (3093 MB) High, 428 (2775 MB) Low | 642 MB |
| After | 18.8 / 22.4 / 22.6, then 18.6 / 21.4 / 21.9 | 18.7 / 24.2 / 21.7, then 17.6 / 17.4 / 19.0 | 229-274 MB | 463 (3095 MB) High, 429 (2777 MB) Low | 708 MB |

- Frame time: 19.7 ms before and 20.4 ms after on average, inside the spread between runs of one build (17.4-24.2 ms).
- The dark dome (`conservatory_dark`): 17.8 / 18.3 / 25.2 ms on High, 25.0 / 26.6 / 19.6 ms on Low, under the same load.
- The throw and the 9 s after it: mean 18.3 ms and worst 48 ms on High, mean 21.2 ms and worst 54 ms on Low.
- Audio takes 66 MB more, mostly the two new music loops. The texture count is the same before and after the blast.
