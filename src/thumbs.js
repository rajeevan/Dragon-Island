// Small pictures of the clothes for the wardrobe, made once from the same models that are worn.
import * as THREE from 'three';
import { DRAGON_WEAR, DYES, KID_WEAR } from './clothes.js';
import { Kid, spot } from './kid.js';
import { Kit, paintTwoSided } from './kit.js';

const SIZE = 144, made = {};
let studio;
function shoot(thing, key) {
  if (!studio) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4dc', 2.4);
    renderer.setSize(SIZE, SIZE, false); sun.position.set(-2, 3, -4); scene.add(sun, new THREE.HemisphereLight('#ffffff', '#e8b874', 2)); studio = { renderer, scene, camera: new THREE.PerspectiveCamera(24, 1, 0.1, 100) };
  }
  const { renderer, scene, camera } = studio; scene.add(thing); thing.updateMatrixWorld(true);
  const ball = new THREE.Box3().setFromObject(thing).getBoundingSphere(new THREE.Sphere()), far = (ball.radius * 0.8) / Math.sin((12 * Math.PI) / 180);
  camera.position.copy(ball.center).add(new THREE.Vector3(-0.35, 0.3, -1).normalize().multiplyScalar(far)); camera.lookAt(ball.center);
  renderer.render(scene, camera); scene.remove(thing); thing.traverse((m) => m.geometry?.dispose()); return (made[key] = renderer.domElement.toDataURL());
}
/** A picture of one thing. Clothes on the child are shown on the child. */
export function thumb(item, outfit) {
  const { slot, id } = item, worn = ['look', 'top'].includes(slot), key = worn || slot === 'cap' || slot === 'back' ? `${id}/${outfit.dye}${worn ? `/${outfit.skin}/${outfit.hair}/${outfit.look}` : ''}` : id;
  if (made[key]) return made[key];
  if (worn) {
    const kid = new Kid(), at = spot(new THREE.Vector3(), 0); kid.dress({ ...outfit, cap: null, back: null, [slot]: id }); kid.update(0, 0, { ground: at, seat: at });
    if (slot === 'look') { kid.legs.forEach((l) => { l.visible = false; }); const head = kid.head; kid.group.updateMatrixWorld(true); const g = new THREE.Group(); g.add(head); head.position.set(0, 0, 0); return shoot(g, key); }
    return shoot(kid.group, key);
  }
  const wear = DRAGON_WEAR[id] ?? KID_WEAR[id], k = new Kit(); wear.build(k, DYES[outfit.dye]); return shoot(k.mesh(paintTwoSided, false), key);
}
/** Frees the second 3D view when the wardrobe closes; the pictures stay. */
export function closeStudio() { if (!studio) return; studio.renderer.dispose(); studio.renderer.forceContextLoss(); studio = null; }
