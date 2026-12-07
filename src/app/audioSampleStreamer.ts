import type { AudioEngine } from '../audio/engine.ts';
import type { SampleName } from '../audio/sounds.ts';
import { yieldIdle } from '../core/yieldFrame.ts';
import type { AudioPlanState, AudioSamplePlan, AudioSampleResolution } from './audioSamplePlan.ts';

/**
 * Bounded-concurrency gameplay audio streamer (openspec `stream-gameplay-audio`, design D3).
 *
 * - `prepareImmediate` loads the destination's immediate samples before releasing control and queues
 *   adjacent/approach samples in the background.
 * - `refresh` promotes any newly required immediate samples ahead of background work and appends
 *   newly reachable upcoming samples without duplicating already-loaded or queued work.
 * - `promote` immediately elevates an explicit bank (e.g. an encounter or terminal activation).
 */

export type StreamerAudio = Pick<AudioEngine, 'hasSample' | 'loadSamples'>;

export interface AudioSampleStreamerDeps {
  audio: StreamerAudio;
  menuAudio?: StreamerAudio;
  plan: Pick<AudioSamplePlan, 'resolve'>;
  state: () => AudioPlanState;
  urgentConcurrency?: number;
  backgroundConcurrency?: number;
}

export class AudioSampleStreamer {
  private readonly audio: StreamerAudio;
  private readonly menuAudio: StreamerAudio | undefined;
  private readonly plan: Pick<AudioSamplePlan, 'resolve'>;
  private readonly state: () => AudioPlanState;
  private readonly urgentConcurrency: number;
  private readonly backgroundConcurrency: number;
  private readonly urgentQueue: SampleName[] = [];
  private readonly backgroundQueue: SampleName[] = [];
  private readonly urgentSet = new Set<SampleName>();
  private readonly backgroundSet = new Set<SampleName>();
  private readonly inFlight = new Set<SampleName>();
  private readonly menuRequested = new Set<SampleName>();
  private urgentActive = 0;
  private backgroundActive = 0;
  private disposed = false;

  constructor(deps: AudioSampleStreamerDeps) {
    this.audio = deps.audio;
    this.menuAudio = deps.menuAudio;
    this.plan = deps.plan;
    this.state = deps.state;
    this.urgentConcurrency = Math.max(1, deps.urgentConcurrency ?? 4);
    this.backgroundConcurrency = Math.max(1, deps.backgroundConcurrency ?? 2);
  }

  /**
   * Prepare all immediate samples for `overrideState ?? state()`, awaiting completion before control
   * is released, and enqueue the upcoming set for bounded background streaming.
   */
  async prepareImmediate(
    overrideState?: AudioPlanState,
    onProgress?: (done: number, total: number) => void,
  ): Promise<AudioSampleResolution> {
    const res = this.plan.resolve(overrideState ?? this.state());
    if (this.disposed) return res;
    this.loadMenuSamples(res.menuSamples);
    const todo = res.immediate.filter((n) => !this.audio.hasSample(n));
    if (todo.length > 0) {
      await this.audio.loadSamples({
        names: todo,
        concurrency: this.urgentConcurrency,
        ...(onProgress ? { onProgress } : {}),
      });
    } else {
      onProgress?.(1, 1);
    }
    if (!this.disposed) this.enqueueBackground(res.upcoming);
    return res;
  }

  /** Re-resolve reachable rooms and active scenes; promote immediate needs and queue upcoming ones. */
  refresh(overrideState?: AudioPlanState): AudioSampleResolution {
    const res = this.plan.resolve(overrideState ?? this.state());
    if (this.disposed) return res;
    this.loadMenuSamples(res.menuSamples);
    this.enqueueUrgent(res.immediate);
    this.enqueueBackground(res.upcoming);
    return res;
  }

  /** Promote specific gameplay samples (e.g. an imminent trigger or encounter) to urgent priority. */
  promote(names: Iterable<SampleName>): void {
    if (this.disposed) return;
    this.enqueueUrgent(names);
  }

  /** Ensure specific menu-engine samples (e.g. terminal puzzle cues) are loaded. */
  promoteMenu(names: Iterable<SampleName>): void {
    if (this.disposed) return;
    this.loadMenuSamples(names);
  }

  dispose(): void {
    this.disposed = true;
    this.urgentQueue.length = 0;
    this.backgroundQueue.length = 0;
    this.urgentSet.clear();
    this.backgroundSet.clear();
    this.inFlight.clear();
    this.menuRequested.clear();
  }

  private loadMenuSamples(names: Iterable<SampleName>): void {
    if (!this.menuAudio) return;
    const todo: SampleName[] = [];
    for (const n of names) {
      if (this.menuAudio.hasSample(n) || this.menuRequested.has(n)) continue;
      this.menuRequested.add(n);
      todo.push(n);
    }
    if (todo.length > 0) void this.menuAudio.loadSamples({ names: todo, concurrency: 2 });
  }

  private enqueueUrgent(names: Iterable<SampleName>): void {
    for (const n of names) {
      if (this.audio.hasSample(n) || this.inFlight.has(n) || this.urgentSet.has(n)) continue;
      if (this.backgroundSet.has(n)) {
        this.backgroundSet.delete(n);
        const idx = this.backgroundQueue.indexOf(n);
        if (idx >= 0) this.backgroundQueue.splice(idx, 1);
      }
      this.urgentSet.add(n);
      this.urgentQueue.push(n);
    }
    this.pumpUrgent();
  }

  private enqueueBackground(names: Iterable<SampleName>): void {
    for (const n of names) {
      if (this.audio.hasSample(n) || this.inFlight.has(n) || this.urgentSet.has(n) || this.backgroundSet.has(n)) continue;
      this.backgroundSet.add(n);
      this.backgroundQueue.push(n);
    }
    this.pumpBackground();
  }

  private pumpUrgent(): void {
    while (!this.disposed && this.urgentActive < this.urgentConcurrency && this.urgentQueue.length > 0) {
      const name = this.urgentQueue.shift()!;
      this.urgentSet.delete(name);
      if (this.audio.hasSample(name) || this.inFlight.has(name)) continue;
      this.urgentActive++;
      this.inFlight.add(name);
      void this.audio
        .loadSamples({ names: [name], concurrency: 1 })
        .catch(() => undefined)
        .finally(() => {
          this.inFlight.delete(name);
          this.urgentActive--;
          this.pumpUrgent();
          this.pumpBackground();
        });
    }
  }

  private pumpBackground(): void {
    // Yield background slots while urgent work is waiting so imminent triggers never queue behind background decodes.
    while (
      !this.disposed &&
      this.urgentQueue.length === 0 &&
      this.backgroundActive < this.backgroundConcurrency &&
      this.backgroundQueue.length > 0
    ) {
      const name = this.backgroundQueue.shift()!;
      this.backgroundSet.delete(name);
      if (this.audio.hasSample(name) || this.inFlight.has(name)) continue;
      this.backgroundActive++;
      this.inFlight.add(name);
      void this.audio
        .loadSamples({ names: [name], concurrency: 1, idle: true })
        .then(() => (this.disposed ? undefined : yieldIdle()))
        .catch(() => undefined)
        .finally(() => {
          this.inFlight.delete(name);
          this.backgroundActive--;
          this.pumpUrgent();
          this.pumpBackground();
        });
    }
  }
}
