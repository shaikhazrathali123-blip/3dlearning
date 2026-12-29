import * as THREE from 'three';

// colour, metalness, roughness, grain (surface bumps), grain size
const SPEC = {
  castalu: [0x9a9ea2, 0.85, 0.5, 0.012, 55], machined: [0xc4c8cc, 1, 0.24, 0.0015, 160], steel: [0x8d9297, 1, 0.34, 0.002, 120],
  forged: [0x5a5d61, 0.95, 0.46, 0.008, 40], iron: [0x39424b, 0.55, 0.55, 0.014, 50], bolt: [0x74777c, 1, 0.36, 0.001, 120],
  black: [0x101215, 0, 0.5, 0.004, 90], rubber: [0x0c0d0e, 0, 0.82, 0.004, 70], gasket: [0x1f3a4a, 0.1, 0.7, 0.003, 60],
  copper: [0xc4703c, 1, 0.36, 0.002, 80], bronze: [0xb08a4c, 1, 0.32, 0.002, 100], red: [0x7c0b04, 0.15, 0.42, 0.03, 48],
  ceramic: [0xe8e8e2, 0, 0.25, 0, 1], spring: [0x24436e, 0.75, 0.36, 0, 1], exhaust: [0x7d6552, 0.95, 0.42, 0.006, 40],
  filter: [0xd06000, 0.1, 0.38, 0.001, 60], chrome: [0xdfe3e6, 1, 0.13, 0, 1],
  panel: [0x12171c, 0.5, 0.5, 0.004, 6], panel2: [0x20272e, 0.55, 0.45, 0.004, 6],
};

// A small block of tiling 3D noise: one texture read is far cheaper than computing noise for every pixel.
const N = 32, raw = Uint8Array.from({ length: N ** 3 }, () => Math.random() * 255);
const cloud = new THREE.Data3DTexture(raw, N, N, N);
Object.assign(cloud, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
const NOISE = 'uniform mediump sampler3D cloud; float n3(vec3 x){ return texture(cloud, x / 32.0).r; }';

/** Real metal is never perfectly smooth: add casting grain and uneven sheen, computed from position so no textures are needed. */
function grain(m, amp, size) {
  m.onBeforeCompile = (s) => {
    s.uniforms.cloud = { value: cloud };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float wear = n3(vObj * 5.0) * 0.6 + n3(vObj * 19.0) * 0.4;
        roughnessFactor = clamp(roughnessFactor * (0.8 + wear * 0.45), 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float hh = n3(vObj * ${size.toFixed(1)}) * ${(amp * 0.16).toFixed(5)} * smoothstep(0.55, 0.12, fwidth(vObj.x + vObj.y + vObj.z) * ${size.toFixed(1)});
          vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp), r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(hh) * r1 + dFdy(hh) * r2);
          normal = normalize(abs(det) * normal - gr); }`);
  };
  m.customProgramCacheKey = () => `grain${amp}${size}`;
  return m;
}

const cache = {};
export function material(name) {
  if (cache[name]) return cache[name];
  if (name === 'glow' || name === 'glowhot') return (cache[name] = new THREE.MeshBasicMaterial({ color: name === 'glow' ? new THREE.Color(1.1, 1.75, 2.0) : new THREE.Color(3.0, 0.85, 0.15) }));
  const [color, metalness, roughness, amp, size] = SPEC[name] ?? SPEC.steel;
  return (cache[name] = grain(new THREE.MeshStandardMaterial({ color, metalness, roughness }), amp, size));
}

export const clock = { value: 0 };
export const ICE = new THREE.Color(0.45, 0.86, 1.0), HOT = new THREE.Color(1.0, 0.42, 0.1), GOOD = new THREE.Color(0.35, 1.0, 0.6);

/** Projected-light look: bright at the edges, with drifting scan lines. */
export function hologram(color = ICE, strength = 1, { fill = 0.07, front = false } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: front ? THREE.FrontSide : THREE.DoubleSide,
    uniforms: { time: clock, color: { value: color.clone() }, strength: { value: strength }, fill: { value: fill } },
    vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vY = w.y; vec4 mv = viewMatrix * w; vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV; varying float vY; uniform float time, strength, fill; uniform vec3 color;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float l = 0.72 + 0.28 * step(0.45, fract(vY * 16.0 - time * 0.9)); float b = smoothstep(0.92, 1.0, fract(vY * 0.22 - time * 0.28));
        gl_FragColor = vec4(color * (f * 0.85 + fill + b * 0.35) * l * strength, 1.0); }`,
  });
}

/** The room is far from the eye, so it gets a much cheaper surface than the engine. */
const roomCache = {};
export function roomMaterial(name) {
  if (name.startsWith('glow')) return material(name);
  return (roomCache[name] ??= new THREE.MeshLambertMaterial({ color: new THREE.Color(SPEC[name]?.[0] ?? 0x20272e).multiplyScalar(['chrome', 'steel'].includes(name) ? 0.32 : 1.15) }));
}
