// Starter: shows public/model.glb. Drag to turn it, click a part to read about it.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import info from '../model.json';
import { PARTS } from './parts.js';

const canvas = document.querySelector('#scene'), [heading, text] = document.querySelector('#info').children;
const say = (title, body) => { heading.textContent = title; text.textContent = body; };
const intro = () => say(info.title, 'Drag to turn it, scroll to zoom, and click a part to read about it.');
document.title = info.title;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000), controls = new OrbitControls(camera, canvas);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const draw = () => renderer.render(scene, camera);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); draw(); };
controls.addEventListener('change', draw);
addEventListener('resize', resize);
resize();

let model, picked = null;
say(info.title, 'Loading…');
try {
  model = (await new GLTFLoader().loadAsync('model.glb')).scene;
  model.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); }); // so one part can light up alone
  scene.add(model);
  const ball = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  controls.target.copy(ball.center);
  camera.position.set(1, 0.6, 1.2).setLength(ball.radius * 3.2 / Math.min(1, camera.aspect)).add(ball.center);
  camera.near = ball.radius / 100; camera.far = ball.radius * 100; camera.updateProjectionMatrix();
  controls.update();
  intro();
} catch (e) {
  console.error(e);
  say(info.title, 'The 3D file did not load. It should be at public/model.glb in this model’s folder.');
}
draw();

// A part is the nearest parent with a note, or else the mesh itself.
const partOf = (o) => { for (let p = o; p && p !== model; p = p.parent) if (PARTS[p.name]) return p; return o; };
const glow = (o, on) => o?.traverse((m) => { if (m.isMesh && m.material.emissive) m.material.emissive.set(on ? '#a34700' : '#000000'); });
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!model || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; // that was a drag
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const hit = ray.intersectObject(model)[0];
  glow(picked, false);
  picked = hit ? partOf(hit.object) : null;
  glow(picked, true);
  if (picked) say(PARTS[picked.name]?.title ?? picked.name.replaceAll('_', ' '), PARTS[picked.name]?.text ?? 'No note for this part yet.'); else intro();
  draw();
});
