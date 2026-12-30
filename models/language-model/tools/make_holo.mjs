// Makes the light copy for the home page: public/holo.glb, from the same tower that the lab shows.
// From the model-library folder: node models/language-model/tools/make_holo.mjs
// The number screens become small coloured tiles (vertex colours), because the copy has no pictures in it.
import { execSync } from 'node:child_process';
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { solve, BASE } from '../src/lab.js';
import { build } from '../src/build.js';

globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const dir = `${import.meta.dirname}/../public`, r = solve(BASE, new Uint8Array(readFileSync(`${dir}/weights.bin`)).buffer), eng = build(), scene = new THREE.Scene(); eng.weights(r.w); eng.signals({ ...r.m, choice: r.order });
const screens = new Map(Object.values(eng.scr).flat(2).map((s) => [s.mat, s])), glow = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'numbers' }), blue = new THREE.Color('#3f8fe0'), orange = new THREE.Color('#f0793a'), violet = new THREE.Color('#a99cff'), black = new THREE.Color('#12151d');
function tiles(geo, s, share) { // the flat screen again, as up to 16 by 12 coloured tiles
  geo.computeBoundingBox(); const b = geo.boundingBox, size = b.getSize(new THREE.Vector3()), nx = Math.min(s.w, size.x < 0.06 ? 1 : 16), ny = Math.min(s.h, nx === 1 ? 8 : 12), pos = [], col = [], c = new THREE.Color(); let top = 1e-9; const v = [];
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const q = s.read ? s.read(Math.floor(((x + 0.5) * s.w) / nx), Math.floor(((y + 0.5) * s.h) / ny)) : 0; v.push(q); top = Math.max(top, Math.abs(q)); }
  const n = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, 0), flat = Math.abs(n.y) > 0.9, H = flat ? size.z : size.y;
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const q = v[y * nx + x] / top; c.copy(black).lerp(share ? violet : q < 0 ? blue : orange, Math.min(1, Math.abs(q) ** 0.6)); const p = (i, j) => { const X = b.min.x + (size.x * (x + i)) / nx, W = 1 - (y + j) / ny; return flat ? [X, b.max.y, b.max.z - H * W] : [X, b.min.y + H * W, b.min.z + (size.z * (y + j)) / ny]; }; for (const [i, j] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) { pos.push(...p(i, j)); col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
for (const p of eng.pieces) for (const m of p.form.meshes) {
  const s = screens.get(m.material); let g = m.geometry, mat = m.material; if (s) { g = tiles(g, s, p.id === 'attGrid'); mat = glow; } else if (mat.map || ['chanceTag', 'tile', 'badge'].includes(p.id) && mat.isMeshBasicMaterial) { mat = new THREE.MeshStandardMaterial({ color: '#2b303b' }); }
  const o = new THREE.Mesh(g, mat); o.name = p.id; o.position.copy(p.home); o.quaternion.copy(p.quat); o.userData = { away: p.away.toArray().map((v) => +(v * 0.8).toFixed(4)) }; scene.add(o);
}
const raw = `${dir}/holo.raw.glb`, mid = `${dir}/holo.mid.glb`, run = (args) => execSync(`npx -y @gltf-transform/cli@4.5.1 ${args}`, { stdio: 'ignore' });
writeFileSync(raw, Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true })));
run(`weld "${raw}" "${mid}"`); run(`meshopt "${mid}" "${dir}/holo.glb"`); rmSync(raw); rmSync(mid); console.log(`${(statSync(`${dir}/holo.glb`).size / 1024).toFixed(0)} KB`);
