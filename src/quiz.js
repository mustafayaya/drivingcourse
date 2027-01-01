// "Arabayi tani" dersi: cocuk sorulan parcaya arabanin uzerinde dokunur, parca ne ise yaradigini soyler.
import * as THREE from 'three';

// Bakis acilari ve dokunulabilen parcalar; konumlar aracin yerel ekseninde (on -Z, sag +X), r: metre
const V = {
  wheel: { in: 1, at: [-.36, 1.16, .22], to: [-.36, .86, -.2], fov: 52, parts: { steer: ['Direksiyon', -.36, .83, -.2, .2], nav: ['Ekran', 0, .745, -.305, .08], gauges: ['Gösterge', -.36, .99, -.47, .08] } },
  foot: { in: 1, exp: 2.6, at: [-.42, .625, -.03], to: [-.43, .385, -.50], fov: 60, parts: { brake: ['Fren', -.37, .375, -.49, .06], gas: ['Gaz', -.245, .36, -.49, .065] } },
  left: { at: [-3.5, 1.25, .1], to: [0, .6, 0], fov: 62, parts: { tLF: ['Tekerlek', -.87, .31, -1.27, .34], tLR: ['Tekerlek', -.87, .31, 1.28, .34], mirL: ['Ayna', -.985, 1.0, -.31, .17], doorL: ['Kapı kolu', -.87, .8, .3, .11] } },
  front: { at: [-1.7, 1.15, -4.3], to: [0, .68, -1.7], fov: 42, parts: { lampL: ['Far', -.62, .68, -1.84, .17], lampR: ['Far', .62, .68, -1.84, .17], plate: ['Plaka', 0, .505, -2.04, .13], tLF: ['Tekerlek', -.87, .31, -1.27, .3] } },
  bay: { at: [0, 1.66, -2.45], to: [0, .62, -1.24], fov: 46, parts: { engine: ['Motor', .05, .67, -1.28, .24], battery: ['Akü', .42, .72, -1.0, .13], airbox: ['Hava filtresi', -.42, .70, -1.56, .13], washer: ['Cam suyu', .46, .75, -1.62, .07] } },
};
// [bakis, dogru parcalar, soru, ne ise yarar]
export const ASK = [
  ['wheel', ['steer'], 'Direksiyona dokun.', 'Direksiyon arabayı sağa ve sola döndürür.'],
  ['foot', ['gas'], 'Gaz pedalına dokun. Sağdaki.', 'Gaza basınca araba gider.'],
  ['foot', ['brake'], 'Fren pedalına dokun. Soldaki.', 'Frene basınca araba durur.'],
  ['left', ['tLF', 'tLR'], 'Bir tekerleğe dokun.', 'Araba tekerleklerin üstünde gider.'],
  ['left', ['mirL'], 'Aynaya dokun.', 'Aynaya bakınca arkamızı görürüz.'],
  ['front', ['lampL', 'lampR'], 'Bir fara dokun.', 'Farlar karanlıkta yolu aydınlatır.'],
  ['bay', ['engine'], 'Kaputu açtık. Motora dokun.', 'Motor arabayı çalıştırır.'],
];

const A = new THREE.Vector3(), B = new THREE.Vector3(), smooth = t => t * t * (3 - 2 * t);
export class Quiz {
  // cb: say(metin), good(), bad(metin), done({ stars }), fade()
  constructor(view, cb) { Object.assign(this, { view, cb, i: 0, wait: 0, miss: 0, tries: 0, t: 0, pins: [] }); this.at = new THREE.Vector3(); this.to = new THREE.Vector3(); this.enter(); }
  get ready() { return !this.wait && !this.over; }
  enter() { this.pins = []; this.tries = 0; this.t = 0; const q = ASK[this.i]; this.look(q[0]); this.view.open.hood = q[0] === 'bay' ? 1 : 0; this.text = q[2]; this.cb.say(q[2]); }
  look(name) {
    if (name === this.name) return; const n = V[name], p = V[this.name]; this.name = name; if (p && n.in && p.in) { this.from = [this.at.clone(), this.to.clone(), this.fov]; this.blend = 0; } else { this.from = null; this.blend = 1; this.at.set(...n.at); this.to.set(...n.to); this.fov = n.fov; this.cb.fade(); }
  }
  get icon() { return { wheel: 'wheel', foot: 'pedal' }[this.name] || 'look'; }
  get exposure() { return V[this.name].exp || 1; }
  get inside() { return !!V[this.name].in; }
  camera(cam, dt) {
    const n = V[this.name], portrait = Math.max(1, 1.45 / cam.aspect); if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / .7); const q = smooth(this.blend); this.at.copy(this.from[0]).lerp(A.set(...n.at), q); this.to.copy(this.from[1]).lerp(A.set(...n.to), q); this.fov = this.from[2] + (n.fov - this.from[2]) * q; }
    const R = this.view.body; R.updateWorldMatrix(true, false); cam.near = this.inside ? .03 : .08; cam.fov = 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * portrait) * 180 / Math.PI; cam.position.copy(R.localToWorld(A.copy(this.at))); cam.lookAt(R.localToWorld(B.copy(this.to))); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.cam = cam;
  }
  // Parcanin ekrandaki yeri ve yaricapi (piksel)
  spot(id, W, H) {
    const p = V[this.name].parts[id]; if (!p || !this.cam) return null; const R = this.view.body, c = R.localToWorld(A.set(p[1], p[2], p[3])), d = c.distanceTo(this.cam.position), q = c.clone().project(this.cam); if (q.z > 1) return null;
    return { id, name: p[0], x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, r: Math.max(34, p[4] / d / Math.tan(this.cam.fov * Math.PI / 360) * H / 2) };
  }
  pick(x, y, W, H) { let best = null, bd = 1; for (const id in V[this.name].parts) { const s = this.spot(id, W, H); if (!s) continue; const d = Math.hypot(s.x - x, s.y - y) / s.r; if (d < bd) { bd = d; best = s; } } return best; }
  click(x, y, W, H) {
    if (!this.ready) return; const hit = this.pick(x, y, W, H); if (!hit) return; const q = ASK[this.i];
    if (q[1].includes(hit.id)) { this.pins = [[hit.id, 'ok']]; this.wait = 3.4; this.text = q[3]; this.cb.good(); this.cb.say(q[3], true); }
    else { this.pins = [[hit.id, 'no']]; if (!this.tries++) this.miss++; this.cb.bad(`Bu ${hit.name.toLocaleLowerCase('tr')}. Bir daha bak.`); }
  }
  // Uzun dusununce ya da yanlistan sonra dogru yer parlar
  get hint() { return this.ready && (this.tries || this.t > 7) ? ASK[this.i][1][0] : null; }
  update(dt) { this.t += dt; if (this.wait && (this.wait -= dt) <= 0) { this.wait = 0; if (++this.i < ASK.length) this.enter(); else { this.over = true; this.i--; this.cb.done({ stars: this.miss < 2 ? 3 : this.miss < 4 ? 2 : 1, tips: [] }); } } }
}
