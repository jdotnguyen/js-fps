import * as THREE from 'three';
import type { SessionServices } from '../../episodeSession.ts';
import { handContacts } from './morningHands.ts';
import { fingerPose } from './minaFingers.ts';
import { papers } from './morningDetails.ts';

export type DeskItem = 'drawer' | 'photo' | 'diary' | 'callbacks';
export type DocumentItem = 'card' | 'place' | 'manifest' | 'list' | 'clipboard' | 'entry' | 'sign';
export type ReviewItem = DeskItem | DocumentItem;
export type ReviewServices = Pick<SessionServices,'camera' | 'playerBody' | 'settings'>;
const durations = {
  drawer: 1.95, photo: 1.24, diary: 1.64, callbacks: 1.45,
  card: 1.52, place: 1.28, manifest: 1.2, list: 1.74, clipboard: .55, entry: 1.45, sign: 2.48,
};

// The same track runs backwards on put-down, even halfway through the
// initial reach. Return the print or leaf to its first side before lowering.
export class DeskReview {
  readonly item: ReviewItem;
  readonly row: number;
  readonly count: number;
  readonly duration: number;
  time = 0;
  spread = 0;
  index = 0;
  closing = false;
  stow = 0;
  sawRevision = false;

  constructor(item: ReviewItem, row = -1) {
    this.item = item;
    this.row = row;
    this.count = item === 'callbacks' ? papers.callbacks.length - 1 :
      item === 'card' || item === 'clipboard' || this.automatic ? 1 : 2;
    this.duration = durations[item];
  }

  get automatic() {
    return this.item === 'place' || this.item === 'list' || this.item === 'entry' || this.item === 'sign';
  }

  get ready() { return this.time === this.duration && !this.closing; }

  turn(delta = 1) {
    if (!this.ready || this.count === 1) return false;
    this.index = (this.index + delta + this.count) % this.count;
    return true;
  }

  step(dt: number, sound: (name: 'signalsDrawer' | 'signalsPapers') => void) {
    const before = this.time;
    if (this.automatic) {
      this.time = Math.min(this.duration,before + dt);
      const cue = this.item === 'place' ? .88 : .35;
      if (before < cue && this.time >= cue) sound('signalsPapers');
      return this.time === this.duration;
    }
    if (this.item === 'card' && this.closing && this.time === this.duration) {
      if (!this.stow) sound('signalsPapers');
      this.stow = Math.min(1,this.stow + dt*1.8);
      return this.stow === 1;
    }
    const drawer = this.item === 'drawer';
    const list = this.item === 'callbacks';
    if (this.closing && !list) this.index = 0;
    const spread = this.spread;
    const limit = dt * (list ? 3.8 : 2);
    this.spread += THREE.MathUtils.clamp(this.index - spread,-limit,limit);
    if (this.item === 'manifest' && this.spread === 1) this.sawRevision = true;
    if (this.closing) {
      if (!spread || list) this.time = Math.max(0,before - dt * 1.55);
      const replace = drawer ? 1.48 : .65;
      if (before > replace && this.time <= replace) sound('signalsPapers');
      if (drawer && before > 1.08 && this.time <= 1.08) sound('signalsDrawer');
    } else {
      this.time = Math.min(this.duration,before + dt);
      if (drawer && before < .5 && this.time >= .5) sound('signalsDrawer');
      const take = drawer ? 1.31 : .48;
      if (before < take && this.time >= take) sound('signalsPapers');
    }
    return this.closing && this.time === 0;
  }
}

type Body = NonNullable<SessionServices['playerBody']>['humanoid'];

// Render-only lean. PlayerBody supplies a fresh root position each frame
// but uses the previous heading to animate turns, so restore it first.
export function reviewPose() {
  const hands = handContacts();
  const heading = new THREE.Quaternion(), facing = new THREE.Quaternion();
  const up = new THREE.Vector3(0,1,0);
  let posed: THREE.Object3D | undefined;
  let bound: ReturnType<typeof bind> | undefined;
  function bind(body: Body) {
    const pinch = (side: 'R' | 'L') => fingerPose(body,side,b =>
      b.finger === 'thumb' ? [-.39,.86,-.1][b.phalanx-1]! : .12 - b.restCurl);
    const hook = fingerPose(body,'R',b => b.finger === 'thumb' ? .18 : b.phalanx === 1 ? .36 : .95);
    const trace = fingerPose(body,'R',b => b.finger === 'index' ? -b.restCurl : b.finger === 'thumb' ? .18 : .51);
    return { body, hook, trace, R: pinch('R'), L: pinch('L') };
  }
  function place(body: Body, position: THREE.Vector3, yaw: number, weight: number) {
    if (bound?.body !== body) bound = bind(body);
    posed = body.group;
    heading.copy(posed.quaternion);
    posed.quaternion.slerp(facing.setFromAxisAngle(up,yaw),weight);
    posed.position.lerp(position,weight);
    posed.updateMatrixWorld(true);
    return bound;
  }
  function restoreHeading() {
    if (!posed) return;
    posed.quaternion.copy(heading);
    posed = undefined;
  }
  return { hands, place, restoreHeading };
}
