// Motor sesi, zil sesleri ve sesli anlatim
export class Sound {
  constructor() { this.muted = false; }
  start() {
    if (this.ac) return this.ac.resume(); const a = this.ac = new AudioContext(), G = (v, to) => { const g = a.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.out = G(.55, a.destination); const n = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = b * .96 + (Math.random() * 2 - 1) * .2; d[i] = b; } this.nb = n;
    this.lp = a.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = .6; this.eg = G(0, this.out); this.lp.connect(this.eg);
    this.osc = [[.5, 'sawtooth', .34], [1, 'sawtooth', .42], [2, 'triangle', .22], [.25, 'sine', .30]].map(([m, t, v]) => { const o = a.createOscillator(); o.type = t; o.connect(G(v, this.lp)); o.start(); return [o, m]; });
    const noise = (type, f) => { const s = a.createBufferSource(); s.buffer = n; s.loop = true; const q = a.createBiquadFilter(); q.type = type; q.frequency.value = f; const g = G(0, this.out); s.connect(q).connect(g); s.start(); return g; };
    this.road = noise('lowpass', 420); this.intake = noise('bandpass', 900);
  }
  tone(f, len, v = .2, type = 'square') { if (!this.ac) return; const a = this.ac, o = a.createOscillator(), g = a.createGain(), t = a.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(this.out); o.start(); o.stop(t + len); }
  burst(len, v, f = 800) { if (!this.ac) return; const a = this.ac, s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = this.nb; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(q).connect(g).connect(this.out); s.start(0, Math.random()); s.stop(t + len); }
  update(car, active) {
    if (!this.ac) return; const t = this.ac.currentTime, S = (p, v, k = .04) => p.setTargetAtTime(v, t, k), rpm = Math.max(300, car.rpm), f = rpm / 30, on = active && !this.muted;
    S(this.out.gain, on ? .55 : 0); for (const [o, m] of this.osc) S(o.frequency, f * m, .02); S(this.lp.frequency, 180 + rpm * .16 + car.gas * 700); S(this.eg.gain, car.on ? .16 + car.gas * .16 + rpm / 42000 : 0, .05);
    S(this.road.gain, Math.min(.5, car.kmh / 120)); S(this.intake.gain, car.on ? car.gas * rpm / 26000 : 0);
  }
  tick(hi) { this.tone(hi ? 1500 : 1100, .03, .09); }
  chime(up = true) { (up ? [784, 988, 1319] : [587, 494]).forEach((f, i) => setTimeout(() => this.tone(f, .35, .13, 'sine'), i * 90)); }
  // Turkce sesli anlatim. after: suren cumle bitince soyle
  say(text, after = false) {
    const y = window.speechSynthesis; if (this.muted || !y) return; const all = y.getVoices(), v = all.find(v => v.lang.startsWith('tr')); if (all.length && !v) return;
    if (!after && performance.now() > (this.keep || 0)) y.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'tr-TR'; u.rate = .95; u.pitch = 1.1; if (v) u.voice = v; y.speak(u);
  }
  hush() { window.speechSynthesis?.cancel(); this.keep = 0; }
}
