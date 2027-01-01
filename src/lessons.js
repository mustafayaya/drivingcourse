// Dersler ve ders akisi. Ceza yok: kural kacarsa "ogretmen freni" arabayi durdurur ve nedenini soyler.
import { DIR, LANE, Z, X, PED_X, STOP, HALFC, nodeAt, makeRoute, lightState, signFor, isEW, rightOf } from './map.js';
import { SPEC } from './vehicle.js';
const { E, W, N, S } = DIR, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), at = (i, j, a, b, o) => ({ n: nodeAt(i, j), a, b, ...o });
const FRONT = 2.03, LANE_R = 1.1, LANE_L = -1.3, PARK_OFF = 2.95;

export const LESSONS = [
  { id: 'tani', name: 'Arabayı tanı', icon: 'wheel', learn: 'Direksiyon arabayı döndürür. Fren arabayı durdurur.' },
  { id: 'dur', name: 'Git ve dur', icon: 'pedal', cap: 5.5, learn: 'Arabaya binince ilk iş kemer takarız.', legs: [
    { from: { x: 24, z: LANE }, to: { x: 128, z: LANE }, zones: [34, 78], go: 'Gaza bas, yavaşça git.' }] },
  { id: 'serit', name: 'Şeridinde git', icon: 'lane', cap: 5.5, learn: 'Kendi şeridimizin içinden gideriz.', legs: [
    { from: { x: X[0] + LANE, z: -150 }, to: { x: X[0] + LANE, z: -290 }, stars: [0, .85, .85, -.85, -.85, .85, 0, -.85, 0], go: 'Yıldızları topla. Oklarla sağa sola git.' }] },
  { id: 'isik', name: 'Trafik ışığı', icon: 'light', cap: 6.5, learn: 'Kırmızıda dururuz. Sarıda yavaşlarız. Yeşilde yola bakar, geçeriz.', legs: [
    { from: { x: 72, z: LANE }, via: [at(1, 0, E, E, { red: true })], to: { x: 186, z: LANE }, go: 'İleride trafik ışığı var. Gaza bas.' },
    { from: { x: X[2] + LANE, z: -52 }, via: [at(2, 1, N, N)], to: { x: X[2] + LANE, z: -164 }, go: 'Bir ışık daha var. Rengine bak.' }] },
  { id: 'yaya', name: 'Yaya geçidi', icon: 'zebra', cap: 6.5, learn: 'Önce yayalar geçer. Sen yürürken önce sola, sonra sağa, yine sola bak.', legs: [
    { from: { x: 174, z: LANE }, to: { x: 262, z: LANE }, go: 'İleride yaya geçidi var. Gaza bas.' },
    { from: { x: 280, z: -LANE }, to: { x: 186, z: -LANE }, go: 'Bir daha! Yayalara dikkat et.' }] },
  { id: 'donus', name: 'Sinyal ver, dön', icon: 'turn', cap: 6.5, learn: 'Dönmeden önce sinyal veririz. DUR levhasında durur, iki yana bakarız.', legs: [
    { from: { x: X[2] - LANE, z: -66 }, via: [at(2, 0, S, W)], to: { x: 244, z: -LANE }, go: 'Köşeden sağa döneceğiz. Gaza bas.' },
    { from: { x: 240, z: LANE }, via: [at(2, 0, E, N)], to: { x: X[2] + LANE, z: -52 }, go: 'Şimdi sola döneceğiz. Gaza bas.' }] },
  { id: 'park', name: 'Park et', icon: 'park', cap: 5.5, learn: 'Kenara yavaşça yanaşırız. Araba durunca motoru kapatırız.', legs: [
    { from: { x: 284, z: Z[2] - LANE }, to: { x: 176, z: Z[2] - LANE }, park: 76, go: 'Arabayı kenara park edeceğiz. Gaza bas.' }] },
  { id: 'tur', name: 'Şehir turu', icon: 'city', cap: 7.5, tour: true, learn: 'Gerçek arabayı büyükler kullanır. Sen arkada, çocuk koltuğunda, kemerli otur.', legs: [
    { from: { x: 24, z: LANE }, via: [at(1, 0, E, E, { red: true }), at(2, 0, E, N), at(2, 1, N, N), at(2, 2, N, W)], to: { x: 176, z: Z[2] - LANE }, park: 76, go: 'Öğrendiklerini göster. Şehri gezelim!' }] },
];

// Ogretmen freni aciklamalari: ders sonunda da hatirlatilir
const WHY = {
  zone: ['Fren geç kaldı', 'Durmak için frene biraz erken bas.'], light: ['Kırmızıda dururuz', 'Işık kırmızıyken frene bas ve bekle.'], sign: ['DUR levhasında dururuz', 'Durmadan kavşağa girmeyiz.'],
  ped: ['Önce yaya geçer', 'Geçitte yaya varsa frene bas.'], signal: ['Önce sinyal veririz', 'Sinyal, nereye döneceğini herkese söyler.'], gap: ['Öndeki araca yaklaşma', 'Öndeki araba yavaşlarsa sen de yavaşla.'], park: ['Park yeri geride kaldı', 'Mavi alana gelince frene bas.'],
};

export class Lesson {
  // cb: say(metin, ikon), praise(metin), help([baslik, metin]), star(), fade(), started(), done(sonuc), tick()
  constructor(def, { car, traffic, peds, guide, cb }) { Object.assign(this, { def, car, traffic, peds, guide, cb }); this.t = 0; this.helps = []; this.got = 0; this.total = 0; this.leg = -1; this.cues = new Set(); this.gaze = 0; this.when = {}; this.next(); }
  say(key, text, icon) { // ayni cumle 7 sn icinde geri gelmez
    if (this.said === key || this.t - (this.when[key] ?? -99) < 7) return; this.said = key; this.when[key] = this.t; this.saidAt = this.t; this.text = text; this.cb.say(text, icon || this.def.icon); }

  next() {
    if (this.leg >= 0) { this.release(); this.cb.fade(); } const L = this.L = this.def.legs[++this.leg], c = this.car, { path, turns } = makeRoute(L.from, L.via || [], L.to); Object.assign(this, { path, s: 0, off: 0, offT: 0, park: null, mode: null, active: null, ended: false });
    const p = path.at(0, {}); c.reset({ x: L.from.x, z: L.from.z, dir: { x: p.dx, z: p.dz } }, this.leg > 0); this.peds.reset(); this.traffic.clear(L.from.x, L.from.z); this.guide.clear();
    // Yol uzerindeki gorevler; line: on tamponun gecmeyecegi cizgi (yol uzunlugu)
    const I = this.items = [], pos = (s, o) => { const q = path.at(s, {}); return [q.x - q.dz * o, q.z + q.dx * o, { x: q.dx, z: q.dz }]; };
    for (const s of L.zones || []) { const [x, z, d] = pos(s, 0); I.push({ k: 'zone', s, line: s + 4.6, pad: this.guide.addPad('zone', x, z, d, 9.2, 2.9) }); }
    for (const m of turns) { const line = m.s0 + 12 - STOP, side = m.a === m.b ? null : rightOf(m.a).x === m.b.x && rightOf(m.a).z === m.b.z ? 'right' : 'left'; if (m.n.control === 'light') { I.push({ k: 'light', line, m, q: 14.9 }); this.clock(I.at(-1)); } if (side) I.push({ k: 'turn', line, m, side, sign: signFor(m.n, m.a) }); }
    for (const x of [PED_X]) { for (let i = 1; i < path.p.length; i++) { const a = path.p[i - 1], b = path.p[i]; if (Math.abs(a.z) < 3 && Math.abs(b.z) < 3 && (a.x - x) * (b.x - x) < 0) I.push({ k: 'ped', x, side: b.x > a.x ? 0 : 1, line: path.s[i - 1] + Math.abs(x - a.x) - 4.3 }); } }
    (L.stars || []).forEach((o, i) => { const s = 15 + i * 14, [x, z] = pos(s, o); I.push({ k: 'star', s, o, line: s, m: this.guide.addStar(x, z) }); this.total++; });
    if (L.park) { const s = path.len - 108 + L.park, [x, z, d] = pos(s, PARK_OFF); this.park = { k: 'park', s, line: s + 4.9, pad: this.guide.addPad('park', x, z, d, 9.8, 2.35) }; I.push(this.park); }
    I.sort((a, b) => a.line - b.line); if (this.leg === 0) { this.mode = 'belt'; this.said = null; this.say('belt', 'Önce kemerini tak.', 'belt'); } else this.drive();
  }
  drive() { this.mode = 'drive'; this.say('go' + this.leg, this.L.go, 'go'); }
  // Isik evresini oyuncunun yonune gore kurar (q: 0-15 yesil, 15-18 sari, 18-37.5 kirmizi, sonra kirmizi + sari)
  clock(I) { I.m.n.clock = I.q + (isEW(I.m.a) ? 0 : HALFC); }
  release() { for (const I of this.items) if (I.k === 'light' && I.m.n.clock !== null) { I.m.n.offset = (I.m.n.clock - this.lt) % (2 * HALFC) + 2 * HALFC; I.m.n.clock = null; } }
  end() { this.release(); this.guide.clear(); this.car.help = 0; }

  press(k) {
    const c = this.car;
    if (this.mode === 'belt' && (k === 'KeyK' || k === 'Enter')) { c.belt = true; c.start(); this.cb.started(); this.drive(); }
    else if (this.mode === 'off' && (k === 'KeyM' || k === 'Enter')) { c.stop(); this.cb.praise('Harika park ettin!'); this.finish(); }
    else if (this.mode === 'drive' && (k === 'KeyQ' || k === 'KeyE')) { const s = k === 'KeyQ' ? 'left' : 'right'; c.signal = c.signal === s ? null : s; this.cb.tick(); }
  }
  helped(key) { if (this.helps.includes(key) && this.lastHelp === this.active) return; this.lastHelp = this.active; this.active.h = true; this.helps.push(key); this.cb.help(WHY[key]); }
  finish() { if (this.mode === 'done') return; this.mode = 'done'; this.ended = true; const miss = this.total - this.got, n = this.helps.length + (this.total ? Math.floor(miss / 3) : 0), k = this.def.tour ? 2 : 1; this.cb.done({ stars: n < k ? 3 : n <= 2 * k ? 2 : 1, tips: [...new Set(this.helps)].map(h => WHY[h]), got: this.got, total: this.total }); }

  update(dt, lt, ctl) {
    const c = this.car, v = c.v; this.t += dt; this.lt = lt; this.cues.clear(); this.gaze = 0; if (this.mode === 'belt') { this.cues.add('belt'); c.help = 9; return; } if (this.mode === 'off') { this.cues.add('off'); c.help = 9; return; } if (this.mode !== 'drive') { c.help = 5; return; }
    this.s = this.path.project(c.x, c.z, this.s - 3, this.s + 8).s; const s = this.s, front = s + FRONT; let cap = this.def.cap, hold = null, R = LANE_R, latched = false; const stop = (d, key, I) => { if (!hold || d < hold.d) hold = { d, key, I }; }, mark = new Set();

    for (const I of this.items) {
      if (I.ok) continue; const d = I.line - front; if (d > 48) break;
      if (I.k === 'star') { if (Math.abs(s - I.s) < 1.3 && Math.abs(this.off - I.o) < .8) { I.ok = true; this.got++; this.guide.pop(I.m); this.cb.star(); } else if (s > I.s + 1.5) I.ok = true; if (!I.ok && d < 11 && !this.starCue) { const e = I.o - this.offT; if (Math.abs(e) > .3) mark.add(e > 0 ? 'right' : 'left'); this.starCue = true; } continue; }
      if (I.k === 'zone') {
        if (d < 34) this.say('z' + I.s, 'Mavi alanda dur. Frene bas.', 'stop'); stop(d, 'zone', I);
        if (v < .08 && Math.abs(s - I.s) < 2.7) { I.ok = true; I.pad.userData.ok(); this.cb.praise(I.h ? 'Durduk!' : 'Çok güzel durdun!'); const more = this.items.some(q => !q.ok); if (more) this.say('z2' + I.s, 'Şimdi yine gaza bas.', 'go'); else this.ending = 1.6; }
        else if (v < .08 && s < I.s && d < 20) this.say('zn' + I.s, 'Biraz daha ilerle.', 'go');
      } else if (I.k === 'light') {
        if (d < -1) { I.ok = true; continue; } const st = lightState(I.m.n, I.m.a, lt); if (I.m.red && !I.was && d < 42) I.run = true;
        if (I.run && !(I.q >= 34 && I.q < 34.1 && !I.wait)) { I.q += dt; if (I.q > 19.6 && I.q < 34) I.q = 34; if (I.q >= 2 * HALFC) { I.q = 1; I.run = false; I.was = true; } } this.clock(I);
        if (st !== 'green') { if (v < .08 && d < 12) I.wait = true; stop(I.wait ? 0 : d - .3, 'light', I); if (st === 'yellow') this.say('ly' + I.line, 'Sarı yandı. Yavaşla!', 'yellow'); else if (!I.wait && !I.near && v > .3) this.say('lr' + I.line, 'Kırmızı yandı. Frene bas, dur!', 'red'); else if (I.wait) this.say('lw' + I.line, I.h ? 'Yeşili bekle.' : 'Aferin. Yeşili bekle.', 'red'); else if (I.near = true) this.say('lc' + I.line, 'Çizgiye kadar yaklaş.', 'go'); }
        else if (I.was) this.say('lg' + I.line, 'Yeşil yandı. Yol boş, geç!', 'green'); else if (!I.m.red && d < 34) this.say('lg' + I.line, 'Işık yeşil. Yola bak, geç!', 'green');
      } else if (I.k === 'ped') {
        if (d < -3) { I.ok = true; continue; } const p = this.peds.cross[I.side], busy = this.peds.cross.some(q => q.state === 'go'); p.seen ||= busy;
        if (busy && d > -1) { I.saw = true; if (v < .08 && d < 18) I.wait = true; stop(I.wait ? 0 : d - .3, 'ped', I); if (!I.wait) this.say('p' + I.line, 'Yaya geçiyor. Frene bas, dur!', 'zebra'); else this.say('pw' + I.line, I.h ? 'Yaya geçsin, bekle.' : 'Aferin. Yaya geçsin, bekle.', 'zebra'); } else if (I.saw) this.say('pg' + I.line, 'Yol boş. Gaza bas.', 'go'); else if (d < 36) this.say('pa' + I.line, 'Yaya geçidine geldik. Yavaşla.', 'zebra');
      } else if (I.k === 'turn') {
        const R_ = I.side === 'right', yon = R_ ? 'Sağa' : 'Sola', yan = R_ ? 'Sağ' : 'Sol'; if (s > I.m.s1) { I.ok = true; if (c.signal) { c.signal = null; this.cb.tick(); } this.cb.praise('Çok güzel döndün!'); this.say('after' + I.line, 'Gaza bas, devam et.', 'go'); continue; }
        if (I.go) { latched = true; cap = Math.min(cap, 4); mark.add(I.side); continue; } if (d > 36) continue; cap = Math.min(cap, Math.sqrt(16 + 2.4 * Math.max(0, d - 2)));
        const sig = c.signal === I.side; if (!sig) { this.say('ts' + I.line + c.signal, c.signal ? `O taraf değil. ${yan} sinyali yak.` : `${yon} döneceğiz. ${yan} sinyali yak.`, I.side + 'Sig'); mark.add(R_ ? 'sigR' : 'sigL'); stop(d, 'signal', I); continue; }
        if (I.sign === 'stop' && !I.stopped) { this.say('td' + I.line, 'DUR levhası var. Frene bas, dur!', 'stop'); stop(d, 'sign', I); if (v < .08 && d < 7) { I.stopped = true; I.look = 0; } continue; }
        if (I.sign) { // iki yana bak, yol bosalana kadar bekle
          if (I.look === undefined) I.look = d < 9 ? 0 : undefined; if (I.look !== undefined && I.look < 3.6 && v < 2) { I.look += dt; const q = I.look; this.gaze = q < 1.2 ? .95 : q < 2.4 ? -.95 : .8; this.say('tl' + I.line, 'Sola bak, sağa bak, yine sola bak.', 'look'); stop(Math.min(d, .2), 'look', I); continue; }
          if (!this.free(I.m)) { stop(d, 'wait', I); if (d < 14) this.say('tw' + I.line, I.sign === 'yield' ? 'Yol ver! Araba geçsin.' : 'Araba geliyor. Bekle.', 'stop'); continue; }
          if (I.sign === 'yield' && d > 13) { this.say('ty' + I.line, 'Yol ver levhası. Yavaşla, yola bak.', 'look'); continue; }
        }
        if (d < 15) { this.say('ta' + I.line, `Şimdi ${yan.toLocaleLowerCase('tr')} oka bas.`, I.side); mark.add(I.side); stop(d, 'arrow', I); if (ctl.dir === (R_ ? 1 : -1) && (v < 4.6 || d < 6)) { I.go = true; if (v < 1) this.say('tgo' + I.line, 'Gaza bas, yavaşça dön.', 'go'); } }
      } else if (I.k === 'park') {
        if (d < 46 && c.signal !== 'right') { this.say('ps' + c.signal, 'Kenara yanaşacağız. Sağ sinyali yak.', 'rightSig'); mark.add('sigR'); } else if (d < 46) { if (d < 31) { R = PARK_OFF; cap = Math.min(cap, 3.6); if (this.offT < 2.6) { this.say('pr', 'Sağ oka bas, kenara yanaş.', 'right'); mark.add('right'); } else if (d > 1) this.say('pb', 'Mavi P alanında dur.', 'park'); } else this.say('pn', 'Park yeri ileride. Yavaş git.', 'park'); }
        if (d < 30 && c.signal !== 'right') cap = Math.min(cap, 2.5); stop(d, 'park', I);
        if (v < .08 && Math.abs(s - I.s) < 3.2) { if (this.off > 2.35) { I.ok = true; I.pad.userData.ok(); this.mode = 'off'; this.say('off', 'Durduk. Şimdi motoru kapat.', 'key'); return; } if (d < 1.5) this.back(I.s - 34); }
      }
    }
    this.starCue = false; if (!this.items.some(I => I.go && !I.ok)) this.gap(stop);

    // Yana kayma: ok basiliyken serit icinde yer degistirir, birakinca yola paralel gider
    const near = this.items.some(I => !I.ok && I.k === 'turn' && I.line - front < 15); if (latched || near) this.offT -= clamp(this.offT, -1.2 * dt, 1.2 * dt); else if (ctl.dir) this.offT = clamp(this.offT + ctl.dir * Math.min(1.7, v * .36) * dt, LANE_L, Math.max(R, this.offT)); else if (this.offT < -.88) this.offT += .7 * dt; if (this.offT < -1.1) { this.say('line' + Math.floor(s / 20), 'Ortadaki çizgiyi geçme. Sağ oka bas.', 'lane'); }
    this.steer(dt); const P = this.path.at(s, {}); this.off = (c.x - P.x) * -P.dz + (c.z - P.z) * P.dx;

    // Ogretmen freni: cocuk kendi durabilecekken karismaz
    c.cap = cap; c.help = 0; this.active = hold?.I || null; this.wait = false;
    if (hold) { const d = hold.d - .25, need = v * v / (2 * Math.max(d, .04)); if (d < .35 && v < 1.2) { c.help = 6; this.wait = true; } else if (need > (c.brake > .5 ? 6 : 4.3)) { c.help = clamp(need * 1.1, 4, 9.5); if (v > 2.2 && WHY[hold.key]) this.helped(hold.key); } if (hold.key === 'look') c.help = Math.max(c.help, 5); }

    // Hangi dugme parlasin
    const d = hold?.d ?? 99; if (!['wait', 'arrow', 'signal', 'gap'].includes(hold?.key) && v > .3 && d < v * v / 6 + 5 || hold?.key === 'wait' && v > .3 && d < v * v / 6 + 4) this.cues.add('brake'); else if (!this.wait && v < cap - 1.2 && !(hold && d < 1.4 && hold.key !== 'zone' && hold.key !== 'park')) this.cues.add('gas'); for (const k of mark) this.cues.add(k);
    if (this.ending) { c.help = 4; this.cues.clear(); if ((this.ending -= dt) <= 0) { this.ending = 0; this.close(); } } else if (!this.L.park && s > this.path.len - 7) { this.ending = .9; }
    if (this.t - this.saidAt > 11 && v < .3 && !this.wait) { this.saidAt = this.t; this.cb.repeat(); }
  }
  close() { if (this.leg < this.def.legs.length - 1) this.next(); else this.finish(); }
  back(s) { const p = this.path.at(Math.max(0, s), {}), c = this.car; this.cb.fade(); c.reset({ x: p.x, z: p.z, dir: { x: p.dx, z: p.dz } }, true); this.s = Math.max(0, s); this.off = this.offT = 0; this.said = null; this.cb.help(['Bir daha deneyelim', 'Mavi alana gelmeden sağ oka bas.']); this.helps.push('park'); this.helps = this.helps.slice(0, 2); }

  steer(dt) { // yol cizgisini kayma payiyla izler
    const c = this.car, la = 3.4 + c.v * .55, p = this.path.at(Math.min(this.path.len, this.s - SPEC.rear + la), {}), x = p.x - p.dz * this.offT, z = p.z + p.dx * this.offT, b = c.local(0, SPEC.rear), dx = x - b.x, dz = z - b.z, f = c.fwd, r = c.right, fx = dx * f.x + dz * f.z, rr = dx * r.x + dz * r.z;
    const want = clamp(Math.atan(2 * SPEC.wheelbase * rr / (fx * fx + rr * rr)) / SPEC.maxSteer, -1, 1), k = Math.min(1, c.v) * 2.4 * dt; c.steer += clamp(want - c.steer, -k, k);
  }
  gap(stop) { // ondeki arac
    const p = {}; for (let a = 3.2; a < 26; a += 1.2) { this.path.at(this.s + a, p); const x = p.x - p.dz * this.offT, z = p.z + p.dx * this.offT; for (const o of this.traffic.cars) if (Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5) for (const k of [-1.5, 0, 1.5]) if (Math.hypot(o.x - Math.sin(o.h) * k - x, o.z - Math.cos(o.h) * k - z) < 1.7) { stop(a - FRONT - 2 + o.v * o.v / 9, 'gap', this); if (this.car.v > 2 && a < 12) this.say('gap' + Math.floor(this.s / 40), 'Önünde araba var. Yavaşla.', 'stop'); return; } }
  }
  // Yan yoldan gelen yoksa gecilebilir
  free(m) { const n = m.n; return !this.traffic.cars.some(o => { const dx = o.x - n.x, dz = o.z - n.z, q = Math.hypot(dx, dz), fx = -Math.sin(o.h), fz = -Math.cos(o.h), al = Math.abs(fx * m.a.x + fz * m.a.z); if (q < 10) return al < .9 || o.v > .5; return q < 40 && dx * fx + dz * fz < 0 && al < .5 && o.v > .6; }); }
  // Mavi yol seridi: park ederken kenara kayar, duracagi yerde biter
  get lineEnd() { const P = this.park; return P ? P.s : this.path.len; }
  lineOff(q) { const P = this.park; if (!P || q < P.s - 24) return 0; const t = clamp((q - P.s + 24) / 17, 0, 1); return PARK_OFF * t * t * (3 - 2 * t); }
}
