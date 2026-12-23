// The child you play, and the people (and animals) of the village.
import * as THREE from 'three';
import { angDamp, onTick, rand, scene } from './core';
import { Builder, C, H, K, asChar, blob, burst, trace } from './gfx';
import { Eye, Sculpt, blush, felt, mouthGeo, mouthMat, star4, sweep } from './sculpt';
import { sfx } from './audio';
import { save, type Look } from './save';

export const JACKETS = [0xd8433f, 0x2f7de0, 0x2fa36b, 0xffb02e, 0x8a4fe0, 0xff6fb0], HATS = [0xffffff, 0xffd24a, 0x58c7f0, 0xff7a59, 0x7be0a0, 0x3b3f63];
export const SKINS = [0xffdcc2, 0xf0bd92, 0xc98a5e, 0x8a5a3c], HAIRS = [0x6b4226, 0xf2c14e, 0x2a2230, 0xc8552d];
const tone = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex(), mixHex = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const ZV = new THREE.Vector3(0, 0, 1);
/** hair styles: 0 short, 1 long, 2 plaits; the number also picks the colour (style * 4 + colour) */
/** the kid's head: round face, chubby cheeks, hair under a chunky knitted hat with a pompom */
function kidHead(l: Look) {
  const coat = JACKETS[l.jacket], hat = HATS[l.hat], skin = SKINS[l.skin], hair = HAIRS[l.hair % 4], style = Math.floor(l.hair / 4);
  const hatD = tone(hat, 0.9), accent = hat === 0xffffff ? coat : 0xffffff, nose = mixHex(skin, 0xff8f86, 0.22);
  const h = new Sculpt();
  h.ell(skin, 0.415, 0.385, 0.395, 0, 0, 0, { k: 0 });
  for (const s of [-1, 1]) h.sphere(skin, 0.19, s * 0.17, -0.13, 0.19, { k: 0.12 }).ell(skin, 0.05, 0.085, 0.07, s * 0.405, -0.07, 0.02, { k: 0.035 });
  h.sphere(nose, 0.046, 0, -0.07, 0.392, { k: 0.04, cb: 0.03 });
  h.ell(hair, 0.43, 0.4, 0.425, 0, 0.05, -0.06, { k: 0.02 });
  for (const [x, y, z, r] of [[-0.15, 0.19, 0.33, 0.35], [0.0, 0.205, 0.36, 0], [0.15, 0.19, 0.33, -0.35]]) h.ell(hair, 0.13, 0.075, 0.07, x, y, z, { rz: r, ry: x * 2, k: 0.03 });
  if (style === 0) h.ell(hair, 0.22, 0.11, 0.12, 0, -0.25, -0.3, { k: 0.07 });
  if (style === 1) { h.ell(hair, 0.4, 0.47, 0.2, 0, -0.27, -0.22, { k: 0.12 }); for (const s of [-1, 1]) h.cone(hair, [s * 0.37, -0.02, 0.07], [s * 0.35, -0.4, 0.12], 0.085, 0.06, { k: 0.06 }).sphere(hair, 0.07, s * 0.32, -0.44, 0.15, { k: 0.04 }); }
  if (style === 2) for (const s of [-1, 1]) { h.chain(hair, [[s * 0.33, -0.08, -0.1], [s * 0.37, -0.24, -0.06], [s * 0.38, -0.38, -0.03], [s * 0.38, -0.5, -0.01]], [0.105, 0.095, 0.085, 0.07], { k: 0.03 }); h.torus(accent === 0xffffff ? coat : accent, 0.06, 0.03, s * 0.38, -0.56, 0, { k: 0.01, kind: K.knit }).cone(hair, [s * 0.38, -0.58, 0], [s * 0.39, -0.7, 0.01], 0.06, 0.025, { k: 0.02 }); }
  h.ell(hat, 0.44, 0.42, 0.44, 0, 0.12, -0.03, { rx: -0.16, cut: 0.02, kind: K.knit, k: 0.015 });
  h.cyl(hatD, 0.455, 0.14, 0.05, 0, 0.175, -0.03, { rx: -0.16, kind: K.knit, k: 0.015 });
  h.box(accent, 1, 0.06, 1, 0, 0, 0.34, -0.03, { rx: -0.16, paint: true, cb: 0.008 });
  h.sphere(accent, 0.125, 0, 0.64, -0.115, { k: 0.03, kind: K.fur, lump: 0.014, lf: 38 });
  return h;
}
/** the kid's puffy quilted jacket with the hood on the back and a knitted scarf */
function kidBody(l: Look) {
  const coat = JACKETS[l.jacket], hat = HATS[l.hat], coatD = tone(coat, 0.78), accent = hat === 0xffffff ? coat : 0xffffff, fur = 0xfff1de;
  const b = new Sculpt();
  b.ell(coat, 0.33, 0.42, 0.29, 0, 0.62, 0, { cut: -0.2, kind: K.quilt, k: 0 });
  b.torus(coatD, 0.285, 0.045, 0, 0.445, 0, { kind: K.knit, k: 0.02 });
  b.ell(coat, 0.21, 0.15, 0.12, 0, 0.97, -0.2, { rx: 0.5, kind: K.quilt, k: 0.06 });
  b.torus(fur, 0.16, 0.048, 0, 1.03, -0.21, { rx: -1.05, kind: K.fur, k: 0.02, lump: 0.01, lf: 45 });
  b.torus(hat, 0.185, 0.075, 0, 1.02, 0.0, { kind: K.knit, k: 0.02 });
  b.box(hat, 0.15, 0.3, 0.05, 0.022, 0.12, 0.84, 0.27, { rx: -0.25, rz: 0.12, kind: K.knit, k: 0.03 });
  b.box(accent, 0.2, 0.045, 0.12, 0.01, 0.135, 0.76, 0.29, { rx: -0.25, rz: 0.12, paint: true, cb: 0.006 });
  b.box(coatD, 0.028, 0.5, 0.2, 0.01, 0, 0.67, 0.3, { paint: true, cb: 0.005 });
  for (const s of [-1, 1]) b.box(coatD, 0.15, 0.11, 0.14, 0.03, s * 0.17, 0.56, 0.25, { ry: s * 0.6, paint: true, cb: 0.006 }).box(coatD, 0.16, 0.035, 0.05, 0.016, s * 0.18, 0.62, 0.255, { ry: s * 0.6, k: 0.01, kind: K.quilt });
  return b;
}
/** a sleeve with a fur cuff and a knitted mitten */
function kidArm(l: Look, s: number) {
  const coat = JACKETS[l.jacket], hat = HATS[l.hat], fur = 0xfff1de, a = new Sculpt();
  a.cone(coat, [0, 0.03, 0], [0, -0.27, 0.01], 0.105, 0.088, { kind: K.quilt, k: 0 });
  a.torus(fur, 0.076, 0.036, 0, -0.29, 0.01, { kind: K.fur, k: 0.015, lump: 0.006, lf: 60 });
  a.ell(hat, 0.085, 0.095, 0.078, 0, -0.385, 0.012, { kind: K.knit, k: 0.02 }).ell(hat, 0.032, 0.05, 0.032, -s * 0.07, -0.355, 0.035, { rz: s * 0.6, kind: K.knit, k: 0.02 });
  return a;
}
/** snow trousers and a chunky boot */
function kidLeg() {
  const fur = 0xfff1de, trousers = 0x37447a, boot = 0x8c5a36, sole = 0x553a2c, g = new Sculpt();
  g.cone(trousers, [0, 0.03, 0], [0, -0.24, 0], 0.115, 0.105, { kind: K.cloth, k: 0 });
  g.cone(boot, [0, -0.25, 0], [0, -0.35, 0.03], 0.108, 0.115, { k: 0.02 });
  g.ell(boot, 0.115, 0.075, 0.16, 0, -0.37, 0.075, { k: 0.05 });
  g.box(sole, 0.235, 0.05, 0.34, 0.024, 0, -0.415, 0.065, { k: 0.012 });
  g.torus(fur, 0.108, 0.034, 0, -0.255, 0, { kind: K.fur, k: 0.01, lump: 0.006, lf: 60 });
  return g;
}
const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** Oma Hilde: plum skirt, mustard cardigan, cream apron with a frill, knitted shawl, a bow on the back; silver hair with a bun */
const omaShapes = once(() => {
  const plum = 0x7a3f82, plumD = 0x5a2c63, mustard = 0xe7a93b, cream = 0xfff3df, skin = 0xffd9bf, hair = 0xe9e6f2, shoe = 0x5a2c63;
  const b = new Sculpt();
  b.cone(plum, [0, 0.14, 0], [0, 0.62, 0], 0.44, 0.29, { cut: -0.09, kind: K.cloth, k: 0 });
  b.torus(mustard, 0.43, 0.035, 0, 0.075, 0, { kind: K.knit, k: 0.015 });
  b.ell(mustard, 0.33, 0.34, 0.29, 0, 0.82, 0, { kind: K.knit, k: 0.08 });
  b.box(cream, 0.5, 0.48, 0.5, 0.06, 0, 0.42, 0.3, { paint: true, kind: K.cloth, cb: 0.008 });
  b.box(cream, 0.27, 0.26, 0.3, 0.05, 0, 0.8, 0.2, { paint: true, kind: K.cloth, cb: 0.008 });
  b.box(plumD, 0.6, 0.04, 0.6, 0.01, 0, 0.62, 0.28, { paint: true, kind: K.cloth, cb: 0.006 });
  for (let i = 0; i < 9; i++) { const a = -0.62 + i * 0.155, r = 0.425; b.sphere(cream, 0.035, Math.sin(a) * r, 0.19, Math.cos(a) * r, { k: 0.015, kind: K.cloth }); }
  b.ell(plum, 0.36, 0.11, 0.32, 0, 1.0, -0.01, { kind: K.knit, k: 0.05 }).torus(plum, 0.2, 0.06, 0, 1.06, 0.01, { kind: K.knit, k: 0.03 });
  for (const s of [-1, 1]) b.ell(plumD, 0.075, 0.05, 0.035, s * 0.08, 0.64, -0.33, { rz: s * 0.5, ry: s * 0.3, k: 0.02, kind: K.cloth });
  b.sphere(plumD, 0.035, 0, 0.64, -0.34, { k: 0.02 });
  for (const s of [-1, 1]) b.cone(plumD, [s * 0.03, 0.62, -0.34], [s * 0.07, 0.46, -0.38], 0.022, 0.018, { k: 0.02, kind: K.cloth });
  const h = new Sculpt();
  h.ell(skin, 0.36, 0.34, 0.35, 0, 0, 0, { k: 0 });
  for (const s of [-1, 1]) h.sphere(skin, 0.16, s * 0.14, -0.11, 0.17, { k: 0.1 }).ell(skin, 0.045, 0.075, 0.06, s * 0.35, -0.04, 0.0, { k: 0.03 });
  h.sphere(mixHex(skin, 0xff8f86, 0.25), 0.05, 0, -0.05, 0.345, { k: 0.04, cb: 0.03 });
  h.ell(hair, 0.375, 0.345, 0.37, 0, 0.07, -0.05, { k: 0.02, kind: K.fur });
  for (const s of [-1, 1]) h.ell(hair, 0.19, 0.11, 0.14, s * 0.14, 0.23, 0.17, { rz: -s * 0.45, k: 0.05, kind: K.fur });
  h.sphere(hair, 0.17, 0, 0.38, -0.13, { k: 0.05, kind: K.fur, lump: 0.01, lf: 30 });
  h.torus(plum, 0.14, 0.03, 0, 0.31, -0.11, { rx: -0.35, k: 0.015, kind: K.knit });
  const a = [-1, 1].map((s) => new Sculpt()
    .cone(mustard, [0, 0.03, 0], [0, -0.3, 0.02], 0.1, 0.085, { kind: K.knit, k: 0 }).torus(plum, 0.075, 0.03, 0, -0.31, 0.02, { kind: K.knit, k: 0.01 })
    .ell(skin, 0.07, 0.085, 0.065, 0, -0.39, 0.025, { k: 0.02 }).ell(skin, 0.026, 0.042, 0.026, -s * 0.06, -0.37, 0.05, { rz: s * 0.6, k: 0.02 }).as(0.014, 'omaA' + s, 800));
  const l = new Sculpt().ell(shoe, 0.085, 0.06, 0.13, 0, -0.2, 0.17, { k: 0, kind: K.cloth }).sphere(mustard, 0.04, 0, -0.165, 0.28, { k: 0.015, kind: K.fur, lump: 0.006, lf: 60 });
  return { b: b.as(0.022, 'omaB', 3400), h: h.as(0.018, 'omaH', 3200), a, l: l.as(0.012, 'omaL', 500) };
});
/** Bürgermeister Frack: a glossy navy egg with a soft white belly and tailcoat tails; top hat with a golden band */
const frackShapes = once(() => {
  const navy = 0x263461, white = 0xfafcff, orange = 0xff9a2e, gold = 0xf5c33b, hatC = 0x1d2238;
  const b = new Sculpt();
  b.ell(navy, 0.47, 0.56, 0.43, 0, 0.62, 0, { k: 0, kind: K.gloss });
  b.ell(white, 0.36, 0.46, 0.3, 0, 0.56, 0.2, { paint: true, kind: K.fur, cb: 0.01 });
  for (const s of [-1, 1]) b.cone(navy, [s * 0.11, 0.42, -0.3], [s * 0.15, 0.1, -0.4], 0.11, 0.05, { k: 0.06, kind: K.gloss });
  const h = new Sculpt();
  h.sphere(navy, 0.35, 0, 0, 0, { k: 0, kind: K.gloss });
  h.ell(white, 0.27, 0.23, 0.22, 0, -0.03, 0.2, { paint: true, kind: K.fur, cb: 0.01 }).ell(navy, 0.08, 0.1, 0.2, 0, 0.21, 0.26, { paint: true, kind: K.gloss, cb: 0.012 });
  h.cone(orange, [0, -0.07, 0.3], [0, -0.09, 0.47], 0.075, 0.03, { k: 0.03, kind: K.gloss }).cone(0xe07a1e, [0, -0.13, 0.28], [0, -0.135, 0.41], 0.05, 0.02, { k: 0.02, kind: K.gloss });
  h.cyl(hatC, 0.32, 0.03, 0.014, 0.0, 0.32, -0.02, { rz: 0.14, k: 0.02, kind: K.cloth }).cyl(hatC, 0.2, 0.36, 0.03, 0.035, 0.5, -0.02, { rz: 0.14, k: 0.015, kind: K.cloth });
  h.box(gold, 0.6, 0.07, 0.6, 0, 0.022, 0.385, -0.02, { rz: 0.14, paint: true, kind: K.metal, cb: 0.006 });
  const a = [-1, 1].map((s) => new Sculpt().ell(navy, 0.1, 0.29, 0.07, s * 0.03, -0.24, 0, { rz: s * 0.12, k: 0, kind: K.gloss }).as(0.014, 'frackA' + s, 600));
  const l = new Sculpt().ell(orange, 0.13, 0.05, 0.17, 0, -0.1, 0.12, { k: 0, kind: K.gloss }); for (const t of [-1, 0, 1]) l.sphere(orange, 0.045, t * 0.075, -0.11, 0.26 - Math.abs(t) * 0.025, { k: 0.04, kind: K.gloss });
  return { b: b.as(0.022, 'frackB', 3000), h: h.as(0.018, 'frackH', 3200), a, l: l.as(0.012, 'frackL', 600) };
});
/** Fips the fox: cream chest, teal knitted scarf, a big bushy tail with a white tip, ears with dark tips */
const fipsShapes = once(() => {
  const o = 0xf07a2e, white = 0xfff6ea, brown = 0x4a2a20, teal = 0x22a7a0;
  const b = new Sculpt();
  b.ell(o, 0.27, 0.34, 0.24, 0, 0.6, 0, { k: 0, kind: K.fur });
  b.ell(white, 0.17, 0.25, 0.15, 0, 0.56, 0.15, { paint: true, cb: 0.012 });
  b.torus(teal, 0.17, 0.07, 0, 0.9, 0.0, { kind: K.knit, k: 0.02 });
  b.box(teal, 0.13, 0.28, 0.05, 0.022, -0.16, 0.8, -0.2, { rx: 0.35, rz: -0.3, kind: K.knit, k: 0.03 }).box(white, 0.2, 0.04, 0.12, 0.01, -0.19, 0.72, -0.23, { rx: 0.35, rz: -0.3, paint: true, cb: 0.006 });
  const t = new Sculpt();
  t.chain(o, [[0, 0, 0], [0, 0.06, -0.18], [0.04, 0.27, -0.36], [0.07, 0.52, -0.38], [0.08, 0.68, -0.3]], [0.07, 0.15, 0.19, 0.16, 0.07], { k: 0.06, kind: K.fur, lump: 0.012, lf: 22 });
  t.sphere(white, 0.2, 0.08, 0.68, -0.31, { paint: true, cb: 0.03 });
  const h = new Sculpt();
  h.ell(o, 0.33, 0.29, 0.3, 0, 0, 0, { k: 0, kind: K.fur });
  for (const s of [-1, 1]) { h.ell(o, 0.13, 0.1, 0.12, s * 0.28, -0.1, 0.04, { rz: s * 0.6, k: 0.06, kind: K.fur }).cone(white, [s * 0.3, -0.12, 0.08], [s * 0.42, -0.17, 0.05], 0.06, 0.018, { k: 0.04, kind: K.fur }); }
  h.ell(white, 0.36, 0.14, 0.3, 0, -0.18, 0.08, { paint: true, cb: 0.02 });
  h.ell(white, 0.13, 0.095, 0.15, 0, -0.09, 0.25, { k: 0.06, kind: K.fur });
  h.sphere(brown, 0.042, 0, -0.05, 0.4, { k: 0.02, kind: K.gloss, cb: 0.008 });
  for (const s of [-1, 1]) { h.cone(o, [s * 0.16, 0.18, -0.03], [s * 0.25, 0.47, -0.05], 0.11, 0.022, { k: 0.05, kind: K.fur }); h.sphere(brown, 0.085, s * 0.245, 0.46, -0.05, { paint: true, cb: 0.02 }).ell(white, 0.05, 0.11, 0.04, s * 0.2, 0.31, 0.03, { paint: true, cb: 0.015 }); }
  h.cone(o, [0.0, 0.25, 0.06], [0.04, 0.35, 0.1], 0.04, 0.012, { k: 0.04, kind: K.fur });
  const a = new Sculpt().cone(o, [0, 0.02, 0], [0, -0.22, 0.02], 0.07, 0.06, { k: 0, kind: K.fur }).ell(brown, 0.065, 0.07, 0.06, 0, -0.27, 0.025, { k: 0.04, kind: K.fur });
  const l = new Sculpt().cone(o, [0, 0.02, 0], [0, -0.16, 0], 0.09, 0.07, { k: 0, kind: K.fur }).cone(brown, [0, -0.16, 0], [0, -0.24, 0.02], 0.07, 0.07, { k: 0.03, kind: K.fur }).ell(brown, 0.08, 0.055, 0.12, 0, -0.27, 0.05, { k: 0.04, kind: K.fur });
  return { b: b.as(0.018, 'fipsB', 2400), t: t.as(0.02, 'fipsT', 1500), h: h.as(0.017, 'fipsH', 3000), a: a.as(0.012, 'fipsA', 600), l: l.as(0.012, 'fipsL', 700) };
});
const KID_TRIS = [3600, 4600, 4400];
// the saved kid is meshed first, while the world is still being built; the other hair styles follow in the background
{
  const l = save.look, st = Math.floor(l.hair / 4);
  kidHead(l).warm(0.024, 'kidH' + st, KID_TRIS[st], 3); kidBody(l).warm(0.026, 'kidB', 2600, 3); kidLeg().warm(0.016, 'kidL', 1000, 3);
  for (const s of [-1, 1]) kidArm(l, s).warm(0.016, 'kidA' + s, 900, 3);
  for (const f of [omaShapes(), frackShapes(), fipsShapes()]) for (const v of Object.values(f)) for (const x of Array.isArray(v) ? v : [v]) x.warm(undefined, undefined, undefined, 2);
  for (let i = 0; i < 3; i++) kidHead({ jacket: 0, hat: 0, hair: i * 4, skin: 0 }).warm(0.024, 'kidH' + i, KID_TRIS[i], 0);
}

export class Person {
  root = new THREE.Group(); pos = this.root.position; vel = new THREE.Vector3(); yaw = 0; yawTo = 0; talk = 0; cheer = 0; throwT = 0; slide = 0; stun = 0; air = 0; pitch: number; step = 0; visible = true; leaves = true;
  protected body = new THREE.Group(); protected headG = new THREE.Group(); protected legs: THREE.Group[] = []; protected arms: THREE.Group[] = []; private walked = 0; private off: () => void; private mouth!: THREE.Mesh; readonly height: number; private shadow = blob(); private lastYaw = 0; private roll = 0; private puff = rand(2);
  private eyes: Eye[] = []; private blinkT = rand(1, 4); private ms = 1; private tail?: THREE.Group;
  /** the child breathes little clouds into the cold air */ breath = false; /** a short squash, e.g. when sliding off */ bumpT = 0;
  constructor(build: (p: Person) => void, pitch = 700, height = 1.75) {
    this.pitch = pitch; this.height = height; this.root.add(this.body, this.shadow); scene.add(this.root); build(this); this.body.add(this.headG); felt(this.root); asChar(this.root); this.shadow.scale.setScalar(height * 0.26);
    this.off = onTick((dt) => this.tick(dt));
  }
  static kid(l: Look, scale = 1) {
    return new Person((p) => {
      p.body.scale.setScalar(scale);
      const hat = HATS[l.hat], skin = SKINS[l.skin], hair = HAIRS[l.hair % 4], style = Math.floor(l.hair / 4);
      const h = kidHead(l); p.headG.add(h.part(0.024, 'kidH' + style, KID_TRIS[style] ?? 3600));
      p.face(h, { eyeX: 0.145, eyeY: -0.035, eye: [0.075, 0.1, 0.045], brow: tone(hair, 0.62), browY: 0.088, mouthY: -0.2, cheek: [0.235, -0.135, 0.075], skin });
      p.headG.position.y = 1.38;
      const b = kidBody(l), torso = b.part(0.026, 'kidB', 2600); p.body.add(torso);
      const det = new Builder();
      det.shape(0xffd84a, star4(0.055, 0.45, 5), 0.02, 0, 0, 0, { k: K.cloth }, 0.008);
      const st = b.stick(det.build(false), -0.14, 0.86, 0.004, 0.1); p.body.add(st);
      const zip = b.stick(new Builder().rbox(0xd8dde8, 0.035, 0.06, 0.016, 0.008, 0, -0.02, 0, { k: K.metal }).ring(0xd8dde8, 0.012, 0.004, 0, 0.012, 0).build(false), 0, 0.95, 0.008); p.body.add(zip);
      const fr = new Builder(); for (let i = 0; i < 4; i++) fr.capsule(hat, 0.011, 0.04, -0.045 + i * 0.03, -0.025, 0); const fringe = fr.build(false); fringe.position.set(0.152, 0.7, 0.302); fringe.rotation.set(-0.25, 0, 0.12); p.body.add(fringe);
      // ---- arms with fur cuffs and knitted mittens, legs with snow trousers and chunky boots
      for (const s of [-1, 1]) {
        const arm = new THREE.Group(); arm.add(kidArm(l, s).part(0.016, 'kidA' + s, 900)); arm.position.set(s * 0.27, 0.9, 0); arm.rotation.z = s * 0.35; p.arms.push(arm); p.body.add(arm);
        const leg = new THREE.Group(); leg.add(kidLeg().part(0.016, 'kidL', 1000)); leg.position.set(s * 0.13, 0.44, 0); p.legs.push(leg); p.body.add(leg);
      }
    }, 760);
  }
  static grandma() {
    const S = omaShapes();
    return new Person((p) => {
      const plum = 0x7a3f82, skin = 0xffd9bf;
      p.body.add(S.b.part());
      const d = new Builder();
      d.shape(plum, [[0, -0.05], [0.055, 0.01], [0.04, 0.045], [0, 0.03], [-0.04, 0.045], [-0.055, 0.01]], 0.015, 0, 0, 0, { k: K.cloth }, 0.008);
      p.body.add(S.b.stick(d.build(false), 0.12, 0.36, 0.004));
      p.body.add(S.b.stick(new Builder().cyl(0xf2c14e, 0.04, 0.04, 0.016, 0, 0, 0, { rx: Math.PI / 2, k: K.metal }, 16).ball(0x46b4ff, 0.022, 0, 0, 0.012, { sz: 0.6, k: K.gloss }, 12).build(false), 0, 0.99, 0.01));
      p.headG.add(S.h.part());
      p.face(S.h, { eyeX: 0.125, eyeY: -0.01, eye: [0.064, 0.084, 0.042], brow: 0xbdb8cc, browY: 0.1, browTilt: -0.1, mouthY: -0.17, mouth: 0.95, cheek: [0.2, -0.12, 0.065], skin });
      const g = new Builder(); for (const s of [-1, 1]) g.ring(0xd9a23c, 0.08, 0.011, s * 0.125, 0, 0, { k: K.metal }, 32); g.ring(0xd9a23c, 0.04, 0.009, 0, 0.02, 0, { k: K.metal }, 16, Math.PI);
      const gl = g.build(false); gl.position.set(0, -0.005, 0.37); p.headG.add(gl);
      const t2 = new Builder(); for (const s of [-1, 1]) t2.cyl(0xd9a23c, 0.008, 0.008, 0.3, s * 0.32, 0, 0.21, { rx: Math.PI / 2, ry: s * 0.25, k: K.metal }, 6); p.headG.add(t2.build(false));
      const n = new Builder(); for (const s of [-1, 1]) n.cyl(0xd9a066, 0.012, 0.012, 0.42, 0, 0, 0, { rz: s * 0.9, k: K.wood }, 8).ball(0xff7ab8, 0.025, Math.sin(-s * 0.9) * -0.21, Math.cos(s * 0.9) * 0.21, 0, { k: K.gloss }, 10);
      const ne = n.build(false); ne.position.set(0, 0.42, -0.16); ne.rotation.x = -0.3; p.headG.add(ne);
      p.headG.add(new Builder().ball(0xfdfdff, 0.022, -0.355, -0.12, 0.02, { k: K.gloss }, 10).ball(0xfdfdff, 0.022, 0.355, -0.12, 0.02, { k: K.gloss }, 10).build(false));
      p.headG.position.y = 1.36;
      [-1, 1].forEach((s, i) => {
        const arm = new THREE.Group(); arm.add(S.a[i].part()); arm.position.set(s * 0.29, 0.92, 0); arm.rotation.z = s * 0.3; p.arms.push(arm); p.body.add(arm);
        const leg = new THREE.Group(); leg.add(S.l.part()); leg.position.set(s * 0.14, 0.26, 0.2); p.legs.push(leg); p.body.add(leg);
      });
    }, 480);
  }
  static penguin() {
    const S = frackShapes();
    return new Person((p) => {
      const navy = 0x263461, gold = 0xf5c33b, red = 0xd8433f;
      p.body.add(S.b.part());
      const d = new Builder();
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = (t - 0.5) * 0.62, y = 1.04 - Math.cos((t - 0.5) * Math.PI) * 0.24; const bead = S.b.stick(new THREE.Object3D(), x, y, i % 2 ? 0.018 : 0.024); d.ball(gold, i % 2 ? 0.02 : 0.027, bead.position.x, bead.position.y, bead.position.z, { k: K.metal }, 10); }
      p.body.add(d.build(false));
      p.body.add(S.b.stick(new Builder().cyl(gold, 0.095, 0.095, 0.025, 0, 0, 0, { rx: Math.PI / 2, k: K.metal }, 24).ring(0xffe08a, 0.09, 0.012, 0, 0, 0.012, { k: K.metal }, 24).shape(red, star4(0.06, 0.45, 5), 0.012, 0, 0, 0.018, { k: K.gloss }, 0.006).build(false), 0, 0.77, 0.012));
      p.body.add(S.b.stick(new Builder().ball(red, 0.035, 0, 0, 0, { k: K.gloss }, 12).cone(red, 0.06, 0.12, -0.07, 0, 0, { rz: -Math.PI / 2, sz: 0.5, k: K.gloss }, 10).cone(red, 0.06, 0.12, 0.07, 0, 0, { rz: Math.PI / 2, sz: 0.5, k: K.gloss }, 10).build(false), 0, 1.1, 0.02));
      p.headG.add(S.h.part());
      p.face(S.h, { eyeX: 0.12, eyeY: 0.04, eye: [0.07, 0.092, 0.045], brow: navy, browY: 0.15, mouthY: -0.2, noMouth: true, cheek: [0.19, -0.07, 0.06], blushC: 0xff8fae });
      const mo = new Builder().ring(gold, 0.085, 0.012, 0, 0, 0, { k: K.metal }, 32); p.headG.add(S.h.stick(mo.build(false), 0.12, 0.04, 0.03));
      p.headG.add(new Builder().add(sweep([[0.2, -0.02, 0.33], [0.26, -0.15, 0.3], [0.25, -0.3, 0.24]], () => 0.006, 16, 5), gold, 0, 0, 0, { k: K.metal }).build(false));
      p.headG.position.y = 1.32;
      [-1, 1].forEach((s, i) => {
        const arm = new THREE.Group(); arm.add(S.a[i].part()); arm.position.set(s * 0.43, 0.95, 0); arm.rotation.z = s * 0.4; p.arms.push(arm); p.body.add(arm);
        const leg = new THREE.Group(); leg.add(S.l.part()); leg.position.set(s * 0.18, 0.15, 0.05); p.legs.push(leg); p.body.add(leg);
      });
    }, 390);
  }
  static fox() {
    const S = fipsShapes();
    return new Person((p) => {
      p.body.add(S.b.part());
      const tail = new THREE.Group(); tail.add(S.t.part()); tail.position.set(0, 0.42, -0.18); p.tail = tail; p.body.add(tail);
      p.headG.add(S.h.part());
      p.face(S.h, { eyeX: 0.13, eyeY: 0.05, eye: [0.07, 0.092, 0.045], brow: 0x4a2a20, browY: 0.16, browTilt: 0.2, mouthY: -0.165, mouth: 0.85, cheek: [0.2, -0.03, 0.055] });
      p.headG.position.y = 1.14;
      for (const s of [-1, 1]) {
        const arm = new THREE.Group(); arm.add(S.a.part()); arm.position.set(s * 0.24, 0.8, 0.02); arm.rotation.z = s * 0.35; p.arms.push(arm); p.body.add(arm);
        const leg = new THREE.Group(); leg.add(S.l.part()); leg.position.set(s * 0.11, 0.32, 0); p.legs.push(leg); p.body.add(leg);
      }
    }, 900, 1.5);
  }
  /** the shared sparkle face on a sculpted head: eyes, brows, cheeks and mouth, all stuck onto the surface */
  private face(h: Sculpt, o: { eyeX: number; eyeY: number; eye: [number, number, number]; brow?: number; browY?: number; browW?: number; browTilt?: number; mouthY: number; mouth?: number; cheek?: [number, number, number]; skin?: number; blushC?: number; noMouth?: boolean }) {
    const dark = o.skin !== undefined && new THREE.Color(o.skin).getHSL({ h: 0, s: 0, l: 0 }).l < 0.55;
    for (const s of [-1, 1]) {
      const e = new Eye(s); e.g.scale.set(...o.eye); h.stick(e.g, s * o.eyeX, o.eyeY, -0.003); this.headG.add(e.g); this.eyes.push(e);
      if (o.brow !== undefined) { const w = o.browW ?? 0.05; const br = new Builder().add(sweep([[-w, -0.007, 0], [0, 0.007, 0], [w, -0.007, 0]], (t) => 0.014 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.55), 14, 6), o.brow, 0, 0, 0, { sz: 0.6 }).build(false); h.stick(br, s * o.eyeX, o.browY!, 0.004, -s * (o.browTilt ?? 0.14)); this.headG.add(br); }
      if (o.cheek) { const c = blush(o.blushC ?? (dark ? 0xf06a86 : 0xff8fae), dark ? 0.3 : 0.45); c.scale.setScalar(o.cheek[2] * 0.85); h.stick(c, s * o.cheek[0], o.cheek[1], 0.004); this.headG.add(c); }
    }
    if (!o.noMouth) { this.mouth = new THREE.Mesh(mouthGeo, mouthMat); h.stick(this.mouth, 0, o.mouthY, -0.002); this.ms = o.mouth ?? 1; this.headG.add(this.mouth); }
  }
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
    if (this.mouth) this.mouth.scale.set(0.07 * this.ms, (0.03 + (this.talk > 0 ? Math.abs(Math.sin(t * 17)) * 0.055 : this.cheer > 0 ? 0.06 : 0)) * this.ms, 0.03 * this.ms);
    if (this.eyes.length) { // blinking, happy eyes when cheering, spirals when hit
      this.blinkT -= dt; if (this.blinkT < -0.13) this.blinkT = rand(1.8, 4.6);
      const mode = this.stun > 0 ? 'spiral' : this.cheer > 0 ? 'joy' : this.blinkT < 0 ? 'closed' : 'open';
      for (const e of this.eyes) { e.set(mode); e.dark.rotation.z = mode === 'spiral' ? t * 9 * e.side : 0; }
    }
    if (this.tail) this.tail.rotation.set(Math.sin(t * 1.7 + this.pitch) * 0.08, Math.sin(t * 2.6 + this.pitch) * (0.22 + run * 0.25), 0);
    this.walked += sp * dt; if (this.walked > 0.62 && this.leaves && this.air <= 0.01) { this.walked = 0; const side = Math.sin(this.step) > 0 ? 1 : -1; trace(this.pos.x + Math.cos(this.yaw) * 0.14 * side, this.pos.z - Math.sin(this.yaw) * 0.14 * side, 0.1, 1.7, this.yaw); if (sp > 1) sfx.step(); if (sp > 4.5 && Math.random() < 0.5) burst({ x: this.pos.x - Math.sin(this.yaw) * 0.2, y: this.pos.y + 0.1, z: this.pos.z - Math.cos(this.yaw) * 0.2 }, 2, { v: 1, up: 1.2, size: 0.09, life: 0.45 }); }
    this.root.visible = this.visible;
  }
}
export const randomLook = (): Look => ({ jacket: Math.floor(rand(6)), hat: Math.floor(rand(6)), hair: Math.floor(rand(12)), skin: Math.floor(rand(4)) });
