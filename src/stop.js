// What all places on the path share: eight pieces, and every right answer moves one.
// Local axes: the dragon stands at the origin and -z is the way ahead.
import * as THREE from 'three';
import { Kit, paint } from './kit.js';
import { GROUND, RIVER, STOPS_AT, onPath } from './island.js';
import { clamp } from './util.js';

export const PIECES = 8;
export class Stop {
  /** How the dragon helps: 'egg', 'eat', 'fire' (breathes at it), 'fly' (jumps) or nothing special. */
  kind = '';
  constructor(i) {
    const p = onPath(STOPS_AT[i]); this.group = new THREE.Group(); this.group.position.set(p.x, GROUND, p.z); this.group.rotation.y = p.yaw;
    this.pieces = Array.from({ length: PIECES }, () => ({ on: 0, go: 0 })); this.open = 0; this.wantOpen = 0;
  }
  add(m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); this.group.add(m); return m; }
  /** One mesh from a kit. */
  make(fn, material = paint) { const k = new Kit(); fn(k); const m = new THREE.Mesh(k.geometry(), material); m.castShadow = m.receiveShadow = material === paint; return m; }
  /** Jump straight to a state, without the animations. */
  reset(done) { this.pieces.forEach((p) => { p.on = p.go = done ? 1 : 0; }); this.open = this.wantOpen = done ? 1 : 0; this.pose(0, 0); }
  /** The first `n` pieces are done already. */
  jump(n) { this.pieces.forEach((p, i) => { p.on = p.go = i < n ? 1 : 0; }); this.pose(0, 0); }
  play(i) { this.pieces[i].go = 1; }
  finish() { this.wantOpen = 1; }
  world(x, y, z) { return this.group.localToWorld(new THREE.Vector3(x, y, z)); }
  update(dt, t) { for (const p of this.pieces) if (p.go > p.on) p.on = Math.min(1, p.on + dt / this.speed); this.open += clamp(this.wantOpen - this.open, -dt, dt * 0.7); this.pose(t, dt); }
  speed = 1; pose() {}
}

/** Two friendly eyes for anything. */
export const eyes = (k, y, z, r = 0.1, gap = 0.2) => { for (const s of [-1, 1]) k.ball(r * 1.7, '#ffffff', { p: [s * gap, y, z], s: [1, 1.1, 0.6], seg: 10, rows: 8, low: '#ffffff' }).ball(r, '#3a2115', { p: [s * gap * 0.92, y, z + r * 0.8], s: [1, 1.1, 0.6], seg: 8, rows: 6, low: '#3a2115' }); };
/** Eight places right across the path, in two rows. */
export const ACROSS = Array.from({ length: PIECES }, (_, n) => [(n % 4 - 1.5) * 2.5 + (n > 3 ? 0.7 : -0.3), 0.1, -7.5 - Math.floor(n / 4) * 2.8]);
/** Eight places along both sides of the path. */
export const BESIDE = Array.from({ length: PIECES }, (_, n) => [(n % 2 ? 1 : -1) * (4.5 + Math.floor(n / 2) * 0.25), 0, -4.2 - Math.floor(n / 2) * 2.7]);
/** Eight places in a wide bow around the end of the path. */
export const BOW = Array.from({ length: PIECES }, (_, q) => { const a = (q / (PIECES - 1) - 0.5) * 2.3; return [Math.sin(a) * 7.6, 0, -4 - Math.cos(a) * 6.5]; });
/** Where the river runs behind the fourth stop, from the near bank: [z, length]. */
export const WATER = [-(RIVER[0] - STOPS_AT[3] - 1.2), RIVER[1] - RIVER[0] + 2.4];
