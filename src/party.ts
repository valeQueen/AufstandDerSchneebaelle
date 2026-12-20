// What waits after the fight: Granny Hilda's cookies, and the big fireworks for all golden flakes.
import * as THREE from 'three';
import { G, onTick, rand, scene, until, wait } from './core';
import { Builder, C, H, burst, nowMood, setMood } from './gfx';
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
const cookie = (b: Builder, i: number, x: number, y: number, z: number) => {
  if (i % 3 === 0) { for (let k = 0; k < 5; k++) b.cone(0xe9b25f, 0.075, 0.17, x + Math.sin(k * 1.2566) * 0.07, y, z + Math.cos(k * 1.2566) * 0.07, { rx: Math.PI / 2, rz: -k * 1.2566 }, 4); b.cyl(0xffffff, 0.07, 0.07, 0.05, x, y + 0.01, z); }
  else if (i % 3 === 1) { b.cyl(0xc98a4b, 0.13, 0.13, 0.05, x, y, z); for (let k = 0; k < 4; k++) b.ball(0x5c3a28, 0.025, x + Math.cos(k * 1.6) * 0.07, y + 0.03, z + Math.sin(k * 1.6) * 0.07); }
  else b.cyl(0xf0d9a8, 0.13, 0.13, 0.045, x, y, z).cyl(0xe5484d, 0.07, 0.07, 0.055, x, y, z);
};
/** builds table and crate; scene: Clink tastes his first cookie; open: both can be used */
export function buildParty(K: SnowGuy) {
  const b = new Builder(), y = H(TABLE.x, TABLE.z); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(C.wood, 0.12, 0.85, 0.12, sx * 1.25, 0.42, sz * 0.4);
  b.box(0xd8433f, 2.9, 0.1, 1.15, 0, 0.88, 0).box(0xffffff, 2.95, 0.22, 0.04, 0, 0.78, 0.58).box(0xffffff, 0.9, 0.02, 1.17, 0, 0.94, 0); for (let i = 0; i < 8; i++) b.ball(0xffffff, 0.12, -1.3 + i * 0.37, 0.66, 0.58, { sz: 0.3 });
  b.cyl(0xffffff, 0.16, 0.16, 0.32, 1.15, 1.08, -0.2).ball(0xffd88a, 0.1, 1.15, 1.32, -0.2, { sy: 1.5, glow: true }); for (const x of [-1.2, -0.95]) b.cyl(0x3f86e0, 0.1, 0.085, 0.2, x, 1.03, 0.25 + x * 0.1).cyl(0x6b4226, 0.085, 0.085, 0.02, x, 1.13, 0.25 + x * 0.1);
  for (const [px, n] of [[-0.45, 7], [0.5, 7]]) { b.cyl(0xe8f2ff, 0.42, 0.34, 0.06, px, 0.97, 0); for (let i = 0; i < n; i++) { const a = i * 1.05, r = i ? 0.24 : 0; cookie(b, i, px + Math.cos(a) * r, 1.03 + (i ? 0 : 0.05), Math.sin(a) * r); } }
  const table = b.build(); table.position.set(TABLE.x, y, TABLE.z); scene.add(table); area.solids.push({ x: TABLE.x, z: TABLE.z, hw: 1.5, hd: 0.65, h: 0.9 });
  const c = new Builder().box(C.wood, 1.1, 0.6, 0.8, 0, 0.3, 0).box(C.darkWood, 1.16, 0.08, 0.86, 0, 0.12, 0).box(C.darkWood, 1.16, 0.08, 0.86, 0, 0.5, 0); for (let i = 0; i < 4; i++) { const x = -0.38 + i * 0.25, col = [0xff5a5a, 0x5ad1ff, 0xffd24a, 0xff8ad8][i], h = 0.95 + (i % 2) * 0.2; c.cyl(col, 0.08, 0.08, 0.6, x, h, 0).cone(0xffffff, 0.11, 0.2, x, h + 0.4, 0); } c.ball(0xffd88a, 0.07, 0.52, 0.7, 0.3, { glow: true });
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
  const shapes: Shape[] = ['ball', 'flake', 'ring', 'heart', 'double', 'rain', 'flake', 'ball', 'heart', 'ring', 'rain', 'double']; let time = 0, n = 0, due = 0.3, skip = false; input.clear();
  const off = onTick((dt) => { // slow at first, then faster and faster, at the end everything at once
    time += dt; due -= dt; if (kid.p.cheer <= 0 && Math.random() < 0.02) { kid.p.cheer = 1.5; pal.g.wave = 1.5; pal.g.jump(4); } if (time > 4 && (input.eat('act') || input.eat('throw'))) skip = true;
    if (due <= 0 && time < 25) { const last = time > 18; launch(last ? rand(-17, 17) : [-9, 8, 0, -14, 13][n % 5] + rand(-2, 2), rand(-24, -12), rand(13, 22), shapes[n % shapes.length], last ? 1.25 : 1.1); if (last) launch(rand(-17, 17), rand(-26, -14), rand(12, 20), n % 2 ? 'rain' : 'ball', 1.1); n++; due = last ? 0.27 : Math.max(0.5, 1.25 - time * 0.05); }
  });
  await until(() => skip || time > 23); if (!skip) { for (const [x, s] of [[-11, 'heart'], [0, 'flake'], [11, 'heart']] as const) launch(x, -14, 17, s, 1.7); await wait(3.2); } off();
  await ui.title('Hurra!', 'Hooray!', 'Du bist der beste Freund aller Schneebälle.', 'You are the best friend of all snowballs.', 3.2);
  await ui.fade(true); shot.f = old; setMood(mood, true); music('village'); ui.showHud(true); await ui.fade(false); G.control = true;
}
