import * as THREE from 'three';
import { groundH, inHill } from './map.js';

// Ayni malzemeyi paylasan parcalari tek mesh'te toplar.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
export class Mesher {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; }
  vert(x, y, z, nx, ny, nz, u, v, c) { this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(c.r, c.g, c.b); }
  // a,b,c,d saat yonunun tersine
  quad(a, b, c, d, uv = [0, 0, 1, 1], color = 0xffffff) {
    _c.set(color);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const [u0, v0, u1, v1] = uv, P = [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]];
    for (const [p, u, v] of P) this.vert(p[0], p[1], p[2], nx, ny, nz, u, v, _c);
  }
  add(geo, color = 0xffffff, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    _m.compose(_v.set(x, y, z).clone(), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))); _n.getNormalMatrix(_m); _c.set(color);
    const c = { r: _c.r, g: _c.g, b: _c.b };
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); const a = _v.x, b = _v.y, d = _v.z;
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize();
      this.vert(a, b, d, _v.x, _v.y, _v.z, U ? U.getX(i) : 0, U ? U.getY(i) : 0, c);
    }
    return this;
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(r0, r1, h, color, x, y, z, seg = 10, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, x, y, z, rx, ry, rz); }
  // Yere serili, araziye uyan dikdortgen. uv dunya olcekli ya da [u yonu: x|z]
  rect(x0, x1, z0, z1, y, scale = 1, color = 0xffffff, uvMode = 'world') {
    _c.set(color);
    const n = inHill(z0, z1) ? Math.max(1, Math.ceil((z1 - z0) / 3)) : 1;
    for (let i = 0; i < n; i++) {
      const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n, ya = groundH(a) + y, yb = groundH(b) + y;
      const k = (ya - yb) / (b - a), l = Math.hypot(1, k);
      const uv = (x, z) => uvMode === 'world' ? [x / scale, -z / scale] : uvMode === 'acrossX' ? [(x - x0) / (x1 - x0), z / scale] : [(z - z0) / (z1 - z0), x / scale];
      for (const [x, z, h] of [[x0, b, yb], [x1, b, yb], [x1, a, ya], [x0, b, yb], [x1, a, ya], [x0, a, ya]]) this.vert(x, h, z, 0, 1 / l, k / l, ...uv(x, z), _c);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  mesh(mat, cast = false, receive = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; return m; }
}

export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
