import * as THREE from 'three';
import { callbackPad, figuresFile, papers, photoInscription } from './morningDetails.ts';

const ink = '#193c40', ochre = '#ba8846', red = '#a53c28', stock = '#f2e7ce';

function print(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  c.fillStyle = stock;
  c.fillRect(0,0,width,height);
  draw(c);
  return new THREE.CanvasTexture(canvas);
}

// The circled East Wing entry and the pencil at the foot of the pad
// stay in place as Mina runs her finger down the names.
export function callSheet() {
  return print(768,callbackPad.height,c => {
    const [title,...lines] = papers.callbacks;
    c.fillStyle = ink;
    c.fillRect(0,79,768,126);
    c.font = 'bold 61px Georgia';
    c.fillStyle = stock;
    c.fillText(title,48,161);
    c.font = 'bold 35px monospace';
    c.fillText('14 MAR',586,159);
    for (let i = 0; i < 5; i++) {
      const y = callbackPad.firstRow+callbackPad.spacing*i;
      c.fillStyle = '#b6a688';
      c.fillRect(36,y+102,694,2);
      c.strokeStyle = ochre;
      c.lineWidth = 3;
      c.strokeRect(50,y+16,31,31);
      const entry = lines[i];
      if (!entry) continue;
      const [who,subject] = entry.split('/');
      c.fillStyle = ink;
      c.font = 'bold 43px Georgia';
      c.fillText(who!.trim(),118,y+35);
      c.fillStyle = '#283f66';
      c.font = 'italic 39px Georgia';
      c.fillText(subject!.trim(),118,y+82);
    }
    c.strokeStyle = red;
    c.beginPath();
    c.ellipse(227,419,132,35,-.04,0,Math.PI*2);
    c.stroke();
    c.fillStyle = ink;
    c.font = 'bold 24px monospace';
    c.fillText('THALASSA     /     ADMINISTRATION',44,1012);
  });
}

export function photoNote() {
  return print(640,792,c => {
    c.strokeStyle = '#c3ab82';
    c.lineWidth = 2;
    c.strokeRect(27,27,586,738);
    c.fillStyle = '#c4b595';
    c.font = 'bold 19px monospace';
    c.fillText('COLOUR PRINT',56,735);
    c.translate(320,368);
    c.rotate(-.068);
    c.fillStyle = '#23497a';
    c.font = 'italic 54px "Segoe Print", "Comic Sans MS", cursive';
    c.textAlign = 'center';
    c.fillText(photoInscription[0],-26,0,502);
    c.fillText(photoInscription[1],22,84,500);
    c.strokeStyle = c.fillStyle;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(74,102);
    c.quadraticCurveTo(145,94,228,99);
    c.stroke();
  });
}

export function diaryLining() {
  return print(512,768,c => {
    const ground = c.createLinearGradient(0,0,512,0);
    ground.addColorStop(0,'#51251e');
    ground.addColorStop(.3,'#88402c');
    ground.addColorStop(.85,'#723323');
    ground.addColorStop(1,'#341512');
    c.fillStyle = ground;
    c.fillRect(0,0,512,768);
    c.strokeStyle = '#c08c58';
    c.lineWidth = 2;
    c.setLineDash([6,5]);
    c.strokeRect(13,13,486,742);
    c.setLineDash([]);
    c.fillStyle = '#deb478';
    c.textAlign = 'center';
    c.font = 'bold 34px Georgia';
    c.fillText('T H A L A S S A',256,167);
    c.fillRect(108,192,296,2);
    c.font = 'bold 21px monospace';
    c.fillText('ADMINISTRATION',256,237);
    c.translate(242,518);
    c.rotate(-.08);
    c.fillStyle = '#32161099';
    c.fillRect(-173,-108,358,225);
    c.fillStyle = stock;
    c.fillRect(-179,-118,358,225);
    c.fillStyle = ink;
    c.fillRect(-179,-100,358,10);
    c.font = 'bold 32px Georgia';
    c.fillText('Director Hale',0,-37);
  });
}

export function diaryNotes() {
  return print(640,960,c => {
    c.fillStyle = ink;
    c.font = 'bold 29px monospace';
    c.fillText('NOTES',57,98);
    c.fillRect(55,136,528,3);
    c.fillStyle = '#bcac90';
    for (let i=0; i<10; i++) c.fillRect(55,212+i*73,528,2);
    c.fillStyle = '#98351e65';
    c.fillRect(118,139,2,738);
  });
}

export function diaryPage(afternoon: boolean) {
  return print(640,960,c => {
    const [date,...dayEntries] = papers.diary;
    const entries = afternoon ? dayEntries.slice(2) : dayEntries.slice(0,2);
    const [day,owner] = date.split('/');
    c.fillStyle = ink;
    c.font = 'bold 62px Georgia';
    c.fillText(day!.trim(),54,107);
    c.font = 'bold 26px monospace';
    c.fillText(owner!.trim().toUpperCase(),362,104);
    c.fillRect(52,137,534,4);
    c.fillStyle = red;
    c.font = 'bold 28px monospace';
    c.fillText(afternoon ? 'AFTERNOON' : 'MORNING',55,184);
    for (let i = 0; i < 4; i++) {
      const y = 258+166*i;
      c.fillStyle = '#b5a78a';
      c.fillRect(54,y+101,532,2);
      const entry = entries[i];
      if (!entry) continue;
      c.fillStyle = ink;
      c.font = 'bold 40px monospace';
      c.fillText(entry.slice(0,5),56,y);
      c.fillStyle = '#263f6a';
      c.font = 'italic 42px Georgia';
      c.fillText(entry.slice(5).trim(),56,y+65,523);
    }
    const shade = c.createLinearGradient(0,0,58,0);
    shade.addColorStop(0,'#45220c55');
    shade.addColorStop(1,'#45220c00');
    c.fillStyle = shade;
    c.fillRect(0,0,58,960);
  });
}

export function routingSlip() {
  return print(768,990,c => {
    const [title,attention] = papers.drawer;
    c.fillStyle = ink;
    c.fillRect(0,46,768,105);
    c.fillStyle = stock;
    c.font = 'bold 45px Georgia';
    c.fillText('THALASSA',50,114);
    c.font = 'bold 28px monospace';
    c.fillText('ADMIN   /   14 MAR',417,110);
    c.fillStyle = ochre;
    c.fillRect(0,151,768,9);
    c.fillStyle = ink;
    c.font = 'bold 28px monospace';
    c.fillText('INTEROFFICE   /   ROUTING SLIP',52,241);
    c.fillRect(52,266,664,3);
    c.font = 'bold 76px Georgia';
    c.fillText(title,48,371);
    c.font = '42px Georgia';
    c.fillText(attention,52,454,670);
    c.fillStyle = '#dcd4b8';
    c.fillRect(52,524,664,88);
    c.fillStyle = ink;
    c.font = 'bold 43px monospace';
    c.fillText('RECEIVED  ' + figuresFile.received,78,581);
    c.font = 'bold 23px monospace';
    c.fillText('INITIALS',52,902);
    c.fillRect(196,904,483,2);
    c.translate(382,733);
    c.rotate(-.073);
    c.strokeStyle = c.fillStyle = red;
    c.lineWidth = 6;
    c.strokeRect(-242,-55,484,110);
    c.lineWidth = 2;
    c.strokeRect(-233,-46,466,92);
    c.font = 'bold 46px monospace';
    c.textAlign = 'center';
    c.fillText(figuresFile.status,0,15);
  });
}

// The second sheet records receipt, with the director's decision still
// blank. The caller and the time match the callback pad and routing slip.
export function reviewSheet() {
  return print(768,990,c => {
    const [title,attention] = papers.drawer;
    c.fillStyle = ochre;
    c.fillRect(0,0,14,990);
    c.fillStyle = ink;
    c.fillRect(54,62,660,88);
    c.fillStyle = stock;
    c.font = 'bold 36px Georgia';
    c.fillText('THALASSA',78,118);
    c.font = 'bold 26px monospace';
    c.fillText('DIRECTOR’S OFFICE',412,116);
    c.fillStyle = ink;
    c.font = 'bold 54px Georgia';
    c.fillText('Review record',54,232);
    c.font = 'bold 28px monospace';
    c.fillText('14 MAR',607,230);
    c.font = '32px Georgia';
    c.fillText(attention,56,290);
    const rows = [
      ['FROM',figuresFile.from],
      ['SUBJECT',title],
      ['RECEIVED',figuresFile.received],
    ] as const;
    c.fillStyle = '#dbd7bc';
    c.fillRect(54,342,202,237);
    rows.forEach(([label,value],i) => {
      c.fillStyle = '#9d997f';
      c.fillRect(54,342+79*i,660,2);
      c.fillStyle = ink;
      c.font = 'bold 29px monospace';
      c.fillText(label,76,393+79*i);
      c.font = 'bold 34px Georgia';
      c.fillText(value,281,393+79*i);
    });
    c.fillRect(54,579,660,3);
    c.fillStyle = red;
    c.font = 'bold 34px monospace';
    c.fillText(figuresFile.status,202,666);
    c.strokeStyle = red;
    c.lineWidth = 3;
    c.strokeRect(154,638,28,28);
    c.beginPath();
    c.moveTo(158,647);
    c.lineTo(169,663);
    c.lineTo(191,628);
    c.stroke();
    c.fillStyle = ink;
    c.fillRect(152,813,454,2);
    c.font = 'bold 24px monospace';
    c.fillText('DIRECTOR’S SIGNATURE',152,849);
  });
}

export function adminSheet() {
  return print(512,680,c => {
    c.fillStyle = ink;
    c.fillRect(22,24,468,65);
    c.fillStyle = stock;
    c.font = 'bold 29px Georgia';
    c.fillText('THALASSA',37,66);
    c.font = 'bold 19px monospace';
    c.fillText('ADMIN   /   14 MAR',269,66);
    c.fillStyle = ink;
    c.font = 'bold 22px monospace';
    c.fillText('INCOMING  CORRESPONDENCE',28,128);
    c.fillStyle = '#c4c6ae';
    c.fillRect(25,154,462,32);
    c.fillStyle = ink;
    c.font = 'bold 16px monospace';
    c.fillText('REF.      DEPARTMENT          INITIALS',36,177);
    for (let i = 0; i < 11; i++) {
      c.fillStyle = '#afaa90';
      c.fillRect(25,186+38*i,462,2);
      if (i === 10) break;
      c.fillStyle = ink;
      c.font = '16px monospace';
      c.fillText(String(i+1).padStart(2,'0'),40,211+38*i);
    }
    for (const x of [25,96,354,486]) {
      c.fillStyle = '#afaa90';
      c.fillRect(x,154,2,412);
    }
    c.fillStyle = red;
    c.font = 'bold 18px monospace';
    c.fillText('OFFICE COPY    /    RETAIN ON FILE',28,632,450);
    c.fillRect(26,643,460,3);
    c.fillStyle = ochre;
    c.fillRect(0,0,9,680);
  });
}

export function diaryCover() {
  return print(384,576,c => {
    const patina = c.createLinearGradient(0,0,384,0);
    for (const [at,colour] of [[0,'#492418'],[.1,'#803f29'],[.15,'#512519'],[.18,'#7c3825'],[1,'#56281d']] as const) {
      patina.addColorStop(at,colour);
    }
    c.fillStyle = patina;
    c.fillRect(0,0,384,576);
    for (let i = 1; i < 14000; i++) {
      c.fillStyle = i%2 ? '#e8ae7927' : '#190d072b';
      c.fillRect(192+192*Math.sin(i*315.2),288+288*Math.sin(i*i*.37),1,2);
    }
    c.strokeStyle = '#c69560';
    c.lineWidth = 2;
    c.setLineDash([5,4]);
    c.strokeRect(14,14,356,548);
    c.setLineDash([]);
    c.strokeRect(82,39,244,498);
    c.strokeRect(87,44,234,488);
    c.fillStyle = '#e9c788';
    c.textAlign = 'center';
    c.font = 'bold 40px Georgia';
    c.fillText('D I A R Y',204,254);
    c.font = 'bold 21px Georgia';
    c.fillText('DIRECTOR HALE',204,301);
    c.font = 'bold 17px monospace';
    c.fillText('THALASSA',204,495);
  });
}

export function labBadge() {
  return print(260,368,c => {
    c.fillStyle = ink;
    c.fillRect(0,0,260,72);
    c.fillStyle = stock;
    c.font = 'bold 26px Georgia';
    c.fillText('THALASSA',47,52);
    c.fillStyle = ink;
    c.font = 'bold 36px monospace';
    c.fillText('WET LAB',53,142);
    c.font = 'bold 22px monospace';
    c.fillText('EAST WING',69,188);
    c.fillStyle = red;
    c.fillRect(0,221,260,49);
    c.fillStyle = stock;
    c.font = 'bold 26px monospace';
    c.fillText('PENDING',75,254);
    c.fillStyle = ink;
    for (let x = 25; x < 233; x += 7) c.fillRect(x,294,1+x%5,43);
  });
}
