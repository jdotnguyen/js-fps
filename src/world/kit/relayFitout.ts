import * as THREE from 'three';
import { canvasTexture } from './relayPrint.ts';
import { WatchNotebook } from './watchNotebook.ts';
import { at, rounded } from './geom.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

/** Fixed hardware in the dry aisle. Origin is the middle of the bridge door. */
export const relayAisle: PieceDef = {
  id: 'relay_aisle', family: 'prop', footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const metal = (color: number, roughness = 0.46) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.53 });
    const steel = metal(0x49575c), black = metal(0x121b21), brass = metal(0xbb7927, 0.32);
    const paint = metal(0x956840), seal = metal(0x141619), nickel = metal(0x949184);
    const box = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
      b.add(new THREE.BoxGeometry(w, h, d), m, at(x, y, z));
    // The service hatch sits in the blind edge of the launch well. Dogs and gasket follow its rolled rim.
    const cx = 1.16;
    box(black, cx, 1.65, -11.68, 1.66, 3.3, 0.13);
    for (const [w, h, z, m] of [[1.48, 2.52, -11.59, steel], [1.36, 2.4, -11.54, seal], [1.29, 2.33, -11.49, paint]] as const)
      b.add(rounded(w, h, 0.11, 0.05, 3), m, at(cx, 1.24, z));
    for (const s of [-1, 1]) for (const y of [0.38, 1.08, 1.98]) {
      box(black, cx + s * 0.63, y, -11.405, 0.19, 0.105, 0.12);
      b.add(new THREE.CylinderGeometry(0.046, 0.046, 0.16, 10), nickel, at(cx + s * 0.69, y, -11.35));
      b.add(rounded(0.22, 0.045, 0.044, 0.015), brass, at(cx + s * 0.51, y, -11.3, 0, 0, s * 0.22));
    }
    b.add(new THREE.CircleGeometry(0.186, 28), black, at(cx, 1.72, -11.429));
    for (const radius of [0.19, 0.235]) b.add(new THREE.TorusGeometry(radius, 0.025, 8, 28), nickel, at(cx, 1.72, -11.414));
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.04, 6), black, at(cx + Math.cos(a) * 0.23, 1.72 + Math.sin(a) * 0.23, -11.395, Math.PI / 2));
    }
    // The only passage is back to the bridge. No handle or usable switch on the service side.
    const sign = canvasTexture(640, 160, ctx => {
      ctx.fillStyle = '#17282b';
      ctx.fillRect(0, 0, 640, 160);
      ctx.fillStyle = '#ffcc73';
      ctx.fillRect(6, 93, 628, 61);
      ctx.textAlign = 'center';
      ctx.font = 'bold 59px "Arial Narrow", Arial, sans-serif';
      ctx.fillStyle = '#f1ead7';
      ctx.fillText('BUOY SERVICE', 320, 68, 590);
      ctx.fillStyle = '#201d16';
      ctx.font = 'bold 41px Consolas, monospace';
      ctx.fillText('PRESSURE SEALED', 320, 136);
    });
    box(steel, cx, 2.16, -11.435, 1.09, 0.302, 0.052);
    b.add(new THREE.PlaneGeometry(1.04, 0.26), new THREE.MeshStandardMaterial({
      map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.32,
    }), at(cx, 2.16, -11.403));
    for (const x of [-0.5, 0.5]) for (const y of [-0.11, 0.11]) {
      b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 6), nickel, at(cx + x, 2.16 + y, -11.4, Math.PI / 2));
    }
    const dial = canvasTexture(256, 256, ctx => {
      ctx.fillStyle = '#e5dbbc';
      ctx.fillRect(0, 0, 256, 256);
      ctx.translate(128, 128);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#212524';
      ctx.font = 'bold 26px Consolas, monospace';
      ctx.fillText('ΔP', 0, -38);
      ctx.fillText('BAR', 0, 65);
      for (let i = 0; i <= 40; i++) {
        ctx.save();
        ctx.rotate((i / 40 - 0.5) * 4.55);
        ctx.fillStyle = i > 30 ? '#a22f1d' : '#212524';
        ctx.fillRect(-2, -108, 4, i % 5 ? 11 : 24);
        ctx.restore();
      }
    });
    box(black, cx, 1.115, -11.428, 0.83, 0.32, 0.065);
    b.add(new THREE.CylinderGeometry(0.145, 0.148, 0.075, 32), steel, at(cx - 0.237, 1.115, -11.366, Math.PI / 2));
    b.add(new THREE.CircleGeometry(0.127, 32), new THREE.MeshBasicMaterial({ map: dial, color: 0xb5a278 }), at(cx - 0.237, 1.115, -11.323));
    box(black, cx - 0.237, 1.115, -11.31, 0.025, 0.025, 0.018);
    b.add(new THREE.BoxGeometry(0.112, 0.007, 0.005), black, at(cx - 0.194, 1.12, -11.316, 0, 0, 0.12));
    const locked = canvasTexture(320, 104, ctx => {
      ctx.fillStyle = '#360f08';
      ctx.fillRect(0, 0, 320, 104);
      ctx.fillStyle = '#ff8c4e';
      ctx.fillRect(24, 45, 43, 32);
      ctx.strokeStyle = '#ff8c4e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(45, 43, 14, Math.PI, 2 * Math.PI);
      ctx.stroke();
      ctx.font = 'bold 53px Consolas, monospace';
      ctx.fillText('LOCKED', 88, 70);
    });
    box(steel, cx + 0.142, 1.115, -11.373, 0.46, 0.167, 0.06);
    b.add(new THREE.PlaneGeometry(0.42, 0.136), new THREE.MeshBasicMaterial({ map: locked, toneMapped: false }), at(cx + 0.142, 1.115, -11.337));
    const glow = new THREE.MeshStandardMaterial({ color: 0xffcc89, emissive: 0xffaa49, emissiveIntensity: 2.1 });
    box(black, cx, 2.85, -11.46, 0.54, 0.09, 0.42);
    b.add(new THREE.CylinderGeometry(0.105, 0.08, 0.27, 12), glow, at(cx, 2.69, -11.43));
    for (const y of [2.55, 2.64, 2.73]) b.add(new THREE.TorusGeometry(0.113, 0.009, 6, 16), black, at(cx, y, -11.43, Math.PI / 2));
    b.light([cx, 2.67, -11.18], 'wall', 0, undefined, { aim: [-0.16, -1, 0.09], cone: 65, embedded: true, emissive: glow });
    b.solid(0.33, 0, -11.72, 1.98, 3.3, -11.27, 'metal');
    // Fold-down document ledges leave the narrow walk open to the launch well.
    for (const side of [-1, 1]) {
      const x = side < 0 ? -1.15 : 1.44;
      const z = -9.54;
      b.add(rounded(0.65, 0.066, 1.16, 0.022), steel, at(x, 0.905, z));
      box(brass, x - side * 0.314, 0.89, z, 0.035, 0.05, 1.11);
      box(black, x + side * 0.297, 0.96, z, 0.043, 0.112, 1.12);
      for (const dz of [-0.46, 0.46]) {
        box(black, x + side * 0.24, 0.47, z + dz, 0.066, 0.89, 0.066);
        b.add(new THREE.BoxGeometry(0.05, 0.59, 0.052), steel, at(x + side * 0.034, 0.669, z + dz, 0, 0, side * 0.78));
      }
      b.solid(x - 0.325, 0, z - 0.58, x + 0.325, 0.94, z + 0.58, 'metal');
    }
    // The yellow launch-well rail runs behind the log shelf.
    for (let i = 0; i < 4; i++) {
      const z = -11.55 + 1.08 * i;
      b.add(new THREE.CylinderGeometry(0.031, 0.036, 1, 10), steel, at(-1.55, 0.5, z));
      box(black, -1.55, 0.05, z, 0.16, 0.1, 0.16);
    }
    for (const y of [0.23, 0.61, 1]) b.add(new THREE.CylinderGeometry(0.031, 0.031, 3.31, 12), brass, at(-1.55, y, -9.93, Math.PI / 2));
    b.solid(-1.62, 0, -11.6, -1.48, 1.03, -8.25, 'metal');
    for (const x of [-1.55, 1.69]) {
      box(steel, x, 0.005, -6.18, 0.19, 0.01, 10.35);
      for (let i = 0; i < 85; i++) box(seal, x, 0.012, -11.25 + i * 0.12, 0.144, 0.005, 0.058);
      for (let i = 0; i < 3; i++) {
        const px = x + (i - 1) * 0.19, y = 2.86 + 0.09 * i;
        b.add(new THREE.CylinderGeometry(0.076, 0.076, 11.45, 12), i === 1 ? brass : steel, at(px, y, -6.02, Math.PI / 2));
        for (const z of [-1.2, -4, -6.8, -9.6, -11.54])
          b.add(new THREE.CylinderGeometry(0.096, 0.096, 0.08, 12), black, at(px, y, z, Math.PI / 2));
      }
    }
    for (const z of [-1.2, -4, -6.8, -9.6, -11.54]) {
      box(steel, 0, 3.38, z, 3.95, 0.11, 0.12);
      for (const x of [-1.55, 1.69]) box(black, x, 2.76, z, 0.61, 0.045, 0.11);
    }
    return b.build();
  },
};

/** Sits on the existing security_monitor worktop. Its operator faces +z. */
export const relayWatch: PieceDef = {
  id: 'relay_watch', family: 'prop', footprint: [0, 0],
  generate(params) {
    const b = new PieceBuilder();
    const trim = new THREE.MeshStandardMaterial({ color: 0x586671, metalness: 0.58, roughness: 0.48 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x151c20, roughness: 0.8 });
    const ochre = new THREE.MeshStandardMaterial({ color: 0xd69544 });
    // The main monitor still owns the live feed. The four auxiliaries show
    // signal levels on the coax pairs feeding the upper bank.
    const panel = canvasTexture(768, 512, ctx => {
      ctx.fillStyle = '#04131a';
      ctx.fillRect(0, 0, 768, 512);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate((i % 2) * 384, Math.floor(i / 2) * 256);
        const ink = i === 3 ? '#fdaf62' : '#9ddedb';
        ctx.fillStyle = '#162f39';
        ctx.fillRect(0, 0, 384, 54);
        ctx.fillStyle = ink;
        ctx.font = 'bold 26px Consolas, monospace';
        ctx.fillText(['R16   /  PLATFORM', 'R15A  /  DEPARTURE', 'R16   /  CONCOURSE', 'VAULT /  HYDRO'][i]!, 21, 37);
        ctx.fillStyle = '#234350';
        for (let j = 0; j < 11; j++) ctx.fillRect(20 + j * 34, 68, 2, 113);
        for (let j = 0; j < 5; j++) ctx.fillRect(20, 68 + j * 28, 342, 2);
        ctx.beginPath();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        for (let x = 0; x < 340; x++) {
          const y = i === 3 ? 0 : (Math.sin(0.1 * x + i * 2) + 0.45 * Math.sin(x * 1.4)) * (19 + 9 * Math.sin(x * 0.12 + i));
          ctx.lineTo(20 + x, 126 + y);
        }
        ctx.stroke();
        ctx.font = 'bold 22px Consolas, monospace';
        ctx.fillStyle = ink;
        ctx.fillText(i === 3 ? 'PAIR 04     NO CARRIER' : 'PAIR 0' + (i + 1) + '     LINE LEVEL', 20, 224);
        ctx.restore();
      }
    });
    // Hood and ventilation slots around the original central tube, clear of the active screen.
    for (const y of [1.022, 1.778]) {
      b.add(rounded(0.714, 0.226, 0.16, 0.01), rubber, at(0, y, 0.192));
      for (let i = 0; i < 5; i++) b.add(new THREE.BoxGeometry(0.53, 0.009, 0.025), trim, at(0, y - 0.06 + i * 0.03, 0.1));
    }
    const aux = new THREE.MeshBasicMaterial({ map: panel, toneMapped: false });
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? -0.62 : 0.62;
      const y = i < 2 ? 1.66 : 1.16;
      const face = new THREE.PlaneGeometry(0.444, 0.304);
      const uv = face.attributes.uv!;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (uv.getX(j) + i % 2) / 2, (uv.getY(j) + (i < 2 ? 1 : 0)) / 2);
      b.add(rounded(0.512, 0.378, 0.15, 0.017), rubber, at(x, y, 0.108));
      b.add(face, aux, at(x, y, 0.028, 0, Math.PI));
    }
    for (const side of [-1, 1]) {
      b.add(rounded(0.55, 1.01, 0.18, 0.018), trim, at(side * 0.62, 1.4, 0.178));
      for (const y of [0.948, 1.41, 1.858]) {
        b.add(new THREE.BoxGeometry(0.432, 0.013, 0.022), rubber, at(side * 0.62, y, 0.083));
      }
    }
    // The log board bridges the end of the keyboard, with a lip supporting both wrists.
    const ledger = canvasTexture(384, 512, ctx => {
      ctx.fillStyle = '#e0d5b5';
      ctx.fillRect(0, 0, 384, 512);
      ctx.fillStyle = '#1b393e';
      ctx.font = 'bold 35px Consolas, monospace';
      ctx.fillText('CAMERA WATCH', 30, 52);
      ctx.font = 'bold 19px Consolas, monospace';
      ctx.fillText('DECK 9    SHIFT B     R16', 30, 84);
      ctx.fillStyle = '#627879';
      for (let i = 0; i < 13; i++) ctx.fillRect(26, 101 + i * 31, 332, 2);
      for (const x of [26, 110, 303, 356]) ctx.fillRect(x, 101, 2, 372);
      ctx.font = 'italic 20px cursive';
      ctx.fillStyle = '#204675';
      ['15:10    Cam 06', '15:26    Platform', '15:39    No reply'].forEach((s, i) => ctx.fillText(s, 38, 125 + i * 31));
    });
    b.add(rounded(0.3, 0.03, 0.328, 0.006), trim, at(-0.77, 0.84, -0.236));
    b.add(rounded(0.478, 0.02, 0.46, 0.007), rubber, at(-0.7, 0.865, -0.274));
    b.add(new THREE.PlaneGeometry(0.256, 0.351), new THREE.MeshStandardMaterial({ map: ledger, emissiveMap: ledger, emissive: 0x262522 }), at(-0.68, 0.876, -0.258, -Math.PI / 2, Math.PI));
    const notebook = b.dynamic(new WatchNotebook());
    notebook.position.set(-0.68, 0.876, -0.326);
    notebook.rotation.y = Math.PI;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      b.add(new THREE.BoxGeometry(0.046, 0.012, 0.043), i === 7 && !j ? ochre : trim, at(-0.435 + 0.055 * i, 0.861, -0.26 + j * 0.057));
    }
    // A selector and patch leads sit behind the existing row of status lights.
    b.add(rounded(0.58, 0.099, 0.211, 0.016), rubber, at(0.42, 0.875, -0.05));
    for (let i = 0; i < 6; i++) {
      const x = 0.195 + i * 0.089;
      b.add(new THREE.CylinderGeometry(0.031, 0.033, 0.027, 16), trim, at(x, 0.936, -0.08));
      b.add(new THREE.BoxGeometry(0.007, 0.005, 0.027), ochre, at(x, 0.951, -0.07));
    }
    for (const [i, mat] of [ochre, rubber].entries()) {
      const x = 0.62 - i * 0.09;
      const lead = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, 0.92, 0), new THREE.Vector3(x + 0.03, 1, 0.045),
        new THREE.Vector3(x + 0.18, 0.96, 0.09), new THREE.Vector3(0.84 - i * 0.05, 0.94, 0.25),
      ]);
      b.add(new THREE.TubeGeometry(lead, 18, 0.008, 7), mat);
    }
    const tally = b.dynamic(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.009), new THREE.MeshBasicMaterial({ color: 0xb45c23 })));
    tally.name = 'relay:watch';
    tally.position.set(0.42, 0.88, -0.161);
    const standby = () => tally.material.color.setHex(0xb45c23);
    b.on('camera:feed', payload => {
      const e = payload as { id: string; state: string };
      if (e.id === params['id']) tally.material.color.setHex(e.state === 'live' ? 0x61ffd4 : 0xb45c23);
    });
    b.on('level:reset', standby);
    b.on('relay:clear', standby);
    return b.build();
  },
};
