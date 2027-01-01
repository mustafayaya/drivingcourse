// Klavye ve ekrandaki buyuk dugmeler ayni tuslara baglidir: oklar, fren, gaz.
const MAP = { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight', Space: 'ArrowDown' };
// Dugmelerdeki tus harfleri: F klavye gibi farkli dizilimlerde o tusun gercek harfi yazilir
addEventListener('keydown', () => document.body.classList.add('kbd'), { once: true });
navigator.keyboard?.getLayoutMap?.().then(m => { for (const el of document.querySelectorAll('[data-cap]')) { const l = m.get('Key' + el.dataset.cap); if (l) el.dataset.cap = l.toLocaleUpperCase('tr'); } }).catch(() => {});
export class Controls {
  constructor() {
    this.keys = new Set(); this.pressed = []; this.enabled = false; const code = e => MAP[e.code] || e.code;
    addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = code(e); if (this.enabled && /^(Arrow|Key)/.test(k)) e.preventDefault(); if (!e.repeat) { this.keys.add(k); this.pressed.push(k); } });
    addEventListener('keyup', e => this.keys.delete(code(e))); addEventListener('blur', () => this.clear());
    addEventListener('contextmenu', e => { if (this.enabled) e.preventDefault(); });
  }
  // data-key tasiyan dugme: basili tutuldugu surece tus basili sayilir
  bind(el) {
    const k = el.dataset.key, up = () => { this.keys.delete(k); el.classList.remove('down'); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); this.keys.add(k); this.pressed.push(k); el.classList.add('down'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, up);
  }
  clear() { this.keys.clear(); }
  has(k) { return this.keys.has(k); }
  get dir() { return (this.has('ArrowRight') ? 1 : 0) - (this.has('ArrowLeft') ? 1 : 0); }
  take() { const p = this.pressed; this.pressed = []; return p; }
  update(car, dt) {
    const to = (v, t, up, dn) => v < t ? Math.min(t, v + up * dt) : Math.max(t, v - dn * dt);
    car.gas = to(car.gas, this.has('ArrowUp') && !this.has('ArrowDown') ? 1 : 0, 2, 5); car.brake = to(car.brake, this.has('ArrowDown') ? 1 : 0, 3.5, 6);
  }
}
