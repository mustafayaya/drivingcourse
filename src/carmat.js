// Araba malzemeleri; hepsi ortak yansima haritasini (sokagin goruntusu) kullanir
import * as THREE from 'three';
import { tex, normalFrom } from './textures.js';
import { rng } from './geo.js';
import { withAO } from './surf.js';

const all = new Set(); let env = null;
const reg = m => { all.add(m); if (env) m.envMap = env; return m; };
export const std = o => reg(new THREE.MeshStandardMaterial(o)), phys = o => reg(new THREE.MeshPhysicalMaterial(o));
export function setEnv(t) { env = t; for (const m of all) { m.envMap = t; m.needsUpdate = true; } }

const memo = {}, once = (k, f) => memo[k] ||= f();
// Dokular (kabin)
const grainT = () => once('grainT', () => { const r = rng(5), t = tex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const x = r() * w, y = r() * h, s = 1.5 + r() * 3.2, v = 90 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + ox, y + oy, s, s * .7, r() * 3, 0, 7); g.fill(); } } }, { srgb: false }); return normalFrom(t, 1.5); });
const clothT = () => once('clothT', () => tex(128, 128, (g, w, h) => { const r = rng(9), d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x >> 2) + (y >> 2), k = (a % 2 ? (x % 4) / 3 : (y % 4) / 3), v = 150 + 70 * Math.sin(k * Math.PI) + r() * 30, i = (y * w + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }));
const meshT = () => once('meshT', () => tex(256, 256, (g, w, h) => { g.fillStyle = '#020202'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b2f33'; g.lineWidth = 8; const a = 32, b = a * Math.sqrt(3) / 2; for (let j = -1; j < 7; j++) for (let i = -1; i < 9; i++) { const x = i * 32 + (j % 2 ? 16 : 0), y = j * 42.667; g.beginPath(); for (let k = 0; k < 6; k++) { const t = Math.PI / 6 + k * Math.PI / 3; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(t) * 18.5, y + Math.sin(t) * 21.33); } g.closePath(); g.stroke(); } }));
export const MAT = {
  paint: c => phys({ color: c, roughness: .38, metalness: .12, clearcoat: 1, clearcoatRoughness: .035, envMapIntensity: 1 }),
  get trim() { return once('trim', () => std({ vertexColors: true, roughness: .68, metalness: 0, normalMap: grainT(), normalScale: new THREE.Vector2(.25, .25), side: THREE.DoubleSide })); },
  get gloss() { return once('gloss', () => phys({ vertexColors: true, roughness: .12, clearcoat: 1, clearcoatRoughness: .04, side: THREE.DoubleSide })); },
  get chrome() { return once('chrome', () => std({ vertexColors: true, roughness: .13, metalness: 1, envMapIntensity: 1.25, side: THREE.DoubleSide })); },
  get mesh() { return once('mesh', () => std({ map: meshT(), roughness: .45, metalness: .2, side: THREE.DoubleSide })); },
  get wheel() { return once('wheel', () => [std({ vertexColors: true, roughness: .93, side: THREE.DoubleSide }), std({ vertexColors: true, roughness: .30, metalness: .75 })]); },
  get det() { return once('det', () => std({ vertexColors: true, roughness: .45, metalness: .25, side: THREE.DoubleSide })); },
  get well() { return once('well', () => std({ vertexColors: true, roughness: 1, envMapIntensity: .15, side: THREE.DoubleSide })); },
  get lens() { return once('lens', () => phys({ color: 0xffffff, roughness: .03, transparent: true, opacity: .24, envMapIntensity: 1.7, depthWrite: false })); },
  get ball() { return once('ball', () => phys({ color: 0x9fb2c0, roughness: .02, metalness: .1, clearcoat: 1, envMapIntensity: 1.6 })); },
  get glass() { return once('glass', () => phys({ color: 0x0a1012, roughness: .03, transparent: true, opacity: .62, envMapIntensity: 1.3, depthWrite: false })); },
  get wind() { return once('wind', () => phys({ color: 0x0c1416, roughness: .03, transparent: true, opacity: .34, envMapIntensity: 1.3, depthWrite: false })); },
  get darkGlass() { return once('darkGlass', () => phys({ color: 0x0b1113, roughness: .04, envMapIntensity: 1.3, clearcoat: 1, clearcoatRoughness: .02 })); },
  get head() { return once('head', () => std({ color: 0x9aa7b1, roughness: .07, metalness: .7, envMapIntensity: 1.3, emissive: 0xfff4dc, emissiveIntensity: .04 })); },
  get refl() { return once('refl', () => std({ color: 0x8c1014, roughness: .2, emissive: 0x400406 })); },
};
// Kabin malzemeleri: kose renkli, ortam golgeli
const ao = (k, o, f = std) => once('in' + k, () => withAO(f({ vertexColors: true, ...o })));
const V2 = (a, b = a) => new THREE.Vector2(a, b);
export const IN = {
  get soft() { return ao('soft', { envMapIntensity: 1.5, roughness: .74, normalMap: grainT(), normalScale: V2(.5), side: THREE.DoubleSide }); },
  get hard() { return ao('hard', { envMapIntensity: 1.5, roughness: .55, normalMap: grainT(), normalScale: V2(.18), side: THREE.DoubleSide }); },
  get gloss() { return ao('gloss', { roughness: .14, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide }, phys); },
  get satin() { return ao('satin', { roughness: .30, metalness: .9, envMapIntensity: 1.1, side: THREE.DoubleSide }); },
  get cloth() { return ao('cloth', { envMapIntensity: 1.7, roughness: .96, map: clothT(), side: THREE.DoubleSide }); },
  get leather() { return ao('leather', { envMapIntensity: 1.5, roughness: .56, normalMap: grainT(), normalScale: V2(.35), side: THREE.DoubleSide }); },
  get liner() { return ao('liner', { envMapIntensity: 2.1, roughness: 1, normalMap: grainT(), normalScale: V2(.5), side: THREE.DoubleSide }); },
  get carpet() { return ao('carpet', { envMapIntensity: 1.5, roughness: 1, map: clothT(), side: THREE.DoubleSide }); },
};
