/**
 * The VO cast: one Gemini TTS voice and one pinned Gemini TTS model per speaker (voice-playback spec,
 * "Each speaker's pinned model is recorded with their voice"). Both `scripts/vo-generate.ts` and
 * `scripts/vo-reactions.ts` read this, so a speaker's model is never chosen anywhere else.
 * Changing a speaker's `model` is a recast: re-record all of their lines (docs/voice-casting-standard.md).
 */

export type TtsModel = 'gemini-2.5-flash-preview-tts' | 'gemini-3.1-flash-tts-preview' | 'gemini-3.8-flash-tts';

export interface CastMember {
  /** Speaker name used inside multi-speaker TTS prompts. */
  label: string;
  /** Gemini prebuilt voice name. */
  voice: string;
  /** The only model this speaker's lines are generated on. */
  model: TtsModel;
  profile: string;
  /**
   * Accent stated in every prompt. Without one the model picks an accent from context, and a short retake can
   * drift (2026-11-21: a one-line Heins retake came out Australian). Set it from listening to the speaker's
   * existing lines, never by guessing.
   */
  accent?: string;
  /**
   * For a speaker whose shipped clips are processed from their takes: the tracked folder the plain takes go to,
   * instead of `public/assets/vo`. The bake script that reads them writes the shipped clips.
   */
  takeDir?: string;
}

/** Where a clip that passes the word check lands, relative to the repo root: shipped, or kept as a bake's input. */
export const clipDir = (speaker: string): string => castFor(speaker).takeDir ?? 'public/assets/vo';

export const CAST: Readonly<Record<string, CastMember>> = {
  engineer: {
    label: 'Giles',
    voice: 'Algenib',
    model: 'gemini-2.5-flash-preview-tts',
    profile: 'August Giles, 42, weathered deep-sea systems engineer, blue-collar, gravelly warmth, wry dry humour hiding exhaustion and nerves.',
  },
  medic: {
    label: 'Okafor',
    voice: 'Charon',
    model: 'gemini-2.5-flash-preview-tts',
    profile: 'Dr. Tomas Okafor, 50s, deep warm calm trauma surgeon; disciplined, measured authority; voice drops quiet when genuinely afraid.',
  },
  player: {
    label: 'Jay',
    voice: 'Orus',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Jay, 30s, steady grounded station security officer; kind, attentive, conversational lower-mid male voice.',
  },
  nurse: {
    label: 'Priya',
    voice: 'Sulafat',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Priya Anand, 29, warm cheerful sharp medical nurse; friendly, competent, affectionate teasing with coworkers.',
  },
  chief: {
    label: 'Heins',
    voice: 'Kore',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Katie Heins, 38, no-nonsense security chief; crisp, brisk, firm, slightly annoyed by corporate secrecy.',
    accent: 'General American',
  },
  director: {
    label: 'Hale',
    voice: 'Rasalgethi',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Director Hale, 48, smooth polished corporate station administrator; calm and rehearsed on intercom, clipped and nervous under stress.',
  },
  // The masked man of the post-credits scene (openspec post-credits-two-weeks-before D8): borrows an overheard-only
  // voice, and ships only after `scripts/topside-voice-bake.ts` pitches and masks the takes.
  topside: {
    label: 'Topside',
    voice: 'Alnilam',
    model: 'gemini-3.8-flash-tts',
    profile: 'A powerful man seen only behind a lacquer mask, 50s; unhurried, quiet and amused; low and even, close to the listener; never raises his voice.',
    takeDir: 'scripts/vo-plain',
  },
  pa: {
    label: 'StationPA',
    voice: 'Gacrux',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'TAG Industries automated station PA voice; smooth, mature, calm, overly polite, detached retro-corporate announcement.',
  },
  crew_ruiz: {
    label: 'Ruiz',
    voice: 'Aoede',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Ines Ruiz, 30s, relaxed breezy comms technician; friendly morning banter.',
  },
  crew_cook: {
    label: 'Bram',
    voice: 'Enceladus',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Bram, 45, dry deadpan station cook; raspy, tired, wry humour.',
  },
  crew_sung: {
    label: 'Sung',
    voice: 'Achird',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Sung, 30, friendly station diver just returning from shore leave; warm, easygoing.',
  },
  crew_lab: {
    label: 'Voss',
    voice: 'Leda',
    model: 'gemini-3.8-flash-tts',
    profile: 'Dr. Lena Voss, 34, sharp anxious microbiologist; terrified and pleading when infected.',
  },
  crew_botanist: {
    label: 'Botanist',
    voice: 'Puck',
    model: 'gemini-3.1-flash-tts-preview',
    profile: 'Station hydroponics botanist; conversational, dryly amused, slightly exasperated.',
  },
  crew_assistant: {
    label: 'Assistant',
    voice: 'Despina',
    model: 'gemini-3.8-flash-tts',
    profile: 'Director Hale administrative assistant; quiet, tense, anxious around corporate secrets.',
  },
  // Local callers and the six signatories in Episode 3's working morning.
  morning_caller: {
    label: 'Caller', voice: 'Umbriel', model: 'gemini-3.8-flash-tts',
    profile: 'Accounts clerk in his forties. He knows Mina is telling him as much as she can.',
  },
  morning_hydro: {
    label: 'Hydroponics', voice: 'Erinome', model: 'gemini-3.8-flash-tts',
    profile: 'Botanist on her last call from Hydroponics. Working to be heard without raising her voice.',
  },
  morning_security: {
    label: 'Security', voice: 'Gacrux', model: 'gemini-3.1-flash-tts-preview',
    profile: 'The recorded Security extension uses the station PA voice. Smooth, mature, calm, overly polite and detached.',
  },
  morning_holm: {
    label: 'Holm', voice: 'Achird', model: 'gemini-3.8-flash-tts',
    profile: 'Male hydroponics technician, early thirties. Trying to sound capable on a difficult errand.',
  },
  morning_ferreira: {
    label: 'Ferreira', voice: 'Iapetus', model: 'gemini-3.8-flash-tts',
    profile: 'Father in his thirties trying to get his family home. Hides his fear behind practical questions.',
  },
  morning_oyelaran: {
    label: 'Oyelaran', voice: 'Achernar', model: 'gemini-3.8-flash-tts',
    profile: 'Woman in her forties, careful and courteous. Clipped delivery from exhaustion.',
  },
  morning_duval: {
    label: 'Duval', voice: 'Vindemiatrix', model: 'gemini-3.8-flash-tts',
    profile: 'Middle-aged woman seeking her missing husband. Frightened, restrained, quietly hopeful.',
  },
  morning_brandt: {
    label: 'Brandt', voice: 'Schedar', model: 'gemini-3.8-flash-tts',
    profile: 'Male shift supervisor in his fifties, unusually hesitant, trying to keep his voice steady.',
  },
  morning_abara: {
    label: 'Abara', voice: 'Laomedeia', model: 'gemini-3.8-flash-tts',
    profile: 'Young adult woman in work clothes, caught outside the pressure door. Breathless and frightened.',
  },
  // Mina Castell and Elias, of Hale's front office (openspec ep03-left-outside D10): the Episode 1 extras `crew_assistant`
  // and `crew_exec_1` given names, so they keep those speakers' voices and models.
  mina: {
    label: 'Mina',
    voice: 'Despina',
    model: 'gemini-3.8-flash-tts',
    profile: 'Mina Castell, 30s, Director Hale\'s assistant. Unfailingly polite, quiet and precise. Even in scenes where she is hurt she keeps up her front-desk manners by habit.',
  },
  elias: {
    label: 'Elias',
    voice: 'Zubenelgenubi',
    model: 'gemini-3.8-flash-tts',
    profile: 'Elias, 30s male TAG operations analyst. Dry, warm and low-key. Jokes easily with a friend on shift and uses the same humour to comfort her later.',
  },
  crew_mess: {
    label: 'Crew',
    voice: 'Fenrir',
    model: 'gemini-3.8-flash-tts',
    profile: 'Casual off-shift station crew member in the mess hall; wry morning greeting.',
  },
  crew_maint: {
    label: 'Maint',
    voice: 'Iapetus',
    model: 'gemini-3.8-flash-tts',
    profile: 'Tired maintenance tech in the dive bay; practical, low-key warning.',
  },
  crew_dock_guard: {
    label: 'Guard',
    voice: 'Alnilam',
    model: 'gemini-3.1-flash-tts-preview',
    profile: '40s, dock security guard who has scanned the same crew every morning for years; patient, dry, warm under the routine.',
  },
  // The overheard Commons pairs (in-world-audio spec), recorded one speaker per request (voice-casting-standard §2).
  crew_crew_2: {
    label: 'BarMan',
    voice: 'Umbriel',
    model: 'gemini-3.8-flash-tts',
    profile: 'Off-shift lab hand on a stool at the Commons bar, 30s man; easygoing gossip who notices small odd things; talking quietly to the person beside him.',
  },
  crew_bar_1: {
    label: 'BarWoman',
    voice: 'Autonoe',
    model: 'gemini-3.8-flash-tts',
    profile: 'Off-shift crew member at the Commons bar, 30s woman; dry, unbothered, quick to brush things off; talking quietly to the person beside her.',
  },
  crew_wall_1: {
    label: 'WallWoman',
    voice: 'Vindemiatrix',
    model: 'gemini-3.8-flash-tts',
    profile: 'Station clerk leaning on the Commons wall, 40s woman; practical, mildly teasing, grows uneasy only slowly; talking quietly to a colleague.',
  },
  crew_chat_5: {
    label: 'WallMan',
    voice: 'Schedar',
    model: 'gemini-3.8-flash-tts',
    profile: 'Maintenance engineer standing in the Commons, 40s man; tired, careful, worried by what his readings say; talking quietly to a colleague.',
  },
  // Station blackout radio chatter (station-power spec): voices only heard over the radio, each at a station post.
  radio_ops: {
    label: 'Ops',
    voice: 'Zephyr',
    model: 'gemini-3.8-flash-tts',
    profile: '30s, station comms operator on the open channel, trying to keep order as reports pour in; clipped, professional, fraying.',
  },
  radio_dock: {
    label: 'Dock',
    voice: 'Algieba',
    model: 'gemini-3.8-flash-tts',
    profile: 'Dock security guard calling in from the Docking Ring, out of breath, running and terrified.',
  },
  radio_hydro: {
    label: 'Hydro',
    voice: 'Erinome',
    model: 'gemini-3.8-flash-tts',
    profile: 'Young hydroponics technician hiding in the Grow Hall; crying, whispering into the radio so nothing hears her.',
  },
  radio_launch: {
    label: 'Launch',
    voice: 'Sadaltager',
    model: 'gemini-3.8-flash-tts',
    profile: 'Station diver in the Launch Hall, shouting over rushing water and alarms; panicked, urgent.',
  },
  // The cold open's distress call (openspec intro-cold-open): shares Callirrhoe with the overheard R14b coordinator
  // (`crew_exec_3`), far from the cold open and never on radio; the baked radio chain disguises it further.
  radio_halcyon: {
    label: 'Halcyon',
    voice: 'Callirrhoe',
    model: 'gemini-3.8-flash-tts',
    profile:
      '30s female crew member of the supply sub Halcyon, calling on an open channel three days out; breathless, frightened, holding her voice down, words tumbling and breaking off.',
  },
  // Episode 2's cold open: TAG's dive team on the trench wall and their surface control, over helmet comms on day -17
  // (openspec ep02-sub-descent-cinematic D11). All 30 Gemini voices are taken, so each shares one with an overheard-only
  // speaker (the Commons bar man, the Commons wall man, the desk clerk); none is the Halcyon's Callirrhoe, and the baked
  // radio chain (docs/voice-casting-standard.md §5) sets them apart. Radio only.
  diver_a: {
    label: 'Diver',
    voice: 'Umbriel',
    model: 'gemini-3.8-flash-tts',
    profile:
      '30s male TAG dive-team diver on the trench wall, in a helmet, calling on the team channel; easygoing and professional at first, then wary and hushed as something changes. Breath through a regulator between phrases.',
  },
  diver_b: {
    label: 'Diver',
    voice: 'Schedar',
    model: 'gemini-3.8-flash-tts',
    profile:
      '40s male TAG dive-team diver working beside the first on the trench wall; tired, careful, dry; his voice drops and slows when he sees something in the lights. Helmet comms, regulator breath.',
  },
  dive_control: {
    label: 'Dive Control',
    voice: 'Laomedeia',
    model: 'gemini-3.8-flash-tts',
    profile: '30s female TAG dive control on the surface survey vessel; brisk, calm, clipped checklist radio manner, a little strained at the end of a long expedition.',
  },
  // Episode 3's cold open: Station Meridian's held emergency channel four months before Thalassa's outbreak
  // (openspec ep03-opening-and-cold-open D2). Opposite-gender voices borrowed from Ep 1 extras (neither used in Ep 2 or
  // prior cold opens); the baked radio chain sets them apart. Radio only.
  meridian_comms: {
    label: 'MeridianComms',
    voice: 'Algieba',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male comms officer aboard TAG Station Meridian on an emergency radio channel; frayed, strained, and desperate after hours without help, tipping into raw fury and sudden terror.',
  },
  meridian_recovery: {
    label: 'RecoveryVessel',
    voice: 'Achernar',
    model: 'gemini-3.8-flash-tts',
    profile: '40s female TAG recovery-vessel operator on the approach channel; calm, procedural, detached retro-corporate passive-voice manner, completely unmoved by panic.',
  },
  // Episodes 4-6's cold open calls (openspec episode-radio-intros D6). Every Gemini voice is already used once, so each
  // shares one with a small overheard part; the baked radio chain sets them apart. Radio only. TAG's operator at Anvil is
  // `meridian_recovery`, Okafor `medic`, Heins `chief`, and Topside `topside`: none of them is recast.
  anvil_caller: {
    label: 'AnvilCaller',
    voice: 'Autonoe',
    model: 'gemini-3.8-flash-tts',
    profile: '40s female crew member of TAG Station Anvil hiding with eighteen others in the crew quarters, whispering into an emergency radio; controlled, frightened, listening hard between phrases.',
  },
  helen_ward: {
    label: 'Ward',
    voice: 'Vindemiatrix',
    model: 'gemini-3.8-flash-tts',
    profile: 'Dr. Helen Ward, Kessler Deep marine biologist. A mature, warm, precise speaking voice. Her private field recordings turn from quiet delight to fear. Even exhausted she is careful about what she can prove.',
  },
  kessler_recovery: {
    label: 'RecoveryDiver',
    voice: 'Achird',
    model: 'gemini-3.8-flash-tts',
    profile: 'Male TAG recovery worker in a sealed suit, speaking into a headset. An ordinary working voice, startled to hear a survivor. Urgent but keeping his voice down.',
  },
  kessler_survey: {
    label: 'KesslerSurvey',
    voice: 'Puck',
    model: 'gemini-3.8-flash-tts',
    profile: '20s male seabed surveyor on Kessler Deep making a routine hydrophone report; cheerful, curious, easily amused, the smile draining out of his voice as the report goes on.',
  },
  harbour_control: {
    label: 'HarbourControl',
    voice: 'Schedar',
    model: 'gemini-3.8-flash-tts',
    profile: '50s male harbour control operator on the night watch at a mainland port; friendly, half awake, kind, routine radio manner; knows nothing is wrong.',
  },
  // Multi-room overheard crew & solo ambient speakers (living-station-audio), recorded single-speaker on 3.8.
  crew_exec_1: {
    label: 'ExecMan',
    voice: 'Zubenelgenubi',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male TAG operations analyst in the Admin Open Office; low-key, cautious corporate gossip, speaking quietly to a coworker.',
  },
  crew_exec_3: {
    label: 'ExecWoman',
    voice: 'Callirrhoe',
    model: 'gemini-3.8-flash-tts',
    profile: '30s female TAG compliance coordinator in the Admin Open Office; dry, observant, lowered voice in an open office.',
  },
  crew_exec_2: {
    label: 'DeskMan',
    voice: 'Sadachbia',
    model: 'gemini-3.8-flash-tts',
    profile: '40s male TAG logistics manager speaking quietly into a desk telephone; polite, tired corporate routine.',
  },
  crew_exec_4: {
    label: 'DeskWoman',
    voice: 'Laomedeia',
    model: 'gemini-3.8-flash-tts',
    profile: '30s female TAG procurement clerk speaking quietly into a desk telephone; brisk, mildly exasperated.',
  },
  crew_board_1: {
    label: 'BoardChair',
    voice: 'Pulcherrima',
    model: 'gemini-3.8-flash-tts',
    profile: '40s female TAG senior VP chairing a closed boardroom meeting; crisp, polished, measured corporate authority.',
  },
  crew_board_2: {
    label: 'BoardLegal',
    voice: 'Achernar',
    model: 'gemini-3.8-flash-tts',
    profile: '40s female TAG legal and risk director in the boardroom; careful, clipped, wary of liability.',
  },
  crew_board_3: {
    label: 'BoardScience',
    voice: 'Fenrir',
    model: 'gemini-3.8-flash-tts',
    profile: '50s male TAG research liaison in the boardroom; gravelly, pragmatic, pushing back gently against corporate spin.',
  },
  crew_board_4: {
    label: 'BoardOps',
    voice: 'Schedar',
    model: 'gemini-3.8-flash-tts',
    profile: '40s male TAG operations controller in the boardroom; bottom-line focused, impatient about downtime.',
  },
  crew_admin_visitor: {
    label: 'AdminVisitor',
    voice: 'Umbriel',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male station lab technician waiting in TAG Reception; mildly frustrated, trying to stay polite.',
  },
  crew_botanist_1: {
    label: 'HydroManA',
    voice: 'Algieba',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male hydroponics botanist in the Grow Hall; practical, attentive to his plants, quietly puzzled.',
  },
  crew_botanist_2: {
    label: 'HydroManB',
    voice: 'Enceladus',
    model: 'gemini-3.8-flash-tts',
    profile: '40s male senior hydroponics technician in the Grow Hall; dry, observant, unimpressed by maintenance excuses.',
  },
  crew_botanist_3: {
    label: 'SeedTech',
    voice: 'Sadaltager',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male seed-lab specialist muttering quietly to himself while checking trays in the Seed Lab; calm, absorbed.',
  },
  crew_diver_1: {
    label: 'LaunchDiver',
    voice: 'Zubenelgenubi',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male deep-sea diver in the Launch Hall; grounded, plainspoken, slightly unsettled by the last dive.',
  },
  crew_diver_2: {
    label: 'StoreDiver',
    voice: 'Sadachbia',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male dive-bay sample handler muttering quietly over cold-store manifests in Sample Store; methodical, dry.',
  },
  nick: {
    label: 'Nick', voice: 'Algieba', model: 'gemini-3.1-flash-tts-preview',
    profile: 'Detective Nick Cousineau, mid-thirties. Warm, low, conversational British English. Dry understated wit with his oldest friend. Quiet sincerity, no police manner at home.',
  },
  road_landlord: { label: 'Landlord', voice: 'Gacrux', model: 'gemini-3.1-flash-tts-preview', profile: 'Friendly, apologetic middle-aged landlord on a local call.' },
  road_recruit: { label: 'Recruitment', voice: 'Kore', model: 'gemini-3.1-flash-tts-preview', profile: 'Measured and efficient recruitment officer leaving a voicemail.' },
  road_news: { label: 'Newsreader', voice: 'Erinome', model: 'gemini-3.1-flash-tts-preview', profile: 'British local news presenter, neutral studio delivery.' },
  road_narrator: { label: 'Narrator', voice: 'Schedar', model: 'gemini-3.1-flash-tts-preview', profile: 'Quietly fascinated older nature documentary narrator.' },
  josh: {
    label: 'Josh',
    voice: 'Iapetus',
    model: 'gemini-3.1-flash-tts-preview',
    profile: '30s male TAG marine scientist (Josh Burrill), alone in the Port Wing; thoughtful, quiet and grounded, frightened but keeping his head.',
  },
  // The caller on Josh's phone in Episode 2's opening (openspec ep02-sub-descent-cinematic D10): Topside's voice and
  // model, heard only as an unintelligible murmur. Its words live only in `scripts/vo-murmur/script.json`, never in the
  // dialogue; `scripts/earpiece-bleed-bake.ts` records them there and ships only clips the speech model cannot read.
  sub_caller: {
    label: 'Caller',
    voice: 'Alnilam',
    model: 'gemini-3.8-flash-tts',
    profile: 'A powerful man in his 50s on the phone to a new hire; unhurried, quiet and pleasant; low and even, never raises his voice.',
    takeDir: 'scripts/vo-murmur',
  },
  crew_freight_sci: {
    label: 'FreightScientist',
    voice: 'Fenrir',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male TAG synthesis technician (Neil Ashby) in the research wing; friendly, quick and a little too talkative with the first new face in weeks. In Freight Storage he is already bled out, a weak, wet, failing voice; the direction of each line says which.',
  },
  // The research wing's vault guards (openspec ep02-vault-checkpoint D2), in Jay's body model (male). Neither voice is a
  // main character's: Sadaltager is Episode 1's radio-only Launch Hall diver and an overheard Seed Lab tech,
  // Zubenelgenubi two overheard Episode 1 extras.
  crew_kerrigan: {
    label: 'Kerrigan',
    voice: 'Sadaltager',
    model: 'gemini-3.8-flash-tts',
    profile: '50s male TAG vault security officer (Dale Kerrigan), the senior of two at the research wing vault desk; by the book, tired, even and unhurried, not unkind.',
  },
  crew_pruitt: {
    label: 'Pruitt',
    voice: 'Zubenelgenubi',
    model: 'gemini-3.8-flash-tts',
    profile: 'Late 20s male TAG vault security officer (Theo Pruitt), the junior at the vault desk; easygoing, joking, bored, a little cheeky with his senior.',
  },
  // The research offices' two telemetry analysts (Episode 2, W4). Neither voice is a main character's: Pulcherrima is
  // Episode 1's overheard boardroom chair, Sadachbia two overheard Episode 1 extras (`crew_exec_2`, `crew_diver_2`).
  crew_hartley: {
    label: 'Hartley',
    voice: 'Pulcherrima',
    model: 'gemini-3.1-flash-tts-preview',
    profile: '40s female TAG senior telemetry analyst (Dr. Imogen Hartley) in the research wing offices; dry, tired, guarded and careful about clearance, keeps her head down, polite but firm.',
  },
  crew_petrakis: {
    label: 'Petrakis',
    voice: 'Sadachbia',
    model: 'gemini-3.8-flash-tts',
    profile: '30s male TAG telemetry analyst (Dr. Owen Petrakis) in the research wing offices; curious, restless, a nervous joker who talks too much and notices things he should not.',
  },
};

/** The cast entry for `speaker`. Throws before any request is made when the speaker has none. */
export function castFor(speaker: string): CastMember {
  const c = CAST[speaker];
  if (!c) throw new Error(`No cast entry for speaker "${speaker}": add them to scripts/lib/voCast.ts with a voice and a pinned model`);
  return c;
}

/** The speaker's profile as it goes into a prompt, with their accent pinned when they have one. */
export function promptProfile(speaker: string): string {
  const c = castFor(speaker);
  return c.accent ? `${c.profile} Speaks with a ${c.accent} accent on every line; never any other accent.` : c.profile;
}

/** The one model shared by every speaker in a batch. Throws if they differ, since one request runs on one model. */
export function batchModel(speakers: readonly string[]): TtsModel {
  const models = new Set(speakers.map((s) => castFor(s).model));
  if (models.size !== 1) throw new Error(`Speakers [${speakers.join(', ')}] are pinned to different models (${[...models].join(', ')}); record them in separate batches`);
  return [...models][0]!;
}
