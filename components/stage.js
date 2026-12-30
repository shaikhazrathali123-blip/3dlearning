// The landing page scene: a giant gateway where the chosen model floats and comes apart.
// The whole place takes its light from the model's own colour, so every model changes the room.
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

const V = THREE.Vector3, { lerp, clamp, smoothstep } = THREE.MathUtils;
const CENTRE = 4.7, SIZE = 3.3; // height of the model above the floor, and the radius it is fitted to
const NOISE = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return noise(p)*0.55 + noise(p*2.1+7.0)*0.3 + noise(p*4.3+3.0)*0.15; }`;

export function createStage(canvas, { calm, onState }) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  const light = { value: new THREE.Color('#ffc83d') }, haze = { value: new THREE.Color() }, time = { value: 0 }, wanted = light.value.clone();
  scene.fog = new THREE.FogExp2(0, 0.0165);
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture; scene.environmentIntensity = 0.34;
  room.dispose(); pmrem.dispose();

  // ---- light ---------------------------------------------------------------------------
  const back = new THREE.DirectionalLight(0xffffff, 6), side = new THREE.DirectionalLight(0xffffff, 1.1), front = new THREE.DirectionalLight(0xfff4e6, 1.25);
  back.position.set(5, 9, -10); side.position.set(-10, 3, -3); front.position.set(-4, 7, 12);
  scene.add(back, side, front);

  // ---- sky: a glowing opening in thick haze --------------------------------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { light, haze, time },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform vec3 light, haze; uniform float time; ${NOISE}
      void main(){ vec3 n = normalize(d); vec2 p = n.xy / max(0.2, -n.z) * step(n.z, 0.0) + n.xy * step(0.0, n.z) * 5.0; float r = length(p - vec2(0.0, 0.07));
        float cloud = fbm(vec2(p.x * 3.0 + time * 0.012, p.y * 9.0 - time * 0.006));
        float sun = smoothstep(0.128, 0.122, r);
        vec3 c = haze * (0.5 + 0.9 * cloud) * exp(-r * 1.1) + pow(light, vec3(1.5)) * exp(-r * 6.0) * (0.55 + 0.5 * cloud);
        c = mix(c, mix(pow(light, vec3(1.35)), vec3(1.0), 0.1) * (0.8 + 0.5 * cloud) * smoothstep(-0.16, 0.16, p.y), sun * 0.85);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = 1; scene.add(sky); // last, so only the uncovered part is painted

  // ---- the gateway: huge broken rings, one behind another ------------------------------
  const dark = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.7, metalness: 0.3 });
  const strip = new THREE.MeshBasicMaterial({ toneMapped: true });
  const arc = (r0, r1, a0, a1, depth) => {
    const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1, curveSegments: 28 });
  };
  const rings = [], TAU = Math.PI * 2;
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Group(), n = [5, 7, 4, 8, 6, 9][i], r = 9.4 + (i % 2) * 1.5 + i * 0.35;
    const big = arc(r, r + 1.5 + (i % 3) * 0.8, 0, TAU / n - 0.07, 1.6), inner = arc(r - 0.42, r - 0.12, 0.06, TAU / n - 0.2, 0.5), glow = arc(r - 0.05, r + 0.02, 0.1, TAU / n * 0.45, 0.06);
    const solid = [], lit = []; glow.translate(0, 0, 1.72);
    for (let k = 0; k < n; k++) {
      solid.push(big.clone().rotateZ(k * TAU / n), inner.clone().rotateZ(k * TAU / n));
      if (k % 2 === 0) lit.push(glow.clone().rotateZ(k * TAU / n));
    }
    ring.add(new THREE.Mesh(mergeGeometries(solid), dark), new THREE.Mesh(mergeGeometries(lit), strip)); // two draws a ring
    ring.position.set(0, CENTRE + 0.4, -7 - i * 9.5); ring.userData.spin = (i % 2 ? -1 : 1) * (0.02 + i * 0.004); ring.rotation.z = i * 1.7;
    rings.push(ring); scene.add(ring);
  }

  // ---- slabs along both sides ----------------------------------------------------------
  const slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dark, 44), M = new THREE.Matrix4();
  for (let i = 0; i < 44; i++) {
    const s = i % 2 ? 1 : -1, row = i >> 1, h = 7 + ((row * 37) % 11) * 2.6;
    slabs.setMatrixAt(i, M.compose(new V(s * (17 + ((row * 13) % 7) * 1.7), h / 2 - 0.5, 4 - row * 4.4), new THREE.Quaternion(), new V(3.2 + (row % 3), h, 2.2)));
  }
  scene.add(slabs);

  // ---- pad, and two people for scale ---------------------------------------------------
  const pad = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.6, 0.16, 96), dark); disc.position.y = 0.08;
  const edge = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.018, 6, 128), strip); edge.rotation.x = Math.PI / 2; edge.position.y = 0.17;
  const ringLine = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.012, 6, 96), strip); ringLine.rotation.x = Math.PI / 2; ringLine.position.y = 0.165;
  pad.add(disc, edge, ringLine);
  const black = new THREE.MeshBasicMaterial({ color: 0x030303 });
  const person = (x, z, turn) => {
    const g = new THREE.Group(), part = (geo, px, py, rz = 0) => { const m = new THREE.Mesh(geo, black); m.position.set(px, py, 0); m.rotation.z = rz; g.add(m); };
    part(new THREE.CapsuleGeometry(0.032, 0.16, 3, 8), -0.035, 0.12, -0.08); part(new THREE.CapsuleGeometry(0.032, 0.16, 3, 8), 0.035, 0.12, 0.08);
    part(new THREE.CapsuleGeometry(0.062, 0.13, 4, 10), 0, 0.33); part(new THREE.SphereGeometry(0.042, 12, 10), 0, 0.5);
    part(new THREE.CapsuleGeometry(0.02, 0.16, 3, 6), -0.085, 0.31, -0.12); part(new THREE.CapsuleGeometry(0.02, 0.16, 3, 6), 0.085, 0.31, 0.12);
    g.position.set(x, 0.16, z); g.rotation.y = turn; pad.add(g);
  };
  person(-1.5, 3.2, 0.3); person(-1.12, 3.35, -0.2);
  scene.add(pad);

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
  const spots = new Float32Array(700 * 3).map((_, i) => [(Math.random() - 0.5) * 34, Math.random() * 15, 10 - Math.random() * 34][i % 3]);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { light, time, px: { value: 1 } },
    vertexShader: 'uniform float time, px; varying float a; void main(){ vec3 p = position; float s = fract(p.x * 7.13); p.y = mod(p.y + time * (0.08 + s * 0.2), 15.0); p.x += sin(time * 0.3 + s * 40.0) * 0.5; vec4 m = modelViewMatrix * vec4(p, 1.0); a = (0.25 + 0.75 * s) * smoothstep(0.0, 2.0, p.y) * smoothstep(15.0, 11.0, p.y); gl_PointSize = px * (14.0 + s * 26.0) / -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform vec3 light; varying float a; void main(){ float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(light * a * smoothstep(0.5, 0.0, r) * 0.9, 1.0); }',
  }));
  dust.frustumCulled = false; scene.add(dust);

  // ---- the model -----------------------------------------------------------------------
  // Below `cut` a part is solid; above it only thin scan lines of light are drawn.
  const cut = { value: -1 }, holder = new THREE.Group(); holder.position.y = CENTRE; scene.add(holder);
  let model = null, wish = null, open = false, spread = 0, speed = 0, build = 0, ticket = 0;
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
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat over = vHigh - cut; if (over > 0.0 && (over > 3.6 || fract(vHigh * 11.0 - scanTime * 0.6) > 0.13)) discard;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (over > 0.0) gl_FragColor.rgb = scanLight * 1.5 * (1.0 - over / 3.6); else gl_FragColor.rgb += scanLight * 5.0 * smoothstep(-0.12, 0.0, over);');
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
    return { group, meshes, shut: SIZE / size, wide: Math.min(SIZE / size, (SIZE * 1.4) / wide), last: -1 };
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

  async function show(info) {
    if (wish === info.slug) return;
    wish = info.slug; const mine = ++ticket;
    wanted.set(info.color); if (!model) light.value.copy(wanted);
    open = false; onState({ open, ready: false });
    const next = await fetchModel(info).catch((e) => { console.error(e); return null; });
    if (mine !== ticket || gone) return;
    if (model) holder.remove(model.group);
    model = next; build = calm ? 1 : 0; speed = 0; spread = calm || next?.flat ? 0 : 1; yaw = -0.62; 
    if (model) { model.last = -1; place(model, spread); holder.add(model.group); }
    onState({ open, ready: true, canOpen: Boolean(model && !model.flat) });
  }

  function toggle() {
    if (!model || model.flat || build < 1) return;
    open = !open; onState({ open, ready: true, canOpen: true });
  }

  // ---- pointer: drag turns, click takes apart ------------------------------------------
  let yaw = -0.62, turn = 0, tilt = 0, held = null, moved = 0; const look = { x: 0, y: 0 }, eye = { x: 0, y: 0 };
  const onDown = (e) => { held = [e.clientX, e.clientY]; moved = 0; canvas.setPointerCapture(e.pointerId); };
  const onMove = (e) => {
    if (e.pointerType === 'mouse') { look.x = e.clientX / innerWidth - 0.5; look.y = e.clientY / innerHeight - 0.5; }
    if (!held) return;
    const dx = e.clientX - held[0], dy = e.clientY - held[1]; held = [e.clientX, e.clientY]; moved += Math.abs(dx) + Math.abs(dy);
    turn = dx * 0.006; yaw += turn; tilt = clamp(tilt + dy * 0.004, -0.5, 0.6);
  };
  const onUp = (e) => { if (held && moved < 6 && e.type === 'pointerup') toggle(); held = null; };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);

  // ---- picture -------------------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  const composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.7, 0.9);
  const glowSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => glowSize(w / 4, h / 4);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  let ratio = Math.min(devicePixelRatio, 1.5), narrow = false;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    narrow = w / h < 0.9;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h);
    dust.material.uniforms.px.value = ratio * h / 900;
    camera.aspect = w / h; camera.fov = narrow ? 46 : 34;
    camera.setViewOffset(w, h, narrow ? 0 : -w * 0.12, narrow ? h * 0.12 : h * 0.015, w, h); // leaves room for the words
  }
  const watch = new ResizeObserver(resize); watch.observe(canvas);

  let settled = false, last = null;
  function adapt(took) {
    if (settled) return;
    if (last && took > last.took * 0.9) { ratio = last.ratio; settled = true; return resize(); } // fewer pixels did not help, so keep them
    if (took < 0.024 || ratio <= 0.65) return;
    last = { took, ratio }; ratio = Math.max(0.65, ratio * 0.75); resize();
  }

  let gone = false, seen = true, frame = 0, before = performance.now(), dive = 0, diving = false, slow = 0, count = 0;
  function tick(now) {
    if (gone) return;
    if (!seen) { frame = 0; return; }
    frame = requestAnimationFrame(tick);
    const raw = (now - before) / 1000, dt = Math.min(raw, 0.05); before = now;
    // Too slow for this device: draw fewer pixels rather than drop frames.
    if (raw < 0.25 && build >= 1) { slow += raw; if (++count === 45) { adapt(slow / count); slow = count = 0; } }

    if (!calm) time.value += dt;
    light.value.lerp(wanted, 1 - Math.exp(-dt * 3));
    const l = light.value; haze.value.setRGB(l.r ** 1.9 * 0.17, l.g ** 1.9 * 0.17, l.b ** 1.9 * 0.17);
    scene.fog.color.copy(haze.value).multiplyScalar(0.8); strip.color.setRGB(l.r ** 1.4, l.g ** 1.4, l.b ** 1.4).multiplyScalar(2.6); back.color.copy(l).lerp(new THREE.Color(1, 1, 1), 0.25); side.color.copy(l);
    if (!calm) for (const r of rings) r.rotation.z += r.userData.spin * dt;

    if (model) {
      if (build < 1) build = Math.min(1, build + dt / 2.6);
      cut.value = build < 1 ? lerp(-0.5, CENTRE + SIZE * 1.9, build ** 1.4) : 1e3;
      const goal = build < 0.45 && !calm && !model.flat ? 1 : +open;
      if (calm) spread = goal; else { speed += ((goal - spread) * 16 - speed * 7.4) * dt; spread += speed * dt; }
      place(model, spread);
      if (!held) { turn *= Math.exp(-dt * 3); yaw += turn + (calm ? 0 : dt * 0.11); tilt = lerp(tilt, 0, 1 - Math.exp(-dt * 1.2)); }
      holder.rotation.set(tilt, model.flat ? Math.sin(time.value * 0.4) * 0.25 : yaw, 0);
      holder.position.y = CENTRE + (calm ? 0 : Math.sin(time.value * 0.7) * 0.09);
    }
    if (diving) dive = Math.min(1, dive + dt / 0.55);
    eye.x = lerp(eye.x, calm ? 0 : look.x, 1 - Math.exp(-dt * 2.5)); eye.y = lerp(eye.y, calm ? 0 : look.y, 1 - Math.exp(-dt * 2.5));
    const far = (narrow ? 21 : 18.5) - dive ** 3 * 15;
    camera.position.set(eye.x * 3.2, 1.9 - eye.y * 1.1 + dive ** 3 * 2.6, far);
    camera.lookAt(0, narrow ? 4.2 : 4.35, 0); camera.updateProjectionMatrix();
    composer.render(dt);
  }
  // Scrolled out of view: nothing is drawn.
  const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !frame && !gone) { before = performance.now(); frame = requestAnimationFrame(tick); } }); sight.observe(canvas);
  resize(); frame = requestAnimationFrame(tick);

  if (process.env.NODE_ENV === 'development') window.stage = { renderer, scene, camera, composer, bloom, floor, sky, holder, target, set ratio(v) { settled = true; ratio = v; resize(); }, get ratio() { return ratio; } };

  return {
    show, toggle,
    dive() { diving = true; },
    dispose() {
      gone = true; cancelAnimationFrame(frame); watch.disconnect(); sight.disconnect();
      canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
      for (const m of cache.values()) m?.meshes.forEach((x) => { x.geometry.dispose(); x.material.dispose(); x.dispose(); });
      scene.traverse((o) => { o.geometry?.dispose(); if (o.material) [o.material].flat().forEach((m) => m.dispose()); });
      scene.environment.dispose(); floor.dispose(); bloom.dispose(); composer.dispose(); target.dispose(); renderer.dispose();
    },
  };
}
