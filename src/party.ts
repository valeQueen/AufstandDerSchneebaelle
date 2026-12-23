// What waits after the fight: Granny Hilda's cookies, and the big fireworks for all golden flakes.
import * as THREE from 'three';
import { G, onTick, rand, scene, until, wait } from './core';
import { Builder, C, H, K as SK, burst, nowMood, setMood } from './gfx';
import { music, sfx } from './audio';
import { input } from './input';
import { launch, type Shape } from './fireworks';
import { SnowGuy } from './snowguy';
import { save, t } from './save';
import { area } from './world';
import { STAR_MAX, VO, kid, pal, placePal, shot, things } from './game';
import { folk } from './ch1';
import * as ui from './ui';

const TABLE = { x: -5.2, z: 14.8 }, CRATE = { x: 2.4, z: 2.6 };
const star5: [number, number][] = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5, r = k % 2 ? 0.055 : 0.13; return [Math.sin(a) * r, Math.cos(a) * r]; });
/** three kinds of cookies: iced gingerbread stars, chocolate chip and jam rings */
const cookie = (b: Builder, i: number, x: number, y: number, z: number) => {
  if (i % 3 === 0) { b.shape(0xd99a4e, star5, 0.045, x, y, z, { rx: -Math.PI / 2 }, 0.018); b.tube(0xffffff, star5.filter((_, k) => k % 2 === 0).map(([a, c]) => [a * 0.62, c * 0.62, 0] as [number, number, number]), 0.009, x, y + 0.04, z, { rx: -Math.PI / 2 }, true, 30).ball(0xe5484d, 0.018, x, y + 0.045, z, { k: SK.gloss }); }
  else if (i % 3 === 1) { b.blob(0xc98a4b, 0.13, x, y, z, { sy: 0.28 }, 0.12, i, 14); for (let k = 0; k < 5; k++) b.blob(0x4a2c1d, 0.026, x + Math.cos(k * 1.3) * 0.075, y + 0.03, z + Math.sin(k * 1.3) * 0.075, { k: SK.gloss }, 0.2, k, 6); }
  else b.cyl(0xf0d9a8, 0.13, 0.13, 0.045, x, y, z, {}, 20).ring(0xf6e6c0, 0.11, 0.022, x, y + 0.025, z, { rx: Math.PI / 2 }, 20).cyl(0xd8203f, 0.055, 0.055, 0.05, x, y + 0.006, z, { k: SK.gloss }, 14);
};
/** builds table and crate; scene: Clink tastes his first cookie; open: both can be used */
export function buildParty(K: SnowGuy) {
  const b = new Builder(), y = H(TABLE.x, TABLE.z);
  // turned wooden legs, a red cloth with a scalloped white lace hem, candles, cocoa mugs and two plates of cookies
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.lathe(C.wood, [[0.05, 0], [0.07, 0.04], [0.045, 0.2], [0.07, 0.42], [0.045, 0.66], [0.06, 0.84]], sx * 1.25, 0, sz * 0.4, { k: SK.wood }, 10);
  b.rbox(C.darkWood, 2.8, 0.08, 1.05, 0.03, 0, 0.86, 0, { k: SK.wood }).rbox(0xd8433f, 2.96, 0.06, 1.2, 0.03, 0, 0.92, 0, { k: SK.cloth });
  for (const sd of [-1, 1]) { b.rbox(0xd8433f, 2.96, 0.24, 0.03, 0.012, 0, 0.8, sd * 0.6, { k: SK.cloth }); for (let i = 0; i < 12; i++) b.ball(0xffffff, 0.075, -1.37 + i * 0.25, 0.68, sd * 0.61, { sz: 0.25, k: SK.cloth }, 10); }
  b.rbox(0xfaf3e6, 0.95, 0.012, 1.22, 0.006, 0, 0.955, 0, { k: SK.knit });
  for (const [cx, cz, h] of [[1.12, -0.25, 0.32], [1.26, -0.05, 0.22]] as const) b.lathe(0xd8c2a0, [[0.12, 0], [0.13, 0.02], [0.05, 0.05], [0.05, 0.07]], cx, 0.95, cz, { k: SK.gloss }, 14).cyl(0xfff6e8, 0.045, 0.045, h, cx, 1.02 + h / 2, cz, {}, 12).ball(0xffd88a, 0.04, cx, 1.06 + h, cz, { sy: 1.8, glow: true }, 8);
  for (const x of [-1.2, -0.92]) { const z = 0.25 + x * 0.1; b.lathe(0x3f86e0, [[0.075, 0], [0.09, 0.02], [0.095, 0.2], [0.085, 0.2], [0.08, 0.04], [0, 0.04]], x, 0.96, z, { k: SK.gloss }, 16).ring(0x3f86e0, 0.05, 0.016, x + 0.1, 1.06, z, { ry: 0, rz: Math.PI / 2 }, 14).cyl(0x6b4226, 0.085, 0.085, 0.01, x, 1.13, z, {}, 16); for (let k = 0; k < 3; k++) b.rbox(0xfff8f0, 0.05, 0.04, 0.05, 0.015, x + Math.cos(k * 2.1) * 0.04, 1.145, z + Math.sin(k * 2.1) * 0.04, { ry: k }); }
  for (const [px, n] of [[-0.45, 7], [0.5, 7]]) { b.lathe(0xf2f7ff, [[0, 0], [0.32, 0], [0.4, 0.04], [0.43, 0.07], [0.41, 0.075], [0.3, 0.03], [0, 0.03]], px, 0.955, 0, { k: SK.gloss }, 28).ring(0x5a8fe0, 0.37, 0.008, px, 1.012, 0, { rx: Math.PI / 2 }, 36); for (let i = 0; i < n; i++) { const a = i * 1.05, r = i ? 0.24 : 0; cookie(b, i, px + Math.cos(a) * r, 1.03 + (i ? 0 : 0.05), Math.sin(a) * r); } }
  const table = b.build(); table.position.set(TABLE.x, y, TABLE.z); scene.add(table); area.solids.push({ x: TABLE.x, z: TABLE.z, hw: 1.5, hd: 0.65, h: 0.9 });
  // the fireworks crate: a wooden box with metal corners, striped rockets with star tips, and a glowing fuse
  const c = new Builder().rbox(C.wood, 1.1, 0.6, 0.8, 0.04, 0, 0.3, 0, { k: SK.wood + SK.snowy }); for (const yy of [0.1, 0.5]) c.rbox(C.darkWood, 1.15, 0.08, 0.85, 0.02, 0, yy, 0, { k: SK.wood });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.rbox(0x8c98ac, 0.1, 0.62, 0.1, 0.02, sx * 0.55, 0.31, sz * 0.4, { k: SK.metal });
  c.rbox(0xfff3d6, 0.5, 0.26, 0.02, 0.01, 0, 0.3, 0.41, { k: SK.cloth }).shape(0xe5484d, star5, 0.02, 0, 0.3, 0.425, { s: 0.9 }, 0.004);
  for (let i = 0; i < 4; i++) { const x = -0.38 + i * 0.25, col = [0xff5a5a, 0x5ad1ff, 0xffd24a, 0xff8ad8][i], h = 0.95 + (i % 2) * 0.2; c.cyl(col, 0.08, 0.08, 0.6, x, h, 0, { k: SK.gloss }, 16); for (const dy of [-0.15, 0.1]) c.cyl(0xffffff, 0.083, 0.083, 0.05, x, h + dy, 0, {}, 16); c.cone(0xfff6e0, 0.1, 0.22, x, h + 0.41, 0, { k: SK.gloss }, 16).cyl(0x5c3a28, 0.01, 0.01, 0.6, x, h - 0.55, -0.1, { rx: 0.15 }, 5); }
  c.tube(0x3a2a20, [[0.38, 0.62, 0.1], [0.46, 0.66, 0.22], [0.52, 0.7, 0.3]], 0.012).ball(0xffd88a, 0.05, 0.52, 0.71, 0.3, { glow: true }, 8);
  const crate = c.build(); crate.position.set(CRATE.x, H(CRATE.x, CRATE.z), CRATE.z); scene.add(crate); const full = () => save.stars.length >= STAR_MAX, solid = { x: CRATE.x, z: CRATE.z, hw: 0.6, hd: 0.45, h: 0.9, off: true }; area.solids.push(solid); onTick(() => { crate.visible = full(); solid.off = !full(); });
  const vo = VO.foe('Klirr', 'Clink', 300, K); let eaten = 0, line = 0;
  const bite = async () => { const m = new Builder(); cookie(m, eaten, 0, 0, 0); const o = m.build(), from = new THREE.Vector3(TABLE.x + 0.5, y + 1.1, TABLE.z), to = new THREE.Vector3(); scene.add(o); o.scale.setScalar(1.5); let k = 0; const off = onTick((dt) => { k = Math.min(1, k + dt * 1.6); K.headPos(to); o.position.lerpVectors(from, to, k); o.position.y += Math.sin(k * Math.PI) * 1.2; o.rotation.x += dt * 9; }); K.feel = 'wow'; await until(() => k >= 1); off(); scene.remove(o); sfx.munch(); K.feel = 'happy'; K.talk = 0.5; K.bump(5); burst(K.headPos(), 12, { color: [0xe9b25f, 0x8a5a3a], v: 2, up: 2, size: 0.08 }); eaten++; K.sizeTo = Math.min(1.5, K.sizeTo + 0.07); await wait(0.5); };
  const place = () => { K.pos.set(TABLE.x + 2.5, 0, TABLE.z + 0.5); K.yaw = K.yawTo = -0.35; };
  return {
    async scene() {
      place(); const wide = shot.f; shot.f = () => ({ x: TABLE.x + 1.1, y: y + 1, z: TABLE.z, dist: 8.2, pitch: 0.24 }); await wait(1.2); folk.oma.look(K.pos);
      await ui.say(VO.oma, 'So, du bist also der Kaiser. Na, dann probier mal. Frisch gebacken!', 'So you are the emperor. Well, try one of these. Freshly baked!'); await bite();
      await ui.say(vo, 'Mmmh! Das ist ja … das ist ja … BESSER ALS WELTHERRSCHAFT!', 'Mmmh! This is … this is … BETTER THAN RULING THE WORLD!'); await bite(); await bite(); K.jump(6);
      await ui.say(VO.oma, 'Langsam, langsam! Es sind genug für alle da.', 'Slowly, slowly! There are enough for everybody.'); shot.f = wide; await wait(0.8);
    },
    open() {
      place();
      const LINES: [string, string][] = [['Noch eins? Na gut. Nur noch eins.', 'Another one? All right. Just one more.'], ['Früher wollte ich die Welt. Heute will ich das Rezept.', 'I used to want the world. Now I want the recipe.'], ['Ich bin nicht dick. Ich bin ein gut gebauter Schneeball.', 'I’m not fat. I’m a well-built snowball.'], ['Weißt du was? Wirf mich ruhig mal. Aber VORSICHTIG. Und erst nach dem Essen.', 'You know what? You may throw me some time. But GENTLY. And only after dinner.']];
      things.add({ pos: K.pos, r: 2.6, label: () => t('Klirr ein Plätzchen geben', 'Give Clink a cookie'), use: async () => { K.look(kid.p.pos); await bite(); await ui.say(vo, ...LINES[line++ % LINES.length]); } });
      things.add({ pos: crate.position, r: 2, label: () => t('Feuerwerk zünden!', 'Light the fireworks!'), on: full, use: () => bigShow(false) });
    },
  };
}
/** the show for everybody who found all golden flakes */
export async function bigShow(first: boolean) {
  const mood = nowMood.name, old = shot.f; sfx.win(); if (first) await ui.title('Alle Goldflocken!', 'All golden flakes!', `${STAR_MAX} von ${STAR_MAX}!`, `${STAR_MAX} of ${STAR_MAX}!`, 2.2);
  await ui.fade(true); kid.p.pos.set(-1.1, 0, 15); kid.p.vel.set(0, 0, 0); kid.p.yaw = kid.p.yawTo = Math.PI; placePal(); pal.g.yawTo = Math.PI; setMood('night', true); ui.showHud(false); shot.f = () => ({ x: 0.4, y: 7.6, z: 2, dist: 27, pitch: -0.17 }); music('contest'); await ui.fade(false);
  if (first) await ui.say(VO.pal, 'Zehn Goldflocken! Weißt du, was das heißt? FEUERWERK!', 'Ten golden flakes! Do you know what that means? FIREWORKS!');
  const shapes: Shape[] = ['ball', 'flake', 'ring', 'star', 'heart', 'double', 'rain', 'flake', 'ball', 'star', 'heart', 'ring', 'rain', 'double']; let time = 0, n = 0, due = 0.3, skip = false; input.clear();
  const off = onTick((dt) => { // slow at first, then faster and faster, at the end everything at once
    time += dt; due -= dt; if (kid.p.cheer <= 0 && Math.random() < 0.02) { kid.p.cheer = 1.5; pal.g.wave = 1.5; pal.g.jump(4); } if (time > 4 && (input.eat('act') || input.eat('throw'))) skip = true;
    if (due <= 0 && time < 25) { const last = time > 18; launch(last ? rand(-17, 17) : [-9, 8, 0, -14, 13][n % 5] + rand(-2, 2), rand(-24, -12), rand(13, 22), shapes[n % shapes.length], last ? 1.25 : 1.1); if (last) launch(rand(-17, 17), rand(-26, -14), rand(12, 20), n % 2 ? 'rain' : 'ball', 1.1); n++; due = last ? 0.27 : Math.max(0.5, 1.25 - time * 0.05); }
  });
  await until(() => skip || time > 23); if (!skip) { for (const [x, s] of [[-11, 'heart'], [0, 'star'], [11, 'heart']] as const) launch(x, -14, 17, s, 1.7); await wait(3.2); } off();
  await ui.title('Hurra!', 'Hooray!', 'Du bist der beste Freund aller Schneebälle.', 'You are the best friend of all snowballs.', 3.2);
  await ui.fade(true); shot.f = old; setMood(mood, true); music('village'); ui.showHud(true); await ui.fade(false); G.control = true;
}
