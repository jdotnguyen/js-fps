import * as THREE from 'three';
import { at, rounded } from '../../../world/kit/geom.ts';
import { deskPhone } from '../../../world/kit/officeSupplies.ts';
import type { PieceBuilder } from '../../../world/kit/types.ts';

const ivory = new THREE.MeshStandardMaterial({ color: 0xe4d4ae, roughness: .34 });
const rubber = new THREE.MeshStandardMaterial({ color: 0x192121, roughness: .6 });
const nickel = new THREE.MeshStandardMaterial({ color: 0xbeb89d, roughness: .29, metalness: .67 });
const tau = 2*Math.PI;

export function consoleBase(b: PieceBuilder) {
  deskPhone(b,false,'reversed');
  for (const end of [-1,1]) {
    b.add(rounded(.047,.005,.043,.002),rubber,at(.048,.077,end*.063));
    b.add(new THREE.CylinderGeometry(.007,.008,.004,20),nickel,at(.048,.078,end*.063));
  }
  for (let i = -3; i <= 3; i++) {
    b.add(rounded(.031,.0016,.0026,.0008,1),rubber,at(.048,.0718,i*.006));
  }
  for (const x of [-.077,.077]) {
    b.add(new THREE.CylinderGeometry(.003,.003,.001,12),nickel,at(x,.0715,.088));
  }
  b.add(rounded(.012,.013,.021,.004),rubber,at(.088,.03,.068));
}

// Cross sections follow the curved contact surface used by Mina's left hand.
// A rounded rectangle rolls into the wider caps at either end.
export function handsetBridge() {
  const shape = new THREE.BufferGeometry();
  const points: number[] = [], index: number[] = [];
  const roundedAxis = (n: number) => Math.sign(n) * Math.pow(Math.abs(n),.68);
  const sides = 32, rows = 28;
  for (let i = 0; i <= rows; i++) {
    const t = i/rows*2-1;
    const flare = .0035 * THREE.MathUtils.smoothstep(Math.abs(t),.52,.92);
    for (let j = 0; j < sides; j++) {
      const angle = j*tau/sides;
      const x = (.0185 + flare)*roundedAxis(Math.cos(angle));
      const y = (.012 + flare*.5)*roundedAxis(Math.sin(angle));
      points.push(x,y - .012*t*t,.073*t);
      if (i === rows) continue;
      const a = i*sides+j, b = i*sides+(j+1)%sides;
      index.push(a,b,a+sides, b,b+sides,a+sides);
    }
  }
  shape.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  shape.setAttribute('uv',new THREE.BufferAttribute(new Float32Array((rows+1)*sides*2),2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

export function receptionHandset(b: PieceBuilder) {
  b.add(handsetBridge(),ivory,at(.048,.121,0));
  for (const end of [-1,1]) {
    const z = end*.065;
    b.add(rounded(.055,.037,.057,.016,5),ivory,at(.048,.101,z));
    // Compress a rounded moulding vertically. Using the band thickness
    // as its corner radius would leave square corners outside the caps.
    b.add(rounded(.0555,.034,.0575,.016,4).scale(1,.062,1),rubber,at(.048,.097,z));
    b.add(rounded(.0556,.034,.0576,.016,4).scale(1,.026,1),nickel,at(.048,.0984,z));
    b.add(new THREE.CylinderGeometry(.023,.021,.005,32),rubber,at(.048,.084,z));
    b.add(new THREE.CylinderGeometry(.019,.019,.002,32),ivory,at(.048,.081,z));
    for (const count of [1,7,14]) for (let i = 0; i < count; i++) {
      const r = count === 1 ? 0 : count*.00089;
      b.add(new THREE.CircleGeometry(.00155,9),rubber,at(.048+r*Math.cos(tau*i/count),.07992,z+r*Math.sin(tau*i/count),Math.PI/2));
    }
    for (const s of [-1,1]) {
      b.add(rounded(.003,.007,.018,.001),rubber,at(.048+s*.026,.105,z));
    }
  }
  for (let i = 0; i < 4; i++) {
    b.add(new THREE.CylinderGeometry(.0055-i*.0006,.0055-i*.0006,.003,16),rubber,
      at(.048,.101,.093+i*.0035,Math.PI/2));
  }
}

// One indexed coil. Transport a circular section down the wire so the
// bends stay round as the receiver moves.
export function receiverCord() {
  const steps = 216, sides = 6;
  const shape = new THREE.BufferGeometry();
  const points = new THREE.BufferAttribute(new Float32Array((steps+1)*sides*3),3).setUsage(THREE.DynamicDrawUsage);
  const normals = new THREE.BufferAttribute(new Float32Array(points.array.length),3).setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) {
    const a = i*sides+j, b = i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  shape.setAttribute('position',points);
  shape.setAttribute('normal',normals);
  shape.setIndex(indices);
  const mesh = new THREE.Mesh(shape,rubber);
  mesh.frustumCulled = false;
  const centre = Array.from({ length: steps+1 },() => new THREE.Vector3());
  const start = new THREE.Vector3(), end = new THREE.Vector3(.128,.03,.626);
  const exit = new THREE.Vector3(), entry = new THREE.Vector3(.187,.006,.496);
  const path = new THREE.CubicBezierCurve3(start,exit,entry,end);
  const axis = new THREE.Vector3();
  const forward = new THREE.Vector3(), normal = new THREE.Vector3(), binormal = new THREE.Vector3();
  const p = new THREE.Vector3();
  function follow(receiver: THREE.Object3D) {
    start.set(.048,.101,.105).applyQuaternion(receiver.quaternion).add(receiver.position);
    exit.set(0,0,.16).applyQuaternion(receiver.quaternion).add(start);
    const tension = THREE.MathUtils.smoothstep(start.distanceTo(end),.15,.75);
    entry.set(.23+.08*tension,-.048,.48);
    normal.set(0,1,0).applyQuaternion(receiver.quaternion);
    for (let i = 0; i <= steps; i++) {
      const t = i/steps, sag = Math.sin(Math.PI*t);
      const v = path.getPoint(t,centre[i]!);
      v.y = Math.max(.009,v.y - (.038+.1*tension)*sag*sag);
    }
    // Wind around the path tangent, leaving a short straight strain relief
    // at both plugs. The loops narrow as the receiver pulls away.
    for (let i = 0; i <= steps; i++) {
      const t = i/steps, angle = tau*22*t;
      const radius = (.0056-.0015*tension)*THREE.MathUtils.smoothstep(Math.sin(Math.PI*t),0,.33);
      const v = centre[i]!;
      forward.subVectors(centre[Math.min(i+1,steps)]!,i === 0 ? v : axis).normalize();
      axis.copy(v);
      binormal.crossVectors(forward,normal).normalize();
      normal.crossVectors(binormal,forward);
      v.addScaledVector(normal,radius*Math.cos(angle)).addScaledVector(binormal,radius*Math.sin(angle));
    }
    normal.set(0,1,0).applyQuaternion(receiver.quaternion);
    for (let i = 0; i <= steps; i++) {
      forward.subVectors(centre[Math.min(i+1,steps)]!,centre[Math.max(i-1,0)]!).normalize();
      binormal.crossVectors(forward,normal).normalize();
      normal.crossVectors(binormal,forward);
      for (let j = 0; j < sides; j++) {
        p.copy(normal).multiplyScalar(Math.cos(tau*j/sides)).addScaledVector(binormal,Math.sin(tau*j/sides));
        const k = i*sides+j;
        normals.setXYZ(k,p.x,p.y,p.z);
        p.multiplyScalar(.00165).add(centre[i]!);
        points.setXYZ(k,p.x,p.y,p.z);
      }
    }
    points.needsUpdate = normals.needsUpdate = true;
  }
  return { mesh, follow };
}
