import * as THREE from 'three';
import type { PieceBuilder, PieceParams } from '../types.ts';
import { cageLamp, fittings, kesslerSurfaces, nameplate, viewport } from './fittings.ts';
import { buildWaitingBench } from './bench.ts';
import { buildTransferOffice } from './office.ts';
import { buildBirthdayTable } from './birthday.ts';
import { buildVideoCart } from './videoCart.ts';
import { buildServingHatch } from './galley.ts';
import { birthdayBanner, buildMess, seat } from './mess.ts';
import { buildPlatform } from './platform.ts';
import { buildHydrophone } from './buildHydrophone.ts';
import { buildPump } from './buildPump.ts';
import { buildCradle } from './buildCradle.ts';
import { buildLockers } from './buildLockers.ts';
import { buildLab } from './buildLab.ts';
import { buildDocks } from './buildDocks.ts';
import { buildStation } from './stations.ts';
import { buildBiology } from './biology.ts';

import type { Materials } from '../../../render/materials.ts';

const factory: Record<string, () => THREE.Object3D> = {
  bench: buildWaitingBench, office: buildTransferOffice, party: buildBirthdayTable,
  video: buildVideoCart, galley: buildServingHatch, banner: birthdayBanner,
  pump: buildPump, hydrophone: buildHydrophone, lockers: buildLockers, cradle: buildCradle,
  lab: buildLab,
};

export function drawKesslerProp(pb: PieceBuilder, kind: string, params: PieceParams, materials: Materials) {
  const s = kesslerSurfaces(materials);
  const build = factory[kind];
  if (kind === 'platform' || kind === 'mess') {
    const room = kind === 'platform' ? buildPlatform(s, true) : buildMess(s, true);
    pb.object.add(room);
    // The room merger consumes ordinary meshes. Preserve each instance matrix
    // on the luggage stitching and booth rivets instead of drawing one at zero.
    const instances: THREE.InstancedMesh[] = [];
    room.traverse(child => {
      if (child instanceof THREE.InstancedMesh) instances.push(child);
    });
    for (const mesh of instances) {
      pb.object.attach(mesh);
      mesh.userData.dynamic = true;
    }
  } else if (kind === 'service') {
    const { box, pipe } = fittings(pb.object);
    const h = Number(params.height);
    box(s.dark, 0, h / 2, -0.77, 5.2, h, 0.1);
    for (const side of [-1, 1]) box(s.paint, side * 2.55, h / 2, -1.39, 0.1, h, 1.21);
    for (let x = -1.92; x <= 1.93; x += 1.28) {
      box(s.paint, x, h / 2, -0.7, 1.24, h - 0.3, 0.06);
      for (const y of [0.4, 2.15]) {
        for (let i = 0; i < 6; i++) box(s.dark, x, y + i * 0.065, -0.66, 0.89, 0.032, 0.05);
      }
      pipe(s.steel, x + 0.45, 1.2, -0.64, 0.025, 0.32, 'y');
    }
  } else if (kind === 'observation') {
    const { box } = fittings(pb.object);
    for (const side of [-1, 1]) box(s.paint, 4.77 * side, 1.6, 0, 2.46, 3.2, 0.2);
  } else if (kind === 'docks') {
    const desk = buildDocks(params['plant'] === true);
    pb.object.add(desk);
    const display = desk.getObjectByName('control-display')!;
    pb.object.attach(display);
    display.userData.dynamic = true;
  } else if (build) {
    const obj = build();
    if (kind === 'banner') obj.position.y = 2.6;
    pb.object.add(obj);
  } else if (kind === 'sign' || kind === 'port' || kind === 'lamp') {
    const part = kind === 'sign' ? nameplate(s, String(params['text'] ?? 'KESSLER DEEP'))
      : kind === 'port' ? viewport(s) : cageLamp(s);
    part.position.y = kind === 'sign' ? 2.36 : kind === 'port' ? 1.8 : 2.1;
    pb.object.add(part);
  } else if (kind === 'table' || kind === 'seats') {
    const chair = seat(s);
    const { box, pipe } = fittings(pb.object);
    if (kind === 'table') {
      box(new THREE.MeshStandardMaterial({ color: 0xccc2ad }), 0, 0.735, 0, 1.85, 0.05, 0.92);
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        pipe(s.steel, 0.8 * side, 0.36, 0.37 * end, 0.025, 0.72, 'y');
        const c = chair.clone();
        c.rotation.y = end > 0 ? Math.PI : 0;
        c.position.set(side * 0.49, 0, end * 0.74);
        pb.object.add(c);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const c = chair.clone();
        c.position.set((i - 2.5) * 0.55, 0, 0.23);
        pb.object.add(c);
      }
      box(s.steel, 0, 0.28, 0.24, 3.35, 0.1, 0.11);
      for (const x of [-1.67, 1.67]) pipe(s.steel, x, 1.58, 0.52, 0.026, 3.16, 'y');
    }
  } else if (kind === 'crew' || kind === 'annex' || kind === 'recovery') {
    // The exhibits carry baked colours and a separately posed hand.
    pb.dynamic(buildBiology(kind, s));
  } else {
    const station = buildStation(kind === 'map' && params['manifest'] === true ? 'manifest' : kind, s);
    pb.object.add(station);
    const moving: THREE.Object3D[] = [];
    station.traverse(part => {
      if (/^(wheel-|gauge-.*-needle|flood-(switch|lamp)-|vial$|feed-selector$|train-route$)/.test(part.name)) moving.push(part);
    });
    for (const part of moving) {
      pb.object.attach(part);
      part.userData.dynamic = true;
    }
  }
}
