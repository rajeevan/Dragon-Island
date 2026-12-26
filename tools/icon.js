// The picture for the app icon: the dragon's face on the sea. tools/icons.mjs takes photos of it.
import * as THREE from 'three';
import { Dragon } from '../src/dragon.js';
const S = 512, renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene();
renderer.setSize(S, S, false); scene.background = new THREE.Color('#2fb0e0');
scene.add(new THREE.HemisphereLight('#e6f4ff', '#f3c98a', 2.1)); const sun = new THREE.DirectionalLight('#fff4dc', 2.2); sun.position.set(-3, 6, -8); scene.add(sun);
const d = new Dragon(); d.setEgg(false); d.paint('ember'); d.wear({}); d.wings = 1; scene.add(d.group); d.update(0.016, 0.4, {}); d.group.updateMatrixWorld(true);
const head = new THREE.Box3().setFromObject(d.group), c = head.getCenter(new THREE.Vector3()), top = head.max.y, camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
// A little zoom: the face fills the middle, as icons are often cut to a circle.
window.shoot = (zoom = 1) => { const y = top - (top - head.min.y) * 0.32; camera.position.set(c.x - 1.6 / zoom, y + 0.9, c.z - 7.2 / zoom); camera.lookAt(c.x, y - 0.35, c.z); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); };
window.ready = true;
