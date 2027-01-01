import * as THREE from 'three';
import { buildWorld } from './world.js';
import { PlayerCar, parkedCars } from './car.js';
import { Vehicle } from './vehicle.js';
import { Controls } from './input.js';
import { Traffic, Pedestrians } from './traffic.js';
import { Lesson, LESSONS } from './lessons.js';
import { Guide } from './guide.js';
import { NavMap } from './navmap.js';
import { Sound } from './audio.js';
import { UI } from './ui.js';
import { Quiz } from './quiz.js';
import { setEnv } from './carmat.js';
import { START, groundH } from './map.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('dev') });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .08, 1000);
// Yavas cihazda cozunurluk kademe kademe duser
const RATIO = [1.75, 1.25, .9, .7]; let level = 0, slow = 0;
const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, RATIO[level])); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

const world = buildWorld(scene, renderer); const updateParked = parkedCars(scene, world.parked, groundH);
const car = new Vehicle(), ctl = new Controls(), view = new PlayerCar(scene), traffic = new Traffic(scene), peds = new Pedestrians(scene), snd = new Sound(), ui = new UI();
const guide = new Guide(scene);
let quiz = null, les = null, def = null, state = 'menu', time = 0, camMode = 'cockpit', look = { yaw: 0, dy: 0, dp: 0, back: 0 }, blinkOn = false, blinkT = 0, auto = null;
const fade = () => { const f = $('fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };

function begin(id) {
  endLesson(); def = LESSONS.find(l => l.id === id); snd.start(); snd.hush(); look.dy = look.dp = look.yaw = 0; state = 'run'; ctl.enabled = true; ctl.clear(); ctl.take(); document.activeElement?.blur(); ui.show(null); ui.hud(true, !!def.legs?.some(l => l.park || l.via?.some(m => m.a !== m.b)), !!def.legs);
  const done = r => { state = 'result'; ctl.enabled = false; ctl.clear(); ui.hud(false); ui.pins(null); guide.clear(); ui.result(def, r); snd.chime(); setTimeout(() => { if (state === 'result') snd.say(`${$('r-title').textContent} ${def.learn}`); }, 500); };
  if (!def.legs) { car.reset(START); quiz = new Quiz(view, { say: (t, after) => { ui.say(t, quiz?.icon || def.icon); snd.say(t, after); }, good: () => snd.chime(), bad: t => { ui.toast(t, '', 'help'); snd.say(t); }, done, fade }); return; }
  les = new Lesson(def, { car, traffic, peds, guide, cb: {
    say: (t, icon) => { ui.say(t, icon); snd.say(t, performance.now() < (snd.keep || 0)); }, repeat: () => snd.say(les.text), fade, done, tick: () => snd.tick(true), started: () => { snd.burst(.5, .9, 500); snd.tone(900, .08, .12, 'sine'); },
    praise: t => { ui.toast(t); snd.chime(); }, star: () => snd.chime(), help: ([a, b]) => { ui.toast(a, b, 'help'); snd.chime(false); snd.hush(); snd.say(`${a}. ${b}`); snd.keep = performance.now() + 4500; },
  } });
}
function endLesson() { les?.end(); les = quiz = null; guide.clear(); ui.pins(null); view.open.hood = 0; }
const pause = on => { if (on ? state !== 'run' : state !== 'pause') return; state = on ? 'pause' : 'run'; ctl.enabled = !on; ctl.clear(); ctl.take(); ui.show(on ? 'pause' : null); if (on) snd.hush(); else snd.say((les || quiz).text); };
const menu = () => { state = 'menu'; endLesson(); snd.hush(); ctl.enabled = false; car.reset(START); ui.hud(false); ui.show('menu'); };
$('cards').onclick = e => { const b = e.target.closest('button'); if (b) begin(b.dataset.l); }; $('b-resume').onclick = () => pause(false); $('b-restart').onclick = $('b-again').onclick = () => begin(def.id); $('b-next').onclick = () => begin(LESSONS[LESSONS.indexOf(def) + 1].id); $('b-menu').onclick = $('b-home').onclick = menu;
$('b-pause').onclick = () => pause(true); $('b-say').onclick = () => snd.say((les || quiz).text); $('b-cam').onclick = () => camMode = camMode === 'cockpit' ? 'chase' : 'cockpit'; $('b-mute').onclick = e => { snd.muted = !snd.muted; e.target.textContent = snd.muted ? 'Sesi aç' : 'Sesi kapat'; };
for (const b of document.querySelectorAll('[data-key]')) ctl.bind(b);
addEventListener('blur', () => { if (!auto) pause(true); }); addEventListener('keydown', e => { if (e.code === 'Escape') state === 'pause' ? pause(false) : pause(true); });
let drag = null; $('gl').addEventListener('pointerdown', e => { if (quiz) { if (state === 'run') quiz.click(e.clientX, e.clientY, innerWidth, innerHeight); return; } drag = [e.clientX, e.clientY]; $('gl').setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) $('gl').addEventListener(n, () => drag = null);
$('gl').addEventListener('pointermove', e => { $('gl').style.cursor = quiz?.ready && quiz.pick(e.clientX, e.clientY, innerWidth, innerHeight) ? 'pointer' : ''; if (!drag) return; look.dy = Math.max(-2.2, Math.min(2.2, look.dy - (e.clientX - drag[0]) * .005)); look.dp = Math.max(-.6, Math.min(.4, look.dp - (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; look.back = time + 1.2; });

function step(dt) {
  time += dt; if (quiz) { ctl.take(); quiz.update(dt); peds.update(dt, car); return; } if (auto) auto(dt); for (const k of ctl.take()) if (k === 'KeyV' || k === 'KeyC') $('b-cam').onclick(); else les.press(k);
  if (state !== 'run') return; ctl.update(car, dt); traffic.update(dt, time, car, peds.list); peds.update(dt, car); les.update(dt, time, ctl); car.update(dt);
  if (car.signal) { blinkT += dt; const on = blinkT % .72 < .36; if (on !== blinkOn) { blinkOn = on; snd.tick(on); } } else { blinkT = 0; blinkOn = false; }
}

// Arabalarin boyasi ve cami baslangic sokagini yansitir
function streetEnv() {
  view.root.visible = false; draw(.016); const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.3, 900, rt); cc.position.set(START.x, 1.3, START.z); cc.update(renderer, scene); const pm = new THREE.PMREMGenerator(renderer); setEnv(pm.fromCubemap(rt.texture).texture); rt.dispose(); view.root.visible = true;
}
const V = new THREE.Vector3(), cp = new THREE.Vector3(40, 9, 30), ct = new THREE.Vector3();
function camera(dt) {
  const k = 1 - Math.exp(-dt * 6); cam.near = .08;
  if (quiz) return quiz.camera(cam, dt);
  if (state === 'menu') { const a = Math.sin(time * .12) * .3 - .5; cam.position.set(START.x + Math.cos(a) * 7.2, 1.35, START.z + Math.sin(a) * 7.2); cam.lookAt(START.x, .8, START.z); if (cam.aspect > 1.4) cam.rotateY(.33); cam.fov = 46; cam.updateProjectionMatrix(); return; }
  if (!drag && time > look.back) { look.dy *= 1 - k * .7; look.dp *= 1 - k * .7; } look.yaw += ((les?.gaze || 0) + look.dy - look.yaw) * k; view.root.updateMatrixWorld(true);
  const f = car.fwd, y = groundH(car.z); if (camMode === 'chase') { const a = car.h + look.yaw; V.set(car.x + Math.sin(a) * 6.6, y + 3, car.z + Math.cos(a) * 6.6); cp.distanceTo(V) > 15 ? cp.copy(V) : cp.lerp(V, 1 - Math.exp(-dt * 7)); cam.position.copy(cp); cam.lookAt(car.x + f.x * 2.5, y + .9, car.z + f.z * 2.5); cam.fov = Math.max(54, 114.6 * Math.atan(.62 / cam.aspect)); }
  else { V.copy(view.eye); V.x += -Math.sin(look.yaw) * .05; view.body.localToWorld(V); cam.position.copy(V); cam.quaternion.setFromRotationMatrix(view.body.matrixWorld); cam.rotateY(look.yaw); cam.rotateX(look.dp - .075 + car.acc * .0012); cam.fov = Math.min(88, Math.max(62, 114.6 * Math.atan(1.02 / cam.aspect))); }
  cam.updateProjectionMatrix();
}
const navMap = new NavMap();
function draw(dt) {
  view.update(car, dt, blinkOn, time); traffic.render(time); camera(dt); const inside = quiz ? quiz.inside : state !== 'menu' && camMode === 'cockpit'; for (const m of view.panes) m.visible = !inside; world.update(time, car.x, car.z, cam.position); updateParked(car.x, car.z);
  const on = les && les.mode === 'drive'; guide.update(dt, time, on ? les.path : null, les?.s, les?.lineEnd ?? 1e9, q => les.lineOff(q)); scene.updateMatrixWorld();
  if (quiz) ui.pins(quiz); else if (les && state === 'run') ui.drive(car, les, blinkOn); if (inside && performance.now() - (view.navT || 0) > 120) { view.navT = performance.now(); navMap.draw(view.nav.getContext('2d'), 384, 224, car, les); view.nt.needsUpdate = true; }
  renderer.toneMappingExposure = .82 * (quiz ? quiz.exposure : 1); renderer.render(scene, cam); view.renderMirrors(renderer, scene, inside); snd.update(car, state === 'run' || state === 'result');
}
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); if (window.sim?.freeze) { last = now; return; } const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; slow = raw > 300 ? 0 : raw > 30 ? slow + raw : Math.max(0, slow - raw * 2); if (slow > 2500 && level < 3) { level++; slow = -2000; resize(); } if (state === 'run') step(dt); else if (state === 'menu') { time += dt; traffic.update(dt, time, car, peds.list); peds.update(dt, car); } draw(dt); }
menu(); streetEnv(); draw(.016); $('load').remove(); requestAnimationFrame(frame);

// Test kancasi: ?dev ile acilir
if (new URLSearchParams(location.search).has('dev')) { import('./dev.js'); window.sim = { car, ctl, traffic, peds, world, view, renderer, scene, cam, guide, begin, step, draw, LESSONS, get les() { return les; }, get level() { return level; }, get quiz() { return quiz; }, get state() { return state; }, get time() { return time; }, set auto(f) { auto = f; }, set cam_(m) { camMode = m; }, look }; }
