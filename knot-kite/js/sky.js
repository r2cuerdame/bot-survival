export const SKY_THEMES = {
  dawn: {
    id: 'dawn',
    label: '새벽',
    stops: [
      [0.0, '#1C2847'],
      [0.34, '#4B618C'],
      [0.72, '#D9A5A0'],
      [1.0, '#F6DEC3'],
    ],
    sunColor: 'rgba(255, 224, 186, 0.42)',
    sunY: 0.78,
    cloudFill: 'rgba(255, 241, 232, 0.34)',
    cloudRim: 'rgba(255, 213, 186, 0.45)',
    ridgeBack: 'rgba(62, 73, 108, 0.42)',
    ridgeFront: 'rgba(38, 49, 77, 0.72)',
    grassColor: 'rgba(26, 36, 58, 0.75)',
    windColor: 'rgba(255, 245, 235, 0.22)',
    stars: 0.45,
    moon: false,
  },
  morning: {
    id: 'morning',
    label: '아침',
    stops: [
      [0.0, '#18639B'],
      [0.38, '#4BA1D6'],
      [0.76, '#AEE0F2'],
      [1.0, '#ECF7EE'],
    ],
    sunColor: 'rgba(255, 250, 220, 0.38)',
    sunY: 0.26,
    cloudFill: 'rgba(255, 255, 255, 0.42)',
    cloudRim: 'rgba(255, 255, 255, 0.58)',
    ridgeBack: 'rgba(72, 134, 148, 0.34)',
    ridgeFront: 'rgba(42, 92, 104, 0.62)',
    grassColor: 'rgba(29, 71, 80, 0.7)',
    windColor: 'rgba(255, 255, 255, 0.25)',
    stars: 0,
    moon: false,
  },
  midday: {
    id: 'midday',
    label: '한낮',
    stops: [
      [0.0, '#114F8E'],
      [0.36, '#2E86D1'],
      [0.75, '#86CAF0'],
      [1.0, '#F1F5E4'],
    ],
    sunColor: 'rgba(255, 252, 224, 0.35)',
    sunY: 0.16,
    cloudFill: 'rgba(255, 255, 255, 0.46)',
    cloudRim: 'rgba(255, 255, 255, 0.64)',
    ridgeBack: 'rgba(65, 128, 130, 0.32)',
    ridgeFront: 'rgba(41, 92, 90, 0.62)',
    grassColor: 'rgba(28, 68, 67, 0.72)',
    windColor: 'rgba(255, 255, 255, 0.28)',
    stars: 0,
    moon: false,
  },
  sunset: {
    id: 'sunset',
    label: '노을',
    stops: [
      [0.0, '#231942'],
      [0.35, '#6E3667'],
      [0.72, '#D3654E'],
      [1.0, '#F5B86E'],
    ],
    sunColor: 'rgba(255, 209, 138, 0.46)',
    sunY: 0.8,
    cloudFill: 'rgba(255, 208, 178, 0.28)',
    cloudRim: 'rgba(255, 189, 122, 0.46)',
    ridgeBack: 'rgba(79, 41, 78, 0.48)',
    ridgeFront: 'rgba(43, 24, 52, 0.78)',
    grassColor: 'rgba(30, 17, 38, 0.82)',
    windColor: 'rgba(255, 229, 194, 0.24)',
    stars: 0.3,
    moon: false,
  },
  daily: {
    id: 'daily',
    label: '오늘의 바람',
    stops: [
      [0.0, '#13364A'],
      [0.38, '#28697A'],
      [0.75, '#7EC0B7'],
      [1.0, '#F2DFB8'],
    ],
    sunColor: 'rgba(255, 236, 189, 0.4)',
    sunY: 0.3,
    cloudFill: 'rgba(248, 252, 246, 0.32)',
    cloudRim: 'rgba(255, 238, 198, 0.48)',
    ridgeBack: 'rgba(41, 95, 102, 0.42)',
    ridgeFront: 'rgba(24, 62, 70, 0.74)',
    grassColor: 'rgba(18, 47, 54, 0.8)',
    windColor: 'rgba(255, 244, 214, 0.26)',
    stars: 0.18,
    moon: false,
  },
  night: {
    id: 'night',
    label: '밤',
    stops: [
      [0.0, '#091024'],
      [0.4, '#182442'],
      [0.78, '#30496E'],
      [1.0, '#5E7CA6'],
    ],
    sunColor: 'rgba(220, 235, 255, 0.2)',
    sunY: 0.2,
    cloudFill: 'rgba(180, 206, 240, 0.14)',
    cloudRim: 'rgba(210, 228, 255, 0.22)',
    ridgeBack: 'rgba(21, 33, 58, 0.62)',
    ridgeFront: 'rgba(11, 19, 36, 0.86)',
    grassColor: 'rgba(8, 14, 28, 0.9)',
    windColor: 'rgba(214, 232, 255, 0.2)',
    stars: 1.0,
    moon: true,
  },
};

export function themeForStage(mode, stageNum) {
  if (mode === 'daily') return SKY_THEMES.daily;
  if (mode === 'free') return SKY_THEMES.night;
  if (stageNum <= 5) return SKY_THEMES.dawn;
  if (stageNum <= 12) return SKY_THEMES.morning;
  if (stageNum <= 20) return SKY_THEMES.midday;
  return SKY_THEMES.sunset;
}

export class SkyRenderer {
  constructor() {
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 0.17 + 0.08) % 1.2 - 0.1,
      y: 0.1 + (i % 4) * 0.13 + (i * 0.019),
      scale: 0.7 + (i % 3) * 0.28,
      speed: 0.007 + (i % 4) * 0.0032,
    }));
    this.windStreaks = Array.from({ length: 11 }, (_, i) => ({
      x: (i * 0.23) % 1.0,
      y: 0.16 + ((i * 0.137) % 0.68),
      len: 80 + (i % 4) * 42,
      speed: 0.075 + (i % 5) * 0.022,
      phase: i * 1.3,
    }));
    this.starPoints = Array.from({ length: 38 }, (_, i) => ({
      x: ((i * 73 + 19) % 97) / 97,
      y: ((i * 41 + 7) % 53) / 100,
      r: 1.0 + (i % 3) * 0.65,
      twinkle: i * 0.77,
    }));
    this.grassBlades = Array.from({ length: 46 }, (_, i) => ({
      t: i / 45,
      h: 22 + (i * 17 % 26),
      lean: 0.5 + (i % 5) * 0.15,
      phase: i * 0.42,
    }));
    this.sparks = [];
  }

  spawnSparks(lx, ly, color = '#FFE599', count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = 60 + Math.random() * 150;
      this.sparks.push({
        x: lx,
        y: ly,
        vx: Math.cos(ang) * spd + 25,
        vy: Math.sin(ang) * spd - 35,
        life: 1.0,
        decay: 1.35 + Math.random() * 0.8,
        r: 3.5 + Math.random() * 4.5,
        color,
      });
    }
    if (this.sparks.length > 220) {
      this.sparks.splice(0, this.sparks.length - 220);
    }
  }

  update(dt, gustBoost = 0) {
    const breeze = 1 + gustBoost * 2.8;
    for (const c of this.clouds) {
      c.x += c.speed * dt * breeze;
      if (c.x > 1.22) c.x = -0.22;
    }
    for (const w of this.windStreaks) {
      w.x += w.speed * dt * breeze;
      if (w.x > 1.18) {
        w.x = -0.18;
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += (p.vx + gustBoost * 120) * dt;
      p.y += (p.vy - gustBoost * 90) * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay * dt;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
  }

  drawBackdrop(ctx, viewW, viewH, theme, timeSec, gustBoost = 0) {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    for (const [stop, col] of theme.stops) {
      grad.addColorStop(stop, col);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    const sunX = viewW * 0.74;
    const sunY = viewH * theme.sunY;
    const sunR = Math.max(viewW, viewH) * 0.34;
    const radial = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
    radial.addColorStop(0, theme.sunColor);
    radial.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, viewW, viewH);

    if (theme.stars > 0) {
      for (const st of this.starPoints) {
        const alpha = theme.stars * (0.42 + 0.45 * Math.sin(timeSec * 1.9 + st.twinkle));
        if (alpha <= 0.02) continue;
        ctx.fillStyle = `rgba(255, 250, 238, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * viewW, st.y * viewH, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (theme.moon) {
      const mx = viewW * 0.78;
      const my = viewH * 0.14;
      const mr = Math.min(viewW, viewH) * 0.042;
      ctx.save();
      ctx.fillStyle = 'rgba(244, 248, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(mx - mr * 0.38, my - mr * 0.16, mr * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(244, 248, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(mx, my, mr * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const c of this.clouds) {
      this.drawCloud(ctx, c.x * viewW, c.y * viewH, Math.min(viewW, 560) * 0.18 * c.scale, theme);
    }

    ctx.save();
    ctx.strokeStyle = theme.windColor;
    ctx.lineCap = 'round';
    for (const w of this.windStreaks) {
      const wx = w.x * viewW;
      const wy = w.y * viewH + Math.sin(timeSec * 1.4 + w.phase) * 10;
      const span = w.len * (viewW / 540) * (1 + gustBoost * 0.45);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - span * 0.5, wy + 5);
      ctx.quadraticCurveTo(wx, wy - 7, wx + span * 0.5, wy - 2);
      ctx.stroke();
    }
    ctx.restore();

    const hillBaseY = viewH * 0.9;
    ctx.fillStyle = theme.ridgeBack;
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    ctx.lineTo(0, hillBaseY + 14);
    ctx.quadraticCurveTo(viewW * 0.32, hillBaseY - viewH * 0.045, viewW * 0.68, hillBaseY + 6);
    ctx.quadraticCurveTo(viewW * 0.88, hillBaseY + 24, viewW, hillBaseY - 8);
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = theme.ridgeFront;
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    ctx.lineTo(0, hillBaseY + 28);
    ctx.quadraticCurveTo(viewW * 0.46, hillBaseY - viewH * 0.025, viewW, hillBaseY + 22);
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = theme.grassColor;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    const swayAmp = 6 + gustBoost * 16;
    for (const b of this.grassBlades) {
      const gx = b.t * viewW;
      const arch = Math.sin(b.t * Math.PI) * (viewH * 0.014);
      const gy = hillBaseY + 34 - arch + (1 - Math.sin(b.t * Math.PI)) * 10;
      const bladeH = b.h * 0.62;
      const sway = Math.sin(timeSec * 2.1 + b.phase) * swayAmp * b.lean + swayAmp * 0.45;
      ctx.beginPath();
      ctx.moveTo(gx, gy + 10);
      ctx.quadraticCurveTo(gx + sway * 0.45, gy - bladeH * 0.45, gx + sway, gy - bladeH);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCloud(ctx, cx, cy, r, theme) {
    const traceCumulus = (ox, oy, s) => {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.95 * s + ox, cy + r * 0.34 * s + oy);
      ctx.quadraticCurveTo(cx - r * 1.12 * s + ox, cy + r * 0.02 * s + oy, cx - r * 0.72 * s + ox, cy - r * 0.14 * s + oy);
      ctx.quadraticCurveTo(cx - r * 0.56 * s + ox, cy - r * 0.62 * s + oy, cx - r * 0.05 * s + ox, cy - r * 0.58 * s + oy);
      ctx.quadraticCurveTo(cx + r * 0.38 * s + ox, cy - r * 0.72 * s + oy, cx + r * 0.66 * s + ox, cy - r * 0.22 * s + oy);
      ctx.quadraticCurveTo(cx + r * 1.08 * s + ox, cy - r * 0.12 * s + oy, cx + r * 0.96 * s + ox, cy + r * 0.34 * s + oy);
      ctx.quadraticCurveTo(cx + ox, cy + r * 0.42 * s + oy, cx - r * 0.95 * s + ox, cy + r * 0.34 * s + oy);
      ctx.closePath();
    };

    ctx.save();
    ctx.fillStyle = theme.cloudRim;
    traceCumulus(0, -3, 1.02);
    ctx.fill();

    ctx.fillStyle = theme.cloudFill;
    traceCumulus(0, 2, 0.98);
    ctx.fill();
    ctx.restore();
  }

  drawSparks(ctx) {
    if (this.sparks.length === 0) return;
    ctx.save();
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.45 + 0.55 * p.life), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
