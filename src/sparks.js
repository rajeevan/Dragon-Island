// Hearts along the path, and the sparkles for every good thing that happens.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { STOPS_AT, onPath } from './island.js';
import { makeRng } from './util.js';

function heartShape(k) {
  const s = new THREE.Shape(); s.moveTo(0, -0.95 * k);
  s.bezierCurveTo(-0.35 * k, -0.6 * k, -1.05 * k, -0.15 * k, -1.05 * k, 0.38 * k); s.bezierCurveTo(-1.05 * k, 0.98 * k, -0.28 * k, 1.12 * k, 0, 0.5 * k);
  s.bezierCurveTo(0.28 * k, 1.12 * k, 1.05 * k, 0.98 * k, 1.05 * k, 0.38 * k); s.bezierCurveTo(1.05 * k, -0.15 * k, 0.35 * k, -0.6 * k, 0, -0.95 * k); return s;
}
const MAX = 220;
export class Sparks {
  constructor(scene) {
    const g = new THREE.ExtrudeGeometry(heartShape(0.5), { depth: 0.14, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.13, bevelSegments: 3, curveSegments: 7 }); g.translate(0, 0, -0.07);
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#ffd5dd', emissive: '#a80f34', emissiveIntensity: 0.55 }), geo = new Kit().add(g, '#ff4a6e', { low: '#dd1540' }).geometry();
    const rng = makeRng(21); this.hearts = [];
    const legs = STOPS_AT.slice(1).map((s, i) => [STOPS_AT[i] + (i === 3 ? 28 : 26), s - 8]);
    for (const [a, b] of legs) { const way = rng() * 6.3; for (let s = a, i = 0; s <= b; s += 2.6, i++) { if (i % 6 === 5) continue; const p = onPath(s, Math.sin(way + i * 0.42) * 2.6), m = new THREE.Mesh(geo, mat); m.position.set(p.x, p.y + 1.15, p.z); m.castShadow = true; scene.add(m); this.hearts.push({ m, s, y: p.y + 1.15, taken: false }); } }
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
  burst(p, n = 16, colors = [[1, 0.45, 0.6], [1, 0.85, 0.3], [0.5, 0.9, 1]], power = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = (1.5 + Math.random() * 4) * power; if (this.live.length >= MAX) this.live.shift(); const life = 0.6 + Math.random() * 0.5; this.live.push({ x: p.x, y: p.y, z: p.z, vx: Math.sin(a) * v, vy: (2 + Math.random() * 5) * power, vz: Math.cos(a) * v, life, max: life, color: colors[i % colors.length] }); }
  }
  refill() { for (const h of this.hearts) h.taken = false; }
  collect(p) { let n = 0; for (const h of this.hearts) if (!h.taken && Math.abs(h.m.position.z - p.z) < 1.5 && Math.abs(h.m.position.x - p.x) < 1.6) { h.taken = true; n++; this.burst(h.m.position, 9, [[1, 0.45, 0.6]]); } return n; }
  update(dt, t, s, walking) {
    for (const h of this.hearts) { h.m.visible = !h.taken && h.s > s - (walking ? 2.5 : -6) && h.s < s + 70; if (h.m.visible) { h.m.position.y = h.y + Math.sin(t * 2.6 + h.s) * 0.14; h.m.rotation.y = Math.sin(t * 1.8 + h.s * 0.3) * 0.7; } }
    this.live = this.live.filter((p) => (p.life -= dt) > 0); const { position, tint, size } = this.points.geometry.attributes;
    this.live.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 11 * dt; const f = p.life / p.max; position.setXYZ(i, p.x, p.y, p.z); tint.setXYZW(i, ...p.color, f); size.setX(i, 0.35 + f * 0.6); });
    this.points.geometry.setDrawRange(0, this.live.length); position.needsUpdate = tint.needsUpdate = size.needsUpdate = true;
  }
}
