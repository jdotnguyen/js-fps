# Proposal

## Why

Episode 2 has no ending yet. Its last sequence (`wing_jay_heins` on `R16a`) runs Heins's `wing_heins_train_03` and then simply leaves the player on the platform. `wingJayPass.test.ts` asserts that there is no `endEpisode`, because the ending was still to be decided. The ending is now decided (`docs/episode-roadmap.md` §2, "Episode 2 — Ending & Engaging Credits Sequence"). Its credits are also a two-card stub with one model credit. Two more problems show up when Episode 2 reaches its credits: the shell builds Episode 1's Topside call for every episode's credits, whatever the episode's `postCredits` field says, and the end credits know how to carry only a score, not an in-world radio.

## What Changes

- **The R16a beat and the cut.** After `wing_heins_train_03`, Heins turns and takes about two steps toward Car B's open doors, which takes about 1.0–1.5 s. Faint, tinny TAG FM 1 fades in half a beat before a hard cut (L-cut). The episode ends at that cut, so it is recorded as completed and autosaved there (episode-progression).
- **A new Security Room scene, unseen until now (a tease for Episode 4).** It is a shell-owned cinematic, like the Topside call, and not a room in `research_wing`. The room is empty and dark, with blood across the desk. TAG FM 1 plays tinny from an in-room speaker, and the security monitors show Priya walking down a hallway.
- **The credits begin over the same radio.** A hard cut leads from the room to Episode 2's credits, with the exact same tinny TAG FM 1 playing on without a break. Neither a clean stereo mix nor "Pressure" plays. The menu theme stays held until the credits close.
- **A mid-roll snap-cut (`CreditsInterlude`).** Part way through the scrolling roll, the roll pauses and the picture hard-cuts back into the Security Room, with the radio still going. Priya enters the office, pauses and turns toward the camera. A hard cut returns to the roll, which resumes from where it paused.
- **Each episode chooses its own credits scene.** The shell picks the scene from the episode's `credits.json` `postCredits` field. Episode 1 keeps the Topside call exactly as it is now.
- **The credits overlay** gains an optional pre-credits prelude and a mid-roll interlude that pauses the roll. Both use hard cuts. The existing after-cards interlude stays as it is for Episode 1.
- **`endEpisode`** gains an optional `leadIn` (in seconds) for the L-cut.
- **Every episode's ending credits are its own, never the same twice.** Each playable episode names its own credits scene, which brings its own structure and music treatment. A check fails if two episodes share a scene or an episode has none.
- **Each episode credits exactly the third-party models and animations it loads.** A new check derives each episode's list from its levels, cast, creatures and scenes, and compares it with that episode's credits both ways.
- **Episode 2's credits** grow from the stub to its own headline cards (no episode card: the director card follows the blackout), its music, a Likeness section that adds Josh Burrill in Episode 1's format, and exactly the models it uses, kept in step with `CREDITS.md`. They also gain `"postCredits": "security_room"`.
- **Tests:** `wingJayPass.test.ts` drops its "no `endEpisode`" assertion and asserts the new ending instead. `credits.test.ts`, `credits.dom.test.ts` and the `creditsRun` tests cover the new prelude, the mid-roll pause, the radio carry and the choice of scene per episode.

## Capabilities

### New Capabilities

- `security-room-scene`: Episode 2's ending cutaway and its mid-credits return. This covers the R16a turn and the L-cut, the Security Room's staging and dressing, its monitors and Priya, the continuous office radio, its timing, skipping, loading and freeing.

### Modified Capabilities

- `end-credits`: no two episodes end on the same credits; each episode credits exactly the third-party assets it uses; credits can open on a prelude scene and pause the roll for a mid-roll interlude, using hard cuts. Episode 2's credits carry the office radio, not a score, and keep the menu theme silent until they close.
- `post-credits-scene`: the Topside call plays only in Episode 1's credits after its ending. It no longer plays after every episode.
- `research-wing`: Episode 2 now ends at the train, after `wing_heins_train_03`, which replaces "the reunion leaves play active". `cp_wing_jay_train` stays, and loading it leads straight to the ending, so the player is never stranded on the platform. A debug jump goes to the ending.

## Impact

- **Sequence and level data:** `src/data/episodes/ep02/sequences/wing_jay_pass.json` (the ending steps after `wing_heins_train_03`) and `src/data/episodes/ep02/levels/research_wing/rooms/R16a.json` (an anchor at Car B's doors for Heins's turn).
- **Credits data:** `src/data/episodes/ep02/credits.json`, and `src/data/types/credits.ts` if a field is added. `src/data/episodes/ep02/cinematic/security_room.json` is new.
- **Cinematic module:** new `src/cinematic/securityRoom*.ts` files (stage, timeline, audio, feed). It reuses `src/audio/radio.ts`'s TAG FM chain, the camera-feeds CCTV look and Priya's cast body.
- **Shell and credits:** `src/app/creditsRun.ts`, `src/app/shell.ts` (a scene registry keyed by `postCredits`), `src/ui/credits.ts` and `src/ui/styles/credits.css`.
- **Script:** `src/script/actions.ts`, `src/script/host.ts` and `src/script/gameHost.ts` (`endEpisode` `leadIn`, and preparing the ending scene).
- **Credits checks:** `src/data/creditsAttribution.test.ts` (a distinct scene per episode; `NOT_IN_ROLL` shrinks) and a new `src/data/creditsUsage.test.ts`. The usage check may report mismatches in Episode 1's existing roll, and you decide on each one.
- **Specs:** `security-room-scene` (new), and deltas to `end-credits`, `post-credits-scene` and `research-wing`.
- **Out of scope:** the dialogue text and VO under `src/data/episodes/ep02/dialogue/` and `public/assets/vo/`, which the change `ep02-missing-vo-and-train-lines` owns. This change only needs `wing_heins_train_03` to remain the reunion's last line, whatever its wording or recording. Also out of scope: Episode 4's real Security Room level (it will copy this room's layout into its own level) and Episode 3's radio-filtered reuse of `wing_heins_train_03`.
