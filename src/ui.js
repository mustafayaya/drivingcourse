import { LESSONS } from './lessons.js';
const $ = id => document.getElementById(id), STORE = 'minik-surucu';
// Okumayi yeni ogrenenler icin her yonergenin resmi var
const P = (d, x = '') => `<path d="${d}"/>${x}`, lamp = '<rect x="20" y="4" width="24" height="56" rx="8"/><circle cx="32" cy="15" r="5" fill="#ff4b4b" stroke="none"/><circle cx="32" cy="32" r="5" fill="#ffc21a" stroke="none"/><circle cx="32" cy="49" r="5" fill="#2fd072" stroke="none"/>';
const one = n => '<rect x="18" y="3" width="28" height="58" rx="9" fill="#10161c" stroke-width="4"/>' + ['#ff4b4b', '#ffc21a', '#2fd072'].map((c, i) => `<circle cx="32" cy="${15 + i * 17}" r="7" fill="${i === n ? c : '#3b4650'}" stroke="none"/>`).join('');
export const ICON = {
  red: one(0), yellow: one(1), green: one(2),
  wheel: '<circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="6"/><path d="M8.5 29H26M38 29H55.5M32 38V56"/>', pedal: '<rect x="6" y="20" width="22" height="34" rx="6"/><path d="M12 31H22M12 42H22"/><rect x="38" y="10" width="18" height="44" rx="6"/><path d="M43 22H51M43 32H51M43 42H51"/>',
  lane: P('M12 58 24 6M52 58 40 6M32 54V44M32 34V26M32 18V12'), light: lamp, zebra: P('M6 56H58M10 46V34M22 46V34M34 46V34M46 46V34M58 46V34', '<circle cx="32" cy="9" r="5" fill="currentColor"/><path d="M32 16V25M24 21H40"/>'), turn: P('M18 58V34q0-10 10-10h22M38 10l14 14-14 14'), park: P('M22 56V10H36a13 13 0 0 1 0 27H22'), city: P('M6 58V28H24V58M24 58V10H42V58M42 58V34H58V58M4 58H60M31 20H35M31 31H35M31 42H35'),
  go: P('M32 58V10M14 28 32 10l18 18'), stop: '<path d="M21 5H43L59 21V43L43 59H21L5 43V21Z" fill="#e0242f" stroke-width="4"/><text x="32" y="39.500" text-anchor="middle" font-family="Arial" font-weight="800" font-size="20" fill="#fff" stroke="none">DUR</text>', left: P('M58 32H8M26 12 7 32l19 20'), right: P('M6 32H56M38 12l19 20-19 20'), leftSig: '<path d="M30 10 6 32l24 22V41H56V23H30Z" fill="#ffa51f"/>', rightSig: '<path d="M34 10 58 32 34 54V41H8V23H34Z" fill="#ffa51f"/>',
  belt: '<circle cx="32" cy="13" r="8"/><path d="M14 58V40q0-14 18-14t18 14V58M19 31 45 58" /><path d="M36 46l9-4 4 9-9 4Z" fill="currentColor"/>', look: '<path d="M4 32Q32 4 60 32 32 60 4 32Z"/><circle cx="32" cy="32" r="8" fill="currentColor"/>', key: '<circle cx="20" cy="32" r="13"/><path d="M33 32H59V44M48 32V41"/>',
};
const STAR = on => `<svg viewBox="0 0 64 64" class="st${on ? ' on' : ''}"><path d="M32 5l8.3 17.6 19.2 2.5-14.1 13.3 3.6 19.1L32 48.2 15 57.5l3.6-19.1L4.500 25.100l19.200-2.500Z"/></svg>`;

export class UI {
  constructor() { this.cache = {}; try { this.saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { this.saved = {}; } for (const e of document.querySelectorAll('[data-i]')) e.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 64 64" aria-hidden="true">${ICON[e.dataset.i]}</svg>`); }
  save(id, stars) { this.saved[id] = Math.max(this.saved[id] || 0, stars); try { localStorage.setItem(STORE, JSON.stringify(this.saved)); } catch { /* ozel pencere: yildizlar yalnizca acikken kalir */ } }
  show(id) { for (const k of ['menu', 'pause', 'result']) $(k).hidden = k !== id; if (id === 'menu') this.cards(); }
  cards() {
    const next = LESSONS.find(l => !this.saved[l.id]); $('cards').innerHTML = LESSONS.map((l, i) => `<button data-l="${l.id}" class="${l === next ? 'next' : ''}"><svg viewBox="0 0 64 64" aria-hidden="true">${ICON[l.icon]}</svg><b>${i + 1}. ${l.name}</b><span class="stars" role="img" aria-label="${this.saved[l.id] || 0} yıldız">${[1, 2, 3].map(n => STAR(n <= (this.saved[l.id] || 0))).join('')}</span></button>`).join('');
  }
  hud(on, drive, cam) { $('hud').hidden = !on; $('hud').classList.toggle('sigs', !!drive); $('b-cam').hidden = !cam; this.cache = {}; this.say('', 'go'); $('toast').classList.remove('on'); }
  set(id, v, f) { if (this.cache[id] === v) return; this.cache[id] = v; f ? f($(id), v) : $(id).textContent = v; }
  say(text, icon) { $('say').hidden = !text; $('say-t').textContent = text; $('say-i').innerHTML = ICON[icon] || ICON.go; }
  toast(title, text = '', kind = 'good') { const t = $('toast'); t.className = `on ${kind}`; t.innerHTML = '<b></b><span></span>'; t.children[0].textContent = title; t.children[1].textContent = text; clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), kind === 'good' ? 2200 : 4200); }
  // cues: simdi basilacak dugmeler
  drive(car, les, blink) {
    const C = les.cues; for (const [id, k] of [['k-gas', 'gas'], ['k-brake', 'brake'], ['k-left', 'left'], ['k-right', 'right'], ['k-sl', 'sigL'], ['k-sr', 'sigR']]) this.set(id, C.has(k), (e, v) => e.classList.toggle('cue', v));
    this.set('k-sl ', car.signal === 'left' && blink, (_, v) => $('k-sl').classList.toggle('lit', v)); this.set('k-sr ', car.signal === 'right' && blink, (_, v) => $('k-sr').classList.toggle('lit', v));
    this.set('k-belt', les.mode === 'belt', (e, v) => e.hidden = !v); this.set('k-off', les.mode === 'off', (e, v) => e.hidden = !v); this.set('pads', les.mode === 'drive', (_, v) => $('hud').classList.toggle('pads', v));
    this.set('count', les.total ? `${les.got} / ${les.total}` : '', (e, v) => { e.hidden = !v; e.innerHTML = STAR(true) + `<b>${v}</b>`; });
  }
  pins(q) {
    $('pins').hidden = !q; if (!q) return; const h = q.hint, L = [...q.pins]; if (h && !L.some(p => p[1] === 'ok')) L.push([h, 'hint']);
    const s = q.blend === 1 ? L.map(([id, k]) => [q.spot(id, innerWidth, innerHeight), k]).filter(p => p[0]) : []; $('pins').innerHTML = s.map(([s, k]) => `<div class="${k}" style="left:${s.x.toFixed(1)}px;top:${s.y.toFixed(1)}px;--r:${Math.min(245, s.r).toFixed(0)}px">${k === 'hint' ? '' : `<span>${s.name}</span>`}</div>`).join('');
  }
  result(def, r) {
    this.save(def.id, r.stars); $('r-title').textContent = ['', 'Dersi bitirdin!', 'Çok iyi sürdün!', 'Harikasın!'][r.stars]; $('r-stars').innerHTML = [1, 2, 3].map(n => STAR(n <= r.stars)).join('');
    $('r-i').innerHTML = ICON[def.icon]; $('r-learn').textContent = def.learn; $('r-tips').innerHTML = r.tips.slice(0, 2).map(t => `<li><b>${t[0]}.</b> ${t[1]}</li>`).join(''); const last = def === LESSONS.at(-1); $('b-next').hidden = last; this.show('result');
  }
}
