// Shared basics: renderer, clock, waiting inside story scripts, small maths.
import * as THREE from 'three';

export const canvas = document.getElementById('game') as HTMLCanvasElement;
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // soft edges come from sun.shadow.radius
renderer.toneMapping = THREE.NeutralToneMapping;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);

/** control: the player may move. speed: time factor (slow motion, tests). */
export const G = { time: 0, paused: false, control: false, speed: 1, slow: 1, shake: 0, /** freeze frame after a hit, in seconds */ stop: 0 };

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const angDamp = (a: number, b: number, k: number, dt: number) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * (1 - Math.exp(-k * dt));
};
export const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b?: number) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Repeatable random numbers, so that the world looks the same every time. */
export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Tick = (dt: number) => void;
const ticks = new Set<Tick>();
export const onTick = (f: Tick) => { ticks.add(f); return () => { ticks.delete(f); }; };
export const runTicks = (dt: number) => { for (const f of [...ticks]) if (ticks.has(f)) f(dt); };
export const until = (cond: () => boolean) => new Promise<void>((done) => {
  if (cond()) return done();
  const off = onTick(() => { if (cond()) { off(); done(); } });
});
export const wait = (s: number) => { let t = 0; return new Promise<void>((done) => { const off = onTick((dt) => { t += dt; if (t >= s) { off(); done(); } }); }); };
export const tween = (s: number, f: (t: number) => void) => {
  let t = 0;
  return new Promise<void>((done) => { const off = onTick((dt) => { t = Math.min(1, t + dt / s); f(t); if (t >= 1) { off(); done(); } }); });
};
export const shake = (n: number) => { G.shake = Math.max(G.shake, n); onShake(n); };
export let onShake = (n: number) => { void n; }; export const setOnShake = (f: typeof onShake) => { onShake = f; };
/** the world holds its breath for a moment, so a hit feels like a hit */
export const hitstop = (s: number) => { G.stop = Math.max(G.stop, s); };

export function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 58 : 42;
  camera.updateProjectionMatrix();
}
