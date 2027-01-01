// Yapay zeka trafigi ve yayalar
import * as THREE from 'three';
import { trafficCar, PAINTS } from './car.js';
import { Mesher, rng } from './geo.js';
import { NODES, nodeAt, DIR, rightOf, isEW, LANE, HALF, entryDist, turnPoints, Path, lightState, signFor, groundH, CURB_H, RB, PED_X, STOP, BLOCKS } from './map.js';

const D4 = [DIR.E, DIR.N, DIR.W, DIR.S];
export const next = (n, d) => { const i = n.i + d.x, j = n.j - d.z; return i >= 0 && i < 3 && j >= 0 && j < 3 ? nodeAt(i, j) : null; };
const segment = (a, d, b) => { const r = rightOf(d), e0 = entryDist(a), e1 = entryDist(b); return new Path([{ x: a.x + d.x * e0 + r.x * LANE, z: a.z + d.z * e0 + r.z * LANE }, { x: b.x - d.x * e1 + r.x * LANE, z: b.z - d.z * e1 + r.z * LANE }]); };
const CRUISE = 11.8;

export class Traffic {
  constructor(scene, count = 7) {
    this.scene = scene; this.R = rng(7); this.cars = [];
    for (let k = 0; k < count; k++) { const c = k === 2 || k === 7 ? 0xf0b400 : PAINTS[k % PAINTS.length], v = trafficCar(c, `34 ${'ABCDEFHK'[k % 8]}${'RTZ'[k % 3]} ${100 + k * 77}`); scene.add(v.group); v.group.rotation.order = 'YXZ'; this.cars.push({ vis: v, k }); }
    this.reset();
  }
  reset() {
    this.R = rng(7); for (const n of NODES) n.holder = null;
    const slots = []; for (const n of NODES) for (const d of D4) { const b = next(n, d); if (b) slots.push([n, d, b]); }
    for (const c of this.cars) { const i = (c.k * 7 + 5) % slots.length, [n, d, b] = slots[i]; this.spawn(c, n, d, b, .35 + .3 * this.R()); }
  }
  // Ders baslarken oyuncunun cevresini bosaltir
  clear(x, z, r = 55) {
    const slots = []; for (const n of NODES) for (const d of D4) { const b = next(n, d); if (b) { const m = segment(n, d, b).at(segment(n, d, b).len / 2, {}); if (Math.hypot(m.x - x, m.z - z) > r + 30) slots.push([n, d, b, m]); } }
    for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < r) { const q = slots.find(q => !this.cars.some(o => Math.hypot(o.x - q[3].x, o.z - q[3].z) < 16)); if (!q) continue; for (const n of NODES) if (n.holder === c) n.holder = null; this.spawn(c, q[0], q[1], q[2], .5); }
  }
  spawn(c, n, d, b, frac) { c.items = [{ path: segment(n, d, b), node: b, d }]; c.s = c.items[0].path.len * frac; c.v = 6; c.stuck = 0; c.stopped = false; c.brake = 0; c.spin = 0; this.extend(c); this.pose(c); }
  extend(c) {
    while (c.items.length < 4) {
      const it = c.items[c.items.length - 1], n = it.node; let opts = D4.filter(d => next(n, d) && !(d.x === -it.d.x && d.z === -it.d.z));
      if (n.control === 'light') { const r = rightOf(it.d), o = opts.filter(d => d === it.d || (d.x === r.x && d.z === r.z)); if (o.length) opts = o; }
      const o = opts[Math.floor(this.R() * opts.length)]; c.items.push({ path: new Path(turnPoints(n, it.d, o)), turn: n, a: it.d, d: o, curve: o !== it.d || n.control === 'round' }); const b = next(n, o); c.items.push({ path: segment(n, o, b), node: b, d: o });
    }
  }
  at(c, ahead, out) { let i = 0, s = c.s + ahead; while (i < c.items.length - 1 && s > c.items[i].path.len) s -= c.items[i++].path.len; return c.items[i].path.at(s, out); }
  pose(c) { const p = c.p = this.at(c, 0, c.p), f = this.at(c, 1.2, {}), b = { x: c.px ?? p.x - p.dx, z: c.pz ?? p.z - p.dz }; c.x = p.x; c.z = p.z; const th = Math.atan2(-(f.x - p.x), -(f.z - p.z)); c.h = c.h === undefined || c.fresh !== c.items ? th : c.h + Math.atan2(Math.sin(th - c.h), Math.cos(th - c.h)) * .25; c.fresh = c.items; }

  // Kavsaga girebilir mi? dist: durma noktasina kalan mesafe
  mayEnter(c, n, it, nextTurn, dist, t, player, ped) {
    if (n.control === 'light') {
      const s = lightState(n, it.d, t); if (s === 'yellow') return dist < c.v * c.v / 7; if (s !== 'green') return false;
      return !this.cars.some(o => o !== c && Math.hypot(o.x - n.x, o.z - n.z) < 8 && o.v < 1.5);
    }
    if (n.control === 'round') { // halkada soldan gelen var mi
      const a0 = Math.atan2(it.d.z, -it.d.x), busy = q => { const r = Math.hypot(q.x - n.x, q.z - n.z); if (r > 16.5) return false; let da = a0 - Math.atan2(-(q.z - n.z), q.x - n.x); da = Math.atan2(Math.sin(da), Math.cos(da)); return da > -.75 && da < 1.75; };
      return !this.cars.some(o => o !== c && busy(o)) && !busy(player);
    }
    const sign = signFor(n, it.d); if (n.holder && n.holder !== c) return false; if (Math.hypot(player.x - n.x, player.z - n.z) < 13 && player.v > .3) return false;
    if (sign && n.holder !== c) {
      if (sign === 'stop' && !c.stopped) return false;
      const come = q => { const dx = n.x - q.x, dz = n.z - q.z, mj = isEW(it.d) ? Math.abs(dz) > 9 && Math.abs(dx) < 5 && dz * q.fz > 0 && Math.abs(dz) < 42 : Math.abs(dx) > 9 && Math.abs(dz) < 5 && dx * q.fx > 0 && Math.abs(dx) < 42; return mj; };
      if (this.cars.some(o => o !== c && come({ x: o.x, z: o.z, fx: -Math.sin(o.h), fz: -Math.cos(o.h) }))) return false; const f = player.fwd; if (player.v > 1 && come({ x: player.x, z: player.z, fx: f.x, fz: f.z })) return false;
    }
    return dist < 24;
  }

  update(dt, t, player, peds) {
    const tmp = {}, pc = [1.35, 0, -1.35].map(k => player.local(0, k));
    for (const c of this.cars) {
      const it = c.items[0]; let tv = CRUISE;
      const limit = (d, v1, a = 2.4) => { tv = Math.min(tv, Math.sqrt(Math.max(0, v1 * v1 + 2 * a * Math.max(0, d)))); };
      if (it.turn && it.curve) limit(0, it.turn.control === 'round' ? 6.2 : 4.8);
      if (it.node) { const nt = c.items[1], rem = it.path.len - c.s, sd = rem - (it.node.control === 'round' ? -.8 : 5.4); if (nt.curve) limit(rem, it.node.control === 'round' ? 6.2 : 4.8); if (sd > -2.6) { if (sd < 1.2 && c.v < .3) c.stopped = true; if (sd < 45 && !this.mayEnter(c, it.node, it, nt, sd, t, player)) limit(sd - .3, 0, 2.8); else if (sd < 18 && it.node.control !== 'light' && it.node.control !== 'round') it.node.holder = c; } }
      // Onundeki engel
      const far = Math.min(40, 9 + c.v * 2.2); let gap = 99;
      for (let a = 2.2; a < far && gap > 90; a += 1.5) { const p = this.at(c, a, tmp); for (const o of this.cars) { if (o === c || Math.abs(o.x - p.x) > 5 || Math.abs(o.z - p.z) > 5) continue; const fx = -Math.sin(o.h), fz = -Math.cos(o.h); for (const k of [-1.4, 0, 1.4]) if (Math.hypot(o.x + fx * k - p.x, o.z + fz * k - p.z) < 1.75) { gap = a; break; } } for (const q of pc) if (Math.hypot(q.x - p.x, q.z - p.z) < 1.8) gap = Math.min(gap, a); for (const q of peds) if (q.road && Math.hypot(q.x - p.x, q.z - p.z) < 2.3) gap = Math.min(gap, a - 1.5); }
      if (gap < 90) limit(gap - 4.6, 0, 3);
      const acc = Math.max(-7, Math.min(1.9, (tv - c.v) * 2.5)); c.brake = acc < -.5 || (c.v < .2 && tv < .5) ? 1 : 0; c.v = Math.max(0, c.v + acc * dt); if (tv < .25 && c.v < .5) c.v = 0;
      c.s += c.v * dt; c.spin += c.v * dt / .3; c.stuck = c.v < .2 ? c.stuck + dt : 0;
      while (c.s > c.items[0].path.len) { c.s -= c.items[0].path.len; const done = c.items.shift(); if (done.turn && done.turn.holder === c) done.turn.holder = null; if (done.node) c.stopped = false; this.extend(c); c.fresh = c.items; }
      this.pose(c);
      if (c.stuck > 45 && Math.hypot(c.x - player.x, c.z - player.z) > 90) { for (const n of NODES) if (n.holder === c) n.holder = null; const nn = NODES[Math.floor(this.R() * 9)], d = D4.find(q => next(nn, q)), b = next(nn, d), m = segment(nn, d, b).at(50, {}); if (!this.cars.some(o => Math.hypot(o.x - m.x, o.z - m.z) < 20) && Math.hypot(m.x - player.x, m.z - player.z) > 80) this.spawn(c, nn, d, b, .5); }
    }
  }
  render(t) {
    const blink = t % .8 < .4;
    for (const c of this.cars) {
      const g = c.vis.group, fz = -Math.cos(c.h), a = groundH(c.z + fz * 1.27), b = groundH(c.z - fz * 1.27); g.position.set(c.x, (a + b) / 2, c.z); g.rotation.set(Math.atan2(a - b, 2.54), c.h, 0); c.vis.wheels.forEach(w => w.rotation.x = -c.spin);
      c.vis.tail.emissiveIntensity = c.brake ? 2.4 : .12; const nt = c.items.find((i, k) => i.turn && (k === 0 || c.items[0].path.len - c.s < 35)); let s = null; if (nt && nt.curve) { const r = rightOf(nt.a); s = nt.d.x === r.x && nt.d.z === r.z ? 'R' : nt.d === nt.a ? null : 'L'; if (nt.turn.control === 'round' && s === 'L' && nt !== c.items[0]) s = null; }
      c.vis.L.emissiveIntensity = blink && s === 'L' ? 3 : 0; c.vis.R.emissiveIntensity = blink && s === 'R' ? 3 : 0;
    }
  }
}

// --- Yayalar ---
function person(shirt, pants, hair, skin = 0xd9a583) {
  const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), part = f => { const m = new Mesher(); f(m); const x = m.mesh(M, true); g.add(x); return x; }, S = new THREE.SphereGeometry(.5, 14, 10);
  part(m => { m.add(new THREE.CapsuleGeometry(.17, .36, 4, 12), shirt, 0, 1.17, 0, 0, 0, 0, [1.15, 1, .78]); m.cyl(.05, .06, .1, skin, 0, 1.5, 0); m.add(S, skin, 0, 1.64, 0, 0, 0, 0, [.2, .25, .22]); m.add(S, hair, 0, 1.69, .025, 0, 0, 0, [.225, .2, .225]); m.cyl(.16, .17, .16, pants, 0, .92, 0); });
  const limb = (x, y, f) => { const p = part(f); p.position.set(x, y, 0); return p; };
  const leg = x => limb(x, .9, m => { m.add(new THREE.CapsuleGeometry(.075, .68, 4, 10), pants, 0, -.42, 0); m.box(.1, .08, .24, 0x1d1d1f, 0, -.85, -.05); }), arm = x => limb(x, 1.38, m => { m.add(new THREE.CapsuleGeometry(.05, .46, 4, 8), shirt, 0, -.26, 0); m.add(S, skin, 0, -.58, 0, 0, 0, 0, .1); });
  return { g, l: [leg(-.095), leg(.095)], a: [arm(-.245), arm(.245)] };
}
export class Pedestrians {
  constructor(scene) {
    const cols = [[0xb33a2e, 0x2a3446, 0x2a1c12], [0x2f5d8a, 0x3a3a3c, 0x111], [0xd9c9a8, 0x4a3b30, 0x4a2f1b], [0x3f7a55, 0x23262b, 0x1a1a1a], [0x7a4a86, 0x2b2b30, 0x2c1a10], [0xe2e2de, 0x36506e, 0x0f0f0f]];
    this.list = []; const R = rng(91);
    for (let i = 0; i < 20; i++) { const v = person(...cols[i % 6]); scene.add(v.g); const b = BLOCKS[[5, 6, 9, 10, 4, 7, 1, 2, 13, 14][i % 10]]; this.list.push({ v, b, u: R() * 400, sp: 1 + R() * .5, sgn: R() < .5 ? 1 : -1, ph: R() * 6, road: false }); }
    this.cross = [person(...cols[0]), person(...cols[3])].map((v, i) => { scene.add(v.g); return { v, cross: true, ph: i, road: false, i }; }); this.list.push(...this.cross); this.reset();
  }
  reset() { for (const c of this.cross) { c.state = 'wait'; c.side = c.i ? -1 : 1; c.x = PED_X + (c.i ? .6 : -.5); c.z = c.side * (HALF + .9); c.sp = 1.35; c.road = false; c.cool = 0; } }
  // Oyuncu gecide yaklasinca karsiya gecmeye baslarlar
  update(dt, player) {
    for (const p of this.list) {
      let mv = 1;
      if (p.cross) {
        const f = player.fwd, ahead = (PED_X - player.x) * f.x, near = Math.abs(player.z) < 5 && Math.abs(f.x) > .8 && ahead > 0; p.cool -= dt; mv = 0;
        const ttc = ahead / Math.max(player.v, 2);
        if (p.state === 'wait' && near && p.cool <= 0 && ((ahead < 42 && ahead > 18 && ttc > 2.6) || (ahead <= 18 && ahead > 5 && player.v < .5)) && p.i === (f.x > 0 ? 0 : 1)) p.state = 'go';
        if (p.state === 'go') { mv = 1; p.z -= p.side * p.sp * dt; p.h = p.side > 0 ? 0 : Math.PI; if (p.z * p.side < -(HALF + .9)) { p.state = 'wait'; p.side *= -1; p.cool = 40; } } else p.h = p.side > 0 ? 0 : Math.PI;
        p.road = Math.abs(p.z) < HALF;
      } else {
        p.u += p.sp * p.sgn * dt; const b = p.b, i = 2.4, w = b.x1 - b.x0 - 2 * i, l = b.z1 - b.z0 - 2 * i, P = 2 * (w + l); let u = ((p.u % P) + P) % P, dx, dz; if (u < w) { p.x = b.x0 + i + u; p.z = b.z1 - i; dx = 1; dz = 0; } else if ((u -= w) < l) { p.x = b.x1 - i; p.z = b.z1 - i - u; dx = 0; dz = -1; } else if ((u -= l) < w) { p.x = b.x1 - i - u; p.z = b.z0 + i; dx = -1; dz = 0; } else { u -= w; p.x = b.x0 + i; p.z = b.z0 + i + u; dx = 0; dz = 1; } p.h = Math.atan2(-dx * p.sgn, -dz * p.sgn);
        const rd = Math.hypot(p.x - RB.x, p.z - RB.z); if (rd < RB.R + 2) { const k = (RB.R + 2) / rd; p.x = RB.x + (p.x - RB.x) * k; p.z = RB.z + (p.z - RB.z) * k; }
      }
      p.ph += dt * p.sp * 5.4 * mv; const s = Math.sin(p.ph) * .55 * mv, g = p.v.g; g.position.set(p.x, groundH(p.z) + (p.road ? 0 : CURB_H) + Math.abs(Math.cos(p.ph)) * .025 * mv, p.z); g.rotation.y = p.h; p.v.l[0].rotation.x = s; p.v.l[1].rotation.x = -s; p.v.a[0].rotation.x = -s * .8; p.v.a[1].rotation.x = s * .8;
    }
  }
}
