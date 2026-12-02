import * as THREE from 'three';

/**
 * Shared PBR material library and procedural canvas texture generators for the 3D TAG Bio-Synthesizer
 * and Port Intake Bio-Prep lab bay (threejs-aaa-graphics-builder).
 *
 * Palette matches Episode 1's Lab Wing (`src/world/kit/labWing.ts`): off-white enamel, brushed steel,
 * dark anodized slate, machined brass fittings, warm hydrothermal amber reagent transitioning to
 * bioluminescent marine cyan on synthesis.
 */

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  opts: { srgb?: boolean; repeatX?: number; repeatY?: number; aniso?: number } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.aniso ?? 4;
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for procedural brushed grain and tile variation. */
function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function makeBrushedMetalTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cCol, gCol] = makeCanvas(256, 256);
  const [cRgh, gRgh] = makeCanvas(256, 256);
  const rnd = seeded(4711);

  gCol.fillStyle = '#aeb6bc';
  gCol.fillRect(0, 0, 256, 256);
  gRgh.fillStyle = '#5c5c5c';
  gRgh.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const shade = 160 + Math.floor((rnd() - 0.5) * 26);
    gCol.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
    gCol.fillRect(0, y, 256, 1);

    const r = 78 + Math.floor((rnd() - 0.5) * 34);
    gRgh.fillStyle = `rgb(${r},${r},${r})`;
    gRgh.fillRect(0, y, 256, 1);
  }
  // Subtle micro-scratches
  gCol.strokeStyle = 'rgba(255,255,255,0.09)';
  for (let i = 0; i < 42; i++) {
    const y = rnd() * 256;
    const x = rnd() * 200;
    gCol.beginPath();
    gCol.moveTo(x, y);
    gCol.lineTo(x + 25 + rnd() * 55, y);
    gCol.stroke();
  }

  return {
    map: finalizeTex(cCol, { srgb: true, repeatX: 2, repeatY: 2 }),
    roughnessMap: finalizeTex(cRgh, { srgb: false, repeatX: 2, repeatY: 2 }),
  };
}

function makeDarkAnodizedTextures(): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cCol, gCol] = makeCanvas(256, 256);
  const [cRgh, gRgh] = makeCanvas(256, 256);
  const rnd = seeded(9021);

  gCol.fillStyle = '#242d35';
  gCol.fillRect(0, 0, 256, 256);
  gRgh.fillStyle = '#787878';
  gRgh.fillRect(0, 0, 256, 256);

  // Subtle industrial powder-coat stipple & panel seam lines
  for (let i = 0; i < 1600; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const v = 30 + Math.floor(rnd() * 18);
    gCol.fillStyle = `rgb(${v},${v + 8},${v + 14})`;
    gCol.fillRect(x, y, 2, 2);
    const rv = 104 + Math.floor(rnd() * 38);
    gRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
    gRgh.fillRect(x, y, 2, 2);
  }
  gCol.strokeStyle = 'rgba(10,14,18,0.55)';
  gCol.lineWidth = 2;
  gCol.strokeRect(4, 4, 248, 248);
  gCol.strokeStyle = 'rgba(200,220,235,0.08)';
  gCol.lineWidth = 1;
  gCol.strokeRect(6, 6, 244, 244);

  return {
    map: finalizeTex(cCol, { srgb: true, repeatX: 1, repeatY: 1 }),
    roughnessMap: finalizeTex(cRgh, { srgb: false, repeatX: 1, repeatY: 1 }),
  };
}

function makeLabTileTextures(opts: {
  baseRgb: [number, number, number];
  groutHex: string;
  cols: number;
  rows: number;
  repeat: [number, number];
  roughBase: number;
  seed: number;
}): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const [cCol, gCol] = makeCanvas(512, 512);
  const [cRgh, gRgh] = makeCanvas(512, 512);
  const rnd = seeded(opts.seed);

  gCol.fillStyle = opts.groutHex;
  gCol.fillRect(0, 0, 512, 512);
  gRgh.fillStyle = '#dcdcdc';
  gRgh.fillRect(0, 0, 512, 512);

  const tw = 512 / opts.cols;
  const th = 512 / opts.rows;
  const gap = 4;

  for (let r = 0; r < opts.rows; r++) {
    for (let c = 0; c < opts.cols; c++) {
      const jitter = Math.floor((rnd() - 0.5) * 14);
      const R = Math.max(0, Math.min(255, opts.baseRgb[0] + jitter));
      const G = Math.max(0, Math.min(255, opts.baseRgb[1] + jitter));
      const B = Math.max(0, Math.min(255, opts.baseRgb[2] + jitter));
      const x = c * tw + gap / 2;
      const y = r * th + gap / 2;
      const w = tw - gap;
      const h = th - gap;

      const grad = gCol.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, `rgb(${Math.min(255, R + 6)},${Math.min(255, G + 6)},${Math.min(255, B + 6)})`);
      grad.addColorStop(1, `rgb(${Math.max(0, R - 6)},${Math.max(0, G - 6)},${Math.max(0, B - 6)})`);
      gCol.fillStyle = grad;
      gCol.fillRect(x, y, w, h);

      // Subtle bevel rim on each lab tile
      gCol.strokeStyle = 'rgba(255,255,255,0.06)';
      gCol.lineWidth = 1;
      gCol.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      const rv = Math.max(30, Math.min(240, opts.roughBase + Math.floor((rnd() - 0.5) * 26)));
      gRgh.fillStyle = `rgb(${rv},${rv},${rv})`;
      gRgh.fillRect(x, y, w, h);
    }
  }

  return {
    map: finalizeTex(cCol, { srgb: true, repeatX: opts.repeat[0], repeatY: opts.repeat[1] }),
    roughnessMap: finalizeTex(cRgh, { srgb: false, repeatX: opts.repeat[0], repeatY: opts.repeat[1] }),
  };
}

function makeRubberMatTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#14191e';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    g.fillStyle = '#1c2329';
    g.fillRect(0, y, 256, 3);
  }
  g.strokeStyle = 'rgba(217,155,58,0.28)';
  g.lineWidth = 3;
  g.strokeRect(6, 6, 244, 244);
  return finalizeTex(c, { srgb: true });
}

/** Transparent cylinder wrap showing etched white lab graduation ticks and mL numbers. */
export function createGraduatedGlassTexture(
  capTicks: number,
  targetTicks: number,
  stepUnit: number,
): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 512);
  g.clearRect(0, 0, 512, 512);

  // Cylinder UV wraps 360 deg horizontally; front face sits around u = 0.25 or 0.5 depending on rotation.
  // Draw ticks cleanly centered at u = 0.5 (x = 256) so rotating cylinder Y aligns them squarely toward camera.
  const cx = 256;
  const padTop = 26;
  const padBot = 20;
  const usable = 512 - padTop - padBot;

  for (let t = 1; t <= capTicks; t++) {
    const frac = t / capTicks;
    const y = Math.round(512 - padBot - frac * usable);
    const isTarget = t === targetTicks;
    const isCap = t === capTicks;

    g.strokeStyle = isTarget ? 'rgba(92, 255, 214, 0.95)' : 'rgba(232, 245, 250, 0.78)';
    g.lineWidth = isTarget ? 4 : isCap ? 3 : 2;
    const halfW = isTarget ? 48 : isCap ? 38 : 24;

    g.beginPath();
    g.moveTo(cx - halfW, y);
    g.lineTo(cx + halfW, y);
    g.stroke();

    if (isTarget || isCap || t % 2 === 0) {
      g.fillStyle = isTarget ? '#7affdf' : 'rgba(236, 246, 250, 0.88)';
      g.font = isTarget ? 'bold 24px Consolas, monospace' : 'bold 19px Consolas, monospace';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`${t * stepUnit}`, cx + halfW + 8, y);
    }
  }

  return finalizeTex(c, { srgb: true });
}

/** Retro-corporate TAG Industries brushed nameplate decal. */
export function createTagPlaqueTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 128);
  g.fillStyle = '#1b2228';
  g.fillRect(0, 0, 512, 128);

  // Amber industrial stripe along top
  g.fillStyle = '#d9852c';
  g.fillRect(0, 0, 512, 12);
  g.strokeStyle = 'rgba(200,218,228,0.45)';
  g.lineWidth = 3;
  g.strokeRect(4, 16, 504, 108);

  // TAG mark block
  g.fillStyle = '#d9852c';
  g.fillRect(18, 30, 88, 76);
  g.fillStyle = '#0c1115';
  g.font = 'bold 34px Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('TAG', 62, 69);

  g.fillStyle = '#e7eff2';
  g.font = 'bold 24px Consolas, monospace';
  g.textAlign = 'left';
  g.fillText('BIO-SYNTHESIZER BS-03', 124, 52);

  g.fillStyle = '#99aeb8';
  g.font = '16px Consolas, monospace';
  g.fillText('MARINE BIOCHEMISTRY DIV // DEPTH 3,000m', 124, 84);
  g.fillText('CALIBRATED MANIFOLD  ·  1:1:1 RATIO LOCK', 124, 106);

  return finalizeTex(c, { srgb: true });
}

/** Josh Burrill's personal lab clipboard (Story #2: hydrothermal vent-enzyme catalyst Batch 47). */
export function createClipboardTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(512, 640);
  g.fillStyle = '#ebe8dc';
  g.fillRect(0, 0, 512, 640);

  // Faint lined notebook grid
  g.strokeStyle = 'rgba(70, 105, 130, 0.16)';
  g.lineWidth = 1;
  for (let y = 110; y < 610; y += 26) {
    g.beginPath();
    g.moveTo(28, y);
    g.lineTo(484, y);
    g.stroke();
  }

  // Header bar
  g.fillStyle = '#1f2b33';
  g.fillRect(24, 26, 464, 56);
  g.fillStyle = '#f0b14b';
  g.font = 'bold 20px Consolas, monospace';
  g.fillText('TAG MARINE BIOCHEMISTRY // BENCH LOG', 38, 50);
  g.fillStyle = '#cfdbe0';
  g.font = '14px Consolas, monospace';
  g.fillText('RESEARCHER: J. BURRILL  |  ASSIGNMENT: LAB B', 38, 72);

  g.fillStyle = '#1c242b';
  g.font = 'bold 22px Consolas, monospace';
  g.fillText('PROJECT: VENT-ENZYME CATALYST', 32, 126);

  g.font = '17px Consolas, monospace';
  g.fillStyle = '#2c3a44';
  const lines = [
    'BATCH NO: 47 (DEPTH PRESSURE TRIAL)',
    'STATUS:   DAY 01 PORT INTAKE CALIBRATION',
    '',
    'NOTES (4 YRS TOPSIDE -> THALASSA 3000m):',
    '  - Precursor holding clean at 14 C',
    '  - Equalize 3 columns to 1:1:1 ratio',
    '    before triggering reactor synthesis',
    '  - Hull bio-fouling trial ready for',
    '    Dr. Voss review once cleared to Lab B',
    '',
    'CHECKLIST:',
    '  [x] Unpack transit sample kit',
    '  [ ] Finish Batch 47 synth run',
    '  [ ] Report to Dispatch / Lab B badge',
  ];
  let y = 166;
  for (const line of lines) {
    g.fillText(line, 32, y);
    y += 27;
  }

  // Subtle coffee ring stain on bottom right corner (character iceberg detail!)
  g.strokeStyle = 'rgba(130, 82, 34, 0.24)';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(412, 558, 44, 0, Math.PI * 2);
  g.stroke();

  return finalizeTex(c, { srgb: true });
}

/** Analog barometric pressure dial texture (inspired by labWing.ts pressure_gauge). */
export function createPressureGaugeTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = '#f0efe8';
  g.beginPath();
  g.arc(128, 128, 122, 0, Math.PI * 2);
  g.fill();

  g.lineWidth = 14;
  g.strokeStyle = '#2c9b54';
  g.beginPath();
  g.arc(128, 128, 96, Math.PI * 0.75, Math.PI * 1.65);
  g.stroke();

  g.strokeStyle = '#d9852c';
  g.beginPath();
  g.arc(128, 128, 96, Math.PI * 1.65, Math.PI * 1.98);
  g.stroke();

  g.strokeStyle = '#c43228';
  g.beginPath();
  g.arc(128, 128, 96, Math.PI * 1.98, Math.PI * 2.25);
  g.stroke();

  // Ticks
  g.strokeStyle = '#1b2024';
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 0.75 + (i / 12) * Math.PI * 1.5;
    const r0 = i % 3 === 0 ? 74 : 82;
    g.lineWidth = i % 3 === 0 ? 4 : 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    g.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    g.stroke();
  }

  g.fillStyle = '#20262b';
  g.font = 'bold 20px Consolas, monospace';
  g.textAlign = 'center';
  g.fillText('MANIFOLD', 128, 178);
  g.font = 'bold 16px Consolas, monospace';
  g.fillText('kPa · 300 BAR', 128, 200);

  // Needle pointing into green nominal band
  const na = Math.PI * 1.38;
  g.strokeStyle = '#c43228';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(128 - Math.cos(na) * 18, 128 - Math.sin(na) * 18);
  g.lineTo(128 + Math.cos(na) * 86, 128 + Math.sin(na) * 86);
  g.stroke();
  g.fillStyle = '#1b2024';
  g.beginPath();
  g.arc(128, 128, 12, 0, Math.PI * 2);
  g.fill();

  return finalizeTex(c, { srgb: true });
}

/** Wall bay placard framing the Port Intake Bio-Prep bench. */
export function createWallSignTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(1024, 256);
  g.fillStyle = '#162028';
  g.fillRect(0, 0, 1024, 256);

  // Hazard stripe strip at bottom
  g.fillStyle = '#d9852c';
  g.fillRect(0, 224, 1024, 32);
  g.fillStyle = '#141a1f';
  for (let x = -40; x < 1080; x += 64) {
    g.beginPath();
    g.moveTo(x, 224);
    g.lineTo(x + 28, 224);
    g.lineTo(x + 8, 256);
    g.lineTo(x - 20, 256);
    g.closePath();
    g.fill();
  }

  g.strokeStyle = 'rgba(170,198,214,0.35)';
  g.lineWidth = 4;
  g.strokeRect(10, 10, 1004, 204);

  g.fillStyle = '#e8f1f5';
  g.font = 'bold 54px Consolas, monospace';
  g.fillText('PORT INTAKE // BIO-PREP 02', 42, 92);

  g.fillStyle = '#89c4d6';
  g.font = 'bold 28px Consolas, monospace';
  g.fillText('TAG MARINE BIOCHEMISTRY  ·  BENCH SYNTHESIS BAY', 44, 146);

  g.fillStyle = '#9db0ba';
  g.font = '22px Consolas, monospace';
  g.fillText('STANDARD PRECURSOR RATIO: 1:1:1  |  REPORT ANOMALIES TO LAB B', 44, 190);

  return finalizeTex(c, { srgb: true });
}

/** Soft radial contact shadow decal to ground objects on the benchtop without extra shadow maps. */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, g] = makeCanvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return finalizeTex(c, { srgb: true });
}

/** Dynamic canvas-backed LCD screen updated only on state changes. */
export class LcdCanvas {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  readonly material: THREE.MeshStandardMaterial;

  constructor(width: number, height: number, emissiveIntensity = 1.2) {
    const [c, ctx] = makeCanvas(width, height);
    this.canvas = c;
    this.ctx = ctx;
    this.texture = finalizeTex(c, { srgb: true });
    this.material = new THREE.MeshStandardMaterial({
      map: this.texture,
      emissive: 0xffffff,
      emissiveMap: this.texture,
      emissiveIntensity,
      roughness: 0.28,
      metalness: 0.1,
    });
  }

  redraw(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): void {
    draw(this.ctx, this.canvas.width, this.canvas.height);
    this.texture.needsUpdate = true;
  }
}

/** Shared material kit reused across hero synthesizer and lab bay. */
export interface ChemMaterialKit {
  brushedSteel: THREE.MeshStandardMaterial;
  chromeTrim: THREE.MeshStandardMaterial;
  anodizedSlate: THREE.MeshStandardMaterial;
  enamelOffWhite: THREE.MeshPhysicalMaterial;
  brassValve: THREE.MeshStandardMaterial;
  rubberMat: THREE.MeshStandardMaterial;
  darkRubber: THREE.MeshStandardMaterial;
  borosilicateGlass: THREE.MeshPhysicalMaterial;
  labTileWall: THREE.MeshStandardMaterial;
  labTileFloor: THREE.MeshStandardMaterial;
  pipeLagging: THREE.MeshStandardMaterial;
  pipeBlueBand: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  tagPlaque: THREE.MeshStandardMaterial;
  clipboard: THREE.MeshStandardMaterial;
  pressureGauge: THREE.MeshStandardMaterial;
  wallSign: THREE.MeshStandardMaterial;
}

export function createChemMaterialKit(): ChemMaterialKit {
  const steelTex = makeBrushedMetalTextures();
  const slateTex = makeDarkAnodizedTextures();
  const wallTile = makeLabTileTextures({
    baseRgb: [58, 72, 82],
    groutHex: '#182026',
    cols: 8,
    rows: 8,
    repeat: [3, 1.5],
    roughBase: 112,
    seed: 101,
  });
  const floorTile = makeLabTileTextures({
    baseRgb: [30, 38, 44],
    groutHex: '#0e1317',
    cols: 6,
    rows: 6,
    repeat: [5, 5],
    roughBase: 158,
    seed: 202,
  });

  // High-craft borosilicate glass with Fresnel edge rim (fast, crystal-clear view of interior liquid)
  const borosilicateGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd8f1f8,
    metalness: 0.0,
    roughness: 0.06,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  borosilicateGlass.onBeforeCompile = (shader) => {
    shader.uniforms['uGlassRim'] = { value: new THREE.Color(0xbce8f5) };
    shader.fragmentShader =
      'uniform vec3 uGlassRim;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float gFres = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
         totalEmissiveRadiance += uGlassRim * gFres * 0.65;`,
      );
  };
  borosilicateGlass.customProgramCacheKey = () => 'boro-glass-fresnel-v1';

  return {
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: steelTex.map,
      roughnessMap: steelTex.roughnessMap,
      metalness: 0.88,
      roughness: 0.36,
      envMapIntensity: 1.15,
    }),
    chromeTrim: new THREE.MeshStandardMaterial({
      color: 0xdbe3e8,
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 1.35,
    }),
    anodizedSlate: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: slateTex.map,
      roughnessMap: slateTex.roughnessMap,
      metalness: 0.42,
      roughness: 0.52,
      envMapIntensity: 0.85,
    }),
    enamelOffWhite: new THREE.MeshPhysicalMaterial({
      color: 0xd4d8d1,
      metalness: 0.0,
      roughness: 0.32,
      clearcoat: 0.68,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.95,
    }),
    brassValve: new THREE.MeshStandardMaterial({
      color: 0xc99c4a,
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 1.2,
    }),
    rubberMat: new THREE.MeshStandardMaterial({
      map: makeRubberMatTexture(),
      metalness: 0.0,
      roughness: 0.9,
      envMapIntensity: 0.35,
    }),
    darkRubber: new THREE.MeshStandardMaterial({
      color: 0x121518,
      metalness: 0.0,
      roughness: 0.92,
      envMapIntensity: 0.3,
    }),
    borosilicateGlass,
    labTileWall: new THREE.MeshStandardMaterial({
      map: wallTile.map,
      roughnessMap: wallTile.roughnessMap,
      metalness: 0.06,
      roughness: 0.55,
      envMapIntensity: 0.75,
    }),
    labTileFloor: new THREE.MeshStandardMaterial({
      map: floorTile.map,
      roughnessMap: floorTile.roughnessMap,
      metalness: 0.1,
      roughness: 0.65,
      envMapIntensity: 0.7,
    }),
    pipeLagging: new THREE.MeshStandardMaterial({
      color: 0x8a9196,
      metalness: 0.12,
      roughness: 0.86,
      envMapIntensity: 0.5,
    }),
    pipeBlueBand: new THREE.MeshStandardMaterial({
      color: 0x2d6fa8,
      metalness: 0.15,
      roughness: 0.5,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    }),
    tagPlaque: new THREE.MeshStandardMaterial({
      map: createTagPlaqueTexture(),
      metalness: 0.45,
      roughness: 0.38,
    }),
    clipboard: new THREE.MeshStandardMaterial({
      map: createClipboardTexture(),
      metalness: 0.0,
      roughness: 0.82,
    }),
    pressureGauge: new THREE.MeshStandardMaterial({
      map: createPressureGaugeTexture(),
      metalness: 0.0,
      roughness: 0.35,
    }),
    wallSign: new THREE.MeshStandardMaterial({
      map: createWallSignTexture(),
      metalness: 0.25,
      roughness: 0.45,
    }),
  };
}
