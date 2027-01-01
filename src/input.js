// Klavye -> pedal / direksiyon. Pedallar gercekteki gibi kademeli hareket eder.
import { clutchEngage, SPEC, BITE } from './vehicle.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Controls {
  constructor() {
    this.keys = new Set(); this.pressed = []; this.look = null; this.enabled = false;
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey) return;
      if (this.enabled && !/^(F\d+|Tab)$/.test(e.code)) e.preventDefault();
      if (!e.repeat) { this.keys.add(e.code); this.pressed.push(e.code); }
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  has(...c) { return c.some(k => this.keys.has(k)); }
  take() { const p = this.pressed; this.pressed = []; return p; }

  update(car, dt) {
    const to = (v, t, up, dn) => v < t ? Math.min(t, v + up * dt) : Math.max(t, v - dn * dt);
    const gas = this.has('KeyW', 'ArrowUp'), brake = this.has('KeyS', 'ArrowDown');
    this.gasT = gas ? (this.gasT || 0) + dt : 0; this.brT = brake ? (this.brT || 0) + dt : 0;
    car.gas = to(car.gas, gas ? clamp(0.42 + (this.gasT - 0.9) * 0.45, 0.42, 1) : 0, 1.5, 4);
    car.brake = to(car.brake, brake ? clamp(0.38 + (this.brT - 0.5) * 0.8, 0.38, 1) : 0, 2.2, 5);

    if (this.has('ShiftLeft', 'ShiftRight')) car.clutch = Math.min(1, car.clutch + 6 * dt);
    else if (!this.has('KeyF')) {
      const biting = car.gear !== 'N' && car.clutch < BITE[0] + 0.02 && car.clutch > BITE[1] && Math.abs(car.v) < 4;
      car.clutch = Math.max(0, car.clutch - (biting ? 0.34 : 2.4) * dt);
    }

    // Direksiyon: hizlandikca yavaslar ve sinirlanir; birakinca arac giderken toplar
    const v = Math.abs(car.v), dir = (this.has('KeyD', 'ArrowRight') ? 1 : 0) - (this.has('KeyA', 'ArrowLeft') ? 1 : 0);
    const max = clamp(Math.atan(SPEC.wheelbase * 5.5 / Math.max(v * v, 1)) * (1 + 0.0028 * v * v) / SPEC.maxSteer, 0.05, 1);
    if (dir) { const rate = (Math.sign(car.steer) === -dir ? 1.9 : 1) * 1.05 / (1 + v * 0.11); car.steer = clamp(car.steer + dir * rate * dt, -max, max); }
    else car.steer = to(car.steer, 0, Math.min(1.7, v * 0.28), Math.min(1.7, v * 0.28));
  }
}
export { clutchEngage };
