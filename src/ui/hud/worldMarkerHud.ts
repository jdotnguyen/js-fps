import * as THREE from 'three';
import { h } from '../dom.ts';
import { edgeArrow, pointOnScreen, stackIndices, tetherVisible, type EdgePlacement } from '../edgeMarker.ts';
import type { WorldMarkerResult } from '../wayfinding.ts';

const tmp = new THREE.Vector3();
const tmpPoint = new THREE.Vector3();
const tmpView = new THREE.Vector3();
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Gap between stacked edge arrows, in px. */
const STACK_STEP = 34;

interface Slot {
  el: HTMLElement;
  glyph: HTMLElement;
  dist: HTMLElement;
  tether: SVGLineElement;
}

/**
 * Screen-projected in-world objective markers (hud-wayfinding spec). Route-based: a marker sits on the target in the
 * target's room, and on the door that starts the shortest route from any other room. On screen it shows a glyph and
 * distance; a target marker also draws a thin tether from the glyph down to the object. Off screen or behind the
 * camera, the same element becomes an edge arrow pointing toward it, so a marker never just disappears.
 */
export class WorldMarkerHud {
  readonly el: HTMLElement;
  private readonly pool: Slot[] = [];
  private readonly svg: SVGSVGElement;

  constructor(parent: HTMLElement) {
    this.el = h('div', { class: 'world-markers', 'aria-hidden': 'true', hidden: true });
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('class', 'world-marker-tethers');
    this.svg.setAttribute('viewBox', '0 0 100 100');
    this.svg.setAttribute('preserveAspectRatio', 'none');
    this.el.append(this.svg);
    parent.append(this.el);
  }

  update(visible: boolean, camera: THREE.Camera | null, markers: readonly WorldMarkerResult[]): void {
    const show = visible && camera !== null && markers.length > 0;
    this.el.hidden = !show;
    if (!show || !camera) return;

    while (this.pool.length < markers.length) {
      const glyph = h('span', { class: 'world-marker-glyph' });
      const dist = h('span', { class: 'world-marker-dist' });
      const el = h('div', { class: 'world-marker' }, glyph, dist);
      const tether = document.createElementNS(SVG_NS, 'line');
      tether.setAttribute('class', 'world-marker-tether');
      this.svg.append(tether);
      this.el.append(el);
      this.pool.push({ el, glyph, dist, tether });
    }

    const edges: Array<{ slot: Slot; m: WorldMarkerResult; place: EdgePlacement }> = [];
    for (let i = 0; i < this.pool.length; i++) {
      const slot = this.pool[i]!;
      const m = markers[i];
      slot.tether.style.display = 'none';
      if (!m) {
        slot.el.hidden = true;
        continue;
      }
      tmp.set(m.pos.x, m.pos.y, m.pos.z);
      tmpView.copy(tmp).applyMatrix4(camera.matrixWorldInverse);
      const behind = tmpView.z > 0;
      tmp.project(camera);
      const opt = m.required ? '' : ' optional';
      slot.dist.textContent = `${m.distance}m`;
      slot.el.hidden = false;
      if (!behind && pointOnScreen(tmp)) {
        slot.el.className = `world-marker ${m.kind}${opt}`;
        slot.el.style.left = `${((tmp.x * 0.5 + 0.5) * 100).toFixed(2)}%`;
        slot.el.style.top = `${((-tmp.y * 0.5 + 0.5) * 100).toFixed(2)}%`;
        slot.el.style.marginLeft = slot.el.style.marginTop = '0';
        slot.glyph.style.transform = '';
        slot.glyph.textContent = m.kind === 'door' ? '◇' : '◆';
        if (m.point) {
          tmpPoint.set(m.point.x, m.point.y, m.point.z);
          const pointBehind = tmpView.copy(tmpPoint).applyMatrix4(camera.matrixWorldInverse).z > 0;
          tmpPoint.project(camera);
          if (tetherVisible(true, !pointBehind && pointOnScreen(tmpPoint))) {
            const t = slot.tether;
            t.setAttribute('x1', ((tmp.x * 0.5 + 0.5) * 100).toFixed(2));
            t.setAttribute('y1', ((-tmp.y * 0.5 + 0.5) * 100 + 1.4).toFixed(2));
            t.setAttribute('x2', ((tmpPoint.x * 0.5 + 0.5) * 100).toFixed(2));
            t.setAttribute('y2', ((-tmpPoint.y * 0.5 + 0.5) * 100).toFixed(2));
            t.style.display = '';
            t.classList.toggle('optional', !m.required);
          }
        }
        continue;
      }
      edges.push({ slot, m, place: edgeArrow(tmp, behind, tmpView.x) });
    }
    const stacks = stackIndices(edges.map((e) => e.place));
    edges.forEach(({ slot, m, place }, k) => {
      const opt = m.required ? '' : ' optional';
      slot.el.className = `world-marker edge ${place.edge}${opt}`;
      slot.el.style.left = `${(place.left * 100).toFixed(2)}%`;
      slot.el.style.top = `${(place.top * 100).toFixed(2)}%`;
      const shift = stacks[k]! * STACK_STEP;
      const vertical = place.edge === 'left' || place.edge === 'right';
      slot.el.style.marginLeft = vertical ? '0' : `${shift}px`;
      slot.el.style.marginTop = vertical ? `${shift}px` : '0';
      slot.glyph.textContent = '➤';
      slot.glyph.style.transform = `rotate(${place.angle.toFixed(3)}rad)`;
    });
  }
}
