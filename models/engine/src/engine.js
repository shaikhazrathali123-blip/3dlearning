// Every physical piece of the engine: where it belongs, how it is fitted, how it moves.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import layout from './layout.json' with { type: 'json' };
import { ORDER, INFO, SHELL } from './parts.js';
import { G, slider, lift, wrapPath, along } from './motion.js';
import { material, hologram, ICE } from './materials.js';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), X = new V(1, 0, 0);
export const root = new THREE.Group();
export const pieces = [];
export const byType = {};
const models = {}; // type -> [{ geometry, material }]
export const view = { explode: 0, flip: 0, raise: 0, crank: 0, xray: false, benchPiston: [0, 0, 0, 0], benchHead: 0 };
const BENCH = { piston: 3.25, head: 2.5 };
const glass = hologram(ICE, 0.32, { fill: 0.02, front: true });

const CRANK = new Set(['crankshaft', 'crank_sprocket', 'crank_pulley', 'crank_bolt', 'flywheel', 'flywheel_bolt', 'clutch_disc', 'pressure_plate', 'pressure_plate_bolt']);
const PISTON = new Set(['piston', 'wrist_pin', 'circlip', 'ring_oil', 'ring_second', 'ring_top']);
const ROD = new Set(['rod', 'rod_shell_upper', 'rod_shell_lower', 'rod_cap', 'rod_bolt']);
const VALVE = new Set(['valve_intake', 'valve_exhaust', 'valve_spring', 'spring_retainer', 'valve_keeper', 'lifter']);
const HEAD = new Set(['cylinder_head', 'valve_seal', ...VALVE]);
const BENCHED = new Set([...PISTON, 'rod', 'rod_shell_upper']);

function chainGeometry() {
  const plate = (w, x) => { const s = new THREE.Shape(); s.absarc(-0.042, 0, 0.034, Math.PI / 2, 1.5 * Math.PI); s.quadraticCurveTo(0, -0.018, 0.042, -0.034); s.absarc(0.042, 0, 0.034, -Math.PI / 2, Math.PI / 2); s.quadraticCurveTo(0, 0.018, -0.042, 0.034); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 5 }); g.rotateY(Math.PI / 2); g.translate(x, 0, 0); return g; };
  const pin = (z, r, w) => { const g = new THREE.CylinderGeometry(r, r, w, 8).toNonIndexed(); g.rotateZ(Math.PI / 2); g.translate(0, 0, z); return g; };
  // two links per instance: a wide pair of plates and a narrow pair
  const a = [plate(0.012, 0.045), plate(0.012, -0.057)], b = [plate(0.012, 0.03), plate(0.012, -0.042)].map((g) => g.translate(0, 0, 0.0838));
  return mergeGeometries([...a, ...b, pin(-0.042, 0.024, 0.07), pin(0.042, 0.024, 0.07), pin(-0.042, 0.012, 0.125), pin(0.042, 0.012, 0.125)].map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }));
}

const chain = { path: wrapPath(layout._drive.chain.wheels), x: layout._drive.chain.x };
chain.count = Math.round(chain.path.length / 0.0838 / 2); chain.pitch = chain.path.length / chain.count;
const belt = { path: wrapPath(layout._drive.belt.wheels), x: layout._drive.belt.x };
const centreOf = (p) => { const b = new THREE.Box2(); p.pts.forEach((q) => b.expandByPoint(new THREE.Vector2(q.y, q.z))); return b.getCenter(new THREE.Vector2()); };

function beltModel() {
  const c = centreOf(belt.path), pos = [], uv = [], idx = [], n = belt.path.pts.length, w = 0.062;
  belt.path.pts.forEach((p, i) => {
    const q = along(belt.path, p.s === belt.path.length ? p.s - 1e-4 : p.s), ny = Math.sin(q.a), nz = -Math.cos(q.a), out = (h) => [p.y + ny * h - c.x, p.z + nz * h - c.y];
    const [oy, oz] = out(0.03), [iy, iz] = out(0.002);
    pos.push(-w, oy, oz, w, oy, oz, -w, iy, iz, w, iy, iz);
    const s = p.s / belt.path.length * 9; uv.push(s, 0.5, s, 1, s, 0, s, 0.45);
    if (i < n - 1) { const k = i * 4; for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) idx.push(k + a, k + b, k + 4 + a, k + b, k + 4 + b, k + 4 + a); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = '#0d0f10'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#c9d2d6'; x.font = '600 17px sans-serif'; x.fillText('6PK 1180', 40, 22); x.fillRect(200, 8, 60, 3);
  x.fillStyle = '#17191b'; for (let i = 0; i < 512; i += 16) x.fillRect(i, 34, 8, 30);
  belt.map = new THREE.CanvasTexture(cv); belt.map.wrapS = THREE.RepeatWrapping; belt.map.colorSpace = THREE.SRGBColorSpace;
  return { geometry: flat, material: new THREE.MeshStandardMaterial({ map: belt.map, roughness: 0.75, side: THREE.DoubleSide }) };
}

/** One physical piece. `home` is its fitted place in engine space, `mid` the visual centre relative to that. */
class Piece {
  constructor(info, i, count, at, axis) {
    Object.assign(this, { type: info.type, info, i, count, home: at, axis, state: 'away', loose: 0, spin: 0, shift: new V(), kinP: new V(), kinQ: new Q(), quat: axis ? new Q().setFromUnitVectors(UP, axis) : new Q() });
    const e = typeof info.e === 'function' ? info.e(i) : info.e;
    const own = e?.k !== undefined ? axis.clone().multiplyScalar(e.k) : null;
    this.away = own ? own.clone().add(new V(e.v[0], e.v[1] * 0.62, e.v[2])) : new V(e?.[0] ?? 0, (e?.[1] ?? 0) * 0.62, e?.[2] ?? 0);
    const d = typeof info.dir === 'function' ? info.dir(i) : info.dir;
    this.dir = d ? new V(...d).normalize() : (own ?? this.away).clone().normalize();
    if (!this.dir.lengthSq()) this.dir.copy(UP);
    this.cyl = PISTON.has(info.type) || ROD.has(info.type) ? Math.floor(i / (count / 4)) : -1;
    this.mid = new V(); this.size = 0.2;
    this.node = new THREE.Group(); this.node.visible = false; this.node.userData.piece = this;
  }

  get bench() { return HEAD.has(this.type) ? view.benchHead * BENCH.head : BENCHED.has(this.type) ? view.benchPiston[this.cyl] * BENCH.piston : 0; }

  /** Place in engine space, before the engine itself is turned over. */
  pose(p, q) {
    this.motion();
    p.copy(this.kinP).addScaledVector(this.away, view.explode).add(this.shift).addScaledVector(this.dir, this.loose);
    p.y += this.bench;
    q.copy(this.kinQ);
    if (this.spin) q.multiply(new Q().setFromAxisAngle(UP, this.spin));
  }

  motion() {
    const t = view.crank, P = this.kinP.copy(this.home), q = this.kinQ.copy(this.quat);
    this.squash = 1;
    if (!t) return;
    const turn = (a, cy, cz) => { const r = new Q().setFromAxisAngle(X, a); P.y -= cy; P.z -= cz; P.applyQuaternion(r); P.y += cy; P.z += cz; q.premultiply(r); };
    const ty = this.type;
    if (CRANK.has(ty)) turn(t, 0, 0);
    else if (this.cyl >= 0) {
      const s = slider(this.cyl, t), up = G.up[this.cyl] * G.R;
      if (PISTON.has(ty)) P.y += s.wristY - (up + G.L);
      else { turn(s.lean, up, 0); P.y += s.pinY - up; P.z += s.pinZ; }
    } else if (ty === 'cam_intake' || ty === 'cam_exhaust') turn(t / 2, G.camY, ty === 'cam_intake' ? G.camZ : -G.camZ);
    else if (ty.startsWith('cam_sprocket')) turn(t / 2, G.camY, this.home.z);
    else if (VALVE.has(ty)) {
      const per = ty.startsWith('valve_i') || ty.startsWith('valve_e') ? this.i : this.i % 8, ex = this.home.z < 0;
      const l = lift(Math.floor(per / 2), ex ? 'ex' : 'in', t);
      if (ty === 'valve_spring') this.squash = 1 - l / 0.93; // coils close up from the top
      else P.addScaledVector(this.axis, -l);
    } else if (ty === 'water_pump_pulley') turn((t * 0.48) / 0.34, this.home.y, this.home.z);
    else if (ty === 'alternator_pulley') turn((t * 0.48) / 0.19, this.home.y, this.home.z);
  }

  apply() {
    this.node.visible = this.state !== 'away';
    if (!this.node.visible) return;
    this.pose(this.node.position, this.node.quaternion);
    this.node.scale.set(1, this.squash, 1);
  }

  /** Visual centre in the world. */
  centre(out = new V()) { this.node.updateWorldMatrix(true, false); return out.copy(this.mid).applyMatrix4(this.node.matrixWorld); }
}

export function build(type, mat = null) {
  const g = new THREE.Group();
  for (const m of models[type]) {
    const o = m.count ? new THREE.InstancedMesh(m.geometry, mat ?? m.material, m.count) : new THREE.Mesh(m.geometry, mat ?? m.material);
    if (m.count) { o.frustumCulled = false; setChain(o, 0); }
    o.castShadow = o.receiveShadow = !mat;
    g.add(o);
  }
  return g;
}

function setChain(mesh, t) {
  const M = new THREE.Matrix4(), q = new Q(), c = chain.centre, s0 = t * 0.24;
  for (let i = 0; i < chain.count; i++) {
    const s = s0 + i * chain.pitch, a = along(chain.path, s), b = along(chain.path, s + 0.0838 * 0.5);
    q.setFromAxisAngle(X, Math.atan2(-(b.y - a.y), b.z - a.z));
    mesh.setMatrixAt(i, M.compose(new V(0, a.y - c.x, a.z - c.y), q, new V(1, 1, 1)));
  }
  mesh.instanceMatrix.needsUpdate = true;
}

export async function loadEngine() {
  const gltf = await new GLTFLoader().loadAsync('engine.glb');
  for (const o of gltf.scene.children) models[o.name] = (o.isMesh ? [o] : o.children).map((m) => ({ geometry: m.geometry, material: material(m.material.name) }));
  chain.centre = centreOf(chain.path); belt.centre = centreOf(belt.path);
  models.timing_chain = [{ geometry: chainGeometry(), material: material('steel'), count: chain.count }];
  models.drive_belt = [beltModel()];
  const spots = { ...layout, timing_chain: [{ p: [chain.x, chain.centre.x, chain.centre.y] }], drive_belt: [{ p: [belt.x, belt.centre.x, belt.centre.y] }] };

  for (const info of [INFO.block, INFO.bore_liner, ...ORDER]) {
    const list = (byType[info.type] = []);
    if (info.virtual) { for (let i = 0; i < info.count; i++) list.push({ type: info.type, info, i, virtual: true, state: 'away' }); continue; }
    // One-off parts were modelled in place: move each one's origin to its own centre so it can be handled.
    const box = new THREE.Box3();
    for (const m of models[info.type]) { m.geometry.computeBoundingBox(); if (!m.count) box.union(m.geometry.boundingBox); }
    if (box.isEmpty()) box.setFromCenterAndSize(new V(), new V(0.12, 4.2, 2.1));
    const mid = box.getCenter(new V()), size = box.getSize(new V()).length();
    const single = spots[info.type].length === 1 && !spots[info.type][0].d && !['timing_chain', 'drive_belt'].includes(info.type);
    const shift = single && mid.lengthSq() > 1e-6 ? mid.clone() : null;
    if (shift) for (const m of models[info.type]) m.geometry.translate(-shift.x, -shift.y, -shift.z);
    spots[info.type].forEach((s, i) => {
      const p = new Piece(info, i, spots[info.type].length, new V(...s.p).add(shift ?? new V()), s.d ? new V(...s.d).normalize() : null);
      if (!shift) p.mid.copy(mid);
      p.size = size;
      p.node.add(...build(info.type).children);
      root.add(p.node); list.push(p); pieces.push(p);
    });
  }
  for (const t of ['block', 'bore_liner']) byType[t].forEach((p) => { p.state = 'in'; });
}

export function setXray(on) {
  view.xray = on;
  for (const p of pieces) {
    if (!SHELL.has(p.type)) continue;
    p.node.children.forEach((m, i) => { m.material = on ? glass : models[p.type][i].material; m.castShadow = !on; m.renderOrder = on ? 5 : 0; });
  }
}

// Deep inside a closed engine: no need to draw these unless it is opened up, exploded or see-through.
const DEEP = new Set(['bore_liner', 'main_shell_upper', 'main_shell_lower', 'main_cap', 'main_bolt', ...PISTON, ...ROD, 'oil_pump', 'oil_pickup', 'valve_seal', ...VALVE, 'head_bolt', 'cam_intake', 'cam_exhaust', 'cam_cap', 'cam_cap_bolt', 'crank_sprocket', 'cam_sprocket', 'cam_sprocket_bolt', 'chain_guide', 'tensioner_arm', 'timing_chain', 'chain_tensioner', 'crankshaft', 'spark_plug', 'injector']);
DEEP.delete('injector'); DEEP.delete('crankshaft');
const LIDS = ['valve_cover', 'timing_cover', 'oil_pan', 'cylinder_head', 'flywheel', 'ignition_coil'];
export function apply() {
  const shut = !view.xray && view.explode < 0.001 && LIDS.every((t) => byType[t].every((p) => p.state === 'in' && !p.loose));
  root.rotation.x = Math.PI * view.flip;
  root.position.y = 3 + view.raise + view.explode * 1.6;
  for (const p of pieces) { p.apply(); if (shut && DEEP.has(p.type)) p.node.visible = false; }
  const c = byType.timing_chain[0];
  if (c.state !== 'away' && (view.crank || c.dirty)) { c.node.children.forEach((m) => setChain(m, view.crank)); c.dirty = !!view.crank; }
  if (belt.map) belt.map.offset.x = (-view.crank * 0.48 / belt.path.length) * 9;
}
