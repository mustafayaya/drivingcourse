// Sinav akisi ve hata tespiti
import { RULES, WARN, score } from './rules.js';
import { ROUTE, MANEUVERS, START, PARK_SLOT, HILL_ZONE, REV_ZONE, HALF, Z, PED_X, RB, STOP, lightState, isEW, signFor, curbDepth, rightOf, DIR } from './map.js';

const CIRC = [1.2, 0, -1.2], R = .85;
export class Exam {
  constructor(car, traffic, peds, world, mode, cb) { Object.assign(this, { car, traffic, peds, world, mode, cb }); this.reset(); }
  reset() {
    this.errors = []; this.t = 0; this.s = 0; this.mi = 0; this.stage = 'prep'; this.ep = {}; this.tm = {}; this.look = { left: -99, right: -99, mid: -99, rear: -99, sleft: -99, sright: -99 }; this.done = false; this.ms = {}; this.said = null; this.sub = null; this.ref = null; this.maxV = 0;
    this.passedSpots = new Set(); for (const c of this.world.cones) { c.hit = false; c.mesh.rotation.z = 0; }
  }
  fail(code, ref) { // ayni hata 6 sn icinde tekrar yazilmaz; ref: Ek-4 maddesi (bolume gore)
    if (this.done) return; const last = this.errors.filter(e => e.code === code).pop(); if (last && this.t - last.t < 6) return;
    const e = { code, t: this.t, ...RULES[code] }; if (ref) e.ref = ref; const was = score(this.errors).points; this.errors.push(e); e.cost = was - score(this.errors).points; this.cb.error(e, score(this.errors)); if (this.mode === 'exam' && !score(this.errors).pass) this.finish(e);
  }
  warn(code) { if (!this.done) this.cb.warn(...WARN[code]); }
  finish(by) { if (this.done) return; this.done = true; this.cb.finish({ ...score(this.errors), errors: this.errors, t: this.t, dist: this.car.odo, completed: !by, by }); }
  say(key, text) { if (this.said === key) return; this.said = key; this.cb.say(text); }
  // Durum 'sec' sn surerse bir kez hata; durum bitmeden yinelenmez
  episode(key, on, sec, dt, code = key) { if (!on) { this.tm[key] = 0; this.ep[key] = false; return; } this.tm[key] = (this.tm[key] || 0) + dt; if (this.tm[key] >= sec && !this.ep[key]) { this.ep[key] = true; typeof code === 'function' ? code() : this.fail(code); } }
  seen(side, within) { return this.t - this.look[side] < within; }

  update(dt, lt) {
    if (this.done) return; const c = this.car, v = Math.abs(c.v); this.t += dt; this.maxV = Math.max(this.maxV, c.kmh); this.lt = lt;
    for (const e of c.events) { const k = this.sub?.k, m = { stall: ['stall', this.stage === 'prep' ? '3-f' : { hill: '18-e', rev: '7-d', park: '5-f' }[k]], grind: ['grind'], crankWhileOn: ['crankon'], longCrank: ['crankon'], crankInGear: ['crankgear'], curb: ['curb', k === 'park' ? '5-ç' : undefined] }[e.type]; if (m) this.fail(...m); }
    this.collide(); if (this.done) return;

    // Guzergah ilerlemesi
    const q = ROUTE.project(c.x, c.z, this.s - 34, this.s + 14); const inRB = Math.hypot(c.x - RB.x, c.z - RB.z) < 26;
    if (q.d < (inRB ? 30 : 9)) { this.s = q.s; this.off = 0; } else { this.off = (this.off || 0) + dt; if (this.off > 1.2) { this.off = 0; this.fail('offroute'); if (!this.done) this.respawn(); return; } }
    const P = this.P = ROUTE.at(this.s, {}), r = { x: -P.dz, z: P.dx }; this.lat = (c.x - P.x) * r.x + (c.z - P.z) * r.z;

    this.general(dt, v); this.stages(dt, v); this.maneuver(dt, v);
  }

  respawn() {
    const c = this.car; let s = Math.max(0, this.s - 12); const m = MANEUVERS[this.mi]; if (m && s > m.s0 - 20) s = m.s0 - 24; const p = ROUTE.at(s, {}); this.s = s; c.reset({ x: p.x, z: p.z, dir: { x: p.dx, z: p.dz } }, true); c.gear = 'N'; c.clutch = 1; c.signal = null; this.ms = {}; this.cb.toast('Araç güzergâha geri alındı.');
  }

  general(dt, v) {
    const c = this.car, man = MANEUVERS[this.mi], near = man && this.s > man.s0 - 5, just = this.mi && this.s < MANEUVERS[this.mi - 1].s1 + 4, free = this.stage === 'drive' && !near && !just && !this.sub;
    this.episode('belt', !c.belt && v > .8, .2, dt); this.episode('handbrake', c.handbrake && v > .7 && c.on, .5, dt);
    this.episode('speed', c.kmh > 55, .8, dt);
    this.episode('highrev', c.on && c.rpm > 4700, 1.4, dt); this.episode('lug', c.on && /[345]/.test(c.gear) && c.rpm < 1050 && c.gas > .25 && c.clutch < .2, 1.6, dt);
    this.episode('clutchride', c.on && v > 6 && c.clutch > .15, 5, dt, () => this.warn('clutchride'));
    this.episode('line', free && this.lat < -1.05, .5, dt); this.episode('parklane', free && this.lat > 1.25 && v > 3, 3, dt);
    const f = c.fwd, ahead = o => { const dx = o.x - c.x, dz = o.z - c.z, a = dx * f.x + dz * f.z; return a > 0 && a < 22 && Math.abs(dx * f.z - dz * f.x) < 3.2; };
    const behind = o => { const dx = o.x - c.x, dz = o.z - c.z, a = dx * f.x + dz * f.z; return a < 0 && a > -16 && Math.abs(dx * f.z - dz * f.x) < 1.8 && o.v > 2; };
    this.episode('harsh', c.acc < -6.6 && v > 3 && !this.peds.list.some(p => p.road && ahead(p)) && !this.traffic.cars.some(ahead), .18, dt, () => this.fail(this.traffic.cars.some(behind) ? 'brakecheck' : 'harsh'));
    this.episode('sigon', !!c.signal && free && v > 3 && (!man || man.s0 - this.s > 75), 9, dt, () => this.warn('badsignal'));
    // Yaya gecidi
    for (const p of this.peds.cross) { const k = 'pc' + p.i, a = (PED_X - c.x) * f.x, onRoad = Math.abs(c.z) < 8; if (onRoad && a < 1.9 && a > -2 && p.road && p.state === 'go') { const dz = p.z - c.z, toward = -p.side * dz < 0; if (!this.ep[k] && Math.abs(f.x) > .7 && v > .4 && (Math.abs(dz) < 2 || (toward && Math.abs(dz) < 4))) { this.ep[k] = true; this.fail('pedestrian'); } } else if (!p.road) this.ep[k] = false; }
  }

  maneuver(dt, v) {
    const m = MANEUVERS[this.mi]; if (!m || this.stage === 'prep') return; const c = this.car, st = this.ms, front = this.s + 2.03, n = m.n, round = n.control === 'round';
    const line = m.s0 + (round ? 22 - RB.stop : 12 - STOP), side = m.turn === 'left' ? 'left' : m.turn === 'right' ? 'right' : null;
    if (front > line - 8 && front < line + .9 && v < .12) st.stopped = true;
    if (front > line - 32) st.t0 ??= this.t; if (front > line - 32 && c.signal) st['sig_' + c.signal] = this.t;
    const ls = n.control === 'light' ? lightState(n, m.a, this.lt) : ''; if (ls !== 'yellow') st.y = undefined; else st.y ??= v * v / 2 / Math.max(.5, line - front) < 2.5; // sari yandiginda rahat durabilir miydi
    if (!st.line && front > line + .25 && c.v > 0) { // durma cizgisi gecildi
      st.line = true;
      if (/red/.test(ls)) this.fail('redlight'); else if (ls === 'yellow' && st.y) this.fail('yellowlight');
      if (signFor(n, m.a) === 'stop' && !st.stopped) this.fail('nostop');
      if (side) { if (this.t - (st['sig_' + side] ?? -99) > 4) this.fail('nosignal'); const since = this.t - Math.min(st.t0 - 3, this.t - 9); if (!this.seen(side, since)) this.fail('nomirror'); if (!this.seen('s' + side, since)) this.fail('noshoulder'); }
      if (m.turn === 'straight' && c.signal) this.warn('badsignal'); if (round && this.t - (st.sig_left ?? -99) > 4) this.fail('nosignal');
      if (m.turn !== 'straight' && c.kmh > 34) this.fail('fastturn');
    }
    if (st.line && !st.prio && front > m.s0 + (n.control === 'light' ? 7 : 1.5)) { st.prio = true; if (this.conflict(m)) this.fail('priority'); }
    if (round && this.s > m.s1 - 24 && c.signal === 'right') st.out = true;
    if (this.s > m.s1 - 1) { if (round && !st.out) this.fail('nosignal'); this.mi++; this.ms = {}; }
  }
  conflict(m) {
    const n = m.n, d = m.a; return this.traffic.cars.some(o => {
      const dx = o.x - n.x, dz = o.z - n.z, fx = -Math.sin(o.h), fz = -Math.cos(o.h), dist = Math.hypot(dx, dz), inb = dx * fx + dz * fz < 0;
      if (n.control === 'round') { if (dist > 16 || o.v < 1.5) return false; let a = Math.atan2(d.z, -d.x) - Math.atan2(-dz, dx); a = Math.atan2(Math.sin(a), Math.cos(a)); return a > .05 && a < 1.1; }
      if (o.v < 3 || !inb) return false; const along = Math.abs(fx * d.x + fz * d.z);
      if (n.control === 'light') return m.turn === 'left' && fx * d.x + fz * d.z < -.9 && dist < 20;
      const sign = signFor(n, d); return !!sign && along < .3 && dist < 21 && dist > 6;
    });
  }

  // Kalkis kontrolleri; sec: formdaki bolum (3 kalkis, 7 geri gidis sonrasi, 18 yokus)
  departCheck(sec) { const c = this.car, R = { 3: ['3-d', '3-c', '3-ç'], 7: ['7-g', '7-e', '7-f'], 18: ['18-b', '18-c', '18-ç'] }[sec]; if (c.signal !== 'left') this.fail('nosignal', R[0]); if (!this.seen('left', 20)) this.fail('nomirror', R[1]); if (!this.seen('sleft', 20)) this.fail('noshoulder', R[2]); if (/[2-5]/.test(c.gear)) this.fail('wronggear'); }

  stages(dt, v) {
    const c = this.car, f = c.fwd;
    if (this.stage === 'prep') {
      if (c.on) this.say('dep', 'Hazır olduğunuzda sola sinyal verin, aynanızı ve kör noktayı kontrol edip kalkın.'); else this.say('prep', 'Sınavımıza hoş geldiniz. Sürüş hazırlığınızı yapıp motoru çalıştırın.');
      if (c.v > .3 && c.x > START.x + .8) { if (!c.seat) { this.fail('seat'); this.fail('mirrorset'); } this.departCheck(3); this.stage = 'drive'; } return;
    }
    if (this.done) return; const S = this.sub, D = this.passedSpots;
    // Yokusta dur-kalk
    if (!D.has('hill') && this.mi === 3) {
      if (!S) this.sub = { k: 'hill', p: 'go' }; else if (S.k === 'hill') {
        const inz = c.z < HILL_ZONE.z1 - 1 && c.z > HILL_ZONE.z0 + 1;
        if (S.p === 'go') { this.say('hill', 'Sağa sinyal verip yokuşta, sarı işaretli alanda durun ve el frenini çekin.'); if (c.signal === 'right') S.sig = true; if (this.seen('right', .1)) S.mir = true; if (inz && v < .05 && c.handbrake) { S.hold = (S.hold || 0) + dt; if (S.hold > 1.5) { S.p = 'lift'; S.z = c.z; if (!S.sig) this.fail('nosignal', '18-b'); if (!S.mir) this.fail('nomirror', '18-a'); this.say('lift', 'Şimdi sola sinyal verip kontrol ederek, aracı geri kaydırmadan kalkın.'); } } else S.hold = 0; if (inz && v < .05) S.st = true; if (c.z < HILL_ZONE.z0 - 1) { this.fail('skipman'); this.endSub('hill'); } }
        else { const b = c.z - S.z; if (b > .5 && !S.e1) { S.e1 = true; this.fail('rollback'); } if (b < -.8 && !S.o) { S.o = true; this.departCheck(18); } if (b < -5) { this.endSub('hill'); if (!S.e1) this.cb.praise('Yokuş kalkışı başarılı'); } }
      }
    }
    // Geri gitme
    if (!D.has('rev') && this.mi === 4) {
      if (!S) this.sub = { k: 'rev', p: 'pull' }; else if (S.k === 'rev') {
        const cz = Z[2] - HALF, off = c.z - .87 - cz;
        if (S.p === 'pull') {
          this.say('pull', 'Sağa sinyal verip sarı işaretli alanda kaldırıma yanaşın ve durun.'); if (c.signal === 'right') S.sig = true; if (c.z < Z[2] - 3.3 && !S.chk) { S.chk = true; if (!S.sig) this.fail('nosignal', '20-b'); if (!this.seen('right', 12)) this.fail('nomirror', '20-a'); }
          if (v < .04 && c.z < Z[2] - 3.9) { if (c.x > 232) this.cb.hint('Biraz daha ilerleyin; geri gidiş için yer bırakın.'); else if (c.x > REV_ZONE.x0 + 1) { S.p = 'back'; S.x = c.x; S.off = off; S.t = this.t; if (off > .78) this.fail('pullfar'); this.say('back', 'Geri vitese takın ve yirmi beş metre düz geri gidin.'); } }
          if (c.x < REV_ZONE.x0 - 2) { this.fail('skipman'); this.endSub('rev'); }
        } else if (S.p === 'back') {
          S.d = c.x - S.x; const a = Math.abs(f.z); if (S.d > 1 && !S.e && (Math.abs(off - S.off) > .45 || a > .14)) { S.e = true; this.fail('revline'); } if (S.off < .7 && off > .8 && S.d > 1 && !S.e2) { S.e = S.e2 = true; this.fail('revtouch'); } if (S.d > 3 && !S.chk2) { S.chk2 = true; if (!['left', 'right', 'mid', 'rear'].some(k => this.look[k] > S.t - 1)) this.fail('norear'); } if (S.d >= 24.5) this.say('bstop', 'Tamam, durun.'); if (S.d >= 24 && v < .05) { S.p = 'out'; S.x = c.x; if (!S.e) this.cb.praise('Geri gidiş başarılı'); this.say('out', 'Sola sinyal verip kontrol ederek yola çıkın.'); }
          if (S.d < -6) { S.x = c.x; }
        } else if (c.v > .3 && c.x < S.x - .8) { if (!S.o) { S.o = true; this.departCheck(7); } if (c.z > Z[2] - 2.6 || c.x < REV_ZONE.x0 - 5) this.endSub('rev'); }
      }
    }
    // Paralel park ve bitis
    if (this.mi === MANEUVERS.length) {
      if (!S) { this.sub = { k: 'park', p: 'in', moves: 0, last: 0, tries: 0, inn: 0, re: 0 }; } else if (S.k === 'park') {
        this.say('park', 'Sağa sinyal verin ve sağdaki iki aracın arasına geri geri paralel park edin.'); if (c.signal === 'right') S.sig = true;
        const g = c.v > .15 ? 1 : c.v < -.15 ? -1 : 0; if (g && g !== S.last) { if (S.last) S.moves++; if (g < 0 && !S.chk) { S.chk = true; if (!S.sig) this.fail('nosignal', '5-a'); } if (S.ent) { if (++S.inn > 2) this.fail('parkmoves'); } else if (g < 0 && ++S.tries > 2) this.fail('parkentry'); S.last = g; S.rest = false; }
        else if (g && S.rest) { S.rest = false; if (S.tries && ++S.re === 4) this.fail('parkstop'); } if (v < .03) S.rest = true;
        const inSlot = c.x > PARK_SLOT.x0 + 1.7 && c.x < PARK_SLOT.x1 - 1.7 && c.z < -HALF + 2.75; S.in = inSlot; if (inSlot && v < .03) S.ent = true; else if (!inSlot && S.ent && c.v > .15) { S.ent = false; S.inn = 0; }
        if (c.v < -.05 && !S.bm && [-.87, .87].some(x => { const q = c.local(x, 2.03); return curbDepth(q.x, q.z) > .05; })) { S.bm = true; this.fail('bumper'); }
        if (inSlot && v < .03) this.say('parkend', 'Aracı düzeltin. Bitince el frenini çekip motoru durdurun.');
        if (v < .02 && c.handbrake && !c.on && !S.stallGuard) { const ang = Math.abs(f.z), d = c.z - .87 + HALF; if (!inSlot || ang > .1) this.fail('parkbad'); else if (d > .5) this.fail('parkfar'); else this.cb.praise('Park başarılı'); this.finish(); }
        if (c.x < 42) { this.fail('parkentry'); this.finish(); }
      }
    }
  }
  endSub(k) { this.passedSpots.add(k); this.sub = null; }

  collide() {
    const c = this.car, me = CIRC.map(k => c.local(0, k));
    const hit = (ox, oz, rad, code) => { for (const m of me) { const dx = m.x - ox, dz = m.z - oz, d = Math.hypot(dx, dz); if (d < R + rad) { const k = (R + rad - d) / (d || 1); c.x += dx * k; c.z += dz * k; if (Math.abs(c.v) > .2) this.cb.bump(Math.abs(c.v)); c.v *= -.1; if (code) this.fail(code); return true; } } return false; };
    for (const p of this.world.parked) if (Math.abs(p.x - c.x) < 6 && Math.abs(p.z - c.z) < 6) for (const k of CIRC) if (hit(p.x - p.dir.x * k, p.z - p.dir.z * k, R, 'crash')) return;
    for (const o of this.traffic.cars) if (Math.abs(o.x - c.x) < 6 && Math.abs(o.z - c.z) < 6) for (const k of CIRC) if (hit(o.x + Math.sin(o.h) * k, o.z + Math.cos(o.h) * k, R, 'crash')) return;
    for (const p of this.peds.list) if (Math.hypot(p.x - c.x, p.z - c.z) < 4) { const q = me.some(m => Math.hypot(m.x - p.x, m.z - p.z) < R + .22); if (q && Math.abs(c.v) > .3) { this.fail('pedhit'); c.v *= .3; return; } }
    for (const k of this.world.cones) if (!k.hit && me.some(m => Math.hypot(m.x - k.x, m.z - k.z) < R + k.r)) { k.hit = true; k.mesh.rotation.z = 1.5; this.fail('cone'); }
    if (me.some(m => curbDepth(m.x, m.z) > 3.4)) { const f = c.fwd, s = Math.sign(c.v) || 1; c.x -= f.x * s * .25; c.z -= f.z * s * .25; this.cb.bump(Math.abs(c.v)); c.v *= -.1; this.fail('building'); }
  }

  // Arayuz icin: su anki yonerge ve yapilacaklar
  status() {
    const c = this.car, m = MANEUVERS[this.mi], S = this.sub, L = (t, k, ok) => ({ t, k, ok }), chk = s => [L(s === 'left' ? 'Sol ayna' : 'Sağ ayna', s === 'left' ? 'Z' : 'C', this.seen(s, 20)), L('Omuz üstü bakış, basılı tut', s === 'left' ? 'Z' : 'C', this.seen('s' + s, 20))];
    if (this.stage === 'prep') return !c.on ? { icon: 'prep', title: 'Sürüşe hazırlık', list: [L('Koltuk ve ayna ayarı', 'O', c.seat), L('Emniyet kemeri', 'K', c.belt), L('Debriyaja bas', 'Shift', c.clutch > .6), L('Vites boşta', 'N', c.gear === 'N'), L('Kontağı çevir, basılı tut', 'I', c.on)] }
      : { icon: 'go', title: 'Yola çıkış', list: [L('Sola sinyal', 'Q', c.signal === 'left'), ...chk('left'), L('Debriyaj + 1. vites', 'Shift 1', c.gear === '1'), L('El frenini indir', 'Boşluk', !c.handbrake), L('Debriyajı yavaş bırak, gaz ver', 'W', c.v > .3)] };
    if (S?.k === 'hill') return S.p === 'go' ? { icon: 'hill', title: 'Yokuşta dur', dist: Math.max(0, c.z - HILL_ZONE.z1), list: [L('Sağa sinyal', 'E', S.sig), L('Sağ ayna', 'C', S.mir), L('Sarı alanda dur', 'S', S.st), L('El frenini çek', 'Boşluk', c.handbrake)] } : { icon: 'hill', title: 'Yokuşta kalkış', list: [L('Sola sinyal', 'Q', c.signal === 'left'), ...chk('left'), L('1. vites, debriyajı kavramada tut', 'F', c.gear === '1' && c.clutch > .3 && c.clutch < .62), L('Gaz ver', 'W', c.gas > .2), L('El frenini indir', 'Boşluk', !c.handbrake)] };
    if (S?.k === 'rev') return S.p === 'pull' ? { icon: 'pull', title: 'Sağa yanaş ve dur', dist: Math.max(0, c.x - REV_ZONE.x1), list: [L('Sağa sinyal', 'E', S.sig), L('Sağ ayna', 'C', this.seen('right', 12))] } : S.p === 'back' ? { icon: 'back', title: '25 m geri git', dist: Math.max(0, 25 - (S.d || 0)), list: [L('Geri vites', 'R', c.gear === 'R'), L('Aynalara ya da arkaya bak', 'Z C B', ['left', 'right', 'mid', 'rear'].some(k => this.seen(k, 6)))] } : { icon: 'go', title: 'Yola çık', list: [L('Sola sinyal', 'Q', c.signal === 'left'), ...chk('left')] };
    if (S?.k === 'park') return { icon: 'park', title: 'Paralel park', dist: c.x > 74 && !S.moves ? c.x - 62 : undefined, list: [L('Sağa sinyal', 'E', S.sig), L('Cebin içine gir', 'R', S.in), L('El frenini çek', 'Boşluk', c.handbrake && S.in), L('Motoru durdur', 'I', !c.on)] };
    if (!m) return { icon: 'straight', title: 'Devam et' };
    const d = Math.max(0, m.s0 - this.s - 4); if (d < 75) this.say('m' + this.mi, m.say); if (m.turn === 'round' && this.s > m.s0 + 14) this.say('rx', 'Çıkarken sağa sinyal verin.');
    return { icon: m.turn, title: m.label, dist: d };
  }
}
