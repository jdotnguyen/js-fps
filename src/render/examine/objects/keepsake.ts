import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ObjectBuilder } from '../kit.ts';

/** Paper, pocket game and the unfinished Halcyon. +Z faces the reader. */
export const buildKeepsake: ObjectBuilder = (kit, root, { id }) => {
  function solid(w: number, h: number, d: number, x: number, y: number, z: number, color: number, bevel = 0.001) {
    const mesh = kit.mesh(new RoundedBoxGeometry(w, h, d, 2, bevel), new THREE.MeshStandardMaterial({ color, roughness: 0.66 }));
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function print(w: number, h: number, z: number, paper: string, lines: string[], ink = '#24354a', y = 0) {
    const canvas = kit.canvas(512, Math.round((512 * h) / w));
    if (canvas.height > 512) {
      canvas.width = Math.round((512 * w) / h);
      canvas.height = 512;
    }
    const c = canvas.getContext('2d')!;
    const map = kit.canvasTexture(canvas, true);
    const face = kit.mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map }));
    face.position.set(0, y, z);
    if (z < 0) face.rotation.y = Math.PI;
    root.add(face);
    const { width, height } = canvas;
    c.fillStyle = paper;
    c.fillRect(0, 0, width, height);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.font = 'italic ' + Math.min(32, height / (lines.length + 1.5)) + 'px Georgia';
    lines.forEach((line, i) => c.fillText(line, width / 2, ((i + 1) * height) / (lines.length + 0.7), width * 0.88));
    return { c, map, canvas };
  }

  if (id === 'ud_ship') {
    solid(0.2, 0.012, 0.06, 0, -0.046, 0, 0x472f20);
    for (const x of [-0.06, 0.06]) solid(0.009, 0.033, 0.009, x, -0.03, 0, 0xb79554);
    solid(0.224, 0.053, 0.052, 0, 0, 0, 0xc3b99c, 0.024);
    solid(0.2, 0.009, 0.053, 0, 0, 0, 0xab4422, 0.004);
    solid(0.053, 0.029, 0.033, 0.02, 0.03, 0, 0xe5dabe, 0.006);
    solid(0.025, 0.012, 0.032, -0.093, 0.023, 0, 0x836949).rotation.z = -0.45;
    solid(0.003, 0.032, 0.003, 0.013, 0.049, 0, 0x544e41);
    for (let i = -4; i <= 4; i++) solid(0.008, 0.007, 0.054, i * 0.018, 0.009, 0, 0x27323a, 0.003);
    print(0.132, 0.011, 0.0301, '#cead68', ['H A L C Y O N'], '#352511', -0.046);
    print(0.132, 0.011, -0.0301, '#c8a055', ['1 / 350    •    K. HEINS'], '#352511', -0.046);
  } else if (id === 'ud_handheld') {
    solid(0.156, 0.082, 0.023, 0, 0, 0, 0xcaa946, 0.011);
    solid(0.082, 0.064, 0.004, 0, 0.004, 0.011, 0x292e36);
    print(0.073, 0.054, 0.0131, '#aab68b', ['DEEP DIVE', '▶ CONTINUE', 'HI   012890']);
    for (const angle of [0, Math.PI / 2]) solid(0.025, 0.008, 0.006, -0.058, 0, 0.013, 0x242327).rotation.z = angle;
    for (const x of [0.052, 0.066]) solid(0.011, 0.011, 0.006, x, x - 0.058, 0.013, 0xa93021, 0.005);
    print(0.075, 0.032, -0.0116, '#ded5b2', ['JAY', 'Give it back, Giles.']);
  } else if (id === 'ud_book') {
    solid(0.128, 0.198, 0.028, 0, 0, 0, 0xc9b691);
    for (const z of [-0.015, 0.015]) solid(0.134, 0.202, 0.002, 0, 0, z, 0x17434e);
    solid(0.006, 0.202, 0.032, -0.065, 0, 0, 0x19323d);
    solid(0.023, 0.05, 0.001, 0.03, 0.089, 0.006, 0x952521).rotation.z = 0.17;
    const { c } = print(0.126, 0.195, 0.0161, '#17434e', ['THE LONG', 'CROSSING', '', '', 'A. P. Ellis'], '#ebcd8a');
    c.fillStyle = '#db7148';
    c.beginPath();
    c.arc(166, 290, 70, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#17434e';
    for (let i = 0; i < 10; i++) c.fillRect(80, 290 + i * 8, 175, i * 0.8);
    print(
      0.126,
      0.195,
      -0.0161,
      '#17434e',
      ['Eight passengers.', 'A one-way ticket.', '', '“A perfect read', 'for a long trip.”', '', 'Crew Library   074'],
      '#efdeb3',
    );
  } else if (id === 'ud_note') {
    solid(0.123, 0.15, 0.001, 0, 0, 0, 0xf6eac2);
    const { c } = print(0.122, 0.149, 0.0006, '#efe3bc', [
      'Halcyon',
      '• redo port lights',
      '• sand the seams',
      '',
      'Ask Jay for his',
      'fine brush. Again.',
    ]);
    c.fillStyle = '#89744e44';
    c.fillRect(0, 252, 512, 5);
    print(0.122, 0.149, -0.0006, '#efe3bc', ['Bow →', 'Finish before', 'we dock.']);
  } else {
    solid(0.152, 0.105, 0.001, 0, 0, 0, 0xeee5cf);
    const { canvas, c, map } = print(0.142, 0.094, 0.0006, '#857666', []);
    const med = id === 'ud_photo';
    const home = id === 'ud_home';
    if (typeof Image !== 'undefined') {
      const photo = new Image();
      photo.onload = () => {
        if (!canvas.width) return;
        c.drawImage(photo, 0, med || home ? 0 : 480, 720, 480, 0, 0, canvas.width, canvas.height);
        map.needsUpdate = true;
      };
      photo.src = 'assets/episodes/ep04/' + (home ? 'home' : 'crew-photos') + '.webp';
    }
    print(
      0.15,
      0.104,
      -0.0006,
      '#eee5cf',
      home
        ? ['He still waits for you', 'at the end of the dock.']
        : med
          ? ['Priya + Tomas', 'First night on the ward.', 'We did get that coffee.']
          : ['Thursday doubles', 'Heins owes us a rematch.'],
    );
  }
  return { parts: {} };
};
