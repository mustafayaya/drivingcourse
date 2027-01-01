// Gelistirme yardimcisi (?dev): sahneyi istenen noktadan cizer
window.shot = (x, y, z, tx, ty, tz, fov = 55) => { const s = window.sim; s.freeze = true; s.cam.fov = fov; s.cam.aspect = innerWidth / innerHeight; s.cam.updateProjectionMatrix(); s.cam.position.set(x, y, z); s.cam.lookAt(tx, ty, tz); s.view.update(s.car, 0, false, 0); s.traffic.render(0); s.world.update(10, x, z, s.cam.position); s.renderer.render(s.scene, s.cam); return 'ok'; };

// Aracin yerel ekseninde verilen noktadan bakar (kabin ve acilan kapaklar icin)
window.inn = (x, y, z, tx, ty, tz, fov = 60, e = 1) => { const s = window.sim, B = s.view.body, V = s.cam.position.constructor; s.freeze = true; B.updateWorldMatrix(true, true); const a = B.localToWorld(new V(x, y, z)), b = B.localToWorld(new V(tx, ty, tz)), inside = Math.abs(x) < .8 && Math.abs(z) < 1.5; for (const m of s.view.panes) m.visible = !inside; s.cam.near = .03; s.cam.fov = fov; s.cam.updateProjectionMatrix(); s.cam.position.copy(a); s.cam.lookAt(b); s.renderer.toneMappingExposure = .82 * e; s.renderer.render(s.scene, s.cam); return 'ok'; };
window.adv = n => { const s = window.sim; s.freeze = true; for (let i = 0; i < n; i++) { s.step(1 / 60); s.draw(1 / 60, false); } return 'ok'; };
// Sanal cocuklar: 'iyi' parlayan dugmeye basar, 'hizli' hep gaza basar ve freni kullanmaz, 'dalgin' gec ve rastgele basar
import { lightState, PED_X } from './map.js';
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
