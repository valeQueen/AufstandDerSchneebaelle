// The three places of the game: the valley with the village, the slope and the summit.
import * as THREE from 'three';
import { clamp, lerp, onTick, rng, scene, smooth } from './core';
import { Builder, C, fadeMat, farMat, glowMat, setHeight, solidMat } from './gfx';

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
  return h + Math.min(11, Math.max(0, Math.hypot(x, z) - 62) ** 1.35 * 0.35) * (Math.abs(x) < 9 && z < 0 ? 0.35 : 1);
}
export const snowBump = { value: 1.1 };
const snowGround = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (s) => { // little sparkles that twinkle when the camera moves
    s.uniforms.snowBump = snowBump;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),f.x),f.y);}\nuniform float snowBump; float sdrift(vec2 p){ float w=sin(dot(p,vec2(.83,.55))*3.1+ns(p*.6)*5.)*.5+.5; return w*w*.045+ns(p*.32)*.5+ns(p*1.3)*.06; }')
      // soft drifts and fine wind ripples: only the light changes, the ground stays flat
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 p=vW.xz; float fd=smoothstep(70.,12.,distance(cameraPosition,vW))*snowBump; vec2 e=vec2(.05,0.); float h0=sdrift(p), hx=sdrift(p+e.xy), hz=sdrift(p+e.yx); normal=normalize(normal-(viewMatrix*vec4(hx-h0,0.,hz-h0,0.)).xyz/e.x*fd); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.955+.06*ns(vW.xz*1.7)+.03*ns(vW.xz*6.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec2 c=floor(vW.xz*9.); float r=hs(c); vec3 vd=normalize(cameraPosition-vW); float tw=pow(max(0.,sin(r*90.+dot(vd,vec3(37.,23.,41.))*1.5)),24.); totalEmissiveRadiance+=step(.93,r)*tw*smoothstep(.5,.1,length(fract(vW.xz*9.)-.5))*smoothstep(38.,10.,distance(cameraPosition,vW))*vec3(.75,.85,1.);');
  };
  return m;
};
function groundMesh(w: number, d: number, seg: number, cx: number, cz: number, h: (x: number, z: number) => number, color: (x: number, z: number, c: THREE.Color) => void) {
  const g = new THREE.PlaneGeometry(w, d, seg, Math.round(seg * d / w)).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; p.setXYZ(i, x, h(x, z), z); color(x, z, c.set(0xf6faff)); c.toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, snowGround()); m.receiveShadow = true; return m;
}
const tmp = new THREE.Color();
export function tree(r: () => number, big = 1) {
  const b = new Builder(), h = (2.1 + r() * 1.3) * big, w = (1.15 + r() * 0.35) * big, col = r() > 0.5 ? C.pine : C.pine2;
  b.cyl(C.darkWood, 0.14 * big, 0.2 * big, 0.8 * big, 0, 0.35 * big, 0, {}, 8);
  for (let i = 0; i < 3; i++) { const k = 1 - i * 0.27, y = 0.75 * big + i * h * 0.3, a = r() * 6; b.cone(col, w * k, h * 0.55, 0, y + h * 0.22, 0, { ry: a }, 9).cone(C.snow, w * k * 0.78, h * 0.4, (r() - 0.5) * 0.1, y + h * 0.335, 0, { ry: a }, 9); }
  return b.build();
}
function house(b: Builder, o: { w: number; d: number; h: number; wall: number; door: number }) {
  const { w, d, h } = o;
  b.box(0x7a86a0, w + 0.2, 0.4, d + 0.2, 0, 0.1, 0).box(o.wall, w, h, d, 0, h / 2 + 0.2, 0);
  for (const s of [-1, 1]) b.box(C.darkWood, 0.2, h, 0.2, s * (w / 2 - 0.02), h / 2 + 0.2, d / 2);
  b.box(C.darkWood, w, 0.18, 0.16, 0, h + 0.15, d / 2).roof(o.wall, w, w * 0.46, d, 0, h + 0.2, 0).roof(C.snow, w + 1.3, w * 0.5 + 0.35, d + 1, 0, h + 0.22, 0, { sy: 1 });
  b.roof(o.wall, w - 0.1, w * 0.42, 0.1, 0, h + 0.18, d / 2 + 0.5).box(C.snow, w + 1.3, 0.22, d + 1, 0, h + 0.26, 0);
  b.box(o.door, 1, 1.75, 0.12, 0, 1.05, d / 2 + 0.04).ball(C.gold, 0.07, 0.34, 1.05, d / 2 + 0.14).ring(0x2fa36b, 0.24, 0.07, 0, 1.45, d / 2 + 0.14).ball(C.red, 0.07, 0, 1.24, d / 2 + 0.18).box(C.snowShade, 1.5, 0.18, 0.7, 0, 0.12, d / 2 + 0.45);
  for (const s of [-1, 1]) { const x = s * w * 0.32; b.box(C.darkWood, 1, 1, 0.1, x, h * 0.55 + 0.2, d / 2 + 0.03).box(C.glow, 0.8, 0.8, 0.1, x, h * 0.55 + 0.2, d / 2 + 0.05, { glow: true }).box(C.darkWood, 0.08, 0.8, 0.12, x, h * 0.55 + 0.2, d / 2 + 0.06).box(C.darkWood, 0.8, 0.08, 0.12, x, h * 0.55 + 0.2, d / 2 + 0.06).box(C.snow, 1.1, 0.14, 0.25, x, h * 0.55 - 0.32, d / 2 + 0.1); }
  b.ball(C.glow, 0.28, 0, h + w * 0.18 + 0.2, d / 2 + 0.5, { sz: 0.4, glow: true });
  b.box(0x9a5a4a, 0.6, 1.5, 0.6, w * 0.26, h + w * 0.4, -d * 0.2).box(C.snow, 0.75, 0.2, 0.75, w * 0.26, h + w * 0.4 + 0.8, -d * 0.2);
}
function newArea(name: string, height: Area['height'], clampPos: Area['clampPos']): Area { const a: Area = { name, group: new THREE.Group(), height, solids: [], clampPos, fades: [] }; areas[name] = a; return a; }
const LIGHTS = [0xff5a5a, 0xffd24a, 0x5ad1ff, 0x7be07a, 0xff8ad8];
export const dyn: { floe?: THREE.Object3D; gate?: THREE.Object3D; gateSolid?: Solid; star?: THREE.Object3D } = {};

function buildValley() {
  const a = newArea('valley', valley, (p) => { const d = Math.hypot(p.x, p.z), m = Math.abs(p.x) < 7 && p.z < -50 ? 68 : 64; if (d > m) { p.x *= m / d; p.z *= m / d; } });
  const r = rng(7), g = a.group;
  g.add(groundMesh(230, 230, 190, 0, 0, valley, (x, z, c) => { const d = pathD(x, z), sq = Math.hypot(x, z - 4); c.lerp(tmp.set(0xcfdcf3), Math.max(smooth(1 - (d - 1) / 1.5), smooth(1 - (sq - 8.5) / 3)) * 0.75); const e = Math.hypot(x, z); if (e > 66) c.lerp(tmp.set(0xdde9ff), 0.5); }));
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0) => { o.position.set(x, valley(x, z), z); o.rotation.y = ry; g.add(o); return o; };
  const model = (f: (b: Builder) => void, x: number, z: number, ry = 0) => { const b = new Builder(); f(b); return put(b.build(), x, z, ry); };
  const fadeable = (o: THREE.Object3D, x: number, z: number, w: number, d: number) => { const m = o.children[0] as THREE.Mesh; a.fades.push({ x, z, w, d, mesh: m }); };
  // houses: [x, z, w, d, h, wall, door]
  const hs = [[-9, 38, 5.4, 4.6, 2.7, 0xf2c98a, 0x3f7fc9], [-14, 9, 5.6, 4.6, 2.8, 0xe98d7a, 0x4f8a5c], [-12, -5, 5.2, 4.4, 2.6, 0x9ec5e8, 0xb3503e], [12, -6, 5.8, 4.6, 2.9, 0xf0b8c4, 0x6b4fa0], [10, 27, 5, 4.4, 2.6, 0xb9d8a0, 0xb3503e], [-12, 24, 5.2, 4.6, 2.7, 0xd9b3e6, 0x3f7fc9]];
  for (const [x, z, w, d, h, wall, door] of hs) { const o = model((b) => house(b, { w, d, h, wall, door }), x, z); a.solids.push({ x, z, hw: w / 2 + 0.2, hd: d / 2 + 0.2, h: 5 }); fadeable(o, x, z, w + 1.4, d + 5); }
  // the big tree on the square
  const xm = model((b) => { b.cyl(C.darkWood, 0.4, 0.5, 1.4, 0, 0.6, 0); for (let i = 0; i < 5; i++) { const k = 1 - i * 0.18, y = 1.1 + i * 1.35; b.cone(C.pine, 2.6 * k, 2.3, 0, y + 1.1, 0, { ry: i }, 14).cone(C.snow, 2.25 * k, 1.7, 0, y + 1.5, 0, { ry: i }, 14); for (let j = 0; j < 9 - i; j++) { const w = j / (9 - i) * Math.PI * 2 + i; b.ball(LIGHTS[(i + j) % 5], 0.14, Math.cos(w) * 2.5 * k, y + 0.12, Math.sin(w) * 2.5 * k, { glow: true }); } } }, 0, -1);
  a.solids.push({ x: 0, z: -1, r: 1.6, h: 6 }); fadeable(xm, 0, -1, 5, 8);
  const st = new Builder(); for (let i = 0; i < 5; i++) st.cone(0xffe27a, 0.2, 0.7, Math.sin(i * 1.2566) * 0.32, Math.cos(i * 1.2566) * 0.32, 0, { rz: -i * 1.2566, glow: true }, 4); st.ball(0xffe27a, 0.24, 0, 0, 0, { glow: true });
  dyn.star = put(st.build(), 0, -1); dyn.star.position.y += 9;
  // well, stalls, benches, lamps, post box, sledge
  model((b) => { b.cyl(C.stone, 0.95, 1.05, 0.9, 0, 0.45, 0).cyl(0x2a3a5a, 0.75, 0.75, 0.05, 0, 0.9, 0).ring(C.snow, 0.88, 0.13, 0, 0.95, 0, { rx: Math.PI / 2 }).box(C.wood, 0.12, 1.7, 0.12, -0.85, 1.5, 0).box(C.wood, 0.12, 1.7, 0.12, 0.85, 1.5, 0).roof(C.snow, 1.8, 0.8, 2.3, 0, 2.3, 0, { ry: Math.PI / 2 }); }, -6, 10); a.solids.push({ x: -6, z: 10, r: 1.15, h: 1.1 });
  for (const [x, z, c1] of [[7, 4, 0xd8433f], [-7.2, 1.5, 0x3f86e0], [6.5, 11, 0x2fa36b]] as const) { model((b) => { b.box(C.wood, 2.6, 0.9, 1.1, 0, 0.45, 0).box(C.snowShade, 2.8, 0.1, 1.3, 0, 0.93, 0); for (const s of [-1, 1]) b.box(C.darkWood, 0.1, 2.3, 0.1, s * 1.25, 1.15, -0.5).box(C.darkWood, 0.1, 2, 0.1, s * 1.25, 1, 0.5); for (let i = 0; i < 6; i++) b.box(i % 2 ? 0xffffff : c1, 0.48, 0.1, 1.7, -1.2 + i * 0.48, 2.25, 0, { rx: 0.2 }); for (let i = 0; i < 5; i++) b.ball(LIGHTS[(i * 2) % 5], 0.17, -0.95 + i * 0.47, 1.1, 0.1 * (i % 2)); b.ball(C.glow, 0.13, 0, 1.95, 0.55, { glow: true }); }, x, z); a.solids.push({ x, z, hw: 1.4, hd: 0.7, h: 1 }); }
  const lamps = [[3, 31], [-3, 22], [5.4, 16.5], [-3.4, -10], [3.2, -20], [-3, -32], [3.4, -42], [14, 9.5], [-16, -16], [20, -5.5], [-18, 15]];
  for (const [x, z] of lamps) { model((b) => { b.cyl(0x39435f, 0.06, 0.09, 2.6, 0, 1.3, 0, {}, 8).cyl(0x39435f, 0.2, 0.24, 0.14, 0, 0.08, 0).box(0xffe3a0, 0.3, 0.4, 0.3, 0, 2.75, 0, { glow: true }).cone(0x39435f, 0.32, 0.24, 0, 3.05, 0, { ry: Math.PI / 4 }, 4).ball(C.snow, 0.2, 0, 3.12, 0, { sy: 0.5 }); }, x, z); a.solids.push({ x, z, r: 0.2, h: 3 }); }
  model((b) => b.cyl(C.wood, 0.06, 0.06, 1, 0, 0.5, 0).box(C.red, 0.42, 0.36, 0.6, 0, 1.15, 0).box(C.snow, 0.5, 0.12, 0.68, 0, 1.37, 0), -5.2, 41, 0.5);
  model((b) => { for (const s of [-1, 1]) b.box(C.red, 0.07, 0.07, 1.5, s * 0.28, 0.1, 0).box(C.red, 0.07, 0.3, 0.07, s * 0.28, 0.25, -0.4).box(C.red, 0.07, 0.3, 0.07, s * 0.28, 0.25, 0.4).cyl(C.red, 0.035, 0.035, 0.35, s * 0.28, 0.25, 0.8, { rx: 0.4 }); for (let i = 0; i < 4; i++) b.box(C.wood, 0.14, 0.05, 1.25, -0.27 + i * 0.18, 0.42, 0); }, -3.6, 36.5, 0.9);
  for (const [x, z, ry] of [[4.5, 8, -0.6], [-4.8, -4, 2.4], [6, 35, -0.8]]) { model((b) => b.box(C.wood, 1.7, 0.1, 0.5, 0, 0.5, 0).box(C.wood, 1.7, 0.5, 0.08, 0, 0.85, -0.25).box(0x39435f, 0.1, 0.5, 0.45, -0.7, 0.25, 0).box(0x39435f, 0.1, 0.5, 0.45, 0.7, 0.25, 0).box(C.snow, 1.6, 0.09, 0.4, 0, 0.58, 0), x, z, ry); a.solids.push({ x, z, r: 0.7, h: 0.8 }); }
  // garden fence
  for (let i = 0; i < 26; i++) { const x = -13 + i, z = 48; model((b) => b.box(0xffffff, 0.2, 0.9, 0.08, 0, 0.45, 0).box(0xffffff, 1, 0.1, 0.05, 0.5, 0.6, 0).ball(C.snow, 0.12, 0, 0.92, 0), x, z); }
  a.solids.push({ x: 0, z: 48.2, hw: 14, hd: 0.5, h: 1 });
  // signposts
  const sign = (x: number, z: number, arrows: [number, number][]) => model((b) => { b.cyl(C.wood, 0.08, 0.1, 2.2, 0, 1.1, 0, {}, 8).ball(C.snow, 0.16, 0, 2.25, 0, { sy: 0.6 }); arrows.forEach(([ry, c], i) => b.box(c, 1.1, 0.3, 0.08, Math.cos(ry) * 0.45, 1.85 - i * 0.4, -Math.sin(ry) * 0.45, { ry })); }, x, z);
  sign(2.6, -12, [[Math.PI / 2, 0xbcd6ff], [0, 0x8ad2f0], [Math.PI, 0xf0a08a]]); a.solids.push({ x: 2.6, z: -12, r: 0.2, h: 2 });
  // contest field with bunting and a wooden stage
  model((b) => { for (let i = 0; i < 28; i++) { const w = i / 28 * Math.PI * 2; if (Math.cos(w) < -0.86) continue; const x = Math.cos(w) * 10.6, z = Math.sin(w) * 10.6; b.box(i % 2 ? C.red : 0xffffff, 0.16, 0.8, 0.16, x, 0.4, z).ball(LIGHTS[i % 5], 0.12, x, 0.9, z, { glow: true }); } }, contest.x, contest.z);
  model((b) => b.cyl(C.wood, 1.7, 1.8, 0.3, 0, 0.12, 0, {}, 24).cyl(C.red, 1.5, 1.5, 0.04, 0, 0.28, 0, {}, 24), contest.x - 3.4, contest.z - 7.2); model((b) => b.cyl(C.wood, 1.7, 1.8, 0.3, 0, 0.12, 0, {}, 24).cyl(0x3f86e0, 1.5, 1.5, 0.04, 0, 0.28, 0, {}, 24), contest.x + 3.4, contest.z - 7.2);
  // the snow fort: low walls to hide behind, the rebels' castle further up
  for (const [dx, dz, w] of FORT_WALLS) { model((b) => { const n = Math.round(w / 0.7); for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) b.box((i + j) % 2 ? C.snow : C.snowShade, 0.68, 0.5, 0.7, (i - (n - 1) / 2) * 0.7, 0.25 + j * 0.5, 0); for (let i = 0; i < n; i += 2) b.box(C.snow, 0.6, 0.22, 0.68, (i - (n - 1) / 2) * 0.7, 1.08, 0); }, fort.x + dx, fort.z + dz); a.solids.push({ x: fort.x + dx, z: fort.z + dz, hw: w / 2, hd: 0.35, h: 1.1 }); }
  model((b) => { for (const s of [-1, 1]) { b.cyl(C.snowShade, 1.6, 1.8, 4, s * 6, 2, 0, {}, 16).cone(0xb9d8ff, 1.9, 1.8, s * 6, 4.9, 0, {}, 16).cyl(C.darkWood, 0.04, 0.04, 1.2, s * 6, 6.2, 0).box(0x7c5cff, 0.8, 0.45, 0.04, s * 6 + 0.42, 6.5, 0); for (let i = 0; i < 8; i++) b.box(C.snow, 0.5, 0.4, 0.4, s * 6 + Math.cos(i * 0.785) * 1.5, 4.1, Math.sin(i * 0.785) * 1.5, { ry: -i * 0.785 }); b.box(0x4b567f, 0.4, 0.8, 0.1, s * 6, 2.5, 1.65); } b.box(C.snowShade, 10, 2.4, 1.2, 0, 1.2, 0).box(0x4b567f, 1.8, 1.8, 0.1, 0, 0.9, 0.62); for (let i = 0; i < 9; i++) b.box(C.snow, 0.7, 0.5, 1.1, -4.4 + i * 1.1, 2.6, 0); }, fort.x, fort.z - 13.5); a.solids.push({ x: fort.x, z: fort.z - 13.5, hw: 8, hd: 1.6, h: 5 });
  // the lake with its ice floe
  const water = new THREE.Mesh(new THREE.CircleGeometry(15.5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f6fb4, roughness: 0.15, metalness: 0.1, emissive: 0x12406e, emissiveIntensity: 0.5 })); put(water, lake.x, lake.z).position.y = 0.04;
  model((b) => { for (let i = 0; i < 34; i++) { const w = i / 34 * Math.PI * 2; b.ball(i % 3 ? C.snow : C.snowShade, 0.9 + r() * 0.6, Math.cos(w) * 15.9, 0, Math.sin(w) * 15.9, { sy: 0.45 }); } for (let i = 0; i < 12; i++) { const w = r() * 6.28, d = 11 + r() * 3.2; b.cyl(0xe2f5ff, 0.4 + r() * 0.5, 0.5, 0.12, Math.cos(w) * d, 0.07, Math.sin(w) * d, { ry: r() * 3 }, 6); } }, lake.x, lake.z);
  const fl = new Builder().cyl(0xd9f2ff, 9, 8.6, 0.5, 0, 0.05, 0, {}, 40).cyl(0xeef9ff, 8.8, 8.8, 0.03, 0, 0.31, 0, {}, 40).ring(0xff7a7a, 8.3, 0.07, 0, 0.33, 0, { rx: Math.PI / 2, sz: 0.3 }).ring(0x7db9ff, 2.2, 0.05, 0, 0.33, 0, { rx: Math.PI / 2, sz: 0.3 }); dyn.floe = put(fl.build(), lake.x, lake.z);
  a.solids.push({ x: lake.x, z: lake.z, r: 16.3, h: 0 });
  // ice gate in the north
  dyn.gate = model((b) => { for (let i = 0; i < 9; i++) { const x = -5.2 + i * 1.3; b.cyl(i % 2 ? 0x8fd4f5 : 0xb9e8ff, 0.5, 0.85, 4.6 + Math.sin(i * 2.1) * 1.3, x, 2.3, Math.sin(i * 1.7) * 0.4, { rz: Math.sin(i) * 0.08 }, 6); } b.box(0x9fdcf5, 10, 2.6, 0.9, 0, 1.3, 0); }, gate.x, gate.z - 4); dyn.gateSolid = { x: gate.x, z: gate.z - 4, hw: 6.2, hd: 1, h: 6 }; a.solids.push(dyn.gateSolid);
  for (const s of [-1, 1]) { model((b) => { for (let i = 0; i < 6; i++) b.ball(i % 2 ? C.stone : 0xa3b0c6, 2 + r() * 1.6, s * i * 2.6, 0.6 + r(), (r() - 0.5) * 2, { sy: 1.1 + r() * 0.5 }).ball(C.snow, 1.9 + r(), s * i * 2.6, 2.2 + r(), 0, { sy: 0.6 }); }, gate.x + s * 8.4, gate.z - 4); a.solids.push({ x: gate.x + s * 15, z: gate.z - 4, hw: 8.8, hd: 2.2, h: 5 }); }
  // trees
  const free = (x: number, z: number, gap: number) => pathD(x, z) > 2.6 + gap && Math.hypot(x, z - 4) > 15 && Math.hypot(x - contest.x, z - contest.z) > 13 && Math.hypot(x - fort.x, z - fort.z) > 16.5 && Math.hypot(x - lake.x, z - lake.z) > 19 && hs.every(([hx, hz]) => Math.abs(x - hx) > 5 || z - hz < -4.5 || z - hz > 6.5) && Math.hypot(x, z - 40) > 11 && !(Math.abs(x) < 30 && z < -50 && z > -58) && SPOTS.every((s) => Math.hypot(x - s.x, z - s.z) > 2.6);
  const ts: [number, number][] = [];
  for (let i = 0; i < 5200 && ts.length < 235; i++) { const w = r() * Math.PI * 2, d = Math.sqrt(r()) * 84, x = Math.cos(w) * d, z = Math.sin(w) * d, wood = x < -19 && z > -14 && z < 34; if (d < 60 && !wood && r() < 0.8) continue; const gap = wood ? 2.5 : d > 66 ? 2.6 : 4; if (!free(x, z, 0) || ts.some(([a1, b1]) => Math.hypot(a1 - x, b1 - z) < gap)) continue; ts.push([x, z]); const big = d > 66 ? 1.5 + r() * 0.6 : 0.95 + r() * 0.5, o = put(tree(r, big), x, z); if (d < 68) { a.solids.push({ x, z, r: 0.42 * big, h: 3 }); fadeable(o, x, z, 2.4 * big, 4.5); } }
  // mountains all round, the big one in the north wears the emperor's castle
  const mt = new Builder(), far = rng(3);
  for (let i = 0; i < 26; i++) { const w = i / 26 * Math.PI * 2 + far() * 0.1, d = 120 + far() * 30, h = 28 + far() * 30, x = Math.sin(w) * d, z = Math.cos(w) * d, ry = far() * 6; if (z < -90 && Math.abs(x) < 45) continue; mt.cone(0xa9c2ea, h * 0.75, h, x, h / 2 - 6, z, { ry }, 7).cone(0xf1f7ff, h * 0.39, h * 0.5, x, h * 0.755 - 6, z, { ry }, 7); }
  mt.cone(0x9db4e2, 48, 74, 0, 30, -140, { ry: 0.4 }, 9).cone(0xf1f7ff, 27, 42, 0, 47, -140, { ry: 0.4 }, 9).cyl(0x9b87ea, 4, 5, 10, 0, 68, -138).cone(0x6d4fe0, 5.4, 8, 0, 77, -138).cyl(0x9b87ea, 2.4, 3, 8, -6, 62, -136).cone(0x6d4fe0, 3.4, 6, -6, 69, -136).cyl(0x9b87ea, 2.4, 3, 8, 6, 62, -136).cone(0x6d4fe0, 3.4, 6, 6, 69, -136).box(0xffe08a, 1.4, 2.4, 0.4, 0, 69, -133.8, { glow: true }).box(0xffe08a, 0.9, 1.6, 0.4, -6, 63, -133.4, { glow: true }).box(0xffe08a, 0.9, 1.6, 0.4, 6, 63, -133.4, { glow: true });
  const mm = mt.build(false); (mm.children[0] as THREE.Mesh).material = farMat; g.add(mm);
}
export const FORT_WALLS: [number, number, number][] = [[-5, 4, 3.5], [0, 6.2, 3.5], [5, 4, 3.5], [-6.5, -4.5, 2.8], [-2.2, -6.5, 2.8], [2.2, -4, 2.8], [6.5, -6, 2.8]];
/** places where somebody or something hides, trees keep away from them */
export const SPOTS = [{ x: -15.5, z: 29.5 }, { x: -33, z: 14 }, { x: 14.5, z: 0.5 }, { x: -44, z: 4 }, { x: -50, z: 24 }, { x: 30, z: 34 }, { x: 52, z: 18 }, { x: 24, z: -32 }, { x: -20, z: -44 }, { x: -24, z: 42 }, { x: 38, z: -38 }, { x: -8, z: 14.5 }, { x: 12, z: 45 }];

// ---------- the slope: a wide lane that climbs to the north
export const CLIMB = { len: 96, half: 8.5 };
const slope = (x: number, z: number) => Math.max(0, -z) * 0.36 + Math.sin(z * 0.16) * 0.5 * smooth(-z / 10) + Math.max(0, Math.abs(x) - CLIMB.half) ** 1.5 * 0.5;
function buildClimb() {
  const a = newArea('climb', slope, (p) => { p.x = clamp(p.x, -CLIMB.half, CLIMB.half); p.z = clamp(p.z, -CLIMB.len, 5); }), r = rng(21), g = a.group;
  g.add(groundMesh(90, 170, 100, 0, -55, slope, (x, _z, c) => { if (Math.abs(x) < CLIMB.half) c.lerp(tmp.set(0xcfdcf2), 0.4); }));
  for (let i = 0; i < 70; i++) { const s = r() > 0.5 ? 1 : -1, x = s * (CLIMB.half + 1.6 + r() * 16), z = 18 - r() * 140; const o = r() > 0.35 ? tree(r, 1 + r() * 0.7) : new Builder().ball(C.stone, 1 + r(), 0, 0.3, 0, { sy: 0.8 + r() }).ball(C.snow, 1 + r() * 0.6, 0, 1.1, 0, { sy: 0.5 }).build(); o.position.set(x, slope(x, z), z); g.add(o); }
  for (const z of [-32, -64]) { const b = new Builder(); for (const s of [-1, 1]) b.cyl(C.wood, 0.14, 0.16, 4, s * 8.2, 2, 0).ball(C.snow, 0.26, s * 8.2, 4.05, 0); b.box(0x7c5cff, 16.4, 0.7, 0.08, 0, 3.6, 0).box(0xffffff, 16.4, 0.1, 0.1, 0, 3.25, 0); const o = b.build(); o.position.set(0, slope(0, z), z); g.add(o); }
  const top = new Builder(); for (const s of [-1, 1]) { top.cyl(0x9b87ea, 2.2, 2.6, 9, s * 6, 4, 0).cone(0x6d4fe0, 3, 4, s * 6, 10.4, 0); for (let i = 0; i < 2; i++) top.box(0xffe08a, 0.6, 1.1, 0.2, s * 6, 4 + i * 2.6, 2.35, { glow: true }); } top.box(0x9b87ea, 8, 2.4, 1.6, 0, 7, 0); const t = top.build(); t.position.set(0, slope(0, -103), -103); g.add(t);
}

// ---------- the summit
export const SUMMIT = { r: 15.5 };
function buildSummit() {
  const height = (x: number, z: number) => { const d = Math.hypot(x, z); return d < 19 ? 0 : -((d - 19) ** 1.4) * 0.6; };
  const a = newArea('summit', height, (p) => { const d = Math.hypot(p.x, p.z); if (d > SUMMIT.r) { p.x *= SUMMIT.r / d; p.z *= SUMMIT.r / d; } p.z = clamp(p.z, -3.5, 11.5); }), g = a.group, r = rng(5);
  g.add(groundMesh(110, 110, 110, 0, 0, height, (x, z, c) => { const d = Math.hypot(x, z); if (d < 17) c.lerp(tmp.set(Math.floor(d / 2.9) % 2 ? 0xb9c8f4 : 0xd8e2ff), 0.65); if (d > 24) c.lerp(tmp.set(0x8f9ddb), 0.6); }));
  const b = new Builder();
  for (let i = 0; i < 18; i++) { const w = i / 18 * Math.PI * 2; if (Math.cos(w) > 0.75) continue; const x = Math.sin(w) * 18.2, z = Math.cos(w) * 18.2, h = 2.5 + r() * 2.5; b.cyl(i % 2 ? 0x9b87ea : 0x8fd4f5, 0.2, 0.8, h, x, h / 2, z, { rz: (r() - 0.5) * 0.2 }, 6).ball(0xc9a8ff, 0.22, x, h + 0.2, z, { glow: true }); }
  b.box(0x6d4fe0, 4.4, 1, 3, 0, 0.5, -15.5).box(0x9b87ea, 3.8, 1, 2.4, 0, 1.3, -15.8).box(0x6d4fe0, 4, 7, 0.8, 0, 4.6, -17); for (const s of [-1, 1]) b.cone(C.gold, 0.6, 1.6, s * 1.7, 8.8, -17).box(0x9b87ea, 0.7, 1.3, 2.2, s * 1.7, 2.4, -15.8); b.ball(0xff7ae0, 0.55, 0, 7, -16.5, { glow: true });
  g.add(b.build());
  const far = new Builder(); for (let i = 0; i < 24; i++) { const w = i / 24 * Math.PI * 2, d = 95 + r() * 40, h = 30 + r() * 26, ry = r() * 6; far.cone(0x7d8fd6, h * 0.7, h, Math.sin(w) * d, h / 2 - 42, Math.cos(w) * d, { ry }, 7).cone(0xc6d4ff, h * 0.365, h * 0.5, Math.sin(w) * d, h * 0.755 - 42, Math.cos(w) * d, { ry }, 7); } const fm = far.build(false); (fm.children[0] as THREE.Mesh).material = farMat; g.add(fm);
}
export function buildWorld() {
  buildValley(); buildClimb(); buildSummit();
  for (const a of Object.values(areas)) { a.group.visible = false; scene.add(a.group); a.group.updateMatrixWorld(true); a.group.traverse((o) => { o.matrixAutoUpdate = false; }); }
  for (const o of [dyn.star!, dyn.gate!, dyn.floe!]) o.matrixAutoUpdate = true;
  let t = 0; onTick((dt) => { t += dt; if (dyn.star) { dyn.star.rotation.y = t * 0.8; } const k = 0.9 + Math.sin(t * 2.5) * 0.1; glowMat.color.setRGB(k, k, k); });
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
