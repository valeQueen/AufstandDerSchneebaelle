// The child you play, and the people (and animals) of the village.
import * as THREE from 'three';
import { angDamp, onTick, rand, scene } from './core';
import { Builder, C, H, asChar, blob, burst, trace } from './gfx';
import { sfx } from './audio';
import type { Look } from './save';

export const JACKETS = [0xd8433f, 0x2f7de0, 0x2fa36b, 0xffb02e, 0x8a4fe0, 0xff6fb0], HATS = [0xffffff, 0xffd24a, 0x58c7f0, 0xff7a59, 0x7be0a0, 0x3b3f63];
export const SKINS = [0xffdcc2, 0xf0bd92, 0xc98a5e, 0x8a5a3c], HAIRS = [0x6b4226, 0xf2c14e, 0x2a2230, 0xc8552d];
/** hair styles: 0 short, 1 long, 2 plaits; the number also picks the colour (style * 4 + colour) */
export class Person {
  root = new THREE.Group(); pos = this.root.position; vel = new THREE.Vector3(); yaw = 0; yawTo = 0; talk = 0; cheer = 0; throwT = 0; slide = 0; stun = 0; air = 0; pitch: number; step = 0; visible = true; leaves = true;
  protected body = new THREE.Group(); protected headG = new THREE.Group(); protected legs: THREE.Group[] = []; protected arms: THREE.Group[] = []; private walked = 0; private off: () => void; private mouth!: THREE.Mesh; readonly height: number; private shadow = blob(); private lastYaw = 0; private roll = 0; private puff = rand(2);
  /** the child breathes little clouds into the cold air */ breath = false; /** a short squash, e.g. when sliding off */ bumpT = 0;
  constructor(build: (p: Person) => void, pitch = 700, height = 1.75) {
    this.pitch = pitch; this.height = height; this.root.add(this.body, this.shadow); scene.add(this.root); build(this); this.body.add(this.headG); asChar(this.root); this.shadow.scale.setScalar(height * 0.26);
    this.off = onTick((dt) => this.tick(dt));
  }
  static kid(l: Look, scale = 1) {
    return new Person((p) => {
      p.body.scale.setScalar(scale);
      const coat = JACKETS[l.jacket], hat = HATS[l.hat], skin = SKINS[l.skin], hair = HAIRS[l.hair % 4], style = Math.floor(l.hair / 4), trousers = 0x3a4a78;
      const torso = new Builder().cyl(coat, 0.24, 0.36, 0.56, 0, 0.72, 0).ball(coat, 0.245, 0, 0.98, 0, { sy: 0.6 }).ring(0xffffff, 0.35, 0.06, 0, 0.46, 0, { rx: Math.PI / 2 }).box(0xffffff, 0.03, 0.42, 0.03, 0, 0.74, 0.3, { rx: -0.2 }).ring(hat, 0.2, 0.085, 0, 1.06, 0, { rx: Math.PI / 2 }).box(hat, 0.13, 0.36, 0.06, 0.14, 0.88, -0.28, { rz: 0.15 }).build(); p.body.add(torso);
      const h = new Builder().ball(skin, 0.36, 0, 0, 0, { sy: 0.95 }).ball(hair, 0.372, 0, 0.05, -0.05).ball(hat, 0.385, 0, 0.12, -0.03, { sy: 0.92 }).ring(0xffffff, 0.36, 0.07, 0, 0.14, 0, { rx: Math.PI / 2 - 0.12 }).ball(0xffffff, 0.13, 0, 0.53, -0.04);
      h.ball(skin, 0.335, 0, -0.06, 0.05, { sy: 0.8 });
      if (style === 1) h.ball(hair, 0.3, 0, -0.18, -0.16, { sy: 1.25, sz: 0.7, sx: 1.12 });
      if (style === 2) for (const s of [-1, 1]) h.ball(hair, 0.11, s * 0.36, -0.14, 0.02).ball(hair, 0.1, s * 0.4, -0.29, 0.04).ball(hair, 0.08, s * 0.42, -0.42, 0.05).ball(JACKETS[l.jacket], 0.05, s * 0.42, -0.5, 0.05);
      for (const s of [-1, 1]) h.ball(0x2a2230, 0.048, s * 0.125, -0.02, 0.345, { sy: 1.3, sz: 0.5 }).ball(0xffffff, 0.015, s * 0.125 + 0.015, 0.015, 0.372).ball(0xff9aa6, 0.055, s * 0.21, -0.11, 0.305, { sz: 0.35 });
      h.ball(skin, 0.04, 0, -0.07, 0.385); p.headG.add(h.build()); p.headG.position.y = 1.4; p.addMouth(0.36, -0.15);
      for (const s of [-1, 1]) {
        const leg = new THREE.Group(); leg.add(new Builder().cyl(trousers, 0.11, 0.1, 0.34, 0, -0.16, 0).ball(0x6b4226, 0.14, 0, -0.36, 0.05, { sz: 1.4, sy: 0.75 }).build()); leg.position.set(s * 0.15, 0.46, 0); p.legs.push(leg); p.body.add(leg);
        const arm = new THREE.Group(); arm.add(new Builder().cyl(coat, 0.1, 0.11, 0.38, 0, -0.17, 0).ball(hat, 0.115, 0, -0.4, 0).build()); arm.position.set(s * 0.31, 0.96, 0); arm.rotation.z = s * 0.35; p.arms.push(arm); p.body.add(arm);
      }
    }, 760);
  }
  static grandma() {
    return new Person((p) => {
      p.body.add(new Builder().cyl(0x7a4b9e, 0.3, 0.52, 0.95, 0, 0.5, 0).ball(0x7a4b9e, 0.31, 0, 0.98, 0, { sy: 0.6 }).ring(0xf4d9b0, 0.3, 0.12, 0, 0.98, 0, { rx: Math.PI / 2 }).cyl(0xffffff, 0.34, 0.44, 0.5, 0, 0.46, 0.06).build());
      p.headG.add(new Builder().ball(0xffdcc2, 0.34).ball(0xe6e8f2, 0.36, 0, 0.07, -0.06).ball(0xe6e8f2, 0.2, 0, 0.42, -0.05).ring(0x5a6bc0, 0.085, 0.014, -0.12, 0, 0.33).ring(0x5a6bc0, 0.085, 0.014, 0.12, 0, 0.33).ball(0x2a2230, 0.04, -0.12, 0, 0.325).ball(0x2a2230, 0.04, 0.12, 0, 0.325).ball(0xffc0a8, 0.055, 0, -0.07, 0.35).ball(0xff9aa6, 0.06, -0.21, -0.1, 0.27, { sz: 0.4 }).ball(0xff9aa6, 0.06, 0.21, -0.1, 0.27, { sz: 0.4 }).build()); p.headG.position.y = 1.36; p.addMouth(0.335, -0.17);
      for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.add(new Builder().cyl(0x7a4b9e, 0.1, 0.12, 0.42, 0, -0.18, 0).ball(0xffdcc2, 0.1, 0, -0.42, 0).build()); arm.position.set(s * 0.33, 0.94, 0); arm.rotation.z = s * 0.3; p.arms.push(arm); p.body.add(arm); }
    }, 480);
  }
  static penguin() {
    return new Person((p) => {
      p.body.add(new Builder().ball(0x2b3350, 0.48, 0, 0.62, 0, { sy: 1.25 }).ball(0xffffff, 0.41, 0, 0.57, 0.12, { sy: 1.2 }).ball(C.carrot, 0.17, -0.2, 0.06, 0.12, { sy: 0.4, sz: 1.4 }).ball(C.carrot, 0.17, 0.2, 0.06, 0.12, { sy: 0.4, sz: 1.4 }).ring(C.gold, 0.36, 0.035, 0, 0.98, 0.05, { rx: Math.PI / 2 - 0.3 }).cyl(C.gold, 0.12, 0.12, 0.04, 0, 0.74, 0.5, { rx: Math.PI / 2 - 0.1 }).build());
      p.headG.add(new Builder().ball(0x2b3350, 0.34).ball(0xffffff, 0.2, -0.12, -0.01, 0.17).ball(0xffffff, 0.2, 0.12, -0.01, 0.17).ball(0x151826, 0.05, -0.12, 0.05, 0.35).ball(0x151826, 0.05, 0.12, 0.05, 0.35).cone(C.carrot, 0.09, 0.24, 0, -0.06, 0.42, { rx: Math.PI / 2 }).cyl(C.black, 0.3, 0.3, 0.04, 0, 0.3, 0).cyl(C.black, 0.2, 0.2, 0.36, 0, 0.5, 0).cyl(0x3f86e0, 0.205, 0.205, 0.08, 0, 0.36, 0).build()); p.headG.position.y = 1.32;
      for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.add(new Builder().ball(0x2b3350, 0.26, 0, -0.22, 0, { sx: 0.35, sz: 0.7 }).build()); arm.position.set(s * 0.45, 0.94, 0); arm.rotation.z = s * 0.4; p.arms.push(arm); p.body.add(arm); }
    }, 390);
  }
  static fox() {
    return new Person((p) => {
      const o = 0xf07a2e; p.body.add(new Builder().ball(o, 0.34, 0, 0.5, 0, { sy: 1.3 }).ball(0xffffff, 0.24, 0, 0.48, 0.17, { sy: 1.3, sz: 0.8 }).ball(o, 0.2, 0.1, 0.42, -0.42, { sz: 1.8, rx: 0.5 }).ball(0xffffff, 0.13, 0.15, 0.62, -0.72).ball(0x4a2a20, 0.13, -0.16, 0.08, 0.1, { sz: 1.4, sy: 0.7 }).ball(0x4a2a20, 0.13, 0.16, 0.08, 0.1, { sz: 1.4, sy: 0.7 }).ring(0x2fa36b, 0.24, 0.08, 0, 0.9, 0, { rx: Math.PI / 2 }).build());
      p.headG.add(new Builder().ball(o, 0.34, 0, 0, 0, { sy: 0.9 }).cone(0xffffff, 0.2, 0.4, 0, -0.08, 0.36, { rx: Math.PI / 2 }).ball(0x1d2230, 0.06, 0, -0.06, 0.57).cone(o, 0.13, 0.3, -0.2, 0.36, 0).cone(o, 0.13, 0.3, 0.2, 0.36, 0).cone(0x4a2a20, 0.07, 0.16, -0.2, 0.4, 0.05).cone(0x4a2a20, 0.07, 0.16, 0.2, 0.4, 0.05).ball(0x1d2230, 0.05, -0.14, 0.08, 0.29).ball(0x1d2230, 0.05, 0.14, 0.08, 0.29).build()); p.headG.position.y = 1.14;
      for (const s of [-1, 1]) { const arm = new THREE.Group(); arm.add(new Builder().cyl(0x4a2a20, 0.07, 0.08, 0.34, 0, -0.15, 0).build()); arm.position.set(s * 0.28, 0.78, 0.04); arm.rotation.z = s * 0.35; p.arms.push(arm); p.body.add(arm); }
    }, 900, 1.5);
  }
  private addMouth(z: number, y: number) { this.mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a2f3f })); this.mouth.position.set(0, y, z * 0.97); this.headG.add(this.mouth); }
  headPos(v = new THREE.Vector3()) { return v.copy(this.pos).setY(this.pos.y + this.height * 0.8); }
  look(p: { x: number; z: number }) { this.yawTo = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  remove() { this.off(); scene.remove(this.root); }
  tick(dt: number) {
    const sp = Math.hypot(this.vel.x, this.vel.z), t = performance.now() * 0.001;
    this.yaw = angDamp(this.yaw, this.yawTo, 12, dt); this.root.rotation.y = this.yaw;
    // leaning into curves like a little skier
    const turn = dt > 0 ? (((this.yaw - this.lastYaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) / dt : 0; this.lastYaw = this.yaw; this.roll += (Math.max(-0.28, Math.min(0.28, -turn * 0.045 * Math.min(1, sp / 3))) - this.roll) * Math.min(1, dt * 10);
    this.step += sp * dt * 2.1; const run = Math.min(1, sp / 4), s = Math.sin(this.step);
    this.pos.y = H(this.pos.x, this.pos.z) + this.air;
    this.talk = Math.max(0, this.talk - dt); this.cheer = Math.max(0, this.cheer - dt); this.throwT = Math.max(0, this.throwT - dt); this.stun = Math.max(0, this.stun - dt);
    const bounce = this.cheer > 0 ? Math.abs(Math.sin(t * 9)) * 0.35 : Math.abs(s) * 0.07 * run;
    this.body.position.y = bounce; this.body.rotation.x = this.slide > 0 ? -0.75 : run * 0.12; this.body.rotation.z = this.stun > 0 ? Math.sin(t * 30) * 0.12 : this.roll; this.shadow.position.y = 0.04 - this.air; this.shadow.scale.setScalar(this.height * 0.26 / (1 + this.air * 0.4));
    if (this.breath && (this.puff -= dt) < 0) { this.puff = rand(1.8, 3.2); const f = Math.sin(this.yaw), c = Math.cos(this.yaw); burst({ x: this.pos.x + f * 0.42, y: this.pos.y + this.height * 0.76, z: this.pos.z + c * 0.42 }, 3, { v: 0.35, up: 0.4, g: -0.6, life: 1.1, size: 0.07, color: 0xf4f9ff }); }
    this.body.scale.y = this.body.scale.x * (1 + (this.talk > 0 ? Math.sin(t * 22) * 0.025 : Math.sin(t * 2.4 + this.pitch) * 0.01) - Math.abs(Math.cos(this.step)) * 0.035 * run - (this.bumpT > 0 ? Math.sin(this.bumpT / 0.2 * Math.PI) * 0.16 : 0)); this.bumpT = Math.max(0, this.bumpT - dt);
    this.legs.forEach((l, i) => { l.rotation.x = this.slide > 0 ? -1.2 : (i ? s : -s) * 0.8 * run; });
    this.arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.x = (i ? -s : s) * 0.8 * run; a.rotation.z = k * 0.35; if (this.cheer > 0) { a.rotation.z = k * (2.5 + Math.sin(t * 12 + i) * 0.3); a.rotation.x = 0; } else if (i === 1 && this.throwT > 0) a.rotation.x = -2.7 + (1 - this.throwT / 0.25) * 2.6; else if (this.slide > 0) a.rotation.x = 0.9; });
    this.headG.rotation.x = this.talk > 0 ? Math.sin(t * 9) * 0.06 : 0;
    if (this.mouth) this.mouth.scale.set(0.07, 0.035 + (this.talk > 0 ? Math.abs(Math.sin(t * 17)) * 0.06 : this.cheer > 0 ? 0.06 : 0), 0.03);
    this.walked += sp * dt; if (this.walked > 0.62 && this.leaves && this.air <= 0.01) { this.walked = 0; const side = Math.sin(this.step) > 0 ? 1 : -1; trace(this.pos.x + Math.cos(this.yaw) * 0.14 * side, this.pos.z - Math.sin(this.yaw) * 0.14 * side, 0.1, 1.7, this.yaw); if (sp > 1) sfx.step(); if (sp > 4.5 && Math.random() < 0.5) burst({ x: this.pos.x - Math.sin(this.yaw) * 0.2, y: this.pos.y + 0.1, z: this.pos.z - Math.cos(this.yaw) * 0.2 }, 2, { v: 1, up: 1.2, size: 0.09, life: 0.45 }); }
    this.root.visible = this.visible;
  }
}
export const randomLook = (): Look => ({ jacket: Math.floor(rand(6)), hat: Math.floor(rand(6)), hair: Math.floor(rand(12)), skin: Math.floor(rand(4)) });
