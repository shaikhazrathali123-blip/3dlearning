import test from 'node:test';
import assert from 'node:assert/strict';
import layout from '../src/layout.json' with { type: 'json' };
import { ORDER, STAGES, INFO } from '../src/parts.js';
import { G, slider, lift, stroke, wrapPath, along } from '../src/motion.js';
const D = Math.PI / 180;

test('every modelled part is in the build order exactly once', () => {
  const made = Object.keys(layout).filter((k) => k[0] !== '_' && k !== 'block' && k !== 'bore_liner');
  const listed = ORDER.filter((o) => !o.virtual && !['timing_chain', 'drive_belt'].includes(o.type)).map((o) => o.type);
  assert.deepEqual([...made].sort(), [...listed].sort());
  assert.equal(new Set(listed).size, listed.length);
  for (const o of ORDER) assert.ok(o.name && o.does && o.fit, o.type);
});
test('pistons stay in the bore and below the head', () => {
  for (let i = 0; i < 4; i++) for (let a = 0; a < 720; a += 5) {
    const s = slider(i, a * D);
    assert.ok(Math.abs(Math.hypot(s.wristY - s.pinY, s.pinZ) - G.L) < 1e-9);
    assert.ok(s.wristY + 0.24 <= 2.121);
  }
});
test('each cylinder is at the top when it fires, in order 1-3-4-2', () => {
  G.fire.forEach((f, i) => { assert.ok(Math.abs(slider(i, f * D).wristY - (G.R + G.L)) < 1e-6); assert.equal(stroke(i, (f + 1) * D).n, 0); });
  assert.deepEqual([0, 1, 2, 3].sort((a, b) => G.fire[a] - G.fire[b]).map((i) => i + 1), [1, 3, 4, 2]);
});
test('valves open on the right strokes, are shut for combustion, and never touch the piston', () => {
  for (let i = 0; i < 4; i++) for (let a = 0; a < 720; a += 2) {
    const t = (G.fire[i] + a) * D, li = lift(i, 'in', t), le = lift(i, 'ex', t);
    if (a < 60 || a > 660) assert.ok(li < 1e-3 && le < 1e-3, `cyl ${i} at ${a}`);
    // valve face starts 0.06 above the deck; the pocket in the crown is 0.018 deep
    assert.ok(2.22 - Math.max(li, le) > slider(i, t).wristY + 0.24 - 0.018, `clash cyl ${i} at ${a}`);
  }
  assert.ok(lift(0, 'in', 470 * D) > 0.089 && lift(0, 'ex', 250 * D) > 0.089);
});
test('chain and belt wrap every wheel and close', () => {
  for (const d of [layout._drive.chain, layout._drive.belt]) {
    const p = wrapPath(d.wheels);
    for (const w of d.wheels) {
      const near = Math.min(...p.pts.map((q) => Math.hypot(q.y - w[0], q.z - w[1])));
      assert.ok(Math.abs(near - w[2]) < 0.002, `wheel ${w} gap ${near}`);
    }
    const a = along(p, 0), b = along(p, p.length - 1e-6);
    assert.ok(Math.hypot(a.y - b.y, a.z - b.z) < 1e-3);
  }
});
