/** Episode 3's Signals wing: the patch board, the knocking, the breakers' power, and what drags itself over the Skybridge (openspec ep03-left-outside D3, D6, D8, D9). Part of the sound registry: see index.ts. */

const oneshot = (name: string): string => `assets/audio/ambience/oneshot-signals-${name}.mp3`;

export const samples = {
  signalsTape: 'assets/audio/ambience/emitter-signals-tape.mp3',
  glassCurrent: 'assets/audio/ambience/emitter-glass-current.mp3',
  // Recorded wordless cry, filtered as the water reaches the mouth (CREDITS.md).
  relayHaleCry: 'assets/vo/react_petrakis_scream_01.mp3',
  // Ocean window, cut from the water, sub and impact recordings by scripts/relay-foley.mjs.
  relayShepherdPass: oneshot('shepherd-pass'),
  relayShepherdImpact: oneshot('shepherd-impact'),
  // ElevenLabs (scripts/ambience-generate.ts, `signals*` entries). Recorded only, no procedural fallback.
  /** Somebody polite knocking on the inside of the waiting room door. */
  signalsKnock: [oneshot('knock-1'), oneshot('knock-2')],
  /** A plug going into the patch board, and the call before it cut off. */
  signalsPatchIn: oneshot('patch-in'),
  signalsPatchOut: oneshot('patch-out'),
  /** The button of Hale's lift, with no power behind it. */
  signalsDeadButton: oneshot('dead-button'),
  /** The third breaker: the deck's feeds coming back one after another. */
  signalsPowerUp: oneshot('power-up'),
  /** Elias getting up out of his chair, behind Okafor. */
  signalsChairCreak: oneshot('chair-creak'),
  /** Elias behind Okafor while he stitches: a wet cough, three breaths, each worse, and the last one (D6). Sounds, not speech: the captions are `sig_elias_*` lines. */
  signalsEliasCough: oneshot('elias-cough'),
  signalsEliasBreath1: oneshot('elias-breath-1'),
  signalsEliasBreath2: oneshot('elias-breath-2'),
  signalsEliasBreath3: oneshot('elias-breath-3'),
  signalsEliasExhale: oneshot('elias-exhale'),
  /** Scraping from inside the duct at Signals, across the bridge and over Hale. */
  signalsDuctDrag: [oneshot('duct-drag-1'), oneshot('duct-drag-2')],
  /** Hale's door giving up its bolts to Giles. */
  signalsHaleLock: oneshot('hale-lock'),
  /** Mina tidying what she passes. */
  signalsDrawer: oneshot('drawer'),
  signalsPapers: oneshot('papers'),
  /** Okafor's flashlight after the hall breaker (D8 revised): struck, shaken, and its bulb buzzing back to life. */
  signalsTorchSmack: oneshot('torch-smack'),
  signalsTorchRattle: oneshot('torch-rattle'),
  signalsTorchBuzz: oneshot('torch-buzz'),
  /** The stitching's success cues (D16): a small step done, and a stitch pulled tight. */
  signalsStitchTick: oneshot('stitch-tick'),
  signalsStitchPull: oneshot('stitch-pull'),
};
