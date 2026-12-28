// The island: sky, sea, land, path and plants. Distances are metres; the path runs towards -z.
import * as THREE from 'three';
import { Kit, glow, paint, paintTwoSided, sand } from './kit.js';
import { LANDS } from './lands.js';
import { clamp, fbm, lerp, makeRng, noise, smooth } from './util.js';

export const GROUND = 2.2;
export const STOPS_AT = [24, 84, 144, 204, 264, 324];
export const RIVER = [217, 229];
const FROM = -48, TO = 400, CELL = 2.5, HALF = 100;
let land = LANDS[0]; // the island that is built right now
const X = (s) => land.bend * (9 * Math.sin(s * 0.021) + 3 * Math.sin(s * 0.047));
/** A place on the path: s metres along, `side` metres to the right. */
export function onPath(s, side = 0) {
  const dx = (X(s + 0.5) - X(s - 0.5)), l = Math.hypot(dx, 1);
  return { x: X(s) + side / l, y: GROUND, z: -s + (side * dx) / l, yaw: Math.atan2(-dx, 1) };
}
const shore = (x, z) => {
  const s = -z, w = 58 + 12 * Math.sin(s * 0.03 + 1) + 6 * Math.sin(s * 0.071);
  const ends = Math.min(s - FROM - 8, TO - 14 - s);
  return Math.min(w - Math.abs(x), ends * 1.1 + 12 - x * x * 0.006);
};
const river = (z) => { const s = -z, m = (RIVER[0] + RIVER[1]) / 2, h = (RIVER[1] - RIVER[0]) / 2; return smooth(h + 1.6, h - 1.6, Math.abs(s - m)); };
function heightAt(x, z) {
  const d = Math.abs(x - X(-z)), sh = shore(x, z);
  const hill = smooth(9, 32, d) * smooth(6, 34, sh) * (2 + fbm(x * 0.03 + 5, z * 0.03) * 13);
  let h = GROUND + hill + (noise(x * 0.12, z * 0.12) - 0.5) * 0.5 * smooth(5, 12, d);
  h = lerp(h, -3.4, river(z + Math.sin(x * 0.08) * 3 * smooth(6, 20, d)));
  return lerp(-5, h, smooth(-9, 9, sh));
}

function sky(scene) {
  const g = new THREE.Group(), c = Object.fromEntries(Object.entries(land.sky).map(([k, v]) => [k, { value: new THREE.Color(v) }]));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: c,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,mid,horizon,fog;void main(){float h=normalize(d).y;
      vec3 c=mix(fog,horizon,smoothstep(-.02,.07,h));c=mix(c,mid,smoothstep(.05,.26,h));c=mix(c,top,smoothstep(.22,.75,h));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  }));
  dome.renderOrder = -10; g.add(dome);
  const rng = makeRng(2031 + land.seed);
  const maps = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
    const x = cv.getContext('2d'), puffs = [];
    for (let i = 0; i < 34; i++) { const u = rng() * 2 - 1, r = 26 + rng() * 34 * (1.2 - Math.abs(u)); puffs.push([256 + u * 185, 205 - rng() * 120 * (1 - u * u) - r * 0.2, r]); }
    puffs.sort((a, b) => a[1] - b[1]);
    for (const [px, py, r] of puffs) {
      const gr = x.createRadialGradient(px - r * 0.3, py - r * 0.35, r * 0.1, px, py, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.72, 'rgba(250,250,252,.96)'); gr.addColorStop(0.9, 'rgba(226,236,246,.75)'); gr.addColorStop(1, 'rgba(226,236,246,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
    x.globalCompositeOperation = 'destination-out';
    const f = x.createLinearGradient(0, 165, 0, 240); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000');
    x.fillStyle = f; x.fillRect(0, 0, 512, 256);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: maps[i % 3], color: land.cloud, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const a = (i / 14) * 6.283 + rng() * 0.25, s = 210 + rng() * 230;
    m.position.set(Math.sin(a) * 1300, 170 + rng() * 250, -Math.cos(a) * 1300); m.scale.set(s * (i % 2 ? 1 : -1), s, 1); m.lookAt(0, 60, 0); m.renderOrder = -9; g.add(m);
  }
  scene.add(g); return g;
}

function ground() {
  const nx = Math.ceil((HALF * 2) / CELL) + 1, nz = Math.ceil((TO - FROM + 40) / CELL) + 1, z0 = -TO - 20;
  const pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = [], c = new THREE.Color();
  const P = Object.fromEntries(Object.entries(land.ground).map(([k, v]) => [k, new THREE.Color(v)]));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = -HALF + i * CELL, z = z0 + j * CELL, h = heightAt(x, z);
    pos.set([x, h, z], k * 3);
    const slope = Math.hypot(heightAt(x + 1.2, z) - heightAt(x - 1.2, z), heightAt(x, z + 1.2) - heightAt(x, z - 1.2)) / 2.4;
    const d = Math.abs(x - X(-z)), sh = shore(x, z), n = noise(x * 0.09, z * 0.09);
    c.copy(P.beach).lerp(P.grass, smooth(9, 20, sh + n * 8) * smooth(4.5, 9, d + n * 2)).lerp(P.deep, smooth(0.5, 1, noise(x * 0.05 + 9, z * 0.05)) * smooth(16, 30, sh) * smooth(9, 14, d));
    c.lerp(P.steep, smooth(0.75, 1.3, slope)); c.lerp(P.wet, smooth(0.9, -1, h) * 0.6);
    col.set([c.r, c.g, c.b], k * 3);
    if (i < nx - 1 && j < nz - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, sand('ground', 0.02)); m.receiveShadow = true; return m;
}
function path() {
  const out = new THREE.Group();
  for (const [a, b] of [[FROM + 26, RIVER[0] - 1.2], [RIVER[1] + 1.2, 352]]) for (const [wide, lift, color, key, order] of [[5.1, 0.07, land.ground.verge, 'verge', 1], [3.9, 0.12, land.ground.path, 'path', 2]]) {
    const pos = [], col = [], idx = [], c = new THREE.Color(color), n = Math.ceil((b - a) / 1.2);
    for (let r = 0; r <= n; r++) {
      const s = lerp(a, b, r / n), end = Math.min(1, 0.55 + Math.min(r, n - r) * 0.12);
      for (let q = 0; q <= 8; q++) {
        const u = q / 4 - 1, p = onPath(s, u * wide * end * (1 + (noise(s * 0.3, u > 0 ? 40 : 0) - 0.5) * 0.35));
        pos.push(p.x, Math.max(GROUND, heightAt(p.x, p.z)) + lift, p.z); col.push(c.r, c.g, c.b);
        if (r < n && q < 8) { const k = r * 9 + q; idx.push(k, k + 1, k + 9, k + 1, k + 10, k + 9); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, sand(key, 0.012, { polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -6 * order })); m.receiveShadow = true; m.renderOrder = order; out.add(m);
  }
  return out;
}
export function sea(time, color = land.sea) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform float uT;').replace('#include <color_fragment>', `
      float w=sin(vP.x*.35+uT*.8+sin(vP.z*.22+uT*.5)*2.)*sin(vP.z*.5-uT*.7+sin(vP.x*.17)*2.);
      float far=1.-smoothstep(120.,420.,length(vP-cameraPosition));
      diffuseColor.rgb+=vec3(.75,.9,.9)*smoothstep(.8,.86,w)*.45*far; diffuseColor.rgb*=1.+.06*w;`);
  };
  const w = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), m); w.position.z = -180; return w;
}
/** Lava fills the river: bright crust that slowly flows. */
function lava(time) {
  const m = new THREE.ShaderMaterial({ uniforms: { uT: time }, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p;uniform float uT;void main(){float w=sin(p.x*.5+uT*.7+sin(p.y*.6+uT*.4)*2.)*sin(p.y*.9-uT*.3+sin(p.x*.3)*2.);
      vec3 c=mix(vec3(.93,.2,.05),vec3(1.,.55,.08),smoothstep(-.5,.5,w));c=mix(c,vec3(1.,.86,.3),smoothstep(.62,.72,w));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }` });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(84, 26).rotateX(-Math.PI / 2), m); w.position.set(0, 0.5, -(RIVER[0] + RIVER[1]) / 2); return w;
}

// Plants and stones, in the same style as the Tour Bus roads.
function palm(bend, [leaf, leafLow, young, youngLow] = ['#74b53a', '#33752f', '#a4d245', '#6faf35']) {
  const k = new Kit(), rows = 4, H = 9, at = (t) => [bend * t * t * 2.2, t * H, bend * t * 0.4];
  for (let i = 0; i < rows; i++) {
    const [x, y, z] = at(i / rows), [x2] = at((i + 1) / rows);
    k.cyl(0.52 - i * 0.045, 0.36 - i * 0.03, H / rows + 0.1, i % 2 ? '#b98655' : '#a87445', { p: [x, y - 0.4, z], r: [0, 0, -Math.atan((x2 - x) / (H / rows))], seg: 5, low: '#7d5230' });
  }
  const [cx, cy, cz] = at(1);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 8 - ring * 2; i++) {
    const a = (i + ring * 0.5) * (Math.PI * 2 / (8 - ring * 2)), len = ring ? 4 : 5.2, up = ring ? 0.75 : 0.25;
    k.group({ p: [cx, cy - 0.5, cz], r: [0, a, 0] }, () => {
      const p = [], n = 3, spine = (t) => [0, Math.sin(t * 2.5) * 1.5 * (up + 0.5) - t * t * (ring ? 1.8 : 3.4), t * len];
      for (let s = 0; s < n; s++) for (const side of [-1, 1]) {
        const t0 = s / n, t1 = (s + 1) / n, w0 = Math.sin(Math.min(1, t0 * 1.15 + 0.12) * Math.PI) * 0.85, w1 = s === n - 1 ? 0 : Math.sin(Math.min(1, t1 * 1.15 + 0.12) * Math.PI) * 0.85;
        const A = spine(t0), B = spine(t1), C = [side * w0, A[1] - w0 * 0.5, A[2] - 0.15], D = [side * w1, B[1] - w1 * 0.5, B[2] - 0.15];
        side > 0 ? p.push(A, B, C, C, B, D) : p.push(A, C, B, C, D, B);
      }
      k.tris(p, ring ? young : leaf, { low: ring ? youngLow : leafLow });
    });
  }
  for (let i = 0; i < 3; i++) k.ball(0.36, '#d98a2b', { p: [cx + Math.cos(i * 1.6) * 0.5, cy - 0.7, cz + Math.sin(i * 1.6) * 0.5], seg: 5, rows: 3 });
  return k.geometry();
}
function rock(seed, color, low) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const s = 0.78 + noise(P.getX(i) * 1.6 + seed, P.getY(i) * 1.6 + P.getZ(i) * 2.3 + seed) * 0.5; P.setXYZ(i, P.getX(i) * s, P.getY(i) * s * 0.85, P.getZ(i) * s); }
  return new Kit().add(g, color, { low, flat: true, p: [0, 0.35, 0] }).geometry();
}
const shrub = () => { const k = new Kit(); for (const [x, y, z, r] of [[0, 0.6, 0, 0.9], [0.8, 0.45, 0.2, 0.65], [-0.75, 0.4, 0.1, 0.62], [0.1, 0.4, 0.75, 0.6]]) k.ball(r, '#7dbf3c', { p: [x, y, z], seg: 9, rows: 6, low: '#3f8a35' }); return k.geometry(); };
const flower = (color) => { const k = new Kit(); for (const [x, z, h] of [[0, 0, 0.7], [0.5, 0.25, 0.5], [-0.35, 0.4, 0.55]]) { k.cyl(0.04, 0.05, h, '#4f9a35', { p: [x, 0, z], seg: 5 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.ball(0.13, color, { p: [x + Math.cos(a) * 0.15, h, z + Math.sin(a) * 0.15], s: [1, 0.5, 1], seg: 6, rows: 4 }); } k.ball(0.1, '#ffd54a', { p: [x, h + 0.04, z], seg: 6, rows: 4 }); } return k.geometry(); };

function pine() {
  const k = new Kit(); k.cyl(0.3, 0.42, 1.6, '#8a5a33', { p: [0, -0.3, 0], seg: 7, low: '#5f3d22' });
  [[2.3, 2.9, 1], [1.85, 2.6, 2.7], [1.35, 2.3, 4.3]].forEach(([r, h, y]) => { k.add(new THREE.ConeGeometry(r, h, 9), '#4f9a62', { p: [0, y + h / 2, 0], low: '#27634a' }); k.add(new THREE.ConeGeometry(r * 0.66, h * 0.62, 9), '#ffffff', { p: [0, y + h * 0.7, 0], low: '#dcebf6' }); });
  return k.geometry();
}
function mushroom(cap, low) {
  const k = new Kit(); k.cyl(0.42, 0.62, 3.4, '#fff0e0', { p: [0, -0.2, 0], seg: 10, low: '#d8b0b8' });
  k.add(new THREE.SphereGeometry(2.1, 18, 9, 0, 6.2832, 0, 1.65), cap, { p: [0, 2.7, 0], s: [1, 0.85, 1], low });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, u = 0.35 + (i % 3) * 0.33; k.ball(0.26, '#fff6c9', { p: [Math.sin(u) * Math.cos(a) * 2.05, 2.7 + Math.cos(u) * 1.74, Math.sin(u) * Math.sin(a) * 2.05], s: [1, 0.6, 1], seg: 8, rows: 5, low: '#ffe08a' }); }
  return k.geometry();
}
const lump = (top, low) => { const k = new Kit(); for (const [x, y, z, r] of [[0, 0.4, 0, 0.9], [0.8, 0.3, 0.2, 0.62], [-0.7, 0.28, 0.1, 0.6]]) k.ball(r, top, { p: [x, y, z], s: [1, 0.75, 1], seg: 9, rows: 6, low }); return k.geometry(); };
function broad(leaf, low, size) {
  const k = new Kit(); k.cyl(0.42, 0.8, 5.2, '#8a5a33', { p: [0, -0.4, 0], seg: 7, low: '#5f3d22' });
  for (const [x, y, z, r] of [[0, 6.3, 0, 2.3], [1.7, 5.4, 0.3, 1.6], [-1.6, 5.5, -0.3, 1.7], [0.2, 5.2, 1.6, 1.4], [-0.3, 5.3, -1.6, 1.4]]) k.ball(r * size, leaf, { p: [x, y, z], s: [1, 0.72, 1], seg: 11, rows: 7, low });
  for (const [x, z, h] of [[1.9, 0.9, 2.3], [-1.8, 0.7, 1.7], [0.4, -2, 2]]) k.cyl(0.06, 0.06, h, '#4f9a35', { p: [x, 5.2 - h, z], seg: 4 }); return k.geometry();
}
function fern() { const k = new Kit(); for (let i = 0; i < 7; i++) { const a = i * 0.898; k.ball(0.75, i % 2 ? '#7dcf4a' : '#58b03a', { p: [Math.cos(a) * 0.62, 0.5, Math.sin(a) * 0.62], s: [1.15, 0.14, 0.4], r: [0, -a, 0.6], seg: 8, rows: 5, low: '#2f7a35' }); } return k.geometry(); }
function house(wall, low, roof, roofLow) {
  const k = new Kit(); k.box(3.2, 3.6, 3, wall, { p: [0, -0.3, 0], low }).add(new THREE.ConeGeometry(2.75, 1.9, 4), roof, { p: [0, 4.2, 0], r: [0, Math.PI / 4, 0], low: roofLow });
  for (let s = 0; s < 4; s++) k.group({ r: [0, s * Math.PI / 2, 0] }, () => { const z = s % 2 ? 1.61 : 1.51; if (s === 0) k.round(0.85, 1.6, 0.14, 0.05, '#8a5a3a', { p: [0, 0.7, z] }); for (const x of [-0.95, 0.95]) k.round(0.62, 0.75, 0.12, 0.05, '#6fc4e0', { p: [x, 2.2, z], low: '#3a8fb8' }).box(0.78, 0.14, 0.24, '#ffffff', { p: [x, 1.68, z] }); }); return k.geometry();
}
function sunflowers() {
  const k = new Kit(); for (const [x, z, h, a] of [[0, 0, 5.2, 0], [1.1, 0.5, 4, 0.5], [-1, 0.4, 4.4, -0.4]]) { k.cyl(0.13, 0.18, h, '#5fa53a', { p: [x, -0.2, z], seg: 6, low: '#34701a' }); for (const s of [-1, 1]) k.ball(0.5, '#7dbf3c', { p: [x + s * 0.5, h * 0.45 + s * 0.3, z], s: [1.2, 0.25, 0.6], r: [0, 0, s * 0.4], low: '#3f8a35', seg: 8, rows: 5 }); k.group({ p: [x, h, z], r: [-0.25, a, 0] }, () => { for (let i = 0; i < 12; i++) { const q = i * 0.5236; k.ball(0.36, i % 2 ? '#ffd23a' : '#ffb82e', { p: [Math.cos(q) * 0.75, Math.sin(q) * 0.75, 0.05], s: [1.3, 0.6, 0.35], r: [0, 0, q], low: '#e0922a', seg: 7, rows: 5 }); } k.ball(0.6, '#8a5a33', { p: [0, 0, 0.1], s: [1, 1, 0.4], low: '#5f3d22', seg: 12, rows: 8 }); }); } return k.geometry();
}
function appleTree() { const k = new Kit(); k.cyl(0.4, 0.7, 3.2, '#8a5a33', { p: [0, -0.3, 0], seg: 7, low: '#5f3d22' }); for (const [x, y, z, r] of [[0, 4.8, 0, 2.1], [1.4, 4, 0.2, 1.4], [-1.4, 4.1, -0.1, 1.4], [0.1, 3.9, 1.2, 1.3]]) k.ball(r, '#7dbf3c', { p: [x, y, z], seg: 11, rows: 8, low: '#3f8a35' }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 3.7 + (i % 4) * 0.7, r = 2.05 - Math.abs(y - 4.2) * 0.35; k.ball(0.26, '#f2385a', { p: [Math.cos(a) * r, y, Math.sin(a) * r], seg: 7, rows: 5, low: '#a5173a' }); } return k.geometry(); }
function hay() { const k = new Kit(); k.cyl(1.1, 1.1, 1.7, '#f0c94a', { centered: true, p: [0, 0.85, 0], r: [0, 0, Math.PI / 2], seg: 16, low: '#c9962a' }); for (const x of [-0.45, 0.45]) k.add(new THREE.TorusGeometry(1.11, 0.05, 5, 18).rotateY(Math.PI / 2), '#a8752a', { p: [x, 0.85, 0] }); for (const s of [-1, 1]) for (const r of [0.75, 0.4]) k.add(new THREE.TorusGeometry(r, 0.05, 5, 16).rotateY(Math.PI / 2), '#c9962a', { p: [s * 0.86, 0.85, 0] }); return k.geometry(); }
function lollipop(a, b) { const k = new Kit(); k.cyl(0.17, 0.17, 4.6, '#ffffff', { p: [0, -0.3, 0], seg: 8, low: '#f0dce6' }); [[2, a], [1.6, b], [1.2, a], [0.8, b], [0.4, a]].forEach(([r, c], n) => k.cyl(r, r, 0.6 + n * 0.09, c, { centered: true, p: [0, 5.9, 0], r: [Math.PI / 2, 0, 0], seg: 26, low: c })); return k.geometry(); }
function cotton() { const k = new Kit(); k.cyl(0.32, 0.5, 3.4, '#8a5236', { p: [0, -0.3, 0], seg: 8, low: '#5a3020' }); for (const [x, y, z, r] of [[0, 5.4, 0, 1.9], [1.3, 4.5, 0.3, 1.35], [-1.3, 4.6, -0.2, 1.4], [0.1, 4.3, 1.1, 1.2], [0.2, 6.7, -0.1, 1.2]]) k.ball(r, '#bfe6ff', { p: [x, y, z], seg: 11, rows: 8, low: '#c89af0' }); return k.geometry(); }
const drop = (c, low) => new Kit().add(new THREE.LatheGeometry([[0.9, -0.2], [0.95, 0.25], [0.75, 0.95], [0.45, 1.4], [0, 1.5]].map((p) => new THREE.Vector2(...p)), 14), c, { low }).geometry();
function crystals(sets) {
  const k = new Kit(); sets.forEach(([x, z, h, c, low], i) => k.group({ p: [x, -0.3, z], r: [z * 0.16, i, -x * 0.16] }, () => k.add(new THREE.CylinderGeometry(h * 0.13, h * 0.17, h * 0.75, 6), c, { p: [0, h * 0.375, 0], flat: true, low }).add(new THREE.ConeGeometry(h * 0.13, h * 0.26, 6), '#f4ecff', { p: [0, h * 0.88, 0], flat: true, low: c }))); return k.geometry();
}
function tent(c, low) { const k = new Kit(); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.1, 0.12, 3, '#fff4e0', { p: [a * 1.5, -0.2, b * 1.2], seg: 6, low: '#c9a878' }); k.round(3, 0.25, 1.2, 0.08, '#c98f52', { p: [0, 1.1, 0.7], low: '#7d5230' }); for (let n = 0; n < 8; n++) k.add(new THREE.ConeGeometry(2.6, 1.9, 2, 1, false, n * 0.7854, 0.7854), n % 2 ? '#ffffff' : c, { p: [0, 3.7, 0], low: n % 2 ? '#e3d9d0' : low }); k.ball(0.25, '#ffd15a', { p: [0, 4.75, 0], seg: 9, rows: 7 }); return k.geometry(); }
function bloom(c, low, h) { const k = new Kit(); k.cyl(0.18, 0.28, h, '#63b52f', { p: [0, -0.2, 0], seg: 7, low: '#34701a' }); for (const s of [-1, 1]) k.ball(0.8, '#7dcf4a', { p: [s * 0.75, h * 0.4 + s * 0.3, 0], s: [1.1, 0.16, 0.5], r: [0, 0, s * 0.45], low: '#34701a', seg: 9, rows: 6 }); for (let n = 0; n < 8; n++) { const a = n * 0.7854; k.ball(0.75, c, { p: [Math.cos(a) * 1.15, h + 0.1, Math.sin(a) * 1.15], s: [1.25, 0.35, 0.8], r: [0, -a, 0.35], low, seg: 9, rows: 7 }); } k.ball(0.75, '#ffd23a', { p: [0, h + 0.15, 0], s: [1, 0.6, 1], low: '#e0922a', seg: 12, rows: 8 }); return k.geometry(); }
function pile(colors) { const k = new Kit(); let y = -0.3; colors.forEach(([c, low], n) => { const r = 1.55 - n * 0.32; k.ball(r, c, { p: [(n % 2 ? 0.18 : -0.12), y + r * 0.62, n % 2 ? 0.1 : -0.08], s: [1.1, 0.68, 1], low, seg: 13, rows: 9 }); y += r * 1.22; }); return k.geometry(); }
function storyTree(c, low, light) { const k = new Kit(); k.cyl(0.35, 0.6, 3.6, '#7a4a5a', { p: [0, -0.3, 0], seg: 8, low: '#4a2a3a' }); for (let n = 0; n < 18; n++) { const a = n * 2.4, u = n / 17, r = 2.2 * Math.sqrt(1 - (u * 2 - 1) ** 2 * 0.85); k.box(1.25, 0.09, 0.95, n % 3 ? c : light, { p: [Math.cos(a) * r, 3 + u * 3.6, Math.sin(a) * r], r: [Math.sin(a) * 0.55, -a, 0.5], centered: true, low: n % 3 ? low : '#e8d4b8' }); } k.ball(1.5, c, { p: [0, 4.7, 0], s: [1, 1.15, 1], low, seg: 12, rows: 9 }); return k.geometry(); }
function stalagmite(c, low) { const k = new Kit(); for (const [x, z, h, r] of [[0, 0, 6, 1.1], [1.3, 0.4, 3.6, 0.7], [-1.1, 0.5, 4.2, 0.75], [0.3, -1.1, 2.6, 0.55]]) k.add(new THREE.ConeGeometry(r, h, 7), c, { p: [x, h / 2 - 0.3, z], flat: true, low }); return k.geometry(); }
function coral(c, low) { const k = new Kit(); for (const [x, z, h, t] of [[0, 0, 4.6, 0], [0.9, 0.3, 3.2, -0.5], [-0.9, 0.2, 3.6, 0.45], [0.3, -0.8, 2.8, 0.25], [-0.4, 0.8, 2.4, -0.3]]) k.group({ p: [x, -0.3, z], r: [t * 0.4, 0, t] }, () => k.cyl(0.22, 0.4, h, c, { seg: 8, low }).ball(0.48, c, { p: [0, h, 0], seg: 10, rows: 7, low: c })); return k.geometry(); }
function spooky(c, low) { const k = new Kit(); k.cyl(0.3, 0.6, 4.4, '#5a4a6a', { p: [0, -0.3, 0], seg: 7, low: '#2f2640' }); for (const [x, y, z, r] of [[0, 5, 0, 1.7], [1.3, 4.2, 0.3, 1.2], [-1.3, 4.3, -0.2, 1.25], [0.2, 6.1, -0.3, 1.1]]) k.ball(r, c, { p: [x, y, z], s: [1, 0.8, 1], seg: 10, rows: 7, low }); for (const [x, y, z] of [[1.6, 4.9, 1], [-1.2, 5.3, 1.1], [0.5, 6.5, 0.8]]) k.ball(0.22, '#fff4a0', { p: [x, y, z], seg: 8, rows: 6, low: '#ffd15a' }); return k.geometry(); }
/** Two trees, two rocks, a bush and two flowers for each kind of land. */
export const PLANTS = {
  palms: () => [palm(1), palm(-0.6), rock(1, '#d9a560', '#9a6236'), rock(9, '#c98f52', '#87502d'), shrub(), flower('#ff7d9b'), flower('#ffffff')],
  jungle: () => [broad('#58b03a', '#256a30', 1), broad('#7dcf4a', '#2f7a35', 0.85), rock(1, '#9aa07a', '#59624a'), rock(9, '#7f8f6a', '#465540'), fern(), flower('#ff5a8a'), flower('#ffb02e')],
  town: () => [house('#ffd9a0', '#e8a868', '#f0602a', '#b83a1a'), house('#a8dcf0', '#6fb0d0', '#f2557a', '#b0284a'), rock(1, '#f0c8a0', '#b8805a'), rock(9, '#e0b088', '#a87050'), shrub(), flower('#f2385a'), flower('#ffffff')],
  crystals: () => [crystals([[0, 0, 6.5, '#8fe0e8', '#3a8fb8'], [1.2, 0.5, 4.2, '#c8a8f4', '#7a5fc0'], [-1.1, 0.6, 3.6, '#8fe0e8', '#3a8fb8'], [0.2, -1.2, 3, '#ffb0dc', '#b85f9a']]), crystals([[0, 0, 5.2, '#c8a8f4', '#7a5fc0'], [-1.2, 0.2, 3.7, '#ffb0dc', '#b85f9a'], [0.9, -0.8, 3, '#8fe0e8', '#3a8fb8']]), rock(1, '#a8a0dc', '#5f5a9c'), rock(9, '#8fb0d0', '#4f709c'), lump('#a8e8dc', '#4f9fb0'), flower('#c8a8f4'), flower('#ffffff')],
  farm: () => [appleTree(), sunflowers(), hay(), rock(9, '#d9b070', '#9a7236'), shrub(), flower('#f2385a'), flower('#4f8fe0')],
  candy: () => [lollipop('#f2385a', '#ffffff'), cotton(), drop('#ffc62e', '#e0851a'), drop('#7bcf3a', '#3f8a24'), lump('#ffffff', '#f4c4dc'), flower('#ffffff'), flower('#5fc8f0')],
  embers: () => [palm(1, ['#f2a03a', '#c9622a', '#ffc85a', '#e0852f']), palm(-0.6, ['#e0702f', '#a8432a', '#ffb04a', '#d9702f']), rock(1, '#a8604a', '#5f3434'), rock(9, '#8a4a40', '#4a2a30'), lump('#e8a03c', '#a8552a'), flower('#ff5a3c'), flower('#ffd54a')],
  pines: () => [pine(), pine(), rock(1, '#d6ecfa', '#7fa9cc'), rock(9, '#bfe0f5', '#6f9cc4'), lump('#ffffff', '#cfe3f2'), flower('#6fb6ee'), flower('#ff8fa8')],
  tents: () => [tent('#2fb89a', '#13705c'), broad('#4fb878', '#1f6a4a', 0.9), rock(1, '#ffd15a', '#b87a1c'), rock(9, '#b8a88a', '#7a6a50'), shrub(), flower('#ffd23a'), flower('#ffffff')],
  blooms: () => [bloom('#ff7d9b', '#d9436a', 5), bloom('#6fb0f0', '#3f6fc0', 6.4), rock(1, '#d9b88a', '#8a6a42'), rock(9, '#b8b0a0', '#7a7264'), shrub(), flower('#ff8a3a'), flower('#c8a8f4')],
  stones: () => [pile([['#c9b8c4', '#8a7488'], ['#e8c8a0', '#a8805a'], ['#a8b0c8', '#6a7290']]), broad('#d9a03a', '#8a5a1c', 0.85), rock(1, '#b8a0b0', '#6f5a70'), rock(9, '#d0b8a0', '#8a7058'), lump('#a8a45a', '#6a6a34'), flower('#f2385a'), flower('#ffd23a')],
  tales: () => [storyTree('#e88ab0', '#9a4a80', '#fff4dc'), storyTree('#8f7ae0', '#4f3f9a', '#ffe8c8'), rock(1, '#c890b0', '#7a4a70'), rock(9, '#a88ac8', '#5f4a8a'), lump('#d89ac0', '#8a5a90'), flower('#ffe08a'), flower('#ffffff')],
  caves: () => [stalagmite('#8a7ab0', '#4f3f7a'), crystals([[0, 0, 5.6, '#8fe0e8', '#3a8fb8'], [1.2, 0.5, 3.8, '#c8a8f4', '#7a5fc0'], [-1.1, 0.6, 3.2, '#a8f0b8', '#3f9a6a']]), rock(1, '#8a80a8', '#4f466a'), rock(9, '#6f6890', '#3f3a5a'), lump('#7a70a0', '#4a4270'), flower('#8fe0e8'), flower('#ffb0dc')],
  mystery: () => [spooky('#8f7ae0', '#4f3f9a'), spooky('#6fb0c8', '#3a6a8a'), rock(1, '#a8a0c8', '#5f5a80'), rock(9, '#8a86a8', '#4f4a6a'), lump('#9a8ad0', '#5a4a8a'), flower('#ffe08a'), flower('#c8f0ff')],
  reef: () => [palm(1), coral('#ff8fb8', '#d95a8c'), rock(1, '#f0d8b0', '#b89a70'), rock(9, '#e8c8a0', '#a8885a'), coral('#ffb04a', '#e0702a'), flower('#ff8a5a'), flower('#8fe0e8')],
  garden: () => [appleTree(), bloom('#ff7d9b', '#d9436a', 4.6), rock(1, '#d9b88a', '#8a6a42'), rock(9, '#c8b090', '#7a6a50'), shrub(), flower('#f2385a'), flower('#ffd23a')],
  mushrooms: () => [mushroom('#f2557a', '#a5307a'), mushroom('#6f7fe0', '#4a4a9a'), rock(1, '#b88ad0', '#6a4a90'), rock(9, '#8f9ae0', '#4f559a'), lump('#6fc8a8', '#3a8a8f'), flower('#ffe08a'), flower('#9fe8ff')],
};
function plants(scene) {
  const [treeA, treeB, rockA, rockB, bush, one, other] = PLANTS[land.plants]();
  const rng = makeRng(land.seed), kinds = { palmA: [treeA, paintTwoSided], palmB: [treeB, paintTwoSided], rockA: [rockA, paint], rockB: [rockB, paint], shrub: [bush, paint], pink: [one, paint], white: [other, paint] };
  const spots = Object.fromEntries(Object.keys(kinds).map((k) => [k, []])), taken = [];
  const free = (x, z, r) => {
    const s = -z, d = Math.abs(x - X(s));
    if (shore(x, z) < 9 || river(z) > 0 || d < 7 + r || taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < t[2] + r)) return false;
    // Keep each stop open, in front and to the sides.
    return !STOPS_AT.some((a) => s > a - 12 && s < a + 26 && d < 14 + r);
  };
  const put = (kind, x, z, size, r) => { if (!free(x, z, r)) return; taken.push([x, z, r]); spots[kind].push([x, heightAt(x, z) - 0.1, z, rng() * 6.283, size]); };
  const any = (span) => [X(0) + (rng() * 2 - 1) * span, -(FROM + rng() * (TO - FROM))];
  for (let i = 0; i < 260; i++) put(rng() < 0.5 ? 'palmA' : 'palmB', ...any(62), 0.8 + rng() * 0.6, 2.4);
  for (let i = 0; i < 70; i++) put(rng() < 0.5 ? 'rockA' : 'rockB', ...any(55), 1 + rng() * 2.4, 2);
  for (let i = 0; i < 260; i++) put('shrub', ...any(50), 0.7 + rng() * 0.8, 1);
  for (let s = -20; s < 350; s += 3.2) for (const side of [-1, 1]) if (rng() < 0.6) { const p = onPath(s, side * (6.6 + rng() * 2)); if (river(p.z) === 0) spots[rng() < 0.5 ? 'pink' : 'white'].push([p.x, heightAt(p.x, p.z), p.z, rng() * 6, 0.8 + rng() * 0.6]); }
  const o = new THREE.Object3D();
  for (const [k, [geo, mat]] of Object.entries(kinds)) {
    const m = new THREE.InstancedMesh(geo, mat, spots[k].length);
    spots[k].forEach(([x, y, z, r, s], i) => { o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }
}
/** Mountains on the horizon. One of them is always the next island, so there is somewhere to dream of. */
function peaks(scene) {
  const out = [], puff = new Kit().ball(1, '#ffffff', { low: '#dfe8ee', seg: 12, rows: 8 }).geometry();
  for (const { x, z, size, color, low, tip, smoke } of land.peaks) {
    const k = new Kit(), g = new THREE.LatheGeometry([[150, -4], [120, 12], [84, 40], [52, 84], [30, 122], [22, 126], [12, 112]].map((p) => new THREE.Vector2(...p)), 22), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const n = 0.88 + noise(P.getX(i) * 0.03 + 50 + x, P.getZ(i) * 0.03 + 50) * 0.25; P.setX(i, P.getX(i) * n); P.setZ(i, P.getZ(i) * n); }
    k.add(g, color, { low, flat: true }); k.cyl(18, 14, 4, tip, { p: [0, 112, 0], seg: 16, low: smoke ? '#ff6a2b' : tip });
    if (!smoke) k.ball(24, tip, { p: [0, 116, 0], s: [1.1, 0.6, 1.1], low: tip });
    const m = k.mesh(paintTwoSided, false); m.position.set(x, 0, z); m.scale.setScalar(size); scene.add(m);
    if (smoke) for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(puff, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.9, fog: false })); scene.add(p); out.push({ p, at: i / 6, x, z, size }); }
  }
  return out;
}
function stars(scene) {
  const rng = makeRng(5), p = []; for (let i = 0; i < 260; i++) { const a = rng() * 6.283, h = 0.32 + rng() * 0.66, r = Math.sqrt(1 - h * h); p.push(Math.cos(a) * r * 1400, h * 1400, Math.sin(a) * r * 1400); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff6d8', size: 3, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); m.renderOrder = -9.5; scene.add(m);
}

export class Island {
  constructor(index = 0) {
    land = typeof index === 'object' ? index : LANDS[index]; this.index = index;
    const scene = (this.scene = new THREE.Scene()); scene.fog = new THREE.Fog(land.sky.fog, 130, 900);
    this.time = { value: 0 };
    // A bare island (Challenge Island) brings its own land, and only borrows the sky, the sea and the light.
    this.sky = sky(scene); scene.add(sea(this.time)); if (!land.bare) { scene.add(ground(), path()); plants(scene); } this.smoke = peaks(scene); if (land.lava) scene.add(lava(this.time)); if (land.stars) stars(this.sky);
    scene.add(new THREE.HemisphereLight('#d9efff', land.below, 1.75));
    const sun = (this.sun = new THREE.DirectionalLight(land.sun, 2.5)); this.sunDir = new THREE.Vector3(-0.55, 0.78, 0.5).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 20, far: 260 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.08;
    scene.add(sun, sun.target);
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.9, 0, 0, 0.8, 2.6, 0, 0.5, 0, 0, -0.9, -2.6, 0, 0.5, 0, 0, 0.8], 3));
    this.birds = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(b.clone(), new THREE.MeshBasicMaterial({ color: '#fffaf0', side: THREE.DoubleSide })); m.scale.setScalar(0.6); scene.add(m); return m; });
  }
  /** Frees graphics memory before the next island is built. */
  dispose() {
    this.scene.traverse((o) => {
      o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose();
      for (const m of [o.material ?? []].flat()) { m.map?.dispose(); if (![paint, paintTwoSided, glow].includes(m)) m.dispose(); }
    });
    this.sun.shadow.dispose();
  }
  update(t, focus, camera) {
    this.time.value = t; this.sky.position.copy(camera.position);
    this.birds.forEach((b, i) => {
      const a = t * 0.16 + i * 0.09 * (i % 2 ? 1 : -1), r = 60 + (i % 3) * 6; b.position.set(focus.x + Math.sin(a) * r, 30 + i * 1.6 + Math.sin(t + i) * 2, focus.z - 75 + Math.cos(a) * r); b.rotation.y = a - Math.PI / 2;
      const p = b.geometry.attributes.position, f = Math.sin(t * 7 + i) * 1.1; p.setY(2, f); p.setY(4, f); p.needsUpdate = true;
    });
    for (const { p, at, x, z, size } of this.smoke) { const u = (t * 0.03 + at) % 1; p.position.set(x + (u * 60 + Math.sin(at * 20) * 8) * size, (128 + u * 130) * size, z); p.scale.setScalar((12 + u * 34) * size); p.material.opacity = 0.85 * (1 - u) * smooth(0, 0.1, u); }
    const S = 3, x = Math.round(focus.x / S) * S, z = Math.round((focus.z - 8) / S) * S;
    this.sun.target.position.set(x, 2, z); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 130);
  }
}
export { heightAt, glow };
