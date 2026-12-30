// The landing page scene: a round library. Every topic is a bay with an archway and shelves,
// and the chosen model floats in the archway and comes apart. The room takes its light from the topic in front.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HEIGHT, MIDDLE, NOISE, RADIUS, STEP, WIDTH, createHall, wrap } from './hall.js';

const V = THREE.Vector3, { lerp, clamp, smoothstep } = THREE.MathUtils;
const SIZE = 1.95, OUT = 1.1; // the radius a model is fitted to, and how far it floats in front of the wall
const FOV = 36, EYE = 3; // the camera looks straight ahead, so that shelves stay upright

/** topics: [{ slug, name, color, count, first, shelves: [{ name, slug, count, models }] }]. Bays are numbered without end; bay k shows topic k modulo their number. */
export function createStage(canvas, { topics, at, calm, onState, onTurn, onPick, onShelf }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 300), colors = topics.map((t) => new THREE.Color(t.color));
  const light = { value: colors[wrap(at, topics.length)].clone() }, haze = { value: new THREE.Color() }, time = { value: 0 };
  scene.background = new THREE.Color(); scene.fog = new THREE.FogExp2(0, 0.012);
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture; scene.environmentIntensity = 0.5;
  room.dispose(); pmrem.dispose();

  // ---- light: it turns with the visitor -------------------------------------------------
  const back = new THREE.DirectionalLight(0xffffff, 4.5), side = new THREE.DirectionalLight(0xffffff, 1.2), front = new THREE.DirectionalLight(0xfff4e6, 1.3), rig = new THREE.Group();
  back.position.set(4, 9, -9); side.position.set(-10, 3, -2); front.position.set(-4, 7, 12); rig.add(back, side, front); scene.add(rig);
  const white = new THREE.Color(1, 1, 1);

  // ---- the library ----------------------------------------------------------------------
  const dark = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.55 }), strip = new THREE.MeshBasicMaterial();
  const hall = createHall(scene, topics, { dark, time });
  // More shelves rise above the bays, all the way round.
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V(0, 1, 0), LEVELS = 7, ROUND = 60;
  const upper = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, LEVELS * ROUND), lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), strip, LEVELS * ROUND);
  for (let l = 0, n = 0, m = 0; l < LEVELS; l++) for (let i = 0; i < ROUND; i++) {
    const a = i / ROUND * Math.PI * 2, r = RADIUS + 2.6 + l * 0.5, y = HEIGHT + 2 + l * 2.3, h = Math.abs(Math.sin(i * 127.1 + l * 311.7) * 43758.5) % 1; Q.setFromAxisAngle(UP, -a);
    upper.setMatrixAt(n++, M.compose(new V(Math.sin(a) * r, y - 1, -Math.cos(a) * r), Q, new V(1.95, 0.3, 1.6)));
    const s = h > 0.42 ? 0.35 + h * 0.9 : 0; lamps.setMatrixAt(m++, M.compose(new V(Math.sin(a) * r, y - 0.78 + s / 2, -Math.cos(a) * r), Q, new V(h > 0.75 ? 0.5 : 0.16, s, 1)));
  }
  upper.frustumCulled = lamps.frustumCulled = false; scene.add(upper, lamps);

  // ---- wet floor -----------------------------------------------------------------------
  const floor = new Reflector(new THREE.PlaneGeometry(260, 260), {
    textureWidth: 640, textureHeight: 400, multisample: 0, clipBias: 0.002,
    shader: {
      name: 'Floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, haze: { value: null }, time: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 w; void main(){ vUv = textureMatrix * vec4(position, 1.0); w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 haze; uniform float time; varying vec4 vUv; varying vec3 w; ${NOISE}
        void main(){ float d = distance(w, cameraPosition), wet = smoothstep(0.32, 0.62, fbm(w.xz * 0.23));
          vec2 wave = vec2(noise(w.xz * 2.6 + time * 0.25), noise(w.xz * 2.6 - time * 0.2 + 9.0)) - 0.5;
          vec2 uv = vUv.xy / vUv.w + wave * vec2(0.012, 0.045) * mix(2.2, 0.7, wet);
          vec3 c = (texture2D(tDiffuse, uv).rgb * 2.0 + texture2D(tDiffuse, uv + vec2(0.0, 0.012)).rgb + texture2D(tDiffuse, uv - vec2(0.0, 0.012)).rgb) * 0.25;
          float joint = smoothstep(0.03, 0.0, min(abs(fract(w.x / 3.0) - 0.5), abs(fract(w.z / 3.0) - 0.5)) * 3.0);
          c *= mix(0.3, 0.72, wet) * (1.0 - joint * 0.5);
          gl_FragColor = vec4(mix(haze * 0.75, c + haze * 0.02, exp(-d * 0.013)), 1.0); }`,
    },
  });
  floor.material.uniforms.haze = haze; floor.material.uniforms.time = time;
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // The water is rippled, so its picture is refreshed every other frame and leaves out small parts.
  const mirror = floor.onBeforeRender; let turnOf = 0;
  floor.onBeforeRender = (...a) => {
    if (turnOf++ % 2) return;
    const small = model?.meshes.filter((m) => m.userData.small) ?? [];
    dust.visible = false; for (const m of small) m.visible = false;
    mirror.apply(floor, a);
    dust.visible = true; for (const m of small) m.visible = true;
  };

  // ---- drifting dust -------------------------------------------------------------------
  const spots = new Float32Array(700 * 3).map((_, i) => [(Math.random() - 0.5) * 40, Math.random() * 15, (Math.random() - 0.5) * 40][i % 3]);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { light, time, px: { value: 1 } },
    vertexShader: 'uniform float time, px; varying float a; void main(){ vec3 p = position; float s = fract(p.x * 7.13); p.y = mod(p.y + time * (0.08 + s * 0.2), 15.0); p.x += sin(time * 0.3 + s * 40.0) * 0.5; vec4 m = modelViewMatrix * vec4(p, 1.0); a = (0.25 + 0.75 * s) * smoothstep(0.0, 2.0, p.y) * smoothstep(15.0, 11.0, p.y); gl_PointSize = px * (9.0 + s * 16.0) / -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform vec3 light; varying float a; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(light * a * smoothstep(0.5, 0.0, r) * 0.9, 1.0); }',
  }));
  dust.frustumCulled = false; scene.add(dust);

  // ---- the model -----------------------------------------------------------------------
  // Below `cut` a part is solid; above it only thin scan lines of light are drawn.
  const cut = { value: -1 }, holder = new THREE.Group(); scene.add(holder);
  let model = null, home = null, wish = null, coming = null, open = false, spread = 0, speed = 0, build = 0, ticket = 0;
  const cache = new Map(), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

  function patch(m) {
    const c = m.clone(); c.fog = false;
    c.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { cut, scanLight: light, scanTime: time });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 h = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          h = instanceMatrix * h;
        #endif
        vHigh = (modelMatrix * h).y; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh; uniform float cut, scanTime; uniform vec3 scanLight;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat over = vHigh - cut; if (over > 0.0 && (over > 2.4 || fract(vHigh * 16.0 - scanTime * 0.6) > 0.13)) discard;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (over > 0.0) gl_FragColor.rgb = scanLight * 1.5 * (1.0 - over / 2.4); else gl_FragColor.rgb += scanLight * 5.0 * smoothstep(-0.12, 0.0, over);');
    };
    return c;
  }

  /** Any 3D file: shared shapes are drawn together, and each part knows which way it moves out. */
  function prepare(root, outward = true) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root, true), mid = box.getCenter(new V()), size = box.getSize(new V()).length() / 2 || 1;
    const sets = new Map(), mats = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      let away = null;
      for (let p = o; p && !away; p = p.parent) if (p.userData.away) away = new V(...p.userData.away);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const at = o.geometry.boundingBox.getCenter(new V()).applyMatrix4(o.matrixWorld).sub(mid);
      away ??= outward ? at.clone().multiplyScalar(1.1) : new V();
      for (const material of [o.material].flat().slice(0, 1)) {
        const key = `${o.geometry.uuid}|${material.uuid}`;
        if (!mats.has(material)) mats.set(material, patch(material));
        if (!sets.has(key)) sets.set(key, { geometry: o.geometry, material: mats.get(material), parts: [], reach: new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).getSize(new V()).length() });
        sets.get(key).parts.push({ base: new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z).multiply(o.matrixWorld), away, late: clamp(at.length() / size, 0, 1) });
      }
    });
    const group = new THREE.Group(), full = new THREE.Box3(), p = new V();
    const meshes = [...sets.values()].map((s) => {
      const mesh = new THREE.InstancedMesh(s.geometry, s.material, s.parts.length);
      mesh.frustumCulled = false; mesh.userData.parts = s.parts; group.add(mesh);
      mesh.userData.small = s.reach < size * 0.35;
      for (const q of s.parts) full.expandByPoint(p.setFromMatrixPosition(q.base).add(q.away));
      return mesh;
    });
    const wide = Math.max(size, full.getSize(p).length() / 2);
    return { group, meshes, shut: SIZE / size, wide: Math.min(SIZE / size, (SIZE * 1.75) / wide), last: -1 };
  }

  function place(m, k) {
    if (Math.abs(m.last - k) < 1e-4) return;
    m.last = k;
    for (const mesh of m.meshes) {
      mesh.userData.parts.forEach((q, i) => {
        const e = k <= 1 ? smoothstep(k * 1.5 - (1 - q.late) * 0.5, 0, 1) : k; // outer parts leave first and return last
        M.copy(q.base); const t = M.elements; t[12] += q.away.x * e; t[13] += q.away.y * e; t[14] += q.away.z * e;
        mesh.setMatrixAt(i, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    m.group.scale.setScalar(lerp(m.shut, m.wide, clamp(k, 0, 1)));
  }

  async function fetchModel({ slug, holo, cover }) {
    if (cache.has(slug)) { const m = cache.get(slug); cache.delete(slug); cache.set(slug, m); return m; }
    let made = null;
    if (holo) made = prepare((await loader.loadAsync(holo)).scene);
    else if (cover) {
      const map = await new THREE.TextureLoader().loadAsync(cover); map.colorSpace = THREE.SRGBColorSpace;
      const flat = new THREE.Group(); flat.add(new THREE.Mesh(new THREE.PlaneGeometry(map.image.width / map.image.height, 1), new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide })));
      made = prepare(flat, false); made.flat = true;
    }
    cache.set(slug, made);
    for (const [old, m] of cache) { // a big library: keep the last few models in memory, free the rest
      if (cache.size <= 6) break;
      if (m === model || old === slug) continue;
      m?.meshes.forEach((x) => { x.geometry.dispose(); x.material.dispose(); x.dispose(); }); cache.delete(old);
    }
    return made;
  }

  /** Stand a model in the archway of bay k. null leaves the archway empty. */
  async function show(info, k) {
    goal = k; const key = `${k} ${info?.slug}`; if (wish === key) return;
    wish = key; const mine = ++ticket; coming = null; onState({ open: false, canOpen: false });
    if (!info) { coming = { made: null, k, slug: null }; return; }
    const made = await fetchModel(info).catch((e) => { console.error(e); return null; });
    if (mine === ticket && !gone) coming = { made, k, slug: info.slug }; // it appears once the visitor has turned to face it
  }
  function arrive() {
    const { made, k, slug } = coming; coming = null;
    if (model) holder.remove(model.group);
    model = made; home = k; open = false; build = calm ? 1 : 0; speed = 0; spread = calm || model?.flat ? 0 : 1; yaw = -0.62; tilt = turn = 0;
    if (model) { model.last = -1; place(model, spread); holder.add(model.group); }
    hall.choose(k, slug); onState({ open, canOpen: Boolean(model && !model.flat) });
  }
  function toggle() {
    if (!model || model.flat || build < 1) return;
    open = !open; onState({ open, canOpen: true });
  }

  // ---- pointer --------------------------------------------------------------------------
  // Drag the room to turn it, drag the model to turn that. Click a case to take its model, or a bay at the side to face it.
  let pos = at, goal = at, unit = 80, yaw = -0.62, turn = 0, tilt = 0, held = null, moved = 0, flick = 0;
  const look = { x: 0, y: 0 }, eye = { x: 0, y: 0 }, ray = new THREE.Raycaster(), spot = new THREE.Vector2(), ball = new THREE.Sphere(new V(), SIZE * 1.15);
  const aim = (e) => { const r = canvas.getBoundingClientRect(); spot.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(spot, camera); };
  const onModel = () => { if (!model || home !== goal) return false; ball.center.copy(holder.position); return ray.ray.intersectsSphere(ball); };
  const what = () => (onModel() ? { kind: 'float' } : hall.touch(ray));
  const onDown = (e) => { aim(e); held = { x: e.clientX, y: e.clientY, float: e.pointerType === 'mouse' && onModel() }; moved = flick = 0; canvas.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    if (e.pointerType === 'mouse') { look.x = e.clientX / innerWidth - 0.5; look.y = e.clientY / innerHeight - 0.5; }
    if (!held) { if (e.pointerType === 'mouse') { aim(e); const t = what(); hall.hover(t); canvas.style.cursor = t ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - held.x, dy = e.clientY - held.y; held.x = e.clientX; held.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 6) return;
    canvas.style.cursor = 'grabbing'; hall.hover(null);
    if (held.float) { turn = dx * 0.006; yaw += turn; tilt = clamp(tilt + dy * 0.004, -0.5, 0.6); } else { flick = lerp(flick, dx, 0.4); pos -= dx / unit / WIDTH; }
  };
  const onUp = (e) => {
    if (!held) return; const { float } = held; held = null; canvas.style.cursor = 'grab';
    if (moved >= 6) { if (!float) settle(e.type === 'pointerup' ? flick : 0); return; }
    if (e.type !== 'pointerup') return;
    aim(e); const t = what();
    if (t?.kind === 'float') return toggle();
    if (t && t.bay.k === goal) return t.kind === 'model' ? onPick(t.model) : onShelf(topics[wrap(goal, topics.length)], t.slug);
    const x = ray.ray.direction.clone().applyAxisAngle(UP, goal * STEP).x; if (t || Math.abs(x) > 0.3 * camera.aspect) onTurn(goal + Math.sign(x)); // a bay at the side
  };
  function settle(push) { const k = clamp(Math.round(pos - Math.sign(push) * (Math.abs(push) > 3 ? 0.35 : 0)), goal - 4, goal + 4); if (k !== goal) onTurn(k); }
  const onLeave = () => hall.hover(null);
  const ears = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, pointerleave: onLeave };
  for (const [name, f] of Object.entries(ears)) canvas.addEventListener(name, f);

  // ---- picture -------------------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.7, 0.9);
  const glowSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => glowSize(w / 4, h / 4);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  let ratio = Math.min(devicePixelRatio, 1.5), far = 17;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const narrow = w / h < 0.9, css = getComputedStyle(canvas), top = parseFloat(css.getPropertyValue('--top')) || 0, foot = parseFloat(css.getPropertyValue('--foot')) || 0; // space that the words need
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    dust.material.uniforms.px.value = ratio * h / 900;
    unit = Math.min(w / (narrow ? 6.1 : WIDTH - 0.6), (h - top - foot) / HEIGHT); // pixels for one metre at the shelves
    far = h / (unit * 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.aspect = w / h; camera.setViewOffset(w, h, 0, h / 2 - (HEIGHT / 2 - EYE) * unit - (top + (h - top - foot) / 2), w, h);
  }
  const watch = new ResizeObserver(resize); watch.observe(canvas);

  let settled = false, last = null;
  function adapt(took) {
    if (settled) return;
    if (last && took > last.took * 0.9) { ratio = last.ratio; settled = true; return resize(); } // fewer pixels did not help, so keep them
    if (took < 0.024 || ratio <= 0.65) return;
    last = { took, ratio }; ratio = Math.max(0.65, ratio * 0.75); resize();
  }

  let gone = false, seen = true, frame = 0, before = performance.now(), start = calm ? 1 : 0, dive = 0, diving = false, slow = 0, count = 0;
  function tick(now) {
    if (gone) return;
    if (!seen) { frame = 0; return; }
    frame = requestAnimationFrame(tick);
    const raw = (now - before) / 1000, dt = Math.min(raw, 0.05); before = now;
    // Too slow for this device: draw fewer pixels rather than drop frames.
    if (raw < 0.25 && build >= 1) { slow += raw; if (++count === 45) { adapt(slow / count); slow = count = 0; } }
    if (!calm) time.value += dt;

    if (!held || held.float) {
      if (Math.abs(goal - pos) > 4) pos = goal - Math.sign(goal - pos) * 4; // a long way off: join the last part of the turn
      pos = calm || Math.abs(goal - pos) < 1e-4 ? goal : lerp(pos, goal, 1 - Math.exp(-dt * 4.2));
    }
    hall.around(pos);
    if (coming && !held && Math.abs(pos - coming.k) < 0.12 && start > 0.6) arrive();

    light.value.lerp(colors[wrap(Math.round(pos), topics.length)], 1 - Math.exp(-dt * 4));
    const l = light.value; haze.value.setRGB(l.r ** 1.9 * 0.11, l.g ** 1.9 * 0.11, l.b ** 1.9 * 0.11);
    const calmer = Math.min(1, 0.34 / (0.2126 * l.r + 0.7152 * l.g + 0.0722 * l.b)); back.intensity = 4.5 * calmer; side.intensity = 1.2 * calmer; haze.value.multiplyScalar(calmer); // yellow rooms would look muddy otherwise
    scene.fog.color.copy(haze.value).multiplyScalar(0.7); scene.background.copy(scene.fog.color); strip.color.setRGB(l.r ** 1.4, l.g ** 1.4, l.b ** 1.4).multiplyScalar(1.1);
    back.color.copy(l).lerp(white, 0.25); side.color.copy(l);
    if (!calm) hall.spin(dt);

    if (model) {
      if (build < 1) build = Math.min(1, build + dt / 2);
      cut.value = build < 1 ? lerp(0.6, MIDDLE + SIZE * 1.9, build ** 1.4) : 1e3;
      const to = build < 0.45 && !calm && !model.flat ? 1 : +open;
      if (calm) spread = to; else { speed += ((to - spread) * 16 - speed * 7.4) * dt; spread += speed * dt; }
      place(model, spread);
      if (!held?.float) { turn *= Math.exp(-dt * 3); yaw += turn + (calm ? 0 : dt * 0.14); tilt = lerp(tilt, 0, 1 - Math.exp(-dt * 1.2)); }
      const a = home * STEP, r = RADIUS - OUT;
      holder.rotation.set(tilt, (model.flat ? Math.sin(time.value * 0.4) * 0.25 : yaw) - a, 0);
      holder.position.set(Math.sin(a) * r, MIDDLE + (calm ? 0 : Math.sin(time.value * 0.7) * 0.05), -Math.cos(a) * r);
      holder.visible = Math.abs(pos - home) < 1.6;
    }
    for (const b of hall.bays) { const live = model && b.k === home; b.still.material.opacity = lerp(b.still.material.opacity, live ? 0 : 1, 1 - Math.exp(-dt * (live ? 9 : 3))); }

    if (diving) dive = Math.min(1, dive + dt / 0.55);
    start = Math.min(1, start + dt / 2.3); const in_ = (1 - start) ** 3; // the opening shot comes down from the upper shelves
    eye.x = lerp(eye.x, calm ? 0 : look.x, 1 - Math.exp(-dt * 2.5)); eye.y = lerp(eye.y, calm ? 0 : look.y, 1 - Math.exp(-dt * 2.5));
    const a = pos * STEP - in_ * 0.9, d = far - 0.5 - dive ** 3 * (far - 3), x = eye.x * 1.5, r = RADIUS - d;
    camera.position.set(Math.sin(a) * r + Math.cos(a) * x, EYE - eye.y * 0.7 + in_ * 11 + dive ** 3 * 0.9, -Math.cos(a) * r + Math.sin(a) * x);
    camera.rotation.set(in_ * 0.12, -a + eye.x * 0.05, 0, 'YXZ'); camera.updateProjectionMatrix(); rig.rotation.y = -a;
    composer.render(dt);
  }
  // Scrolled out of view: nothing is drawn.
  const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !frame && !gone) { before = performance.now(); frame = requestAnimationFrame(tick); } }); sight.observe(canvas);
  resize(); frame = requestAnimationFrame(tick);

  if (process.env.NODE_ENV === 'development') window.stage = { renderer, scene, camera, hall, holder, get pos() { return pos; }, set ratio(v) { settled = true; ratio = v; resize(); }, get ratio() { return ratio; } };

  return {
    show, toggle,
    dive() { diving = true; },
    dispose() {
      gone = true; cancelAnimationFrame(frame); watch.disconnect(); sight.disconnect(); hall.dispose();
      for (const [name, f] of Object.entries(ears)) canvas.removeEventListener(name, f);
      for (const m of cache.values()) m?.meshes.forEach((x) => { x.geometry.dispose(); x.material.dispose(); x.dispose(); });
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material) [o.material].flat().forEach((m) => m.dispose()); });
      scene.environment.dispose(); floor.dispose(); bloom.dispose(); composer.dispose(); target.dispose(); renderer.dispose();
    },
  };
}
