// Serbest surus: 100 puanla baslar, kural cignendikce puan gider. Yolu cocuk secer (sinyal ya da ok), tur bitince puan kalir.
import { LANE, PED_X, STOP, RB, Z, X, DIR, entryDist, makeRoute, lightState, signFor, isEW, rightOf } from './map.js';
import { next } from './traffic.js';
import { SPEC } from './vehicle.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), FRONT = 2.03, LIMIT = 50;
export const TOUR = 1000; // turun uzunlugu (m)
const STARTS = [{ x: 24, z: LANE, n: [1, 0], d: DIR.E }, { x: 24, z: LANE, n: [1, 0], d: DIR.E }, { x: 280, z: -LANE, n: [1, 0], d: DIR.W }, { x: X[2] - LANE, z: Z[1] + 26, n: [2, 0], d: DIR.S }];

// [puan, baslik, kural]
export const LOSS = {
  red: [20, 'Kırmızıda geçtin', 'Kırmızı yanınca dururuz.'], ped: [20, 'Yayaya yol vermedin', 'Geçitte önce yaya geçer.'], crash: [25, 'Araca çarptın', 'Öndeki araçla arana boşluk bırak.'],
  stop: [10, 'DUR levhasında durmadın', 'Önce tam dur, sonra yola bak.'], yield: [10, 'Yol vermedin', 'Yoldan araba geliyorsa bekle.'], line: [10, 'Orta çizgiyi geçtin', 'Kendi şeridinde kal.'],
  gap: [10, 'Öndeki araca çok yaklaştın', 'Erken fren yap, boşluk bırak.'], signal: [5, 'Sinyal vermedin', 'Dönmeden önce sinyal veririz.'], speed: [5, 'Çok hızlı gittin', 'Hız sınırı 50.'],
};
const lanePt = (n, d, dist) => { const r = rightOf(d); return { x: n.x + d.x * dist + r.x * LANE, z: n.z + d.z * dist + r.z * LANE }; };

export class Drive {
  // cb: say(metin, ikon), praise(metin), lose(puan, baslik, metin), fade(), done(sonuc), tick(), repeat()
  constructor({ car, traffic, peds, guide, cb, nodeAt, start = Math.floor(Math.random() * STARTS.length) }) {
    Object.assign(this, { car, traffic, peds, guide, cb, mode: 'drive', score: 100, log: {}, cues: new Set(), gaze: 0, t: 0, s: 0, off: 0, offT: 0, when: {}, saidAt: 0, cool: 0, fast: 0, idle: 0, hold: 0, pending: [], dist: 0 });
    const S = STARTS[start]; car.reset({ x: S.x, z: S.z, dir: S.d }); car.belt = true; car.start(); peds.reset(); traffic.clear(S.x, S.z); guide.clear();
    this.leg({ x: S.x, z: S.z }, nodeAt(...S.n), S.d); this.say('go', 'Kemerin takılı. Gaza bas!', 'go');
  }
  say(key, text, icon) { if (this.said === key || this.t - (this.when[key] ?? -99) < 7) return; this.said = key; this.when[key] = this.t; this.saidAt = this.t; this.text = text; this.cb.say(text, icon); }
  press(k) { const c = this.car; if (this.mode === 'drive' && (k === 'KeyQ' || k === 'KeyE')) { const s = k === 'KeyQ' ? 'left' : 'right'; c.signal = c.signal === s ? null : s; this.cb.tick(); } }
  end() { this.guide.clear(); this.car.help = 0; }
  lose(key) { this.log[key] = (this.log[key] || 0) + 1; this.pending.push(key); this.score = Math.max(0, this.score - LOSS[key][0]); }

  // --- Yol: simdiki sokak + siradaki kavsak ---
  leg(from, n, a) {
    const l = { x: a.z, z: -a.x }, D = Object.values(DIR), same = q => D.find(d => d.x === q.x && d.z === q.z), ways = { left: same(l), straight: a, right: same(rightOf(a)) }; for (const k in ways) if (!next(n, ways[k])) delete ways[k];
    this.from = from; this.J = { n, a, ways, sign: signFor(n, a), light: n.control === 'light', round: n.control === 'round', base: ways.straight ? 'straight' : ways.right ? 'right' : 'left', forced: !ways.straight }; this.arrow = null; this.route(this.J.base);
    const P = (PED_X - from.x) * a.x; this.P = isEW(a) && n.z === 0 && P > 4 && P < this.J.s0 ? { line: P - 4.3, i: a.x > 0 ? 0 : 1 } : null;
  }
  route(way) { const J = this.J, b = J.ways[way], c = next(J.n, b), { path, turns } = makeRoute(this.from, [{ n: J.n, a: J.a, b }], lanePt(c, b, -entryDist(c))); J.way = way; J.b = b; J.c = c; J.s0 = turns[0].s0; J.s1 = turns[0].s1; J.line = J.s0 + entryDist(J.n) - (J.round ? RB.stop : STOP); this.path = path; }

  update(dt, lt, ctl) {
    const c = this.car; this.t += dt; this.cues.clear(); this.gaze = 0; c.help = 0; this.cool -= dt;
    if (this.mode === 'ending') { c.help = 4; if (c.v < .05 && (this.wait -= dt) < 0) this.finish(); return; } if (this.mode !== 'drive') { c.help = 5; return; }
    const v = c.v; this.dist += v * dt; this.s = this.path.project(c.x, c.z, this.s - 3, this.s + 8).s; if (this.s > this.J.s1 + 8) { const J = this.J, s1 = J.s1; this.leg(lanePt(J.n, J.b, entryDist(J.n)), J.c, J.b); this.s -= s1; }
    const J = this.J, s = this.s, front = s + FRONT, d = J.line - front; let cap = 16.2, wait = false;

    // Yaya gecidi
    let zebra = null; const P = this.P; if (P) {
      const q = P.line - front, p = this.peds.cross[P.i], lane = c.z, busy = this.peds.cross.some(o => o.state === 'go' && (o.z - lane) * o.side > -2.3); if (busy && q > -1) P.saw = true;
      if (busy && q > -.5) { zebra = { d: q + .5, ped: true }; if (v < .3 && q < 20) P.stopped = wait = true; if (P.stopped) this.say('pw', 'Yaya geçsin, bekle.', 'zebra'); else this.say('p', 'Yaya geçiyor. Frene bas, dur!', 'zebra'); }
      else if (P.saw && q > -.5) { if (v < 1) this.cues.add('gas'); this.say('pg', 'Yaya geçti. Gaza bas.', 'go'); } else if (q < 58 && q > 0) this.say('pa', 'Yaya geçidi var. Yavaşla.', 'zebra');
      if (q <= -.5) { if (busy && !P.stopped && !P.bad) { P.bad = true; this.cool = 5; this.lose('ped'); } else if (P.saw && !P.bad) this.cb.praise('Yayaya yol verdin!'); this.P = null; }
    }
    // Kavsak: yon secimi, isik ve levhalar
    if (!J.lock) {
      const near = d < 14, vt = J.round ? 5.2 : 4.2, slow = v * v < vt * vt + 7 * Math.max(0, d + 2); this.hold = near && ctl.dir && v < 6.5 ? this.hold + dt : 0; if (this.hold > .35) this.arrow = ctl.dir > 0 ? 'right' : 'left';
      let want = this.arrow && J.ways[this.arrow] ? this.arrow : c.signal && J.ways[c.signal] ? c.signal : J.base; if (want !== J.way && want !== 'straight' && !slow && !J.forced) { want = J.way; this.say('fast', 'Dönmek için çok hızlısın. Düz git.', 'go'); } if (want !== J.way) this.route(want);
      if (J.way !== 'straight' || J.round) cap = Math.min(cap, Math.sqrt(vt * vt + 4.2 * Math.max(0, d)));
      if (!this.P && d > 0) {
        const urgent = d < 15 + v * v / 5; if (!urgent && d < 105 && s > 4) this.ask(J, c); if (J.forced && !c.signal && d < 90) for (const k of ['left', 'right']) if (J.ways[k]) this.cues.add(k === 'left' ? 'sigL' : 'sigR');
        if (J.light && urgent) { const st = lightState(J.n, J.a, lt); if (st === 'green') { if (J.waited && v < 1) this.cues.add('gas'); J.waited ? this.say('lg2', 'Yeşil yandı. Yola bak, geç!', 'green') : this.say('lg', 'Işık yeşil. Yola bak, geç!', 'green'); } else if (v < .3) { wait = true; if (d < 16) { J.waited = true; this.say('lw', 'Yeşili bekle.', 'red'); } } else if (st === 'yellow') this.say('ly', 'Sarı yandı. Yavaşla!', 'yellow'); else if (!J.waited) this.say('lr', 'Kırmızı yandı. Frene bas, dur!', 'red'); }
        if (J.sign && urgent) {
          const free = this.free(J, 1); if (J.sign === 'stop' && !J.stopped) { this.say('ds', 'DUR levhası var. Frene bas, dur!', 'stop'); if (v < .15 && d < 9) { J.stopped = true; J.look = 0; } else if (v < .15) this.cues.add('gas'); }
          else if (J.sign === 'stop' || v < .3) { if (J.look === undefined) J.look = 0; if (J.look < 3.6 && !ctl.has('ArrowUp')) { J.look += dt; this.gaze = J.look < 1.2 ? .95 : J.look < 2.4 ? -.95 : .8; wait = true; this.say('dl', 'Sola bak, sağa bak, yine sola bak.', 'look'); } else if (!free) { wait = true; this.say('dw', 'Araba geliyor. Bekle.', 'stop'); } else { if (v < 1) this.cues.add('gas'); this.say('dg', 'Yol boş. Gaza bas.', 'go'); } }
          else this.say(free ? 'dy' : 'dy2', free ? 'Yol ver levhası. Yavaşla, yola bak.' : 'Araba geliyor. Dur, yol ver.', free ? 'look' : 'stop');
        }
      }
      if (d < -.5) { // on tampon cizgiyi gecti: kurallar burada degerlendirilir
        J.lock = true; const n = this.pending.length, side = J.way === 'straight' ? null : J.way; if (J.light && /red/.test(lightState(J.n, J.a, lt))) this.lose('red'); if (J.sign === 'stop' && !J.stopped) this.lose('stop'); else if (J.sign && !this.free(J, 0)) this.lose('yield'); if (side && c.signal !== side) this.lose('signal');
        J.bad = this.pending.length > n; if (!J.bad && !side) J.light && J.waited ? this.cb.praise('Kırmızıda durdun!') : J.stopped && this.cb.praise('Çok güzel durdun!');
      }
    } else {
      if (J.way !== 'straight' || J.round) cap = Math.min(cap, J.round ? 5.4 : 4.4);
      if (s > J.s1 && !J.out) { J.out = true; if (J.way !== 'straight') { if (c.signal) { c.signal = null; this.cb.tick(); } if (!J.bad) this.cb.praise('Çok güzel döndün!'); } this.say('on', 'Gaza bas, devam et.', 'go'); }
    }

    // Sola donerken karsidan gelen once gecer: araba kavsak ortasinda bekler
    let meet = null; if (J.way === 'left' && !J.round && !J.out && d < 6) { const k = J.s0 + 7.5 - front; if (k > -1.2 && this.facing(J)) { if (J.lock) meet = { d: Math.max(.1, k) }; else if (v < .5) wait = true; if (J.lock || lightState(J.n, J.a, lt) === 'green') this.say('meet', 'Karşıdan araba geliyor. Bekle.', 'stop'); } }

    // Serit, hiz
    const mid = J.lock && !J.out || !J.lock && d < 15; if (mid) this.offT -= clamp(this.offT, -1.6 * dt, 1.6 * dt); else if (ctl.dir) this.offT = clamp(this.offT + ctl.dir * Math.min(1.8, v * .36) * dt, -3.5, 1.1);
    this.steer(dt); const Q = this.path.at(s, {}); this.off = (c.x - Q.x) * -Q.dz + (c.z - Q.z) * Q.dx;
    if (!mid) { if (this.off < -1.3 && !this.over) { this.over = true; this.lose('line'); } else if (this.off < -.8) this.say('mid', 'Ortadaki çizgiye yaklaştın. Sağ oka bas.', 'lane'); } if (this.off < -.8 && !mid) this.cues.add('right'); if (this.off > -.6) this.over = false;
    if (c.kmh > LIMIT) { this.say('sp', 'Hız sınırı 50. Gazı bırak.', 'pedal'); if ((this.fast += dt) > 3 && c.kmh > LIMIT + 3) { this.fast = -5; this.lose('speed'); } } else this.fast = Math.min(0, this.fast + dt);

    // Acil fren: carpmadan once araba kendisi durur ama puan gider
    c.cap = cap; let h = this.ahead(); if (zebra && !(h?.d < zebra.d)) h = zebra; if (meet && !(h?.d < meet.d)) h = meet; if (h) { const ov = h.ov || 0, need = Math.max(v * v / (2 * Math.max(.05, h.d - .3 + ov * ov / 13)), v > ov ? (v - ov) ** 2 / (2 * Math.max(.05, h.d - 1)) : 0); if (h.d < .6 && v < ov + 1.5) { c.help = 7; wait = true; } else if (need > (c.brake > .5 ? 6.6 : 5.4)) { c.help = clamp(need * 1.15, 5, 11); if (v > 3 && this.cool < 0) { if (h.ped) { if (!this.P?.bad) { if (this.P) this.P.bad = true; this.cool = 5; this.lose('ped'); } } else if (v > (h.same ? 4.5 : 6.5)) { this.cool = 8; this.lose('gap'); } } } else if (!h.ped && need > 2.2 && v > 2) this.say('gap', 'Önünde araba var. Yavaşla.', 'stop'); if (h.d < 5 && v < .5) wait = true; }
    // Karsi seritte kafa kafaya kalinca ya da yol cok uzun tikaninca arac seridine alinir
    this.jam = h && !h.ped && v < .1 ? (this.jam || 0) + dt : 0; if (this.jam > (h?.face ? 4 : 40)) { this.jam = 0; this.cb.fade(); const q = this.path.at(s, {}); if (!mid) { c.reset({ x: q.x, z: q.z, dir: { x: q.dx, z: q.dz } }, true); this.offT = this.off = 0; } this.traffic.clear(c.x, c.z); }
    this.crash(v);

    // Uyarilar, bekleme, bitis
    if (this.pending.length) { const L = this.pending.map(k => LOSS[k]), n = L.reduce((a, l) => a + l[0], 0); this.pending = []; this.said = null; this.cb.lose(n, L[0][1], L[1] ? L[1][1] + '.' : L[0][2]); }
    if (v < .3 && !wait) { this.idle += dt; if (this.idle > .6) this.cues.add('gas'); if (this.idle > 9) { this.idle = 0; this.said === 'go' ? this.cb.repeat() : this.say('idle', 'Gaza bas, devam et.', 'go'); } } else this.idle = 0; if (wait && v < .3) this.cues.delete('gas');
    if (this.score <= 0) { this.mode = 'ending'; this.wait = 2.2; this.say('end', 'Puanın bitti. Bir daha dene!', 'stop'); } else if (this.dist >= TOUR && !J.lock && d > 30 && !this.P) { this.mode = 'ending'; this.wait = 1.2; this.say('end', 'Tur bitti. Çok güzel!', 'go'); }
  }
  ask(J, c) { // kavsaga gelirken: nereye?
    const w = J.ways, sg = c.signal && w[c.signal]; if (c.signal && !sg) return this.say('no' + c.signal, 'O tarafta yol yok. Sinyali kapat.', 'turn'); if (sg) return this.say('ok' + c.signal, c.signal === 'left' ? 'Sola döneceğiz.' : 'Sağa döneceğiz.', c.signal + 'Sig');
    if (!J.forced) this.say('q' + J.n.i + J.n.j, 'Kavşak geliyor. Dönmek istersen sinyal ver.', 'turn'); else if (w.left && w.right) this.say('q2', 'Yol bitiyor. Sağa mı, sola mı? Sinyal ver.', 'turn'); else this.say('q1' + J.base, J.base === 'left' ? 'Sola döneceğiz. Sol sinyali yak.' : 'Sağa döneceğiz. Sağ sinyali yak.', J.base + 'Sig');
  }
  finish() { if (this.mode === 'done') return; this.mode = 'done'; const p = this.score; this.cb.done({ score: p, stars: p >= 90 ? 3 : p >= 60 ? 2 : p > 0 ? 1 : 0, lost: Object.entries(this.log).map(([k, n]) => ({ n, pts: n * LOSS[k][0], title: LOSS[k][1], rule: LOSS[k][2] })).sort((a, b) => b.pts - a.pts) }); }

  steer(dt) { const c = this.car, la = 3.4 + c.v * .55, p = this.path.at(Math.min(this.path.len, this.s - SPEC.rear + la), {}), x = p.x - p.dz * this.offT, z = p.z + p.dx * this.offT, b = c.local(0, SPEC.rear), dx = x - b.x, dz = z - b.z, f = c.fwd, r = c.right, fx = dx * f.x + dz * f.z, rr = dx * r.x + dz * r.z, want = clamp(Math.atan(2 * SPEC.wheelbase * rr / (fx * fx + rr * rr)) / SPEC.maxSteer, -1, 1), k = Math.min(1, c.v) * 2.4 * dt; c.steer += clamp(want - c.steer, -k, k); }
  // Yolun uzerindeki en yakin arac ya da yaya; d: on tampona kalan guvenli bosluk
  ahead() {
    const p = {}, far = 9 + this.car.v * 2.2; for (let a = 3; a < far; a += 1.1) { this.path.at(this.s + a, p); const x = p.x - p.dz * this.offT, z = p.z + p.dx * this.offT;
      for (const o of this.peds.list) if (o.road && Math.abs(o.x - x) < .8 && (o.z - z) * o.side > -1.5 && Math.abs(o.z - z) < 2.6) return { d: a - FRONT - 1.6, ped: true };
      for (const o of this.traffic.cars) if (Math.abs(o.x - x) < 5 && Math.abs(o.z - z) < 5) for (const k of [-1.5, 0, 1.5]) if (Math.hypot(o.x - Math.sin(o.h) * k - x, o.z - Math.cos(o.h) * k - z) < 1.6) { const al = -Math.sin(o.h) * p.dx - Math.cos(o.h) * p.dz; return { d: a - FRONT - 1.6, ov: Math.max(0, al) * o.v, same: al > .5, face: al < -.3 }; } }
    return null;
  }
  crash(v) {
    const c = this.car; for (const o of this.traffic.cars) { if (Math.abs(o.x - c.x) > 5 || Math.abs(o.z - c.z) > 5) continue; for (const i of [1.2, 0, -1.2]) { const m = c.local(0, i); for (const k of [1.2, 0, -1.2]) if (Math.hypot(o.x - Math.sin(o.h) * k - m.x, o.z - Math.cos(o.h) * k - m.z) < 1.55) { if (v > 2) this.lose('crash'); c.v = 0; this.cool = 4; this.cb.fade(); this.traffic.clear(c.x, c.z); return; } } }
  }
  facing(J) { const n = J.n, a = J.a; return this.traffic.cars.some(o => { const fx = -Math.sin(o.h), fz = -Math.cos(o.h); if (fx * a.x + fz * a.z > -.8 || o.v < 2) return false; const along = (o.x - n.x) * a.x + (o.z - n.z) * a.z, side = Math.abs((o.x - n.x) * a.z - (o.z - n.z) * a.x); return side < 5 && along > -3 && along < 12 + o.v * 2; }); }
  // strict 1: gecmek guvenli mi, 0: gecis gercekten birinin yolunu kesti mi
  free(J, strict) {
    const n = J.n, a = J.a; return !this.traffic.cars.some(o => { const dx = o.x - n.x, dz = o.z - n.z, q = Math.hypot(dx, dz);
      if (J.round) { if (q > 16.5) return false; const da = Math.atan2(a.z, -a.x) - Math.atan2(-dz, dx), w = Math.atan2(Math.sin(da), Math.cos(da)); return strict ? w > -.6 && w < 1.6 : o.v > 1 && w > 0 && w < 1; }
      const fx = -Math.sin(o.h), fz = -Math.cos(o.h), al = Math.abs(fx * a.x + fz * a.z); if (q < 9) return al < .6 && o.v > (strict ? .5 : 1.5); return q < (strict ? 40 : 21) && dx * fx + dz * fz < 0 && al < .5 && o.v > (strict ? .6 : 3); });
  }
  get lineEnd() { return this.path.len; }
  lineOff() { return 0; }
}
