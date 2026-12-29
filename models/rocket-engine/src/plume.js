// The exhaust plume. Its width, shock-cell spacing and expansion come from the solved exit flow; its glow is drawn to look right.
import * as THREE from 'three';
const { sqrt, atan, PI, max, min } = Math;
const nu = (M, g) => sqrt((g + 1) / (g - 1)) * atan(sqrt(((g - 1) / (g + 1)) * (M * M - 1))) - atan(sqrt(M * M - 1)); // Prandtl-Meyer angle

/** Mach number, width and shock spacing of the jet once it reaches air pressure. */
export function jet(r, pa = r.now.pa) {
  const e = r.flow.e, g = e.gam, sep = r.now.sep, pe = e.p, air = max(pa, pe * 1e-4), q = (1 + ((g - 1) / 2) * e.Ma ** 2) * (pe / air) ** ((g - 1) / g), Mj = sqrt(max(1.05, (2 / (g - 1)) * (q - 1)));
  const area = (e.Ma / Mj) * ((1 + ((g - 1) / 2) * Mj * Mj) / (1 + ((g - 1) / 2) * e.Ma ** 2)) ** ((g + 1) / (2 * (g - 1))), Rj = r.geo.Re * sqrt(area);
  return { Mj, Rj, cell: 1.306 * 2 * Rj * sqrt(Mj * Mj - 1), turn: (nu(Mj, g) - nu(e.Ma, g)) * (180 / PI), ratio: pe / max(pa, 1e-9), sep };
}
const LOOK = { rp1: ['#ff7a1c', '#ffe6a0', 1], ch4: ['#4c63ff', '#ffc9a8', 0.62], lh2: ['#3c78ff', '#ffcdb8', 0.32] };
export class Plume {
  constructor() {
    this.u = { Re: { value: 1 }, Rj: { value: 1 }, cell: { value: 1 }, len: { value: 1 }, k: { value: 0 }, t: { value: 0 }, dia: { value: 1 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, a: { value: 1 }, under: { value: 0 } };
    const g = new THREE.CylinderGeometry(1, 1, 1, 48, 160, true).translate(0, -0.5, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `uniform float Re,Rj,cell,len,k; varying float s; varying vec3 n,w; varying float R;
        void main(){ s=-position.y*len; float f=1.-exp(-s/(max(Rj,Re)*2.2)); R=mix(Re*.985,Rj,f); R*=1.+.05*sin(s/cell*6.2832)*exp(-s/(cell*4.)); R+=s*.035; R*=mix(.6,1.,smoothstep(0.,.5,k));
        vec4 p=modelMatrix*vec4(position.x*R,-s,position.z*R,1.); w=p.xyz; n=vec3(position.x,0.,position.z); gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `uniform float cell,len,k,t,dia,a,under; uniform vec3 c0,c1; varying float s; varying vec3 n,w; varying float R;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 v=normalize(vec3(cameraPosition.x-w.x,0.,cameraPosition.z-w.z)); float d=clamp(dot(normalize(n),v),0.,1.),q=sqrt(1.-d*d); vec3 side=normalize(vec3(v.z,0.,-v.x)); float x=q*sign(dot(n,side));
          float fade=pow(max(0.,1.-s/len),1.3), tur=no(vec2(x*4.,s/R*1.3-t*9.))*.6+no(vec2(x*10.,s/R*3.-t*16.))*.4, mixd=smoothstep(cell*.3,cell*2.5,s);
          float body=pow(d,2.4)*mix(1.,.35+1.25*tur,mixd), core=pow(d,5.)*(1.-.5*mixd*(1.-tur))*exp(-s/(len*.22));
          float c=fract(s/cell), tri=1.-abs(c*2.-1.), cr=exp(-s/(cell*3.))*dia, edge=abs(q-.62*(1.-tri)), spot=smoothstep(.42,0.,length(vec2(q*1.3,(c-1.)*2.4)))+smoothstep(.42,0.,length(vec2(q*1.3,c*2.4)))*step(cell*.5,s);
          float heat=core*.85+(smoothstep(.2,0.,edge)*.16*d+spot*1.1)*cr;
          vec3 col=(c0*body*.95+c1*heat*1.1)*fade*a*k*(.95+.05*no(vec2(t*30.,3.))); gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }` }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  set(r) {
    const j = jet(r), [a, b, s] = LOOK[r.d.fuel], u = this.u, Re = r.geo.Re, wide = min(j.Rj, Re * 5); u.Re.value = Re; u.Rj.value = wide; u.cell.value = min(j.cell, Re * 60); u.len.value = Re * 26 + wide * 4; u.c0.value.set(a); u.c1.value.set(b);
    u.a.value = s * min(1, 1.25 * (Re / wide) ** 1.1); u.dia.value = Math.max(0, 1 - max(0, Math.log10(max(j.ratio, 1e-3)) - 0.5) * 1.4); this.mesh.position.y = -r.geo.Ln; this.color = u.c0.value; this.power = s; return j;
  }
}
