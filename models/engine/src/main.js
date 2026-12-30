import * as THREE from 'three';
import * as W from './world.js';
import * as E from './engine.js';
import { STAGES, ORDER, INFO, SHELL } from './parts.js';
import { G, slider, stroke, lift, STROKES } from './motion.js';
import { hologram, material, ICE, HOT, GOOD } from './materials.js';
import * as A from './analysis.js';
import { cards } from './engineering.js';
import { easyHtml } from './easy.js';
import { math } from './mathml.js';
import { sound, unlock, mute, startMotor, setMotor } from './sound.js';

const $ = (s) => document.querySelector(s), V = THREE.Vector3, clamp = THREE.MathUtils.clamp;
const { view, byType, root } = E;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINGER = 0.05;
let mode = 'title', demo = false, autoCam = true, step = null, time = 0, dirty = 2;

// ---- small animation helper ---------------------------------------------------------------
const tweens = new Set();
const ease = { in: (k) => k * k * k, out: (k) => 1 - (1 - k) ** 3, both: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), line: (k) => k };
const tween = (dur, fn, e = 'both') => new Promise((done) => tweens.add({ t: 0, dur, fn, e: ease[e], done }));
const wait = (s) => tween(s, () => {});

// ---- which part comes next ----------------------------------------------------------------
const list = (o) => byType[o.type];
const count = (o) => list(o).filter((p) => p.state === 'in').length;
const isFull = () => ORDER.every((o) => count(o) === list(o).length);
const nextStep = () => (mode === 'strip' ? ORDER.findLast((o) => list(o).some((p) => p.state === 'in')) : ORDER.find((o) => list(o).some((p) => p.state !== 'in'))) ?? null;
const rep = (p) => (p.virtual ? (p.type === 'head_in' ? byType.cylinder_head[0] : byType.piston[p.i]) : p);
const goal = { flip: 0, explode: 0 };

const KEY = 'engine-lab-v1';
const save = () => { if (!demo) try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(ORDER.map((o) => [o.type, list(o).map((p) => +(p.state === 'in')).join('')])))); } catch { /* private window */ } };
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
/** Set every piece at once. */
function bulk(fitted) {
  tweens.clear(); drop(); held = null;
  for (const o of ORDER) for (const p of list(o)) { p.state = fitted(o, p) ? 'in' : 'away'; if (!p.virtual) { p.loose = p.spin = 0; p.shift.set(0, 0, 0); } }
  bench(1); dirty = 2;
}
const restore = (s) => bulk((o, p) => s[o.type]?.[p.i] === '1');

const ease1 = (a, b, k) => (Math.abs(b - a) < 0.0008 ? b : a + (b - a) * k);
function bench(k) {
  byType.piston_in.forEach((p, i) => { view.benchPiston[i] = ease1(view.benchPiston[i], p.state === 'in' ? 0 : 1, k); });
  view.benchHead = ease1(view.benchHead, byType.head_in[0].state === 'in' ? 0 : 1, k);
}

// ---- places in the world ------------------------------------------------------------------
const tp = new V(), tq = new THREE.Quaternion();
/** Pose of a slot, engine space; assemblies are measured where they will end up. */
function slotPose(p, pos = tp, q = tq) {
  const r = rep(p); r.pose(pos, q);
  if (p.virtual) pos.y -= r.bench;
  return r;
}
function slotCentre(p, out = new V()) { const r = slotPose(p); return root.localToWorld(out.copy(r.mid).applyQuaternion(tq).add(tp)); }
const scr = new V();
function toScreen(w) { scr.copy(w).project(W.camera); return { x: (scr.x + 1) / 2 * innerWidth, y: (1 - scr.y) / 2 * innerHeight, ok: scr.z < 1 }; }
const pxPerUnit = (w) => innerHeight / (2 * Math.tan((W.camera.fov * Math.PI) / 360) * W.camera.position.distanceTo(w));

function frameStep(o, time = 1.4) {
  if (!o) return W.flyTo(-34, 16, 13.5, new V(0, 4, 0), time);
  const st = STAGES[o.stage], fl = st.flip ? -1 : 1, box = new THREE.Box3(), r = rep(list(o)[0]);
  for (const p of list(o)) {
    const a = rep(p), h = a.home.clone().add(a.mid.clone().applyQuaternion(a.quat)), y = h.y + (p.virtual ? 1.2 : a.bench ? (['piston', 'rod'].includes(o.type) || o.stage === 1 ? 3.25 : 2.5) : 0);
    box.expandByPoint(new V(h.x, 3 + y * fl, h.z * fl));
  }
  const c = box.getCenter(new V()).lerp(new V(0, 3 + 0.6 * fl, 0), 0.12), spread = box.getSize(new V()).length() + r.size;
  const room = Math.max(1, 0.72 / ((innerHeight - 70 - $('#tray').offsetHeight) / innerHeight)); // step back when the panels leave less space
  const dist = clamp(spread * 2.0 + 2.6, 5.2, st.view[2] + 1.6) * room;
  W.flyTo(...st.view.slice(0, 2), dist, c, time);
}

// ---- holograms: open slots, removable parts, the part under the mouse -----------------------
const ghosts = new Map(), ghostRoot = new THREE.Group();
W.scene.add(root, ghostRoot);
const look = { slot: hologram(ICE, 0.5), near: hologram(GOOD, 0.6), off: hologram(HOT, 0.42), mark: hologram(ICE, 0.75, { front: true }), pick: hologram(HOT, 0.8, { front: true }) };
for (const k of ['slot', 'near', 'off']) look[k].depthTest = false;
look.mark.polygonOffset = look.pick.polygonOffset = true; look.mark.polygonOffsetFactor = look.pick.polygonOffsetFactor = -1;
let hover = null, chosen = null, near = null;
function syncGhosts() {
  const want = new Map();
  if (mode === 'build' && step) for (const p of list(step)) if (p.state === 'away') want.set(p, p === near ? 'near' : 'slot');
  if (mode === 'strip' && step) for (const p of list(step)) if (p.state === 'in') want.set(p, 'off');
  if (mode === 'inspect' && chosen?.node.visible) want.set(chosen, 'pick');
  if ((mode === 'inspect' || mode === 'strip') && hover && !want.has(hover)) want.set(hover, 'mark');
  for (const [p, g] of ghosts) if (!want.has(p)) { ghostRoot.remove(g); ghosts.delete(p); }
  ghostRoot.position.copy(root.position); ghostRoot.quaternion.copy(root.quaternion);
  for (const [p, k] of want) {
    let g = ghosts.get(p);
    if (!g) { g = E.build(rep(p).type, look[k]); g.children.forEach((m) => { m.renderOrder = 10; }); ghostRoot.add(g); ghosts.set(p, g); }
    if (g.userData.k !== k) { g.children.forEach((m) => { m.material = look[k]; }); g.userData.k = k; }
    if (mode === 'strip') rep(p).pose(g.position, g.quaternion); else slotPose(p, g.position, g.quaternion);
    g.scale.y = rep(p).squash;
  }
}

// ---- fitting ------------------------------------------------------------------------------
const reach = (p) => clamp(p.size * 0.6, 0.45, 1.5);
async function fit(p, from = null, quick = false) {
  p.state = p.virtual ? 'in' : 'seat';
  if (p.virtual) { sound.hydraulic(); changed(); await wait(1.0); sound.seat(p.type === 'head_in' ? 4 : 2); return; }
  const far = reach(p), rest = p.info.tq ? FINGER : 0, set = (l) => { p.loose = l; p.spin = p.info.tq ? -l * 22 : 0; };
  set(far);
  if (from) { p.shift.set(0, 0, 0); p.pose(tp, tq); const s = root.worldToLocal(from.clone()).sub(tp); await tween(0.2, (k) => p.shift.copy(s).multiplyScalar(1 - k), 'out'); p.shift.set(0, 0, 0); }
  await tween(quick ? 0.26 : 0.36, (k) => set(rest + (far - rest) * (1 - k)), p.info.tq ? 'line' : 'in');
  sound.seat(p.size);
  p.state = p.info.tq ? 'finger' : 'in';
  if (p.info.tq && quick) await tighten(p, 0.3);
  changed();
}
const lastClick = new Map();
function turn(p, k) { // k: 0 finger tight, 1 at torque
  p.loose = FINGER * (1 - k) ** 1.6; p.spin = -FINGER * 22 - k * 2.4;
  const n = Math.floor(k * 11); if (lastClick.get(p) !== n) { lastClick.set(p, n); sound.click(); }
}
async function tighten(p, dur) { p.state = 'seat'; await tween(dur, (k) => turn(p, k), 'line'); done(p); }
function done(p) { p.loose = 0; p.state = 'in'; lastClick.delete(p); sound.torque(); changed(); }

async function remove(p) {
  if (p.virtual) { p.state = 'away'; sound.hydraulic(); changed(); return; }
  p.state = 'seat'; changed();
  if (p.info.tq) await tween(0.3, (k) => { turn(p, 1 - k); }, 'line');
  sound.pick();
  const far = reach(p) * 1.2, a = p.loose;
  await tween(0.34, (k) => { p.loose = a + (far - a) * k; }, 'in');
  p.state = 'away'; p.loose = p.spin = 0; changed();
}

let working = false;
async function auto() {
  if (!step || working || mode === 'title') return;
  working = true; drop();
  const o = step, strip = mode === 'strip', first = !strip && count(o) === 0 && list(o).length > 1 && !list(o).some((p) => p.state === 'finger');
  let todo = strip ? list(o).filter((p) => p.state === 'in') : list(o).filter((p) => p.state === 'away' || p.state === 'finger');
  if (first) todo = todo.slice(0, 1);
  const gap = Math.min(0.12, 1.6 / todo.length), jobs = [];
  paint();
  for (const p of todo) { jobs.push(strip ? remove(p) : p.state === 'finger' ? tighten(p, 0.3) : fit(p, null, true)); await wait(p.virtual ? 0.35 : gap); }
  await Promise.all(jobs);
  working = false; changed(); paint();
}

function changed() {
  dirty = 2; if (mode === 'title') return;
  save();
  const n = nextStep();
  if (n !== step) {
    const old = step; step = n; near = null;
    if (n) {
      goal.flip = STAGES[n.stage].flip ? 1 : 0;
      if (old && old.stage !== n.stage && mode === 'build') { sound.stage(); banner(STAGES[n.stage].name, `Stage ${n.stage + 1} of ${STAGES.length}`); sound.hydraulic(); }
      if (autoCam) frameStep(n, old ? 1.4 : 1.8);
    } else {
      goal.flip = 0; frameStep(null, 2.4);
      if (mode === 'build') { sound.stage(); banner('Engine complete', 'Every part is in place'); toast('Your engine is ready to start.', 'Go to the controls', () => setMode('run'), 14); } else if (mode === 'strip') { banner('Bare block', 'Switch to Rebuild to put it back together'); }
    }
  }
  paint();
}

// ---- mouse --------------------------------------------------------------------------------
const mouse = { x: 0, y: 0, moved: false, on: false }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const aim = () => { ndc.set((mouse.x / innerWidth) * 2 - 1, 1 - (mouse.y / innerHeight) * 2); ray.setFromCamera(ndc, W.camera); return ray; };
function pick() {
  const nodes = E.pieces.filter((p) => p.node.visible && !(view.xray && SHELL.has(p.type))).map((p) => p.node);
  let o = aim().intersectObjects(nodes, true)[0]?.object;
  while (o && !o.userData.piece) o = o.parent;
  return o?.userData.piece ?? null;
}
/** Closest piece on screen, within reach of the mouse. */
function closest(items, grow = 0.3) {
  let best = null, bd = 1;
  for (const p of items) {
    const c = slotCentre(p), s = toScreen(c); if (!s.ok) continue;
    const r = clamp(rep(p).size * grow * pxPerUnit(c), 46, 170), d = Math.hypot(s.x - mouse.x, s.y - mouse.y) / r;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
const open = () => (step ? list(step).filter((p) => p.state === 'away') : []);
let carry = null, held = null; // carry: part in hand; held: bolt being tightened

function take(o) {
  if (carry || working) return;
  if (o !== step) {
    if (count(o) === list(o).length) return;
    sound.refuse(); toast(`Fit the ${lower(step.name)} first.`);
    const c = document.querySelector(`.card[data-type="${o.type}"]`); c?.classList.remove('no'); void c?.offsetWidth; c?.classList.add('no'); return;
  }
  if (!open().length) { toast('Hold the mouse button on each bolt to tighten it.'); return; }
  sound.pick();
  const t = rep(open()[0]).type, g = E.build(t, step.virtual ? look.near : null);
  g.children.forEach((m) => { m.castShadow = false; });
  carry = { o, g, sticky: false, x: mouse.x, y: mouse.y, t: time, set: false };
  W.scene.add(g); W.orbit.enabled = false; document.body.classList.add('grab');
}
function drop() {
  if (!carry) return;
  W.scene.remove(carry.g); carry = null; near = null; W.orbit.enabled = true; document.body.classList.remove('grab');
}
function moveCarry(dt) {
  const slots = open(); if (!slots.length) return drop();
  const was = near; near = closest(slots);
  if (near && near !== was) sound.lock();
  let ref = near, bd = Infinity;
  if (!ref) for (const p of slots) { const s = toScreen(slotCentre(p)), d = Math.hypot(s.x - mouse.x, s.y - mouse.y); if (d < bd) { bd = d; ref = p; } }
  const c = slotCentre(ref), r = slotPose(ref), q = root.quaternion.clone().multiply(tq), at = new V();
  const dir = r.dir.clone().applyQuaternion(root.quaternion);
  if (near) at.copy(c).addScaledVector(dir, reach(r)); // magnet: hovers at the mouth of its slot
  else { const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(W.camera.getWorldDirection(new V()), c); if (!aim().ray.intersectPlane(pl, at)) at.copy(c); }
  at.sub(r.mid.clone().applyQuaternion(q));
  const k = carry.set ? 1 - Math.exp(-dt * (near ? 14 : 30)) : 1;
  carry.g.position.lerp(at, k); carry.g.quaternion.slerp(q, carry.set ? 1 - Math.exp(-dt * 12) : 1); carry.set = true;
}
function release() {
  if (!carry) return;
  if (near) { const p = near, from = carry.g.position.clone(); drop(); fit(p, from); } else drop();
}

addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; mouse.on = e.target === W.canvas; });
W.canvas.addEventListener('pointerdown', (e) => {
  unlock(); mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; mouse.down = [e.clientX, e.clientY];
  if (e.button !== 0 || mode === 'title' || mode === 'run') return;
  const stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
  if (carry) { stop(); if (near) release(); else drop(); return; }
  if (working) return;
  if (mode === 'build' && step) {
    const b = closest(list(step).filter((p) => p.state === 'finger'), 0.5);
    if (b) { stop(); held = { p: b, k: b.k ?? 0 }; W.orbit.enabled = false; return; }
    if (step.virtual) { const h = pick(); if (h?.bench > 0) { stop(); take(step); } }
  }
}, true);
addEventListener('pointerup', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (held) { held.p.k = held.k; held = null; W.orbit.enabled = true; dirty = 2; }
  if (carry) {
    if (!carry.sticky && time - carry.t < 0.35 && Math.hypot(e.clientX - carry.x, e.clientY - carry.y) < 8) carry.sticky = true; // a click picks up; the next click fits
    else if (!carry.sticky) { near = closest(open()); release(); }
    return;
  }
  const still = mouse.down && Math.hypot(e.clientX - mouse.down[0], e.clientY - mouse.down[1]) < 5; mouse.down = null;
  if (still && mode === 'inspect' && e.target === W.canvas) { chosen = pick(); if (chosen) { sound.tap(); const c = chosen.centre(), o = W.camera.position.clone().sub(W.orbit.target), s = new THREE.Spherical().setFromVector3(o); W.flyTo((s.theta * 180) / Math.PI, 90 - (s.phi * 180) / Math.PI, clamp(chosen.size * 2.4 + 2, 3.5, 11), c, 0.9); } paint(); }
  if (still && mode === 'strip' && step && !working && e.button === 0 && e.target === W.canvas) { // the glowing parts can be clicked even where they are hollow or hidden
    const h = pick(), p = h?.type === step.type && h.state === 'in' ? h : closest(list(step).filter((q) => q.state === 'in'), 0.4);
    if (p) remove(p); else if (h && h.info.stage >= 0) { sound.refuse(); toast(`Take off the ${lower(step.name)} first.`); }
  }
});
addEventListener('blur', () => { drop(); held = null; W.orbit.enabled = true; });
W.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (mode === 'title' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'escape') drop(); else if (k === 'f' && (mode === 'build' || mode === 'strip')) { unlock(); auto(); } else if (k === 'x') $('#xray').click(); else if (k === 'c') $('#cam').click(); else if (k === 'm') $('#mute').click();
});

// ---- torque driver ------------------------------------------------------------------------
const tool = new THREE.Group(); {
  const cyl = (r, h, y, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), material(m)); o.position.y = y; tool.add(o); };
  cyl(0.13, 0.34, 0.17, 'chrome'); cyl(0.06, 0.5, 0.55, 'steel'); cyl(0.2, 0.5, 1.0, 'panel2'); cyl(0.205, 0.05, 0.86, 'glowhot'); cyl(0.17, 0.7, 1.55, 'filter'); cyl(0.19, 0.06, 1.92, 'steel');
  tool.visible = false; W.scene.add(tool);
}
const gauge = $('#gauge');
for (let i = 0; i <= 15; i++) { const a = ((-225 + i * 18) * Math.PI) / 180, l = document.createElementNS('http://www.w3.org/2000/svg', 'line'), r = i % 5 ? 66 : 63; l.setAttribute('x1', Math.cos(a) * r); l.setAttribute('y1', Math.sin(a) * r); l.setAttribute('x2', Math.cos(a) * 71); l.setAttribute('y2', Math.sin(a) * 71); gauge.querySelector('.ticks').append(l); }
let gaugeOk = 0, gaugeAt = null;
function torque(dt) {
  if (held) {
    held.k = Math.min(1, held.k + dt / 1.05); turn(held.p, held.k); gaugeAt = held.p;
    if (held.k >= 1) { const p = held.p; held = null; p.k = 0; W.orbit.enabled = true; gaugeOk = 0.7; done(p); }
  } else gaugeOk -= dt;
  const waiting = mode === 'build' && step && !carry && !working ? list(step).find((p) => p.state === 'finger') : null;
  const p = held?.p ?? (gaugeOk > 0 ? gaugeAt : waiting), on = p && (mode === 'build');
  gauge.hidden = !on; tool.visible = !!held;
  if (!on) return;
  const c = slotCentre(p), s = toScreen(c), k = gaugeOk > 0 ? 1 : held?.k ?? p.k ?? 0;
  gauge.style.transform = `translate(${s.x}px, ${s.y}px)`; gauge.classList.toggle('ok', gaugeOk > 0);
  gauge.querySelector('.fill').style.strokeDasharray = `${k * 75} 100`; gauge.querySelector('.num').textContent = Math.round(k * p.info.tq);
  if (held) {
    p.pose(tp, tq); const up = p.dir.clone().applyQuaternion(root.quaternion), sc = clamp(p.size * 0.9, 0.45, 1.1);
    tool.position.copy(c).addScaledVector(up, p.size * 0.42); tool.quaternion.setFromUnitVectors(new V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), p.spin)); tool.scale.setScalar(sc);
  }
}

// ---- interface ----------------------------------------------------------------------------
const lower = (s) => s[0].toLowerCase() + s.slice(1);
let toastT = 0, toastDo = null;
function toast(msg, label, fn, secs = 3.2) {
  const t = $('#toast'); t.textContent = ''; t.append(msg);
  if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); secs = Math.max(secs, 7); }
  t.classList.add('on'); toastT = secs;
}
function banner(a, b) { const n = $('#banner'); n.children[0].textContent = a; n.children[1].textContent = b; n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); }

// Part pictures are rendered from the real models, a couple per frame.
const shots = new Map(), queue = [], studio = new THREE.Scene(), lens = new THREE.PerspectiveCamera(26, 1.5, 0.05, 60);
studio.background = new THREE.Color(0); studio.environment = W.scene.environment;
{ const l = new THREE.DirectionalLight(0xffffff, 2.4); l.position.set(-2, 3, 3); studio.add(l); }
const pending = new Set();
function shotFor(type, img) { const u = shots.get(type); img.dataset.shot = type; if (u) img.src = u; else { img.removeAttribute('src'); if (!pending.has(type)) { pending.add(type); queue.push(type); } } }
function shoot() {
  const type = queue.shift(); if (!type) return;
  const t = type === 'head_in' ? 'cylinder_head' : type === 'piston_in' ? 'piston' : type, r = byType[t][0], g = E.build(t), w = new THREE.Group();
  g.position.copy(r.mid).negate(); w.add(g);
  if (['valve_cover', 'crankshaft', 'cylinder_head'].includes(t)) w.rotation.x = 0.25;
  if (r.quat && r.axis && Math.abs(r.axis.y) > 0.5) w.rotation.z = -0.5;
  studio.add(w); lens.position.set(-0.75, 0.5, 1).normalize().multiplyScalar(r.size * 2.25); lens.lookAt(0, 0, 0);
  const R = W.renderer, pr = R.getPixelRatio(); R.setPixelRatio(1); R.setSize(360, 240, false); R.render(studio, lens);
  const c = document.createElement('canvas'); c.width = 360; c.height = 240; const cx = c.getContext('2d'); cx.drawImage(R.domElement, 0, 0);
  const im = cx.getImageData(0, 0, 360, 240), d = im.data; // black background becomes transparent
  for (let i = 0; i < d.length; i += 4) { const a = Math.min(1, Math.max(d[i], d[i + 1], d[i + 2]) / 70); if (a > 0 && a < 1) { d[i] /= a; d[i + 1] /= a; d[i + 2] /= a; } d[i + 3] = a * 255; }
  cx.putImageData(im, 0, 0);
  studio.remove(w); R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false);
  const u = c.toDataURL('image/png'); shots.set(type, u);
  document.querySelectorAll(`img[data-shot="${type}"]`).forEach((i) => { i.src = u; });
}

STAGES.forEach((s, i) => { const li = document.createElement('li'); li.innerHTML = `<button><span>${s.name}</span><small></small><i></i></button>`; li.firstChild.onclick = () => jump(i); $('#stages ol').append(li); });
function jump(i) {
  unlock(); sound.tap(); if (mode === 'inspect' || working) return;
  const cur = step?.stage ?? STAGES.length;
  if (i === cur) return frameStep(step);
  const go = () => { bulk((o) => o.stage < i); step = null; if (mode === 'strip') setMode('build'); else changed(); };
  toast(i > cur ? `Fit everything before ${lower(STAGES[i].name)}?` : `Take the engine back to ${lower(STAGES[i].name)}?`, i > cur ? 'Fit it for me' : 'Go back', go);
}
let trayStage = null;
function paint() {
  const all = ORDER.reduce((s, o) => s + list(o).length, 0), have = ORDER.reduce((s, o) => s + count(o), 0);
  $('#total b').textContent = `${have === all ? 100 : Math.min(99, Math.floor((have / all) * 100))}%`; $('#total span').textContent = `${have} of ${all}`;
  STAGES.forEach((s, i) => {
    const os = ORDER.filter((o) => o.stage === i), n = os.reduce((a, o) => a + list(o).length, 0), h = os.reduce((a, o) => a + count(o), 0), li = $('#stages ol').children[i];
    li.className = i === step?.stage && mode !== 'inspect' ? 'on' : h === n ? 'done' : ''; li.querySelector('small').textContent = `${h}/${n}`; li.querySelector('i').style.setProperty('--p', h / n);
  });
  const tray = $('#tray'), si = step?.stage ?? null;
  if (si !== trayStage) {
    trayStage = si; tray.textContent = '';
    if (si !== null) for (const o of ORDER.filter((q) => q.stage === si)) {
      const b = document.createElement('button'); b.className = 'card'; b.dataset.type = o.type; b.innerHTML = '<img alt="" draggable="false"><span></span><small></small>'; b.children[1].textContent = o.name; shotFor(o.type, b.children[0]);
      b.onpointerdown = (e) => { if (e.button) return; unlock(); mouse.x = e.clientX; mouse.y = e.clientY; if (mode === 'strip') { if (o === step) auto(); } else if (!carry) { e.preventDefault(); take(o); } else drop(); };
      b.onkeydown = (e) => { if (e.key === 'Enter' && o === step) { e.preventDefault(); auto(); } };
      b.onpointerenter = () => { if (!carry) { peek = o; info(); } }; b.onpointerleave = () => { peek = null; info(); };
      tray.append(b);
    }
  }
  for (const b of tray.children) {
    const o = INFO[b.dataset.type], n = list(o).length, h = count(o), full = h === n;
    b.className = `card${o === step ? ' on' : full ? ' done' : ''}${b.classList.contains('no') ? ' no' : ''}`; b.children[2].textContent = full && mode !== 'strip' ? 'Fitted' : n > 1 ? `${h} of ${n}` : mode === 'strip' && full ? 'Fitted' : 'To fit';
    if (o === step && b.dataset.seen !== '1') { b.dataset.seen = '1'; b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } else if (o !== step) b.dataset.seen = '';
  }
  info();
}
let peek = null;
function info() {
  const box = $('#info'), piece = mode === 'inspect' ? chosen ?? hover : null, o = peek ?? (mode === 'inspect' ? piece?.info : step);
  box.hidden = !o && mode !== 'inspect'; if (box.hidden) return;
  const h2 = box.querySelector('h2'), blank = !o;
  $('#shot').hidden = $('#tabs').hidden = blank; $('#spec').textContent = ''; if (blank) { $('#engBody').hidden = true; $('#partBody').hidden = false; plain(false); box.classList.remove('wide'); }
  if (blank) { $('#state').textContent = ''; h2.textContent = 'Pick a part'; $('#does').textContent = 'Click any part to see what it does.'; $('#fit').textContent = 'Slide Explode to pull the engine apart.'; return; }
  const n = list(o).length, h = count(o), finger = list(o).filter((p) => p.state === 'finger').length;
  shotFor(o.type === 'block' || o.type === 'bore_liner' ? o.type : o.type, $('#shot'));
  $('#state').textContent = mode === 'inspect' ? (n > 1 ? `${n} in this engine` : '') : mode === 'strip' ? (n > 1 ? `${h} left to remove` : 'Next to remove') : h === n ? 'Fitted' : n > 1 ? `${h} of ${n} fitted` : o === step ? 'Next to fit' : 'Later in this stage';
  h2.textContent = o.name; $('#does').textContent = o.does; $('#fit').textContent = mode === 'strip' ? (o.tq ? 'Click each one to undo it.' : 'Click it to take it off.') : o.fit;
  if (o.tq && mode !== 'strip') { const b = document.createElement('b'); b.textContent = `${o.tq} N·m`; const s = document.createElement('span'); s.textContent = 'Typical value. Check the manual for a real engine.'; $('#spec').append(b, s); }
  engineering(o);
  const a = $('#auto'); a.disabled = working || !step; a.textContent = working ? 'Working' : mode === 'strip' ? (n > 1 ? 'Remove them all (F)' : 'Remove it (F)') : count(step ?? o) === 0 && list(step ?? o).length > 1 && !finger ? 'Show me one (F)' : list(step ?? o).length > 1 ? 'Fit the rest (F)' : finger ? 'Tighten it (F)' : 'Fit it for me (F)';
}

let tab = 'part', shownEng = null, shownEasy = null;
function plain(v) { $('#easyBody').hidden = !v; $('#does').hidden = v; }
function engineering(o) {
  const list = cards(o.type), on = tab === 'eng' && list.length > 0;
  $('#tabs').hidden = false; $('#partBody').hidden = on; $('#engBody').hidden = !on; plain(tab === 'easy'); $('#info').classList.toggle('wide', on || tab === 'easy');
  document.querySelectorAll('#tabs button').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.tab === (on ? 'eng' : tab === 'easy' ? 'easy' : 'part')); if (b.dataset.tab === 'eng') b.hidden = !list.length; });
  if (tab === 'easy' && shownEasy !== o.type) { shownEasy = o.type; $('#info').scrollTop = 0; $('#easyBody').innerHTML = easyHtml(o.type); }
  if (!on || shownEng === o.type) return;
  shownEng = o.type; $('#info').scrollTop = 0;
  $('#engBody').innerHTML = list.map(([h, eq, sub, why]) => `<div class="eq"><h4>${h}</h4>${eq ? math(eq) : ''}<div class="now">${math(sub)}</div><p>${why}</p></div>`).join('');
}
document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; sound.tap(); info(); }; });

function setMode(m) {
  if (m === mode) return;
  if (working) return toast('One moment, still working on that part.');
  if (m === 'run' && !isFull()) { sound.refuse(); return toast('Finish the rebuild before you start it.', 'Use the finished engine', () => { demo = true; bulk(() => true); step = null; setMode('run'); }); }
  if (mode === 'run') stopEngine(true);
  if (demo && m === 'build' && mode !== 'strip') { const s = load(); if (s) { demo = false; restore(s); } }
  drop(); chosen = hover = peek = null; mode = m; document.body.className = m; trayStage = null;
  document.querySelectorAll('#modes button').forEach((b) => { b.classList.toggle('on', b.dataset.mode === m); });
  goal.explode = 0; $('#explode').value = 0; $('#toast').classList.remove('on');
  step = null;
  if (m === 'build' || m === 'strip') { setX(false); goal.flip = 0; const n = nextStep(); if (n) { changed(); } else { frameStep(null); if (m === 'build') toast('This engine is complete.', 'Rebuild it from the start', begin, 9); paint(); } }
  W.shiftView(0); if (m === 'run') analyse(A.state.on);
  if (m === 'inspect' || m === 'run') { goal.flip = 0; W.flyTo(m === 'run' ? -28 : -34, m === 'run' ? 12 : 16, m === 'run' ? 14.5 : 14, new V(0, m === 'run' ? 4 : 3.8, 0), 1.6); setX(m === 'run'); paint(); }
}
function setX(on) { E.setXray(on); $('#xray').setAttribute('aria-pressed', on); dirty = 2; }
document.querySelectorAll('#modes button').forEach((b) => { b.onclick = () => { unlock(); sound.tap(); setMode(b.dataset.mode); b.blur(); }; });
$('#xray').onclick = () => { sound.tap(); setX(!view.xray); };
$('#cam').onclick = (e) => { autoCam = !autoCam; $('#cam').setAttribute('aria-pressed', autoCam); sound.tap(); if (autoCam) frameStep(step); };
let silent = false; $('#mute').onclick = () => { silent = !silent; mute(silent); $('#mute').setAttribute('aria-pressed', !silent); };
$('#explode').oninput = (e) => { const was = goal.explode; goal.explode = +e.target.value; if (was < 0.2 && goal.explode >= 0.2) W.flyTo(-34, 14, 25, new V(0, 6, 0), 1.2); else if (was > 0.1 && goal.explode <= 0.1) W.flyTo(-34, 16, 14, new V(0, 3.8, 0), 1.2); };
$('#auto').onclick = () => { unlock(); auto(); $('#auto').blur(); };

// ---- running engine -----------------------------------------------------------------------
const eng = { on: false, starter: 0, rpm: 0, speed: 0.05, flash: [0, 0, 0, 0], last: [0, 0, 0, 0], sweep: 0 };
const fires = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 12), new THREE.MeshBasicMaterial({ color: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.scale.y = 0.4; m.visible = false; m.renderOrder = 4; root.add(m); return m; });
const cylEls = [1, 2, 3, 4].map((n) => { const d = document.createElement('div'); d.className = 'cyl'; d.innerHTML = `<div><u></u><i></i></div><b></b>Cylinder ${n}`; $('#cyls').append(d); return { p: d.querySelector('i'), g: d.querySelector('u'), t: d.querySelector('b') }; });
const DA = (r) => -210 + (r / 7500) * 240;
{ let s = ''; for (let i = 0; i <= 15; i++) { const a = (DA(i * 500) * Math.PI) / 180, r = i % 2 ? 90 : 84, c = Math.cos(a), n = Math.sin(a); s += `<line class="${i >= 13 ? 'red' : ''}" x1="${c * r}" y1="${n * r}" x2="${c * 97}" y2="${n * 97}"/>`; if (!(i % 2)) s += `<text class="n" x="${c * 72}" y="${n * 72 + 4}">${i / 2}</text>`; } $('#dial g').innerHTML = s; }
async function ignite() {
  unlock(); if (eng.on || eng.starter) return stopEngine();
  await startMotor(); eng.starter = 1.3; $('#ignite').textContent = 'Stop engine';
}
function stopEngine(now = false) { eng.on = false; eng.starter = 0; $('#ignite').textContent = 'Start engine'; if (now) { eng.rpm = 0; view.crank = 0; setMotor(0, 0, 0); byType.timing_chain[0].dirty = true; fires.forEach((f) => { f.visible = false; }); material('exhaust').emissive.setScalar(0); heat = 0; dirty = 2; } }
$('#ignite').onclick = () => { ignite(); $('#ignite').blur(); };
document.querySelectorAll('#speed button').forEach((b) => { b.onclick = () => { eng.speed = +b.dataset.s; document.querySelectorAll('#speed button').forEach((c) => c.setAttribute('aria-pressed', c === b)); }; });
function analyse(on) {
  A.state.on = on; document.body.classList.toggle('analysis', on); $('#analyse').setAttribute('aria-pressed', on); W.shiftView(on ? Math.round((Math.min(460, innerWidth * 0.36) - 230) / 2) : 0);
  if (on) A.recalc();
}
$('#analyse').onclick = () => { sound.tap(); analyse(!A.state.on); };
function demand() {
  A.design.rpm = +$('#revs').value; A.design.load = +$('#throttle').value; A.recalc();
  const r = A.result(); $('#revsOut').textContent = A.design.rpm; $('#gasOut').textContent = `${Math.round(A.design.load * 100)} %`;
}
$('#revs').oninput = $('#throttle').oninput = demand; demand();
A.initAnalysis((deg) => { if (eng.on || eng.rpm > 0) return; view.crank = deg * Math.PI / 180 + 1e-6; byType.timing_chain[0].dirty = true; dirty = 2; });
let heat = 0;
const TINT = ['#ff7a2b', '#8a7f78', '#6fc6ea', '#d8e6ec'];
function runEngine(dt) {
  if (mode !== 'run') { A.hideArrows(); return; }
  const gas = +$('#throttle').value;
  if (eng.starter > 0) { eng.starter -= dt; eng.rpm += (230 - eng.rpm) * Math.min(1, dt * 7); if (eng.starter <= 0) { eng.on = true; eng.rpm = 420; eng.kick = 0.45; } }
  else if (eng.on) { eng.kick = Math.max(0, (eng.kick ?? 0) - dt); const aimR = A.design.rpm + Math.sin(time * 5) * 6; // a dynamometer holds the engine at the chosen speed
 eng.rpm += (aimR - eng.rpm) * (1 - Math.exp(-dt * (aimR > eng.rpm ? 2.6 : 1.7))); }
  else eng.rpm = Math.max(0, eng.rpm - dt * (500 + eng.rpm * 0.9));
  const load = eng.on ? gas : 0;
  setMotor(eng.rpm, load, eng.starter > 0 ? 1 : 0);
  if (eng.rpm > 0) view.crank += ((eng.rpm / 60) * Math.PI * 2 * eng.speed) * dt;
  heat += ((eng.on ? clamp((eng.rpm - 2200) / 4600, 0, 1) : 0) - heat) * dt * 0.7;
  material('exhaust').emissive.setRGB(0.9 * heat, 0.17 * heat, 0.02 * heat);
  { const r = A.result(); $('#tq').textContent = Math.round(r.torque); $('#kw').textContent = Math.round(r.power / 1e3); }
  A.updateAnalysis((view.crank * 180) / Math.PI, time); A.updateArrows(view.crank);
  $('#rpm').textContent = Math.round(eng.rpm / 10) * 10;
  const a = (DA(eng.rpm) * Math.PI) / 180, b = (DA(0) * Math.PI) / 180; $('#dialFill').setAttribute('d', `M${Math.cos(b) * 104} ${Math.sin(b) * 104} A104 104 0 ${a - b > Math.PI ? 1 : 0} 1 ${Math.cos(a) * 104} ${Math.sin(a) * 104}`);
  for (let i = 0; i < 4; i++) {
    const s = stroke(i, view.crank), y = slider(i, view.crank).wristY, up = (G.R + G.L - y) / (2 * G.R), burn = eng.on && s.n === 0 ? Math.exp(-s.at * 3.2) : 0, f = fires[i];
    cylEls[i].p.style.transform = `translateY(${4 + up * 50}px)`; cylEls[i].t.textContent = STROKES[s.n]; cylEls[i].g.style.background = TINT[s.n]; cylEls[i].g.style.opacity = s.n === 0 ? 0.15 + burn * 0.85 : 0.22;
    f.visible = burn > 0.02; if (f.visible) { const top = y + 0.24, h = Math.max(0.05, 2.24 - top); f.position.set(byType.piston[i].home.x, top + h / 2, 0); f.scale.y = clamp(h / 0.8, 0.12, 1.1); f.material.color.setRGB(3.4 * burn, 1.15 * burn, 0.28 * burn); }
  }
}

// ---- callout line and hover label -----------------------------------------------------------
function labels() {
  const c = $('#callout'), L = $('#leader'), D = $('#leaderDot'), p = mode === 'build' && step ? near ?? open()[0] : mode === 'inspect' ? chosen : null;
  const w = p && (mode === 'inspect' ? p.centre() : slotCentre(p)), s = w && toScreen(w), on = !!s?.ok && !held && !working;
  c.hidden = !on; L.style.display = D.style.display = on ? '' : 'none';
  if (on) {
    const side = s.x > innerWidth * 0.55 ? 1 : -1, ex = clamp(s.x + side * 130, 270, innerWidth - 330), ey = clamp(s.y - 120, 90, innerHeight - 260), txt = mode === 'inspect' ? p.info.name : step.virtual ? step.name : near ? 'Release to fit' : `${step.name} goes here`;
    if (c.dataset.t !== txt) { c.dataset.t = txt; c.textContent = txt; }
    L.setAttribute('points', `${s.x},${s.y} ${ex - side * 26},${ey + 30} ${ex + side * 90},${ey + 30}`); D.setAttribute('cx', s.x); D.setAttribute('cy', s.y);
    c.style.transform = side > 0 ? `translate(${ex - 20}px, ${ey}px)` : `translate(calc(${ex + 20}px - 100%), ${ey}px)`;
  }
  const t = $('#tip'); t.hidden = !hover || !!carry || !!held || !mouse.on;
  if (!t.hidden) { t.textContent = hover.info.name; t.style.transform = `translate(${Math.min(mouse.x + 18, innerWidth - 200)}px, ${mouse.y + 16}px)`; }
}

// ---- start --------------------------------------------------------------------------------
async function begin() {
  demo = false; mode = 'title'; document.body.className = 'title leaving'; $('#intro').style.display = 'none'; W.orbit.autoRotate = false;
  bulk(() => true); setX(false); goal.flip = 0; W.flyTo(-34, 16, 17, new V(0, 4.6, 0), 1.6); sound.sweep(); goal.explode = 1;
  await wait(1.7);
  const ps = E.pieces.filter((p) => p.info.stage >= 0).sort((a, b) => b.info.stage - a.info.stage);
  let last = 0; await tween(1.5, (k) => { const n = Math.floor(k * ps.length); for (; last < n; last++) { ps[last].state = 'away'; if (last % 14 === 0) sound.click(); } dirty = 2; }, 'line');
  enter(() => false);
}
function enter(fitted) { $('#intro').style.display = ''; W.orbit.autoRotate = false; goal.explode = 0; bulk(fitted); mode = 'title'; setMode('build'); }

let hold = false, shadowTick = 0, prev = 0;
function tick(dt, draw = true) {
  time += dt;
  for (const t of [...tweens]) { t.t += dt; const k = Math.min(1, t.t / t.dur); t.fn(t.e(k)); dirty = 2; if (k >= 1) { tweens.delete(t); t.done(); } }
  const k = calm ? 1 : 1 - Math.exp(-dt * 3.4), f0 = view.flip, e0 = view.explode, b0 = view.benchHead + view.benchPiston.reduce((a, b) => a + b);
  view.flip = ease1(view.flip, goal.flip, k); view.explode = ease1(view.explode, goal.explode, k); bench(k);
  view.raise = Math.sin(view.flip * Math.PI) * 0.8;
  if (f0 !== view.flip || e0 !== view.explode || b0 !== view.benchHead + view.benchPiston.reduce((a, b) => a + b)) dirty = 2;
  runEngine(dt);
  E.apply(); root.updateMatrixWorld(true);
  if (carry) moveCarry(dt);
  torque(dt);
  if (mouse.moved && !mouse.down && !carry && !held && mode !== 'title' && mode !== 'run') {
    mouse.moved = false; const was = hover; hover = mouse.on ? pick() : null;
    if (hover !== was) { document.body.classList.toggle('hand', !!hover && (mode === 'inspect' || (mode === 'strip' && hover.type === step?.type))); if (mode === 'inspect' && !chosen) info(); }
  }
  if (carry || held || (hover && !hover.node.visible)) hover = null;
  syncGhosts(); labels();
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on');
  const o = held?.p ?? near ?? (mode === 'build' ? open()[0] : mode === 'inspect' ? chosen : null);
  if (o) W.armAim(mode === 'inspect' ? o.centre() : slotCentre(o), !!held); else W.armAim(new V(0, 4, 0));
  if ((dirty > 0 || (mode === 'run' && eng.rpm > 0)) && ++shadowTick % 3 === 0) { W.redrawShadows(); dirty--; }
  if (queue.length && mode !== 'title') shoot();
  W.frame(dt, time, draw);
}
function loop(t) { requestAnimationFrame(loop); if (hold) return; const dt = Math.min(0.05, (t - prev) / 1000 || 0.016); prev = t; tick(dt); }

W.resize();
$('#lede').textContent = 'Loading the workshop.';
try {
  let n = 0; const more = (x) => { $('#load i').style.width = `${(++n / 3) * 100}%`; return x; };
  await Promise.all([W.loadRoom().then(more), E.loadEngine().then(more), document.fonts.load('600 20px "Chakra Petch"')]);
  bulk(() => true); E.apply(); A.makeArrows(root, byType.piston.map((p) => p.home.x));
  W.camera.position.set(-11, 7.5, 14); W.orbit.target.set(-3.2, 3.6, 0); W.orbit.autoRotate = !calm; W.orbit.autoRotateSpeed = 0.5;
  await W.renderer.compileAsync(W.scene, W.camera); more();
  const s = load(), total = ORDER.reduce((a, o) => a + (o.virtual ? 0 : list(o).length), 0), some = s && ORDER.some((o) => s[o.type]?.includes('1'));
  $('#lede').textContent = `Put a four-cylinder engine together by hand, from the bare block to the first start. ${total} parts, one mouse.`;
  $('#load').hidden = true; $('#start').hidden = false;
  $('#go').textContent = some ? 'Continue your rebuild' : 'Start the rebuild'; $('#fresh').hidden = !some;
  $('#go').onclick = () => { unlock(); if (some) { demo = false; enter((o, p) => s[o.type]?.[p.i] === '1'); } else begin(); };
  $('#fresh').onclick = () => { unlock(); begin(); };
  $('#explore').onclick = () => { unlock(); demo = true; W.orbit.autoRotate = false; setMode('inspect'); };
  if (A.openTopic(new URLSearchParams(location.hash.slice(1)).get('lesson'))) { A.state.on = true; demo = true; W.orbit.autoRotate = false; setMode('run'); } // a link to one topic
  requestAnimationFrame(loop);
} catch (e) { console.error(e); $('#lede').textContent = 'The workshop could not load. Check that this browser has WebGL turned on, then reload the page.'; }

if (import.meta.env.DEV) window.lab = { A, tick, set hold(v) { hold = v; }, E, W, view, goal, ORDER, STAGES, byType, setMode, auto, bulk, begin, enter, eng, slotCentre, toScreen, isFull, get step() { return step; }, get mode() { return mode; }, get working() { return working; }, get carry() { return carry; }, get near() { return near; }, get tweens() { return tweens.size; }, calls: () => W.renderer.info.render };
