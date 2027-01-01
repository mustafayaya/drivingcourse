// Kabin: gogus, gosterge yuvasi, direksiyon, konsol, kapilar, koltuklar, tavan. On yon -Z, surucu solda.
import * as THREE from 'three';
import { Mesher } from './geo.js';
import { tex } from './textures.js';
import { curve, grid, center, cut, line, poly, shift, flip, mirror, skirt, both, clamp, mix, smooth, bakeAO, K } from './surf.js';
import { IN, std } from './carmat.js';
import { ROOF } from './body.js';
import { PANEL, decal, flat } from './parts.js';

const PAL = { up: 0x2a2d31, low: 0x54585c, trim: 0x16191c, cloth: 0x7d858d, bolster: 0x33373c, liner: 0xe2dfd6, pillar: 0xd2cec4, satin: 0xc0c6cb, carpet: 0x34373a, stitch: 0xb9c0c6 };
const DX = -.36, R = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), sq = (c, e) => Math.sign(c) * Math.abs(c) ** e;
// uv: yuzeyin baktigi yone gore metre olcekli
const boxUV = (m, k) => { for (let i = 0; i < m.pos.length; i += 9) { const n = [0, 1, 2].map(q => Math.abs(m.nor[i + q] + m.nor[i + 3 + q] + m.nor[i + 6 + q])), a = n[1] > n[0] && n[1] > n[2] ? [0, 2] : n[0] > n[2] ? [2, 1] : [0, 1]; for (let j = 0; j < 3; j++) for (let q = 0; q < 2; q++) m.uv[(i / 3 + j) * 2 + q] = m.pos[i + j * 3 + a[q]] * k; } return m; };
const SCALE = { soft: 9, hard: 9, leather: 11, cloth: 26, liner: 30, carpet: 22, gloss: 1, satin: 1 };
const constAO = (g, v = .8) => (g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)), g);
// Malzemelere gore toplanan parca; hareketli gruplar icin sabit golge
export class Kit { static geo(k, f) { const m = new Mesher(); f(m); return boxUV(m, SCALE[k]).geometry(); } constructor() { this.m = {}; } get(k) { return this.m[k] ||= new Mesher(); } group(ao) { const g = new THREE.Group(); for (const k in this.m) { const geo = boxUV(this.m[k], SCALE[k]).geometry(); if (ao) constAO(geo, ao); const x = new THREE.Mesh(geo, IN[k]); x.receiveShadow = true; g.add(x); } return g; } }
// Yuvarlatilmis hacim: yatay kesit ust elips
const pillow = (cx, cy, cz, w, h, d, { e = .55, p = .5, fn, nu = 40, nv = 22, tilt = 0 } = {}) => grid(R(0, Math.PI * 2, nu), R(-1, 1, nv), (u, v) => {
  const k = Math.pow(Math.max(0, 1 - Math.abs(v) ** (2 / p)), p / 2), x = sq(Math.cos(u), e) * k, z = -sq(Math.sin(u), e) * k; let q = [x * w / 2, v * h / 2, z * d / 2]; if (fn) q = fn(q, x, v, z); const c = Math.cos(tilt), s = Math.sin(tilt); return [cx + q[0], cy + q[1] * c - q[2] * s, cz + q[1] * s + q[2] * c];
});

function dashboard(G) {
  const PZ = curve([[0, -.945], [.12, -.80], [.30, -.60], [.44, -.46], [.52, -.392], [.57, -.358], [.61, -.342], [.655, -.336], [.70, -.338], [.745, -.342], [.80, -.350], [.87, -.370], [.94, -.42], [1, -.54]]), PY = curve([[0, .892], [.12, .918], [.30, .932], [.44, .930], [.52, .919], [.57, .900], [.61, .876], [.655, .848], [.70, .822], [.745, .795], [.80, .742], [.87, .660], [.94, .560], [1, .470]]);
  const ws = curve([[0, -.945], [.28, -.925], [.48, -.885], [.62, -.83], [.70, -.765], [.78, -.70]]);
  const pt = (x, v) => { const a = Math.abs(x), b = smooth(.34, 0, v), z = mix(PZ(v), ws(a) + v * .9, b), side = smooth(.52, .78, a), mid = (1 - smooth(.135, .24, a)) * smooth(.5, .62, v) * (1 - smooth(.9, 1, v)); return [x, PY(v) - .010 * side * smooth(.2, .5, v), z - .035 * side * smooth(.3, .6, v) + .016 * mid]; };
  const xs = R(-.79, .79, 96), vs = [...R(0, .44, 12), ...R(.46, .66, 22), ...R(.67, .75, 8), ...R(.77, 1, 14)];
  let S = grid(xs, vs, pt); for (let i = 0; i < S.length; i += K) { const s = S[i + 3] * 0 + (S[i + 4] < -.9 ? -1 : 1); if (s < 0) for (const k of [3, 4, 5]) S[i + k] *= 1; }
  let [up, rest] = cut(S, (x, y, z, s, v) => v - .655), [band, low] = cut(rest, (x, y, z, s, v) => v - .745);
  // Havayastigi kapagi dikisi ve cam ufleme menfezi
  const air = poly([[.24, -.62], [.64, -.60], [.64, -.44], [.24, -.44]], .012); let l1;[l1, up] = line(up, (x, y, z) => y > .88 ? air(x, z) : 9, .0011); G.get('hard').surf(l1, 0x060708);
  let df;[df, up] = cut(up, poly2([[-.52, -.855], [.52, -.855], [.50, -.828], [-.50, -.828]], .006)); G.get('hard').surf(shift(df, .006), 0x0a0b0c).surf(skirt(df, .006), 0x0a0b0c); for (let i = 0; i < 44; i++) G.get('hard').box(.004, .004, .034, 0x26292c, -.5 + i * .0233, .913, -.842, .1);
  G.get('soft').surf(up, PAL.up);
  const [l2, lw] = line(low, (x, y, z) => poly([[.225, .715], [.655, .712], [.635, .575], [.235, .575]], .014)(x, y), .0014); G.get('hard').surf(l2, 0x050606).surf(lw, PAL.low);
  G.get('gloss').surf(shift(band, .004), PAL.trim); { const [a] = cut(band, (x, y, z, s, v) => v - .664), b = cut(band, (x, y, z, s, v) => .737 - v)[0]; G.get('satin').surf(shift(a, -.0015), PAL.satin).surf(shift(b, -.0015), PAL.satin); }
  for (let x = -.74; x < .75; x += .0105) { if (Math.abs(x - DX) < .165) continue; const a = pt(x, .535), b = pt(x, .55); G.get('satin').rbox(.0062, .0016, .0016, PAL.stitch, x, (a[1] + b[1]) / 2 + .0008, (a[2] + b[2]) / 2 + .0006, .5, 0, 0, .0008, 1); }
  G.get('satin').rbox(.10, .012, .012, PAL.satin, .44, .692, -.336, .1, 0, 0, .005); G.get('hard').rbox(.106, .020, .008, 0x0b0c0d, .44, .692, -.341, .1, 0, 0, .004);
  // Yuvarlak yan menfezler
  for (const s of [-1, 1]) vent(G, s * .665, .826, -.352, .047, s * .10);
  // Far anahtari
  { const g = G.get('hard'), s = G.get('satin'); g.cyl(.033, .035, .012, 0x0d0e10, -.615, .715, -.372, 36, Math.PI / 2 + .12); s.lathe([[.034, 0], [.036, .004], [.034, .008], [.031, .006]], PAL.satin, -.615, .715, -.372, Math.PI / 2 - .12, 0, 0, 36); g.cyl(.019, .022, .022, 0x1d2024, -.615, .713, -.358, 28, Math.PI / 2 + .12); g.rbox(.008, .036, .012, 0x2c3035, -.615, .712, -.347, -.12, 0, 0, .003); }
  return pt;
}
const poly2 = (P, r) => { const f = poly(P, r); return (x, y, z) => f(x, z); };
function vent(G, x, y, z, r, yaw) {
  const q = new THREE.Group(), h = new Mesher(), s = new Mesher(), rot = [Math.PI / 2, 0, 0];
  h.lathe([[0, -.040], [r * .9, -.038], [r * .96, 0], [r, .004]], 0x08090a, 0, 0, 0, ...rot, 40); s.lathe([[r * .95, .002], [r * .97, .008], [r * 1.05, .010], [r * 1.12, .004], [r * 1.14, -.006]], PAL.satin, 0, 0, 0, ...rot, 48);
  for (let i = -3; i <= 3; i++) { const w = 2 * Math.sqrt(Math.max(0, (r * .92) ** 2 - (i * r * .25) ** 2)); h.rbox(w, .0028, .016, 0x2a2e33, 0, i * r * .25, -.008, .25, 0, 0, .0012, 1); } for (const a of [-.45, 0, .45]) h.rbox(.0025, r * 1.6, .010, 0x1b1e21, a * r, 0, -.022, 0, 0, 0, .001, 1); h.rbox(.012, .012, .010, 0x3a3f45, 0, 0, .002, 0, 0, 0, .003); place(G, h, 'hard', x, y, z, yaw); place(G, s, 'satin', x, y, z, yaw);
}
function place(G, m, k, x, y, z, ry = 0, rx = 0) { G.get(k); const geo = m.geometry(), M = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)); geo.applyMatrix4(M); const t = G.get(k); for (const [a, n] of [['pos', 'position'], ['nor', 'normal'], ['uv', 'uv'], ['col', 'color']]) for (const v of geo.attributes[n].array) t[a].push(v); }

function binnacle(G) {
  // Siperlik: dis kabuk, yuvarlak agiz, ic yuz
  const D = [[-.70, 0, .30], [-.62, .0, .68], [-.54, 0, .90], [-.46, 0, .985], [-.428, 0, 1], [-.420, .004, 1], [-.418, .009, 1], [-.421, .014, 1], [-.44, .016, .995], [-.50, .018, .98], [-.53, .02, .97]];
  const S = grid(R(0, Math.PI, 48), D.map((_, i) => i), (u, i) => { const [z, off, k] = D[i], w = .186 * mix(.86, 1, k) - off, h = .140 * k - off; return [DX - sq(Math.cos(u), .72) * w, .918 + sq(Math.sin(u), .80) * h, z + .020 * (1 - Math.sin(u)) * (k > .9 ? -1 : 0)]; }, true);
  const [o, i] = cut(S, (x, y, z, s, v) => v - 6.5); G.get('soft').surf(o, PAL.up); G.get('hard').surf(i, 0x0b0c0d);
  const P = (x, y, k) => [PANEL.x + x, PANEL.y + y * Math.cos(PANEL.rx) - k * Math.sin(PANEL.rx), PANEL.z + y * Math.sin(PANEL.rx) + k * Math.cos(PANEL.rx)];
  { const [x, y, z] = P(0, 0, -.008); G.get('gloss').rbox(.276, .094, .010, 0x060708, x, y, z, PANEL.rx, 0, 0, .004); G.get('hard').rbox(.33, .03, .07, 0x0d0e10, DX, .928, -.475, -.1, 0, 0, .010); }
  for (const px of [122, 518]) { const [x, y, z] = P((px / 640 - .5) * PANEL.w, (.5 - 116 / 220) * PANEL.h, .0005); G.get('satin').lathe([[.0410, 0], [.0415, .0035], [.0432, .0045], [.0450, .0030], [.0458, 0]], PAL.satin, x, y, z, Math.PI / 2 + PANEL.rx, 0, 0, 56); }
}

function stack(G) { // orta konsol ustu: ekran, menfez, klima
  const b = new Mesher(), s = new Mesher(), h = new Mesher(), z0 = -.335, rx = -.10;
  b.rbox(.300, .350, .05, 0x0a0b0d, 0, .745, 0, 0, 0, 0, .018, 5); b.rbox(.303, .353, .060, 0x14171a, 0, .745, -.013, 0, 0, 0, .018, 5); s.rbox(.3055, .3555, .008, PAL.satin, 0, .745, .0135, 0, 0, 0, .004, 3);
  for (const k of [-1, 1]) { const x = k * .071, y = .876; h.rbox(.128, .058, .004, 0x050606, x, y, .0245, 0, 0, 0, .002, 1); s.surf(frame(.130, .060, .010, .0035, x, y, .025), PAL.satin); for (let i = -2; i <= 2; i++) h.rbox(.120, .0025, .012, 0x33383d, x, y + i * .0105, .028, .45, 0, 0, .001, 1); for (const a of [-.04, 0, .04]) h.rbox(.002, .05, .006, 0x1a1d20, x + a, y, .025, 0, 0, 0, .0009, 1); h.rbox(.010, .012, .010, 0x53595f, x, y, .034, 0, 0, 0, .003); }
  s.surf(frame(.240, .146, .010, .002, 0, .745, .0252), 0x555b60);
  for (let i = 0; i < 6; i++) h.rbox(.034, .0135, .007, 0x22262a, -.100 + i * .040, .6515, .0265, 0, 0, 0, .003); h.rbox(.030, .0135, .008, 0xa3161b, 0, .6515, .0275, 0, 0, 0, .003);
  for (const x of [-.096, 0, .096]) { h.cyl(.031, .031, .006, 0x101214, x, .608, .026, 40, Math.PI / 2); s.lathe([[.0265, 0], [.0275, .020], [.0255, .0225], [.0225, .0215]], PAL.satin, x, .608, .026, Math.PI / 2, 0, 0, 40); h.cyl(.0235, .0235, .018, 0x17191c, x, .608, .037, 36, Math.PI / 2); h.rbox(.0022, .012, .002, 0xf2f4f5, x, .621, .0463, 0, 0, 0, .0008, 1); for (let i = 0; i < 11; i++) { const a = -2.2 + i * .44; h.box(.0016, .0045, .001, x === 0 && i < 4 ? 0x3d86d8 : x === 0 && i > 6 ? 0xd2433a : 0x9aa1a7, x + Math.sin(a) * .0345, .608 + Math.cos(a) * .0345, .0293, 0, 0, -a); } }
  place(G, b, 'gloss', 0, .0, z0, 0, 0); place(G, s, 'satin', 0, 0, z0); place(G, h, 'hard', 0, 0, z0);
}
// Ince cerceve: disi w x h, kalinlik t
const frame = (w, h, r, t, x, y, z) => grid(R(0, Math.PI * 2, 72), [0, 1, 2, 3], (a, i) => { const o = [[t, 0], [t * .6, .0025], [0, .0025], [-.0004, 0]][i], rr = (c, s, W, H) => { const e = .18; return [sq(c, e) * (W - o[0] * 2) / 2, sq(s, e) * (H - o[0] * 2) / 2]; }, [px, py] = rr(Math.cos(a), Math.sin(a), w, h); return [x + px, y + py, z + o[1]]; }, true);

function consoleBox(G) {
  const top = curve([[-.36, .575], [-.28, .560], [-.15, .548], [0, .545], [.3, .545], [.5, .552], [.56, .560], [.9, .555]]), w = curve([[-.36, .140], [-.2, .116], [0, .104], [.4, .098], [.9, .098]]);
  const P = [[1.06, 0], [1.03, .30], [1.01, .70], [.985, .90], [.94, .965], [.87, .995], [.78, 1], [.55, 1], [.3, 1], [0, 1]];
  const S = grid(R(-.36, .9, 60), P.map((_, i) => i), (z, i) => [w(z) * P[i][0], mix(.25, top(z), P[i][1]), z]); let H = center(S);
  const tray = poly([[-.262, 0], [-.262, .070], [-.125, .070], [-.125, 0]], .012), up = f => (x, y, z) => y > .5 ? f(z, x) : 9; let t;[t, H] = cut(H, up(tray)); const d = [0, -1, 0]; G.get('carpet').surf(both(shift(t, .035, d)), 0x141618); G.get('hard').surf(both(skirt(t, .035, { dir: d })), 0x17191c);
  // Bardaklik
  for (const [cx, cz, r] of [[0, .215, .037]]) { let c;[c, H] = cut(H, (x, y, z) => y > .5 ? Math.hypot(x - cx, z - cz) - r : 9); G.get('hard').surf(both(shift(c, .055, d)), 0x0c0d0f).surf(both(skirt(c, .055, { dir: d })), 0x141619); G.get('satin').lathe([[r - .001, -.002], [r + .001, .003], [r + .006, .003], [r + .008, -.001]], PAL.satin, cx, top(cz) + .0005, cz, 0, 0, 0, 40); }
  G.get('hard').surf(both(H), 0x3b3f43);
  // Vites korugu cercevesi
  G.get('gloss').surf(grid(R(0, Math.PI * 2, 64), [0, 1, 2, 3], (a, i) => { const o = [[1, -.001], [.985, .005], [.84, .006], [.80, -.004]][i]; return [sq(Math.cos(a), .45) * .068 * o[0], .546 + o[1], -.035 + sq(Math.sin(a), .45) * .078 * o[0]]; }), 0x0c0e10);
  // El freni yuvasi ve kolcak
  G.get('hard').rbox(.045, .004, .30, 0x0a0b0c, .065, .5475, .40, 0, 0, 0, .002); G.get('leather').surf(pillow(0, .600, .735, .172, .075, .34, { e: .28, p: .45 }), PAL.bolster); for (let i = 0; i < 40; i++) for (const s of [-1, 1]) G.get('satin').rbox(.0015, .0015, .005, PAL.stitch, s * .070, .6325, .59 + i * .0074, 0, 0, s * -.4, .0006, 1);
}

function steering(sw) {
  const G = new Kit(), L = G.get('leather'), H = G.get('hard'), T = G.get('satin'), Rw = .182;
  const rim = (r, e) => grid(R(0, Math.PI * 2, 120), R(0, Math.PI * 2, 18), (a, b) => { const g = 1 + .10 * Math.exp(-(((Math.abs(Math.sin(a) - .42) < 1 ? Math.atan2(Math.sin(a), Math.abs(Math.cos(a))) : 0) - .42) ** 2) / .012), rr = r * g, c = Rw + Math.cos(b) * rr * .94; return [Math.cos(a) * c, Math.sin(a) * c, Math.sin(b) * rr * 1.12]; });
  L.surf(rim(.0163), 0x17191b);
  for (let i = 0; i < 150; i++) { const a = i / 150 * Math.PI * 2; T.rbox(.0055, .0014, .0014, PAL.stitch, Math.cos(a) * (Rw - .0158), Math.sin(a) * (Rw - .0158), .0035, 0, 0, a + Math.PI / 2, .0006, 1); }
  H.add(new THREE.TorusGeometry(Rw, .0170, 10, 6, .075).rotateZ(Math.PI / 2 - .0375), 0xb3171c); // tepe isareti: direksiyonun ne kadar dondugu gorunsun
  const spoke = (P, d, z) => { const s = new THREE.Shape(); P.forEach(([c, x, y], i) => i ? c ? s.quadraticCurveTo(...c, x, y) : s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .0045, bevelThickness: .005, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, z); };
  for (const s of [1, -1]) {
    const m = P => P.map(([c, x, y]) => [c && [c[0] * s, c[1]], x * s, y]); H.add(spoke(m([[0, .050, .030], [[.10, .038], .170, .040], [0, .176, .006], [[.12, -.008], .070, -.045], [0, .040, -.050]]), .010, -.010), 0x1d2023);
    T.add(spoke(m([[0, .073, .0265], [[.11, .033], .157, .035], [0, .160, .029], [[.12, .024], .079, .018]]), .003, .0025), PAL.satin); T.add(spoke(m([[0, .078, -.022], [[.11, -.012], .160, .006], [0, .160, .012], [[.12, .000], .080, -.012]]), .003, .0025), PAL.satin);
    for (const [x, y] of [[.098, .010], [.120, .0135], [.142, .0175]]) { H.rbox(.0175, .0125, .010, 0x0c0d0f, s * x, y, .006, 0, 0, s * .12, .0035); H.rbox(.006, .0014, .001, 0xd8dde0, s * x, y, .0112, 0, 0, s * .12, .0004, 1); if (x !== .120) H.rbox(.0014, .006, .001, 0xd8dde0, s * x, y, .0112, 0, 0, s * .12, .0004, 1); }
    H.add(spoke(m([[0, .012, -.05], [[.020, -.10], .034, -.172], [0, .060, -.166], [[.046, -.10], .052, -.045]]), .008, -.010), 0x1d2023); T.add(spoke(m([[0, .030, -.078], [[.034, -.12], .042, -.160], [0, .048, -.158], [[.041, -.12], .039, -.078]]), .002, .001), PAL.satin);
  }
  // Hava yastigi kapagi (korna)
  const pad = (k, z0, d) => grid(R(0, Math.PI * 2, 64), [0, .25, .5, .7, .85, .94, 1], (a, r) => { const q = r * k, y = sq(Math.sin(a), .72) * .066 * q; return [sq(Math.cos(a), .72) * (.080 + .10 * y) * q, y - .006, z0 + d * (1 - r ** 5) - .012 * (r ** 9)]; }, true);
  const P0 = pad(1, .014, .018); L.surf(P0[4] ? P0 : P0, 0x1a1c1f); L.surf(flip(pad(1.02, .002, .004)), 0x0c0d0e).surf(skirt(pad(1.02, .006, .0), .03, { dir: [0, 0, -1], out: true }), 0x131517);
  T.lathe([[.0155, 0], [.0175, .003], [.0195, .0025], [.0205, 0]], PAL.satin, 0, .004, .0318, Math.PI / 2, 0, 0, 36); H.cyl(.0155, .0155, .002, 0x0d0e10, 0, .004, .0322, 30, Math.PI / 2); T.add(new THREE.TorusGeometry(.0085, .0019, 8, 20), PAL.satin, 0, .004, .0335);
  sw.add(G.group(.82));
}

function door(G, s) { // s: -1 sol, 1 sag. Yuzey: (z, y) -> x
  const build = (z0, z1, arm) => {
    const a = z => smooth(arm[0], arm[0] + .16, z) * smooth(arm[1], arm[1] - .07, z), fx = (z, y) => { const k = a(z), up = smooth(.935, .90, y); let x = .792 - .030 * up; x -= .010 * smooth(.80, .79, y); x -= k * .062 * smooth(.7585, .7525, y) * smooth(.60, .715, y); x -= .030 * smooth(.50, .44, y) * smooth(z0, z0 + .12, z) * smooth(z1, z1 - .10, z); return x; };
    const ys = [.27, .30, .34, .38, .41, .44, .46, .48, .50, .53, .57, .60, .62, .64, .66, .68, .70, .715, .73, .745, .7525, .754, .7555, .757, .7585, .765, .78, .79, .795, .80, .82, .85, .88, .90, .91, .92, .93, .937];
    const S0 = grid(R(z0, z1, 44), ys, (z, y) => [-fx(z, y), y, z]); // sol kapi: ice bakan normal +x
    let [low, up] = cut(S0, (x, y) => y - .795); const ins = poly([[z0 + .07, .635], [z0 + .05, .775], [z1 - .05, .775], [z1 - .07, .60], [z0 + .16, .575]], .012); let cl;[cl, low] = cut(low, (x, y, z) => ins(z, y)); const [cloth, rest] = cut(cl, (x, y, z) => Math.min(x + .752 + 9 * (x < -.7505), .5)); void rest;
    const [armp, flatp] = cut(cl, (x) => -.7485 - x), q = S => s < 0 ? S : mirror(S); void cloth;
    G.get('soft').surf(q(up), PAL.up); G.get('leather').surf(q(armp), PAL.bolster); G.get('cloth').surf(q(flatp), PAL.cloth); const [pk, body] = cut(low, (x, y, z) => poly([[z0 + .10, .30], [z0 + .10, .475], [z1 - .12, .475], [z1 - .12, .30]], .02)(z, y)); G.get('carpet').surf(q(shift(pk, .004)), 0x17191b); G.get('hard').surf(q(body), PAL.low);
    const sp = R(z0 + .03, z1 - .03, 16).map(z => [s * (fx(z, .80) - .001), .7965, z]); G.get('satin').tube(sp, .0045, PAL.satin, 40, 8); return fx;
  };
  const f = build(-.70, .47, [-.30, .44]); build(.50, 1.27, [.56, 1.12]);
  const T = G.get('satin'), H = G.get('hard'), x = s * .752;
  for (const z of [-.06, .74]) { H.surf((s < 0 ? a => a : mirror)(grid(R(0, Math.PI * 2, 40), [0, .5, .8, 1], (a, r) => [-.7625 - .012 * (1 - r ** 4) + .002 * r, .848 + Math.sin(a) * .026 * r, z + sq(Math.cos(a), .8) * .068 * r])), 0x0b0c0e); T.tube([[x, .848, z - .052], [x - s * .010, .849, z - .035], [x - s * .013, .850, z + .005], [x - s * .008, .849, z + .045]], .0075, PAL.satin, 24, 10); } // kapi kolu
  { const c = [s * .7655, .395, -.50]; H.lathe([[0, .006], [.045, .008], [.062, .004], [.066, -.002]], 0x0e1012, ...c, 0, 0, s * Math.PI / 2, 40); for (let i = 1; i < 6; i++) for (let k = 0; k < i * 7; k++) { const a = k / (i * 7) * Math.PI * 2; H.cyl(.002, .002, .002, 0x000000, c[0] - s * .0085, c[1] + Math.sin(a) * i * .0105, c[2] + Math.cos(a) * i * .0105, 6, 0, 0, Math.PI / 2); } T.add(new THREE.TorusGeometry(.066, .002, 6, 48), PAL.satin, c[0] - s * .001, c[1], c[2], 0, Math.PI / 2); } // hoparlor
  if (s > 0) { H.rbox(.05, .012, .075, 0x0e1012, .712, .758, .16, 0, 0, 0, .004); H.rbox(.020, .010, .030, 0x343a40, .712, .765, .16, .12, 0, 0, .003); }
  for (const [y, z] of [[.965, .485]]) { G.get('liner').rbox(.035, .60, .115, PAL.pillar, s * .698, 1.165, z, 0, 0, s * .335, .012); G.get('hard').rbox(.04, .62, .13, PAL.low, s * .762, .62, z, 0, 0, 0, .012); } // B direk
  G.get('satin').rbox(.012, .06, .03, PAL.satin, s * .641, 1.262, .485, 0, 0, s * .335, .005); G.get('cloth').rbox(.004, .30, .046, 0x1b1d20, s * .684, 1.115, .485, 0, 0, s * .335, .0015, 1); G.get('cloth').rbox(.004, .50, .046, 0x1b1d20, s * .739, .70, .485, 0, 0, s * .035, .0015, 1); // kemer
}

function seat(G, sx, z0, w, rear) {
  const C = G.get('cloth'), B = G.get('leather'), pipe = G.get('hard');
  const back = pillow(0, 0, 0, w, .64, .135, { e: .62, p: .34, nu: 64, nv: 34, fn: ([x, y, z], u, v, d) => { const a = Math.abs(u), b = smooth(.50, .86, a) * (1 - smooth(.25, .95, v) * .75), t = 1 - .16 * smooth(.1, 1, v); return [x * t, y, d < 0 ? z - .052 * b * (rear ? .35 : 1) + .016 * (1 - a) - .012 * Math.exp(-((v + .35) ** 2) / .08) : z]; } });
  const cush = pillow(0, 0, 0, w * 1.02, .165, .53, { e: .50, p: .6, nu: 64, nv: 20, fn: ([x, y, z], u, v, d) => { const a = Math.abs(u), b = smooth(.52, .88, a); return [x, v > 0 ? y + .034 * b * (rear ? .3 : 1) - .014 * (1 - a) + .012 * smooth(.3, 1, -d) : y, z]; } });
  const put = (S, x, y, z, t) => { const c = Math.cos(t), s = Math.sin(t), o = S.slice(); for (let i = 0; i < o.length; i += K) { const [a, b, d, e, f, g] = S.slice(i, i + 6); o[i] = a + x; o[i + 1] = b * c - d * s + y; o[i + 2] = b * s + d * c + z; o[i + 3] = e; o[i + 4] = f * c - g * s; o[i + 5] = f * s + g * c; } return o; };
  const zone = (S, f, x, y, z, t) => { const [l, r] = line(S, f, .0022), [i, o] = cut(r, f); pipe.surf(put(l, x, y, z, t), 0x0a0b0c); C.surf(put(i, x, y, z, t), PAL.cloth); B.surf(put(o, x, y, z, t), PAL.bolster); };
  const n = rear ? .40 : .29; zone(back, (x, y, z) => Math.max(z + .012, poly([[-w * n, -.25], [-w * n * .86, .225], [w * n * .86, .225], [w * n, -.25]], .018)(x, y)), sx, .815, z0 + .305, .24); zone(cush, (x, y, z) => Math.max(.01 - y, poly([[-w * n * .93, -.185], [-w * n * .93, .24], [w * n * .93, .24], [w * n * .93, -.185]], .018)(x, z)), sx, .475, z0 - .005, -.085);
  for (const hx of rear ? [-.33, .33] : [0]) { B.surf(put(pillow(0, 0, 0, .255, .165, .095, { e: .55, p: .5, nu: 48, nv: 24, fn: ([x, y, z], u, v, d) => [x * (1 - .10 * v), y, z + (d < 0 ? .010 * (1 - Math.abs(u)) : 0)] }), sx + hx, 1.235, z0 + .395, .16), PAL.bolster); for (const q of [-.045, .045]) G.get('satin').cyl(.0055, .0055, .09, PAL.satin, sx + hx + q, 1.145, z0 + .388, 12, .20); }
  if (!rear) { G.get('hard').rbox(w * .96, .10, .46, 0x15171a, sx, .365, z0, 0, 0, 0, .02); for (const s of [-1, 1]) { G.get('satin').rbox(.022, .018, .62, 0x6b7176, sx + s * .17, .290, z0, 0, 0, 0, .004); G.get('hard').rbox(.028, .10, .36, 0x17191c, sx + s * w * .52, .40, z0 + .05, 0, 0, 0, .012); } }
}

function shellTrim(G, O) { // tavan ve direkler: dis kabugun ic yuzu
  const inn = S => flip(shift(S, .019)), roof = O.roof.concat(O.hatchTop.filter(() => false)); let [hi, lo] = cut(inn(roof), (x, y, z) => 1.385 - y), belt;[belt, lo] = cut(lo, (x, y) => y - .985); G.get('hard').surf(both(belt), 0x1c1e21); G.get('liner').surf(both(hi), PAL.liner).surf(both(lo), PAL.pillar); { const [a, b] = cut(skirt(O.roof, .020), (x, y) => 1.02 - y); G.get('liner').surf(both(a), PAL.pillar); G.get('hard').surf(both(b), 0x1c1e21); } G.get('hard').surf(both(inn(O.band)), 0x17191b);
  for (const s of [-1, 1]) { // guneslik, tutamak
    const v = new Mesher(); v.rbox(.34, .016, .150, 0xb9b5ab, 0, 0, 0, 0, 0, 0, .007, 4); v.rbox(.13, .004, .060, 0xa29e94, 0, -.009, .01, 0, 0, 0, .002); place(G, v, 'liner', s * .31, 1.398, .035, s * .06, .16); G.get('satin').cyl(.005, .005, .05, 0x8f9498, s * .125, 1.396, -.022, 10, 0, 0, Math.PI / 2);
    for (const z of s > 0 ? [.30, .86] : [.86]) G.get('hard').tube([[s * .590, 1.385, z - .10], [s * .565, 1.352, z - .082], [s * .560, 1.344, z], [s * .565, 1.352, z + .082], [s * .590, 1.385, z + .10]], .0095, 0x9c988e, 30, 10);
  }
  G.get('liner').surf(grid(R(0, Math.PI * 2, 56), [0, .6, .85, .95, 1], (a, r) => [sq(Math.cos(a), .4) * .105 * r, 1.414 + .024 * r ** 6, .10 + sq(Math.sin(a), .4) * .092 * r]), 0xa8a499); G.get('hard').rbox(.155, .010, .088, 0x8d8a81, 0, 1.414, .13, 0, 0, 0, .006); for (const x of [-.03, .03]) G.get('hard').rbox(.034, .007, .018, 0x3b3f43, x, 1.411, .050, 0, 0, 0, .003);
}
function floor(G) {
  const c = G.get('carpet'); c.surf(grid(R(-.80, .80, 24), R(-.80, 1.40, 30), (x, z) => [x, .238 + .30 * smooth(-.56, -.80, z), z], false).map((v, i) => v), PAL.carpet); c.box(1.6, .5, .02, 0x101214, 0, .66, -.80);
  for (const s of [-1, 1]) { G.get('hard').rbox(.075, .085, 2.1, PAL.low, s * .775, .265, .35, 0, 0, 0, .018); c.rbox(.44, .010, .50, 0x26292c, s * .40, .247, -.28, 0, 0, 0, .005); G.get('leather').surf(frameFlat(s * .40, .2535, -.28, .43, .49), 0x0d0e0f); c.rbox(.42, .010, .30, 0x26292c, s * .40, .247, .80, 0, 0, 0, .005); }
  G.get('hard').rbox(.062, .21, .018, 0x1a1c1f, -.675, .385, -.60, -.75, 0, 0, .006); for (let i = 0; i < 6; i++) G.get('hard').rbox(.05, .007, .005, 0x3a3f44, -.675, .325 + i * .024, -.535 - i * .0225, -.75, 0, 0, .002, 1); // sol ayak dayama
}
const frameFlat = (x, y, z, w, d) => grid(R(0, Math.PI * 2, 60), [0, 1, 2], (a, i) => { const o = [1, .985, .965][i], h = [0, .002, 0][i]; return [x + sq(Math.cos(a), .22) * w / 2 * o, y + h, z + sq(Math.sin(a), .22) * d / 2 * o]; });
function pedals(G) { // debriyaj, fren, gaz
  const H = G.get('hard'), T = G.get('satin');
  for (const [x, w, h, y] of [[-.15, .074, .066, .375], [-.01, .084, .062, .375], [.115, .052, .135, .36]]) { const q = new Mesher(), t = new Mesher(); t.rbox(w, h, .007, 0xaab0b5, 0, 0, 0, 0, 0, 0, .003); q.rbox(w * .86, h * .88, .010, 0x17191b, 0, 0, .003, 0, 0, 0, .004); const n = Math.round(h / .013); for (let i = 0; i < n; i++) q.rbox(w * .76, .0045, .006, 0x34393e, 0, (i - (n - 1) / 2) * .0118, .0075, 0, 0, 0, .002, 1); place(G, t, 'satin', DX + x, y, -.495, 0, -.45); place(G, q, 'hard', DX + x, y, -.495, 0, -.45); H.tube([[DX + x, y, -.503], [DX + x, y + .05, -.535], [DX + x, y + .14, -.585], [DX + x, y + .24, -.60]], .0085, 0x23272b, 14, 8); }
}
function handles(G) { // kaput kolu, sol kapi kumandalari
  const H = G.get('hard'); H.rbox(.088, .034, .05, 0x101214, -.66, .502, -.352, .25, 0, 0, .010); H.rbox(.066, .016, .034, 0x24282c, -.66, .494, -.320, .25, 0, 0, .006);
  H.rbox(.056, .012, .235, 0x0c0e10, -.712, .7605, .150, 0, 0, 0, .005); H.cyl(.0195, .0215, .008, 0x16181b, -.712, .769, .075, 32); H.cyl(.0105, .0125, .014, 0x3a4046, -.712, .778, .075, 24); H.rbox(.003, .003, .008, 0xe8ecee, -.712, .7855, .070, 0, 0, 0, .001, 1);
  for (const z of [.135, .185]) for (const x of [-.726, -.698]) { H.rbox(.0225, .012, .036, 0x2c3136, x, .769, z, .14, 0, 0, .004); H.rbox(.008, .001, .010, 0xdfe4e7, x, .7755, z - .002, .14, 0, 0, .0004, 1); } H.rbox(.020, .008, .018, 0x2c3136, -.712, .768, .235, 0, 0, 0, .003);
}

export function buildCabin(O, solids, canvases) {
  const g = new THREE.Group(), G = new Kit(), A = {}; dashboard(G); binnacle(G); stack(G); consoleBox(G); for (const s of [-1, 1]) { door(G, s); seat(G, s * DX, .40, .52, false); } seat(G, 0, 1.13, 1.30, true); shellTrim(G, O); floor(G); pedals(G); handles(G);
  // Direksiyon mili, kollar
  const sw = A.wheel = new THREE.Group(); steering(sw); const col = new THREE.Group(); col.position.set(DX, .825, -.20); col.rotation.x = -.42; col.add(sw);
  { const C = new Kit(); C.get('hard').surf(grid(R(0, Math.PI * 2, 40), [0, 1, 2, 3, 4], (a, i) => { const [z, k] = [[-.030, .72], [-.034, .95], [-.045, 1], [-.13, 1.04], [-.24, 1.05]][i]; return [sq(Math.cos(a), .6) * .052 * k, sq(Math.sin(a), .6) * .046 * k - .012, z]; }, false), 0x1a1c1f); C.get('hard').cyl(.03, .034, .035, 0x0d0e10, 0, 0, -.022, 24, Math.PI / 2); C.get('satin').lathe([[.008, 0], [.012, .003], [.014, 0]], PAL.satin, .060, -.018, -.095, 0, 0, -Math.PI / 2, 20); col.add(C.group(.55)); }
  const stalk = s => { const p = new THREE.Group(), q = new Kit(), m = q.get('hard'); m.surf(grid(R(0, Math.PI * 2, 18), [0, 1, 2, 3, 4, 5, 6], (a, i) => { const [x, r, f] = [[.040, .010, 1], [.10, .0088, 1], [.155, .0092, .9], [.19, .0125, .75], [.235, .0130, .72], [.246, .010, .7], [.248, 0, .7]][i]; return [s * x, Math.sin(a) * r * f, Math.cos(a) * r * 1.1]; }, s < 0), 0x121416); m.add(new THREE.TorusGeometry(.0112, .0016, 6, 20), 0x5a6167, s * .188, 0, 0, 0, Math.PI / 2, 0, [1, .8, 1]); p.add(q.group(.7));
    const ic = new THREE.Mesh(new THREE.PlaneGeometry(.040, .012), std({ transparent: true, roughness: .6, map: tex(160, 48, c => { c.strokeStyle = c.fillStyle = '#e9eef0'; c.lineWidth = 4; if (s < 0) { c.beginPath(); c.moveTo(26, 8); c.arc(26, 24, 16, -1.57, 1.57); c.closePath(); c.fill(); for (const y of [12, 20, 28, 36]) { c.beginPath(); c.moveTo(20, y); c.lineTo(4, y); c.stroke(); } c.beginPath(); c.moveTo(84, 24); c.lineTo(100, 10); c.lineTo(100, 38); c.moveTo(150, 24); c.lineTo(134, 10); c.lineTo(134, 38); c.fill(); } else { c.beginPath(); c.moveTo(20, 40); c.lineTo(30, 12); c.quadraticCurveTo(80, -2, 130, 12); c.lineTo(140, 40); c.quadraticCurveTo(80, 26, 20, 40); c.stroke(); c.beginPath(); c.moveTo(80, 36); c.lineTo(112, 10); c.stroke(); } }, { repeat: false }) })); ic.position.set(s * .214, .0025, .0145); ic.rotation.x = -.15; p.add(ic); p.position.z = -.055; col.add(p); return p; }; A.stalk = stalk(-1); stalk(1); g.add(col);
  // Ekranlar
  const scr = (c, w, h, ...p) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(...p); g.add(m); return [t, m]; };
  { const [t, m] = scr(canvases.cc, PANEL.w, PANEL.h, PANEL.x, PANEL.y, PANEL.z); m.rotation.x = PANEL.rx; A.ct = t; } A.nt = scr(canvases.nav, .225, .131, 0, .745, -.3075)[0];
  // Vites kolu: korukla
  const gl = A.gearL = new THREE.Group(); { const q = new Kit(), boot = grid(R(0, Math.PI * 2, 60), R(0, 1, 16), (a, v) => { const f = 1 + .07 * Math.sin(v * 26) * (1 - v) + .05 * Math.cos(a * 4) * (1 - v) * v * 2, k = mix(1, .17, Math.pow(v, .72)) * f; return [sq(Math.cos(a), mix(.5, 1, v)) * .054 * k, .004 + v * .098, sq(Math.sin(a), mix(.5, 1, v)) * .062 * k]; }, true); q.get('leather').surf(flip(flip(boot)), 0x1b1d1f); q.get('satin').cyl(.0065, .0075, .12, PAL.satin, 0, .13, 0, 16); q.get('satin').lathe([[.008, .150], [.0145, .156], [.0150, .163], [.012, .168]], PAL.satin, 0, 0, 0, 0, 0, 0, 28); q.get('leather').surf(grid(R(0, Math.PI * 2, 40), R(0, 1, 16), (a, v) => { const r = .0135 + .0125 * Math.sin(Math.min(1, v * 1.25) * Math.PI / 2) , k = v > .8 ? Math.sqrt(Math.max(0, 1 - ((v - .8) / .2) ** 2)) * .35 + .65 * (v < 1 ? 1 : 0) : 1; return [Math.cos(a) * r * (v === 1 ? 0 : k), .166 + v * .062, Math.sin(a) * r * 1.06 * (v === 1 ? 0 : k)]; }, true), 0x151719); gl.add(q.group(.75)); const d = decal('gear', '#131416', '#ffffff', .0165, 1); flat(d, 0, .2292, 0, 0); gl.add(d); gl.position.set(0, .54, -.035); g.add(gl); }
  // El freni
  const hb = A.hb = new THREE.Group(); { const q = new Kit(); q.get('leather').surf(grid(R(0, Math.PI * 2, 24), [0, .04, .12, .3, .55, .8, .93, .98, 1], (a, v) => { const r = [[0, .008], [.04, .013], [.12, .0135], [.3, .0150], [.55, .0160], [.8, .0165], [.93, .0155], [.98, .012], [1, .007]].reduce((p, [k, r]) => k <= v ? r : p, .008); return [Math.cos(a) * r, Math.sin(a) * r * 1.12 + .004 * Math.sin(v * 3.1), -.05 - v * .215]; }, true), 0x17191b); q.get('satin').cyl(.0065, .0065, .024, PAL.satin, 0, 0, -.272, 16, Math.PI / 2); q.get('satin').rbox(.016, .022, .12, 0x6d7378, 0, -.004, -.005, 0, 0, 0, .005); hb.add(q.group(.7)); hb.position.set(.065, .565, .42); g.add(hb); }
  const lamp = A.lamp = new THREE.Mesh(new THREE.BoxGeometry(.135, .008, .070), std({ color: 0xf1eee2, roughness: .35, emissive: 0xffe2a8, emissiveIntensity: 0 })); lamp.position.set(0, 1.408, .13); g.add(lamp);
  for (const [k, s, r, ...p] of [['hood', .020, [-1.25, 0, 0], -.66, .5035, -.3165], ['mirror', .009, [-Math.PI / 2, 0, 0], -.712, .7675, .047]]) { const d = decal(k, '#101214', '#ffffff', s); d.position.set(...p); d.rotation.set(...r); g.add(d); }
  const S = G.group(); bakeAO([...solids, ...S.children.map(m => m.geometry)], S.children.map(m => m.geometry)); g.add(S); A.static = S; A.group = g; return A;
}
