/**
 * The player's episode record (episode-select spec; add-episode-select D4): which episodes are finished and which are
 * unlocked. It sits beside the save slots, not in them, so deleting or overwriting a slot never loses it. The store is
 * the one the saves use: memory for a scratch session, so the player's own record is never touched there.
 */
import type { KeyValueStore } from '../core/storage.ts';

export const PROFILE_VERSION = 1;
/** Always unlocked. */
export const FIRST_EPISODE = 'ep01';

export interface ProfileData {
  version: number;
  completed: string[];
  unlocked: string[];
}

const fresh = (): ProfileData => ({ version: PROFILE_VERSION, completed: [], unlocked: [FIRST_EPISODE] });

const ids = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? [...new Set(v as string[])] : null);

export class ProfileStore {
  private readonly store: KeyValueStore;
  private readonly key: string;

  constructor(store: KeyValueStore, key = 'js-fps:profile') {
    this.store = store;
    this.key = key;
  }

  /** The record; a missing or damaged one reads as Episode 1 unlocked and nothing finished. */
  read(): ProfileData {
    const raw = this.store.get(this.key);
    if (raw === null) return fresh();
    try {
      const v = JSON.parse(raw) as Record<string, unknown>;
      const completed = ids(v['completed']);
      const unlocked = ids(v['unlocked']);
      if (v['version'] !== PROFILE_VERSION || !completed || !unlocked) throw new Error('bad shape');
      return { version: PROFILE_VERSION, completed, unlocked: unlocked.includes(FIRST_EPISODE) ? unlocked : [FIRST_EPISODE, ...unlocked] };
    } catch {
      console.warn('[profile] damaged episode record: starting from Episode 1 unlocked');
      return fresh();
    }
  }

  isCompleted(id: string): boolean {
    return this.read().completed.includes(id);
  }

  isUnlocked(id: string): boolean {
    return this.read().unlocked.includes(id);
  }

  /** Mark `id` finished and unlock `next` (if any). Idempotent. */
  complete(id: string, next: string | null): void {
    const p = this.read();
    if (!p.completed.includes(id)) p.completed.push(id);
    if (next && !p.unlocked.includes(next)) p.unlocked.push(next);
    this.store.set(this.key, JSON.stringify(p));
  }
}
