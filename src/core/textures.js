import * as THREE from 'three';

function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rnd(rng, a, b) {
  return a + rng() * (b - a);
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function rgbOf(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function rgba(hex, a) {
  const c = rgbOf(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

function shade(hex, f) {
  const c = rgbOf(hex);
  const out = c.map((v) => {
    if (f >= 0) return Math.round(v + (255 - v) * f);
    return Math.round(v * (1 + f));
  });
  return 'rgb(' + out[0] + ',' + out[1] + ',' + out[2] + ')';
}

function surf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h || w;
  return { c, x: c.getContext('2d') };
}

function resolveAniso(renderer) {
  try {
    if (renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') {
      const m = renderer.capabilities.getMaxAnisotropy();
      if (m > 0) return Math.min(8, m);
    }
  } catch (e) {}
  return 8;
}

function tex(canvas, srgb, aniso) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso || 8;
  return t;
}

function heightToNormal(heightCanvas, strength) {
  const st = strength === undefined ? 2 : strength;
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = surf(w, h);
  const img = out.x.createImageData(w, h);
  const px = img.data;
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = at(x - 1, y - 1);
      const tc = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const ml = at(x - 1, y);
      const mr = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const bc = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * mr + br - tl - 2 * ml - bl) * st;
      const dy = (bl + 2 * bc + br - tl - 2 * tc - tr) * st;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      px[i] = (-dx * inv * 0.5 + 0.5) * 255;
      px[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
      px[i + 2] = (inv * 0.5 + 0.5) * 255;
      px[i + 3] = 255;
    }
  }
  out.x.putImageData(img, 0, 0);
  return out.c;
}

function softDot(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function softCore(ctx, x, y, r, color, a) {
  softDot(ctx, x, y, r, color, a);
  softDot(ctx, x, y, r * 0.55, color, a * 0.9);
}

function speckle(ctx, w, h, rng, n, colors, rMin, rMax, aMin, aMax) {
  for (let i = 0; i < n; i++) {
    softDot(ctx, rng() * w, rng() * h, rnd(rng, rMin, rMax), pick(rng, colors), rnd(rng, aMin, aMax));
  }
}

function scratches(ctx, w, h, rng, n, color, aMin, aMax, lMin, lMax) {
  for (let i = 0; i < n; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const a = rng() * Math.PI * 2;
    const l = rnd(rng, lMin, lMax);
    ctx.strokeStyle = rgba(color, rnd(rng, aMin, aMax));
    ctx.lineWidth = rng() < 0.82 ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.35);
    ctx.stroke();
  }
}

function drip(ctx, x, y, len, wd, color, a) {
  const g = ctx.createLinearGradient(0, y, 0, y + len);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - wd / 2, y, wd, len);
}

function rivet(cc, hc, x, y, r) {
  cc.fillStyle = 'rgba(52,58,64,0.9)';
  cc.beginPath();
  cc.arc(x, y, r, 0, Math.PI * 2);
  cc.fill();
  cc.strokeStyle = 'rgba(225,232,238,0.55)';
  cc.lineWidth = 1.2;
  cc.beginPath();
  cc.arc(x, y, r - 0.8, Math.PI * 0.85, Math.PI * 1.7);
  cc.stroke();
  if (hc) {
    const g = hc.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, '#ececec');
    g.addColorStop(0.7, '#b8b8b8');
    g.addColorStop(1, '#7c7c7c');
    hc.fillStyle = g;
    hc.beginPath();
    hc.arc(x, y, r, 0, Math.PI * 2);
    hc.fill();
  }
}

function groove(cc, hc, x, y, w, h, lw) {
  cc.strokeStyle = 'rgba(24,28,32,0.85)';
  cc.lineWidth = lw;
  cc.strokeRect(x, y, w, h);
  cc.strokeStyle = 'rgba(210,220,228,0.16)';
  cc.lineWidth = 1.5;
  cc.strokeRect(x + lw + 1, y + lw + 1, w - (lw + 1) * 2, h - (lw + 1) * 2);
  if (hc) {
    hc.strokeStyle = '#262626';
    hc.lineWidth = lw + 3;
    hc.strokeRect(x, y, w, h);
    hc.strokeStyle = '#a6a6a6';
    hc.lineWidth = 2;
    hc.strokeRect(x + lw + 2, y + lw + 2, w - (lw + 2) * 2, h - (lw + 2) * 2);
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function clockStr(t) {
  const s = Math.floor(t) % 60;
  const m = Math.floor(t / 60) % 60;
  const hh = Math.floor(t / 3600) % 100;
  return pad2(hh) + ':' + pad2(m) + ':' + pad2(s);
}

function finish(c, hc, rc, strength, aniso) {
  return {
    map: tex(c.c, true, aniso),
    normalMap: tex(heightToNormal(hc.c, strength), false, aniso),
    roughnessMap: tex(rc.c, false, aniso)
  };
}

function buildWall(aniso) {
  const S = 1024;
  const rng = mulberry32(1337);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#9aa4ad';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#7e7e7e';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#8c8c8c';
  rc.x.fillRect(0, 0, S, S);
  const cols = [0, 258, 512, 770, S];
  const rows = [0, 296, 652, S];
  let idCell = -1;
  for (let j = 0; j < rows.length - 1; j++) {
    for (let i = 0; i < cols.length - 1; i++) {
      const x = cols[i];
      const y = rows[j];
      const w = cols[i + 1] - x;
      const h = rows[j + 1] - y;
      idCell++;
      const tone = (rng() - 0.5) * 0.11;
      c.x.fillStyle = shade('#9aa4ad', tone);
      c.x.fillRect(x, y, w, h);
      const vg = c.x.createLinearGradient(0, y, 0, y + h);
      vg.addColorStop(0, 'rgba(255,255,255,0.05)');
      vg.addColorStop(0.75, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(20,24,28,0.12)');
      c.x.fillStyle = vg;
      c.x.fillRect(x, y, w, h);
      hc.x.fillStyle = shade('#8a8a8a', tone * 1.4);
      hc.x.fillRect(x + 5, y + 5, w - 10, h - 10);
      rc.x.fillStyle = shade('#8c8c8c', (rng() - 0.5) * 0.14);
      rc.x.fillRect(x + 4, y + 4, w - 8, h - 8);
      groove(c.x, hc.x, x, y, w, h, 7);
      const ins = 16;
      const pts = [
        [x + ins, y + ins],
        [x + w - ins, y + ins],
        [x + ins, y + h - ins],
        [x + w - ins, y + h - ins],
        [x + w / 2, y + ins],
        [x + w / 2, y + h - ins]
      ];
      for (const p of pts) rivet(c.x, hc.x, p[0], p[1], 5);
      if (idCell === 2) {
        const pw = 200;
        const ph = 88;
        const px = x + w / 2 - pw / 2;
        const py = y + h / 2 - ph / 2;
        c.x.fillStyle = '#b9c1c7';
        c.x.fillRect(px, py, pw, ph);
        c.x.strokeStyle = 'rgba(30,34,38,0.8)';
        c.x.lineWidth = 2;
        c.x.strokeRect(px, py, pw, ph);
        hc.x.fillStyle = '#9a9a9a';
        hc.x.fillRect(px, py, pw, ph);
        rc.x.fillStyle = '#6e6e6e';
        rc.x.fillRect(px, py, pw, ph);
        c.x.fillStyle = '#ffb454';
        c.x.fillRect(px + 10, py + 10, 14, 14);
        c.x.fillStyle = '#2e3438';
        c.x.font = 'bold 30px Consolas, monospace';
        c.x.textAlign = 'left';
        c.x.textBaseline = 'middle';
        c.x.fillText('SEC-7B', px + 34, py + 36);
        c.x.font = '13px Consolas, monospace';
        c.x.fillText('PANEL // HULL-A', px + 34, py + ph - 20);
        let bx = px + pw - 62;
        for (let b = 0; b < 13; b++) {
          const bw = 1 + Math.floor(rng() * 3);
          c.x.fillStyle = 'rgba(35,40,44,0.85)';
          c.x.fillRect(bx, py + 14, bw, 18);
          bx += bw + 2;
        }
        hc.x.fillStyle = 'rgba(60,60,60,0.9)';
        hc.x.font = 'bold 30px Consolas, monospace';
        hc.x.fillText('SEC-7B', px + 34, py + 36);
      }
    }
  }
  scratches(c.x, S, S, rng, 46, '#e8edf0', 0.1, 0.3, 18, 130);
  scratches(c.x, S, S, rng, 26, '#20262b', 0.12, 0.3, 14, 90);
  scratches(rc.x, S, S, mulberry32(99), 60, '#4a4a4a', 0.25, 0.5, 16, 110);
  speckle(c.x, S, S, rng, 26, ['#3c342a', '#2e2a24'], 8, 34, 0.05, 0.13);
  for (let i = 0; i < 14; i++) {
    softCore(c.x, rng() * S, S - rnd(rng, 10, 170), rnd(rng, 40, 130), '#33302a', rnd(rng, 0.1, 0.2));
  }
  for (let i = 0; i < 10; i++) {
    drip(c.x, rng() * S, rows[1 + Math.floor(rng() * 2)] + 6, rnd(rng, 50, 190), rnd(rng, 2, 5), '#26221c', 0.14);
  }
  for (let i = 0; i < 12; i++) {
    softCore(rc.x, rng() * S, S - rnd(rng, 10, 200), rnd(rng, 30, 110), '#c8c8c8', 0.22);
  }
  return finish(c, hc, rc, 2.2, aniso);
}

function buildWallDark(aniso) {
  const S = 512;
  const rng = mulberry32(4242);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#3a4046';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#7e7e7e';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#7a7a7a';
  rc.x.fillRect(0, 0, S, S);
  const step = 128;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const x = i * step;
      const y = j * step;
      const tone = (rng() - 0.5) * 0.1;
      c.x.fillStyle = shade('#3a4046', tone);
      c.x.fillRect(x, y, step, step);
      hc.x.fillStyle = shade('#868686', tone);
      hc.x.fillRect(x + 4, y + 4, step - 8, step - 8);
      rc.x.fillStyle = shade('#7a7a7a', (rng() - 0.5) * 0.16);
      rc.x.fillRect(x + 3, y + 3, step - 6, step - 6);
      groove(c.x, hc.x, x, y, step, step, 5);
      rivet(c.x, hc.x, x + 32, y + 32, 3.2);
      rivet(c.x, hc.x, x + 96, y + 32, 3.2);
      rivet(c.x, hc.x, x + 32, y + 96, 3.2);
      rivet(c.x, hc.x, x + 96, y + 96, 3.2);
    }
  }
  for (let p = 0; p < 3; p++) {
    const cx = 74 + p * 168 + rnd(rng, -12, 12);
    const wd = 20;
    const x = cx - wd / 2;
    c.x.fillStyle = '#2c3238';
    c.x.fillRect(x, 0, wd, S);
    c.x.fillStyle = 'rgba(190,205,215,0.14)';
    c.x.fillRect(x + 2, 0, 3, S);
    hc.x.fillStyle = '#a4a4a4';
    hc.x.fillRect(x, 0, wd, S);
    hc.x.fillStyle = '#5c5c5c';
    hc.x.fillRect(x + wd - 3, 0, 3, S);
    rc.x.fillStyle = '#8e8e8e';
    rc.x.fillRect(x, 0, wd, S);
    for (let y = 24; y < S; y += 52) {
      c.x.fillStyle = '#4a545c';
      c.x.fillRect(x - 3, y, wd + 6, 12);
      hc.x.fillStyle = '#c0c0c0';
      hc.x.fillRect(x - 3, y, wd + 6, 12);
      rivet(c.x, hc.x, x - 7, y + 6, 2.6);
      rivet(c.x, hc.x, x + wd + 7, y + 6, 2.6);
    }
  }
  c.x.strokeStyle = 'rgba(20,24,28,0.6)';
  c.x.lineWidth = 9;
  c.x.beginPath();
  c.x.moveTo(0, 380);
  c.x.bezierCurveTo(160, 340, 320, 430, S, 386);
  c.x.stroke();
  hc.x.strokeStyle = '#a8a8a8';
  hc.x.lineWidth = 9;
  hc.x.beginPath();
  hc.x.moveTo(0, 380);
  hc.x.bezierCurveTo(160, 340, 320, 430, S, 386);
  hc.x.stroke();
  scratches(c.x, S, S, rng, 22, '#c9d2d8', 0.08, 0.2, 12, 70);
  speckle(c.x, S, S, rng, 16, ['#20252a'], 6, 22, 0.08, 0.16);
  return finish(c, hc, rc, 2.4, aniso);
}

function buildFloor(aniso) {
  const S = 1024;
  const rng = mulberry32(777);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#8b959d';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#808080';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#9a9a9a';
  rc.x.fillRect(0, 0, S, S);
  const cell = 256;
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 4; i++) {
      const x = i * cell;
      const y = j * cell;
      const tone = (rng() - 0.5) * 0.08;
      c.x.fillStyle = shade('#8b959d', tone);
      c.x.fillRect(x, y, cell, cell);
      hc.x.fillStyle = shade('#828282', tone);
      hc.x.fillRect(x + 4, y + 4, cell - 8, cell - 8);
      rc.x.fillStyle = shade('#9a9a9a', (rng() - 0.5) * 0.1);
      rc.x.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      for (let ry = 0; ry < 4; ry++) {
        for (let rx = 0; rx < 4; rx++) {
          const ox = x + 32 + rx * 64 + (ry % 2) * 32;
          const oy = y + 32 + ry * 64;
          const ang = ((rx + ry) % 2 === 0 ? -1 : 1) * Math.PI * 0.25;
          c.x.save();
          c.x.translate(ox, oy);
          c.x.rotate(ang);
          c.x.fillStyle = 'rgba(30,36,42,0.38)';
          c.x.beginPath();
          c.x.ellipse(2.5, 3, 19, 8, 0, 0, Math.PI * 2);
          c.x.fill();
          c.x.fillStyle = shade('#9aa4ac', 0.14);
          c.x.beginPath();
          c.x.ellipse(0, 0, 19, 8, 0, 0, Math.PI * 2);
          c.x.fill();
          c.x.fillStyle = 'rgba(235,242,246,0.32)';
          c.x.beginPath();
          c.x.ellipse(-4, -2.5, 9, 3, 0, 0, Math.PI * 2);
          c.x.fill();
          c.x.restore();
          hc.x.save();
          hc.x.translate(ox, oy);
          hc.x.rotate(ang);
          const hg = hc.x.createRadialGradient(0, 0, 1, 0, 0, 19);
          hg.addColorStop(0, '#dcdcdc');
          hg.addColorStop(0.8, '#c4c4c4');
          hg.addColorStop(1, '#828282');
          hc.x.fillStyle = hg;
          hc.x.beginPath();
          hc.x.ellipse(0, 0, 19, 8, 0, 0, Math.PI * 2);
          hc.x.fill();
          hc.x.restore();
        }
      }
    }
  }
  for (let k = 0; k <= 4; k++) {
    const p = k === 4 ? S : k * cell;
    groove(c.x, hc.x, (k === 0 ? -3 : p - 3), 0, 6, S, 5);
    groove(c.x, hc.x, 0, (k === 0 ? -3 : p - 3), S, 6, 5);
    rc.x.strokeStyle = 'rgba(118,118,118,0.7)';
    rc.x.lineWidth = 6;
    rc.x.beginPath();
    rc.x.moveTo(p, 0);
    rc.x.lineTo(p, S);
    rc.x.moveTo(0, p);
    rc.x.lineTo(S, p);
    rc.x.stroke();
  }
  for (let i = 0; i < 26; i++) {
    softCore(c.x, rng() * S, 512 + rnd(rng, -110, 110), rnd(rng, 50, 130), '#c9d2d8', 0.09);
    softCore(rc.x, rng() * S, 512 + rnd(rng, -110, 110), rnd(rng, 40, 120), '#585858', 0.3);
  }
  speckle(c.x, S, S, rng, 30, ['#2c2f33', '#3a3d40'], 5, 20, 0.07, 0.16);
  softCore(c.x, 210, 850, 90, '#26241f', 0.22);
  softCore(rc.x, 210, 850, 90, '#bdbdbd', 0.3);
  scratches(c.x, S, S, rng, 30, '#dfe6ea', 0.08, 0.22, 14, 80);
  return finish(c, hc, rc, 2.6, aniso);
}

function buildGrate(aniso) {
  const S = 512;
  const rng = mulberry32(2024);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#22262b';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#909090';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#6a6a6a';
  rc.x.fillRect(0, 0, S, S);
  const g = c.x.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, 'rgba(210,225,235,0.07)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.18)');
  c.x.fillStyle = g;
  c.x.fillRect(0, 0, S, S);
  const period = 64;
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i <= 8; i++) {
      let x = 32 + i * period + (j % 2) * 32;
      if (x > S + 18) continue;
      x = x % S;
      const y = 32 + j * period;
      c.x.fillStyle = '#07090b';
      c.x.beginPath();
      c.x.arc(x, y, 17, 0, Math.PI * 2);
      c.x.fill();
      c.x.strokeStyle = 'rgba(150,165,178,0.26)';
      c.x.lineWidth = 2;
      c.x.beginPath();
      c.x.arc(x, y, 18.5, Math.PI * 0.15, Math.PI * 0.95);
      c.x.stroke();
      hc.x.fillStyle = '#3c3c3c';
      hc.x.beginPath();
      hc.x.arc(x, y, 21, 0, Math.PI * 2);
      hc.x.fill();
      hc.x.fillStyle = '#101010';
      hc.x.beginPath();
      hc.x.arc(x, y, 16, 0, Math.PI * 2);
      hc.x.fill();
      rc.x.fillStyle = '#303030';
      rc.x.beginPath();
      rc.x.arc(x, y, 17, 0, Math.PI * 2);
      rc.x.fill();
    }
  }
  c.x.strokeStyle = 'rgba(12,14,17,0.9)';
  c.x.lineWidth = 14;
  c.x.strokeRect(0, 0, S, S);
  hc.x.strokeStyle = '#5a5a5a';
  hc.x.lineWidth = 14;
  hc.x.strokeRect(0, 0, S, S);
  rivet(c.x, hc.x, 26, 26, 6);
  rivet(c.x, hc.x, S - 26, 26, 6);
  rivet(c.x, hc.x, 26, S - 26, 6);
  rivet(c.x, hc.x, S - 26, S - 26, 6);
  speckle(c.x, S, S, rng, 14, ['#0c0f12'], 6, 18, 0.1, 0.2);
  scratches(c.x, S, S, rng, 12, '#aab6bf', 0.06, 0.16, 10, 50);
  return finish(c, hc, rc, 3.2, aniso);
}

function buildCeiling(aniso) {
  const S = 512;
  const rng = mulberry32(5150);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#848d94';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#828282';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#7c7c7c';
  rc.x.fillRect(0, 0, S, S);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const x = i * 256;
      const y = j * 256;
      c.x.fillStyle = shade('#848d94', (rng() - 0.5) * 0.08);
      c.x.fillRect(x, y, 256, 256);
      groove(c.x, hc.x, x, y, 256, 256, 6);
      rivet(c.x, hc.x, x + 20, y + 20, 4);
      rivet(c.x, hc.x, x + 236, y + 20, 4);
      rivet(c.x, hc.x, x + 20, y + 236, 4);
      rivet(c.x, hc.x, x + 236, y + 236, 4);
    }
  }
  const vents = [40, 296];
  for (const ox of vents) {
    for (let sIdx = 0; sIdx < 7; sIdx++) {
      const y = 52 + sIdx * 26;
      if (y > 220 && y < 290) continue;
      c.x.fillStyle = '#262b30';
      rr(c.x, ox, y, 176, 11, 5);
      c.x.fill();
      c.x.fillStyle = 'rgba(190,205,214,0.18)';
      c.x.fillRect(ox + 4, y + 9, 168, 1.5);
      hc.x.fillStyle = '#2e2e2e';
      rr(hc.x, ox - 2, y - 2, 180, 15, 6);
      hc.x.fill();
      rc.x.fillStyle = '#666666';
      rr(rc.x, ox, y, 176, 11, 5);
      rc.x.fill();
    }
  }
  const ly = 236;
  const lh = 40;
  c.x.fillStyle = '#3a4147';
  c.x.fillRect(0, ly - 5, S, lh + 10);
  const lg = c.x.createLinearGradient(0, ly, 0, ly + lh);
  lg.addColorStop(0, '#eef6f9');
  lg.addColorStop(0.5, '#d9eaf0');
  lg.addColorStop(1, '#eef6f9');
  c.x.fillStyle = lg;
  c.x.fillRect(4, ly, S - 8, lh);
  softCore(c.x, S * 0.5, ly + lh / 2, 140, '#ffffff', 0.13);
  hc.x.fillStyle = '#5e5e5e';
  hc.x.fillRect(0, ly - 4, S, lh + 8);
  rc.x.fillStyle = '#484848';
  rc.x.fillRect(4, ly, S - 8, lh);
  speckle(c.x, S, S, rng, 14, ['#4c5258'], 5, 16, 0.07, 0.14);
  scratches(c.x, S, S, rng, 14, '#d7dee3', 0.06, 0.16, 10, 60);
  return finish(c, hc, rc, 2.2, aniso);
}

function hazardStripes(img, S, c1, c2, rng) {
  const a1 = rgbOf(c1);
  const a2 = rgbOf(c2);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const base = ((x + y) & 63) < 32 ? a1 : a2;
      const nz = (rng() - 0.5) * 14;
      const i = (y * S + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, base[0] + nz));
      img.data[i + 1] = Math.max(0, Math.min(255, base[1] + nz));
      img.data[i + 2] = Math.max(0, Math.min(255, base[2] + nz));
      img.data[i + 3] = 255;
    }
  }
}

function buildHazard(aniso) {
  const S = 256;
  const rng = mulberry32(3141);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  const img = c.x.createImageData(S, S);
  hazardStripes(img, S, '#f7c948', '#0d0d0d', rng);
  c.x.putImageData(img, 0, 0);
  hc.x.fillStyle = '#828282';
  hc.x.fillRect(0, 0, S, S);
  const rg = rc.x.createImageData(S, S);
  hazardStripes(rg, S, '#585858', '#363636', mulberry32(2718));
  rc.x.putImageData(rg, 0, 0);
  for (let i = 0; i < 95; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = rnd(rng, 1.5, 5.5);
    if (rng() < 0.62) {
      c.x.fillStyle = 'rgba(112,116,120,0.85)';
      c.x.beginPath();
      c.x.arc(x, y, r, 0, Math.PI * 2);
      c.x.fill();
      hc.x.fillStyle = '#6c6c6c';
      hc.x.beginPath();
      hc.x.arc(x, y, r, 0, Math.PI * 2);
      hc.x.fill();
      rc.x.fillStyle = '#909090';
      rc.x.beginPath();
      rc.x.arc(x, y, r, 0, Math.PI * 2);
      rc.x.fill();
    } else {
      c.x.fillStyle = rng() < 0.5 ? 'rgba(247,201,72,0.75)' : 'rgba(13,13,13,0.8)';
      c.x.beginPath();
      c.x.arc(x, y, r * 0.7, 0, Math.PI * 2);
      c.x.fill();
    }
  }
  speckle(c.x, S, S, rng, 18, ['#4c4438'], 4, 14, 0.08, 0.18);
  speckle(rc.x, S, S, rng, 18, ['#a8a8a8'], 4, 14, 0.1, 0.2);
  return finish(c, hc, rc, 1.4, aniso);
}

function buildCrate(aniso) {
  const S = 512;
  const rng = mulberry32(8080);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  const base = pick(rng, ['#7a857b', '#7f8878', '#77828a']);
  c.x.fillStyle = base;
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#828282';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#828282';
  rc.x.fillRect(0, 0, S, S);
  c.x.fillStyle = shade(base, -0.06);
  c.x.fillRect(56, 56, S - 112, S - 112);
  hc.x.fillStyle = '#7a7a7a';
  hc.x.fillRect(60, 60, S - 120, S - 120);
  rc.x.fillStyle = shade('#828282', -0.05);
  rc.x.fillRect(58, 58, S - 116, S - 116);
  groove(c.x, hc.x, 52, 52, S - 104, S - 104, 6);
  c.x.fillStyle = shade(base, -0.16);
  c.x.fillRect(0, 0, S, 34);
  c.x.fillRect(0, S - 34, S, 34);
  c.x.fillRect(0, 0, 34, S);
  c.x.fillRect(S - 34, 0, 34, S);
  hc.x.fillStyle = '#a2a2a2';
  hc.x.fillRect(0, 0, S, 34);
  hc.x.fillRect(0, S - 34, S, 34);
  hc.x.fillRect(0, 0, 34, S);
  hc.x.fillRect(S - 34, 0, 34, S);
  hc.x.fillStyle = '#5e5e5e';
  hc.x.fillRect(34, 34, S - 68, 4);
  hc.x.fillRect(34, S - 38, S - 68, 4);
  hc.x.fillRect(34, 34, 4, S - 68);
  hc.x.fillRect(S - 38, 34, 4, S - 68);
  rc.x.fillStyle = '#909090';
  rc.x.fillRect(0, 0, S, 34);
  rc.x.fillRect(0, S - 34, S, 34);
  rc.x.fillRect(0, 0, 34, S);
  rc.x.fillRect(S - 34, 0, 34, S);
  for (const bx of [0, S - 70]) {
    for (const by of [0, S - 70]) {
      c.x.fillStyle = shade(base, -0.22);
      c.x.fillRect(bx, by, 70, 70);
      hc.x.fillStyle = '#b0b0b0';
      hc.x.fillRect(bx, by, 70, 70);
      rivet(c.x, hc.x, bx + 14, by + 14, 5);
      rivet(c.x, hc.x, bx + 56, by + 14, 5);
      rivet(c.x, hc.x, bx + 14, by + 56, 5);
      rivet(c.x, hc.x, bx + 56, by + 56, 5);
    }
  }
  for (let k = 70; k < S - 40; k += 74) {
    rivet(c.x, hc.x, k, 17, 4);
    rivet(c.x, hc.x, k, S - 17, 4);
    rivet(c.x, hc.x, 17, k, 4);
    rivet(c.x, hc.x, S - 17, k, 4);
  }
  const px = 126;
  const py = 128;
  const pw = 260;
  const ph = 150;
  c.x.fillStyle = '#ccd3d6';
  c.x.fillRect(px, py, pw, ph);
  c.x.strokeStyle = 'rgba(30,36,40,0.85)';
  c.x.lineWidth = 3;
  c.x.strokeRect(px, py, pw, ph);
  hc.x.fillStyle = '#949494';
  hc.x.fillRect(px, py, pw, ph);
  rc.x.fillStyle = '#565656';
  rc.x.fillRect(px, py, pw, ph);
  c.x.fillStyle = '#23282c';
  c.x.textAlign = 'left';
  c.x.textBaseline = 'alphabetic';
  c.x.font = 'bold 34px Consolas, monospace';
  c.x.fillText('KHIONE-7', px + 18, py + 44);
  c.x.font = 'bold 20px Consolas, monospace';
  c.x.fillText('// CARGA', px + 18, py + 74);
  let bxx = px + 18;
  while (bxx < px + pw - 24) {
    const bw = 1 + Math.floor(rng() * 4);
    if (rng() < 0.72) {
      c.x.fillStyle = 'rgba(20,24,26,0.9)';
      c.x.fillRect(bxx, py + 92, bw, 40);
      hc.x.fillStyle = 'rgba(50,50,50,0.9)';
      hc.x.fillRect(bxx, py + 92, bw, 40);
    }
    bxx += bw + 2;
  }
  c.x.fillStyle = '#ffb454';
  c.x.fillRect(px + pw - 44, py + 10, 30, 30);
  c.x.fillStyle = '#1c2024';
  c.x.font = 'bold 18px Consolas, monospace';
  c.x.fillText('07', px + pw - 37, py + 31);
  softCore(hc.x, 380, 400, 46, '#565656', 0.55);
  softCore(c.x, 380, 400, 46, '#3f4a42', 0.12);
  scratches(c.x, S, S, rng, 34, '#dfe5e8', 0.09, 0.24, 16, 100);
  scratches(rc.x, S, S, rng, 30, '#4c4c4c', 0.25, 0.45, 14, 80);
  speckle(c.x, S, S, rng, 18, ['#39413a', '#2c3330'], 6, 24, 0.07, 0.15);
  for (let i = 0; i < 6; i++) {
    drip(c.x, rng() * S, 34, rnd(rng, 30, 110), rnd(rng, 2, 4), '#22261f', 0.12);
  }
  return finish(c, hc, rc, 2.2, aniso);
}

function buildPipe(aniso) {
  const S = 256;
  const rng = mulberry32(6060);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#97a1a8';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#808080';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#6f6f6f';
  rc.x.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    const y = rng() * S;
    const a = rnd(rng, 0.03, 0.1) * (rng() < 0.5 ? 1 : -1);
    c.x.fillStyle = rng() < 0.5 ? rgba('#ffffff', a) : rgba('#2c343a', Math.abs(a));
    c.x.fillRect(0, y, S, rng() < 0.85 ? 1 : 2);
    rc.x.fillStyle = rng() < 0.5 ? rgba('#5a5a5a', Math.abs(a) * 1.6) : rgba('#8a8a8a', Math.abs(a) * 1.6);
    rc.x.fillRect(0, y, S, 1);
  }
  const bands = [64, 192];
  for (const bx of bands) {
    const x = bx - 13;
    c.x.fillStyle = '#7c868d';
    c.x.fillRect(x, 0, 26, S);
    c.x.fillStyle = 'rgba(25,30,35,0.55)';
    c.x.fillRect(x, 0, 3, S);
    c.x.fillRect(x + 23, 0, 3, S);
    c.x.fillStyle = 'rgba(220,230,238,0.25)';
    c.x.fillRect(x + 5, 0, 3, S);
    hc.x.fillStyle = '#b4b4b4';
    hc.x.fillRect(x, 0, 26, S);
    hc.x.fillStyle = '#6a6a6a';
    hc.x.fillRect(x, 0, 3, S);
    hc.x.fillRect(x + 23, 0, 3, S);
    rc.x.fillStyle = '#888888';
    rc.x.fillRect(x, 0, 26, S);
    for (let k = 0; k < 8; k++) {
      const yy = 16 + k * 32;
      c.x.fillStyle = '#59626a';
      c.x.beginPath();
      c.x.arc(bx, yy, 3, 0, Math.PI * 2);
      c.x.fill();
      hc.x.fillStyle = '#d2d2d2';
      hc.x.beginPath();
      hc.x.arc(bx, yy, 3, 0, Math.PI * 2);
      hc.x.fill();
    }
    for (let k = 0; k < 10; k++) {
      softCore(c.x, bx + rnd(rng, -16, 16), rnd(rng, 0, S), rnd(rng, 6, 18), '#8a5a33', rnd(rng, 0.15, 0.4));
      softCore(rc.x, bx + rnd(rng, -16, 16), rnd(rng, 0, S), rnd(rng, 6, 16), '#b4b4b4', 0.3);
    }
    drip(c.x, bx - 10, 0, rnd(rng, 60, 140), 3, '#7c4f28', 0.25);
    drip(c.x, bx + 8, 0, rnd(rng, 40, 100), 2, '#7c4f28', 0.2);
  }
  scratches(c.x, S, S, rng, 16, '#e4eaee', 0.08, 0.2, 20, 90);
  return finish(c, hc, rc, 2.0, aniso);
}

function buildDoor(aniso) {
  const S = 512;
  const rng = mulberry32(9090);
  const c = surf(S, S);
  const hc = surf(S, S);
  const rc = surf(S, S);
  c.x.fillStyle = '#95a0a8';
  c.x.fillRect(0, 0, S, S);
  hc.x.fillStyle = '#7e7e7e';
  hc.x.fillRect(0, 0, S, S);
  rc.x.fillStyle = '#767676';
  rc.x.fillRect(0, 0, S, S);
  const F = 46;
  c.x.fillStyle = '#7e8890';
  c.x.fillRect(0, 0, S, F);
  c.x.fillRect(0, S - F - 82, S, F);
  c.x.fillRect(0, 0, F, S - 82);
  c.x.fillRect(S - F, 0, F, S - 82);
  hc.x.fillStyle = '#a6a6a6';
  hc.x.fillRect(0, 0, S, F);
  hc.x.fillRect(0, S - F - 82, S, F);
  hc.x.fillRect(0, 0, F, S - 82);
  hc.x.fillRect(S - F, 0, F, S - 82);
  hc.x.fillStyle = '#585858';
  hc.x.fillRect(F, F, S - F * 2, 5);
  hc.x.fillRect(F, S - F - 87, S - F * 2, 5);
  hc.x.fillRect(F, F, 5, S - F * 2 - 82);
  hc.x.fillRect(S - F - 5, F, 5, S - F * 2 - 82);
  rc.x.fillStyle = '#8a8a8a';
  rc.x.fillRect(0, 0, S, F);
  rc.x.fillRect(0, S - F - 82, S, F);
  rc.x.fillRect(0, 0, F, S - 82);
  rc.x.fillRect(S - F, 0, F, S - 82);
  for (let k = 60; k < S - 40; k += 62) {
    rivet(c.x, hc.x, k, F / 2, 5);
    rivet(c.x, hc.x, k, S - F / 2 - 82, 5);
    rivet(c.x, hc.x, F / 2, k > 430 ? 380 : k, 5);
    rivet(c.x, hc.x, S - F / 2, k > 430 ? 380 : k, 5);
  }
  for (const ry of [176, 300]) {
    c.x.fillStyle = shade('#95a0a8', 0.12);
    c.x.fillRect(F + 10, ry, S - (F + 10) * 2, 22);
    c.x.fillStyle = 'rgba(255,255,255,0.28)';
    c.x.fillRect(F + 10, ry + 2, S - (F + 10) * 2, 3);
    c.x.fillStyle = 'rgba(20,26,30,0.35)';
    c.x.fillRect(F + 10, ry + 19, S - (F + 10) * 2, 3);
    hc.x.fillStyle = '#b0b0b0';
    hc.x.fillRect(F + 10, ry, S - (F + 10) * 2, 22);
    hc.x.fillStyle = '#666666';
    hc.x.fillRect(F + 10, ry + 22, S - (F + 10) * 2, 4);
    rc.x.fillStyle = '#5f5f5f';
    rc.x.fillRect(F + 10, ry, S - (F + 10) * 2, 22);
  }
  c.x.fillStyle = '#6d767e';
  c.x.fillRect(S / 2 - 15, F + 8, 30, S - F * 2 - 98);
  c.x.fillStyle = 'rgba(235,242,246,0.2)';
  c.x.fillRect(S / 2 - 11, F + 8, 4, S - F * 2 - 98);
  hc.x.fillStyle = '#a0a0a0';
  hc.x.fillRect(S / 2 - 15, F + 8, 30, S - F * 2 - 98);
  rc.x.fillStyle = '#848484';
  rc.x.fillRect(S / 2 - 15, F + 8, 30, S - F * 2 - 98);
  for (const sy of [216, 262]) {
    rivet(c.x, hc.x, S / 2, sy, 5);
  }
  c.x.fillStyle = 'rgba(40,48,54,0.4)';
  c.x.font = 'bold 46px Consolas, monospace';
  c.x.textAlign = 'center';
  c.x.textBaseline = 'middle';
  c.x.fillText('AIRLOCK', S / 2, 122);
  hc.x.fillStyle = 'rgba(88,88,88,0.85)';
  hc.x.font = 'bold 46px Consolas, monospace';
  hc.x.fillText('AIRLOCK', S / 2, 122);
  c.x.fillStyle = '#b6bec4';
  c.x.fillRect(S / 2 - 52, 356, 104, 34);
  c.x.strokeStyle = 'rgba(30,34,38,0.8)';
  c.x.lineWidth = 2;
  c.x.strokeRect(S / 2 - 52, 356, 104, 34);
  c.x.fillStyle = '#2e3438';
  c.x.font = 'bold 20px Consolas, monospace';
  c.x.fillText('E-07', S / 2, 374);
  hc.x.fillStyle = '#969696';
  hc.x.fillRect(S / 2 - 52, 356, 104, 34);
  c.x.fillStyle = '#9aa4ad';
  c.x.fillRect(0, S - 82, S, 82);
  hc.x.fillStyle = '#808080';
  hc.x.fillRect(0, S - 82, S, 82);
  rc.x.fillStyle = '#686868';
  rc.x.fillRect(0, S - 82, S, 82);
  c.x.strokeStyle = 'rgba(24,28,32,0.7)';
  c.x.lineWidth = 3;
  c.x.beginPath();
  c.x.moveTo(0, S - 84);
  c.x.lineTo(S, S - 84);
  c.x.stroke();
  scratches(c.x, S, S, rng, 26, '#dde4e8', 0.08, 0.22, 14, 90);
  for (let i = 0; i < 6; i++) {
    softCore(c.x, rnd(rng, 0, 160), S - rnd(rng, 90, 170), rnd(rng, 20, 50), '#2f2c26', 0.12);
  }
  speckle(rc.x, S, S, rng, 12, '#9a9a9a', 6, 20, 0.1, 0.2);
  return finish(c, hc, rc, 2.2, aniso);
}

function softBlob(ctx, x0, y0, r, color, a) {
  const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.7, rgba(color, a * 0.95));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x0, y0, r, 0, Math.PI * 2);
  ctx.fill();
}

function landClusterData(cx, cy, rng, scale) {
  const main = scale * rnd(rng, 26, 60);
  const n = 4 + Math.floor(rng() * 5);
  const blobs = [[cx, cy, main]];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = main * rnd(rng, 0.5, 1.6);
    blobs.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.65, main * rnd(rng, 0.35, 0.75)]);
  }
  return blobs;
}

function paintLand(ctx, blobs, dx) {
  for (const b of blobs) softBlob(ctx, b[0] + dx, b[1], b[2], '#4f7d43', 0.92);
  for (const b of blobs) softBlob(ctx, b[0] + dx + ((b[0] % 7) - 3), b[1] + ((b[1] % 5) - 2), b[2] * 0.55, '#7c6a41', 0.5);
  for (const b of blobs) softBlob(ctx, b[0] + dx - (b[0] % 9), b[1] - (b[1] % 6), b[2] * 0.4, '#39683c', 0.55);
}

function buildEarthSurface(aniso) {
  const W = 1024;
  const H = 512;
  const rng = mulberry32(9021);
  const s = surf(W, H);
  s.x.fillStyle = '#0a2f63';
  s.x.fillRect(0, 0, W, H);
  for (let i = 0; i < 34; i++) {
    softCore(s.x, rng() * W, rng() * H, rnd(rng, 60, 220), rng() < 0.5 ? '#0e4a8f' : '#07244d', rnd(rng, 0.15, 0.3));
  }
  softCore(s.x, 300, 256, 420, '#bfe3ff', 0.05);
  softCore(s.x, 620, 300, 300, '#bfe3ff', 0.04);
  for (let k = 0; k < 15; k++) {
    const blobs = landClusterData(rnd(rng, 50, W - 50), rnd(rng, 80, H - 80), rng, rnd(rng, 0.8, 1.5));
    paintLand(s.x, blobs, 0);
    paintLand(s.x, blobs, -W);
    paintLand(s.x, blobs, W);
  }
  const capT = s.x.createLinearGradient(0, 0, 0, 64);
  capT.addColorStop(0, 'rgba(238,243,246,0.98)');
  capT.addColorStop(0.6, 'rgba(238,243,246,0.85)');
  capT.addColorStop(1, 'rgba(238,243,246,0)');
  s.x.fillStyle = capT;
  s.x.fillRect(0, 0, W, 64);
  const capB = s.x.createLinearGradient(0, H - 64, 0, H);
  capB.addColorStop(0, 'rgba(238,243,246,0)');
  capB.addColorStop(0.4, 'rgba(238,243,246,0.85)');
  capB.addColorStop(1, 'rgba(238,243,246,0.98)');
  s.x.fillStyle = capB;
  s.x.fillRect(0, H - 64, W, 64);
  for (let i = 0; i < 46; i++) {
    softCore(s.x, rng() * W, rnd(rng, 34, 74), rnd(rng, 14, 40), '#eef3f6', rnd(rng, 0.4, 0.85));
    softCore(s.x, rng() * W, H - rnd(rng, 34, 74), rnd(rng, 14, 40), '#eef3f6', rnd(rng, 0.4, 0.85));
  }
  const tg = s.x.createLinearGradient(W * 0.55, 0, W, 0);
  tg.addColorStop(0, 'rgba(3,8,20,0)');
  tg.addColorStop(1, 'rgba(3,8,20,0.58)');
  s.x.fillStyle = tg;
  s.x.fillRect(0, 0, W, H);
  const rg2 = s.x.createRadialGradient(W * 1.02, H * 0.5, W * 0.05, W * 1.02, H * 0.5, W * 0.62);
  rg2.addColorStop(0, 'rgba(1,3,10,0.5)');
  rg2.addColorStop(1, 'rgba(1,3,10,0)');
  s.x.fillStyle = rg2;
  s.x.fillRect(0, 0, W, H);
  const lg = s.x.createRadialGradient(W * 0.22, H * 0.48, 10, W * 0.22, H * 0.48, W * 0.4);
  lg.addColorStop(0, 'rgba(190,225,255,0.10)');
  lg.addColorStop(1, 'rgba(190,225,255,0)');
  s.x.fillStyle = lg;
  s.x.fillRect(0, 0, W, H);
  speckle(s.x, W, H, rng, 20, ['#0a2f63', '#0e4a8f'], 10, 40, 0.04, 0.08);
  return tex(s.c, true, aniso);
}

function puff(ctx, x0, y0, r, stretch, a) {
  ctx.save();
  ctx.translate(x0, y0);
  ctx.scale(stretch, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(255,255,255,' + a + ')');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

function cloudSystemData(sx, sy, rng) {
  const puffs = [];
  let px = sx;
  let py = sy;
  let ang = rng() * Math.PI * 2;
  const n = 7 + Math.floor(rng() * 7);
  for (let i = 0; i < n; i++) {
    puffs.push([px, py, rnd(rng, 12, 38), rnd(rng, 1.6, 2.4), rnd(rng, 0.08, 0.17)]);
    ang += rnd(rng, -0.55, 0.55);
    const d = rnd(rng, 16, 32);
    px += Math.cos(ang) * d;
    py += Math.sin(ang) * d * 0.5;
  }
  puffs.push([px, py, 12, 4.2, 0.06]);
  return puffs;
}

function paintPuffs(ctx, puffs, dx) {
  for (const p of puffs) puff(ctx, p[0] + dx, p[1], p[2], p[3], p[4]);
}

function buildEarthClouds(aniso) {
  const W = 1024;
  const H = 512;
  const rng = mulberry32(4467);
  const s = surf(W, H);
  const all = [];
  for (let k = 0; k < 16; k++) {
    const sys = cloudSystemData(rnd(rng, 0, W), rnd(rng, 70, H - 70), rng);
    for (const p of sys) all.push(p);
  }
  for (let i = 0; i < 40; i++) {
    const y = rnd(rng, 6, 54);
    all.push([rng() * W, y, rnd(rng, 10, 24), 3.2, 0.05]);
    all.push([rng() * W, H - y, rnd(rng, 10, 24), 3.2, 0.05]);
  }
  for (const dx of [-W, 0, W]) paintPuffs(s.x, all, dx);
  return tex(s.c, true, aniso);
}

function drawTelemetry(x, w, h, t) {
  x.fillStyle = '#04121c';
  x.fillRect(0, 0, w, h);
  const blink = Math.sin(t * 5) > -0.3 ? 1 : 0.3;
  x.fillStyle = 'rgba(87,217,255,' + blink + ')';
  x.font = 'bold ' + Math.max(12, h * 0.055) + 'px Consolas, monospace';
  x.textAlign = 'left';
  x.textBaseline = 'top';
  x.fillText('SYS//TELEMETRIA', w * 0.04, h * 0.04);
  x.fillStyle = '#ffb454';
  x.fillRect(w * 0.04, h * 0.115, w * 0.92, 2);
  const rowH = h * 0.05;
  const rows = Math.floor((h * 0.74) / rowH);
  x.font = Math.max(9, h * 0.035) + 'px Consolas, monospace';
  const off = Math.floor(t * 3);
  for (let ci = 0; ci < 4; ci++) {
    const cx = w * 0.05 + ci * w * 0.135;
    for (let r = 0; r < rows; r++) {
      const idx = ci * 57 + (r + off) * 131;
      const v = Math.floor(hash1(idx) * 65536).toString(16).toUpperCase().padStart(4, '0');
      x.fillStyle = hash1(idx + 7) > 0.85 ? 'rgba(255,180,84,0.85)' : 'rgba(87,217,255,' + (0.3 + 0.4 * hash1(idx + 13)) + ')';
      x.fillText(v, cx, h * 0.155 + r * rowH);
    }
  }
  const bx = w * 0.64;
  const bw = w * 0.3;
  x.font = Math.max(8, h * 0.028) + 'px Consolas, monospace';
  for (let i = 0; i < 6; i++) {
    const by = h * 0.17 + i * h * 0.115;
    const lv = 0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7);
    x.fillStyle = 'rgba(140,220,245,0.75)';
    x.fillText('CH' + i + ' ' + Math.round(lv * 100) + '%', bx, by - h * 0.032);
    x.strokeStyle = 'rgba(87,217,255,0.35)';
    x.lineWidth = 1;
    x.strokeRect(bx, by, bw, h * 0.045);
    x.fillStyle = lv > 0.86 ? '#ffb454' : '#57d9ff';
    x.fillRect(bx + 2, by + 2, (bw - 4) * lv, h * 0.045 - 4);
  }
  x.fillStyle = 'rgba(120,200,235,0.85)';
  x.font = Math.max(10, h * 0.035) + 'px Consolas, monospace';
  x.fillText('UPLINK >> ' + (9.6 + 2.2 * Math.sin(t * 0.37)).toFixed(1) + ' Mb/s', w * 0.04, h * 0.93);
}

function drawWaveform(x, w, h, t) {
  x.fillStyle = '#04121c';
  x.fillRect(0, 0, w, h);
  const gs = Math.max(24, w / 16);
  x.strokeStyle = 'rgba(87,217,255,0.13)';
  x.lineWidth = 1;
  x.beginPath();
  for (let gx = gs; gx < w; gx += gs) {
    x.moveTo(gx, 0);
    x.lineTo(gx, h);
  }
  for (let gy = gs; gy < h; gy += gs) {
    x.moveTo(0, gy);
    x.lineTo(w, gy);
  }
  x.stroke();
  x.strokeStyle = 'rgba(87,217,255,0.3)';
  x.beginPath();
  x.moveTo(0, h * 0.52);
  x.lineTo(w, h * 0.52);
  x.stroke();
  const mid = h * 0.52;
  const amp = h * 0.22;
  for (let pass = 0; pass < 2; pass++) {
    x.strokeStyle = pass === 0 ? 'rgba(87,217,255,0.16)' : '#9feaff';
    x.lineWidth = pass === 0 ? 6 : 1.8;
    x.beginPath();
    for (let px = 0; px <= w; px += 3) {
      const yy = mid + amp * (Math.sin(px * 0.045 + t * 3) + 0.5 * Math.sin(px * 0.021 - t * 1.9) + 0.25 * Math.sin(px * 0.09 + t * 5.2)) / 1.75;
      if (px === 0) x.moveTo(px, yy);
      else x.lineTo(px, yy);
    }
    x.stroke();
  }
  x.fillStyle = '#ffb454';
  x.font = 'bold ' + Math.max(14, h * 0.09) + 'px Consolas, monospace';
  x.textAlign = 'right';
  x.textBaseline = 'top';
  x.fillText((2.4 * (0.6 + 0.4 * Math.sin(t * 0.6))).toFixed(2) + ' kHz', w * 0.96, h * 0.05);
  x.fillStyle = 'rgba(140,220,245,0.8)';
  x.font = Math.max(9, h * 0.035) + 'px Consolas, monospace';
  x.textAlign = 'left';
  x.fillText('OSC-01 CH-A   TRIG AUTO', w * 0.04, h * 0.05);
}

function drawStatus(x, w, h, t) {
  x.fillStyle = '#04121c';
  x.fillRect(0, 0, w, h);
  x.textBaseline = 'top';
  x.fillStyle = '#57d9ff';
  x.font = 'bold ' + Math.max(11, h * 0.05) + 'px Consolas, monospace';
  x.textAlign = 'left';
  x.fillText('ESTADO DE SUBSISTEMAS', w * 0.05, h * 0.05);
  x.textAlign = 'right';
  x.fillStyle = '#ffb454';
  x.fillText('T+ ' + clockStr(t), w * 0.95, h * 0.05);
  x.strokeStyle = 'rgba(87,217,255,0.25)';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(w * 0.05, h * 0.14);
  x.lineTo(w * 0.95, h * 0.14);
  x.stroke();
  const names = ['OXY GEN', 'THERMAL', 'COMMS', 'GYRO SCOPE', 'POWER GRID', 'HULL SEAL', 'AIRLOCK E-07', 'NAV CORE'];
  const fs = Math.max(10, h * 0.042);
  x.font = fs + 'px Consolas, monospace';
  for (let i = 0; i < names.length; i++) {
    const y = h * 0.18 + i * h * 0.094;
    const st = hash1(i * 13.7 + Math.floor(t / 4));
    const alert = st >= 0.85;
    const visible = !alert || Math.sin(t * 8) > -0.2;
    const col = alert ? '#ffb454' : st < 0.55 ? '#46e07f' : '#57d9ff';
    const label = alert ? 'ALERTA' : st < 0.55 ? 'OK' : 'NOMINAL';
    if (visible) {
      x.fillStyle = col;
      x.fillRect(w * 0.05, y + fs * 0.3, fs * 0.55, fs * 0.55);
    }
    x.fillStyle = 'rgba(200,230,245,0.85)';
    x.textAlign = 'left';
    x.fillText(names[i], w * 0.09, y);
    x.fillStyle = visible ? col : 'rgba(255,180,84,0.18)';
    x.textAlign = 'right';
    x.fillText(label, w * 0.95, y);
    x.strokeStyle = 'rgba(87,217,255,0.09)';
    x.beginPath();
    x.moveTo(w * 0.05, y + fs * 1.55);
    x.lineTo(w * 0.95, y + fs * 1.55);
    x.stroke();
  }
}

function drawMap(x, w, h, t) {
  x.fillStyle = '#04121c';
  x.fillRect(0, 0, w, h);
  const gs = Math.max(20, w / 20);
  x.strokeStyle = 'rgba(87,217,255,0.08)';
  x.lineWidth = 1;
  x.beginPath();
  for (let gx = gs; gx < w; gx += gs) {
    x.moveTo(gx, 0);
    x.lineTo(gx, h);
  }
  for (let gy = gs; gy < h; gy += gs) {
    x.moveTo(0, gy);
    x.lineTo(w, gy);
  }
  x.stroke();
  const rooms = [
    [0.06, 0.40, 0.16, 0.20, 'DOCK'],
    [0.28, 0.36, 0.20, 0.28, 'HAB'],
    [0.54, 0.30, 0.18, 0.22, 'LAB'],
    [0.78, 0.34, 0.16, 0.30, 'REACTOR'],
    [0.30, 0.70, 0.22, 0.18, 'CARGO'],
    [0.56, 0.62, 0.14, 0.16, 'CPU']
  ];
  const ctr = (r) => [(r[0] + r[2] / 2) * w, (r[1] + r[3] / 2) * h];
  const links = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 2]];
  x.strokeStyle = 'rgba(87,217,255,0.5)';
  x.setLineDash([6, 4]);
  x.lineWidth = 1.5;
  x.beginPath();
  for (const L of links) {
    const a = ctr(rooms[L[0]]);
    const b = ctr(rooms[L[1]]);
    x.moveTo(a[0], a[1]);
    x.lineTo(b[0], b[1]);
  }
  x.stroke();
  x.setLineDash([]);
  x.font = Math.max(9, h * 0.04) + 'px Consolas, monospace';
  x.textAlign = 'left';
  x.textBaseline = 'bottom';
  for (const r of rooms) {
    x.fillStyle = 'rgba(87,217,255,0.06)';
    x.fillRect(r[0] * w, r[1] * h, r[2] * w, r[3] * h);
    x.strokeStyle = 'rgba(87,217,255,0.85)';
    x.lineWidth = 2;
    x.strokeRect(r[0] * w, r[1] * h, r[2] * w, r[3] * h);
    x.fillStyle = 'rgba(160,225,250,0.9)';
    x.fillText(r[4], r[0] * w + 4, r[1] * h - 3);
  }
  const route = [0, 1, 4, 5, 2, 3];
  const segs = [];
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = ctr(rooms[route[i]]);
    const b = ctr(rooms[route[i + 1]]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push([a, b, total, total + len]);
    total += len;
  }
  const u = (((t * 0.06) % 1) + 1) % 1 * total;
  let pos = segs[segs.length - 1][1];
  for (const sg of segs) {
    if (u >= sg[2] && u <= sg[3]) {
      const f = (u - sg[2]) / (sg[3] - sg[2] || 1);
      pos = [sg[0][0] + (sg[1][0] - sg[0][0]) * f, sg[0][1] + (sg[1][1] - sg[0][1]) * f];
      break;
    }
  }
  softDot(x, pos[0], pos[1], 16, '#57d9ff', 0.22 + 0.12 * Math.sin(t * 6));
  x.fillStyle = '#9feaff';
  x.beginPath();
  x.arc(pos[0], pos[1], 4 + Math.sin(t * 6), 0, Math.PI * 2);
  x.fill();
  x.textBaseline = 'top';
  x.textAlign = 'right';
  x.fillStyle = 'rgba(255,180,84,0.9)';
  x.fillText('ESTACION KHIONE // PLANO', w * 0.96, h * 0.93);
}

function screenFX(x, w, h, t) {
  x.fillStyle = 'rgba(0,0,0,0.09)';
  for (let y = 0; y < h; y += 3) x.fillRect(0, y, w, 1);
  const vg = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(2,8,16,0.42)');
  x.fillStyle = vg;
  x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(87,217,255,0.25)';
  x.lineWidth = 2;
  x.strokeRect(1, 1, w - 2, h - 2);
  x.fillStyle = 'rgba(160,240,255,' + 0.04 * Math.abs(Math.sin(t * 23)) + ')';
  x.fillRect(0, 0, w, h);
}

let stationCache = null;

export function createAllTextures(renderer) {
  if (stationCache) return stationCache;
  const aniso = resolveAniso(renderer);
  stationCache = {
    wall: buildWall(aniso),
    wallDark: buildWallDark(aniso),
    floor: buildFloor(aniso),
    grate: buildGrate(aniso),
    ceiling: buildCeiling(aniso),
    hazard: buildHazard(aniso),
    crate: buildCrate(aniso),
    pipe: buildPipe(aniso),
    door: buildDoor(aniso)
  };
  return stationCache;
}

let earthCache = null;

export function createEarthTextures(renderer) {
  if (earthCache) return earthCache;
  const aniso = resolveAniso(renderer);
  earthCache = {
    surface: buildEarthSurface(aniso),
    clouds: buildEarthClouds(aniso)
  };
  return earthCache;
}

let starCache = null;

export function createStarfieldTexture(renderer) {
  if (starCache) return starCache;
  const s = surf(64, 64);
  const g = s.x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.62, 'rgba(214,232,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  s.x.fillStyle = g;
  s.x.fillRect(0, 0, 64, 64);
  starCache = tex(s.c, true, resolveAniso(renderer));
  return starCache;
}

export function createAnimatedScreen(width, height, variant) {
  const known = ['telemetry', 'waveform', 'status', 'map'];
  if (known.indexOf(variant) === -1) {
    console.warn('textures: variante de pantalla desconocida, usando status');
    variant = 'status';
  }
  const s = surf(width || 256, height || 192);
  const texture = new THREE.CanvasTexture(s.c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const drawers = { telemetry: drawTelemetry, waveform: drawWaveform, status: drawStatus, map: drawMap };
  let lastT = -1;
  function update(tSeconds) {
    const tt = tSeconds || 0;
    if (tt - lastT < 0.1 && lastT >= 0) return;
    lastT = tt;
    drawers[variant](s.x, s.c.width, s.c.height, tt);
    screenFX(s.x, s.c.width, s.c.height, tt);
    texture.needsUpdate = true;
  }
  update(0);
  return { texture, update };
}
