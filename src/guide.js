// Yolun uzerindeki yardimcilar: mavi yol seridi, yildizlar, durma ve park alanlari
import * as THREE from 'three';
import { groundH } from './map.js';
import { tex } from './textures.js';

const N = 36, W = .62;
export class Guide {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); this.items = [];
    const arrows = tex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(11, 84); g.lineTo(32, 46); g.lineTo(53, 84); g.stroke(); });
    this.map = arrows; this.mat = new THREE.MeshBasicMaterial({ map: arrows, color: 0x35a7ff, transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, toneMapped: false });
    const geo = this.geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((N + 1) * 4), 2)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array((N + 1) * 8), 4));
    const ix = []; for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } geo.setIndex(ix); this.line = new THREE.Mesh(geo, this.mat); this.line.frustumCulled = false; this.line.visible = false; scene.add(this.line);
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .19 : .42, a = Math.PI / 2 + i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    this.star = new THREE.ExtrudeGeometry(s, { depth: .10, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }).translate(0, 0, -.05); this.gold = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xff9a00, emissiveIntensity: .45, roughness: .35, metalness: .25 });
    const pad = (txt, c) => tex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 34); g.fill(); g.stroke(); g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 2); g.fillStyle = '#fff'; g.font = '800 150px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 0, 8); g.restore(); }, { repeat: false });
    const B = 'rgba(20,110,235,.62)', G = 'rgba(25,160,80,.75)'; this.pads = { zone: pad('DUR', B), park: pad('P', B), zoneOk: pad('DUR', G), parkOk: pad('P', G) };
  }
  clear() { for (const o of this.items) { this.g.remove(o); o.userData.own?.(); } this.items = []; this.line.visible = false; }
  addStar(x, z) { const m = new THREE.Mesh(this.star, this.gold); m.position.set(x, groundH(z) + 1.0, z); m.castShadow = true; m.userData.y = m.position.y; this.g.add(m); this.items.push(m); return m; }
  // d: yol yonu, L: boy, w: en
  addPad(kind, x, z, d, L, w) {
    const mat = new THREE.MeshBasicMaterial({ map: this.pads[kind], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14, toneMapped: false }), geo = new THREE.PlaneGeometry(L, w).rotateX(-Math.PI / 2), m = new THREE.Mesh(geo, mat);
    m.position.set(x, groundH(z) + .035, z); m.rotation.y = Math.atan2(-d.z, d.x); m.userData.ok = () => { mat.map = this.pads[kind + 'Ok']; }; m.userData.own = () => { mat.dispose(); geo.dispose(); }; this.g.add(m); this.items.push(m); return m;
  }
  pop(m) { m.userData.pop = 0; }
  // path: yol, s: aracin yeri, end: seridin bitecegi yer, off: s -> yana kayma
  update(dt, t, path, s, end, off) {
    for (const o of this.items) if (o.geometry === this.star) { o.rotation.y = t * 2.2; const p = o.userData.pop; if (p !== undefined) { o.userData.pop = p + dt; o.position.y = o.userData.y + p * 3.2; o.scale.setScalar(Math.max(.001, 1 - p * 1.7)); o.visible = p < .55; } else o.position.y = o.userData.y + Math.sin(t * 3 + o.position.x) * .05; }
    this.line.visible = !!path; if (!path) return; const P = this.geo.attributes.position.array, U = this.geo.attributes.uv.array, C = this.geo.attributes.color.array, a = s + 3.2, b = Math.min(a + 34, end), p = {};
    for (let i = 0; i <= N; i++) { const q = Math.min(a + 34 * i / N, Math.max(a, b)); path.at(q, p); const o = off(q), x = p.x - p.dz * o, z = p.z + p.dx * o, y = groundH(z) + .03, f = q >= b - .01 ? 0 : Math.min(1, i / 3, (b - q) / 5) * .85; for (const k of [0, 1]) { const e = (k ? 1 : -1) * W / 2, j = i * 2 + k; P[j * 3] = x - p.dz * e; P[j * 3 + 1] = y; P[j * 3 + 2] = z + p.dx * e; U[j * 2] = k; U[j * 2 + 1] = q / 1.3 - t * 1.1; C.set([1, 1, 1, Math.max(0, f)], j * 4); } }
    for (const k of ['position', 'uv', 'color']) this.geo.attributes[k].needsUpdate = true;
  }
}
