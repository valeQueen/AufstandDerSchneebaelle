// "Funkelfilz" (sparkle felt): the look shared by every character.
// A small signed-distance modeller (soft blends, colours, surface kinds) meshed with surface nets and simplified, so parts
// melt into each other like a felted toy; plus the pieces of the style: felt material, coloured ink outline, sparkle eyes, blush.
// The meshing runs in background workers (made from the same functions below), so the game never stutters.
import * as THREE from 'three';
import { soft, surface, solidMat } from './gfx';

export type V3 = [number, number, number];
/** how a shape is placed and mixed: k = how softly it melts into what is there, sub = carve it away, paint = only colour,
 *  cut = remove everything below this local height (domes, hat crowns), lump = felt-like unevenness, lf = its frequency */
export interface SPut { rx?: number; ry?: number; rz?: number; k?: number; kind?: number; sub?: boolean; paint?: boolean; cb?: number; cut?: number; lump?: number; lf?: number; /** cylinders: radius grows by this much per unit of height */ taper?: number }
/** shape types: 0 sphere, 1 ellipsoid, 2 rounded cone, 3 rounded box, 4 torus, 5 rounded cylinder */
interface WPrim { t: number; a: number[]; m: number[]; cx: number; cy: number; cz: number; k: number; op: number; cut: number; lump: number; lf: number; bb: number[]; lab: number }
interface Prim extends WPrim { col: THREE.Color; kind: number; cb: number }
const BIG = 1e3;

// ---- the mesher: plain functions that only use each other and Math, so they can run in a worker as they are
function wNoise(x: number, y: number, z: number) {
  const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v), l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
function wSmin(a: number, b: number, k: number) { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function wDist(p: WPrim, x: number, y: number, z: number) {
  const dx = x - p.cx, dy = y - p.cy, dz = z - p.cz, m = p.m, a = p.a;
  // local = R^T * d  (m holds R row by row)
  const qx = m[0] * dx + m[3] * dy + m[6] * dz, qy = m[1] * dx + m[4] * dy + m[7] * dz, qz = m[2] * dx + m[5] * dy + m[8] * dz;
  let d: number;
  if (p.t === 0) d = Math.sqrt(qx * qx + qy * qy + qz * qz) - a[0];
  else if (p.t === 1) { const ux = qx / a[0], uy = qy / a[1], uz = qz / a[2], k0 = Math.sqrt(ux * ux + uy * uy + uz * uz), vx = ux / a[0], vy = uy / a[1], vz = uz / a[2], k1 = Math.sqrt(vx * vx + vy * vy + vz * vz); d = k1 < 1e-9 ? -Math.min(a[0], a[1], a[2]) : k0 * (k0 - 1) / k1; }
  else if (p.t === 2) { // round cone from the local origin to B = (a0,a1,a2), radii a3 and a4; a5 = l2, a6 = r1 - r2, a7 = l2 - rr^2, a8 = 1/l2
    const bx = a[0], by = a[1], bz = a[2], r1 = a[3], r2 = a[4], l2 = a[5], rr = a[6], aa = a[7], il2 = a[8];
    const y0 = qx * bx + qy * by + qz * bz, z0 = y0 - l2, cx = qx * l2 - bx * y0, cy = qy * l2 - by * y0, cz = qz * l2 - bz * y0, x2 = cx * cx + cy * cy + cz * cz, y2 = y0 * y0 * l2, z2 = z0 * z0 * l2, kk = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z0) * aa * z2 > kk) d = Math.sqrt(x2 + z2) * il2 - r2; else if (Math.sign(y0) * aa * y2 < kk) d = Math.sqrt(x2 + y2) * il2 - r1; else d = (Math.sqrt(x2 * aa * il2) + y0 * rr) * il2 - r1;
  }
  else if (p.t === 3) { const r = a[3], ex = Math.abs(qx) - a[0] + r, ey = Math.abs(qy) - a[1] + r, ez = Math.abs(qz) - a[2] + r, ox = Math.max(ex, 0), oy = Math.max(ey, 0), oz = Math.max(ez, 0); d = Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(ex, ey, ez), 0) - r; }
  else if (p.t === 4) { const l = Math.sqrt(qx * qx + qz * qz) - a[0]; d = Math.sqrt(l * l + qy * qy) - a[1]; }
  else { const rb = a[2], ex = (Math.sqrt(qx * qx + qz * qz) - a[0] - a[3] * qy) * a[4] + rb, ey = Math.abs(qy) - a[1] + rb; d = Math.min(Math.max(ex, ey), 0) + Math.sqrt(Math.max(ex, 0) ** 2 + Math.max(ey, 0) ** 2) - rb; }
  if (p.cut > -1e3) d = Math.max(d, p.cut - qy);
  if (p.lump) d += p.lump * (wNoise(x * p.lf + 3.1, y * p.lf, z * p.lf + 7.7) - 0.5) * 2;
  return d;
}
/** distance of the whole shape at a point (shapes whose box is elsewhere are skipped) */
function wAt(ps: WPrim[], x: number, y: number, z: number) {
  let d = 1e3; for (const p of ps) { if (p.op === 2) continue; const b = p.bb; if (x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) continue; const v = wDist(p, x, y, z); d = p.op === 0 ? wSmin(d, v, p.k) : -wSmin(-d, v, p.k); }
  return d;
}
function wList(ps: WPrim[], x: number, y: number, z: number) { let d = 1e3; for (const p of ps) { const v = wDist(p, x, y, z); d = p.op === 0 ? wSmin(d, v, p.k) : -wSmin(-d, v, p.k); } return d; }
/** which shape (and which paint) a vertex belongs to, so simplifying keeps colour borders sharp */
function wLabels(ps: WPrim[], P: Float32Array) {
  const n = P.length / 3, L = new Int32Array(n);
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let dmin = 1e3, best = 0, paint = -1;
    for (let i = 0; i < ps.length; i++) { const p = ps[i], b = p.bb; if (x < b[0] || y < b[1] || z < b[2] || x > b[3] || y > b[4] || z > b[5]) continue; const d = wDist(p, x, y, z); if (p.op === 0 && d < dmin) { dmin = d; best = p.lab; } else if (p.op === 2 && d < 0) paint = p.lab; }
    L[v] = paint >= 0 ? paint : best;
  }
  return L;
}
/** surface nets on a grid of the given cell size, simplified to about tris triangles, vertices pulled onto the true surface */
function wNets(ps: WPrim[], cell: number, tris: number) {
  const sp = ps.filter((p) => p.op === 0); if (!sp.length) return { pos: new Float32Array(0), nrm: new Float32Array(0) };
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3], S = 4;
  for (const p of sp) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.bb[i]); hi[i] = Math.max(hi[i], p.bb[i + 3]); }
  for (let i = 0; i < 3; i++) { lo[i] -= cell * 2; hi[i] += cell * 2; }
  const bx = Math.ceil((hi[0] - lo[0]) / cell / S), by = Math.ceil((hi[1] - lo[1]) / cell / S), bz = Math.ceil((hi[2] - lo[2]) / cell / S), nx = bx * S + 1, ny = by * S + 1, nz = bz * S + 1, nxy = nx * ny;
  const f = new Float32Array(nx * ny * nz), half = S * cell * 0.9 + Math.max(0, ...sp.map((p) => p.lump)) * 2, near: number[] = [], lists: WPrim[][] = [];
  // first the far blocks (one sample in the middle decides that no surface can be inside), then the near ones exactly
  for (let K = 0; K < bz; K++) for (let J = 0; J < by; J++) for (let I = 0; I < bx; I++) {
    const x0 = lo[0] + I * S * cell, y0 = lo[1] + J * S * cell, z0 = lo[2] + K * S * cell, w = S * cell, list = ps.filter((p) => p.op !== 2 && p.bb[0] <= x0 + w && p.bb[3] >= x0 && p.bb[1] <= y0 + w && p.bb[4] >= y0 && p.bb[2] <= z0 + w && p.bb[5] >= z0);
    const c = list.length ? wList(list, x0 + w / 2, y0 + w / 2, z0 + w / 2) : 1e3;
    if (Math.abs(c) > half) { for (let k = 0; k <= S; k++) for (let j = 0; j <= S; j++) { const b = (K * S + k) * nxy + (J * S + j) * nx + I * S; for (let i = 0; i <= S; i++) f[b + i] = c; } }
    else { near.push(I, J, K); lists.push(list); }
  }
  for (let n = 0; n < near.length; n += 3) {
    const I = near[n], J = near[n + 1], K = near[n + 2], list = lists[n / 3];
    for (let k = 0; k <= S; k++) { const z = lo[2] + (K * S + k) * cell; for (let j = 0; j <= S; j++) { const y = lo[1] + (J * S + j) * cell, b = (K * S + k) * nxy + (J * S + j) * nx + I * S; for (let i = 0; i <= S; i++) f[b + i] = wList(list, lo[0] + (I * S + i) * cell, y, z); } }
  }
  // one vertex per cell that the surface passes through, at the mean of the edge crossings
  const cx = nx - 1, cy = ny - 1, cz = nz - 1, cells = new Int32Array(cx * cy * cz).fill(-1), vs: number[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], co = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], g = new Float32Array(8);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    let neg = 0; for (let c = 0; c < 8; c++) { const v = f[(k + co[c][2]) * nxy + (j + co[c][1]) * nx + i + co[c][0]]; g[c] = v; if (v < 0) neg++; }
    if (neg === 0 || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) { const ga = g[a], gb = g[b]; if ((ga < 0) === (gb < 0)) continue; const t = ga / (ga - gb); sx += co[a][0] + (co[b][0] - co[a][0]) * t; sy += co[a][1] + (co[b][1] - co[a][1]) * t; sz += co[a][2] + (co[b][2] - co[a][2]) * t; n++; }
    cells[k * cx * cy + j * cx + i] = vs.length / 3; vs.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell);
  }
  let P = new Float32Array(vs), F: number[] = [];
  // a quad for every grid edge that crosses the surface; the side that is inside decides which way it faces
  const quad = (flip: boolean, a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) { const t = b; b = d; d = t; }
    const dd = (p: number, q: number) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2;
    if (dd(a, c) < dd(b, d)) F.push(a, b, c, a, c, d); else F.push(a, b, d, b, c, d);
  };
  const C = (i: number, j: number, k: number) => (i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : cells[k * cx * cy + j * cx + i]);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const v0 = f[k * nxy + j * nx + i] < 0;
    if (i + 1 < nx && v0 !== (f[k * nxy + j * nx + i + 1] < 0)) quad(!v0, C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k));
    if (j + 1 < ny && v0 !== (f[k * nxy + (j + 1) * nx + i] < 0)) quad(v0, C(i - 1, j, k - 1), C(i, j, k - 1), C(i, j, k), C(i - 1, j, k));
    if (k + 1 < nz && v0 !== (f[(k + 1) * nxy + j * nx + i] < 0)) quad(!v0, C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k));
  }
  if (tris && F.length / 3 > tris) { const r = wDecimate(P, F, wLabels(ps, P), tris); P = r.P; F = r.F; }
  // pull every vertex onto the true surface; normals from the distance gradient
  const nv = P.length / 3, N = new Float32Array(nv * 3), h = cell * 0.3, gv = [0, 0, 0];
  const grad = (x: number, y: number, z: number) => { gv[0] = wAt(ps, x + h, y, z) - wAt(ps, x - h, y, z); gv[1] = wAt(ps, x, y + h, z) - wAt(ps, x, y - h, z); gv[2] = wAt(ps, x, y, z + h) - wAt(ps, x, y, z - h); };
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; const ox = x, oy = y, oz = z;
    for (let it = 0; it < 3; it++) {
      const d = wAt(ps, x, y, z); if (Math.abs(d) < cell * 0.002) break; grad(x, y, z);
      const l2 = gv[0] * gv[0] + gv[1] * gv[1] + gv[2] * gv[2]; if (l2 < 1e-12) break; const s = d * 2 * h / l2; x -= gv[0] * s; y -= gv[1] * s; z -= gv[2] * s;
    }
    const mx = x - ox, my = y - oy, mz = z - oz, ml = Math.hypot(mx, my, mz), lim = cell * 1.5; if (ml > lim) { x = ox + mx / ml * lim; y = oy + my / ml * lim; z = oz + mz / ml * lim; }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    grad(x, y, z); const l = Math.hypot(gv[0], gv[1], gv[2]) || 1e30; N[v * 3] = gv[0] / l; N[v * 3 + 1] = gv[1] / l; N[v * 3 + 2] = gv[2] / l;
  }
  const pos = new Float32Array(F.length * 3), nrm = new Float32Array(F.length * 3);
  for (let i = 0; i < F.length; i++) { const v = F[i]; pos[i * 3] = P[v * 3]; pos[i * 3 + 1] = P[v * 3 + 1]; pos[i * 3 + 2] = P[v * 3 + 2]; nrm[i * 3] = N[v * 3]; nrm[i * 3 + 1] = N[v * 3 + 1]; nrm[i * 3 + 2] = N[v * 3 + 2]; }
  // where the gradient vanishes (the middle of a very thin plate) the face normal stands in
  for (let t = 0; t < F.length; t += 3) {
    const a = t * 3, b = a + 3, c = a + 6, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    let fx = uy * wz - uz * wy, fy = uz * wx - ux * wz, fz = ux * wy - uy * wx; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    for (const o of [a, b, c]) if (nrm[o] * nrm[o] + nrm[o + 1] * nrm[o + 1] + nrm[o + 2] * nrm[o + 2] < 0.25) { nrm[o] = fx; nrm[o + 1] = fy; nrm[o + 2] = fz; }
  }
  return { pos, nrm };
}
// ---- simplifying: edge collapses ordered by quadric error (Garland & Heckbert); borders between labels are kept
function wDecimate(P0: Float32Array, F0: number[], label: Int32Array, target: number) {
  const nv = P0.length / 3, P = Float64Array.from(P0), Q = new Float64Array(nv * 10), F = Int32Array.from(F0), nf = F.length / 3, alive = new Uint8Array(nf).fill(1), ver = new Int32Array(nv), dead = new Uint8Array(nv);
  const vf: number[][] = Array.from({ length: nv }, () => []);
  for (let f = 0; f < nf; f++) {
    const a = F[f * 3], b = F[f * 3 + 1], c = F[f * 3 + 2]; vf[a].push(f); vf[b].push(f); vf[c].push(f);
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-14) continue; const area = l * 0.5; nx /= l; ny /= l; nz /= l;
    const d = -(nx * P[a * 3] + ny * P[a * 3 + 1] + nz * P[a * 3 + 2]), q = [nx * nx, nx * ny, nx * nz, nx * d, ny * ny, ny * nz, ny * d, nz * nz, nz * d, d * d];
    for (const v of [a, b, c]) for (let i = 0; i < 10; i++) Q[v * 10 + i] += q[i] * area;
  }
  // vertices on a border between colours keep their place, so borders stay crisp
  const prot = new Uint8Array(nv); for (let f = 0; f < nf; f++) for (let i = 0; i < 3; i++) { const a = F[f * 3 + i], b = F[f * 3 + (i + 1) % 3]; if (label[a] !== label[b]) prot[a] = prot[b] = 1; }
  const err = (q: Float64Array | number[], x: number, y: number, z: number) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const qs = new Float64Array(10), best = [0, 0, 0];
  const plan = (a: number, b: number) => {
    for (let i = 0; i < 10; i++) qs[i] = Q[a * 10 + i] + Q[b * 10 + i];
    const A = qs[0], B = qs[1], Cc = qs[2], D = qs[4], E = qs[5], G = qs[7], det = A * (D * G - E * E) - B * (B * G - E * Cc) + Cc * (B * E - D * Cc);
    let x: number, y: number, z: number;
    const mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2;
    if (Math.abs(det) > 1e-12) {
      const r0 = -qs[3], r1 = -qs[6], r2 = -qs[8];
      x = (r0 * (D * G - E * E) - B * (r1 * G - E * r2) + Cc * (r1 * E - D * r2)) / det; y = (A * (r1 * G - E * r2) - r0 * (B * G - E * Cc) + Cc * (B * r2 - r1 * Cc)) / det; z = (A * (D * r2 - r1 * E) - B * (B * r2 - r1 * Cc) + r0 * (B * E - D * Cc)) / det;
      const lim = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]) * 1.5; if (Math.hypot(x - mx, y - my, z - mz) > lim) { x = mx; y = my; z = mz; }
    } else { x = mx; y = my; z = mz; }
    best[0] = x; best[1] = y; best[2] = z;
    let e = Math.max(0, err(qs, x, y, z)); if (prot[a] || prot[b]) e += 1; return e;
  };
  // a binary heap of edges: cost, ends and the versions of the ends when the cost was worked out
  let hc = new Float64Array(1 << 16), hi = new Int32Array(4 << 16), hn = 0;
  const hswap = (i: number, j: number) => { const c = hc[i]; hc[i] = hc[j]; hc[j] = c; for (let k = 0; k < 4; k++) { const t = hi[i * 4 + k]; hi[i * 4 + k] = hi[j * 4 + k]; hi[j * 4 + k] = t; } };
  const push = (c: number, a: number, b: number) => {
    if (hn >= hc.length) { const c2 = new Float64Array(hc.length * 2); c2.set(hc); hc = c2; const i2 = new Int32Array(hi.length * 2); i2.set(hi); hi = i2; }
    let i = hn++; hc[i] = c; hi[i * 4] = a; hi[i * 4 + 1] = b; hi[i * 4 + 2] = ver[a]; hi[i * 4 + 3] = ver[b];
    while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= hc[i]) break; hswap(p, i); i = p; }
  };
  const top = [0, 0, 0, 0, 0];
  const pop = () => {
    top[0] = hc[0]; for (let k = 0; k < 4; k++) top[k + 1] = hi[k]; hn--;
    if (hn > 0) { hc[0] = hc[hn]; for (let k = 0; k < 4; k++) hi[k] = hi[hn * 4 + k]; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < hn && hc[l] < hc[m]) m = l; if (r < hn && hc[r] < hc[m]) m = r; if (m === i) break; hswap(m, i); i = m; } }
    return top;
  };
  const mark = new Int32Array(nv), nbl: number[] = []; let stamp = 0;
  const nb = (v: number) => { stamp++; nbl.length = 0; for (const f of vf[v]) if (alive[f]) for (let i = 0; i < 3; i++) { const u = F[f * 3 + i]; if (u !== v && mark[u] !== stamp) { mark[u] = stamp; nbl.push(u); } } return nbl; };
  for (let f = 0; f < nf; f++) for (let i = 0; i < 3; i++) { const a = F[f * 3 + i], b = F[f * 3 + (i + 1) % 3]; if (a < b) push(plan(a, b), a, b); }
  let faces = nf;
  while (faces > target && hn > 0) {
    const [cost, a, b, va, vb] = pop(); if (dead[a] || dead[b] || ver[a] !== va || ver[b] !== vb) continue; if (cost >= 1) break;
    nb(a); const sa = stamp; let common = 0; for (const f of vf[b]) if (alive[f]) for (let i = 0; i < 3; i++) { const u = F[f * 3 + i]; if (u !== b && mark[u] === sa) { mark[u] = -1; common++; } } if (common !== 2) continue;
    plan(a, b); const x = best[0], y = best[1], z = best[2];
    // no triangle may turn over
    let ok = true;
    for (let s2 = 0; s2 < 2 && ok; s2++) for (const f of vf[s2 ? b : a]) {
      if (!alive[f]) continue; const i0 = F[f * 3], i1 = F[f * 3 + 1], i2 = F[f * 3 + 2]; if ((i0 === a || i1 === a || i2 === a) && (i0 === b || i1 === b || i2 === b)) continue;
      const ax = P[i0 * 3], ay = P[i0 * 3 + 1], az = P[i0 * 3 + 2], bx = P[i1 * 3], by = P[i1 * 3 + 1], bz = P[i1 * 3 + 2], cx = P[i2 * 3], cy = P[i2 * 3 + 1], cz = P[i2 * 3 + 2];
      const m0 = i0 === a || i0 === b, m1 = i1 === a || i1 === b, m2 = i2 === a || i2 === b;
      const Ax = m0 ? x : ax, Ay = m0 ? y : ay, Az = m0 ? z : az, Bx = m1 ? x : bx, By = m1 ? y : by, Bz = m1 ? z : bz, Cx = m2 ? x : cx, Cy = m2 ? y : cy, Cz = m2 ? z : cz;
      let ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az; const n0x = uy * wz - uz * wy, n0y = uz * wx - ux * wz, n0z = ux * wy - uy * wx;
      ux = Bx - Ax; uy = By - Ay; uz = Bz - Az; wx = Cx - Ax; wy = Cy - Ay; wz = Cz - Az; const n1x = uy * wz - uz * wy, n1y = uz * wx - ux * wz, n1z = ux * wy - uy * wx;
      const l0 = Math.hypot(n0x, n0y, n0z), l1 = Math.hypot(n1x, n1y, n1z);
      if (l1 < 1e-16 || n0x * n1x + n0y * n1y + n0z * n1z < 0.3 * l0 * l1) ok = false;
      if (!ok) break;
    }
    if (!ok) continue;
    for (const f of vf[b]) { if (!alive[f]) continue; let hasA = false; for (let i = 0; i < 3; i++) if (F[f * 3 + i] === a) hasA = true; if (hasA) { alive[f] = 0; faces--; } else { for (let i = 0; i < 3; i++) if (F[f * 3 + i] === b) F[f * 3 + i] = a; vf[a].push(f); } }
    P[a * 3] = x; P[a * 3 + 1] = y; P[a * 3 + 2] = z; for (let i = 0; i < 10; i++) Q[a * 10 + i] += Q[b * 10 + i]; dead[b] = 1; ver[a]++; ver[b]++;
    { const l = vf[a]; let w = 0; for (let r = 0; r < l.length; r++) if (alive[l[r]]) l[w++] = l[r]; l.length = w; }
    for (const u of nb(a).slice()) push(plan(a, u), a, u);
  }
  const remap = new Int32Array(nv).fill(-1), outP: number[] = [], outF: number[] = [];
  for (let f = 0; f < nf; f++) { if (!alive[f]) continue; for (let i = 0; i < 3; i++) { const v = F[f * 3 + i]; if (remap[v] < 0) { remap[v] = outP.length / 3; outP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } outF.push(remap[v]); } }
  return { P: new Float32Array(outP), F: outF };
}


// ---- background workers: the functions above, put into a little script
type Shape = { pos: Float32Array; nrm: Float32Array };
const shapes = new Map<string, Shape>(), pending = new Map<string, ((s: Shape) => void)[]>();
let pool: Worker[] | null = null;
type Job = { key: string; ps: WPrim[]; cell: number; tris: number; prio: number };
const idle: Worker[] = [], queue: Job[] = [], busy = new Map<Worker, Job>();
function workers() {
  if (pool) return pool; pool = [];
  try {
    const src = [wNoise, wSmin, wDist, wAt, wList, wLabels, wDecimate, wNets].map((f) => f.toString()).join('\n') + `\nonmessage=(e)=>{const d=e.data,r=${wNets.name}(d.ps,d.cell,d.tris);postMessage({key:d.key,pos:r.pos,nrm:r.nrm},[r.pos.buffer,r.nrm.buffer]);};`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.onmessage = (e: MessageEvent<{ key: string } & Shape>) => { busy.delete(w); done(e.data.key, { pos: e.data.pos, nrm: e.data.nrm }); idle.push(w); pump(); };
      // no workers allowed here: everything left is made right here instead
      w.onerror = () => { pool = []; idle.length = 0; const left = [...busy.values(), ...queue.splice(0)]; busy.clear(); for (const j of left) if (pending.has(j.key)) done(j.key, wNets(j.ps, j.cell, j.tris)); };
      pool.push(w); idle.push(w);
    }
  } catch { pool = []; }
  return pool;
}
/** idle workers take the most urgent job first (shapes on screen before shapes for later) */
function pump() {
  while (idle.length && queue.length) { let j = 0; for (let i = 1; i < queue.length; i++) if (queue[i].prio > queue[j].prio) j = i; const w = idle.pop()!, job = queue.splice(j, 1)[0]; busy.set(w, job); w.postMessage(job); }
}
function done(key: string, s: Shape) { shapes.set(key, s); const l = pending.get(key) ?? []; pending.delete(key); for (const f of l) f(s); }
const plain = (ps: Prim[]): WPrim[] => ps.map(({ t, a, m, cx, cy, cz, k, op, cut, lump, lf, bb, lab }) => ({ t, a, m, cx, cy, cz, k, op, cut, lump, lf, bb, lab }));
/** gets a shape: at once when it is known, else from a worker (or right here if there are none) */
function request(key: string, ps: Prim[], cell: number, tris: number, cb: (s: Shape) => void, prio = 1) {
  const s = shapes.get(key); if (s) { cb(s); return; }
  const l = pending.get(key); if (l) { l.push(cb); const q = queue.find((j) => j.key === key); if (q) q.prio = Math.max(q.prio, prio); return; }
  pending.set(key, [cb]);
  if (!workers().length) { done(key, wNets(ps, cell, tris)); return; }
  queue.push({ key, ps: plain(ps), cell, tris, prio }); pump();
}
// the workers start right away, so they are ready when the first characters are built
workers();
const EMPTY = (() => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['kind', 1]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), n)); return g; })();
function rot(rx = 0, ry = 0, rz = 0) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).elements; return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]; } // rows of R

/** Collect soft shapes, then mesh them. Colours and kinds are worked out per vertex afterwards, so a known shape can be dressed in new colours at once. */
/** finished (painted) geometry, shared by all parts with the same shape and colours */
const painted = new Map<string, THREE.BufferGeometry>(), rough = new Map<string, THREE.BufferGeometry>();
export class Sculpt {
  prims: Prim[] = [];
  private add(t: number, c: number, a: number[], x: number, y: number, z: number, o: SPut, ext: V3) {
    const m = rot(o.rx, o.ry, o.rz), k = o.k ?? 0.03, lump = o.lump ?? 0;
    // world-aligned box around the rotated local box
    const ex = Math.abs(m[0]) * ext[0] + Math.abs(m[1]) * ext[1] + Math.abs(m[2]) * ext[2], ey = Math.abs(m[3]) * ext[0] + Math.abs(m[4]) * ext[1] + Math.abs(m[5]) * ext[2], ez = Math.abs(m[6]) * ext[0] + Math.abs(m[7]) * ext[1] + Math.abs(m[8]) * ext[2];
    const g = k + lump + 0.01;
    this.prims.push({ t, a, m, cx: x, cy: y, cz: z, lab: 0, col: new THREE.Color(c), kind: o.kind ?? (o.paint ? -1 : 0), k, op: o.paint ? 2 : o.sub ? 1 : 0, cb: o.cb ?? 0.012, cut: o.cut ?? -BIG * 2, lump, lf: o.lf ?? 18, bb: [x - ex - g, y - ey - g, z - ez - g, x + ex + g, y + ey + g, z + ez + g] });
    return this;
  }
  sphere(c: number, r: number, x = 0, y = 0, z = 0, o: SPut = {}) { return this.add(0, c, [r], x, y, z, o, [r, r, r]); }
  ell(c: number, rx: number, ry: number, rz: number, x = 0, y = 0, z = 0, o: SPut = {}) { return this.add(1, c, [rx, ry, rz], x, y, z, o, [rx, ry, rz]); }
  /** a rounded cone (capsule with two radii) from a to b */
  cone(c: number, a: V3, b: V3, r1: number, r2 = r1, o: SPut = {}) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2;
    this.add(2, c, [bx, by, bz, r1, r2, l2, rr, l2 - rr * rr, 1 / l2], a[0], a[1], a[2], { ...o, rx: 0, ry: 0, rz: 0 }, [1, 1, 1]);
    const pr = this.prims[this.prims.length - 1], r = Math.max(r1, r2) + pr.k + pr.lump + 0.01; pr.bb = [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r];
    return this;
  }
  /** a chain of rounded cones through points with radii (tails, braids, bent limbs) */
  chain(c: number, pts: V3[], rs: number[], o: SPut = {}) { for (let i = 0; i + 1 < pts.length; i++) this.cone(c, pts[i], pts[i + 1], rs[i], rs[i + 1], { k: 0.01, ...o }); return this; }
  box(c: number, w: number, h: number, d: number, r: number, x = 0, y = 0, z = 0, o: SPut = {}) { return this.add(3, c, [w / 2, h / 2, d / 2, Math.min(r, w / 2, h / 2, d / 2)], x, y, z, o, [w / 2, h / 2, d / 2]); }
  /** a ring lying flat (around the local y axis) */
  torus(c: number, R: number, r: number, x = 0, y = 0, z = 0, o: SPut = {}) { return this.add(4, c, [R, r], x, y, z, o, [R + r, r, R + r]); }
  /** an upright cylinder with rounded edges */
  cyl(c: number, r: number, h: number, round: number, x = 0, y = 0, z = 0, o: SPut = {}) { const t = o.taper ?? 0, re = r + Math.abs(t) * h / 2; return this.add(5, c, [r, h / 2, Math.min(round, r - Math.abs(t) * h / 2, h / 2), t, 1 / Math.sqrt(1 + t * t)], x, y, z, o, [re, h / 2, re]); }

  /** distance at a point */
  at(x: number, y: number, z: number) { return wAt(this.prims, x, y, z); }
  /** where a ray from (x,y,z) in direction d meets the surface, and the surface normal there */
  hit(x: number, y: number, z: number, dx = 0, dy = 0, dz = -1) {
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; let t = 0, d = this.at(x, y, z);
    for (let i = 0; i < 400 && d > 1e-4 && t < 3; i++) { t += d > 1 ? 0.01 : Math.max(d * 0.8, 0.002); d = this.at(x + dx * t, y + dy * t, z + dz * t); }
    let a = Math.max(0, t - 0.01), b = t; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (this.at(x + dx * m, y + dy * m, z + dz * m) > 0) a = m; else b = m; }
    const p = new THREE.Vector3(x + dx * b, y + dy * b, z + dz * b), h = 0.002;
    const n = new THREE.Vector3(this.at(p.x + h, p.y, p.z) - this.at(p.x - h, p.y, p.z), this.at(p.x, p.y + h, p.z) - this.at(p.x, p.y - h, p.z), this.at(p.x, p.y, p.z + h) - this.at(p.x, p.y, p.z - h)).normalize();
    return { p, n };
  }
  /** puts a detail onto the surface, seen from the front at (x, y): lifted a little, facing out, turned by roll */
  stick<O extends THREE.Object3D>(o: O, x: number, y: number, lift = 0, roll = 0, z0 = 1.5): O {
    const { p, n } = this.hit(x, y, z0);
    o.position.copy(p).addScaledVector(n, lift); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); if (roll) o.rotateZ(roll); return o;
  }
  /** colours (softly mixed where shapes meet) and surface kinds (one per triangle, so patterns never smear) */
  private paint(pos: Float32Array, nrm: Float32Array) {
    const n = pos.length / 3, col = new Float32Array(n * 3), kinds = new Float32Array(n), ds: number[] = [], ps = this.prims, cc = new THREE.Color();
    for (let v = 0; v < n; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let dmin = BIG, kind = 0;
      for (let i = 0; i < ps.length; i++) { const p = ps[i], b = p.bb; if (p.op !== 0 || x < b[0] - p.cb || y < b[1] - p.cb || z < b[2] - p.cb || x > b[3] + p.cb || y > b[4] + p.cb || z > b[5] + p.cb) { ds[i] = BIG; continue; } const d = wDist(p, x, y, z); ds[i] = d; if (d < dmin) { dmin = d; kind = p.kind; } }
      let r = 0, g = 0, bl = 0, w = 0;
      for (let i = 0; i < ps.length; i++) { const d = ds[i]; if (d >= BIG) continue; const t = Math.max(0, 1 - (d - dmin) / ps[i].cb), q = t * t; if (q <= 0) continue; r += ps[i].col.r * q; g += ps[i].col.g * q; bl += ps[i].col.b * q; w += q; }
      if (w > 0) cc.setRGB(r / w, g / w, bl / w);
      else { // outside every box (a smooth bulge): take the nearest shape
        let best = -1, bd = BIG; for (let i = 0; i < ps.length; i++) { if (ps[i].op !== 0) continue; const d = wDist(ps[i], x, y, z); if (d < bd) { bd = d; best = i; } }
        if (best >= 0) { cc.copy(ps[best].col); kind = ps[best].kind; } else cc.setRGB(1, 1, 1);
      }
      for (const p of ps) { if (p.op !== 2) continue; const b = p.bb; if (x < b[0] - p.cb || y < b[1] - p.cb || z < b[2] - p.cb || x > b[3] + p.cb || y > b[4] + p.cb || z > b[5] + p.cb) continue; const d = wDist(p, x, y, z), a = THREE.MathUtils.smoothstep(-d, -p.cb, p.cb); if (a <= 0) continue; cc.lerp(p.col, a); if (a > 0.5 && p.kind >= 0) kind = p.kind; }
      col[v * 3] = cc.r; col[v * 3 + 1] = cc.g; col[v * 3 + 2] = cc.b; kinds[v] = kind;
    }
    for (let t = 0; t < n; t += 3) { const a = kinds[t], b = kinds[t + 1], c = kinds[t + 2], k = b === c ? b : a; kinds[t] = kinds[t + 1] = kinds[t + 2] = k; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('kind', new THREE.BufferAttribute(kinds, 1));
    geo.computeBoundingSphere(); return geo;
  }
  /** the finished part: felt material, shadow and ink line. key: parts with the same key share their shape (meshed only once). */
  private spec?: [number, string, number];
  /** remembers how this shape is meshed (cell size, cache key, triangle budget), for part() and warm() without arguments */
  as(cell: number, key: string, tris: number) { this.spec = [cell, key, tris]; return this; }
  part(cell = this.spec?.[0] ?? 0.02, key = this.spec?.[1] ?? '', tris = this.spec?.[2] ?? 0, line = true, prio = 1) {
    const m = new THREE.Mesh(EMPTY, feltMat); m.castShadow = m.receiveShadow = true; if (line) ink(m);
    this.label(); const full = key && this.full(key, cell, tris), ck = full && full + '|' + this.prims.map((p) => p.col.getHexString() + p.kind).join(',');
    const done = ck ? painted.get(ck) : undefined;
    const put = (g: THREE.BufferGeometry) => { m.geometry = g; for (const c of m.children) if (c.userData.ink) (c as THREE.Mesh).geometry = g; };
    if (done) { put(done); return m; }
    const set = (s: Shape) => { const g = (ck && painted.get(ck)) || this.paint(s.pos, s.nrm); if (ck) painted.set(ck, g); put(g); };
    if (!full) { set(wNets(this.prims, cell, tris)); return m; }
    // not meshed yet: a quick coarse version right now, so nothing is missing until the fine one arrives from a worker
    if (!shapes.has(full)) { let g = rough.get(ck); if (!g) { const c = wNets(this.prims, cell * 3, 0); g = this.paint(c.pos, c.nrm); rough.set(ck, g); } put(g); }
    request(full, this.prims, cell, tris, set, prio);
    return m;
  }
  /** start meshing a shape in the background, so it is ready when it is needed */
  warm(cell = this.spec?.[0] ?? 0.02, key = this.spec?.[1] ?? '', tris = this.spec?.[2] ?? 0, prio = 0) { this.label(); request(this.full(key, cell, tris), this.prims, cell, tris, () => {}, prio); }
  /** shapes that share colour and kind get the same label; which ones do is part of the cache key */
  private label() { const ids = new Map<string, number>(); for (const p of this.prims) { const k = p.col.getHex() + ':' + p.kind; let i = ids.get(k); if (i === undefined) { i = ids.size; ids.set(k, i); } p.lab = i; } }
  private full(key: string, cell: number, tris: number) { return key + '@' + cell + ':' + tris + ':' + this.prims.map((p) => p.lab).join(''); }
}

// ---- materials of the style
/** felt and soft vinyl: the colour gets brighter towards the edges, like fuzz catching the light */
export const feltMat = (() => {
  const m = surface(soft(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), 0.45, 0.1)), prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fv=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); totalEmissiveRadiance+=diffuseColor.rgb*rimC*(pow(fv,2.4)*.42+.03); }`);
  };
  m.customProgramCacheKey = () => key + '|felt'; return m;
})();
/** swaps the plain material of Builder models for felt (like asChar) */
export const felt = <O extends THREE.Object3D>(o: O): O => { o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && m.material === solidMat) m.material = feltMat; }); return o; };

/** the coloured ink line: the back of the model, pushed out a little, in a darkened colour of the part */
export const inkU = { w: { value: 0.011 }, k: { value: 0.0011 }, max: { value: 0.05 } };
function inkMat(vc: boolean, color: number) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, vertexColors: vc });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { inkW: inkU.w, inkK: inkU.k, inkMax: inkU.max });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float inkW, inkK, inkMax;').replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
      vec3 inkN = normalize(normalMatrix * normal); mvPosition.xyz += inkN * min(inkW + inkK * -mvPosition.z, inkMax);
      gl_Position = projectionMatrix * mvPosition;`);
    if (vc) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#if defined( USE_COLOR )\n diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * vColor.rgb * .3, .45);\n#endif');
  };
  m.customProgramCacheKey = () => 'ink' + vc; return m;
}
export const INK = 0x232a55;
const inkV = inkMat(true, INK), inkPlain = new Map<number, THREE.MeshBasicMaterial>();
/** gives every mesh inside an ink line; colour for meshes without vertex colours (snow) */
export function ink<O extends THREE.Object3D>(o: O, color = 0x37427e): O {
  const list: THREE.Mesh[] = []; o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh && !m.userData.ink && m.geometry.attributes.normal) list.push(m); });
  for (const m of list) {
    const vc = !!m.geometry.attributes.color; let mat = inkV; if (!vc) { mat = inkPlain.get(color) ?? inkMat(false, color); inkPlain.set(color, mat); }
    const l = new THREE.Mesh(m.geometry, mat); l.userData.ink = true; l.castShadow = false; l.receiveShadow = false; l.raycast = () => {}; m.add(l);
  }
  return o;
}

// ---- small helpers for details on top of the sculpted parts
/** a tube along smooth points whose thickness follows r(t); flat squeezes it (ribbons, brows) */
export function sweep(pts: V3[], r: (t: number) => number, seg = 20, radial = 8, flat = 1): THREE.BufferGeometry {
  const cu = new THREE.CatmullRomCurve3(pts.map(([a, b, c]) => new THREE.Vector3(a, b, c))), fr = cu.computeFrenetFrames(seg, false), pos: number[] = [], idx: number[] = [], p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, N = fr.normals[i], B = fr.binormals[i], rr = Math.max(1e-4, r(t)); cu.getPointAt(t, p);
    for (let j = 0; j <= radial; j++) { const a = (j / radial) * Math.PI * 2, c = -Math.cos(a) * rr, s = Math.sin(a) * rr * flat; pos.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** a 4-pointed star outline (the sparkle of the golden flakes: the mark of the game) */
export const star4 = (r: number, inner = 0.32, n = 4): [number, number][] => { const o: [number, number][] = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * inner : r; o.push([Math.cos(a) * q, Math.sin(a) * q]); } return o; };

// ---- sparkle eyes ("Funkelaugen"): deep navy ovals, one big highlight up left, a tiny star down right
export type EyeMode = 'open' | 'angry' | 'sad' | 'closed' | 'joy' | 'spiral';
export const EYE = { navy: 0x1b2350, low: 0x3d58b8 };
const eyeMat = soft(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }), 0.35, 0);
const hlMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const eyeCache = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry | null]>();
const BULGE = 0.45;
const dome = (x: number, y: number) => BULGE * Math.sqrt(Math.max(0, 1 - x * x - y * y));
function disc(rf: (a: number) => number, cx: number, cy: number, col: (x: number, y: number) => THREE.Color, z: (x: number, y: number) => number, rings = 5, segs = 30, skirt = true) {
  const pos: number[] = [], cols: number[] = [], idx: number[] = [], ring = (k: number) => 1 + (k - 1) * segs;
  const put = (x: number, y: number, zz: number) => { pos.push(x, y, zz); const c = col(x, y); cols.push(c.r, c.g, c.b); };
  put(cx, cy, z(cx, cy));
  for (let k = 1; k <= rings; k++) for (let j = 0; j < segs; j++) { const a = (j / segs) * Math.PI * 2, f = k / rings, r = rf(a) * f, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; put(x, y, z(x, y)); }
  if (skirt) for (let j = 0; j < segs; j++) { const a = (j / segs) * Math.PI * 2, r = rf(a), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; put(x, y, -0.35); }
  for (let j = 0; j < segs; j++) idx.push(0, ring(1) + j, ring(1) + ((j + 1) % segs));
  const last = rings + (skirt ? 1 : 0);
  for (let k = 1; k < last; k++) for (let j = 0; j < segs; j++) { const a = ring(k) + j, b = ring(k) + ((j + 1) % segs), c = ring(k + 1) + j, d = ring(k + 1) + ((j + 1) % segs); idx.push(a, c, d, a, d, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const ellR = (rx: number, ry: number, rot = 0) => (a: number) => { const c = Math.cos(a - rot), s = Math.sin(a - rot); return 1 / Math.sqrt((c / rx) ** 2 + (s / ry) ** 2); };
/** highlights sit on the dome of the eye; big = the oval, star = the little sparkle */
function highlights(big: [number, number] | null, star: [number, number] | null, scale = 1) {
  const gs: THREE.BufferGeometry[] = [], hi = new THREE.Color(1.7, 1.7, 1.75), st = new THREE.Color(2.6, 2.5, 2.2);
  if (big) gs.push(disc(ellR(0.3 * scale, 0.36 * scale, 0.5), big[0], big[1], () => hi, (x, y) => dome(x, y) + 0.06, 3, 18, false));
  if (star) { const pts = star4(0.24 * scale, 0.3); gs.push(disc((a) => { // radius of the star outline in direction a
    const n = pts.length, s = ((a - Math.PI / 2) / (Math.PI * 2)) * n, i = Math.floor(((s % n) + n) % n), t = s - Math.floor(s), r0 = Math.hypot(...pts[i]), r1 = Math.hypot(...pts[(i + 1) % n]); return r0 + (r1 - r0) * t; }, star[0], star[1], () => st, (x, y) => dome(x, y) + 0.08, 2, 32, false)); }
  if (!gs.length) return null;
  const g = gs.length > 1 ? mergeTwo(gs[0], gs[1]) : gs[0]; return g;
}
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) { const A = a.toNonIndexed(), B = b.toNonIndexed(), g = new THREE.BufferGeometry(); for (const k of ['position', 'color', 'normal']) { const x = A.attributes[k].array as Float32Array, y = B.attributes[k].array as Float32Array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length); g.setAttribute(k, new THREE.BufferAttribute(z, 3)); } return g; }
const shade = (x: number, y: number) => new THREE.Color(EYE.navy).lerp(new THREE.Color(EYE.low), THREE.MathUtils.smoothstep(-y, 0.15, 1.0) * 0.85 * (0.75 + 0.25 * (1 - Math.abs(x))));
/** geometry of one eye in eye units (the open eye is the unit circle; the eye mesh is scaled to an oval) */
export function eyeGeo(mode: EyeMode, side: number): [THREE.BufferGeometry, THREE.BufferGeometry | null] {
  const key = mode + side; let e = eyeCache.get(key); if (e) return e;
  const navy = new THREE.Color(EYE.navy);
  if (mode === 'open') e = [disc(() => 1, 0, 0, shade, dome), highlights([-0.38, 0.42], [0.36, -0.46])];
  else if (mode === 'angry' || mode === 'sad') {
    // the oval with its top cut by a slanted lid line: y < c + m x
    const m = (mode === 'angry' ? 0.55 : -0.5) * side, c = mode === 'angry' ? 0.28 : 0.3;
    const cy = -0.15, rf2 = (a: number) => { const dx = Math.cos(a), dy = Math.sin(a); let lo = 0, hi = 1.2; for (let i = 0; i < 18; i++) { const r = (lo + hi) / 2, x = dx * r, y = cy + dy * r; if (x * x + y * y <= 1 && y <= c + m * x) lo = r; else hi = r; } return lo; };
    e = [disc(rf2, 0, cy, shade, dome, 5, 34), highlights([-0.32 + side * 0.05, -0.02 + (mode === 'sad' ? 0.06 : -0.04)], [0.36, -0.55], 0.8)];
  } else if (mode === 'closed' || mode === 'joy') {
    const pts: V3[] = mode === 'closed' ? [[-0.95, 0.05, 0.15], [-0.45, -0.32, 0.3], [0, -0.42, 0.34], [0.45, -0.32, 0.3], [0.95, 0.05, 0.15]] : [[-0.9, -0.3, 0.15], [-0.45, 0.2, 0.3], [0, 0.34, 0.34], [0.45, 0.2, 0.3], [0.9, -0.3, 0.15]];
    const g = sweep(pts, (t) => 0.16 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.6), 24, 8); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = navy.r; c[i * 3 + 1] = navy.g; c[i * 3 + 2] = navy.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); e = [g, null];
  } else {
    const pts: V3[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 4.2, r = 0.08 + t * 0.85; pts.push([Math.cos(a) * r * side, Math.sin(a) * r, 0.2]); }
    const g = sweep(pts, (t) => 0.1 + t * 0.04, 80, 6); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = navy.r; c[i * 3 + 1] = navy.g; c[i * 3 + 2] = navy.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); e = [g, null];
  }
  eyeCache.set(key, e); return e;
}
/** one eye: a navy dome and its highlights. The group is placed on the face; scale it to the oval you want (x, y, depth). */
export class Eye {
  g = new THREE.Group(); dark: THREE.Mesh; hl: THREE.Mesh; mode: EyeMode = 'open';
  constructor(public side: number) {
    const [a, b] = eyeGeo('open', side); this.dark = new THREE.Mesh(a, eyeMat); this.hl = new THREE.Mesh(b ?? undefined, hlMat); this.g.add(this.dark, this.hl);
  }
  set(mode: EyeMode) { if (mode === this.mode) return; this.mode = mode; const [a, b] = eyeGeo(mode, this.side); this.dark.geometry = a; this.hl.visible = !!b; if (b) this.hl.geometry = b; }
}

// ---- blush: soft round cheeks
const blushTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; })();
const blushMats = new Map<string, THREE.MeshBasicMaterial>(), blushGeo = new THREE.CircleGeometry(1, 20);
export function blush(color = 0xff8fae, opacity = 0.6) {
  const key = color + ':' + opacity; let m = blushMats.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, alphaMap: blushTex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); blushMats.set(key, m); }
  const o = new THREE.Mesh(blushGeo, m); o.renderOrder = 2; return o;
}
/** the inside of a mouth: dark plum with a pink tongue (used by everybody who talks) */
export const mouthGeo = (() => {
  const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(0x4a1838), b = new THREE.Color(0xff7a93);
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), t = THREE.MathUtils.smoothstep(-y, 0.55, 0.85) * THREE.MathUtils.smoothstep(0.75 - Math.abs(x), 0, 0.3); const k = a.clone().lerp(b, t); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
})();
export const mouthMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
