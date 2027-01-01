// Gelistirme yardimcisi (?dev): sahneyi istenen noktadan cizer
window.shot = (x, y, z, tx, ty, tz, fov = 55) => { const s = window.sim; s.freeze = true; s.cam.fov = fov; s.cam.aspect = innerWidth / innerHeight; s.cam.updateProjectionMatrix(); s.cam.position.set(x, y, z); s.cam.lookAt(tx, ty, tz); s.view.update(s.car, 0, false, 0); s.traffic.render(0); s.world.update(10, x, z, s.cam.position); s.renderer.render(s.scene, s.cam); return 'ok'; };

// Aracin yerel ekseninde verilen noktadan bakar (kabin ve acilan kapaklar icin)
window.inn = (x, y, z, tx, ty, tz, fov = 60, e = 1) => { const s = window.sim, B = s.view.body, V = s.cam.position.constructor; s.freeze = true; B.updateWorldMatrix(true, true); const a = B.localToWorld(new V(x, y, z)), b = B.localToWorld(new V(tx, ty, tz)), inside = Math.abs(x) < .8 && Math.abs(z) < 1.5; for (const m of s.view.panes) m.visible = !inside; s.cam.near = .03; s.cam.fov = fov; s.cam.updateProjectionMatrix(); s.cam.position.copy(a); s.cam.lookAt(b); s.renderer.toneMappingExposure = .82 * e; s.renderer.render(s.scene, s.cam); return 'ok'; };
window.adv = n => { const s = window.sim; s.freeze = true; for (let i = 0; i < n; i++) { s.step(1 / 60); s.draw(1 / 60, false); } return 'ok'; };
// Sanal cocuklar: 'iyi' parlayan dugmeye basar, 'hizli' hep gaza basar ve freni kullanmaz, 'dalgin' gec ve rastgele basar
import { lightState } from './map.js';
export function child(kind, out) {
  let T = 0, sw = 0, r = 12345, rest = 0; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, lag = {};
  return dt => {
    const { les, ctl, car, traffic, peds, time } = window.sim, K = ctl.keys, C = les.cues, tap = k => { if (T - (lag[k] || -9) > .7) { lag[k] = T; ctl.pressed.push(k); } }; T += dt; K.clear();
    const on = k => { if (!C.has(k)) { lag['c' + k] = undefined; return false; } lag['c' + k] ??= T; return T - lag['c' + k] > (kind === 'dalgin' ? .9 : .35); };
    if (on('belt')) tap('KeyK'); if (on('off')) tap('KeyM'); if (on('sigL')) tap('KeyQ'); if (on('sigR')) tap('KeyE');
    if (on('left')) K.add('ArrowLeft'); if (on('right')) K.add('ArrowRight');
    if (kind === 'hizli') K.add('ArrowUp'); else { if (on('brake')) K.add('ArrowDown'); else if (C.has('gas')) K.add('ArrowUp'); }
    if (kind === 'dalgin') { if ((sw -= dt) < 0) { sw = 1 + rnd() * 2; rest = Math.floor(rnd() * 5); } if (rest === 0) K.add('ArrowLeft'); if (rest === 1) K.add('ArrowRight'); if (rest === 2) K.add('ArrowUp'); }
    // Olcum: carpisma yakinligi, kirmizida gecme, yayaya yol vermeme
    const me = [1.2, 0, -1.2].map(k => car.local(0, k)); for (const o of traffic.cars) for (const k of [1.2, 0, -1.2]) for (const m of me) out.car = Math.min(out.car, Math.hypot(o.x - Math.sin(o.h) * k - m.x, o.z - Math.cos(o.h) * k - m.z) - 1.7);
    for (const p of peds.list) for (const m of me) out.ped = Math.min(out.ped, Math.hypot(p.x - m.x, p.z - m.z) - 1.1); for (const I of les.items) if (I.k === 'light') { const d = I.line - les.s - 2.03; if (d < -.3 && (I.pd ?? 1) >= -.3 && /red/.test(lightState(I.m.n, I.m.a, time))) out.red++; I.pd = d; }
    for (const q of window.sim.world.parked) for (const k of [1.2, 0, -1.2]) for (const m of me) out.parked = Math.min(out.parked, Math.hypot(q.x - q.dir.x * k - m.x, q.z - q.dir.z * k - m.z) - 1.7); out.off = [Math.min(out.off[0], les.off), Math.max(out.off[1], les.off)]; out.curb = Math.max(out.curb, car.curb); if (car.v > .2 && !car.belt) out.belt++;
    if (out.last !== les.text) { out.last = les.text; out.said.push(`${T.toFixed(0)}s ${les.text}`); }
  };
}
window.runKid = (id, kind = 'iyi', max = 400) => { const s = window.sim; s.freeze = true; window.speechSynthesis.speak = () => {}; const out = { car: 99, ped: 99, parked: 99, red: 0, belt: 0, curb: -99, off: [0, 0], said: [] }; s.begin(id); const L = s.les; s.auto = child(kind, out); let n = 0; while (s.state === 'run' && n++ < max * 60) s.step(1 / 60); s.auto = null; for (const k of ['car', 'ped', 'parked', 'curb']) out[k] = +out[k].toFixed(2); out.off = out.off.map(v => +v.toFixed(2)); delete out.last; return { id, kind, state: s.state, sec: Math.round(n / 60), stars: document.querySelectorAll('#r-stars .on').length, helps: [...L.helps], got: L.got + '/' + L.total, leg: L.leg, s: +L.s.toFixed(1), ...out }; };
// Serbest surus surucusu: 'kurallı' her kurala uyar, 'gaz' hep gaza basar, 'oksuz' sinyalsiz doner, 'zikzak' seritte durmaz
window.runDrive = (kind = 'kurallı', seed = 1, start = seed % 4, max = 420) => {
  const s = window.sim; s.freeze = true; window.speechSynthesis.speak = () => {}; let r = seed * 7919 + 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; s.begin('surus', start); const D = s.les, L = D.lose.bind(D), ev = []; let n = 0, J = null, way = 'straight', ways = 0, still = 0, longest = 0, vmax = 0, ped = 99, curb = -9, out = [0, 0], sg = 0;
  D.lose = k => { ev.push(`${(n / 60).toFixed(0)}s ${k} @${s.car.x.toFixed(0)},${s.car.z.toFixed(0)} v${s.car.v.toFixed(1)}`); L(k); };
  s.auto = () => {
    const c = s.car, K = s.ctl.keys; K.clear(); if (D.J !== J) { J = D.J; const w = Object.keys(J.ways); way = w[Math.floor(rnd() * w.length)]; ways++; sg = 0; } const d = J.line - D.s - 2.03, v = c.v; vmax = Math.max(vmax, c.kmh); still = v < .1 ? still + 1 : 0; longest = Math.max(longest, still); curb = Math.max(curb, c.curb); out = [Math.min(out[0], D.off), Math.max(out[1], D.off)];
    for (const p of s.peds.list) for (const k of [1.2, 0, -1.2]) { const m = c.local(0, k); ped = Math.min(ped, Math.hypot(p.x - m.x, p.z - m.z) - 1.1); }
    if (kind === 'gaz') { K.add('ArrowUp'); return; } if (kind === 'zikzak') { K.add('ArrowUp'); if (n % 300 < 110) K.add('ArrowLeft'); else if (n % 300 < 230) K.add('ArrowRight'); return; }
    let t = kind === 'oksuz' ? 7 : 11; const to = q => { t = Math.min(t, Math.sqrt(5 * Math.max(0, q - .9))); };
    if (D.P) { const q = D.P.line - D.s - 2.03; if (s.peds.cross.some(o => o.state === 'go')) to(q); else if (q < 45) t = Math.min(t, 7); }
    if (!J.lock) { if (J.light && lightState(J.n, J.a, s.time) !== 'green' && !(lightState(J.n, J.a, s.time) === 'yellow' && v * v / 7 > d)) to(d); if (J.sign === 'stop' && !J.stopped) to(d); if (J.sign && (!D.free(J, 1) || J.look < 3.6)) to(d); if (way !== 'straight') { if (kind === 'oksuz') { t = Math.min(t, d < 20 ? 4 : t); if (d < 12 && d > -.4) K.add(way === 'left' ? 'ArrowLeft' : 'ArrowRight'); } else if (d < 70 && c.signal !== way && n - sg > 30) { sg = n; s.ctl.pressed.push(way === 'left' ? 'KeyQ' : 'KeyE'); } } }
    const h = D.ahead(); if (h) to(h.d); if (v > t + .3) K.add('ArrowDown'); else if (v < t - .2) K.add('ArrowUp');
  };
  while (s.state === 'run' && n++ < max * 60) s.step(1 / 60); s.auto = null; return [kind, 'r' + seed, s.state, (n / 60).toFixed(0) + 's', D.score + 'p', D.dist.toFixed(0) + 'm', ways + 'kvs', 'bekleme' + (longest / 60).toFixed(0), 'vmax' + vmax.toFixed(0), 'ped' + ped.toFixed(1), 'kald' + curb.toFixed(2), 'serit' + out.map(x => x.toFixed(1)), ev.join(' | ')].join(' ');
};
// Cok sayida surusu sayfayi kilitlemeden yapar; ozet window.REP'te
window.batch = async list => {
  const S = window.REP = { done: false, bad: [] }; for (const [k, n] of list) { const q = S[k] = { ort: 0, min: 100, bekleme: 0, yaya: 99, ev: {} }; for (let i = 1; i <= n; i++) {
    const r = window.runDrive(k, i), sc = +r.match(/ (\d+)p /)[1], d = +r.match(/ped(\S+)/)[1]; q.ort += sc / n; q.min = Math.min(q.min, sc); q.bekleme = Math.max(q.bekleme, +r.match(/bekleme(\d+)/)[1]); if (d < q.yaya) q.yaya = d; for (const m of r.matchAll(/s (\w+) @/g)) q.ev[m[1]] = (q.ev[m[1]] || 0) + 1;
    if (!/ result /.test(r) || d < .3 || k === 'kurallı' && sc < 100 || /crash/.test(r)) S.bad.push(r); await new Promise(f => setTimeout(f, 0)); } } S.done = true; };
// Butun karakterleri yan yana dizer
window.lineup = async (ang = 0, lit = true) => { const s = window.sim, T = await import('./toon.js'); window.LU?.forEach(o => s.scene.remove(o)); window.LU = T.PEOPLE.map((p, i) => { const w = T.walker(p); w.g.position.set(30 + i * .85, 0, 0); w.g.rotation.y = Math.PI + ang; s.scene.add(w.g); return w.g; }); return window.shot(34.2, 1.25, 7.2, 34.2, .85, 0, 62 / (innerWidth / innerHeight) * 1.1); };
