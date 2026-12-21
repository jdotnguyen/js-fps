import * as THREE from 'three';
import { appointments, extensions, visitors, type Morning } from '../../../game/minaMorning.ts';

const ink = '#183a40', blue = '#234978', oxide = '#a53723', stock = '#f8efd9';
export const manifestRows = [
  ['CARGO','Two sealed cases'],
  ['CARGO','Instrument rack'],
  ['PASSENGERS','Off-watch personnel'],
  ['PASSENGERS','Returning crew'],
] as const;

function sheet() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1060;
  return canvas.getContext('2d')!;
}

function heading(c: CanvasRenderingContext2D, title: string) {
  c.fillStyle = stock;
  c.fillRect(0,0,768,1060);
  c.fillStyle = ink;
  c.fillRect(0,77,768,83);
  c.fillStyle = stock;
  c.font = 'bold 43px Georgia';
  c.fillText('THALASSA',42,133);
  c.font = 'bold 29px monospace';
  c.fillText('14 MAR',612,130);
  c.fillStyle = '#b68446';
  c.fillRect(0,160,768,7);
  c.fillStyle = ink;
  c.font = 'bold 53px Georgia';
  c.fillText(title,40,234,688);
}

export function manifestSheet(revised: boolean) {
  const c = sheet();
  heading(c,'Halcyon   /   Crew rotation');
  c.save();
  c.translate(213,318);
  c.rotate(revised ? -.05 : .01);
  c.strokeStyle = c.fillStyle = revised ? oxide : ink;
  c.lineWidth = 4;
  c.strokeRect(-168,-43,336,86);
  c.font = 'bold 43px monospace';
  c.textAlign = 'center';
  c.fillText(revised ? 'REVISION B' : 'ORIGINAL',0,15);
  c.restore();
  manifestRows.forEach(([category,description],i) => {
    const y = 423+133*i;
    c.fillStyle = '#abac96';
    c.fillRect(40,y-32,688,2);
    c.font = 'bold 30px monospace';
    c.fillStyle = ink;
    c.fillText('0'+(i+1)+'   '+category,47,y+9);
    c.font = '44px Georgia';
    c.fillText(description,137,y+68);
    if (revised && category === 'PASSENGERS') {
      c.lineWidth = 7;
      c.strokeStyle = oxide;
      c.beginPath();
      c.moveTo(39,y+64);
      c.lineTo(716,y+(i===2 ? 35 : 48));
      c.stroke();
    }
  });
  c.fillStyle = ink;
  c.fillRect(40,941,688,4);
  c.font = 'bold 26px monospace';
  c.fillText('HALCYON    /    MANIFEST',44,992);
  return new THREE.CanvasTexture(c.canvas);
}

export function duvalNote(morning: Morning) {
  if (morning.canCallMedbay) return 'Optional · Ring Medbay (' + extensions.medbay + ') for Duval from the front office';
  if (morning.canReport) return 'Optional · Tell Duval that Medbay didn’t answer';
  return '';
}

export function registerRows(morning: Morning) {
  return visitors.map((who,i) => morning.listed(who) ? appointments[i]! : '');
}

export const registerLayout = { first: 319, spacing: 91, initials: 977 };

// Repaint only when a visitor or the optional errand changes. A small
// paper-coloured mask follows the pencil instead of uploading a new page
// on every frame of a stroke.
export function appointmentSheet(morning: Morning) {
  const c = sheet();
  const map = new THREE.CanvasTexture(c.canvas);
  let previous = '';
  function refresh(signing: boolean) {
    const reminder = signing ? '' : duvalNote(morning);
    const key = morning.mask + '/' + reminder + '/' + signing;
    if (previous === key) return;
    previous = key;
    const entries = registerRows(morning);
    heading(c,'Director’s office   /   Appointments');
    c.fillStyle = ink;
    c.font = 'bold 26px monospace';
    c.fillText('PLEASE SIGN IN AND WAIT TO BE CALLED',42,281);
    entries.forEach((entry,i) => {
      const y = registerLayout.first+i*registerLayout.spacing;
      c.fillStyle = '#b9b59f';
      c.fillRect(37,y,694,2);
      if (!entry) return;
      const [time,name,reason] = entry.split('·').map(s => s.trim());
      c.fillStyle = blue;
      c.font = 'bold 33px monospace';
      c.fillText(time!,44,y+37);
      c.fillText(name!,191,y+37);
      c.font = 'bold italic 31px Georgia';
      c.fillText(reason!,191,y+74,508);
    });
    c.fillStyle = ink;
    c.fillRect(38,866,692,3);
    c.font = 'bold 31px monospace';
    c.fillText(morning.mask === 63 ? '6 arrivals  +  3 staff present' : 'Signed in   ' + entries.filter(Boolean).length + ' / 6',54,917);
    if (reminder) {
      c.fillStyle = oxide;
      c.font = 'bold 31px Georgia';
      const split = reminder.indexOf(' from ');
      c.fillText(split < 0 ? reminder : reminder.slice(0,split),48,966,670);
      if (split >= 0) c.fillText(reminder.slice(split).trim(),48,1006,670);
    }
    if (signing) {
      c.fillStyle = blue;
      c.font = 'italic 48px "Segoe Print", cursive';
      c.fillText('M.C.',500,registerLayout.initials+18,143);
    }
    map.needsUpdate = true;
  }
  refresh(false);
  return { map, refresh };
}
