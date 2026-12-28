// The first places, and the list of every stop. See src/stop.js for what they share.
import * as THREE from 'three';
import { star } from './clothes.js';
import { Floats, Giraffe, MoneyTree, PaperDragon, Pencils, Stall, Sunflower, Tape, Toll, Well, caterpillar, coin, pig } from './bazaar.js';
import { Balloon, Bell, BigBook, Campfire, Castle, Crane, Seesaw, Theatre, barrel, boat, bookworm, hippo } from './fair.js';
import { COVES } from './coves.js';
import { Cake, Carousel, Drawbridge, Gingerbread, Gumballs, Jellies } from './candy.js';
import { Kit, glow, paint } from './kit.js';
import { Bubbles, Chest, Door, Feeding, Fireflies, Garden, Ladder, Lost, Raft, Sails, Scale, Shop, Slide, Sphinx, Stones, Treehouse, Vines, Zip } from './errands.js';
import { Apples, Carrot, Kites, Lilies, Sheep, Windmill } from './farm.js';
import { RIVER, STOPS_AT } from './island.js';
import { ACROSS, BOW, PIECES, Stop, eyes } from './stop.js';
import { makeRng, smooth } from './util.js';
import { Aurora, Cart, Comets, Dragonstars, Floes, Geysers, Mammoth, Mushrooms, Planets, Rainbow, Rocket, Snowman, Tree, Turtles } from './wonders.js';

export { PIECES };
const wood = '#c98f52', woodLow = '#7d5230';

/** 1. A ring of stones around the nest. The egg itself belongs to the dragon. */
class Hatch extends Stop {
  kind = 'egg';
  constructor(i) {
    super(i); const k = new Kit(), rng = makeRng(3);
    for (let n = 0; n < 11; n++) { const a = n / 11 * 6.283 + 0.3; if (Math.abs(Math.cos(a)) < 0.35) continue; k.add(new THREE.IcosahedronGeometry(0.7 + rng() * 0.5, 1), n % 2 ? '#d9a560' : '#c98f52', { p: [Math.cos(a) * 6, 0.25, Math.sin(a) * 6], s: [1, 0.75, 1], flat: true, low: '#9a6236' }); }
    this.add(k.mesh(paint));
  }
}
/** 2. A bush with eight big berries. */
class Berries extends Stop {
  kind = 'eat'; speed = 0.75;
  constructor(i) {
    super(i); const k = new Kit(), leaf = '#7dbf3c', leafLow = '#3f8a35', fruit = '#f2385a', fruitLow = '#a5173a';
    for (const [x, y, z, r] of [[0, 1.8, 0, 2.1], [2, 1.3, 0.2, 1.5], [-2, 1.3, 0.1, 1.5], [0.8, 3, -0.3, 1.4], [-1, 2.9, -0.2, 1.3]]) k.ball(r, leaf, { p: [x, y, z], seg: 16, rows: 11, low: leafLow });
    this.add(k.mesh(paint), 3.4, 0, -7.5);
    const b = new Kit(); b.ball(0.5, fruit, { low: fruitLow, seg: 14, rows: 10 }).ball(0.12, '#fff', { p: [-0.18, 0.2, 0.36], seg: 6, rows: 5, low: '#fff' }); for (let n = 0; n < 4; n++) b.ball(0.16, '#63b52f', { p: [Math.cos(n * 1.57) * 0.15, 0.46, Math.sin(n * 1.57) * 0.15], s: [1.3, 0.4, 1], seg: 6, rows: 4 });
    const geo = b.geometry();
    this.at = [[-2.6, 1.7, 1.4], [-1.2, 1.2, 2], [0.4, 1.3, 2.2], [2, 1.2, 1.7], [-1.5, 3.2, 1.2], [0, 2.7, 1.9], [1.6, 3.2, 1.2], [3, 2, 1.1]].map(([x, y, z]) => [x + 3.4, y, z - 7.5]);
    this.berries = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.berries.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], e = u * u * (3 - 2 * u); m.position.set(x * (1 - e), y + (2.6 - y) * e + Math.sin(u * Math.PI) * 2, z + (-1.4 - z) * e); m.scale.setScalar(u >= 1 ? 0.001 : 1 - e * 0.35); m.rotation.y = u * 6; }); }
}
const crab = () => {
    const k = new Kit(), R = '#f0483a', L = '#a8231f';
    k.ball(0.62, R, { p: [0, 0.55, 0], s: [1.2, 0.72, 0.9], low: L, seg: 16, rows: 10 });
    for (const s of [-1, 1]) {
      k.cyl(0.05, 0.06, 0.4, R, { p: [s * 0.24, 0.85, 0.3], seg: 6 }).ball(0.17, '#fff', { p: [s * 0.24, 1.3, 0.32], seg: 10, rows: 8, low: '#fff' }).ball(0.09, '#3a2115', { p: [s * 0.22, 1.3, 0.45], seg: 8, rows: 6, low: '#3a2115' });
      k.ball(0.17, R, { p: [s * 0.85, 0.75, 0.35], low: L }).ball(0.33, R, { p: [s * 1.05, 1.12, 0.42], s: [0.8, 1.1, 0.6], low: L, seg: 12, rows: 8 }).add(new THREE.ConeGeometry(0.13, 0.36, 6), '#ffd15a', { p: [s * 0.95, 1.5, 0.42], r: [0, 0, s * 0.3] });
      for (const z of [-0.25, 0.05, 0.32]) k.cyl(0.05, 0.07, 0.62, L, { p: [s * 1.02, 0, z], r: [0, 0, s * 0.75], seg: 5 });
    }
    k.add(new THREE.TorusGeometry(0.16, 0.03, 5, 10, Math.PI), '#3a2115', { p: [0, 0.6, 0.53], r: [0.1, 0, Math.PI], low: '#3a2115' });
    return k.geometry();
};
/** A sleepy boulder with a face: it rolls out of the way. */
const boulder = () => { const k = new Kit(); k.add(new THREE.IcosahedronGeometry(0.95, 1), '#b46a52', { p: [0, 0.85, 0], s: [1.05, 0.95, 0.95], flat: true, low: '#6a3a3a' }); eyes(k, 1.05, 0.8, 0.11, 0.27); k.add(new THREE.TorusGeometry(0.17, 0.04, 5, 10, Math.PI), '#3a2115', { p: [0, 0.72, 0.9], r: [0, 0, Math.PI], low: '#3a2115' }); for (const [x, y] of [[-0.6, 1.4], [0.55, 0.5]]) k.ball(0.13, '#ffb53a', { p: [x, y, 0.55], seg: 7, rows: 5, low: '#ff7a2b' }); return k.geometry(); };
const penguin = () => { const k = new Kit(); k.ball(0.72, '#3f5f8f', { p: [0, 0.85, 0], s: [1, 1.2, 0.9], low: '#27406a', seg: 16, rows: 12 }).ball(0.58, '#ffffff', { p: [0, 0.78, 0.22], s: [0.95, 1.15, 0.85], low: '#e3eef7', seg: 14, rows: 10 }); eyes(k, 1.32, 0.52, 0.09, 0.2); k.add(new THREE.ConeGeometry(0.13, 0.3, 7), '#ff9d2e', { p: [0, 1.12, 0.78], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) k.ball(0.26, '#3f5f8f', { p: [s * 0.74, 0.85, 0], s: [0.4, 1.7, 0.8], r: [0, 0, s * 0.35], low: '#27406a', seg: 8, rows: 7 }).ball(0.22, '#ff9d2e', { p: [s * 0.3, 0.06, 0.3], s: [1, 0.4, 1.4], seg: 8, rows: 5 }); return k.geometry(); };

// One distinct monster theme per island: palette + one silhouette/texture feature.
export const MONSTERS = [
  { body: '#f06a4a', low: '#a83622', belly: '#ffe6b8', bellyLow: '#f0be74', foot: '#d98a3a', footLow: '#8a4f20', horn: '#ffd15a', hornLow: '#e0922a', feat: 'leaf' },
  { body: '#4fa84a', low: '#266b30', belly: '#e2f4a8', bellyLow: '#a8cc62', foot: '#a5643a', footLow: '#6d3c20', horn: '#f7dd78', hornLow: '#c9a038', feat: 'spots' },
  { body: '#e8a83a', low: '#b06e1c', belly: '#fff4cf', bellyLow: '#e8c882', foot: '#c9502a', footLow: '#8a2e14', horn: '#fff0c0', hornLow: '#d9b468', feat: 'straw' },
  { body: '#6e5050', low: '#3d2828', belly: '#ff9a3a', bellyLow: '#d9481f', foot: '#ff6a2b', footLow: '#a82e12', horn: '#ffd84a', hornLow: '#f0602a', feat: 'spikes' },
  { body: '#22a7c4', low: '#11607a', belly: '#fff4d8', bellyLow: '#d8c4a0', foot: '#f2385a', footLow: '#a5173a', horn: '#ffd15a', hornLow: '#e0922a', feat: 'sailor' },
  { body: '#ff7fb0', low: '#c9447a', belly: '#fff0f8', bellyLow: '#f2bcd6', foot: '#2ab0d8', footLow: '#147a9a', horn: '#ffe08a', hornLow: '#f0a03a', feat: 'sprinkles' },
  { body: '#5f4f9a', low: '#352a5f', belly: '#c8f0f0', bellyLow: '#8fc8d8', foot: '#ff8fb8', footLow: '#c9447a', horn: '#a8f0ea', hornLow: '#4fa8c4', feat: 'crystal' },
  { body: '#2fb89a', low: '#13705c', belly: '#fff0b8', bellyLow: '#f0cc6a', foot: '#ff8fb8', footLow: '#c9447a', horn: '#ffd15a', hornLow: '#c98a1c', feat: 'coin' },
  { body: '#7a6fd0', low: '#463f8a', belly: '#f4ecff', bellyLow: '#c8b8e8', foot: '#ffc62e', footLow: '#c9821c', horn: '#ffffff', hornLow: '#c8c0e8', feat: 'stars' },
  { body: '#7cc4ee', low: '#3a7cb8', belly: '#f7fbff', bellyLow: '#cfe3f4', foot: '#f2557a', footLow: '#b0284a', horn: '#ffffff', hornLow: '#bfe0f2', feat: 'beanie' },
  { body: '#ff8f7a', low: '#c9504a', belly: '#fff4e0', bellyLow: '#f0c8a0', foot: '#2fb8c8', footLow: '#11708a', horn: '#ffe08a', hornLow: '#e0a83a', feat: 'spots' },
  { body: '#8a5fd0', low: '#52348a', belly: '#d8f0ff', bellyLow: '#a8d4f0', foot: '#2ab0d8', footLow: '#147a9a', horn: '#a8f0ea', hornLow: '#4fa8c4', feat: 'crystal' },
  { body: '#8fd04a', low: '#4a8a24', belly: '#fff4d8', bellyLow: '#e8cc8a', foot: '#f2385a', footLow: '#a5173a', horn: '#ffb02e', hornLow: '#c9721a', feat: 'spots' },
  { body: '#7bbf35', low: '#3f7f1f', belly: '#fff8c8', bellyLow: '#e8d88a', foot: '#f2385a', footLow: '#a5173a', horn: '#ffd23a', hornLow: '#e0922a', feat: 'leaf' },
  { body: '#4a4a9a', low: '#26265e', belly: '#ffe98a', bellyLow: '#e0a83a', foot: '#c58ae0', footLow: '#7a48a8', horn: '#ffd84a', hornLow: '#e0922a', feat: 'stars' },
  { body: '#a99ad0', low: '#6f5fa0', belly: '#ffe8d0', bellyLow: '#e8bc90', foot: '#5b6f80', footLow: '#33414f', horn: '#f2385a', hornLow: '#a5173a', feat: 'spikes' },
  { body: '#d99a42', low: '#8a5a22', belly: '#fffaf0', bellyLow: '#e6d4b0', foot: '#1f93b2', footLow: '#11607a', horn: '#ffd15a', hornLow: '#c98a28', feat: 'clock' },
  { body: '#e07a9a', low: '#9a3f5f', belly: '#fff8e4', bellyLow: '#ecd8a8', foot: '#2f8fc0', footLow: '#1a5f8a', horn: '#ffe08a', hornLow: '#e0a83a', feat: 'stars' },
];
/** A friendly monster tailored to island `land` that offers a shortcut sum from the next island. */
export const monster = (land = 0) => {
  const m = MONSTERS[land] ?? MONSTERS[0], k = new Kit(), hatted = ['straw', 'sailor', 'beanie'].includes(m.feat);
  k.ball(0.95, m.body, { p: [0, 0.95, 0], s: [1, 1.05, 0.9], low: m.low, seg: 16, rows: 12 })
    .ball(0.56, m.belly, { p: [0, 0.68, 0.62], s: [0.92, 0.78, 0.45], low: m.bellyLow, seg: 14, rows: 10 });
  eyes(k, 1.32, 0.72, 0.12, 0.3);
  k.add(new THREE.TorusGeometry(0.21, 0.04, 5, 10, Math.PI), '#3a2115', { p: [0, 1.1, 0.87], r: [0, 0, Math.PI], low: '#3a2115' });
  for (const s of [-1, 1]) {
    if (!hatted) k.add(new THREE.ConeGeometry(0.18, 0.48, 7), m.horn, { p: [s * 0.52, 1.85, 0], r: [0, 0, -s * 0.4], low: m.hornLow });
    k.ball(0.28, m.body, { p: [s * 0.98, 0.95, 0.15], s: [0.9, 0.65, 0.7], low: m.low, seg: 8, rows: 6 });
    k.ball(0.26, m.foot, { p: [s * 0.38, 0.12, 0.2], s: [1, 0.45, 1.3], low: m.footLow, seg: 8, rows: 5 });
  }
  if (m.feat === 'leaf') {
    for (const s of [-1, 0, 1]) k.ball(0.18, '#63b52f', { p: [s * 0.2, 2.02 - Math.abs(s) * 0.08, 0], s: [0.7, 1.4, 0.5], r: [0, 0, -s * 0.55], low: '#34701a', seg: 7, rows: 5 });
    for (const [x, y] of [[-0.62, 1.15], [0.64, 1.05], [-0.5, 0.62]]) k.ball(0.1, '#ffd15a', { p: [x, y, 0.66], seg: 7, rows: 5, low: '#e0922a' });
  } else if (m.feat === 'spots') {
    for (const [x, y, z] of [[-0.55, 1.3, 0.64], [0.62, 1.12, 0.6], [-0.58, 0.68, 0.58], [0.5, 0.55, 0.64], [0, 1.72, 0.54]]) k.ball(0.13, '#7dbf3c', { p: [x, y, z], s: [1, 1, 0.45], low: '#3f8a35', seg: 8, rows: 6 });
    for (const s of [-1, 1]) k.ball(0.2, '#4f9a35', { p: [s * 0.85, 1.55, 0], s: [1, 0.55, 0.7], r: [0, 0, s * 0.4], low: '#266b30', seg: 7, rows: 5 });
  } else if (m.feat === 'straw') {
    k.cyl(0.95, 1.0, 0.11, '#f2dc9a', { p: [0, 1.78, 0], seg: 18, low: '#c9a050' }).cyl(0.45, 0.56, 0.36, '#f2dc9a', { p: [0, 1.88, 0], seg: 14, low: '#c9a050' }).cyl(0.57, 0.57, 0.1, '#f2385a', { p: [0, 1.9, 0], seg: 14, low: '#a5173a' });
    for (const s of [-1, 1]) k.ball(0.13, '#ff8fb8', { p: [s * 0.56, 1.1, 0.7], s: [1.1, 0.7, 0.4], low: '#e06090', seg: 7, rows: 5 });
  } else if (m.feat === 'spikes') {
    for (const [x, y, r] of [[0, 2.02, 0], [-0.24, 1.92, 0.35], [0.24, 1.92, -0.35]]) k.add(new THREE.ConeGeometry(0.17, 0.44, 5), '#ff6a2b', { p: [x, y, -0.05], r: [0, 0, r], low: '#b43018' });
    for (const [x, y] of [[-0.22, 0.56], [0.22, 0.56], [0, 0.72]]) k.ball(0.09, '#ffe08a', { p: [x, y, 0.87], seg: 6, rows: 5, low: '#ff9d2e' });
  } else if (m.feat === 'sailor') {
    k.cyl(0.62, 0.56, 0.28, '#ffffff', { p: [0, 1.74, 0], seg: 16, low: '#dce8f0' }).cyl(0.59, 0.59, 0.1, '#11607a', { p: [0, 1.74, 0], seg: 16, low: '#0a3f52' });
    for (const [y, w] of [[0.72, 0.62], [0.54, 0.5]]) k.box(w, 0.08, 0.12, '#11607a', { p: [0, y, 0.86], low: '#0a3f52' });
  } else if (m.feat === 'sprinkles') {
    k.cyl(0.05, 0.05, 0.42, '#fffaf0', { p: [0, 1.96, 0], seg: 6 }).ball(0.24, '#ffd23a', { p: [0, 2.38, 0], s: [1, 1, 0.5], low: '#f2557a', seg: 12, rows: 8 });
    const cols = ['#f2385a', '#2ab0d8', '#ffd23a', '#63b52f', '#9a5fd0'];
    for (const [i, [x, y]] of [[-0.24, 0.7], [0.18, 0.74], [0, 0.6], [-0.2, 0.48], [0.22, 0.5]].entries()) k.box(0.13, 0.05, 0.08, cols[i], { p: [x, y, 0.88], r: [0, 0, i * 0.7], low: cols[i] });
  } else if (m.feat === 'beanie') {
    k.add(new THREE.SphereGeometry(0.76, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), '#f2557a', { p: [0, 1.36, 0], s: [1.05, 0.85, 0.96], low: '#a5173a' }).add(new THREE.TorusGeometry(0.72, 0.13, 6, 18).rotateX(Math.PI / 2), '#ffffff', { p: [0, 1.64, 0], low: '#d9ebf7' }).ball(0.2, '#ffffff', { p: [0, 2.13, 0], low: '#d9ebf7', seg: 10, rows: 8 });
    for (const s of [-1, 1]) k.ball(0.12, '#ff8fb8', { p: [s * 0.56, 1.1, 0.7], s: [1.1, 0.7, 0.4], low: '#e06090', seg: 7, rows: 5 });
  } else if (m.feat === 'crystal') {
    for (const [x, h, r] of [[0, 0.62, 0], [-0.34, 0.44, 0.35], [0.34, 0.44, -0.35]]) k.add(new THREE.ConeGeometry(0.16, h, 5), '#8fe0e8', { p: [x, 1.98, 0], r: [0, 0, r], flat: true, low: '#3a8fb8' });
    k.add(new THREE.OctahedronGeometry(0.2), '#c8a8f4', { p: [0, 0.6, 0.88], s: [0.85, 1.05, 0.55], flat: true, low: '#7a5fc0' });
  } else if (m.feat === 'stars') {
    k.add(star(0.3, 0.12), '#ffd84a', { p: [0, 2.14, 0.12], low: '#e0922a' }).add(star(0.22, 0.09), '#f2557a', { p: [0, 0.6, 0.88], low: '#a5173a' });
    for (const s of [-1, 1]) k.add(star(0.15, 0.06), '#ffd84a', { p: [s * 0.68, 1.24, 0.62], low: '#e0922a' });
  } else if (m.feat === 'coin') { coin(k, 0.34, { p: [0, 0.62, 0.9], r: [Math.PI / 2, 0, 0] }); coin(k, 0.24, { p: [0, 2.05, 0], r: [Math.PI / 2, 0, 0] });
  } else if (m.feat === 'clock') {
    k.cyl(0.28, 0.28, 0.1, '#ffd15a', { centered: true, p: [0, 0.6, 0.87], r: [Math.PI / 2, 0, 0], seg: 16, low: '#c98a28' })
      .cyl(0.22, 0.22, 0.12, '#fffaf0', { centered: true, p: [0, 0.6, 0.89], r: [Math.PI / 2, 0, 0], seg: 16, low: '#fffaf0' })
      .box(0.045, 0.18, 0.06, '#1f93b2', { p: [0, 0.65, 0.95] }).box(0.14, 0.045, 0.06, '#f0602a', { p: [0.05, 0.6, 0.96] })
      .add(new THREE.TorusGeometry(0.16, 0.045, 6, 14), '#ffd15a', { p: [0, 2.12, 0], low: '#c98a28' });
  }
  return k.geometry();
};

/** Someone who drops by between two rounds. */
export const VISITORS = [crab, penguin, boulder];

/** 3. Eight animals that block the way. */
class Block extends Stop {
  speed = 1.3;
  constructor(i, shape) {
    super(i); const geo = shape();
    this.at = ACROSS;
    this.crabs = this.at.map((p) => { const m = new THREE.Mesh(geo, paint); m.castShadow = true; return this.add(m, ...p); });
  }
  pose(t) { this.crabs.forEach((m, i) => { const u = this.pieces[i].on, [x, y, z] = this.at[i], s = x < 0 ? -1 : 1, e = u * u; m.visible = u < 1; m.position.set(x + s * e * 15 + Math.sin(t * 1.7 + i) * 0.18 * (1 - u), y + Math.abs(Math.sin(t * (u ? 22 : 3) + i * 2)) * (u ? 0.25 : 0.08), z); m.rotation.z = Math.sin(t * 20) * 0.1 * (u > 0 && u < 1 ? 1 : 0); m.scale.setScalar(1 - smooth(0.75, 1, u)); }); }
}
/** 4. A river. Planks fall into place, one by one. */
class Bridge extends Stop {
  speed = 0.8;
  constructor(i, colors = [wood, woodLow, '#fff0cf', '#f0a050', '#c0703a']) {
    super(i); const [post, postLow, rail, plank, plankLow] = colors, k = new Kit(), z0 = -(RIVER[0] - STOPS_AT[i] - 1.2), len = RIVER[1] - RIVER[0] + 2.4; this.deep = len / PIECES;
    for (const s of [-1, 1]) {
      for (const u of [0, 0.5, 1]) k.cyl(0.24, 0.28, 6.2, post, { p: [s * 2.7, -4.6, z0 - u * len], seg: 8, low: postLow }).ball(0.32, '#ffd15a', { p: [s * 2.7, 1.75, z0 - u * len], seg: 8, rows: 6 });
      for (const y of [-0.3, 1.1]) k.box(0.16, 0.16, len, y > 0 ? rail : post, { p: [s * 2.7, y, z0 - len / 2], low: postLow });
    }
    this.add(k.mesh(paint));
    const p = new Kit(); p.round(5.7, 0.3, this.deep * 0.9, 0.08, plank, { low: plankLow }); for (const s of [-1, 1]) p.ball(0.1, postLow, { p: [s * 2.35, 0.15, 0], s: [1, 0.5, 1], seg: 6, rows: 4 }); const geo = p.geometry();
    this.planks = this.pieces.map((_, n) => { const m = new THREE.Mesh(geo, paint); m.castShadow = m.receiveShadow = true; return this.add(m, 0, 0, z0 - (n + 0.5) * this.deep); });
  }
  pose() { this.planks.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - u; m.visible = u > 0; m.position.y = 0.02 + d * d * 8 - Math.sin(smooth(0.8, 1, u) * Math.PI) * 0.12; m.rotation.set(0, d * 2.4, d * 1.2); }); }
}
/** 5. A stone gate with eight torches for the dragon to light. */
class Gate extends Stop {
  kind = 'fire'; speed = 0.9;
  constructor(i) {
    super(i); const [S, L, T, door, doorLow, hot, hotLow] = ['#f6d78e', '#d3a055', '#49b7cf', '#b5713f', '#7d4a28', '#ffd84a', '#ff6a2b'], k = new Kit();
    for (const s of [-1, 1]) { k.box(2.8, 7.6, 2.6, S, { p: [s * 4.3, -0.4, -15], taper: 0.86, low: L }).box(3, 0.5, 2.9, T, { p: [s * 4.3, 5.2, -15] }).box(3.1, 0.7, 3, S, { p: [s * 4.3, 7, -15], low: L }); }
    k.box(11.6, 1.7, 2.2, S, { p: [0, 7.2, -15], low: L }).box(11.8, 0.4, 2.4, T, { p: [0, 7.6, -15] });
    for (const s of [-1, 0, 1]) k.add(new THREE.ConeGeometry(0.7, 1.5, 4), '#f0602a', { p: [s * 3.4, 9.6, -15], low: '#bb3413' });
    this.add(k.mesh(paint));
    const d = new Kit(); d.box(6.2, 7, 0.7, door, { low: doorLow }); for (const x of [-2, 0, 2]) d.box(0.14, 7, 0.8, doorLow, { p: [x, 0, 0] }); for (const y of [1.4, 5]) d.box(6.2, 0.5, 0.85, '#5b6f80', { p: [0, y, 0], low: '#3f5262' });
    d.ball(0.85, '#ffd15a', { p: [0, 3.4, 0.35], s: [1, 1, 0.35], seg: 20, rows: 10, low: '#e0922a' }); this.door = this.add(d.mesh(paint), 0, -0.2, -15);
    const p = new Kit(); p.cyl(0.42, 0.55, 1.7, S, { low: L, seg: 10 }).cyl(0.52, 0.52, 0.22, T, { p: [0, 1.2, 0], seg: 10 }).cyl(0.66, 0.34, 0.5, '#5b6f80', { p: [0, 1.7, 0], seg: 10 }); const post = p.geometry();
    const f = new Kit().add(new THREE.LatheGeometry([[0, 0], [0.4, 0.25], [0.5, 0.6], [0.3, 1.05], [0, 1.8]].map((q) => new THREE.Vector2(...q)), 8), hot, { low: hotLow }).geometry();
    this.shot = this.add(new THREE.Mesh(new Kit().ball(0.36, '#ffd84a', { low: '#ff7a2b' }).geometry(), glow)); this.shot.visible = false;
    this.at = Array.from({ length: PIECES }, (_, n) => [(n % 2 ? 1 : -1) * 4.4, 0, -4.4 - Math.floor(n / 2) * 2.6]);
    this.flames = this.at.map((q) => { const m = new THREE.Mesh(post, paint); m.castShadow = true; this.add(m, ...q); return this.add(new THREE.Mesh(f, glow), q[0], 2.15, q[2]); });
  }
  pose(t) {
    this.shot.visible = false;
    this.flames.forEach((m, i) => {
      const u = this.pieces[i].on, [x, , z] = this.at[i], hit = 0.6;
      if (u > 0 && u < hit) { const v = u / hit; this.shot.visible = true; this.shot.position.set(x * v, 2.1 + Math.sin(v * Math.PI) * 1.2 + v * 0.3, -1.3 + (z + 1.3) * v); this.shot.scale.setScalar(0.6 + v * 0.7); }
      const s = smooth(hit, 1, u); m.visible = s > 0; m.scale.set(s, s * (1 + Math.sin(t * 9 + i * 2) * 0.12), s); m.rotation.z = Math.sin(t * 6 + i) * 0.08;
    });
    this.door.position.y = -0.2 - smooth(0, 1, this.open) * 7.3;
  }
}
/** 6. Eight nests. Chicks hatch and fly, and the dragon's wings grow with them. */
class Nests extends Stop {
  kind = 'fly'; speed = 2.2;
  constructor(i) {
    super(i); const colors = [['#ffc62e', '#e0851a'], ['#22a7c4', '#11607a'], ['#f2557a', '#a5173a'], ['#7bbf35', '#3f7f1f']], n = new Kit(), rng = makeRng(6);
    n.cyl(0.75, 0.95, 1.3, wood, { low: woodLow, seg: 9 }).cyl(0.95, 0.6, 0.35, '#8a5a33', { p: [0, 1.25, 0], seg: 12 });
    for (let q = 0; q < 24; q++) { const a = q / 24 * 6.283; n.cyl(0.06, 0.06, 0.8, q % 2 ? '#c98f52' : '#a87445', { centered: true, p: [Math.cos(a) * 0.86, 1.5 + rng() * 0.2, Math.sin(a) * 0.86], r: [Math.PI / 2, 0, a + (rng() - 0.5) * 0.6], seg: 5 }); }
    const nest = n.geometry(), egg = new Kit().ball(0.42, '#ffffff', { s: [1, 1.28, 1], low: '#dcd3ff', seg: 14, rows: 10 }).geometry();
    const bird = (c, low) => { const k = new Kit(); k.ball(0.42, c, { low, seg: 14, rows: 10 }).ball(0.28, '#fff4d8', { p: [0, -0.08, 0.2], seg: 10, rows: 8 }).add(new THREE.ConeGeometry(0.1, 0.25, 6), '#ff9d2e', { p: [0, 0.05, 0.5], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) k.ball(0.08, '#3a2115', { p: [s * 0.17, 0.15, 0.36], seg: 8, rows: 6, low: '#3a2115' }); return k.geometry(); };
    const kinds = colors.map((c) => bird(...c));
    const wing = (s) => new Kit().tris([[0, 0, -0.2], [s * 0.85, 0.1, -0.1], [0, 0, 0.2]].sort(() => 0), '#ffffff', { low: '#dfe8ee' }).geometry();
    const two = paint.clone(); two.side = THREE.DoubleSide;
    this.at = Array.from({ length: PIECES }, (_, q) => { const a = (q / (PIECES - 1) - 0.5) * 2.5; return [Math.sin(a) * 8.2, 0, -3.5 - Math.cos(a) * 7]; });
    this.birds = this.at.map((p, q) => {
      const m = new THREE.Mesh(nest, paint); m.castShadow = true; this.add(m, ...p); const e = this.add(new THREE.Mesh(egg, paint), p[0], 1.95, p[2]), g = this.add(new THREE.Group(), p[0], 2, p[2]);
      g.add(new THREE.Mesh(kinds[q % 4], paint)); const w = [-1, 1].map((s) => { const x = new THREE.Mesh(wing(s), two); x.position.set(s * 0.3, 0.1, 0); g.add(x); return x; }); return { e, g, w };
    });
  }
  pose(t) {
    this.birds.forEach(({ e, g, w }, i) => {
      const u = this.pieces[i].on, [x, , z] = this.at[i]; e.visible = u < 0.3; e.rotation.z = u > 0 ? Math.sin(t * 40) * 0.2 : 0; g.visible = u >= 0.3;
      const v = smooth(0.35, 1, u), a = t * 0.55 + i * 0.785, r = 7 + (i % 3); // then they circle above the clearing
      g.position.set(x * (1 - v) + Math.sin(a) * r * v, 2 + v * (6.5 + Math.sin(t + i) * 0.7) + Math.sin(smooth(0.3, 0.5, u) * Math.PI) * 0.8, z * (1 - v) + (-6 + Math.cos(a) * r) * v); g.rotation.y = v > 0.3 ? a + Math.PI / 2 : 0;
      w.forEach((m, s) => { m.rotation.z = (s ? 1 : -1) * Math.sin(t * 16 + i) * 0.8; });
    });
  }
}
/** 7. Eight blocks drop into place and become a tower. */
class Stack extends Stop {
  speed = 0.8;
  constructor(i) {
    super(i); const [A, AL, B, BL, roof, roofLow] = ['#d9805a', '#8a4632', '#ffd9a0', '#d98a52', '#f0602a', '#a8331f']; this.x = 6; this.z = -11; this.aim = 3.4; // beside the path, so nobody walks through it
    const step = 1.02, block = (n) => { const k = new Kit(), r = 2.1 - n * 0.12, [c, l] = n % 2 ? [B, BL] : [A, AL]; if (n < 7) { k.cyl(r - 0.05, r, step, c, { low: l, seg: 14 }); if (n % 3 === 1) for (const q of [-0.5, 0.55]) k.round(0.55, 0.62, 0.2, 0.08, '#5b3a4a', { p: [Math.sin(q) * r * 0.97, step / 2, Math.cos(q) * r * 0.97], r: [0, q, 0], low: '#3a2430' }); }
      else { k.add(new THREE.ConeGeometry(2, 2.4, 14), roof, { p: [0, 1.2, 0], low: roofLow }).ball(0.32, '#ffd15a', { p: [0, 2.5, 0], seg: 12, rows: 8 }); } return k.geometry(); };
    const f = new Kit(); f.cyl(2.5, 2.8, 0.35, AL, { p: [0, -0.1, 0], seg: 16 }); this.add(f.mesh(paint), this.x, 0, this.z);
    this.blocks = this.pieces.map((_, n) => { const m = new THREE.Mesh(block(n), paint); m.castShadow = m.receiveShadow = true; m.userData.y = 0.25 + n * step; return this.add(m, this.x, 0, this.z); });
  }
  pose() { this.blocks.forEach((m, i) => { const u = this.pieces[i].on, d = 1 - u, land = Math.sin(smooth(0.8, 1, u) * Math.PI); m.visible = u > 0; m.position.y = m.userData.y + d * d * 9; m.rotation.y = d * 2.5; m.scale.set(1 + land * 0.08, 1 - land * 0.12, 1 + land * 0.08); }); }
}
/** 8. Eight lanterns light up and rise into the sky. */
class Lanterns extends Stop {
  kind = 'fly'; speed = 1.8;
  constructor(i) {
    super(i); const k = new Kit(); k.add(new THREE.LatheGeometry([[0.38, -0.8], [0.72, -0.3], [0.86, 0.25], [0.62, 0.8], [0, 0.95]].map((p) => new THREE.Vector2(...p)), 12), '#ffd070', { low: '#ff6a3a' }).cyl(0.4, 0.4, 0.14, '#a8432a', { p: [0, -0.92, 0], seg: 12, low: '#a8432a' });
    const geo = k.geometry(), stand = new Kit().cyl(0.7, 0.9, 0.7, '#8a4a40', { low: '#4a2a30', seg: 8 }).geometry(); this.at = BOW;
    this.off = new THREE.MeshLambertMaterial({ vertexColors: true, color: '#8a86a0' });
    this.lights = this.at.map((p) => { const b = new THREE.Mesh(stand, paint); b.castShadow = true; this.add(b, ...p); return this.add(new THREE.Mesh(geo, this.off), p[0], 1.6, p[2]); });
  }
  pose(t) { this.lights.forEach((m, i) => { const u = this.pieces[i].on, [x, , z] = this.at[i], v = smooth(0.15, 1, u); m.material = u > 0 ? glow : this.off; m.position.set(x * (1 + v * 0.25) + Math.sin(t * 0.8 + i) * 0.3 * v, 1.65 + v * (5.6 + (i % 3) * 1.3) + Math.sin(t * 1.3 + i * 2) * 0.25 * v, z - v * 3); m.rotation.y = Math.sin(t * 0.9 + i) * 0.5; m.scale.setScalar(1 + Math.sin(smooth(0, 0.3, u) * Math.PI) * 0.4); }); }
}

const shapeOf = (fn) => { const k = new Kit(); fn(k); return k.geometry(); };
/** What floats up in the river on the islands without a bridge: coins, barrels and paper boats. */
class Coins extends Floats { roll = 0.03; constructor(i) { super(i, [shapeOf((k) => coin(k, 1.35, { p: [0, -0.16, 0] }))]); } }
class Barrels extends Floats { constructor(i) { super(i, [barrel(), barrel('#f0702a', '#a8381a'), barrel('#2fa8c4', '#11607a')]); } }
class Boats extends Floats { constructor(i) { super(i, [boat(), boat('#ffd23a', '#e0922a'), boat('#ff9fbe', '#d9608c')]); } }
/** Six stops for each island. The fourth always crosses the river, because that is where it runs. */
const PLACES = [
  [Hatch, Berries, [Block, crab], Stones, Gate, Nests],
  [Vines, Garden, Lost, Raft, Ladder, Treehouse],
  [Sheep, Apples, Windmill, Lilies, Carrot, Kites],
  [[Block, boulder], Geysers, Stack, Turtles, Cart, Lanterns],
  [Shop, Scale, Chest, Zip, Bubbles, Sails],
  [Jellies, Cake, Gumballs, Drawbridge, Gingerbread, Carousel],
  COVES.caves.map((p) => (Array.isArray(p) && p[0] === null ? [Block, p[1]] : p)),
  [[Block, pig], Stall, Well, Coins, Toll, MoneyTree],
  COVES.mystery.map((p) => (Array.isArray(p) && p[0] === null ? [Block, p[1]] : p)),
  [[Block, penguin], Snowman, Mammoth, Floes, Tree, Aurora],
  COVES.reef.map((p) => (Array.isArray(p) && p[0] === null ? [Block, p[1]] : p)),
  [Slide, Sphinx, Feeding, [Bridge, ['#b8a5e8', '#6f5fb0', '#ffffff', '#a8f0ea', '#4fa8c4']], Door, Fireflies],
  [[Block, caterpillar], Sunflower, Pencils, Tape, Giraffe, PaperDragon],
  COVES.garden.map((p) => (Array.isArray(p) && p[0] === null ? [Block, p[1]] : p)),
  [Mushrooms, Comets, Planets, Rainbow, Rocket, Dragonstars],
  [[Block, hippo], Seesaw, Crane, Barrels, Balloon, Bell],
  [[Block, boulder], Scale, Stack, [Bridge, ['#5a6f8f', '#2f405f', '#fff4d8', '#f0b84a', '#b87a20']], Door, Lanterns],
  [[Block, bookworm], BigBook, Castle, Boats, Theatre, Campfire],
];
export const makeStops = (land) => PLACES[land].map((place, i) => { const [C, shape] = [place].flat(); return new C(i, shape); });
