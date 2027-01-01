// Sehir plani. x: dogu, z: guney, y: yukari. Arac onu -Z yonune bakar.
export const X = [0, 150, 300];
export const Z = [0, -130, -310];
export const HALF = 6;          // yol yari genisligi (serit + park cebi)
export const LANE = 1.75;       // serit ortasi
export const LANE_EDGE = 3.5;   // serit / park cebi cizgisi
export const PARK = 4.75;       // park cebi ortasi
export const FILLET = 4;        // kavsak kose yaricapi
export const CROSS = [10.5, 13.5];
export const STOP = 14.7;       // durma cizgisinin kavsak merkezine uzakligi
export const CURB_H = 0.14;
export const RB = { x: X[1], z: Z[1], R: 17, island: 7, ring: 12, stop: 18.6 };
export const BOUND = { x0: -110, x1: 410, z0: -430, z1: 110 };
export const PED_X = 225;       // z=0 caddesindeki yaya gecidi
export const SPEED_LIMIT = 50;

export const DIR = { E: { x: 1, z: 0 }, W: { x: -1, z: 0 }, N: { x: 0, z: -1 }, S: { x: 0, z: 1 } };
export const rightOf = d => ({ x: -d.z, z: d.x });
export const isEW = d => d.x !== 0;

// Kavsak denetimi. minorEW: dogu-bati kolu tali yol.
export const NODES = [];
const CONTROL = [
  ['minorEW', 'light', 'minorEW'],   // z = 0
  ['light', 'round', 'light'],       // z = -130
  ['minorEW', 'light', 'minorNS'],   // z = -310
];
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++)
  NODES.push({ i, j, x: X[i], z: Z[j], control: CONTROL[j][i], offset: (i * 7 + j * 11) % 20, holder: null });
export const nodeAt = (i, j) => NODES[j * 3 + i];

// DUR / YOL VER / null: bu yonden gelen icin levha
export function signFor(node, d) {
  if (node.control === 'round') return 'yield';
  if (node.control === 'minorEW' && isEW(d)) return 'stop';
  if (node.control === 'minorNS' && !isEW(d)) return 'yield';
  return null;
}

// --- Trafik isiklari ---
const GREEN = 15, YELLOW = 3, CLEAR = 1.5, HALFC = GREEN + YELLOW + CLEAR;
export function lightState(node, d, t) {
  let p = (t + node.offset) % (2 * HALFC);
  if (!isEW(d)) p = (p + HALFC) % (2 * HALFC);
  if (p < GREEN) return 'green';
  if (p < GREEN + YELLOW) return 'yellow';
  if (p > 2 * HALFC - 1.5) return 'redyellow';
  return 'red';
}

// --- Yukseklik: z -150..-290 arasinda tepe ---
const H0 = -150, HL = 140, HA = 5;
export function groundH(z) {
  const t = (H0 - z) / HL;
  return t <= 0 || t >= 1 ? 0 : HA * 0.5 * (1 - Math.cos(2 * Math.PI * t));
}
export function slopeZ(z) { // dh/dz
  const t = (H0 - z) / HL;
  return t <= 0 || t >= 1 ? 0 : -HA * Math.PI / HL * Math.sin(2 * Math.PI * t);
}
export const inHill = (z0, z1) => z1 > H0 - HL && z0 < H0;

// --- Yapi adalari (kaldirimla cevrili bloklar) ---
export const BLOCKS = [];
{
  const xs = [BOUND.x0, ...X, BOUND.x1], zs = [BOUND.z1, ...Z, BOUND.z0];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x0 = i === 0 ? xs[0] : xs[i] + HALF, x1 = i === 3 ? xs[4] : xs[i + 1] - HALF;
    const z1 = j === 0 ? zs[0] : zs[j] - HALF, z0 = j === 3 ? zs[4] : zs[j + 1] + HALF;
    BLOCKS.push({ i, j, x0, x1, z0, z1 });
  }
}
// Pozitif: kaldirimin icinde (m), negatif: yolda
export function curbDepth(x, z) {
  let best = -99;
  for (const b of BLOCKS) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const qx = Math.abs(x - cx) - (b.x1 - b.x0) / 2 + FILLET, qz = Math.abs(z - cz) - (b.z1 - b.z0) / 2 + FILLET;
    const d = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - FILLET;
    best = Math.max(best, -d);
  }
  const rd = Math.hypot(x - RB.x, z - RB.z);
  if (rd < 40) best = Math.min(best, rd - RB.R);
  return Math.max(best, RB.island - rd);
}

// --- Yol cizgisi (polyline) ---
export class Path {
  constructor(pts) {
    this.p = pts; this.s = [0];
    for (let i = 1; i < pts.length; i++)
      this.s.push(this.s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    this.len = this.s[this.s.length - 1];
  }
  at(s, out = {}) {
    const S = this.s; s = Math.max(0, Math.min(this.len, s));
    let a = 0, b = S.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; }
    const p = this.p[a], q = this.p[b], l = S[b] - S[a] || 1, t = (s - S[a]) / l;
    out.x = p.x + (q.x - p.x) * t; out.z = p.z + (q.z - p.z) * t;
    out.dx = (q.x - p.x) / l; out.dz = (q.z - p.z) / l;
    return out;
  }
  // [s0,s1] penceresinde en yakin nokta
  project(x, z, s0 = 0, s1 = this.len) {
    let best = { s: 0, d: 1e9 };
    for (let i = 1; i < this.p.length; i++) {
      if (this.s[i] < s0 || this.s[i - 1] > s1) continue;
      const a = this.p[i - 1], b = this.p[i], l = this.s[i] - this.s[i - 1]; if (!l) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (l * l)));
      const d = Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z);
      if (d < best.d) best = { s: this.s[i - 1] + t * l, d };
    }
    return best;
  }
}

export const entryDist = n => n.control === 'round' ? 22 : 12;
const lanePt = (n, d, dist, off = LANE) => { const r = rightOf(d); return { x: n.x + d.x * dist + r.x * off, z: n.z + d.z * dist + r.z * off }; };

// Kavsak icindeki yorunge: giris yonu a, cikis yonu b
export function turnPoints(n, a, b) {
  const E = entryDist(n), p0 = lanePt(n, a, -E), p1 = lanePt(n, b, E);
  if (n.control === 'round') {
    const ang = d => Math.atan2(-d.z, d.x), k = 30 * Math.PI / 180;
    let t0 = ang({ x: -a.x, z: -a.z }) + k, t1 = ang(b) - k;
    while (t1 < t0 - 1e-6) t1 += 2 * Math.PI;
    const ctrl = [p0], m = Math.max(1, Math.round((t1 - t0) / 0.26));
    for (let i = 0; i <= m; i++) { const t = t0 + (t1 - t0) * i / m; ctrl.push({ x: n.x + Math.cos(t) * RB.ring, z: n.z - Math.sin(t) * RB.ring }); }
    ctrl.push(p1);
    const before = { x: p0.x - a.x * 8, z: p0.z - a.z * 8 }, after = { x: p1.x + b.x * 8, z: p1.z + b.z * 8 };
    const c = [before, ...ctrl, after], out = [];
    for (let i = 1; i < c.length - 2; i++) for (let k2 = 0; k2 < 8; k2++) {
      const t = k2 / 8, f = (w, x, y, z) => 0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t * t + (3 * x - w - 3 * y + z) * t * t * t);
      out.push({ x: f(c[i - 1].x, c[i].x, c[i + 1].x, c[i + 2].x), z: f(c[i - 1].z, c[i].z, c[i + 1].z, c[i + 2].z) });
    }
    out.push(p1); return out;
  }
  if (a === b) return [p0, p1];
  const c = { x: a.x ? p1.x : p0.x, z: a.x ? p0.z : p1.z }, out = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, u = 1 - t; out.push({ x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, z: u * u * p0.z + 2 * u * t * c.z + t * t * p1.z }); }
  return out;
}

// --- Sinav guzergahi ---
export const START = { x: 24, z: PARK, dir: DIR.E };
export const PARK_SLOT = { x0: 63.9, x1: 71.1, z: -PARK };        // paralel park cebi
export const HILL_ZONE = { x: X[2], z0: -200, z1: -172 };         // yokusta dur-kalk
export const REV_ZONE = { x0: 168, x1: 262, z: Z[2] - PARK };     // geri gitme alani (park yok)
const { E, W, N, S } = DIR;
export const MANEUVERS = [
  { n: nodeAt(1, 0), a: E, b: E, turn: 'straight', say: 'İleride trafik ışıklarından düz devam edin.', label: 'Işıklardan düz' },
  { n: nodeAt(2, 0), a: E, b: N, turn: 'left', say: 'DUR levhasında durun, yolu kontrol edip sola dönün.', label: 'Sola dön' },
  { n: nodeAt(2, 1), a: N, b: N, turn: 'straight', say: 'Işıklardan düz devam edin.', label: 'Işıklardan düz' },
  { n: nodeAt(2, 2), a: N, b: W, turn: 'left', say: 'Kavşakta yol vererek sola dönün.', label: 'Yol ver, sola dön' },
  { n: nodeAt(1, 2), a: W, b: S, turn: 'left', say: 'Işıklardan sola dönün. Karşıdan gelene yol verin.', label: 'Işıklardan sola' },
  { n: nodeAt(1, 1), a: S, b: E, turn: 'round', say: 'Dönel kavşaktan üçüncü çıkışa girin.', label: '3. çıkış' },
  { n: nodeAt(2, 1), a: E, b: S, turn: 'right', say: 'Işıklardan sağa dönün.', label: 'Sağa dön' },
  { n: nodeAt(2, 0), a: S, b: W, turn: 'right', say: 'İlk kavşaktan sağa dönün.', label: 'Sağa dön' },
  { n: nodeAt(1, 0), a: W, b: W, turn: 'straight', say: 'Işıklardan düz devam edin.', label: 'Işıklardan düz' },
];
export const ROUTE = (() => {
  const pts = [{ x: START.x, z: LANE }];
  for (const m of MANEUVERS) { m.i0 = pts.length; pts.push(...turnPoints(m.n, m.a, m.b)); m.i1 = pts.length - 1; }
  pts.push({ x: 40, z: -LANE });
  const r = new Path(pts);
  for (const m of MANEUVERS) { m.s0 = r.s[m.i0]; m.s1 = r.s[m.i1]; }
  return r;
})();
