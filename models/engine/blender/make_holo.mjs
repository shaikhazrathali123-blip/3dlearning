// Puts the finished engine together as one light file for the home page: public/holo.glb
// From the model-library folder: node models/engine/blender/make_holo.mjs
// Each part carries `away`, the direction it moves when the engine is taken apart.
import { execSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import layout from '../src/layout.json' with { type: 'json' };
import { INFO } from '../src/parts.js';
import { wrapPath, along } from '../src/motion.js';
import { material } from '../src/materials.js';

globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const V = THREE.Vector3, UP = new V(0, 1, 0), dir = `${import.meta.dirname}/../public`;
const file = readFileSync(`${dir}/engine.glb`);
const source = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');

const plain = {};
const paint = (name) => { if (!plain[name]) { const { color, metalness, roughness } = material(name); plain[name] = new THREE.MeshStandardMaterial({ name, color, metalness, roughness }); } return plain[name]; };
const scene = new THREE.Scene();
function add(type, i, model, at, axis) {
  const info = INFO[type], e = typeof info?.e === 'function' ? info.e(i) : info?.e;
  const away = e?.k !== undefined ? axis.clone().multiplyScalar(e.k).add(new V(e.v[0], e.v[1] * 0.62, e.v[2])) : new V(e?.[0] ?? 0, (e?.[1] ?? 0) * 0.62, e?.[2] ?? 0);
  const node = new THREE.Group();
  node.position.copy(at); if (axis) node.quaternion.setFromUnitVectors(UP, axis);
  for (const [geometry, mat] of model) { const m = new THREE.Mesh(geometry, paint(mat)); m.userData.away = away.toArray(); node.add(m); }
  scene.add(node);
}
for (const o of source.scene.children) {
  const model = (o.isMesh ? [o] : o.children).map((m) => [m.geometry, m.material.name]);
  (layout[o.name] ?? []).forEach((s, i) => add(o.name, i, model, new V(...s.p), s.d ? new V(...s.d).normalize() : null));
}

// The belt and chain are generated from their wheels, as in the engine itself.
function strip({ wheels, x }, w, h) {
  const path = wrapPath(wheels), pos = [], idx = [], n = path.pts.length;
  path.pts.forEach((p, i) => {
    const a = along(path, Math.min(p.s, path.length - 1e-4)).a, y = Math.sin(a), z = -Math.cos(a);
    for (const k of [h, -h]) pos.push(x - w, p.y + y * k, p.z + z * k, x + w, p.y + y * k, p.z + z * k);
    if (i < n - 1) for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { const k = i * 4; idx.push(k + a, k + b, k + 4 + a, k + b, k + 4 + b, k + 4 + a); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
plain.belt = new THREE.MeshStandardMaterial({ name: 'belt', color: 0x101113, metalness: 0, roughness: 0.75, side: THREE.DoubleSide });
add('drive_belt', 0, [[strip(layout._drive.belt, 0.062, 0.016), 'belt']], new V(), null);
add('timing_chain', 0, [[strip(layout._drive.chain, 0.05, 0.03), 'steel']], new V(), null);

const raw = `${dir}/holo.raw.glb`, mid = `${dir}/holo.mid.glb`;
writeFileSync(raw, Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true })));
const run = (args) => execSync(`npx -y @gltf-transform/cli@4.5.1 ${args}`, { stdio: 'inherit' });
run(`weld "${raw}" "${mid}"`);
run(`simplify "${mid}" "${mid}" --ratio 0.4 --error 0.0015`);
run(`meshopt "${mid}" "${dir}/holo.glb"`);
rmSync(raw); rmSync(mid);
