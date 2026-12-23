// Everyone made of snow: the little ball, the rebels, the snowmen and the emperor.
import * as THREE from 'three';
import { angDamp, clamp, damp, onTick, rand, scene, until } from './core';
import { Builder, C, H, asChar, blob, burst, soft, trace } from './gfx';
import { sfx } from './audio';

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
export const snowMat = (tint = 0xffffff) => soft(new THREE.MeshStandardMaterial({ color: tint, roughness: 0.95, emissive: 0x6f95cc, emissiveIntensity: 0.16 }), 0.45, 0.42);
const BASE = new THREE.Color(0x6f95cc), WHITE = new THREE.Color(0xffffff);
/** which snowman stands at this position (targets only know positions) */
const byPos = new WeakMap<THREE.Vector3, SnowGuy>();
export const snowGuyAt = (p: THREE.Vector3) => byPos.get(p);
const black = new THREE.MeshStandardMaterial({ color: 0x1a1d2a, roughness: 0.25 }), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x4a1730, roughness: 0.8 }), tongue = new THREE.MeshStandardMaterial({ color: 0xff6f86, roughness: 0.8 });
const blush = new THREE.MeshBasicMaterial({ color: 0xff9fb4, transparent: true, opacity: 0.6, depthWrite: false });
const eyeGeo = new THREE.SphereGeometry(1, 16, 12), halfGeo = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

export function hatModel(i: number) {
  const b = new Builder();
  if (i === 0) b.cyl(C.black, 0.62, 0.62, 0.06, 0, 0, 0).cyl(C.black, 0.4, 0.38, 0.62, 0, 0.32, 0).cyl(C.red, 0.405, 0.395, 0.14, 0, 0.12, 0);
  if (i === 1) b.cyl(0xb9c4d3, 0.56, 0.46, 0.5, 0, 0.18, 0).ring(0x8c98ac, 0.56, 0.035, 0, 0.43, 0, { rx: Math.PI / 2 }).cyl(0x3a3f52, 0.05, 0.05, 0.7, 0.8, 0.34, 0, { rz: Math.PI / 2 });
  if (i === 2) b.ball(0x3f86e0, 0.56, 0, -0.06, 0, { sy: 1.05 }).ring(0xffffff, 0.53, 0.11, 0, -0.02, 0, { rx: Math.PI / 2 }).ball(0xffffff, 0.19, 0, 0.62, 0);
  if (i === 3) { b.cyl(C.gold, 0.5, 0.44, 0.3, 0, 0.1, 0); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; b.cone(C.gold, 0.15, 0.34, Math.cos(a) * 0.43, 0.38, Math.sin(a) * 0.43, {}, 6).ball(k % 2 ? 0xe84a8a : 0x46b4ff, 0.06, Math.cos(a) * 0.49, 0.12, Math.sin(a) * 0.49); } }
  if (i === 4) b.cyl(0x2b2f45, 0.5, 0.46, 0.22, 0, 0.06, 0).ball(0x2b2f45, 0.5, 0, 0.12, 0, { sy: 0.7 }).box(0x2b2f45, 1.3, 0.3, 0.12, 0, 0.26, 0.4, { rx: -0.2 }).ball(0xffffff, 0.12, 0, 0.28, 0.47, { sz: 0.4 }).box(0xffffff, 0.3, 0.05, 0.04, 0, 0.14, 0.48, { rz: 0.5 }).box(0xffffff, 0.3, 0.05, 0.04, 0, 0.14, 0.48, { rz: -0.5 });
  if (i === 5) { b.ball(0xff7ab8, 0.28, -0.32, 0.12, 0, { sx: 1.2, rz: 0.4 }).ball(0xff7ab8, 0.28, 0.32, 0.12, 0, { sx: 1.2, rz: -0.4 }).ball(0xe84a8a, 0.15, 0, 0.1, 0.02); }
  if (i === 6) b.cone(0x9b5de5, 0.46, 1.1, 0, 0.5, 0, { rz: -0.12 }, 18).ring(0xffd84a, 0.45, 0.06, 0, 0, 0, { rx: Math.PI / 2 }).ball(0xffd84a, 0.12, 0.07, 1.06, 0).ball(0xffd84a, 0.07, 0.18, 0.4, 0.28).ball(0xffd84a, 0.07, -0.16, 0.25, 0.36);
  if (i === 7) b.cyl(0xc96a3f, 0.5, 0.38, 0.5, 0, 0.14, 0).cyl(0xc96a3f, 0.56, 0.56, 0.12, 0, 0.36, 0).ball(0x3d8064, 0.3, 0, 0.5, 0).ball(0xff7ab8, 0.14, 0, 0.82, 0); // flower pot (a spy's disguise)
  if (i === 8) b.ball(0xd8433f, 0.72, 0, 0.0, 0, { sy: 0.62 }).ball(0xffffff, 0.14, 0.3, 0.33, 0.35).ball(0xffffff, 0.12, -0.35, 0.3, 0.3).ball(0xffffff, 0.12, 0, 0.36, 0.5); // toadstool
  if (i === 9) b.box(0xd8433f, 0.8, 0.5, 0.8, 0, 0.16, 0).box(0xffd84a, 0.16, 0.53, 0.83, 0, 0.16, 0).box(0xffd84a, 0.83, 0.53, 0.16, 0, 0.16, 0).ball(0xffd84a, 0.16, -0.14, 0.48, 0).ball(0xffd84a, 0.16, 0.14, 0.48, 0); // present
  if (i === 10) b.ball(0x6f7fae, 0.54, 0, -0.04, 0, { sy: 0.9 }).cone(0xaeb9d6, 0.14, 0.4, 0, 0.6, 0).ring(0x4b567f, 0.53, 0.07, 0, 0.0, 0, { rx: Math.PI / 2 }); // soldier
  if (i === 11) { b.cyl(0xf5b52a, 0.5, 0.45, 0.28, 0, 0.12, 0, { glow: true }).ring(0xfff0b0, 0.47, 0.05, 0, 0, 0, { rx: Math.PI / 2 }); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; b.cone(k % 2 ? C.gold : 0xa9f0ff, 0.12, k % 2 ? 0.36 : 0.55, Math.cos(a) * 0.45, k % 2 ? 0.4 : 0.48, Math.sin(a) * 0.45, { glow: k % 2 === 1 }, 5).ball(0xb44bff, 0.07, Math.cos(a) * 0.49, 0.13, Math.sin(a) * 0.49); } } // the emperor's crown
  return b.build();
}
export function noseModel(i: number) {
  const b = new Builder(), f = { rx: Math.PI / 2 };
  if (i === 0) b.cone(C.carrot, 0.12, 0.62, 0, 0, 0.3, f);
  if (i === 1) b.ball(C.red, 0.17, 0, 0, 0.08);
  if (i === 2) b.cyl(0xffffff, 0.07, 0.07, 0.5, 0, 0, 0.25, f).cyl(C.red, 0.075, 0.075, 0.09, 0, 0, 0.12, f).cyl(C.red, 0.075, 0.075, 0.09, 0, 0, 0.3, f).cyl(C.red, 0.075, 0.075, 0.09, 0, 0, 0.48, f);
  if (i === 3) b.cyl(0x5fae4a, 0.08, 0.1, 0.42, 0, 0, 0.2, f).ball(0x5fae4a, 0.08, 0, 0, 0.41);
  if (i === 4) b.ball(0xffc9a8, 0.15, 0, -0.02, 0.1).ball(0xffc9a8, 0.09, -0.11, -0.05, 0.05).ball(0xffc9a8, 0.09, 0.11, -0.05, 0.05);
  return b.build();
}
function armModel(i: number, side: number) {
  const b = new Builder(), s = side;
  if (i === 0) b.cyl(C.darkWood, 0.035, 0.055, 0.95, s * 0.46, 0, 0, { rz: -s * Math.PI / 2 }).cyl(C.darkWood, 0.02, 0.03, 0.3, s * 0.85, 0.1, 0, { rz: -s * 0.8 }).cyl(C.darkWood, 0.02, 0.03, 0.28, s * 0.8, -0.08, 0.04, { rz: -s * 2.3 });
  if (i === 1) b.ball(C.snow, 0.2, s * 0.2, 0, 0).ball(C.snow, 0.2, s * 0.42, 0, 0).ball(C.red, 0.27, s * 0.72, 0, 0).ball(C.red, 0.12, s * 0.66, 0.2, 0.1);
  if (i === 2) b.cyl(C.wood, 0.035, 0.035, 1, s * 0.5, 0, 0, { rz: -s * Math.PI / 2 }).ball(C.wood, 0.17, s * 1.08, 0, 0, { sy: 0.8, sz: 0.4, sx: 1.4 });
  if (i === 3) b.cyl(0xffffff, 0.07, 0.07, 0.9, s * 0.45, 0, 0, { rz: -s * Math.PI / 2 }).cyl(C.red, 0.075, 0.075, 0.12, s * 0.25, 0, 0, { rz: -s * Math.PI / 2 }).cyl(C.red, 0.075, 0.075, 0.12, s * 0.5, 0, 0, { rz: -s * Math.PI / 2 }).cyl(C.red, 0.075, 0.075, 0.12, s * 0.75, 0, 0, { rz: -s * Math.PI / 2 }).add(new THREE.TorusGeometry(0.14, 0.07, 8, 14, Math.PI), 0xffffff, s * 0.92, 0.12, 0, { rz: -s * Math.PI / 2 });
  return b.build();
}

export class SnowGuy {
  root = new THREE.Group(); private squash = new THREE.Group(); private roller = new THREE.Group(); private face = new THREE.Group();
  headG = new THREE.Group(); private bodyG = new THREE.Group(); private arms: THREE.Group[] = [];
  pos = this.root.position; vel = new THREE.Vector3(); yaw = 0; yawTo = 0; mat: THREE.MeshStandardMaterial;
  size = 1; sizeTo = 1; man = false; feel: Feel = 'happy'; talk = 0; hop = 0; air = 0; vy = 0; squashV = 0; squashS = 0; rollA = 0; wave = 0; lean = 0;
  rolls = true; leaves = true; visible = true; pitch = 520; private walked = 0; private blink = rand(3);
  private eyes: THREE.Group[] = []; private brows: THREE.Mesh[] = []; private mouth: THREE.Mesh; private tongue: THREE.Mesh; private hatG = new THREE.Group(); private noseG = new THREE.Group(); private off: () => void;
  private glasses?: THREE.Group; private whites: THREE.Mesh[] = [];
  constructor(o: { size?: number; tint?: number; feel?: Feel; man?: boolean; hat?: number; deco?: Deco; pitch?: number } = {}) {
    this.mat = snowMat(o.tint); this.size = this.sizeTo = o.size ?? 1; this.feel = o.feel ?? 'happy'; this.pitch = o.pitch ?? 520;
    const ball = (r: number) => { const m = new THREE.Mesh(snowGeo, this.mat); m.scale.setScalar(r); m.castShadow = m.receiveShadow = true; return m; };
    this.roller.add(ball(R.head), this.face, this.hatG); this.headG.add(this.roller);
    const b1 = ball(R.base), b2 = ball(R.belly); b1.position.y = Y.base; b2.position.y = Y.belly; this.bodyG.add(b1, b2);
    this.squash.add(this.headG, this.bodyG); this.root.add(this.squash); scene.add(this.root);
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(), w = new THREE.Mesh(eyeGeo, white), d = new THREE.Mesh(eyeGeo, black), l = new THREE.Mesh(eyeGeo, white);
      w.scale.set(0.135, 0.155, 0.06); w.visible = false; d.scale.set(0.085, 0.11, 0.06); d.position.z = 0.015; l.scale.setScalar(0.028); l.position.set(0.025, 0.045, 0.065);
      eye.add(w, d, l); this.whites.push(w); eye.position.set(s * 0.17, 0.08, 0.455); eye.rotation.set(-0.1, s * 0.35, 0); this.eyes.push(eye); this.face.add(eye);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.14, 4, 8).rotateZ(Math.PI / 2), black); this.brows.push(brow); this.face.add(brow);
      const ch = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), blush); ch.position.set(s * 0.3, -0.06, 0.412); ch.rotation.set(0.1, s * 0.62, 0); this.face.add(ch);
    }
    this.mouth = new THREE.Mesh(halfGeo, mouthMat); this.tongue = new THREE.Mesh(eyeGeo, tongue); this.face.add(this.mouth, this.tongue, this.noseG);
    this.noseG.position.set(0, -0.01, 0.48); this.hatG.position.y = 0.41; this.hatG.scale.setScalar(0.68);
    if (o.hat !== undefined) this.setHat(o.hat);
    if (o.deco) this.dress(o.deco);
    this.setMan(o.man ?? false);
    this.root.add(this.shadow); byPos.set(this.pos, this); asChar(this.root);
    this.off = onTick((dt) => this.tick(dt)); this.tick(0);
  }
  setHat(i: number) { this.hatG.clear(); if (i >= 0) this.hatG.add(asChar(hatModel(i))); }
  private fl = 0; private shadow = blob();
  /** a short white flash when hit */
  flash(s = 0.16) { this.fl = s; }
  setMan(on: boolean) { this.man = on; this.bodyG.visible = on; this.headG.position.y = on ? Y.head : R.head * 0.97; this.roller.rotation.set(0, 0, 0); }
  showParts(base: boolean, belly: boolean, head: boolean) { this.bodyG.visible = true; this.bodyG.children[0].visible = base; this.bodyG.children[1].visible = belly; for (const c of this.bodyG.children.slice(2)) c.visible = belly; this.headG.visible = head; }
  dress(d: Deco) {
    this.setHat(d.hat); this.noseG.clear(); this.noseG.add(noseModel(d.nose));
    this.whites.forEach((w) => { w.visible = d.eyes === 1; });
    this.eyes.forEach((e) => e.scale.setScalar(d.eyes === 3 ? 1.35 : 1));
    if (this.glasses) this.face.remove(this.glasses); this.glasses = undefined;
    if (d.eyes === 2) { this.glasses = new Builder().cyl(C.black, 0.15, 0.15, 0.05, -0.18, 0.1, 0.5, { rx: Math.PI / 2 }).cyl(C.black, 0.15, 0.15, 0.05, 0.18, 0.1, 0.5, { rx: Math.PI / 2 }).box(0xff5aa0, 0.75, 0.05, 0.05, 0, 0.17, 0.49).build(); this.face.add(this.glasses); }
    this.bodyG.children.slice(2).forEach((c) => this.bodyG.remove(c)); this.arms = [];
    const sc = SCARFS[d.scarf], s = new Builder().ring(sc, 0.46, 0.13, 0, 2.33, 0, { rx: Math.PI / 2 }).box(sc, 0.24, 0.62, 0.09, 0.24, 2.0, 0.6, { rx: -0.12, rz: 0.1 }).box(0xffffff, 0.25, 0.07, 0.1, 0.265, 1.8, 0.62, { rx: -0.12, rz: 0.1 });
    const bt = d.buttons; for (let i = 0; i < 3; i++) { const a = 0.35 - i * 0.4, y = Y.belly + Math.sin(a) * R.belly * 0.98, z = Math.cos(a) * R.belly * 1.0; const x = -0.06;
      if (bt === 0) s.ball(C.black, 0.075, x, y, z); else if (bt === 1) s.cyl(0xb9743f, 0.11, 0.11, 0.05, x, y, z, { rx: Math.PI / 2 - a }).ball(0x5c3a28, 0.028, x + 0.04, y + 0.03, z + 0.03).ball(0x5c3a28, 0.028, x - 0.04, y - 0.02, z + 0.03); else if (bt === 2) s.ball([0x46b4ff, 0xe84a8a, 0x35d088][i], 0.1, x, y, z, { sz: 0.7 }); else s.add(new THREE.OctahedronGeometry(0.12), C.gold, x, y, z); }
    this.bodyG.add(asChar(s.build()));
    asChar(this.noseG); for (const k of [-1, 1]) { const a = asChar(armModel(d.arms, k)); a.position.set(k * R.belly * 0.86, Y.belly + 0.16, 0.05); this.bodyG.add(a); this.arms.push(a); }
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
    const sp = Math.hypot(this.vel.x, this.vel.z);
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
    // face
    this.blink -= dt; if (this.blink < -0.12) this.blink = rand(1.5, 4.5);
    const f = this.feel, shut = f === 'sleep' ? 0.08 : this.blink < 0 ? 0.1 : f === 'wow' ? 1.25 : 1;
    this.eyes.forEach((g, i) => { g.scale.y = g.scale.x * shut; g.rotation.z = f === 'dizzy' ? performance.now() * 0.012 * (i ? 1 : -1) : 0; });
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.visible = !this.glasses || f === 'angry'; b.position.set(s * 0.17, f === 'angry' ? 0.21 : f === 'wow' ? 0.29 : 0.255, 0.43); b.rotation.set(-0.5, s * 0.3, s * (f === 'angry' ? 0.5 : f === 'sad' ? -0.42 : -0.12)); });
    this.talk = Math.max(0, this.talk - dt); const open = this.talk > 0 ? 0.35 + Math.abs(Math.sin(performance.now() * 0.018)) * 0.9 : 0;
    const m = this.mouth, frown = f === 'angry' || f === 'sad';
    m.rotation.set(frown ? Math.PI + 0.3 : 0.3, 0, 0); m.position.set(0, frown ? -0.23 : -0.15, 0.425);
    m.scale.set(f === 'wow' ? 0.09 : 0.135, f === 'wow' ? 0.14 : (frown ? 0.07 : 0.1) + open * 0.07, 0.07);
    this.tongue.visible = !frown && f !== 'wow'; this.tongue.position.set(0, -0.2 - open * 0.055, 0.445); this.tongue.scale.set(0.07, 0.03, 0.035); this.tongue.rotation.x = 0.3;
    if (this.man) { const t = performance.now() * 0.001; this.wave = Math.max(0, this.wave - dt); this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (this.wave > 0 ? 0.9 + Math.sin(t * 14 + i) * 0.4 : 0.35 + Math.sin(this.hop + i * 3) * (sp > 0.3 ? 0.35 : 0.06) + Math.sin(t * 2 + i) * 0.05); }); }
    if (this.fl > -0.05) { this.fl -= dt; const k = Math.max(0, this.fl) / 0.16; this.mat.emissive.copy(BASE).lerp(WHITE, k); this.mat.emissiveIntensity = 0.16 + k * 1.3; }
    const up = this.air + this.lift; this.shadow.position.y = 0.04 - up; this.shadow.scale.setScalar(this.radius * 1.25 / (1 + up * 0.12 / this.size));
    this.root.visible = this.visible;
  }
  lift = 0;
}
