// Tum dokular calisma aninda canvas ile uretilir; dis dosya yok.
import * as THREE from 'three';
import { rng } from './geo.js';

export function tex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function noise(g, w, h, amt, seed = 1) {
  const r = rng(seed), d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const n = (r() - 0.5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n; }
  g.putImageData(d, 0, 0);
}
function blotches(g, w, h, n, col, rmin, rmax, seed) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = rmin + r() * (rmax - rmin);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox < -s || x + ox > w + s || y + oy < -s || y + oy > h + s) continue;
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, s); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + ox - s, y + oy - s, 2 * s, 2 * s);
    }
  }
}
export function normalFrom(t, strength = 2) {
  const src = t.image, w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data;
  const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  return tex(w, h, g => {
    const d = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d.data[i] = (dx / l * .5 + .5) * 255; d.data[i + 1] = (-dy / l * .5 + .5) * 255; d.data[i + 2] = (1 / l * .5 + .5) * 255; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  }, { srgb: false });
}

export const asphalt = () => tex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#757476'; g.fillRect(0, 0, w, h);
  blotches(g, w, h, 40, 'rgba(30,30,34,.08)', 60, 220, 3); blotches(g, w, h, 30, 'rgba(160,158,152,.06)', 50, 200, 4);
  noise(g, w, h, 40, 5);
  const r = rng(8); g.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(26,26,28,.55)'; g.beginPath(); let x = r() * w, y = r() * h, a = r() * 6.3; g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (r() - .5) * 1.1; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); } g.stroke(); }
});
export const wear = () => tex(128, 8, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  for (const c of [0.27, 0.73]) { const gr = g.createLinearGradient((c - .17) * w, 0, (c + .17) * w, 0); gr.addColorStop(0, 'rgba(22,22,25,0)'); gr.addColorStop(.5, 'rgba(22,22,25,.34)'); gr.addColorStop(1, 'rgba(22,22,25,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
});
export const paint = () => tex(256, 256, (g, w, h) => { g.fillStyle = '#eceae2'; g.fillRect(0, 0, w, h); blotches(g, w, h, 60, 'rgba(110,110,108,.30)', 6, 40, 21); noise(g, w, h, 26, 22); });
export const paver = () => tex(512, 512, (g, w, h) => {
  const r = rng(11), s = 64; g.fillStyle = '#77746d'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 158 + r() * 26; g.fillStyle = `rgb(${v},${v - 4},${v - 13})`; g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4); }
  blotches(g, w, h, 24, 'rgba(50,46,40,.16)', 20, 90, 12); noise(g, w, h, 20, 13);
});
export const grass = () => tex(512, 512, (g, w, h) => {
  g.fillStyle = '#62793c'; g.fillRect(0, 0, w, h); blotches(g, w, h, 60, 'rgba(128,136,62,.12)', 20, 110, 31); blotches(g, w, h, 60, 'rgba(38,62,26,.10)', 20, 90, 32);
  const r = rng(33); for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() < .5 ? 'rgba(146,164,86,.35)' : 'rgba(36,58,22,.35)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 4, y - 3 - r() * 5); g.stroke(); }
});
export const leaves = () => tex(256, 256, (g, w, h) => {
  const r = rng(41); g.clearRect(0, 0, w, h);
  for (let i = 0; i < 230; i++) {
    const a = r() * 6.3, d = Math.sqrt(r()) * 108, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, k = r();
    g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.fillStyle = `rgb(${70 + k * 74},${98 + k * 66},${38 + k * 30})`; g.beginPath(); g.ellipse(0, 0, 13, 6.5, 0, 0, 6.3); g.fill(); g.restore();
  }
}, { repeat: false });

// Cephe: 4 aks x 4 kat. 1 ve 2. akslar balkon kapisi.
const STYLES = [
  { wall: '#e6d8bd', trim: '#f6f0e2', band: '#cdb993' }, { wall: '#d9a98a', trim: '#f3e7da', band: '#c08a69' },
  { wall: '#c9d0cf', trim: '#f4f6f5', band: '#9fabac' }, { wall: '#e9e5dc', trim: '#ffffff', band: '#8f6a55' },
  { wall: '#d8c56f', trim: '#f8f2d8', band: '#b8a251' }, { wall: '#a9b8a0', trim: '#eef2e8', band: '#869a7c' },
];
export const facadeCount = STYLES.length;
export function facade(k) {
  const st = STYLES[k], S = 256, N = 4, r0 = rng(100 + k), seeds = Array.from({ length: 16 }, () => r0());
  const layout = (g, glass, frame, extra) => {
    for (let f = 0; f < N; f++) for (let b = 0; b < N; b++) {
      const x = b * S, y = f * S, door = b === 1 || b === 2, rr = seeds[f * 4 + b];
      const [wx, wy, ww, wh] = door ? [44, 34, 168, 212] : [58, 62, 140, 124];
      frame(g, x + wx, y + wy, ww, wh); const n = door ? 3 : 2, gw = (ww - 8 * (n + 1)) / n;
      for (let i = 0; i < n; i++) glass(g, x + wx + 8 + i * (gw + 8), y + wy + 8, gw, wh - 16, rr, i);
      extra && extra(g, x, y, b, f, rr, door);
    }
  };
  const map = tex(S * N, S * N, (g, w, h) => {
    g.fillStyle = st.wall; g.fillRect(0, 0, w, h); blotches(g, w, h, 40, 'rgba(80,66,48,.10)', 40, 200, 200 + k);
    for (let f = 0; f < N; f++) { g.fillStyle = st.band; g.fillRect(0, f * S, w, 18); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, f * S + 18, w, 5); }
    layout(g, (g, x, y, w, h, rr, i) => {
      const gr = g.createLinearGradient(x, y, x + w * .6, y + h); gr.addColorStop(0, '#3c4a55'); gr.addColorStop(.5, '#232c33'); gr.addColorStop(1, '#171d22'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      if (rr > .35) { g.fillStyle = rr > .7 ? 'rgba(236,228,208,.62)' : 'rgba(206,200,190,.45)'; g.fillRect(x, y, w * (i ? .5 : .75), h); g.fillStyle = 'rgba(90,80,64,.18)'; for (let q = 0; q < w * .7; q += 7) g.fillRect(x + q, y, 2, h); }
      if (rr < .2) { g.fillStyle = '#d6d1c4'; g.fillRect(x, y, w, h * .55); g.fillStyle = 'rgba(0,0,0,.13)'; for (let q = 0; q < h * .55; q += 6) g.fillRect(x, y + q, w, 1.5); }
    }, (g, x, y, w, h) => { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 4, y - 2, w + 10, h + 10); g.fillStyle = st.trim; g.fillRect(x, y, w, h); g.fillRect(x - 8, y + h, w + 16, 8); },
      (g, x, y, b, f, rr, door) => {
        if (!door && rr > .55) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 82, y + 204, 88, 42); g.fillStyle = '#e4e4e0'; g.fillRect(x + 78, y + 198, 88, 42); g.fillStyle = '#9b9d9c'; g.beginPath(); g.arc(x + 106, y + 219, 17, 0, 6.3); g.fill(); }
      });
    noise(g, w, h, 12, 300 + k);
  });
  const rough = tex(512, 512, g => {
    g.scale(.5, .5); g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, 1024, 1024);
    layout(g, (g, x, y, w, h) => { g.fillStyle = 'rgb(0,28,0)'; g.fillRect(x, y, w, h); }, (g, x, y, w, h) => { g.fillStyle = 'rgb(0,110,0)'; g.fillRect(x, y, w, h); });
  }, { srgb: false });
  return new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, envMapIntensity: 1.1 });
}

const SHOPS = [['ÖZLEM FIRIN', '#a5342a', '#ffe9c0'], ['HAYAT ECZANESİ', '#f4f4f1', '#c0161f'], ['ANADOLU MARKET', '#1d5b38', '#ffffff'], ['LEZZET KEBAP', '#e0a516', '#4a1508'],
  ['GÜVEN EMLAK', '#1f4a7c', '#ffffff'], ['BERBER KEMAL', '#22262b', '#e8c56a'], ['ÇİÇEK KIRTASİYE', '#d9622b', '#ffffff']];
export const shops = () => tex(2048, 1024, (g) => {
  const r = rng(77);
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 512, y = (i >> 3 ? 1 : Math.floor(i / 4)) * 512; g.fillStyle = '#b9b1a3'; g.fillRect(x, y, 512, 512);
    if (i === 7) { // dolu cephe / garaj
      g.fillStyle = '#a89f90'; g.fillRect(x, y, 512, 512); g.fillStyle = '#8d8578'; g.fillRect(x, y + 420, 512, 92); g.fillStyle = '#6a7076'; g.fillRect(x + 110, y + 130, 290, 382); g.fillStyle = 'rgba(0,0,0,.2)'; for (let q = 0; q < 382; q += 22) g.fillRect(x + 110, y + 130 + q, 290, 4); continue;
    }
    const [name, bg, fg] = SHOPS[i];
    g.fillStyle = '#2b2f33'; g.fillRect(x + 14, y + 130, 484, 382);
    const gr = g.createLinearGradient(x, y + 130, x, y + 512); gr.addColorStop(0, '#6a6250'); gr.addColorStop(.5, '#8a7a5a'); gr.addColorStop(1, '#4a4238'); g.fillStyle = gr;
    for (const [a, b] of [[24, 140], [176, 158], [346, 142]]) g.fillRect(x + a, y + 142, b, 350);
    for (const a0 of [30, 352]) for (let f = 0; f < 5; f++) { const yy = y + 226 + f * 56; g.fillStyle = 'rgba(40,34,26,.8)'; g.fillRect(x + a0 - 4, yy, 134, 5); const hue = r() * 360; let a = a0; while (a < a0 + 122) { const s = 7 + r() * 9, hh = 16 + r() * 20; g.fillStyle = `hsl(${hue + r() * 50},${18 + r() * 26}%,${34 + r() * 30}%)`; g.fillRect(x + a, yy - hh, s, hh); a += s + 1.5; } }
    g.fillStyle = 'rgba(210,228,240,.14)'; g.beginPath(); g.moveTo(x + 60, y + 142); g.lineTo(x + 200, y + 142); g.lineTo(x + 60, y + 480); g.fill();
    g.fillStyle = bg; g.fillRect(x + 6, y + 34, 500, 88); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(x + 6, y + 34, 500, 88);
    g.fillStyle = fg; g.font = '800 50px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, x + 256, y + 80, 470);
  }
}, { repeat: false });

// Trafik levhalari atlasi (4x4). Her hucre 256px.
export const SIGN = { stop: 0, yield: 1, s50: 2, ped: 3, round: 4, hill: 5, park: 6, light: 7, back: 8, keep: 9, noentry: 10, exam: 11, pedWarn: 12 };
export const signs = () => tex(1024, 1024, g => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128); f(); g.restore(); };
  const poly = (n, r, rot) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * 2 * Math.PI / n; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
  const circ = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); };
  const tri = (up) => { const k = up ? -Math.PI / 2 : Math.PI / 2; g.lineJoin = 'round'; poly(3, 112, k); g.strokeStyle = '#c8141d'; g.fillStyle = '#fff'; g.lineWidth = 24; g.fill(); g.stroke(); };
  const man = (s, c) => { g.save(); g.scale(s, s); g.fillStyle = c; g.strokeStyle = c; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.arc(4, -52, 11, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(2, -36); g.lineTo(-2, 4); g.lineTo(-22, 44); g.moveTo(-2, 4); g.lineTo(18, 22); g.lineTo(26, 46); g.moveTo(0, -30); g.lineTo(-22, -8); g.moveTo(2, -30); g.lineTo(24, -12); g.stroke(); g.restore(); };
  cell(0, () => { poly(8, 124, Math.PI / 8); g.fillStyle = '#fff'; g.fill(); poly(8, 114, Math.PI / 8); g.fillStyle = '#c4121b'; g.fill(); g.fillStyle = '#fff'; g.font = '800 88px Arial'; g.fillText('DUR', 0, 6, 190); });
  cell(1, () => { g.translate(0, -22); tri(false); });
  cell(2, () => { circ(122, '#c8141d'); circ(94, '#fff'); g.fillStyle = '#111'; g.font = '800 116px Arial'; g.fillText('50', 0, 8); });
  cell(3, () => { g.fillStyle = '#fff'; g.fillRect(-120, -120, 240, 240); g.fillStyle = '#1454a8'; g.fillRect(-112, -112, 224, 224); g.beginPath(); g.moveTo(0, -98); g.lineTo(98, 88); g.lineTo(-98, 88); g.fillStyle = '#fff'; g.fill(); g.translate(0, 26); man(.86, '#111'); });
  cell(4, () => { circ(122, '#fff'); circ(114, '#1454a8'); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 20; for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * 2 * Math.PI / 3); g.beginPath(); g.arc(0, 0, 60, -.1, -1.45, true); g.stroke(); g.translate(Math.cos(-1.5) * 60, Math.sin(-1.5) * 60); g.rotate(-1.5 - Math.PI / 2); g.beginPath(); g.moveTo(-2, -26); g.lineTo(34, 0); g.lineTo(-2, 26); g.fill(); g.restore(); } });
  cell(5, () => { g.translate(0, 22); tri(true); g.fillStyle = '#111'; g.beginPath(); g.moveTo(-62, 42); g.lineTo(62, 42); g.lineTo(62, -2); g.fill(); g.font = '800 42px Arial'; g.fillText('%11', -12, -14); });
  cell(6, () => { g.fillStyle = '#fff'; g.fillRect(-120, -120, 240, 240); g.fillStyle = '#1454a8'; g.fillRect(-112, -112, 224, 224); g.fillStyle = '#fff'; g.font = '800 190px Arial'; g.fillText('P', 0, 12); });
  cell(7, () => { g.translate(0, 22); tri(true); g.fillStyle = '#111'; g.fillRect(-20, -46, 40, 96); g.translate(0, -30); circ(11, '#e22'); g.translate(0, 31); circ(11, '#fb0'); g.translate(0, 31); circ(11, '#2b4'); });
  cell(8, () => circ(118, '#8d9294'));
  cell(9, () => { circ(122, '#fff'); circ(114, '#1454a8'); g.rotate(Math.PI / 4); g.fillStyle = '#fff'; g.fillRect(-76, -13, 100, 26); g.beginPath(); g.moveTo(14, -44); g.lineTo(84, 0); g.lineTo(14, 44); g.fill(); });
  cell(11, () => { g.fillStyle = '#fff'; g.fillRect(-122, -84, 244, 168); g.fillStyle = '#1454a8'; g.fillRect(-115, -77, 230, 154); g.fillStyle = '#fff'; g.font = '800 46px Arial'; g.fillText('SINAV', 0, -26); g.fillText('ALANI', 0, 30); });
  cell(12, () => { g.translate(0, 22); tri(true); g.translate(0, 6); man(.72, '#111'); });
}, { repeat: false });

export function plate(text) {
  return tex(512, 112, g => { g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#1b3f95'; g.fillRect(0, 0, 54, 112); g.fillStyle = '#fff'; g.font = '700 30px Arial'; g.textAlign = 'center'; g.fillText('TR', 27, 98); g.fillStyle = '#111'; g.font = '700 86px Arial'; g.textBaseline = 'middle'; g.fillText(text, 282, 60, 430); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 106); }, { repeat: false });
}
