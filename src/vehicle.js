// Cocuklar icin basit arac: otomatik vites, gaz ve fren. Hiz ust siniri ve "ogretmen freni" drive.js ve lessons.js'ten gelir.
import { groundH, slopeZ, curbDepth, CURB_H } from './map.js';

export const SPEC = { wheelbase: 2.55, rw: 0.30, len: 4.06, width: 1.74, rear: 1.28, maxSteer: 0.63, wheelTurns: 540 };
const RPM = 60 / (2 * Math.PI), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BRAKE = 5; // fren pedali sonuna kadar basiliyken yavaslama (m/s2)

export class Vehicle {
  constructor() { this.reset({ x: 0, z: 0, dir: { x: 0, z: -1 } }); }

  reset({ x, z, dir }, keep = false) { // keep: kemer ve motor ayni kalsin
    this.h = Math.atan2(-dir.x, -dir.z); this.x = x; this.z = z; this.v = 0; this.acc = 0; this.yawRate = 0;
    if (!keep) { this.on = false; this.belt = false; this.handbrake = true; this.gear = 'P'; this.lights = false; }
    this.signal = null; this.w = this.on ? 850 / RPM : 0; this.gas = 0; this.brake = 0; this.help = 0; this.cap = 7; this.steer = 0;
    this.pitch = 0; this.roll = 0; this.pv = 0; this.rv = 0; this.y = groundH(z); this.grade = 0; this.wheelSpin = 0; this.curb = 0; this.odo = 0;
  }
  start() { this.on = true; this.handbrake = false; this.gear = 'D'; }
  stop() { this.on = false; this.handbrake = true; this.gear = 'P'; this.signal = null; }
  get rpm() { return this.w * RPM; }
  get kmh() { return this.v * 3.6; }
  get fwd() { return { x: -Math.sin(this.h), z: -Math.cos(this.h) }; }
  get right() { return { x: Math.cos(this.h), z: -Math.sin(this.h) }; }
  local(lx, lz) { const f = this.fwd, r = this.right; return { x: this.x + r.x * lx - f.x * lz, z: this.z + r.z * lx - f.z * lz }; }

  update(dt) {
    const v0 = this.v, f = this.fwd; this.grade = slopeZ(this.z) * f.z;
    // Boyuna: gaz cap'e yaklastikca azalir; cap dusunce arac kendiliginden yavaslar
    let a = 0; const gas = this.on && !this.handbrake && !this.help ? this.gas : 0;
    if (this.v > this.cap + .2) a = -2.4; else if (gas > .05) a = gas * (this.v > 10 ? 1.3 : 2.6) * clamp((this.cap - this.v) / 1.2, 0, 1); else a = -.8;
    a -= this.brake * BRAKE; if (this.help) a = Math.min(a, -this.help); if (this.handbrake) a -= 6;
    this.v = Math.max(0, this.v + a * dt); this.acc += ((this.v - v0) / Math.max(dt, 1e-4) - this.acc) * Math.min(1, dt * 14);
    // Motor sesi icin devir: dort vitesli otomatik gibi
    const g = this.v < 2.6 ? this.v / 2.6 : this.v < 5.2 ? .35 + .65 * (this.v - 2.6) / 2.6 : this.v < 9 ? .4 + .6 * (this.v - 5.2) / 3.8 : .45 + .6 * (this.v - 9) / 7.5, rpm = this.on ? 850 + g * 1100 + gas * 450 : 0; this.w += (rpm / RPM - this.w) * Math.min(1, dt * 5);

    // Yanal: arka aks referansli bisiklet modeli
    const yaw = -this.v * Math.tan(this.steer * SPEC.maxSteer) / SPEC.wheelbase; this.yawRate = yaw;
    const rx = this.x - f.x * SPEC.rear, rz = this.z - f.z * SPEC.rear, hm = this.h + yaw * dt / 2, nx = rx - Math.sin(hm) * this.v * dt, nz = rz - Math.cos(hm) * this.v * dt;
    this.h += yaw * dt; const f2 = this.fwd; this.x = nx + f2.x * SPEC.rear; this.z = nz + f2.z * SPEC.rear; this.wheelSpin += this.v / SPEC.rw * dt; this.odo += this.v * dt;

    // Govde yaylanmasi
    const pT = -this.acc * 0.0055, rT = clamp(this.v * yaw, -8, 8) * 0.0065;
    this.pv += ((pT - this.pitch) * 90 - this.pv * 11) * dt; this.pitch += this.pv * dt; this.rv += ((rT - this.roll) * 90 - this.rv * 11) * dt; this.roll += this.rv * dt;
    let c = -9; for (const [lx, lz] of [[-.8, -1.27], [.8, -1.27], [-.8, 1.28], [.8, 1.28]]) { const p = this.local(lx, lz); c = Math.max(c, curbDepth(p.x, p.z)); } this.curb = c;
    this.y += (groundH(this.z) + (c > 0 ? CURB_H * .6 : 0) - this.y) * Math.min(1, dt * 18);
  }
}
