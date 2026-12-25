const INK = '#1b1430';

function shape(c, fill, draw, width = 3) {
  c.beginPath();
  draw();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = INK;
  c.stroke();
}

const art = {
  coin(c) {
    shape(c, '#c9d3da', () => c.arc(0, 26, 24, 0, 7));
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 26, 18, 0, 7);
    c.stroke();
    c.fillStyle = INK;
    c.font = '18px Jua';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('500', 0, 27);
  },
  key(c) {
    shape(c, '#e8b23a', () => { c.rect(-5, 28, 10, 42); c.rect(5, 50, 12, 7); c.rect(5, 61, 9, 7); });
    shape(c, '#e8b23a', () => c.arc(0, 17, 17, 0, 7));
    shape(c, INK, () => c.arc(0, 15, 6, 0, 7), 1);
  },
  watch(c) {
    shape(c, '#e8b23a', () => c.rect(-5, 0, 10, 13));
    shape(c, '#e8b23a', () => c.arc(0, 40, 28, 0, 7));
    shape(c, '#fff6df', () => c.arc(0, 40, 21, 0, 7), 2);
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 26);
    c.lineTo(0, 40);
    c.lineTo(10, 46);
    c.stroke();
  },
  wallet(c) {
    shape(c, '#7fbf7a', () => c.rect(-26, 0, 48, 24));
    shape(c, '#9fd694', () => c.rect(-22, 6, 48, 24));
    shape(c, '#8a4030', () => c.roundRect(-34, 14, 68, 52, 9));
    shape(c, '#a8543f', () => c.roundRect(10, 30, 28, 20, 7));
    shape(c, '#e8b23a', () => c.arc(20, 40, 4, 0, 7), 2);
  },
  pearl(c) {
    c.lineWidth = 2.5;
    c.strokeStyle = INK;
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (i / 14), x = Math.cos(a) * 28, y = 6 + Math.sin(a) * 58;
      c.beginPath();
      c.arc(x, y, 6.5 + 2.5 * Math.sin(a), 0, 7);
      c.fillStyle = '#fbf1ea';
      c.fill();
      c.stroke();
    }
    shape(c, '#58c4c0', () => { c.moveTo(0, 62); c.lineTo(12, 76); c.lineTo(0, 92); c.lineTo(-12, 76); c.closePath(); });
  },
  trophy(c) {
    c.lineWidth = 11;
    c.strokeStyle = INK;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 27, 22, 14, 15, 0, 0, 7); c.stroke(); }
    c.lineWidth = 5;
    c.strokeStyle = '#ffcf4a';
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 27, 22, 14, 15, 0, 0, 7); c.stroke(); }
    shape(c, '#ffcf4a', () => c.rect(-6, 50, 12, 24));
    shape(c, '#ffcf4a', () => { c.moveTo(-29, 0); c.lineTo(29, 0); c.quadraticCurveTo(29, 56, 0, 58); c.quadraticCurveTo(-29, 56, -29, 0); c.closePath(); });
    shape(c, '#5b3a52', () => c.roundRect(-24, 72, 48, 18, 4));
    c.fillStyle = '#fff6df';
    c.fillRect(-19, 7, 6, 26);
  },
  goose(c, t = 0) {
    const w = Math.sin(t * 9) * 3;
    shape(c, '#ffd75e', () => { c.moveTo(-14, 40); c.bezierCurveTo(-52, 46, -50, 104, 0, 106); c.bezierCurveTo(44, 106, 52, 78, 50, 54); c.quadraticCurveTo(34, 62, 14, 44); c.closePath(); });
    shape(c, '#ffd75e', () => { c.moveTo(-15, 56); c.quadraticCurveTo(-20 + w, 26, -13 + w, 8); c.arc(w, 6, 15, Math.PI * 0.95, Math.PI * 0.1); c.quadraticCurveTo(8 + w, 34, 14, 56); c.closePath(); });
    c.fillStyle = '#ffd75e';
    c.fillRect(-12, 50, 24, 12);
    shape(c, '#f07a35', () => { c.moveTo(w - 12, 2); c.lineTo(w - 34, 9); c.lineTo(w - 11, 14); c.closePath(); });
    shape(c, INK, () => c.arc(w - 2, 3, 2.8, 0, 7), 1);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 74);
    c.quadraticCurveTo(18, 92, 36, 72);
    c.stroke();
  }
};

export const HEIGHT = { coin: 52, key: 72, watch: 70, wallet: 68, pearl: 94, trophy: 92, goose: 108 };

export function drawItem(c, id, x, y, scale, t = 0, tilt = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  art[id](c, t);
  c.restore();
}
