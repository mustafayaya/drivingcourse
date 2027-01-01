// Ortak kucuk parcalar: gosterge paneli duzlemi ve kapak simgeleri
import * as THREE from 'three';
import { tex } from './textures.js';

// Gosterge paneli duzlemi: car.js cizer, quiz.js uzerindeki parcalari bulur
export const PANEL = { x: -.36, y: .988, z: -.49, w: .27, h: .0928, rx: -.28 };
const std = o => new THREE.MeshStandardMaterial(o);
// Kapak uzerindeki simgeler (gercek araclardaki gibi)
const ICON = {
  oil: g => { g.beginPath(); g.moveTo(22, 74); g.lineTo(22, 54); g.lineTo(44, 54); g.lineTo(70, 60); g.lineTo(104, 44); g.lineTo(80, 82); g.lineTo(34, 82); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(34, 54); g.lineTo(34, 44); g.lineTo(52, 44); g.stroke(); g.beginPath(); g.arc(106, 64, 5, 0, 7); g.fill(); },
  wash: g => { g.beginPath(); g.moveTo(20, 92); g.lineTo(32, 52); g.quadraticCurveTo(64, 34, 96, 52); g.lineTo(108, 92); g.quadraticCurveTo(64, 76, 20, 92); g.stroke(); g.setLineDash([7, 7]); g.beginPath(); g.moveTo(64, 84); g.lineTo(64, 24); g.moveTo(58, 30); g.quadraticCurveTo(40, 22, 32, 42); g.moveTo(70, 30); g.quadraticCurveTo(88, 22, 96, 42); g.stroke(); },
  temp: g => { g.beginPath(); g.moveTo(64, 22); g.lineTo(64, 74); g.moveTo(64, 30); g.lineTo(80, 30); g.moveTo(64, 44); g.lineTo(80, 44); g.stroke(); g.beginPath(); g.arc(64, 78, 10, 0, 7); g.fill(); g.beginPath(); for (const y of [88, 104]) { g.moveTo(22, y); g.quadraticCurveTo(36, y - 12, 50, y); g.moveTo(78, y); g.quadraticCurveTo(92, y - 12, 106, y); } g.stroke(); },
  brake: g => { g.beginPath(); g.arc(64, 64, 26, 0, 7); g.moveTo(28, 92); g.arc(64, 64, 42, 2.4, 3.9); g.moveTo(94, 34); g.arc(64, 64, 42, -.78, .78); g.stroke(); g.font = '800 38px Arial'; g.textAlign = 'center'; g.fillText('!', 64, 78); },
  hood: g => { g.beginPath(); g.moveTo(16, 84); g.lineTo(30, 66); g.lineTo(52, 62); g.lineTo(66, 62); g.lineTo(84, 64); g.lineTo(112, 72); g.lineTo(112, 88); g.lineTo(16, 88); g.closePath(); g.moveTo(52, 62); g.lineTo(18, 34); g.stroke(); },
  mirror: g => { g.strokeRect(24, 40, 62, 42); g.beginPath(); g.moveTo(86, 62); g.lineTo(106, 76); g.stroke(); },
  gear: g => { g.beginPath(); for (const x of [34, 64, 94]) { g.moveTo(x, 42); g.lineTo(x, 86); } g.moveTo(34, 64); g.lineTo(94, 64); g.stroke(); g.font = '800 24px Arial'; g.textAlign = 'center'; '135'.split('').forEach((t, i) => g.fillText(t, 34 + i * 30, 34)); '24R'.split('').forEach((t, i) => g.fillText(t, 34 + i * 30, 112)); },
};
export const decal = (k, bg, fg, s, round) => new THREE.Mesh(round ? new THREE.CircleGeometry(s, 28) : new THREE.PlaneGeometry(s * 2, s * 2), std({ roughness: .55, map: tex(128, 128, g => { g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.strokeStyle = g.fillStyle = fg; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round'; ICON[k](g); }, { repeat: false }) }));
export const flat = (m, x, y, z, ry = Math.PI) => { m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, y, z); return m; };
