// Otomobil modeli: kesit kaydirma (loft) ile govde, kokpit, aynalar. On yon -Z.
import * as THREE from 'three';
import { Mesher } from './geo.js';
import { tex, plate } from './textures.js';
import { SPEC } from './vehicle.js';
import { split, bays, controls, gearDecal, PANEL } from './parts.js';

const curve = (K, z) => { if (z <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (z <= K[i][0]) { const [a, va] = K[i - 1], [b, vb] = K[i], [, v0] = K[Math.max(0, i - 2)], [, v3] = K[Math.min(K.length - 1, i + 1)], t = (z - a) / (b - a); const m0 = (vb - v0) * .5 * .7, m1 = (v3 - va) * .5 * .7; return (2 * t ** 3 - 3 * t * t + 1) * va + (t ** 3 - 2 * t * t + t) * m0 + (-2 * t ** 3 + 3 * t * t) * vb + (t ** 3 - t * t) * m1; } return K[K.length - 1][1]; };
const TOP = [[-2.03, .60], [-1.98, .68], [-1.85, .755], [-1.5, .83], [-1.1, .885], [-.8, .925], [0, .94], [1, .965], [1.75, .985], [1.96, .94], [2.03, .82]];
const ROOF = [[-.82, .91], [-.45, 1.155], [-.05, 1.385], [.18, 1.445], [.6, 1.47], [1.1, 1.45], [1.48, 1.395], [1.72, 1.19], [1.94, .97]];
const AX = [-1.27, 1.28], WR = .31;
const halfW = z => { const e = Math.max(0, (Math.abs(z) - 1.25) / .78); const q = Math.max(0, (Math.abs(z) - 1.9) / .13); return .87 * (1 - .24 * e ** 3) * (1 - .10 * q * q); };
const bot = z => { const b = .2 + .1 * Math.max(0, (Math.abs(z) - 1.7) / .33); for (const a of AX) { const d = z - a; if (Math.abs(d) < .37) return Math.max(b, WR + Math.sqrt(.37 ** 2 - d * d)); } return b; };

// Yumusak normalli izgara yuzeyi; pick(r,c) -> hangi gruba girecegi
function loft(rows, pick, uvf) {
  const nr = rows.length, nc = rows[0].length, pos = [], idx = []; rows.forEach(r => r.forEach(p => pos.push(...p)));
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = r * nc + c, b = a + 1, d = a + nc, e = d + 1; idx.push(a, d, e, a, e, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, out = {};
  for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) {
    const k = pick(r, c); if (!k) continue; const m = out[k] ||= new Mesher(), a = r * nc + c, b = a + 1, d = a + nc, e = d + 1;
    for (const i of [a, d, e, a, e, b]) { const u = uvf ? uvf(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]) : [0, 0]; m.vert(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], N.getX(i), N.getY(i), N.getZ(i), u[0], u[1], { r: 1, g: 1, b: 1 }); }
  }
  return out;
}
const merge = (t, s) => { for (const k of ['pos', 'nor', 'uv', 'col']) for (const v of s[k]) t[k].push(v); };
const mirrorRow = h => [...h.map(([x, y, z]) => [-x, y, z]), ...h.slice(0, -1).reverse()]; // sol alttan sag alta

let cache;
export function carParts() {
  if (cache) return cache;
  const paint = new Mesher(), glass = new Mesher(), det = new Mesher(), head = new Mesher(), tail = new Mesher(), sigL = new Mesher(), sigR = new Mesher();
  const st = new Set(); for (let z = -2.03; z <= 2.031; z += .07) st.add(+z.toFixed(3)); for (const a of AX) for (const d of [-.371, -.366, -.34, -.3, .3, .34, .366, .371]) st.add(+(a + d).toFixed(3)); [-2.01, -1.985, 1.985, 2.01, 2.03, -1.6, -1.52, 1.66].forEach(z => st.add(z));
  const zs = [...st].sort((a, b) => a - b);
  const uvf = (x, y, z) => [(z + 2.05) / 4.1, Math.min(.999, y / 1.05)];
  const sec = z => { const w = halfW(z), b = bot(z), t = curve(TOP, z), h = t - b; return [[.90 * w, b], [.97 * w, b + .1 * h], [w, b + .42 * h], [.995 * w, b + .68 * h], [.972 * w, b + .86 * h], [.93 * w, b + .955 * h], [.82 * w, t], [.5 * w, t + .016], [0, t + .024]].map(([x, y]) => [x, y, z]); };
  const rows = zs.map(z => mirrorRow(sec(z))); const pickLamp = (a, b, c) => { const k = c < 8 ? c : 15 - c; if (k === 3 || k === 4) { if (b <= -1.599 && a >= -1.99) return 'h'; if (a >= -1.601 && b <= -1.519) return c < 8 ? 'l' : 'r'; } if (a >= 1.659 && b <= 2.011) { if (k === 4 || k === 3) return 't'; if (k === 2) return c < 8 ? 'l' : 'r'; } return 'p'; };
  const L = loft(rows, (r, c) => zs[r] >= -.80 && zs[r + 1] <= 1.76 && c >= 6 && c <= 9 ? null : pickLamp(zs[r], zs[r + 1], c), uvf); // kabin ustu acik
  merge(paint, L.p); merge(head, L.h); merge(tail, L.t); merge(sigL, L.l); merge(sigR, L.r);
  for (const [z, s] of [[-2.03, -1], [2.03, 1]]) { const r = mirrorRow(sec(z)), n = r.length; for (let i = 0; i < n >> 1; i++) { const a = r[i], b = r[i + 1], c = r[n - 2 - i], d = r[n - 1 - i]; s > 0 ? paint.quad(a, d, c, b, [.01, .1, .01, .1]) : paint.quad(a, b, c, d, [.01, .1, .01, .1]); } }
  // Kabin
  const gz = [-.82, -.7, -.55, -.42, -.3, -.16, -.03, .08, .2, .32, .44, .52, .7, .9, 1.06, 1.14, 1.28, 1.42, 1.5, 1.6, 1.7, 1.8, 1.94];
  const gW = y => .785 - .2 * Math.max(0, (y - .93) / .53);
  const grow = z => { const yr = curve(ROOF, z), yb = Math.min(curve(TOP, z) - .03, yr - .002), yg = Math.max(yb, yr - .10); return [[gW(yb), yb], [gW(yg), yg], [gW(yr) + .005, Math.max(yb, yr - .045)], [gW(yr) - .05, yr - .004], [gW(yr) * .5, yr + .014], [0, yr + .02]].map(([x, y]) => [x, y, z]); };
  const cab = loft(gz.map(z => mirrorRow(grow(z))), (r, c) => {
    const z0 = gz[r], z1 = gz[r + 1], k = c < 5 ? c : 9 - c; // 0 yan cam ... 4 tavan ortasi
    if (k === 0) return (z0 >= -.43 && z1 <= .45) || (z0 >= .51 && z1 <= 1.07) || (z0 >= 1.13 && z1 <= 1.43) ? 'g' : z0 > .4 && z0 < .5 || z0 > 1 && z0 < 1.1 ? 'b' : 'p';
    if (k >= 3) return z1 <= -.02 || (z0 >= 1.49 && z1 <= 1.81) ? 'g' : 'p'; return 'p';
  }, () => [.5, .999]);
  merge(paint, cab.p); merge(glass, cab.g); { const b = cab.b; if (b) { b.col = b.col.map(() => .02); merge(det, b); } }
  // Ayrintilar
  const K = 0x0e1011, Cr = 0xb9bec2;
  const core = det.pos.length / 3; det.box(1.2, .48, 3.7, 0x080909, 0, .42, 0);
  for (const a of AX) for (const s of [-1, 1]) det.add(new THREE.TorusGeometry(.375, .016, 6, 24, Math.PI), K, s * .862, WR, a, 0, Math.PI / 2);
  for (const s of [-1, 1]) { det.box(.05, .1, 1.72, K, s * .845, .235, 0); det.box(.025, .022, .17, Cr, s * .872, .80, .30); det.box(.025, .022, .17, Cr, s * .868, .82, 1.02); det.box(.012, .016, 1.95, K, s * .792, .945, .42); }
  det.box(.84, .07, .03, K, 0, .545, -2.03); det.box(.86, .012, .04, Cr, 0, .585, -2.03); det.box(.9, .12, .03, K, 0, .335, -2.03); det.box(1.2, .13, .05, K, 0, .36, 2.01);
  for (const s of [-1, 1]) { det.cyl(.006, .006, .5, K, s * .3 - .2, .965, -.72, 6, 0, 0, Math.PI / 2 - .08); }
  det.cyl(.008, .004, .32, K, 0, 1.55, 1.25, 6, .5);
  const pod = (m, col, x, y, z, w, h, d, ry, rx = 0) => m.add(new THREE.SphereGeometry(.5, 16, 10), col, x, y, z, rx, ry, 0, [w, h, d]);
  for (const s of [-1, 1]) { pod(det, 0xf2f6f8, s * .60, .37, -1.985, .13, .07, .06, 0); }
  // Yan ayna kabuklari
  for (const s of [-1, 1]) { const k0 = paint.uv.length; paint.add(new THREE.SphereGeometry(.5, 18, 12), 0xffffff, s * .985, 1.0, -.372, 0, s * -.32, 0, [.25, .185, .125]); for (let i = k0; i < paint.uv.length; i += 2) { paint.uv[i] = .5; paint.uv[i + 1] = .999; } det.box(.232, .162, .06, K, s * .985, 1.0, -.325, 0, s * -.32); det.box(.14, .03, .06, K, s * .86, .945, -.42, 0, 0, s * .2); pod(s < 0 ? sigL : sigR, 0xffffff, s * 1.05, 1.0, -.475, .12, .025, .08, 0); }
  // Jant + lastik
  const wheel = new Mesher(); { const p = [[.19, -.1], [.27, -.1], [.3, -.085], [.308, -.05], [.308, .05], [.3, .085], [.27, .1], [.19, .1]].map(([r, y]) => new THREE.Vector2(r, y)); wheel.add(new THREE.LatheGeometry(p, 24), 0x141516, 0, 0, 0, 0, 0, Math.PI / 2); wheel.cyl(.2, .2, .1, 0x1c1e20, 0, 0, 0, 24, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { wheel.add(new THREE.TorusGeometry(.2, .012, 5, 20), 0xc8cdd1, s * .094, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i * 1.2566; for (const o of [-.16, .16]) wheel.box(.028, .17, .03, 0xb9bfc4, s * .075, Math.cos(a + o * .8) * .115, Math.sin(a + o * .8) * .115, a + o * .8); } wheel.cyl(.045, .045, .03, 0xd6dadd, s * .085, 0, 0, 16, 0, 0, Math.PI / 2); } }
  // Park halindeki araclar icin hafif teker
  const low = new Mesher(); low.cyl(.305, .305, .19, 0x141516, 0, 0, 0, 16, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { low.cyl(.2, .2, .012, 0x8b9196, s * .093, 0, 0, 12, 0, 0, Math.PI / 2); low.cyl(.13, .13, .012, 0x2a2d30, s * .096, 0, 0, 5, 0, 0, Math.PI / 2); }
  return cache = { core, wheelLow: low.geometry(), paint: paint.geometry(), glass: glass.geometry(), det: det.geometry(), head: head.geometry(), tail: tail.geometry(), sigL: sigL.geometry(), sigR: sigR.geometry(), wheel: wheel.geometry() };
}

// Kapi cizgileri govde dokusunda
let seam; const seams = () => seam ||= tex(2048, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const X = z => (z + 2.05) / 4.1 * w, Y = y => h - y / 1.05 * h; g.strokeStyle = 'rgba(16,16,18,.9)'; g.lineWidth = 3.4; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(X(-.58), Y(.92)); g.lineTo(X(-.63), Y(.7)); g.lineTo(X(-.60), Y(.30)); g.lineTo(X(.47), Y(.30)); g.lineTo(X(.47), Y(.95)); g.moveTo(X(.47), Y(.3)); g.lineTo(X(.86), Y(.30)); g.quadraticCurveTo(X(.9), Y(.66), X(1.14), Y(.76)); g.lineTo(X(1.2), Y(.97)); g.stroke();
  g.lineWidth = 2.4; g.beginPath(); g.moveTo(X(-1.72), Y(.50)); g.lineTo(X(-1.60), Y(.72)); g.moveTo(X(1.70), Y(.50)); g.lineTo(X(1.8), Y(.74)); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(X(-.6), Y(.36), X(.9) - X(-.6), 7);
}, { repeat: false });

const std = o => new THREE.MeshStandardMaterial(o);
export const mats = () => mats.c ||= { glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1114, roughness: .05, metalness: 0, envMapIntensity: 1.5, transparent: true, opacity: .8, depthWrite: false }), darkGlass: std({ color: 0x0c1215, roughness: .06, envMapIntensity: 1.5 }), det: std({ vertexColors: true, roughness: .45, metalness: .25, side: THREE.DoubleSide }), head: std({ color: 0x4d5963, roughness: .06, metalness: .55, envMapIntensity: 1.6, emissive: 0xfff4dc, emissiveIntensity: .03 }) };
export const paintMat = c => new THREE.MeshPhysicalMaterial({ color: c, map: seams(), roughness: .42, metalness: .25, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.15 });
export const PAINTS = [0xe9ebec, 0x9aa1a6, 0x24282c, 0x9c1f22, 0x24466e, 0x6d7378, 0xd8d3c8, 0x395a4a];

// Trafikteki araclar
export function trafficCar(color, plateText) {
  const P = carParts(), M = mats(), g = new THREE.Group(), add = (geo, m, c = true) => { const x = new THREE.Mesh(geo, m); x.castShadow = c; x.receiveShadow = c; g.add(x); return x; };
  add(P.paint, paintMat(color)); add(P.glass, M.darkGlass, false); add(P.det, M.det, false); add(P.head, M.head, false);
  const tail = std({ color: 0x8c0d10, roughness: .2, emissive: 0xff1408, emissiveIntensity: .15 }), L = std({ color: 0xd9822a, roughness: .25, emissive: 0xff8a00, emissiveIntensity: 0 }), Rr = L.clone();
  add(P.tail, tail, false); add(P.sigL, L, false); add(P.sigR, Rr, false);
  const wheels = [[-.77, -1.27], [.77, -1.27], [-.77, 1.28], [.77, 1.28]].map(([x, z]) => { const w = add(P.wheel, M.det, false); w.rotation.order = 'YXZ'; w.position.set(x, WR, z); return w; });
  const pm = std({ map: plate(plateText), roughness: .5 }); for (const [z, r, y] of [[-2.052, Math.PI, .445], [2.045, 0, .56]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .11), pm); p.position.set(0, y, z); p.rotation.y = r; g.add(p); }
  return { group: g, wheels, tail, L, R: Rr };
}
// Park halindeki araclar: yalnizca yakindakiler cizilir
export function parkedCars(scene, list, ground) {
  const P = carParts(), M = mats(), o = new THREE.Object3D(), w = new THREE.Object3D(), FAR = 150;
  const meshes = [[P.paint, paintMat(0xffffff), 1], [P.glass, M.darkGlass], [P.det, M.det], [P.head, M.head], [P.tail, std({ color: 0x8c0d10, roughness: .2 })], [P.sigL, std({ color: 0xc9812f, roughness: .3 })], [P.sigR, std({ color: 0xc9812f, roughness: .3 })]].map(([geo, m, c]) => {
    const im = new THREE.InstancedMesh(geo, m, list.length); im.castShadow = im.receiveShadow = !!c; im.frustumCulled = false; if (c) for (let i = 0; i < list.length; i++) im.setColorAt(i, new THREE.Color(0xffffff)); scene.add(im); return im;
  });
  const wm = new THREE.InstancedMesh(P.wheelLow, M.det, list.length * 4); wm.frustumCulled = false; scene.add(wm);
  for (const p of list) { place(o, p, ground); p.m = o.matrix.clone(); p.col = new THREE.Color(PAINTS[p.c]); p.wm = [[-.77, -1.27], [.77, -1.27], [-.77, 1.28], [.77, 1.28]].map(([x, z]) => { w.position.set(x, WR, z); w.updateMatrix(); return w.matrix.clone().premultiply(p.m); }); }
  let lx = 1e9, lz = 1e9;
  return (x, z) => {
    if (Math.hypot(x - lx, z - lz) < 8) return; lx = x; lz = z; let n = 0;
    for (const p of list) { if (Math.hypot(p.x - x, p.z - z) > FAR) continue; for (const m of meshes) m.setMatrixAt(n, p.m); meshes[0].setColorAt(n, p.col); p.wm.forEach((m, i) => wm.setMatrixAt(n * 4 + i, m)); n++; }
    for (const m of meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; } meshes[0].instanceColor.needsUpdate = true; wm.count = n * 4; wm.instanceMatrix.needsUpdate = true;
  };
}
function place(o, p, ground) { const f = ground(p.z + p.dir.z * 1.27), b = ground(p.z - p.dir.z * 1.27); o.position.set(p.x, (f + b) / 2, p.z); o.rotation.order = 'YXZ'; o.rotation.set(Math.atan2(f - b, 2.54), Math.atan2(-p.dir.x, -p.dir.z), 0); o.updateMatrix(); }

// --- Sinav araci: dis govde + kokpit ---
export class PlayerCar {
  constructor(scene) {
    const t = trafficCar(0xf2f3f3, '34 MEB 027'); Object.assign(this, t); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    for (const w of this.wheels) { this.root.add(w); w.castShadow = true; } this.body.add(t.group); t.group.children.find(m => m.material === mats().darkGlass).material = mats().glass;
    this.ext = t.group; this.openings();
    const band = tex(1024, 128, (g, w, h) => { g.fillStyle = '#c8141d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 78px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SÜRÜCÜ ADAYI', w / 2, h / 2 + 4); }, { repeat: false });
    const bm = std({ map: band, roughness: .5 }), sg = new THREE.Mesh(new THREE.BoxGeometry(.9, .17, .13), [std({ color: 0xc8141d }), std({ color: 0xc8141d }), std({ color: 0xc8141d }), std({ color: 0xc8141d }), bm, bm]); sg.position.set(0, 1.58, .55); sg.castShadow = true; this.ext.add(sg);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .125), new THREE.MeshStandardMaterial({ map: band, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 })); p.position.set(s * .876, .55, .12); p.rotation.y = s * Math.PI / 2; this.ext.add(p); }
    this.interior();
  }

  // Kaput ve bagaj kapagini govdeden ayirir, altlarini doldurur
  openings() {
    const P = carParts(), M = mats(), [pm, gm, dm] = this.ext.children, lin = std({ color: 0x1b1e20, roughness: .85, side: THREE.BackSide }); let [hood, rest] = split(P.paint, (x, y, z) => z > -1.84 && z < -.79 && y > curve(TOP, z) - .004);
    let hatch; [hatch, rest] = split(rest, (x, y, z) => (z > 1.41 && y > curve(ROOF, z) - .05 && y > .9) || (z > 1.6 && y > curve(TOP, z) - .004) || (z > 2.029 && y > .65)); pm.geometry = rest; const [hg, sg] = split(P.glass, (x, y, z) => z > 1.48); gm.geometry = sg;
    dm.geometry = split(P.det, (x, y, z, i) => i >= P.core && i < P.core + 36)[1]; const under = new THREE.Mesh(new THREE.BoxGeometry(1.2, .05, 2.1), std({ color: 0x080909 })); under.position.set(0, .205, .25); this.ext.add(under);
    const flap = (geo, y, z, mats2) => { const g = new THREE.Group(); g.position.set(0, y, z); for (const [q, m] of [[geo, pm.material], [geo, lin], ...(mats2 || [])]) { const x = new THREE.Mesh(q, m); x.position.set(0, -y, -z); x.castShadow = m === pm.material; x.receiveShadow = true; g.add(x); } this.ext.add(g); return g; };
    this.hood = flap(hood, .925, -.80); this.hatch = flap(hatch, 1.42, 1.43, [[hg, gm.material]]); this.panes = [gm, this.hatch.children[2]];
    const h = new Mesher(); h.box(.2, .03, .025, 0xb9bec2, 0, .705, 2.04); this.hatch.add(h.mesh(M.det)); this.hatch.children[3].position.set(0, -1.42, -1.43); this.bays = bays(this, P.wheel, M.det); this.ext.add(this.bays); { const k = new Mesher(); k.box(1.2, .46, 1.04, 0x080909, 0, .42, -1.33); k.box(1.2, .46, .7, 0x080909, 0, .42, 1.52); this.fill = k.mesh(std({ vertexColors: true })); this.ext.add(this.fill); } this.open = { hood: 0, hatch: 0 }; this.dome = false;
  }

  interior() {
    const g = this.int = new THREE.Group(); this.body.add(g); const D = new Mesher(), F = new Mesher();
    const dk = 0x24272a, md = 0x34383c, bk = 0x111315, lt = 0xa8a59c, sil = 0x9aa0a4, dx = -.36;
    // Gogus
    const sh = new THREE.Shape(); [[-.82, .86], [-.62, .925], [-.40, .925], [-.33, .895], [-.305, .80], [-.33, .70], [-.40, .52], [-.60, .40], [-.85, .40]].forEach(([z, y], i) => sh[i ? 'lineTo' : 'moveTo'](-z, y));
    D.add(new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: .018, bevelThickness: .01, bevelSegments: 3 }), dk, -.75, 0, 0, 0, Math.PI / 2);
    D.box(1.48, .012, .012, sil, 0, .80, -.297); D.box(1.46, .1, .02, md, 0, .742, -.312, .2);
    const hood = new THREE.Shape(); hood.moveTo(-.19, 0); hood.quadraticCurveTo(-.17, .125, 0, .13); hood.quadraticCurveTo(.17, .125, .19, 0); hood.lineTo(.175, 0); hood.quadraticCurveTo(.15, .108, 0, .112); hood.quadraticCurveTo(-.15, .108, -.175, 0); D.add(new THREE.ExtrudeGeometry(hood, { depth: .09, bevelEnabled: false }), bk, dx, .935, -.52); D.box(.35, .115, .02, bk, dx, .985, -.51);
    for (const x of [-.69, .69, -.085, .085]) { D.box(.13, .075, .02, bk, x, .855, -.308, -.1); for (let i = -1; i < 2; i++) D.box(.12, .006, .012, 0x3f4448, x, .855 + i * .02, -.298, -.5); }
    D.box(.25, .15, .03, bk, 0, .745, -.305, -.1); D.box(.28, .3, .62, dk, 0, .38, .02); D.box(.3, .2, .1, dk, 0, .58, -.31); for (const x of [-.08, 0, .08]) D.cyl(.024, .026, .03, sil, x, .615, -.25, 16, Math.PI / 2);
    D.box(.15, .012, .18, bk, 0, .535, -.04); D.box(.2, .3, .5, dk, 0, .38, .58); D.box(.19, .05, .44, 0x3a3e42, 0, .55, .62);
    // Kapilar, direkler, tavan
    for (const s of [-1, 1]) {
      F.box(.05, .48, 2.1, md, s * .775, .69, .42); D.box(.09, .035, 2.1, bk, s * .755, .935, .42); D.box(.07, .05, .5, dk, s * .735, .73, .25); D.box(.02, .018, .12, sil, s * .74, .82, -.06); D.box(.04, .07, .22, bk, s * .735, .775, -.02);
      const a = new THREE.Vector3(s * .775, .915, -.79), b = new THREE.Vector3(s * .60, 1.395, -.03), m = a.clone().lerp(b, .5), L = a.distanceTo(b) + .06, o = new THREE.Object3D(); o.position.copy(m); o.lookAt(b); F.add(new THREE.CylinderGeometry(.024, .034, L, 10).rotateX(Math.PI / 2), lt, m.x, m.y, m.z, o.rotation.x, o.rotation.y, o.rotation.z);
      F.box(.05, .5, .1, lt, s * .68, 1.18, .485, 0, 0, s * .33); F.box(.05, .5, .13, lt, s * .68, 1.18, 1.1, 0, 0, s * .33); F.box(.06, .06, 1.6, lt, s * .60, 1.395, .75); F.box(.30, .018, .16, 0xbab7ae, s * .31, 1.385, -.015, .35);
      // Koltuklar
      const sx = s * .36; for (const z0 of [.42, 1.18]) { F.add(new THREE.SphereGeometry(.5, 20, 14), 0x2b2e33, sx, .46, z0 - .02, 0, 0, 0, [.56, .22, .62]); F.add(new THREE.SphereGeometry(.5, 20, 14), 0x2b2e33, sx, .80, z0 + .30, -.2, 0, 0, [.54, .78, .2]); F.add(new THREE.SphereGeometry(.5, 16, 12), 0x202327, sx, 1.20, z0 + .37, -.15, 0, 0, [.28, .19, .12]); }
    }
    F.box(1.2, .03, 1.62, 0xb8b5ab, 0, 1.425, .72); F.box(1.18, .03, .06, lt, 0, 1.415, -.05); F.box(1.5, .04, 2.6, 0x1a1c1e, 0, .24, .4); { const s = new Mesher(); s.box(1.2, .04, .32, 0x1f2224, 0, .90, 1.66); this.shelf = s.mesh(std({ vertexColors: true, roughness: .95 })); g.add(this.shelf); }
    const mk = (m, mat) => { const x = m.mesh(mat, false, true); g.add(x); return x; };
    mk(D, std({ vertexColors: true, roughness: .78, envMapIntensity: .55, side: THREE.DoubleSide })); mk(F, std({ vertexColors: true, roughness: .95, envMapIntensity: .5, side: THREE.DoubleSide }));
    // Direksiyon
    const sw = this.wheel = new THREE.Group(), W = new Mesher(); W.add(new THREE.TorusGeometry(.182, .0155, 12, 48), 0x17191b); W.add(new THREE.SphereGeometry(.5, 20, 12), 0x202326, 0, -.01, .0, 0, 0, 0, [.155, .125, .05]); for (const a of [0, Math.PI, -Math.PI / 2]) W.box(.13, .034, .016, 0x2a2d31, Math.cos(a) * .115, Math.sin(a) * .115 - .005, 0, 0, 0, a); W.box(.05, .006, .006, sil, 0, -.005, .026); W.box(.02, .02, .004, 0xc8141d, 0, .187, .015);
    sw.add(W.mesh(std({ vertexColors: true, roughness: .6, envMapIntensity: .6 }))); const col = new THREE.Group(); col.position.set(dx, .825, -.20); col.rotation.x = -.42; col.add(sw); const cm = new Mesher(); cm.cyl(.03, .045, .26, bk, 0, 0, -.14, 12, Math.PI / 2); col.add(cm.mesh(std({ vertexColors: true, roughness: .7 })));
    const stalk = s => { const p = new THREE.Group(), m = new Mesher(); m.cyl(.007, .011, .21, 0x0c0d0e, s * .125, 0, 0, 10, 0, 0, Math.PI / 2); m.cyl(.013, .013, .045, 0x3c4246, s * .225, 0, 0, 10, 0, 0, Math.PI / 2); p.add(m.mesh(std({ vertexColors: true, roughness: .5 }))); p.position.z = -.055; col.add(p); return p; }; this.stalk = stalk(-1); stalk(1); g.add(col);
    // Gosterge
    this.cc = document.createElement('canvas'); this.cc.width = 640; this.cc.height = 220; this.ct = new THREE.CanvasTexture(this.cc); this.ct.colorSpace = THREE.SRGBColorSpace; this.ct.anisotropy = 8;
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshBasicMaterial({ map: this.ct, toneMapped: false })); cl.position.set(PANEL.x, PANEL.y, PANEL.z); cl.rotation.x = PANEL.rx; g.add(cl);
    this.nav = document.createElement('canvas'); this.nav.width = 384; this.nav.height = 224; this.nt = new THREE.CanvasTexture(this.nav); this.nt.colorSpace = THREE.SRGBColorSpace; const nv = new THREE.Mesh(new THREE.PlaneGeometry(.225, .131), new THREE.MeshBasicMaterial({ map: this.nt, toneMapped: false })); nv.position.set(0, .745, -.2875); nv.rotation.x = -.1; g.add(nv);
    // Vites kolu ve el freni
    const lever = (h, knob) => { const p = new THREE.Group(), m = new Mesher(); m.cyl(.007, .009, h, sil, 0, h / 2, 0, 10); m.add(new THREE.SphereGeometry(.5, 18, 12), 0x131416, 0, h, 0, 0, 0, 0, knob); m.add(new THREE.ConeGeometry(.055, .09, 16), 0x1b1d1f, 0, .04, 0); p.add(m.mesh(std({ vertexColors: true, roughness: .45 }))); g.add(p); return p; };
    this.gearL = lever(.2, [.052, .06, .052]); this.gearL.position.set(0, .54, -.04); this.gearL.add(gearDecal()); { const q = controls(); g.add(q.group); this.lamp = q.lamp; }
    const hb = this.hb = new THREE.Group(), hm = new Mesher(); hm.cyl(.014, .016, .26, 0x17191b, 0, 0, -.13, 12, Math.PI / 2); hm.cyl(.009, .009, .03, sil, 0, 0, -.27, 10, Math.PI / 2); hb.add(hm.mesh(std({ vertexColors: true, roughness: .6 }))); hb.position.set(.065, .57, .42); g.add(hb);
    // Aynalar
    const mirror = (w, h, pw, ph) => { const rt = new THREE.WebGLRenderTarget(pw, ph, { samples: 4, type: THREE.HalfFloatType }); const ge = new THREE.PlaneGeometry(w, h), uv = ge.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, 1 - uv.getX(i)); const m = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ map: rt.texture })); return { rt, mesh: m }; };
    const eye = new THREE.Vector3(dx, 1.19, .28); this.eye = eye; this.mirrors = [];
    for (const [s, yaw] of [[-1, .17], [1, -.25]]) { const m = mirror(.205, .135, 512, 336); m.mesh.position.set(s * .985 - s * .0102, 1.0, -.2945); m.mesh.rotation.y = s * -.32; this.ext.add(m.mesh); m.cam = new THREE.PerspectiveCamera(27, .205 / .135, .2, 420); m.cam.position.set(s * 1.0, 1.02, -.30); m.cam.rotation.set(0, Math.PI + s * .19, 0, 'YXZ'); m.cam.rotateX(-.055); this.body.add(m.cam); this.mirrors.push(m); }
    { const m = mirror(.235, .068, 640, 186); const h = new THREE.Group(), b = new Mesher(); b.box(.255, .084, .025, bk, 0, 0, -.015); b.cyl(.01, .012, .09, bk, 0, .05, -.03, 8, .5); h.add(b.mesh(std({ vertexColors: true, roughness: .5 }))); h.add(m.mesh); h.position.set(0, 1.335, -.24); h.rotation.set(-.1, -.42, 0, 'YXZ'); g.add(h); m.cam = new THREE.PerspectiveCamera(15, .235 / .068, .2, 420); m.cam.position.set(0, 1.28, 1.95); m.cam.rotation.set(0, Math.PI, 0, 'YXZ'); m.cam.rotateX(-.045); this.body.add(m.cam); this.mirrors.push(m); }
    this.mi = 0;
  }

  update(car, dt, blink, t) {
    const r = this.root, f = car.fwd; r.position.set(car.x, car.y, car.z); r.rotation.set(Math.atan(car.grade), car.h, 0);
    this.body.rotation.set(-car.pitch * -1, 0, -car.roll * -1); this.body.position.y = car.on ? Math.sin(t * car.w * .5) * .0004 + .0 : 0;
    this.wheels.forEach((w, i) => { w.rotation.x = -car.wheelSpin; w.rotation.y = i < 2 ? -car.steer * SPEC.maxSteer : 0; });
    this.wheel.rotation.z = -car.steer * SPEC.wheelTurns * Math.PI / 180;
    const k = Math.min(1, dt * 14), G = { N: [0, 0], 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], R: [1, 1] }[car.gear]; this.gearL.rotation.z += (-G[0] * .2 - this.gearL.rotation.z) * k; this.gearL.rotation.x += (G[1] * .24 - this.gearL.rotation.x) * k;
    this.hb.rotation.x += ((car.handbrake ? .62 : .04) - this.hb.rotation.x) * k; this.stalk.rotation.z += ((car.signal === 'left' ? .22 : car.signal === 'right' ? -.22 : 0) - this.stalk.rotation.z) * k;
    this.tail.emissiveIntensity = car.brake > .03 ? 2.6 : car.lights ? .7 : .12; this.L.emissiveIntensity = blink && (car.signal === 'left' || car.hazard) ? 3 : 0; this.R.emissiveIntensity = blink && (car.signal === 'right' || car.hazard) ? 3 : 0;
    const q = Math.min(1, dt * 5); this.hood.rotation.x += (this.open.hood * 1.2 - this.hood.rotation.x) * q; this.hatch.rotation.x += (this.open.hatch * -1.35 - this.hatch.rotation.x) * q; this.hood.children[1].visible = this.hood.rotation.x > .02; this.hatch.children[1].visible = this.hatch.rotation.x < -.02; this.bays.visible = this.hood.rotation.x > .02 || this.hatch.rotation.x < -.02; this.fill.visible = !this.bays.visible; this.shelf.visible = this.hatch.rotation.x > -.05; this.lamp.material.emissiveIntensity = this.dome ? 2.2 : 0; this.cluster(car, blink);
  }
  cluster(car, blink) {
    const now = performance.now(); if (now - (this.cl || 0) < 40) return; this.cl = now; const g = this.cc.getContext('2d'), W = 640, H = 220; g.fillStyle = '#07090b'; g.fillRect(0, 0, W, H);
    const power = car.on, dial = (x, v, max, n, lab, red) => {
      g.save(); g.translate(x, 116); g.strokeStyle = '#2b3238'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 96, 2.3, 7.12); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i <= n; i++) { const a = 2.3 + 4.82 * i / n, hot = red && i >= red; g.strokeStyle = g.fillStyle = hot ? '#ff4a3a' : '#e8eef2'; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); g.lineTo(Math.cos(a) * 80, Math.sin(a) * 80); g.stroke(); g.font = '600 19px Arial'; g.fillText(lab(i), Math.cos(a) * 62, Math.sin(a) * 62); }
      const a = 2.3 + 4.82 * Math.min(1, v / max); g.strokeStyle = '#ff5a2e'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * -12, Math.sin(a) * -12); g.lineTo(Math.cos(a) * 82, Math.sin(a) * 82); g.stroke(); g.fillStyle = '#1b2024'; g.beginPath(); g.arc(0, 0, 12, 0, 6.3); g.fill(); g.restore();
    };
    dial(122, car.rpm, 7000, 7, i => i, 6); dial(518, car.kmh, 180, 9, i => i * 20); g.textAlign = 'center'; g.fillStyle = '#8b969d'; g.font = '600 15px Arial'; g.fillText('d/dk x1000', 122, 184); g.fillText('km/sa', 518, 184);
    g.fillStyle = '#eef3f5'; g.font = '700 54px Arial'; g.fillText(car.gear, 320, 134); const ar = (x, s, on) => { g.fillStyle = on ? '#31e36b' : '#17221b'; g.beginPath(); g.moveTo(x + s * 20, 34); g.lineTo(x, 14); g.lineTo(x, 26); g.lineTo(x - s * 18, 26); g.lineTo(x - s * 18, 42); g.lineTo(x, 42); g.lineTo(x, 54); g.fill(); }; ar(262, -1, blink && (car.signal === 'left' || car.hazard)); ar(378, 1, blink && (car.signal === 'right' || car.hazard));
    // Hararet (C-H), yakit (E-F) ve yag basinci lambasi
    const bar = (x, v, a, b, hot) => { g.font = '700 15px Arial'; g.fillStyle = '#e8eef2'; g.fillText(b, x, 72); g.fillText(a, x, 172); for (let i = 0; i < 8; i++) { const k = i / 7; g.fillStyle = k <= v ? '#dfe7ec' : hot(k) ? '#5a1a16' : '#252c31'; g.fillRect(x - 9, 154 - i * 10, 18, 7); } }; bar(240, .5, 'C', 'H', k => k > .8); bar(400, .72, 'E', 'F', k => k < .15);
    g.fillStyle = '#9fb0ba'; g.strokeStyle = '#9fb0ba'; g.lineWidth = 2; g.beginPath(); g.moveTo(266, 84); g.lineTo(266, 98); g.moveTo(266, 87); g.lineTo(271, 87); g.moveTo(266, 92); g.lineTo(271, 92); g.stroke(); g.beginPath(); g.arc(266, 100, 3.5, 0, 7); g.fill(); g.strokeRect(368, 86, 9, 15); g.beginPath(); g.moveTo(377, 92); g.lineTo(381, 94); g.lineTo(381, 100); g.stroke();
    g.strokeStyle = g.fillStyle = car.on ? '#171b1e' : '#ff3b30'; g.lineWidth = 3; g.beginPath(); g.moveTo(300, 86); g.lineTo(300, 76); g.lineTo(312, 76); g.lineTo(326, 79); g.lineTo(343, 71); g.lineTo(331, 90); g.lineTo(306, 90); g.closePath(); g.moveTo(306, 76); g.lineTo(306, 70); g.lineTo(316, 70); g.stroke(); g.beginPath(); g.arc(345, 82, 2.6, 0, 7); g.fill();
    const w = (x, t, on, c) => { g.fillStyle = on ? c : '#171b1e'; g.font = '700 14px Arial'; g.fillText(t, x, 198); }; w(248, '(P)', car.handbrake, '#ff3b30'); w(290, 'KEMER', !car.belt, '#ff3b30'); w(336, 'AKÜ', !power, '#ff3b30'); w(372, 'FAR', car.lights, '#31e36b'); this.ct.needsUpdate = true;
  }
  renderMirrors(renderer, scene, cockpit, all) {
    if (!cockpit) return; const tm = renderer.toneMapping, sh = renderer.shadowMap.autoUpdate; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false; this.int.visible = false;
    const list = all ? this.mirrors : [this.mirrors[this.mi++ % 3]]; for (const m of list) { const vis = this.mirrors.map(q => q.mesh.visible); this.mirrors.forEach(q => q.mesh.visible = false); renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); this.mirrors.forEach((q, i) => q.mesh.visible = vis[i]); }
    renderer.setRenderTarget(null); this.int.visible = true; renderer.toneMapping = tm; renderer.shadowMap.autoUpdate = sh;
  }
}
