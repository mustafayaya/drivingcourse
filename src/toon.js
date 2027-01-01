// Cizgi film tarzi karakterler: buyuk yuvarlak kafa, iri gozler, pembe yanaklar. On yon -Z, ayaklar y = 0.
import * as THREE from 'three';
import { Mesher } from './geo.js';

const sph = (a, b) => new THREE.SphereGeometry(1, a, b).toNonIndexed(), SP = sph(28, 20), LO = sph(14, 10), XS = sph(8, 6), C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, mixc = (a, b, t) => new THREE.Color(a).lerp(C.set(b), t).getHex();
// Renkler kose renginden; lit: golgede de canli kalsin diye az isima
const mat = (rough, lit) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${lit.toFixed(2)};`); }; m.customProgramCacheKey = () => `toon${lit}`; return m; };
export const SOFT = mat(.62, .16), CABIN = mat(.62, .30), EYE = mat(.16, .22);

class Clay extends Mesher {
  // fn(u, v) yuzeyi; o: disa bakmanin olculdugu nokta; col: renk ya da (u, v) -> renk
  grid(fn, nu, nv, col, o) {
    const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(V(...fn(i / nu, j / nv))); const at = (i, j) => P[j * (nu + 1) + i], wrap = P[0].distanceToSquared(P[nu]) + at(0, nv >> 1).distanceToSquared(at(nu, nv >> 1)) < 1e-12, N = P.map((p, k) => {
      const i = k % (nu + 1), j = (k / (nu + 1)) | 0, du = C1.copy(at(i < nu ? i + 1 : wrap ? 1 : i, j)).sub(at(i > 0 ? i - 1 : wrap ? nu - 1 : i, j)), dv = C2.copy(at(i, Math.min(nv, j + 1))).sub(at(i, Math.max(0, j - 1))), n = V(0, 0, 0).crossVectors(du, dv);
      if (n.lengthSq() < 1e-16) n.copy(p).sub(o); n.normalize(); if (n.dot(C0.copy(p).sub(o)) < 0) n.negate(); return n;
    });
    const put = (i, j) => { const k = j * (nu + 1) + i, p = P[k], n = N[k]; C.set(typeof col === 'function' ? col(i / nu, j / nv) : col); this.vert(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, C); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), c = at(i + 1, j + 1), f = b.clone().sub(a).cross(d.clone().sub(a)).add(c.clone().sub(d).cross(c.clone().sub(b))), out = f.dot(a.clone().add(c).multiplyScalar(.5).sub(o)) > 0; const q = out ? [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] : [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]; for (const [x, y] of q) put(i + x, j + y); }
    return this;
  }
  ball(x, y, z, r, col, lo) { return this.add(lo ? LO : SP, col, x, y, z, 0, 0, 0, r); }
  // Noktalardan gecen yumusak kol / bacak; r: [bas, son]
  limb(pts, r0, r1, col, n = 16, k = 12) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), f = c.computeFrenetFrames(n, false), q = V(0, 0, 0); this.grid2(c, f, n, k, r0, r1, col); for (const [t, r] of [[0, r0], [1, r1]]) { c.getPointAt(t, q); this.add(r < .03 ? XS : LO, typeof col === 'function' ? col(t) : col, q.x, q.y, q.z, 0, 0, 0, r); } return this; }
  grid2(c, f, n, k, r0, r1, col) {
    const p = V(0, 0, 0), R = []; for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); const r = lerp(r0, r1, i / n), row = []; for (let j = 0; j <= k; j++) { const a = j / k * Math.PI * 2, d = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); row.push([p.clone().addScaledVector(d, r), d]); } R.push(row); }
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { C.set(typeof col === 'function' ? col((i + .5) / n) : col); for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [q, d] = R[i + a][j + b]; this.vert(q.x, q.y, q.z, d.x, d.y, d.z, 0, 0, C); } }
  }
}
const C0 = V(0, 0, 0), C1 = V(0, 0, 0), C2 = V(0, 0, 0);

// --- Kafa: merkez orijinde, yaricap R ---
// yaw: 0 = on, pitch yukari. Yanaklar biraz genis, tepe biraz dar.
const skull = (R, yaw, pit, k = 1) => { const y = Math.sin(pit), c = Math.cos(pit), w = 1.07 + .05 * Math.max(0, -y) - .05 * Math.max(0, y); return [Math.sin(yaw) * c * R * w * k, y * R * .97 * k, -Math.cos(yaw) * c * R * .98 * k]; };
function head(o, lite) {
  const { R, skin, hair } = o, m = new Clay(), e = lite ? m : new Clay(), lids = new Clay(), O = V(0, 0, 0), n = lite ? .6 : 1, S = (a, b) => [Math.round(a * n), Math.round(b * n)];
  m.grid((u, v) => skull(R, (u - .5) * 2 * Math.PI, (v - .5) * Math.PI), ...S(44, 30), skin, O);
  const patch = (T, yw, pt, a, b, k, col, q = 10, d = (k - 1) * 1.6) => T.grid((u, v) => { const t = u * Math.PI * 2, r = v; return skull(R, yw + Math.cos(t) * r * a, pt + Math.sin(t) * r * b, k + (1 - r * r) * d); }, q * 2, 5, typeof col === 'function' ? (u, v) => col(v) : col, O);
  const pink = mixc(skin, 0xff5a5a, .42);
  for (const s of [-1, 1]) {
    patch(m, s * .70, -.26, .22, .17, 1.006, v => mixc(pink, skin, v * v)); // yanak
    const x = s * .335, y = .10; patch(e, x, y, .235, .31, 1.022, 0xffffff, lite ? 7 : 12); patch(e, x - s * .035, y - .012, .150, .205, 1.050, o.iris || 0x5a3418, lite ? 9 : 14, .018); patch(e, x - s * .038, y - .012, .098, .140, 1.064, 0x140d0a, lite ? 7 : 12, .008); patch(e, x - s * .038 + .045, y + .075, .045, .060, 1.073, 0xffffff, 6, .006);
    if (!lite) { patch(lids, x, y, .262, .335, 1.075, mixc(skin, 0xb0603a, .10), 12); const c = new THREE.CatmullRomCurve3([-1, -.4, .3, 1].map(t => V(...skull(R, x + t * .20, y - .08 - .035 * (1 - t * t), 1.13)))); const g = new THREE.TubeGeometry(c, 10, R * .016, 6); lids.add(g, 0x3a2216); }
    const br = [-1, 0, 1].map(t => skull(R, x + t * .17, y + .445 + (o.brow || 0) * t * s + .045 * (1 - t * t), 1.035)); m.limb(br, R * .030, R * .024, o.browCol ?? mixc(hair, 0x1a0f08, .35), 6, 6);
    m.add(lite ? LO : SP, skin, ...skull(R, s * 1.60, -.05, 1.02), 0, 0, 0, [R * .11, R * .21, R * .16]); m.add(LO, pink, s * R * 1.19, -.05 * R, -R * .02, 0, 0, 0, [R * .035, R * .11, R * .08]);
    if (o.lash) for (const t of [0, 1]) { const a = skull(R, x + s * (.17 + t * .045), y + .24 - t * .09, 1.03), b = skull(R, x + s * (.25 + t * .07), y + .32 - t * .10, 1.06); m.limb([a, b], R * .018, R * .008, 0x1a100c, 2, 5); }
    if (o.glasses) { const g = new THREE.TorusGeometry(R * .30, R * .022, 8, lite ? 18 : 30), p = skull(R, x, y, 1.13); m.add(g, o.glasses, ...p, 0, s * .30, 0); m.limb([skull(R, s * .66, y + .02, 1.10), skull(R, s * 1.15, y + .03, 1.07), skull(R, s * 1.55, y + .05, 1.06)], R * .018, R * .018, o.glasses, 5, 5); if (s > 0) m.limb([skull(R, -.09, y + .03, 1.12), skull(R, .09, y + .03, 1.12)], R * .018, R * .018, o.glasses, 3, 5); }
  }
  m.add(lite ? LO : SP, mixc(skin, 0xff6a4a, .16), ...skull(R, 0, -.135, 1.03), 0, 0, 0, [R * .095, R * .078, R * .085]);
  // Agizlar: gulumseme, kahkaha, saskin
  const M = { smile: lite ? m : new Clay(), happy: new Clay(), oops: new Clay() }, curve = (T, w, y0, d, r, col) => T.limb([-1, -.6, 0, .6, 1].map(t => skull(R, t * w, y0 - d * (1 - t * t), 1.012)), r, r, col, 12, 7);
  curve(M.smile, .34, -.38, .17, R * .020, 0x7a2a22); if (!lite) for (const s of [-1, 1]) curve2(M.smile, s);
  function curve2(T, s) { T.limb([skull(R, s * .32, -.35, 1.012), skull(R, s * .385, -.385, 1.012)], R * .015, R * .015, mixc(skin, 0x9a4028, .5), 3, 6); }
  if (!lite) {
    const lip = (T, w, top, dep, k, col, a = 0, b = 1) => T.grid((u, v) => { const t = u * 2 - 1, q = Math.sqrt(Math.max(0, 1 - t * t)); return skull(R, t * w, top + .05 * t * t - lerp(a, b, v) * dep * q, k); }, 22, 8, col, O);
    lip(M.happy, .36, -.33, .36, 1.010, 0x6e1620); lip(M.happy, .31, -.338, .36, 1.018, 0xffffff, 0, .20); lip(M.happy, .22, -.36, .31, 1.016, 0xf2727a, .62, 1);
    patch(M.oops, 0, -.47, .085, .105, 1.014, 0x6e1620, 8);
  }
  if (o.mustache) for (const s of [-1, 1]) m.limb([skull(R, s * .02, -.27, 1.05), skull(R, s * .20, -.30, 1.06), skull(R, s * .40, -.24, 1.03)], R * .075, R * .025, o.mustache, 8, 8);

  // Sac, sapka ve esarp: kafayi saran kabuk; line(yaw) = alt kenar
  const shell = (line, k, col, nu = 48, nv = 14) => m.grid((u, v) => { const y = (u - .5) * 2 * Math.PI, l = line(y), q = Math.max(0, (v - .12) / .88); return skull(R, y, lerp(l, Math.PI / 2, q), v < .12 ? lerp(.97, k, Math.sin(v / .12 * Math.PI / 2)) : k); }, ...S(nu, nv), col, O), back = (y, a, b, e0 = .9, e1 = 1.5) => { const t = Math.min(1, Math.max(0, (Math.abs(y) - e0) / (e1 - e0))); return lerp(a, b, t * t * (3 - 2 * t)); };
  const H = o.style; if (H === 'curly') { shell(y => back(y, .78, -.55), 1.05, hair); const Q = [[.30, .90, .30], [.95, .74, .31], [1.38, .40, .29], [1.62, .06, .26], [1.72, -.24, .22], [1.95, .62, .32], [2.15, .18, .30], [2.2, -.22, .27], [2.72, .50, .33], [2.85, .05, .31], [2.8, -.36, .27], [.75, 1.14, .30], [2.3, 1.02, .33]]; for (const [y, p, k] of Q) for (const e of [-1, 1]) m.ball(...skull(R, y * e, p, 1), R * k, mixc(hair, 0xffb070, (Math.round(y * 50) % 3) * .012), lite); m.ball(...skull(R, 0, 1.5, .98), R * .36, hair, lite); m.ball(...skull(R, .02, .80, 1.05), R * .23, mixc(hair, 0xffb070, .02), lite); }
  if (H === 'short') { shell(y => back(y, .68 + .10 * Math.sin(y * 2.2 + .6), -.45), 1.075, hair); if (!o.cap) for (const [a, b, s] of [[-.5, .95, .30], [-.1, 1.02, .33], [.3, .92, .28]]) { const p = skull(R, a, b, 1.02), q = skull(R, a + .25, b - .25, 1.17); m.limb([p, skull(R, a + .1, b + .02, 1.16), q], R * s * .55, R * .05, hair, 6, 8); } }
  if (H === 'bob') { shell(y => back(y, .58 - .10 * Math.cos(y * 5), -.95, .75, 1.15), 1.095, hair); for (const s of [-1, 1]) m.limb([skull(R, s * 1.1, .35, 1.06), skull(R, s * 1.16, -.25, 1.11), skull(R, s * 1.02, -.66, 1.10)], R * .17, R * .12, hair, 8, 10); }
  if (H === 'pony') { shell(y => back(y, .62 + .08 * Math.sin(y * 3), -.50), 1.07, hair); for (const s of [-1, 1]) { const p = skull(R, s * 1.9, .30, 1.10); m.ball(...p, R * .13, o.band || 0xffd23a, lite); m.limb([p, [p[0] + s * R * .30, p[1] + R * .06, p[2] + R * .10], [p[0] + s * R * .42, p[1] - R * .34, p[2] + R * .12], [p[0] + s * R * .34, p[1] - R * .74, p[2] + R * .06]], R * .20, R * .07, hair, 10, 10); } }
  if (H === 'bald') { m.grid((u, v) => { const y = lerp(1.25, 2 * Math.PI - 1.25, u); return skull(R, y, lerp(-.45, .42, v), 1 + .07 * Math.sin(v * Math.PI) * Math.sin(u * Math.PI) ** .3); }, ...S(30, 10), hair, O); }
  if (H === 'scarf') { shell(y => back(y, .60, -1.15, .55, 1.0), 1.10, o.scarf); m.limb([-1, -.5, 0, .5, 1].map(t => skull(R, t * .95, -.72 - .36 * (1 - t * t), 1.06)), R * .13, R * .13, o.scarf, 12, 9); m.limb([-1, -.5, 0, .5, 1].map(t => skull(R, t * .62, .62 - .02 * t * t, 1.105)), R * .025, R * .025, mixc(o.scarf, 0xffffff, .5), 10, 6); }
  if (o.bun) m.ball(0, R * 1.02, R * .42, R * .34, hair, lite);
  if (o.cap) { // siperlikli sapka
    const A = o.cap, B = o.cap2 || 0xffffff; shell(y => .44 - .10 * (1 - Math.cos(y)) / 2, 1.15, (u) => (Math.abs(u - .5) < .115 ? B : A), 56, 16); m.ball(0, R * 1.125, 0, R * .07, B, true);
    const brim = (k, top) => (u, v) => { const y = (u - .5) * 1.9, a = skull(R, y, .44, 1.13), r = Math.sqrt(Math.max(0, 1 - (y / .95) ** 2)), L = v * r * R * .78; return [a[0] * (1 + .10 * v * r), a[1] - L * .20 - R * .12 * (y / .95) ** 2 * v + k, a[2] - L]; }; m.grid(brim(R * .018), 24, 8, A, V(0, -R * 3, 0)); m.grid(brim(-R * .018), 24, 8, mixc(A, 0x000000, .25), V(0, R * 5, 0)); m.limb([...Array(13)].map((_, i) => brim(0)(.01 + i / 12 * .98, 1)), R * .020, R * .020, A, 30, 6);
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .075 : .17, t = Math.PI / 2 + i * Math.PI / 5; star[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r * R, Math.sin(t) * r * R); } const q = skull(R, 0, .74, 1.155); m.add(new THREE.ExtrudeGeometry(star, { depth: R * .02, bevelEnabled: false }).rotateY(Math.PI).rotateX(.74), o.capStar || 0xffc21a, ...q);
  }
  if (o.cloche) { shell(y => .50, 1.13, o.cloche, 40, 12); m.grid((u, v) => { const y = u * 2 * Math.PI, a = skull(R, y, .50, lerp(1.10, 1.42, v)); return [a[0], a[1] - v * R * .22, a[2]]; }, ...S(40, 4), o.cloche, V(0, -R * 3, 0)); m.limb([...Array(17)].map((_, i) => skull(R, i / 16 * 2 * Math.PI, .58, 1.135)), R * .05, R * .05, 0xffffff, 32, 6); }
  return { m, e, lids, M };
}

// --- Beden ---
// h: kalca, t: govde boyu, w: omuz yaricapi, hip: kalca yaricapi
function torso(m, o, lite) {
  const { h, t, w, hip, top, pants } = o, O = V(0, h + t / 2, 0), q = lite ? .6 : 1, prof = v => { const r = v < .16 ? lerp(hip * .55, hip, Math.sin(v / .16 * Math.PI / 2)) : lerp(hip, w, (v - .16) / .84), e = v > .80 ? Math.sqrt(Math.max(0, 1 - ((v - .80) / .20) ** 2)) : 1; return r * lerp(.42, 1, e) + (o.belly || 0) * Math.sin(Math.min(1, v / .8) * Math.PI); }, waist = o.dress ? 0 : o.waist ?? .22;
  const P = (u, v, k = 1) => { const a = (u - .5) * 2 * Math.PI, r = prof(v) * k; return [Math.sin(a) * r, h + (v - .06) * t, -Math.cos(a) * r * .82]; };
  m.grid((u, v) => P(u, v), Math.round(32 * q), 30, (u, v) => v < waist ? pants : o.stripe && Math.floor((v - waist) * (o.bands || 9)) % 2 ? o.stripe : top, O);
  if (o.dress || o.skirt) m.grid((u, v) => { const a = u * 2 * Math.PI, r = lerp(hip * 1.55, hip * .96, Math.sin(v * Math.PI / 2)) * (1 + .03 * Math.sin(a * 9) * (1 - v)); return [Math.sin(a) * r, lerp(h - (o.skirtL || t * .42), h + t * .24, v), -Math.cos(a) * r * .86]; }, Math.round(54 * q), 8, o.skirt || top, O);
  if (o.bib) { m.grid((u, v) => P(.5 + (u - .5) * .30, lerp(waist - .02, .70, v), 1.045), 12, 10, o.pants, O); for (const s of [-1, 1]) { m.limb([P(.5 + s * .125, .66, 1.05), P(.5 + s * .135, .84, 1.07), P(.5 + s * .16, .93, 1.10), P(.5 + s * .34, .90, 1.08), P(.5 + s * .40, .60, 1.04)], w * .11, w * .11, o.pants, 14, 8); m.ball(...P(.5 + s * .118, .655, 1.10), w * .12, 0xffc21a, true); } m.grid((u, v) => P(.5 + (u - .5) * .14, lerp(.38, .55, v), 1.075), 8, 4, mixc(o.pants, 0xffffff, .16), O); }
  if (o.buttons) for (const v of [.36, .52, .68]) m.ball(...P(.5, v, 1.02), w * .085, o.buttons, true);
  if (o.tie) m.limb([P(.5, .84, 1.08), P(.5, .6, 1.07), P(.5, .38, 1.06)], w * .07, w * .14, o.tie, 6, 6);
  m.limb([...Array(13)].map((_, i) => { const a = i / 12 * 2 * Math.PI; return [Math.sin(a) * w * .50, h + t * .915, -Math.cos(a) * w * .42]; }), w * .12, w * .12, o.collar ?? top, 24, 7);
  m.cyl(o.R * .30, o.R * .34, t * .22, o.skin, 0, h + t * .98, 0, 14);
}
const shoe = (m, x, y, z, k, col) => { m.add(LO, col, x, y + .048 * k, z - .035 * k, 0, 0, 0, [.060 * k, .052 * k, .098 * k]); m.add(LO, 0xffffff, x, y + .016 * k, z - .037 * k, 0, 0, 0, [.064 * k, .018 * k, .104 * k]); };
const hand = (m, p, r, skin, tx = 0, ty = .6, tz = -.6) => { m.ball(...p, r, skin, true); m.ball(p[0] + tx * r, p[1] + ty * r, p[2] + tz * r, r * .46, skin, true); };
const KID = { R: .25, h: .30, t: .36, w: .135, hip: .150, arm: .045, leg: .062, foot: 1, skin: 0xffbd8a, top: 0xffc21a, pants: 0x2f6fc4, shoes: 0xe2403a, hair: 0x4a2a16 };
const headY = o => o.h + o.t * .98 + o.R * .90;
const mesh = (m, M, p) => { const x = m.mesh(M, true); p.add(x); return x; };

// Yaya: az parcali; kol ve bacaklar kalcadan / omuzdan sallanir
const CAST = new Map(); // ayni karakterler geometriyi paylasir
export function walker(opt) {
  const c = CAST.get(opt) || CAST.set(opt, build(opt)).get(opt), g = c.g.clone(), [, l0, l1, a0, a1] = g.children; return { g, l: [l0, l1], a: [a0, a1], stride: c.stride };
}
function build(opt) {
  const o = { ...KID, ...opt }, g = new THREE.Group(), b = new Clay(); torso(b, o, true); const H = head(o, true), B = new Clay(), y = headY(o);
  for (const k of ['pos', 'nor', 'uv', 'col']) { B[k] = b[k]; const s = H.m[k]; for (let i = 0; i < s.length; i++) B[k].push(k === 'pos' && i % 3 === 1 ? s[i] + y : s[i]); } mesh(B, SOFT, g);
  const limb = (x, yy, f) => { const m = new Clay(); f(m); const q = mesh(m, SOFT, g); q.position.set(x, yy, 0); return q; }, L = o.h + .02, bare = o.dress || o.skirt || o.shorts;
  const leg = s => limb(s * o.hip * .50, L, m => { m.limb([[0, 0, 0], [0, -L * .5, -.004], [0, -L + .07 * o.foot, 0]], o.leg * 1.1, o.leg * .82, bare ? (t => t < (o.shorts ? .5 : 0) ? o.pants : o.tights || o.skin) : o.pants, 8, 9); shoe(m, 0, -L, 0, o.foot, o.shoes); });
  const A = o.t * .86 + (o.armL || 0), arm = s => limb(s * o.w * .92, o.h + o.t * .80, m => { const e = [s * .055, -A * .96, -.025]; m.limb([[0, 0, 0], [s * .035, -A * .5, .01], [s * .05, -A * .88, -.02]], o.arm * 1.12, o.arm * .9, o.sleeve ? (t => t < .42 ? o.top : o.skin) : o.top, 8, 9); hand(m, e, o.arm * 1.12, o.skin, -s * .5, .1, -.7); });
  leg(-1); leg(1); arm(-1); arm(1); return { g, stride: .9 / (L + .1) };
}

// Oyunun cocuklari: goz kirpar, bakar, sevinir. pose: 'cross' kollar bagli, 'sit' oturur
export class Kid {
  constructor(opt, pose, M = SOFT) {
    const o = this.o = { ...KID, ...opt }, g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); g.add(body); const b = new Clay(); torso(b, o); this.t = 0; this.blink = 2; this.mood = 'smile'; this.moodT = 0; const sh = o.h + o.t * .80, W = o.w, r = o.arm, sl = t => (o.sleeve && t > o.sleeve ? o.skin : o.top);
    const H = head(o), hd = this.head = new THREE.Group(); hd.position.y = headY(o); body.add(hd); mesh(H.m, M, hd); mesh(H.e, EYE, hd).castShadow = false; this.lids = mesh(H.lids, M, hd); this.lids.visible = false; this.mouth = {}; for (const k in H.M) { this.mouth[k] = mesh(H.M[k], M, hd); this.mouth[k].castShadow = false; } this.face('smile');
    if (pose === 'cross') {
      const z = -o.hip * .82, y = o.h + o.t * .47; // sag kol ustte, sol el sag pazuya yaslanir
      b.limb([[W * .95, sh, 0], [W * 1.50, sh - .075, -.012], [W * 1.42, y - .020, z * .62], [W * .45, y - .012, z - .050], [-W * .62, y + .030, z - .038]], r * 1.15, r * .92, sl, 30, 14); hand(b, [-W * .98, y + .050, z - .030], r * 1.12, o.skin, .2, .8, -.4);
      b.limb([[-W * .95, sh, 0], [-W * 1.50, sh - .075, -.012], [-W * 1.42, y + .004, z * .62], [-W * .40, y + .028, z - .105], [W * .55, y + .012, z - .098]], r * 1.15, r * .92, sl, 30, 14); hand(b, [W * .95, y + .030, z - .078], r * 1.12, o.skin, -.2, .8, -.4);
    }
    if (pose === 'sit') {
      for (const s of [-1, 1]) { const x = s * o.hip * .56, c = t => (t < .58 ? o.pants : o.skin); b.limb([[x, o.h + .035, 0], [x * 1.15, o.h + .045, -.15], [x * 1.2, o.h + .025, -.25], [x * 1.2, o.h - .07, -.285], [x * 1.2, o.h - .16, -.285]], o.leg * 1.15, o.leg * .80, o.shorts ? c : o.pants, 26, 12); shoe(b, x * 1.2, o.h - .235, -.295, 1, o.shoes); }
      b.limb([[W * .95, sh, 0], [W * 1.45, sh - .12, -.03], [W * 1.15, o.h + .10, -.13], [W * .55, o.h + .105, -.20]], r * 1.15, r * .9, sl, 22, 12); hand(b, [W * .42, o.h + .108, -.225], r * 1.1, o.skin, -.4, .6, -.4);
      const a = new Clay(), ar = this.arm = new THREE.Group(); ar.position.set(-W * .95, sh, 0); body.add(ar); a.limb([[0, 0, 0], [-W * .50, -.12, -.03], [-W * .22, -(sh - o.h) + .10, -.13], [W * .30, -(sh - o.h) + .105, -.20]], r * 1.15, r * .9, sl, 22, 12); hand(a, [W * .44, -(sh - o.h) + .108, -.225], r * 1.1, o.skin, .4, .6, -.4); mesh(a, M, ar);
      const k = o.t / .36; b.limb([[W * 1.02, o.h + o.t * .93, .05], [W * .74, o.h + o.t * .86, -W * .66], [0, o.h + o.t * .52, -o.hip * .93], [-W * .85, o.h + o.t * .16, -o.hip * .72]], .017 * k, .017 * k, 0x2a2d31, 22, 6); b.limb([[-W * 1.15, o.h + .055, -.03], [0, o.h + .085, -o.hip * 1.02], [W * 1.15, o.h + .055, -.03]], .017 * k, .017 * k, 0x2a2d31, 16, 6); // kemer
    } else for (const s of [-1, 1]) { const x = s * o.hip * .56; b.limb([[x, o.h + .02, 0], [x * 1.12, o.h * .55, -.006], [x * 1.18, .075, 0]], o.leg * 1.18, o.leg * .95, o.pants, 12, 14); b.limb([...Array(9)].map((_, i) => { const a = i / 8 * 2 * Math.PI; return [x * 1.18 + Math.sin(a) * o.leg * .86, .088, Math.cos(a) * o.leg * .86]; }), .014, .014, mixc(o.pants, 0xffffff, .25), 18, 6); shoe(b, x * 1.25, 0, 0, 1.12, o.shoes); }
    this.bodyMesh = mesh(b, M, body); this.yaw = this.pitch = 0;
  }
  face(k) { for (const n in this.mouth) this.mouth[n].visible = n === k; }
  react(mood, t = 2.2) { this.mood = mood; this.moodT = t; }
  // yaw, pitch: bakilan yon (bedene gore)
  update(dt, yaw = 0, pitch = 0) {
    this.t += dt; const t = this.t; if ((this.blink -= dt) < -.13) this.blink = 1.8 + (Math.sin(t * 7.3) + 1) * 1.6; this.lids.visible = this.blink < 0; if (this.moodT > 0 && (this.moodT -= dt) <= 0) this.mood = this.rest || 'smile'; this.face(this.mood); const k = Math.min(1, dt * 5), joy = this.mood === 'happy' && this.moodT > 0;
    this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; this.head.rotation.set(this.pitch + Math.sin(t * 1.7) * .018, this.yaw, Math.sin(t * .9) * .05 + (joy ? Math.sin(t * 9) * .09 : 0), 'YXZ'); this.body.scale.set(1, 1 + Math.sin(t * 2.3) * .008, 1); if (this.arm) { const to = joy ? 2.5 + Math.sin(t * 13) * .25 : 0; this.arm.rotation.x += (to - this.arm.rotation.x) * Math.min(1, dt * 9); this.arm.rotation.z += ((joy ? -.95 : 0) - this.arm.rotation.z) * k; }
  }
}
// Karakterler
export const HERO = { style: 'curly', hair: 0x5a3218, top: 0xffc21a, collar: 0xffffff, pants: 0x2b6cc9, bib: true, shoes: 0xe2403a, sleeve: .46 };
export const BUDDY = { style: 'short', hair: 0x2b1a10, iris: 0x2f6a3a, top: 0xffffff, stripe: 0xe2403a, collar: 0xe2403a, pants: 0x3a8f55, shorts: true, shoes: 0xffc21a, sleeve: .40, cap: 0xe2403a, cap2: 0xffffff, capStar: 0xffc21a, skin: 0xfab27c };
const MAN = { R: .215, h: .72, t: .60, w: .205, hip: .185, arm: .056, leg: .080, foot: 1.35, armL: .06 }, LADY = { ...MAN, R: .215, h: .68, t: .54, w: .165, hip: .185, arm: .046, leg: .066, foot: 1.2, lash: true };
export const PEOPLE = [
  { ...KID, style: 'short', hair: 0x2c1a10, top: 0xe2403a, stripe: 0xffffff, bands: 8, pants: 0x35507e, sleeve: true },
  { ...MAN, style: 'short', hair: 0x35221a, mustache: 0x35221a, top: 0x3f86c9, collar: 0xffffff, buttons: 0xffffff, pants: 0x4a4038, shoes: 0x5a3a26, belly: .030 },
  { ...LADY, style: 'scarf', hair: 0x3a2518, scarf: 0xd6497c, top: 0x7b4fa3, pants: 0x3a3550, skirt: 0x7b4fa3, skirtL: .42, tights: 0x3a3550, shoes: 0x3a2b45 },
  { ...KID, style: 'pony', hair: 0x7a431e, lash: true, top: 0xff7fa8, dress: true, tights: 0xffffff, pants: 0xff7fa8, shoes: 0x8a3fb0, collar: 0xffffff, sleeve: true, skin: 0xffcaa0 },
  { ...MAN, style: 'bald', hair: 0xd8d8d4, mustache: 0xe6e6e2, browCol: 0xcfcfca, glasses: 0x3a2b22, top: 0x8a5a36, buttons: 0xf0d9a8, pants: 0x55606a, shoes: 0x33261d, belly: .050, h: .64 },
  { ...LADY, style: 'bob', hair: 0xc9762c, top: 0x2fa58a, pants: 0x2f4468, shoes: 0xf2f2ee, collar: 0xffffff, sleeve: true },
  { ...KID, style: 'curly', hair: 0x1e120c, skin: 0xc98a5c, top: 0x39b56a, pants: 0xe08a1e, shoes: 0x2b6cc9, sleeve: true, iris: 0x2e1a0e },
  { ...MAN, style: 'short', hair: 0x1c130e, top: 0xf2f2ee, tie: 0xc8282f, pants: 0x2d3f5e, shoes: 0x241a14, skin: 0xe2a777 },
  { ...LADY, style: 'pony', bun: false, hair: 0x3a2116, cloche: 0xffd05a, top: 0xffe9b8, stripe: 0xf08a3c, bands: 7, pants: 0x3f76b5, shoes: 0xe2403a, sleeve: true },
  { ...LADY, style: 'short', bun: true, hair: 0xdcdcd8, browCol: 0xbdbdb8, glasses: 0x7b2f4a, top: 0x5b7fc0, skirt: 0x44507c, skirtL: .36, tights: 0xd9b79a, pants: 0x44507c, shoes: 0x4a2f2a, buttons: 0xffffff, h: .62 },
  { ...KID, style: 'short', cap: 0x2b6cc9, cap2: 0xffc21a, capStar: 0xffffff, hair: 0x9a5a26, top: 0xffc21a, pants: 0x4a4f5a, shorts: true, sleeve: true, shoes: 0x39b56a },
];
