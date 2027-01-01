// Gelistirme yardimcisi (?dev): sahneyi istenen noktadan cizer
window.shot = (x, y, z, tx, ty, tz, fov = 55) => { const s = window.sim; s.freeze = true; s.cam.fov = fov; s.cam.aspect = innerWidth / innerHeight; s.cam.updateProjectionMatrix(); s.cam.position.set(x, y, z); s.cam.lookAt(tx, ty, tz); s.view.update(s.car, 0, false, 0); s.traffic.render(0); s.world.update(10, x, z, s.cam.position); s.renderer.render(s.scene, s.cam); return 'ok'; };

// Aracin yerel ekseninde verilen noktadan bakar (kabin ve acilan kapaklar icin)
window.inn = (x, y, z, tx, ty, tz, fov = 60, e = 1) => { const s = window.sim, B = s.view.body, V = s.cam.position.constructor; s.freeze = true; B.updateWorldMatrix(true, true); const a = B.localToWorld(new V(x, y, z)), b = B.localToWorld(new V(tx, ty, tz)), inside = Math.abs(x) < .8 && Math.abs(z) < 1.5; for (const m of s.view.panes) m.visible = !inside; s.cam.near = .03; s.cam.fov = fov; s.cam.updateProjectionMatrix(); s.cam.position.copy(a); s.cam.lookAt(b); s.renderer.toneMappingExposure = .82 * e; s.renderer.render(s.scene, s.cam); return 'ok'; };
window.adv = n => { const s = window.sim; s.freeze = true; for (let i = 0; i < n; i++) { s.step(1 / 60); s.draw(1 / 60, false); } return 'ok'; };
// Ornek surucu: simulasyonu gercek tuslarla bastan sona surer (uctan uca test)
import { ROUTE, MANEUVERS, START, HILL_ZONE, Z, STOP, RB, PED_X, lightState, signFor, isEW } from './map.js';
import { SPEC } from './vehicle.js';
export function pilot() {
  const st = { k: 0, t: 0, seq: 0, pt: 0, hold: 0 }; let T = 0;
  return dt => {
    const { car: c, ctl, exam: e, traffic, peds } = window.sim, K = ctl.keys, P = k => ctl.pressed.push(k), press = k => { if (st.last !== k || T - st.lt > .5) { st.last = k; st.lt = T; ctl.pressed.push(k); } }; T += dt; K.clear(); const v = Math.abs(c.v), S = e.sub, drain = () => { for (const k of ctl.take()) pend.push(k); }; const pend = st.pend ||= [];
    const steer = t => { if (c.steer < t - .015) K.add('KeyD'); else if (c.steer > t + .015) K.add('KeyA'); };
    const tap = (k, ok) => { if (!ok && T - (st['t' + k] || -9) > .6) { st['t' + k] = T; window.sim.press(k); } };
    const gear = g => { if (c.gear === g) return true; K.add('ShiftLeft'); if (c.clutch > .9) tap('NRx12345'.includes(g) ? (g === 'N' ? 'KeyN' : g === 'R' ? 'KeyR' : 'Digit' + g) : g, false); return false; };
    const halt = () => { K.add('ShiftLeft'); K.add('KeyS'); };
    const pursue = (off = 0, L) => { const la = L || 3.2 + v * .55, p = ROUTE.at(Math.min(ROUTE.len, e.s - 1.28 + la), {}), rx = p.x - p.dz * off, rz = p.z + p.dx * off, b = c.local(0, 1.28), dx = rx - b.x, dz = rz - b.z, f = c.fwd, r = c.right, fx = dx * f.x + dz * f.z, rr = dx * r.x + dz * r.z; steer(Math.atan(2 * SPEC.wheelbase * rr / (fx * fx + rr * rr)) / SPEC.maxSteer); };
    const go = (vt, g1 = '1') => { // kalkis + hiz kontrolu
      if (!c.on) { K.add('ShiftLeft'); if (c.clutch > .8) K.add('KeyI'); return; }
      const want = g1 === 'R' ? 'R' : v < 4.2 ? (c.gear === '2' && v > 2.6 ? '2' : '1') : v < 7.6 ? '2' : v < 10.6 ? '3' : '4'; if (!gear(want)) { if (v > vt + .6) K.add('KeyS'); return; }
      if (v > vt + .5) { K.add('KeyS'); if (c.rpm < 1000) K.add('ShiftLeft'); } else if (v < vt) { if (c.gas < (v < 3 ? .32 : .6)) K.add('KeyW'); else if (v >= 3) K.add('KeyW'); }
    };
    if (e.stage === 'prep' && c.x < START.x + .9 || st.dep) { tap('KeyO', c.seat); tap('KeyK', c.belt); if (!c.on) { K.add('ShiftLeft'); if (c.clutch > .8 && c.seat && c.belt) K.add('KeyI'); return; } tap('KeyQ', c.signal === 'left' || v > 1); st.t += dt; if (st.t < 1.2) { K.add('KeyZ'); K.add('ShiftLeft'); return; } if (!gear('1')) return; tap('Space', !c.handbrake); pursue(0, 7); go(4); return; }
    // Manevra alanlari
    if (S?.k === 'hill') {
      if (S.p === 'go') { const d = c.z + 184; if (d < 30) { tap('KeyE', c.signal === 'right'); if (d > 15) K.add('KeyC'); } pursue(); if (d < .4 || (v < .05 && d < 3)) { halt(); if (v < .05) tap('Space', c.handbrake); } else go(Math.min(10, Math.sqrt(2 * 1.8 * d))); return; }
      if (c.handbrake) { st.h = 0; if (!c.on) { K.add('ShiftLeft'); if (c.clutch > .8) K.add('KeyI'); return; } tap('KeyQ', c.signal === 'left'); if (T - (st.h1 ||= T) < 1.2) { K.add('KeyZ'); K.add('ShiftLeft'); return; } if (!gear('1')) return; if (c.gas < .5) K.add('KeyW'); if (c.rpm < 1900 && c.clutch > .72) K.add('ShiftLeft'); if (c.clutch < .57) { K.add('KeyF'); tap('Space', false); } return; }
      pursue(); go(8); return;
    }
    if (S?.k === 'rev') {
      const curb = Z[2] - 4.72;
      if (S.p === 'pull') { const x0 = 202; if (c.x < 250) { tap('KeyE', c.signal === 'right'); if (c.x > 236) K.add('KeyC'); } const d = c.x - x0; pursue(c.x < 236 ? Math.min(2.97, (236 - c.x) * .2) : 0, 5); if (d < .4) halt(); else go(Math.min(c.x > 250 ? 9 : 5, Math.sqrt(2 * 1.5 * d))); return; }
      if (S.p === 'back') { if ((S.d || 0) < 6) K.add('KeyB'); const b = c.local(0, 1.28), he = Math.atan2(c.fwd.z, -c.fwd.x); steer(Math.max(-.3, Math.min(.3, -(curb - b.z) * .35 - he * 1.6))); if ((S.d || 0) > 24.1) halt(); else if (gear('R')) go(1.8, 'R'); return; }
      if (!st.r2) { st.r2 = T; c.signal === 'left' || tap('KeyQ', false); } tap('KeyQ', c.signal === 'left' || v > 1); if (T - st.r2 < 1.5) { K.add('KeyZ'); K.add('ShiftLeft'); K.add('KeyS'); return; } pursue(0, 8); go(5); return;
    }
    if (S?.k === 'park') {
      const ph = st.ph ||= { n: 0 }, b = c.local(0, 1.28), he = Math.atan2(c.fwd.z, -c.fwd.x); if (c.x < 120) tap('KeyE', c.signal === 'right' || S.moves || S.chk);
      const X0 = 62.35, TH = .74, RR = SPEC.wheelbase / Math.tan(SPEC.maxSteer);
      if (ph.n === 0) { pursue(.5); const d = c.x - X0; if (d < .15) { halt(); if (v < .02) ph.n = 1; } else go(Math.min(9, Math.sqrt(2 * 1.1 * d))); return; }
      if (ph.n !== ph.o) { ph.o = ph.n; (window.trace ||= []).push([ph.n, c.x, c.z, b.x, b.z, he, c.steer, v].map(q => +q.toFixed(2)).join(' ')); } const creep = () => { if (gear('R')) go(.9, 'R'); };
      if (ph.n === 1) { if (c.steer < .98) { steer(1); K.add('ShiftLeft'); K.add('KeyS'); gear('R'); if (c.steer > .97) ph.n = 2; return; } ph.n = 2; }
      if (ph.n === 2) { steer(1.1); if (Math.abs(he) < TH) creep(); else { halt(); if (v < .02) ph.n = 3; } return; }
      if (ph.n === 3) { const end = RR * (1 - Math.cos(he)), need = b.z - -4.83; steer(0); if (Math.abs(c.steer) > .03) { K.add('ShiftLeft'); K.add('KeyS'); return; } if (need > end + .06) creep(); else { halt(); if (v < .02) ph.n = 4; } return; }
      if (ph.n === 4) { if (c.steer > -.97) { steer(-1); K.add('ShiftLeft'); K.add('KeyS'); return; } ph.n = 5; }
      if (ph.n === 5) { steer(-1.1); if (he > .07) creep(); else { halt(); if (v < .02) ph.n = 6; } return; }
      steer(0); K.add('KeyS'); K.add('ShiftLeft'); tap('Space', c.handbrake); if (c.handbrake && T - (st.off ||= T) > .6) { K.add('KeyI'); if (c.on) tap('KeyI', false); } return;
    }
    // Trafikte surus
    const m = MANEUVERS[e.mi]; let vt = 11.2; const cap = (d, v1, a = 1.7) => vt = Math.min(vt, Math.sqrt(Math.max(0, v1 * v1 + 2 * a * Math.max(0, d)))), front = e.s + 2.03; let stop = 99;
    if (m) {
      const round = m.n.control === 'round', line = m.s0 + (round ? 22 - RB.stop : 12 - STOP), d = line - front, side = m.turn === 'right' ? 'right' : m.turn === 'straight' ? null : 'left'; if (m.turn !== 'straight') cap(m.s0 - e.s, 5.2);
      if (side && d < 30 && e.s < m.s0 && e.ms.line !== true) { tap(side === 'left' ? 'KeyQ' : 'KeyE', c.signal === side); if (d < 16) K.add(side === 'left' ? 'KeyZ' : 'KeyC'); }
      if (round && e.s > m.s1 - 20) tap('KeyE', c.signal === 'right');
      if (!e.ms.line) {
        const fake = Object.create(e), busy = () => traffic.cars.some(o => { const dx = o.x - m.n.x, dz = o.z - m.n.z, q = Math.hypot(dx, dz), inb = dx * -Math.sin(o.h) + dz * -Math.cos(o.h) < 0; if (round) return q < 30 && o.v > .5 && (q < 17 || (inb && q < 24 && false)); if (q > 48) return false; const al = -Math.sin(o.h) * m.a.x - Math.cos(o.h) * m.a.z; if (m.n.control === 'light') return m.turn === 'left' && inb && al < -.9; return !!signFor(m.n, m.a) && (inb || q < 12) && Math.abs(al) < .5; });
        const ls = m.n.control === 'light' ? lightState(m.n, m.a, e.lt) : 'green'; if (ls !== 'green' && !(ls === 'yellow' && d < v * v / 5)) stop = Math.min(stop, d); if (signFor(m.n, m.a) === 'stop' && !e.ms.stopped) stop = Math.min(stop, d); if (d < 16 && busy()) stop = Math.min(stop, d);
      }
    }
    for (const p of peds.cross) { const a = (PED_X - c.x) * c.fwd.x; if (Math.abs(c.z) < 6 && a > 3 && a < 45 && p.road) stop = Math.min(stop, a - 5.5); }
    for (let a = 3; a < 30; a += 1.5) { const p = ROUTE.at(e.s + a, {}); if (traffic.cars.some(o => [-1.4, 0, 1.4].some(k => Math.hypot(o.x - Math.sin(o.h) * k - p.x, o.z - Math.cos(o.h) * k - p.z) < 1.8))) { stop = Math.min(stop, a - 4.2); break; } }
    pursue(); if (stop < 99) { if (stop < .5) { halt(); return; } cap(stop - .4, 0); } go(vt);
  };
}
window.runPilot = (max = 900) => { const s = window.sim; s.freeze = true; window.speechSynthesis.speak = () => {}; s.begin('train', true); s.auto = pilot(); const log = []; let n = 0, lastN = 0, t0 = performance.now(); while (s.state === 'run' && n++ < max * 60) { s.step(1 / 60); if (s.exam.errors.length > lastN) { const e = s.exam.errors[lastN++]; log.push(`${e.t.toFixed(1)} ${e.code} x${s.car.x.toFixed(1)} z${s.car.z.toFixed(1)} v${s.car.v.toFixed(1)} g${s.car.gear} s${s.exam.s.toFixed(0)}`); } } const c = s.car; return { state: s.state, simT: s.exam.t, ms: performance.now() - t0, mi: s.exam.mi, sub: s.exam.sub, stage: s.exam.stage, pos: [c.x, c.z, c.h, c.v, c.gear, c.on, c.rpm, c.clutch, c.handbrake], maxV: s.exam.maxV, log: log.slice(0, 14), park: s.exam.sub }; };
