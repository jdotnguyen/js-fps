# Motion-capture sources

The clip library (`src/data/mocap-core.json`) is baked from free motion capture onto the shared 21-joint skeleton (spec `mocap-library`, change `per-character-motion`). The bake list `scripts/mocap.sources.json` names every source and every take, and sources live under `previews/sources/mocap/` (gitignored).

```
node scripts/mocap-fetch.mjs      # download exactly the takes the bake list names
node scripts/bake-mocap.mjs       # bake (stops and names any missing file)
node scripts/bake-mocap.mjs --check
```

## Sources

| Id | Source | Licence | Format | Get it |
|---|---|---|---|---|
| `quaternius-ual` | Quaternius, Universal Animation Library (Standard) | CC0 1.0 | glTF, finger joints | [itch.io](https://quaternius.itch.io/universal-animation-library); `mocap-fetch` uses the [glTF mirror](https://github.com/J-Ponzo/gltf-universal-animation-library) |
| `zombie-walk` | LostBoyz2078, Zombie Walk | CC BY-NC 4.0 | GLB | `mocap-fetch` restores it from this repository's history (it shipped under `public/assets/` until 2026-11-24) |
| `cmu` | CMU Graphics Lab Motion Capture Database, BVH conversion by Bruce Hahne | No restrictions on use | BVH, 120 fps, no fingers | [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu/); `mocap-fetch` downloads single takes from the [GitHub copy](https://github.com/una-dinosauria/cmu-mocap). Index: `previews/sources/mocap/cmu/cmu-mocap-index-text.txt` |
| `bandai-1`, `bandai-2` | Bandai Namco Research Motion Dataset 1 and 2 | CC BY-NC 4.0 | BVH, 30 fps, no fingers | [GitHub](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset); `mocap-fetch` downloads single takes |
| `100style` | Mason, Starke, Komura, 100STYLE | CC BY 4.0 | BVH, 60 fps, no fingers | manual: the BVH-only archive linked from [the dataset page](https://ianxmason.github.io/100style/) (the full set is 15 GB; keep only the styles the bake list names) |

## What each source has

| Need | Quaternius | CMU | Bandai 1 | Bandai 2 | 100STYLE |
|---|---|---|---|---|---|
| Standing idle | `Idle_Loop` | `77_02` standing, `40_10`/`40_11` wait for bus, `82_08` stand still | - | - | - |
| Talk | `Idle_Talking_Loop`, `Sitting_Talking_Loop` | `18_08`/`19_08` conversation with hand gestures, `18_10`/`19_10` quarrel | `respond`, `call` (normal only) | - | - |
| Walk, turn, run | walk, formal walk, jog, sprint | `120_*` style walks, `132_*`/`136_*` odd walks, `77_19`-`77_24` limping (hurt right leg, crouched), `142_12` painful left knee (upright; `limp_L`, mirrored as `limp_R`), `105_26` hurt stomach walk (`voss_hurt_walk`), `104_13` stumble walk (`priya_stumble`, `voss_stumble`: stumbles, a dip, a lunge), `142_16` scared (drops to a crouch, rises moving) | walk, run, dash, walk-back/left/right in 15 styles | walk, walk-turn-left/right, run in 7 styles | 100 locomotion styles |
| Sit | `Sitting_Enter`/`Idle`/`Exit` | `13_01`-`13_06` and `14_27`-`14_36` high stool and stepstool, `75_17`-`75_19`, `86_09` | - | - | - |
| Lean | - | `22_18`/`23_18` lean with hands on a high stool, `15_06` lean forward | - | - | - |
| Kneel, crouch | `Fixing_Kneeling`, `Crouch_Idle_Loop` | `22_03`/`23_03` kneel and comfort, `69_70`+ squat and pick up | - | - | - |
| Drink | - | `13_07`-`13_09`, `14_04`/`14_05`/`14_37` drink soda, `22_13`/`23_13`, `62_12` | - | - | - |
| Work, actions | `Interact`, `PickUp_Table`, pistol set | `14_13` mop, `62_11` cleaning up, `79_*`/`80_*` phone, headphones, scared, cold (`79_68`, Voss's hunched wait), cleaning window | bow, bye, guide | wave and raise hands (both, left, right) | - |
| Get up from the floor | - | `77_16`/`77_17` lying face-down, getting up (`77_17` is `priya_rise`: face-down 1.6 s, hands and knees, kneel, stand bowed by 6.0 s), `77_18` from lying on the side (titled "on back"; 0.2–1.0 s the chest faces sideways), `140_08` from lying on the back (truly supine 0.2–1.5 s: knees up, feet flat, hands lifting by 1.5 s). The infected crowd's rises (openspec infected-floor-mocap) are `infected_rise_prone` (`77_16` 1.0–4.0 s, 3.0 s), `infected_rise_supine` (`140_08` 1.3–5.4 s, 4.1 s) and `infected_rise_side` (`77_18` 1.0–4.8 s, 3.8 s), each played at a seeded pace so it stands in 2.4–3.0 s. Priya's rise in Episode 1's last scene is `priya_rise_seated` (`140_08` 2.8–5.4 s, from the sit the take passes through), played in pieces with dead stops | - | - | - |
| Crawl | - | `111_03` (12.7 s; kneels down by 2.5 s, crawls 3–9.5 s at 0.15–0.4 m/s, backs up from 10 s) and `133_01`/`133_02` "Walk Crawl" (drop to all fours 3–3.5 s, crawl to 8 s at 0.4–1.0 m/s, stand). All three are hands and knees: knees and hands on the floor, hips about 0.6 m up. **No CMU take is a belly crawl.** `freight_sci_a_crawl` is `133_02` 3.5–8.0 s (baked speed 0.44 m/s). The infected crowd's crawl is `infected_crawl`, one loop of `133_02` (5.54–7.17 s, 1.63 s, 0.674 m a loop) | - | - | - |
| Creep, back away | - | `77_29` creeping walk (forward 2–5.5 s at 0.7 m/s, hips lowered), `77_30` (1.3 m/s, upright), `77_31` silent walk (forward and back; `crouch_walk`, Giles hiding in the Conservatory, is its cycle at 1.42–2.58 s), `77_32` a crouched backward creep (1.5–15 s at 0.95 m/s), `77_34` creep and pause (still 4–5 s and 8.5–9 s), `17_03`/`17_04` walk stealthily (direction changes every 1–3 s); backward walks `69_34`–`69_41` (steady 0.65–0.8 m/s, turning between runs), `76_09` (8.5–11 s at 0.53 m/s), `76_11` (1–3.5 s at 1.1 m/s); `22_12` stumbles into someone (0.5–2.5 s) | - | - | - |

The GitHub copy's `139_18.bvh` is a byte-for-byte copy of `77_18.bvh`; use `140_08` for lying on the back. No source has a person dragged on their back: the Freight Storage crawler's dragged flail (stalker-motion-and-kills D11) is `freight_sci_a_on_back` (`140_08` 0.8–1.5 s, flat on the back) with a kill `layer` of authored arm-clawing poses (`freight_sci_a_claw_0`–`_3`, `src/data/cast/freight_sci_a/poses.json`). The bake refuses a take whose head is below its hips on more than 15% of its frames (a sign of a Z-up source); `140_08` lies flat for 11% of its frames.

One-shot clips (`loop: false`, such as `priya_rise`) play once and hold their last frame. The bake keeps their hip height from the floor up (the lowest foot in the clip sits on the floor), so a get-up starts with the hips near the floor. Kill beats play them with `clip`, or as pieces of a `track` that plays several takes and poses in one beat, each from its own beat time and from `from` to `to` seconds of its take (see `src/data/types/kills.ts`). A beat with a `route` moves the body itself: its marks set where she is and when, and each clip plays in place, with its travel across the floor (the hips averaged over half a second) taken out and only the hips' height and sway kept. Pick takes that cover the route's speed: a route leg more than 35% off its clip's own speed (a walk's stride per cycle, or the take's travel) logs a warning, because her feet would slide. On a route her feet plant from the take's foot contacts (walks and runs have them; for a take without them, a foot counts as down when it is near the floor and not sweeping across it), and each landing plays a footstep. Contacts with the room (a hand on a bench, a knee on the floor) come from `touch` events, not from the take, so a take never has to match the furniture. A touch with `slide` holds the part at its mark's height wherever the take moves it across (a hand sweeping a bench top), and a touch on `glass` slides along the pane `gap` m off it. Between two route marks that both give a facing she keeps that facing as she goes (a sidestep, or her slide along the pane), instead of turning to the way she goes. For a beat with no fixed end (Voss waiting for Okafor's question), a track piece with `loop: true` plays a take baked as a loop round and round, and a beat's `layer` plays fast poses on a few joints only (her scratching arms) over the slow captured body.

A floor take (a get-up or a crawl) sets `"ground": "contacts"` in the bake list (infected-floor-mocap D3). The bake then grounds it frame by frame on whatever part of the body is lowest (hips, knees, hands, back, head; `scripts/lib/floorContacts.mjs`) rather than once on the lowest foot of the whole take, tips any hand or foot whose fingertip, toe or heel goes into the deck back up about its wrist or ankle, and smooths the hand and foot tracks over two frames either side (the source's hand markers jitter). A looping crawl's travel per loop is its `stride`, as for any loop, and the game drives its phase from ground speed over it.

Some takes stand in a swayback. The performer's pelvis tips forward and the upper back bends back to balance it, so the character sticks his butt out and pushes his chest forward (Bram's `80_14` talk, and `80_37`, his idle before `137_41`). For these, set `"levelTrunk": true` on a standing BVH clip in the bake list.

A standing idle loops for whole scenes, so its take must not carry an incidental action. Bram's first idle, `80_37` ("TV"), had the performer raise and click a remote: in the intro his right hand rose about 27 cm and his wrist flicked on every 3.7 s loop, and scaling the arm motion down still read as the same gesture. Pick a take whose hands rest (`137_41` "Strong Man Wait", 3.2-6.7 s, keeps both hands within about 1 cm on Bram), and measure the hands on the character, not just the source joints.
- **What it does.** The bake removes the take's average forward/back tilt from the pelvis, spine and chest. The chest keeps its own lean, up to 10° forward and 3° back, spread evenly over the lower and upper back. Every frame keeps its motion around that average.
- **What it leaves alone.** The legs keep their world angles and the feet stay planted. The arms, neck and head keep their pose against the chest. Turning and side-lean are unchanged. The bake log prints the pelvis/spine/chest pitch before and after.
- **When to use it.** Use it for standing idle, talk and their posture holds (`src/actors/mocapPosture.test.ts` fails any standing idle or talk whose pelvis is more than 10° from upright or whose upper back bends more than 12° backwards). Don't use it on walks and runs, which lean into their speed, or on kneels, crouches and get-ups.

Some performers also carry both arms a little forward while they wait. On a character that reads as hands held out in front of the thighs. `"hangArms": true` on a standing idle turns each arm from the shoulder so the upper arm's average swing hangs straight down (a number sets another average, in degrees forward). Like `levelTrunk`, it only changes the average: the arm swing around it, the elbow bend, the wrist and everything else in the take are kept. The bake log prints each upper arm's average swing before and after (`arms hung L/R`). The other named characters' standing idles carry an upper arm at most about 6° forward (Hale's left); Okafor's carried his left arm 7° forward. Run it on idles, not on talk, whose gestures are the point, and not on additive holds, which keep only the motion around their own average.

None of the BVH sources record finger joints. Finger tracks come only from the Quaternius clips; everyone else's fingers come from the hand solver (`src/actors/handPhysics.ts`) and each character's hand personality.

Okafor uses the standing portion of CMU `82_08` (0.5–8.5 s) for idle and the additive hold. The later part of the take walks forward. His talk uses the conversation in `18_08`. On these clips, `"levelTrunk": "upright"` centres the average side tilt of the spine and chest and levels the neck and head. `gazeMotion` centres the neck and head on the body’s heading and retains a fraction of their recorded rotation around the mean (0.1 for idle and hold, 0.45 for talk). The cast posture check allows up to 10° of sustained side tilt at the chest and head. His idle also hangs its arms (`"hangArms": true`): the performer held his left upper arm 7° forward and his right 2°. His aim clip, `okafor_pistol`, is not baked: it is `pistol_idle` with his hands turned to suit his model (fix-squad-pistol-grips). It once cancelled the model's palm-forward rest roll; since `scripts/fix-doctor-glb.mjs` turns his hands back to rest palm to thigh, its hand tracks carry that turn instead (30° left, 42° right about the hanging forearm), so his aim is unchanged.

The squadmates' hit reactions (openspec squad-hit-reactions D7, D9) use three core clips, shared by everyone through the `stumble`, `limpL` and `limpR` activities:

| Clip | Take | What it is |
|---|---|---|
| `stumble` | `104_13` StumbleWalk, 0.8–1.3 s (0.5 s) | The trip when an infected grabs a leg: the right foot catches and swings through, the hips drop about 9 cm, the head dips and the left hand comes up for balance. It plays in place (`inPlace`), so the take's forward lurch is taken out. |
| `limp_L` | `142_12` "Painfulleftknee"; the bake picks one gait cycle (17.21–18.38 s, stride 0.76 m) | The walk after a wound to the left leg: upright, favouring the left knee. |
| `limp_R` | `limp_L`, mirrored (`"mirror": true`) | The walk after a wound to the right leg. |

`crouch_walk` (ep03-conservatory-blackout D9) is the `crouchWalk` activity: the low creep a squadmate walks with in `shadow` mode. The design’s first choice, `77_29`, slid 13–36% of the distance at 1.1 m/s on Giles, whichever cycle was baked, because its feet roll through their contacts; `77_31` slides 8%. When a take also walks backward, stops or turns, `"within": [from, to]` (seconds) in the bake list limits the search for the cycle to its good part. Neither take is a crouch (both carry the hips within 6 cm of standing), so the bake makes it one: `"crouch": { drop, lean, back }` lowers the hips, leans the trunk and solves each leg again for the same ankle (`scripts/lib/crouchClip.mjs`), which leaves the footfalls as they were performed. On Giles at 1.1 m/s his planted feet then slide 6–7% and his head stays at about 1.05 m.

The design named the hurt-right-leg limps `77_19`–`77_24`. All of them come from subject 77, who walks crouched in every take. Baked, `77_22` (the most upright) carries the hips 12–16 cm below standing, `77_23` 11–15 cm, and `77_19` 20–28 cm, so a mate walking at squad pace looked as if he were sneaking. `142_12` keeps the hips within 4 cm of standing and retargets more closely (1.7° mean segment error against 3.6° for `77_22`). So the left limp is captured and the right one is the mirror.

**Stomps, kicks and falls: what the CMU index has (task 4.1).** No take fits the squad's stomp on a latched crawler or the collapse to the knees, so both are authored poses in `src/data/poses/squad.json` (`squad_stomp_0`/`_1`, `squad_collapse_0`/`_1`):
- Kicks. `74_03`–`74_06` "kick" are soccer kicks. The foot swings back about 0.45 m behind the hips, then forward to about 0.75 m in front at shin height. That backswing would go through the crawler holding the ankle. `135_04` "Front Kick" is a karate kick to head height (the foot about 1.2 m up) from a deep stance. `144_05`/`144_09` "Front_Kicking" are repeated kicks from a fighting stance, with the foot 0.7–1.2 m up. `10_*`/`11_*` "soccer - kick ball" and `86_*` "kicking" are the same kind of kick. None drives the foot down onto something at the feet.
- Stomps. The index has no stomp or stamp. `76_05` "swatting at pesky bug" is swatting with the hands.
- Falls. `90_16` "fall on face" is an acrobat's dive: he jumps (the feet 1.3 m up) and lands flat at 3.8 s. `90_18` RugPullFall falls onto the back, and `85_15`/`88_04`/`90_12` are twisting falls. No take sinks to the knees. `77_16`/`77_17` start already lying down.

A bake-list clip with `from` and `"mirror": true` is its base clip played on the other side of the body (`scripts/lib/rotateJoints.mjs` `mirrorClip`): the left and right tracks swap, each rotation is mirrored across the body's middle, and the foot contacts swap. List it after its base. A clip with finger tracks can't be mirrored.

Every source used by a clip needs a row in `CREDITS.md` (Animations) and an entry in the in-game credits.

## Clips made from another

A bake-list entry with `from` and `rotate` is a baked clip with a fixed rotation added to some joints (XYZ Euler degrees, in the
joint's own frame), for a body model that needs a grip set differently: `giles_pistol` and `okafor_pistol` are `pistol_idle`
with the arms and wrists turned. List it after its base. Change the numbers in the bake list and bake; don't edit the baked
clip.

`rotate` without `from` turns a clip's own take once it is baked, for a take that doesn't fit the body or the scene that plays
it. When it turns the pelvis or a leg joint, the bake grounds the clip again frame by frame (the lower foot on the floor).
`voss_hurt_walk` (CMU `105_26`, hurt stomach walk) holds the stomach with both hands, but the performer walks upright. On
Voss it is turned into a crouch: the pelvis tips 35° forward with the thighs turned 60° (35° undoes the tip, 25° bends the
hips) and slightly apart, the knees bend 50° and the ankles 25°, and the neck and head drop 15° each so she looks at the floor (her head about 50° down, past her chest's 36°). A pelvis turn
swings the legs with it, so a pure bow at the hips is the pelvis and the thighs by the same amount. The performer's forearms
went into her belly and coat, so the right upper arm swivels its elbow out 45° about its shoulder-to-wrist line (the hand
stays where it was), the left upper arm lifts and swings out, and both elbows open a little. Measure such a change on the
character's skinned mesh, not on the shared skeleton.

For the Lab B approach, `accents` in the Voss take add overlapping local rotations after grounding. Each fades from
`start` through `peak` to `end` in trimmed clip seconds. Use `0.55 + (panicSeconds - 2.10) * 1.1` to locate a cue.
The ribs contract before the head drops on each gag. The neck lifts as she sees the rail, the shoulders compress
on impact, then her trunk lists as the rail swings away. The take keeps its original leg tracks and travel.
Rebuild with `node scripts/bake-mocap.mjs` and check the resulting Voss pack in **Voss's Final Moments**.

## Sizes

The core library loads at start and must stay within 2 MB. Every other named character's clips are a pack of their own (`pack` in the bake list), written to `src/data/cast/<character>/mocap.json` (listed in the generated `src/data/mocap/packs.ts`) and loaded with that character's body (`src/actors/mocapPacks.ts`). The bake rewrites this table.

<!-- sizes:begin -->
| Pack | Clips | Size |
|---|---|---|
| core | 50 | 1190.9 KB |
| bram | 8 | 223.4 KB |
| freight_sci_a | 2 | 51.3 KB |
| hale | 5 | 148.4 KB |
| heins | 4 | 56.2 KB |
| priya | 10 | 229.5 KB |
| ruiz | 4 | 95.3 KB |
| sung | 4 | 67.8 KB |
| voss | 10 | 351.9 KB |
<!-- sizes:end -->
