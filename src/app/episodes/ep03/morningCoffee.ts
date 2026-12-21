import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const tau = 2 * Math.PI;

function glaze() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#f1ead9';
  c.fillRect(0,0,1024,384);
  for (const y of [24,333]) {
    c.fillStyle = '#23545a';
    c.fillRect(0,y,1024,8);
    c.fillStyle = '#b5874b';
    c.fillRect(0,y+12,1024,3);
  }
  for (const x of [0,512,1024]) {
    c.strokeStyle = c.fillStyle = '#23545a';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x,218,37,Math.PI,2*Math.PI);
    c.stroke();
    for (const y of [220,233]) {
      c.beginPath();
      c.moveTo(x-50,y);
      c.bezierCurveTo(x-12,y-22,x+12,y+22,x+50,y);
      c.stroke();
    }
    c.textAlign = 'center';
    c.font = 'bold 25px Georgia';
    c.fillText('T H A L A S S A',x,275);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Coordinates are millimetres from the centre of the existing grip. Roll
// the lip back into the tapered wall, leaving a small unglazed foot.
export function chinaGeometry() {
  const profile = [
    [0,-45],[33,-45],[34,-48],[37,-48],[37.8,-46],[39.8,-44],[40,-42],
    [42.95,44.5],[42.7,45.8],[42,46.7],[40.6,47],[39.4,46.8],[38.4,46],[38,44.5],
    [35,-31],[34,-34],[31,-36],[0,-36],
  ] as const;
  const shell = new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r/1000,y/1000)),72);
  const uv = shell.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const k = i % profile.length;
    // Keep the interior and foot clear of the transfer.
    uv.setY(i,k > 7 ? .994 : (profile[k]![1]+48)/95);
  }
  const handle = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [.038,.026,0],[.054,.026,0],[.067,.018,0],[.069,.002,0],[.061,-.016,0],[.048,-.025,0],[.037,-.026,0],
  ].map(([x,y,z]) => new THREE.Vector3(x,y,z))),36,.0064,14);
  const handleUV = handle.getAttribute('uv');
  const pos = handle.getAttribute('position');
  const normal = handle.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    const t = handleUV.getX(i);
    const fillet = .0026 * Math.pow(Math.abs(2*t-1),12);
    pos.setXYZ(i,pos.getX(i)+normal.getX(i)*fillet,pos.getY(i)+normal.getY(i)*fillet,pos.getZ(i)+normal.getZ(i)*fillet);
    handleUV.setXY(i,.25,.5);
  }
  handle.computeVertexNormals();
  const result = mergeGeometries([shell,handle])!;
  shell.dispose();
  handle.dispose();
  return result;
}

function brew() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const gradient = c.createRadialGradient(245,245,20,256,256,256);
  gradient.addColorStop(0,'#452312');
  gradient.addColorStop(.86,'#36180e');
  gradient.addColorStop(.96,'#633019');
  gradient.addColorStop(1,'#bb7842');
  c.fillStyle = gradient;
  c.fillRect(0,0,512,512);
  // Irregular islands of tiny bubbles against the china.
  let seed = 182;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 230; i++) {
    const angle = i % 3 * 2.13 + random() ** 2 * 1.65;
    const distance = 251 - 26 * random() ** 3;
    const x = 256 + distance * Math.cos(angle), y = 256 + distance * Math.sin(angle);
    const size = .8 + 5.5 * random() ** 4;
    c.fillStyle = '#562816';
    c.strokeStyle = '#c38a55';
    c.beginPath();
    c.arc(x,y,size,0,tau);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffe0a8';
    c.beginPath();
    c.arc(x-size*.32,y-size*.48,size*.24,0,tau);
    c.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Intersect a level surface with the inside taper, even as the mug tilts.
// The last millimetre rises against the ceramic to catch the desk light.
export function coffeeSurface() {
  const geometry = new THREE.RingGeometry(0,1,72,6).rotateX(-Math.PI/2);
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  let previousTilt = NaN, previousLevel = NaN;
  function pour(tilt: number, drunk: number) {
    if (previousTilt === tilt && previousLevel === drunk) return;
    previousTilt = tilt;
    previousLevel = drunk;
    const level = .026 - .005 * drunk;
    const slope = Math.tan(tilt);
    for (let i = 0; i < pos.count; i++) {
      const u = uv.getX(i)*2-1, v = 1-uv.getY(i)*2;
      const h = level + .0012 * Math.pow(u*u+v*v,18);
      const taper = .003 / .0755;
      const r = (.0352 + taper*(h+.031)) / (1-taper*slope*v);
      pos.setXYZ(i,u*r,h+slope*v*r,v*r);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  pour(0,0);
  return { geometry, pour };
}

export function serveCoffee(cup: THREE.Mesh, own: THREE.Mesh) {
  const china = chinaGeometry();
  const ceramic = new THREE.MeshStandardMaterial({ map: glaze(), roughness: .27 });
  const coffee = new THREE.MeshStandardMaterial({ map: brew(), roughness: .21 });
  const serving = coffeeSurface(), second = coffeeSurface();
  for (const mug of [cup,own]) {
    // Replace the mesh references only. The held-item cache owns the originals.
    mug.geometry = china;
    mug.material = ceramic;
    const liquid = new THREE.Mesh(mug === cup ? serving.geometry : second.geometry, coffee);
    liquid.receiveShadow = true;
    mug.add(liquid);
  }
  return {
    pour: serving.pour,
    dispose() {
      china.dispose();
      serving.geometry.dispose();
      second.geometry.dispose();
      for (const finish of [ceramic,coffee]) {
        finish.map?.dispose();
        finish.dispose();
      }
    },
  };
}
