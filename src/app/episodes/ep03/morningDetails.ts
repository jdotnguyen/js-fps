import * as THREE from 'three';

export const ferryPhoto = '/assets/episodes/ep03/ferry.webp';
export const photoInscription = ['Next time we','take the train.'] as const;

// Shared by the ruled pad texture and the fingertip tracking its entries.
export const callbackPad = { height: 1044, firstRow: 254, spacing: 144, paperHeight: .295 };

export const figuresFile = { from: 'Crew Rotation', title: 'Revised figures', received: '06:34', status: 'REVIEW PENDING' };

export const papers = {
  photo: ['A photograph', 'Two people on the ferry, squinting into the sun. On the back, in blue biro…', photoInscription.join(' ')],
  drawer: [figuresFile.title, 'For the attention of Director Hale', 'RECEIVED  ' + figuresFile.received + '  /  ' + figuresFile.status],
  diary: ['14 March   /   Director Hale', '06:30     Telephone conference', '09:30     Appointment · confirmed', '12:00     Lunch'],
  callbacks: ['Callback list', 'Dr. Okafor   /   Medical equipment', 'East Wing   /   Badge renewals', figuresFile.from + '   /   ' + figuresFile.title],
  card: ['TAG    /    LEVEL 2', 'SECURITY     •     OFFICER', 'Authorisation pending collection'],
  manifest: ['Halcyon   /   Crew rotation'],
} as const;

// One continuous rolled crescent. The ridges spiral around the dough and
// taper toward the tips. Flatten the underside where it rests on the napkin.
export function pastryGeometry() {
  const sections = 96, sides = 16;
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  const crust = new THREE.Color(0x9d431b), butter = new THREE.Color(0xf7bb60);
  const color = new THREE.Color();
  for (let i = 0; i <= sections; i++) {
    const t = i * 2 / sections - 1, bend = t * 1.18;
    const size = .031 * (1 - Math.pow(Math.abs(t), 1.8));
    for (let j = 0; j < sides; j++) {
      const angle = j * 2 * Math.PI / sides;
      const seam = Math.pow(.5 + .5 * Math.cos(t * 23 + angle), 4);
      const r = size * (1 - .21 * seam + .024 * Math.sin(133 * t + angle));
      const arc = .075 + Math.cos(angle) * r;
      points.push(.053 - Math.cos(bend) * arc, .002 + Math.max(0, size * .6 + Math.sin(angle) * r * .81), Math.sin(bend) * arc);
      color.copy(crust).lerp(butter, .19 + .62 * seam + .17 * Math.cos(93 * t + j));
      colors.push(color.r, color.g, color.b);
      if (i === sections) continue;
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The same printed stock travels from the counter to the Director's desk.
export function printPass(envelope: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2,2);
  ctx.fillStyle = envelope ? '#dbc49c' : '#eee4cc';
  ctx.fillRect(0, 0, 384, 256);
  if (envelope) {
    ctx.strokeStyle = '#998063';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(192, 124);
    ctx.lineTo(384, 0);
    ctx.stroke();
    ctx.fillStyle = '#f6efd8';
    ctx.fillRect(34, 91, 316, 131);
  }
  ctx.fillStyle = '#ab3224';
  ctx.fillRect(0, envelope ? 60 : 35, 384, 28);
  ctx.fillStyle = '#193437';
  ctx.font = 'bold 36px Arial';
  ctx.fillText('TAG', 48, 137);
  ctx.font = 'bold 23px monospace';
  ctx.fillText(envelope ? 'SECURITY' : 'SECURITY • OFFICER',48,178,172);
  ctx.font = 'bold 78px Arial';
  ctx.fillText('02', 233, 177);
  if (!envelope) {
    ctx.fillStyle = '#fff8df';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('THALASSA     /     LEVEL 2',47,55);
    ctx.fillStyle = '#862b1f';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(papers.card[2],48,204);
  }
  for (let x = 50; x < 316; x += 7) ctx.fillRect(x,envelope ? 192 : 215,1+x%5,13);
  return new THREE.CanvasTexture(canvas);
}
