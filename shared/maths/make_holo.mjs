// Makes the light 3D copy for the home page, public/holo.glb, from the lesson named as "hero" in model.json.
// From the model-library folder: node shared/maths/make_holo.mjs maths-vectors   (or no name: every maths lab)
// Pieces of one colour in one corner become one mesh, so the page has little to draw. Each colour is a layer that slides apart.
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Draw } from './draw.js';
import { start } from './lesson.js';

globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
const run = (args) => promisify(exec)(`npx -y @gltf-transform/cli@4.5.1 ${args}`), models = new URL('../../models/', import.meta.url), path = (s, f) => decodeURIComponent(new URL(`${s}/${f}`, models).pathname).replace(/^\/([A-Z]:)/i, '$1');
const info = (s) => (existsSync(path(s, 'model.json')) ? JSON.parse(readFileSync(path(s, 'model.json'))) : {}), labs = process.argv[2] ? [process.argv[2]] : readdirSync(models).filter((s) => info(s).shared === 'maths');
async function make(slug) {
  const { LESSONS } = await import(new URL(`${slug}/src/lessons.js`, models)), l = LESSONS.find((x) => x.name === info(slug).hero); if (!l) throw new Error(`${slug}: "hero" in model.json is not one of its lessons`);
  const g = new Draw(new THREE.Group()), scene = new THREE.Scene(), groups = new Map(); g.begin(99); l.draw(g, start(l), 99); const mid = g.box.getCenter(new THREE.Vector3()), L = g.box.getSize(new THREE.Vector3()).length();
  for (const m of g.root.children) { if (!m.isMesh) continue; m.updateMatrix(); let q = m.geometry.clone().applyMatrix4(m.matrix); q.deleteAttribute('uv'); q = q.index ? q.toNonIndexed() : q; q.computeBoundingBox(); const c = q.boundingBox.getCenter(new THREE.Vector3()).sub(mid), k = `${m.material.name}|${c.x > 0}|${c.y > 0}`; if (!groups.has(k)) groups.set(k, { mat: m.material, list: [], c: new THREE.Vector3() }); const e = groups.get(k); e.list.push(q); e.c.add(c); }
  const mats = [...new Set([...groups.values()].map((e) => e.mat))]; for (const { mat, list, c } of groups.values()) { const o = new THREE.Mesh(mergeGeometries(list), mat), away = c.divideScalar(list.length).multiplyScalar(0.45); away.z += (mats.indexOf(mat) - (mats.length - 1) / 2) * 0.07 * L; o.userData = { away: away.toArray().map((v) => +v.toFixed(4)) }; scene.add(o); }
  const raw = path(slug, 'public/holo.raw.glb'), two = path(slug, 'public/holo.mid.glb'), out = path(slug, 'public/holo.glb'); writeFileSync(raw, Buffer.from(await new GLTFExporter().parseAsync(scene, { binary: true }))); await run(`weld "${raw}" "${two}"`); await run(`meshopt "${two}" "${out}"`); rmSync(raw); rmSync(two); console.log(`${slug}: ${scene.children.length} pieces, ${(statSync(out).size / 1024).toFixed(0)} KB`);
}
await Promise.all([0, 1, 2, 3].map(async (k) => { for (let i = k; i < labs.length; i += 4) await make(labs[i]); }));
