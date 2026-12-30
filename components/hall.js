// The bays of the library: one for each topic, standing in a circle round the visitor.
// Only the five nearest bays exist at any time, so a hundred topics cost no more than five.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const STEP = THREE.MathUtils.degToRad(56), RADIUS = 15.45, WIDTH = 16.4, HEIGHT = 8.4, MIDDLE = 3.9; // MIDDLE: height of the archway's centre
export const wrap = (k, n) => ((k % n) + n) % n;
const ROWS = [4.72, 2.72, 0.72], COLUMN = 5.3, PITCH = 1.47, CASE = [1.34, 1.05]; // board heights, centre of a shelf column, and the size of a case
const SHEET = 1536, FONT = '"Saira Variable", sans-serif', BAYS = 5;
export const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*0.55 + noise(p*2.1+7.0)*0.3 + noise(p*4.3+3.0)*0.15; }`;

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const arc = (r0, r1, a0, a1, depth) => {
  const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 24 });
};
const archway = (path, r) => { path.moveTo(-r, -0.1); path.lineTo(-r, MIDDLE); path.absarc(0, MIDDLE, r, Math.PI, 0, true); path.lineTo(r, -0.1); path.closePath(); return path; };

function shapes() {
  const wall = new THREE.Shape([[-WIDTH / 2, -0.1], [WIDTH / 2, -0.1], [WIDTH / 2, HEIGHT], [-WIDTH / 2, HEIGHT]].map((p) => new THREE.Vector2(...p)));
  wall.holes.push(archway(new THREE.Path(), 2.55));
  const rim = archway(new THREE.Shape(), 2.9); rim.holes.push(archway(new THREE.Path(), 2.6));
  const glowRim = archway(new THREE.Shape(), 2.64); glowRim.holes.push(archway(new THREE.Path(), 2.6));
  const plain = (g) => { const x = g.index ? g.toNonIndexed() : g; return x; };
  const solid = [new THREE.ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, -0.5), new THREE.ExtrudeGeometry(rim, { depth: 0.55, bevelEnabled: false, curveSegments: 32 })];
  const lit = [new THREE.ExtrudeGeometry(glowRim, { depth: 0.02, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, 0.56)];
  for (const s of [-1, 1]) {
    const x = s * COLUMN;
    solid.push(box(0.12, 6.3, 0.8, x - 2.34, 3.55, 0.35), box(0.12, 6.3, 0.8, x + 2.34, 3.55, 0.35), box(4.76, 0.3, 1.1, x, 6.78, 0.5), box(4.76, 0.62, 1.1, x, 0.31, 0.5));
    for (const y of ROWS) { solid.push(box(4.5, 0.08, 0.92, x, y - 0.05, 0.42)); lit.push(box(4.4, 0.022, 0.02, x, y - 0.05, 0.89)); }
    solid.push(box(0.7, HEIGHT + 9, 1.5, s * WIDTH / 2, (HEIGHT + 9) / 2, 0.3)); lit.push(box(0.05, HEIGHT + 8, 0.03, s * (WIDTH / 2 - 0.2), (HEIGHT + 8) / 2, 1.07));
  }
  solid.push(box(WIDTH, 0.22, 1.3, 0, HEIGHT + 0.05, 0.45), box(WIDTH, 0.12, 0.7, 0, 7.02, 0.2)); lit.push(box(WIDTH - 0.8, 0.03, 0.03, 0, HEIGHT - 0.08, 1.1));
  const ring = (i) => {
    const n = [5, 7, 4][i], a = Math.PI * 2 / n, r = 2.42 + i * 0.12, dark = [], light = [];
    for (let k = 0; k < n; k++) { dark.push(plain(arc(r, r + 0.75, 0, a - 0.09, 0.5).rotateZ(k * a))); if (k % 2 === 0) light.push(plain(arc(r - 0.05, r - 0.015, 0.1, a * 0.55, 0.04).translate(0, 0, 0.52).rotateZ(k * a))); }
    return { dark: mergeGeometries(dark), light: mergeGeometries(light) };
  };
  return { solid: mergeGeometries(solid.map(plain)), lit: mergeGeometries(lit.map(plain)), rings: [0, 1, 2].map(ring), glow: new THREE.PlaneGeometry(15, 11).translate(0, 4.2, -7.5) };
}

const shade = (hex, k) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k + 8 * (1 - k))).join(' ')})`;

/** Which shelves a bay shows, and where: the one with the featured model, then others with models, six at most. */
export function layout(topic) {
  const rank = (s) => (s.count > 0) + s.models.some((m) => m.slug === topic.first?.slug), order = [...topic.shelves].sort((a, b) => rank(b) - rank(a)), extra = Math.max(0, order.length - 6);
  const shown = order.slice(0, extra ? 5 : 6).map((s) => ({ ...s })); if (extra) shown.push({ name: `${extra + 1} more shelves`, slug: '', count: 0, models: [], more: true });
  const left = Math.ceil(shown.length / 2);
  return shown.map((s, i) => ({ ...s, x: i < left ? -COLUMN : COLUMN, y: ROWS[i < left ? i : i - left] }));
}

const pictures = new Map(); // thumbs that were loaded once stay with the browser, this only avoids asking twice at the same time
const picture = (slug) => { if (!pictures.has(slug)) pictures.set(slug, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `/thumbs/${slug}.webp`; }).finally(() => pictures.delete(slug))); return pictures.get(slug); };

export function createHall(scene, topics, { dark, time }) {
  const shape = shapes(), hall = new THREE.Group(); scene.add(hall);
  const frame = mergeGeometries([box(CASE[0] + 0.08, 0.035, 0.03, 0, CASE[1] / 2 + 0.02, 0), box(CASE[0] + 0.08, 0.035, 0.03, 0, -CASE[1] / 2 - 0.02, 0), box(0.035, CASE[1] + 0.04, 0.03, -CASE[0] / 2 - 0.02, 0, 0), box(0.035, CASE[1] + 0.04, 0.03, CASE[0] / 2 + 0.02, 0, 0)]);
  const bays = Array.from({ length: BAYS }, () => {
    const group = new THREE.Group(), color = { value: new THREE.Color() }, strip = new THREE.MeshBasicMaterial();
    const glow = new THREE.Mesh(shape.glow, new THREE.ShaderMaterial({
      uniforms: { light: color, time }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform vec3 light; uniform float time; ${NOISE}
        void main(){ float r = length(p - vec2(0.0, 3.5)), cloud = fbm(vec2(p.x * 0.35 + time * 0.03, p.y * 0.9 - time * 0.02));
          vec3 c = pow(light, vec3(1.6)) * (0.1 + 0.62 * exp(-r * 0.36)) * (0.55 + 0.8 * cloud);
          c += mix(pow(light, vec3(1.4)), vec3(1.0), 0.12) * smoothstep(2.2, 2.1, r) * (0.24 + 0.4 * cloud) * smoothstep(1.0, 4.6, p.y);
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    const rings = shape.rings.map((g, i) => { const r = new THREE.Group(); r.add(new THREE.Mesh(g.dark, dark), new THREE.Mesh(g.light, strip)); r.position.set(0, MIDDLE, -1.6 - i * 1.7); r.rotation.z = i * 1.3; group.add(r); return r; });
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = SHEET;
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const ink = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }); ink.color.setScalar(0.88);
    const goods = new THREE.Mesh(new THREE.BufferGeometry(), ink), still = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    const chosen = new THREE.Mesh(frame, new THREE.MeshBasicMaterial({ fog: false })), over = new THREE.Mesh(frame, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    goods.renderOrder = 2; still.renderOrder = 2; chosen.visible = over.visible = false;
    group.add(new THREE.Mesh(shape.solid, dark), new THREE.Mesh(shape.lit, strip), glow, goods, still, chosen, over); hall.add(group);
    return { k: null, topic: null, group, color, strip, rings, canvas, map, goods, still, chosen, over, spots: [], ticket: 0 };
  });

  /** Quads that each show a piece of the sheet. */
  function quads(mesh, list) {
    const at = [], uv = [], index = [];
    list.forEach(({ x, y, w, h, z, from: [u, v, a, b] }, i) => {
      at.push(x - w / 2, y - h / 2, z, x + w / 2, y - h / 2, z, x + w / 2, y + h / 2, z, x - w / 2, y + h / 2, z);
      const l = u / SHEET, r = (u + a) / SHEET, t = 1 - v / SHEET, d = 1 - (v + b) / SHEET; uv.push(l, d, r, d, r, t, l, t);
      index.push(...[0, 1, 2, 0, 2, 3].map((n) => n + i * 4));
    });
    mesh.geometry.dispose(); mesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  }

  function fill(bay, k) {
    const topic = topics[wrap(k, topics.length)], mine = ++bay.ticket, angle = k * STEP;
    bay.k = k; bay.group.position.set(Math.sin(angle) * RADIUS, 0, -Math.cos(angle) * RADIUS); bay.group.rotation.y = -angle;
    if (bay.topic === topic) return;
    bay.topic = topic; bay.color.value.set(topic.color); bay.chosen.visible = bay.over.visible = false;
    const c = bay.color.value; bay.strip.color.setRGB(c.r ** 1.4, c.g ** 1.4, c.b ** 1.4).multiplyScalar(topic.count ? 2 : 0.8); bay.chosen.material.color.copy(bay.strip.color);

    const spots = [], list = [{ x: 0, y: 7.66, w: 9, h: 9 * 200 / SHEET, z: 0.62, from: [0, 0, SHEET, 200] }]; spots.push(null);
    const shelves = layout(topic); let cell = 0;
    shelves.forEach((s, i) => {
      const from = [(i % 2) * 768, 200 + (i >> 1) * 64, 768, 64]; s.from = from;
      list.push({ x: s.x, y: s.y + 1.65, w: 4.3, h: 4.3 * 64 / 768, z: 0.72, from }); spots.push(s.count || s.more ? { kind: 'shelf', slug: s.slug } : null);
      s.cells = [0, 1, 2].map((n) => {
        const m = s.models[n], x = s.x + (n - 1) * PITCH, y = s.y + 0.4 + CASE[1] / 2, at = [(cell % 6) * 256, 392 + Math.floor(cell / 6) * 274]; cell++;
        if (s.more) return null;
        list.push({ x, y: y - 0.194, w: CASE[0], h: CASE[1] * 1.37, z: 0.68, from: [...at, 256, 274] }); spots.push(m ? { kind: 'model', model: m, x, y } : null);
        return { m, at };
      }).filter(Boolean);
    });
    quads(bay.goods, list); quads(bay.still, [{ x: 0, y: MIDDLE, w: 3.7, h: 3.7 * 320 / 408, z: 0.1, from: [0, 1215, 408, 320] }]); bay.spots = spots;

    const wanted = [topic.first?.slug, ...shelves.flatMap((s) => (s.cells ?? []).map((x) => x.m?.slug))];
    paint(bay, topic, shelves, []);
    Promise.all([document.fonts.load(`700 40px ${FONT}`), ...wanted.map((w) => w && picture(w))]).then(([, big, ...small]) => { if (mine === bay.ticket || bay.topic === topic) paint(bay, topic, shelves, small, big); });
  }

  function paint(bay, topic, shelves, small, big) {
    const g = bay.canvas.getContext('2d'); g.clearRect(0, 0, SHEET, SHEET); g.textBaseline = 'middle'; g.fillStyle = '#fff';
    const type = (weight, size, wide) => { g.font = `${weight} ${size}px ${FONT}`; if ('fontStretch' in g) g.fontStretch = wide ? 'expanded' : 'normal'; };
    const fit = (text, room) => { if (g.measureText(text).width <= room) return text; let t = text; while (t && g.measureText(`${t}…`).width > room) t = t.slice(0, -1); return `${t.trimEnd()}…`; };
    const lines = (text, room) => { let one = ''; const all = text.split(' '); while (all.length && (!one || g.measureText(`${one} ${all[0]}`).width <= room)) one = one ? `${one} ${all.shift()}` : all.shift(); return all.length ? [one, all.join(' ')] : [one]; };
    let size = 156; do type(750, size, true); while (g.measureText(topic.name).width > 980 && (size -= 6) > 60);
    g.textAlign = 'center'; g.globalAlpha = topic.count ? 1 : 0.62; g.fillText(topic.name, SHEET / 2, 104); g.textAlign = 'left';
    let cell = 0;
    for (const s of shelves) {
      const [x, y] = s.from; type(650, 42, true); g.globalAlpha = s.count || s.more ? 1 : 0.5; const note = s.count ? String(s.count) : '', name = fit(s.name, 690 - (note ? 50 : 0)); g.fillText(name, x + 6, y + 34);
      if (note) { const w = g.measureText(name).width; type(450, 38); g.globalAlpha = 0.75; g.fillText(note, x + 24 + w, y + 34); }
      for (const { m, at: [u, v] } of s.cells) {
        const img = small[cell++];
        g.globalAlpha = 1;
        if (!m) { g.strokeStyle = topic.color; g.globalAlpha = 0.2; g.lineWidth = 3; g.strokeRect(u + 5, v + 5, 246, 190); continue; }
        const back = g.createLinearGradient(u, v, u + 120, v + 200); back.addColorStop(0, shade(topic.color, 0.52)); back.addColorStop(1, shade(topic.color, 0.12));
        g.fillStyle = back; g.fillRect(u + 2, v + 2, 252, 196); if (img) { g.globalCompositeOperation = 'lighten'; g.drawImage(img, u + 2, v + 2, 252, 196); g.globalCompositeOperation = 'source-over'; }
        g.fillStyle = '#fff'; type(600, 34); lines(m.title, 250).forEach((t, i) => g.fillText(fit(t, 250), u + 3, v + 225 + i * 33));
      }
    }
    g.globalAlpha = 1; if (big) g.drawImage(big, 0, 1215, 408, 320);
    bay.map.needsUpdate = true;
  }

  let hovered = null;
  return {
    group: hall, bays,
    /** Bring the bays round `pos` into being. */
    around(pos) {
      const mid = Math.round(pos), need = []; for (let i = -(BAYS >> 1); i <= BAYS >> 1; i++) need.push(mid + i);
      const spare = bays.filter((b) => !need.includes(b.k)); for (const k of need) if (!bays.some((b) => b.k === k)) fill(spare.pop(), k);
    },
    bay: (k) => bays.find((b) => b.k === k),
    /** Mark the case whose model stands in the archway. */
    choose(k, slug) { const b = bays.find((x) => x.k === k); if (!b) return; const s = b.spots.find((x) => x?.kind === 'model' && x.model.slug === slug); b.chosen.visible = !!s; if (s) b.chosen.position.set(s.x, s.y, 0.7); },
    /** What a ray from the pointer touches. */
    touch(ray) {
      const hit = ray.intersectObjects(bays.map((b) => b.goods), false)[0]; if (!hit) return null;
      const bay = bays.find((b) => b.goods === hit.object), spot = bay.spots[Math.floor(hit.faceIndex / 2)]; return spot && { bay, ...spot };
    },
    hover(hit) { if (hovered) hovered.visible = false; hovered = null; if (hit?.kind === 'model') { hovered = hit.bay.over; hovered.position.set(hit.x, hit.y, 0.72); hovered.visible = true; } },
    spin(dt) { for (const b of bays) b.rings.forEach((r, i) => { r.rotation.z += (i % 2 ? -1 : 1) * (0.05 + i * 0.02) * dt; }); },
    dispose() { for (const b of bays) { b.ticket = -1; b.topic = null; b.map.dispose(); } },
  };
}
