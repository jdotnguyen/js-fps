/**
 * Episode 5's post-credits scene, "kessler call" (docs/ep05-story.md, Post-credits · Tokyo): Topside at his window while
 * Recovery Control reports over the voice link, then at the coffee table as the Kessler channel calls in. The loft, the
 * masked man, the timeline and the room's mix are Episode 1's (topsideCall.ts); this module adds its own data, a place
 * at the window, the screen on the table and the two voices that come out of it.
 *
 * Both calls are heard from the screen on the table, never in the ear: Recovery on a clean voice link, the Kessler
 * channel narrower, with a carrier hiss and a slap of delay, so the two are told apart by ear as well as by the screen.
 * The channel carries the caller (`phone.caller`, Evan's voice) and Topside's own masked voice coming back to him.
 *
 * A line with no recording gets a silent clip of its `minDuration`, so its subtitle is timed, and subtitles are shown
 * whatever the setting until every line has a voice. Evan's and the masked lines reuse the cold open's takes when they
 * have none of their own.
 */
import * as THREE from 'three';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS, TOPSIDE_CROWD, type SampleName } from '../audio/sounds.ts';
import { Rng } from '../core/rng.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep05/cinematic/kessler_call.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep05/dialogue/south_line.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateKesslerCall, type TopsideCallScene } from '../data/types/cinematic.ts';
import { audioUrls, validateChapter, type DialogueLine } from '../data/types/dialogue.ts';
import { subtitleDuration } from '../dialogue/library.ts';
import { createGltfLoader } from '../render/gltf.ts';
import { CinematicPlayer, type CutView, type SceneData } from './player.ts';
import { SceneAudioGraph, type SceneAudioOutput, type SceneSound } from './sceneAudio.ts';
import { lineCues, type ActorView, type SampleOptions } from './timeline.ts';
import type { TopsideCallDeps, TopsideCallOptions } from './topsideCall.ts';
import { FEED_URLS, loadSceneAssets, type SceneAssets, type SceneClips, type SceneFiles, type SceneSources } from './topsideCallAssets.ts';
import { startTopsideCallAudio } from './topsideCallAudio.ts';
import { TopsideCallStage } from './topsideCallStage.ts';
import { sampleTimeline, sceneEnds, timelineSchedule, type PhoneSample, type TimelineSample, type TimelineSchedule } from './topsideCallTimeline.ts';

const TOPSIDE = 'topside';
/** Recovery Control, on the voice link that is open when the scene starts. */
const RECOVERY = 'meridian_recovery';
/** Topside's masked voice from the cold open, coming back over the Kessler channel. */
const ECHO = 'topside_voice';
/** The pose that has him at the window; every other pose is at the couch. */
const AT_WINDOW = 'idle';
/** Slack for times that are sums of decimals. */
const EPSILON = 1e-6;

/** Voices heard from the device, captioned apart from the people in the chapter. Neither moves Topside's jaw. */
const VOICE_OF: Readonly<Record<string, string>> = { sl_tokyo_05: 'evan_voice', sl_tokyo_07: ECHO };
/** Lines that are the cold open's take again: its recording serves both. */
const SAME_TAKE: Readonly<Record<string, string>> = { sl_tokyo_05: 'sl_opening_05', sl_tokyo_07: 'sl_opening_07' };
const NAMES: Record<string, string> = {
  [RECOVERY]: 'Recovery Control',
  [TOPSIDE]: 'Topside',
  evan_voice: "Evan's voice",
  [ECHO]: "Topside's voice",
};

/** Where a line is heard: in the room (Topside himself), on Recovery's voice link, or on the Kessler channel. */
export type Route = 'room' | 'link' | 'channel';

/**
 * Each line's route, from its voice, with the rules that keep the two calls apart: Recovery has finished before the
 * Kessler channel rings, nothing is heard on the channel before it is answered or after the cut, and the first voice
 * on it is the scene's `phone.caller`. Throws on a scene that breaks one.
 */
export function routeLines(scene: TopsideCallScene, voices: ReadonlyMap<string, string>, lineSeconds: (id: string) => number): Map<string, Route> {
  const { phone, bassHit } = scene;
  if (phone.caller === RECOVERY || phone.caller === TOPSIDE || phone.caller === ECHO) {
    throw new Error(`kessler call: phone.caller "${phone.caller}" must be the voice that calls in on the Kessler channel`);
  }
  const routes = new Map<string, Route>();
  const cues = lineCues(scene);
  for (const { id, at } of cues) {
    const voice = voices.get(id);
    const route: Route | null = voice === TOPSIDE ? 'room' : voice === RECOVERY ? 'link' : voice === phone.caller || voice === ECHO ? 'channel' : null;
    if (!route) throw new Error(`kessler call: line "${id}" has the voice "${voice}", which is heard on neither call`);
    if (route === 'link' && at + lineSeconds(id) > phone.ring + EPSILON) {
      throw new Error(`kessler call: Recovery's "${id}" runs past the Kessler channel's ring (${phone.ring} s)`);
    }
    if (route === 'channel' && (at < phone.answer || at >= bassHit.at)) {
      throw new Error(`kessler call: "${id}" is on the Kessler channel outside the call (${phone.answer} s to the cut)`);
    }
    routes.set(id, route);
  }
  const first = cues.find(({ id }) => routes.get(id) === 'channel');
  if (!first || voices.get(first.id) !== phone.caller) {
    throw new Error(`kessler call: the first voice on the Kessler channel must be phone.caller "${phone.caller}"`);
  }
  return routes;
}

/** The scene's data, validated, with each line's recording and route. `chapterRaw` is for tests. */
export function kesslerCallData(chapterRaw: unknown = chapterJson): {
  data: SceneData & { scene: TopsideCallScene };
  voiceUrls: Map<string, string>;
  routes: Map<string, Route>;
} {
  const chapter = validate(validateChapter, chapterRaw, 'data/episodes/ep05/dialogue/south_line.json');
  const all = new Map(chapter.lines.map((l) => [l.id, l]));
  const tokyo = chapter.lines.filter((l) => l.id.startsWith('sl_tokyo_'));
  const voices = new Map(tokyo.map((l) => [l.id, VOICE_OF[l.id] ?? l.speaker]));
  const check = validateKesslerCall({ lines: voices, poses: new Set(Object.keys(posesJson.poses)), sounds: new Set(Object.keys(SAMPLE_URLS)) });
  const scene = validate(check, sceneJson, 'data/episodes/ep05/cinematic/kessler_call.json');
  const lines = new Map<string, DialogueLine>(tokyo.map((l) => [l.id, { ...l, speaker: voices.get(l.id)! }]));
  const routes = routeLines(scene, voices, (id) => {
    const line = lines.get(id)!;
    return subtitleDuration(line.text, line.minDuration ?? 3);
  });
  const voiceUrls = new Map<string, string>();
  for (const line of tokyo) {
    const audio = line.audio ?? all.get(SAME_TAKE[line.id] ?? '')?.audio ?? null;
    const url = audioUrls(audio)[0];
    if (url) voiceUrls.set(line.id, url);
  }
  return { data: { label: 'kessler call', scene, ends: sceneEnds(scene), lines, names: NAMES }, voiceUrls, routes };
}

function sampleUrl(name: string): string {
  const url: string | readonly string[] = SAMPLE_URLS[name as SampleName];
  return typeof url === 'string' ? url : url[0]!;
}

function sources(ctx: BaseAudioContext): SceneSources {
  return {
    baseUrl: import.meta.env.BASE_URL,
    gltf: createGltfLoader,
    mocap: async () => {
      const core = await import('../data/mocapCore.ts');
      return new MocapLibrary(core.default as unknown as RawMocapFile);
    },
    audio: async (url, signal) => {
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return ctx.decodeAudioData(await res.arrayBuffer());
    },
    // The tablet's CAM 04 feed is never shown here: an empty element, so no clip is fetched.
    video: async () => document.createElement('video'),
  };
}

// ---------------------------------------------------------------- the mix

/** The screen on the table as a loudspeaker in the loft: its direct sound, and a little of the room. */
export const TABLE_SPEAKER = { dry: 0.8, wet: 0.3 } as const;
/**
 * The Kessler channel: narrower and more resonant than the voice link (PHONE_LINE), driven less so the masked take
 * stays clear, with a slap of delay from the long line down.
 */
export const KESSLER_CHANNEL = {
  highpass: 380,
  lowpass: 2800,
  resonance: { frequency: 850, gain: 5, q: 1.4 },
  drive: 1.6,
  echo: { delay: 0.12, gain: 0.22 },
  makeup: 1.15,
} as const;
/** The channel's carrier hiss on the effects bus: up over `fade` seconds once it is answered, cut with the room. */
export const CARRIER = { level: 0.035, fade: 0.4, centre: 1200, q: 0.6, seconds: 2 } as const;
/** Seconds the devices' sound takes to reach zero on the bass hit. */
const CUT = 0.008;

/** A soft clipping curve: tanh at `drive`, scaled back to unity at full scale. */
function softClip(drive: number, points = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) curve[i] = Math.tanh(drive * ((i / (points - 1)) * 2 - 1)) / Math.tanh(drive);
  return curve;
}

/** The Kessler channel's chain, ending in `into`; its input is returned. */
function kesslerChannel(graph: SceneAudioGraph, into: AudioNode): AudioNode {
  const { ctx } = graph;
  const c = KESSLER_CHANNEL;
  const chain = [
    new BiquadFilterNode(ctx, { type: 'highpass', frequency: c.highpass, Q: 0.7 }),
    new BiquadFilterNode(ctx, { type: 'lowpass', frequency: c.lowpass, Q: 0.7 }),
    new BiquadFilterNode(ctx, { type: 'peaking', frequency: c.resonance.frequency, Q: c.resonance.q, gain: c.resonance.gain }),
    new WaveShaperNode(ctx, { curve: softClip(c.drive), oversample: '2x' }),
    new DynamicsCompressorNode(ctx, { threshold: -28, knee: 6, ratio: 5, attack: 0.004, release: 0.15 }),
    new GainNode(ctx, { gain: c.makeup }),
  ].map((node) => graph.keep(node));
  chain.slice(1).reduce<AudioNode>((from, node) => from.connect(node), chain[0]!);
  const out = chain.at(-1)!;
  out.connect(into);
  const delay = graph.keep(new DelayNode(ctx, { delayTime: c.echo.delay, maxDelayTime: 1 }));
  out.connect(delay).connect(graph.keep(new GainNode(ctx, { gain: c.echo.gain }))).connect(into);
  return chain[0]!;
}

/** A loop of white noise, the same every time. */
function hiss(ctx: BaseAudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(CARRIER.seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rng = new Rng('kessler-channel');
  for (let i = 0; i < data.length; i++) data[i] = rng.next() * 2 - 1;
  return buffer;
}

/**
 * The scene's sound, with scene time 0 at context time `t0`: Episode 1's room (the lounge, the crowd, the device's buzz
 * and click, the bass hit) with Topside's own lines in it, and the two calls out of the screen on the table.
 */
export function startKesslerCallAudio(
  output: SceneAudioOutput,
  clips: SceneClips,
  after: (ms: number, fn: () => void) => void,
  t0: number,
  plan: TimelineSchedule,
  routes: ReadonlyMap<string, Route>,
): SceneSound {
  const on = (route: Route): Map<string, AudioBuffer> => new Map([...clips.lines].filter(([id]) => routes.get(id) === route));
  const room = startTopsideCallAudio(output, { ...clips, lines: on('room') }, after, t0, plan);

  const devices = new SceneAudioGraph(output, after);
  const { ctx } = devices;
  const hit = t0 + plan.bassHitAt;
  const cutAtHit = (into: AudioNode): GainNode => {
    const node = devices.keep(new GainNode(ctx, { gain: 1 }));
    node.gain.setValueAtTime(1, hit);
    node.gain.linearRampToValueAtTime(0, hit + CUT);
    node.connect(into);
    return node;
  };

  const voice = cutAtHit(devices.bus(output.volumes.voice));
  const table = devices.keep(new GainNode(ctx, { gain: 1 }));
  table.connect(devices.keep(new GainNode(ctx, { gain: TABLE_SPEAKER.dry }))).connect(voice);
  const reverb = devices.keep(new ConvolverNode(ctx, { buffer: devices.room('small_office', 'kessler-call-table') }));
  table.connect(reverb).connect(devices.keep(new GainNode(ctx, { gain: TABLE_SPEAKER.wet }))).connect(voice);

  const link = on('link');
  devices.lines(t0, plan.lines, link, voice, devices.phoneLine(table), new Set(link.keys()));
  const channel = on('channel');
  devices.lines(t0, plan.lines, channel, voice, kesslerChannel(devices, table), new Set(channel.keys()));

  // The carrier: there from the answer, still there at the cut (nobody hangs up).
  const carrier = devices.keep(new GainNode(ctx, { gain: 0 }));
  carrier.gain.setValueAtTime(0, t0 + plan.phone.answer);
  carrier.gain.linearRampToValueAtTime(CARRIER.level, t0 + plan.phone.answer + CARRIER.fade);
  carrier.connect(cutAtHit(devices.bus(output.volumes.sfx)));
  const band = devices.keep(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: CARRIER.centre, Q: CARRIER.q }));
  band.connect(carrier);
  const noise = devices.source(hiss(ctx), true);
  noise.connect(band);
  devices.tail(noise);
  noise.start(t0 + plan.phone.answer);
  noise.stop(hit + CUT);

  return {
    end: () => {
      room.end();
      devices.end();
    },
    stop: () => {
      room.stop();
      devices.stop();
    },
  };
}

// ---------------------------------------------------------------- the stage

/** What the screen shows: Recovery's link until the Kessler channel rings, then the channel. */
type ScreenState = 'link' | 'linkTalking' | 'ringing' | 'ringingLit' | 'channel';

/** The screen's words by state: a heading, a detail and a status line, with its colours. */
const SCREEN: Readonly<Record<ScreenState, { title: string; detail: string; status: string; ink: string; ground: string }>> = {
  link: { title: 'RECOVERY CONTROL', detail: 'VOICE LINK', status: 'LINK OPEN', ink: '#9fd4dc', ground: '#061116' },
  linkTalking: { title: 'RECOVERY CONTROL', detail: 'VOICE LINK', status: 'RECEIVING', ink: '#c8f2f8', ground: '#08171d' },
  ringing: { title: 'INCOMING AUDIO CHANNEL', detail: 'KESSLER DEEP', status: 'ACCEPT', ink: '#ffc35c', ground: '#2a1d07' },
  ringingLit: { title: 'INCOMING AUDIO CHANNEL', detail: 'KESSLER DEEP', status: 'ACCEPT', ink: '#ffe0a3', ground: '#3d2a09' },
  channel: { title: 'KESSLER DEEP', detail: 'AUDIO CHANNEL OPEN', status: '', ink: '#d8e2e4', ground: '#0a0c0e' },
};

/** How far the screen shakes on the table while it buzzes, in metres. */
const BUZZ_SHAKE = 0.0012;

/** `seconds` as the channel's timer reads it. */
function timer(seconds: number): string {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Episode 1's set, with Topside able to stand at the window and one screen where its phone lay. */
class KesslerCallStage extends TopsideCallStage {
  private readonly windowAt = new THREE.Vector3();
  private readonly couchAt = new THREE.Vector3();
  private readonly device = new THREE.Group();
  private readonly deviceAt = new THREE.Vector3();
  private readonly screenCanvas = document.createElement('canvas');
  private readonly screenMap: THREE.CanvasTexture;
  private readonly slab = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.01, 0.16), new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.35, metalness: 0.6 }));
  private readonly face: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** What the screen last drew, so it is redrawn only when that changes. */
  private shown = '';
  private screenFreed = false;

  constructor(assets: SceneAssets, staging: TopsideCallScene['staging'], firstPose: string) {
    super(assets, staging, firstPose);
    const stand = staging.marks['windowStand'];
    if (!stand) throw new Error('kessler call: the staging has no "windowStand" mark');
    this.windowAt.fromArray(stand);
    this.couchAt.copy(this.topside.group.position);
    this.phone.group.visible = false;
    this.tablet.group.visible = false;

    this.screenCanvas.width = 768;
    this.screenCanvas.height = 512;
    this.screenMap = new THREE.CanvasTexture(this.screenCanvas);
    this.screenMap.colorSpace = THREE.SRGBColorSpace;
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.224, 0.146), new THREE.MeshBasicMaterial({ map: this.screenMap }));
    this.face.rotation.x = -Math.PI / 2;
    this.face.position.y = 0.0105;
    this.slab.position.y = 0.005;
    this.slab.castShadow = true;
    this.slab.receiveShadow = true;
    this.device.add(this.slab, this.face);
    this.deviceAt.fromArray(staging.props.phone.position);
    this.device.position.copy(this.deviceAt);
    this.device.rotation.y = THREE.MathUtils.degToRad(staging.props.phone.yaw);
    this.scene.add(this.device);
    this.showScreen('link', '');
    this.place(firstPose);
  }

  private place(pose: string): void {
    this.topside.group.position.copy(pose === AT_WINDOW ? this.windowAt : this.couchAt);
  }

  override cut(view: ActorView): void {
    this.place(view.pose);
    super.cut(view);
  }

  /** The screen and its buzz on the table at scene time `t`; `linkTalking` while Recovery is speaking. */
  showDevice(phone: PhoneSample, linkTalking: boolean, t: number): void {
    const state: ScreenState =
      phone.state === 'dark' ? (linkTalking ? 'linkTalking' : 'link') : phone.state === 'ringing' ? (phone.buzzing ? 'ringingLit' : 'ringing') : 'channel';
    this.showScreen(state, state === 'channel' ? timer(phone.seconds) : SCREEN[state].status);
    this.device.position.copy(this.deviceAt);
    if (phone.buzzing) {
      this.device.position.x += Math.sin(t * 157) * BUZZ_SHAKE;
      this.device.position.z += Math.sin(t * 211) * BUZZ_SHAKE;
    }
  }

  private showScreen(state: ScreenState, status: string): void {
    const key = `${state}|${status}`;
    if (key === this.shown) return;
    this.shown = key;
    const ctx = this.screenCanvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = this.screenCanvas;
    const look = SCREEN[state];
    ctx.fillStyle = look.ground;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = look.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.fillText(look.title, width / 2, height * 0.3, width - 48);
    ctx.font = '44px Arial, sans-serif';
    ctx.fillText(look.detail, width / 2, height * 0.5, width - 48);
    ctx.fillRect(width * 0.2, height * 0.64, width * 0.6, 6);
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText(status, width / 2, height * 0.8, width - 48);
    this.screenMap.needsUpdate = true;
  }

  override dispose(): void {
    if (this.screenFreed) return;
    this.screenFreed = true;
    this.device.removeFromParent();
    this.slab.geometry.dispose();
    (this.slab.material as THREE.Material).dispose();
    this.face.geometry.dispose();
    this.face.material.dispose();
    this.screenMap.dispose();
    this.screenCanvas.width = 0;
    this.screenCanvas.height = 0;
    super.dispose();
  }
}

class KesslerCall extends CinematicPlayer<SceneAssets, KesslerCallStage, TimelineSample> {
  private readonly topside: TopsideCallScene;
  private readonly plan: TimelineSchedule;
  private readonly voiceUrls: ReadonlyMap<string, string>;
  private readonly routes: ReadonlyMap<string, Route>;
  private readonly loadAssets: TopsideCallDeps['loadAssets'];

  constructor(opts: TopsideCallOptions) {
    const { data, voiceUrls, routes } = kesslerCallData();
    const unvoiced = voiceUrls.size < data.lines.size;
    super(
      {
        surface: () => opts.canvas().then((canvas) => ({ canvas })),
        audio: opts.audio,
        quality: opts.quality,
        reducedMotion: opts.reducedMotion,
        subtitles: () => unvoiced || opts.subtitles(),
        parent: opts.parent,
        win: opts.deps?.win,
        createPicture: opts.deps?.createPicture,
      },
      data,
    );
    this.topside = data.scene;
    this.plan = timelineSchedule(data.scene);
    this.voiceUrls = voiceUrls;
    this.routes = routes;
    this.loadAssets = opts.deps?.loadAssets ?? ((files, signal) => loadSceneAssets(sources(opts.audio.ctx), files, signal));
  }

  /** `seconds` of nothing, standing in for a clip. */
  private silence(seconds: number): AudioBuffer {
    const { ctx } = this.opts.audio;
    return ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  }

  protected async load(signal: AbortSignal): Promise<SceneAssets> {
    const { sounds } = this.topside;
    const files: SceneFiles = {
      music: sampleUrl(sounds.music),
      crowd: sampleUrl(TOPSIDE_CROWD),
      bassHit: sampleUrl(sounds.bassHit),
      buzz: sampleUrl(sounds.buzz),
      speaker: sampleUrl(sounds.speaker),
      hangUp: sampleUrl(sounds.hangUp),
      lines: this.voiceUrls,
      feed: FEED_URLS,
    };
    const assets = await this.loadAssets(files, signal);
    try {
      const lines = new Map(assets.clips.lines);
      for (const { id } of this.plan.lines) {
        if (!lines.has(id)) lines.set(id, this.silence(this.data.lines.get(id)!.minDuration ?? 3));
      }
      // Nobody hangs up: the channel is still open at the cut.
      return { ...assets, clips: { ...assets.clips, lines, hangUp: this.silence(0.1) } };
    } catch (err) {
      assets.dispose();
      throw err;
    }
  }

  protected lineClip(id: string): AudioBuffer {
    return this.assets!.clips.lines.get(id)!;
  }

  protected makeStage(assets: SceneAssets, first: TimelineSample): KesslerCallStage {
    return new KesslerCallStage(assets, this.topside.staging, first.view!.cast[TOPSIDE]!.pose);
  }

  protected override prepareStage(stage: KesslerCallStage, renderer: Parameters<TopsideCallStage['bakeLattice']>[0]): void {
    stage.bakeLattice(renderer);
  }

  protected sample(t: number, options: SampleOptions): TimelineSample {
    return sampleTimeline(this.topside, t, options);
  }

  protected cut(stage: KesslerCallStage, view: CutView): void {
    stage.cut(view.cast[TOPSIDE]!);
  }

  protected frame(stage: KesslerCallStage, sample: TimelineSample, t: number): void {
    const { view, line } = sample;
    if (view) {
      stage.headTilt = view.headTilt;
      stage.move = view.move;
    }
    stage.showDevice(sample.phone, !!line && this.routes.get(line.id) === 'link', t);
  }

  protected startSound(t0: number): SceneSound {
    return startKesslerCallAudio(this.opts.audio, this.assets!.clips, this.after, t0, this.plan, this.routes);
  }
}

/** The `kessler_call` entry for the shell's post-credits scene makers. */
export function createKesslerCall(opts: TopsideCallOptions) {
  const call = new KesslerCall(opts);
  return {
    prepare: (...args: Parameters<KesslerCall['prepare']>) => call.prepare(...args),
    afterCards: (...args: Parameters<KesslerCall['play']>) => call.play(...args),
    dispose: () => call.dispose(),
  };
}
