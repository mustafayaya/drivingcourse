// Yuzey araclari: parametrik izgara, egriyle kesme, ice kaydirma, kenar duvari ve ortam golgesi.
// Yuzey = ucgen corbasi; her kose 8 sayi: x y z  nx ny nz  s v (s, v: yuzey parametreleri)
import * as THREE from 'three';
import { Mesher } from './geo.js';

export const K = 8;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Noktalardan gecen yumusak egri: [[t, deger], ...]
export function curve(P) {
  return t => {
    if (t <= P[0][0]) return P[0][1]; const n = P.length - 1; if (t >= P[n][0]) return P[n][1];
    let i = 1; while (t > P[i][0]) i++;
    const [a, va] = P[i - 1], [b, vb] = P[i], h = b - a, d = (vb - va) / h;
    const sl = j => j < 1 || j >= n ? null : (P[j + 1][1] - P[j - 1][1]) / (P[j + 1][0] - P[j - 1][0]);
    const lim = m => m === null ? d : d === 0 ? 0 : Math.sign(d) * clamp(m * Math.sign(d), 0, 3 * Math.abs(d)); // tasma yapmaz
    const m0 = lim(sl(i - 1)) * h, m1 = lim(sl(i)) * h, u = (t - a) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * vb + (u3 - u2) * m1;
  };
}
// Duzlemde yumusak cizgi; yay uzunluguna gore nokta ve dis normal (sagdaki yarim kontur icin)
export function outline(P, dense = 24) {
  const pts = [], c = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), n = P.length;
  const at = i => i < 0 ? [-P[-i][0], P[-i][1]] : i >= n ? [-P[2 * n - 2 - i][0], P[2 * n - 2 - i][1]] : P[i]; // x = 0'a gore simetrik devam
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < dense; k++) { const t = k / dense, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; pts.push([c(a[0], b[0], d[0], e[0], t), c(a[1], b[1], d[1], e[1], t)]); }
  pts.push(P[n - 1]); const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = L[L.length - 1];
  const point = s => { s = clamp(s, 0, len); let a = 0, b = L.length - 1; while (b - a > 1) { const m = a + b >> 1; L[m] <= s ? a = m : b = m; } const t = (s - L[a]) / (L[b] - L[a] || 1); return [mix(pts[a][0], pts[b][0], t), mix(pts[a][1], pts[b][1], t)]; };
  const normal = s => { if (s <= 0) return [0, -1]; if (s >= len) return [0, 1]; const a = point(s - .004), b = point(s + .004), x = b[1] - a[1], z = a[0] - b[0], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  return { len, point, normal };
}
// Kosegen listesine uzaklik (icerisi eksi), r kadar yuvarlatilmis
export function poly(P, r = 0) {
  return (x, y) => {
    let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
      const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if (a && b && c || !a && !b && !c) s = -s;
    } return s * Math.sqrt(d) - r;
  };
}

// us x vs izgarasi; fn(u, v) -> [x, y, z]. Normal yonu: v x u
export function grid(us, vs, fn, flip = false) {
  const nu = us.length, nv = vs.length, P = [], N = new Float64Array(nu * nv * 3), out = [];
  for (const v of vs) for (const u of us) P.push(fn(u, v));
  const tri = (a, b, c, emit) => { const A = P[a], B = P[b], C = P[c], x1 = B[0] - A[0], y1 = B[1] - A[1], z1 = B[2] - A[2], x2 = C[0] - A[0], y2 = C[1] - A[1], z2 = C[2] - A[2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; if (emit) { if (nx * nx + ny * ny + nz * nz < 1e-20) return; for (const i of [a, b, c]) out.push(P[i][0], P[i][1], P[i][2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], us[i % nu], vs[i / nu | 0]); } else for (const i of [a, b, c]) { N[i * 3] += nx; N[i * 3 + 1] += ny; N[i * 3 + 2] += nz; } };
  const all = emit => { for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; if (flip) { tri(a, b, c, emit); tri(b, d, c, emit); } else { tri(a, c, b, emit); tri(b, c, d, emit); } } };
  all(false); // ayni yerdeki koseler ortak normal alir (kapali yuzeyler, kutuplar)
  const key = p => `${Math.round(p[0] * 2e4)},${Math.round(p[1] * 2e4)},${Math.round(p[2] * 2e4)}`, M = new Map(); P.forEach((p, i) => { const k = key(p), q = M.get(k); q ? q.push(i) : M.set(k, [i]); });
  for (const q of M.values()) { let x = 0, y = 0, z = 0; for (const i of q) { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; for (const i of q) { N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; } }
  all(true); return out;
}
// Simetri eksenindeki (x = 0) normaller yana yatmasin
export const center = S => { for (let i = 0; i < S.length; i += K) if (Math.abs(S[i]) < 1e-5) { S[i] = S[i + 3] = 0; const l = Math.hypot(S[i + 4], S[i + 5]) || 1; S[i + 4] /= l; S[i + 5] /= l; } return S; };

// f < 0 olan kismi ve kalanini ayirir; sinir, ucgenlerin icinden duzgun gecer. f(x, y, z, s, v)
export function cut(S, f) {
  const A = [], B = [], T = K * 3, d = [0, 0, 0];
  const put = (O, L) => { for (let i = 1; i < L.length - 1; i++) O.push(...L[0], ...L[i], ...L[i + 1]); };
  for (let i = 0; i < S.length; i += T) {
    for (let k = 0; k < 3; k++) { const o = i + k * K; d[k] = f(S[o], S[o + 1], S[o + 2], S[o + 6], S[o + 7]); if (Math.abs(d[k]) < 1e-7) d[k] = 1e-7; }
    if (d[0] < 0 && d[1] < 0 && d[2] < 0) { for (let q = i; q < i + T; q++) A.push(S[q]); continue; } if (d[0] > 0 && d[1] > 0 && d[2] > 0) { for (let q = i; q < i + T; q++) B.push(S[q]); continue; }
    const a = [], b = []; for (let k = 0; k < 3; k++) {
      const m = (k + 1) % 3, o = i + k * K, p = i + m * K, V = S.slice(o, o + K); (d[k] < 0 ? a : b).push(V);
      if (d[k] < 0 !== d[m] < 0) { const t = d[k] / (d[k] - d[m]), W = V.map((x, q) => x + (S[p + q] - x) * t), l = Math.hypot(W[3], W[4], W[5]) || 1; W[3] /= l; W[4] /= l; W[5] /= l; a.push(W); b.push(W); }
    } put(A, a); put(B, b);
  } return [A, B];
}
// f = 0 boyunca w genisliginde serit: [serit, kalan]
export function line(S, f, w = .0022) { const [a, out] = cut(S, (...q) => f(...q) - w), [band, inn] = cut(a, (...q) => -f(...q) - w); return [band, out.concat(inn)]; }
export function shift(S, d, dir) { const o = S.slice(); for (let i = 0; i < o.length; i += K) for (let k = 0; k < 3; k++) o[i + k] += dir ? dir[k] * d : -o[i + 3 + k] * d; return o; }
export function flip(S) { const o = []; for (let i = 0; i < S.length; i += K * 3) for (const k of [0, 2, 1]) { const q = i + k * K; o.push(S[q], S[q + 1], S[q + 2], -S[q + 3], -S[q + 4], -S[q + 5], S[q + 6], S[q + 7]); } return o; }
export function mirror(S) { const o = []; for (let i = 0; i < S.length; i += K * 3) for (const k of [0, 2, 1]) { const q = i + k * K; o.push(-S[q], S[q + 1], S[q + 2], -S[q + 3], S[q + 4], S[q + 5], S[q + 6], S[q + 7]); } return o; }
// Yuzeyin serbest kenarlarindan duvar: d kadar ice (ya da dir yonunde). only: kenar secici. out: duvar disariya baksin
export function skirt(S, d, { dir, only, out = false } = {}) {
  const key = o => `${Math.round(S[o] * 2e4)},${Math.round(S[o + 1] * 2e4)},${Math.round(S[o + 2] * 2e4)}`, E = new Map(), r = [];
  for (let i = 0; i < S.length; i += K * 3) for (let k = 0; k < 3; k++) { const a = i + k * K, b = i + (k + 1) % 3 * K, p = key(a), q = key(b); if (p === q) continue; const back = q + '|' + p; E.has(back) ? E.delete(back) : E.set(p + '|' + q, [a, b]); }
  for (const [a, b] of E.values()) {
    const A = S.slice(a, a + K), B = S.slice(b, b + K); if (Math.abs(A[0]) < 1e-4 && Math.abs(B[0]) < 1e-4) continue; if (only && !(only(A) && only(B))) continue;
    const mv = V => { const W = V.slice(); for (let k = 0; k < 3; k++) W[k] += dir ? dir[k] * d : -V[3 + k] * d; return W; }, C = mv(A), D = mv(B), e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], g = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l * (out ? -1 : 1)); for (const V of [A, B, C, D]) { V[3] = n[0]; V[4] = n[1]; V[5] = n[2]; }
    out ? r.push(...A, ...C, ...B, ...B, ...C, ...D) : r.push(...A, ...B, ...C, ...B, ...D, ...C);
  } return r;
}
export const both = S => S.concat(mirror(S));
// Corbayi Mesher'e aktarir; uv: (x, y, z, s, v, nx, ny, nz) -> [u, v]
Mesher.prototype.surf = function (S, color = 0xffffff, uv) {
  const c = new THREE.Color(color); for (let i = 0; i < S.length; i += K) { const t = uv ? uv(S[i], S[i + 1], S[i + 2], S[i + 6], S[i + 7], S[i + 3], S[i + 4], S[i + 5]) : [S[i + 6], S[i + 7]]; this.vert(S[i], S[i + 1], S[i + 2], S[i + 3], S[i + 4], S[i + 5], t[0], t[1], c); } return this;
};
// Kenarlari yuvarlatilmis kutu (yaricap r, n adim)
const rbCache = new Map();
export function rbox(w, h, d, r = .006, n = 3) {
  r = Math.min(r, w / 2, h / 2, d / 2); const id = [w, h, d, r, n].map(x => x.toFixed(4)).join(); if (rbCache.has(id)) return rbCache.get(id);
  const g = new THREE.BoxGeometry(1, 1, 1, n * 2 + 1, n * 2 + 1, n * 2 + 1).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], m = n * 2 + 1, v = new THREE.Vector3();
  const ax = (t, H) => { const i = Math.round((t + .5) * m), side = i <= n ? -1 : 1, k = side < 0 ? i / n : (m - i) / n; return [side * (H - r), side, k]; };
  for (let i = 0; i < P.count; i++) {
    const q = [P.getX(i), P.getY(i), P.getZ(i)], f = [N.getX(i), N.getY(i), N.getZ(i)], a = q.map((t, k) => ax(t, H[k])), dv = a.map(([, side, k], j) => f[j] ? f[j] : side * Math.tan((1 - k) * Math.PI / 4)); v.set(...dv).normalize();
    P.setXYZ(i, a[0][0] + v.x * r, a[1][0] + v.y * r, a[2][0] + v.z * r); N.setXYZ(i, v.x, v.y, v.z);
  } g.computeBoundingSphere(); rbCache.set(id, g); return g;
}
Mesher.prototype.rbox = function (w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0, r = .006, n = 3) { return this.add(rbox(w, h, d, r, n), color, x, y, z, rx, ry, rz); };
// Nokta listesi boyunca boru
Mesher.prototype.tube = function (P, r, color, seg = 24, rad = 8, closed = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), closed), seg, r, rad, closed), color); };
// Profil [[r, y], ...] ekseni y
Mesher.prototype.lathe = function (P, color, x, y, z, rx = 0, ry = 0, rz = 0, seg = 32, s = 1) { return this.add(new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), seg), color, x, y, z, rx, ry, rz, s); };

// Ortam golgesi: parcalari kaba hacim izgarasina yazar, her koseden birkac isin yuruyup kapali oranini bulur
export function bakeAO(solids, targets, { cell = .035, reach = .42, rays = 24, floor = .2 } = {}) {
  const box = new THREE.Box3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Box3();
  for (const g of targets) { g.computeBoundingBox(); box.union(g.boundingBox); } box.expandByScalar(reach * .5); const n = box.getSize(new THREE.Vector3()).divideScalar(cell).ceil(), [X, Y, Z] = [n.x, n.y, n.z], V = new Uint8Array(X * Y * Z), o = box.min;
  const set = p => { const i = (p.x - o.x) / cell | 0, j = (p.y - o.y) / cell | 0, k = (p.z - o.z) / cell | 0; if (p.x >= o.x && p.y >= o.y && p.z >= o.z && i < X && j < Y && k < Z) V[(k * Y + j) * X + i] = 1; }, p = new THREE.Vector3();
  for (const g of solids) { const P = g.attributes.position; for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); const m = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / cell * 1.4) || 1; for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { p.set(0, 0, 0).addScaledVector(a, 1 - (u + v) / m).addScaledVector(b, u / m).addScaledVector(c, v / m); set(p); } } }
  const D = []; for (let i = 0; i < rays; i++) { const y = 1 - 2 * (i + .5) / rays, r = Math.sqrt(1 - y * y), f = i * 2.39996; D.push([Math.cos(f) * r, y, Math.sin(f) * r]); }
  const steps = Math.ceil(reach / cell);
  for (const g of targets) {
    const P = g.attributes.position, N = g.attributes.normal, ao = new Float32Array(P.count), memo = new Map();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), key = `${Math.round(x * 400)},${Math.round(y * 400)},${Math.round(z * 400)},${Math.round(nx * 4)},${Math.round(ny * 4)},${Math.round(nz * 4)}`; let v = memo.get(key);
      if (v === undefined) {
        let open = 0, tot = 0; for (const [dx, dy, dz] of D) { const w = dx * nx + dy * ny + dz * nz; if (w < .08) continue; tot += w; let hit = 0; for (let s = 1.6; s < steps; s += 1) { const q = s * cell, i2 = (x + nx * cell * .8 + dx * q - o.x) / cell | 0, j2 = (y + ny * cell * .8 + dy * q - o.y) / cell | 0, k2 = (z + nz * cell * .8 + dz * q - o.z) / cell | 0; if (i2 < 0 || j2 < 0 || k2 < 0 || i2 >= X || j2 >= Y || k2 >= Z) break; if (V[(k2 * Y + j2) * X + i2]) { hit = 1 - .55 * s / steps; break; } } open += w * (1 - hit); }
        v = tot ? Math.max(floor, open / tot) : 1; memo.set(key, v);
      } ao[i] = v;
    } g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  }
}
// Malzemeye kose tabanli ortam golgesi ekler (yalniz dolayli isik)
export function withAO(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect *= vAo;\n#endif');
  }; m.customProgramCacheKey = () => 'ao'; return m;
}
