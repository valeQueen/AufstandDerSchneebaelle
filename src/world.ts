// The three places of the game: the valley with the village, the slope and the summit.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, lerp, onTick, rng, scene, smooth } from './core';
import { Builder, C, K, fadeMat, glowMat, noise3, setHeight, solidMat, surface, type Put } from './gfx';
import { climbDecor, farForest, summitFar, tree, valleyDecor, valleyMountains } from './nature';

export interface Solid { x: number; z: number; r?: number; hw?: number; hd?: number; h: number; off?: boolean }
export interface Area { name: string; group: THREE.Group; height: (x: number, z: number) => number; solids: Solid[]; clampPos: (p: { x: number; z: number }) => void; fades: { x: number; z: number; w: number; d: number; mesh: THREE.Mesh }[] }
export let area: Area;
const areas: Record<string, Area> = {};
export const PLACES = { start: { x: 0, z: 43 }, ball: { x: 1.5, z: 35.5 }, square: { x: 0, z: 4 }, contest: { x: 21, z: 15 }, fort: { x: -36, z: -32 }, lake: { x: 45, z: -8 }, gate: { x: 0, z: -50 } };
const { contest, fort, lake, gate } = PLACES;

// ---------- valley
const PATHS: [number, number, number, number][] = [[0, 46, 0, 4], [0, 4, 0, -56], [0, 6, 21, 15], [0, -4, 28, -8], [0, -10, -30, -27], [0, 14, -34, 12]];
const segD = (x: number, z: number, [a, b, c, d]: [number, number, number, number]) => { const dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - a - dx * t, z - b - dz * t); };
const pathD = (x: number, z: number) => Math.min(...PATHS.map((p) => segD(x + Math.sin(z * 0.2) * 0.9, z + Math.sin(x * 0.2) * 0.9, p)));
const flat = (x: number, z: number, p: { x: number; z: number }, r: number) => smooth((Math.hypot(x - p.x, z - p.z) - r) / 8);
function valley(x: number, z: number) {
  let h = (Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11) + Math.sin(x * 0.05 - z * 0.07) * 1.1) * 0.75;
  h *= flat(x, z, PLACES.square, 15) * flat(x, z, contest, 12) * flat(x, z, fort, 17) * flat(x, z, lake, 18) * flat(x, z, PLACES.start, 5) * flat(x, z, gate, 6) * smooth((pathD(x, z) + 1) / 7);
  // the rim rises all round, lower where the lane leaves to the north (soft, so no wall of snow appears beside it)
  return h + Math.min(11, Math.max(0, Math.hypot(x, z) - 62) ** 1.35 * 0.35) * (z < 0 ? lerp(0.35, 1, smooth((Math.abs(x) - 9) / 6)) : 1);
}
export const snowBump = { value: 1.1 };
const GROUND_COMMON = `varying vec3 vW; float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}
uniform float snowBump; float sdrift(vec2 p){ float w=sin(dot(p,vec2(.83,.55))*3.1+ns(p*.6)*5.)*.5+.5; return w*w*.045+ns(p*.32)*.5+ns(p*1.3)*.06; }
vec3 gvor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8., id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 o=vec2(hs(i+g),hs(i+g+17.3))*.8+.1; float d=length(g+o-f); if(d<d1){ d2=d1; d1=d; id=hs(i+g+3.7); } else if(d<d2) d2=d; } return vec3(d1,d2-d1,id); }
vec3 gbump(vec3 n, float h){ vec3 p=-vViewPosition; vec3 dpx=dFdx(p), dpy=dFdy(p); float dhx=dFdx(h), dhy=dFdy(h); vec3 r1=cross(dpy,n), r2=cross(n,dpx); float det=dot(dpx,r1); if(abs(det)<1e-12) return n; vec3 g=sign(det)*(dhx*r1+dhy*r2); return normalize(abs(det)*n-g); }`;
// old cobblestones peek through the trodden snow on the village square and its lanes
const COBBLES = `float cobH=0.;
if(vCob>.01){ vec2 cp=vW.xz*2.2; vec3 v=gvor(cp); float pm=vCob*smoothstep(.47,.68,ns(vW.xz*.3)*.55+ns(vW.xz*1.4)*.3+ns(vW.xz*4.)*.15);
  float st=smoothstep(.03,.15,v.y); vec3 sc=mix(vec3(.6,.6,.7),vec3(.76,.68,.64),v.z)*(.86+.16*ns(cp*5.));
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.84,.89,.97),sc,st*.9),pm*.8); cobH=pm*st*.02*(1.2-v.x); }`;
const snowGround = (cob = false) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (s) => { // little sparkles that twinkle when the camera moves
    s.uniforms.snowBump = snowBump;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + (cob ? ' attribute float cob; varying float vCob;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;' + (cob ? ' vCob=cob;' : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_COMMON + (cob ? '\nvarying float vCob;' : ''))
      // soft drifts and fine wind ripples: only the light changes, the ground stays flat
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p=vW.xz; float fd=smoothstep(70.,12.,distance(cameraPosition,vW))*snowBump; vec2 e=vec2(.05,0.); float h0=sdrift(p), hx=sdrift(p+e.xy), hz=sdrift(p+e.yx); normal=normalize(normal-(viewMatrix*vec4(hx-h0,0.,hz-h0,0.)).xyz/e.x*fd); }' + (cob ? '\nif(cobH>0.) normal=gbump(normal,cobH);' : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.955+.06*ns(vW.xz*1.7)+.03*ns(vW.xz*6.);\n' + (cob ? COBBLES : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 c=floor(vW.xz*9.); float r=hs(c); vec3 vd=normalize(cameraPosition-vW); float tw=pow(max(0.,sin(r*90.+dot(vd,vec3(37.,23.,41.))*1.5)),24.); totalEmissiveRadiance+=step(.93,r)*tw*smoothstep(.5,.1,length(fract(vW.xz*9.)-.5))*smoothstep(38.,10.,distance(cameraPosition,vW))*vec3(.75,.85,1.);');
  };
  m.customProgramCacheKey = () => 'snowGround' + cob; return m;
};
function groundMesh(w: number, d: number, seg: number, cx: number, cz: number, h: (x: number, z: number) => number, color: (x: number, z: number, c: THREE.Color) => void, cob?: (x: number, z: number) => number) {
  const g = new THREE.PlaneGeometry(w, d, seg, Math.round(seg * d / w)).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), cb = new Float32Array(p.count), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, h(x, z), z); color(x, z, c.set(0xf6faff)); c.toArray(col, i * 3); if (cob) cb[i] = cob(x, z); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (cob) g.setAttribute('cob', new THREE.BufferAttribute(cb, 1)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, snowGround(!!cob)); m.receiveShadow = true; return m;
}
const tmp = new THREE.Color();
/** glossy ice that seems lit from inside: pale cyan with deep blue cracks and a bright edge (only parts of kind ice change) */
const ICE_CODE = `float iceGlow=0.;
if(abs(mod(vKind,32.)-9.)<.5){ vec3 n0=normalize(vLN); float top=smoothstep(.4,.8,n0.y); vec3 v=kvor(vLP.xz*.42+3.1); float deep=(1.-smoothstep(0.,.045,v.y))*top; float m=kf(vLP.xz*.3+vLP.y);
  diffuseColor.rgb*=mix(vec3(.9,.98,1.),vec3(.58,.82,.98),mix(m,.8,1.-top));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.42,.78),deep*.75); iceGlow=(1.-top)*.6+deep*.5+.15;
  float fr=smoothstep(.56,.74,kf(vLP.xz*.16+7.)+kn(vLP.xz*1.3)*.12)*top; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.985,1.),fr*.88); iceGlow*=1.-fr*.7; kR=mix(kR,.85,fr); }`;
const iceMat = (() => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + ICE_CODE).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); totalEmissiveRadiance+=vec3(.42,.72,1.)*iceGlow*(.22+f*f*.9); }'); };
  m.customProgramCacheKey = () => 'iceWorld'; return surface(m, 0.4);
})();
const icy = <T extends THREE.Object3D>(o: T) => { (o.children[0] as THREE.Mesh).material = iceMat; return o; };

// ---------- shared pieces for the models
type P2 = [number, number]; type P3 = [number, number, number];
const PI = Math.PI, KS = K.snowy;
const STONE = 0xa9b0c2, STONE2 = 0x8b96ad, BEAM = 0x6e4630, WOOD = 0x9c6b45, PLANK = 0xc29466, IRON = 0x353d58, ICE = 0xc8eeff, GLASS = 0xffbd5e, LAMP = 0xffcf86, SNOW = C.snow, RED = 0xd8433f, GOLD = 0xffc940, NEEDLE = 0x2d6a4c, BRICK = 0xa85c4a, CREAM = 0xfbf6ec;
const LIGHTS = [0xff5a5a, 0xffd24a, 0x5ad1ff, 0x7be07a, 0xff8ad8];
const tint = (c: number, k: number) => tmp.set(c).multiplyScalar(k).getHex();
/** a rounded box with fewer faces than Builder.rbox, for the many small parts */
const rb = (b: Builder, c: number, w: number, h: number, d: number, r: number, x: number, y: number, z: number, o?: Put) => b.add(new RoundedBoxGeometry(w, h, d, 1, Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))), c, x, y, z, o);
/** a beam between two points of a wall that faces +z */
const beamXY = (b: Builder, c: number, x0: number, y0: number, x1: number, y1: number, t: number, d: number, z: number, o: Put = {}) => rb(b, c, Math.hypot(x1 - x0, y1 - y0), t, d, 0.02, (x0 + x1) / 2, (y0 + y1) / 2, z, { ...o, rz: Math.atan2(y1 - y0, x1 - x0) });
/** points of a string that hangs between a and b */
const sag = (a: P3, b: P3, drop: number, n = 8): P3[] => Array.from({ length: n + 1 }, (_, i): P3 => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - Math.sin(t * PI) * drop, lerp(a[2], b[2], t)]; });
/** a string of fairy lights hanging between the anchor points */
function fairy(b: Builder, anchors: P3[], drop: number, per = 3, r = 0.055, k0 = 0) {
  let k = k0;
  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i], c = anchors[i + 1]; b.tube(0x24402f, sag(a, c, drop), 0.012, 0, 0, 0, {}, false, 12);
    for (let j = 1; j <= per; j++) { const t = j / (per + 1); b.ball(LIGHTS[k++ % LIGHTS.length], r, lerp(a[0], c[0], t), lerp(a[1], c[1], t) - Math.sin(t * PI) * drop - r * 0.7, lerp(a[2], c[2], t), { glow: true }, 8); }
  }
}
/** a row of icicles hanging from an edge */
function icicles(b: Builder, x0: number, z0: number, x1: number, z1: number, y: number, n: number, seed: number, len = 0.4) {
  const q = rng(seed);
  for (let i = 0; i < n; i++) { const t = (i + 0.2 + q() * 0.6) / n, l = len * (0.3 + q() * q() * 1.2); b.cone(ICE, 0.03 + l * 0.09, l, lerp(x0, x1, t), y - l / 2, lerp(z0, z1, t), { rx: PI, k: K.ice }, 5); }
}
const starPts = (R: number, r: number, n = 5): P2[] => Array.from({ length: n * 2 }, (_, i): P2 => { const a = PI / 2 + i * PI / n, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k]; });
const heartPts = (s: number): P2[] => Array.from({ length: 30 }, (_, i): P2 => { const t = i / 30 * PI * 2; return [Math.sin(t) ** 3 * s, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 3) / 16 * s]; });
const archPts = (w: number, h: number): P2[] => { const r = w / 2, p: P2[] = [[-r, 0], [r, 0]]; for (let i = 0; i <= 12; i++) { const a = i / 12 * PI; p.push([Math.cos(a) * r, h - r + Math.sin(a) * r]); } return p; };
const scallop = (w: number, h: number): P2[] => { const p: P2[] = [[-w / 2, 0], [w / 2, 0], [w / 2, -h]]; for (let i = 1; i < 8; i++) { const a = -i / 8 * PI; p.push([Math.cos(a) * w / 2, -h + Math.sin(a) * w * 0.45]); } p.push([-w / 2, -h]); return p; };
const BANNER: P2[] = [[-0.45, 0], [0.45, 0], [0.45, -1.3], [0, -1.02], [-0.45, -1.3]];
const FLAG: P2[] = [[0, 0], [0.35, 0.06], [0.7, -0.02], [1, 0.05], [1, 0.55], [0.7, 0.62], [0.35, 0.54], [0, 0.6]];
/** a pointed crystal; it leans by rx/rz and grows from its foot at x, y, z */
function crystal(b: Builder, c: number, x: number, y: number, z: number, len: number, r: number, rx = 0, rz = 0, glow = false) {
  const dx = -Math.sin(rz), dy = Math.cos(rz) * Math.cos(rx), dz = Math.cos(rz) * Math.sin(rx), tip = r * 1.7, o: Put = { rx, rz, k: K.ice, glow };
  b.cyl(c, r * 0.86, r, len, x + dx * len / 2, y + dy * len / 2, z + dz * len / 2, o, 6).cone(c, r * 0.86, tip, x + dx * (len + tip / 2), y + dy * (len + tip / 2), z + dz * (len + tip / 2), o, 6);
}
/** one layer of a fir: a cone whose rim hangs down in soft clumps */
function tierSurf(w: number, h: number, lobes: number, droop: number, seed: number, a: number, t: number): P3 {
  const edge = 1 - t, c = Math.cos(a * lobes + seed), k = (1 - t) * (1 + 0.16 * c * edge + (noise3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, t * 3) - 0.5) * 0.3 * edge);
  return [Math.cos(a) * w * k, -h / 2 + t * h - droop * edge * edge * h * (0.75 + 0.35 * c), Math.sin(a) * w * k];
}
function tierGeo(w: number, h: number, lobes: number, droop: number, seed: number) {
  const g = new THREE.ConeGeometry(w, h, lobes * 4, 5, false), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const t = (v.y + h / 2) / h, rr = Math.hypot(v.x, v.z);
    if (rr < 1e-4) { if (t < 0.01) v.y += h * 0.3; p.setXYZ(i, v.x, v.y, v.z); continue; }
    const s = tierSurf(w, h, lobes, droop, seed, Math.atan2(v.z, v.x), t); p.setXYZ(i, s[0], s[1], s[2]);
  }
  g.computeVertexNormals(); return g;
}

// ---------- houses: a stone base, plaster walls with timber or a wooden chalet gable, thick snow on the roof
type Face = (u: number, v: number) => [number, number];
/** maps "along the wall" and "out of the wall" to house coordinates */
const face = (x0: number, z0: number, ry: number): Face => (u, v) => [x0 + u * Math.cos(ry) + v * Math.sin(ry), z0 - u * Math.sin(ry) + v * Math.cos(ry)];
function windowAt(b: Builder, f: Face, ry: number, u: number, y: number, ww: number, wh: number, o: { trim: number; shut?: number; box?: boolean; curtain?: number; seed: number }) {
  const at = (du: number, v: number) => f(u + du, v);
  let [x, z] = at(0, 0.04); rb(b, o.trim, ww + 0.18, wh + 0.18, 0.1, 0.04, x, y, z, { ry, k: K.wood });
  [x, z] = at(0, 0.095); b.box(GLASS, ww, wh, 0.02, x, y, z, { ry, glow: true });
  if (o.curtain !== undefined) { [x, z] = at(0, 0.112); for (const s of [-1, 1]) b.shape(o.curtain, [[s * ww / 2, wh / 2], [s * (ww / 2 - 0.24), wh / 2], [s * ww / 2, -wh * 0.22]], 0.01, x, y, z, { ry, k: K.cloth }, 0); }
  [x, z] = at(0, 0.12); rb(b, o.trim, 0.06, wh, 0.04, 0.015, x, y, z, { ry }); rb(b, o.trim, ww, 0.06, 0.04, 0.015, x, y + wh * 0.1, z, { ry });
  [x, z] = at(0, 0.12); rb(b, WOOD, ww + 0.36, 0.08, 0.26, 0.03, x, y - wh / 2 - 0.12, z, { ry, k: K.wood + KS });
  [x, z] = at(0, 0.07); rb(b, BEAM, ww + 0.32, 0.12, 0.14, 0.03, x, y + wh / 2 + 0.14, z, { ry, k: K.wood + KS });
  if (o.shut !== undefined) for (const s of [-1, 1]) {
    [x, z] = at(s * (ww / 2 + 0.23), 0.06); rb(b, o.shut, 0.3, wh + 0.12, 0.05, 0.02, x, y, z, { ry, k: K.wood });
    [x, z] = at(s * (ww / 2 + 0.23), 0.09); b.shape(tint(o.shut, 0.45), heartPts(0.065), 0.02, x, y + wh * 0.22, z, { ry }, 0);
  }
  if (o.box) {
    const q = rng(o.seed); [x, z] = at(0, 0.2); rb(b, tint(o.shut ?? WOOD, 0.75), ww + 0.1, 0.2, 0.2, 0.03, x, y - wh / 2 - 0.27, z, { ry, k: K.wood });
    for (let i = 0; i < 4; i++) { [x, z] = at(-ww / 2 + 0.08 + i * (ww - 0.16) / 3, 0.22); b.blob(NEEDLE, 0.14, x, y - wh / 2 - 0.13, z, { sy: 0.75, k: K.needles + KS }, 0.35, o.seed * 3 + i, 10); }
    for (let i = 0; i < 3; i++) { [x, z] = at(-ww / 2 + 0.2 + i * (ww - 0.4) / 2, 0.31); b.ball(RED, 0.035, x, y - wh / 2 - 0.09 + q() * 0.04, z, { k: K.gloss }, 8); }
  }
}
function door(b: Builder, fz: number, col: number, trim: number, seed: number) {
  const y0 = 0.6, dh = 1.72, yw = y0 + dh * 0.68;
  rb(b, trim, 1.3, dh + 0.16, 0.1, 0.04, 0, y0 + dh / 2 + 0.04, fz + 0.03, { k: K.wood });
  for (let i = 0; i < 4; i++) rb(b, tint(col, 0.9 + (i % 2) * 0.12), 0.235, dh, 0.07, 0.025, -0.375 + i * 0.25, y0 + dh / 2, fz + 0.1);
  for (const y of [y0 + 0.32, y0 + dh - 0.3]) rb(b, IRON, 0.6, 0.06, 0.03, 0.01, -0.18, y, fz + 0.145, { k: K.metal });
  b.ball(GOLD, 0.05, 0.36, y0 + 0.88, fz + 0.16, { k: K.gloss }, 10);
  // wreath with berries and a red bow
  b.ring(0x2f6b47, 0.19, 0.075, 0, yw, fz + 0.2, { k: K.needles + KS }, 20);
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.4; b.ball(RED, 0.035, Math.cos(a) * 0.19, yw + Math.sin(a) * 0.19, fz + 0.27, { k: K.gloss }, 8); }
  for (const s of [-1, 1]) b.ball(RED, 0.07, s * 0.07, yw - 0.19, fz + 0.27, { sx: 1.3, sz: 0.5, k: K.cloth }, 10).cyl(RED, 0.02, 0.03, 0.2, s * 0.06, yw - 0.32, fz + 0.27, { rz: s * 0.3, k: K.cloth }, 6);
  // a little roof over the door, with icicles
  const hy = y0 + dh + 0.3;
  rb(b, WOOD, 1.5, 0.07, 0.5, 0.02, 0, hy, fz + 0.26, { rx: 0.35, k: K.wood + KS });
  b.capsule(SNOW, 0.08, 1.15, 0, hy + 0.07, fz + 0.24, { rz: PI / 2, k: K.snow });
  for (const s of [-1, 1]) rb(b, WOOD, 0.07, 0.42, 0.07, 0.02, s * 0.62, hy - 0.2, fz + 0.17, { rx: -0.75, k: K.wood });
  icicles(b, -0.7, fz + 0.48, 0.7, fz + 0.48, hy - 0.08, 6, seed, 0.22);
  // stone steps
  rb(b, STONE, 1.5, 0.55, 0.4, 0.06, 0, -0.03, fz + 0.62, { k: K.stone + KS });
  rb(b, STONE, 1.3, 0.85, 0.35, 0.06, 0, 0.17, fz + 0.32, { k: K.stone + KS });
  // lantern beside the door
  rb(b, IRON, 0.04, 0.04, 0.24, 0.01, 0.8, 2.02, fz + 0.12, { k: K.metal });
  b.box(LAMP, 0.13, 0.19, 0.13, 0.8, 1.87, fz + 0.24, { glow: true }).cone(IRON, 0.13, 0.12, 0.8, 2.02, fz + 0.24, { ry: PI / 4, k: K.metal }, 4).box(IRON, 0.15, 0.025, 0.15, 0.8, 1.77, fz + 0.24, { k: K.metal });
}
const BALUSTER: P2[] = [[-0.065, 0], [0.065, 0], [0.04, 0.12], [0.075, 0.26], [0.06, 0.44], [-0.06, 0.44], [-0.075, 0.26], [-0.04, 0.12]];
interface HouseOpt { w: number; d: number; h: number; wall: number; door: number; roof: number; shut: number; style: number; seed: number }
function house(b: Builder, o: HouseOpt) {
  const { w, d, h, wall } = o, q = rng(o.seed), top = h + 0.2, rise = w * 0.46, ang = Math.atan2(rise, w / 2), fz = d / 2, chalet = o.style === 1, trim = CREAM;
  const yw = h * 0.55 + 0.2, front = face(0, fz, 0), beam = chalet ? WOOD : BEAM;
  // stone base, walls and the gable
  rb(b, STONE, w + 0.36, 1.0, d + 0.36, 0.1, 0, 0.1, 0, { k: K.stone + KS });
  b.box(wall, w, top - 0.5, d, 0, (top + 0.5) / 2, 0, { k: K.plaster });
  b.roof(chalet ? WOOD : wall, w, rise, d, 0, top, 0, { k: chalet ? K.wood : K.plaster });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(b, beam, 0.2, top - 0.5, 0.2, 0.03, sx * (w / 2 - 0.05), (top + 0.5) / 2, sz * (fz - 0.05), { k: K.wood });
  rb(b, beam, w + 0.12, 0.2, d + 0.12, 0.03, 0, top - 0.08, 0, { k: K.wood + KS });
  if (!chalet) {
    // half-timbering: sill, posts and braces on the sides, a timber frame in the gable
    rb(b, BEAM, w + 0.08, 0.16, d + 0.08, 0.03, 0, 0.64, 0, { k: K.wood });
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 0.03); rb(b, BEAM, 0.08, top - 0.7, 0.13, 0.02, x, (top + 0.7) / 2, 0.1, { k: K.wood });
      const z0 = fz - 0.2, z1 = 0.2, y0 = 0.72, y1 = top - 0.18; rb(b, BEAM, 0.08, Math.hypot(z1 - z0, y1 - y0), 0.13, 0.02, x, (y0 + y1) / 2, (z0 + z1) / 2, { rx: Math.atan2(z1 - z0, y1 - y0), k: K.wood });
    }
    const gz = fz + 0.03, yc = top + rise * 0.55, hc = (w / 2) * 0.45;
    rb(b, BEAM, hc * 2 - 0.05, 0.14, 0.08, 0.02, 0, yc, gz, { k: K.wood + KS });
    rb(b, BEAM, 0.13, rise * 0.45 - 0.15, 0.08, 0.02, 0, (yc + top + rise - 0.15) / 2, gz, { k: K.wood });
    for (const s of [-1, 1]) beamXY(b, BEAM, s * w * 0.34, top, s * w * 0.13, yc, 0.13, 0.08, gz, { k: K.wood });
    const yr = top + rise * 0.27; b.ring(trim, 0.3, 0.05, 0, yr, gz + 0.04, { k: K.wood }, 24).cyl(GLASS, 0.3, 0.3, 0.02, 0, yr, gz + 0.01, { rx: PI / 2, glow: true }, 20);
    rb(b, trim, 0.05, 0.6, 0.03, 0.01, 0, yr, gz + 0.05); rb(b, trim, 0.6, 0.05, 0.03, 0.01, 0, yr, gz + 0.05);
  } else {
    // a carved balcony under the wooden gable, with a window and fairy lights
    const bw = w * 0.64, bz = fz + 0.32, by = top + 0.02;
    rb(b, PLANK, bw, 0.1, 0.66, 0.03, 0, by, bz - 0.02, { k: K.wood + KS });
    for (const s of [-1, 1]) rb(b, WOOD, 0.09, 0.55, 0.09, 0.02, s * (bw / 2 - 0.25), by - 0.25, fz + 0.18, { rx: 0.65, k: K.wood });
    const n = Math.round(bw / 0.17); for (let i = 0; i <= n; i++) b.shape(PLANK, BALUSTER, 0.03, -bw / 2 + 0.05 + i * (bw - 0.1) / n, by + 0.05, bz + 0.28, { k: K.wood }, 0.01);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.shape(PLANK, BALUSTER, 0.03, s * (bw / 2 - 0.03), by + 0.05, fz + 0.1 + i * 0.17, { ry: PI / 2, k: K.wood }, 0.01);
    rb(b, WOOD, bw + 0.08, 0.07, 0.1, 0.02, 0, by + 0.53, bz + 0.28, { k: K.wood + KS });
    for (const s of [-1, 1]) rb(b, WOOD, 0.07, 0.07, 0.62, 0.02, s * (bw / 2 - 0.03), by + 0.53, bz - 0.02, { k: K.wood + KS });
    windowAt(b, front, 0, 0, top + 0.7, 0.9, 0.72, { trim, curtain: 0xd8433f, seed: o.seed });
    fairy(b, Array.from({ length: 5 }, (_, i): P3 => [-bw / 2 + i * bw / 4, by + 0.55, bz + 0.33]), 0.09, 3, 0.05, 2);
    // a heart cut into the top of the gable
    b.shape(tint(WOOD, 0.55), heartPts(0.16), 0.03, 0, top + rise - 0.55, fz + 0.02, {}, 0);
  }
  // windows, door, chimney
  for (const s of [-1, 1]) windowAt(b, front, 0, s * w * 0.33, yw, 0.7, 0.86, { trim, shut: o.shut, box: true, curtain: chalet ? 0xfdf7ee : 0xd8433f, seed: o.seed * 5 + s });
  for (const s of [-1, 1]) windowAt(b, face(s * w / 2, 0, s * PI / 2), s * PI / 2, s * d * 0.24, yw, 0.7, 0.78, { trim, seed: o.seed * 7 + s });
  door(b, fz, o.door, trim, o.seed);
  for (let i = 0; i < 3; i++) b.blob(i % 2 ? STONE : STONE2, 0.3 - i * 0.02, (q() - 0.5) * 0.3, -0.1, fz + 1.2 + i * 0.62, { sy: 0.3, sx: 1.25, k: K.stone + KS }, 0.25, o.seed * 13 + i, 12);
  // the roof: tiles at the edges, a thick soft cushion of snow on top, icicles under the eaves
  const ov = 0.55, L = Math.hypot(w / 2, rise) + ov, D = d + 1, t = 0.22, ts = 0.34, yR = top + rise;
  for (const s of [-1, 1]) {
    const at = (sv: number, nv: number): P2 => [s * (Math.cos(ang) * sv + Math.sin(ang) * nv), yR - Math.sin(ang) * sv + Math.cos(ang) * nv], rz = -s * ang;
    let [x, y] = at((L - 0.1) / 2, t / 2); rb(b, o.roof, L + 0.1, t, D, 0.04, x, y, 0, { rz, k: K.shingle });
    [x, y] = at((L - 0.26) / 2, t + ts / 2 - 0.1); b.rbox(SNOW, L - 0.26, ts, D + 0.1, 0.16, x, y, 0, { rz, k: K.snow });
    for (const sz of [-1, 1]) { [x, y] = at((L - 0.1) / 2, -0.03); rb(b, trim, L + 0.04, 0.2, 0.07, 0.02, x, y, sz * (D / 2 - 0.05), { rz, k: K.wood }); }
    [x, y] = at(L - 0.03, -0.02); icicles(b, x, -D / 2 + 0.25, x, D / 2 - 0.25, y, 11, o.seed * 7 + s, 0.45);
    for (let i = 0; i < 4; i++) { [x, y] = at(L - 0.33, t + ts - 0.12); b.blob(SNOW, 0.26, x, y, -D / 2 + 0.5 + i * (D - 1) / 3 + (q() - 0.5) * 0.4, { sy: 0.6, k: K.snow }, 0.3, o.seed + i * 5 + s, 12); }
  }
  b.capsule(SNOW, 0.22, D - 0.4, 0, yR + t + 0.1, 0, { rx: PI / 2, k: K.snow });
  const cx = w * 0.27, cz = -d * 0.18, yr0 = top + rise * (1 - cx / (w / 2)), ch = yR + 1.2 - yr0, cy = yr0 - 0.3 + ch;
  rb(b, BRICK, 0.62, ch, 0.62, 0.04, cx, yr0 - 0.3 + ch / 2, cz, { k: K.brick });
  rb(b, STONE, 0.8, 0.14, 0.8, 0.04, cx, cy + 0.05, cz, { k: K.stone });
  b.blob(SNOW, 0.36, cx, cy + 0.16, cz, { sy: 0.45, k: K.snow }, 0.25, o.seed, 12).cyl(0xb0603e, 0.11, 0.13, 0.32, cx + 0.1, cy + 0.3, cz, { k: K.brick }, 10).cyl(0x2a2430, 0.08, 0.08, 0.02, cx + 0.1, cy + 0.46, cz, {}, 10);
  // fairy lights along the front gable
  const fl: P3[] = [];
  for (const s of [-1, 1]) for (let i = 0; i <= 4; i++) { if (s > 0 && i === 0) continue; const sv = (L - 0.15) * (s < 0 ? 1 - i / 4 : i / 4); fl.push([s * (Math.cos(ang) * sv - Math.sin(ang) * 0.15), yR - Math.sin(ang) * sv - Math.cos(ang) * 0.15, D / 2 - 0.02]); }
  fairy(b, fl, 0.12, 3, 0.055, o.seed);
  // snow heaped against the walls
  for (const [x, z, r] of [[-w / 2, fz, 0.55], [w / 2, fz, 0.6], [-w / 2, -fz, 0.8], [w / 2, -fz, 0.75], [-w / 2 - 0.1, -0.6, 0.5], [w / 2 + 0.1, 0.9, 0.45], [0.4, -fz - 0.1, 0.6]]) b.blob(SNOW, r, x, 0.02, z, { sy: 0.5, k: K.snow }, 0.3, o.seed * 11 + x * 3 + z, 14);
  // a woodpile under a little roof on one side, a fir in a pot by the door
  const side = o.seed % 2 ? 1 : -1, px = side * (w / 2 + 0.3), pz = fz * 0.42;
  for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - r; i++) { const z = pz + (i - (6 - r) / 2) * 0.23, y = 0.12 + r * 0.2; b.cyl(0x7a5236, 0.11, 0.11, 0.42, px, y, z, { rz: PI / 2, k: K.bark }, 10).cyl(0xdcb27a, 0.095, 0.095, 0.02, px + side * 0.21, y, z, { rz: PI / 2 }, 10); }
  for (const sz of [-1, 1]) rb(b, WOOD, 0.07, 1.0, 0.07, 0.02, px + side * 0.25, 0.5, pz + sz * 0.85, { k: K.wood });
  rb(b, WOOD, 0.65, 0.06, 2.0, 0.02, px, 1.05, pz, { rz: -side * 0.35, k: K.wood + KS });
  b.rbox(SNOW, 0.6, 0.12, 1.95, 0.06, px - side * 0.02, 1.12, pz, { rz: -side * 0.35, k: K.snow });
  const fx = -side * 1.05, fzz = fz + 0.38;
  b.lathe(0xb8613f, [[0.12, 0], [0.17, 0.28], [0.19, 0.3], [0.19, 0.34], [0, 0.34]], fx, 0, fzz, { k: K.plain }, 14);
  b.cone(NEEDLE, 0.26, 0.55, fx, 0.6, fzz, { k: K.needles + KS }, 10).cone(NEEDLE, 0.19, 0.45, fx, 0.88, fzz, { k: K.needles + KS }, 10).ball(GOLD, 0.05, fx, 1.13, fzz, { k: K.gloss }, 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.7; b.ball(LIGHTS[i], 0.035, fx + Math.cos(a) * 0.2, 0.55 + i * 0.1, fzz + Math.sin(a) * 0.2, { glow: true }, 6); }
}

// ---------- the village square: the big tree, stalls, lamps and all the little things
function xmasTree(b: Builder) {
  b.lathe(STONE, [[1.62, -0.3], [1.6, 0.25], [1.54, 0.4], [1.44, 0.48], [1.32, 0.44], [0, 0.42]], 0, 0, 0, { k: K.stone + KS }, 32);
  b.ring(SNOW, 1.34, 0.13, 0, 0.47, 0, { rx: PI / 2, k: K.snow }, 36).cyl(SNOW, 1.34, 1.34, 0.14, 0, 0.47, 0, { k: K.snow }, 32);
  b.lathe(0x6a4a35, [[0.36, 0.4], [0.3, 0.9], [0.26, 1.9]], 0, 0, 0, { k: K.bark }, 12);
  const q = rng(4), N = 6, orn = [0xd8333f, 0xffc23a, 0x3f7fe0, 0xe8eef8, 0xb04ad8];
  for (let i = 0; i < N; i++) {
    const f = i / N, tw = 2.8 * (1 - f * 0.76), th = 2.3 * (1 - f * 0.3), y = 1.05 + f * 6.25 + th / 2, lobes = 9 - Math.floor(i / 2), seed = i * 2.3, droop = 0.2;
    b.add(tierGeo(tw, th, lobes, droop, seed), i % 2 ? NEEDLE : 0x2a6448, 0, y, 0, { k: K.needles });
    const on = (a: number, t: number, out = 0.05): P3 => { const p = tierSurf(tw, th, lobes, droop, seed, a, t), rr = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + out / rr), y + p[1], p[2] * (1 + out / rr)]; };
    // a golden garland in swags, lights where it is fastened and baubles under the rim
    const n = 8 - Math.floor(i / 2), pts: P3[] = [], a0 = i * 0.9;
    for (let j = 0; j < n * 6; j++) { const a = a0 + j / (n * 6) * PI * 2, k = (j % 6) / 6; pts.push(on(a, 0.2 - Math.sin(k * PI) * 0.17, 0.06)); }
    b.tube(0xffd25a, pts, 0.026, 0, 0, 0, { k: K.metal }, true, n * 14);
    for (let j = 0; j < lobes; j++) { const aa = (PI * 2 * j - seed) / lobes, p = on(aa, 0.42, -0.04), sz = 0.16 + tw * 0.07; b.blob(SNOW, sz, p[0], p[1] + sz * 0.2, p[2], { sy: 0.38, k: K.snow }, 0.3, i * 20 + j, 10); }
    for (let j = 0; j < n; j++) {
      const a = a0 + j / n * PI * 2, p = on(a, 0.2, 0.09); b.ball(LIGHTS[(i + j) % 5], 0.085, p[0], p[1], p[2], { glow: true }, 10);
      const m = on(a + PI / n, 0.0, 0.0); b.cyl(0xe8e0c8, 0.006, 0.006, 0.16, m[0], m[1] - 0.08, m[2], {}, 4).ball(orn[(i * 3 + j) % 5], 0.17 - f * 0.05, m[0], m[1] - 0.28 + f * 0.04, m[2], { k: K.gloss }, 14).cyl(GOLD, 0.045, 0.045, 0.05, m[0], m[1] - 0.14, m[2], { k: K.metal }, 8);
    }
    for (let j = 0; j < 9 - i; j++) { const p = on(q() * PI * 2, 0.35 + q() * 0.4, 0.04); b.ball(j % 3 ? 0xfff0b0 : LIGHTS[j % 5], 0.06, p[0], p[1], p[2], { glow: true }, 8); }
  }
  b.cone(NEEDLE, 0.4, 1.2, 0, 8.05, 0, { k: K.needles }, 10).blob(SNOW, 0.2, 0, 7.75, 0, { sy: 0.5, k: K.snow }, 0.3, 77, 10);
  // presents under the tree
  const pc = [[0xd8433f, 0xffd24a], [0x3f7fe0, 0xffffff], [0x2fa36b, 0xd8433f], [0xffc940, 0xd8433f], [0xb05ad8, 0xffd24a], [0xffffff, 0x3f86e0], [0xff7a9a, 0xffffff], [0x3f86e0, 0xffc940]];
  pc.forEach(([c1, c2], i) => {
    const a = i / pc.length * PI * 2 + 0.3, r = 1.75 + (i % 2) * 0.3, s = 0.36 + q() * 0.24, x = Math.cos(a) * r, z = Math.sin(a) * r, ry = q() * 3, hh = s * (0.7 + q() * 0.4);
    rb(b, c1, s, hh, s, 0.04, x, hh / 2, z, { ry, k: K.cloth }); rb(b, c2, s + 0.012, hh + 0.012, 0.07, 0.01, x, hh / 2, z, { ry, k: K.cloth }); rb(b, c2, 0.07, hh + 0.012, s + 0.012, 0.01, x, hh / 2, z, { ry, k: K.cloth });
    for (const sd of [-1, 1]) b.ring(c2, 0.06, 0.022, x + Math.cos(ry) * sd * 0.06, hh + 0.05, z - Math.sin(ry) * sd * 0.06, { ry: ry + PI / 2, rz: sd * 0.5, k: K.cloth }, 12);
  });
}
const STAR = starPts(0.62, 0.27);
function stall(b: Builder, c1: number, kind: number) {
  const q = rng(kind + 11);
  rb(b, WOOD, 2.5, 0.9, 0.85, 0.04, 0, 0.45, 0.05, { k: K.wood });
  rb(b, c1, 2.3, 0.16, 0.03, 0.01, 0, 0.72, 0.49, { k: K.cloth }); for (let i = 0; i < 7; i++) b.ball(CREAM, 0.035, -1 + i * 0.333, 0.72, 0.51, {}, 8);
  rb(b, PLANK, 2.75, 0.09, 1.1, 0.03, 0, 0.95, 0.1, { k: K.wood });
  for (const s of [-1, 1]) { rb(b, BEAM, 0.12, 2.05, 0.12, 0.03, s * 1.27, 1.0, 0.55, { k: K.wood }); rb(b, BEAM, 0.12, 2.5, 0.12, 0.03, s * 1.27, 1.25, -0.48, { k: K.wood }); }
  rb(b, WOOD, 2.5, 1.35, 0.07, 0.02, 0, 1.65, -0.5, { k: K.wood }); rb(b, PLANK, 2.4, 0.06, 0.28, 0.02, 0, 1.6, -0.36, { k: K.wood });
  // striped canopy with a scalloped edge, snow on top, lights along the front
  const tilt = 0.3, n = 9, sw = 2.9 / n;
  for (let i = 0; i < n; i++) { const x = -1.45 + sw * (i + 0.5), c = i % 2 ? CREAM : c1; rb(b, c, sw + 0.004, 0.06, 1.62, 0.02, x, 2.33, 0.04, { rx: tilt, k: K.cloth }); b.shape(c, scallop(sw, 0.1), 0.025, x, 2.11, 0.83, { k: K.cloth }, 0.008); }
  b.rbox(SNOW, 2.98, 0.16, 0.85, 0.08, 0, 2.55, -0.31, { rx: tilt, k: K.snow });
  for (let i = 0; i < 6; i++) b.blob(SNOW, 0.19 + q() * 0.08, -1.25 + i * 0.5, 2.48, 0.05 + q() * 0.12, { sy: 0.45, k: K.snow }, 0.3, kind * 9 + i, 10);
  fairy(b, [[-1.42, 2.02, 0.88], [-0.47, 2.02, 0.88], [0.47, 2.02, 0.88], [1.42, 2.02, 0.88]], 0.12, 3, 0.05, kind);
  // a sign on top
  rb(b, CREAM, 1.3, 0.56, 0.05, 0.1, 0, 2.95, -0.62); rb(b, c1, 1.18, 0.44, 0.07, 0.08, 0, 2.95, -0.62, { k: K.cloth }); b.capsule(SNOW, 0.06, 1.15, 0, 3.24, -0.62, { rz: PI / 2, k: K.snow });
  for (const s of [-1, 1]) rb(b, BEAM, 0.06, 0.6, 0.06, 0.02, s * 0.5, 2.6, -0.66, { k: K.wood });
  b.ball(LAMP, 0.1, 0, 1.92, 0.4, { glow: true }, 12).cone(IRON, 0.12, 0.1, 0, 2.05, 0.4, { k: K.metal }, 10);
  if (kind === 0) { // gingerbread hearts
    b.shape(GOLD, heartPts(0.17), 0.03, 0, 2.93, -0.57, {}, 0.01);
    for (let i = 0; i < 5; i++) { const x = -1 + i * 0.5; b.shape(CREAM, heartPts(0.17), 0.025, x, 1.2, 0.32, { rx: -0.25 }, 0.01).shape(0xa8642e, heartPts(0.15), 0.04, x, 1.2, 0.34, { rx: -0.25 }, 0.01).ball(LIGHTS[i], 0.03, x, 1.2, 0.37, { k: K.gloss }, 8); }
    for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; b.cyl(0xeeeeee, 0.006, 0.006, 0.3, x, 1.93, 0.76, {}, 4).shape(0xa8642e, heartPts(0.11), 0.03, x, 1.78, 0.76, {}, 0.008).shape(CREAM, heartPts(0.06), 0.01, x, 1.78, 0.785, {}, 0); }
    for (let i = 0; i < 7; i++) b.shape(0xc98a4a, starPts(0.09, 0.045), 0.03, -1 + i * 0.33, 1.74, -0.36, { rx: -0.1 }, 0.008);
  } else if (kind === 1) { // shiny baubles
    b.shape(GOLD, STAR, 0.03, 0, 2.93, -0.57, { s: 0.3 }, 0.01);
    rb(b, PLANK, 1.0, 0.16, 0.5, 0.03, -0.5, 1.07, 0.2, { k: K.wood }); for (let i = 0; i < 10; i++) b.ball(LIGHTS[i % 5], 0.085, -0.88 + (i % 5) * 0.19, 1.2, 0.08 + Math.floor(i / 5) * 0.22, { k: K.gloss }, 12);
    b.cone(NEEDLE, 0.32, 0.75, 0.65, 1.38, 0.15, { k: K.needles + KS }, 12); for (let i = 0; i < 6; i++) { const a = i * 1.9; b.ball(LIGHTS[(i + 2) % 5], 0.045, 0.65 + Math.cos(a) * (0.27 - i * 0.03), 1.13 + i * 0.08, 0.15 + Math.sin(a) * (0.27 - i * 0.03), { k: K.gloss }, 8); }
    for (let i = 0; i < 5; i++) { const x = -1.1 + i * 0.55, l = 0.15 + q() * 0.2; b.cyl(0xeeeeee, 0.006, 0.006, l, x, 2.02 - l / 2, 0.76, {}, 4).ball(LIGHTS[(i + 1) % 5], 0.08, x, 1.94 - l, 0.76, { k: K.gloss }, 12).cyl(GOLD, 0.025, 0.025, 0.04, x, 2.03 - l, 0.76, { k: K.metal }, 6); }
    for (let i = 0; i < 6; i++) b.shape(GOLD, STAR, 0.02, -1 + i * 0.4, 1.76, -0.37, { s: 0.16 }, 0.006);
  } else { // hot cocoa
    b.shape(CREAM, [[-0.1, 0.12], [0.1, 0.12], [0.08, -0.12], [-0.08, -0.12]], 0.03, -0.04, 2.95, -0.57, {}, 0.01).ring(CREAM, 0.06, 0.018, 0.08, 2.95, -0.57, {}, 12);
    b.lathe(0xc27a4c, [[0, 0], [0.2, 0.01], [0.26, 0.12], [0.26, 0.34], [0.23, 0.4], [0.2, 0.4], [0.2, 0.36], [0, 0.36]], -0.75, 1.0, 0.15, { k: K.metal }, 18).ring(0x8a5232, 0.27, 0.02, -0.75, 1.3, 0.15, { rx: PI / 2 }, 20);
    b.cyl(0x5a3020, 0.2, 0.2, 0.02, -0.75, 1.36, 0.15, { k: K.gloss }, 16);
    for (let i = 0; i < 6; i++) { const x = -0.25 + (i % 3) * 0.32, z = Math.floor(i / 3) * 0.28 + 0.05, c = i % 2 ? RED : CREAM; b.cyl(c, 0.075, 0.065, 0.17, x, 1.085, z, { k: K.gloss }, 12).ring(c, 0.045, 0.014, x + 0.085, 1.09, z, {}, 10).cyl(0x5a3020, 0.065, 0.065, 0.01, x, 1.17, z, {}, 12); if (i % 3 === 1) b.ball(CREAM, 0.06, x, 1.19, z, { sy: 0.7 }, 10); }
    rb(b, 0xa8642e, 0.42, 0.26, 0.3, 0.02, 0.85, 1.13, 0.15, { k: K.plain }); b.roof(CREAM, 0.5, 0.2, 0.36, 0.85, 1.26, 0.15, { ry: PI / 2 }); b.box(GLASS, 0.1, 0.1, 0.02, 0.85, 1.12, 0.31, { glow: true });
    for (let i = 0; i < 3; i++) { const x = -0.8 + i * 0.8; b.cyl(0xeeeeee, 0.006, 0.006, 0.2, x, 1.95, 0.72, {}, 4).shape(0xffe7a0, starPts(0.11, 0.05), 0.04, x, 1.75, 0.72, { glow: true }, 0.01); }
    for (let i = 0; i < 6; i++) b.cyl(i % 2 ? RED : CREAM, 0.06, 0.05, 0.13, -1 + i * 0.4, 1.7, -0.36, { k: K.gloss }, 10);
  }
  for (const s of [-1, 1]) b.blob(SNOW, 0.32, s * 1.27, 0, 0.55, { sy: 0.45, k: K.snow }, 0.3, kind * 4 + s, 10);
}
function lamp(b: Builder, seed: number) {
  b.lathe(IRON, [[0.25, -0.1], [0.25, 0.1], [0.19, 0.16], [0.16, 0.3], [0.11, 0.42], [0.08, 0.55], [0.065, 0.62], [0.06, 2.3], [0.085, 2.36], [0.13, 2.47], [0.17, 2.56], [0.2, 2.62], [0, 2.64]], 0, 0, 0, { k: K.metal }, 14);
  b.ring(GOLD, 0.075, 0.022, 0, 0.66, 0, { rx: PI / 2, k: K.gloss }, 14).ring(GOLD, 0.066, 0.02, 0, 2.28, 0, { rx: PI / 2, k: K.gloss }, 14);
  b.box(LAMP, 0.3, 0.42, 0.3, 0, 2.86, 0, { glow: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(b, IRON, 0.045, 0.5, 0.045, 0.015, sx * 0.165, 2.86, sz * 0.165, { k: K.metal });
  rb(b, IRON, 0.42, 0.06, 0.42, 0.02, 0, 3.12, 0, { k: K.metal });
  b.cone(IRON, 0.36, 0.3, 0, 3.3, 0, { ry: PI / 4, k: K.metal }, 4).ball(GOLD, 0.05, 0, 3.5, 0, { k: K.gloss }, 10).blob(SNOW, 0.25, 0, 3.27, 0, { sy: 0.5, k: K.snow }, 0.25, seed, 12);
  // fir twined round the post and a red bow
  const sp: P3[] = []; for (let i = 0; i <= 16; i++) { const a = i * 0.9; sp.push([Math.cos(a) * 0.085, 0.75 + i * 0.085, Math.sin(a) * 0.085]); }
  b.tube(NEEDLE, sp, 0.05, 0, 0, 0, { k: K.needles + KS }, false, 48);
  for (const s of [-1, 1]) b.ring(RED, 0.075, 0.028, s * 0.08, 2.18, 0.08, { ry: s * 0.5, rz: s * 0.3, k: K.cloth }, 12).cyl(RED, 0.025, 0.035, 0.24, s * 0.05, 2.0, 0.09, { rz: s * 0.3, k: K.cloth }, 6);
  b.ball(RED, 0.04, 0, 2.18, 0.1, { k: K.cloth }, 8).blob(SNOW, 0.42, 0, 0, 0, { sy: 0.32, k: K.snow }, 0.3, seed + 1, 12);
}
const BENCH_SIDE: P2[] = [[-0.22, 0], [-0.14, 0], [-0.12, 0.4], [0.18, 0.4], [0.2, 0], [0.28, 0], [0.27, 0.42], [0.34, 1.02], [0.27, 1.04], [0.2, 0.5], [-0.24, 0.5]];
function bench(b: Builder, seed: number) {
  for (const s of [-1, 1]) b.shape(IRON, BENCH_SIDE, 0.05, s * 0.72, 0, 0, { ry: PI / 2, k: K.metal }, 0.015);
  for (let i = 0; i < 3; i++) rb(b, WOOD, 1.75, 0.06, 0.13, 0.025, 0, 0.53, 0.17 - i * 0.16, { k: K.wood + KS });
  for (let i = 0; i < 2; i++) rb(b, WOOD, 1.75, 0.13, 0.05, 0.02, 0, 0.72 + i * 0.2, -0.29 - i * 0.025, { rx: -0.12, k: K.wood + KS });
  b.blob(SNOW, 0.22, 0.5, 0.58, 0.02, { sy: 0.35, k: K.snow }, 0.3, seed, 10);
}

function buildValley() {
  const a = newArea('valley', valley, (p) => { const d = Math.hypot(p.x, p.z), m = Math.abs(p.x) < 7 && p.z < -50 ? 68 : 64; if (d > m) { p.x *= m / d; p.z *= m / d; } });
  const r = rng(7), g = a.group;
  const cob = (x: number, z: number) => Math.max(smooth(1 - (pathD(x, z) - 0.7) / 1.4), smooth(1 - (Math.hypot(x, z - 4) - 8) / 3)) * smooth(1 - (Math.hypot(x * 1.2, z - 14) - 30) / 8);
  g.add(groundMesh(230, 230, 190, 0, 0, valley, (x, z, c) => { const d = pathD(x, z), sq = Math.hypot(x, z - 4); c.lerp(tmp.set(0xcfdcf3), Math.max(smooth(1 - (d - 1) / 1.5), smooth(1 - (sq - 8.5) / 3)) * 0.75); const e = Math.hypot(x, z); if (e > 66) c.lerp(tmp.set(0xdde9ff), 0.5); }, cob));
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.set(x, valley(x, z), z); o.rotation.y = ry; g.add(o); return o; };
  const model = (f: (b: Builder) => void, x: number, z: number, ry = 0) => { const b = new Builder(); f(b); return put(b.build(), x, z, ry); };
  const fadeable = (o: THREE.Object3D, x: number, z: number, w: number, d: number) => { const m = o.children[0] as THREE.Mesh; a.fades.push({ x, z, w, d, mesh: m }); };
  // houses: [x, z, w, d, h, wall, door, roof, shutters, style]
  const hs = [[-9, 38, 5.4, 4.6, 2.7, 0xf2c98a, 0x3f7fc9, 0xb04a3c, 0x3f7f5a, 0], [-14, 9, 5.6, 4.6, 2.8, 0xe98d7a, 0x4f8a5c, 0x55647f, 0x4f8a5c, 1], [-12, -5, 5.2, 4.4, 2.6, 0x9ec5e8, 0xb3503e, 0x8a4a3a, 0xc8473c, 0], [12, -6, 5.8, 4.6, 2.9, 0xf0b8c4, 0x6b4fa0, 0x4f6b86, 0x6b4fa0, 1], [10, 27, 5, 4.4, 2.6, 0xb9d8a0, 0xb3503e, 0xa0523d, 0xc8473c, 0], [-12, 24, 5.2, 4.6, 2.7, 0xd9b3e6, 0x3f7fc9, 0x5a4f86, 0x3f7fc9, 1]];
  hs.forEach(([x, z, w, d, h, wall, door, roof, shut, style], i) => { const o = model((b) => house(b, { w, d, h, wall, door, roof, shut, style, seed: i + 1 }), x, z); a.solids.push({ x, z, hw: w / 2 + 0.2, hd: d / 2 + 0.2, h: 5 }); fadeable(o, x, z, w + 1.4, d + 5); });
  // the big tree on the square
  const xm = model(xmasTree, 0, -1);
  // strings of lights from the top of the tree to the stalls and the well
  model((b) => { [[7, 3.22, 4.38], [-7.2, 3.22, 1.88], [6.5, 3.22, 11.38], [-6, 3.12, 11]].forEach((e, i) => { const n = 13, a: P3 = [0, 8.1, 0], c: P3 = [e[0], e[1], e[2]]; b.tube(0x2c4a3a, sag(a, c, 0.9, 16), 0.009, 0, 0, 0, {}, false, 32); for (let j = 1; j < n; j++) { const t = j / n; b.ball(LIGHTS[(i + j) % 5], 0.065, lerp(a[0], c[0], t), lerp(a[1], c[1], t) - Math.sin(t * PI) * 0.9 - 0.05, lerp(a[2], c[2], t), { glow: true }, 8); } }); }, 0, -1);
  a.solids.push({ x: 0, z: -1, r: 1.6, h: 6 }); fadeable(xm, 0, -1, 5, 8);
  const st = new Builder(); st.shape(0xffd54a, STAR, 0.14, 0, 0, 0, { glow: true }, 0.07).shape(0xfff3c4, starPts(0.34, 0.15), 0.3, 0, 0, 0, { glow: true }, 0.04).ring(0xffe9a0, 0.78, 0.025, 0, 0, 0, { glow: true }, 40);
  dyn.star = put(st.build(), 0, -1); dyn.star.position.y += 9;
  // well with a little roof, bucket and crank
  model((b) => {
    b.lathe(STONE, [[1.05, -0.3], [1.05, 0.74], [0.98, 0.86], [0.88, 0.92], [0.78, 0.9], [0.75, 0.82], [0.75, 0.3]], 0, 0, 0, { k: K.stone + KS }, 28);
    b.cyl(0x1f3560, 0.76, 0.76, 0.04, 0, 0.55, 0, { k: K.gloss }, 24).cyl(ICE, 0.45, 0.45, 0.03, 0.15, 0.58, 0.1, { k: K.ice }, 7).ring(SNOW, 0.9, 0.1, 0, 0.94, 0, { rx: PI / 2, k: K.snow }, 32);
    for (const s of [-1, 1]) rb(b, WOOD, 0.15, 2.0, 0.15, 0.03, s * 0.86, 1.75, 0, { k: K.wood });
    b.cyl(BEAM, 0.06, 0.06, 1.95, 0, 2.25, 0, { rz: PI / 2, k: K.wood }, 10).cyl(0xc9a86b, 0.1, 0.1, 0.55, 0, 2.25, 0, { rz: PI / 2, k: K.cloth }, 12).cyl(0xc9a86b, 0.018, 0.018, 0.78, 0, 1.78, 0, {}, 6);
    rb(b, IRON, 0.05, 0.3, 0.05, 0.015, 1.02, 2.1, 0, { k: K.metal }); rb(b, IRON, 0.05, 0.05, 0.2, 0.015, 1.02, 1.97, 0.08, { k: K.metal });
    b.lathe(WOOD, [[0, 0], [0.14, 0], [0.17, 0.26], [0.155, 0.26], [0.125, 0.03], [0, 0.03]], 0, 1.15, 0, { k: K.wood }, 14).ring(IRON, 0.155, 0.014, 0, 1.22, 0, { rx: PI / 2, k: K.metal }, 16).ring(IRON, 0.168, 0.014, 0, 1.36, 0, { rx: PI / 2, k: K.metal }, 16).ring(IRON, 0.16, 0.01, 0, 1.45, 0, { k: K.metal }, 14, PI);
    for (const s of [-1, 1]) { rb(b, 0x9a4a3e, 2.3, 0.09, 1.2, 0.03, 0, 2.95 - 0.24, s * 0.46, { rx: s * 0.55, k: K.shingle }); b.rbox(SNOW, 2.25, 0.2, 1.08, 0.1, 0, 2.86 - 0.24 + 0.04, s * 0.42 + s * 0.02, { rx: s * 0.55, k: K.snow }); icicles(b, -1.1, s * 0.98, 1.1, s * 0.98, 2.42, 8, 40 + s, 0.3); }
    b.capsule(SNOW, 0.13, 2.0, 0, 3.05, 0, { rz: PI / 2, k: K.snow });
    for (let i = 0; i < 4; i++) b.blob(SNOW, 0.45, Math.cos(i * 1.6 + 0.4) * 1.05, 0, Math.sin(i * 1.6 + 0.4) * 1.05, { sy: 0.4, k: K.snow }, 0.3, i + 60, 12);
  }, -6, 10); a.solids.push({ x: -6, z: 10, r: 1.15, h: 1.1 });
  for (const [x, z, c1, kind] of [[7, 4, 0xd8433f, 0], [-7.2, 1.5, 0x3f86e0, 1], [6.5, 11, 0x2fa36b, 2]] as const) { model((b) => stall(b, c1, kind), x, z); a.solids.push({ x, z, hw: 1.4, hd: 0.7, h: 1 }); }
  const lamps = [[3, 31], [-3, 22], [5.4, 16.5], [-3.4, -10], [3.2, -20], [-3, -32], [3.4, -42], [14, 9.5], [-16, -16], [20, -5.5], [-18, 15]];
  lamps.forEach(([x, z], i) => { model((b) => lamp(b, i), x, z); a.solids.push({ x, z, r: 0.2, h: 3 }); });
  // post box: round red with a golden post horn
  model((b) => {
    rb(b, WOOD, 0.12, 1.0, 0.12, 0.03, 0, 0.5, 0, { k: K.wood }); rb(b, RED, 0.5, 0.5, 0.38, 0.08, 0, 1.2, 0, { k: K.gloss }); b.cyl(RED, 0.19, 0.19, 0.5, 0, 1.45, 0, { rz: PI / 2, k: K.gloss }, 16);
    rb(b, 0x2a2430, 0.24, 0.035, 0.04, 0.012, 0, 1.33, 0.19); b.ring(GOLD, 0.07, 0.02, 0, 1.13, 0.195, { k: K.gloss }, 14, PI * 1.5).cone(GOLD, 0.05, 0.1, 0.1, 1.08, 0.195, { rz: PI / 2, k: K.gloss }, 8);
    b.blob(SNOW, 0.3, 0, 1.62, 0, { sy: 0.45, sx: 1.2, k: K.snow }, 0.25, 3, 12).blob(SNOW, 0.3, 0, 0, 0, { sy: 0.4, k: K.snow }, 0.3, 4, 10);
  }, -5.2, 41, 0.5);
  // sledge with curled red runners
  model((b) => {
    for (const s of [-1, 1]) { b.tube(0xc8333a, [[s * 0.28, 0.05, -0.68], [s * 0.28, 0.035, 0.4], [s * 0.28, 0.08, 0.66], [s * 0.28, 0.28, 0.76], [s * 0.28, 0.42, 0.64], [s * 0.28, 0.36, 0.52]], 0.035, 0, 0, 0, { k: K.gloss }, false, 40); for (const z of [-0.5, 0, 0.42]) b.cyl(0xc8333a, 0.025, 0.025, 0.32, s * 0.28, 0.2, z, { k: K.gloss }, 6); rb(b, WOOD, 0.06, 0.06, 1.2, 0.02, s * 0.28, 0.38, -0.05, { k: K.wood }); }
    for (let i = 0; i < 6; i++) rb(b, PLANK, 0.66, 0.05, 0.15, 0.02, 0, 0.42, -0.55 + i * 0.19, { k: K.wood + KS });
    b.tube(0xc9a86b, [[-0.28, 0.4, 0.6], [-0.15, 0.25, 0.95], [0.1, 0.2, 1.1], [0.28, 0.4, 0.6]], 0.015, 0, 0, 0, {}, false, 20);
  }, -3.6, 36.5, 0.9);
  for (const [x, z, ry] of [[4.5, 8, -0.6], [-4.8, -4, 2.4], [6, 35, -0.8]]) { model((b) => bench(b, x), x, z, ry); a.solids.push({ x, z, r: 0.7, h: 0.8 }); }
  // garden fence: pickets with snow on every top
  model((b) => {
    const y0 = valley(0, 48), PICKET: P2[] = [[-0.06, 0], [0.06, 0], [0.06, 0.72], [0, 0.82], [-0.06, 0.72]];
    for (let i = 0; i <= 26; i++) {
      const x = -13 + i, y = valley(x, 48) - y0; rb(b, 0xf6f1e8, 0.13, 1.0, 0.13, 0.03, x, y + 0.42, 0, { k: K.wood }); b.blob(SNOW, 0.11, x, y + 0.95, 0, { sy: 0.6, k: K.snow }, 0.2, i, 10);
      if (i === 26) break;
      const yn = valley(x + 1, 48) - y0; for (const hh of [0.28, 0.62]) rb(b, 0xeee8dc, 1.0, 0.07, 0.05, 0.015, x + 0.5, (y + yn) / 2 + hh, -0.07, { rz: Math.atan2(yn - y, 1), k: K.wood + KS });
      for (let j = 1; j <= 4; j++) { const t = j / 5; b.shape(0xfbf8f2, PICKET, 0.035, x + t, lerp(y, yn, t) - 0.06, 0, { k: K.wood + KS }, 0.012); }
      if (i % 3 === 1) b.blob(SNOW, 0.5, x + 0.5, y, 0.15, { sy: 0.35, k: K.snow }, 0.3, i + 30, 10);
    }
  }, 0, 48);
  a.solids.push({ x: 0, z: 48.2, hw: 14, hd: 0.5, h: 1 });
  // signposts
  const ARROW: P2[] = [[-0.52, -0.14], [0.36, -0.14], [0.55, 0], [0.36, 0.14], [-0.52, 0.14]];
  const sign = (x: number, z: number, arrows: [number, number][]) => model((b) => {
    b.lathe(WOOD, [[0.13, -0.1], [0.1, 0.3], [0.09, 2.2], [0.11, 2.25], [0, 2.3]], 0, 0, 0, { k: K.bark }, 10).blob(SNOW, 0.17, 0, 2.3, 0, { sy: 0.6, k: K.snow }, 0.2, 5, 10).blob(SNOW, 0.4, 0, 0, 0, { sy: 0.35, k: K.snow }, 0.3, 6, 10);
    arrows.forEach(([ry, c], i) => { const y = 1.9 - i * 0.42; b.shape(c, ARROW, 0.06, Math.cos(ry) * 0.45, y, -Math.sin(ry) * 0.45, { ry, k: K.wood + KS }, 0.02).shape(CREAM, starPts(0.07, 0.03), 0.09, Math.cos(ry) * 0.75, y, -Math.sin(ry) * 0.75, { ry }, 0); });
  }, x, z);
  sign(2.6, -12, [[Math.PI / 2, 0x8fb8f0], [0, 0x6cc2e6], [Math.PI, 0xf0907a]]); a.solids.push({ x: 2.6, z: -12, r: 0.2, h: 2 });
  // contest field: poles with bunting all round, two stages
  model((b) => {
    const R = 10.6, poles: (P3 | null)[] = [], cols = [RED, GOLD, 0x3f86e0, 0x2fa36b, CREAM, 0xff8ad8];
    for (let i = 0; i < 28; i += 2) { const w = i / 28 * PI * 2; poles.push(Math.cos(w) < -0.86 ? null : [Math.cos(w) * R, 2.15, Math.sin(w) * R]); }
    poles.forEach((p, i) => {
      if (!p) return; b.cyl(CREAM, 0.07, 0.09, 2.3, p[0], 1.1, p[2], { k: K.wood }, 10); for (const y of [0.5, 1.1, 1.7]) b.ring(RED, 0.085, 0.03, p[0], y, p[2], { rx: PI / 2 }, 12);
      b.ball(LIGHTS[i % 5], 0.12, p[0], 2.35, p[2], { glow: true }, 12).blob(SNOW, 0.3, p[0], 0, p[2], { sy: 0.4, k: K.snow }, 0.3, i, 10);
      const n = poles[(i + 1) % poles.length]; if (!n) return;
      b.tube(0xe8dcc0, sag(p, n, 0.4, 10), 0.018, 0, 0, 0, {}, false, 20);
      const ry = -Math.atan2(n[2] - p[2], n[0] - p[0]);
      for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7; b.shape(cols[(i + k) % cols.length], [[-0.15, 0], [0.15, 0], [0, -0.34]], 0.015, lerp(p[0], n[0], t), lerp(p[1], n[1], t) - Math.sin(t * PI) * 0.4 + 0.01, lerp(p[2], n[2], t), { ry, k: K.cloth }, 0.006); }
    });
  }, contest.x, contest.z);
  const stage = (c: number) => (b: Builder) => {
    b.cyl(WOOD, 1.72, 1.8, 0.28, 0, 0.12, 0, { k: K.wood }, 32).cyl(PLANK, 1.7, 1.7, 0.04, 0, 0.27, 0, { k: K.wood }, 32).cyl(c, 1.35, 1.35, 0.03, 0, 0.29, 0, { k: K.cloth }, 32).ring(GOLD, 1.35, 0.03, 0, 0.3, 0, { rx: PI / 2, k: K.gloss }, 40);
    for (let i = 0; i < 20; i++) { const w = i / 20 * PI * 2; b.shape(i % 2 ? CREAM : c, scallop(0.5, 0.06), 0.02, Math.cos(w) * 1.82, 0.27, Math.sin(w) * 1.82, { ry: -w - PI / 2, k: K.cloth }, 0.006); }
    rb(b, PLANK, 0.9, 0.14, 0.4, 0.03, 0, 0.07, 1.95, { k: K.wood + KS });
    for (const s of [-1, 1]) { b.cyl(CREAM, 0.04, 0.05, 1.6, s * 1.25, 0.8, -1.25, {}, 8).ball(GOLD, 0.07, s * 1.25, 1.63, -1.25, { k: K.gloss }, 10).shape(c, [[0, 0], [0.5, -0.12], [0, -0.26]], 0.015, s * 1.25, 1.55, -1.25, { ry: s > 0 ? PI : 0, k: K.cloth }, 0.006); }
  };
  model(stage(RED), contest.x - 3.4, contest.z - 7.2); model(stage(0x3f86e0), contest.x + 3.4, contest.z - 7.2);
  // the snow fort: low walls of snow bricks to hide behind, the rebels' castle further up
  for (const [dx, dz, w] of FORT_WALLS) {
    model((b) => {
      const n = Math.round(w / 0.7), bw = w / n, q = rng(Math.abs(dx * 7 + dz * 13) + 99);
      for (let j = 0; j < 2; j++) { const m = j ? n + 1 : n; for (let i = 0; i < m; i++) { const x0 = Math.max(-w / 2, -w / 2 + i * bw - (j ? bw / 2 : 0)), x1 = Math.min(w / 2, -w / 2 + (i + 1) * bw - (j ? bw / 2 : 0)); rb(b, q() > 0.5 ? 0xf3f8ff : 0xe1ebf8, x1 - x0 - 0.035, 0.48, 0.72 + (q() - 0.5) * 0.05, 0.11, (x0 + x1) / 2, 0.25 + j * 0.5, (q() - 0.5) * 0.04, { k: K.snow }); } }
      for (let i = 0; i < n; i += 2) rb(b, 0xf6faff, bw * 0.86, 0.3, 0.62, 0.11, -w / 2 + bw * (i + 0.5), 1.13, 0, { k: K.snow });
      for (const s of [-1, 1]) b.blob(SNOW, 0.55, s * (w / 2 + 0.05), 0, 0.1, { sy: 0.5, k: K.snow }, 0.3, dx + s, 12);
      for (let i = 0; i < 3; i++) b.blob(SNOW, 0.45, -w / 2 + (i + 0.5) * w / 3, 0, 0.45 * (i % 2 ? 1 : -1), { sy: 0.32, k: K.snow }, 0.3, dz + i, 10);
      const sx = (w / 2 + 0.45) * (dx > 0 ? -1 : 1); for (const [ox, oy, oz] of [[0, 0.13, 0], [0.24, 0.13, 0.05], [0.12, 0.13, 0.25], [0.12, 0.33, 0.1]]) b.ball(0xf6faff, 0.14, sx + ox, oy, 0.5 + oz, { k: K.snow }, 12);
    }, fort.x + dx, fort.z + dz);
    a.solids.push({ x: fort.x + dx, z: fort.z + dz, hw: w / 2, hd: 0.35, h: 1.1 });
  }
  icy(model((b) => {
    const W1 = 0xeef4ff, W2 = 0xdfe9f7, q = rng(77);
    for (const s of [-1, 1]) {
      const x = s * 6, pts: P2[] = [];
      for (let i = 0; i < 8; i++) { const y0 = i * 0.55 - 0.2, rr = 1.8 - i * 0.015; pts.push([rr - 0.07, y0 + 0.02], [rr, y0 + 0.08], [rr, y0 + 0.47], [rr - 0.07, y0 + 0.53]); }
      pts.push([2.0, 4.25], [2.06, 4.35], [2.06, 4.58], [0, 4.58]);
      b.lathe(W1, pts, x, 0, 0, { k: K.snow }, 24);
      for (let k = 0; k < 9; k++) { const w = k / 9 * PI * 2; rb(b, k % 2 ? W1 : W2, 0.6, 0.55, 0.42, 0.11, x + Math.cos(w) * 1.82, 4.85, Math.sin(w) * 1.82, { ry: -w - PI / 2, k: K.snow }); }
      b.cone(0xa9dcfb, 1.62, 3.0, x, 6.05, 0, { k: K.ice }, 24).ball(GOLD, 0.12, x, 7.6, 0, { k: K.gloss }, 10).cyl(IRON, 0.035, 0.035, 1.4, x, 8.2, 0, {}, 6);
      b.shape(0x7c5cff, FLAG, 0.03, x, 8.3, 0, { s: 0.9, ry: s > 0 ? PI : 0, k: K.cloth }, 0.01).cyl(CREAM, 0.13, 0.13, 0.05, x + s * -0.45, 8.55, 0, { rx: PI / 2 }, 14);
      for (let k = 0; k < 16; k++) { const w = k / 16 * PI * 2, l = 0.2 + q() * 0.45; b.cone(ICE, 0.05, l, x + Math.cos(w) * 2.02, 4.25 - l / 2, Math.sin(w) * 2.02, { rx: PI, k: K.ice }, 5); }
      for (const y of [1.6, 3.2]) b.shape(0x3e4a76, archPts(0.24, 0.6), 0.06, x, y, 1.8, {}, 0.02);
    }
    for (let j = 0; j < 5; j++) { const off = j % 2 ? 0.5 : 0; for (let i = 0; i < 10; i++) { const x0 = Math.max(-4.6, -4.6 + i - off), x1 = Math.min(4.6, -3.6 + i - off); if (x1 - x0 < 0.1) continue; rb(b, q() > 0.5 ? W1 : W2, x1 - x0 - 0.04, 0.47, 1.2 + (q() - 0.5) * 0.06, 0.11, (x0 + x1) / 2, 0.24 + j * 0.48, 0, { k: K.snow }); } }
    for (let i = 0; i < 9; i++) rb(b, W1, 0.72, 0.5, 1.1, 0.12, -4.4 + i * 1.1, 2.65, 0, { k: K.snow });
    // gate with a portcullis of ice, banners with the snowball sign
    b.shape(0x26304f, archPts(1.9, 2.0), 0.05, 0, 0, 0.62, {}, 0.02); b.ring(W2, 0.98, 0.15, 0, 1.05, 0.64, { k: K.snow }, 20, PI);
    for (const s of [-1, 1]) rb(b, W2, 0.3, 1.1, 0.3, 0.1, s * 0.98, 0.5, 0.64, { k: K.snow });
    for (let i = 0; i < 5; i++) b.cyl(ICE, 0.045, 0.045, 1.9, -0.7 + i * 0.35, 0.95, 0.68, { k: K.ice }, 6); for (const y of [0.6, 1.3]) b.cyl(ICE, 0.04, 0.04, 1.6, 0, y, 0.7, { rz: PI / 2, k: K.ice }, 6);
    for (const s of [-1, 1]) { b.shape(GOLD, BANNER, 0.03, s * 2.7, 2.25, 0.62, { s: 1.08, k: K.cloth }, 0.01).shape(0x7c5cff, BANNER, 0.04, s * 2.7, 2.2, 0.64, { k: K.cloth }, 0.01).cyl(CREAM, 0.22, 0.22, 0.04, s * 2.7, 1.62, 0.68, { rx: PI / 2 }, 18); rb(b, IRON, 1.1, 0.06, 0.06, 0.02, s * 2.7, 2.27, 0.66, { k: K.metal }); }
    icicles(b, -4.8, 0.62, 4.8, 0.62, 2.38, 26, 9, 0.4);
    for (let i = 0; i < 8; i++) b.blob(SNOW, 0.8 + q() * 0.4, -8 + i * 2.3, 0, 0.8 + q() * 0.3, { sy: 0.35, k: K.snow }, 0.3, i + 70, 12);
  }, fort.x, fort.z - 13.5)); a.solids.push({ x: fort.x, z: fort.z - 13.5, hw: 8, hd: 1.6, h: 5 });
  // the lake: deep blue water, shore heaps, frozen reeds and the ice floe for the snowman sumo
  const water = new THREE.Mesh(new THREE.CircleGeometry(15.5, 64).rotateX(-Math.PI / 2), waterMat()); water.receiveShadow = true; put(water, lake.x, lake.z).position.y = 0.04;
  model((b) => {
    const q = rng(17);
    for (let i = 0; i < 40; i++) { const w = i / 40 * PI * 2 + q() * 0.08, rr = 15.9 + q() * 0.5; b.blob(i % 3 ? SNOW : 0xe4eefb, 0.85 + q() * 0.7, Math.cos(w) * rr, -0.05, Math.sin(w) * rr, { sy: 0.42, k: K.snow }, 0.3, i, 14); }
    for (let i = 0; i < 9; i++) { const w = i / 9 * PI * 2 + 0.3, rr = 16.4; b.blob(i % 2 ? STONE : STONE2, 0.5 + q() * 0.5, Math.cos(w) * rr, 0.1, Math.sin(w) * rr, { sy: 0.7, k: K.stone + KS }, 0.3, i + 50, 14); }
    for (let i = 0; i < 7; i++) { const w = i / 7 * PI * 2 + 0.9, rr = 15.3; for (let k = 0; k < 6; k++) { const x = Math.cos(w) * rr + (q() - 0.5) * 0.7, z = Math.sin(w) * rr + (q() - 0.5) * 0.7, l = 0.7 + q() * 0.6, rx = (q() - 0.5) * 0.3, rz = (q() - 0.5) * 0.3; b.cyl(0xb59660, 0.015, 0.025, l, x, l / 2, z, { rx, rz }, 5); if (k % 2 === 0) b.capsule(0x6b4226, 0.04, 0.12, x - Math.sin(rz) * l, l + 0.02, z + Math.sin(rx) * l, { rx, rz }); } }
    for (let i = 0; i < 14; i++) { const w = q() * PI * 2, d = 10.6 + q() * 3.6, s = 0.35 + q() * 0.5, pts: P2[] = Array.from({ length: 6 }, (_, k): P2 => { const a = k / 6 * PI * 2; return [Math.cos(a) * s * (0.7 + q() * 0.5), Math.sin(a) * s * (0.7 + q() * 0.5)]; }); b.shape(0xd6f0ff, pts, 0.08, Math.cos(w) * d, 0.06, Math.sin(w) * d, { rx: -PI / 2, k: K.ice + KS }, 0.03); }
  }, lake.x, lake.z);
  const fl = new Builder(), fq = rng(23), floePts = Array.from({ length: 72 }, (_, i): P2 => { const w = i / 72 * PI * 2, rr = 9 + (noise3(Math.cos(w) * 1.8 + 3, Math.sin(w) * 1.8, 0.5) - 0.5) * 0.8; return [Math.cos(w) * rr, Math.sin(w) * rr]; });
  fl.shape(0xcdeeff, floePts, 0.45, 0, 0, 0, { rx: -PI / 2, k: K.ice }, 0.08).shape(0x8ccdf0, floePts.map(([x, z]): P2 => [x * 1.035, z * 1.035]), 0.5, 0, -0.16, 0, { rx: -PI / 2, k: K.ice }, 0.06);
  for (let i = 0; i < 12; i++) { const w = i / 12 * PI * 2 + fq() * 0.3, [px, pz] = floePts[Math.round(w / (PI * 2) * 72) % 72]; fl.blob(SNOW, 0.3 + fq() * 0.25, px * 0.97, 0.27, -pz * 0.97, { sy: 0.3, k: K.snow }, 0.3, i + 9, 10); }
  for (let i = 0; i < 16; i++) fl.ring(i % 2 ? CREAM : 0xe0444a, 8.3, 0.08, 0, 0.33, 0, { rx: PI / 2, rz: i / 16 * PI * 2, k: K.cloth }, 8, PI * 2 / 16);
  fl.ring(0x5aa0ff, 2.2, 0.05, 0, 0.33, 0, { rx: PI / 2, sz: 0.3 }, 40); for (const s of [-1, 1]) rb(fl, CREAM, 0.12, 0.03, 0.9, 0.01, s * 1.1, 0.32, 0, { k: K.cloth });
  for (let i = 0; i < 4; i++) { const w = i * PI / 2 + PI / 4, x = Math.cos(w) * 8.6, z = Math.sin(w) * 8.6, c = [RED, 0x3f86e0, GOLD, 0x7c5cff][i]; fl.cyl(CREAM, 0.04, 0.05, 1.3, x, 0.95, z, {}, 8).ball(GOLD, 0.07, x, 1.62, z, { k: K.gloss }, 10).shape(c, [[0, 0], [0.55, -0.15], [0, -0.32]], 0.015, x, 1.55, z, { ry: -w + PI, k: K.cloth }, 0.006); }
  dyn.floe = put(icy(fl.build()), lake.x, lake.z);
  a.solids.push({ x: lake.x, z: lake.z, r: 16.3, h: 0 });
  // ice gate in the north: a wall of crystals with a glowing snowflake
  dyn.gate = icy(model((b) => {
    const q = rng(33), cols = [0x9fdcf7, 0xc6eeff, 0x86cdf0];
    b.rbox(0xa9e0f6, 10.8, 2.5, 0.9, 0.25, 0, 1.25, 0, { k: K.ice }).rbox(SNOW, 10.9, 0.26, 1.0, 0.12, 0, 2.55, 0, { k: K.snow });
    for (let i = 0; i < 9; i++) {
      const x = -5.2 + i * 1.3, hh = 4.6 + Math.sin(i * 2.1) * 1.3, z = Math.sin(i * 1.7) * 0.4, rz = Math.sin(i) * 0.08, r0 = 0.6 + q() * 0.15;
      crystal(b, cols[i % 3], x, -0.2, z, hh, r0, 0, rz);
      for (let k = 0; k < 2; k++) { const sd = k ? 1 : -1; crystal(b, cols[(i + k + 1) % 3], x + sd * 0.45, -0.1, z + 0.45, hh * (0.3 + q() * 0.2), r0 * 0.45, 0.35, -sd * 0.45); }
      if (i % 2 === 0) crystal(b, 0x8ff0ff, x + 0.3, 0, z + 0.75, 0.35, 0.12, 0.5, -0.3, true);
    }
    for (let k = 0; k < 3; k++) { const rr = k * PI / 3; rb(b, 0xbff6ff, 1.5, 0.09, 0.05, 0.02, 0, 1.45, 0.48, { rz: rr, glow: true }); for (const s of [-1, 1]) for (const e of [-0.45, 0.45]) rb(b, 0xbff6ff, 0.3, 0.07, 0.05, 0.02, Math.cos(rr) * e + Math.cos(rr + s * 0.8) * 0.12 * Math.sign(e), 1.45 + Math.sin(rr) * e + Math.sin(rr + s * 0.8) * 0.12 * Math.sign(e), 0.49, { rz: rr + s * 0.8, glow: true }); }
    icicles(b, -5.3, 0.47, 5.3, 0.47, 2.45, 24, 5, 0.5);
    for (let i = 0; i < 6; i++) b.blob(SNOW, 0.8 + q() * 0.4, -5 + i * 2, 0, 0.75, { sy: 0.35, k: K.snow }, 0.3, i + 80, 12);
  }, gate.x, gate.z - 4)); dyn.gateSolid = { x: gate.x, z: gate.z - 4, hw: 6.2, hd: 1, h: 6 }; a.solids.push(dyn.gateSolid);
  // rocky cliffs left and right of the gate
  for (const s of [-1, 1]) {
    model((b) => {
      const q = rng(s > 0 ? 61 : 62);
      for (let i = 0; i < 8; i++) { const x = s * (i * 2.0 + 0.4), rr = 2 + q() * 1.2; b.blob(i % 2 ? STONE2 : 0x99a3ba, rr, x, 0.3 + q() * 0.7, (q() - 0.5) * 1.6, { sy: 1.1 + q() * 0.5, sx: 0.85, k: K.plain + KS }, 0.34, i * 3 + s * 7, 22); }
      for (let i = 0; i < 6; i++) b.blob(0x8590a8, 1.3 + q() * 0.6, s * (i * 2.6 + 1.6), 2.6 + q() * 1.2, -0.8 + q() * 0.6, { sy: 1.1, k: K.plain + KS }, 0.35, i * 5 + s * 3, 18);
      for (let i = 0; i < 6; i++) b.blob(SNOW, 1.5 + q() * 0.8, s * (i * 2.6 + 1.2), 3.4 + q() * 0.8, -0.6, { sy: 0.45, k: K.snow }, 0.3, i + 10 + s, 16);
      for (let i = 0; i < 7; i++) b.blob(SNOW, 0.9 + q() * 0.5, s * (i * 2.2 + 0.6), 0, 1.6 + q() * 0.5, { sy: 0.35, k: K.snow }, 0.3, i + 20 + s, 14);
      for (let i = 0; i < 4; i++) icicles(b, s * (i * 3.4 + 1.1), 1.9, s * (i * 3.4 + 2.3), 1.9, 2.5 + q() * 0.6, 4, 90 + i + s * 10, 0.6);
    }, gate.x + s * 8.4, gate.z - 4);
    a.solids.push({ x: gate.x + s * 15, z: gate.z - 4, hw: 8.8, hd: 2.2, h: 5 });
  }
  for (let i = 0; i < 154; i++) r(); // the forest grows exactly where it always grew
  // trees
  const free = (x: number, z: number, gap: number) => pathD(x, z) > 2.6 + gap && Math.hypot(x, z - 4) > 15 && Math.hypot(x - contest.x, z - contest.z) > 13 && Math.hypot(x - fort.x, z - fort.z) > 16.5 && Math.hypot(x - lake.x, z - lake.z) > 19 && hs.every(([hx, hz]) => Math.abs(x - hx) > 5 || z - hz < -4.5 || z - hz > 6.5) && Math.hypot(x, z - 40) > 11 && !(Math.abs(x) < 30 && z < -50 && z > -58) && SPOTS.every((s) => Math.hypot(x - s.x, z - s.z) > 2.6);
  const ts: [number, number][] = [];
  for (let i = 0; i < 5200 && ts.length < 235; i++) { const w = r() * Math.PI * 2, d = Math.sqrt(r()) * 84, x = Math.cos(w) * d, z = Math.sin(w) * d, wood = x < -19 && z > -14 && z < 34; if (d < 60 && !wood && r() < 0.8) continue; const gap = wood ? 2.5 : d > 66 ? 2.6 : 4; if (!free(x, z, 0) || ts.some(([a1, b1]) => Math.hypot(a1 - x, b1 - z) < gap)) continue; ts.push([x, z]); const big = d > 66 ? 1.5 + r() * 0.6 : 0.95 + r() * 0.5, o = put(tree(r, big), x, z); if (d < 68) { a.solids.push({ x, z, r: 0.42 * big, h: 3 }); fadeable(o, x, z, 2.4 * big, 4.5); } }
  const rocks: { x: number; z: number; r: number; h: number }[] = []; valleyDecor(g, valley, free, rocks); a.solids.push(...rocks);
  farForest(g, valley, (x, z) => Math.hypot(x, z) > 86 && !(Math.abs(x) < 30 && z < -50));
  // mountains all round, the big one in the north wears the emperor's castle
  valleyMountains(g);
}
function newArea(name: string, height: Area['height'], clampPos: Area['clampPos']): Area { const a: Area = { name, group: new THREE.Group(), height, solids: [], clampPos, fades: [] }; areas[name] = a; return a; }
export const dyn: { floe?: THREE.Object3D; gate?: THREE.Object3D; gateSolid?: Solid; star?: THREE.Object3D } = {};
const waterT = { value: 0 };
/** dark blue water that ripples, deeper in the middle, the sky shining on it at the edges */
function waterMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.05 });
  m.onBeforeCompile = (s) => {
    s.uniforms.wT = waterT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLw=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLw; uniform float wT;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat wr=length(vLw.xz)/15.5; diffuseColor.rgb=mix(vec3(.04,.2,.42),vec3(.16,.52,.72),smoothstep(.62,1.,wr));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p=vLw.xz; float a=wT; vec2 g=vec2(cos(p.x*1.3+a*1.1+sin(p.y*.7))*.5+cos(p.x*2.9-p.y*1.7+a*1.7)*.3, cos(p.y*1.1-a*.9+sin(p.x*.8))*.5+cos(p.y*3.1+p.x*2.3+a*2.1)*.3)*.07; normal=normalize(normal+(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); totalEmissiveRadiance+=vec3(.4,.62,.9)*pow(f,2.5)*.8+vec3(.02,.08,.16); }');
  };
  m.customProgramCacheKey = () => 'lakeWater'; return m;
}
export const FORT_WALLS: [number, number, number][] = [[-5, 4, 3.5], [0, 6.2, 3.5], [5, 4, 3.5], [-6.5, -4.5, 2.8], [-2.2, -6.5, 2.8], [2.2, -4, 2.8], [6.5, -6, 2.8]];
/** places where somebody or something hides, trees keep away from them */
export const SPOTS = [{ x: -15.5, z: 29.5 }, { x: -33, z: 14 }, { x: 14.5, z: 0.5 }, { x: -44, z: 4 }, { x: -50, z: 24 }, { x: 30, z: 34 }, { x: 52, z: 18 }, { x: 24, z: -32 }, { x: -20, z: -44 }, { x: -24, z: 42 }, { x: 38, z: -38 }, { x: -8, z: 14.5 }, { x: 12, z: 45 }];

// ---------- the slope: a wide lane that climbs to the north
export const CLIMB = { len: 96, half: 8.5 };
const slope = (x: number, z: number) => Math.max(0, -z) * 0.36 + Math.sin(z * 0.16) * 0.5 * smooth(-z / 10) + Math.max(0, Math.abs(x) - CLIMB.half) ** 1.5 * 0.5;
/** a tower of the emperor: pale violet stone, a pointed purple roof, warm windows */
function tower(b: Builder, x: number, y: number, z: number, r: number, h: number, wins: number, facing = 1) {
  const W = 0xb7a6ef, P = 0x6d4fe0;
  b.lathe(W, [[r * 1.12, -2], [r * 1.08, 0.6], [r, 1.1], [r, h - 0.9], [r * 1.18, h - 0.5], [r * 1.18, h], [0, h]], x, y, z, { k: K.stone + KS }, 22);
  for (let k = 0; k < 10; k++) { const w = k / 10 * PI * 2; rb(b, W, r * 0.42, 0.5, 0.34, 0.08, x + Math.cos(w) * r * 1.1, y + h + 0.22, z + Math.sin(w) * r * 1.1, { ry: -w - PI / 2, k: K.stone + KS }); }
  b.cone(P, r * 1.15, r * 2.3, x, y + h + r * 1.15, z, { k: K.shingle + KS }, 22).ball(GOLD, r * 0.12, x, y + h + r * 2.35, z, { k: K.gloss }, 10).cyl(IRON, 0.05, 0.05, 1.3, x, y + h + r * 2.35 + 0.6, z, {}, 6);
  b.shape(0xff5fa8, FLAG, 0.03, x, y + h + r * 2.35 + 0.65, z, { s: 0.9, k: K.cloth }, 0.01);
  for (let i = 0; i < wins; i++) { const wy = y + 1.8 + i * (h - 2.8) / Math.max(1, wins - 1); b.shape(GLASS, archPts(0.55, 1.0), 0.06, x, wy - 0.5, z + facing * (r - 0.02), { glow: true }, 0.02).shape(0x5a48a8, archPts(0.75, 1.15), 0.05, x, wy - 0.58, z + facing * (r - 0.04), {}, 0.02); }
  icicles(b, x - r * 0.9, z + facing * r * 1.17, x + r * 0.9, z + facing * r * 1.17, y + h - 0.5, 7, Math.round(x * 3 + 7), 0.45);
}
function buildClimb() {
  const a = newArea('climb', slope, (p) => { p.x = clamp(p.x, -CLIMB.half, CLIMB.half); p.z = clamp(p.z, -CLIMB.len, 5); }), r = rng(21), g = a.group;
  g.add(groundMesh(90, 170, 100, 0, -55, slope, (x, _z, c) => { if (Math.abs(x) < CLIMB.half) c.lerp(tmp.set(0xcfdcf2), 0.4); }));
  climbDecor(g, r, slope, CLIMB.half);
  // the lane is marked: striped poles with the emperor's pennants, lanterns, drifts and more and more crystals towards the top
  const ed = new Builder(), eq = rng(31);
  for (let z = 1, i = 0; z > -98; z -= 5.5, i++) for (const s of [-1, 1]) {
    const x = s * (CLIMB.half + 0.8 + eq() * 0.4), y = slope(x, z);
    if ((i + (s > 0 ? 1 : 0)) % 2 === 0) { for (let k = 0; k < 4; k++) ed.cyl(k % 2 ? CREAM : RED, 0.06, 0.06, 0.45, x, y + 0.2 + k * 0.45, z, { k: K.gloss }, 8); ed.ball(GOLD, 0.08, x, y + 1.85, z, { k: K.gloss }, 8).shape(0x7c5cff, [[0, 0], [0.5, -0.11], [0, -0.26]], 0.015, x, y + 1.76, z, { ry: s > 0 ? PI : 0, k: K.cloth }, 0.006); }
    else { rb(ed, WOOD, 0.12, 1.4, 0.12, 0.03, x, y + 0.6, z, { k: K.wood }); rb(ed, WOOD, 0.36, 0.06, 0.06, 0.02, x - s * 0.12, y + 1.25, z, { k: K.wood }); ed.box(LAMP, 0.2, 0.26, 0.2, x - s * 0.26, y + 1.02, z, { glow: true }).cone(IRON, 0.2, 0.16, x - s * 0.26, y + 1.23, z, { ry: PI / 4, k: K.metal }, 4).blob(SNOW, 0.13, x - s * 0.26, y + 1.3, z, { sy: 0.5, k: K.snow }, 0.25, i, 8).box(IRON, 0.22, 0.03, 0.22, x - s * 0.26, y + 0.88, z, { k: K.metal }); }
    ed.blob(SNOW, 0.6 + eq() * 0.5, x + s * 0.5, y - 0.05, z + 1.6, { sy: 0.4, k: K.snow }, 0.3, i * 2 + s, 12);
    if (eq() < 0.15 + i * 0.03) { const cx = x + s * (1.2 + eq()), cy = slope(cx, z - 2); for (let k = 0; k < 3; k++) crystal(ed, k % 2 ? 0x9fdcf7 : 0xa592f0, cx + (k - 1) * 0.35, cy - 0.1, z - 2 + (eq() - 0.5) * 0.4, 0.6 + eq() * 0.9, 0.17, (eq() - 0.5) * 0.6, (k - 1) * 0.4); }
    else if (eq() < 0.4) { const cx = x + s * (1.4 + eq()); ed.blob(eq() > 0.5 ? STONE : STONE2, 0.5 + eq() * 0.4, cx, slope(cx, z - 2.5) + 0.1, z - 2.5, { sy: 0.75, k: K.stone + KS }, 0.3, i * 3 + s, 14); }
  }
  g.add(icy(ed.build()));
  // banners of the emperor across the lane
  for (const z of [-32, -64]) {
    const b = new Builder();
    for (const s of [-1, 1]) b.lathe(WOOD, [[0.22, -0.4], [0.18, 0.2], [0.14, 0.45], [0.13, 3.95], [0.17, 4.05], [0, 4.1]], s * 8.2, 0, 0, { k: K.wood }, 12).ball(GOLD, 0.2, s * 8.2, 4.28, 0, { k: K.gloss }, 14).blob(SNOW, 0.6, s * 8.2, 0, 0, { sy: 0.4, k: K.snow }, 0.3, s + 3, 12);
    rb(b, GOLD, 16.4, 0.12, 0.1, 0.03, 0, 3.92, 0, { k: K.gloss }); rb(b, 0x6d4fe0, 16.2, 0.75, 0.06, 0.03, 0, 3.5, 0, { k: K.cloth });
    for (let i = 0; i < 32; i++) b.shape(i % 2 ? GOLD : 0x6d4fe0, scallop(16.2 / 32, 0.05), 0.04, -8.1 + (i + 0.5) * 16.2 / 32, 3.13, 0, { k: K.cloth }, 0.008);
    b.cyl(GOLD, 0.62, 0.62, 0.1, 0, 3.4, 0.04, { rx: PI / 2, k: K.gloss }, 28).cyl(0xf4f0ff, 0.5, 0.5, 0.12, 0, 3.4, 0.05, { rx: PI / 2 }, 28).shape(GOLD, [[-0.32, 0], [0.32, 0], [0.38, 0.32], [0.18, 0.14], [0, 0.4], [-0.18, 0.14], [-0.38, 0.32]], 0.04, 0, 3.6, 0.12, {}, 0.01);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.shape(0x8a6cff, BANNER, 0.03, s * (2.2 + i * 1.5), 3.12, 0.02, { s: 0.45, k: K.cloth }, 0.006);
    b.capsule(SNOW, 0.07, 15.6, 0, 4.01, 0, { rz: PI / 2, k: K.snow });
    const o = b.build(); o.position.set(0, slope(0, z), z); g.add(o);
  }
  // the emperor's gate at the top
  const top = new Builder(), W = 0xb7a6ef;
  for (const s of [-1, 1]) tower(top, s * 6, 0, 0, 2.3, 9, 2);
  for (let j = 0; j < 6; j++) { const off = j % 2 ? 0.5 : 0; for (let i = 0; i < 9; i++) { const x0 = Math.max(-4.2, -4.2 + i - off), x1 = Math.min(4.2, -3.2 + i - off); if (x1 - x0 < 0.1) continue; rb(top, j % 2 ? W : 0xa999e6, x1 - x0 - 0.04, 0.47, 1.6, 0.08, (x0 + x1) / 2, 5.6 + j * 0.48, 0, { k: K.stone + KS }); } }
  for (let i = 0; i < 8; i++) rb(top, W, 0.62, 0.5, 1.5, 0.08, -3.85 + i * 1.1, 8.7, 0, { k: K.stone + KS });
  top.shape(0x3b2d7a, archPts(5.4, 5.8), 0.1, 0, 0, 0.75, {}, 0.04).shape(0xd9a8ff, archPts(4.6, 5.2), 0.06, 0, 0, 0.85, { glow: true }, 0.02).ring(GOLD, 2.75, 0.12, 0, 3.05, 0.86, { k: K.gloss }, 32, PI);
  top.shape(0x7c5cff, BANNER, 0.04, 0, 8.3, 0.86, { s: 1.4, k: K.cloth }, 0.01).cyl(GOLD, 0.32, 0.32, 0.05, 0, 7.4, 0.92, { rx: PI / 2, k: K.gloss }, 18);
  const t = top.build(); t.position.set(0, slope(0, -103), -103); g.add(t);
}

// ---------- the summit
export const SUMMIT = { r: 15.5 };
function buildSummit() {
  const height = (x: number, z: number) => { const d = Math.hypot(x, z); return d < 19 ? 0 : -((d - 19) ** 1.4) * 0.6; };
  const a = newArea('summit', height, (p) => { const d = Math.hypot(p.x, p.z); if (d > SUMMIT.r) { p.x *= SUMMIT.r / d; p.z *= SUMMIT.r / d; } p.z = clamp(p.z, -3.5, 11.5); }), g = a.group, r = rng(5);
  g.add(groundMesh(110, 110, 110, 0, 0, height, (x, z, c) => { const d = Math.hypot(x, z); if (d < 17) c.lerp(tmp.set(Math.floor(d / 2.9) % 2 ? 0xb9c8f4 : 0xd8e2ff), 0.65); if (d > 24) c.lerp(tmp.set(0x8f9ddb), 0.6); }));
  const b = new Builder(), q = rng(55), TV = 0x6d4fe0, TL = 0x9b87ea, CRIM = 0xb8336a;
  for (let i = 0; i < 26; i++) r(); // the far mountains stay where they were
  // a ring of crystal clusters
  for (let i = 0; i < 18; i++) {
    const w = i / 18 * Math.PI * 2; if (Math.cos(w) > 0.75) continue; const x = Math.sin(w) * 18.2, z = Math.cos(w) * 18.2, h = 2.5 + q() * 2.5, c = i % 2 ? 0xa592f0 : 0x92d8f7;
    crystal(b, c, x, -0.3, z, h, 0.55, (q() - 0.5) * 0.2, (q() - 0.5) * 0.2);
    for (let k = 0; k < 3; k++) { const aa = q() * 6.3; crystal(b, k ? c : 0xd6c8ff, x + Math.cos(aa) * 0.6, -0.2, z + Math.sin(aa) * 0.6, h * (0.3 + q() * 0.25), 0.28, Math.sin(aa) * 0.6, -Math.cos(aa) * 0.6); }
    crystal(b, 0xe7c4ff, x - Math.sin(w) * 0.8, 0, z - Math.cos(w) * 0.8, 0.35, 0.12, -Math.cos(w) * 0.5, Math.sin(w) * 0.5, true);
    b.ball(0xd9b8ff, 0.18, x, h + 1.3, z, { glow: true }, 10).blob(SNOW, 1.1, x, -0.1, z, { sy: 0.35, k: K.snow }, 0.3, i, 12);
  }
  // the emperor's throne: steps, a carpet, quilted cushions, gold and a glowing orb
  rb(b, 0x8c80cc, 5.6, 0.36, 3.8, 0.06, 0, 0.12, -15.3, { k: K.stone + KS }); rb(b, 0x9a8ed8, 4.8, 0.36, 3.0, 0.06, 0, 0.48, -15.6, { k: K.stone + KS }); rb(b, 0x8c80cc, 4.2, 0.36, 2.4, 0.06, 0, 0.84, -15.9, { k: K.stone + KS });
  rb(b, CRIM, 1.4, 0.03, 4.2, 0.01, 0, 0.02, -11.6, { k: K.cloth }); for (const s of [-1, 1]) rb(b, GOLD, 0.06, 0.035, 4.2, 0.01, s * 0.7, 0.025, -11.6, { k: K.gloss });
  for (let i = 0; i < 3; i++) rb(b, CRIM, 1.4, 0.03, 0.4, 0.01, 0, 0.315 + i * 0.36, -13.6 - i * 0.3, { k: K.cloth });
  rb(b, TV, 2.8, 0.6, 1.7, 0.12, 0, 1.32, -16.0, { k: K.plain }); rb(b, CRIM, 2.3, 0.25, 1.35, 0.12, 0, 1.74, -15.85, { k: K.quilt });
  const back: P2[] = [[-1.45, 0], [1.45, 0], [1.45, 3.9], [1.05, 4.5], [0.75, 4.05], [0.38, 5.0], [0, 4.3], [-0.38, 5.0], [-0.75, 4.05], [-1.05, 4.5], [-1.45, 3.9]];
  b.shape(GOLD, back, 0.4, 0, 1.0, -17.05, { s: 1.06, k: K.metal }, 0.04).shape(TV, back, 0.5, 0, 1.08, -16.95, {}, 0.05); rb(b, CRIM, 2.1, 2.8, 0.2, 0.1, 0, 3.15, -16.62, { k: K.quilt });
  for (const s of [-1, 1]) { rb(b, TV, 0.5, 0.95, 1.9, 0.1, s * 1.5, 1.95, -15.9, { k: K.plain }); rb(b, GOLD, 0.56, 0.08, 1.96, 0.03, s * 1.5, 2.45, -15.9, { k: K.metal }); b.ball(GOLD, 0.18, s * 1.5, 2.55, -14.95, { k: K.gloss }, 14); for (const [px, py] of [[0.38, 5.0], [1.05, 4.5]]) b.ball(GOLD, 0.1, s * px * 1.06, 1.0 + py * 1.06 + 0.05, -16.95, { k: K.gloss }, 10); }
  b.ball(GOLD, 0.12, 0, 1.0 + 4.3 * 1.06 + 0.1, -16.95, { k: K.gloss }, 10);
  b.ring(GOLD, 0.62, 0.06, 0, 7.05, -16.9, { k: K.gloss }, 32).ball(0xff7ae0, 0.5, 0, 7.05, -16.9, { glow: true }, 20);
  // braziers with violet magic fire, banners behind the throne
  for (const s of [-1, 1]) {
    const x = s * 3.7, z = -14.2; b.lathe(TL, [[0.42, 0], [0.34, 0.2], [0.24, 0.3], [0.2, 1.3], [0.28, 1.4], [0.5, 1.55], [0.55, 1.75], [0, 1.7]], x, 0, z, { k: K.stone + KS }, 16).ring(GOLD, 0.55, 0.05, x, 1.75, z, { rx: PI / 2, k: K.gloss }, 24);
    b.lathe(0xb86bff, [[0, 0], [0.34, 0.2], [0.42, 0.5], [0.33, 0.9], [0.14, 1.3], [0, 1.55]], x, 1.65, z, { glow: true }, 14).lathe(0xffe0ff, [[0, 0], [0.2, 0.15], [0.24, 0.4], [0.15, 0.75], [0, 0.95]], x, 1.7, z + 0.12, { glow: true }, 12);
    b.cyl(IRON, 0.05, 0.05, 5.2, s * 4.6, 2.6, -18.2, {}, 8).ball(GOLD, 0.14, s * 4.6, 5.25, -18.2, { k: K.gloss }, 10); rb(b, GOLD, 1.3, 0.06, 0.06, 0.02, s * 4.6, 5.0, -18.1, { k: K.gloss });
    b.shape(GOLD, BANNER, 0.03, s * 4.6, 5.0, -18.12, { sx: 1.4, sy: 2.4, k: K.cloth }, 0.01).shape(TV, BANNER, 0.04, s * 4.6, 4.95, -18.08, { sx: 1.25, sy: 2.25, k: K.cloth }, 0.01).cyl(GOLD, 0.25, 0.25, 0.04, s * 4.6, 3.6, -18.03, { rx: PI / 2, k: K.gloss }, 16);
  }
  // the emperor's castle behind the arena
  for (const s of [-1, 1]) { const x = s * 9, z = -25; tower(b, x, height(x, z) - 1, z, 2.6, 15, 3); }
  const cz = -27.5, cy = height(0, cz) - 2;
  rb(b, 0xa898e8, 13, 14, 3, 0.2, 0, cy + 7, cz, { k: K.stone + KS });
  for (let i = 0; i < 11; i++) rb(b, 0xb7a6ef, 0.8, 0.7, 1.4, 0.1, -5.5 + i * 1.1, cy + 14.3, cz + 0.9, { k: K.stone + KS });
  b.ring(GOLD, 1.7, 0.16, 0, cy + 10.5, cz + 1.52, { k: K.gloss }, 32).cyl(0xff9ad8, 1.6, 1.6, 0.1, 0, cy + 10.5, cz + 1.5, { rx: PI / 2, glow: true }, 32);
  for (let i = 0; i < 8; i++) { const w = i / 8 * PI * 2; rb(b, GOLD, 1.6, 0.08, 0.08, 0.02, Math.cos(w) * 0.8, cy + 10.5 + Math.sin(w) * 0.8, cz + 1.6, { rz: w, k: K.gloss }); }
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) b.shape(GLASS, archPts(0.8, 1.6), 0.06, s * 3.8, cy + 5.5 + j * 3.2, cz + 1.52, { glow: true }, 0.02);
  g.add(icy(b.build()));
  summitFar(g, r);
}
export function buildWorld() {
  buildValley(); buildClimb(); buildSummit();
  for (const a of Object.values(areas)) { a.group.visible = false; scene.add(a.group); a.group.updateMatrixWorld(true); a.group.traverse((o) => { o.matrixAutoUpdate = false; }); }
  for (const o of [dyn.star!, dyn.gate!, dyn.floe!]) o.matrixAutoUpdate = true;
  const g0 = glowMat.color.r; let t = 0; onTick((dt) => { t += dt; waterT.value = t; if (dyn.star) { dyn.star.rotation.y = t * 0.8; } const k = g0 * (0.92 + Math.sin(t * 2.5) * 0.08); glowMat.color.setRGB(k, k, k); });
}
export function enter(name: 'valley' | 'climb' | 'summit') { if (area) area.group.visible = false; area = areas[name]; area.group.visible = true; setHeight(area.height); }

/** pushes somebody out of houses, trees and walls */
export function collide(p: { x: number; z: number }, r: number) {
  for (const s of area.solids) {
    if (s.off) continue;
    if (s.r !== undefined) { const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m && d > 1e-4) { p.x = s.x + dx / d * m; p.z = s.z + dz / d * m; } continue; }
    const dx = p.x - s.x, dz = p.z - s.z, hw = s.hw! , hd = s.hd!, nx = clamp(dx, -hw, hw), nz = clamp(dz, -hd, hd), ex = dx - nx, ez = dz - nz, d = Math.hypot(ex, ez);
    if (d >= r) continue;
    if (d > 1e-4) { p.x = s.x + nx + ex / d * r; p.z = s.z + nz + ez / d * r; }
    else if (hw - Math.abs(dx) < hd - Math.abs(dz)) p.x = s.x + Math.sign(dx || 1) * (hw + r); else p.z = s.z + Math.sign(dz || 1) * (hd + r);
  }
  area.clampPos(p);
}
/** does a flying snowball touch something solid? */
export const blocked = (x: number, y: number, z: number, ground: number) => area.solids.some((s) => !s.off && y - ground < s.h && (s.r !== undefined ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.hw! && Math.abs(z - s.z) < s.hd!));
/** houses and trees in front of the player become see-through */
export function fadeFor(p: { x: number; z: number }) { for (const f of area.fades) { const hide = Math.abs(p.x - f.x) < f.w / 2 + 0.4 && p.z < f.z + 0.5 && p.z > f.z - f.d; const m = hide ? fadeMat : solidMat; if (f.mesh.material !== m) f.mesh.material = m; } }
export const along = (a: number, b: number, t: number) => lerp(a, b, t);
