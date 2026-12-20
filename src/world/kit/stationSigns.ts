import { Rng } from '../../core/rng.ts';
import { drawTagBanner, drawTagMark } from '../../render/logo.ts';
import { at, rounded } from './geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from './types.ts';
import { alloy, brass, displayFrame, displayPrint, fitText, gasket, insert } from './wallDisplay.ts';

const PI = Math.PI;
const paper = '#f9edce';
const sea = '#11343e';

function stationPoster(slogan: string) {
  return displayPrint('station-poster:' + slogan, 720, 1008, (c, w, h) => {
    const rng = new Rng(slogan);
    const glow = rng.pick(['#ffa661', '#ffcf78', '#f6b48c']);
    const box = (color: string, x: number, y: number, width: number, height: number) => {
      c.fillStyle = color; c.fillRect(x, y, width, height);
    };
    function circle(x: number, y: number, r: number, color: string) {
      c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
    }
    box(paper, 0, 0, w, h);
    box(sea, 16, 16, w - 32, h - 32);
    drawTagBanner(c, 53, 52, 326, { ink: paper, accent: glow });
    c.fillStyle = paper; c.font = 'bold 20px monospace'; c.fillText('THALASSA', 565, 79);
    box(glow, 54, 113, 612, 3);
    // Balance the longest line before fitting, including slogans with punctuation.
    const words = slogan.split(' ');
    let split = 1;
    for (let i = 2; i < words.length; i++) {
      if (Math.abs(words.slice(0, i).join(' ').length - slogan.length / 2) <
        Math.abs(words.slice(0, split).join(' ').length - slogan.length / 2)) split = i;
    }
    const lines = words.length > 1 ? [words.slice(0, split).join(' '), words.slice(split).join(' ')] : [slogan];
    c.textAlign = 'center';
    for (const [i, line] of lines.entries()) {
      fitText(c, line, 620, 70, '900 $px Arial');
      c.fillStyle = i ? glow : paper; c.fillText(line, w / 2, 204 + i * 81);
    }
    c.save();
    c.beginPath(); c.rect(41, 332, 638, 577); c.clip();
    const water = c.createLinearGradient(0, 332, 0, 900);
    water.addColorStop(0, '#9ed5c5'); water.addColorStop(0.6, '#267980'); water.addColorStop(1, '#093240');
    c.fillStyle = water; c.fillRect(41, 332, 638, 577);
    const cx = rng.int(275, 462);
    circle(cx, 607, 199, glow);
    for (let i = 1; i <= 4; i++) {
      c.beginPath(); c.arc(cx, 609, 200 + i * 23, PI, PI * 2);
      c.strokeStyle = '#fff0bb91'; c.lineWidth = i % 2 ? 2 : 4; c.stroke();
    }
    for (let i = 0; i < 17; i++) {
      c.beginPath(); c.moveTo(-120 + i * 55, 332);
      c.lineTo(i * 86 - 513, 890); c.lineTo(i * 86 - 471, 890);
      c.fillStyle = '#fffad122'; c.fill();
    }
    for (let i = 0; i < 31; i++) {
      const x = rng.range(55, 680), y = rng.range(379, 499);
      c.beginPath(); c.ellipse(x, y, 7, 2.5, 0, 0, 2 * PI);
      c.moveTo(x - 4, y); c.lineTo(x - 12, y - 4); c.lineTo(x - 12, y + 4);
      c.fillStyle = '#18505a'; c.fill();
    }
    // Layered ridgelines, observation domes, inhabited bands and pylons.
    for (let layer = 0; layer < 3; layer++) {
      c.beginPath(); c.moveTo(0, 925);
      for (let x = 0; x <= 740; x += 20) c.lineTo(x, 653 + layer * 64 + 47 * Math.cos(0.018 * x + layer) + rng.range(-19, 16));
      c.lineTo(740, 925); c.fillStyle = ['#418d8e', '#205767', '#123e4b'][layer]!; c.fill();
    }
    box(sea, 61, 708, 595, 17);
    for (const [x, y, r] of [[149, 657, 74], [558, 645, 95], [341, 594, 125]] as const) {
      box(sea, x - 5, y - r - 38, 10, r);
      circle(x, y - r - 38, 6, '#be4e29');
      circle(x, y, r, sea); circle(x, y, r - 9, '#32777a');
      for (const s of [-1, 1]) box(sea, x + s * r * 0.51 - 9, y - r * 0.85, 18, 320);
      box(sea, x - r - 10, y, 2 * r + 20, r * 0.85);
      box(glow, x - r - 10, y, 2 * r + 20, 6);
      for (let u = -r + 2; u < r - 10; u += 24) box(rng.chance(0.75) ? paper : '#427078', x + u, y + 21, 14, 13);
    }
    c.beginPath(); c.moveTo(0, 932);
    for (let x = 0; x <= 741; x += 14) c.lineTo(x, 817 + Math.sin(x * 0.014) * 36 + rng.range(-16, 13));
    c.lineTo(741, 932); c.fillStyle = '#0c2630'; c.fill();
    for (let i = 0; i < 12500; i++) box(rng.chance(0.5) ? '#fff1d632' : '#09151535', rng.next() * w, rng.next() * h, 1.6, 1.6);
    c.restore();
    c.fillStyle = paper; c.font = 'bold 26px monospace';
    c.fillText('THALASSA DEEP RESEARCH STATION', 360, 962);
  });
}

export const tagPoster: PieceDef = {
  id: 'tag_poster', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const w = numParam(p, 'width', 0.9), h = w * 1.4, y = numParam(p, 'y', 1.6);
    b.add(rounded(w + 0.06, h + 0.06, 0.03, 0.008, 1), gasket, at(0, y, -0.015));
    displayFrame(b, w, h, y, -0.034, 0.03, alloy);
    insert(b, w, h, y, -0.034, stationPoster(strParam(p, 'slogan', 'DEEPER. FURTHER. TOGETHER.')));
    return b.build();
  },
};

/** The scene owns destination copy and surrounding conduit. The plate is reusable on any deck. */
export function directoryPlate(b: PieceBuilder, w: number, y: number, header: string,
  title: string, detail: string, executive: boolean) {
  const face = displayPrint('directory:' + [header, title, detail, executive].join('|'), 1280, 512, (c, width, height) => {
    const bg = c.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, executive ? '#43312a' : '#205459');
    bg.addColorStop(1, executive ? '#211b1a' : '#112e33');
    c.fillStyle = bg; c.fillRect(0, 0, width, height);
    const accent = executive ? '#ebc280' : '#91dace';
    const fg = executive ? '#ffe2a6' : paper;
    c.lineWidth = 4; c.strokeStyle = accent; c.strokeRect(17, 17, width - 34, height - 34);
    drawTagMark(c, 100, 93, 45, { ink: fg, accent });
    c.fillStyle = fg;
    fitText(c, header, 990, 54, 'bold $px Arial'); c.fillText(header, 174, 112);
    c.fillStyle = accent; c.fillRect(56, 159, 1168, 3);
    c.fillRect(56, 363, 1168, 3);
    fitText(c, title, 1156, 148, executive ? '$px Georgia' : 'bold $px Arial');
    c.fillStyle = '#090f10'; c.fillText(title, 62, 321);
    c.fillStyle = fg; c.fillText(title, 60, 316);
    fitText(c, detail, 1140, 48, 'bold $px Arial');
    c.fillStyle = accent; c.fillText(detail, 60, 444);
  }, 0.49);
  const h = w * 0.4;
  b.add(rounded(w + 0.058, h + 0.058, 0.094, 0.014, 1), gasket, at(0, y, -0.05));
  displayFrame(b, w, h, y, -0.102, 0.029, executive ? brass : alloy);
  insert(b, w, h, y, -0.102, face);
}

export const stationDirectory: PieceDef = {
  id: 'station_directory', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    directoryPlate(b, numParam(p, 'width', 1.4), numParam(p, 'y', 1.75),
      strParam(p, 'header', 'THALASSA'), strParam(p, 'title', 'RECEPTION'), strParam(p, 'detail', ''), !!p.exec);
    return b.build();
  },
};
