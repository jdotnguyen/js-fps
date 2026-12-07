/**
 * Pure, deterministic CRT oscilloscope carrier-lock simulation (signal-lock-terminal spec,
 * openspec ep03-skybridge-and-relay D3).
 *
 * Tunes player frequency & phase against an active carrier hold (such as Tokyo HQ's 1.9 s uplink hold),
 * engages carrier lock within tolerance, and sequentially flushes all queued distress packets.
 */

export interface SignalLockDef {
  readonly id: string;
  readonly header: string;
  readonly title: string;
  readonly subtitle: string;
  readonly banner: string;
  readonly targetFreq: number;
  readonly targetPhase: number;
  readonly initialFreq: number;
  readonly initialPhase: number;
  readonly tolerance: number;
  readonly packets: number;
  readonly harmonic: number;
}

export const SIGNAL_LOCKS: Readonly<Record<string, SignalLockDef>> = {
  relay_tokyo_hold: {
    id: 'relay_tokyo_hold',
    header: 'TAG INDUSTRIES // SURFACE DISTRESS RELAY v3.1',
    title: 'CARRIER SIGNAL LOCK',
    subtitle: 'TOKYO HQ ADMINISTRATIVE HOLD ACTIVE (LATENCY 1.9 S) · 7 DISTRESS PACKETS QUEUED',
    banner: 'HOLD SEVERED // 7 OF 7 DISTRESS PACKETS TRANSMITTED',
    targetFreq: 68,
    targetPhase: 34,
    initialFreq: 24,
    initialPhase: 78,
    tolerance: 5,
    packets: 7,
    harmonic: 2.25,
  },
};

export function getSignalLock(id: string): SignalLockDef {
  const def = SIGNAL_LOCKS[id];
  if (!def) throw new Error(`Unknown signal lock "${id}"`);
  return def;
}

const clamp100 = (v: number): number => Math.max(0, Math.min(100, Math.round(v)));

export interface SignalTuningSnapshot {
  readonly frequency: number;
  readonly phase: number;
}

export class SignalLockState {
  readonly def: SignalLockDef;
  private freq: number;
  private ph: number;
  private sent = 0;
  private holdSevered = false;

  constructor(def: SignalLockDef, saved?: SignalTuningSnapshot) {
    this.def = def;
    this.freq = clamp100(saved?.frequency ?? def.initialFreq);
    this.ph = clamp100(saved?.phase ?? def.initialPhase);
  }

  get frequency(): number {
    return this.freq;
  }

  get phase(): number {
    return this.ph;
  }

  get snapshot(): SignalTuningSnapshot {
    return { frequency: this.freq, phase: this.ph };
  }

  get flushedPackets(): number {
    return this.sent;
  }

  get severed(): boolean {
    return this.holdSevered;
  }

  get complete(): boolean {
    return this.sent >= this.def.packets;
  }

  get locked(): boolean {
    return (
      Math.abs(this.freq - this.def.targetFreq) <= this.def.tolerance &&
      Math.abs(this.ph - this.def.targetPhase) <= this.def.tolerance
    );
  }

  /** Normalized alignment percentage (0..100). Reaches 100 at exact target match. */
  get alignment(): number {
    const df = Math.abs(this.freq - this.def.targetFreq) / 100;
    const dp = Math.abs(this.ph - this.def.targetPhase) / 100;
    const err = Math.min(1, Math.hypot(df, dp) * 1.15);
    return Math.round((1 - err) * 100);
  }

  setFrequency(value: number): boolean {
    if (this.holdSevered) return false;
    const next = clamp100(value);
    if (next === this.freq) return false;
    this.freq = next;
    return true;
  }

  nudgeFrequency(delta: number): boolean {
    return this.setFrequency(this.freq + delta);
  }

  setPhase(value: number): boolean {
    if (this.holdSevered) return false;
    const next = clamp100(value);
    if (next === this.ph) return false;
    this.ph = next;
    return true;
  }

  nudgePhase(delta: number): boolean {
    return this.setPhase(this.ph + delta);
  }

  /**
   * Drop the administrative hold (when locked) and transmit the next queued distress packet.
   * Rejected if the carrier is not locked or all packets are already sent.
   */
  flushNextPacket(): boolean {
    if (this.complete) return false;
    if (!this.holdSevered && !this.locked) return false;
    this.holdSevered = true;
    this.sent++;
    return true;
  }

  /** Sample the target Tokyo hold carrier wave at normalized x in [0, 1] and phase time t. */
  sampleTarget(u: number, t = 0): number {
    return waveformAt(u, this.def.targetFreq, this.def.targetPhase, this.def.harmonic, t);
  }

  /** Sample the player-tuned cancellation/lock waveform at normalized x in [0, 1] and phase time t. */
  samplePlayer(u: number, t = 0): number {
    return waveformAt(u, this.freq, this.ph, this.def.harmonic, t);
  }
}

function waveformAt(u: number, freq: number, phase: number, harmonic: number, t: number): number {
  const cycles = 1.6 + (freq / 100) * 5.2;
  const shift = (phase / 100) * Math.PI * 2;
  const base = Math.sin(u * Math.PI * 2 * cycles + shift + t);
  const overtone = 0.28 * Math.sin(u * Math.PI * 2 * cycles * harmonic + shift * 1.5 - t * 0.6);
  return (base + overtone) / 1.28;
}
