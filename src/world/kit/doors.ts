import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { CanvasScreen, SCREEN_FONT } from '../../render/screens.ts';
import { drawTagMark } from '../../render/logo.ts';
import type { DoorKit, DoorState } from '../../data/types/level.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { AoMergeBuilder } from './merge.ts';
import { observationLeaf, observationPane } from './observationDoor.ts';
import { AREA_PALETTES, type AreaPalette } from './palettes.ts';
import { doorFrame } from './structure.ts';
import { accessReader, equipmentPlate, fixing, handwheel, nickel, pressureFace, teal } from './doorHardware.ts';
import { bloodGlassMaterial } from './slice.ts';
import { PieceBuilder, type BoxSpec, type PieceOutput } from './types.ts';

/**
 * Door kits (ADR-0003): frame + animated leaves + a status screen on both sides of the
 * right jamb. Built in piece space: origin at the cell centre, door on the cell's -Z edge.
 */

export interface DoorAreas {
  /** Area of the room on the +Z (door cell) side. */
  front?: string;
  /** Area of the room on the -Z (far) side. */
  back?: string;
}

export interface DoorVisual {
  /** Static frame geometry and colliders (merged with the door). */
  frame: PieceOutput;
  /** Moving parts. */
  leaves: THREE.Group;
  /** 0 = closed, 1 = open. */
  setOpen(f: number): void;
  /** Collider while closed, in piece space. */
  closedBox: BoxSpec;
  /** Glass doors let you see the next room even when shut (and sound passes as through glass). */
  seeThrough: boolean;
  /**
   * A pressure door with a porthole, or a bulkhead with a wire-glass window (level-kit spec): the next room is drawn through
   * it when shut, but it blocks sound like any door.
   */
  porthole: boolean;
  /**
   * Blood smeared on each glass leaf of a `glass_slide` door built with `blood` (level-kit "A glass door can carry blood"),
   * hidden at build and moving with the leaves; the level shows them while the door's flag is set. Empty otherwise.
   */
  blood: THREE.Mesh[];
  /** Seconds for a full open or close. */
  travelTime: number;
  tick(t: number): void;
}

const Z = -2;
const PI = Math.PI;

/** Door-piece-space geometry of the right-jamb status screens mounted on both faces. */
export const DOOR_JAMB_SCREEN = { x: 1.16, y: 1.5, z: Z, offset: 0.316, width: 0.2, height: 0.25 } as const;

export const DOOR_COLORS: Record<DoorState, string> = {
  open: '#39ff9e',
  closed: '#4fd6d0',
  locked: '#ff3b2f',
  jammed: '#ffb020',
  sealed: '#ff3b2f',
};

function mergedLeaf(build: (mb: AoMergeBuilder) => void, name: string): THREE.Group {
  const mb = new AoMergeBuilder();
  build(mb);
  return mb.build(name, null);
}

/** Porthole on the +X leaf of a pressure door: centre height above the floor and glass radius (m). */
export const PORTHOLE = { y: 1.6, r: 0.15 } as const;

/**
 * Wire-glass window in a bulkhead leaf (level-kit spec "Bulkhead with a wire-glass window", openspec ep02-wing-breach D8):
 * centre height above the floor, width and height (m). It sits where the wheel would be; the windowed leaf has no wheel.
 */
export const BULKHEAD_WINDOW = { y: 1.65, w: 0.62, h: 0.6 } as const;

/** The bulkhead leaf (2.1 x 2.5 x 0.24, centred on its origin) with a rectangular hole for its window. */
function windowLeafGeometry(cy: number, w: number, h: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.05, -1.25);
  shape.lineTo(1.05, -1.25);
  shape.lineTo(1.05, 1.25);
  shape.lineTo(-1.05, 1.25);
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w / 2, cy - h / 2);
  hole.lineTo(-w / 2, cy + h / 2);
  hole.lineTo(w / 2, cy + h / 2);
  hole.lineTo(w / 2, cy - h / 2);
  hole.closePath();
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false });
  g.translate(0, 0, -0.12);
  return g;
}

let wireMaterial: THREE.MeshBasicMaterial | null | undefined;
/** A square wire mesh drawn over a window's glass: a small repeating canvas texture, or null without a DOM. */
function wireGlassMaterial(): THREE.MeshBasicMaterial | null {
  if (wireMaterial !== undefined) return wireMaterial;
  wireMaterial = null;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 32, 32);
  ctx.strokeStyle = 'rgba(40, 44, 46, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(32, 1);
  ctx.moveTo(1, 0);
  ctx.lineTo(1, 32);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // One wire square every 2.5 cm or so.
  tex.repeat.set(BULKHEAD_WINDOW.w / 0.025, BULKHEAD_WINDOW.h / 0.025);
  tex.anisotropy = 4;
  wireMaterial = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, name: 'door-wire-glass' });
  return wireMaterial;
}

/** A pressure-door leaf (1.02 x 2.4 x 0.14) with a round hole through it for a porthole, centred at leaf-local (0, cy). */
function portholeLeafGeometry(cy: number, r: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.51, -1.2);
  shape.lineTo(0.51, -1.2);
  shape.lineTo(0.51, 1.2);
  shape.lineTo(-0.51, 1.2);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, cy, r + 0.02, 0, PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -0.07);
  return g;
}

/**
 * `split`: each face takes its own room's palette for the frame trim and a pressure door's leaves, instead of a `metal`
 * palette painting both (the research wing's decontamination doors, white inside and dock steel outside).
 */
export function buildDoor(kit: DoorKit, height: number, state: () => DoorState, _rng: Rng, m: Materials, areas?: DoorAreas, opts?: { porthole?: boolean | 'twin'; window?: boolean; split?: boolean; holding?: () => boolean; bloodSeed?: number }): DoorVisual {
  const windowed = kit === 'bulkhead' && opts?.window === true;
  const twin = kit === 'pressure_slide' && opts?.porthole === 'twin';
  const porthole = twin || (kit === 'pressure_slide' && opts?.porthole === true) || windowed;
  const pb = new PieceBuilder();
  const frontPal: AreaPalette | undefined = areas?.front ? AREA_PALETTES[areas.front] : undefined;
  const backPal: AreaPalette | undefined = areas?.back ? AREA_PALETTES[areas.back] : undefined;
  // A palette with `metal` (the research wing's white) paints the frame trim and leaf hardware too (ep02-research-wing D9).
  const metalKey = frontPal?.metal ?? backPal?.metal;
  const steel = metalKey ? m[metalKey] : m.steel;
  const brushed = metalKey ? m[metalKey] : m.steelBrushed;
  const steelBoth = steel;
  const brushedBoth = brushed;
  const leafKey = frontPal?.doorPanel ?? backPal?.doorPanel;
  const leafMat = leafKey ? m[leafKey] : m.paintDark;
  const panelFinish = (skin: THREE.Material, palette: AreaPalette | undefined) =>
    skin === m.steelDark && (palette === AREA_PALETTES.gallery || palette === AREA_PALETTES.admin) ? teal : skin;
  const glassBarKey = frontPal?.doorGlassBar ?? backPal?.doorGlassBar;
  const glassBarMat = glassBarKey ? m[glassBarKey] : m.paintBone;
  const framePaint = (pal: AreaPalette | undefined): THREE.MeshStandardMaterial =>
    pal?.doorPanel ? m[pal.doorPanel] : kit === 'bulkhead' ? m.servicePaint : m.paintDark;
  const frameSurround = (pal: AreaPalette | undefined): THREE.MeshStandardMaterial =>
    pal?.doorSurround ? m[pal.doorSurround] : m.paintDark;
  // A split door paints each face from its own side's palette: front is +Z, back is -Z.
  const split = opts?.split === true;
  const sideSteel = (pal: AreaPalette | undefined): THREE.MeshStandardMaterial => (pal?.metal ? m[pal.metal] : m.steel);
  const sideBrushed = (pal: AreaPalette | undefined): THREE.MeshStandardMaterial => (pal?.metal ? m[pal.metal] : m.steelBrushed);
  const sideLeaf = (pal: AreaPalette | undefined): THREE.MeshStandardMaterial => (pal?.doorPanel ? m[pal.doorPanel] : m.paintDark);
  const face = <T,>(fz: number, front: T, back: T, both: T): T => (split ? (fz > 0 ? front : back) : both);
  doorFrame(pb, m, 4, height, {
    trim: split ? sideBrushed(frontPal) : brushed,
    ...(split ? { trimBack: sideBrushed(backPal) } : {}),
    paintFront: framePaint(frontPal),
    paintBack: framePaint(backPal),
    surroundFront: frameSurround(frontPal),
    surroundBack: frameSurround(backPal),
  });
  const leaves = new THREE.Group();
  leaves.name = `door-leaves:${kit}`;
  const blood: THREE.Mesh[] = [];
  let setOpen: (f: number) => void;
  let travelTime = 0.9;

  if (kit === 'bulkhead') {
    travelTime = 1.8;
    // Leaf-local window centre (the leaf's origin is 1.25 m above the floor).
    const wy = BULKHEAD_WINDOW.y - 1.25;
    const { w: ww, h: wh } = BULKHEAD_WINDOW;
    const leaf = mergedLeaf((mb) => {
      mb.add(windowed ? windowLeafGeometry(wy, ww, wh) : rounded(2.1, 2.5, 0.24, 0.04), leafMat, at(0, 0, 0));
      for (const y of [-0.8, 0, 0.8]) mb.add(rounded(2.02, 0.12, 0.32, 0.02), steel, at(0, y, 0));
      for (const fz of [-1, 1]) {
        mb.add(slab(1.9, 0.22, 0.02), brushed, at(0, -1.05, fz * 0.13));
        if (windowed) {
          // A steel frame round the window on each face, in place of the wheel.
          mb.add(slab(ww + 0.1, 0.05, 0.03), steel, at(0, wy + wh / 2 + 0.025, fz * 0.135));
          mb.add(slab(ww + 0.1, 0.05, 0.03), steel, at(0, wy - wh / 2 - 0.025, fz * 0.135));
          mb.add(slab(0.05, wh, 0.03), steel, at(-ww / 2 - 0.025, wy, fz * 0.135));
          mb.add(slab(0.05, wh, 0.03), steel, at(ww / 2 + 0.025, wy, fz * 0.135));
        } else {
          handwheel(mb, at(0, 0.4, 0, 0, fz > 0 ? 0 : PI), metalKey ? brushed : nickel, m.black);
        }
        const metal = metalKey ? brushed : nickel;
        equipmentPlate(mb, at(0.7, 0.9, fz * 0.13, 0, fz > 0 ? 0 : PI), metal, m.black);
        for (const y of [-0.8, 0, 0.8]) {
          for (const x of [-0.91, -0.56, 0.56, 0.91]) fixing(mb, at(x, y, fz * 0.161, 0, fz > 0 ? 0 : PI), metal, m.black, 0.016);
        }
        if (windowed) {
          for (const s of [-1, 1]) {
            mb.add(slab(ww + 0.074, 0.012, 0.012), metal, at(0, wy + s * (wh / 2 + 0.012), fz * 0.15));
            for (const y of [wy - 0.21, wy, wy + 0.21]) fixing(mb, at(s * (ww / 2 + 0.026), y, fz * 0.151, 0, fz > 0 ? 0 : PI), metal, m.black);
          }
        }
      }
    }, 'bulkhead-leaf');
    if (windowed) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), m.glass);
      pane.name = 'door-window-glass';
      pane.position.set(0, wy, 0);
      pane.renderOrder = 3;
      leaf.add(pane);
      const wire = wireGlassMaterial();
      if (wire) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), wire);
        mesh.name = 'door-window-wire';
        mesh.position.set(0, wy, 0.004);
        mesh.renderOrder = 4;
        leaf.add(mesh);
      }
    }
    leaf.position.set(0, 1.25, Z);
    leaves.add(leaf);
    setOpen = (f) => {
      leaf.position.y = 1.25 + f * 2.35;
    };
  } else {
    const glass = kit === 'glass_slide';
    for (const s of [-1, 1]) {
      const leaf = mergedLeaf((mb) => {
        if (twin) observationLeaf(mb, s, m, sideLeaf(backPal));
        else if (glass) {
          mb.add(rounded(1.02, 0.12, 0.1, 0.02), steel, at(0, 1.14, 0));
          mb.add(rounded(1.02, 0.18, 0.1, 0.02), steel, at(0, -1.11, 0));
          mb.add(rounded(0.08, 2.4, 0.1, 0.02), steel, at(-0.47, 0, 0));
          mb.add(rounded(0.08, 2.4, 0.12, 0.02), steel, at(0.47, 0, 0));
          mb.add(slab(0.86, 0.06, 0.104), glassBarMat, at(0, -0.15, 0));
          for (const fz of [-1, 1]) {
            const metal = metalKey ? brushed : nickel;
            for (const u of [-1, 1]) {
              mb.add(slab(0.011, 2.08, 0.016), m.black, at(u * 0.429, 0.03, fz * 0.046));
              for (const y of [-1.108, 1.141]) fixing(mb, at(u * 0.438, y, fz * 0.051, 0, fz > 0 ? 0 : PI), metal, m.black);
            }
            mb.add(slab(0.9, 0.033, 0.008), metal, at(0, -1.109, fz * 0.051));
          }
        } else {
          // The porthole sits in the +X leaf; that leaf drops its sign plate and grab rail to clear the glass.
          const holed = porthole && s > 0;
          const cy = PORTHOLE.y - 1.2;
          if (split && !holed) {
            for (const fz of [-1, 1]) {
              mb.add(rounded(1.02, 2.4, 0.07, 0.02), sideLeaf(fz > 0 ? frontPal : backPal), at(0, 0, fz * 0.035));
              mb.add(rounded(0.06, 2.4, 0.09, 0.02), sideSteel(fz > 0 ? frontPal : backPal), at(-s * 0.48, 0, fz * 0.045));
            }
          } else {
            mb.add(holed ? portholeLeafGeometry(cy, PORTHOLE.r) : rounded(1.02, 2.4, 0.14, 0.03), leafMat, at(0, 0, 0));
            // Batch the meeting stile with the rest of the hardware on a solid leaf.
            mb.add(rounded(0.06, 2.4, 0.18, 0.02), metalKey || holed ? steel : nickel, at(-s * 0.48, 0, 0));
          }
          for (const fz of [-1, 1]) {
            const steel = face(fz, sideSteel(frontPal), sideSteel(backPal), steelBoth);
            const brushed = face(fz, sideBrushed(frontPal), sideBrushed(backPal), brushedBoth);
            const skin = split && !holed ? sideLeaf(fz > 0 ? frontPal : backPal) : leafMat;
            const trim = brushed === m.steelBrushed ? nickel : brushed;
            const finish = panelFinish(skin, split && !holed ? (fz > 0 ? frontPal : backPal) : (frontPal ?? backPal));
            const gasket = skin === m.steelDark ? skin : m.black;
            pressureFace(mb, at(0, 0, 0, 0, fz > 0 ? 0 : PI), s * fz, finish, trim, gasket, m.hazardClean, holed);
            if (holed) {
              // Bolted ring round the glass on each face.
              mb.add(new THREE.RingGeometry(PORTHOLE.r + 0.019, PORTHOLE.r + 0.073, 40), trim, at(0, cy, fz * 0.076, 0, fz > 0 ? 0 : PI));
              mb.add(new THREE.TorusGeometry(PORTHOLE.r + 0.03, 0.025, 8, 32), steel, at(0, cy, fz * 0.075));
              for (let k = 0; k < 8; k++) {
                const a = (k * PI) / 4;
                const rr = PORTHOLE.r + 0.03;
                mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6), brushed, at(Math.cos(a) * rr, cy + Math.sin(a) * rr, fz * 0.1, PI / 2, 0, 0));
              }
            }
          }
        }
      }, `slide-leaf-${s}`);
      if (glass) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.1), m.glass);
        pane.position.y = 0.02;
        pane.renderOrder = 3;
        leaf.add(pane);
        if (opts?.bloodSeed !== undefined) {
          // Each leaf shows its own crop of the glass-blood texture, so the two do not mirror (design D1).
          const g = new THREE.PlaneGeometry(0.86, 2.1);
          const [u0, u1] = s < 0 ? [0.32, 0.555] : [0.51, 0.745];
          const uv = g.getAttribute('uv');
          for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
          const smear = new THREE.Mesh(g, bloodGlassMaterial(opts.bloodSeed, 3));
          smear.name = 'door-blood';
          smear.position.set(0, 0.02, 0.004);
          smear.renderOrder = 5;
          smear.visible = false;
          leaf.add(smear);
          blood.push(smear);
        }
      }
      if (twin) leaf.add(observationPane(m));
      else if (porthole && s > 0) {
        const pane = new THREE.Mesh(new THREE.CircleGeometry(PORTHOLE.r + 0.02, 32), m.glass);
        pane.name = 'door-porthole-glass';
        pane.position.set(0, PORTHOLE.y - 1.2, 0);
        pane.renderOrder = 3;
        leaf.add(pane);
      }
      const closedX = s * 0.5;
      leaf.position.set(closedX, 1.2, Z);
      leaves.add(leaf);
    }
    // Only the two leaves slide; the jamb status screens added to `leaves` below stay on the jamb.
    const slide = [...leaves.children];
    setOpen = (f) => {
      slide.forEach((leaf, i) => {
        const s = i === 0 ? -1 : 1;
        leaf.position.x = s * (0.5 + f * 0.98);
      });
    };
  }

  // Status screen on both faces of the right jamb.
  const holding = opts?.holding ?? ((): boolean => false);
  const screen = new CanvasScreen(160, 200, (ctx, t, w, h) => drawDoorStatus(ctx, t, w, h, state(), kit, holding()), 1.6, 4);
  for (const fz of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_JAMB_SCREEN.width, DOOR_JAMB_SCREEN.height), screen.material);
    panel.position.set(DOOR_JAMB_SCREEN.x, DOOR_JAMB_SCREEN.y, DOOR_JAMB_SCREEN.z + fz * DOOR_JAMB_SCREEN.offset);
    panel.rotation.y = fz > 0 ? 0 : PI;
    const finish = face(fz, sideBrushed(frontPal), sideBrushed(backPal), brushed);
    accessReader(pb, at(panel.position.x, panel.position.y, panel.position.z, 0, panel.rotation.y),
      DOOR_JAMB_SCREEN.width, DOOR_JAMB_SCREEN.height, finish === m.steelBrushed ? nickel : finish, m.black);
    leaves.add(panel);
  }
  setOpen(0);

  return {
    frame: pb.build(),
    leaves,
    setOpen,
    closedBox: { min: [-1, 0, Z - 0.14], max: [1, 2.4, Z + 0.14], ...(kit === 'glass_slide' ? { impact: 'glass' as const } : {}) },
    seeThrough: kit === 'glass_slide',
    porthole,
    blood,
    travelTime,
    tick: (t) => screen.update(t),
  };
}

/** What a holding door's screens say in place of its state (body-model-streaming D6). */
export const DOOR_HOLD_TEXT = 'AUTHENTICATING…';

/**
 * Paint a jamb screen: the state's colour, icon and name. While `holding` (a closed door waiting on the rooms behind it,
 * body-model-streaming D6), amber with a turning ring of segments and AUTHENTICATING… instead.
 */
export function drawDoorStatus(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, state: DoorState, kit: DoorKit, holding = false): void {
  const color = holding ? DOOR_COLORS.jammed : DOOR_COLORS[state];
  ctx.fillStyle = '#05080a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = color;
  for (const x of [5, w - 9]) {
    for (const y of [5, h - 25]) ctx.fillRect(x, y, 4, 20);
  }
  for (const x of [17, w - 54]) ctx.fillRect(x, 33, 37, 2);
  ctx.fillStyle = '#18262b';
  ctx.fillRect(12, 167, w - 24, 22);
  drawTagMark(ctx, w / 2, 34, 18, { ink: '#9fb7bd', accent: color });
  const blink = Math.floor(t * 1.5) % 2 === 0;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  if (holding) {
    // A ring of eight segments, one bright one going round.
    const lit = Math.floor(t * 8) % 8;
    ctx.lineWidth = 7;
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * 2 * PI - PI / 2 + 0.08;
      ctx.strokeStyle = k === lit ? color : k === (lit + 7) % 8 ? '#a8721a' : '#4a3410';
      ctx.beginPath();
      ctx.arc(w / 2, 100, 24, a0, a0 + (2 * PI) / 8 - 0.16);
      ctx.stroke();
    }
  } else if (state === 'locked' || state === 'sealed') {
    ctx.strokeStyle = ctx.fillStyle = blink ? color : '#7a1d16';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w / 2, 86, 20, PI, 0);
    ctx.stroke();
    ctx.fillRect(w / 2 - 30, 84, 60, 40);
  } else if (state === 'jammed') {
    ctx.font = `700 54px ${SCREEN_FONT}`;
    ctx.fillText(blink ? '!' : '', w / 2, 122);
  } else {
    // Chevrons pointing through the door.
    ctx.lineWidth = 7;
    ctx.strokeStyle = color;
    for (let k = 0; k < 2; k++) {
      const y = 76 + k * 26 + ((t * 30) % 26);
      ctx.beginPath();
      ctx.moveTo(w / 2 - 28, y);
      ctx.lineTo(w / 2, y + 16);
      ctx.lineTo(w / 2 + 28, y);
      ctx.stroke();
    }
  }
  ctx.font = holding ? `700 15px ${SCREEN_FONT}` : `700 24px ${SCREEN_FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(holding ? DOOR_HOLD_TEXT : state.toUpperCase(), w / 2, 160);
  ctx.font = `12px ${SCREEN_FONT}`;
  ctx.fillStyle = '#b4c6c7';
  ctx.fillText(kit === 'bulkhead' ? 'BULKHEAD' : kit === 'glass_slide' ? 'GLASS DOOR' : 'PRESSURE DOOR', w / 2, 182);
}

