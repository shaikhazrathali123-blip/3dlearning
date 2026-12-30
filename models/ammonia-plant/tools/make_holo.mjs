// Makes the light copy for the home page: public/holo.glb, from the same calculated plant that the lab shows.
// From the model-library folder: node models/ammonia-plant/tools/make_holo.mjs
// Each part carries `away`, the direction it moves when the plant is taken apart.
import { execSync } from 'node:child_process';
import { rmSync, statSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { solve } from '../src/physics.js';
import { build } from '../src/build.js';

globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const dir = `${import.meta.dirname}/../public`, { pieces } = build(solve({})), scene = new THREE.Scene();
// One object per piece. Equal pieces share their shape, so 126 flange bolts cost no more than one.
for (const p of pieces) for (const m of p.form.meshes) { const o = new THREE.Mesh(m.geometry, m.material); o.name = p.id; o.position.copy(p.home); o.quaternion.copy(p.quat); o.userData = { away: p.away.toArray().map((v) => +(v * 0.8).toFixed(4)) }; scene.add(o); }
const raw = `${dir}/holo.raw.glb`, mid = `${dir}/holo.mid.glb`, run = (args) => execSync(`npx -y @gltf-transform/cli@4.5.1 ${args}`, { stdio: 'ignore' });
writeFileSync(raw, Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true })));
run(`weld "${raw}" "${mid}"`); run(`simplify "${mid}" "${mid}" --ratio 0.25 --error 0.0015`); run(`meshopt "${mid}" "${dir}/holo.glb"`);
rmSync(raw); rmSync(mid); console.log(`${(statSync(`${dir}/holo.glb`).size / 1024).toFixed(0)} KB`);
