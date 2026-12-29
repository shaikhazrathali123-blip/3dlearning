// Renderer, workshop, lights, camera and the robot arm.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { material, roomMaterial, clock, ICE, HOT } from './materials.js';

const V = THREE.Vector3;
export const canvas = document.getElementById('scene');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04070a);
scene.fog = new THREE.FogExp2(0x060c11, 0.0135);
export const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);
export const orbit = new OrbitControls(camera, canvas);
Object.assign(orbit, { enableDamping: true, dampingFactor: 0.07, minDistance: 2.2, maxDistance: 30, rotateSpeed: 0.75, zoomSpeed: 0.9, panSpeed: 0.7 });
orbit.addEventListener('start', () => { fly = null; });

// Studio reflections: soft white strips overhead, cool wall one side, warm the other.
function studio() {
  const s = new THREE.Scene(), box = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(0x0b1116, 1, 0, 0, 0, 40, 24, 40);
  for (const x of [-9, 9]) box(0xffffff, 8, x, 11, 2, 2.4, 0.2, 16); box(0xffffff, 1.6, 0, 11, 3, 1.2, 0.2, 16); box(0xeaf6ff, 5, 0, 11, -12, 20, 0.2, 2);
  box(0x8fd4ff, 5, -19, 3, -2, 0.2, 5, 12); box(0xff9a55, 4, 19, 1, 4, 0.2, 3, 8); box(0xdff2ff, 3, 0, 4, 19, 14, 3, 0.2); box(0x2a3640, 1, 0, -11, 0, 38, 0.2, 38);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture;
  p.dispose();
  return t;
}
scene.environment = studio();
scene.environmentIntensity = 0.62;

const key = new THREE.SpotLight(0xffffff, 1500, 60, 0.42, 0.55, 2);
key.position.set(-8, 21, 13); key.target.position.set(0, 3, 0);
key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
key.shadow.camera.near = 8; key.shadow.camera.far = 42;
const rim = new THREE.SpotLight(0x7fd0ff, 900, 60, 0.6, 0.8, 2); rim.position.set(13, 11, -15); rim.target.position.set(0, 3, 0);
const back = new THREE.PointLight(0xd3e8f5, 420, 60, 2); back.position.set(0, 9, -15);
scene.add(key, key.target, rim, rim.target, back);

// Floor: polished concrete with a survey grid that fades out from the lift.
const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 70), new THREE.MeshStandardMaterial({ color: 0x12171c, metalness: 0.5 }));
floor.material.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xy;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float d = length(vF); vec2 g = abs(fract(vF / 4.0 - 0.5) - 0.5) / fwidth(vF / 4.0);
    float ln = (1.0 - min(min(g.x, g.y), 1.0)) * smoothstep(34.0, 6.0, d);
    float a = atan(vF.y, vF.x) * 57.2958; float r1 = 1.0 - smoothstep(0.0, 0.05, abs(d - 7.0)); float tick = step(6.5, d) * step(d, 6.95) * step(fract(a / 10.0), 0.05);
    totalEmissiveRadiance += vec3(0.32, 0.75, 0.95) * (ln * 0.10 + r1 * 0.55 + tick * 0.5);`);
};
floor.material.customProgramCacheKey = () => 'floor';
floor.material.roughness = 0.5; floor.material.envMapIntensity = 0.3;
floor.rotation.x = -Math.PI / 2; floor.position.y = -8; floor.receiveShadow = true;
scene.add(floor);

// Light column that holds the engine up, and dust drifting through it.
const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 1.25, 5.2, 64, 1, true), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { time: clock, power: { value: 1 } },
  vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(position,1.0); n = normalMatrix * normal; v = -m.xyz; gl_Position = projectionMatrix * m; }',
  fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform float time, power; void main(){ float e = pow(0.0001 + abs(dot(normalize(n), normalize(v))), 1.6); float r = 0.7 + 0.3 * sin(u.y * 60.0 - time * 5.0); gl_FragColor = vec4(vec3(0.25, 0.7, 0.95) * pow(max(1.0 - u.y, 0.0), 2.2) * e * r * 0.22 * power, 1.0); }',
}));
beam.position.y = 2.3;
scene.add(beam);
const dust = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0x9fdcf5, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
dust.geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 900 }, (_, i) => (Math.random() - 0.5) * (i % 3 === 1 ? 16 : 30) + (i % 3 === 1 ? 5 : 0)), 3));
scene.add(dust);

// Looking down, the lit platform is right behind the engine and the ceiling lights bounce straight back,
// so both are turned down as the camera climbs. Parts then stand out against a darker background.
const padGlow = material('glow').clone(), padColor = padGlow.color.clone();
function balanceLight() {
  const up = Math.asin(THREE.MathUtils.clamp((camera.position.y - orbit.target.y) / camera.position.distanceTo(orbit.target), -1, 1)), k = THREE.MathUtils.smoothstep(up, 0.45, 1.15);
  beam.material.uniforms.power.value = 1 - k; beam.visible = k < 0.99;
  padGlow.color.copy(padColor).multiplyScalar(1 - 0.72 * k);
  scene.environmentIntensity = 0.62 + 0.75 * k; key.intensity = 1500 - 500 * k; back.intensity = 420 - 260 * k; rim.intensity = 900 - 300 * k; bloom.strength = 0.42 - 0.26 * k;
}
const arm = {};
export async function loadRoom() {
  const g = await new GLTFLoader().loadAsync('room.glb');
  for (const o of [...g.scene.children]) {
    const near = o.name.startsWith('pad') || o.name.startsWith('arm_');
    o.traverse((m) => { if (m.isMesh) { m.material = (near ? material : roomMaterial)(m.material.name); m.receiveShadow = near; } });
    if (o.name.startsWith('arm_')) { arm[o.name.slice(4)] = o; o.traverse((m) => { m.castShadow = true; }); } else scene.add(o);
    if (o.name.startsWith('gantry')) o.position.y = 5;
    if (o.name === 'pad') o.traverse((m) => { m.castShadow = true; });
    if (o.name === 'pad_glow') o.traverse((m) => { if (m.isMesh) m.material = padGlow; });
  }
  arm.base.position.set(7.2, -8, -8);
  arm.base.add(arm.yoke); arm.yoke.position.y = 4;
  arm.yoke.add(arm.upper); arm.upper.position.y = 1.6;
  arm.upper.add(arm.fore); arm.fore.position.y = 6.6;
  arm.fore.add(arm.head); arm.head.position.y = 5.6;
  scene.add(arm.base);
  arm.rail = -8; arm.goal = new V(3, 7, -4); arm.at = arm.goal.clone(); arm.look = new V(0, 3, 0);
  arm.ray = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.15), transparent: true, opacity: 0.8 }));
  arm.ray.visible = false; scene.add(arm.ray);
}

/** Point the robot arm's scanner at a place in the workshop. */
export function armAim(p, laser = false) {
  if (!arm.goal) return;
  arm.look.copy(p);
  const d = arm.base.position.clone().sub(p).setY(0).normalize();
  arm.goal.copy(p).addScaledVector(d, 3.4).add(new V(0, 2.4, 0));
  arm.laser = laser;
}
function moveArm(dt, t) {
  if (!arm.goal) return;
  // The arm rides a floor rail and always works from the far side of the engine.
  if (camera.position.z < -3) arm.rail = 8.5; else if (camera.position.z > 1) arm.rail = -8;
  arm.base.position.z += (arm.rail - arm.base.position.z) * (1 - Math.exp(-dt * 1.8));
  arm.at.lerp(arm.goal, 1 - Math.exp(-dt * 2.2));
  const g = arm.at.clone().add(new V(Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.9) * 0.1, 0));
  const S = arm.base.position.clone().add(new V(0, 5.6, 0)), dx = g.x - S.x, dz = g.z - S.z, yaw = Math.atan2(dx, dz);
  arm.yoke.rotation.y = yaw;
  const h = Math.hypot(dx, dz), y = g.y - S.y, a = 6.6, b = 5.6, r = Math.min(Math.hypot(h, y), a + b - 0.05);
  const up = Math.atan2(h, y), A = Math.acos(THREE.MathUtils.clamp((a * a + r * r - b * b) / (2 * a * r), -1, 1)), B = Math.acos(THREE.MathUtils.clamp((a * a + b * b - r * r) / (2 * a * b), -1, 1));
  arm.upper.rotation.x = up - A; arm.fore.rotation.x = Math.PI - B;
  arm.base.updateMatrixWorld(true);
  const w = arm.head.getWorldPosition(new V()), q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), arm.look.clone().sub(w).normalize());
  arm.head.quaternion.copy(arm.fore.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
  arm.ray.visible = !!arm.laser;
  if (arm.laser) {
    const tip = arm.look.clone().sub(w).normalize().multiplyScalar(1.2).add(w);
    arm.ray.position.copy(tip).lerp(arm.look, 0.5); arm.ray.scale.y = tip.distanceTo(arm.look);
    arm.ray.quaternion.copy(q); arm.ray.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(t * 9));
  }
}

// ---- camera moves -------------------------------------------------------------------------
let fly = null;
/** az: 0 looks at the intake side, -90 the front, 90 the flywheel, 180 the exhaust. */
export function flyTo(az, el, dist, target, time = 1.5) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, off = camera.position.clone().sub(orbit.target), s = new THREE.Spherical().setFromVector3(off);
  const fit = Math.max(1, 1.45 / camera.aspect);
  let to = a; while (to - s.theta > Math.PI) to -= 2 * Math.PI; while (to - s.theta < -Math.PI) to += 2 * Math.PI;
  fly = { t: 0, time, from: [s.theta, s.phi, s.radius], to: [to, Math.PI / 2 - e, dist * fit], a: orbit.target.clone(), b: target.clone() };
}
function moveCamera(dt) {
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / fly.time);
    const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2, m = (i) => fly.from[i] + (fly.to[i] - fly.from[i]) * k;
    orbit.target.lerpVectors(fly.a, fly.b, k);
    camera.position.setFromSpherical(new THREE.Spherical(m(2), m(1), m(0))).add(orbit.target);
    if (fly.t === 1) fly = null;
  }
  orbit.update();
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -31, 31); camera.position.z = THREE.MathUtils.clamp(camera.position.z, -21, 26); camera.position.y = THREE.MathUtils.clamp(camera.position.y, -7, 17);
}

// ---- picture ------------------------------------------------------------------------------
const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 1.0);
composer.addPass(bloom); composer.addPass(new OutputPass());
let ratio = Math.min(devicePixelRatio, 1.5);
let shiftX = 0;
/** Move the picture left by some pixels to make room for a panel on the right. */
export function shiftView(px) { shiftX = px; camera.setViewOffset(innerWidth, innerHeight, px, 50, innerWidth, innerHeight); }
export function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  composer.setPixelRatio(ratio); composer.setSize(w, h); bloom.setSize((w * ratio) / 2, (h * ratio) / 2);
  camera.aspect = w / h; camera.setViewOffset(w, h, shiftX, 50, w, h); // centre of view sits above the parts tray
}
addEventListener('resize', resize);

// Keep it smooth on modest computers by easing the resolution down when frames run long.
let slow = 0, seen = 0;
function adapt(dt) {
  if (document.hidden || dt > 0.25 || ++seen < 60) return;
  slow += (dt - slow) * 0.04;
  if (seen % 90 === 0 && slow > 0.03 && ratio > 0.6) { ratio = Math.max(0.6, ratio - 0.15); resize(); slow = 0.02; }
}
export const quality = () => ({ ratio, ms: slow * 1000 });
export function frame(dt, t, draw = true) {
  clock.value = t;
  moveCamera(dt); balanceLight(); moveArm(dt, t); adapt(dt);
  dust.rotation.y = t * 0.012;
  if (draw) composer.render(dt);
}
export const parts3d = { bloom, composer, key, rim, back, target, floor, beam };
export const redrawShadows = () => { renderer.shadowMap.needsUpdate = true; };
export { ICE, HOT };
