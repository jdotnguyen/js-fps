/** Backdrops for the prints in the flat. A transparent cast render goes over each one. */
export function backdrop(g: CanvasRenderingContext2D, year: number) {
  const rect = (c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const sky = g.createLinearGradient(0, 0, 0, 225);
  sky.addColorStop(0, year === 3 ? '#697e8e' : '#4188aa');
  sky.addColorStop(1, '#eee6bf');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 320);
  if (year === 1) {
    rect('#9b664e', 0, 15, 512, 305);
    for (let x = -18; x < 512; x += 90) {
      rect('#925a45', x, 48, 84, 220);
      rect('#e5c090', x, 42, 72, 124);
      rect('#355062', x + 6, 48, 60, 112);
      rect('#e5c090', x + 34, 48, 4, 112);
      rect('#e5c090', x, 96, 70, 4);
    }
    rect('#ecdaac', 0, 12, 512, 12);
    rect('#254554', 0, 172, 512, 44);
    g.fillStyle = '#ffffe3';
    g.font = '22px Georgia';
    g.textAlign = 'center';
    g.fillText('SCHOOL OF MARINE SCIENCE', 256, 201);
  } else if (year === 2 || year === 4) {
    rect(year === 2 ? '#532b33' : '#968b71', 0, 0, 512, 320);
    for (let x = 16; x < 512; x += 49) {
      if (year === 4) {
        rect('#8d8269', x, 0, 4, 320);
        rect('#54443c', 0, 176, 512, 5);
      } else {
        const y = 14 + Math.sin(x / 184) * 38;
        rect('#2a2323', x, y - 22, 1, 25);
        g.fillStyle = x % 2 ? '#ffac6a' : '#ffed9d';
        g.shadowColor = g.fillStyle;
        g.shadowBlur = 18;
        g.beginPath();
        g.arc(x, y, 6, 0, 2 * Math.PI);
        g.fill();
        g.shadowBlur = 0;
      }
    }
    if (year === 4)
      for (const x of [0, 172, 344]) {
        rect('#a46737', x, 206, 169, 114);
        rect('#bf935e', x + 78, 206, 20, 114);
      }
  } else {
    rect('#506660', 0, 118, 512, 100);
    rect('#528187', 0, 136, 512, 184);
    rect('#aa5034', 211, 50, 5, 86);
    rect('#f2ebd8', 208, 46, 11, 14);
    rect('#992e25', 206, 44, 15, 3);
    // The roof and windscreen of the old car sticking out of the tide.
    rect('#ad4e31', 168, 153, 179, 89);
    rect('#203842', 175, 159, 165, 80);
    rect('#9bafab', 182, 163, 151, 4);
    rect('#c77850', 146, 210, 225, 36);
    rect('#668c8f', 0, 225, 512, 95);
    for (let i = 0; i < 60; i++) rect('#e0efe759', (i * 31) % 493, 143 + ((i * 53) % 170), 6 + (i % 43), 1);
  }
}

export function dressPrint(g: CanvasRenderingContext2D, year: number, josh: number, nick: number) {
  if (year === 1) {
    // Mortarboard, academic hood and Nick's novelty tie.
    g.save();
    g.translate(-12, 42);
    g.fillStyle = '#1a1c27';
    g.fillRect(josh - 50, 32, 100, 24);
    g.beginPath();
    g.moveTo(josh - 82, 29);
    g.lineTo(josh, 9);
    g.lineTo(josh + 82, 29);
    g.lineTo(josh, 45);
    g.fill();
    g.fillStyle = '#dca64b';
    g.fillRect(josh + 71, 29, 2, 56);
    g.fillRect(josh + 68, 79, 8, 14);
    g.restore();
    g.fillStyle = '#192332';
    g.beginPath();
    g.moveTo(josh - 104, 300);
    g.lineTo(josh - 95, 228);
    g.lineTo(josh - 43, 204);
    g.lineTo(josh, 258);
    g.lineTo(josh + 43, 204);
    g.lineTo(josh + 95, 228);
    g.lineTo(josh + 104, 300);
    g.fill();
    g.strokeStyle = '#e7a854';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(josh - 43, 209);
    g.lineTo(josh, 268);
    g.lineTo(josh + 43, 209);
    g.stroke();
    nick -= 13;
    g.fillStyle = '#237698';
    g.beginPath();
    g.moveTo(nick - 12, 221);
    g.lineTo(nick + 12, 221);
    g.lineTo(nick + 8, 237);
    g.lineTo(nick + 15, 286);
    g.lineTo(nick - 15, 286);
    g.lineTo(nick - 8, 237);
    g.fill();
    for (const y of [244, 263]) {
      g.fillStyle = '#b0e1ed';
      g.beginPath();
      g.moveTo(nick - 9, y + 3);
      g.quadraticCurveTo(nick, y - 10, nick + 8, y + 1);
      g.lineTo(nick + 11, y - 1);
      g.lineTo(nick + 9, y + 5);
      g.quadraticCurveTo(nick, y - 1, nick - 9, y + 3);
      g.fill();
    }
  }
  if (year === 3) {
    g.strokeStyle = '#deefef55';
    g.lineWidth = 1;
    for (let i = 0; i < 180; i++) {
      const x = (i * 29) % 523,
        y = (i * 93) % 275;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 3, y + 8);
      g.stroke();
    }
  }
}
