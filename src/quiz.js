// Ek-4 I. Bolum: arac bilgisi sorgulama. Aday istenen parcayi aracin uzerinde gosterir.
// Madde sirasi formdaki gibidir. 17 (otomatik vites) ve 18-20 (elektrikli arac) bu aracta sorulmaz.
import * as THREE from 'three';
import { PANEL as G } from './parts.js';

// Bakis acilari ve gosterilebilen parcalar; konumlar aracin yerel ekseninde (on -Z, sag +X), r: metre
const V = {
  foot: { in: 1, exp: 2.6, at: [-.42, .625, -.03], to: [-.43, .385, -.50], fov: 60, parts: { hoodLever: ['Kaput açma kolu', -.66, .50, -.32, .045], clutch: ['Debriyaj pedalı', -.51, .375, -.49, .055], brake: ['Fren pedalı', -.37, .375, -.49, .055], gas: ['Gaz pedalı', -.245, .36, -.49, .06] } },
  bay: { at: [0, 1.66, -2.45], to: [0, .62, -1.24], fov: 46, parts: { battery: ['Akü', .42, .72, -1.0, .13], oilCap: ['Motor yağı kapağı', -.17, .75, -1.24, .055], dip: ['Yağ ölçüm çubuğu', .14, .757, -1.53, .05], coolant: ['Motor soğutma suyu deposu', -.44, .74, -1.06, .11], washer: ['Cam suyu deposu', .46, .75, -1.62, .06], brakeFluid: ['Fren hidroliği deposu', -.3, .82, -1.065, .055], airbox: ['Hava filtresi', -.42, .70, -1.56, .13], fuse: ['Sigorta kutusu', .44, .71, -1.33, .085] } },
  rear: { at: [-.9, 1.35, 4.3], to: [0, .72, 1.9], fov: 42, parts: { trunkHandle: ['Bagaj kapağı kolu', 0, .725, 2.02, .12], tailL: ['Sol stop lambası', -.70, .76, 1.9, .12], tailR: ['Sağ stop lambası', .70, .76, 1.9, .12], plate: ['Plaka', 0, .455, 2.05, .09] } },
  trunk: { at: [0, 1.98, 2.72], to: [0, .58, 1.74], fov: 44, parts: { spare: ['Stepne', -.27, .87, 1.66, .26], jack: ['Kriko', .17, .63, 1.79, .1], wrench: ['Bijon anahtarı', -.27, .59, 1.82, .13], triangle: ['Reflektör', .22, .76, 1.63, .17], aid: ['İlk yardım çantası', .42, .65, 1.78, .1], ext: ['Yangın söndürücü', .535, .78, 1.62, .09] } },
  left: { at: [-3.5, 1.25, .1], to: [0, .6, 0], fov: 62, parts: { tLF: ['Sol ön lastik', -.87, .31, -1.27, .32], tLR: ['Sol arka lastik', -.87, .31, 1.28, .32], mirL: ['Sol dış ayna', -.985, 1.0, -.31, .13], doorL: ['Kapı kolu', -.87, .8, .3, .1] } },
  right: { at: [3.3, 1.3, .1], to: [0, .6, 0], fov: 66, parts: { tRF: ['Sağ ön lastik', .87, .31, -1.27, .32], tRR: ['Sağ arka lastik', .87, .31, 1.28, .32], mirR: ['Sağ dış ayna', .985, 1.0, -.31, .13], doorR: ['Kapı kolu', .87, .8, .3, .1] } },
  cluster: { in: 1, at: [-.36, 1.055, -.19], to: [-.36, .980, -.49], fov: 50, parts: {} },
  wheel: { in: 1, at: [-.36, 1.16, .22], to: [-.36, .86, -.2], fov: 52, parts: { stalkL: ['Sinyal ve far kolu', -.585, .815, -.25, .05], stalkR: ['Silecek kolu', -.135, .815, -.25, .05], horn: ['Korna', -.36, .82, -.19, .065], gauges: ['Gösterge paneli', -.36, .99, -.47, .09] } },
  roof: { in: 1, at: [-.34, 1.10, .46], to: [-.04, 1.34, -.06], fov: 62, parts: { dome: ['İç aydınlatma lambası', 0, 1.40, .13, .07], mirIn: ['İç ayna', 0, 1.318, -.25, .12], visorL: ['Güneşlik', -.31, 1.398, .035, .1] } },
  door: { in: 1, at: [-.40, 1.12, .34], to: [-.76, .80, .06], fov: 56, parts: { mirAdj: ['Dış ayna ayar düğmesi', -.712, .778, .075, .032], window: ['Cam düğmeleri', -.712, .775, .16, .045], doorIn: ['Kapı kolu', -.745, .848, -.06, .05] } },
  console: { in: 1, at: [-.26, 1.12, .50], to: [.02, .62, .06], fov: 56, parts: { handbrake: ['El freni', .065, .66, .27, .08], gearL: ['Vites kolu', 0, .74, -.04, .06], nav: ['Ekran', 0, .745, -.305, .09] } },
  gear: { in: 1, at: [-.12, 1.02, .16], to: [0, .72, -.05], fov: 34, parts: {} },
};
{ // gosterge panelindeki parcalar: tuval pikselinden yerel konuma (car.js'teki panel duzlemi)
  const P = (n, x, y, r) => { const u = (x / 640 - .5) * G.w, v = (.5 - y / 220) * G.h; return [n, G.x + u, G.y + v * Math.cos(G.rx), G.z + v * Math.sin(G.rx), r * G.w / .32]; };
  V.cluster.parts = { rpm: P('Devir göstergesi', 122, 116, .04), speed: P('Hız göstergesi', 518, 116, .04), temp: P('Hararet göstergesi', 242, 118, .017), fuel: P('Yakıt göstergesi', 398, 118, .017), oilLamp: P('Yağ basıncı lambası', 322, 82, .014), hbLamp: P('El freni lambası', 248, 198, .009), batLamp: P('Akü şarj lambası', 336, 198, .009) };
}
const s = (view, want, ask, act) => ({ view, want: [want].flat(), ask, act }), o = (view, ask, opts) => ({ view, ask, opts }); // opts[0] dogru; ekranda karistirilir
// [madde, hata basligi, ipucu, adimlar]
export const INFO = [
  [1, 'Kaputu açamama', 'Kaput açma kolu sürücü tarafında, göğsün alt sol köşesindedir.', [s('foot', 'hoodLever', 'Aracın kaputunu açın.', 'hood')]],
  [2, 'Akünün yerini gösterememe', 'Üzerinde artı ve eksi kutup başları olan kutu aküdür.', [s('bay', 'battery', 'Akünün yerini gösterin.')]],
  [3, 'Motor yağı yerini veya ölçüm çubuğunu gösterememe', 'Yağ kapağında yağdanlık simgesi vardır, ölçüm çubuğunun halkası sarıdır.', [s('bay', 'oilCap', 'Motor yağının konulduğu yeri gösterin.'), s('bay', 'dip', 'Yağ ölçüm çubuğunu gösterin.')]],
  [4, 'Motor soğutma suyu deposunu gösterememe', 'Yarı saydam, içinde renkli sıvı olan, kapağı termometre simgeli depodur.', [s('bay', 'coolant', 'Motor soğutma suyu deposunu gösterin.')]],
  [5, 'Cam suyunun konulduğu yeri gösterememe', 'Kapağında cam ve fıskiye simgesi vardır.', [s('bay', 'washer', 'Cam silecek suyunun konulduğu yeri gösterin.')]],
  [6, 'Bagajı açamama veya avadanlığı gösterememe', 'Stepne, kriko, bijon anahtarı, reflektör ve ilk yardım çantası bagajdadır.', [s('rear', 'trunkHandle', 'Aracın bagajını açın.', 'hatch'), s('trunk', 'spare', 'Stepneyi gösterin.'), s('trunk', 'jack', 'Krikoyu gösterin.'), s('trunk', 'wrench', 'Bijon anahtarını gösterin.'), s('trunk', 'triangle', 'Reflektörü gösterin.'), s('trunk', 'aid', 'İlk yardım çantasını gösterin.')]],
  [7, 'Lastiklerin havasını kontrol etmeme', 'Dört lastiğe de gözle bakılır veya ayakla kontrol edilir.', [s('left', ['tLF', 'tLR'], 'Lastiklerin havasını kontrol edin. Önce sol taraf.'), s('right', ['tRF', 'tRR'], 'Şimdi sağ taraftaki lastikleri kontrol edin.')]],
  [8, 'Yağ ve hararet göstergelerini bilmeme', 'Motor çalışırken yağ lambasının yanması ve hararetin kırmızıya çıkması tehlikedir: güvenli yerde durulur, motor kapatılır.', [s('cluster', 'oilLamp', 'Yağ göstergesini gösterin.'), s('cluster', 'temp', 'Hararet göstergesini gösterin.'), o('cluster', 'Yağ göstergesi hangi durumda tehlike bildirir?', ['Motor çalışırken lamba yanık kalırsa', 'Kontak açılınca lamba kısa süre yanarsa', 'Motor çalışınca lamba sönerse']), o('cluster', 'Hararet göstergesi hangi durumda tehlike bildirir?', ['İbre H tarafına, kırmızı bölgeye çıkarsa', 'İbre ortada durursa', 'İbre soğuk motorda C tarafında kalırsa'])]],
  [9, 'Yakıt göstergesini gösterememe', 'E boş, F dolu depoyu gösterir; yanında pompa simgesi vardır.', [s('cluster', 'fuel', 'Yakıt göstergesini gösterin.')]],
  [10, 'Hız ve devir göstergelerini gösterememe', 'Hız km/sa, devir d/dk x1000 yazan göstergedir.', [s('cluster', 'speed', 'Hız göstergesini gösterin.'), s('cluster', 'rpm', 'Devir göstergesini gösterin.')]],
  [11, 'Far, korna, silecek veya sinyal kumandasını gösterememe', 'Sinyal ve farlar soldaki kolda, silecek sağdaki kolda, korna direksiyonun ortasındadır.', [s('wheel', 'stalkL', 'Sinyal kolunu gösterin.'), s('wheel', 'stalkR', 'Cam silecek kolunu gösterin.'), s('wheel', 'horn', 'Kornayı gösterin.'), s('wheel', 'stalkL', 'Uzun ve kısa far kumandasını gösterin.')]],
  [12, 'Araç içi aydınlatmayı açıp kapatamama', 'Lamba tavanda, iç aynanın arkasındadır; üzerine basılır.', [s('roof', 'dome', 'Araç içi aydınlatma lambasını açın.', 'domeOn'), s('roof', 'dome', 'Şimdi kapatın.', 'domeOff')]],
  [13, 'Dış ve iç aynaların ayar yerlerini gösterememe', 'İç ayna elle, dış aynalar sürücü kapısındaki düğmeyle ayarlanır.', [s('roof', 'mirIn', 'İç aynanın ayar yerini gösterin.'), s('door', 'mirAdj', 'Dış aynaların ayar yerini gösterin.')]],
  [14, 'El frenini veya ayak frenini gösterememe', 'El freni iki koltuğun arasında, fren pedalı ortadadır.', [s('console', 'handbrake', 'El frenini gösterin.'), s('foot', 'brake', 'Ayak fren pedalını gösterin.')]],
  [15, 'Gaz veya debriyaj pedalını gösterememe', 'Sağdaki gaz, ortadaki fren, soldaki debriyajdır.', [s('foot', 'gas', 'Gaz pedalını gösterin.'), s('foot', 'clutch', 'Debriyaj pedalını gösterin.')]],
  [16, 'Aracın kaç vitesli olduğunu bilmeme', 'Vites topuzundaki şemada yazar: 5 ileri, 1 geri.', [o('gear', 'Bu araç kaç vitesli?', ['5 ileri, 1 geri', '4 ileri, 1 geri', '6 ileri, 1 geri'])]],
];

const A = new THREE.Vector3(), B = new THREE.Vector3(), smooth = t => t * t * (3 - 2 * t);
export class Quiz {
  // cb: fail(madde), ask(metin), done(), sound(ad), fade()
  constructor(view, cb) { Object.assign(this, { view, cb, i: 0, k: 0, t: 0, wait: 0, wrong: 0, pins: [], got: new Set(), over: false }); this.at = new THREE.Vector3(); this.to = new THREE.Vector3(); this.enter(); }
  get item() { return INFO[this.i]; }
  get step() { return this.item[3][this.k]; }
  enter() {
    const st = this.step; this.got.clear(); this.pins = []; if (st.opts) { this.opts = st.opts.map((t, i) => ({ t, ok: !i })); for (let i = this.opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.opts[i], this.opts[j]] = [this.opts[j], this.opts[i]]; } } else this.opts = null;
    this.look(st.view); this.cb.ask(st.ask); this.dirty = true;
  }
  look(name) {
    if (name === this.name) return; const n = V[name], p = V[this.name]; this.name = name; if (p && n.in && p.in) { this.from = [this.at.clone(), this.to.clone(), this.fov]; this.blend = 0; } else { this.from = null; this.blend = 1; this.at.set(...n.at); this.to.set(...n.to); this.fov = n.fov; this.cb.fade(); }
  }
  get exposure() { return V[this.name].exp || 1; }
  get inside() { return !!V[this.name].in; }
  camera(cam, dt) {
    const n = V[this.name], portrait = Math.max(1, 1.45 / cam.aspect); if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / .7); const q = smooth(this.blend); this.at.copy(this.from[0]).lerp(A.set(...n.at), q); this.to.copy(this.from[1]).lerp(A.set(...n.to), q); this.fov = this.from[2] + (n.fov - this.from[2]) * q; }
    const R = this.view.body; R.updateWorldMatrix(true, false); cam.near = this.inside ? .03 : .08; cam.fov = 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * portrait) * 180 / Math.PI; cam.position.copy(R.localToWorld(A.copy(this.at))); cam.lookAt(R.localToWorld(B.copy(this.to))); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.cam = cam;
  }
  // Parcanin ekrandaki yeri ve yaricapi (piksel)
  spot(id, W, H) {
    const p = V[this.name].parts[id]; if (!p || !this.cam) return null; const R = this.view.body, c = R.localToWorld(A.set(p[1], p[2], p[3])), d = c.distanceTo(this.cam.position), q = c.clone().project(this.cam); if (q.z > 1) return null;
    return { id, name: p[0], x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, r: Math.max(20, p[4] / d / Math.tan(this.cam.fov * Math.PI / 360) * H / 2) };
  }
  pick(x, y, W, H) { let best = null, bd = 1; for (const id in V[this.name].parts) { const s = this.spot(id, W, H); if (!s) continue; const d = Math.hypot(s.x - x, s.y - y) / s.r; if (d < bd) { bd = d; best = s; } } return best; }
  get ready() { return !this.over && !this.wait && this.blend === 1; }
  click(x, y, W, H) { if (!this.ready || this.opts) return; const h = this.pick(x, y, W, H); if (h) this.answer(h.id); }
  answer(id) { // parca kimligi, sik sirasi ya da null (bilmiyorum)
    if (!this.ready) return; const st = this.step;
    if (this.opts) { const c = this.opts[id]; if (c) c.hit = true; this.opts.show = true; return c?.ok ? this.right() : this.miss(); }
    if (st.want.includes(id)) { if (this.got.has(id)) return; this.got.add(id); this.pins.push([id, 1]); this.dirty = true; if (this.got.size === st.want.length) this.right(); else this.cb.sound('ok'); }
    else { if (id) this.pins.push([id, 0]); for (const w of st.want) if (!this.got.has(w)) this.pins.push([w, 1]); this.miss(); }
  }
  act(a) { const v = this.view; if (a === 'hood') v.open.hood = 1; if (a === 'hatch') v.open.hatch = 1; if (a === 'domeOn') v.dome = true; if (a === 'domeOff') v.dome = false; if (a) this.cb.sound(a); }
  right() { this.cb.sound('ok'); this.act(this.step.act); this.wait = this.step.act ? 1.1 : .8; this.last = this.k === this.item[3].length - 1; this.dirty = true; }
  miss() { this.wrong++; for (const q of this.item[3]) if (/^h/.test(q.act || '')) this.act(q.act); this.view.dome = false; this.wait = 2.8; this.last = true; this.dirty = true; this.cb.fail(this.item[0]); }
  update(dt) {
    this.t += dt; if (this.over || !this.wait) return; this.wait = Math.max(0, this.wait - dt); if (this.wait) return;
    if (!this.last) this.k++; else { const was = this.item[0]; this.k = 0; if (++this.i >= INFO.length) { this.i--; this.close(); this.cb.done(); return; } if (was === 5) this.view.open.hood = 0; if (was === 6) this.view.open.hatch = 0; } this.enter();
  }
  close() { this.over = true; this.view.open.hood = this.view.open.hatch = 0; this.view.dome = false; }
}
