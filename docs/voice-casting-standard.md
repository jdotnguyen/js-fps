# Voice Casting & Reference Voices Spec

> Canonical voice cast, per-speaker model pinning, audio specs, and how to trace which model made a clip, for Thalassa dialogue and vocal reactions.
> Companion to the [voice-playback spec](../openspec/specs/voice-playback/spec.md) (how lines sound in game) and [characters.md](characters.md) (character bible). Adding other sounds: [audio-assets.md](audio-assets.md).
> Source of truth in code: `scripts/lib/voCast.ts` (voice + model per speaker), `scripts/lib/voReactionBatches.ts`, `scripts/vo-takes.json` (which model made each clip), `src/data/dialogue/speakers.json` (subtitle names).

## 1. Critical consistency rules (do not mix providers or TTS models)

| Asset class | Provider | Generator script(s) | Env var |
| --- | --- | --- | --- |
| Character dialogue VO (`public/assets/vo/*.mp3`) | **Gemini TTS** | `scripts/vo-generate.ts` | `GEMINI_API_KEY` |
| Non-verbal vocal reactions (grunts, cries, choking, panting) | **Gemini TTS** | `scripts/vo-reactions.ts` | `GEMINI_API_KEY` |
| Screams, yells, cries and Jay's startled shouts | **Recorded clips** (OpenGameArt, credited in `CREDITS.md`) — TTS does not do screams | trimmed by hand with ffmpeg, wired via `LINE_POOLS` in `scripts/vo-reactions.ts`; listed in `CREDITED_REACTION_CLIPS` so no batch can overwrite them | — |
| Environmental ambience, doors, footsteps SFX | **ElevenLabs SFX** | `scripts/ambience-generate.ts`, `scripts/doors-generate.ts`, `scripts/footsteps-generate.ts` | `ELEVENLABS_API_KEY` |

1. **Never mix providers for a character**: Do not use ElevenLabs TTS for individual dialogue lines unless intentionally recasting and re-recording every line for that character.
2. **Never mix Gemini TTS models for a character**: Even with the **exact same prebuilt voice name**, different Gemini TTS models render noticeably different actor timbres and deliveries. Giles and Okafor's first batch (on `gemini-2.5-flash-preview-tts`) and their 3.1 retakes sound like different actors.
3. **Each speaker has one pinned model**, stored next to their voice in `scripts/lib/voCast.ts`. Both generators send a speaker's batches only to that model. There is **no fallback list and no `--models` flag**: when a model's quota runs out, the run stops that model's batches, lists them as not generated, and exits non-zero. Rerun those IDs once the quota resets.
4. **Pin a speaker's accent once you know it.** Nothing else in the prompt names an accent, and a short retake can drift: on 2026-11-21 a one-line Heins retake (`brief_heins_door`) came out Australian on the same model and voice. Listen to the speaker's existing lines, then set `accent` in their `voCast.ts` entry; every dialogue and reaction prompt for them then states it. Pinned so far: Heins (General American). Don't guess an accent for a speaker you haven't listened to.
5. **Recasting a speaker** means changing their `voice` or `model` in `voCast.ts` and re-recording every one of their lines. It shows up in review as a one-line diff.
6. **Two-speaker batches only pair speakers on the same model**, since one request runs on one model.
7. There is no single target model for the whole cast. Three models are in use, one per speaker (§2).
8. **Check the body's gender before casting an NPC.** It is the `gender` of the body model the NPC wears: a named character's is in `src/data/cast/<name>/body.json`, every other body's in `src/data/body-models.json`. An unnamed NPC gets one from its look's pool (`src/actors/castLooks.ts`).

## 2. Reference voice cast — dialogue (Gemini TTS)

One for the Road keeps Josh on Iapetus. Nick Cousineau uses Algieba for both the evening and his answering machine message. The landlord, recruitment officer, newsreader and documentary narrator use Gacrux, Kore, Erinome and Schedar respectively. All six use `gemini-3.1-flash-tts-preview`. Record only the `road_` line ids from Episode 4.

Every speaker ID in `src/data/dialogue/*.json` and `src/data/episodes/*/dialogue/*.json` maps to one locked Gemini prebuilt voice (`prebuiltVoiceConfig.voiceName`) and one pinned model. The "Off-model clips" column is what `scripts/vo-trace.ts` reported after the 2026-11-21 re-record (openspec change `pin-tts-model-per-speaker`); rerun it for the current state.

| Speaker ID | Character | Subtitle name (`speakers.json`) | Gemini voice | Pinned model | Off-model clips (2026-11-21) | Acting profile |
| --- | --- | --- | --- | --- | --- | --- |
| `engineer` | **August Giles** | `Giles` | **`Algenib`** | `gemini-2.5-flash-preview-tts` | 0 — Episode 1 kitchen invitation (`intro_giles_04`, 2026-12-13) retaken on its own, second take shipped; dialogue re-recorded 2026-11-21; his cries are credited recordings, not TTS; Episode 3 Main Stairwell opening (`stairwell_giles_01`–`04`, 2026-12-05, openspec `ep03-opening-and-cold-open`) recorded as one 4-line batch, `_02` and `_03` re-cut in `scripts/vo-recuts.json`; Episode 3 stairwell chase barks (`chase_giles_01`–`03`, 2026-12-05, openspec `ep03-stairwell-chase`) recorded as one 3-line batch, retaken 2026-12-09 as full-voice yelling (openspec `ep03-stairwell-overhaul` D8), one line a request, two takes each and a third of `_01` (the quota ran out), the loudest and brightest shipped (`_01` take 2, `_02` take 2, `_03` take 1), every take kept in `previews/vo-batches/ep03-stairwell-overhaul/barks/`; Episode 3 Conservatory lines (`cons_giles_01`–`04`, 2026-12-06, openspec `ep03-conservatory`) recorded as two 2-line batches (`_01`–`_02`, `_03`–`_04`); Episode 3 Skybridge & Relay lines (`relay_giles_01`–`03`, 2026-12-06, openspec `ep03-skybridge-and-relay`) recorded as one 3-line batch and re-cut from `previews/vo-batches/ep03-skybridge-relay/giles.wav` in `scripts/vo-recuts.json`; Episode 3 Conservatory overhaul lines (`cons_giles_walk_*`, `_hail_*`, `_lift_01`, `_whisper_*`, `_airlock_01`, 2026-12-06, openspec `ep03-conservatory-overhaul`): the walk pair and the five whispers as one batch each, `_hail_01`, `_hail_02` and `_lift_01` retaken one request each after the batches mis-split, `_hail_02` and `_lift_01` pause-capped in `scripts/lib/voPauses.ts`; `_airlock_01` recorded one request after earlier takes cut off "I never heard it go down", its pauses capped in `scripts/lib/voPauses.ts` (16.1 s to 9.2 s) | 42, weathered deep-sea systems engineer; blue-collar, gravelly warmth, wry dry humour hiding exhaustion and nerves. |
| `medic` | **Dr. Tomas Okafor** | `Okafor` | **`Charon`** | `gemini-2.5-flash-preview-tts` | 0 — 25 lines re-recorded 2026-11-21; Episode 3 Main Stairwell opening (`stairwell_okafor_01`–`02`, 2026-12-05, openspec `ep03-opening-and-cold-open`) recorded as one 2-line batch; Episode 3 stairwell chase barks (`chase_okafor_01`–`02`, 2026-12-05, openspec `ep03-stairwell-chase`) recorded as one 2-line batch, retaken 2026-12-09 as full-voice yelling (openspec `ep03-stairwell-overhaul` D8), one line a request, two takes each, the loudest and brightest shipped (`_01` take 1, `_02` take 2), every take kept in `previews/vo-batches/ep03-stairwell-overhaul/barks/`; Episode 3 Conservatory lines (`cons_okafor_01`–`02`, 2026-12-06, openspec `ep03-conservatory`) recorded as one 2-line batch and re-cut from `previews/vo-batches/ep03-conservatory/okafor.wav` in `scripts/vo-recuts.json`; Episode 3 Skybridge & Relay lines (`relay_okafor_01`–`03`, 2026-12-06, openspec `ep03-skybridge-and-relay`) recorded as one 3-line batch and re-cut from `previews/vo-batches/ep03-skybridge-relay/okafor.wav` in `scripts/vo-recuts.json`; Episode 3 Conservatory overhaul lines (`cons_okafor_walk_01`, `_bench_01`, `_lift_01`, `_airlock_01`, 2026-12-06, openspec `ep03-conservatory-overhaul`): `_airlock_01` from a 4-line batch that mis-split, `_walk_01` and `_bench_01` retaken one request each (`_bench_01` accepted over a word-check miss, "soaked" heard as "so"; still to be listened to); `_lift_01` recorded one request (4.4 s) | 50s, deep warm calm trauma surgeon; disciplined, measured authority; drops quiet when genuinely afraid. |
| `player` | **Jay** | `Jay` | **`Orus`** | `gemini-3.1-flash-tts-preview` | 0 — Episode 1 kitchen reply (`intro_jay_coffee`, 2026-12-13) recorded on its own; dialogue and pain grunts re-recorded 2026-11-21; Episode 2's `wing_jay_josh` recorded 2026-12-04 (openspec `ep02-josh-death`); `wing_jay_archives`, his line after the spilled archive folders, recorded 2026-12-04 (openspec `ep02-w4-story-archives`) and re-cut from its take in `scripts/vo-recuts.json` (long dread pauses tightened); his shout in the cut-off, `wing_cut_jay_01` ("Giles! Okafor! It's between us!"), retired 2026-12-06 (openspec `ep02-audit-audio-vo` D8), its recording kept; Kerrigan's charge, `wing_jay_kerrigan_jump` and `wing_jay_kerrigan_dale`, recorded 2026-12-06 one line a take (the pair mis-split as one batch), `_dale`'s pauses capped (`scripts/lib/voPauses.ts`) | 30s, steady grounded station security officer; kind, attentive, conversational lower-mid male voice. |
| `nurse` | **Priya Anand** | `Priya` | **`Sulafat`** | `gemini-3.1-flash-tts-preview` | 0 — dialogue re-recorded 2026-11-21, choke takes 2026-11-22 | 29, warm cheerful sharp medical nurse; friendly, competent, affectionate teasing with coworkers. |
| `crew_cook` | **Bram** | `Bram` | **`Enceladus`** | `gemini-3.1-flash-tts-preview` | 0 | 45, dry deadpan station cook; raspy, tired, wry humour. |
| `chief` | **Katie Heins** | `Heins` | **`Kore`** | `gemini-3.1-flash-tts-preview` (accent: General American) | 0 (`brief_heins_door` re-recorded with the pinned accent 2026-11-21); her four `wing_heins_*` lines in Episode 2's Sector Comms Post recorded 2026-12-04 one request each (openspec `ep02-heins-call-and-josh-end`), `wing_heins_rail` re-cut in `scripts/vo-recuts.json` (a 4 s dead pause tightened). The call she takes there reuses Episode 1's `r15a_*` recordings unchanged; her four unanswered radio hails to the dead guard in Episode 2's Security Room (`secroom_heins_01`–`04`, `ep02/dialogue/security_room.json`) recorded 2026-12-05 (openspec `ep02-security-room-hails`). After the first listen the calls were reworked: `secroom_heins_01` also serves as her call from Car B's cab (`wing_heins_cab_01`, "Novak, it's Heins. Pick up.", a local line in `ep02/dialogue/wing_jay_pass.json` sharing that recording, to be retaken dry under its own id if it sounds too like a radio without the filter), `_02` is heard over the desk radio, over the credits, and `_03` ("we're at Departure") and `_04` ("...Danny?") are retired and unused, their recordings kept. The takes: `secroom_heins_01` and `_02` as one two-line request after the one-line and four-line takes ran away (41 s and 24 s for a few seconds of speech; its direction now says it speaks only the line), `_03` and `_04` one request, with `_04` then retaken alone (the first came out 0.44 s), no other clips changed. On 2026-12-06 (openspec `ep02-audit-audio-vo`) `secroom_heins_04` ("...Danny?") is in use again, after her new hail `secroom_heins_05` ("Novak, I repeat, we're headed to Security for the access card...") in the pre-credits move; `_05` was recorded as one request and re-cut in `scripts/vo-recuts.json` (a 7 s dead pause before its last "Novak."). The same day her radio call that opens the synthesis lab (`wing_heins_override`, `ep02/dialogue/wing_breach.json`) and her three new Sector Comms Post lines (`wing_heins_wait` in the room, `wing_heins_radio_close` and `wing_heins_radio_open` on the radio) were recorded one request each, replacing `wing_heins_split_02`, which is retired with its recording kept. Their raw takes are kept as `previews/vo-batches/ep02-audit-audio-vo/*.wav`. On 2026-12-13, `secroom_heins_05` and `secroom_heins_02` were retaken separately. Her voice now softens on the status check and stays worried through the credits. The cuts in `scripts/vo-recuts.json` shorten pauses in both takes and lift the quiet question by 2.5 dB. The raw WAVs are in `previews/vo-batches/ep02-heins-security-dec13/`. The cab call, “Danny?” and cue order are unchanged. | 38, no-nonsense security chief; crisp, brisk, firm, slightly annoyed by corporate secrecy. |
| `director` | **Director Hale** | `Director Hale` | **`Rasalgethi`** | `gemini-3.1-flash-tts-preview` | 0 — `brief_hale_01` re-recorded 2026-11-21 | 48, smooth polished corporate station administrator; calm and rehearsed on intercom, clipped and nervous under stress. His six `topside_call_hale_*` lines (2026-11-30, openspec `post-credits-topside-call`) are a panicked phone call: recorded plain like the rest, and filtered into a phone line at runtime by the post-credits scene, not baked. His five `wing_hale_*` lines on the dock in Episode 2 (2026-12-04, openspec `ep02-josh-arrival`) are one batch: `wing_hale_case` as split, the other four re-cut from it in `scripts/vo-recuts.json` (the splitter ran his short sentences together), the long pauses between his sentences tightened. His Episode 3 Relay Booth lines (`relay_hale_01`–`03`, 2026-12-06, openspec `ep03-skybridge-and-relay`): `_01` and `_02` re-cut from `previews/vo-batches/ep03-skybridge-relay/hale.wav` in `scripts/vo-recuts.json` and `_03` recorded as a single-line request on `gemini-3.1-flash-tts-preview`. |
| `topside` | **Topside** (the masked man of the post-credits scene) | `Topside` | **`Alnilam`**, pitched and masked (§5) | `gemini-3.8-flash-tts` | 0 — 7 lines: six recorded 2026-11-30, and the sign-off kept from the 2026-11-29 session (its take renamed to `topside_call_topside_07`) | 50s man behind a lacquer mask; unhurried, quiet and amused; never raises his voice. All 30 prebuilt voices are in use, so he borrows the Dock Guard's, picked over `Iapetus` by ear; the bake sets him apart. Episode 1 credits and Episode 3 relay doorway (`src/data/dialogue/topside_call.json`, openspec `post-credits-topside-call`); the 12 lines of the earlier "Two weeks before" scene are retired. |
| `pa` | **Station PA** | `Station PA` | **`Gacrux`** | `gemini-3.1-flash-tts-preview` | 0 — `pa_quarantine_01` re-recorded 2026-11-21; Episode 3 Main Stairwell `stairwell_pa_01` (2026-12-05, openspec `ep03-opening-and-cold-open`) re-cut from its single-line take in `scripts/vo-recuts.json`; the stairwell countdown `chase_pa_60`, `chase_pa_40`, `chase_pa_20` and `chase_pa_breach` (2026-12-09, openspec `ep03-stairwell-overhaul` D7), one line a take, re-cut in `scripts/vo-recuts.json` | TAG Industries automated station PA; smooth, mature, calm, overly polite, detached retro-corporate announcement. |
| `crew_sung` | **Sung** | `Crew` *(unauthored)* | **`Achird`** | `gemini-3.1-flash-tts-preview` | 0 | 30, friendly station diver returning from shore leave; warm, easygoing. |
| `crew_botanist` | **Wen (Botanist)** | `Crew` *(unauthored)* | **`Puck`** | `gemini-3.1-flash-tts-preview` | 0 | Station hydroponics botanist; conversational, dryly amused, slightly exasperated. |
| `crew_ruiz` | **Ines Ruiz** | `Crew` *(unauthored)* | **`Aoede`** | `gemini-3.1-flash-tts-preview` | 0 | 30s, relaxed breezy comms technician; friendly morning banter. |
| `crew_dock_guard` | **Dock Guard** | `Guard` | **`Alnilam`** | `gemini-3.1-flash-tts-preview` | 0 — 9 lines recorded 2026-11-21 | 40s, dock security guard who has scanned the same crew every morning for years; patient, dry, warm under the routine. |
| `crew_lab` | **Dr. Lena Voss** | `Crew` *(unauthored)* | **`Leda`** | `gemini-3.8-flash-tts` | 0 (`react_voss_panic_01` untraceable: re-cut by hand); her three `wing_voss_*` radio lines in Episode 2 recorded 2026-12-04 (openspec `ep02-josh-arrival`), and `wing_voss_lab_b` the same day (openspec `ep02-synth-lab`) | 34, sharp anxious microbiologist; terrified and pleading when infected. |
| `crew_assistant` | **Hale's Assistant** | `Crew` *(unauthored)* | **`Despina`** | `gemini-3.8-flash-tts` | 0 | Director Hale's administrative assistant; quiet, tense, anxious around corporate secrets. |
| `crew_mess` | **Mess Crew** | `Crew` | **`Fenrir`** | `gemini-3.8-flash-tts` | 0 | Casual off-shift station crew member in the mess hall; wry morning greeting. |
| `crew_maint` | **Maintenance Tech** | `Crew` | **`Iapetus`** | `gemini-3.8-flash-tts` | 0 | Tired maintenance tech in the dive bay; practical, low-key warning. |
| `josh` | **Josh Burrill** (Episode 2) | `Josh` | **`Iapetus`** | `gemini-3.1-flash-tts-preview` | 0 — `freight_josh_unseen_01` and `freight_josh_noise_01` recorded 2026-12-02, the second-console line retired 2026-12-13 with the new `freight_josh_call`, `freight_josh_recognize` and `react_josh_steady`, `react_josh_run`, `react_josh_relief` recordings (`freight_josh_blind_01` retired with the fan-pool kill); `freight_josh_startle_01` (his stifled start as the shutters roll up on the Stalker) recorded 2026-12-05, one request, a hushed voiced "Jesus—" (openspec `ep02-freight-reveal-startle` D4), and the Station PA's `pa_freight_partial` retired from that reveal the same day; the eight `sub_descent_josh_*` lines of Episode 2's opening recorded 2026-12-03 (openspec `ep02-sub-descent-cinematic` D9), four of them re-cut from their batch in `scripts/vo-recuts.json`; the four `wing_josh_*` lines of the arrival at the research wing's dock recorded 2026-12-04 (openspec `ep02-josh-arrival`); the three `wing_josh_*` lines of the synthesis lab recorded 2026-12-04 as one batch (openspec `ep02-synth-lab`), `wing_josh_neil_hello` and `wing_josh_batch` re-cut from it in `scripts/vo-recuts.json` (the splitter ran them together); the two `wing_josh_*` lines at the vault desk recorded 2026-12-04 (openspec `ep02-vault-checkpoint`): the two-line batch came back with only the first line, so `wing_josh_lab_b` is re-cut from it and `wing_josh_one_sample` is its own request, its long pauses tightened in `scripts/vo-recuts.json`; the four `wing_josh_*` lines of his death in `R16c` recorded 2026-12-04 one request each (openspec `ep02-josh-death`); that scene was rewritten the same day (openspec `ep02-heins-call-and-josh-end`), retiring `wing_josh_door`, `wing_josh_breath` and `wing_josh_cry`, and his three new lines with Heins (`wing_josh_who`, `wing_josh_split`, `wing_josh_relief`) recorded one request each, `wing_josh_split`'s whispered pauses tightened in `scripts/vo-recuts.json`; `wing_josh_split` retired 2026-12-06 with the flashlight (openspec `ep02-audit-audio-vo` D6), its recording kept, and replaced by `wing_josh_wait` ("Okay. Waiting."), one request, its pause tightened in `scripts/vo-recuts.json` | 30s TAG marine scientist alone in the Port Wing; thoughtful, quiet and grounded, frightened but keeping his head. On the phone in the sub (`sub_descent`) he is warm, a little nervous and eager to please; each line's `direction` says so, and the profile is unchanged. Shares `crew_maint`'s voice on a different model (user's choice). |
| `sub_caller` | **The caller on Josh's phone** (Topside, unnamed) | *(none: `"name": ""`, so no `Name:` prefix)* | **`Alnilam`**, masked and bled (§5) | `gemini-3.8-flash-tts` | 0 — 7 hidden takes recorded 2026-12-03, one request per line | Topside's voice and model, heard only as an unintelligible murmur from the earpiece in Episode 2's opening (openspec `ep02-sub-descent-cinematic` D10). His words are only in `scripts/vo-murmur/script.json`; the dialogue captions each murmur `[Indistinct voice on the line]`. |
| `crew_freight_sci` | **Neil Ashby** (synthesis lab and Freight Storage) | `Neil` | **`Fenrir`** | `gemini-3.8-flash-tts` | 0 — `freight_sci_help_01` re-recorded 2026-12-13 as “Josh… please…” and the second breath kept from 2026-12-02, one request per line; his six `wing_neil_*` lines in the synthesis lab recorded 2026-12-04 (openspec `ep02-synth-lab`), one request per line (a six-line batch ran away to 111 s); `wing_neil_machine` and `wing_neil_valves` rewritten and re-recorded 2026-12-05 (openspec `ep02-wing-pacing` D3), one request per line, `wing_neil_machine` taken twice (the first read ran 12 s) | 30s TAG synthesis technician in the research wing; friendly, quick and a little too talkative with the first new face in weeks. In Freight Storage (`freight_storage`) he is already bled out, a weak, wet, failing voice; each line's `direction` says which. The profile was widened from the freight-only one on 2026-12-04, since it goes into every prompt. |
| `crew_kerrigan` | **Dale Kerrigan** (Episode 2 vault guard) | `Kerrigan` | **`Sadaltager`** | `gemini-3.8-flash-tts` | — (cast 2026-12-04, openspec `ep02-vault-checkpoint` D2) | 50s TAG vault security officer, the senior at the research wing's vault desk; by the book, tired, even and unhurried, not unkind. Wears Jay's body model (male). Shares Sadaltager with Episode 1's radio-only Launch Hall diver (`radio_launch`) and an overheard Seed Lab tech; no main character uses it. His five `wing_kerrigan_*` lines recorded 2026-12-04 one request per line; `wing_kerrigan_orders` came back read twice and is re-cut to the first reading in `scripts/vo-recuts.json`. His two `wing_kerrigan_door_*` lines, turning Josh away from the Specimen Vault's door, recorded 2026-12-04 as one two-line request. `wing_kerrigan_radio_gone` rewritten as his last, cut-off radio call and re-recorded 2026-12-05 (openspec `ep02-wing-pacing` D6), one request; the clip is hard-trimmed 0.05 s after his last word (7.43 s) so it ends mid-word. |
| `crew_pruitt` | **Theo Pruitt** (Episode 2 vault guard) | `Pruitt` | **`Zubenelgenubi`** | `gemini-3.8-flash-tts` | — (cast 2026-12-04, openspec `ep02-vault-checkpoint` D2) | Late 20s TAG vault security officer, the junior at the vault desk; easygoing, joking, bored, a little cheeky with his senior. Wears Jay's body model (male). Shares Zubenelgenubi with two overheard Episode 1 extras (`crew_exec_1`, `crew_diver_1`). His three `wing_pruitt_*` lines recorded 2026-12-04, one request per line; `wing_pruitt_quiet` ("Sitting. Quietly.", laugh) came back 4.5 s long, flagged CHECK by the generator and shipped uncut: listen to it. His two `wing_pruitt_door_*` lines, turning Josh away from the Stalker Vault's door, recorded 2026-12-04 one request per line (`_door_1` keeps a short laugh after "Nice try, Doc."). |
| `crew_hartley` | **Dr. Imogen Hartley** (Episode 2 research offices) | `Hartley` | **`Pulcherrima`** | `gemini-3.1-flash-tts-preview` | — (cast 2026-12-04) | 40s TAG senior telemetry analyst in the research wing offices; dry, tired, guarded about clearance, polite but firm. Wears the "Carla" body (`office2`, female). Shares Pulcherrima with Episode 1's overheard boardroom chair (`crew_board_1`). Her office lines are recorded one request per line (see `scripts/vo-takes.json`). Her death scream in the breach (`wing_hartley_scream`) is two of Priya's credited screams (`react_priya_scream_02`, `03`), not TTS; Petrakis's (`wing_petrakis_scream`) is a credited Pixabay recording (`react_petrakis_scream_01`). |
| `crew_petrakis` | **Dr. Owen Petrakis** (Episode 2 research offices) | `Petrakis` | **`Sadachbia`** | `gemini-3.8-flash-tts` | — (cast 2026-12-04) | 30s TAG telemetry analyst in the research wing offices; curious, restless, a nervous joker who talks too much. Wears the "source scientist" body (`botanist2`, male). Shares Sadachbia with two overheard Episode 1 extras (`crew_exec_2`, `crew_diver_2`). His six office lines and two breach lines (`wing_petrakis_vent`, `wing_petrakis_cut`) recorded 2026-12-04, one request per line. |
| `mina` | **Mina Castell** (Episode 3, Hale's assistant) | `Mina` | **`Despina`** | `gemini-3.8-flash-tts` | — (cast 2026-12-10, openspec `ep03-left-outside` D10) | 30s; unfailingly polite, quiet and precise, front-desk manners held up by habit while she is badly hurt. The same person as Episode 1's `crew_assistant`, so the same voice, model and body (`assistant`); that speaker keeps its "Crew" subtitle. |
| `elias` | **Elias** (Episode 3, Hale's front office) | `Elias` | **`Zubenelgenubi`** | `gemini-3.8-flash-tts` | — (cast 2026-12-10, openspec `ep03-left-outside` D10) | 30s TAG operations analyst; dry, warm and low-key, joking to keep a hurt friend company, more tired than he lets on. The same person as Episode 1's `crew_exec_1`, so the same voice, model and body (`botanist2`). His cough, breaths and last breath out are ElevenLabs sounds (`signalsElias*`), not TTS. |
| `crew_crew_2` | **Commons bar man** | `Crew` *(unauthored)* | **`Umbriel`** | `gemini-3.8-flash-tts` | 0 — 6 lines recorded 2026-11-25 | 30s off-shift lab hand at the Commons bar; easygoing gossip who notices small odd things. Overheard talk only, spoken quietly. |
| `crew_bar_1` | **Commons bar woman** | `Crew` *(unauthored)* | **`Autonoe`** | `gemini-3.8-flash-tts` | 0 — 6 lines recorded 2026-11-25 | 30s off-shift crew at the Commons bar; dry, unbothered, quick to brush things off. Overheard talk only, spoken quietly. |
| `crew_wall_1` | **Commons wall woman** | `Crew` *(unauthored)* | **`Vindemiatrix`** | `gemini-3.8-flash-tts` | 0 — 6 lines recorded 2026-11-25 | 40s station clerk leaning on the Commons wall; practical, mildly teasing, slow to grow uneasy. Overheard talk only, spoken quietly. |
| `crew_chat_5` | **Commons wall man** | `Crew` *(unauthored)* | **`Schedar`** | `gemini-3.8-flash-tts` | 0 — 6 lines recorded 2026-11-25 | 40s maintenance engineer standing in the Commons; tired, careful, worried by his readings. Overheard talk only, spoken quietly. |
| `radio_ops` | **Station Ops** | `Station Ops` | **`Zephyr`** | `gemini-3.8-flash-tts` | 0 | 30s station comms operator on the open channel during the blackout (station-power spec); clipped, professional, fraying. Radio only. |
| `radio_dock` | **Docking Ring** | `Docking Ring` | **`Algieba`** | `gemini-3.8-flash-tts` | 0 | Dock security guard calling in from the Docking Ring; out of breath, running, terrified. Radio only. |
| `radio_hydro` | **Hydroponics** | `Hydroponics` | **`Erinome`** | `gemini-3.8-flash-tts` | 0 | Young hydroponics tech hiding in the Grow Hall; crying, whispering. Radio only. |
| `radio_launch` | **Launch Hall** | `Launch Hall` | **`Sadaltager`** | `gemini-3.8-flash-tts` | 0 | Station diver in the Launch Hall shouting over rushing water; panicked, urgent. Radio only. |
| `radio_halcyon` | **Halcyon crew** | `Halcyon` | **`Callirrhoe`** | `gemini-3.8-flash-tts` | — (cast 2026-11-28, openspec `intro-cold-open`) | 30s female crew member of the supply sub *Halcyon*, on an open channel three days before it docks: breathless, frightened, holding her voice down. Episode 1 cold open and Episode 5's two archived calls. The 03:19 reply is calm. Shares Callirrhoe with `crew_exec_3`, far off in `R14b` and never on radio; the baked radio chain (§5) sets it apart. Radio only. |
| `diver_a` | **Diver (trench wall)** | `Diver` | **`Umbriel`** | `gemini-3.8-flash-tts` | — (cast 2026-12-03, openspec `ep02-sub-descent-cinematic`) | 30s male TAG dive-team diver in a helmet on the trench wall, day -17; easygoing, then wary and hushed. Episode 2 cold open only; radio only. Shares Umbriel with the Commons bar man (`crew_crew_2`), never on radio. |
| `diver_b` | **Diver (second)** | `Diver` | **`Schedar`** | `gemini-3.8-flash-tts` | — (cast 2026-12-03, openspec `ep02-sub-descent-cinematic`) | 40s male TAG diver beside the first; tired, careful, dry. Episode 2 cold open only; radio only. Shares Schedar with the Commons wall man (`crew_chat_5`). |
| `dive_control` | **Dive Control** | `Dive Control` | **`Laomedeia`** | `gemini-3.8-flash-tts` | — (cast 2026-12-03, openspec `ep02-sub-descent-cinematic`) | 30s female surface controller on the TAG survey vessel; brisk, calm, clipped, a little strained. Episode 2 cold open only; radio only. Shares Laomedeia with the procurement clerk (`crew_exec_4`), overheard only. |
| `meridian_comms` | **Meridian Comms** | `Meridian` | **`Algieba`** | `gemini-3.8-flash-tts` | — (cast 2026-12-05, openspec `ep03-opening-and-cold-open`) | 30s male comms officer aboard TAG Station Meridian on an emergency channel four months before Thalassa; frayed and desperate, tipping into fury and sudden terror. Episode 3 cold open only; radio only. Shares Algieba with Ep 1's `radio_dock` and `crew_botanist_1`. |
| `meridian_recovery` | **TAG Recovery Vessel** | `Recovery Vessel` | **`Achernar`** | `gemini-3.8-flash-tts` | — (cast 2026-12-05, openspec `ep03-opening-and-cold-open`) | 40s female TAG recovery-vessel operator on Meridian's approach channel. Calm, flat, detached corporate delivery. She answers the Episode 3 cold open and returns after the credits as the unnamed voice on `buoy_receipt_01`. Also heard in Episode 5 recovery control and the Tokyo link. Shares Achernar with Ep 1's overheard `crew_board_2`. |
| `anvil_caller` | **Anvil crew member** | `Anvil` | **`Autonoe`** | `gemini-3.8-flash-tts` | — (cast 2026-12-09, openspec `episode-radio-intros`) | 40s female crew member of Station Anvil whispering from a crew quarters that has kept silent for two days. Episode 4 cold open only; radio only. Shares Autonoe with the Commons bar woman (`crew_bar_1`), overheard only. |
| `kessler_survey` | **Kessler surveyor** | `Kessler` | **`Puck`** | `gemini-3.8-flash-tts` | — (cast 2026-12-09, openspec `episode-radio-intros`) | 20s male seabed surveyor on Kessler Deep, cheerful until the hydrophone answers. Evan Mercer in Episode 5, from the opening to the last call. Shares Puck with the botanist (`crew_botanist`), who is never on radio. |
| `helen_ward` | **Dr. Helen Ward** | `Dr. Helen Ward` | **`Vindemiatrix`** | `gemini-3.8-flash-tts` | 0 | Kessler Deep marine biologist. Warm, precise, increasingly frightened on her four field recordings. Shares a voice with the overheard Episode 1 clerk (`crew_wall_1`). |
| `kessler_recovery` | **Suited recovery worker** | `Recovery Diver` | **`Achird`** | `gemini-3.8-flash-tts` | Awaiting first take | Kessler recovery footage. A startled worker calls Control (`meridian_recovery`). Shares the voice name with Episode 1’s `crew_sung`, who uses a different model. |
| `harbour_control` | **Harbour Control** | `Harbour` | **`Schedar`** | `gemini-3.8-flash-tts` | — (cast 2026-12-09, openspec `episode-radio-intros`) | 50s male night-watch operator at the Halcyon's home port; friendly, half awake, knows nothing. Episode 6 cold open only; radio only. Shares Schedar with `diver_b`, `crew_chat_5` and `crew_board_4`; the baked radio chain and his place in a call between Heins and the creature set him apart. |
| `crew_exec_1` | **Admin Office analyst** | `Crew` *(unauthored)* | **`Zubenelgenubi`** | `gemini-3.8-flash-tts` | 0 | 30s male TAG operations analyst in `R14b`; cautious office gossip. Overheard only. |
| `crew_exec_3` | **Admin Office coordinator** | `Crew` *(unauthored)* | **`Callirrhoe`** | `gemini-3.8-flash-tts` | 0 | 30s female TAG compliance coordinator in `R14b`; dry, observant. Overheard only. |
| `crew_exec_2` | **Admin Desk manager** | `Crew` *(unauthored)* | **`Sadachbia`** | `gemini-3.8-flash-tts` | 0 | 40s male logistics manager on a hushed desk call in `R14b`. Overheard only. |
| `crew_exec_4` | **Admin Desk clerk** | `Crew` *(unauthored)* | **`Laomedeia`** | `gemini-3.8-flash-tts` | 0 | 30s female procurement clerk on a hushed desk call in `R14b`. Overheard only. |
| `crew_board_1` | **Boardroom chair** | `Crew` *(unauthored)* | **`Pulcherrima`** | `gemini-3.8-flash-tts` | 0 | 40s female senior VP chairing the `R14d` board meeting. Overheard only. |
| `crew_board_2` | **Boardroom legal** | `Crew` *(unauthored)* | **`Achernar`** | `gemini-3.8-flash-tts` | 0 | 40s female legal/risk director in `R14d`; careful, clipped. Overheard only. |
| `crew_board_3` | **Boardroom research** | `Crew` *(unauthored)* | **`Fenrir`** | `gemini-3.8-flash-tts` | 0 | 50s male research liaison in `R14d` (distinct wing from `crew_mess`). Overheard only. |
| `crew_board_4` | **Boardroom ops** | `Crew` *(unauthored)* | **`Schedar`** | `gemini-3.8-flash-tts` | 0 | 40s male operations controller in `R14d` (distinct wing from Commons `crew_chat_5`). Overheard only. |
| `crew_admin_visitor` | **Reception visitor** | `Crew` *(unauthored)* | **`Umbriel`** | `gemini-3.8-flash-tts` | 0 | 30s male lab tech in `R14a` Reception (distinct wing from Commons `crew_crew_2`). Overheard only. |
| `crew_botanist_1` | **Grow Hall botanist A** | `Crew` *(unauthored)* | **`Algieba`** | `gemini-3.8-flash-tts` | 0 | 30s male botanist in `R12b` (his body, `botanist_1`, is a male model; the voice is shared with radio-only `radio_dock`). Overheard only. |
| `crew_botanist_2` | **Grow Hall botanist B** | `Crew` *(unauthored)* | **`Enceladus`** | `gemini-3.8-flash-tts` | 0 | 40s male senior hydroponics tech in `R12b` (his body, `botanist_2`, is a male model; distinct wing from Commons `crew_cook`). Overheard only. |
| `crew_botanist_3` | **Seed Lab specialist** | `Crew` *(unauthored)* | **`Sadaltager`** | `gemini-3.8-flash-tts` | 0 | 30s male seed-lab tech muttering in `R12c` (his body, `botanist_3`, is a male model; the voice is shared with radio-only `radio_launch` in the dive bay). Overheard only. |
| `crew_diver_1` | **Launch Hall diver** | `Crew` *(unauthored)* | **`Zubenelgenubi`** | `gemini-3.8-flash-tts` | 0 | 30s male diver in `R13b` (distinct wing from Admin `crew_exec_1`). Overheard only. |
| `crew_diver_2` | **Sample Store diver** | `Crew` *(unauthored)* | **`Sadachbia`** | `gemini-3.8-flash-tts` | 0 | 30s male sample handler in `R13e` (distinct wing from Admin `crew_exec_2`). Overheard only. |

Free-tier quota note: `gemini-2.5-flash-preview-tts` and `gemini-3.1-flash-tts-preview` each allow **10 requests a day** on this project's key (`GenerateRequestsPerDayPerProjectPerModel-FreeTier`, `limit: 10`, measured 2026-11-21); `gemini-2.5-pro-preview-tts` allows none. Empty and safety-blocked responses still count. One request covers a batch of up to 13 lines.

**3.8 two-speaker requests**: on 2026-11-25 `gemini-3.8-flash-tts` rejected a two-speaker request (HTTP 400, "Multi-speaker generation requests must specify speech_metadata.speaker for each text part"), which `vo-generate.ts` does not send. Record its speakers one per request: `--ids` already does, and `--mode all` needs `--no-pair`.

**2.5-flash retakes**: the long-pause retake note that stops 3.1 sighing makes 2.5-flash run on into minutes of silence, so 2.5-flash retakes use the plain note. Slow `dread` lines can still run away in a batch of 8; `--batch-size 4` worked. `vo-generate.ts` rejects any raw batch longer than `max(30 s, 8 s per line)` without writing clips (`<batch>.wav.rejected`).

Episode 3 Main Stairwell panel exchange (2026-12-12, `ep03-main-stairwell-refinement`). Giles (Algenib) recorded `stair_panel_car`, `stair_panel_check` and `stair_panel_desk` together. The last two were re-cut at the pause before “There we go” in `scripts/vo-recuts.json`. Okafor (Charon) recorded `stair_panel_anyone` separately. Both batches use `gemini-2.5-flash-preview-tts`. The three R16a overlap lines still use the Episode 2 masters.

Episode 2 synthesis lab (2026-12-13, `ep02-research-wing-polish`). The 15 lines in `wing_lab` replace the original meeting and call. Neil (Fenrir, 3.8) recorded in groups of three, three and two. Josh (Iapetus, 3.1) recorded all six replies together after the first two batches split mid-sentence. His older greeting and batch recuts are retired. `scripts/lib/voPauses.ts` limits pauses for both characters. Voss (Leda, 3.8) recorded her reply alone, with a clean onset in her normal working voice. The game applies the radio effect.

Episode 3 Conservatory (2026-12-18). The hails use the same recordings as Episode 4. The two questions after the calls and Giles’s reassurance about Katie Heins come from the joint `ep03-conservatory-bench` take. Keep “Heins” pronounced as on the radio. Giles’s greeting and maintenance directions come from `ep03-giles-conservatory`. Both sessions used Algenib for Giles and the joint session used Charon for Okafor, on `gemini-2.5-flash-preview-tts`.

### Subtitle name rule (`src/data/dialogue/speakers.json`)
- `DialogueLibrary.speaker(id)` looks up `src/data/dialogue/speakers.json` first and only falls back to cloning `speakers.crew` (`"name": "Crew"`) for unauthored `crew_*` IDs.
- Any named `crew_*` speaker whose name should appear in subtitles **must** have an explicit entry in `src/data/dialogue/speakers.json` (as done for `crew_cook` -> `"Bram"`). Keep the `crew_` prefix on the speaker ID so `npcIdForSpeaker()` in `src/ai/speakerBodies.ts` continues mapping `crew_<npcId>` to `<npcId>`.
- A new speaker also needs an entry in `scripts/lib/voCast.ts`; generating VO for a speaker without one fails with an error naming them, before any request.

## 3. Reference voice cast — non-verbal reactions (`scripts/vo-reactions.ts`)

The light, heavy and breath takes were cut by hand (2026-11-26): the pause splitter joined or missed takes, so `--resplit` on those batches would undo the cuts. Their raw recordings are in `previews/vo-batches/player-hit-feedback/`, cut with the same filter chain at (seconds): light 0.13-0.91, 3.86-4.97, 7.84-8.44, 11.32-11.92 (take 05 is its own request); heavy 0.28-1.12, 3.57-4.35, 9.17-11.26, 16.78-17.37, 22.73-23.47; breath 0.30-3.30, 4.71-7.81, 13.26-16.19.

Voss's run takes (`react_voss_gasp`, `_grunt`, `_cough`, 2026-11-27) were also cut by hand: each 3.8 request came back with silence, stray breaths and a loud blip in its last 0.15 s around the one reaction (and `cough_02` coughed five times), so a re-run of `vo-reactions.ts` on them re-encodes the whole take, blip included. Their raw takes are in `previews/vo-batches/voss-death-scene/`, cut with the same filter chain at (seconds): gasp 1.50-2.00, 0.82-1.35, 1.50-2.35; grunt 0.00-0.72, 1.62-2.55 (the second request; the first, 45 s long, is kept as `_rejected_45s`), 1.12-1.70; cough 0.00-0.25, 0.32-0.62, 0.33-0.55. Her gags (`react_voss_gag`, same day, same folder) likewise: gag 0.00-1.55 (a retch and a second catch), 0.00-0.90 (the first of about thirty gags in a 27 s request), 2.22-3.12 (a gag and its breath). Trim before the filters (`atrim=a:b,asetpts=PTS-STARTPTS,...`): with `-ss` after the input the fade-out times count from the raw take's start, and a cut that starts late comes out silent.

Reaction batches live in `scripts/lib/voReactionBatches.ts`. Each names a speaker and takes that speaker's voice and pinned model from `voCast.ts`. Only TTS takes have a batch; credited recordings have none, so regenerating can never overwrite them.

| Batch | Character | Voice / model | TTS clips (`public/assets/vo/`) | Credited recordings (not TTS) | Dialogue lines wired |
| --- | --- | --- | --- | --- | --- |
| `react_jay_pain` | Jay (`player`) | `Orus` / 3.1 | `react_jay_pain_01`–`03.mp3` | `react_jay_scare_01`–`03.mp3` | `bark_grab_jay_01`, `bark_grab_jay_02`, `bark_scare_jay_01`, `bark_scare_jay_02` |
| `react_jay_hurt_light`, `_mid`, `_heavy` | Jay (`player`), his reaction to a hit by its size | `Orus` / 3.1 | `react_jay_hurt_{light,mid,heavy}_01`–`05.mp3` (the three `react_jay_pain` takes join mid) | — | `hurt_jay_light`, `hurt_jay_mid`, `hurt_jay_heavy` (no subtitle; `barks.ts` picks) |
| `react_jay_breath` | Jay (`player`), heavy breathing at low health | `Orus` / 3.1 | `react_jay_breath_01`–`03.mp3` | — | none (the low-health bed plays them as sounds) |
| — (no TTS batch) | Giles (`engineer`) | — | — | `react_giles_cry_01`–`03.mp3` (megaboots `3yell2`, `3yell6`, `3yell1`; a different performer from Jay's shouts) | none (`sec_giles_05` was cut by `overhaul-priya-r08-death`) |
| `react_priya_choke` | Priya (`nurse`) | `Sulafat` / 3.1 | `react_priya_choke_01`–`03.mp3` | `react_priya_scream_01`–`03.mp3`, `react_priya_scream_slam_01`–`02.mp3`, `react_priya_cutoff_01`–`03.mp3` (no line uses the cut-off cries now) | `stinger_priya_03`, `sec_priya_06`, `sec_priya_21`, `sec_priya_22`, `stinger_priya_06` |
| `react_okafor_exhale` | Okafor's exhale and sniffle (`sec_okafor_22`), read by Jay's voice since it is not speech | `Orus` / 3.1 | `react_okafor_exhale_01.mp3` | — | `sec_okafor_22` |
| `react_voss_panic` | Voss (`crew_lab`) | `Leda` / 3.8 | `react_voss_panic_01`–`03.mp3` | `react_voss_scream_01`–`03.mp3` | `crew_lab_scream_01`, `drop_voss_02` (screams); `voss_panic_breath` sound (panic) |
| `react_voss_gasp`, `_grunt`, `_cough`, `_gag` (generate with `--per-take`) | Voss (`crew_lab`), her run to the glass: gasps, grunts at each blow, short wet coughs of blood, wet gags as she walks bent over | `Leda` / 3.8 | `react_voss_{gasp,grunt,cough,gag}_01`–`03.mp3` | — | none (`voss_gasp`, `voss_grunt`, `voss_cough`, `voss_gag` sounds in the `panic` beat) |

## 4. Direction, emotes & pronunciation

- **Acting register**: Grounded AAA sci-fi horror game voice acting (*Alien: Isolation* / *SOMA* feel) — conversational, never theatrical or robotic. Per-line emotional direction comes from `EMOTE_HINT` in `scripts/vo-generate.ts`.
- **Pronunciation guide** (included in every TTS prompt):
  - `Thalassa` = *thuh-LASS-uh*
  - `Giles` = *Jiles* (soft G)
  - `Okafor` = *oh-KAH-for*
  - `Priya` = *PREE-yuh*
  - `Heins` = *Hynz*

## 5. Audio encoding & file conventions

- **Raw batch archive**: `previews/vo-batches/<batch>.wav` (24 kHz mono 16-bit PCM, gitignored). Keep raw WAVs during iteration so `--resplit` costs 0 API calls. They are also what `scripts/vo-trace.ts` reads, so don't delete them. Batch names repeat, so a new recording first moves the old one to `previews/vo-batches/older/<batch>.<file time>.wav`; the plain name is always the newest. A bad cut can only be redone from its recording, and these exist on one PC.
- **Staging**: new clips are written to `previews/vo-staging/` and reach `public/assets/vo/` only after the word check in §8. A held clip waits there with a `.json` note of what was heard.
- **Shipped VO clips**: `public/assets/vo/<line_id>.mp3`
  - Format: mono (`-ac 1`), `24000 Hz`, `64 kbps` MP3
  - Filter chain: `highpass=f=75`, `12 ms` fade-in, `35 ms` fade-out, `loudnorm=I=-16:TP=-1.5:LRA=11`
- **Manifest**: Each line in `src/data/dialogue/*.json` and `src/data/episodes/*/dialogue/*.json` points to `"audio": "assets/vo/<line_id>.mp3"` (or a string array for reaction pools).
- **Generation record**: `scripts/vo-takes.json` (tracked in git). Every generated batch appends its batch name, speakers, voices, model, clip IDs and time. `--resplit` adds nothing, because it makes no new audio. A held clip is left out until `--accept` ships it, and `vo-recut.ts` adds nothing. Entries with `"source": "traced"` were reconstructed by `vo-trace.ts` for clips made before the record existed.
- **Radio-baked clips (each episode's cold open call, openspec `intro-cold-open`, `ep02-sub-descent-cinematic`)**: an
  episode's call takes ship as plain VO clips, and `scripts/cold-open-bake.ts <episode>` (§6) bakes them. Episode 1's, the
  `cold_halcyon_*` takes, become one radio clip,
  `public/assets/audio/ambience/cold-open-call.mp3` (sound `coldOpenCall`), writing each fragment's and dropout's time to
  `src/data/episodes/ep01/coldOpenCall.json` for the subtitles. An episode's bake may set `stretch`, an atempo on the whole joined call
  (voices, pauses and dropouts) with the cue times divided by it: Episode 2's is 0.8, slowing its call 20% to 18.2 s
  (openspec `ep02-audit-audio-vo` D1). Chain per fragment: `atrim` to its span, leading and trailing
  `silenceremove` at -42 dB (the last fragment keeps its hard end), `atempo=1.14`, `highpass=f=300`, `lowpass=f=3400`,
  `acompressor=threshold=-22dB:ratio=4:attack=5:release=60:makeup=4`, `asoftclip=type=tanh`. Dropouts between
  fragments, and in the long pause before "It's answering us", are band-passed pink noise (`anoisesrc=color=pink`,
  `highpass=f=500`, `lowpass=f=3000`, `tremolo=f=23:d=0.7`) with the voice gone. Joined, then
  `loudnorm=I=-17:TP=-1.5:LRA=9`, mono 24 kHz 64 kbps. It ends on the clipped "d—" with no fade; the cold open plays the
  squelch and stops the static on that instant. 13.7 s as baked on 2026-11-28 (the "Marsh" fragment was dropped to
  bring it near the 10-12 s target). Rerun the script after any retake; the spans in it are measured on the current takes.
- **More radio-bake pieces (Episodes 4-6, openspec `episode-radio-intros` D5)**: a fragment may carry a `caller` (the name its
  subtitle shows when it is not the episode's, written into its cue), a `gainDb` (a `volume` after the radio chain and before the final `loudnorm`: the chain's compressor and soft clip
  flatten a gain put ahead of it, as a +9 dB blast gave only +3 LU on 2026-12-09, so it is used to set the quiet lines under
  the loud ones; check it by ear), and `water`
  (`lowpass=f=1500,aecho=0.8:0.8:45|95:0.5|0.3,tremolo=f=0.8:d=0.2` ahead of the chain: a voice from deep water). An `sfx` piece
  mixes sound files at set times over a fixed length, through the radio chain, with a bracketed caption and none of a breach's
  stutter (Episode 6's four knocks). A replay is a fragment of the same take as an earlier one. `--cues` rewrites only
  `coldOpenCall.json` and leaves the shipped clip alone, failing if the pieces make a clip more than 20 ms off its length (used to add
  names to Episodes 2 and 3 without re-encoding them); `--out <dir>` bakes an audition into `<dir>` and touches no shipped file.
  A fragment's `caption` shows bracketed text in place of a name (a stage direction such as `[ his own voice, from deep water ]`). A bake's
  `linear: true` replaces the final `loudnorm` with one fixed gain (measured to -17 LUFS, then `alimiter` at 0.78), because `loudnorm`
  re-levels a whole call and would undo a deliberate loud blast (Episode 4's, about +8 LU over its whispers).
- **Masked clips (Topside, openspec `post-credits-two-weeks-before`, `post-credits-topside-call`)**: a speaker with a `takeDir` in `voCast.ts`
  keeps the plain takes that pass the word check there (`scripts/vo-plain/`, tracked in git, one request per line), and
  `scripts/topside-voice-bake.ts` makes the shipped clips from them and wires their dialogue lines. Chain:
  `rubberband=pitch=0.85:formant=preserved` (about −3 semitones), split into a plain voice and a masked one
  (`equalizer=f=700:t=q:w=1.2:g=6`, the hollow lacquer; `aecho=0.8:0.6:4:0.35`, one reflection inside the mask;
  `lowpass=f=4000`), mixed 0.75 masked to 0.25 plain, then the shipped VO tail (`highpass=f=75`, fades,
  `loudnorm=I=-16:TP=-1.5:LRA=11`), mono 24 kHz 64 kbps. Every output is word-checked and a failing clip does not ship;
  without the speech model (§8) nothing ships. Rerun it after any retake. `--pitch`, `--in` and `--out` bake an
  audition into another folder and leave the shipped clips alone. On the 2026-11-29 auditions, `Alnilam` passed at 0.75
  and failed a long line at 0.55, and `Iapetus` failed at 0.65.
- **Earpiece bleed (the caller on Josh's phone, openspec `ep02-sub-descent-cinematic` D10)**: the caller's words are a
  hidden script, `scripts/vo-murmur/script.json`, and are written nowhere else; the `sub_descent_murmur_*` dialogue lines
  are captioned `[Indistinct voice on the line]` under speaker `sub_caller`, whose subtitle name is empty.
  `scripts/earpiece-bleed-bake.ts` (§6) records each hidden line in Topside's voice on his model (`voCast.ts`
  `sub_caller`, one request per line, `--record`), keeps the plain take in `scripts/vo-murmur/` (tracked) only if it
  says its line, and bakes it. Chain: pauses inside the take capped at 0.3 s; Topside's mask (the masked-clips chain
  below, `scripts/lib/topsideMask.ts`, without its VO tail); `atempo=1.1` (a line's `tempo` overrides it: 1.3 for
  `murmur_03`); the earpiece band, `highpass=f=300` twice and `lowpass=f=1800` twice; the muffling,
  `lowpass=f=650` three times; the smear, `aecho=0.8:0.85:13|27|41|59|83|113|149|181:0.6|0.55|0.5|0.45|0.4|0.35|0.3|0.25`;
  `lowpass=f=750`; the signal's warble, `tremolo=f=6:d=0.35`; the light drive, `volume=9dB,asoftclip=type=tanh`;
  then the script's dropouts (`volume=0` over each span) and its `cut` (`atrim`, no fade), both as fractions of the
  take. Each clip is then set to 22 dB under the mean loudness of Josh's `sub_descent_josh_*` clips (EBU R128
  integrated, measured by the bake; -18.8 LUFS on 2026-12-03, so the murmurs ship at about -41 LUFS), with a 12 ms
  fade-in, a 35 ms fade-out unless cut, `alimiter`, mono 24 kHz 64 kbps. **Inverted word check**: the bake
  transcribes each clip at Josh's loudness (full voice) and as shipped, and ships it, and points its murmur line's
  `audio` at it, only if neither transcript recovers its hidden line: no full match, under 50% of its characters, and
  none of its words of three or more letters (`scripts/lib/earpieceBleed.ts` `murmurLeaks`, the reverse of
  `voCompare.ts`). Without the speech model nothing ships. The chain was tuned on 2026-12-03 until `base.en` heard no
  word of any of the seven lines at full voice; at the first try (band 300-1800 Hz and a short smear only) it heard
  every line. Josh's own clips are plain VO; the scene adds the cabin's room sound.
- **Phone lines (Hale in the post-credits call, openspec `post-credits-topside-call` D2)**: the `topside_call_hale_*`
  clips ship plain and word-checked like any line; the scene plays them through its own phone filter (a bus in
  `src/cinematic/topsideCallAudio.ts`), so a retake needs no bake.
- **Silence / sigh hygiene**: `gemini-3.1-flash-tts-preview` occasionally inserts long 1–2 s sighs or pauses on `laugh` / `relieved` lines. Always listen to flagged clips (`<-- CHECK`) and trim dead air before shipping.

## 6. Commands

Call Node directly (avoid `npm run vo:generate -- ...` in Windows PowerShell 5.1, which strips `--` and causes the script to fall back to `--mode audition`). The model always comes from `voCast.ts`.

```bash
# Bake an episode's cold open call from its takes (no API calls; §5): its clip under public/assets/audio/ambience/ and
# src/data/episodes/<episode>/coldOpenCall.json. The episode is required; each episode's pieces are listed in the script.
node --experimental-strip-types scripts/cold-open-bake.ts ep01

# Bake Topside's masked clips from the takes in scripts/vo-plain/ (no API calls; §5)
node --experimental-strip-types scripts/topside-voice-bake.ts

# Bake the caller's murmur on Josh's phone from the takes in scripts/vo-murmur/ (no API calls; §5): ships only clips the
# speech model cannot read, and wires their sub_descent_murmur_* lines. --record first records missing takes from the
# hidden script (one Gemini request each); --retake <id1,id2> re-records those; --out <dir> auditions without shipping
node --experimental-strip-types scripts/earpiece-bleed-bake.ts

# Generate or retake specific line IDs on each speaker's pinned model
node --experimental-strip-types scripts/vo-generate.ts --ids <id1,id2> --apply

# Every line that has no clip yet
node --experimental-strip-types scripts/vo-generate.ts --mode all --apply

# Re-split saved raw WAVs without making API calls
node --experimental-strip-types scripts/vo-generate.ts --ids <id1,id2> --resplit --apply

# Ship held clips after listening to them (--apply also wires their dialogue lines)
node --experimental-strip-types scripts/vo-generate.ts --accept <id1,id2> --apply

# Check shipped clips against their subtitles (all spoken lines, or only the ids given); changes nothing
node --experimental-strip-types scripts/vo-check.ts <id1> <id2>

# Re-cut clips from audio already on disk, as scripts/vo-recuts.json says (no API calls); --dry-run lists the spans
node --experimental-strip-types scripts/vo-recut.ts --only <id1,id2>

# Preview planned batches, with each batch's voices and model, without calling the API
node --experimental-strip-types scripts/vo-generate.ts --mode all --dry-run

# Regenerate one reaction batch (add --dry-run to see its voice, model and takes first)
node --experimental-strip-types scripts/vo-reactions.ts --only <batch> --apply

# One request per take (3.1 breaks multi-take reaction batches into bursts the splitter cannot regroup);
# --only then also accepts single take ids, to redo one bad take
node --experimental-strip-types scripts/vo-reactions.ts --only <batch-or-take-id> --per-take --apply

# Report which model made each clip and list every clip off its speaker's model
node --experimental-strip-types scripts/vo-trace.ts
```

## 7. Tracing which model made a clip

Each Gemini TTS model returns PCM in fixed-size chunks, so a raw batch WAV's sample count (data bytes / 2) divided by 480 leaves a remainder that identifies the model:

| Remainder | Model | Confirmed by |
| --- | --- | --- |
| 263 | `gemini-2.5-flash-preview-tts` | one-line probe, 2026-11-21 |
| 0 | `gemini-3.1-flash-tts-preview` | every logged 3.1 retake |
| 14 | `gemini-3.8-flash-tts` | logged reaction run |

Shipped MP3s are re-encoded and lose the signature. `scripts/vo-trace.ts` links each clip to its batch WAV by file time instead (the generators write every clip within about a second of its WAV), and infers the model of clips whose WAV was later overwritten from the surviving WAVs on either side. It flags, rather than guesses, any clip it can't place. Clips already in `vo-takes.json` are reported from the record and not traced again, because a newer batch with the same name may have overwritten the WAV they came from. `--write` adds entries only for clips the record doesn't cover yet; `--retrace` ignores the record and traces every clip from the WAVs.

For a new model, measure its signature with a one-line request before relying on it, and add it to `MODEL_SIGNATURES` in `scripts/lib/voTrace.ts`.

## 8. Verify after recording

### The word check

A batch is cut apart at its pauses, and a cut can land inside a line, giving one clip two lines and another half of one. So `vo-generate.ts` and `vo-recut.ts` transcribe each new clip on this machine and compare it with its subtitle (`scripts/lib/voCompare.ts`). Nothing is sent anywhere.

**Setup (once per machine):**

1. An ffmpeg build with the `whisper` filter (`ffmpeg -filters` lists it; the gyan.dev "full" Windows build has it).
2. The whisper.cpp model `ggml-base.en.bin` (about 150 MB) from `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin`, saved as `previews/models/ggml-base.en.bin` (gitignored). `VO_STT_MODEL` names a model file elsewhere.

Without them clips ship as before, and the run lists each one as **UNCHECKED**.

**Held clips.** A clip with a phrase missing or added stays in `previews/vo-staging/`; the shipped clip and the dialogue entry do not change. The run prints what was heard. Listen to the staged file, then either ship it with `--accept` (§6) or retake the line on its own (`--ids <id>`): a one-line take has no cut to get wrong. `--mode all` leaves held lines alone.

**Limits.** The small model mishears names and numbers and can drop a short exclamation ("Hey- hey!", "Traitor."), so a held clip is often fine. A missing or added word of under six letters can pass unless it belongs to the neighbouring line. Screams, gasps and `react_*` takes are not checked. A pass is not a listen.

### Also

- Listen to every `<-- CHECK` flagged clip and spot-check each re-recorded speaker against an existing clip on the same model from the same scene.
- Run `node --experimental-strip-types scripts/vo-trace.ts` and confirm the speaker no longer appears under "NOT ON THEIR SPEAKER'S PINNED MODEL"; then update the "Off-model clips" column in §2.
- Run `npm run typecheck` and `npm test -- scripts/lib/voCast.test.ts scripts/lib/voTts.test.ts scripts/lib/voBatches.test.ts scripts/lib/voReactionBatches.test.ts scripts/lib/voTakes.test.ts scripts/lib/voTrace.test.ts scripts/lib/voArchive.test.ts scripts/lib/voCompare.test.ts scripts/lib/voGate.test.ts scripts/lib/voRecut.test.ts`.

## Upper Deck performance check

Compare the stair hail and failed reply with the Conservatory call. Keep cabin comments conversational and reserve the through-wall treatment for the separation. Check the single Laundry memory with its room reflection. Listen to the rail memory and lift handoff in sequence, especially the pauses before Jay takes the channel. The updated takes use the pinned cast. The short local “No” reuses `sec_jay_02`. Recut sources and split times live in `scripts/vo-recuts.json`.
