// Nature: pines with snow on their branches, bare trees, rocks, bushes and the mountains around the valley.
// Every shape is made once and shared, so hundreds of trees cost little.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './core';
import { Builder, C, K, noise3, solidMat } from './gfx';

const GREENS = [0x2b6a52, 0x2f7558, 0x37714f, 0x3d8060, 0x2a5f4f, 0x456f45];
const SNOWY = K.snowy;

/** one layer of branches: a cone whose rim hangs down in soft clumps */
function tierGeo(w: number, h: number, lobes: number, droop: number, seed: number) {
  const g = new THREE.ConeGeometry(w, h, lobes * 3, 5, false), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const t = (v.y + h / 2) / h, rr = Math.hypot(v.x, v.z);
    if (rr < 1e-4) { if (t < 0.01) v.y += h * 0.4; p.setXYZ(i, v.x, v.y, v.z); continue; }
    const a = Math.atan2(v.z, v.x), edge = 1 - t, c = Math.cos(a * lobes + seed);
    const k = 1 + 0.16 * c * edge + (noise3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, t * 3) - 0.5) * 0.3 * edge;
    v.x *= k; v.z *= k; v.y -= droop * edge * edge * h * (0.75 + 0.35 * c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/** a pine: types 0 classic, 1 slim fir, 2 round and heavy, 4 small and covered in snow */
function pine(q: () => number, type: number) {
  const b = new Builder(), seed = q() * 50, col = GREENS[Math.floor(q() * GREENS.length)];
  const [n, w, h, droop] = type === 1 ? [6, 0.95, 4.3, 0.22] : type === 2 ? [3, 1.6, 3.1, 0.34] : type === 4 ? [3, 1.05, 2.4, 0.3] : [4, 1.3, 3.6, 0.27];
  const trunk = 0.55 + q() * 0.2, leaf = type === 4 ? new THREE.Color(col).lerp(new THREE.Color(0xe8f1ff), 0.45).getHex() : col;
  b.lathe(C.darkWood, [[0.2, 0], [0.16, 0.2], [0.13, trunk + 0.6], [0.08, trunk + 1.2]], 0, 0, 0, { k: K.bark }, 10);
  for (let i = 0; i < n; i++) {
    const f = i / n, tw = w * (1 - f * 0.72), th = h * (type === 1 ? 0.3 : 0.42) * (1 - f * 0.25), y = trunk + f * (h - h * 0.3) + th / 2;
    b.add(tierGeo(tw, th, 7 + Math.floor(q() * 3), droop, seed + i * 3.7), leaf, 0, y, 0, { ry: q() * 6, k: K.needles + SNOWY });
  }
  const top = trunk + h * 0.93; b.cone(leaf, w * 0.16, h * 0.16, 0, top, 0, { k: K.needles + SNOWY }, 8).blob(C.snow, w * 0.15, 0, top + h * 0.05, 0, { sy: 0.7, k: K.snow }, 0.2, seed, 12);
  b.blob(C.snow, 0.62, 0, 0.02, 0, { sy: 0.22, k: K.snow }, 0.3, seed, 10);
  return b;
}
/** a bare tree with snow lying on its branches */
function bare(q: () => number) {
  const b = new Builder(), bark = q() > 0.5 ? 0x6b5444 : 0x5c4a3f, h = 3 + q() * 0.8, lean = (q() - 0.5) * 0.3;
  b.lathe(bark, [[0.24, 0], [0.18, 0.25], [0.14, h * 0.55], [0.07, h]], 0, 0, 0, { k: K.bark }, 10);
  const branch = (x: number, y: number, z: number, a: number, len: number, r: number, depth: number) => {
    const up = 0.35 + q() * 0.5, pts: [number, number, number][] = []; for (let i = 0; i <= 3; i++) { const t = i / 3; pts.push([x + Math.cos(a) * len * t, y + len * t * up + Math.sin(t * 2.5) * len * 0.12, z + Math.sin(a) * len * t]); }
    b.tube(bark, pts, r, 0, 0, 0, { k: K.bark + SNOWY }, false, 10);
    if (depth > 0) for (let j = 0; j < 2; j++) { const t = 0.5 + q() * 0.4, p = pts[Math.round(t * 3)]; branch(p[0], p[1], p[2], a + (j ? 0.7 : -0.7) + (q() - 0.5) * 0.4, len * 0.5, r * 0.6, depth - 1); }
  };
  const m = 5 + Math.floor(q() * 3); for (let i = 0; i < m; i++) branch(lean * i * 0.05, h * (0.45 + 0.5 * i / m), 0, i * 2.4 + q(), 0.9 + q() * 0.7, 0.06, 1);
  b.blob(C.snow, 0.6, 0, 0.02, 0, { sy: 0.22, k: K.snow }, 0.3, q() * 9, 10);
  return b;
}
const trees = new Map<number, THREE.BufferGeometry>();
const treeGeo = (type: number, sub: number) => {
  const key = type * 10 + sub; let g = trees.get(key);
  if (!g) { const q = rng(1000 + key * 77), b = type === 3 ? bare(q) : pine(q, type); g = ((b.build().children[0]) as THREE.Mesh).geometry; trees.set(key, g); }
  return g;
};
/** a tree for the valley or the slope; uses exactly nine random numbers, so the forest keeps its layout */
export function tree(r: () => number, big = 1) {
  const u = Array.from({ length: 9 }, () => r()), type = u[0] < 0.1 ? 3 : u[0] < 0.36 ? 1 : u[0] < 0.56 ? 2 : u[0] < 0.66 && big < 1.3 ? 4 : 0;
  const o = new THREE.Group(), m = new THREE.Mesh(treeGeo(type, Math.floor(u[1] * 3)), solidMat); m.castShadow = m.receiveShadow = true;
  m.rotation.y = u[2] * Math.PI * 2; m.scale.set(big * (0.92 + u[3] * 0.16), big * (0.9 + u[4] * 0.25), big * (0.92 + u[5] * 0.16)); o.add(m); return o;
}
/** a rock with snow on top */
export function rock(seed: number, s = 1) {
  const b = new Builder(), q = rng(seed);
  b.blob(q() > 0.5 ? C.stone : 0x7d8aa3, s, 0, s * 0.25, 0, { sy: 0.7 + q() * 0.3, sx: 1 + q() * 0.4, k: K.stone + SNOWY }, 0.3, seed, 18);
  if (q() > 0.4) b.blob(0x96a2b8, s * 0.55, s * 0.8, s * 0.05, s * 0.3, { sy: 0.7, k: K.stone + SNOWY }, 0.3, seed + 1, 14);
  b.blob(C.snow, s * 1.15, 0, s * 0.02, 0, { sy: 0.18, k: K.snow }, 0.25, seed + 2, 14);
  return b.build();
}
/** a low bush, mostly hidden under snow */
export function bush(seed: number, s = 1) {
  const b = new Builder(), q = rng(seed), col = GREENS[Math.floor(q() * GREENS.length)];
  for (let i = 0; i < 4; i++) { const a = q() * 6.3, d = i ? 0.45 * s : 0; b.blob(col, s * (0.55 - i * 0.06), Math.cos(a) * d, s * 0.3, Math.sin(a) * d, { sy: 0.75, k: K.needles + SNOWY }, 0.3, seed + i, 14); }
  for (let i = 0; i < 3; i++) b.ball(0xd8433f, 0.06 * s, (q() - 0.5) * s, s * (0.5 + q() * 0.2), (q() - 0.5) * s * 0.6 + s * 0.35, { k: K.gloss }, 8);
  return b.build();
}

// ---- mountains: jagged peaks with rock bands and snow, a little blue with distance
const peakMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false });
const ridged = (x: number, y: number, z: number) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { const n = 1 - Math.abs(noise3(x * f, y * f, z * f) * 2 - 1); s += n * n * a; a *= 0.5; f *= 2.03; } return s; };
function peakGeo(x: number, y0: number, z: number, h: number, w: number, seed: number, haze: number, fine = false) {
  let g: THREE.BufferGeometry = fine ? new THREE.ConeGeometry(1, 1, 110, 44, true) : new THREE.ConeGeometry(1, 1, 48, 20, true); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3(), f = 3.2 / w, o = seed * 13.7;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const t = v.y + 0.5, a = Math.atan2(v.z, v.x), rr = Math.hypot(v.x, v.z);
    const prof = Math.pow(1 - t, 1.25) * (0.85 + 0.3 * noise3(Math.cos(a) * 1.3 + o, Math.sin(a) * 1.3, o)), px = Math.cos(a) * prof * w, pz = Math.sin(a) * prof * w, py = t * h;
    const rg = ridged(px * f + o, py * f * 0.8, pz * f), out = (rg - 0.45) * w * 0.45 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.95 + 0.1);
    const k = rr > 1e-4 ? (prof * w + out) / Math.max(1e-4, prof * w) : 0;
    p.setXYZ(i, px * k, py + (rg - 0.4) * h * 0.06 * (1 - t), pz * k);
  }
  g.computeVertexNormals();
  const nr = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(), rockC = new THREE.Color(0x6a7cb4), dark = new THREE.Color(0x4d5d96), snow = new THREE.Color(0xf6f9ff), sky = new THREE.Color(0xb6cbef), forest = new THREE.Color(0x3d6e6a);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const t = v.y / h, ny = nr.getY(i), n = noise3(v.x * 0.12 + seed, v.y * 0.12, v.z * 0.12), band = Math.max(0, Math.sin(v.y * 0.7 + n * 5)) * 0.25;
    const flat = Math.min(1, Math.max(0, (ny - 0.5 + (n - 0.5) * 0.3) * 5)), snowy = Math.min(1, flat * (t > 0.08 ? 1 : 0.4) + Math.max(0, (t - 0.72) * 4));
    c.copy(rockC).lerp(dark, band);
    if (t < 0.22) c.lerp(forest, Math.max(0, 1 - t / 0.22) * (0.5 + n * 0.5) * 0.85);
    c.lerp(snow, snowy).lerp(sky, haze); c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(x, y0, z); return g;
}
/** the ring of mountains around the valley; the big one in the north wears the emperor's castle */
export function valleyMountains(g: THREE.Group) {
  const far = rng(3), parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 30; i++) {
    const w = i / 30 * Math.PI * 2 + far() * 0.1, d = 122 + far() * 30, h = 30 + far() * 34, x = Math.sin(w) * d, z = Math.cos(w) * d; if (z < -90 && Math.abs(x) < 45) continue;
    parts.push(peakGeo(x, -6, z, h, h * 0.72, i * 1.7 + far(), 0.12 + (d - 122) / 120));
    if (far() > 0.4) { const w2 = w + 0.06, d2 = d + 22; parts.push(peakGeo(Math.sin(w2) * d2, -6, Math.cos(w2) * d2, h * 1.25, h * 0.8, i * 3.1, 0.3)); }
  }
  parts.push(peakGeo(0, -8, -142, 80, 50, 4.2, 0.1, true));
  const mm = new THREE.Mesh(mergeGeometries(parts), peakMat); g.add(mm);
  // the emperor's ice castle on top of the big mountain
  const b = new Builder(), cy = 64, cz = -139, purple = 0x6d4fe0, wall = 0xb8a8f0, glass = 0xffe08a;
  b.rbox(wall, 13, 6, 6, 0.4, 0, cy + 2, cz, { k: K.ice + SNOWY });
  for (let i = 0; i < 7; i++) b.rbox(wall, 1.1, 1.1, 1, 0.15, -6 + i * 2, cy + 5.5, cz + 2.6, { k: K.ice });
  b.lathe(wall, [[3.6, 0], [3.3, 2], [3, 9], [3.4, 9.4], [3.4, 10.4]], 0, cy, cz - 1, { k: K.ice + SNOWY }, 22).cone(purple, 4.4, 8, 0, cy + 14.2, cz - 1, { k: K.shingle + SNOWY }, 22).cyl(0xd8cfff, 0.12, 0.12, 3, 0, cy + 19.5, cz - 1).shape(0xff5fa8, [[0, 0], [2.2, 0.5], [0, 1.1]], 0.08, 0.1, cy + 20.2, cz - 1);
  for (const s of [-1, 1]) for (const [dx, dz, hh] of [[6.5, 2.5, 8], [5.5, -3.5, 10.5]] as const) {
    const tx = s * dx, tz = cz + dz; b.lathe(wall, [[2, 0], [1.8, hh * 0.8], [2.1, hh * 0.85], [2.1, hh]], tx, cy - 1, tz, { k: K.ice + SNOWY }, 18).cone(purple, 2.6, 5.5, tx, cy - 1 + hh + 2.7, tz, { k: K.shingle + SNOWY }, 18).ball(0xffd84a, 0.3, tx, cy + hh + 4.6, tz, { glow: true });
    for (let j = 0; j < 2; j++) b.rbox(glass, 0.6, 1.2, 0.3, 0.2, tx, cy + 2 + j * 2.6, tz + 1.95, { glow: true });
  }
  b.rbox(glass, 1.8, 2.8, 0.4, 0.5, 0, cy + 6, cz + 2.4, { glow: true }); for (let i = 0; i < 3; i++) b.rbox(glass, 0.7, 1.3, 0.3, 0.25, -2.6 + i * 2.6, cy + 2.2, cz + 3.05, { glow: true });
  for (let i = 0; i < 9; i++) b.cone(0xcfeaff, 0.5, 2 + (i % 3), -8 + i * 2, cy - 1.3, cz + 3.2, { rx: Math.PI, k: K.ice }, 6);
  g.add(b.build(false));
}
/** a far forest of tiny trees on the hills at the edge of the valley */
export function farForest(g: THREE.Group, height: (x: number, z: number) => number, ok: (x: number, z: number) => boolean) {
  const b = new Builder(); b.cyl(C.darkWood, 0.15, 0.2, 0.8, 0, 0.4, 0, {}, 6).cone(0x2b6a52, 1.1, 2, 0, 1.6, 0, { k: K.needles + SNOWY }, 8).cone(0x2f7558, 0.8, 1.7, 0, 2.5, 0, { k: K.needles + SNOWY }, 8).cone(0x37714f, 0.5, 1.2, 0, 3.3, 0, { k: K.needles + SNOWY }, 8);
  const geo = (b.build().children[0] as THREE.Mesh).geometry, r = rng(77), at: THREE.Matrix4[] = [], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 4000 && at.length < 900; i++) { const w = r() * Math.PI * 2, d = 86 + r() * 30, x = Math.cos(w) * d, z = Math.sin(w) * d; if (!ok(x, z) || noise3(x * 0.05, 0, z * 0.05) < 0.42) continue; const s = 0.9 + r() * 0.9; at.push(new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z) - 0.2, z), q.setFromAxisAngle(up, r() * 6.3), new THREE.Vector3(s, s * (0.9 + r() * 0.4), s))); }
  const m = new THREE.InstancedMesh(geo, solidMat, at.length); at.forEach((a, i) => m.setMatrixAt(i, a)); m.frustumCulled = false; m.receiveShadow = true; g.add(m);
}
/** rocks, bushes and snow heaps scattered over the valley */
export function valleyDecor(g: THREE.Group, height: (x: number, z: number) => number, free: (x: number, z: number, gap: number) => boolean, solids: { x: number; z: number; r: number; h: number }[]) {
  const r = rng(91), put = (o: THREE.Object3D, x: number, z: number) => { o.position.set(x, height(x, z), z); o.rotation.y = r() * 6.3; g.add(o); };
  for (let i = 0, n = 0; i < 3000 && n < 70; i++) {
    const w = r() * Math.PI * 2, d = 8 + Math.sqrt(r()) * 58, x = Math.cos(w) * d, z = Math.sin(w) * d, kind = r(); if (!free(x, z, 1.2)) continue; n++;
    if (kind < 0.35) { const s = 0.4 + r() * 0.5; put(rock(i, s), x, z); solids.push({ x, z, r: s * 0.9, h: s }); } else if (kind < 0.75) put(bush(i, 0.6 + r() * 0.5), x, z);
    else { const b = new Builder(); b.blob(C.snow, 0.7 + r() * 0.6, 0, 0, 0, { sy: 0.45, k: K.snow }, 0.3, i, 16); put(b.build(), x, z); }
  }
}

/** trees and rocks on both sides of the slope */
export function climbDecor(g: THREE.Group, r: () => number, slope: (x: number, z: number) => number, half: number) {
  for (let i = 0; i < 80; i++) { const s = r() > 0.5 ? 1 : -1, x = s * (half + 1.6 + r() * 16), z = 18 - r() * 140; const o = r() > 0.3 ? tree(r, 1 + r() * 0.7) : r() > 0.4 ? rock(i, 0.9 + r() * 0.9) : bush(i, 0.9); o.position.set(x, slope(x, z), z); g.add(o); }
}

/** mountains far below the summit */
export function summitFar(g: THREE.Group, r: () => number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) { const w = i / 26 * Math.PI * 2, d = 95 + r() * 45, h = 30 + r() * 28; parts.push(peakGeo(Math.sin(w) * d, -44, Math.cos(w) * d, h, h * 0.72, i * 2.3, 0.2 + (d - 95) / 150)); }
  g.add(new THREE.Mesh(mergeGeometries(parts), peakMat));
}
