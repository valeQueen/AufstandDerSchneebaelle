// Building blocks for everything that is drawn: merged low-poly models, snow puffs, traces, sky and light.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { G, camera, clamp, damp, lerp, onTick, rand, scene } from './core';

type V3 = THREE.Vector3;
export const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
export const fadeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, transparent: true, opacity: 0.28, depthWrite: false });
/** for mountains far away: no fog, no shadow */
export const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, fog: false });
/** brighter than white, so that windows, lamps and stars glow */
export const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4) });
/** cool light from the sky on the edges of everybody; shared by all characters */
export const rimU = { value: new THREE.Color(0xcfe6ff) };
export function soft<M extends THREE.MeshStandardMaterial>(m: M, rim = 0.5, edge = 0.22) {
  m.onBeforeCompile = (s) => {
    s.uniforms.rimC = rimU;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float f=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); diffuseColor.rgb*=mix(vec3(1.),vec3(.7,.8,1.),f*f*${edge.toFixed(2)}*2.); totalEmissiveRadiance+=rimC*pow(f,3.5)*smoothstep(-.2,.6,normal.y)*${rim.toFixed(2)}; }`);
  };
  m.customProgramCacheKey = () => `soft${rim}${edge}`; return m;
}
/** surface kinds: the shader paints a pattern, adds relief and sets the roughness. Add K.snowy for snow on everything that faces up. */
export const K = { plain: 0, wood: 1, knit: 2, quilt: 3, shingle: 4, stone: 5, snow: 6, bark: 7, metal: 8, ice: 9, plaster: 10, fur: 11, brick: 12, cloth: 13, needles: 14, gloss: 15, snowy: 32 } as const;
const SURF_COMMON = `varying float vKind; varying vec3 vLP; varying vec3 vLN; uniform float surfAO;
float kh1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float kn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(kh1(i),kh1(i+vec2(1.,0.)),f.x),mix(kh1(i+vec2(0.,1.)),kh1(i+vec2(1.,1.)),f.x),f.y); }
float kf(vec2 p){ return kn(p)*.55+kn(p*2.13)*.3+kn(p*4.37)*.15; }
float kaa(vec2 uv, float f){ return 1.-smoothstep(.3,.9,length(fwidth(uv))*f); }
vec3 kvor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=vec2(kh1(i+g),kh1(i+g+17.3)); float d=length(g+o-f); if(d<d1){ d2=d1; d1=d; id=kh1(i+g+3.7); } else if(d<d2) d2=d; } return vec3(d1,d2-d1,id); }
vec3 kbump(vec3 n, float h){ vec3 p=-vViewPosition; vec3 dpx=dFdx(p), dpy=dFdy(p); float dhx=dFdx(h), dhy=dFdy(h); vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); if(abs(det)<1e-12) return n; vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n-g); }
`, SURF_PATTERN = `
float kH=0., kR=-1., kSnow=0.;
{ float kk=vKind; float snowy=step(31.5,kk); int k=int(mod(kk,32.)+.5); vec3 p=vLP, n=normalize(vLN), an=abs(n);
  vec2 uv=an.y>max(an.x,an.z)?p.xz:(an.x>an.z?p.zy:p.xy); vec3 col=vec3(1.); float mx=max(an.x,max(an.y,an.z)), md=an.x+an.y+an.z-mx-min(an.x,min(an.y,an.z)), kw=smoothstep(0.,.12,mx-md);
  if(k==1){ float f=fract(uv.y*5.), row=floor(uv.y*5.), a=kaa(uv,5.); float seam=smoothstep(0.,.08,f)*smoothstep(1.,.92,f); float gr=kn(vec2(uv.x*2.+row*3.1,uv.y*45.)); col=vec3(mix(1.,(.8+.2*kh1(vec2(row,3.)))*(.86+.14*gr)*mix(.6,1.,seam),a)); kH=(seam*.012+gr*.002)*a; kR=.8; }
  else if(k==2){ vec2 q=uv*vec2(14.,20.); float v=abs(fract(q.x)-.5)*2.; float st=sin(fract(q.y+v*.5)*3.14159); float a=kaa(uv,20.); col=vec3(mix(1.,.76+.24*st,a)); kH=st*.006*a; kR=1.; }
  else if(k==3){ float s=sin(fract(p.y*8.)*3.14159); float a=kaa(p.xy,8.); col=vec3(mix(1.,.8+.2*s,a)); kH=s*.014*a; kR=.55; }
  else if(k==4){ float r=p.y*7., f=fract(r), row=floor(r); float u=(an.x>an.z?p.z:p.x)*5.+row*.5; float t=fract(u); float gap=smoothstep(0.,.07,min(t,1.-t)); float a=kaa(vec2(u/5.,r/7.),7.); col=vec3(mix(1.,(.72+.28*f)*mix(.7,1.,gap)*(.88+.12*kh1(vec2(row,floor(u)))),a)); kH=f*.02*gap*a; kR=.85; }
  else if(k==5){ vec3 v=kvor(uv*2.5); float m=smoothstep(.02,.13,v.y); float a=kaa(uv,2.5); col=vec3(mix(1.,mix(.55,1.,m)*(.78+.3*v.z)*(.9+.1*kn(uv*12.)),a)); kH=(m*.03+kn(uv*9.)*.006)*a; kR=.95; }
  else if(k==6){ col=vec3(.96+.06*kn(uv*2.)); kR=1.; }
  else if(k==7){ float g=kn(vec2(uv.x*9.,uv.y*1.3)), g2=kn(vec2(uv.x*23.,uv.y*2.5)); float a=kaa(uv,23.); col=vec3(mix(1.,.62+.25*g+.2*g2,a)); kH=(g*.02+g2*.008)*a; kR=1.; }
  else if(k==8){ col=vec3(.96+.06*kn(uv*30.)); kR=.32; }
  else if(k==9){ vec3 v=kvor(uv*1.6); float c=1.-smoothstep(0.,.05,v.y); col=vec3(.95+.08*kn(uv*3.))+c*.18; kH=-c*.004; kR=.1; }
  else if(k==10){ float a=kaa(uv,9.); col=vec3(mix(1.,.93+.1*kf(uv*5.),a)); kH=kf(uv*9.)*.004*a; kR=.95; }
  else if(k==11){ float a=kaa(uv,30.); float s=kn(vec2(uv.x*30.,uv.y*6.)); col=vec3(mix(1.,.84+.2*s,a)); kH=s*.004*a; kR=1.; }
  else if(k==12){ vec2 q=uv*vec2(4.,9.); q.x+=step(1.,mod(floor(q.y),2.))*.5; vec2 f=fract(q); float m=smoothstep(0.,.06,f.x)*smoothstep(1.,.94,f.x)*smoothstep(0.,.1,f.y)*smoothstep(1.,.9,f.y); float a=kaa(uv,9.); col=vec3(mix(1.,mix(.62,1.,m)*(.85+.2*kh1(floor(q))),a)); kH=m*.012*a; kR=.9; }
  else if(k==13){ float a=kaa(uv,90.); col=vec3(mix(1.,.93+.07*sin(uv.x*90.)*sin(uv.y*90.),a)); kR=.95; }
  else if(k==14){ float a=kaa(uv,16.); float s=kn(vec2(uv.x*16.,uv.y*5.)); col=vec3(mix(1.,.76+.32*s,a))*(.82+.18*smoothstep(-.3,.8,n.y)); kH=s*.016*a; kR=.9; }
  else if(k==15){ kR=.18; }
  kH*=kw; diffuseColor.rgb*=col;
  if(snowy>.5){ float s=smoothstep(.42,.72,n.y+(kn(p.xz*2.7)-.5)*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.97,1.),s); kSnow=s; }
  if(surfAO>0.) diffuseColor.rgb*=mix(1.-.32*surfAO,1.,smoothstep(0.,.9,p.y));
}
`;
/** adds the surface kinds to a material that draws Builder models; ao darkens what is close to the ground */
export function surface<M extends THREE.MeshStandardMaterial>(m: M, ao = 0) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); s.uniforms.surfAO = { value: ao };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vKind; varying vec3 vLP; varying vec3 vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind=kind; vLP=position; vLN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SURF_COMMON).replace('#include <color_fragment>', '#include <color_fragment>\n' + SURF_PATTERN)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(kR>=0.) roughnessFactor=kR; roughnessFactor=mix(roughnessFactor,1.,kSnow);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(kH!=0.) normal=kbump(normal,kH*(1.-kSnow)); ');
  };
  m.customProgramCacheKey = () => `${key}|surf${ao}`; return m;
}
surface(solidMat, 1); surface(fadeMat, 1);
export const charMat = surface(soft(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })));
/** characters get the soft edge light instead of the plain world material */
export const asChar = <T extends THREE.Object3D>(o: T): T => { o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.material === solidMat) m.material = charMat; }); return o; };
// ---- a soft dark spot under everybody's feet, Nintendo style, so you always see where somebody stands
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMat = new THREE.MeshBasicMaterial({ color: 0x2b3a78, alphaMap: blobTex, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
export const blob = () => { const m = new THREE.Mesh(blobGeo, blobMat); m.renderOrder = 1; return m; };
export const C = { snow: 0xf4f9ff, snowShade: 0xd6e6f8, wood: 0x8a5a3a, darkWood: 0x5c3a28, pine: 0x2f6b55, pine2: 0x3d8064, stone: 0x8c98ac, ice: 0x9fdcf5, red: 0xd8433f, gold: 0xffc940, glow: 0xffd88a, black: 0x1d2230, carrot: 0xff8a2b };

export interface Put { rx?: number; ry?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number; glow?: boolean; /** surface kind, see K */ k?: number }
/** smooth 3D value noise for shaping geometry (same result every time) */
export function noise3(x: number, y: number, z: number) {
  const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v), l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
/** Collects coloured primitives and melts them into at most two meshes. */
export class Builder {
  solid: THREE.BufferGeometry[] = []; glow: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, o: Put = {}) {
    g = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = o.s ?? 1;
    m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)), new THREE.Vector3(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? 1)));
    g.applyMatrix4(m4);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(n).fill(o.k ?? 0), 1));
    (o.glow ? this.glow : this.solid).push(g);
    return this;
  }
  box(c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0, o?: Put) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); }
  ball(c: number, r: number, x = 0, y = 0, z = 0, o?: Put, seg = 22) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), c, x, y, z, o); }
  cyl(c: number, r1: number, r2: number, h: number, x = 0, y = 0, z = 0, o?: Put, seg = 18) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), c, x, y, z, o); }
  cone(c: number, r: number, h: number, x = 0, y = 0, z = 0, o?: Put, seg = 16) { return this.add(new THREE.ConeGeometry(r, h, seg), c, x, y, z, o); }
  ring(c: number, r: number, tube: number, x = 0, y = 0, z = 0, o?: Put, seg = 28, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, tube, 10, seg, arc), c, x, y, z, o); }
  /** a box with round edges: catches the light like a real thing */
  rbox(c: number, w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, o?: Put) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), c, x, y, z, o); }
  capsule(c: number, r: number, len: number, x = 0, y = 0, z = 0, o?: Put) { return this.add(new THREE.CapsuleGeometry(r, len, 5, 14), c, x, y, z, o); }
  /** a lumpy ball (snow heaps, rocks, bushes): lump is how uneven, seed picks the shape */
  blob(c: number, r: number, x = 0, y = 0, z = 0, o?: Put, lump = 0.18, seed = 1, seg = 20) {
    let g: THREE.BufferGeometry = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g); const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1.6 / r, n = noise3(v.x * k + seed * 7.1, v.y * k + seed * 3.3, v.z * k) * 0.7 + noise3(v.x * k * 2.3, v.y * k * 2.3 + seed, v.z * k * 2.3) * 0.3; v.multiplyScalar(1 + (n - 0.5) * 2 * lump); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return this.add(g, c, x, y, z, o);
  }
  /** turned shapes (vases, lamp posts, carrots): points are [radius, height] from bottom to top */
  lathe(c: number, pts: [number, number][], x = 0, y = 0, z = 0, o?: Put, seg = 20) { return this.add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), seg), c, x, y, z, o); }
  /** a round tube along smooth points (garlands, scarves, branches) */
  tube(c: number, pts: [number, number, number][], r: number, x = 0, y = 0, z = 0, o?: Put, closed = false, seg = 0) { const cu = new THREE.CatmullRomCurve3(pts.map(([a, b, d]) => new THREE.Vector3(a, b, d)), closed); return this.add(new THREE.TubeGeometry(cu, seg || pts.length * 8, r, 8, closed), c, x, y, z, o); }
  /** a flat outline pushed out to a given depth, with soft edges */
  shape(c: number, pts: [number, number][], depth: number, x = 0, y = 0, z = 0, o?: Put, bevel = 0.03) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 }); g.translate(0, 0, -depth / 2); return this.add(g, c, x, y, z, o); }
  /** gable roof: w wide, h high, d deep, ridge runs along z */
  roof(c: number, w: number, h: number, d: number, x = 0, y = 0, z = 0, o?: Put) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
    return this.add(g, c, x, y, z, o);
  }
  build(shadow = true) {
    const out = new THREE.Group();
    if (this.solid.length) { const m = new THREE.Mesh(mergeGeometries(this.solid), solidMat); m.castShadow = shadow; m.receiveShadow = true; out.add(m); }
    if (this.glow.length) out.add(new THREE.Mesh(mergeGeometries(this.glow), glowMat));
    return out;
  }
}

// ---- snow puffs, sparks and confetti
const MAXP = 420;
const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0x8899aa, emissiveIntensity: 0.35 }), MAXP);
puffs.frustumCulled = false; scene.add(puffs);
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; r: number; g: number }
const ps: P[] = Array.from({ length: MAXP }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, r: 0, g: 0 }));
let pi = 0; const pc = new THREE.Color(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
for (let i = 0; i < MAXP; i++) { puffs.setMatrixAt(i, zero); puffs.setColorAt(i, pc.set(0xffffff)); }
export function burst(p: { x: number; y: number; z: number }, n = 12, o: { color?: number | number[]; v?: number; size?: number; up?: number; life?: number; g?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const s = ps[pi], a = rand(Math.PI * 2), v = (o.v ?? 3) * rand(0.4, 1);
    Object.assign(s, { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (o.up ?? 3) * rand(0.3, 1), max: (o.life ?? 0.7) * rand(0.6, 1.2), r: (o.size ?? 0.16) * rand(0.5, 1.2), g: o.g ?? 9 });
    s.life = s.max;
    const c = Array.isArray(o.color) ? o.color[i % o.color.length] : o.color ?? 0xffffff;
    puffs.setColorAt(pi, pc.set(c)); pi = (pi + 1) % MAXP;
  }
  puffs.instanceColor!.needsUpdate = true;
}
onTick((dt) => {
  for (let i = 0; i < MAXP; i++) {
    const s = ps[i]; if (s.life <= 0) continue;
    s.life -= dt; s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    const k = s.life <= 0 ? 0 : s.r * Math.min(1, (s.life / s.max) * 2);
    m4.makeScale(k, k, k).setPosition(s.x, s.y, s.z); puffs.setMatrixAt(i, m4);
  }
  puffs.instanceMatrix.needsUpdate = true;
});

// ---- a white ring that pops where something hits
const rings: { m: THREE.Mesh; t: number; s: number }[] = [], ringGeo = new THREE.RingGeometry(0.62, 1, 32);
export function impact(p: { x: number; y: number; z: number }, color = 0xffffff, s = 1) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.set(p.x, p.y, p.z); m.renderOrder = 2; scene.add(m); rings.push({ m, t: 0, s });
}
onTick((dt) => { for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt / 0.24; const k = 1 - (1 - Math.min(1, r.t)) ** 3; r.m.scale.setScalar(0.15 + k * 0.85 * r.s); r.m.quaternion.copy(camera.quaternion); (r.m.material as THREE.MeshBasicMaterial).opacity = 1 - r.t * r.t; if (r.t >= 1) { scene.remove(r.m); (r.m.material as THREE.Material).dispose(); rings.splice(i, 1); } } });

// ---- traces in the snow
const MAXT = 700;
const traces = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fa3d4, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), MAXT);
traces.frustumCulled = false; scene.add(traces);
for (let i = 0; i < MAXT; i++) traces.setMatrixAt(i, zero);
let ti = 0; const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3();
let heightAt: (x: number, z: number) => number = () => 0;
export const setHeight = (f: typeof heightAt) => { heightAt = f; for (let i = 0; i < MAXT; i++) traces.setMatrixAt(i, zero); traces.instanceMatrix.needsUpdate = true; };
export const H = (x: number, z: number) => heightAt(x, z);
export function trace(x: number, z: number, r: number, long = 1, yaw = 0) {
  const d = 0.3, y = H(x, z);
  nrm.set(H(x - d, z) - H(x + d, z), 2 * d, H(x, z - d) - H(x, z + d)).normalize();
  q.setFromUnitVectors(up, nrm).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw));
  m4.compose(new THREE.Vector3(x, y + 0.03, z), q, new THREE.Vector3(r, 1, r * long));
  traces.setMatrixAt(ti, m4); ti = (ti + 1) % MAXT; traces.instanceMatrix.needsUpdate = true;
}

// ---- warning circles on the ground
export function warnCircle(x: number, z: number, r: number, s: number, color = 0xff4a5e) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), mat);
  const edge = new THREE.Mesh(new THREE.RingGeometry(r * 0.93, r, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  g.add(fill, edge); g.position.set(x, H(x, z) + 0.06, z); scene.add(g);
  let t = 0;
  const off = onTick((dt) => { t += dt; const k = clamp(t / s); fill.scale.set(k, 1, k); if (t >= s) kill(); });
  const kill = () => { off(); scene.remove(g); fill.geometry.dispose(); edge.geometry.dispose(); mat.dispose(); };
  return { g, kill };
}

// ---- falling snow around the camera
const FLAKES = 1300, fpos = new Float32Array(FLAKES * 3), fgeo = new THREE.BufferGeometry();
for (let i = 0; i < FLAKES; i++) { fpos[i * 3] = rand(60); fpos[i * 3 + 1] = rand(30); fpos[i * 3 + 2] = rand(60); }
fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
const flakeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, px: { value: 1 } },
  vertexShader: `uniform float t; uniform vec3 c; uniform float px; varying float a;
    void main(){ vec3 p=position; float id=fract(p.x*7.13+p.z*3.7);
      p.y-=t*(1.2+id*1.6); p.x+=sin(t*.7+id*20.)*.8+t*.4; p.z+=cos(t*.5+id*31.)*.6;
      vec3 b=vec3(60.,30.,60.); p=mod(p-c+b*.5,b)+c-b*.5; vec4 v=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v; gl_PointSize=px*(.05+id*.07)/max(1.,-v.z); a=smoothstep(45.,20.,-v.z)*smoothstep(1.,4.,-v.z); }`,
  fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,d)*a*.85); }',
});
const flakes = new THREE.Points(fgeo, flakeMat); flakes.frustumCulled = false; scene.add(flakes);

// ---- sky, sun and the time of day
export interface Mood { top: number; low: number; sun: number; sunI: number; hemi: number; ground: number; hemiI: number; dir: [number, number, number]; stars: number; aurora: number }
export const MOODS: Record<string, Mood> = {
  morning: { top: 0x5aa9e6, low: 0xdff1ff, sun: 0xfff0d2, sunI: 2.5, hemi: 0xcfe6ff, ground: 0xa9c4ea, hemiI: 2.3, dir: [-0.6, 1, 0.55], stars: 0, aurora: 0 },
  noon: { top: 0x3f97e8, low: 0xd2ecff, sun: 0xfff8ec, sunI: 2.6, hemi: 0xd4e9ff, ground: 0xa8c6ee, hemiI: 2.35, dir: [0.45, 0.95, 0.65], stars: 0, aurora: 0 },
  gold: { top: 0x6d7fd0, low: 0xffd9b0, sun: 0xffc27a, sunI: 2.7, hemi: 0xd9d2ff, ground: 0x9aa3e0, hemiI: 2.0, dir: [0.9, 0.75, 0.5], stars: 0, aurora: 0 },
  dusk: { top: 0x343a86, low: 0xf2a0a8, sun: 0xff9d8a, sunI: 2.1, hemi: 0xb7b0f2, ground: 0x7f86d0, hemiI: 2.0, dir: [0.9, 0.6, 0.35], stars: 0.35, aurora: 0.2 },
  night: { top: 0x0f1746, low: 0x4a5fae, sun: 0xbcd0ff, sunI: 1.9, hemi: 0x8fa4ea, ground: 0x5565b4, hemiI: 2.1, dir: [-0.5, 1, 0.5], stars: 1, aurora: 1 },
};
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 0 }, aurora: { value: 0 }, t: { value: 0 }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform vec3 top,low,sunD,sunC; uniform float stars,aurora,t; varying vec3 d;
    float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n2(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float s=0.,a=.5; for(int i=0;i<5;i++){s+=n2(p)*a; p=p*2.03+vec2(1.7,9.2); a*=.5;} return s;}
    void main(){ vec3 n=normalize(d); float y=clamp(n.y,0.,1.); vec3 c=mix(low,top,pow(y,.55));
      float sd=max(dot(n,normalize(sunD)),0.); c+=sunC*(pow(sd,8.)*.16+pow(sd,90.)*.35)*(1.-stars*.6);
      vec3 cell=floor(n*90.); float s=step(.9965,h(cell))*smoothstep(.62,.0,length(fract(n*90.)-.5)); c+=s*stars*smoothstep(.03,.3,y)*(.6+.4*sin(t*2.+h(cell)*90.));
      float a=atan(n.x,-n.z); float w=sin(a*5.+t*.15)*.06+sin(a*11.-t*.2)*.03; float b=exp(-pow((y-.34-w)*9.,2.))*(.55+.45*sin(a*38.+t*.6+sin(a*9.)*3.));
      c+=aurora*b*mix(vec3(.15,.95,.6),vec3(.55,.3,1.),clamp((y-.28)*5.,0.,1.))*.6;
      vec2 uv=n.xz/(n.y*.9+.1)*.85+vec2(t*.006,0.); float c1=fbm(uv), c2=fbm(uv+normalize(sunD.xz+.001)*.12);
      float dens=smoothstep(.5,.68,c1)*smoothstep(.0,.16,n.y)*(1.-smoothstep(.55,.9,n.y));
      vec3 shade=mix(mix(low,top,.4)*.82,low,.3), lit=mix(low,vec3(1.),.6)+sunC*.25; vec3 cc=mix(shade,lit,clamp((c1-c2)*5.+.55,0.,1.));
      cc+=sunC*pow(sd,6.)*.5*(1.-smoothstep(.55,.8,c1)); c=mix(c,cc,dens*(1.-stars*.45));
      float md=dot(n,normalize(vec3(-.35,.45,-.8))); c+=stars*(smoothstep(.9994,.9997,md)*vec3(1.4,1.35,1.2)+pow(max(md,0.),60.)*vec3(.12,.14,.22));
      gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
    }`.replace('; #include', ';\n#include'),
}));
sky.frustumCulled = false; scene.add(sky);
export const sun = new THREE.DirectionalLight(0xffffff, 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.6; sun.shadow.intensity = 0.9;
const hemi = new THREE.HemisphereLight(0xffffff, 0xaaccff, 1); scene.add(sun, sun.target, hemi);
scene.fog = new THREE.Fog(0xffffff, 55, 190);
let mood: Mood = MOODS.morning; const sunDir = new THREE.Vector3(...mood.dir).normalize(); let first = true;
const cc = new THREE.Color();
export const nowMood = { name: 'morning' };
/** overall light: less flat sky light and more sun gives the snow shape */
export const LIGHT = { sun: 1.15, hemi: 0.66 };
export const setMood = (name: keyof typeof MOODS, instant = false) => { nowMood.name = name as string; mood = MOODS[name]; if (instant) first = true; };
export function updateSky(dt: number, focus: V3, span: number) {
  const k = first ? 1 : 1 - Math.exp(-1.1 * dt); first = false;
  skyU.top.value.lerp(cc.set(mood.top), k); skyU.low.value.lerp(cc.set(mood.low), k);
  skyU.stars.value = lerp(skyU.stars.value, mood.stars, k); skyU.aurora.value = lerp(skyU.aurora.value, mood.aurora, k); skyU.t.value = G.time;
  sun.color.lerp(cc.set(mood.sun), k); sun.intensity = lerp(sun.intensity, mood.sunI * LIGHT.sun, k);
  hemi.color.lerp(cc.set(mood.hemi), k); hemi.groundColor.lerp(cc.set(mood.ground), k); hemi.intensity = lerp(hemi.intensity, mood.hemiI * LIGHT.hemi, k);
  (scene.fog as THREE.Fog).color.copy(skyU.low.value); rimU.value.copy(hemi.color).multiplyScalar(0.9);
  sunDir.lerp(new THREE.Vector3(...mood.dir).normalize(), k).normalize();
  // the shadow map moves in whole texels, otherwise shadows crawl
  const step = (span * 2) / 2048, fx = Math.round(focus.x / step) * step, fz = Math.round(focus.z / step) * step;
  sun.target.position.set(fx, focus.y, fz); sun.position.set(fx, focus.y, fz).addScaledVector(sunDir, 60);
  const c = sun.shadow.camera; if (Math.abs(c.right - span) > 0.5) { c.left = c.bottom = -span; c.right = c.top = span; c.near = 1; c.far = 140; c.updateProjectionMatrix(); }
  skyU.sunD.value.copy(sunDir); skyU.sunC.value.copy(sun.color);
  sky.position.copy(camera.position); flakeMat.uniforms.t.value = G.time; flakeMat.uniforms.c.value.copy(camera.position);
  flakeMat.uniforms.px.value = window.innerHeight * 1.6 * Math.min(2, devicePixelRatio);
}

// ---- camera
export const cam = {
  focus: new THREE.Vector3(), dist: 13, pitch: 0.72, yaw: 0, k: 4,
  to: { x: 0, y: 1, z: 0, dist: 13, pitch: 0.72, yaw: 0 },
  snap() { const o = cam.to; cam.focus.set(o.x, o.y, o.z); cam.dist = o.dist; cam.pitch = o.pitch; cam.yaw = o.yaw; },
};
export function updateCamera(dt: number) {
  const o = cam.to, k = cam.k;
  cam.focus.set(damp(cam.focus.x, o.x, k, dt), damp(cam.focus.y, o.y, k, dt), damp(cam.focus.z, o.z, k, dt));
  cam.dist = damp(cam.dist, o.dist, k * 0.6, dt); cam.pitch = damp(cam.pitch, o.pitch, k * 0.6, dt); cam.yaw = damp(cam.yaw, o.yaw, k * 0.6, dt);
  // narrow (upright) windows need more distance
  const d = cam.dist * (camera.aspect < 1.3 ? lerp(1.35, 1, clamp((camera.aspect - 0.5) / 0.8)) : 1), cp = Math.cos(cam.pitch) * d;
  camera.position.set(cam.focus.x + Math.sin(cam.yaw) * cp, cam.focus.y + Math.sin(cam.pitch) * d, cam.focus.z + Math.cos(cam.yaw) * cp);
  camera.lookAt(cam.focus);
  // shaking with smooth waves instead of random jumps, and the picture tilts a little
  if (G.shake > 0.001) { const t = performance.now() * 0.001 * 26, s = Math.min(1.2, G.shake); camera.position.x += (Math.sin(t * 1.13) + Math.sin(t * 2.71 + 1.3) * 0.6) * s * 0.6; camera.position.y += (Math.sin(t * 1.57 + 0.4) + Math.sin(t * 3.1 + 2.1) * 0.5) * s * 0.6; camera.rotateZ((Math.sin(t * 0.93 + 0.7) + Math.sin(t * 2.2) * 0.4) * s * 0.035); G.shake *= Math.exp(-7 * dt); if (G.shake < 0.002) G.shake = 0; }
}
