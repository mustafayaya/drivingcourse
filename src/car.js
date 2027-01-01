// Otomobiller: trafik, park halindekiler ve oyuncunun araci (dis govde body.js, kabin cabin.js). On yon -Z.
import * as THREE from 'three';
import { Mesher } from './geo.js';
import { tex, plate } from './textures.js';
import { SPEC } from './vehicle.js';
import { AX, kit, wheelGeo } from './body.js';
import { MAT, std } from './carmat.js';
import { both, cut, poly, flip, shift, skirt, rbox } from './surf.js';
import { buildCabin } from './cabin.js';
import { buildBays } from './bays.js';
import { PANEL } from './parts.js';

const WR = .31, WHEELS = [[-.77, AX[0]], [.77, AX[0]], [-.77, AX[1]], [.77, AX[1]]], GLASS = ['glass', 'wind', 'back'];
export const PAINTS = [0xe9ebec, 0x9aa1a6, 0x24282c, 0x9c1f22, 0x24466e, 0x6d7378, 0xd8d3c8, 0x395a4a];
const amber = () => std({ color: 0xd9822a, roughness: .2, emissive: 0xff8a00, emissiveIntensity: 0 }), red = () => std({ color: 0xa30c10, roughness: .15, emissive: 0xff1408, emissiveIntensity: .15 });
const plates = (g, text) => { const pm = std({ map: plate(text), roughness: .45 }); for (const [z, r, y] of [[-2.049, Math.PI, .505], [2.055, 0, .455]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .11), pm); p.position.set(0, y, z); p.rotation.y = r; g.add(p); } };
let wheels; const wheel = hi => (wheels ||= {})[hi] ||= wheelGeo(hi);

// Trafikteki araclar
export function trafficCar(color, plateText) {
  const P = kit(false), g = new THREE.Group(), L = amber(), R = amber(), tail = red(), M = { paint: MAT.paint(color), det: MAT.det, glass: MAT.darkGlass, wind: MAT.darkGlass, back: MAT.darkGlass, head: MAT.head, refl: MAT.refl, sigL: L, sigR: R, tail };
  for (const n in M) { const x = new THREE.Mesh(P[n], M[n]); x.castShadow = x.receiveShadow = n === 'paint' || n === 'det'; g.add(x); }
  const ws = WHEELS.map(([x, z]) => { const w = new THREE.Mesh(wheel(false), MAT.wheel); w.rotation.order = 'YXZ'; w.position.set(x, WR, z); g.add(w); return w; }); plates(g, plateText); return { group: g, wheels: ws, tail, L, R };
}
// Park halindeki araclar: yalnizca yakindakiler cizilir
export function parkedCars(scene, list, ground) {
  const P = kit(false), o = new THREE.Object3D(), w = new THREE.Object3D(), FAR = 150, sig = std({ color: 0xc9812f, roughness: .3 }), M = { paint: MAT.paint(0xffffff), det: MAT.det, glass: MAT.darkGlass, wind: MAT.darkGlass, back: MAT.darkGlass, head: MAT.head, refl: MAT.refl, sigL: sig, sigR: sig, tail: std({ color: 0x8c0d10, roughness: .2 }) };
  const meshes = Object.keys(M).map(n => { const c = n === 'paint', im = new THREE.InstancedMesh(P[n], M[n], list.length); im.castShadow = im.receiveShadow = c; im.frustumCulled = false; if (c) for (let i = 0; i < list.length; i++) im.setColorAt(i, new THREE.Color(0xffffff)); scene.add(im); return im; });
  const wm = new THREE.InstancedMesh(wheel(false), MAT.wheel, list.length * 4); wm.frustumCulled = false; scene.add(wm);
  for (const p of list) { place(o, p, ground); p.m = o.matrix.clone(); p.col = new THREE.Color(PAINTS[p.c]); p.wm = WHEELS.map(([x, z]) => { w.position.set(x, WR, z); w.updateMatrix(); return w.matrix.clone().premultiply(p.m); }); }
  let lx = 1e9, lz = 1e9;
  return (x, z) => {
    if (Math.hypot(x - lx, z - lz) < 8) return; lx = x; lz = z; let n = 0;
    for (const p of list) { if (Math.hypot(p.x - x, p.z - z) > FAR) continue; for (const m of meshes) m.setMatrixAt(n, p.m); meshes[0].setColorAt(n, p.col); p.wm.forEach((m, i) => wm.setMatrixAt(n * 4 + i, m)); n++; }
    for (const m of meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; } meshes[0].instanceColor.needsUpdate = true; wm.count = n * 4; wm.instanceMatrix.needsUpdate = true;
  };
}
function place(o, p, ground) { const f = ground(p.z + p.dir.z * 1.27), b = ground(p.z - p.dir.z * 1.27); o.position.set(p.x, (f + b) / 2, p.z); o.rotation.order = 'YXZ'; o.rotation.set(Math.atan2(f - b, 2.54), Math.atan2(-p.dir.x, -p.dir.z), 0); o.updateMatrix(); }

// --- Oyuncunun araci: dis govde + kokpit ---
// Kosesi yuvarlak ayna cami; goruntu yatayda ters
function mirrorGlass(w, h, r, inner) {
  const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ShapeGeometry(s, 10), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 - P.getX(i) / w, .5 + P.getY(i) / h); return g;
}
export class PlayerCar {
  constructor(scene) {
    const P = this.P = kit(true), paint = this.paint = MAT.paint(0xf4f5f5); this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root); this.ext = new THREE.Group(); this.body.add(this.ext);
    this.L = amber(); this.R = amber(); this.tail = red(); this.drl = std({ color: 0xf4f7fa, roughness: .3, emissive: 0xffffff, emissiveIntensity: .25 });
    const M = { paint, trim: MAT.trim, gloss: MAT.gloss, chrome: MAT.chrome, mesh: MAT.mesh, well: MAT.well, ball: MAT.ball, drl: this.drl, sigL: this.L, sigR: this.R, tail: this.tail, tailIn: std({ color: 0x4a0608, roughness: .1, metalness: .3 }), refl: MAT.refl, glass: MAT.glass, wind: MAT.wind, lens: MAT.lens }, add = (g, n, geo, m, cast) => { const x = new THREE.Mesh(geo, m); x.name = n; x.castShadow = cast; x.receiveShadow = true; g.add(x); return x; }, E = {};
    for (const n in M) E[n] = add(this.ext, n, P[n], M[n], /paint|trim|gloss/.test(n));
    this.wheels = WHEELS.map(([x, z]) => { const w = new THREE.Mesh(wheel(true), MAT.wheel); w.rotation.order = 'YXZ'; w.position.set(x, WR, z); w.castShadow = w.receiveShadow = true; this.root.add(w); return w; }); plates(this.ext, '34 MİN 06');
    // Kaput ve bagaj kapagi: dis yuz, ic sac, menteseye gore doner
    const flap = (y, z, list) => { const g = new THREE.Group(); g.position.set(0, y, z); this.ext.add(g); return list.map(([geo, m, cast]) => { const x = add(g, '', geo, m, cast); x.position.set(0, -y, -z); return x; }) && g; };
    const geo = (f, c) => { const m = new Mesher(); f(m, c); return m.geometry(); }, lin = std({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: 1.1 }), O = P.parts;
    const pf = poly([[-.3, -1.63], [.30, -1.61], [.46, -1.45], [.535, -1.07], [.50, -1.03], [-.3, -1.02]], .03), [pad, fr] = cut(O.hood, (x, y, z) => pf(x, z));
    const under = geo(m => { m.surf(both(flip(shift(fr, .020))), 0xdcdfdf).surf(both(skirt(O.hood, .021)), 0xe9eaea).surf(both(flip(shift(pad, .026))), 0x4a4f53).surf(both(skirt(shift(pad, .018), .008, { out: true })), 0x34383b); m.tube([[-.022, .735, -1.800], [-.022, .712, -1.800], [.022, .712, -1.800], [.022, .735, -1.800]], .005, 0xaab1b6, 20, 10); for (const [x, z] of [[0, -1.57], [.28, -1.55], [-.28, -1.55], [.42, -1.30], [-.42, -1.30], [0, -1.08], [.42, -1.09], [-.42, -1.09]]) { let b = null, d = 9; for (let k = 0; k < pad.length; k += 8) { const e = Math.hypot(pad[k] - Math.abs(x), pad[k + 2] - z); if (e < d) { d = e; b = pad[k + 1]; } } m.cyl(.011, .011, .005, 0x0c0d0e, x, b - .027, z, 18); } });
    const rim = V => V[0] > (V[1] > .922 ? .645 - .30 * Math.max(0, V[1] - .93) : .609) || V[1] < .617 || V[2] < 1.445;
    this.hood = flap(.935, -.955, [[P.hood, paint, true], [under, lin]]); const all = O.hatch.concat(O.hatchTop), hin = geo(m => m.surf(both(flip(shift(all, .030))), 0x23262a).surf(both(skirt(all, .031, { only: rim })), 0xe4e6e6));
    const grip = geo(m => { m.rbox(.34, .030, .018, 0x0b0c0d, 0, .718, 2.006, .04, 0, 0, .008); m.rbox(.36, .012, .016, 0xd4d9dd, 0, .738, 2.008, .04, 0, 0, .005); m.tube([[-.34, 1.045, 1.872], [-.05, 1.040, 1.893], [.06, 1.038, 1.894]], .0055, 0x0b0c0d, 12, 8); }), spoil = geo(m => { m.rbox(1.02, .022, .15, 0xffffff, 0, 1.426, 1.515, .10, 0, 0, .010, 4); }), stop = geo(m => m.rbox(.22, .010, .006, 0xffffff, 0, 1.414, 1.588, .1, 0, 0, .003, 1));
    this.hatch = flap(1.42, 1.43, [[P.hatch, paint, true], [hin, lin], [P.back, MAT.glass], [P.hatchGloss, MAT.gloss], [grip, MAT.gloss], [spoil, paint, true], [stop, this.tail]]); this.panes = [E.glass, E.wind, this.hatch.children[2]];
    this.bays = buildBays(O, wheel(true), MAT); this.ext.add(this.bays); this.open = { hood: 0, hatch: 0 }; this.dome = false;
    // Minik surucu tabelasi ve kapi yazilari
    const band = tex(1024, 192, (g, w, h) => { g.fillStyle = '#c8141d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#fff'; g.font = '800 104px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MİNİK SÜRÜCÜ', w / 2, h / 2 + 6, w - 90); }, { repeat: false });
    add(this.ext, 'decal', P.decal, std({ map: band, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 })); const sm = std({ color: 0xc8141d, roughness: .35 }), sg = new THREE.Group(); add(sg, '', rbox(.92, .19, .15, .03, 5), sm, true); add(sg, '', rbox(.70, .05, .20, .012, 3), MAT.trim, true).position.y = -.10; for (const s of [-1, 1]) { const q = add(sg, '', new THREE.PlaneGeometry(.86, .161), std({ map: band, roughness: .4 })); q.position.z = s * .0755; if (s < 0) q.rotation.y = Math.PI; } sg.children[1].geometry = geo(m => m.rbox(.70, .05, .20, 0x101214, 0, 0, 0, 0, 0, 0, .012)); sg.position.set(0, 1.635, .55); this.ext.add(sg);
    this.interior();
  }

  interior() {
    this.cc = document.createElement('canvas'); this.cc.width = 640; this.cc.height = 220; this.nav = document.createElement('canvas'); this.nav.width = 384; this.nav.height = 224;
    const P = this.P, a = buildCabin(P.parts, [P.paint, P.hatch, P.trim], { cc: this.cc, nav: this.nav }), g = this.int = a.group; for (const k of ['wheel', 'stalk', 'gearL', 'hb', 'lamp', 'ct', 'nt']) this[k] = a[k]; this.body.add(g);
    { const s = new Mesher(); s.rbox(1.22, .025, .40, 0x202326, 0, .915, 1.64, 0, 0, 0, .008); this.shelf = s.mesh(std({ vertexColors: true, roughness: .95, envMapIntensity: .4 })); g.add(this.shelf); }
    // Aynalar
    const mirror = (w, h, r, pw, ph) => { const rt = new THREE.WebGLRenderTarget(pw, ph, { samples: 4, type: THREE.HalfFloatType }), m = new THREE.Mesh(mirrorGlass(w, h, r), new THREE.MeshBasicMaterial({ map: rt.texture })); return { rt, mesh: m }; };
    const eye = new THREE.Vector3(PANEL.x, 1.19, .28); this.eye = eye; this.mirrors = [];
    for (const s of [-1, 1]) { const m = mirror(.212, .142, .026, 512, 336); m.mesh.position.set(s * .985 - s * .0102, 1.0, -.2925); m.mesh.rotation.y = s * -.32; this.ext.add(m.mesh); m.cam = new THREE.PerspectiveCamera(27, .205 / .135, .2, 420); m.cam.position.set(s * 1.0, 1.02, -.30); m.cam.rotation.set(0, Math.PI + s * .19, 0, 'YXZ'); m.cam.rotateX(-.055); this.body.add(m.cam); this.mirrors.push(m); }
    { const m = mirror(.240, .066, .022, 640, 186), h = new THREE.Group(), b = new Mesher(); b.rbox(.262, .086, .034, 0x141618, 0, 0, -.019, 0, 0, 0, .016, 5); h.add(b.mesh(MAT.trim), m.mesh); m.mesh.position.z = -.0012; h.position.set(0, 1.318, -.255); h.rotation.set(-.1, -.42, 0, 'YXZ'); g.add(h); const q = new Mesher(); q.tube([[0, 1.326, -.285], [0, 1.352, -.272], [0, 1.395, -.240]], .0095, 0x141618, 10, 10); q.rbox(.075, .030, .085, 0x141618, 0, 1.400, -.215, .28, 0, 0, .010); g.add(q.mesh(MAT.trim)); m.cam = new THREE.PerspectiveCamera(15, .235 / .068, .2, 420); m.cam.position.set(0, 1.28, 1.95); m.cam.rotation.set(0, Math.PI, 0, 'YXZ'); m.cam.rotateX(-.045); this.body.add(m.cam); this.mirrors.push(m); }
    this.mi = 0;
  }

  update(car, dt, blink, t) {
    const r = this.root, f = car.fwd; r.position.set(car.x, car.y, car.z); r.rotation.set(Math.atan(car.grade), car.h, 0);
    this.body.rotation.set(-car.pitch * -1, 0, -car.roll * -1); this.body.position.y = car.on ? Math.sin(t * car.w * .5) * .0004 + .0 : 0;
    this.wheels.forEach((w, i) => { w.rotation.x = -car.wheelSpin; w.rotation.y = i < 2 ? -car.steer * SPEC.maxSteer : 0; });
    this.wheel.rotation.z = -car.steer * SPEC.wheelTurns * Math.PI / 180;
    const k = Math.min(1, dt * 14), G = { N: [0, 0], 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], R: [1, 1] }[car.gear] || (car.gear === 'D' ? [0, 1] : [0, -1]); this.gearL.rotation.z += (-G[0] * .2 - this.gearL.rotation.z) * k; this.gearL.rotation.x += (G[1] * .24 - this.gearL.rotation.x) * k;
    this.hb.rotation.x += ((car.handbrake ? .62 : .04) - this.hb.rotation.x) * k; this.stalk.rotation.z += ((car.signal === 'left' ? .22 : car.signal === 'right' ? -.22 : 0) - this.stalk.rotation.z) * k;
    this.tail.emissiveIntensity = car.brake > .03 ? 2.6 : car.lights ? .7 : .12; this.L.emissiveIntensity = blink && (car.signal === 'left' || car.hazard) ? 3 : 0; this.R.emissiveIntensity = blink && (car.signal === 'right' || car.hazard) ? 3 : 0;
    const q = Math.min(1, dt * 5); this.hood.rotation.x += (this.open.hood * 1.2 - this.hood.rotation.x) * q; this.hatch.rotation.x += (this.open.hatch * -1.35 - this.hatch.rotation.x) * q; this.hood.children[1].visible = this.hood.rotation.x > .02; this.bays.visible = this.hood.rotation.x > .02 || this.hatch.rotation.x < -.02; this.drl.emissiveIntensity = car.on || car.lights ? 2.2 : .15; this.shelf.visible = this.hatch.rotation.x > -.05; this.lamp.material.emissiveIntensity = this.dome ? 2.2 : 0; this.cluster(car, blink);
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
