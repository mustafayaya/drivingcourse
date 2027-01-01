// Sehrin gorsel insasi: gokyuzu, yol, kaldirim, binalar, agaclar, levhalar, isiklar.
import * as THREE from 'three';
import * as T from './textures.js';
import { Mesher, rng } from './geo.js';
import { X, Z, HALF, LANE, LANE_EDGE, PARK, FILLET, CROSS, STOP, CURB_H, RB, BOUND, PED_X, DIR, NODES, BLOCKS, PARK_SLOT, REV_ZONE, HILL_ZONE, rightOf, isEW, signFor, lightState, groundH, curbDepth } from './map.js';

export const SUN = new THREE.Vector3(0.50, 1.0, 0.36).normalize();
const FOG = 0xc3d3de;

function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 }, gray: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float t, gray;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(vec3(.62,.76,.90),vec3(.12,.31,.66),pow(y,.52)); c=mix(vec3(.80,.86,.90),c,smoothstep(0.,.22,y));
        float s=max(dot(v,sun),0.); c+=vec3(1.,.82,.55)*(pow(s,8.)*.16+pow(s,90.)*.5)+vec3(1.,.95,.85)*smoothstep(.9994,.9998,s)*14.;
        vec2 p=v.xz/(y+.12)*1.15+t*.004; float f=fbm(p*1.1+fbm(p*.7)*.8); float k=smoothstep(.50,.80,f)*smoothstep(.02,.20,y);
        vec3 cl=mix(vec3(1.05,1.03,1.),vec3(.66,.71,.79),smoothstep(.58,.95,fbm(p*1.1+sun.xz*.22+fbm(p*.7)*.8))); c=mix(c,cl,k*.88);
        c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.,.95),gray); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m); s.scale.setScalar(500); s.frustumCulled = false; s.renderOrder = -1; return s;
}

// Kaldirimli adanin dis hatti; inset ile iceri kaydirilmis ayni sayida nokta
function outline(b, inset) {
  const pts = [], R = Math.max(FILLET - inset, 0.05), x0 = b.x0 + inset, x1 = b.x1 - inset, z0 = b.z0 + inset, z1 = b.z1 - inset;
  const corners = [[x1, z1, 0, 1, 1], [x1, z0, -Math.PI / 2, 1, -1], [x0, z0, Math.PI, -1, -1], [x0, z1, Math.PI / 2, -1, 1]]; // saat yonunun tersi (ust bakis)
  const arcs = corners.map(([cx, cz, , sx, sz]) => {
    const out = [], rb = Math.hypot(cx - RB.x, cz - RB.z) < 14 + inset * 2;
    if (rb) {
      const r = RB.R + inset, dx = Math.abs(cx - RB.x), dz = Math.abs(cz - RB.z), a0 = Math.asin(Math.min(1, dz / r)), a1 = Math.acos(Math.min(1, dx / r));
      for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; out.push([RB.x - sx * Math.cos(a) * r, RB.z - sz * Math.sin(a) * r]); }
    } else for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; out.push([cx - sx * R + sx * R * Math.sin(a), cz - sz * R + sz * R * Math.cos(a)]); }
    // siralama: CCW olacak sekilde kose tipine gore cevir
    const flip = sx * sz < 0; return flip ? out.reverse() : out;
  });
  arcs.forEach((a, k) => {
    pts.push(...a); const p = a[8], q = arcs[(k + 1) % 4][0], n = 44;
    for (let i = 1; i < n; i++) pts.push([p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n]);
  });
  return pts;
}

export function buildWorld(scene, renderer) {
  const R = rng(2026), out = { obstacles: [], parked: [], lights: [], cones: [] };
  const S = (o) => new THREE.MeshStandardMaterial(o);

  // --- Isik ve gokyuzu ---
  const dome = sky(); const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(dome); dome.material.uniforms.gray.value = .6;
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(480, 24), new THREE.MeshBasicMaterial({ color: 0x77786f })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -12; es.add(gnd);
  scene.environment = pm.fromScene(es, 0, 0.1, 1000).texture; scene.environmentIntensity = 0.72; dome.material.uniforms.gray.value = 0; scene.add(dome); out.dome = dome;
  scene.fog = new THREE.Fog(FOG, 90, 520);
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 260 }); scene.add(sun, sun.target); out.sun = sun;
  scene.add(new THREE.HemisphereLight(0xdfe6ee, 0x8a8272, 0.7));

  // --- Zemin ---
  const aT = T.asphalt(), aspM = S({ map: aT, normalMap: T.normalFrom(aT, 1.3), roughness: .93 }), asp = new Mesher();
  for (let x = BOUND.x0; x < BOUND.x1; x += 52) asp.rect(x, x + 52, BOUND.z0, BOUND.z1, 0, 7);
  scene.add(asp.mesh(aspM));
  const ground = new Mesher(); ground.rect(-700, 1000, -1000, 700, -0.4, 9); scene.add(ground.mesh(S({ color: 0x7c8a58, roughness: 1 })));

  // --- Yol cizgileri ---
  const mk = new Mesher(), wr = new Mesher(), yl = new Mesher();
  const box = (c, along, a0, a1, l0, l1, y = .012, m = mk) => along === 'x' ? m.rect(Math.min(a0, a1), Math.max(a0, a1), c + l0, c + l1, y, 1.4) : m.rect(c + l0, c + l1, Math.min(a0, a1), Math.max(a0, a1), y, 1.4);
  const gap = n => n.control === 'round' ? 22 : 16;
  const line = (c, along, pts) => {
    for (let k = 0; k <= pts.length; k++) {
      const n0 = pts[k - 1], n1 = pts[k], lo = along === 'x' ? BOUND.x0 : BOUND.z0, hi = along === 'x' ? BOUND.x1 : BOUND.z1;
      const a = n0 ? (along === 'x' ? n0.x : n0.z) + gap(n0) : lo, b = n1 ? (along === 'x' ? n1.x : n1.z) - gap(n1) : hi;
      for (const s of [-1, 1]) {
        box(c, along, a, b, s * LANE_EDGE - .06, s * LANE_EDGE + .06);
        along === 'x' ? wr.rect(a - 6, b + 6, c + s * LANE - 1.6, c + s * LANE + 1.6, .006, 4, 0xffffff, 'acrossZ') : wr.rect(c + s * LANE - 1.6, c + s * LANE + 1.6, a - 6, b + 6, .006, 4, 0xffffff, 'acrossX');
        for (let q = a + 14; q < b - 12; q += 6.4) box(c, along, q - .05, q + .05, s > 0 ? LANE_EDGE : -HALF + .1, s > 0 ? HALF - .1 : -LANE_EDGE);
      }
      box(c, along, a, Math.min(a + 22, b), -.07, .07); box(c, along, Math.max(b - 22, a), b, -.07, .07);      // kavsak yakini duz cizgi
      for (let q = a + 25; q < b - 25; q += 7) box(c, along, q, q + 3, -.07, .07);
    }
  };
  for (let j = 0; j < 3; j++) line(Z[j], 'x', NODES.filter(n => n.j === j));
  for (let i = 0; i < 3; i++) line(X[i], 'z', NODES.filter(n => n.i === i).sort((a, b) => a.z - b.z));
  for (const n of NODES) for (const d of Object.values(DIR)) { // d: kavsaga yaklasan yon
    const r = rightOf(d), ew = isEW(d), c = ew ? n.z : n.x, al = ew ? 'x' : 'z', o = ew ? n.x : n.z, sg = ew ? d.x : d.z, rs = ew ? r.z : r.x;
    const P = (q) => o - sg * q;
    if (n.control === 'round') { for (let q = .3; q < HALF - .3; q += .9) box(c, al, P(RB.stop), P(RB.stop - .4), rs > 0 ? q : -q - .5, rs > 0 ? q + .5 : -q); continue; }
    const sf = signFor(n, d);
    if (n.control === 'light' || sf === 'stop') box(c, al, P(STOP + .2), P(STOP - .2), rs > 0 ? .15 : -HALF + .15, rs > 0 ? HALF - .15 : -.15);
    if (sf === 'yield') for (let q = .3; q < HALF - .3; q += .9) box(c, al, P(STOP + .2), P(STOP - .2), rs > 0 ? q : -q - .5, rs > 0 ? q + .5 : -q);
    if (n.control === 'light') for (let q = -HALF + .5; q < HALF - .4; q += 1) box(c, al, P(CROSS[1]), P(CROSS[0]), q, q + .5);
    arrow(mk, n, d, 26);
  }
  for (let q = -HALF + .5; q < HALF - .4; q += 1) box(0, 'x', PED_X - 1.7, PED_X + 1.7, q, q + .5);           // yaya gecidi
  for (const s of [-1, 1]) box(0, 'x', PED_X - s * 4.1, PED_X - s * 3.8, s > 0 ? .15 : -LANE_EDGE, s > 0 ? LANE_EDGE : -.15);
  function arrow(m, n, d, dist) {
    const r = rightOf(d), p = (f, l) => { const x = n.x - d.x * (dist - f) + r.x * (LANE + l), z = n.z - d.z * (dist - f) + r.z * (LANE + l); return [x, groundH(z) + .014, z]; };
    m.quad(p(0, .08), p(2.4, .08), p(2.4, -.08), p(0, -.08)); m.quad(p(2.4, .38), p(4, 0), p(4, 0), p(2.4, -.38)); m.quad(p(1.2, .08), p(1.7, .75), p(1.9, .75), p(1.6, .08)); m.quad(p(1.5, .5), p(1.95, 1.15), p(2.05, 1.1), p(2.1, .5));
  }
  // Sinav alanlari: sari sinirlar
  const ybox = (x0, x1, z0, z1) => { const w = .12; for (const q of [[x0, x1, z0, z0 + w], [x0, x1, z1 - w, z1], [x0, x0 + w, z0, z1], [x1 - w, x1, z0, z1]]) yl.rect(...q, .02, 1.4); };
  ybox(REV_ZONE.x0, REV_ZONE.x1, Z[2] - HALF + .05, Z[2] - LANE_EDGE + .06);
  ybox(PARK_SLOT.x0, PARK_SLOT.x1, -HALF + .05, -LANE_EDGE + .06);
  ybox(HILL_ZONE.x + .1, HILL_ZONE.x + LANE_EDGE, HILL_ZONE.z0, HILL_ZONE.z1);
  const pT = T.paint(), po = { map: pT, roughness: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 };
  scene.add(wr.mesh(S({ map: T.wear(), transparent: true, depthWrite: false, roughness: .7, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 })), mk.mesh(S(po)), yl.mesh(S({ ...po, color: 0xffc01f, polygonOffsetUnits: -9 })));

  // --- Kaldirimlar ve ada ici ---
  const curb = new Mesher(), walk = new Mesher(), lawn = new Mesher(), misc = new Mesher();
  const ring = (m, A, B, ya, yb, sc, col) => {
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length, P = (p, y) => [p[0], groundH(p[1]) + y, p[1]], a = P(A[i], ya), b = P(A[j], ya), c = P(B[j], yb), d = P(B[i], yb);
      const k = m.uv.length; m.quad(a, b, c, d, [0, 0, 1, 1], col);
      if (ya === yb) [a, b, c, a, c, d].forEach((p, q) => { m.uv[k + q * 2] = p[0] / sc; m.uv[k + q * 2 + 1] = -p[2] / sc; });
    }
  };
  for (const b of BLOCKS) {
    const o0 = outline(b, 0), o1 = outline(b, .22), o2 = outline(b, 3.6);
    o0.forEach((p, i) => { curb.col; });
    ring(curb, o0, o0, 0, CURB_H, 1, 0xb9b7b0); ring(curb, o0, o1, CURB_H, CURB_H, 1, 0xc9c6be); ring(walk, o1, o2, CURB_H, CURB_H, 3.2, 0xffffff);
    b.park = (b.i === 1 && b.j === 2) || b.i === 0 && b.j === 1 || b.i === 3 && b.j === 2;
    const m = b.park ? lawn : walk, sc = b.park ? 5 : 3.2, tc = b.park ? 0xffffff : 0xb9b4a8, yy = CURB_H - .004, x0 = b.x0 + 3.5, x1 = b.x1 - 3.5, z0 = b.z0 + 3.5, z1 = b.z1 - 3.5, K = 22;
    const sx = Math.abs(x0 - RB.x) < 12 ? 1 : Math.abs(x1 - RB.x) < 12 ? -1 : 0, sz = Math.abs(z0 - RB.z) < 12 ? 1 : Math.abs(z1 - RB.z) < 12 ? -1 : 0;
    if (!sx || !sz) m.rect(x0, x1, z0, z1, yy, sc, tc);
    else { // donel kavsak kosesi: kareyi ayir, daire disini yelpazeyle doldur
      const fx = RB.x + sx * K, fz = RB.z + sz * K; sx > 0 ? m.rect(fx, x1, z0, z1, yy, sc, tc) : m.rect(x0, fx, z0, z1, yy, sc, tc);
      const cx0 = Math.min(fx, sx > 0 ? x0 : x1), cx1 = Math.max(fx, sx > 0 ? x0 : x1); sz > 0 ? m.rect(cx0, cx1, fz, z1, yy, sc, tc) : m.rect(cx0, cx1, z0, fz, yy, sc, tc);
      const r = RB.R + 3.5, a0 = Math.asin(9.5 / r), P = [[fx, RB.z + sz * 9.5]]; for (let i = 0; i <= 10; i++) { const a = a0 + (Math.PI / 2 - 2 * a0) * i / 10; P.push([RB.x + sx * Math.cos(a) * r, RB.z + sz * Math.sin(a) * r]); } P.push([RB.x + sx * 9.5, fz]);
      for (let i = 0; i < P.length - 1; i++) { let t = [[fx, fz], P[i], P[i + 1]]; if (sx * sz < 0) t = [t[0], t[2], t[1]]; const c = new THREE.Color(tc); for (const [x, z] of t) m.vert(x, groundH(z) + yy, z, 0, 1, 0, x / sc, -z / sc, c); }
    }
  }
  scene.add(curb.mesh(S({ vertexColors: true, roughness: .85 })));
  const vT = T.paver(); scene.add(walk.mesh(S({ map: vT, normalMap: T.normalFrom(vT, 1.6), roughness: .9, vertexColors: true })));
  // Donel kavsak gobegi
  {
    const c = (r, y, col, h) => misc.cyl(r, r, h, col, RB.x, y, RB.z, 48);
    c(RB.island, .09, 0xc9c6be, .18); lawn.add(new THREE.CylinderGeometry(RB.island - .5, RB.island - .3, .34, 48), 0xffffff, RB.x, .17, RB.z);
    c(2.3, .45, 0xa9a195, .5); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, r = 3.4 + (i % 2) * .5; misc.add(new THREE.IcosahedronGeometry(.24, 1), [0xd8332f, 0xf2c230, 0xe87fb0][i % 3], RB.x + Math.cos(a) * r, .42, RB.z + Math.sin(a) * r); }
    misc.cyl(.12, .2, 9, 0xe9ecee, RB.x, 5, RB.z, 14); misc.box(.06, 1.9, 2.8, 0xd01c24, RB.x + .02, 8.3, RB.z + 1.5);
  }

  // --- Binalar ---
  const fac = Array.from({ length: T.facadeCount }, () => new Mesher()), shop = new Mesher(), BAY = 3.2, FL = 3.05, GF = 3.7;
  const wallBox = (k, x0, x1, z0, z1, y0, floors, front, tint) => {
    const sides = [['S', [x0, z1], [x1, z1]], ['E', [x1, z1], [x1, z0]], ['N', [x1, z0], [x0, z0]], ['W', [x0, z0], [x0, z1]]], yb = y0 - 1.5, yg = y0 + GF, yt = yg + floors * FL, o = Math.floor(R() * 4);
    for (const [name, a, b] of sides) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), bays = Math.round(L / BAY), q = (m, y, Y, t0, t1, uv, c) => { const P = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], p0 = P(t0), p1 = P(t1); m.quad([p0[0], y, p0[1]], [p1[0], y, p1[1]], [p1[0], Y, p1[1]], [p0[0], Y, p0[1]], uv, c); };
      q(fac[k], yg, yt, 0, 1, [0, o / 4, bays / 4, (o + floors) / 4], tint);
      const ns = bays / 2;
      for (let i = 0; i < ns; i++) { const s = name === front ? Math.floor(R() * 7) : 7, u = (s % 4) / 4, v = s < 4 ? .5 : 0; q(shop, y0, yg, i / ns, (i + 1) / ns, [u + .002, v + .003, u + .248, v + .497], 0xffffff); }
      q(misc, yb, y0, 0, 1, undefined, 0x8d877c);
      const nx = (b[1] - a[1]) / L * -1, nz = (b[0] - a[0]) / L; // dis normal
      const ry = Math.atan2(nx, nz), P = (t, off) => [a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off];
      if (name === front || R() < .35) for (let i = 0; i < bays; i++) if (i % 4 === 1 || i % 4 === 2) for (let f = 0; f < floors; f++) {
        const [px, pz] = P((i + .5) / bays, .55), y = yg + f * FL; misc.box(BAY, .14, 1.1, 0xe6e2d8, px, y + .04, pz, 0, ry);
        const [rx, rz] = P((i + .5) / bays, 1.06); misc.box(BAY, .8, .05, [0xf1efe9, 0x54606a, 0xdad2c2][k % 3], rx, y + .5, rz, 0, ry);
        if (i % 4 === 1 || bays - 1 === i) { const [sx, sz] = P(i / bays, .55); misc.box(.05, .8, 1.05, 0xdedad0, sx, y + .5, sz, 0, ry); } if (i % 4 === 2) { const [sx, sz] = P((i + 1) / bays, .55); misc.box(.05, .8, 1.05, 0xdedad0, sx, y + .5, sz, 0, ry); }
      }
      if (name === front) for (let i = 0; i < ns; i++) if (R() < .5) { const [ax, az] = P((i + .5) / ns, .7); misc.box(5.6, .06, 1.5, [0xa8322b, 0x2b6a4a, 0xd9a02e, 0x31588c, 0xd9d3c5][Math.floor(R() * 5)], ax, y0 + 2.75, az, .32, ry, 0); }
    }
    // Cati
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    if (R() < .55) {
      const e = .7, h = 2.6, a = [x0 - e, yt, z1 + e], b = [x1 + e, yt, z1 + e], c = [x1 + e, yt, z0 - e], g = [x0 - e, yt, z0 - e], rl = Math.min(w, d) / 2, t = w > d ? [[x0 + rl, yt + h, cz], [x1 - rl, yt + h, cz]] : [[cx, yt + h, z1 - rl], [cx, yt + h, z0 + rl]], col = [0xa9533a, 0x9c4a35, 0xb4604a][Math.floor(R() * 3)];
      if (w > d) { misc.quad(a, b, t[1], t[0], undefined, col); misc.quad(c, g, t[0], t[1], undefined, col); misc.quad(b, c, t[1], t[1], undefined, col); misc.quad(g, a, t[0], t[0], undefined, col); tri(b, c, t[1], col); tri(g, a, t[0], col); }
      else { misc.quad(b, c, t[1], t[0], undefined, col); misc.quad(g, a, t[0], t[1], undefined, col); tri(a, b, t[0], col); tri(c, g, t[1], col); }
      misc.quad(g, c, b, a, undefined, 0xd8d2c4); misc.box(.9, 2, .9, 0xb98a72, cx + w * .2, yt + 2, cz + .8);
    } else {
      misc.box(w, .2, d, 0x8f8d88, cx, yt, cz); for (const [bw, bd, bx, bz] of [[w + .3, .25, cx, z1], [w + .3, .25, cx, z0], [.25, d, x0, cz], [.25, d, x1, cz]]) misc.box(bw, .9, bd, 0xe4dfd4, bx, yt + .4, bz);
      misc.box(3, 2.4, 3.4, 0xd6d0c3, cx, yt + 1.2, cz); for (let i = 0; i < 2; i++) { misc.cyl(.35, .35, 1.5, 0xdfe4e6, cx - w * .25 + i * 2.6, yt + 1.5, cz - 2, 10, 0, 0, Math.PI / 2); misc.box(1.5, .06, 1.9, 0x1d2a3a, cx - w * .25 + i * 2.6, yt + .9, cz - .8, .7); }
    }
  };
  const tri = (a, b, c, col) => { misc.quad(a, b, c, c, undefined, col); };
  for (const b of BLOCKS) {
    if (b.park) continue;
    const D = 12.8, IN = 4.4, x0 = b.x0 + IN, x1 = b.x1 - IN, z0 = b.z0 + IN, z1 = b.z1 - IN;
    const row = (from, to, mkBox) => { let p = from; while (true) { const w = [12.8, 19.2, 19.2, 25.6][Math.floor(R() * 4)], W2 = p + w > to ? 12.8 : w; if (p + W2 > to) break; mkBox(p, p + W2); p += W2 + (R() < .3 ? 4.5 : .0); } };
    const tint = () => [0xffffff, 0xf3ece2, 0xe9eef0, 0xfff4e6][Math.floor(R() * 4)], fl = () => 3 + Math.floor(R() * 3);
    const near = (cx, cz) => Math.hypot(cx - RB.x, cz - RB.z) < 27;
    const put = (a, c, d, e, front) => { if ([[a, d], [a, e], [c, d], [c, e]].some(p => near(...p))) return; wallBox(Math.floor(R() * fac.length), a, c, d, e, Math.max(groundH(d), groundH(e)) + CURB_H, fl(), front, tint()); };
    row(x0, x1, (a, c) => put(a, c, z1 - D, z1, 'S')); row(x0, x1, (a, c) => put(a, c, z0, z0 + D, 'N'));
    row(z0 + D + 3, z1 - D - 3, (a, c) => put(x0, x0 + D, a, c, 'W')); row(z0 + D + 3, z1 - D - 3, (a, c) => put(x1 - D, x1, a, c, 'E'));
  }
  fac.forEach((m, i) => { const M = T.facade(i); M.vertexColors = true; scene.add(m.mesh(M, true)); });
  scene.add(shop.mesh(S({ map: T.shops(), roughness: .55 }), true));

  // --- Cami (tepede, parkin icinde) ---
  {
    const cx = 78, cz = -222, y = groundH(cz) + .1, w = 0xe9e3d4, l = 0x8f9ba3, g = 0xd8ad3e;
    misc.box(34, 1.2, 34, 0xcfc8b8, cx, y, cz); misc.box(20, 10, 20, w, cx, y + 5.4, cz); misc.box(21, .6, 21, 0xd9d2c0, cx, y + 10.4, cz);
    misc.cyl(8.2, 8.6, 2.6, w, cx, y + 11.8, cz, 32); misc.add(new THREE.SphereGeometry(8.2, 32, 14, 0, 6.3, 0, Math.PI / 2), l, cx, y + 13, cz); misc.cyl(.08, .2, 2.6, g, cx, y + 22.3, cz);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) misc.add(new THREE.SphereGeometry(3, 20, 10, 0, 6.3, 0, Math.PI / 2), l, cx + sx * 7.4, y + 10.6, cz + sz * 7.4);
    for (const s of [-1, 1]) for (const f of ['z', 'x']) for (let i = -2; i <= 2; i++) { const a = [1.5, 4.4, .12]; f === 'z' ? misc.box(a[0], a[1], a[2], 0x38515f, cx + i * 3.5, y + 5.6, cz + s * 10.02) : misc.box(a[2], a[1], a[0], 0x38515f, cx + s * 10.02, y + 5.6, cz + i * 3.5); }
    for (const s of [-1, 1]) { const mx = cx + s * 13, mz = cz + 12; misc.box(3, 7, 3, w, mx, y + 3.5, mz); misc.cyl(1.05, 1.25, 20, w, mx, y + 17, mz, 16); misc.cyl(1.9, 1.3, 1, 0xdcd4c2, mx, y + 21, mz, 16); misc.cyl(.95, 1, 5, w, mx, y + 29, mz, 16); misc.cyl(.02, 1.2, 6, l, mx, y + 34.4, mz, 16); misc.cyl(.05, .1, 1.6, g, mx, y + 38, mz); }
  }

  // --- Levhalar, direkler, trafik isiklari ---
  const sg = new Mesher();
  const sign = (k, n, d, dist, lat = HALF + .75, h = 2.3, size = .78) => signAt(k, n.x - d.x * dist + rightOf(d).x * lat, n.z - d.z * dist + rightOf(d).z * lat, d, h, size);
  function signAt(k, x, z, d, h = 2.3, size = .78) {
    const r = rightOf(d), y = groundH(z) + CURB_H, s = size / 2, cell = (k) => { const u = (k % 4) / 4, v = 1 - Math.floor(k / 4) / 4; return [u + .002, v - .248, u + .248, v - .002]; };
    misc.cyl(.035, .035, h + s, 0x9da3a6, x + d.x * .05, y + (h + s) / 2, z + d.z * .05, 8);
    const q = (off, sgn, c) => sg.quad([x - r.x * s * sgn + d.x * off, y + h - s, z - r.z * s * sgn + d.z * off], [x + r.x * s * sgn + d.x * off, y + h - s, z + r.z * s * sgn + d.z * off], [x + r.x * s * sgn + d.x * off, y + h + s, z + r.z * s * sgn + d.z * off], [x - r.x * s * sgn + d.x * off, y + h + s, z - r.z * s * sgn + d.z * off], cell(c));
    q(0, 1, k); q(.012, -1, T.SIGN.back);
  }
  const lampOn = { red: 0xff2a1c, yellow: 0xffb000, green: 0x20ff78 };
  for (const n of NODES) for (const d of Object.values(DIR)) {
    const sf = signFor(n, d), r = rightOf(d); if (sf) sign(T.SIGN[sf], n, d, n.control === 'round' ? RB.stop + 2.5 : STOP + .8);
    if (n.control === 'round') { sign(T.SIGN.round, n, d, RB.stop + 2.5, HALF + .75, 1.45, .7); const a = { x: n.x - d.x * (RB.island - .8), z: n.z - d.z * (RB.island - .8) }; signAt(T.SIGN.keep, a.x + r.x * 2.2, a.z + r.z * 2.2, d, 1.2, .7); }
    sign(T.SIGN.s50, n, { x: -d.x, z: -d.z }, -34); // kavsaktan cikinca
    if (n.control !== 'light') continue;
    sign(T.SIGN.light, n, d, 60);
    const L = { node: n, d, mats: {} }, geos = { red: new Mesher(), yellow: new Mesher(), green: new Mesher() }, ry = Math.atan2(-d.x, -d.z);
    const head = (x, y, z) => {
      misc.box(.36, 1.02, .24, 0x15181a, x, y, z, 0, ry); misc.box(.56, 1.24, .03, 0x0d0f10, x + d.x * .1, y, z + d.z * .1, 0, ry);
      ['red', 'yellow', 'green'].forEach((c, i) => { const yy = y + .32 - i * .32; geos[c].add(new THREE.CircleGeometry(.125, 20), 0xffffff, x - d.x * .135, yy, z - d.z * .135, 0, ry); misc.add(new THREE.CylinderGeometry(.15, .15, .2, 14, 1, true, Math.PI * .5, Math.PI), 0x0d0f10, x - d.x * .2, yy, z - d.z * .2, Math.PI / 2, 0, 0); });
    };
    const at = (dist, lat) => [n.x - d.x * dist + r.x * lat, n.z - d.z * dist + r.z * lat];
    const [px, pz] = at(STOP - .3, HALF + .8), py = groundH(pz) + CURB_H; misc.cyl(.07, .1, 5.9, 0x6d7478, px, py + 2.95, pz, 10); const [hx, hz] = at(STOP - .3, LANE + .4), al = HALF + .8 - LANE - .4;
    misc.box(ew(d) ? .1 : al, .1, ew(d) ? al : .1, 0x6d7478, (px + hx) / 2, py + 5.7, (pz + hz) / 2); head(hx, py + 5.3, hz); head(...(([a, b]) => [a, py + 2.7, b])(at(STOP - .3, HALF + .55)));
    const [fx, fz] = at(-10.6, HALF + .9), fy = groundH(fz) + CURB_H; misc.cyl(.06, .09, 3.9, 0x6d7478, fx, fy + 1.95, fz, 10); head(fx - r.x * .1, fy + 3.3, fz - r.z * .1);
    for (const c in geos) { L.mats[c] = new THREE.MeshBasicMaterial({ color: 0x111111, toneMapped: false }); const m = new THREE.Mesh(geos[c].geometry(), L.mats[c]); scene.add(m); }
    out.lights.push(L);
  }
  function ew(d) { return d.x !== 0; }
  for (const d of [DIR.E, DIR.W]) { const n = { x: PED_X, z: 0 }; sign(T.SIGN.ped, n, d, 2.4, HALF + .6); sign(T.SIGN.pedWarn, n, d, 42); }
  sign(T.SIGN.hill, { x: X[2], z: -165 }, DIR.N, 8); sign(T.SIGN.exam, { x: X[2], z: HILL_ZONE.z1 }, DIR.N, 0, HALF + .7, 2.3, 1.1);
  signAt(T.SIGN.exam, REV_ZONE.x1, Z[2] - HALF - .8, DIR.W, 2.3, 1.1); signAt(T.SIGN.park, PARK_SLOT.x1 + 1, -HALF - .8, DIR.W);
  scene.add(sg.mesh(S({ map: T.signs(), alphaTest: .5, roughness: .45, metalness: .1, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }), true));
  out.updateLights = t => { for (const L of out.lights) { const s = lightState(L.node, L.d, t); if (s === L.s) continue; L.s = s; L.mats.red.color.setHex(s === 'red' || s === 'redyellow' ? lampOn.red : 0x2a0806); L.mats.yellow.color.setHex(s === 'yellow' || s === 'redyellow' ? lampOn.yellow : 0x2a1d04); L.mats.green.color.setHex(s === 'green' ? lampOn.green : 0x05240f); } };

  // --- Agaclar, lambalar, cop kutulari (kaldirim boyunca) ---
  const trees = [], lamps = [];
  const clear = (x, z) => NODES.every(n => Math.max(Math.abs(x - n.x), Math.abs(z - n.z)) > 25 || Math.min(Math.abs(x - n.x), Math.abs(z - n.z)) > 14) && Math.abs(x - PED_X) + Math.abs(z) / 2 > 12;
  for (const b of BLOCKS) {
    const pts = []; for (let x = b.x0 + 9; x < b.x1 - 6; x += 9) pts.push([x, b.z0 + 1, 0, -1], [x, b.z1 - 1, 0, 1]); for (let z = b.z0 + 9; z < b.z1 - 6; z += 9) pts.push([b.x0 + 1, z, -1, 0], [b.x1 - 1, z, 1, 0]);
    pts.forEach(([x, z, nx, nz], i) => { if (!clear(x, z)) return; const k = (i >> 1) % 3; if (k === 0) lamps.push([x, z, nx, nz]); else if (R() < .72) trees.push([x, z, .72 + R() * .4]); if (k === 1 && R() < .25) { misc.cyl(.24, .2, .8, 0x2f6b45, x + nz * 1.6, groundH(z) + .54, z + nx * 1.6, 12); } });
    if (b.park) for (let i = 0; i < 70; i++) { const x = b.x0 + 7 + R() * (b.x1 - b.x0 - 14), z = b.z0 + 7 + R() * (b.z1 - b.z0 - 14); if (Math.hypot(x - 78, z + 222) > 27) trees.push([x, z, .9 + R() * .7]); }
    if (b.park) for (let i = 0; i < 9; i++) { const x = b.x0 + 12 + i * 14, z = b.z0 + 5; if (x > b.x1 - 9) break; const y = groundH(z) + CURB_H; misc.box(1.7, .07, .45, 0x8a5a34, x, y + .45, z); misc.box(1.7, .4, .06, 0x8a5a34, x, y + .75, z + .24, -.15); for (const s of [-.7, .7]) misc.box(.06, .45, .42, 0x33383b, x + s, y + .22, z); }
  }
  const TR = (x, z) => [x, groundH(z) + CURB_H, z];
  const lm = new Mesher(); lm.cyl(.05, .09, 7.6, 0x5d666b, 0, 3.8, 0, 10); lm.box(.08, .08, 2.2, 0x5d666b, 0, 7.55, -1.05); lm.box(.26, .1, .7, 0x3b4246, 0, 7.55, -2.2); lm.box(.2, .02, .55, 0xf6f2dc, 0, 7.49, -2.2); lm.cyl(.14, .16, .5, 0x444c50, 0, .25, 0, 10);
  const inst = (geo, mat, list, f, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(); list.forEach((t, i) => { f(o, t, i, m); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  inst(lm.geometry(), S({ vertexColors: true, roughness: .5, metalness: .4 }), lamps, (o, [x, z, nx, nz]) => { o.position.set(...TR(x, z)); o.rotation.y = Math.atan2(-nx, -nz); });
  const lf = new Mesher(), tk = new Mesher(), q = rng(55); tk.cyl(.09, .17, 2.9, 0x6b5340, 0, 1.45, 0, 8); tk.cyl(.05, .08, 1.6, 0x6b5340, .35, 3, .1, 6, 0, 0, -.6); tk.cyl(.05, .08, 1.6, 0x6b5340, -.3, 3, -.15, 6, .3, 0, .6);
  const V = new THREE.Vector3();
  for (let i = 0; i < 130; i++) {
    const a = q() * 6.283, c = q() * 2 - 1, rr = .55 + .45 * Math.cbrt(q()), s = Math.sqrt(1 - c * c); V.set(Math.cos(a) * s * 1.75 * rr, c * 1.65 * rr, Math.sin(a) * s * 1.75 * rr); const k0 = lf.nor.length;
    const shade = new THREE.Color().setScalar(.62 + .30 * (c * .5 + .5) + .22 * (rr - .55)); lf.add(new THREE.PlaneGeometry(1.25, 1.25), shade, V.x, 4.1 + V.y, V.z, q() * 6, q() * 6, q() * 6);
    const N = V.clone(); N.y += .5; N.normalize(); for (let k = k0; k < lf.nor.length; k += 3) { lf.nor[k] = N.x; lf.nor[k + 1] = N.y; lf.nor[k + 2] = N.z; }
  }
  const leafM = S({ map: T.leaves(), alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, roughness: .85, envMapIntensity: .6 });
  leafM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  const place = (o, [x, z, s], i) => { o.position.set(...TR(x, z)); o.scale.setScalar(s); o.rotation.y = i * 2.4; };
  inst(tk.geometry(), S({ vertexColors: true, roughness: 1 }), trees, place);
  const col = new THREE.Color(); inst(lf.geometry(), leafM, trees, (o, t, i, m) => { place(o, t, i); m.setColorAt(i, col.setHSL(.23 + (i * 37 % 10) * .008, .32, .78 + (i * 13 % 7) * .03)); });
  scene.add(lawn.mesh(S({ map: T.grass(), roughness: 1 })));

  // --- Ufuk tepeleri, yol sonlari ---
  const hl = new Mesher(), hr = rng(9); for (let k = 0; k < 2; k++) { const rad = 470 - k * 30, N = 90, hh = i => (i %= N, (k ? 16 : 36) + Math.sin(i * .35 + k) * 11 + Math.sin(i * .9 + k * 2) * 7 + Math.sin(i * 2.1) * 3); for (let i = 0; i < N; i++) { const a = -i / N * 6.2832, b = -(i + 1) / N * 6.2832, p = (t, y) => [Math.cos(t) * rad, y, Math.sin(t) * rad]; hl.quad(p(b, -20), p(a, -20), p(a, hh(i)), p(b, hh(i + 1)), undefined, k ? 0x9bb0a8 : 0xa9bfcf); } }
  const hills = new THREE.Mesh(hl.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); hills.renderOrder = -.5; scene.add(hills); out.hills = hills;
  const bar = (x, z, h) => { for (let i = -2; i <= 2; i++) { const a = h ? [x, z + i * 2.3] : [x + i * 2.3, z]; misc.box(h ? .3 : 2.1, .8, h ? 2.1 : .3, i % 2 ? 0xf2f2ee : 0xcf2a24, a[0], groundH(a[1]) + .4, a[1]); } };
  for (const z of Z) { bar(BOUND.x0 + 6, z, true); bar(BOUND.x1 - 6, z, true); } for (const x of X) { bar(x, BOUND.z0 + 6); bar(x, BOUND.z1 - 6); }

  // --- Park halindeki araclar ---
  const skip = (x, z) => (x > START_X[0] && x < START_X[1] && z > 0 && z < 8) || (Math.abs(x - PED_X) < 13 && Math.abs(z) < 8) || (z < Z[2] && z > Z[2] - 8 && x > REV_ZONE.x0 - 8 && x < REV_ZONE.x1 + 8) || (z < 0 && z > -8 && x > 30 && x < 92) || (x > X[2] && x < X[2] + 8 && z > HILL_ZONE.z0 - 6 && z < HILL_ZONE.z1 + 6);
  const START_X = [10, 62];
  const addP = (x, z, dir) => { if (!skip(x, z)) out.parked.push({ x, z, dir, c: Math.floor(R() * 8) }); };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) for (let x = X[i] + 36; x < X[i + 1] - 34; x += 6.4) { if (R() < .55) addP(x + R() * .4, Z[j] + PARK + .25, DIR.E); if (R() < .55) addP(x + R() * .4, Z[j] - PARK - .25, DIR.W); }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let z = Z[j + 1] + 36; z < Z[j] - 34; z += 6.4) { if (R() < .5) addP(X[i] - PARK - .25, z, DIR.S); if (R() < .5) addP(X[i] + PARK + .25, z, DIR.N); }
  out.parked.push({ x: PARK_SLOT.x0 - 2.15, z: -PARK - .2, dir: DIR.W, c: 1 }, { x: PARK_SLOT.x1 + 2.15, z: -PARK - .2, dir: DIR.W, c: 5 });
  const cn = new Mesher(); cn.cyl(.02, .15, .62, 0xf0541e, 0, .33, 0, 16); cn.cyl(.075, .105, .16, 0xf5f5f0, 0, .36, 0, 16); cn.box(.38, .04, .38, 0x2a2a2a, 0, .02, 0);
  const cg = cn.geometry(), cm = S({ vertexColors: true, roughness: .6 });
  for (const [x, z] of [[PARK_SLOT.x0 + .1, -HALF - .35], [PARK_SLOT.x1 - .1, -HALF - .35], [REV_ZONE.x0, Z[2] - LANE_EDGE - .3], [REV_ZONE.x1 + 2, Z[2] - LANE_EDGE - .3]]) { const m = new THREE.Mesh(cg, cm); m.position.set(x, groundH(z) + (curbDepth(x, z) > 0 ? CURB_H : 0), z); m.castShadow = true; scene.add(m); out.cones.push({ x, z, r: .17, mesh: m }); }

  scene.add(misc.mesh(S({ vertexColors: true, roughness: .72, side: THREE.DoubleSide }), true));
  out.update = (t, x, z, cam) => { dome.position.copy(cam); dome.material.uniforms.t.value = t; hills.position.set(cam.x, 0, cam.z); const k = 62 * 2 / 2048 * 4, sx = Math.round(x / k) * k, sz = Math.round(z / k) * k, gy = groundH(z); sun.target.position.set(sx, gy, sz); sun.position.set(sx, gy, sz).addScaledVector(SUN, 130); out.updateLights(t); };
  return out;
}
