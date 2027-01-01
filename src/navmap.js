// Orta konsoldaki ekran: yakin cevrenin haritasi
import { X, Z, HALF, BOUND, RB } from './map.js';
export class NavMap {
  constructor() {
    this.base = document.createElement('canvas'); this.base.width = this.base.height = 1100; const g = this.base.getContext('2d'); g.setTransform(2, 0, 0, 2, 240, 880); g.fillStyle = '#39424a'; g.fillRect(-200, -500, 800, 800); g.strokeStyle = '#8c979f'; g.lineWidth = 2 * HALF;
    for (const z of Z) { g.beginPath(); g.moveTo(BOUND.x0, z); g.lineTo(BOUND.x1, z); g.stroke(); } for (const x of X) { g.beginPath(); g.moveTo(x, BOUND.z0); g.lineTo(x, BOUND.z1); g.stroke(); } g.fillStyle = '#8c979f'; g.beginPath(); g.arc(RB.x, RB.z, RB.R, 0, 7); g.fill(); g.fillStyle = '#39424a'; g.beginPath(); g.arc(RB.x, RB.z, RB.island, 0, 7); g.fill();
  }
  draw(g, w, h, car, les) {
    g.save(); g.fillStyle = '#39424a'; g.fillRect(0, 0, w, h); g.translate(w / 2, h * .62); g.scale(1.7, 1.7); g.rotate(car.h); g.translate(-car.x, -car.z); g.drawImage(this.base, -120, -440, 550, 550);
    if (les?.path) { const P = les.path, s = les.s, p = P.at(s, {}); g.strokeStyle = '#3f9bff'; g.lineWidth = 3.6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(p.x, p.z); for (let i = 0; i < P.p.length; i++) if (P.s[i] > s) g.lineTo(P.p[i].x, P.p[i].z); g.stroke(); } g.restore();
    g.save(); g.translate(w / 2, h * .62); g.fillStyle = '#fff'; g.strokeStyle = '#10161c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
}
