import * as THREE from 'three';
import { motorMarks, motorState, type MotorState } from '../../game/upperMotor.ts';
import { at, rounded } from './geom.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';

const step = 2 * Math.PI / motorMarks;
const brass = std(0xb58647, 0.29, 0.67);
const quarter = Math.PI / 2;

/** The gauge and the actual shaft follow the same signed steps. A second
 * input in mid-turn changes the destination without dropping a tooth. */
export function indexWheel(b: PieceBuilder, wheel: THREE.Object3D, shaft = false) {
  let goal = 0;
  let speed = 0;
  let running = false;
  const set = (state: MotorState) => {
    running = shaft && state.running;
    if (state.travel) goal -= state.travel * step;
    else {
      speed = 0;
      wheel.rotation.z = goal = -state.mark * step;
    }
  };
  set(motorState({}));
  b.on('level:reset', () => set(motorState({})));
  b.on('upper:drive', e => set(e as MotorState));
  b.tick((_t, dt) => {
    if (running) {
      speed = Math.min(speed + dt * 1.47, 1.8);
      wheel.rotation.z -= speed * dt;
    } else {
      const remaining = goal - wheel.rotation.z;
      wheel.rotation.z += THREE.MathUtils.clamp(remaining, -dt * 7, dt * 7);
    }
  });
}

function instrument(state: 'align' | 'ready' | 'running') {
  const map = canvasTexture(1200, 560, c => {
    const amber = '#ffc363';
    const mint = '#85ffd1';
    const ink = '#e6eee3';
    const dark = '#0a191e';
    const accent = state === 'align' ? amber : mint;
    c.fillStyle = dark;
    c.fillRect(0, 0, 1200, 560);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const text = (value: string, x: number, y: number, size: number, color = ink) => {
      c.fillStyle = color;
      c.font = `bold ${size}px Arial`;
      c.fillText(value, x, y, 300);
    };
    c.fillStyle = '#264046';
    c.fillRect(24, 24, 294, 93);
    c.fillRect(882, 24, 294, 93);
    text('LIFT 01', 171, 73, 63);
    text('DRIVE', 1029, 73, 63);
    if (state === 'align') {
      text('ALIGN', 171, 219, 75, amber);
      text('AT TOP', 1029, 219, 75, amber);
    } else {
      text('SHAFT', 171, 219, 69, mint);
      text('ALIGNED', 1029, 219, 65, mint);
    }
    c.fillStyle = accent;
    c.fillRect(24, 371, 294, 148);
    c.fillRect(882, 371, 294, 148);
    text('◀  3', 171, 449, 103, dark);
    text('2  ▶', 1029, 449, 103, dark);
    c.save();
    c.translate(600, 280);
    c.strokeStyle = '#506467';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 244, 0, Math.PI * 2);
    c.stroke();
    for (let i = 0; i < motorMarks; i++) {
      c.fillStyle = i === 0 ? mint : ink;
      c.fillRect(-7, -227, 14, i % 3 === 0 ? 45 : 27);
      c.rotate(step);
    }
    c.fillStyle = mint;
    c.beginPath();
    c.moveTo(-34, -256);
    c.lineTo(34, -256);
    c.lineTo(0, -193);
    c.fill();
    c.restore();
    if (state !== 'align') text(state === 'running' ? 'RUNNING' : 'START', 600, 367, 55, mint);
  });
  return new THREE.MeshBasicMaterial({ map, color: 0xe5eae9 });
}

export const motorConsole: PieceDef = {
  id: 'ud_motor_console', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    for (const s of [-1, 1]) {
      b.add(rounded(0.41, 0.098, 0.56, 0.03, 1), m.steelDark, at(s * 0.52, 0.049, 0));
      b.add(rounded(0.26, 0.99, 0.31, 0.022, 1), m.paintTeal, at(s * 0.52, 0.529, 0));
      for (const dx of [0.13, 0.245]) {
        b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.94, 10), m.cable, at(s * dx, 0.47, 0));
        for (const y of [0.15, 0.82]) b.add(new THREE.CylinderGeometry(0.065, 0.065, 0.092, 6), brass, at(s * dx, y, 0));
      }
    }
    b.add(rounded(1.65, 1.31, 0.38, 0.064, 2), m.steelDark, at(0, 1.561, 0));
    b.add(rounded(1.596, 1.26, 0.061, 0.021), m.paintBone, at(0, 1.561, 0.193));
    b.add(rounded(1.5, 0.729, 0.059, 0.019), brass, at(0, 1.781, 0.229));
    b.solidC(0, 1.118, 0, 1.65, 2.236, 0.53);
    const root = b.dynamic(new THREE.Group());
    const faces = [instrument('align'), instrument('ready'), instrument('running')];
    const screens = faces.map((material, i) => {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.438, 0.671), material);
      face.position.set(0, 1.781, 0.261);
      face.userData.noShadow = true;
      face.visible = i === 0;
      root.add(face);
      return face;
    });
    const pointer = new THREE.Group();
    root.add(pointer);
    pointer.position.set(0, 1.781, 0.276);
    const needle = glow(0xffad47, 0.95);
    const arm = new THREE.Mesh(rounded(0.022, 0.181, 0.013, 0.005, 1), needle);
    arm.position.y = 0.11;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.062, 4), needle);
    tip.position.y = 0.199;
    pointer.add(arm, tip);
    indexWheel(b, pointer);
    b.add(new THREE.CylinderGeometry(0.049, 0.049, 0.041, 16), brass, at(0, 1.781, 0.296, quarter));
    b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.028, 6), m.steelBrushed, at(0, 1.781, 0.317, quarter));
    const labels = canvasTexture(1024, 106, c => {
      c.fillStyle = '#10232a';
      c.fillRect(0, 0, 1024, 106);
      c.fillStyle = '#ffeac1';
      c.textAlign = 'center';
      c.font = 'bold 64px Arial';
      for (const [i, text] of ['LEFT', 'START', 'RIGHT'].entries()) c.fillText(text, 512 + (i - 1) * 353, 75);
    });
    b.add(new THREE.PlaneGeometry(1.45, 0.149), new THREE.MeshBasicMaterial({ map: labels }), at(0, 1.037, 0.227));
    for (const x of [-0.76, 0.76]) {
      for (const y of [1.039, 1.418, 2.144]) {
        b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.02, 6), m.steelBrushed, at(x, y, 0.226, quarter));
      }
    }
    const keys = (['left', 'start', 'right'] as const).map((key, i) => {
      const x = (i - 1) * 0.5;
      b.add(new THREE.CylinderGeometry(0.144, 0.148, 0.051, 24), brass, at(x, 1.266, 0.245, quarter));
      b.add(new THREE.CylinderGeometry(0.117, 0.117, 0.044, 24), m.steelDark, at(x, 1.266, 0.274, quarter));
      const lamp = glow(0xffac43, 0.92);
      const button = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.073, 24), lamp);
      button.name = key === 'start' ? 'ud_motor_button' : 'ud_jog_' + key;
      button.userData.noShadow = true;
      button.position.set(x, 1.266, 0.319);
      button.rotation.x = quarter;
      root.add(button);
      return { button, key, lamp, enabled: false };
    });
    const update = (s: MotorState) => {
      const selected = s.running ? 2 : s.mark ? 0 : 1;
      screens.forEach((face, i) => { face.visible = selected === i; });
      needle.color.setHex(s.mark ? 0xffad47 : 0x7effca);
      needle.emissive.copy(needle.color);
      for (const control of keys) {
        const { key, lamp, button } = control;
        const enabled = !s.running && (key === 'start' ? !s.mark : !!s.mark);
        control.enabled = enabled;
        const lit = key === 'start' || key === s.guide;
        lamp.color.setHex(!enabled ? 0x243a40 : lit ? 0x67ffc1 : 0xff9a43);
        lamp.emissive.copy(lamp.color);
        lamp.emissiveIntensity = !enabled ? 0.15 : lit ? 1.02 : 0.46;
        const pressed = s.travel < 0 ? 'left' : s.travel > 0 ? 'right' : null;
        button.position.z = !enabled || key === pressed ? 0.271 : 0.319;
      }
    };
    update(motorState({}));
    b.on('level:reset', () => update(motorState({})));
    b.on('upper:drive', state => update(state as MotorState));
    b.tick((_t, dt) => {
      for (const { button, enabled } of keys) {
        if (enabled) button.position.z = Math.min(0.319, button.position.z + dt * 0.32);
      }
    });
    return b.build();
  },
};
