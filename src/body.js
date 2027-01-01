// Dis govde: yatay kontur + dusey profil ile tek parca yuzey; cam, far, izgara ve panel araliklari bu yuzeyden kesilir.
import * as THREE from 'three';
import { Mesher } from './geo.js';
import { curve, outline, poly, grid, center, cut, line, shift, flip, mirror, skirt, both, clamp, mix, smooth, K } from './surf.js';

export const AX = [-1.27, 1.28], WR = .31, ARCH = .352;
// Omuz cizgisi yuksekligi ve govde alt kenari (z'ye gore)
export const SHOULDER = curve([[-2.0, .690], [-1.88, .722], [-1.7, .765], [-1.4, .818], [-1.0, .876], [-.75, .906], [0, .932], [1, .960], [1.6, .978], [1.9, .972], [2.03, .955]]);
const SILL = curve([[-2.05, .215], [-1.7, .175], [-1.2, .185], [0, .19], [1.2, .195], [1.75, .215], [2.05, .265]]);
const CROWN = curve([[-2, .022], [-1.7, .036], [-1.2, .046], [-.8, .036], [0, .02], [2, .02]]);
const PLAN = outline([[0, -2.040], [.24, -2.032], [.44, -2.005], [.60, -1.95], [.715, -1.855], [.79, -1.71], [.838, -1.5], [.862, -1.25], [.872, -.8], [.876, 0], [.874, .7], [.866, 1.25], [.842, 1.6], [.795, 1.82], [.70, 1.945], [.53, 2.01], [.28, 2.036], [0, 2.042]]);
// Konturdan iceri kacma, profil yuksekligine gore: yan, on, arka
const IN = {
  s: curve([[0, .062], [.06, .03], [.14, .012], [.24, .010], [.34, .004], [.46, 0], [.60, .003], [.675, .007], [.70, .016], [.74, .022], [.84, .030], [.91, .038], [.96, .050], [.985, .062], [1, .082]]),
  f: curve([[0, .085], [.06, .035], [.14, .012], [.25, .004], [.42, 0], [.56, .004], [.62, .014], [.68, .034], [.80, .062], [.90, .092], [.96, .122], [1, .168]]),
  r: curve([[0, .07], [.06, .03], [.14, .010], [.25, .002], [.40, 0], [.47, .004], [.50, .020], [.54, .034], [.70, .044], [.85, .058], [.94, .078], [1, .115]]),
};
export function bodyPt(s, v) {
  const [ox, oz] = PLAN.point(s), [nx, nz] = PLAN.normal(s), f = smooth(.35, .95, -nz), r = smooth(.35, .95, nz), e = h => mix(mix(IN.s(h), IN.f(h), f), IN.r(h), r);
  const i1 = e(1), ez = oz - nz * i1, ex = ox - nx * i1, yt = SHOULDER(ez), yb = SILL(oz);
  if (v <= 1) { const i = e(v); return [ox - nx * i, mix(yb, yt, v), oz - nz * i]; }
  const w = v - 1, sz = clamp(ez, -1.32, 1.42), x = ex * (1 - w), z = mix(ez, sz, w), rise = 1 - Math.pow(1 - w, 2.3), nose = smooth(-1.93, -1.55, z);
  return [x, SHOULDER(z) + CROWN(z) * rise + .011 * nose * smooth(.53, .43, x) * smooth(0, .12, w) * (1 - smooth(-.95, -.8, z)), z];
}
// Kabin: taban konturu yukari dogru iceri egilir
const CAB = outline([[0, -.985], [.28, -.965], [.48, -.925], [.62, -.868], [.70, -.805], [.748, -.725], [.768, -.60], [.774, -.3], [.776, .2], [.774, .8], [.764, 1.3], [.738, 1.62], [.66, 1.80], [.46, 1.882], [.22, 1.905], [0, 1.91]]);
export const ROOF = curve([[-.12, 1.384], [0, 1.408], [.2, 1.436], [.5, 1.452], [.9, 1.446], [1.25, 1.418], [1.5, 1.380], [1.6, 1.365]]);
const topZ = z => z < -.70 ? -.075 + (z + .70) * .30 : z > 1.55 ? 1.475 + (z - 1.55) * .25 : mix(-.075, 1.475, (z + .70) / 2.25);
export function cabPt(s, t) {
  const [bx, bz] = CAB.point(s), tz = topZ(bz), y0 = SHOULDER(bz) - .012 + .035 * smooth(.45, 0, bx) * smooth(-.6, -.9, bz), y1 = ROOF(tz), tx = bx * .775;
  const edge = t <= 1 ? t : 1, h = edge < .86 ? edge * 1.055 : .9073 + (1 - .9073) * Math.sin((edge - .86) / .14 * Math.PI / 2), k = edge < .86 ? edge * .955 : .8213 + .1787 * (1 - Math.cos((edge - .86) / .14 * Math.PI / 2)), q = k - .045 * Math.sin(Math.PI * Math.min(1, h));
  if (t <= 1) return [mix(bx, tx, q), mix(y0, y1, h), mix(bz, tz, q)];
  const w = t - 1, z = mix(tz, clamp(tz, .28, 1.18), w); return [tx * (1 - w), ROOF(z) + .046 * (1 - (1 - w) ** 2), z];
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const refine = (L, n) => L.flatMap((a, i) => i < L.length - 1 ? range(a, L[i + 1], n).slice(0, -1) : [a]);
export const arcAt = (P, z) => { let a = 0, b = P.len; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; P.point(m)[1] < z ? a = m : b = m; } return a; };

// Sag yarinin parcalari. hi: oyuncunun araci
export function panels(hi) {
  const q = hi ? 2 : 1, VS = refine([0, .06, .14, .24, .34, .44, .5, .56, .62, .675, .70, .74, .84, .91, .96, .985, 1], q), DS = refine([1, 1.02, 1.05, 1.1, 1.18, 1.3, 1.5, 1.75, 2], q);
  const nS = hi ? 150 : 58, US = range(0, PLAN.len, nS), O = {};
  let B = center(grid(US, VS, bodyPt)), D = center(grid(US, DS, bodyPt)), C = center(grid(range(0, CAB.len, hi ? 130 : 50), refine([0, .1, .3, .5, .7, .86, .91, .955, 1, 1.03, 1.1, 1.25, 1.5, 2], q), cabPt));
  const take = (S, f) => cut(S, f), W = hi ? .0021 : .0035; const gap = []; const seam = (S, f) => { const [a, b] = line(S, f, W); gap.push(...a); return b; };
  // Camurluk bosluklari
  for (const a of AX) B = take(B, (x, y, z) => Math.hypot(z - a, y - WR) - ARCH)[1];
  const rim = (A, b) => AX.some(a => Math.abs(Math.hypot(A[2] - a, A[1] - WR) - ARCH) < .004);
  O.lip = skirt(B, .05, { dir: [-1, 0, 0], only: rim });
  // Ust acikligi: kaput, on cam alti, bagaj
  const rear = z => z > 1.3;
  const hoodF = (x, y, z, s, v) => Math.max((1.022 - v) * .8, z + .968 - .20 * (x / .72) ** 2);
  let [hood, rest] = take(D, hoodF); hood = hood.length ? hood : []; { const [a, r] = line(rest.concat([]), hoodF, W); rest = r; gap.push(...a); } hood = take(hood, (...p) => hoodF(...p) + W)[0];
  let [cowl, rest2] = take(rest, (x, y, z) => Math.max(z + .70, -.968 + .20 * (x / .72) ** 2 - z + .002)); // silecek plastigi
  const inCab = (x, y, z) => { const s = arcAt(CAB, clamp(z, -.98, 1.9)); return x - CAB.point(s)[0] + .03; };
  rest2 = take(rest2, (x, y, z) => Math.max(inCab(x, y, z), -.9 - z, z - 1.88))[1]; cowl = take(cowl, (x, y, z) => x - .735)[0]; O.cowl = cowl;
  // Bagaj kapagi: govdedeki alt bolum
  const hatchB = (x, y, z) => Math.max(x - .615, .605 - y, 1.55 - z), hr = (S) => { const [h, r] = take(S, hatchB); return [take(h, (...p) => hatchB(...p) + W)[0], r, take(h, (...p) => -hatchB(...p) - W)[0]]; };
  let h1, h2, g1, g2;[h1, B, g1] = hr(B);[h2, rest2, g2] = hr(rest2); gap.push(...g1, ...g2); O.hatch = h1.concat(h2);
  // Farlar, izgaralar, stoplar: (s, y) duzleminde; s on ortadan yay uzunlugu
  const L = PLAN.len, fr = f => (x, y, z, s) => z < 0 ? f(s, y) : 9, bk = f => (x, y, z, s) => z > 0 ? f(L - s, y) : 9;
  const lamp = poly([[.455, .610], [.475, .655], [.74, .705], [1.02, .752], [1.155, .772], [1.10, .722], [.93, .640], [.80, .600], [.62, .588]], .010), tail = poly([[.625, .655], [.625, .845], [.80, .872], [1.02, .870], [1.06, .845], [.985, .775], [.90, .690], [.84, .655]], .012);
  const low = poly([[0, .262], [0, .415], [.50, .415], [.575, .385], [.53, .292], [.47, .262]], .014), slim = poly([[0, .598], [0, .640], [.425, .640], [.415, .598]], .008), fog = poly([[.665, .30], [.665, .385], [.80, .40], [.865, .372], [.80, .30]], .014), dif = poly([[0, .28], [0, .355], [.52, .355], [.60, .28]], .012), refl = poly([[.66, .40], [.66, .425], [.86, .425], [.86, .40]], .008);
  let S = B.concat(rest2); const grab = (name, f) => { const [a, b] = take(S, f); S = b; O[name] = a; return a; };
  grab('lamp', fr(lamp)); grab('grille', fr(low)); grab('slim', fr(slim)); grab('fog', fr(fog)); grab('tail', bk(tail)); grab('dif', bk(dif)); grab('refl', bk(refl));
  // Alt plastik (marspiyel ve tampon alti)
  grab('sill', (x, y, z) => y - SILL(z) - .052 - .018 * smooth(.9, .5, Math.abs(z)));
  // Kapilar ve araliklar
  const side = f => (x, y, z) => x > .6 && Math.abs(z) < 1.6 ? f(z, y) : 9;
  const d1 = poly([[-.625, 1.05], [-.675, .72], [-.64, .275], [.455, .275], [.478, .60], [.478, 1.05]], .022), d2 = poly([[.518, 1.05], [.518, .60], [.495, .275], [.79, .275], [.872, .46], [1.02, .685], [1.19, .80], [1.27, 1.05]], .018);
  S = seam(S, side(d1)); S = seam(S, side(d2));
  S = seam(S, (x, y, z, s) => z < -1.4 ? (s - (1.035 + (y - .6) * .30)) * (y < .735 ? 1 : 9) : 9); // on tampon - camurluk
  S = seam(S, (x, y, z, s) => z > 1.5 && y < .655 ? (L - s) - (.93 + (y - .5) * .2) : 9);
  if (hi) { O.cups = []; for (const hz of [.315, 1.02]) { const [a, b] = take(S, side((z, y) => Math.hypot((z - hz) / .062, (y - SHOULDER(z) + .135) / .024) * .024 - .024)); S = b; O.cups.push(a); } }
  O.paint = S; O.hood = hood;
  // Kabin yuzeyi
  const cs = arcAt(CAB, -.755), ce = arcAt(CAB, 1.70), yw = (x, y, z) => (y - SHOULDER(z)) / (ROOF(clamp(topZ(z), 0, 1.5)) - SHOULDER(z));
  const hatchC = (x, y, z, s, t) => Math.max(1.43 - z, x - (.66 - .30 * Math.max(0, y - .93))); let hc; { const [h, r] = take(C, hatchC); hc = take(h, (...p) => hatchC(...p) + W)[0]; gap.push(...take(h, (...p) => -hatchC(...p) - W)[0]); C = r; }
  const wind = (x, y, z, s, t) => z > .35 ? 9 : Math.max(s - cs + .012, (t - .955) * .8, (.045 - t) * .8), back = (x, y, z, s, t) => Math.max(x - (.585 - .27 * Math.max(0, y - .96)), 1.02 - y, y - 1.338);
  const glass = [poly([[-.610, .972], [-.045, 1.345], [.005, 1.362], [.425, 1.384], [.425, .986]], .010), poly([[.522, .989], [.522, 1.386], [.99, 1.371], [1.07, 1.325], [1.255, 1.03], [1.262, 1.008]], .010)], band = poly([[-.610, .972], [-.045, 1.345], [.005, 1.362], [.40, 1.384], [.99, 1.371], [1.07, 1.325], [1.255, 1.03], [1.262, 1.008], [.522, .989]], .026);
  const sg = f => (x, y, z, s) => x > .5 ? f(z, y) : 9; let w, g, bnd;
  [w, C] = take(C, wind); O.wind = w; O.windFrit = []; if (hi) { const [i, f] = take(w, (...p) => wind(...p) + .028); O.wind = i; O.windFrit = f; }
  O.side = []; for (const f of glass) { [g, C] = take(C, sg(f)); O.side.push(...g); } [bnd, C] = take(C, sg(band)); O.band = bnd;
  const mirrorTri = poly([[-.70, .95], [-.60, .95], [-.60, .985], [-.64, .98]], .008); [g, C] = take(C, sg(mirrorTri)); O.band.push(...g);
  C = seam(C, (x, y, z) => x < .5 ? 9 : Math.max(Math.abs(y - ROOF(clamp(z, -.1, 1.5)) + .038) - .0005, -.05 - z, z - 1.28)); // kapi ustu
  O.roof = C; { const [bg, hp] = take(hc, back); const [i, f] = take(bg, (...p) => back(...p) + (hi ? .022 : .001)); O.back = i; O.backFrit = f; O.hatchTop = hp; }
  O.gap = gap; return O;
}

// --- Parcalari malzemeye gore toplar ---
const C = { trim: 0x15171a, gloss: 0x08090a, chrome: 0xd4d9dd, rubber: 0x0d0e0f };
export function wheelGeo(hi) {
  const m = new Mesher(), tr = new Mesher(), sg = hi ? 64 : 24;
  const tire = [[.196, -.088], [.222, -.0965], [.262, -.0975], [.288, -.090], [.301, -.078], [.3075, -.060], [.31, -.030], ...(hi ? [[.31, -.029], [.302, -.0285], [.302, -.0225], [.31, -.022], [.311, -.004], [.303, -.0035], [.303, .0035], [.311, .004], [.31, .022], [.302, .0225], [.302, .0285], [.31, .029]] : []), [.31, .030], [.3075, .060], [.301, .078], [.288, .090], [.262, .0975], [.222, .0965], [.196, .088]];
  tr.lathe(tire, 0x2b2c2e, 0, 0, 0, 0, 0, Math.PI / 2, sg);
  for (const s of hi ? [-1, 1] : [1, -1]) {
    m.lathe([[.172, .02], [.186, .070], [.1985, .083], [.2045, .0885], [.2045, .0925], [.198, .0935], [.190, .086]], 0xc9ced3, 0, 0, 0, 0, 0, -s * Math.PI / 2, sg); // jant kenari
    m.lathe([[.19, -.02], [.188, .06]], 0x5d6368, 0, 0, 0, 0, 0, -s * Math.PI / 2, sg);
    // Bes cift kollu yuz: kavisli halka, delikler tam kesilir, kenarlar normal egimiyle pahli gorunur
    const big = poly([[.088, -.008], [.112, -.022], [.192, -.066], [.215, 0], [.192, .066], [.112, .022], [.088, .008]], .008), slot = poly([[.108, -.0035], [.190, -.0165], [.190, .0165], [.108, .0035]], .006), T = Math.PI * .4;
    const hole = (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = (c, p) => { const b = a - c - T * Math.round((a - c) / T); return Math.max(p(r * Math.cos(b), r * Math.sin(b)), r - .183); }; return Math.min(f(0, big), f(T / 2, slot)); };
    const na = hi ? 120 : 40, rs = hi ? [.024, .034, .048, .064, .082, .1, .12, .14, .16, .176, .188, .1975] : [.024, .07, .12, .17, .1975], ring = grid(Array.from({ length: na + 1 }, (_, k) => k / na * Math.PI * 2), rs, (a, r) => [Math.cos(a) * r, Math.sin(a) * r, .0735 + .017 * (r / .197) ** 2 + .004 * smooth(.075, .055, r) - .003 * smooth(.040, .026, r)]);
    let face = cut(ring, (x, y) => hole(x, y))[1]; if (face[5] < 0) face = flip(face); let walls = skirt(face, .020, { dir: [0, 0, -1] });
    if (hi) { const [b, r] = cut(face, (x, y) => hole(x, y) - .0042); for (let k = 0; k < b.length; k += 8) if (hole(b[k], b[k + 1]) < .002) { const e = 5e-4, x = b[k], y = b[k + 1], gx = hole(x + e, y) - hole(x - e, y), gy = hole(x, y + e) - hole(x, y - e), l = Math.hypot(gx, gy) || 1; b[k + 3] -= gx / l * 1.1; b[k + 4] -= gy / l * 1.1; const n = Math.hypot(b[k + 3], b[k + 4], b[k + 5]); for (let q = 3; q < 6; q++) b[k + q] /= n; } face = b.concat(r); }
    const toX = S => { const R = S.slice(); for (let k = 0; k < R.length; k += 8) for (const q of [k, k + 3]) { const x = R[q], z = R[q + 2]; R[q] = s * z; R[q + 2] = -s * x; } return R; };
    m.surf(toX(face), 0xb9bfc5).surf(toX(walls), 0x8a9096);
    m.lathe([[.028, .070], [.027, .081], [.022, .0845], [0, .085]], 0x3a3f44, 0, 0, 0, 0, 0, -s * Math.PI / 2, 24);
    if (hi) { m.lathe([[.014, .0852], [0, .0856]], 0xdfe3e6, 0, 0, 0, 0, 0, -s * Math.PI / 2, 20); for (let i = 0; i < 5; i++) { const a = (i + .5) * Math.PI * .4; m.cyl(.0065, .0065, .012, 0x6d7378, s * .084, Math.sin(a) * .046, Math.cos(a) * .046, 6, 0, 0, Math.PI / 2); } }
  }
  m.cyl(.138, .138, .018, 0x8b9094, 0, 0, 0, hi ? 40 : 16, 0, 0, Math.PI / 2); m.cyl(.08, .08, .07, 0x3c4145, 0, 0, 0, 16, 0, 0, Math.PI / 2); m.cyl(.19, .19, .004, 0x0b0c0d, 0, 0, 0, 24, 0, 0, Math.PI / 2);
  const n = tr.pos.length / 3; for (const k of ['pos', 'nor', 'uv', 'col']) for (const v of m[k]) tr[k].push(v); const g = tr.geometry(); g.addGroup(0, n, 0); g.addGroup(n, g.attributes.position.count - n, 1); return g; // [lastik, jant]
}
const kits = {};
export function kit(hi) {
  const id = hi ? 'hi' : 'lo'; if (kits[id]) return kits[id]; const O = panels(hi), M = {}, g = n => M[n] ||= new Mesher(), T = (n, S, c) => g(n).surf(both(S), c);
  const d = hi ? 'trim' : 'det', gl = hi ? 'gloss' : 'det', ch = hi ? 'chrome' : 'det';
  if (hi) { const [d, r] = cut(O.paint, (x, y, z) => x > .6 ? poly([[-.50, .435], [-.50, .575], [.34, .575], [.34, .435]])(z, y) : 9); O.paint = r; for (const s of [1, -1]) g('decal').surf(s > 0 ? d : mirror(d), 0xffffff, (x, y, z) => [s > 0 ? (.34 - z) / .84 : (z + .50) / .84, (y - .435) / .14]); }
  T('paint', O.paint); T(hi ? 'hood' : 'paint', O.hood); T(hi ? 'hatch' : 'paint', O.hatch); T(hi ? 'hatch' : 'paint', O.hatchTop); T('paint', O.roof);
  T(d, O.cowl, C.trim); T(d, O.sill, C.trim); T(d, O.dif, C.trim); T(d, O.lip, C.trim); T(d, O.gap, 0x050606); T(gl, O.band, C.gloss); T(gl, O.windFrit, C.gloss); T(hi ? 'hatchGloss' : gl, O.backFrit, C.gloss);
  T('glass', O.side); T('wind', O.wind); T('back', O.back); T('refl', O.refl, 0xffffff);
  // Izgaralar: ice cekilmis petek
  const deep = (S, k, mat, col, wall = col, wm = mat) => { g(mat).surf(both(shift(S, k)), col, (x, y) => [x * 4.2, y * 4.2]); T(wm, skirt(S, k), wall); };
  deep(O.grille, .03, hi ? 'mesh' : 'det', hi ? 0xffffff : 0x0b0c0d, C.trim, d); deep(O.slim, .014, gl, C.gloss); deep(O.fog, .03, d, C.gloss, C.trim);
  const L = PLAN.len, spot = (s, y, k) => { const [x, z] = PLAN.point(s), [nx, nz] = PLAN.normal(s); return [x - nx * k, y, z - nz * k]; };
  for (const s of [-1, 1]) { const [x, y, z] = spot(.735, .350, .02); g(ch).lathe([[.030, .012], [.036, .016], [.038, .010], [.036, 0]], C.chrome, s * x, y, z, -Math.PI / 2, 0, 0, 24); g(hi ? 'lens' : 'head').lathe([[0, .012], [.018, .010], [.030, .004]], 0xffffff, s * x, y, z, -Math.PI / 2, 0, 0, 24); } // sis lambasi
  // Farlar
  const tip = (x, y, z, s) => 1.005 - s;
  if (hi) {
    T('lens', O.lamp, 0xffffff); const inn = shift(O.lamp, .085), [amb, base] = cut(shift(O.lamp, .012), tip); T(d, skirt(O.lamp, .09), 0x2b2f33); T(d, inn, 0x0d0f11); for (const s of [1, -1]) g(s > 0 ? 'sigR' : 'sigL').surf(s > 0 ? amb : mirror(amb), 0xffffff);
    const low = curve([[.455, .604], [.62, .580], [.80, .592], [.93, .632], [1.10, .714]]); const [drl] = cut(cut(shift(O.lamp, .010), (x, y, z, s) => y - low(s) - .030)[0], (x, y, z, s) => low(s) + .012 - y); T('drl', drl, 0xffffff);
    for (const s of [-1, 1]) for (const [a, y, r] of [[.655, .643, .030], [.80, .672, .034]]) { const [x, , z] = spot(a, y, .082); g('chrome').lathe([[r * .5, -.012], [r * .8, 0], [r, .022], [r * 1.06, .024], [r * 1.06, .016]], C.chrome, s * x, y, z, -Math.PI / 2, 0, s * -.15, 28); g('ball').add(new THREE.SphereGeometry(r * .74, 24, 16), 0xffffff, s * x, y, z + .002, 0, 0, 0, [1, 1, .8]); }
  } else { const [amb, lens] = cut(O.lamp, tip); g('sigR').surf(amb); g('sigL').surf(mirror(amb)); T('head', lens); }
  // Stoplar: dis halka isik kilavuzu, ucta sinyal, altta geri vites
  { const ss = (f) => (x, y, z, s) => f(L - s, y); let R = O.tail; const A = (n, f) => { const [a, b] = cut(R, ss(f)); R = b; return a; }; const am = A('s', poly([[.90, .735], [.90, .835], [1.01, .835], [1.0, .80]], .004)), rv = A('r', poly([[.66, .69], [.66, .725], [.84, .725], [.82, .69]], .003)); g('sigR').surf(am); g('sigL').surf(mirror(am)); T(hi ? 'lens' : 'head', rv, 0xffffff); T(d, shift(rv, .006), 0xc9ced2); const [core, ring] = cut(R, ss(poly([[.66, .745], [.66, .825], [.865, .838], [.865, .745]], .004))); T('tail', ring); T(hi ? 'tailIn' : 'tail', core); }
  // Amblem, krom cizgi, kapi kollari, aynalar, silecek, camurluk ici
  const m = g(ch), t = g(d), up = z => SHOULDER(z);
  { const S = cut(O.slim, (x, y) => .6045 - y)[1]; if (S.length) T(ch, shift(S, -.002), C.chrome); } m.lathe([[.030, 0], [.036, .004], [.040, .004], [.043, 0]], C.chrome, 0, .622, -2.026, -Math.PI / 2 - .05, 0, 0, 32); m.add(new THREE.TorusGeometry(.019, .0042, 8, 24), C.chrome, 0, .622, -2.030); t.cyl(.032, .032, .004, 0x0c0d0e, 0, .622, -2.024, 28, Math.PI / 2);
  for (const s of [-1, 1]) {
    for (const hz of [.315, 1.02]) { const y = up(hz) - .135, x = s * .868; if (!hi) { g('paint').rbox(.02, .022, .15, 0xffffff, x, y, hz, 0, 0, 0, .008, 1); continue; } g('paint').tube([[s * .858, y, hz - .088], [s * .884, y + .001, hz - .066], [s * .889, y + .002, hz], [s * .884, y + .001, hz + .066], [s * .858, y, hz + .088]], .0115, 0xffffff, 28, 10); }
    // Ayna: one dogru yuvarlak kabuk, arkasi duz; altta siyah ayak
    const shell = new THREE.SphereGeometry(1, hi ? 40 : 14, hi ? 28 : 10), P = shell.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), e = .62, px = Math.sign(x) * Math.abs(x) ** e, py = Math.sign(y) * Math.abs(y) ** e, l = Math.max(1, Math.hypot(px, py) ** .35); P.setXYZ(i, px / l * .1235, py / l * .0865 * (1 + .10 * s * px), z < 0 ? z * .105 * (1 - .18 * Math.max(0, s * px)) : z * .012); } shell.computeVertexNormals();
    const cen = [s * .985, 1.0, -.318], ry = s * -.32; g('paint').add(shell, 0xffffff, ...cen, 0, ry, 0); t.rbox(.236, .164, .03, C.trim, s * .985, .998, -.3115, 0, ry, 0, .014); const arm = [[s * .775, .955, -.40], [s * .83, .945, -.39], [s * .885, .945, -.365], [s * .93, .965, -.345]]; t.tube(arm, .0165, C.trim, 14, 10); t.rbox(.05, .035, .11, C.trim, s * .782, .952, -.40, 0, 0, s * .1, .012);
    g(s < 0 ? 'sigL' : 'sigR').tube([[s * .99, 1.012, -.418], [s * 1.05, 1.012, -.392], [s * 1.097, 1.012, -.343]], .0055, 0xffffff, 12, 6);
    for (const a of AX) { const R = ARCH + .003, at = f => [Math.cos(f) * R, Math.sin(f) * R], F = Array.from({ length: (hi ? 32 : 12) + 1 }, (_, i, n = hi ? 32 : 12) => -.28 + (Math.PI + .56) * i / n), w = g(hi ? 'well' : 'det'); for (let i = 0; i < F.length - 1; i++) { const [z0, y0] = at(F[i]), [z1, y1] = at(F[i + 1]); w.quad([s * .55, WR + y0, a + z0], [s * .838, WR + y0, a + z0], [s * .838, WR + y1, a + z1], [s * .55, WR + y1, a + z1], undefined, 0x0a0b0c); w.quad([s * .55, WR - .1, a + z0], [s * .55, WR + y0, a + z0], [s * .55, WR + y1, a + z1], [s * .55, WR - .1, a + z1], undefined, 0x0a0b0c); } }
  }
  for (const [x, l, r] of [[-.34, .56, .07], [.26, .50, .06]]) { const y = .958, z = -.865; t.tube([[x + .28, y - .006, z + .018], [x + .05, y + .012, z + .035], [x - l / 2, y + .010, z + .045]], .0075, 0x0b0c0d, 16, 8); t.rbox(l + .06, .010, .010, 0x0b0c0d, x - .02, y + .004, z + .058, -.6, r * .3, 0, .004, 1); }
  t.tube([[0, 1.480, 1.22], [0, 1.510, 1.27], [0, 1.528, 1.33]], .006, 0x0b0c0d, 8, 8); t.rbox(.05, .012, .09, 0x0b0c0d, 0, 1.476, 1.21, .08, 0, 0, .006);
  t.box(1.06, .02, 3.5, 0x070808, 0, .215, 0); t.box(1.6, .02, 1.82, 0x070808, 0, .215, 0); t.cyl(.022, .022, .10, 0x9aa0a4, -.48, .235, 2.0, 16, Math.PI / 2);
  { const r = [.52, .125]; for (const [y, z, a] of [[.505, -2.040, 0], [.455, 2.046, 0]]) t.rbox(r[0], r[1], .014, C.trim, 0, y, z, a, 0, 0, .006, 1); } // plaka yatagi
  const out = { parts: O }; for (const k in M) out[k] = M[k].geometry(); return kits[id] = out;
}
