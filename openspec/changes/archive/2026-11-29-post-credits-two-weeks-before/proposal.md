# Proposal

## Why

The slice ends on Priya's corpse rising and never shows who let the bloom loose. A scene partway through the end credits
can answer that for players who finish: two weeks before the outbreak, topside, Director Hale makes the deal that put the
fourth core in Lab B. It turns the "topside voice" Hale takes orders from (`docs/characters.md`, 2026-11-16 amendment)
into a figure on screen, still without a face, and pays off lines the player has already heard ("routine", "approved,
pending", "TAG appreciates you").

## What Changes

- After the four JUSTIN NGUYEN headline cards of the end credits that follow the slice, the credits fade to black,
  "TWO WEEKS BEFORE" fades in, and a short 3D scene (about 90 s) plays before the scrolling credits start.
- The scene is set in a Japanese loft topside (Sketchfab "Loft 16 interior", closed with a fourth wall). Hale stands; a
  man in a black suit and a red oni mask sits on the couch under a painting of a Japanese woman, arms out along the couch.
- Four shots, all led by depth of field:
  - **A:** an over-the-shoulder shot from behind Hale, reached by a rising arc from his right at knee height to his left
    at head height; the picture starts blurred and comes into focus as the camera settles.
  - **B:** a reverse over-the-shoulder shot past the masked man's shoulder; a rack focus pulls from soft onto Hale and
    leaves the shoulder and a horn blurred in the foreground.
  - **A':** back to the A framing.
  - **C:** a straight-on close-up on the mask, the masked man sitting up straight, a slow push-in, the mask tilts toward the camera, then a deep bass hit cuts to black.
- The two discuss the trench expedition, the four cores and "the fourth was warm", Lab B's culture work, Okafor's
  questions and the Halcyon's second core. Hale agrees. The masked man's last line is "Thank you, Director. TAG
  appreciates you."
- A new character, subtitled **Topside**, with a borrowed voice pitched down and baked through a mask filter, which must
  still pass the project's word check.
- A second TAG FM lounge track plays faintly in the loft and dies with the bass hit. The surveillance score that carries
  into the credits fades out before the scene; the main theme "Pressure" fades up for the scrolling credits.
- With reduced motion on, the camera does not move, but the focus changes and the mask's tilt still play.
- Escape at any point of the scene ends the credits and shows the main menu, as it does for the rest of the credits.
- The scene does not play when the credits are opened from the title menu.
- New assets: the loft (Sketchfab Standard), the oni mask (CC BY 4.0, MadeByYeshe), the suited body ("Male Character in
  Suit", CC BY, sthaarpit), the lounge track, the bass hit and the VO. All are credited; the credits test accepts the
  loft's non-CC licence.

## Capabilities

### New Capabilities
- `post-credits-scene`: the scene that plays inside the end credits after the slice: when it plays, its shots, focus and
  camera, its cast and staging, its dialogue and subtitles, its sound (lounge track, masked voice, bass hit), its
  reduced-motion form, and its loading and memory limits.

### Modified Capabilities
- `end-credits`: the credits after the slice gain a break between the headline cards and the scroll for the post-credits
  scene; the surveillance score fades out before it and the main theme carries the scroll; Escape during the scene goes
  to the main menu.

## Impact

- **Code:** `src/ui/credits.ts` (a pause point between the cards and the scroll), `src/app/shell.ts` (music handoff and
  starting the scene), a new lazily loaded scene module that owns its own renderer on the `#game` canvas after the session
  is gone, using `postprocessing`'s depth of field.
- **Data:** a cast folder for the masked man (`src/data/cast/topside/`), two couch poses, the scene's shot and line timing,
  dialogue lines and a `topside` speaker in `src/data/dialogue/speakers.json`, sounds in `src/audio/sounds/`.
- **Assets:** loft, mask and body GLBs with textures cut to the project's sizes; `tag-fm-02` lounge track; bass hit; baked
  masked VO and Hale's new lines.
- **Scripts:** a bake step for the mask voice (pitch shift with formants kept, mask filter), alongside
  `scripts/cold-open-bake.ts`; `scripts/lib/voCast.ts` gains the speaker.
- **Docs and credits:** `CREDITS.md`, the in-game model credits, `docs/characters.md` (the masked man and the second
  core), `docs/voice-casting-standard.md` (the borrowed voice and its chain), and the content map in `AGENTS.md`.
- **Tests:** `src/ui/credits.test.ts` (licence check widened), new tests for the scene's timeline and the credits break.
