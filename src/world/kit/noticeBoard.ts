import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { drawTagMark } from '../../render/logo.ts';
import { veneer } from './coffeeTable.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { numParam, strParam, PieceBuilder, type PieceDef } from './types.ts';
import { brass, displayFinish, displayFrame, displayPrint, fitText, gasket, insert } from './wallDisplay.ts';

const PI = Math.PI;
const pins = [displayFinish(0xbf4124), displayFinish(0x2a6767), brass];
const ink = '#243838', teal = '#21605d', vermilion = '#a13a25', cream = '#f6e8c7';

function cork() {
  return displayPrint('notice-cork', 640, 512, (c, w, h) => {
    const rng = new Rng('cork');
    c.fillStyle = '#a36c42'; c.fillRect(0, 0, w, h);
    const flecks = ['#552e2266', '#edbd8680', '#d0966150', '#3d211740'];
    for (let i = 0; i < 56000; i++) {
      c.fillStyle = rng.pick(flecks);
      c.fillRect(rng.next() * w, rng.next() * h, rng.range(0.5, 3), rng.range(0.6, 3.3));
    }
    c.lineWidth = 12;
    c.strokeStyle = '#29190845'; c.strokeRect(0, 0, w, h);
  }, 0.94);
}

function bulletin(title: string, detail: string) {
  return displayPrint('bulletin:' + title + '/' + detail, 512, 704, c => {
    c.fillStyle = cream; c.fillRect(0, 0, 512, 704);
    c.fillStyle = teal; c.fillRect(0, 0, 512, 93);
    c.fillStyle = cream; c.font = 'bold 20px monospace';
    c.fillText('THALASSA    /    STATION NOTICE', 30, 69);
    c.textAlign = 'center';
    c.fillStyle = ink;
    fitText(c, title, 464, 57, 'bold $px Arial');
    c.fillText(title, 256, 193);
    c.fillRect(36, 226, 440, 3);
    c.fillStyle = vermilion;
    const words = detail.split(' ');
    const split = Math.ceil(words.length / 2);
    const lines = detail.length > 19 && words.length > 1 ? [words.slice(0, split).join(' '), words.slice(split).join(' ')] : [detail];
    fitText(c, lines.reduce((a, b) => a.length > b.length ? a : b), 433, 43, 'bold $px Arial');
    lines.forEach((line, i) => c.fillText(line, 256, 308 + i * 56, 436));
    c.textAlign = 'left';
    c.fillStyle = ink;
    if (title === 'QUARANTINE NOTICE') {
      c.font = '23px Arial';
      ['Access to Lab B is restricted until', 'further notice. This is a routine', 'precaution. Report any unusual', 'symptoms to Medical.'].forEach((s, i) => c.fillText(s, 43, 430 + i * 33));
    } else {
      // The authored headline and detail are the only instructions on this form.
      c.strokeStyle = '#aa9271'; c.lineWidth = 2;
      c.strokeRect(44, 440, 424, 92);
      c.font = 'bold 17px monospace'; c.fillText('POSTED BY', 60, 468);
      c.font = 'italic 28px Georgia'; c.fillText('Office of the Director', 60, 507);
    }
    c.fillStyle = teal;
    c.fillRect(35, 581, 442, 3);
    c.font = 'bold 19px monospace'; c.fillText('TAG INDUSTRIES', 36, 628);
    c.font = '17px monospace'; c.fillText('STATION SERVICES   /   04', 36, 657);
    drawTagMark(c, 430, 633, 37, { ink, accent: teal });
  });
}

/** Four different forms in one texture. Corners lift away from the cork under the pushpins. */
function memos() {
  return displayPrint('crew-memos', 768, 1024, c => {
    const rng = new Rng('duty sheets');
    for (const [i, heading] of ['SHIFT ROSTER', 'MAINTENANCE', 'DUTY LOG', 'MESSAGES'].entries()) {
      c.save(); c.translate((i % 2) * 384, Math.floor(i / 2) * 512);
      c.fillStyle = ['#d9e7df', '#e8cfaa', '#f5e9cd', '#eed88e'][i]!;
      c.fillRect(0, 0, 384, 512);
      c.fillStyle = i === 1 ? vermilion : teal;
      c.fillRect(21, 39, 342, 58);
      c.fillStyle = cream; c.font = 'bold 32px monospace'; c.fillText(heading, 37, 80);
      c.fillStyle = ink; c.font = '18px monospace'; c.fillText('THALASSA   /   CREW COPY', 23, 123);
      for (let j = 0; j < 9; j++) {
        const y = 158 + j * 35;
        c.fillStyle = '#72645688'; c.fillRect(24, y + 12, 336, 1.5);
        if (i === 3 || rng.chance(0.14)) continue;
        c.fillStyle = ink; c.font = '18px monospace';
        c.fillText(String(j + 1).padStart(2, '0'), 31, y);
        for (let k = 0; k < 4; k++) c.fillRect(73 + k * 58, y - 6, rng.range(21, 54), 4);
        c.strokeStyle = vermilion; c.lineWidth = 3;
        c.beginPath(); c.moveTo(315, y - 6); c.lineTo(321, y); c.lineTo(343, y - 18); c.stroke();
      }
      if (i === 3) {
        c.fillStyle = '#304550'; c.font = 'italic 36px cursive';
        c.rotate(-0.04); c.fillText('For night shift', 32, 208); c.fillText('See duty log', 34, 282);
      }
      c.restore();
    }
  });
}

export const noticeBoard: PieceDef = {
  id: 'notice_board', family: 'prop', footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const w = numParam(p, 'width', 1.4), h = 0.9, y = 1.55;
    const main = bulletin(strParam(p, 'text', 'QUARANTINE NOTICE'), strParam(p, 'detail', 'LAB B - ROUTINE'));
    b.add(rounded(w + 0.08, h + 0.08, 0.046, 0.009, 1), gasket, at(0, y, -0.023));
    displayFrame(b, w, h, y, -0.047, 0.04, veneer('walnut'), brass);
    insert(b, w, h, y, -0.047, cork());
    const sheet = (i: number, x: number, cy: number, width: number, height: number, angle: number) => {
      const frame = at(x, cy, -0.05 - 0.0018 * i, 0, PI, angle);
      const g = new THREE.PlaneGeometry(width, height, 9, 9);
      const uv = g.getAttribute('uv'), pos = g.getAttribute('position');
      for (let k = 0; k < uv.count; k++) {
        const u = uv.getX(k), v = uv.getY(k);
        const lift = Math.max(0, (i % 2 ? u : 1 - u) - v - 0.61);
        pos.setZ(k, lift * lift * 0.074 + 0.001 * Math.sin(7 * u) * (1 - v));
        if (i < 4) uv.setXY(k, (i % 2 + 0.008 + 0.984 * u) / 2, (1 - Math.floor(i / 2) + 0.008 + 0.984 * v) / 2);
      }
      g.computeVertexNormals();
      b.add(g, i === 4 ? main : memos(), frame);
      const top = frame.clone().multiply(at(0, height / 2 - 0.019, 0.004, PI / 2));
      b.add(new THREE.CylinderGeometry(0.009, 0.012, 0.008, 12), pins[i % 3]!, top);
      b.add(new THREE.CylinderGeometry(0.007, 0.005, 0.006, 10).translate(0, 0.006, 0), pins[i % 3]!, top);
    };
    for (let i = 0; i < 4; i++) {
      const pw = Math.min(0.249, w * 0.212);
      sheet(i, w * (i % 2 ? 0.133 : 0.364), y + (i < 2 ? 0.188 : -0.172) + rng.range(-0.027, 0.027),
        pw, pw * 1.33, rng.range(-0.098, 0.098));
    }
    sheet(4, -0.235 * w, y + 0.019, Math.min(w * 0.445, 0.476), 0.627, -0.023);
    // The lobby swaps the whole board after the fire, outside the static room batches.
    const batch = new MergeBuilder();
    for (const mesh of [...b.object.children]) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      mesh.updateMatrix();
      batch.add(mesh.geometry, mesh.material, mesh.matrix);
      mesh.removeFromParent();
    }
    b.object.add(batch.build('notice-board'));
    b.solid(-w / 2 - 0.04, y - h / 2, -0.07, w / 2 + 0.04, y + h / 2, 0);
    return b.build();
  },
};
