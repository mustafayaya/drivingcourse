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
import { Drive } from './drive.js';
import { Kid, HERO, BUDDY, CABIN } from './toon.js';
import { setEnv } from './carmat.js';
import { START, groundH, nodeAt } from './map.js';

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
// Menude arabanin onunde kollari bagli cocuk; suruste yan koltukta sapkali arkadasi
const hero = new Kid(HERO, 'cross'), buddy = new Kid(BUDDY, 'sit', CABIN); hero.g.position.set(START.x + 2.9, 0, START.z - .95); scene.add(hero.g); buddy.g.position.set(.40, .43, -.02); buddy.g.scale.setScalar(.72); buddy.g.rotation.y = .18; view.int.add(buddy.g);
let les = null, def = null, state = 'menu', time = 0, camMode = 'cockpit', look = { yaw: 0, dy: 0, dp: 0, back: 0 }, blinkOn = false, blinkT = 0, auto = null;
const fade = () => { const f = $('fade'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };

// 'surus': puanli serbest surus; digerleri istege bagli dersler
function begin(id, start) {
  endLesson(); const free = id === 'surus'; def = free ? { id } : LESSONS.find(l => l.id === id); snd.start(); snd.hush(); snd.keep = 0; look.dy = look.dp = look.yaw = 0; state = 'run'; ctl.enabled = true; ctl.clear(); ctl.take(); document.activeElement?.blur(); ui.show(null); ui.hud(true, free || def.legs.some(l => l.park || l.via?.some(m => m.a !== m.b)));
  const done = r => { state = 'result'; ctl.enabled = false; ctl.clear(); ui.hud(false); guide.clear(); const text = free ? ui.driveResult(r) : ui.result(def, r); snd.chime(r.stars > 0); setTimeout(() => { if (state === 'result') snd.say(text); }, 500); };
  const warn = (title, text, kind, speech) => { ui.toast(title, text, kind); snd.chime(false); buddy.react('oops', 3); snd.hush(); snd.say(speech); snd.keep = performance.now() + 3600; };
  const cb = {
    say: (t, icon) => { ui.say(t, icon); snd.say(t, performance.now() < (snd.keep || 0)); }, repeat: () => snd.say(les.text), fade, done, tick: () => snd.tick(true), started: () => { snd.burst(.5, .9, 500); snd.tone(900, .08, .12, 'sine'); },
    praise: t => { ui.toast(t); snd.chime(); buddy.react('happy'); }, star: () => { snd.chime(); buddy.react('happy', 1.2); }, help: ([a, b]) => warn(a, b, 'help', `${a}. ${b}`), lose: (n, a, b) => warn(`−${n} puan`, `${a}. ${b}`, 'lose', `${a}. ${b}`),
  }, kit = { car, traffic, peds, guide, cb };
  les = free ? new Drive({ ...kit, nodeAt, start }) : new Lesson(def, kit); if (free) cb.started();
}
function endLesson() { les?.end(); les = null; guide.clear(); }
const pause = on => { if (on ? state !== 'run' : state !== 'pause') return; state = on ? 'pause' : 'run'; ctl.enabled = !on; ctl.clear(); ctl.take(); ui.show(on ? 'pause' : null); if (on) snd.hush(); else snd.say(les.text); };
const menu = () => { state = 'menu'; endLesson(); snd.hush(); ctl.enabled = false; car.reset(START); ui.hud(false); ui.show('menu'); };
$('b-drive').onclick = () => begin('surus'); $('cards').onclick = e => { const b = e.target.closest('button'); if (b) begin(b.dataset.l); }; $('b-resume').onclick = () => pause(false); $('b-restart').onclick = $('b-again').onclick = () => begin(def.id); $('b-next').onclick = () => begin(LESSONS[LESSONS.indexOf(def) + 1].id); $('b-menu').onclick = $('b-home').onclick = menu;
$('b-pause').onclick = () => pause(true); $('b-say').onclick = () => snd.say(les.text); $('b-cam').onclick = () => camMode = camMode === 'cockpit' ? 'chase' : 'cockpit'; $('b-mute').onclick = e => { snd.muted = !snd.muted; e.target.textContent = snd.muted ? 'Sesi aç' : 'Sesi kapat'; };
for (const b of document.querySelectorAll('[data-key]')) ctl.bind(b);
addEventListener('blur', () => { if (!auto) pause(true); }); addEventListener('keydown', e => { if (e.code === 'Escape') state === 'pause' ? pause(false) : pause(true); });
let drag = null; $('gl').addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; $('gl').setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) $('gl').addEventListener(n, () => drag = null);
$('gl').addEventListener('pointermove', e => { if (!drag) return; look.dy = Math.max(-2.2, Math.min(2.2, look.dy - (e.clientX - drag[0]) * .005)); look.dp = Math.max(-.6, Math.min(.4, look.dp - (e.clientY - drag[1]) * .004)); drag = [e.clientX, e.clientY]; look.back = time + 1.2; });

function step(dt) {
  time += dt; if (auto) auto(dt); for (const k of ctl.take()) if (k === 'KeyV' || k === 'KeyC') $('b-cam').onclick(); else les.press(k);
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
  if (state === 'menu') {
    const tall = cam.aspect < 1.15, a = Math.sin(time * .12) * .09 - (tall ? .42 : .62); cam.filmOffset = 0; cam.position.set(START.x + Math.cos(a) * 7.2, tall ? 1.55 : 1.35, START.z + Math.sin(a) * 7.2); cam.lookAt(START.x, .8, START.z);
    if (tall) cam.rotateX(-.20); else cam.rotateY(.40); cam.fov = tall ? 62 : 46; cam.updateProjectionMatrix(); return;
  }
  if (!drag && time > look.back) { look.dy *= 1 - k * .7; look.dp *= 1 - k * .7; } look.yaw += ((les?.gaze || 0) + look.dy - look.yaw) * k; view.root.updateMatrixWorld(true);
  // Genis ekranda kadraj saga kayar: yol karsida kalir, yandaki arkadas da gorunur
  const wide = camMode === 'cockpit' ? Math.min(1, Math.max(0, (cam.aspect - 1) / .5)) : 0; cam.filmOffset = wide * 35 * .10;
  const f = car.fwd, y = groundH(car.z); if (camMode === 'chase') { const a = car.h + look.yaw; V.set(car.x + Math.sin(a) * 6.6, y + 3, car.z + Math.cos(a) * 6.6); cp.distanceTo(V) > 15 ? cp.copy(V) : cp.lerp(V, 1 - Math.exp(-dt * 7)); cam.position.copy(cp); cam.lookAt(car.x + f.x * 2.5, y + .9, car.z + f.z * 2.5); cam.fov = Math.max(54, 114.6 * Math.atan(.62 / cam.aspect)); }
  else { V.copy(view.eye); V.x += wide * .05; V.z += .30; V.y += .03; V.x += -Math.sin(look.yaw) * .05; view.body.localToWorld(V); cam.position.copy(V); cam.quaternion.setFromRotationMatrix(view.body.matrixWorld); cam.rotateY(look.yaw); cam.rotateX(look.dp - .075 + car.acc * .0012); cam.fov = Math.min(88, Math.max(62, 114.6 * Math.atan(1.02 / cam.aspect))); }
  cam.updateProjectionMatrix();
}
function kids(dt) {
  hero.g.visible = state === 'menu'; if (hero.g.visible) { const p = hero.g.position, h = Math.atan2(p.x - cam.position.x, p.z - cam.position.z); hero.g.rotation.y = HERO_H; hero.update(dt, Math.atan2(Math.sin(h - HERO_H), Math.cos(h - HERO_H)), 0); return; }
  const a = Math.sin(time * .43) * .5 + .15, near = Math.sin(time * .31) > .55; buddy.update(dt, buddy.moodT > 0 ? 1.45 : near ? 1.35 : a, buddy.moodT > 0 || near ? .10 : 0);
}
const HERO_H = Math.atan2(-Math.cos(-.62), -Math.sin(-.62));
const navMap = new NavMap();
function draw(dt) {
  view.update(car, dt, blinkOn, time); traffic.render(time); camera(dt); kids(dt); const inside = state !== 'menu' && camMode === 'cockpit'; for (const m of view.panes) m.visible = !inside; world.update(time, car.x, car.z, cam.position); updateParked(car.x, car.z);
  const on = les && les.mode === 'drive'; guide.update(dt, time, on ? les.path : null, les?.s, les?.lineEnd ?? 1e9, q => les.lineOff(q)); scene.updateMatrixWorld();
  if (les && state === 'run') ui.drive(car, les, blinkOn); if (inside && performance.now() - (view.navT || 0) > 120) { view.navT = performance.now(); navMap.draw(view.nav.getContext('2d'), 384, 224, car, les); view.nt.needsUpdate = true; }
  renderer.render(scene, cam); view.renderMirrors(renderer, scene, inside); snd.update(car, state === 'run' || state === 'result');
}
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); if (window.sim?.freeze) { last = now; return; } const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; slow = raw > 300 ? 0 : raw > 30 ? slow + raw : Math.max(0, slow - raw * 2); if (slow > 2500 && level < 3) { level++; slow = -2000; resize(); } if (state === 'run') step(dt); else if (state === 'menu') { time += dt; traffic.update(dt, time, car, peds.list); peds.update(dt, car); } draw(dt); }
menu(); streetEnv(); draw(.016); $('load').remove(); requestAnimationFrame(frame);

// Test kancasi: ?dev ile acilir
if (new URLSearchParams(location.search).has('dev')) { import('./dev.js'); window.sim = { car, ctl, traffic, peds, world, view, renderer, scene, cam, guide, hero, buddy, begin, step, draw, LESSONS, get les() { return les; }, get level() { return level; }, get state() { return state; }, get time() { return time; }, set auto(f) { auto = f; }, set cam_(m) { camMode = m; }, look }; }
