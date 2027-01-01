import { ROUTE, X, Z, HALF, BOUND, RB } from './map.js';
import { LIM, COLOR_TR } from './rules.js';
import { INFO } from './quiz.js';
const $ = id => document.getElementById(id), C = { red: '#ff5a5f', yellow: '#ffb81c', blue: '#4b9bf0' };
const esc = k => `<kbd>${k.split(' ').map(x => `<i>${x}</i>`).join('')}</kbd>`, mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ICON = {
  straight: '<path d="M32 58V14M16 28 32 11l16 17"/>', left: '<path d="M44 58V30q0-8-8-8H14M26 8 11 22l15 14"/>', right: '<path d="M20 58V30q0-8 8-8h22M38 8l15 14-15 14"/>',
  round: '<path d="M32 60V46a14 14 0 1 1 9-3M14 60"/><path d="M30 46 32 46M41 43 54 46M46 36l11 10-12 9"/>', hill: '<path d="M6 54H58V20ZM14 34 34 20M24 18l11 1-4 11"/>', pull: '<path d="M20 58V40q0-10 10-14l12-6M32 10l15 8-7 16M56 6V58"/>', back: '<path d="M32 6V48M16 36l16 17 16-17"/>',
  park: '<path d="M22 56V10H36a13 13 0 0 1 0 27H22"/>', go: '<path d="M14 58V44q0-8 8-10l8-3q8-3 8-11V10M24 22 38 8l14 14"/>', prep: '<circle cx="32" cy="32" r="23"/><path d="M9 30H24M40 30H55M32 40V55"/><circle cx="32" cy="32" r="5"/>',
};
const KEYS = [['Gaz / fren', 'W S'], ['Debriyaj (basılı tut)', 'Shift'], ['Debriyajı kavramada sabitle', 'F'], ['Direksiyon', 'A D'], ['Vites', '1–5 R N'], ['El freni', 'Boşluk'], ['Kontak', 'I'], ['Sol / sağ sinyal', 'Q E'], ['Sol / sağ ayna (dokun)', 'Z C'], ['Omuz üstü bakış (basılı tut)', 'Z C'], ['Geri viteste arkaya bak', 'B'], ['İç ayna', 'X'], ['Kemer', 'K'], ['Koltuk ve ayna ayarı', 'O'], ['Far / korna', 'L H'], ['Kamera', 'V'], ['Etrafa bak', 'Fare'], ['Duraklat', 'Esc']];

export class UI {
  constructor() {
    const dl = `<dl>${KEYS.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`; $('keys').innerHTML = dl; $('keys2').innerHTML = dl;
    const G = { 1: [12, 12], 2: [12, 54], 3: [36, 12], 4: [36, 54], 5: [60, 12], R: [60, 54], N: [36, 33] }; this.G = G; $('gate').querySelector('g').innerHTML = `<circle r="8" cx="36" cy="33"/>` + Object.entries(G).map(([k, [x, y]]) => `<text data-g="${k}" x="${x}" y="${y + 5}">${k}</text>`).join('');
    this.base = document.createElement('canvas'); this.base.width = 1100; this.base.height = 1100; const g = this.base.getContext('2d'); g.setTransform(2, 0, 0, 2, 220 + 20, 860 + 20); g.fillStyle = '#39424a'; g.fillRect(-200, -500, 800, 800); g.strokeStyle = '#8c979f'; g.lineWidth = 2 * HALF; for (const z of Z) { g.beginPath(); g.moveTo(BOUND.x0, z); g.lineTo(BOUND.x1, z); g.stroke(); } for (const x of X) { g.beginPath(); g.moveTo(x, BOUND.z0); g.lineTo(x, BOUND.z1); g.stroke(); } g.fillStyle = '#8c979f'; g.beginPath(); g.arc(RB.x, RB.z, RB.R, 0, 7); g.fill(); g.fillStyle = '#39424a'; g.beginPath(); g.arc(RB.x, RB.z, RB.island, 0, 7); g.fill();
    this.cache = {};
  }
  show(id) { for (const k of ['menu', 'pause', 'result']) $(k).hidden = k !== id; }
  hud(on) { $('hud').hidden = !on; }
  set(id, v, f) { if (this.cache[id] === v) return; this.cache[id] = v; f ? f($(id), v) : $(id).textContent = v; }
  toast(title, text = '', color) { const t = $('toast'); t.innerHTML = `<b></b><span></span>`; t.children[0].textContent = title; t.children[1].textContent = text; t.style.setProperty('--c', color || '#37d67a'); t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), 3800); }
  clear() { clearTimeout(this.tt); $('toast').classList.remove('on'); this.tip = this.caption = null; }
  hint(t) { this.set('hint', t || ''); }
  error(e, sc, errors) { this.toast(e.title, `${e.tip} ${COLOR_TR[e.color]} (Ek-4 ${e.ref})${e.cost ? `, −${e.cost} puan` : ''}`, C[e.color]); this.score(sc, errors); }
  score(sc, errors) {
    $('pts').textContent = sc.points; for (const i of document.querySelectorAll('.lim i')) { const k = i.dataset.c; i.innerHTML = Array.from({ length: LIM[k] }, (_, q) => `<u class="${q < sc.n[k] ? 'f' : ''}"></u>`).join(''); }
    $('errs').innerHTML = errors.slice(-4).reverse().map(e => `<li style="--c:${C[e.color]}">${e.title}<b>${e.cost ? '−' + e.cost : ''}</b></li>`).join('');
  }
  update(car, st, blink, route) {
    this.set('sign-i', st.icon, (e, v) => e.innerHTML = ICON[v] || ''); this.set('sign-t', st.title); this.set('sign-d', st.dist === undefined ? '' : st.dist < 3 ? 'Şimdi' : `${st.dist > 30 ? Math.round(st.dist / 10) * 10 : Math.round(st.dist)} m`);
    this.set('tasks', (st.list || []).map(l => `<li class="${l.ok ? 'ok' : ''}">${l.t}${esc(l.k)}</li>`).join(''), (e, v) => e.innerHTML = v);
    for (const k of ['clutch', 'brake', 'gas']) $('p-' + k).querySelector('i').style.transform = `scaleY(${car[k].toFixed(3)})`;
    this.set('kmh', Math.round(car.kmh)); this.set('rpm', Math.round(car.rpm / 50) * 50); $('kmh').parentNode.classList.toggle('over', car.kmh > 52);
    this.set('gate', car.gear, (e, g) => { const c = e.querySelector('circle'); c.setAttribute('cx', this.G[g][0]); c.setAttribute('cy', this.G[g][1]); e.querySelectorAll('text').forEach(t => t.classList.toggle('on', t.dataset.g === g)); });
    $('l-left').className = blink && car.signal === 'left' ? 'g' : ''; $('l-right').className = blink && car.signal === 'right' ? 'g' : ''; $('l-hb').className = car.handbrake ? 'r' : ''; $('l-belt').className = car.belt ? '' : 'r';
    const now = performance.now(); if (now - (this.mt || 0) > 50) { this.mt = now; this.map(car, route); }
  }
  // Arac bilgisi sorulari
  quiz(q, train) {
    $('hud').classList.toggle('asking', !!q); $('quiz').hidden = $('pins').hidden = !q; if (!q) return;
    if (q.dirty) {
      q.dirty = false; $('q-no').textContent = `Araç bilgisi, soru ${q.i + 1} / ${INFO.length}`; $('q-ask').textContent = q.step.ask; $('q-skip').hidden = !train; $('q-pass').disabled = !!q.wait;
      $('q-opts').innerHTML = (q.opts || []).map((o, i) => `<button data-i="${i}" ${q.wait ? 'disabled' : ''} class="${q.opts.show ? o.ok ? 'ok' : o.hit ? 'no' : '' : ''}"><kbd><i>${i + 1}</i></kbd>${o.t}</button>`).join(''); $('q-tip').textContent = q.opts ? '' : q.step.want.length > 1 ? 'İkisini de tıklayın.' : 'Aracın üzerinde tıklayın.';
    }
    const P = q.blend === 1 ? q.pins.map(([id, ok]) => [q.spot(id, innerWidth, innerHeight), ok]).filter(p => p[0]) : []; $('pins').innerHTML = P.map(([s, ok]) => `<div class="${ok ? 'ok' : 'no'}" style="left:${s.x.toFixed(1)}px;top:${s.y.toFixed(1)}px;--r:${Math.min(90, s.r).toFixed(0)}px"><span>${s.name}</span></div>`).join('');
  }
  drawMap(g, w, h, car, s, k) {
    g.save(); g.fillStyle = '#39424a'; g.fillRect(0, 0, w, h); g.translate(w / 2, h * .62); g.scale(k, k); g.rotate(car.h); g.translate(-car.x, -car.z); g.drawImage(this.base, -120, -440, 550, 550);
    g.strokeStyle = '#3f9bff'; g.lineWidth = 3.4; g.lineJoin = 'round'; g.beginPath(); const p = ROUTE.at(s, {}); g.moveTo(p.x, p.z); for (let i = 0; i < ROUTE.p.length; i++) if (ROUTE.s[i] > s && ROUTE.s[i] < s + 330) g.lineTo(ROUTE.p[i].x, ROUTE.p[i].z); g.stroke(); g.restore();
    g.save(); g.translate(w / 2, h * .62); g.fillStyle = '#fff'; g.strokeStyle = '#10161c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -18); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  map(car, s) { this.drawMap($('map').getContext('2d'), 340, 340, car, s, 2.1); }
  result(r, mode) {
    $('r-title').textContent = r.pass && r.completed ? 'Sınavı geçtiniz' : r.by ? 'Sınav sonlandırıldı' : 'Sınavdan kaldınız'; $('r-sub').textContent = r.by ? `Sınavı bitiren hata: ${r.by.title}.` : r.pass ? 'Güzergâhı ve parkı tamamladınız.' : 'Güzergâh tamamlandı ama puan 70 barajının altında.'; if (mode === 'train') $('r-title').textContent = 'Antrenman tamamlandı';
    $('r-pts').textContent = r.points; $('r-count').innerHTML = Object.keys(LIM).map(k => `<span class="${k}">${r.n[k]} ${COLOR_TR[k].toLocaleLowerCase('tr')}</span>`).join('');
    $('r-list').innerHTML = r.errors.length ? r.errors.map(e => `<li style="--c:${C[e.color]}"><div><b>${e.title}</b><p>${e.tip}</p><p>${COLOR_TR[e.color]}, Ek-4 madde ${e.ref}</p></div><time>${mmss(e.t)}</time></li>`).join('') : `<li style="--c:#37d67a"><div><b>Hatasız sürüş</b><p>${mmss(r.t)} sürede ${Math.round(r.dist)} metre.</p></div></li>`; this.show('result');
  }
}
