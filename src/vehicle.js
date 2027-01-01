// Arac fizigi: motor - debriyaj - sanziman - tekerlek zinciri ve bisiklet modeli.
import { groundH, slopeZ, curbDepth, CURB_H } from './map.js';

export const SPEC = { mass: 1150, wheelbase: 2.55, rw: 0.30, len: 4.06, width: 1.74, rear: 1.28, final: 4.07, maxSteer: 0.63, wheelTurns: 540 };
const RATIO = { R: -3.55, N: 0, 1: 3.73, 2: 2.05, 3: 1.36, 4: 1.03, 5: 0.82 };
const RPM = 60 / (2 * Math.PI), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TORQUE = [[0, 40], [800, 82], [1500, 108], [2500, 124], [3600, 132], [4800, 124], [5800, 105], [6500, 60], [6800, 0]];
function torqueAt(rpm) {
  for (let i = 1; i < TORQUE.length; i++) if (rpm <= TORQUE[i][0]) {
    const [a, ta] = TORQUE[i - 1], [b, tb] = TORQUE[i]; return ta + (tb - ta) * (rpm - a) / (b - a);
  }
  return 0;
}
// Debriyaj kavramasi: pedal 0.70'te kavramaya baslar, 0.28'de tam kavrar
export const BITE = [0.70, 0.28];
export const clutchEngage = p => Math.pow(clamp((BITE[0] - p) / (BITE[0] - BITE[1]), 0, 1), 1.6);

export class Vehicle {
  constructor() { this.reset({ x: 0, z: 0, dir: { x: 0, z: -1 } }); }

  reset({ x, z, dir }, keep = false) {
    this.h = Math.atan2(-dir.x, -dir.z);
    this.x = x; this.z = z; this.v = 0; this.acc = 0; this.yawRate = 0;
    if (!keep) {
      this.on = false; this.w = 0; this.gear = 'N';
      this.handbrake = true; this.belt = false; this.seat = false; this.lights = false; this.signal = null; this.hazard = false; this.cranking = 0;
    }
    this.gas = 0; this.brake = 0; this.clutch = 0; this.steer = 0;
    this.pitch = 0; this.roll = 0; this.pv = 0; this.rv = 0; this.y = groundH(z); this.grade = 0; this.wheelSpin = 0; this.curb = 0;
    this.odo = 0; this.sigArmed = false;
    this.events = [];
  }
  get rpm() { return this.w * RPM; }
  get kmh() { return Math.abs(this.v) * 3.6; }
  get fwd() { return { x: -Math.sin(this.h), z: -Math.cos(this.h) }; }
  get right() { return { x: Math.cos(this.h), z: -Math.sin(this.h) }; }
  local(lx, lz) { const f = this.fwd, r = this.right; return { x: this.x + r.x * lx - f.x * lz, z: this.z + r.z * lx - f.z * lz }; }
  emit(type, data) { this.events.push({ type, data }); }

  shift(g) {
    if (g === this.gear) return;
    if (g !== 'N' && this.clutch < 0.6 && (this.on || Math.abs(this.v) > 0.5)) { this.emit('grind'); return; }
    if ((g === 'R' && this.v > 0.6) || (g !== 'R' && g !== 'N' && this.v < -0.6)) { this.emit('grind'); return; }
    this.gear = g; this.emit('shift', g);
  }
  setSignal(s) { this.signal = this.signal === s ? null : s; this.sigArmed = false; this.emit('stalk'); }

  update(dt, starter) {
    // Mars
    if (starter && !this.on) {
      this.cranking += dt;
      const free = this.gear === 'N' || clutchEngage(this.clutch) < 0.05;
      if (!free) { this.v += (RATIO[this.gear] > 0 ? 1 : -1) * dt * 1.2; if (this.cranking - dt <= 0) this.emit('crankInGear'); }
      if (free && this.cranking > 0.7) { this.on = true; this.w = 1100 / RPM; this.emit('started'); }
    } else {
      if (starter && this.on && this.cranking === 0) { this.emit('crankWhileOn'); this.cranking = 0.001; }
      if (starter && this.on) this.cranking += dt; else this.cranking = 0;
      if (this.cranking > 2.5 && !this._long) { this._long = true; this.emit('longCrank'); }
      if (!starter) this._long = false;
    }

    const n = Math.max(1, Math.ceil(dt * 800)), h = dt / n, v0 = this.v;
    const ratio = RATIO[this.gear] * SPEC.final, cap = clutchEngage(this.clutch) * 240;
    const f = this.fwd; this.grade = slopeZ(this.z) * f.z; // ileri yondeki egim
    const sin = this.grade / Math.hypot(1, this.grade);
    const fold = Math.max(0, this.curb) * 2500;
    for (let i = 0; i < n; i++) {
      let Te = 0; const rpm = this.w * RPM;
      if (this.on) {
        Te = this.gas * torqueAt(rpm) * (1 + 0.1 * (1 - this.gas)) + (1 - this.gas) * clamp((850 - rpm) * 0.28, 0, 46) - (9 + 0.035 * this.w) * (1 - this.gas * 0.6) * (rpm > 820 ? 1 : 0.3);
        if (rpm > 6500) Te = -30;
      } else Te = this.w > 0 ? -25 : 0;
      let Tc = 0;
      if (ratio) { const wc = this.v / SPEC.rw * ratio; Tc = cap * clamp((this.w - wc) / 7, -1, 1); if (!this.on && this.w <= 0.5) { Tc = -cap * clamp(wc / 7, -1, 1) ; } }
      this.w = Math.max(0, this.w + (Te - Tc) / 0.16 * h);
      if (this.on && this.w * RPM < 430) { this.on = false; this.w = 0; this.emit('stall'); }

      const drive = Tc * ratio * 0.92 / SPEC.rw;
      const push = drive - SPEC.mass * 9.81 * sin - 0.42 * this.v * Math.abs(this.v);
      const hold = this.brake * 9800 + (this.handbrake ? 4200 : 0) + 150 + fold;
      if (Math.abs(this.v) < 0.03 && Math.abs(push) <= hold) this.v = 0;
      else {
        this.v += push / SPEC.mass * h;
        const dv = hold / SPEC.mass * h;
        this.v = Math.abs(this.v) <= dv ? 0 : this.v - Math.sign(this.v) * dv;
      }
    }
    const a = (this.v - v0) / Math.max(dt, 1e-4);
    this.acc += (a - this.acc) * Math.min(1, dt * 14);

    // Yanal: arka aks referansli bisiklet modeli, hizla artan alt kayma
    const delta = this.steer * SPEC.maxSteer;
    let yaw = -this.v * Math.tan(delta) / SPEC.wheelbase / (1 + 0.0028 * this.v * this.v);
    const lim = 7.2 / Math.max(Math.abs(this.v), 1); yaw = clamp(yaw, -lim, lim);
    this.yawRate = yaw;
    const rx = this.x - f.x * SPEC.rear, rz = this.z - f.z * SPEC.rear, hm = this.h + yaw * dt / 2;
    const nx = rx - Math.sin(hm) * this.v * dt, nz = rz - Math.cos(hm) * this.v * dt;
    this.h += yaw * dt; const f2 = this.fwd;
    this.x = nx + f2.x * SPEC.rear; this.z = nz + f2.z * SPEC.rear;
    this.wheelSpin += this.v / SPEC.rw * dt; this.odo += Math.abs(this.v) * dt;

    // Govde yaylanmasi
    const pT = -this.acc * 0.0055, rT = clamp(this.v * yaw, -8, 8) * 0.0065;
    this.pv += ((pT - this.pitch) * 90 - this.pv * 11) * dt; this.pitch += this.pv * dt;
    this.rv += ((rT - this.roll) * 90 - this.rv * 11) * dt; this.roll += this.rv * dt;

    // Kaldirim
    let c = -9; for (const [lx, lz] of [[-.8, -1.27], [.8, -1.27], [-.8, 1.28], [.8, 1.28]]) { const p = this.local(lx, lz); c = Math.max(c, curbDepth(p.x, p.z)); }
    if (c > 0 && this.curb <= 0) this.emit('curb'); this.curb = c;
    const yT = groundH(this.z) + (c > 0 ? CURB_H * 0.6 : 0); this.y += (yT - this.y) * Math.min(1, dt * 18);

    // Sinyal kolu, direksiyon toplaninca kendiliginden kapanir
    if (this.signal) {
      const s = this.signal === 'left' ? -this.steer : this.steer;
      if (s > 0.28) this.sigArmed = true; else if (this.sigArmed && s < 0.06) { this.signal = null; this.sigArmed = false; this.emit('stalk'); }
    }
  }
}
