import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { board, tape, sectors, rings, step, type Dart, type Darts, type Thrower } from '../../../../game/roadDarts.ts';

function canvas(w: number, h: number) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { ctx: el.getContext('2d')!, texture };
}

export function sisal() {
  const { ctx, texture } = canvas(1024, 1024);
  const rng = new Rng('sisal');
  ctx.translate(512, 512);
  ctx.scale(512 / .225, 512 / .225);
  ctx.fillStyle = '#18191a';
  ctx.fillRect(-.225, -.225, .45, .45);
  ctx.lineWidth = .0009;
  ctx.strokeStyle = '#d3ccae';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < sectors.length; i++) {
    const angle = step * i - Math.PI / 2;
    const a = angle - step / 2;
    const b = angle + step / 2;
    for (let j = 2; j < rings.length; j++) {
      ctx.beginPath();
      ctx.arc(0, 0, rings[j]!, a, b);
      ctx.arc(0, 0, rings[j - 1]!, b, a, true);
      ctx.closePath();
      ctx.fillStyle = j % 2 ? (i % 2 ? '#008764' : '#cc302f') : (i % 2 ? '#f8e1af' : '#181819');
      ctx.fill();
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(.195 * Math.cos(angle), .195 * Math.sin(angle));
    ctx.scale(.001, .001);
    ctx.fillStyle = '#f2edda';
    ctx.font = 'bold 24px Georgia';
    ctx.fillText(String(sectors[i]), 0, 0);
    ctx.restore();
  }
  for (let i = 1; i >= 0; i--) {
    ctx.fillStyle = i ? '#008764' : '#cc302f';
    ctx.beginPath();
    ctx.arc(0, 0, rings[i]!, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  for (let i = 0; i < 7500; i++) {
    const x = rng.range(-.2, .2);
    const y = rng.range(-.2, .2);
    if (Math.hypot(x, y) >= .17) continue;
    ctx.fillStyle = rng.pick(['#0004', '#fff3']);
    ctx.fillRect(x, y, rng.range(.0002, .0015), .00065);
  }
  return texture;
}

export function dartBoard(world: THREE.Group) {
  const root = new THREE.Group();
  root.name = 'House darts';
  root.rotation.y = Math.PI / 2;
  root.position.copy(board);
  world.add(root);
  const wood = new THREE.MeshStandardMaterial({ color: 0x643620 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  const face = sisal();
  const chalk = canvas(512, 640);
  add(new THREE.CylinderGeometry(.228, .228, .048, 72), wood, 0, 0, -.025).rotation.x = Math.PI / 2;
  add(new THREE.CircleGeometry(.225, 80), new THREE.MeshBasicMaterial({ map: face }), 0, 0, 0);
  add(new THREE.BoxGeometry(.45, .55, .034), wood, .57, -.06, -.032);
  add(new THREE.PlaneGeometry(.423, .523), new THREE.MeshBasicMaterial({ map: chalk.texture }), .57, -.06, -.014);
  add(new THREE.BoxGeometry(1.16, .002, .038), new THREE.MeshStandardMaterial({ color: 0xfccd36 }), 0, .004 - board.y, tape - board.x);
  const rng = new Rng('holes');
  const holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.002, 5), wood, 55);
  for (let i = 0; i < holes.count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(.24, .39);
    holes.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * r, Math.sin(a) * r, -.046));
  }
  root.add(holes);

  function score([j, n]: [number, number], game: Darts | null) {
    const c = chalk.ctx;
    c.fillStyle = '#13302d';
    c.fillRect(0, 0, 512, 640);
    c.textAlign = 'center';
    function write(str: string, x: number, y: number, size: number, colour = '#f3ecce') {
      c.font = 'italic ' + size + 'px Georgia';
      c.fillStyle = colour;
      c.fillText(str, x, y);
    }
    write('HOUSE RECORD', 256, 73, 48);
    c.fillRect(22, 97, 468, 2);
    write('Josh', 136, 163, 48, '#ff9183');
    write('Nick', 376, 163, 48, '#95caff');
    write(String(j), 136, 284, 110);
    write(String(n), 376, 284, 110);
    c.fillRect(22, 327, 468, 2);
    if (game) {
      write(game.practice ? 'Practice' : game.round > 3 ? 'Nearest bull' : 'Round  ' + game.round, 256, 395, 42);
      write(String(game.score.josh), 136, 485, 68);
      write(game.practice ? '—' : String(game.score.nick), 376, 485, 68);
    } else {
      write('Last game    ' + (j + n > 76 ? '13' : '06') + ' Mar', 256, 411, 40);
      if (j + n === 76) write('Winner    Nick', 256, 481, 42);
    }
    write('No leaning past the tape!', 256, 583, 35);
    chalk.texture.needsUpdate = true;
  }

  const steel = new THREE.MeshStandardMaterial({ color: 0xd2c7bb, metalness: .4, roughness: .26 });
  const red = new THREE.MeshBasicMaterial({ color: 0xe94333 });
  const blue = new THREE.MeshBasicMaterial({ color: 0x428dff });
  function makeDart() {
    const group = new THREE.Group();
    root.add(group);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.003, .002, .135, 8), steel);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = .067;
    group.add(shaft);
    const fins = [0, 1].map(i => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(.028, .001, .031), red);
      fin.position.z = .118;
      fin.rotation.z = i * Math.PI / 2 + .3;
      group.add(fin);
      return fin;
    });
    group.visible = false;
    return (person: Thrower, x: number, y: number, z: number, pitch: number, visible: boolean) => {
      group.position.set(x, y, z);
      group.rotation.x = pitch;
      group.visible = visible;
      for (const fin of fins) fin.material = person === 'josh' ? red : blue;
    };
  }
  const draw = [makeDart(), makeDart(), makeDart()];
  function landed(darts: Dart[], player: Thrower) {
    draw.forEach((show, i) => {
      const hit = darts[i];
      show(player, hit?.x ?? 0, hit?.y ?? 0, 0, -.12, !!hit && !hit.wire && hit.radius <= .225);
    });
  }
  return {
    draw, landed, score,
    dispose() {
      root.removeFromParent();
      const mats = new Set<THREE.Material>([blue, red]);
      root.traverse(node => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          mats.add(node.material);
        }
      });
      for (const m of mats) m.dispose();
      holes.dispose();
      face.dispose();
      chalk.texture.dispose();
    },
  };
}
