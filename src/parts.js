// Sinav aracinin gosterilen parcalari: acilan kaput ve bagaj, motor bolmesi, avadanlik, pedallar ve kabin kumandalari
import * as THREE from 'three';
import { Mesher } from './geo.js';
import { tex } from './textures.js';

// Gosterge paneli duzlemi: car.js cizer, quiz.js uzerindeki parcalari bulur
export const PANEL = { x: -.36, y: .988, z: -.49, w: .27, h: .0928, rx: -.28 };
const std = o => new THREE.MeshStandardMaterial(o), vc = (o = {}) => std({ vertexColors: true, roughness: .6, side: THREE.DoubleSide, ...o });
// Ucgenleri testten gecenler / kalanlar diye ikiye boler
export function split(geo, test) {
  const A = ['position', 'normal', 'uv', 'color'], src = A.map(k => geo.attributes[k]), out = [0, 1].map(() => A.map(() => [])), P = src[0];
  for (let i = 0; i < P.count; i += 3) { const hit = [0, 1, 2].every(k => test(P.getX(i + k), P.getY(i + k), P.getZ(i + k), i)) ? 0 : 1; src.forEach((a, j) => { for (let q = i * a.itemSize; q < (i + 3) * a.itemSize; q++) out[hit][j].push(a.array[q]); }); }
  return out.map(v => { const g = new THREE.BufferGeometry(); A.forEach((k, j) => g.setAttribute(k, new THREE.Float32BufferAttribute(v[j], src[j].itemSize))); return g; });
}
// Kapak uzerindeki simgeler (gercek araclardaki gibi)
const ICON = {
  oil: g => { g.beginPath(); g.moveTo(22, 74); g.lineTo(22, 54); g.lineTo(44, 54); g.lineTo(70, 60); g.lineTo(104, 44); g.lineTo(80, 82); g.lineTo(34, 82); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(34, 54); g.lineTo(34, 44); g.lineTo(52, 44); g.stroke(); g.beginPath(); g.arc(106, 64, 5, 0, 7); g.fill(); },
  wash: g => { g.beginPath(); g.moveTo(20, 92); g.lineTo(32, 52); g.quadraticCurveTo(64, 34, 96, 52); g.lineTo(108, 92); g.quadraticCurveTo(64, 76, 20, 92); g.stroke(); g.setLineDash([7, 7]); g.beginPath(); g.moveTo(64, 84); g.lineTo(64, 24); g.moveTo(58, 30); g.quadraticCurveTo(40, 22, 32, 42); g.moveTo(70, 30); g.quadraticCurveTo(88, 22, 96, 42); g.stroke(); },
  temp: g => { g.beginPath(); g.moveTo(64, 22); g.lineTo(64, 74); g.moveTo(64, 30); g.lineTo(80, 30); g.moveTo(64, 44); g.lineTo(80, 44); g.stroke(); g.beginPath(); g.arc(64, 78, 10, 0, 7); g.fill(); g.beginPath(); for (const y of [88, 104]) { g.moveTo(22, y); g.quadraticCurveTo(36, y - 12, 50, y); g.moveTo(78, y); g.quadraticCurveTo(92, y - 12, 106, y); } g.stroke(); },
  brake: g => { g.beginPath(); g.arc(64, 64, 26, 0, 7); g.moveTo(28, 92); g.arc(64, 64, 42, 2.4, 3.9); g.moveTo(94, 34); g.arc(64, 64, 42, -.78, .78); g.stroke(); g.font = '800 38px Arial'; g.textAlign = 'center'; g.fillText('!', 64, 78); },
  hood: g => { g.beginPath(); g.moveTo(16, 84); g.lineTo(30, 66); g.lineTo(52, 62); g.lineTo(66, 62); g.lineTo(84, 64); g.lineTo(112, 72); g.lineTo(112, 88); g.lineTo(16, 88); g.closePath(); g.moveTo(52, 62); g.lineTo(18, 34); g.stroke(); },
  mirror: g => { g.strokeRect(24, 40, 62, 42); g.beginPath(); g.moveTo(86, 62); g.lineTo(106, 76); g.stroke(); },
  gear: g => { g.beginPath(); for (const x of [34, 64, 94]) { g.moveTo(x, 42); g.lineTo(x, 86); } g.moveTo(34, 64); g.lineTo(94, 64); g.stroke(); g.font = '800 24px Arial'; g.textAlign = 'center'; '135'.split('').forEach((t, i) => g.fillText(t, 34 + i * 30, 34)); '24R'.split('').forEach((t, i) => g.fillText(t, 34 + i * 30, 112)); },
};
const decal = (k, bg, fg, s, round) => new THREE.Mesh(round ? new THREE.CircleGeometry(s, 28) : new THREE.PlaneGeometry(s * 2, s * 2), std({ roughness: .55, map: tex(128, 128, g => { g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = fg; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; ICON[k](g); }, { repeat: false }) }));
const flat = (m, x, y, z, ry = Math.PI) => { m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, y, z); return m; };

// Kaput altindaki ve bagajdaki her sey
export function bays(car, wheelGeo, detMat) {
  const g = new THREE.Group(), m = new Mesher(), K = 0x17191b, D = 0x24282b, M = 0x8d9498;
  // Motor bolmesi
  m.box(1.2, .03, 1.02, 0x0c0d0e, 0, .21, -1.32); for (const s of [-1, 1]) { m.box(.03, .58, 1.02, 0x15181a, s * .6, .49, -1.32); m.box(.13, .03, 1.03, 0x1c2023, s * .645, .775, -1.32, -.165); }
  m.box(1.32, .68, .03, 0x15181a, 0, .55, -.845); m.box(1.26, .02, .1, D, 0, .885, -.855); m.box(1.2, .44, .03, 0x0c0d0e, 0, .42, -1.83); m.box(1.24, .05, .1, 0x2b3034, 0, .69, -1.79); m.box(.9, .035, .05, K, 0, .735, -1.77);
  m.box(.62, .3, .46, 0x4c5256, 0, .44, -1.28); m.box(.56, .07, .36, 0x1d2022, 0, .665, -1.24); m.box(.5, .02, .3, 0x282c2f, 0, .71, -1.24); for (let i = 0; i < 4; i++) m.box(.07, .012, .22, 0x34393d, -.05 + i * .085, .724, -1.22);
  for (let i = 0; i < 4; i++) m.cyl(.022, .022, .2, M, -.18 + i * .12, .55, -1.52, 10, 1.0); m.cyl(.05, .05, .14, 0x3b4044, .33, .5, -1.42, 16, 0, 0, Math.PI / 2);
  m.cyl(.043, .043, .035, 0x0d0e0f, -.17, .735, -1.24, 24); for (let i = 0; i < 12; i++) m.box(.008, .034, .008, 0x2b2f32, -.17 + Math.cos(i * .524) * .043, .735, -1.24 + Math.sin(i * .524) * .043);
  m.cyl(.006, .006, .22, M, .14, .62, -1.53, 8); m.add(new THREE.TorusGeometry(.026, .0075, 8, 24), 0xffc61a, .14, .757, -1.53, -.5); // yag cubugu
  m.box(.26, .17, .18, 0x16181a, .42, .63, -1.0); m.box(.262, .03, .182, 0x2a2e31, .42, .72, -1.0); m.cyl(.014, .016, .03, 0xa9afb3, .335, .745, -1.045, 12); m.cyl(.014, .016, .03, 0xa9afb3, .505, .745, -1.045, 12); m.box(.05, .03, .05, 0xc8181d, .335, .76, -1.045); m.box(.05, .03, .05, 0x0c0d0e, .505, .76, -1.045); // aku
  m.add(new THREE.TorusGeometry(.12, .009, 8, 20, 1.9), 0xb4171c, .31, .66, -1.1, 0, .5, 1.0); m.add(new THREE.TorusGeometry(.1, .009, 8, 20, 1.9), 0x0c0d0e, .5, .66, -1.12, 0, -.3, .6);
  m.cyl(.036, .036, .03, 0x15171a, -.44, .795, -1.06, 20); m.add(new THREE.TorusGeometry(.13, .014, 8, 20, 1.6), K, -.36, .6, -1.14, 0, .6, .4); // sogutma suyu kapagi
  m.cyl(.03, .034, .1, 0xcfd6da, .46, .69, -1.62, 18); m.cyl(.043, .043, .028, 0x1f6fd0, .46, .75, -1.62, 22); // cam suyu
  m.box(.09, .06, .07, 0xe2dfcf, -.3, .8, -.915); m.cyl(.027, .027, .025, 0x101214, -.3, .842, -.915, 18); // fren hidroligi
  m.box(.26, .15, .24, K, -.42, .62, -1.56); m.box(.27, .02, .25, 0x2a2e31, -.42, .705, -1.56); m.cyl(.04, .04, .24, 0x1b1e20, -.24, .64, -1.4, 14, .9, 0, .9); // hava filtresi
  m.box(.17, .1, .15, 0x1b1e21, .44, .66, -1.33); m.box(.172, .015, .152, 0x2e3337, .44, .715, -1.33); // sigorta kutusu
  // Bagaj
  m.box(1.2, .03, .78, 0x33373b, 0, .545, 1.56); for (const s of [-1, 1]) m.box(.03, .38, .74, 0x2a2d30, s * .59, .61, 1.54); m.box(1.2, .22, .04, K, 0, .53, 1.95); m.box(1.24, .02, .1, 0x33383c, 0, .65, 1.955); m.box(1.2, .5, .03, 0x23262a, 0, .67, 1.5);
  const mesh = m.mesh(vc()); g.add(mesh);
  const cool = new THREE.Mesh(new THREE.BoxGeometry(.2, .16, .17), std({ color: 0xe8ece6, transparent: true, opacity: .72, roughness: .35 })), liq = new THREE.Mesh(new THREE.BoxGeometry(.18, .08, .15), std({ color: 0xe0527e, roughness: .4 })); cool.position.set(-.44, .70, -1.06); liq.position.set(-.44, .67, -1.06); g.add(liq, cool);
  g.add(flat(decal('oil', '#0d0e0f', '#f4c542', .032, 1), -.17, .7535, -1.24), flat(decal('wash', '#1f6fd0', '#ffffff', .034, 1), .46, .7645, -1.62), flat(decal('temp', '#15171a', '#ffffff', .028, 1), -.44, .8105, -1.06), flat(decal('brake', '#f0b81c', '#111111', .022, 1), -.3, .8553, -.915));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(.2, .07), std({ roughness: .5, map: tex(256, 96, (c, w, h) => { c.fillStyle = '#e9ecee'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8181d'; c.fillRect(0, 0, w, 20); c.fillStyle = '#16181a'; c.font = '800 44px Arial'; c.textAlign = 'center'; c.fillText('12V 60Ah', w / 2, 72); }, { repeat: false }) })); g.add(flat(lab, .42, .7365, -.965));
  const eng = new THREE.Mesh(new THREE.PlaneGeometry(.2, .05), std({ roughness: .5, map: tex(256, 64, (c, w, h) => { c.fillStyle = '#282c2f'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9cfd3'; c.font = '800 46px Arial'; c.textAlign = 'center'; c.fillText('1.4 16V', w / 2, 49); }, { repeat: false }) })); g.add(flat(eng, .07, .7205, -1.36));
  // Avadanlik
  const t = new Mesher(), R = 0xc31c20, C = 0xb9c0c4; const Y = .56;
  const spare = new THREE.Mesh(wheelGeo, detMat); spare.rotation.set(-.32, Math.PI / 2, 0, 'YXZ'); spare.rotation.set(0, Math.PI / 2, 0); const sp = new THREE.Group(); sp.add(spare); sp.position.set(-.27, .86, 1.64); sp.rotation.x = -.22; g.add(sp);
  { const x = .17, z = 1.79; t.box(.26, .02, .07, R, x, Y + .01, z); for (const s of [-1, 1]) { t.box(.15, .018, .03, R, x + s * .06, Y + .045, z, 0, 0, s * -.5); t.box(.15, .018, .03, R, x + s * .06, Y + .1, z, 0, 0, s * .5); } t.cyl(.008, .008, .3, C, x, Y + .073, z, 10, 0, 0, Math.PI / 2); t.box(.08, .018, .06, R, x, Y + .145, z); } // kriko
  t.cyl(.011, .011, .34, C, -.3, Y + .02, 1.82, 12, 0, .12, Math.PI / 2); t.cyl(.011, .011, .1, C, -.135, Y + .06, 1.80, 12); t.cyl(.019, .019, .05, C, -.135, Y + .115, 1.80, 6); // bijon anahtari
  t.box(.25, .17, .12, 0x18824a, .42, Y + .085, 1.77); t.box(.03, .1, .004, 0xffffff, .42, Y + .085, 1.832); t.box(.1, .03, .0042, 0xffffff, .42, Y + .085, 1.832); t.box(.1, .03, .1, 0xffffff, .42, Y + .1705, 1.77); t.box(.03, .0305, .1, 0xffffff, .42, Y + .171, 1.77); // ilk yardim
  for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + i * 2.0944, b = a + 2.0944, r = .2, cx = .22, cy = Y + .22; const x0 = Math.cos(a) * r, y0 = Math.sin(a) * r, x1 = Math.cos(b) * r, y1 = Math.sin(b) * r; t.box(Math.hypot(x1 - x0, y1 - y0) + .03, .05, .012, 0xff2a1a, cx + (x0 + x1) / 2, cy + (y0 + y1) / 2 - .05, 1.60, 0, 0, Math.atan2(y1 - y0, x1 - x0)); } // reflektor
  t.cyl(.045, .045, .26, R, .535, Y + .18, 1.62, 18); t.cyl(.018, .03, .05, K, .535, Y + .33, 1.62, 12); t.box(.07, .015, .03, K, .55, Y + .36, 1.62); // yangin tupu
  g.add(t.mesh(vc({ roughness: .45, metalness: .15 }))); return g;
}

// Kabindeki gosterilen kumandalar (surusta da gorunur)
export function controls() {
  const g = new THREE.Group(), m = new Mesher(), K = 0x101214, S = 0x8f969a, dx = -.36;
  for (const s of [-1, 1]) m.box(.04, .26, 2.3, 0x1c1f21, s * .765, .36, .33); m.box(1.5, .5, .02, 0x141618, 0, .45, -.79);
  for (const [x, w, h, y] of [[-.15, .08, .07, .375], [-.01, .09, .065, .375], [.115, .055, .14, .36]]) { m.box(w, h, .018, 0x2b2f33, dx + x, y, -.495, -.45); for (let i = -1; i < 2; i++) m.box(w * .8, .007, .006, 0xc3cacf, dx + x, y + i * h * .27, -.483 - i * h * .11, -.45); m.box(.014, .22, .014, S, dx + x, y + .1, -.55, .25); }
  m.box(.085, .03, .06, K, -.66, .505, -.345, .25); m.box(.06, .012, .03, 0x2f3438, -.66, .492, -.315, .25);
  m.cyl(.021, .024, .016, K, -.735, .762, .09, 20); m.cyl(.009, .012, .022, 0x3b4146, -.735, .776, .09, 14); for (const z of [.17, .225]) m.box(.032, .014, .04, 0x3b4146, -.735, .762, z, .12);
  m.box(.17, .018, .1, 0x8f8c84, 0, 1.405, .13);
  g.add(m.mesh(vc({ roughness: .75, envMapIntensity: .6 }))); const h = decal('hood', '#101214', '#ffffff', .02); h.position.set(-.66, .506, -.3125); h.rotation.x = -.5; g.add(h); const mi = flat(decal('mirror', '#101214', '#dfe5e8', .012), -.735, .7565, .052, 0); g.add(mi);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.13, .012, .07), std({ color: 0xe9e6da, roughness: .5, emissive: 0xffe2a8, emissiveIntensity: 0 })); lamp.position.set(0, 1.393, .13); g.add(lamp); return { group: g, lamp };
}
export const gearDecal = () => flat(decal('gear', '#131416', '#ffffff', .017, 1), 0, .2302, 0, 0);
