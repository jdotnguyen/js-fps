import * as THREE from 'three';
import { buildTagDeskProps } from '../../../world/setpieces/tagDeskProps.ts';
import { buildLiftBag } from '../../../world/stairwellLiftCar.ts';
import { makeTagCaseObject } from '../../../world/kit/tagCase.ts';
import { PieceBuilder } from '../../../world/kit/types.ts';
import { clipboard, clipboardBacking } from '../../../world/kit/stationery.ts';
import { callPad } from '../../../world/kit/officeSupplies.ts';
import { MergeBuilder, rounded } from '../../../world/kit/geom.ts';
import { makeHeldMug } from '../../../actors/heldProps.ts';
import { solveTwoBone } from '../../../actors/ik.ts';
import type { Morning } from '../../../game/minaMorning.ts';
import type { SessionServices } from '../../episodeSession.ts';
import { receptionActing } from './morningReception.ts';
import { drawerScene } from './morningDrawer.ts';
import { readingScene } from './morningReading.ts';
import { documentScene } from './morningDocuments.ts';
import { appointmentSheet, manifestSheet } from './morningForms.ts';
import { callbackPad, ferryPhoto, pastryGeometry, printPass } from './morningDetails.ts';
import { serveCoffee } from './morningCoffee.ts';
import { consoleBase, receptionHandset } from './morningPhone.ts';
import { adminSheet, callSheet, diaryCover, diaryLining, diaryNotes, diaryPage, labBadge, photoNote, reviewSheet, routingSlip } from './morningPrint.ts';

export function createProps(s: SessionServices, m: Morning) {
  const roots: THREE.Object3D[] = [];
  function group(room: string, x: number, y: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x,y,z);
    s.level.roomGroup(room)!.add(g);
    roots.push(g);
    return g;
  }
  const reception = group('R14a',36.5,.775,10.87);
  const office = group('R14c',52.28,.775,4.55);
  const props = buildTagDeskProps(reception,office);
  const board = group('R14d',44.74,.752,-1.58);
  const sheets = group('E03_front_office',4.812,32.79,-75.47);
  const signed = group('E04_waiting_room',-9.88,32.45,-74.72);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const geometry: THREE.BufferGeometry[] = [];
  const finishes: THREE.MeshStandardMaterial[] = [];
  function detail(parent: THREE.Object3D, shape: THREE.BufferGeometry, finish: THREE.MeshStandardMaterial) {
    geometry.push(shape);
    finishes.push(finish);
    const mesh = new THREE.Mesh(shape, finish);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function print(parent: THREE.Object3D, map: THREE.Texture, width: number, height: number) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return detail(parent, new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: .75 }));
  }
  function block(parent: THREE.Object3D,color: number,w: number,h: number,d: number,x: number,y: number,z: number) {
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({ color }));
    const geo = rounded(w,h,d,Math.min(.008,h/3,w/3,d/3),2);
    geometry.push(geo);
    const item = new THREE.Mesh(geo,materials.get(color));
    item.position.set(x,y,z);
    parent.add(item);
    return item;
  }
  function piece(root: THREE.Group, build: (b: PieceBuilder) => void, x = 0, z = 0, batch = false) {
    const b = new PieceBuilder();
    build(b);
    let obj = b.build().object;
    if (batch) {
      const merged = new MergeBuilder();
      obj.updateMatrixWorld(true);
      obj.traverse(m => {
        if (m instanceof THREE.Mesh) merged.add(m.geometry,m.material,m.matrixWorld);
      });
      obj = merged.build('reception');
    }
    obj.position.set(x,0,z);
    root.add(obj);
    obj.traverse(o => { if (o instanceof THREE.Mesh) geometry.push(o.geometry); });
    return obj;
  }
  piece(signed,b => clipboard(b,'ep03_waiting_signin'));
  // Put the origin on the paper so the clip, stock and backing rotate
  // together about the same contact plane used by the hands.
  const brushed = new Map<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();
  function writingBoard(parent: THREE.Group, yaw: number) {
    const root = new THREE.Group();
    parent.add(root);
    root.rotation.set(-Math.PI/2,yaw,0,'YXZ');
    root.position.y = .012;
    const base = piece(root,clipboardBacking);
    base.rotation.x = Math.PI/2;
    base.position.z = -.012;
    base.traverse(part => {
      if (!(part instanceof THREE.Mesh) || !(part.material instanceof THREE.MeshStandardMaterial) ||
          part.material.metalness < .5) return;
      const source = part.material;
      if (!brushed.has(source)) {
        const finish = source.clone();
        finish.roughness = .68;
        finish.metalness = .32;
        brushed.set(source,finish);
        finishes.push(finish);
      }
      part.material = brushed.get(source)!;
    });
    return root;
  }
  // Cap the contribution of the overhead lights and retain contrast
  // when the player checks the register in the dark hall.
  function form(parent: THREE.Group, map: THREE.Texture) {
    const sheet = print(parent,map,.203,.281);
    sheet.position.y = -.006;
    sheet.material.color.set(0x888581);
    sheet.material.roughness = 1;
    sheet.material.emissive.set(0x9d9a96);
    sheet.material.emissiveMap = map;
    return sheet;
  }
  const manifest = writingBoard(board,-.11);
  form(manifest,manifestSheet(true));
  const original = form(manifest,manifestSheet(false));
  original.position.z = .0008;
  const list = writingBoard(sheets,-Math.PI/2);
  const register = appointmentSheet(m);
  form(list,register.map);
  const mask = block(list,0xf8efd9,.19,.023,.0003,0,0,.00045);
  mask.material.color.multiply(new THREE.Color(0x888581));
  mask.material.emissive.set(0x9d9a96).multiply(new THREE.Color(0xf8efd9));
  const pencil = new THREE.Group();
  list.add(pencil);
  function section(start: number, end: number, r1: number, r2: number, color: number) {
    const segment = detail(pencil,new THREE.CylinderGeometry(r2,r1,end-start,8),new THREE.MeshStandardMaterial({ color }));
    segment.position.y = (start+end)/2;
  }
  section(0,.004,0,.0013,0x272422);
  section(.004,.018,.0013,.0046,0xe9be87);
  section(.018,.145,.0046,.0046,0xe79c26);
  section(.145,.157,.0049,.0049,0xabab9a);
  section(.157,.166,.0045,.0045,0xab5444);
  const phone = piece(reception,receptionHandset,.06,.72,true);
  const cradle = piece(reception,consoleBase,.06,.72,true);
  cradle.rotation.y = Math.PI / 2;
  phone.rotation.y = Math.PI / 2;
  const lamp = detail(cradle,new THREE.CylinderGeometry(.004,.005,.002,16),
    new THREE.MeshStandardMaterial({ color: 0xa6411f, emissive: 0xff6024, roughness: .23 }));
  lamp.position.set(.011,.073,-.08);
  // Local XY is the reading surface, +Z faces Mina. The pad, paper,
  // binding and pencil travel as one with the little retaining loop.
  const callbacks = new THREE.Group();
  reception.add(callbacks);
  callbacks.position.set(.12,.0156,-.56);
  callbacks.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ');
  const pad = piece(callbacks,b => callPad(b,false),0,0,true);
  pad.rotation.set(-Math.PI/2,Math.PI,0,'YXZ');
  pad.quaternion.invert();
  pad.position.z = -.0156;
  print(callbacks,callSheet(),.217,callbackPad.paperHeight);
  block(callbacks,0x754428,.016,.02,.014,.055,-.096,.006).rotation.z = -.2;
  const top = print(props.forms,adminSheet(),.235,.31);
  top.rotation.set(-Math.PI / 2,Math.PI / 2,0,'YXZ');
  top.position.y = .0054;
  const pass = print(props.badge,labBadge(),.078,.111);
  pass.position.set(0,-.053,.0042);
  pass.material.roughness = .32;
  block(props.badge,0x846636,.019,.005,.003,0,0,.005);

  const drawer = new THREE.Group();
  drawer.position.set(.245,-.18,-.52);
  reception.add(drawer);
  block(drawer,0x38281c,.32,.013,.42,0,-.061,0);
  for (const side of [-1,1]) {
    block(drawer,0x594437,.016,.135,.42,.152*side,0,0);
    block(drawer,0x634936,.29,.103,.012,0,-.01,.204*side);
    block(drawer,0x947045,.031,.022,.018,.173,0,.076*side);
  }
  block(drawer,0xc1a06b,.017,.019,.18,.192,0,0);
  const file = block(drawer,0xaf7740,.262,.017,.228,0,-.045,0);
  file.rotation.y = -.06;
  block(file,0xc7924e,.012,.004,.072,-.134,.005,.065);
  block(file,0xe1cfaa,.25,.002,.197,0,.009,0);
  const slip = print(drawer,routingSlip(),.194,.25);
  const figures = print(drawer,reviewSheet(),.194,.25);
  const frame = block(reception,0x553327,.026,.222,.184,-.14,.111,-.88);
  frame.rotation.set(0,-.42,.25,'YXZ');
  block(frame,0xb48c53,.006,.206,.168,.014,0,0);
  block(frame,0x493329,.002,.198,.16,.018,0,0);
  block(frame,0x53382a,.012,.136,.045,-.052,-.032,0).rotation.z = -.85;
  const photo = block(reception,0xefe5cd,.16,.198,.0012,0,0,0);
  photo.position.set(.020,0,0).applyQuaternion(frame.quaternion).add(frame.position);
  photo.quaternion.copy(frame.quaternion);
  photo.rotateY(Math.PI/2);
  const snapshot = print(photo,new THREE.TextureLoader().load(ferryPhoto),.144,.18);
  snapshot.position.set(0,.002,.0008);
  snapshot.material.roughness = .39;
  const note = print(photo,photoNote(),.159,.197);
  note.position.z = -.0008;
  note.rotation.x = Math.PI;

  const diary = new THREE.Group();
  reception.add(diary);
  diary.position.set(-.22,.024,.07);
  diary.rotation.set(-Math.PI/2,Math.PI/2,0,'YXZ');
  block(diary,0x663627,.18,.26,.006,0,0,-.019);
  block(diary,0xdcc39b,.168,.25,.016,0,0,-.008);
  block(diary,0x48261e,.014,.26,.044,-.085,0,0);
  block(diary,0x8f271e,.012,.05,.002,.037,-.127,-.005);
  const afternoon = print(diary,diaryPage(true),.167,.249);
  afternoon.position.z = .0003;
  const cover = new THREE.Group(), leaf = new THREE.Group();
  diary.add(cover,leaf);
  cover.position.set(-.085,0,.002);
  leaf.position.set(-.085,0,.001);
  block(cover,0x663627,.18,.26,.006,.085,0,.017);
  block(cover,0xe2ccaa,.168,.25,.014,.085,0,.007);
  const lining = print(cover,diaryLining(),.153,.233);
  lining.rotation.y = Math.PI;
  lining.position.set(.085,0,-.0006);
  block(cover,0x55281f,.15,.074,.002,.085,-.077,-.0014);
  const leather = print(cover,diaryCover(),.175,.255);
  leather.position.set(.085,0,.0203);
  leather.material.roughness = .49;
  block(cover,0x351915,.009,.26,.003,.147,0,.021);
  const morning = print(leaf,diaryPage(false),.167,.249);
  morning.position.x = .085;
  const notes = print(leaf,diaryNotes(),.167,.249);
  notes.rotation.y = Math.PI;
  notes.position.set(.085,0,-.0002);
  const envelope = block(reception,0xe2c897,.188,.135,.007,.18,.006,.13);
  const label = print(envelope, printPass(true), .186, .133);
  label.position.z = .004;
  envelope.rotation.set(-Math.PI/2,Math.PI/2-.12,0,'YXZ');
  const card = block(office,0xfbf1d3,.129,.086,.004,-.24,.009,-.47);
  const face = print(card, printPass(false), .127, .084);
  face.position.z = .0023;
  card.rotation.set(-Math.PI/2,-Math.PI/2+.17,0,'YXZ');
  const documents = documentScene(s,{ envelope, card, manifest, original, list, pencil, mask, register, signed });
  const review = readingScene(s,drawerScene(s,drawer,slip,figures),{ photo, callbacks, diary },cover,leaf,documents);
  const napkin = block(reception,0xeee1ce,.18,.003,.18,-.17,.004,.41);
  napkin.rotation.y = .29;
  detail(napkin, pastryGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68 }));
  const mug = makeHeldMug();
  reception.add(mug);
  const coffee = serveCoffee(props.mug,mug);
  const counter = receptionActing(s,m,reception,{
    cup: props.mug, own: mug, pour: coffee.pour, badge: props.badge, forms: props.forms,
    receiver: phone, lamp: lamp.material,
  });
  const bag = buildLiftBag();
  const cabinBag = s.level.roomGroup('MCAR')!.getObjectByName('lift01_holdall')!;
  const luggage = makeTagCaseObject();
  for (const root of [bag,luggage]) root.traverse(o => {
    if (o instanceof THREE.Mesh) geometry.push(o.geometry);
  });
  const shade = group('E01_signals_hall',-1.2,32,-72);
  const blur = document.createElement('canvas');
  blur.width = blur.height = 96;
  const ctx = blur.getContext('2d')!;
  const gradient = ctx.createRadialGradient(48,48,7,48,48,48);
  gradient.addColorStop(0,'rgba(5,10,15,.97)');
  gradient.addColorStop(.54,'rgba(6,11,16,.85)');
  gradient.addColorStop(1,'rgba(4,9,12,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,96,96);
  const silhouette = new THREE.Mesh(new THREE.PlaneGeometry(1.32,2.64),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blur), transparent: true, depthWrite: false }));
  silhouette.position.y = .97;
  silhouette.rotation.y = -Math.PI / 2;
  shade.add(silhouette);
  shade.visible = false;
  const curtain = document.createElement('div');
  curtain.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:#020405;opacity:0;z-index:41;transition:opacity .28s';
  const floor = document.createElement('div');
  floor.style.cssText = 'position:absolute;top:17%;left:50%;transform:translateX(-50%);color:#ffce83;background:#112124ee;padding:.55em 1.5em;font:600 19px monospace;letter-spacing:.12em;pointer-events:none';
  floor.hidden = true;
  s.ui.append(curtain,floor);
  let shadow = 0;
  let dip = 0;
  const wrist = new THREE.Vector3(), elbow = new THREE.Vector3(), head = new THREE.Vector3();
  const state = {
    counter, review, covered: false, collected: false,
    carryCase: false, bagDown: false, signed: false,
    takeList() { sheets.visible = false; },
    dim(on: boolean) { curtain.style.opacity = on ? '1' : '0'; },
    dip() { dip = .8; curtain.style.opacity = '.42'; },
    shadow() { shadow = 1.3; },
    floor(n: number) {
      floor.hidden = false;
      floor.textContent = 'LIFT 01    ↑    DECK 0' + n;
    },
    reset() {
      counter.reset();
      review.reset();
      state.covered = state.collected = false;
      state.carryCase = state.bagDown = state.signed = false;
      sheets.visible = !m.has('register');
      shadow = dip = 0;
      state.dim(false);
      floor.hidden = true;
    },
    // Apply contacts after the animation pass so the receiver, wrist and mug
    // follow the current skeleton even when a line turns the speaker's head.
    pose(line: string) {
      const hale = s.npcBody('hale');
      if (hale && !m.has('visitor')) {
        const { upperArm_L, foreArm_L, hand_L } = hale.bones;
        hale.bones.head.getWorldPosition(head);
        wrist.set(-.1,-.075,.075).applyQuaternion(hale.group.quaternion).add(head);
        elbow.set(-.25,-.36,.06).applyQuaternion(hale.group.quaternion).add(head);
        solveTwoBone(upperArm_L,foreArm_L,hand_L,wrist,elbow);
        props.phone.position.copy(wrist).sub(office.position);
        props.phone.rotation.z = -.18;
        props.cord();
      }
      if (hale && (m.stage === 'wait' || line === 'byl_wait_01')) {
        const { upperArm_R, foreArm_R, hand_R } = hale.bones;
        hale.bones.head.getWorldPosition(head);
        wrist.set(.3,-.08,.31).applyQuaternion(hale.group.quaternion).add(head);
        elbow.set(.4,-.42,0).applyQuaternion(hale.group.quaternion).add(head);
        solveTwoBone(upperArm_R,foreArm_R,hand_R,wrist,elbow,.86);
      }
      counter.pose();
    },
    update(dt: number, line: string) {
      if (dip > 0 && (dip -= dt) <= 0) state.dim(false);
      shade.visible = shadow > 0;
      if (shade.visible) shade.position.z = -74 + (shadow -= dt) * 3;
      counter.update(dt,line);
      props.folder.position.z = m.has('manifest') || state.covered ? .105 : -.238;
      envelope.visible = !m.has('place');
      diary.visible = !m.has('stairs');
      card.visible = m.has('visitor') && !m.has('manifest') && !state.collected;
      const elias = s.npcBody('elias');
      if (elias) {
        if (bag.parent !== elias.bones.chest) {
          elias.bones.chest.add(bag);
          bag.position.set(.27,-.22,-.18);
          bag.rotation.z = 1.36;
        }
      }
      bag.visible = m.has('staff') && !m.has('garden') && !state.bagDown;
      cabinBag.visible = state.bagDown;
      const hale = s.npcBody('hale');
      if (hale && state.carryCase && luggage.parent !== hale.bones.hand_R) {
        hale.bones.hand_R.add(luggage);
        luggage.rotation.x = Math.PI / 2;
        luggage.position.set(0,-.2,0);
      }
      luggage.visible = state.carryCase && !m.has('garden');
      if (!hale || m.has('visitor')) {
        props.phone.position.set(.139,.149,.54);
        props.phone.rotation.z = Math.PI / 2;
        props.cord();
      }
      if (m.has('register')) sheets.visible = false;
      signed.visible = state.signed || m.has('bridge');
      if (m.has('garden')) floor.hidden = true;
    },
    dispose() {
      review.reset();
      bag.removeFromParent();
      luggage.removeFromParent();
      counter.dispose();
      coffee.dispose();
      props.dispose();
      roots.forEach(root => root.removeFromParent());
      geometry.forEach(g => g.dispose());
      materials.forEach(mat => mat.dispose());
      for (const finish of finishes) {
        finish.map?.dispose();
        finish.dispose();
      }
      bag.traverse(o => { if (o instanceof THREE.Mesh) o.material.dispose(); });
      silhouette.geometry.dispose();
      silhouette.material.map?.dispose();
      silhouette.material.dispose();
      curtain.remove();
      floor.remove();
    },
  };
  return state;
}
