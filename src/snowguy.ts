// Everyone made of snow: the little ball, the rebels, the snowmen and the emperor.
// Sugar snow with tiny sparkles, an ink line, the sparkle eyes of the game; hats, noses, scarves and arms are sculpted felt.
import * as THREE from 'three';
import { angDamp, clamp, damp, onTick, rand, scene, until } from './core';
import { Builder, C, H, K, asChar, blob, burst, soft, trace } from './gfx';
import { sfx } from './audio';
import { EYE, Eye, Sculpt, blush, felt, ink, mouthGeo, mouthMat, star4, sweep, type EyeMode } from './sculpt';

export interface Deco { hat: number; nose: number; eyes: number; scarf: number; arms: number; buttons: number }
export type Feel = 'happy' | 'angry' | 'sad' | 'wow' | 'sleep' | 'dizzy';
export const DECO_COUNT: Record<keyof Deco, number> = { hat: 7, nose: 5, eyes: 4, scarf: 6, arms: 4, buttons: 4 };
export const SCARFS = [0xd8433f, 0x3f86e0, 0x35a866, 0xffb52e, 0x9b5de5, 0xff7ab8];
const R = { base: 0.85, belly: 0.66, head: 0.5 }, Y = { base: 0.76, belly: 1.86, head: 2.72 };

const snowGeo = (() => { // a ball that looks patted together by hand
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.y * 8 - v.z * 4) * Math.sin(v.z * 6 + v.x * 2); v.multiplyScalar(1 + n * 0.022); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
})();
/** sugar snow: bright, blue in the shade, with tiny sparkles that twinkle when the camera moves */
export const snowMat = (tint = 0xffffff) => {
  const m = soft(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.92, emissive: 0x6f95cc, emissiveIntensity: 0.16 }), 0.45, 0.42), prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;\nfloat sh3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 q = vSP * 30.; vec3 c = floor(q); float h = sh3(c); vec3 f = fract(q) - .5 - (vec3(sh3(c + 1.3), sh3(c + 2.1), sh3(c + 3.7)) - .5) * .6;
        float tw = fract(h * 91.7 + dot(normalize(vViewPosition), vec3(2.3, 3.1, 1.7)) * 1.6);
        float sp = step(.7, h) * smoothstep(.17, .0, length(f)) * smoothstep(.5, 1., tw) * (1. - smoothstep(.25, .7, length(fwidth(q))));
        totalEmissiveRadiance += vec3(1., .97, .88) * sp * 2.4; }`);
  };
  m.customProgramCacheKey = () => 'sugar'; return m;
};
const BASE = new THREE.Color(0x6f95cc), WHITE = new THREE.Color(0xffffff), SNOW_INK = 0x34407a;
/** which snowman stands at this position (targets only know positions) */
const byPos = new WeakMap<THREE.Vector3, SnowGuy>();
export const snowGuyAt = (p: THREE.Vector3) => byPos.get(p);
const navyMat = new THREE.MeshStandardMaterial({ color: EYE.navy, roughness: 0.4 }), whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, emissive: 0xffffff, emissiveIntensity: 0.35 });
const frownGeo = (() => { const g = mouthGeo.clone(), c = g.attributes.color, k = new THREE.Color(0x4a1838); for (let i = 0; i < c.count; i++) c.setXYZ(i, k.r, k.g, k.b); return g; })();
const browGeo = sweep([[-0.08, -0.012, 0], [0, 0.014, 0], [0.08, -0.012, 0]], (t) => 0.026 * Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * t)), 0.55), 16, 8, 0.75);
const scleraGeo = new THREE.SphereGeometry(1, 20, 14);
const ZAX = new THREE.Vector3(0, 0, 1), nB = new THREE.Vector3();
const onBall = (o: THREE.Object3D, x: number, y: number, r: number, lift = 0) => { const n = nB.set(x, y, Math.sqrt(Math.max(0.01, r * r - x * x - y * y))).normalize(); o.position.copy(n).multiplyScalar(r + lift); o.quaternion.setFromUnitVectors(ZAX, n); return o; };

// ---- hats: sculpted felt, cached by shape; small shiny bits from the Builder on top. Units: the head is about 0.74 big here.
const GOLD = 0xffc940, NAVY = 0x22263a;
function hatSculpt(i: number) {
  const s = new Sculpt(), d = new Builder();
  if (i === 0) { // top hat with a red band and holly
    s.cyl(NAVY, 0.66, 0.05, 0.024, 0, 0.02, 0, { k: 0, kind: K.cloth }).torus(NAVY, 0.64, 0.035, 0, 0.045, 0, { k: 0.02, kind: K.cloth }).cyl(NAVY, 0.42, 0.68, 0.05, 0, 0.36, 0, { k: 0.03, kind: K.cloth });
    s.cyl(0xd8433f, 0.5, 0.14, 0, 0, 0.15, 0, { paint: true, kind: K.gloss, cb: 0.006 });
    const a = 0.55, x = Math.sin(a) * 0.43, z = Math.cos(a) * 0.43;
    for (const t of [-1, 1]) d.ball(0x2f8a4a, 0.1, x + t * 0.08, 0.17, z, { sx: 1.3, sy: 0.55, sz: 0.3, ry: a, rz: t * 0.5, k: K.gloss }, 12);
    for (let k = 0; k < 3; k++) d.ball(0xe0303a, 0.045, x + (k - 1) * 0.04, 0.19 + (k === 1 ? 0.04 : 0), z + 0.03, { k: K.gloss }, 10);
  }
  if (i === 1) { // cooking pot with a long handle
    s.cyl(0xb9c4d3, 0.56, 0.5, 0.04, 0, 0.2, 0, { k: 0, kind: K.metal }).torus(0xcfd7e3, 0.57, 0.035, 0, -0.03, 0, { k: 0.015, kind: K.metal }).torus(0xcfd7e3, 0.54, 0.025, 0, 0.42, 0, { k: 0.02, kind: K.metal });
    s.cone(0x3a3f52, [0.5, 0.28, 0], [1.08, 0.38, 0], 0.06, 0.075, { k: 0.02 }).sphere(0x3a3f52, 0.035, 1.02, 0.37, 0, { sub: true, k: 0.01 });
    for (const t of [-1, 1]) d.ball(0x8c98ac, 0.03, 0.555, 0.28, t * 0.07, { k: K.metal }, 8);
  }
  if (i === 2) { // bobble hat
    s.ell(0x3f86e0, 0.6, 0.6, 0.6, 0, 0, 0, { cut: 0.0, k: 0, kind: K.knit }).cyl(0xffffff, 0.62, 0.2, 0.08, 0, 0.06, 0, { k: 0.02, kind: K.knit });
    s.cyl(0xffffff, 0.8, 0.07, 0, 0, 0.36, 0, { paint: true, cb: 0.006 }).sphere(0xffffff, 0.2, 0, 0.66, 0, { k: 0.04, kind: K.fur, lump: 0.025, lf: 14 });
  }
  if (i === 3) { // golden crown (the prize kind: round tips)
    s.ell(0xd8433f, 0.44, 0.3, 0.44, 0, 0.1, 0, { cut: 0, k: 0, kind: K.cloth }).cyl(GOLD, 0.5, 0.26, 0.03, 0, 0.11, 0, { k: 0.02, kind: K.metal });
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, x = Math.sin(a) * 0.47, z = Math.cos(a) * 0.47; s.cone(GOLD, [x, 0.2, z], [x * 1.04, 0.44, z * 1.04], 0.1, 0.03, { k: 0.03, kind: K.metal }).sphere(0xfff3d6, 0.05, x * 1.04, 0.47, z * 1.04, { k: 0.01, kind: K.gloss }); }
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; d.ball(k % 2 ? 0xe84a8a : 0x46b4ff, 0.06, Math.sin(a) * 0.52, 0.11, Math.cos(a) * 0.52, { sz: 0.6, ry: a, k: K.gloss }, 12); }
  }
  if (i === 4) { // pirate hat with skull and bones
    s.ell(NAVY, 0.88, 0.42, 0.34, 0, 0, 0, { cut: 0, k: 0, kind: K.cloth }).ell(NAVY, 0.4, 0.2, 0.6, 0, 0.47, 0, { sub: true, k: 0.12 });
    s.cyl(GOLD, 1, 0.045, 0, 0, 0.03, 0, { paint: true, kind: K.metal, cb: 0.006 });
    d.ball(0xfaf6ee, 0.11, 0, 0.22, 0.31, { sz: 0.45 }, 14).rbox(0xfaf6ee, 0.12, 0.06, 0.04, 0.02, 0, 0.13, 0.3).ball(NAVY, 0.03, -0.04, 0.23, 0.36, { sz: 0.4 }, 8).ball(NAVY, 0.03, 0.04, 0.23, 0.36, { sz: 0.4 }, 8);
    for (const t of [-1, 1]) d.capsule(0xfaf6ee, 0.022, 0.26, 0, 0.17, 0.27, { rz: t * 1.0 });
  }
  if (i === 5) { // a big satin bow with polka dots
    for (const t of [-1, 1]) { s.ell(0xff7ab8, 0.3, 0.2, 0.13, t * 0.3, 0.14, 0, { rz: -t * 0.35, k: 0.04, kind: K.gloss }).ell(0xff7ab8, 0.13, 0.07, 0.3, t * 0.32, 0.15, 0, { rz: -t * 0.35, sub: true, k: 0.03 }); s.box(0xff7ab8, 0.13, 0.34, 0.06, 0.03, t * 0.12, -0.04, 0.12, { rz: t * 0.5, k: 0.03, kind: K.gloss }); }
    s.sphere(0xff5aa0, 0.13, 0, 0.12, 0.04, { k: 0.03, kind: K.gloss });
    for (const [x, y] of [[-0.42, 0.2], [-0.25, 0.05], [-0.3, 0.28], [0.42, 0.2], [0.25, 0.05], [0.3, 0.28]]) s.sphere(0xffffff, 0.04, x, y, 0.12, { paint: true, cb: 0.008 });
  }
  if (i === 6) { // wizard hat with a bent tip and golden stars
    s.cyl(0x6f45c9, 0.7, 0.05, 0.025, 0, 0.02, 0, { k: 0, kind: K.cloth }).chain(0x6f45c9, [[0, 0.04, 0], [0, 0.45, -0.02], [0.08, 0.82, -0.06], [0.28, 1.08, -0.1]], [0.46, 0.3, 0.15, 0.04], { k: 0.06, kind: K.cloth });
    s.cyl(GOLD, 1, 0.08, 0, 0, 0.1, 0, { paint: true, kind: K.metal, cb: 0.006 });
    d.ball(GOLD, 0.07, 0.31, 1.1, -0.1, { k: K.metal }, 12);
    for (const [a, y, r] of [[0.3, 0.3, 0.07], [-0.6, 0.55, 0.05], [0.9, 0.62, 0.045]]) { const rr = 0.47 - y * 0.33; d.shape(GOLD, star4(r, 0.45, 5), 0.02, Math.sin(a) * rr, y, Math.cos(a) * rr, { ry: a, k: K.metal }, 0.006); }
  }
  if (i === 7) { // flower pot (a spy's disguise)
    s.cyl(0xc96a3f, 0.46, 0.4, 0.05, 0, 0.18, 0, { taper: 0.3, k: 0, kind: K.plaster }).cyl(0xb85a33, 0.58, 0.13, 0.04, 0, 0.42, 0, { k: 0.02, kind: K.plaster }).cyl(0x4a3024, 0.5, 0.04, 0.02, 0, 0.48, 0, { k: 0.02, kind: K.stone });
    s.cone(0x3d8a5a, [0, 0.48, 0], [0.02, 0.92, 0], 0.04, 0.035, { k: 0.02 });
    for (const t of [-1, 1]) s.ell(0x3d8a5a, 0.2, 0.06, 0.11, t * 0.18, 0.66, 0, { rz: t * 0.5, k: 0.03, kind: K.gloss });
    for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4 + Math.PI / 2; s.ell(0xff7ab8, 0.12, 0.12, 0.05, Math.cos(a) * 0.14, 1.0 + Math.sin(a) * 0.14, 0.03, { rz: a, k: 0.025, kind: K.gloss }); }
    s.sphere(0xffd84a, 0.08, 0.0, 1.0, 0.07, { k: 0.02 });
  }
  if (i === 8) { // toadstool
    s.ell(0xd8433f, 0.78, 0.5, 0.78, 0, -0.04, 0, { cut: 0.05, k: 0, kind: K.gloss }).torus(0xfff1d8, 0.66, 0.05, 0, 0.02, 0, { k: 0.04 });
    for (const [a, h2, r] of [[0.3, 0.75, 0.14], [2.2, 0.7, 0.12], [4.1, 0.72, 0.13], [1.2, 0.35, 0.1], [3.3, 0.4, 0.1], [5.3, 0.38, 0.1], [0, 0.05, 0.1]]) { const e = Math.acos(Math.min(1, h2)), x = Math.sin(e) * Math.sin(a) * 0.78, z = Math.sin(e) * Math.cos(a) * 0.78, y = -0.04 + Math.cos(e) * 0.5; s.sphere(0xfffaf0, r, x, y, z, { paint: true, kind: K.plain, cb: 0.01 }); }
  }
  if (i === 9) { // present with ribbon and bow
    s.box(0xd8433f, 0.8, 0.5, 0.8, 0.06, 0, 0.18, 0, { k: 0, kind: K.cloth });
    s.box(GOLD, 0.17, 0.7, 1, 0, 0, 0.18, 0, { paint: true, kind: K.gloss, cb: 0.005 }).box(GOLD, 1, 0.7, 0.17, 0, 0, 0.18, 0, { paint: true, kind: K.gloss, cb: 0.005 });
    for (const t of [-1, 1]) s.ell(GOLD, 0.17, 0.12, 0.08, t * 0.15, 0.5, 0, { rz: -t * 0.5, k: 0.03, kind: K.gloss }).ell(GOLD, 0.08, 0.05, 0.2, t * 0.17, 0.51, 0, { rz: -t * 0.5, sub: true, k: 0.02 });
    s.sphere(GOLD, 0.07, 0, 0.47, 0, { k: 0.03, kind: K.gloss });
  }
  if (i === 10) { // the rebels' helmet: purple steel, golden rim and cheek guards, an ice crystal on top
    s.ell(0x5d57a8, 0.6, 0.44, 0.6, 0, -0.02, 0, { cut: 0, k: 0, kind: K.metal }).torus(GOLD, 0.6, 0.045, 0, 0.0, 0, { k: 0.015, kind: K.metal });
    s.box(0x2a2c5a, 0.62, 0.05, 0.22, 0.022, 0, 0.0, 0.56, { rx: 0.18, k: 0.03, kind: K.metal });
    for (const t of [-1, 1]) s.box(0x5d57a8, 0.08, 0.36, 0.26, 0.035, t * 0.58, -0.12, 0.08, { rz: t * 0.12, k: 0.03, kind: K.metal });
    s.box(GOLD, 0.1, 0.5, 1.4, 0, 0, 0.3, 0, { paint: true, kind: K.metal, cb: 0.006 });
    d.cyl(GOLD, 0.07, 0.1, 0.08, 0, 0.47, 0, { k: K.metal }, 10).cone(0xbdf3ff, 0.075, 0.26, 0, 0.64, 0, { k: K.ice }, 5).cone(0xe8fdff, 0.04, 0.14, 0.07, 0.56, 0, { rz: -0.6, k: K.ice }, 4).cone(0xe8fdff, 0.04, 0.14, -0.07, 0.56, 0, { rz: 0.6, k: K.ice }, 4);
    d.shape(GOLD, star4(0.1, 0.42, 4), 0.025, 0, 0.2, 0.555, { rx: -0.42, k: K.metal }, 0.008);
  }
  if (i === 11) { // Emperor Clink's crown: ermine, gold, purple velvet, ice spikes and glowing gems
    s.torus(0xfaf8ff, 0.56, 0.11, 0, 0.04, 0, { k: 0, kind: K.fur, lump: 0.012, lf: 30 }).cyl(0xf5b52a, 0.52, 0.34, 0.03, 0, 0.22, 0, { k: 0.02, kind: K.metal });
    s.ell(0x6a2fb0, 0.46, 0.34, 0.46, 0, 0.3, 0, { cut: 0, k: 0.03, kind: K.cloth }).sphere(0xf5b52a, 0.09, 0, 0.66, 0, { k: 0.03, kind: K.metal });
    s.torus(0xffe08a, 0.525, 0.02, 0, 0.37, 0, { k: 0.01, kind: K.metal });
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 + 0.3; s.ell(0x1b2350, 0.025, 0.05, 0.02, Math.sin(a) * 0.665, 0.05 + (k % 2) * 0.03, Math.cos(a) * 0.665, { ry: a, paint: true, cb: 0.006 }); }
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, x = Math.sin(a), z = Math.cos(a);
      if (k % 2 === 0) d.cone(0xb8f4ff, 0.1, 0.62, x * 0.47, 0.62, z * 0.47, { rx: z * 0.15, rz: -x * 0.15, k: K.ice }, 5).cone(0xe8fdff, 0.05, 0.3, x * 0.5, 0.5, z * 0.5, { rx: z * 0.3, rz: -x * 0.3, k: K.ice }, 4);
      else d.cone(0xf5b52a, 0.08, 0.26, x * 0.5, 0.5, z * 0.5, { k: K.metal }, 6).ball(0xffe08a, 0.035, x * 0.5, 0.64, z * 0.5, { k: K.metal }, 8);
      d.add(new THREE.OctahedronGeometry(0.06), k % 2 ? 0xd06bff : 0x7fe8ff, x * 0.535, 0.22, z * 0.535, { ry: a, sy: 1.3, glow: true });
    }
    d.add(new THREE.OctahedronGeometry(0.12), 0xff5ad8, 0, 0.24, 0.56, { sy: 1.25, sz: 0.6, glow: true }).ring(0xffe08a, 0.12, 0.022, 0, 0.24, 0.55, { k: K.metal }, 24);
    d.add(new THREE.OctahedronGeometry(0.09), 0xbff6ff, 0, 0.84, 0, { sy: 1.6, glow: true });
  }
  return { s, d };
}
const HAT_CELL = [0.022, 0.022, 0.024, 0.02, 0.022, 0.018, 0.022, 0.018, 0.024, 0.022, 0.022, 0.02], HAT_TRIS = [1800, 1600, 1800, 2400, 1600, 1800, 1800, 2000, 1800, 1500, 1300, 2600];
export function hatModel(i: number) {
  const { s, d } = hatSculpt(i), g = new THREE.Group(); g.add(s.part(HAT_CELL[i], 'hat' + i, HAT_TRIS[i])); g.add(felt(d.build(false))); return g;
}
export function noseModel(i: number) {
  const s = new Sculpt(), g = new THREE.Group();
  if (i === 0) { s.chain(C.carrot, [[0, 0, -0.02], [0, -0.015, 0.3], [0, -0.05, 0.6]], [0.11, 0.065, 0.016], { k: 0.04 }); for (const z of [0.1, 0.21, 0.33]) { const r = z < 0.3 ? 0.11 - (z + 0.02) / 0.32 * 0.045 : 0.065 - (z - 0.3) / 0.3 * 0.049; s.torus(C.carrot, r + 0.006, 0.009, 0, -z * 0.05, z, { rx: Math.PI / 2, sub: true, k: 0.008 }); } s.cone(0xff9f45, [0, 0, 0.45], [0, -0.05, 0.62], 0.04, 0.02, { paint: true, cb: 0.04 }); }
  if (i === 1) s.sphere(0xe8343c, 0.16, 0, 0, 0.08, { k: 0, kind: K.gloss });
  if (i === 2) { s.cone(0xfff8f2, [0, 0, -0.02], [0, 0, 0.5], 0.075, 0.07, { k: 0, kind: K.gloss }); for (let k = 0; k < 4; k++) s.box(0xe0303a, 0.3, 0.035, 0.07, 0, 0, 0, 0.06 + k * 0.13, { rx: 0.7, paint: true, kind: K.gloss, cb: 0.006 }); }
  if (i === 3) s.ell(0x5fae4a, 0.09, 0.085, 0.24, 0, -0.01, 0.2, { k: 0, kind: K.gloss, lump: 0.012, lf: 28 }).ell(0x4c9a3c, 0.1, 0.03, 0.3, 0, 0.05, 0.2, { paint: true, cb: 0.03 });
  if (i === 4) s.sphere(0xffb39e, 0.15, 0, -0.02, 0.07, { k: 0, lump: 0.025, lf: 9 }).sphere(0xffc9b8, 0.08, 0.05, 0.04, 0.17, { paint: true, cb: 0.05 });
  g.add(s.part([0.012, 0.014, 0.012, 0.012, 0.014][i], 'nose' + i, [900, 500, 800, 700, 600][i])); return g;
}
function armModel(i: number, side: number) {
  const s = new Sculpt(), x = side, g = new THREE.Group();
  if (i === 0) { const bark = 0x6b4630; s.chain(bark, [[0, 0, 0], [x * 0.4, 0.05, 0.01], [x * 0.75, 0.02, 0.02], [x * 1.0, 0.08, 0.02]], [0.05, 0.038, 0.028, 0.018], { k: 0.015, kind: K.bark }); s.cone(bark, [x * 0.55, 0.04, 0.01], [x * 0.75, 0.26, 0.03], 0.022, 0.012, { k: 0.02, kind: K.bark }).cone(bark, [x * 0.92, 0.06, 0.02], [x * 1.1, 0.2, 0.05], 0.016, 0.01, { k: 0.015, kind: K.bark }).cone(bark, [x * 0.95, 0.07, 0.02], [x * 1.12, -0.03, 0.06], 0.015, 0.01, { k: 0.015, kind: K.bark }); }
  if (i === 1) { s.cone(0xf4f9ff, [0, 0, 0], [x * 0.5, 0.02, 0], 0.17, 0.15, { k: 0, kind: K.snow }); s.ell(0xe0303a, 0.25, 0.23, 0.23, x * 0.74, 0.02, 0.02, { k: 0.03, kind: K.gloss }).ell(0xe0303a, 0.09, 0.12, 0.08, x * 0.66, 0.16, 0.12, { rz: x * 0.4, k: 0.04, kind: K.gloss }).torus(0xfaf6ee, 0.15, 0.05, x * 0.53, 0.02, 0, { rz: Math.PI / 2, k: 0.02, kind: K.cloth }); }
  if (i === 2) { s.cone(0xd9a066, [0, 0, 0], [x * 0.92, 0.02, 0], 0.035, 0.032, { k: 0, kind: K.wood }).ell(0xd9a066, 0.2, 0.05, 0.14, x * 1.08, 0.03, 0, { k: 0.04, kind: K.wood }).ell(0xd9a066, 0.15, 0.04, 0.1, x * 1.1, 0.07, 0, { sub: true, k: 0.02 }); }
  if (i === 3) { const pts: [number, number, number][] = [[0, 0, 0], [x * 0.5, 0.01, 0], [x * 0.85, 0.03, 0], [x * 1.0, 0.13, 0], [x * 0.98, 0.27, 0], [x * 0.86, 0.3, 0]]; s.chain(0xfff8f2, pts, [0.07, 0.07, 0.07, 0.07, 0.07, 0.065], { k: 0.03, kind: K.gloss }); for (let k = 0; k < 7; k++) s.box(0xe0303a, 0.05, 0.3, 0.3, 0, x * (0.1 + k * 0.13), 0.02, 0, { rz: x * 0.6, paint: true, kind: K.gloss, cb: 0.006 }); s.box(0xe0303a, 0.3, 0.04, 0.3, 0, x * 0.95, 0.22, 0, { rz: x * 0.3, paint: true, kind: K.gloss, cb: 0.006 }); }
  g.add(s.part([0.014, 0.02, 0.014, 0.016][i], 'arm' + i + x, [900, 1200, 800, 1000][i])); return g;
}
/** scarf (knitted, white stripes and fringes) and buttons, in body coordinates */
function decoModel(d: Deco) {
  const g = new THREE.Group(), sc = SCARFS[d.scarf], s = new Sculpt();
  s.torus(sc, 0.46, 0.13, 0, 2.33, 0, { k: 0, kind: K.knit, rx: 0.05 });
  s.box(sc, 0.25, 0.62, 0.1, 0.045, 0.25, 1.98, 0.6, { rx: -0.14, rz: 0.1, k: 0.06, kind: K.knit }).box(sc, 0.23, 0.42, 0.09, 0.04, -0.1, 2.1, 0.62, { rx: -0.2, rz: -0.25, k: 0.06, kind: K.knit });
  for (const y of [1.78, 1.9]) s.box(0xffffff, 0.4, 0.05, 0.3, 0, 0.27, y, 0.62, { rx: -0.14, rz: 0.1, paint: true, cb: 0.006 });
  s.box(0xffffff, 0.4, 0.05, 0.3, 0, -0.06, 1.97, 0.66, { rx: -0.2, rz: -0.25, paint: true, cb: 0.006 });
  g.add(s.part(0.024, 'scarf', 2200));
  const f = new Builder(); for (let k = 0; k < 5; k++) f.capsule(sc, 0.016, 0.07, -0.09 + k * 0.045, -0.045, 0); const fr = felt(f.build(false)); fr.position.set(0.282, 1.665, 0.645); fr.rotation.set(-0.14, 0, 0.1); g.add(fr);
  const b = new Builder(), bt = d.buttons;
  for (let i = 0; i < 3; i++) {
    const a = 0.35 - i * 0.4, y = Y.belly + Math.sin(a) * R.belly * 0.99, z = Math.cos(a) * R.belly * 0.99, x = -0.04, o = { rx: Math.PI / 2 - a };
    if (bt === 0) b.blob(0x1e2236, 0.075, x, y, z, { k: K.gloss }, 0.25, i + 2, 12);
    else if (bt === 1) { b.cyl(0xd9a066, 0.11, 0.1, 0.05, x, y, z, { ...o, k: K.plaster }, 18); for (let k = 0; k < 4; k++) { const q = k * 1.7 + i; b.ball(0x5c3a28, 0.022, x + Math.cos(q) * 0.055, y + Math.sin(q) * 0.055 * Math.cos(a), z + 0.025, { k: K.gloss }, 6); } }
    else if (bt === 2) b.add(new THREE.OctahedronGeometry(0.1, 0), [0x46b4ff, 0xe84a8a, 0x35d088][i], x, y, z, { ...o, sy: 0.6, k: K.gloss });
    else b.shape(GOLD, star4(0.11, 0.45, 5), 0.04, x, y, z, { rx: -a, k: K.metal }, 0.012);
  }
  g.add(felt(b.build()));
  return g;
}
/** the cool star-shaped sunglasses */
function shades() {
  const b = new Builder();
  for (const t of [-1, 1]) b.shape(0xff5aa0, star4(0.17, 0.55, 5), 0.03, t * 0.18, 0.1, 0.485, { ry: t * 0.3, k: K.gloss }, 0.012).shape(EYE.navy, star4(0.13, 0.55, 5), 0.03, t * 0.18 + t * 0.003, 0.1, 0.5, { ry: t * 0.3, k: K.gloss }, 0.01).rbox(0xffffff, 0.06, 0.012, 0.01, 0.005, t * 0.18 - 0.03, 0.15, 0.53, { ry: t * 0.3, rz: 0.6 });
  b.rbox(0xff5aa0, 0.14, 0.035, 0.03, 0.012, 0, 0.13, 0.51);
  return felt(b.build(false));
}
// the shapes of all hats are prepared in the background right from the start (the ones on the title screen first)
for (let i = 0; i < 12; i++) hatSculpt(i).s.warm(HAT_CELL[i], 'hat' + i, HAT_TRIS[i], [10, 1, 7, 8, 9].includes(i) ? 1 : 0);

export class SnowGuy {
  root = new THREE.Group(); private squash = new THREE.Group(); private roller = new THREE.Group(); private face = new THREE.Group();
  headG = new THREE.Group(); private bodyG = new THREE.Group(); private arms: THREE.Group[] = [];
  pos = this.root.position; vel = new THREE.Vector3(); yaw = 0; yawTo = 0; mat: THREE.MeshStandardMaterial;
  size = 1; sizeTo = 1; man = false; feel: Feel = 'happy'; talk = 0; hop = 0; air = 0; vy = 0; squashV = 0; squashS = 0; rollA = 0; wave = 0; lean = 0;
  rolls = true; leaves = true; visible = true; pitch = 520; private walked = 0; private blink = rand(3);
  private eyes: THREE.Group[] = []; private looks: Eye[] = []; private brows: THREE.Mesh[] = []; private mouth: THREE.Mesh; private hatG = new THREE.Group(); private noseG = new THREE.Group(); private off: () => void;
  private glasses?: THREE.Group; private whites: THREE.Mesh[] = []; private big = false; private googly = false;
  constructor(o: { size?: number; tint?: number; feel?: Feel; man?: boolean; hat?: number; deco?: Deco; pitch?: number } = {}) {
    this.mat = snowMat(o.tint); this.size = this.sizeTo = o.size ?? 1; this.feel = o.feel ?? 'happy'; this.pitch = o.pitch ?? 520;
    const ball = (r: number) => { const m = new THREE.Mesh(snowGeo, this.mat); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; ink(m, SNOW_INK); return m; };
    this.roller.add(ball(R.head), this.face, this.hatG); this.headG.add(this.roller);
    const b1 = ball(R.base), b2 = ball(R.belly); b1.position.y = Y.base; b2.position.y = Y.belly; this.bodyG.add(b1, b2);
    this.squash.add(this.headG, this.bodyG); this.root.add(this.squash); scene.add(this.root);
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(), e = new Eye(s), w = new THREE.Mesh(scleraGeo, whiteMat);
      e.g.scale.set(0.088, 0.112, 0.05); w.scale.set(0.125, 0.145, 0.035); w.visible = false; eye.add(w, e.g);
      onBall(eye, s * 0.17, 0.08, 0.497); this.eyes.push(eye); this.looks.push(e); this.whites.push(w); this.face.add(eye);
      const brow = new THREE.Mesh(browGeo, navyMat); this.brows.push(brow); this.face.add(brow);
      const ch = blush(0xff8fae, 0.5); ch.scale.setScalar(0.075); onBall(ch, s * 0.29, -0.07, 0.5, 0.012); this.face.add(ch);
    }
    this.mouth = new THREE.Mesh(mouthGeo, mouthMat); this.face.add(this.mouth, this.noseG);
    this.noseG.position.set(0, -0.01, 0.48); this.hatG.position.y = 0.41; this.hatG.scale.setScalar(0.68);
    if (o.hat !== undefined) this.setHat(o.hat);
    if (o.deco) this.dress(o.deco);
    this.setMan(o.man ?? false);
    this.root.add(this.shadow); byPos.set(this.pos, this); felt(this.root); asChar(this.root);
    this.off = onTick((dt) => this.tick(dt)); this.tick(0);
  }
  setHat(i: number) { this.hatG.clear(); if (i >= 0) this.hatG.add(hatModel(i)); }
  private fl = 0; private shadow = blob();
  /** a short white flash when hit */
  flash(s = 0.16) { this.fl = s; }
  setMan(on: boolean) { this.man = on; this.bodyG.visible = on; this.headG.position.y = on ? Y.head : R.head * 0.97; this.roller.rotation.set(0, 0, 0); }
  showParts(base: boolean, belly: boolean, head: boolean) { this.bodyG.visible = true; this.bodyG.children[0].visible = base; this.bodyG.children[1].visible = belly; for (const c of this.bodyG.children.slice(2)) c.visible = belly; this.headG.visible = head; }
  dress(d: Deco) {
    this.setHat(d.hat); this.noseG.clear(); this.noseG.add(noseModel(d.nose));
    this.googly = d.eyes === 1; this.big = d.eyes === 3; this.whites.forEach((w) => { w.visible = this.googly; });
    if (this.glasses) this.face.remove(this.glasses); this.glasses = undefined;
    if (d.eyes === 2) { this.glasses = shades(); this.face.add(this.glasses); }
    this.bodyG.children.slice(2).forEach((c) => this.bodyG.remove(c)); this.arms = [];
    this.bodyG.add(decoModel(d));
    for (const k of [-1, 1]) { const a = armModel(d.arms, k); a.position.set(k * R.belly * 0.86, Y.belly + 0.16, 0.05); this.bodyG.add(a); this.arms.push(a); }
  }
  get radius() { return (this.man ? R.base : R.head) * this.size; }
  get height() { return (this.man ? 3.25 : 1) * this.size; }
  headPos(v = new THREE.Vector3()) { return v.copy(this.pos).setY(this.pos.y + (this.man ? Y.head : 0.5) * this.size); }
  look(p: { x: number; z: number }) { this.yawTo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  bump(v = 4) { this.squashV -= v; }
  jump(v = 5) { if (this.air <= 0) { this.vy = v; this.air = 0.001; this.bump(-2); } }
  grow(to: number) { this.sizeTo = to; sfx.grow(); burst(this.headPos(), 26, { v: 3 + to, size: 0.12 + to * 0.06 }); this.bump(6); }
  /** rolls or hops towards a point, resolves on arrival */
  async go(x: number, z: number, speed = 5, near = 0.25) {
    let gone = 0;
    const off = onTick((dt) => { gone += dt; const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.min(speed, d * 8); this.vel.set(dx / d * v, 0, dz / d * v); this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.look({ x, z }); });
    await until(() => gone > 12 || Math.hypot(x - this.pos.x, z - this.pos.z) < near || this.gone); off(); this.vel.set(0, 0, 0);
  }
  gone = false;
  remove() { this.gone = true; this.off(); scene.remove(this.root); this.mat.dispose(); }
  tick(dt: number) {
    const sp = Math.hypot(this.vel.x, this.vel.z), now = performance.now() * 0.001;
    this.size = damp(this.size, this.sizeTo, 3.5, dt); this.yaw = angDamp(this.yaw, this.yawTo, 9, dt);
    if (this.air > 0) { this.vy -= 16 * dt; this.air += this.vy * dt; if (this.air <= 0) { this.air = 0; this.vy = 0; this.bump(4); if (this.size > 1) sfx.splat(0.5); } }
    const ground = H(this.pos.x, this.pos.z); this.pos.y = ground + this.air + this.lift;
    this.hop += dt * (sp > 0.3 ? 5.5 + sp * 0.5 : 0);
    const hopY = this.man || !this.rolls ? Math.abs(Math.sin(this.hop)) * (sp > 0.3 ? 0.13 : 0) : 0;
    this.squashV += (-this.squashS * 190 - this.squashV * 11) * dt; this.squashS = clamp(this.squashS + this.squashV * dt, -0.4, 0.4);
    const breathe = Math.sin(performance.now() * 0.0025 + this.pitch) * 0.012, sy = 1 + this.squashS + breathe;
    this.squash.scale.set(this.size / Math.sqrt(sy), this.size * sy, this.size / Math.sqrt(sy)); this.squash.position.y = hopY * this.size;
    this.root.rotation.set(0, this.yaw, 0); this.squash.rotation.z = this.man ? Math.sin(this.hop) * (sp > 0.3 ? 0.07 : 0) : 0; this.squash.rotation.x = this.lean;
    if (!this.man && this.rolls) { // a ball rolls while it is fast and turns its face up again when it stops
      if (sp > 1.2) { this.rollA += (sp / (R.head * this.size)) * dt * 0.8; this.roller.rotation.x = this.rollA; } else { this.rollA = angDamp(this.rollA, 0, 9, dt); this.rollA = ((this.rollA + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; this.roller.rotation.x = this.rollA; }
    }
    this.walked += sp * dt; if (this.walked > this.radius * 0.45 && this.leaves && this.air <= 0 && this.lift === 0) { this.walked = 0; trace(this.pos.x, this.pos.z, this.radius * 0.6); if (sp > 2 && Math.random() < 0.3) sfx.roll(); }
    // face: sparkle eyes with lids for every feeling, blinking, spirals when dizzy
    this.blink -= dt; if (this.blink < -0.12) this.blink = rand(1.5, 4.5);
    const f = this.feel, mode: EyeMode = f === 'sleep' || (this.blink < 0 && f !== 'dizzy') ? 'closed' : f === 'dizzy' ? 'spiral' : f === 'angry' ? 'angry' : f === 'sad' ? 'sad' : 'open';
    const es = (this.big ? 1.35 : 1) * (f === 'wow' ? 1.22 : 1);
    this.eyes.forEach((g, i) => {
      const e = this.looks[i]; g.scale.setScalar(es); e.set(this.googly && mode !== 'closed' && mode !== 'spiral' ? 'open' : mode); e.dark.rotation.z = mode === 'spiral' ? now * 10 * e.side : 0;
      if (this.googly) { const k = mode === 'closed' ? 1 : 0.62; e.g.scale.set(0.088 * k, 0.112 * k, 0.05); e.g.position.set(Math.sin(now * 7 + i * 2) * 0.012 + sp * 0.004 * (i ? 1 : -1), -0.02 + Math.cos(now * 5.3 + i) * 0.01, 0.02); this.whites[i].visible = mode !== 'closed'; }
      else { e.g.scale.set(0.088, 0.112, 0.05); e.g.position.set(0, 0, 0); }
    });
    this.brows.forEach((b, i) => {
      const s = i ? 1 : -1, y = f === 'angry' ? 0.2 : f === 'wow' ? 0.3 : f === 'sad' ? 0.245 : 0.255, x = s * (f === 'angry' ? 0.15 : 0.17), tilt = f === 'angry' ? 0.55 : f === 'sad' ? -0.45 : f === 'wow' ? -0.18 : -0.1;
      b.visible = !this.glasses || f === 'angry'; onBall(b, x, y, 0.5, 0.012); b.rotateZ(s * tilt);
    });
    this.talk = Math.max(0, this.talk - dt); const open = this.talk > 0 ? 0.35 + Math.abs(Math.sin(performance.now() * 0.018)) * 0.9 : 0;
    const m = this.mouth, frown = f === 'angry' || f === 'sad';
    m.geometry = frown ? frownGeo : mouthGeo;
    m.rotation.set(frown ? Math.PI + 0.3 : 0.3, 0, 0); m.position.set(0, frown ? -0.23 : -0.15, 0.428);
    m.scale.set(f === 'wow' ? 0.085 : f === 'sleep' ? 0.07 : 0.12, f === 'wow' ? 0.13 : (frown ? 0.06 : f === 'sleep' ? 0.035 : 0.085) + open * 0.07, 0.06);
    if (this.man) { const t = performance.now() * 0.001; this.wave = Math.max(0, this.wave - dt); this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (this.wave > 0 ? 0.9 + Math.sin(t * 14 + i) * 0.4 : 0.35 + Math.sin(this.hop + i * 3) * (sp > 0.3 ? 0.35 : 0.06) + Math.sin(t * 2 + i) * 0.05); }); }
    if (this.fl > -0.05) { this.fl -= dt; const k = Math.max(0, this.fl) / 0.16; this.mat.emissive.copy(BASE).lerp(WHITE, k); this.mat.emissiveIntensity = 0.16 + k * 1.3; }
    const up = this.air + this.lift; this.shadow.position.y = 0.04 - up; this.shadow.scale.setScalar(this.radius * 1.25 / (1 + up * 0.12 / this.size));
    this.root.visible = this.visible;
  }
  lift = 0;
}
