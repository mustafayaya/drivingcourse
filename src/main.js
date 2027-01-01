import * as THREE from 'three';
import { buildWorld } from './world.js';
import { PlayerCar, parkedCars } from './car.js';
import { Vehicle } from './vehicle.js';
import { Controls } from './input.js';
import { Traffic, Pedestrians } from './traffic.js';
import { Exam } from './exam.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Quiz } from './quiz.js';
import { setEnv } from './carmat.js';
import { START, groundH } from './map.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('dev') });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .08, 1000);
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

const world = buildWorld(scene, renderer); const updateParked = parkedCars(scene, world.parked, groundH);
const car = new Vehicle(), ctl = new Controls(), view = new PlayerCar(scene), traffic = new Traffic(scene), peds = new Pedestrians(scene), snd = new Sound(), ui = new UI();
let quiz = null, exam = null, state = 'menu', time = 0, camMode = 'cockpit', look = { yaw: 0, pitch: 0, dy: 0, dp: 0, back: 0 }, zoom = 0, blinkOn = false, blinkT = 0, shake = 0, auto = null;

function begin(mode, drive = false) { // drive: sorulari atla
  car.reset(START); traffic.reset(); peds.reset(); look.dy = look.dp = 0; camMode = 'cockpit'; snd.start();
  exam = new Exam(car, traffic, peds, world, mode, {
    error: (e, sc) => { ui.error(e, sc, exam.errors); snd.tone(e.color === 'red' ? 180 : 300, .35, .16, 'sawtooth'); },
    finish: r => { state = 'result'; quiz?.close(); quiz = null; ui.quiz(null); ctl.enabled = false; ui.hud(false); ui.result(r, mode); snd.say(mode === 'train' ? 'Antrenman tamamlandı.' : r.completed && r.pass ? 'Tebrikler, sınavı geçtiniz.' : 'Sınavı geçemediniz.'); },
    say: t => { snd.say(t); ui.caption = [t, time + 6]; }, praise: t => ui.toast(t), toast: t => ui.toast(t), warn: (t, d) => ui.toast(t, d, '#a9b5bf'), hint: t => { ui.tip = [t, time + 2]; }, bump: v => { shake = Math.min(1, v * .2); snd.burst(.3, Math.min(1.5, .3 + v * .15), 300); },
  });
  ui.clear(); ui.score({ points: 100, n: { red: 0, yellow: 0, blue: 0 } }, []); ui.show(null); ui.hud(true); state = 'run'; ctl.enabled = true; ctl.take(); document.activeElement?.blur(); endQuiz(); if (!drive) ask();
}
// I. Bolum: arac bilgisi sorulari, surusten once
function ask() {
  quiz = new Quiz(view, {
    fail: no => exam.fail('info' + no), ask: t => snd.say(t), fade: () => { const f = $('fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); },
    sound: k => k === 'ok' ? snd.tone(880, .09, .12, 'sine') : snd.burst(.25, .9, /dome/.test(k) ? 2200 : 420),
    done: () => { const n = quiz.wrong; endQuiz(); ui.toast('Araç bilgisi bitti', n ? `${n} mavi hata. Şimdi sürüşe geçiyoruz.` : 'Hepsi doğru. Şimdi sürüşe geçiyoruz.'); },
  });
}
function endQuiz() { quiz?.close(); quiz = null; view.open.hood = view.open.hatch = 0; view.dome = false; ui.quiz(null); ctl.take(); }
$('q-pass').onclick = () => quiz?.answer(null); $('q-skip').onclick = () => endQuiz(); $('q-opts').onclick = e => { const b = e.target.closest('button'); if (b) quiz?.answer(+b.dataset.i); };
const pause = on => { if (on && state !== 'run') return; state = on ? 'pause' : 'run'; ctl.enabled = !on; ctl.take(); ui.show(on ? 'pause' : null); if (on) window.speechSynthesis?.cancel(); };
const menu = () => { state = 'menu'; endQuiz(); ctl.enabled = false; exam = null; car.reset(START); ui.hud(false); ui.show('menu'); };
$('b-exam').onclick = () => begin('exam'); $('b-train').onclick = () => begin('train'); $('b-resume').onclick = () => pause(false); $('b-restart').onclick = $('b-again').onclick = () => begin(exam.mode); $('b-menu').onclick = $('b-home').onclick = menu;
addEventListener('blur', () => { if (!auto) pause(true); }); addEventListener('keydown', e => { if (e.code === 'Escape') state === 'pause' ? pause(false) : pause(true); });
let drag = null; $('gl').addEventListener('pointerdown', e => { if (quiz) { if (state === 'run') quiz.click(e.clientX, e.clientY, innerWidth, innerHeight); return; } drag = [e.clientX, e.clientY]; $('gl').setPointerCapture(e.pointerId); }); $('gl').addEventListener('pointerup', () => drag = null);
$('gl').addEventListener('pointermove', e => { $('gl').style.cursor = quiz?.ready && !quiz.opts && quiz.pick(e.clientX, e.clientY, innerWidth, innerHeight) ? 'pointer' : ''; if (!drag) return; look.dy = Math.max(-2.7, Math.min(2.7, look.dy - (e.clientX - drag[0]) * .005)); look.dp = Math.max(-.9, Math.min(.6, look.dp - (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; look.back = time + 1.6; });

const press = code => {
  const g = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, KeyN: 'N', Digit0: 'N', KeyR: 'R' }[code];
  if (g) car.shift(String(g)); else if (code === 'KeyQ') car.setSignal('left'); else if (code === 'KeyE') car.setSignal('right'); else if (code === 'Space') { car.handbrake = !car.handbrake; snd.burst(.12, .5, 1800); } else if (code === 'KeyK') { car.belt = !car.belt; snd.tone(900, .05, .12); } else if (code === 'KeyO') { car.seat = true; snd.burst(.4, .25, 500); }
  else if (code === 'KeyL') car.lights = !car.lights; else if (code === 'KeyV') camMode = { cockpit: 'chase', chase: 'hood', hood: 'cockpit' }[camMode]; else if (code === 'KeyI' && car.on) { if (Math.abs(car.v) < .1) { car.on = false; car.w = 0; lockStart = true; } }
};
let lockStart = false; const held = { left: 0, right: 0 };

function step(dt) {
  time += dt; if (quiz) { for (const k of ctl.take()) if (quiz.opts && /^Digit[1-3]$/.test(k)) quiz.answer(k.slice(5) - 1); exam.t += dt; quiz.update(dt); peds.update(dt, car); return false; }
  for (const k of ctl.take()) press(k); if (auto) auto(dt); ctl.update(car, dt); const key = ctl.has('KeyI'); if (!key) lockStart = false; const starter = key && !lockStart;
  car.events = []; car.update(dt, starter); traffic.update(dt, time, car, peds.list); peds.update(dt, car);
  for (const e of car.events) { if (e.type === 'shift') snd.burst(.07, .6, 1400); if (e.type === 'grind') { snd.burst(.45, 1.2, 2600); ui.tip = ['Debriyaja basmadan vites geçmez', time + 2]; } if (e.type === 'stall') { shake = .6; ui.tip = ['Motor stop etti. Debriyaja basıp yeniden çalıştırın (I)', time + 4]; } if (e.type === 'curb') { shake = .4; snd.burst(.2, 1, 200); } if (e.type === 'stalk') snd.tick(true); if (e.type === 'started') lockStart = false; }
  // Z / C: dokununca ayna, basili tutunca omuz ustu bakis (Ek-4'te ayri maddeler)
  const L = exam.look, y = look.yaw; for (const [k, s, a] of [['KeyZ', 'left', y], ['KeyC', 'right', -y]]) { held[s] = ctl.has(k) ? held[s] + dt : 0; if (held[s] || a > .7 && a < 2.2) L[s] = exam.t; if (held[s] > .7 || a > 1.25 && a < 2.2) L['s' + s] = exam.t; } if (ctl.has('KeyX')) L.mid = exam.t; if (car.gear === 'R' && ctl.has('KeyB') || Math.abs(y) > 2.2) L.rear = exam.t;
  exam.update(dt, time); const b = car.signal || car.hazard; if (b) { blinkT += dt; const on = blinkT % .72 < .36; if (on !== blinkOn) { blinkOn = on; snd.tick(on); } } else { blinkT = 0; blinkOn = false; } return starter;
}

// Arabalarin boyasi ve cami baslangic sokagini yansitir
function streetEnv() {
  view.root.visible = false; draw(.016); const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.3, 900, rt); cc.position.set(START.x, 1.3, START.z); cc.update(renderer, scene); const pm = new THREE.PMREMGenerator(renderer); setEnv(pm.fromCubemap(rt.texture).texture); rt.dispose(); view.root.visible = true;
}
const V = new THREE.Vector3(), cp = new THREE.Vector3(40, 9, 30), ct = new THREE.Vector3();
function camera(dt) {
  const k = 1 - Math.exp(-dt * 9); cam.near = .08;
  if (quiz) return quiz.camera(cam, dt);
  if (state === 'menu') { const a = Math.sin(time * .12) * .35 - .55; cam.position.set(START.x + Math.cos(a) * 6.6, 1.25, START.z + Math.sin(a) * 6.6); cam.lookAt(START.x - .2, .72, START.z); cam.fov = 46; cam.updateProjectionMatrix(); return; }
  if (!drag && time > look.back) { look.dy *= 1 - k * .5; look.dp *= 1 - k * .5; } const gl = ctl.has('KeyZ') ? held.left > .6 ? 1.5 : .82 : ctl.has('KeyC') ? held.right > .6 ? -1.55 : -1.02 : ctl.has('KeyX') ? -.5 : car.gear === 'R' && ctl.has('KeyB') ? 2.6 : 0;
  look.yaw += (gl + look.dy - look.yaw) * k; look.pitch += ((ctl.has('KeyX') ? .16 : gl ? -.10 : 0) + look.dp - look.pitch) * k; zoom += ((ctl.has('KeyX') ? 1 : 0) - zoom) * k; shake *= 1 - k * .5; view.root.updateMatrixWorld(true);
  const f = car.fwd; cam.fov = Math.max(62, 114.6 * Math.atan(1.02 / cam.aspect)) - zoom * 30; if (camMode === 'chase') { const a = car.h + look.yaw, y = groundH(car.z); V.set(car.x + Math.sin(a) * 6.4, y + 2.5, car.z + Math.cos(a) * 6.4); cp.distanceTo(V) > 15 ? cp.copy(V) : cp.lerp(V, 1 - Math.exp(-dt * 7)); cam.position.copy(cp); cam.lookAt(car.x + f.x * 2, y + .95, car.z + f.z * 2); cam.fov = 52; }
  else { camMode === 'hood' ? V.set(0, 1.2, -.9) : V.copy(view.eye); V.x += -Math.sin(look.yaw) * .05 * (camMode === 'cockpit'); V.y += Math.sin(time * 60) * shake * .012; view.body.localToWorld(V); cam.position.copy(V); cam.quaternion.setFromRotationMatrix(view.body.matrixWorld); cam.rotateY(look.yaw); cam.rotateX(look.pitch - .075 + car.acc * .0012); }
  cam.updateProjectionMatrix();
}
function draw(dt, starter) {
  view.update(car, dt, blinkOn, time); traffic.render(time); camera(dt); const inside = quiz ? quiz.inside : state !== 'menu' && camMode === 'cockpit'; for (const m of view.panes) m.visible = !inside; world.update(time, car.x, car.z, cam.position); updateParked(car.x, car.z); scene.updateMatrixWorld();
  if (quiz) ui.quiz(quiz, exam.mode === 'train'); else if (state !== 'menu') { const st = exam.status(); ui.update(car, st, blinkOn, exam.s); ui.hint(ui.tip && ui.tip[1] > time ? ui.tip[0] : ui.caption && ui.caption[1] > time ? ui.caption[0] : ''); if (inside && performance.now() - (view.navT || 0) > 120) { view.navT = performance.now(); ui.drawMap(view.nav.getContext('2d'), 384, 224, car, exam.s, 1.7); view.nt.needsUpdate = true; } }
  renderer.toneMappingExposure = .82 * (quiz ? quiz.exposure : 1); renderer.render(scene, cam); view.renderMirrors(renderer, scene, inside); snd.update(car, starter, ctl.has('KeyH'), state === 'run');
}
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); if (window.sim?.freeze) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; let st = false; if (state === 'run') st = step(dt); else if (state === 'menu') { time += dt; traffic.update(dt, time, car, peds.list); peds.update(dt, car); } draw(dt, st); }
menu(); streetEnv(); draw(.016); $('load').remove(); requestAnimationFrame(frame);

// Test kancasi: ?dev ile acilir
if (new URLSearchParams(location.search).has('dev')) { import('./dev.js'); window.sim = { car, ctl, traffic, peds, world, view, renderer, scene, cam, begin, step, draw, press, get exam() { return exam; }, get quiz() { return quiz; }, get state() { return state; }, set auto(f) { auto = f; }, set cam_(m) { camMode = m; }, look }; }
