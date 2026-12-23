// The child, the friend, flying snowballs and things to talk to: the parts all chapters share.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, camera, clamp, damp, dist2, hitstop, onTick, rand, scene, shake } from './core';
import { Builder, C, H, K, burst, cam, glowMat, impact, solidMat, trace, updateCamera, updateSky } from './gfx';
import { post } from './post';
import { snowGuyAt } from './snowguy';
import { sfx } from './audio';
import { input, rumble } from './input';
import { Person } from './people';
import { SnowGuy } from './snowguy';
import { save, store, t } from './save';
import { area, blocked, collide, dyn, fadeFor, PLACES, SPOTS } from './world';
import * as ui from './ui';

void mergeGeometries;
export const kid = { p: null as unknown as Person, hp: 5, max: 5, safe: 0, dodge: 0, dodgeCd: 0, throwCd: 0, speed: 6.2, dir: { x: 0, z: -1 }, /** presses a moment too early still count */ wantThrow: 0, wantDodge: 0, limit: null as null | ((p: { x: number; z: number }) => void), frozen: false, /** after a defeat everything gets gentle and nobody can lose any more */ easy: false, /** hint at the bottom while there is nobody to talk to */ tip: '', onDown: null as null | (() => void) };
/** the state of a chapter, only read by tools/bot.js */
export const dbg: Record<string, unknown> = {};
export const pal = { g: null as unknown as SnowGuy, follow: true, side: 1 };
export const newKid = () => { const old = kid.p; kid.p = Person.kid(save.look); kid.p.breath = true; if (old) { kid.p.pos.copy(old.pos); kid.p.yaw = kid.p.yawTo = old.yaw; old.remove(); } };
export const VO = {
  pal: { name: () => save.name, pitch: 620, color: '#2f9be0' } as ui.Voice,
  kid: { name: () => t('Du', 'You'), pitch: 760, color: '#e5763d' } as ui.Voice,
  oma: { name: () => t('Oma Hilde', 'Granny Hilda'), pitch: 470, color: '#8a4f9e' } as ui.Voice,
  frack: { name: () => t('Bürgermeister Frack', 'Mayor Tuxedo'), pitch: 360, color: '#39435f' } as ui.Voice,
  fips: { name: () => t('Fips der Fuchs', 'Fizz the Fox'), pitch: 900, color: '#e06a1e' } as ui.Voice,
  foe: (de: string, en: string, pitch: number, who?: ui.Voice['who']): ui.Voice => ({ name: () => t(de, en), pitch, color: '#6d4fe0', who }),
};

// ---- flying snowballs. The good ones are volunteers with a happy face.
export interface Target { pos: THREE.Vector3; r: number; y: number; on: () => boolean; hit: (dmg: number, at: THREE.Vector3) => void }
export const targets = new Set<Target>();
interface Shot { o: THREE.Object3D; v: THREE.Vector3; r: number; foe: boolean; mine: boolean; dmg: number; g: number; spin: number; life: number; passes: boolean; done?: () => void }
const shots = new Set<Shot>(), GRAV = 15;
const face = (tint: number, angry: boolean) => {
  // flying snowballs wear the same sparkle eyes as everybody: navy, glossy, with a big and a tiny highlight
  const b = new Builder().blob(tint, 1, 0, 0, 0, { k: K.snow }, 0.06, angry ? 4 : 2, 22);
  for (const s of [-1, 1]) {
    b.ball(0x1b2350, 0.2, s * 0.34, 0.16, 0.86, { sy: 1.3, sz: 0.5, k: K.gloss }, 14).ball(0xffffff, 0.07, s * 0.34 - 0.06, 0.26, 0.96, { glow: true }, 8).ball(0xffffff, 0.035, s * 0.34 + 0.06, 0.06, 0.96, { glow: true }, 6).ball(0xff9eb5, 0.15, s * 0.58, -0.12, 0.74, { sz: 0.3 }, 10);
    if (angry) b.rbox(0x1b2350, 0.42, 0.1, 0.1, 0.05, s * 0.34, 0.5, 0.86, { rz: s * 0.5 });
  }
  if (angry) b.ring(0x1b2350, 0.16, 0.045, 0, -0.34, 0.9, { rz: 0 }, 14, Math.PI).cone(0xbfe8ff, 0.14, 0.5, 0, 1.05, 0, { k: K.gloss }, 6).cone(0xbfe8ff, 0.1, 0.36, 0.38, 0.92, 0, { rz: -0.5, k: K.gloss }, 6).cone(0xbfe8ff, 0.1, 0.36, -0.38, 0.92, 0, { rz: 0.5, k: K.gloss }, 6);
  else b.ball(0x8a2f3f, 0.22, 0, -0.3, 0.84, { sy: 0.7, sz: 0.4 }, 12).ball(0xff7a8a, 0.1, 0, -0.36, 0.92, { sz: 0.3 }, 8);
  return b.build();
};
const goodBall = face(C.snow, false), badBall = face(0xc9c4ff, true);
void solidMat; void glowMat;
export function shoot(from: THREE.Vector3, to: THREE.Vector3, o: { speed?: number; r?: number; foe?: boolean; mine?: boolean; dmg?: number; flat?: boolean; passes?: boolean; done?: () => void } = {}) {
  const r = o.r ?? 0.22, m = (o.foe ? badBall : goodBall).clone(); m.scale.setScalar(r); m.position.copy(from); scene.add(m);
  const d = Math.max(0.5, Math.hypot(to.x - from.x, to.z - from.z)), time = d / (o.speed ?? 17), g = o.flat ? 5 : GRAV;
  const v = new THREE.Vector3((to.x - from.x) / time, (to.y - from.y) / time + 0.5 * g * time, (to.z - from.z) / time);
  shots.add({ o: m, v, r, foe: !!o.foe, mine: !!o.mine, dmg: o.dmg ?? 1, g, spin: rand(8, 14), life: 6, passes: !!o.passes, done: o.done });
}
export const clearShots = () => { for (const s of shots) scene.remove(s.o); shots.clear(); };
const tv = new THREE.Vector3();
onTick((dt) => {
  for (const s of [...shots]) {
    const steps = Math.ceil(s.v.length() * dt / 0.4) || 1, h = dt / steps; let dead = (s.life -= dt) <= 0;
    for (let i = 0; i < steps && !dead; i++) {
      s.v.y -= s.g * h; s.o.position.addScaledVector(s.v, h); const p = s.o.position, gy = H(p.x, p.z);
      if (p.y < gy + s.r * 0.4) { dead = true; p.y = gy + 0.1; trace(p.x, p.z, s.r * 1.6); }
      else if (!s.passes && blocked(p.x, p.y, p.z, gy)) { dead = true; burst({ x: p.x, y: p.y + 1, z: p.z }, 4, { v: 1.5, up: 1 }); }
      else if (s.foe) { tv.copy(kid.p.pos).setY(kid.p.pos.y + 0.8); if (tv.distanceTo(p) < s.r + 0.55 && kid.p.visible) { dead = hurt(1, p); } }
      else for (const q of targets) { if (!q.on()) continue; tv.copy(q.pos).setY(q.pos.y + q.y); if (tv.distanceTo(p) < q.r + s.r + 0.22) { dead = true; q.hit(s.dmg, p.clone()); hitFx(p, q, s); break; } }
    }
    s.o.rotation.x += s.spin * dt; s.o.rotation.y = Math.atan2(s.v.x, s.v.z);
    if (dead) { burst(s.o.position, Math.round(8 + s.r * 16), { v: 2 + s.r * 4, up: 2.5 + s.r * 2, size: 0.1 + s.r * 0.22 }); sfx.splat(clamp(0.35 + s.r, 0, 1.2)); scene.remove(s.o); shots.delete(s); s.done?.(); }
  }
});
/** what every hit feels like: a tiny freeze, a flash, sparks and a ring */
function hitFx(p: THREE.Vector3, q: Target, s: Shot) {
  const big = s.dmg > 1 || s.r > 0.3; snowGuyAt(q.pos)?.flash(); impact(p, 0xffffff, 0.7 + s.r * 2); burst(p, big ? 16 : 7, { color: [0xffe27a, 0xffffff, 0xfff4c2], v: big ? 8 : 5, up: 3.5, size: 0.08, life: 0.4, g: 5 });
  if (s.mine || big) { hitstop(big ? 0.12 : 0.05); shake(big ? 0.35 : 0.08); rumble(big ? 0.8 : 0.25, big ? 1 : 0.5, big ? 260 : 70); }
}
/** the child loses a heart; returns false while it is protected */
export function hurt(n: number, from?: { x: number; z: number }) {
  if (kid.safe > 0 || kid.dodge > 0 || !G.control || kid.hp <= 0 || kid.frozen) return false;
  if (kid.easy && kid.hp - n < 1) { kid.safe = 1.6; kid.p.stun = 0.3; sfx.pop(); burst(kid.p.headPos(), 12, { color: [0xbfe4ff, 0xffffff] }); ui.bark(() => kid.p.headPos(), '{name} beschützt dich!', '{name} protects you!', 1.2, 'hit'); return true; }
  kid.hp -= n; kid.safe = 1.5; kid.p.stun = 0.4; ui.hearts(kid.hp, kid.max); sfx.hurt(); shake(0.3); burst(kid.p.headPos(), 16); hitstop(0.09); post.hurt = 0.75; impact(kid.p.headPos(), 0xff6b7a, 1.4); rumble(0.7, 1, 220);
  if (from) { const dx = kid.p.pos.x - from.x, dz = kid.p.pos.z - from.z, d = Math.hypot(dx, dz) || 1; kid.p.vel.x += dx / d * 6; kid.p.vel.z += dz / d * 6; }
  if (kid.hp <= 0) kid.onDown?.(); return true;
}
export const heal = (n = 1) => { if (kid.hp < kid.max) { kid.hp = Math.min(kid.max, kid.hp + n); ui.hearts(kid.hp, kid.max); sfx.star(); } };

// ---- throwing: helps with aiming, children should not need a steady hand
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), hitP = new THREE.Vector3(), CHEERS = [['Juhuuu!', 'Woohoo!'], ['Ich fliiiege!', 'I can flyyy!'], ['Noch mal!', 'Again!'], ['Wiiiie!', 'Wheee!'], ['Achtung!', 'Incoming!']];
function throwBall() {
  kid.throwCd = 0.32; const from = kid.p.headPos(); let dx = kid.dir.x, dz = kid.dir.z, point: THREE.Vector3 | null = null;
  if (input.aim) { ray.setFromCamera(new THREE.Vector2(input.aim.x, input.aim.y), camera); plane.constant = -(kid.p.pos.y + 0.5); if (ray.ray.intersectPlane(plane, hitP)) { point = hitP.clone(); dx = hitP.x - from.x; dz = hitP.z - from.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } }
  const best = pickTarget(from, dx, dz, point);
  const to = best ? best.pos.clone().setY(best.pos.y + best.y) : point ?? new THREE.Vector3(from.x + dx * 11, H(from.x + dx * 11, from.z + dz * 11) + 0.3, from.z + dz * 11);
  if (!best && point && Math.hypot(to.x - from.x, to.z - from.z) > 20) to.set(from.x + dx * 20, to.y, from.z + dz * 20);
  kid.dir = { x: to.x - from.x, z: to.z - from.z }; const l = Math.hypot(kid.dir.x, kid.dir.z) || 1; kid.dir.x /= l; kid.dir.z /= l; kid.p.yawTo = Math.atan2(kid.dir.x, kid.dir.z);
  kid.p.throwT = 0.25; from.x += kid.dir.x * 0.5; from.z += kid.dir.z * 0.5; shoot(from, to, { mine: true }); sfx.throw(); rumble(0, 0.18, 40); burst(from, 4, { v: 1.4, up: 1, size: 0.07, life: 0.3 });
  if (Math.random() < 0.09) { const c = CHEERS[Math.floor(rand(CHEERS.length))], at = from.clone(); ui.bark(() => at, c[0], c[1], 0.9); }
}
/** the target a snowball would fly to: helps with aiming, children should not need a steady hand */
function pickTarget(from: { x: number; z: number }, dx: number, dz: number, point: THREE.Vector3 | null) {
  let best: Target | null = null, bs = 1e9;
  for (const q of targets) { if (!q.on()) continue; const ex = q.pos.x - from.x, ez = q.pos.z - from.z, d = Math.hypot(ex, ez); if (d > 27) continue; const c = (ex * dx + ez * dz) / (d || 1); if (c < (point ? 0.75 : 0.2)) continue; const sc = d * (point ? 0.3 : 1) + (1 - c) * 16 + (point ? Math.hypot(q.pos.x - point.x, q.pos.z - point.z) * 2 : 0); if (sc < bs) { bs = sc; best = q; } }
  return best;
}
// a little golden arrow bounces over the one the next snowball will hit
export const marker = (() => { const b = new Builder().cone(0xffc940, 0.26, 0.5, 0, 0, 0, { rx: Math.PI, glow: true }, 4).cone(0xfff0a8, 0.12, 0.24, 0, 0.3, 0, { rx: Math.PI, glow: true }, 4); const o = b.build(false); o.visible = false; scene.add(o); return o; })();
/** four little wedges on the ground around the target, like a lock-on */
const lock = (() => { const b = new Builder(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.cone(0xffc940, 0.16, 0.36, Math.sin(a), 0, Math.cos(a), { rx: -Math.PI / 2, ry: a + Math.PI, glow: true, sy: 1, sz: 0.35 }, 3); } const o = b.build(false); o.visible = false; scene.add(o); return o; })();
onTick((dt) => {
  const q = kid.p && G.control && !kid.frozen && kid.hp > 0 && !input.aim && !busy ? pickTarget(kid.p.pos, kid.dir.x, kid.dir.z, null) : null; marker.visible = lock.visible = !!q; if (!q) return;
  const s = clamp(q.r * 1.5, 1.3, 3.4); marker.position.set(q.pos.x, q.pos.y + q.y + q.r + 0.55 * s + Math.abs(Math.sin(G.time * 5)) * 0.3 * s, q.pos.z); marker.rotation.y += dt * 3; marker.scale.setScalar(s);
  lock.position.set(q.pos.x, H(q.pos.x, q.pos.z) + 0.12, q.pos.z); lock.rotation.y += dt * 1.6; lock.scale.setScalar((q.r + 0.45) * (1 + Math.sin(G.time * 8) * 0.06));
});

// ---- things to talk to or to use
export interface Thing { pos: THREE.Vector3; r: number; label: () => string; use: () => Promise<void>; on?: () => boolean }
export const things = new Set<Thing>();
export let busy = false;
/** a scene in which the player only watches and reads */
export async function scene_(f: () => Promise<void>) { if (busy) { await f(); return; } busy = true; G.control = false; ui.prompt(); kid.p.vel.set(0, 0, 0); input.clear(); await f(); input.clear(); G.control = true; busy = false; }

// ---- movement
export const palSpot = () => { const s = pal.g.radius + (pal.g.height > 2.8 ? 1.5 : 0.9); return { x: kid.p.pos.x + pal.side * s, z: kid.p.pos.z + s * (pal.g.height > 2.8 ? -0.25 : 0.55) }; };
export const placePal = () => { const s = palSpot(); pal.g.pos.set(s.x, H(s.x, s.z), s.z); pal.g.vel.set(0, 0, 0); };
onTick((dt) => {
  if (!kid.p || !area) return; const p = kid.p;
  kid.safe = Math.max(0, kid.safe - dt); kid.throwCd -= dt; kid.dodgeCd -= dt; kid.dodge = Math.max(0, kid.dodge - dt); p.slide = kid.dodge;
  let tx = 0, tz = 0;
  if (G.control && !kid.frozen && kid.hp > 0) {
    tx = input.x * kid.speed; tz = input.z * kid.speed;
    if (Math.hypot(input.x, input.z) > 0.15 && !input.stick2) { const l = Math.hypot(input.x, input.z); kid.dir = { x: input.x / l, z: input.z / l }; if (p.throwT <= 0) p.yawTo = Math.atan2(input.x, input.z); }
    if (input.eat('dodge')) kid.wantDodge = 0.2; if (input.eat('throw')) kid.wantThrow = 0.2; kid.wantDodge -= dt; kid.wantThrow -= dt;
    if (kid.wantDodge > 0 && kid.dodgeCd <= 0) { kid.wantDodge = 0; kid.dodge = 0.36; p.bumpT = 0.2; rumble(0.1, 0.3, 60); kid.dodgeCd = 0.75; sfx.dodge(); p.yawTo = Math.atan2(kid.dir.x, kid.dir.z); }
    if (kid.dodge > 0) { tx = kid.dir.x * 13; tz = kid.dir.z * 13; if (Math.random() < 0.5) burst(p.pos, 2, { v: 1.5, up: 1.5, size: 0.12 }); }
    if (input.stick2 && kid.throwCd <= 0) { kid.dir = { ...input.stick2 }; kid.wantThrow = 0; throwBall(); kid.throwCd = 0.4; }
    if (kid.wantThrow > 0 && kid.throwCd <= 0) { kid.wantThrow = 0; throwBall(); }
    // turning round at full speed throws up snow
    const sp = Math.hypot(p.vel.x, p.vel.z); if (sp > 4 && (p.vel.x * tx + p.vel.z * tz) / (sp * kid.speed) < -0.4 && Math.random() < 0.5) burst(p.pos, 3, { v: 2.2, up: 2, size: 0.11, life: 0.45 });
    let near: Thing | null = null, nd = 1e9; for (const o of things) { if (o.on && !o.on()) continue; const d = dist2(o.pos, p.pos); if (d < o.r && d < nd) { nd = d; near = o; } }
    ui.prompt(near ? `${ui.kbd('act')} ${near.label()}` : kid.tip); if (near && input.eat('act')) void scene_(near.use);
  }
  else { kid.wantThrow = kid.wantDodge = 0; }
  if (!G.control && !busyMove) { tx = tz = 0; } const k = 1 - Math.exp(-(kid.dodge > 0 ? 30 : 11) * dt);
  if (!busyMove) { p.vel.x += (tx - p.vel.x) * k; p.vel.z += (tz - p.vel.z) * k; }
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt; if (!busyMove) { collide(p.pos, 0.36); kid.limit?.(p.pos); }
  p.visible = kid.safe <= 0 || !G.control || Math.floor(kid.safe * 12) % 2 === 0;
  if (pal.g && pal.follow) {
    const g = pal.g, s = palSpot(), dx = s.x - g.pos.x, dz = s.z - g.pos.z, d = Math.hypot(dx, dz), v = d < 0.35 ? 0 : Math.min(kid.speed * 1.25, d * 2.6), f = 1 - Math.exp(-7 * dt);
    g.vel.x += ((d ? dx / d : 0) * v - g.vel.x) * f; g.vel.z += ((d ? dz / d : 0) * v - g.vel.z) * f; g.pos.x += g.vel.x * dt; g.pos.z += g.vel.z * dt; if (Math.hypot(g.vel.x, g.vel.z) > 0.6) g.yawTo = Math.atan2(g.vel.x, g.vel.z); else if (!g.talk) g.look({ x: p.pos.x * 0.5 + camera.position.x * 0.5, z: p.pos.z * 0.5 + camera.position.z * 0.5 });
    collide(g.pos, Math.min(g.radius, 0.9)); if (d > 16) { burst(g.pos, 12); placePal(); burst(g.pos, 14); }
  }
});
export let busyMove = false;
/** walks the child through a scene */
export async function walk(x: number, z: number, speed = 4.5) { busyMove = true; const p = kid.p; let gone = 0; await new Promise<void>((done) => { const off = onTick((dt) => { gone += dt; const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d < 0.15 || gone > 8) { p.vel.set(0, 0, 0); off(); done(); return; } const v = Math.min(speed, d * 6); p.vel.set(dx / d * v, 0, dz / d * v); p.look({ x, z }); }); }); busyMove = false; }

// ---- golden flakes
const STAR_AT = [[-13.5, 43], [9, 45], [-33, 24], [-52, 8], [-38, -8], [30, 36], [54, 14], [27, -30], [-18, -46], [12.5, 2.5]] as const;
export const STAR_MAX = STAR_AT.length; export const starHunt = { all: null as null | (() => void), /** the closest flake that is still missing */ next: () => flakes.map((f) => f.o.position).sort((a, b) => dist2(a, kid.p.pos) - dist2(b, kid.p.pos))[0] }; const flakes: { o: THREE.Object3D; i: number }[] = [];
const goldMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35, emissive: 0xc08000, emissiveIntensity: 0.6 });
const haloMat = new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,220,120,.55)'); g.addColorStop(0.4, 'rgba(255,190,60,.18)'); g.addColorStop(1, 'rgba(255,170,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), blending: THREE.AdditiveBlending, depthWrite: false });
export function buildStars() {
  // a golden snowflake: six bevelled arms with little branches, a sparkle star in the middle and a soft halo
  const b = new Builder(), arm: [number, number][] = [[0, 0.02], [0.07, 0.1], [0.035, 0.46], [0, 0.56], [-0.035, 0.46], [-0.07, 0.1]], twig: [number, number][] = [[0, -0.02], [0.03, 0.04], [0, 0.26], [-0.03, 0.04]];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.shape(0xffc63a, arm, 0.06, 0, 0, 0, { rz: a, k: K.gloss }, 0.022); for (const sd of [-1, 1]) for (const [d, l] of [[0.22, 1], [0.36, 0.62]]) b.shape(0xffd75a, twig, 0.05, -Math.sin(a) * d, Math.cos(a) * d, 0, { rz: a - sd * 1.0, s: l, k: K.gloss }, 0.015); }
  b.shape(0xfff4c2, [[0, 0.22], [0.05, 0.05], [0.22, 0], [0.05, -0.05], [0, -0.22], [-0.05, -0.05], [-0.22, 0], [-0.05, 0.05]], 0.09, 0, 0, 0, { glow: true }, 0.02);
  const m = b.build(false), halo = new THREE.Sprite(haloMat); (m.children[0] as THREE.Mesh).material = goldMat; halo.scale.setScalar(1.9); m.add(halo); m.scale.setScalar(1.25);
  STAR_AT.forEach(([x, z], i) => { if (save.stars.includes(i)) return; const o = m.clone(); scene.add(o); flakes.push({ o, i }); o.position.set(x, 0, z); }); ui.stars(save.stars.length, STAR_MAX);
}
onTick((dt) => { const on = area?.name === 'valley'; for (let k = flakes.length - 1; k >= 0; k--) { const f = flakes[k], p = f.o.position; f.o.visible = on; if (!on) continue; f.o.rotation.y += dt * 1.6; f.o.rotation.x = Math.sin(G.time * 1.3 + f.i) * 0.25; p.y = H(p.x, p.z) + 1 + Math.sin(G.time * 2.4 + f.i) * 0.15; if (kid.p && dist2(p, kid.p.pos) < 1.2 && G.control) { save.stars.push(f.i); store(); ui.stars(save.stars.length, STAR_MAX); sfx.star(); burst(p, 18, { color: [0xffd23f, 0xfff0a8], v: 4, up: 4 }); ui.bark(() => kid.p.headPos(), `Goldflocke ${save.stars.length}/${STAR_MAX}!`, `Golden flake ${save.stars.length}/${STAR_MAX}!`, 1.6, 'hit'); scene.remove(f.o); flakes.splice(k, 1); if (save.stars.length >= STAR_MAX) starHunt.all?.(); } } });

// ---- picture: the camera follows the child, or whatever a chapter wants to show
const ahead = { x: 0, z: 0 };
export const shot = { f: null as null | (() => { x: number; y: number; z: number; dist: number; pitch?: number; yaw?: number }), zoom: 1 };
export function updateView(dt: number) {
  if (!kid.p) return; const p = kid.p.pos, big = pal.g ? pal.g.height : 1; let o: { x: number; y: number; z: number; dist: number; pitch?: number; yaw?: number };
  if (shot.f) o = shot.f(); else if (ui.talking.who && busy) { const w = ui.talking.who.headPos(tv), h = w.y - H(w.x, w.z); o = { x: (w.x * 1.6 + p.x) / 2.6, y: H(w.x, w.z) + h * 0.55 + 0.1, z: (w.z * 1.6 + p.z) / 2.6, dist: 5.4 + h * 1.9 + dist2(w, p) * 0.55, pitch: 0.36 }; }
  else { const z = area.name === 'climb' ? 3 : 0, free = G.control && !kid.frozen; ahead.x = damp(ahead.x, free ? clamp(kid.p.vel.x * 0.32, -2.2, 2.2) : 0, 2.2, dt); ahead.z = damp(ahead.z, free ? clamp(kid.p.vel.z * 0.26, -1.8, 1.8) : 0, 2.2, dt); o = { x: p.x + ahead.x, y: p.y + 0.9 + big * 0.1, z: p.z - 1.8 - z + ahead.z, dist: (13 + big * 1.15) * shot.zoom, pitch: 0.62 }; }
  Object.assign(cam.to, { yaw: 0, pitch: 0.72, ...o }); cam.k = busy ? 3.2 : 6; updateCamera(dt); post.focus = cam.dist * 1.35 + 2; post.range = 14 + cam.dist * 2.5;
  const gy = H(camera.position.x, camera.position.z) + 0.6; if (camera.position.y < gy) camera.position.y = gy;
  updateSky(dt, cam.focus, clamp(cam.dist * 1.35, 18, 46)); if (area.name === 'valley') fadeFor(cam.focus.distanceTo(p) < 6 ? p : { x: cam.focus.x, z: cam.focus.z });
}
export { dyn, PLACES, SPOTS };
