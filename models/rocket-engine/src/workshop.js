// Build and Strip down: put the engine together piece by piece, or take it apart, with the mouse.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STAGES, UNIT, jointOf } from './assembly.js';
import { PARTS } from './parts.js';
import { easyHtml } from './easy.js';
import { cards } from './cards.js';
import { MAT } from './build.js';
import { math, sig } from './mathml.js';
import { sound, unlock, mute } from './sound.js';

const $ = (s) => document.querySelector(s), V = THREE.Vector3, UP = new V(0, 1, 0), clamp = THREE.MathUtils.clamp, KEY = 'rocket-lab-build-v1';
const SHELL = new Set(['jacket', 'flange', 'dome', 'oxPump', 'fuelPump', 'turbineCase', 'exhaustCone', 'spacer', 'oxInlet', 'oxValve', 'fuelValve', 'generator']);
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const clock = { value: 0 };
/** Projected-light look: bright at the edges, with drifting scan lines. */
const hologram = (color, strength, front) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: !!front, blending: THREE.AdditiveBlending, side: front ? THREE.FrontSide : THREE.DoubleSide, uniforms: { time: clock, color: { value: new THREE.Color(...color) }, strength: { value: strength }, lines: { value: 40 } },
  vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvec4 w = m * vec4(position,1.0); vY = w.y; vec4 mv = viewMatrix * w; vV = -mv.xyz; vN = mat3(viewMatrix) * mat3(m) * normal; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying vec3 vN, vV; varying float vY; uniform float time, strength, lines; uniform vec3 color; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0); float l = 0.72 + 0.28 * step(0.45, fract(vY * lines - time * 0.9)); gl_FragColor = vec4(color * (f * 0.85 + 0.09) * l * strength, 1.0); }',
});
const look = { slot: hologram([0.45, 0.86, 1], 0.55), near: hologram([0.35, 1, 0.6], 0.7), off: hologram([1, 0.55, 0.15], 0.5), mark: hologram([0.45, 0.86, 1], 0.7, true), glass: hologram([0.45, 0.86, 1], 0.4, true) };

export function workshop({ scene, camera, canvas, controls, engine, design, go, redraw, setView, lesson }) {
  let mode = null, eng = null, order = [], step = null, time = 0, autoCam = true, xray = false, working = false, carry = null, held = null, near = null, hover = null, peek = null, demo = false, tab = 'part', opening = false;
  const mouse = { x: 0, y: 0, on: false, moved: false, down: null }, scr = new V(), tp = new V(), tq = new THREE.Quaternion();

  // ---- small animation helper ----------------------------------------------------------------
  const tweens = new Set(), ease = { in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, both: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), line: (k) => k };
  const tween = (dur, fn, e = 'both') => new Promise((done) => tweens.add({ t: 0, dur, fn, e: ease[e], done })), wait = (s) => tween(s, () => {});

  // ---- the order of work -----------------------------------------------------------------------
  const list = (o) => o.list, count = (o) => o.list.filter((p) => p.state === 'in').length, full = (o) => count(o) === o.list.length;
  const next = () => (mode === 'strip' ? order.findLast((o) => o.list.some((p) => p.state === 'in')) : order.find((o) => !full(o))) ?? null;
  const real = () => order.filter((o) => !o.unit), total = () => real().reduce((s, o) => s + o.list.length, 0), have = () => real().reduce((s, o) => s + count(o), 0); // moving a finished unit is a step, not a piece
  const tq0 = (p) => (p.virtual ? null : jointOf(p, eng.hw));
  function adopt(e) { // take over a freshly built engine
    eng = e; order = [];
    STAGES.forEach((s, stage) => { for (const id of s.parts) { const unit = UNIT[id], part = eng.byId[id]; if (!unit && !part) continue; const [name, mat, does, topic, nums, fit] = PARTS[id]; order.push({ id, stage, name, mat, does, topic, nums, fit, unit, low: s.low?.includes(id), list: unit ? [{ id, virtual: true, unit, state: 'away', i: 0 }] : part.pieces }); } });
    for (const p of eng.pieces) { p.state = p.id === 'liner' ? 'in' : 'away'; p.joint = tq0(p); } shots.clear(); ghostStep = null;
  }
  const save = () => { if (!demo) try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(order.map((o) => [o.id, full(o) ? 'all' : o.list.map((p) => +(p.state === 'in')).join('')])))); } catch { /* private window */ } };
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  function bulk(test) {
    tweens.clear(); working = false; drop(); held = null;
    for (const o of order) for (const p of o.list) { p.state = test(o, p) ? 'in' : 'away'; if (!p.virtual) { p.loose = p.spin = 0; p.k = 0; p.shift.set(0, 0, 0); } }
    for (const o of order) if (o.unit) eng.view.bench[o.unit] = o.list[0].state === 'in' ? 0 : 1;
    sync();
  }
  const restore = (s) => bulk((o, p) => s[o.id] === 'all' || s[o.id]?.[p.i] === '1');
  const sync = (only) => { for (const p of eng.pieces) p.hidden = p.state === 'away'; eng.apply(only); redraw(); };
  const touch = (p) => sync(new Set([p.id]));

  // ---- places on the screen ----------------------------------------------------------------------
  const rep = (p) => (p.virtual ? eng.byId[p.unit === 'pump' ? 'fuelPump' : 'injector'].pieces[0] : p);
  /** Fitted place of a piece, or of a whole unit. */
  const home = (p, pos = tp, q = tq) => { const r = rep(p), l = r.loose, s = r.spin; r.loose = r.spin = 0; eng.pose(r, pos, q, p.virtual ? 0 : undefined); r.loose = l; r.spin = s; return r; };
  const centre = (p, out = new V()) => { const r = home(p); return out.copy(r.mid).applyQuaternion(tq).add(tp); };
  const toScreen = (w) => { scr.copy(w).project(camera); return { x: ((scr.x + 1) / 2) * canvas.clientWidth, y: ((1 - scr.y) / 2) * canvas.clientHeight, ok: scr.z < 1 }; };
  const px = (w) => canvas.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(w));
  function look1(o, easy = true) {
    const box = new THREE.Box3(), c = new V(); if (!o) { for (const p of eng.pieces) box.expandByPoint(centre(p, c)); box.expandByScalar(eng.hw.Rc * 0.3); return go(box, [-0.62, 0.22, 1], easy, 1.1); }
    for (const p of o.unit ? eng.pieces.filter((q) => q.part.bench === o.unit) : o.list) { centre(p, c); const s = (p.size / 2) * 0.7; box.expandByPoint(c.clone().addScalar(s)).expandByPoint(c.addScalar(-s)); }
    box.expandByScalar(eng.hw.Rc * (o.unit ? 0.3 : 0.55)); const v = STAGES[o.stage].view; go(box, o.low ? [v[0], -0.62, v[2]] : v, easy, 1.05);
  }

  // ---- stand ---------------------------------------------------------------------------------------
  const stand = new THREE.Group(); scene.add(stand); stand.visible = false;
  function buildStand() {
    stand.traverse((o) => o.geometry?.dispose()); stand.clear(); const G = design().geo, Rt = G.Rt, floor = -G.Ln * 1.75, dark = MAT.dark, add = (g, m) => { const o = new THREE.Mesh(g, m); stand.add(o); return o; };
    add(new THREE.LatheGeometry([[0, 0.1], [0.72, 0.1], [0.96, 0.02], [0.96, -0.02], [0.7, -0.12], [0.34, -0.5], [0.3, -1], [0.3, floor / Rt + 0.35], [1.6, floor / Rt + 0.12], [1.6, floor / Rt], [0, floor / Rt]].map(([x, y]) => new THREE.Vector2(x * Rt, y * Rt)), 48), dark);
    const W = G.Lc + G.Ln, grid = new THREE.PolarGridHelper(W * 1.25, 24, 6, 96, '#26313c', '#17202a'); grid.position.y = floor; stand.add(grid);
  }

  // ---- outlines of open places -------------------------------------------------------------------------
  const ghosts = new THREE.Group(); scene.add(ghosts); let ghostStep = null, ghostMeshes = [];
  const M = new THREE.Matrix4(), one = new V(1, 1, 1);
  const ghostParts = (o) => (o.unit ? (o.unit === 'pump' ? ['fuelPump', 'oxPump', 'turbineCase', 'exhaustCone'] : ['injector', 'injRing', 'baffleHub']) : [o.id]).map((i) => eng.byId[i]).filter(Boolean);
  function drawGhosts() {
    const key = step ? `${mode}${step.id}` : null;
    if (ghostStep !== key) { ghostStep = key; ghosts.clear(); ghostMeshes.forEach((q) => q.mesh.dispose()); ghostMeshes = []; if (step) for (const part of ghostParts(step)) for (const f of part.forms) for (const m of f.meshes) for (const kind of ['slot', 'near']) { const mesh = new THREE.InstancedMesh(m.geometry, look[mode === 'strip' ? 'off' : kind], f.all.length); mesh.frustumCulled = false; mesh.renderOrder = 10; ghosts.add(mesh); ghostMeshes.push({ mesh, f, kind }); } }
    for (const { mesh, f, kind } of ghostMeshes) {
      let n = 0; for (const p of f.all) {
        const o = step.unit ? step.list[0] : p, want = mode === 'strip' ? o.state === 'in' && kind === 'slot' : o.state === 'away' && (o === near ? 'near' : 'slot') === kind; if (!want) continue;
        const l = p.loose, s = p.spin; if (mode === 'build') p.loose = p.spin = 0; eng.pose(p, tp, tq, step.unit && mode === 'build' ? 0 : undefined); p.loose = l; p.spin = s; mesh.setMatrixAt(n++, M.compose(tp, tq, one));
      }
      mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---- fitting and removing --------------------------------------------------------------------------------
  const reach = (p) => clamp(p.size * 0.7, eng.hw.Rc * 0.3, eng.hw.Rc * 1.6), grip = (p) => p.joint.d * 0.9;
  const slide = (unit, to) => { const from = eng.view.bench[unit]; return tween(1.3, (k) => { eng.view.bench[unit] = from + (to - from) * k; sync(); }); };
  async function fit(p, from = null, quick = false) {
    if (p.virtual) { p.state = 'seat'; sound.hydraulic(); await slide(p.unit, 0); p.state = 'in'; sound.seat(3); changed(); return; }
    p.state = 'seat'; const far = reach(p), rest = p.joint ? grip(p) : 0, set = (l) => { p.loose = l; p.spin = p.joint ? (-l / p.joint.d) * 3 : 0; touch(p); }; set(far);
    if (from) { p.shift.set(0, 0, 0); eng.pose(p, tp, tq); const s = from.clone().sub(tp); await tween(0.2, (k) => { p.shift.copy(s).multiplyScalar(1 - k); touch(p); }, 'out'); p.shift.set(0, 0, 0); }
    await tween(quick ? 0.26 : 0.36, (k) => set(rest + (far - rest) * (1 - k)), p.joint ? 'line' : 'in');
    sound.seat(clamp((p.size / eng.hw.Rc) * 1.2, 0.1, 4)); p.state = p.joint ? 'finger' : 'in'; if (p.joint && quick) await tighten(p, 0.28); changed();
  }
  const clicks = new Map();
  function turn(p, k) { p.loose = grip(p) * (1 - k) ** 1.6; p.spin = -2.7 - k * 2.4; const n = Math.floor(k * 11); if (clicks.get(p) !== n) { clicks.set(p, n); sound.click(); } touch(p); } // k: 0 finger tight, 1 at torque
  async function tighten(p, dur) { p.state = 'seat'; await tween(dur, (k) => turn(p, k), 'line'); done(p); }
  function done(p) { p.loose = 0; p.state = 'in'; clicks.delete(p); sound.torque(); touch(p); changed(); }
  async function remove(p) {
    if (p.virtual) { p.state = 'seat'; sound.hydraulic(); await slide(p.unit, 1); p.state = 'away'; changed(); return; }
    p.state = 'seat'; changed(); if (p.joint) await tween(0.28, (k) => turn(p, 1 - k), 'line'); sound.pick();
    const far = reach(p) * 1.2, a = p.loose; await tween(0.34, (k) => { p.loose = a + (far - a) * k; touch(p); }, 'in'); p.state = 'away'; p.loose = p.spin = 0; touch(p); changed();
  }
  /** Bolts go in across the circle, not round it: 1st, opposite, quarter, opposite again. */
  const star = (a) => { const rev = (i) => { let r = 0, b = 0.5; for (; i; i >>= 1, b /= 2) if (i & 1) r += b; return r; }, n = a.length; return a[0]?.joint ? Array.from({ length: n }, (_, i) => i).map((i) => [rev(i), i]).sort((x, y) => x[0] - y[0]).map(([, i], j) => [i, j]).sort((x, y) => x[0] - y[0]).map(([, j]) => a[j]) : a; };
  async function auto() {
    if (!step || working || opening) return; working = true; drop(); peek = null; const o = step, strip = mode === 'strip', run = tweens;
    const first = !strip && count(o) === 0 && o.list.length > 1 && !o.list.some((p) => p.state === 'finger');
    let todo = strip ? o.list.filter((p) => p.state === 'in') : o.list.filter((p) => p.state === 'away' || p.state === 'finger'); if (first) todo = todo.slice(0, 1); else todo = star(todo);
    const gap = Math.min(0.12, 1.8 / todo.length), jobs = []; paint();
    for (const p of todo) { jobs.push(strip ? remove(p) : p.state === 'finger' ? tighten(p, 0.3) : fit(p, null, true)); await wait(gap); }
    await Promise.all(jobs); working = false; changed(); paint();
  }
  function changed() {
    redraw(); if (!mode || opening) return; save(); const n = next();
    if (n !== step) {
      const old = step; step = n; near = null;
      if (n) { if (old && old.stage !== n.stage && mode === 'build') { sound.stage(); banner(STAGES[n.stage].name, `Stage ${n.stage + 1} of ${STAGES.length}`); } if (autoCam && !(old && old.stage === n.stage && old.low === n.low && old.list.length === 1 && n.list.length === 1 && near1(old, n))) look1(n); }
      else { look1(null); if (mode === 'build') { sound.stage(); banner('Engine complete', `All ${total()} pieces are in place`); toast('Your engine is ready to fire.', 'Go to the firing', () => setView('fire'), 14); } else banner('Bare chamber liner', 'Switch to Build to put it back together'); }
    }
    paint();
  }
  const near1 = (a, b) => { const p = centre(a.list[0]), q = centre(b.list[0]); return p.distanceTo(q) < eng.hw.Rc * 0.25; };

  // ---- mouse --------------------------------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), aim = () => { ray.setFromCamera(new THREE.Vector2((mouse.x / canvas.clientWidth) * 2 - 1, 1 - (mouse.y / canvas.clientHeight) * 2), camera); return ray; };
  const pick = () => { const x = aim().intersectObjects(eng.parts.filter((p) => p.node.visible && !(xray && SHELL.has(p.id))).flatMap((p) => p.node.children.filter((m) => m.visible)), false)[0]; return x ? eng.hit(x) : null; };
  function closest(items, grow = 0.3) { let best = null, bd = 1; for (const p of items) { const c = centre(p), s = toScreen(c); if (!s.ok) continue; const r = clamp(rep(p).size * grow * px(c), 44, 170), d = Math.hypot(s.x - mouse.x, s.y - mouse.y) / r; if (d < bd) { bd = d; best = p; } } return best; }
  const open = () => (step && mode === 'build' ? step.list.filter((p) => p.state === 'away') : []);
  function take(o) {
    if (carry || working || opening) return;
    if (o !== step) { if (full(o)) return; sound.refuse(); toast(`Fit the ${lower(step.name)} first.`); const c = document.querySelector(`.part[data-id="${o.id}"]`); c?.classList.remove('no'); void c?.offsetWidth; c?.classList.add('no'); return; }
    if (!open().length) return toast('Hold the mouse button on each bolt to tighten it.');
    sound.pick(); const r = rep(open()[0]), g = new THREE.Group(); for (const m of r.form.meshes) g.add(new THREE.Mesh(m.geometry, o.unit ? look.near : m.userData.mat ?? m.material));
    carry = { o, g, sticky: false, x: mouse.x, y: mouse.y, t: time, set: false }; scene.add(g); controls.enabled = false; document.body.classList.add('grab');
  }
  function drop() { if (!carry) return; scene.remove(carry.g); carry = null; near = null; controls.enabled = true; document.body.classList.remove('grab'); }
  function moveCarry(dt) {
    const slots = open(); if (!slots.length) return drop(); const was = near; near = closest(slots); if (near && near !== was) sound.lock();
    let ref = near, bd = Infinity; if (!ref) for (const p of slots) { const s = toScreen(centre(p)), q = Math.hypot(s.x - mouse.x, s.y - mouse.y); if (q < bd) { bd = q; ref = p; } }
    const c = centre(ref), r = home(ref), at = new V();
    if (near) at.copy(c).addScaledVector(r.dir, reach(r)); else if (!aim().ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(camera.getWorldDirection(new V()), c), at)) at.copy(c);
    at.sub(r.mid.clone().applyQuaternion(tq)); const k = carry.set ? 1 - Math.exp(-dt * (near ? 14 : 30)) : 1; carry.g.position.lerp(at, k); carry.g.quaternion.slerp(tq, carry.set ? 1 - Math.exp(-dt * 12) : 1); carry.set = true;
  }
  function release() { if (!carry) return; if (near) { const p = near, from = carry.g.position.clone(); if (p.virtual) { drop(); working = true; fit(p).then(() => { working = false; paint(); }); } else { drop(); fit(p, from); } } else drop(); }
  const at = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
  addEventListener('pointermove', (e) => { at(e); mouse.moved = true; mouse.on = e.target === canvas; });
  canvas.addEventListener('pointerdown', (e) => {
    if (!mode) return; unlock(); at(e); mouse.on = true; mouse.down = [e.clientX, e.clientY]; if (e.button !== 0) return; const stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
    if (carry) { stop(); near = closest(open()); mouse.down = null; release(); return; } if (working) return;
    if (mode === 'build' && step) { const b = closest(step.list.filter((p) => p.state === 'finger'), 0.5); if (b) { stop(); held = { p: b, k: b.k ?? 0 }; mouse.down = null; peek = null; info(); controls.enabled = false; return; } if (step.unit) { const h = pick(); if (h?.part.bench === step.unit) { stop(); take(step); } } }
  }, true);
  addEventListener('pointerup', (e) => {
    if (!mode) return; at(e); if (held) { held.p.k = held.k; held = null; controls.enabled = true; }
    if (carry) { if (!carry.sticky && time - carry.t < 0.35 && Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 8) carry.sticky = true; else if (!carry.sticky) { near = closest(open()); release(); } return; } // a click picks up, the next click fits
    const still = mouse.down && Math.hypot(e.clientX - mouse.down[0], e.clientY - mouse.down[1]) < 5; mouse.down = null; if (!still || e.button || e.target !== canvas) return;
    if (mode === 'strip' && step && !working) { const h = pick(), p = step.unit ? (h?.part.bench === step.unit ? step.list[0] : null) : h?.id === step.id && h.state === 'in' ? h : closest(step.list.filter((q) => q.state === 'in'), 0.4); if (p) remove(p); else if (h) { sound.refuse(); toast(h.id === 'liner' ? 'The liner stays on the stand.' : `Take off the ${lower(step.name)} first.`); } }
    else if (mode === 'build') { const h = pick(); peek = h ? order.find((o) => o.id === h.id) ?? liner() : null; info(); }
  });
  const liner = () => { const [name, mat, does, topic, nums, fitText] = PARTS.liner; return { id: 'liner', name, mat, does, topic, nums, fit: fitText, list: eng.byId.liner.pieces, stage: -1 }; };
  addEventListener('blur', () => { drop(); held = null; controls.enabled = true; });
  canvas.addEventListener('contextmenu', (e) => { if (mode) e.preventDefault(); });
  addEventListener('keydown', (e) => { if (!mode || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'escape') { drop(); peek = null; info(); } else if (k === 'f') { unlock(); auto(); } else if (k === 'x') $('#xray').click(); else if (k === 'c') $('#cam').click(); else if (k === 'm') $('#mute').click(); });

  // ---- torque wrench ---------------------------------------------------------------------------------------------
  const tool = new THREE.Group(); { const c = (r, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), m); o.position.y = y; tool.add(o); }; c(1.25, 2.6, 1.2, MAT.bright); c(0.6, 4, 4.4, MAT.steel); c(1.8, 4, 8, MAT.dark); c(1.85, 0.4, 6.9, MAT.fuel); c(1.5, 5, 12.4, MAT.black); tool.visible = false; scene.add(tool); }
  const gauge = $('#gauge'), ns = 'http://www.w3.org/2000/svg'; for (let i = 0; i <= 15; i++) { const a = ((-225 + i * 18) * Math.PI) / 180, l = document.createElementNS(ns, 'line'), r = i % 5 ? 66 : 63; l.setAttribute('x1', Math.cos(a) * r); l.setAttribute('y1', Math.sin(a) * r); l.setAttribute('x2', Math.cos(a) * 71); l.setAttribute('y2', Math.sin(a) * 71); gauge.querySelector('.ticks').append(l); }
  let ok = 0, okAt = null;
  function torque(dt) {
    if (held) { held.k = Math.min(1, held.k + dt / 1.0); turn(held.p, held.k); okAt = held.p; if (held.k >= 1) { const p = held.p; held = null; p.k = 0; controls.enabled = true; ok = 0.7; done(p); } } else ok -= dt;
    const waiting = mode === 'build' && step && !carry && !working ? step.list.find((p) => p.state === 'finger') : null, p = held?.p ?? (ok > 0 ? okAt : waiting), on = p && mode === 'build'; gauge.toggleAttribute('hidden', !on); tool.visible = !!held; if (!on) return;
    const c = centre(p), s = toScreen(c), k = ok > 0 ? 1 : held?.k ?? p.k ?? 0; gauge.style.transform = `translate(${s.x}px, ${s.y}px)`; gauge.classList.toggle('ok', ok > 0); gauge.querySelector('.fill').style.strokeDasharray = `${k * 75} 100`; gauge.querySelector('.num').textContent = sig(k * p.joint.T);
    if (held) { eng.pose(p, tp, tq); tool.position.copy(tp).addScaledVector(p.dir, p.joint.d * 0.2); tool.quaternion.setFromUnitVectors(UP, p.dir).multiply(new THREE.Quaternion().setFromAxisAngle(UP, p.spin)); tool.scale.setScalar(clamp(9 / px(c), p.joint.d * 0.85, p.joint.d * 1.7)); }
  }

  // ---- part pictures, drawn from the real parts ---------------------------------------------------------------------
  const shots = new Map(), queue = []; let cam2 = null, studio = null, lens = null;
  function shotFor(id, img) { img.dataset.shot = id; const s = shots.get(id); if (s) img.src = s; else { img.removeAttribute('src'); if (!queue.includes(id)) queue.push(id); } }
  const together = ([a, b]) => centre(a).distanceTo(centre(b, new V())) < Math.min(a.size, b.size); // two halves are shown as a pair
  function shoot() {
    const id = queue.shift(); if (!id || shots.has(id)) return;
    if (!cam2) { cam2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); cam2.setPixelRatio(1); cam2.setSize(300, 200, false); cam2.toneMapping = THREE.ACESFilmicToneMapping; studio = new THREE.Scene(); studio.environment = new THREE.PMREMGenerator(cam2).fromScene(new RoomEnvironment(), 0.03).texture; const l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(-2, 3, 3); studio.add(l); lens = new THREE.PerspectiveCamera(26, 1.5, 0.05, 100); }
    const parts = UNIT[id] ? eng.parts.filter((p) => p.bench === UNIT[id]) : [eng.byId[id]], g = new THREE.Group();
    for (const part of parts) for (const p of UNIT[id] || part.pieces.length === 2 && part.forms.length === 2 && together(part.pieces) ? part.pieces : id === 'injRing' ? part.pieces : [part.pieces[0]]) for (const m of p.form.meshes) { const o = new THREE.Mesh(m.geometry, m.userData.mat ?? m.material); if (UNIT[id] || part.forms.length > 1) { o.position.copy(p.home); o.quaternion.copy(p.quat); } g.add(o); }
    const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new V()), size = b.getSize(new V()).length(); g.position.copy(c).negate(); const w = new THREE.Group(); w.add(g); w.scale.setScalar(1 / size); if (eng.byId[id]?.pieces[0].joint) w.rotation.z = -0.6; studio.add(w);
    const low = order.find((o) => o.id === id)?.low; lens.position.set(-0.75, low ? -0.75 : 0.5, 1).normalize().multiplyScalar(2.2); lens.lookAt(0, 0, 0); cam2.render(studio, lens); studio.remove(w); const u = cam2.domElement.toDataURL('image/png'); shots.set(id, u); document.querySelectorAll(`img[data-shot="${id}"]`).forEach((i) => { i.src = u; });
  }

  // ---- panels ----------------------------------------------------------------------------------------------------------
  let toastT = 0; function toast(msg, label, fn, secs = 3.2) { const t = $('#toast'); t.textContent = ''; t.append(msg); if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); secs = Math.max(secs, 7); } t.classList.add('on'); toastT = secs; }
  function banner(a, b) { const n = $('#banner'); n.children[0].textContent = a; n.children[1].textContent = b; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); }
  STAGES.forEach((s, i) => { const li = document.createElement('li'); li.innerHTML = '<button><span></span><small></small><i></i></button>'; li.querySelector('span').textContent = s.name; li.firstChild.onclick = () => jump(i); $('#stages ol').append(li); });
  function jump(i) {
    unlock(); sound.tap(); if (working || opening) return; const cur = step?.stage ?? STAGES.length; if (i === cur) return look1(step);
    toast(i > cur ? `Fit everything before ${lower(STAGES[i].name)}?` : `Take the engine back to ${lower(STAGES[i].name)}?`, i > cur ? 'Fit it for me' : 'Go back', () => { bulk((o) => o.stage < i); step = null; if (mode === 'strip') setView('build'); else changed(); });
  }
  let trayStage = null;
  function paint() {
    if (!mode) return; const all = total(), h = have(); $('#total b').textContent = `${h === all ? 100 : Math.min(99, Math.floor((h / all) * 100))}%`; $('#total span').textContent = `${h} of ${all} pieces`;
    STAGES.forEach((s, i) => { const os = real().filter((o) => o.stage === i), n = os.reduce((a, o) => a + o.list.length, 0), k = os.reduce((a, o) => a + count(o), 0), li = $('#stages ol').children[i]; li.className = i === step?.stage ? 'on' : k === n ? 'done' : ''; li.querySelector('small').textContent = `${k}/${n}`; li.querySelector('i').style.setProperty('--p', n ? k / n : 0); });
    const tray = $('#tray'), si = step?.stage ?? null; tray.hidden = si === null;
    if (`${si}` !== trayStage) { trayStage = `${si}`; tray.textContent = ''; if (si !== null) for (const o of order.filter((q) => q.stage === si)) {
      const b = document.createElement('button'); b.className = 'part'; b.dataset.id = o.id; b.innerHTML = '<img alt="" draggable="false"><span></span><small></small>'; b.children[1].textContent = o.name; shotFor(o.id, b.children[0]);
      b.onpointerdown = (e) => { if (e.button) return; unlock(); at(e); if (mode === 'strip') { if (o === step) auto(); } else if (carry) drop(); else { if (e.pointerType === 'mouse') e.preventDefault(); b.releasePointerCapture?.(e.pointerId); take(o); } };
      b.onkeydown = (e) => { if (e.key === 'Enter' && o === step) { e.preventDefault(); auto(); } }; b.onpointerenter = () => { if (!carry) { peek = o; info(); } }; b.onpointerleave = () => { if (peek === o) { peek = null; info(); } }; tray.append(b); } }
    for (const b of tray.children) { const o = order.find((q) => q.id === b.dataset.id), n = o.list.length, k = count(o), f = k === n; b.className = `part${o === step ? ' on' : f ? ' done' : ''}${b.classList.contains('no') ? ' no' : ''}`; b.children[2].textContent = f ? 'Fitted' : n > 1 ? `${k} of ${n}` : 'To fit'; if (o === step && b.dataset.seen !== '1') { b.dataset.seen = '1'; b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } else if (o !== step) b.dataset.seen = ''; }
    info();
  }
  let shown = '';
  const plain = (v) => { $('#easyBody').hidden = !v; $('#info .does').hidden = $('#info dl').hidden = v; };
  function info() {
    if (!mode) return; const o = peek ?? step, box = $('#info'), a = $('#auto');
    a.disabled = working || !step; if (step) { const n = step.list.length, k = count(step), finger = step.list.some((p) => p.state === 'finger'); a.textContent = working ? 'Working' : mode === 'strip' ? (n > 1 ? 'Remove them all (F)' : 'Remove it (F)') : k === 0 && n > 1 && !finger ? 'Show me one (F)' : n > 1 ? 'Fit the rest (F)' : finger ? 'Tighten it (F)' : 'Fit it for me (F)'; } a.hidden = !step;
    if (!o) { shown = ''; $('#shot').hidden = $('#tabs').hidden = $('#engBody').hidden = $('#lessonGo').hidden = true; $('#partBody').hidden = false; plain(false); $('#state').textContent = ''; box.querySelector('h2').textContent = mode === 'strip' ? 'Everything is off' : 'Engine complete'; $('#info .mat').textContent = ''; $('#info .does').textContent = mode === 'strip' ? 'Only the bare liner is left on the stand.' : `You fitted ${total()} pieces of ${real().length} kinds.`; $('#fit').textContent = ''; $('#info dl').innerHTML = ''; return; }
    const r = design(), k = eng.hw, n = o.list.length, h = count(o), list = cards(o.id, r, k);
    $('#state').textContent = o.id === 'liner' ? 'On the stand' : mode === 'strip' ? (n > 1 ? `${h} left to remove` : 'Next to remove') : h === n ? 'Fitted' : n > 1 ? `${h} of ${n} fitted` : o === step ? 'Next to fit' : 'Later in this stage'; $('#fit').textContent = mode === 'strip' ? (o.list[0]?.joint ? 'Click each one to undo it.' : 'Click it to take it off.') : o.list[0]?.joint ? `${o.fit} Then hold the mouse on it to tighten.` : o.fit;
    const on = tab === 'eng' && list.length > 0; $('#partBody').hidden = on; $('#engBody').hidden = !on; $('#tabs').hidden = false; plain(tab === 'easy'); document.querySelectorAll('#tabs button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.tab === (on ? 'eng' : tab === 'easy' ? 'easy' : 'part')); if (b.dataset.tab === 'eng') b.hidden = !list.length; });
    if (shown === o.id) return; shown = o.id; box.querySelector('.scroller').scrollTop = 0; shotFor(o.id, $('#shot')); $('#shot').hidden = false; box.querySelector('h2').textContent = o.name; $('#info .mat').textContent = o.mat; $('#info .does').textContent = o.does; $('#info dl').innerHTML = o.nums(r, k).map(([x, y]) => `<dt>${x}</dt><dd>${y}</dd>`).join('');
    $('#engBody').innerHTML = list.map(([t, eq, sub, why]) => `<div class="eq"><h4>${t}</h4>${eq ? math(eq) : ''}${sub ? `<div class="now">${math(sub)}</div>` : ''}<p>${why}</p></div>`).join(''); $('#easyBody').innerHTML = easyHtml(o.id, r, k); $('#lessonGo').hidden = false; $('#lessonGo').onclick = () => lesson(o.topic, tab === 'easy');
  }
  document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; sound.tap(); info(); }; });
  $('#auto').onclick = () => { unlock(); auto(); $('#auto').blur(); };
  $('#xray').onclick = () => { sound.tap(); setX(!xray); }; $('#cam').onclick = () => { autoCam = !autoCam; $('#cam').setAttribute('aria-pressed', autoCam); sound.tap(); if (autoCam) look1(step); };
  let quiet = false; $('#mute').onclick = () => { quiet = !quiet; mute(quiet); $('#mute').setAttribute('aria-pressed', !quiet); };
  $('#restart').onclick = () => { unlock(); if (!working && !opening) toast('Start again from the bare liner?', 'Start again', begin); };
  function setX(on) { xray = on; $('#xray').setAttribute('aria-pressed', on); for (const p of eng.parts) if (SHELL.has(p.id)) for (const m of p.node.children) { m.userData.mat ??= m.material; m.material = on ? look.glass : m.userData.mat; } redraw(); }

  // ---- labels on the picture ---------------------------------------------------------------------------------------------
  function labels() {
    const c = $('#callout'), L = $('#leader'), D = $('#leaderDot'), loose = mode === 'build' && step && !carry ? step.list.find((q) => q.state === 'finger') : null, p = mode === 'build' && step ? near ?? loose ?? open()[0] : null, s = p && toScreen(centre(p)), on = !!s?.ok && !held && !working && !opening && canvas.clientWidth > 700; c.hidden = !on; L.style.display = D.style.display = on ? '' : 'none';
    if (on) { const lo = $('#stages').getBoundingClientRect().right + 12, hi = $('#info').getBoundingClientRect().left - 12, y = clamp(s.y - 110, 80, canvas.clientHeight - 260), t = near ? 'Release to fit' : loose ? 'Hold the mouse here to tighten' : step.unit ? step.name : `${step.name} goes here`; if (c.textContent !== t) c.textContent = t; const tw = c.offsetWidth, side = s.x > (lo + hi) / 2 ? 1 : -1, x = clamp(side > 0 ? s.x + 70 : s.x - 70 - tw, lo, hi - tw); L.setAttribute('points', `${s.x},${s.y} ${side > 0 ? x - 6 : x + tw + 6},${y + 30} ${side > 0 ? x + tw : x},${y + 30}`); D.setAttribute('cx', s.x); D.setAttribute('cy', s.y); c.style.transform = `translate(${x}px, ${y}px)`; }
    const t = $('#tip'); t.hidden = !hover || !!carry || !!held || !mouse.on; if (!t.hidden) { t.textContent = PARTS[hover.id][0]; t.style.transform = `translate(${Math.min(mouse.x + 18, canvas.clientWidth - 200)}px, ${mouse.y + 16}px)`; }
  }

  // ---- start and stop -----------------------------------------------------------------------------------------------------
  async function begin() { // the finished engine flies apart, then only the bare liner is left
    opening = true; demo = false; bulk(() => true); step = null; ghostStep = null; look1(null); sound.sweep(); $('#toast').classList.remove('on'); paint();
    const mine = eng; await tween(1.5, (k) => { eng.view.boom = k * 0.8; sync(); }); const ps = eng.pieces.filter((p) => p.id !== 'liner').reverse(); let last = 0;
    await tween(1.1, (k) => { const n = Math.floor(k * ps.length); for (; last < n; last++) { ps[last].state = 'away'; if (last % 14 === 0) sound.click(); } sync(); }, 'line'); if (mine !== eng) return;
    eng.view.boom = 0; bulk(() => false); opening = false; step = null; changed();
  }
  return {
    get mode() { return mode; }, get step() { return step; }, get busy() { return working || opening; }, get carry() { return carry; }, get near() { return near; }, get order() { return order; }, auto, bulk, begin, jump, centre, toScreen, changed, total, have,
    hasSave: () => { const s = saved(); return !!s && Object.values(s).some((v) => v.includes('1') || v === 'all'); }, isWhole: () => { const s = saved(); return !!s && Object.values(s).every((v) => v === 'all'); },
    enter(m) {
      const fresh = engine() !== eng; if (fresh) adopt(engine()); const was = mode; mode = m; tweens.clear(); working = opening = false; peek = hover = null; trayStage = null; shown = ''; step = null; stand.visible = true; buildStand();
      eng.view.boom = 0; eng.view.turn = 0; const s = saved(); if (!was || fresh) { if (m === 'strip' && !s) bulk(() => true); else if (s) restore(s); else bulk(() => false); } else bulk((o, p) => p.state === 'in'); if (m === 'strip' && !have()) bulk(() => true);
      setX(xray); const n = next(); if (!n) { look1(null); paint(); if (m === 'build') toast('This engine is complete.', 'Build it from the start', begin, 9); } else changed();
    },
    leave() { if (!mode) return; drop(); if (held) { held = null; } if (opening) { opening = false; bulk(() => false); save(); } mode = null; controls.enabled = true; tweens.clear(); working = false; setX(false); xray = false; stand.visible = false; ghosts.clear(); ghostStep = null; ghostMeshes = []; tool.visible = false; gauge.toggleAttribute('hidden', true); $('#callout').hidden = $('#tip').hidden = true; $('#leader').style.display = $('#leaderDot').style.display = 'none'; $('#toast').classList.remove('on'); for (const p of eng.pieces) { p.hidden = false; p.loose = p.spin = 0; p.shift.set(0, 0, 0); } eng.view.bench.injector = eng.view.bench.pump = 0; eng.view.boom = 0; eng.apply(); eng = null; },
    tick(dt) {
      if (!mode) return; time += dt; clock.value = time; look.slot.uniforms.lines.value = 3 / eng.hw.Rc; for (const k in look) look[k].uniforms.lines.value = 3 / eng.hw.Rc;
      for (const t of [...tweens]) { t.t += dt; const k = Math.min(1, t.t / t.dur); t.fn(t.e(k)); if (k >= 1) { tweens.delete(t); t.done(); } } if (!mode) return;
      if (carry) moveCarry(dt); torque(dt);
      if (mouse.moved && !mouse.down && !carry && !held && !opening) { mouse.moved = false; hover = mouse.on ? pick() ?? null : null; document.body.classList.toggle('hand', !!hover && mode === 'strip' && (hover.id === step?.id || hover.part.bench === step?.unit)); } if (carry || held || hover?.hidden) hover = null;
      if (!opening) drawGhosts(); else if (ghosts.children.length) { ghosts.clear(); ghostStep = null; ghostMeshes = []; } labels(); if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on'); if (queue.length) shoot(); redraw();
    },
  };
}
