// Hearts or stars along the path, and the sparkles for every good thing that happens.
import * as THREE from 'three';
import { star } from './clothes.js';
import { Kit, paint } from './kit.js';
import { STOPS_AT, onPath } from './island.js';
import { makeRng } from './util.js';

function heartShape(k) {
  const s = new THREE.Shape(); s.moveTo(0, -0.95 * k);
  s.bezierCurveTo(-0.35 * k, -0.6 * k, -1.05 * k, -0.15 * k, -1.05 * k, 0.38 * k); s.bezierCurveTo(-1.05 * k, 0.98 * k, -0.28 * k, 1.12 * k, 0, 0.5 * k);
  s.bezierCurveTo(0.28 * k, 1.12 * k, 1.05 * k, 0.98 * k, 1.05 * k, 0.38 * k); s.bezierCurveTo(1.05 * k, -0.15 * k, 0.35 * k, -0.6 * k, 0, -0.95 * k); return s;
}
const LOOKS = {
  heart: { shape: () => { const g = new THREE.ExtrudeGeometry(heartShape(0.5), { depth: 0.14, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.13, bevelSegments: 3, curveSegments: 7 }); g.translate(0, 0, -0.07); return g; }, main: '#ff4a6e', low: '#dd1540', shine: '#ffd5dd', glow: '#a80f34', burst: [1, 0.45, 0.6] },
  star: { shape: () => star(0.62, 0.16), main: '#ffd23a', low: '#ffab1a', shine: '#fff6d0', glow: '#c97a08', burst: [1, 0.85, 0.3] },
};
export const TRAILS = {
  glitter: () => [1, 0.8 + Math.random() * 0.2, 0.3 + Math.random() * 0.5], bubbles: () => [0.6 + Math.random() * 0.3, 0.92, 1],
  petals: () => [1, 0.55 + Math.random() * 0.35, 0.72 + Math.random() * 0.15], confetti: () => [[0.95, 0.25, 0.35], [1, 0.8, 0.2], [0.25, 0.7, 0.95], [0.5, 0.8, 0.3]][Math.floor(Math.random() * 4)],
  rainbow: (t) => { const c = new THREE.Color().setHSL((t * 0.45) % 1, 0.95, 0.6); return [c.r, c.g, c.b]; },
};
const MAX = 220;
export class Sparks {
  constructor(scene) {
    this.scene = scene; this.trailing = 0;
    const rng = makeRng(21); this.hearts = [];
    const legs = STOPS_AT.slice(1).map((s, i) => [STOPS_AT[i] + (i === 3 ? 28 : 26), s - 8]);
    for (const [leg, [a, b]] of legs.entries()) { const way = rng() * 6.3; for (let s = a, i = 0; s <= b; s += 2.6, i++) { if (i % 6 === 5) continue; const p = onPath(s, Math.sin(way + i * 0.42) * 2.6), m = new THREE.Mesh(); m.position.set(p.x, p.y + 1.15, p.z); m.castShadow = true; scene.add(m); this.hearts.push({ m, s, leg, i, y: p.y + 1.15, taken: false }); } }
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    const pts = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['tint', 4], ['size', 1]]) pts.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX * size), size));
    this.points = new THREE.Points(pts, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { map: { value: new THREE.CanvasTexture(c) }, px: { value: 1000 } },
      vertexShader: 'attribute vec4 tint;attribute float size;varying vec4 c;uniform float px;void main(){c=tint;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*px/-m.z;}',
      fragmentShader: 'varying vec4 c;uniform sampler2D map;void main(){gl_FragColor=c*vec4(1.,1.,1.,texture2D(map,gl_PointCoord).a);}',
    }));
    this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points); this.live = [];
  }
  /** Hearts or stars, as the player chose. */
  setCharm(kind) {
    if (this.kind === kind) return; this.kind = kind; const l = LOOKS[kind] ?? LOOKS.heart, old = this.hearts[0]?.m; if (this.dressed) { old.geometry.dispose(); old.material.dispose(); } this.dressed = true; this.tint = l.burst;
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: l.shine, emissive: l.glow, emissiveIntensity: 0.55 }), geo = new Kit().add(l.shape(), l.main, { low: l.low }).geometry();
    for (const h of this.hearts) { h.m.geometry = geo; h.m.material = mat; }
  }
  /** Puts wrapped packages on the path: [{ s, id }]. */
  setPacks(list) {
    this.packs?.forEach((p) => { this.scene.remove(p.m); p.m.geometry.dispose(); });
    this.packs = list.map(({ s, id }) => {
      const k = new Kit(); k.round(1.3, 1, 1.3, 0.1, '#1f93b2', { p: [0, 0.5, 0], low: '#11607a' }).round(1.42, 0.3, 1.42, 0.08, '#2fb4d0', { p: [0, 1.05, 0], low: '#1f93b2' });
      for (const r of [0, Math.PI / 2]) k.group({ r: [0, r, 0] }, () => k.round(0.28, 1.24, 1.46, 0.04, '#ffd54a', { p: [0, 0.6, 0], low: '#f2a52c' })); for (const q of [-1, 1]) k.add(new THREE.TorusGeometry(0.24, 0.09, 8, 16), '#ffd54a', { p: [q * 0.25, 1.4, 0], r: [0, 0, q * 0.5], s: [1.2, 0.85, 1], low: '#f2a52c' });
      const m = k.mesh(paint), p = onPath(s); m.position.copy(p); m.position.y += 0.5; this.scene.add(m); return { m, s, id, y: m.position.y };
    });
  }
  /** The package the dragon just reached, wherever it is on the path. */
  open(s) { const i = this.packs?.findIndex((p) => Math.abs(p.s - s) < 1.2) ?? -1; if (i < 0) return null; const [p] = this.packs.splice(i, 1); this.scene.remove(p.m); this.burst(p.m.position.clone().setY(p.y + 1), 40, undefined, 1.4); return p.id; }
  trail(kind, p, t, dt) { const c = TRAILS[kind]; if (!c) return; this.trailing += dt * 26; for (; this.trailing >= 1; this.trailing--) this.burst({ x: p.x + Math.random() * 1.6 - 0.8, y: p.y + Math.random() * 1.2, z: p.z + Math.random() - 0.5 }, 1, [c(t)], 0.28); }
  burst(p, n = 16, colors = [[1, 0.45, 0.6], [1, 0.85, 0.3], [0.5, 0.9, 1]], power = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (1.5 + Math.random() * 4) * power; if (this.live.length >= MAX) this.live.shift(); const life = 0.6 + Math.random() * 0.5; this.live.push({ x: p.x, y: p.y, z: p.z, vx: Math.sin(a) * v, vy: (2 + Math.random() * 5) * power, vz: Math.cos(a) * v, life, max: life, color: colors[i % colors.length] }); }
  }
  /** `gone(leg, i)` tells which ones were collected before. */
  refill(gone) { for (const h of this.hearts) h.taken = gone(h.leg, h.i); }
  /** Are there any left on this part of the path? */
  left(leg) { return this.hearts.some((h) => h.leg === leg && !h.taken); }
  collect(p) { const got = []; for (const h of this.hearts) if (!h.taken && Math.abs(h.m.position.z - p.z) < 1.5 && Math.abs(h.m.position.x - p.x) < 1.6) { h.taken = true; got.push(h); this.burst(h.m.position, 9, [this.tint]); } return got; }
  update(dt, t, s, walking) {
    for (const h of this.hearts) { h.m.visible = !h.taken && h.s > s - (walking ? 2.5 : -6) && h.s < s + 70; if (h.m.visible) { h.m.position.y = h.y + Math.sin(t * 2.6 + h.s) * 0.14; h.m.rotation.y = Math.sin(t * 1.8 + h.s * 0.3) * 0.7; } }
    this.packs?.forEach((p) => { p.m.visible = p.s < s + 70; p.m.position.y = p.y + Math.abs(Math.sin(t * 2.4)) * 0.35; p.m.rotation.y = t * 0.9; });
    this.live = this.live.filter((p) => (p.life -= dt) > 0); const { position, tint, size } = this.points.geometry.attributes;
    this.live.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 11 * dt; const f = p.life / p.max; position.setXYZ(i, p.x, p.y, p.z); tint.setXYZW(i, ...p.color, f); size.setX(i, 0.35 + f * 0.6); });
    this.points.geometry.setDrawRange(0, this.live.length); position.needsUpdate = tint.needsUpdate = size.needsUpdate = true;
  }
}
