// The gas as little molecules on their way round the loop. Which molecule a dot is follows the calculated gas mix at that place,
// so nitrogen and hydrogen turn into ammonia in the catalyst beds just as fast as the solver says.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = THREE.Vector3, { PI, cos, sin, random, min, max, floor, sqrt } = Math;
export const ATOM = { N: '#4d8dff', H: '#f2f5f7', X: '#c9a24a' };
const ball = (r, x, y, z, c) => { const g = new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const SHAPE = {
  N2: () => [ball(0.6, -0.42, 0, 0, ATOM.N), ball(0.6, 0.42, 0, 0, ATOM.N)], H2: () => [ball(0.4, -0.28, 0, 0, ATOM.H), ball(0.4, 0.28, 0, 0, ATOM.H)],
  NH3: () => [ball(0.66, 0, 0.1, 0, ATOM.N), ...[0, 1, 2].map((i) => ball(0.38, cos((i / 3) * 2 * PI) * 0.62, -0.28, sin((i / 3) * 2 * PI) * 0.62, ATOM.H))], inert: () => [ball(0.55, 0, 0, 0, ATOM.X)],
};
const KIND = ['N2', 'H2', 'NH3', 'inert'], NN = 1700;
/** The stages of the trip: path, name, temperature and ammonia at both ends, speed. */
function route(r, eng) {
  const f = eng.flow, h = r.heat, y0 = r.y, y1 = r.yOut, yv = r.yV, K = 273.15, Tin = r.d.Tin + K, Ts = r.d.Tsep + K, u = eng.u, s = {};
  const add = (k, name, p, T0, T1, from, mix, v = 1.3) => { const len = [0]; for (let i = 1; i < p.pts.length; i++) len.push(len[i - 1] + p.pts[i].distanceTo(p.pts[i - 1])); s[k] = { k, name, ...p, T0, T1, mix, v: v * u, len, L: len.at(-1) }; };
  add('makeup', 'Fresh gas', f.makeup, 313, 313, r.yM, r.yM); add('feed', 'Loop feed', f.feed, h.Tm, h.Tm, y0, y0); add('warm', 'Feed exchanger, shell side', f.warm, h.Tm, h.Tq, y0, y0, 0.6); add('hot', 'Converter feed', f.hot, h.Tq, h.Tq, y0, y0);
  add('down', 'Cool gas down the shell wall', f.down, h.Tq, h.Tq, y0, y0, 0.9); add('under', 'Internal exchanger, in the tubes', f.under, h.Tq, Tin, y0, y0, 0.5); add('rise', 'Centre tube', f.rise, Tin, Tin, y0, y0, 1);
  r.beds.forEach((b, i) => { add(`bed${i}`, `Catalyst bed ${i + 1}`, f.beds[i], b.T0, b.T, b.rows[0].y, b.rows.at(-1).y, 0.28); s[`bed${i}`].rows = b.rows; }); f.quench.forEach((q, i) => add(`quench${i}`, `Quench gas before bed ${i + 2}`, q, h.Tq, h.Tq, y0, y0, 0.8));
  add('leave', 'Internal exchanger, round the tubes', f.leave, r.Tc, h.Tout, y1, y1, 0.5); add('out', 'Converter outlet', f.out, h.Tout, h.Tout, y1, y1); add('boiler', 'Boiler tubes', f.boiler, h.Tout, h.Tb, y1, y1, 0.7); add('warmOut', 'Boiler outlet', f.warmOut, h.Tb, h.Tb, y1, y1);
  add('fxTube', 'Feed exchanger, in the tubes', f.fxTube, h.Tb, h.Tfx, y1, y1, 0.9); add('cool', 'To the water cooler', f.cool, h.Tfx, h.Tfx, y1, y1); add('coTube', 'Water cooler', f.coTube, h.Tfx, 308, y1, y1, 0.8); add('chill', 'To the chiller', f.chill, 308, 308, y1, y1); add('chTube', 'Chiller', f.chTube, 308, Ts, y1, y1, 0.8); add('mix', 'Cold gas and drops', f.mix, Ts, Ts, y1, y1);
  add('sepUp', 'Separator, gas rising', f.sepUp, Ts, Ts, yv, yv, 0.4); add('sepDown', 'Separator, liquid falling', f.sepDown, Ts, Ts, [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], 0.7); add('gas', 'Recycle gas', f.gas, Ts, Ts, yv, yv); add('purge', 'Purge gas', f.purge, Ts, Ts, yv, yv, 0.8);
  add('liquid', 'Liquid ammonia', f.liquid, Ts, Ts, [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], 0.6); add('product', 'Product', f.product, Ts, Ts, [0, 0, 1, 0, 0], [0, 0, 1, 0, 0], 0.6);
  const near = (p, q) => { let b = 0; p.pts.forEach((v, i) => { if (v.distanceTo(q) < p.pts[b].distanceTo(q)) b = i; }); return p.len[b]; };
  s.feed.join = near(s.feed, f.makeup.pts.at(-1)); s.hot.off = f.quench.map((q) => near(s.hot, q.pts[0])); return s;
}
export class Flow {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false; this.mode = 'mol'; this.dots = Array.from({ length: NN }, () => ({ s: 'makeup', x: 0, u: random(), a: random() * 2 * PI, q: sqrt(random()), spin: random() * 6, go: random(), pos: new V(), T: 300, y: 0 }));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0 }), flat = new THREE.MeshBasicMaterial({ toneMapped: false }); this.mats = { mol: m, flat };
    this.mesh = Object.fromEntries(KIND.map((k) => { const o = new THREE.InstancedMesh(mergeGeometries(SHAPE[k]().map((g) => g.index ? g.toNonIndexed() : g)), m, NN); o.frustumCulled = false; o.setColorAt(0, new THREE.Color('#fff')); this.group.add(o); return [k, o]; }));
  }
  set(r, eng) { this.r = r; this.eng = eng; this.s = route(r, eng); this.lost = 1 - r.out / r.F; if (!this.ready) { this.ready = true; for (let i = 0; i < 1400; i++) this.step(0.12); } for (const d of this.dots) d.x = min(d.x, this.s[d.s].L * 0.999); this.draw(); }
  colour(mode, ramp) { this.mode = mode; this.ramp = ramp; for (const o of Object.values(this.mesh)) o.material = mode === 'mol' ? this.mats.mol : this.mats.flat; this.draw(); }
  /** Moves a dot into the next stretch of its trip. */
  next(d) {
    const r = this.r, to = (s, x = 0) => { d.s = s; d.x = x; }, roll = random();
    switch (d.s) {
      case 'makeup': return to('feed', this.s.feed.join); case 'feed': return to('warm'); case 'warm': d.go = roll; return to('hot'); case 'hot': return to('down'); case 'down': return to('under'); case 'under': return to('rise'); case 'rise': return to('bed0');
      case 'bed0': case 'bed1': case 'bed2': { const i = +d.s[3], share = this.lost * ((r.beds[i].y1 - r.beds[i].y0 * 0.98) / r.yOut[2]) * 1.2; if (roll < share) { d.u = random(); return to('makeup'); } return i < 2 ? to(`bed${i + 1}`) : to('leave'); } // four molecules become two: some dots end here
      case 'quench0': return to('bed1'); case 'quench1': return to('bed2'); case 'leave': return to('out'); case 'out': return to('boiler'); case 'boiler': return to('warmOut'); case 'warmOut': return to('fxTube'); case 'fxTube': return to('cool'); case 'cool': return to('coTube'); case 'coTube': return to('chill'); case 'chill': return to('chTube'); case 'chTube': return to('mix');
      case 'mix': { const part = r.liq / r.out; if (d.u < part) return to('sepDown'); d.u = (d.u - part) / (1 - part); return to('sepUp'); }
      case 'sepDown': return to('liquid'); case 'liquid': return to('product'); case 'sepUp': return to(roll < r.d.purge / 100 ? 'purge' : 'gas'); case 'gas': return to('feed'); default: d.u = random(); return to('makeup');
    }
  }
  step(dt) {
    const { q } = this.r, s = this.s, cut = [q[1], q[1] + q[2]];
    for (const d of this.dots) { const p = s[d.s]; const x0 = d.x; d.x += p.v * dt * (0.85 + d.q * 0.3); if (d.s === 'hot') { const i = d.go < cut[0] ? 0 : d.go < cut[1] ? 1 : -1; if (i >= 0 && x0 <= p.off[i] && d.x > p.off[i]) { d.s = `quench${i}`; d.x = 0; continue; } } if (d.x >= p.L) this.next(d); d.spin += dt * 1.6; }
  }
  draw() {
    const n = { N2: 0, H2: 0, NH3: 0, inert: 0 }, M = (this.M ??= new THREE.Matrix4()), Q = (this.Q ??= new THREE.Quaternion()), S = (this.S ??= new V()), c = (this.c ??= new THREE.Color()), T = (this.t ??= new V()), A = (this.A ??= new V()), B = (this.B ??= new V()), E = (this.E ??= new THREE.Euler()), size = this.eng.u * 0.052, r = this.r, lo = r.d.Tsep + 273, hi = max(...r.beds.map((b) => b.T));
    for (const d of this.dots) {
      const p = this.s[d.s]; let i = 1; while (i < p.len.length - 1 && p.len[i] < d.x) i++; const f = min(1, (d.x - p.len[i - 1]) / (p.len[i] - p.len[i - 1] || 1)), k = d.x / p.L; T.copy(p.pts[i]).sub(p.pts[i - 1]).normalize(); d.pos.copy(p.pts[i - 1]).lerp(p.pts[i], f);
      A.set(0.31, 0.2, 0.9).cross(T).normalize(); B.crossVectors(T, A); let y; if (p.ring) { const a = PI + (d.a / 2); d.pos.x += cos(a) * p.ring; d.pos.z += sin(a) * p.ring; } else { const w = max(0, p.a - size * 0.5) * d.q * 0.92; d.pos.addScaledVector(A, cos(d.a) * w).addScaledVector(B, sin(d.a) * w); }
      if (p.rows) { const j = k * (p.rows.length - 1), g = floor(j), a = p.rows[g], b = p.rows[min(g + 1, p.rows.length - 1)]; d.T = a.T + (b.T - a.T) * (j - g); y = a.y.map((v, m) => v + (b.y[m] - v) * (j - g)); } else { d.T = p.T0 + (p.T1 - p.T0) * k; y = p.mix; }
      d.y = y[2]; const kind = d.u < y[2] ? 'NH3' : d.u < y[2] + y[0] ? 'N2' : d.u < y[2] + y[0] + y[1] ? 'H2' : 'inert', o = this.mesh[kind]; d.kind = kind;
      S.setScalar(size); Q.setFromEuler(E.set(d.spin, d.a + d.spin * 0.7, 0)); M.compose(d.pos, Q, S); o.setMatrixAt(n[kind], M); if (this.mode === 'mol') c.set('#ffffff'); else this.ramp(this.mode === 'T' ? (d.T - lo) / (hi - lo) : d.y / 0.25, c); o.setColorAt(n[kind]++, c);
    }
    for (const k of KIND) { const o = this.mesh[k]; o.count = n[k]; o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; }
  }
}
/** Soft white puffs of steam. */
export class Steam {
  constructor(scene, n = 60) { const g = new THREE.BufferGeometry(); this.n = n; this.t = Array.from({ length: n }, () => random()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('age', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, s: { value: 400 } }, vertexShader: 'attribute float age; uniform float s; varying float a; void main(){ a = age; vec4 m = modelViewMatrix * vec4(position,1.0); gl_PointSize = s * (0.15 + age) / -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'uniform float k; varying float a; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.86, 0.93, 0.95, k * 0.22 * (1.0 - a) * smoothstep(1.0, 0.0, d)); }' })); this.points.frustumCulled = false; this.points.visible = false; scene.add(this.points); }
  step(dt, at, u, k, h) { const P = this.points.geometry.attributes.position, A = this.points.geometry.attributes.age; this.points.visible = k > 0.01; this.points.material.uniforms.k.value = k; this.points.material.uniforms.s.value = h * u * 1.1; for (let i = 0; i < this.n; i++) { this.t[i] = (this.t[i] + dt * 0.45) % 1; const t = this.t[i], w = i * 2.4; P.setXYZ(i, at.x + (sin(w) * 0.12 * t + 0.5 * t * t) * u, at.y + t * 1.5 * u, at.z + cos(w) * 0.12 * t * u); A.setX(i, t); } P.needsUpdate = A.needsUpdate = true; }
}
