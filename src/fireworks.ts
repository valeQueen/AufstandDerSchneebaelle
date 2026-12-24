// Rockets with glowing sparks: balls, rings, hearts, snowflakes and golden rain.
import * as THREE from 'three';
import { camera, onTick, pick, rand, scene } from './core';
import { sfx } from './audio';

const MAX = 5200, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX);
const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), full = new Float32Array(MAX), drag = new Float32Array(MAX), grav = new Float32Array(MAX), big = new Float32Array(MAX);
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } },
  vertexShader: 'attribute vec3 color; attribute float size; uniform float px; varying vec3 c; void main(){ c=color; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=px*size/max(1.,-v.z); }',
  fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*5.)+.9*smoothstep(.32,.1,d); if(d>1.) discard; gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.3,.0,d)*.7)*a,1.); }' });
const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
let next = 0, alive = 0; const cc = new THREE.Color();
function spark(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, s: number, t: number, d = 1.4, g = 1.6) {
  const i = next; next = (next + 1) % MAX; pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); cc.set(color); col.set([cc.r, cc.g, cc.b], i * 3); life[i] = full[i] = t; drag[i] = d; grav[i] = g; big[i] = s; size[i] = s; alive = Math.max(alive, t);
}
export type Shape = 'ball' | 'ring' | 'heart' | 'flake' | 'rain' | 'double' | 'star';
const COLORS = [[0xff4d5e, 0xffc44d], [0x4dc3ff, 0xe8f8ff], [0x62e07a, 0xfff08a], [0xff7ad0, 0xb98aff], [0xffa52e, 0xfff0b0], [0x7cf5e0, 0x5a8bff]];
function explode(x: number, y: number, z: number, shape: Shape, k: number) {
  const [a, b] = shape === 'heart' ? [0xff4d7a, 0xff9ab8] : shape === 'flake' ? [0xbfeaff, 0xffffff] : shape === 'rain' || shape === 'star' ? [0xffc23d, 0xffe9a0] : pick(COLORS), v = 9 * k, o = () => rand(-0.35, 0.35) * k;
  if (shape === 'ball' || shape === 'double' || shape === 'rain') { const n = shape === 'rain' ? 190 : 170; for (let i = 0; i < n; i++) { const u = rand(-1, 1), w = rand(Math.PI * 2), r = Math.sqrt(1 - u * u), s = v * (shape === 'double' && i % 3 === 0 ? 0.45 : rand(0.92, 1.04)); spark(x, y, z, Math.cos(w) * r * s, u * s, Math.sin(w) * r * s, shape === 'double' && i % 3 === 0 ? b : i % 5 ? a : b, 0.85, shape === 'rain' ? rand(2.4, 3.4) : rand(1.2, 1.9), 1.5, shape === 'rain' ? 3.4 : 1.6); } }
  if (shape === 'ring') for (let i = 0; i < 110; i++) { const w = i / 110 * Math.PI * 2; spark(x, y, z, Math.cos(w) * v, Math.sin(w) * v * 0.55, Math.sin(w) * v * 0.8, i % 2 ? a : b, 0.9, rand(1.4, 1.8)); if (i % 2) spark(x, y, z, Math.cos(w) * v * 0.4, Math.sin(w) * v * 0.4, 0, b, 0.7, 1.4); }
  if (shape === 'heart') for (let i = 0; i < 150; i++) { const w = i / 150 * Math.PI * 2, s = v / 15 * (i % 3 ? 1 : 0.66); spark(x, y, z, 16 * Math.sin(w) ** 3 * s + o(), (13 * Math.cos(w) - 5 * Math.cos(2 * w) - 2 * Math.cos(3 * w) - Math.cos(4 * w)) * s + o(), o(), i % 3 ? a : b, 0.95, rand(1.8, 2.3), 1.6, 1); }
  if (shape === 'flake') for (let arm = 0; arm < 6; arm++) { const w = arm * Math.PI / 3 + Math.PI / 6, dx = Math.cos(w), dy = Math.sin(w); for (let i = 1; i <= 14; i++) { const s = v * 1.1 * i / 14; spark(x, y, z, dx * s, dy * s, 0, i > 11 ? b : a, 0.95, rand(1.9, 2.3), 1.6, 0.9); } for (const at of [0.45, 0.72]) for (const side of [-1, 1]) for (let i = 1; i <= 4; i++) { const u = w + side * 0.95, s = v * 1.1, l = i * 0.075; spark(x, y, z, (dx * at + Math.cos(u) * l) * s, (dy * at + Math.sin(u) * l) * s, 0, b, 0.85, rand(1.9, 2.3), 1.6, 0.9); } }
  // the sparkle star of the golden flakes: four curved points
  if (shape === 'star') for (let i = 0; i < 160; i++) { const w = i / 160 * Math.PI * 2, r = Math.pow(Math.abs(Math.cos(w * 2)), 3) * 0.8 + 0.2, s = v * 0.85 * r; spark(x, y, z, Math.sin(w) * s + o() * 0.3, Math.cos(w) * s + o() * 0.3, o() * 0.3, i % 4 ? a : b, 1, rand(1.5, 1.9), 1.5, 1.2); if (i % 4 === 0) spark(x, y, z, Math.sin(w) * s * 0.4, Math.cos(w) * s * 0.4, 0, 0xffffff, 0.7, rand(1, 1.3)); }
  const e = ear(x, y, z); sfx.firework(k, shape, e.pan, e.near);
}
/** where a firework is heard: left or right of the camera, and how far away */
const rel = new THREE.Vector3(), side = new THREE.Vector3();
function ear(x: number, y: number, z: number) { rel.set(x, y, z).sub(camera.position); const d = Math.max(1, rel.length()); side.setFromMatrixColumn(camera.matrixWorld, 0); return { pan: rel.dot(side) / d * 1.3, near: Math.min(1.2, Math.max(0.5, 45 / d)) }; }
interface Rocket { x: number; y: number; z: number; vx: number; top: number; shape: Shape; k: number }
const rockets: Rocket[] = [];
export const launch = (x: number, z: number, top: number, shape: Shape = pick(['ball', 'ball', 'ring', 'heart', 'flake', 'rain', 'double', 'star'] as const), k = 1) => { rockets.push({ x, y: 1, z, vx: rand(-0.8, 0.8), top, shape, k }); sfx.rocket(ear(x, 1, z).pan); };
onTick((dt) => {
  for (let i = rockets.length - 1; i >= 0; i--) { const r = rockets[i]; r.y += Math.max(6, (r.top - r.y) * 1.9) * dt; r.x += r.vx * dt; for (let j = 0; j < 2; j++) spark(r.x + rand(-0.08, 0.08), r.y, r.z, rand(-0.4, 0.4), rand(-3, -1), rand(-0.4, 0.4), 0xffd27a, 0.5, rand(0.3, 0.6)); if (r.y >= r.top) { rockets.splice(i, 1); explode(r.x, r.y, r.z, r.shape, r.k); } }
  pts.visible = alive > 0; if (alive <= 0) return; alive -= dt; mat.uniforms.px.value = innerHeight * 1.3 * Math.min(2, devicePixelRatio);
  for (let i = 0; i < MAX; i++) { if (life[i] <= 0) continue; life[i] -= dt; const f = Math.exp(-drag[i] * dt), j = i * 3; vel[j] *= f; vel[j + 1] = vel[j + 1] * f - grav[i] * dt; vel[j + 2] *= f; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt; const t = Math.max(0, life[i] / full[i]); size[i] = big[i] * (t < 0.5 ? t * 2 * (0.75 + Math.random() * 0.5) : 1); }
  geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.size.needsUpdate = true;
});
