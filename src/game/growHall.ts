import type { Vector3 } from 'three';
import type { NpcActor } from '../ai/npcActor.ts';

type Focus = () => Vector3 | null;
type Botanist = Pick<NpcActor, 'lookAt' | 'talkLook' | 'position'>;
const VISIT_SECONDS = 15;

declare module '../core/events.ts' {
  interface EventMap {
    'hydro:inspect': { focus: Focus };
  }
}

/** The pair starts at their own work stations. Hand them back to the ambient
 * director once per visit, without ever booking a seat or issuing a walk. */
export class GrowHall {
  private watching: { wen: Botanist; focus: Focus } | null = null;
  private remaining = VISIT_SECONDS;

  get gathered(): boolean {
    return this.remaining > 0;
  }

  inspect(wen: Botanist | null, focus: Focus): void {
    const screen = focus();
    if (!this.gathered || !wen || !screen || wen.position.distanceTo(screen) > 2) return;
    this.watching = { wen, focus };
    // Let her greeting, the room exchange and any other spoken line win.
    wen.lookAt(() => wen.talkLook ? null : focus());
  }

  update(dt: number, inRoom: boolean, signed: boolean): void {
    if (!this.gathered) return;
    if (inRoom) this.remaining -= dt;
    if (signed || (!inRoom && this.remaining < VISIT_SECONDS) || (this.watching && !this.watching.focus())) this.remaining = 0;
    if (!this.gathered) this.release();
  }

  private release(): void {
    this.watching?.wen.lookAt(null);
    this.watching = null;
  }

  reset(): void {
    this.release();
    this.remaining = VISIT_SECONDS;
  }
}
