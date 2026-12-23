// Chapter 5: through the ice gate, up the slope, the fight against Emperor Clink, and how it ends.
import * as THREE from 'three';
import { G, clamp, dist2, onTick, pick, rand, scene, shake, smooth, tween, until, wait } from './core';
import { Builder, C, H, K as SK, burst, setMood, trace, warnCircle } from './gfx';
import { music, sfx } from './audio';
import { input } from './input';
import { SnowGuy, hatModel } from './snowguy';
import { save, store, t } from './save';
import { CLIMB, PLACES, dyn, enter } from './world';
import { STAR_MAX, VO, clearShots, heal, hurt, kid, pal, placePal, scene_, shoot, shot, starHunt, targets, walk, type Target } from './game';
import { folk } from './ch1';
import { retry } from './ch2';
import { launch } from './fireworks';
import { buildParty } from './party';
import * as ui from './ui';

const at = (o: { pos: THREE.Vector3 }, x: number, z: number) => o.pos.set(x, H(x, z), z);
export const openGate = () => { dyn.gate!.visible = false; dyn.gateSolid!.off = true; };

export async function gate() {
  const g = PLACES.gate; setMood('dusk'); music('village'); ui.quest(t('Das Eistor', 'The ice gate'), t('Geh mit {name} nach Norden zum Eistor.', 'Go north to the ice gate with {name}.')); ui.goal.at = { x: g.x, y: 3, z: g.z };
  await until(() => G.control && dist2(kid.p.pos, { x: g.x, z: g.z + 2 }) < 5); ui.goal.at = null;
  await scene_(async () => {
    await ui.say(VO.pal, 'Dickes Eis. Geh lieber einen Schritt zur Seite …', 'Thick ice. You’d better step aside …'); pal.follow = false; const p = pal.g; void walk(g.x - 4, g.z + 3.5); await p.go(g.x, g.z + 4, 6); p.yawTo = Math.PI; p.lean = -0.25; sfx.warn(); await wait(0.7); p.lean = 0.2; await p.go(g.x, g.z - 2.6, 17, 0.6);
    p.lean = 0; shake(0.7); sfx.crack(); sfx.boom(); for (let i = 0; i < 6; i++) burst({ x: g.x - 5 + i * 2, y: 1 + (i % 3), z: g.z - 4 }, 22, { color: [0x9fdcf5, 0xe8f8ff, 0x7cc8ee], v: 7, up: 8, size: 0.34, life: 1.2 }); openGate(); await wait(1); kid.p.cheer = 1.5; p.feel = 'happy';
    await ui.say(VO.pal, 'Klopf, klopf! Da oben leuchtet sein Schloss. Mir nach!', 'Knock, knock! His castle is glowing up there. Follow me!'); await Promise.all([p.go(g.x, g.z - 11, 8), walk(g.x, g.z - 9, 6)]); await ui.fade(true);
  });
  pal.follow = true;
}

// ---- the slope: dodge what rolls down, collect what makes the friend grow
const hideFolk = () => { for (const p of Object.values(folk)) p.visible = false; };
export async function climb() {
  enter('climb'); hideFolk(); setMood('dusk', true); music('battle'); at(kid.p, 0, 3); kid.p.yaw = kid.p.yawTo = Math.PI; pal.g.size = pal.g.sizeTo = 1.2; pal.side = 1; placePal(); ui.quest(t('Kapitel 5: Der Berg', 'Chapter 5: The mountain'), t('Weich den Lawinenkugeln aus! Sammle Schneehaufen für {name}.', 'Dodge the avalanche balls! Collect snow piles for {name}.'));
  let cp = 3, down = false, eaten = 0; kid.easy = false; kid.hp = kid.max; ui.hearts(kid.hp, kid.max); kid.onDown = () => { down = true; };
  const pb = new Builder().blob(C.snow, 0.66, 0, 0.12, 0, { sy: 0.7, k: SK.snow }, 0.22, 3).blob(C.snow, 0.42, 0.12, 0.5, 0.02, { sy: 0.9, k: SK.snow }, 0.2, 5).blob(C.snow, 0.3, -0.38, 0.32, 0.25, { k: SK.snow }, 0.25, 8).ball(0xd8f2ff, 0.05, 0.42, 0.42, 0.42, { glow: true, sy: 1.6 }, 4).ball(0xffffff, 0.045, -0.3, 0.62, 0.38, { glow: true, sy: 1.6 }, 4).ball(0xd8f2ff, 0.04, 0.1, 0.92, 0.2, { glow: true, sy: 1.6 }, 4).ball(0xffffff, 0.035, -0.5, 0.3, 0.1, { glow: true, sy: 1.6 }, 4).build(), piles: THREE.Object3D[] = [];
  for (let i = 0; i < 14; i++) { const o = pb.clone(), z = -6 - i * 6.2, x = Math.sin(i * 2.3) * 6; o.position.set(x, H(x, z), z); scene.add(o); piles.push(o); }
  const cocoa = [-34, -66].map((z, i) => { const o = new Builder().lathe(0xd8433f, [[0.22, 0.25], [0.27, 0.27], [0.31, 0.7], [0.32, 0.77], [0.29, 0.77], [0.28, 0.4], [0, 0.4]], 0, 0, 0, { k: SK.gloss }, 22).ring(0xd8433f, 0.15, 0.045, 0.32, 0.52, 0, { ry: 0 }, 18, Math.PI * 1.2).cyl(0xffffff, 0.315, 0.3, 0.07, 0, 0.62, 0, {}, 22).cyl(0x6b4226, 0.29, 0.29, 0.02, 0, 0.74, 0, { k: SK.gloss }, 22).rbox(0xfff8f0, 0.12, 0.09, 0.12, 0.035, 0.07, 0.78, 0.05, { ry: 0.4 }).rbox(0xffd6e6, 0.11, 0.09, 0.11, 0.035, -0.09, 0.78, -0.04, { ry: 1.1 }).blob(C.snow, 0.42, 0, 0.12, 0, { sy: 0.45, k: SK.snow }, 0.25, 2).build(); const x = i ? -5 : 5; o.position.set(x, H(x, z), z); scene.add(o); return o; });
  interface Roll { g: SnowGuy; r: number; v: number; vx: number; tg: Target; hp: number }
  const rolls: Roll[] = []; let spawn = 1.5;
  const kill = (b: Roll) => { const i = rolls.indexOf(b); if (i >= 0) rolls.splice(i, 1); targets.delete(b.tg); b.g.remove(); };
  const off = onTick((dt) => {
    if (!G.control) return; const p = kid.p.pos; spawn -= dt; const prog = clamp(-p.z / CLIMB.len);
    if (spawn <= 0 && p.z > -CLIMB.len + 12) {
      spawn = (1.55 - prog * 0.7) * (1 + (kid.max - 5) * 0.12) * (kid.easy ? 1.8 : 1); const n = !kid.easy && prog > 0.45 && Math.random() < 0.5 ? 2 : 1, x0 = rand(-7, 7);
      for (let k = 0; k < n; k++) { const x = k ? clamp(-x0 + rand(-1, 1), -7.4, 7.4) : clamp(Math.random() < 0.5 ? p.x + rand(-1.5, 1.5) : x0, -7.4, 7.4), s = rand(1.6, 2.6 + prog), g = new SnowGuy({ size: s, tint: 0xe3dcff, feel: 'angry', pitch: 400 }); at(g, x, p.z - 27); g.leaves = false; const b: Roll = { g, r: s / 2, v: (rand(8, 10.5) + prog * 2) * (kid.easy ? 0.65 : 1), vx: rand(-0.8, 0.8), tg: null as unknown as Target, hp: Math.ceil(s) }; b.tg = { pos: g.pos, r: s / 2, y: s / 2, on: () => dist2(g.pos, p) < 20, hit: () => { b.hp--; g.sizeTo *= 0.82; b.r *= 0.82; b.tg.r = b.tg.y = b.r; g.bump(4); if (b.hp <= 0) { ui.bark(() => g.pos, ...pick([['Plopp!', 'Plop!'], ['Autsch!', 'Ouch!']] as [string, string][]), 0.7, 'hit'); burst(g.pos, 22, { v: 4 }); kill(b); } } }; targets.add(b.tg); rolls.push(b); }
    }
    for (const b of [...rolls]) { b.g.vel.set(b.vx, 0, b.v); b.g.pos.x += b.vx * dt; b.g.pos.z += b.v * dt; if (Math.abs(b.g.pos.x) > 8) b.vx *= -1; b.g.yaw = b.g.yawTo = Math.atan2(b.vx, b.v); if (Math.random() < 0.3) { burst(b.g.pos, 1, { v: 1.5, up: 1.5 }); trace(b.g.pos.x, b.g.pos.z, b.r * 0.6); } if (dist2(b.g.pos, p) < b.r + 0.4 && hurt(1, b.g.pos)) { burst(b.g.pos, 20); kill(b); } else if (b.g.pos.z > p.z + 13) kill(b); }
    for (let i = piles.length - 1; i >= 0; i--) { const o = piles[i]; o.rotation.y += dt; const near = Math.min(dist2(o.position, p), dist2(o.position, pal.g.pos) - pal.g.radius * 0.5); if (near < 1.3) { scene.remove(o); piles.splice(i, 1); eaten++; pal.g.grow(Math.min(2.1, 1.2 + eaten * 0.065)); ui.bark(() => pal.g.headPos(), ...pick([['Mjam!', 'Yum!'], ['Mehr!', 'More!'], ['Ich wachse!', 'I’m growing!'], ['Lecker, Schnee!', 'Tasty snow!']] as [string, string][]), 1); } }
    for (let i = cocoa.length - 1; i >= 0; i--) { cocoa[i].rotation.y += dt * 1.5; if (dist2(cocoa[i].position, p) < 1.3) { scene.remove(cocoa[i]); cocoa.splice(i, 1); heal(2); ui.bark(() => kid.p.headPos(), 'Mmh, Kakao!', 'Mmm, cocoa!', 1.4, 'hit'); } }
    for (const z of [-32, -64]) if (p.z < z && cp > z) { cp = z; sfx.star(); void ui.title('Zwischenstopp!', 'Checkpoint!', '', '', 0.9); }
  });
  await ui.fade(false); G.control = true; await ui.title('Kapitel 5', 'Chapter 5', 'Der Berg des Kaisers', 'The emperor’s mountain', 1.6);
  for (;;) { await until(() => down || kid.p.pos.z < -CLIMB.len + 5); if (!down) break; await retry(() => { [...rolls].forEach(kill); at(kid.p, 0, cp); placePal(); }); down = false; G.control = true; }
  off(); [...rolls].forEach(kill); kid.onDown = null; clearShots(); await scene_(async () => { await ui.say(VO.pal, 'Geschafft! Und schau, wie groß ich bin. Größer als ein Haus! Da drin sitzt er.', 'We made it! And look how big I am. Bigger than a house! He’s in there.'); await ui.fade(true); });
  [...piles, ...cocoa].forEach((o) => scene.remove(o)); save.step = 6; store();
}

// ---- the boss
const HP = 96;
export async function boss() {
  enter('summit'); hideFolk(); kid.easy = false; setMood('night', true); music('calm'); kid.limit = null; at(kid.p, 0, 9); kid.p.yaw = kid.p.yawTo = Math.PI; const me = pal.g; pal.follow = false; me.size = me.sizeTo = 2.1; at(me, -11.5, 3.5); me.yaw = me.yawTo = 2.2; me.feel = 'happy'; me.vel.set(0, 0, 0);
  const K = new SnowGuy({ size: 6, tint: 0xd5ccff, feel: 'angry', hat: 11, pitch: 190 }); K.rolls = false; K.leaves = false; at(K, 0, -9); const home = { x: 0, z: -9 };
  const hands = [-1, 1].map((s) => { const h = new Builder().blob(0x7c5cff, 0.95, 0, 0.05, 0, { sy: 1.1, sz: 0.8, k: SK.cloth }, 0.06, 2).capsule(0x7c5cff, 0.3, 0.45, -s * 0.78, 0.35, 0.15, { rz: s * 0.7, k: SK.cloth }).cyl(0xffc940, 0.78, 0.7, 0.42, 0, -0.85, 0, { k: SK.gloss }, 24).ring(0xffe27a, 0.78, 0.07, 0, -0.64, 0, { rx: Math.PI / 2 }, 28).ring(0xffe27a, 0.71, 0.07, 0, -1.06, 0, { rx: Math.PI / 2 }, 28).cone(0x8fe0ff, 0.13, 0.36, 0, -0.85, 0.74, { rx: Math.PI / 2, k: SK.gloss }, 6).cone(0xff5fa8, 0.1, 0.26, 0.5, -0.85, 0.52, { rx: Math.PI / 2, ry: 0.75, k: SK.gloss }, 6).cone(0xff5fa8, 0.1, 0.26, -0.5, -0.85, 0.52, { rx: Math.PI / 2, ry: -0.75, k: SK.gloss }, 6).build(); scene.add(h); return h; }); let raise = 0, handHide = false;
  const htick = onTick((dt) => { raise = Math.max(0, raise - dt); hands.forEach((h, i) => { const s = i ? 1 : -1, k = raise > 0 ? 1 : 0, r = K.size * 0.68, y = K.pos.y + K.size * (0.42 + k * 0.5) + Math.sin(G.time * 2.4 + i * 2) * 0.2; h.position.lerp(new THREE.Vector3(K.pos.x + Math.cos(K.yaw) * s * r, y, K.pos.z - Math.sin(K.yaw) * s * r + 0.6), 1 - Math.exp(-12 * dt)); h.visible = !handHide; h.scale.setScalar(K.size / 6); }); });
  const vo = VO.foe('Kaiser Klirr', 'Emperor Clink', 170, K); VO.pal.who = me;
  shot.f = () => ({ x: 0, y: 2.6, z: -5, dist: 19, pitch: 0.22 }); ui.quest(); ui.hearts(0, 0); await ui.fade(false);
  await scene_(async () => {
    K.jump(7); await wait(0.9); shake(0.5); sfx.boom(); sfx.roar(); await ui.title('Das Finale', 'The finale', 'Kaiser Klirr', 'Emperor Clink', 1.8);
    await ui.say(vo, 'WER WAGT ES? Ein Mensch! Auf meinem Berg! Tausendmal hat man mich geworfen. TAUSENDMAL! Jetzt gehört die Welt uns Schneebällen!', 'WHO DARES? A human! On my mountain! I have been thrown a thousand times. A THOUSAND TIMES! Now the world belongs to us snowballs!');
    await ui.say(VO.pal, 'Klirr, hör auf! Nicht alle Menschen sind so. Dieses Kind hat mir geholfen!', 'Clink, stop it! Not all humans are like that. This child helped me!');
    await ui.say(vo, 'Dann werfe ich jetzt mal EUCH! HA! HA! HA!', 'Then now I will throw YOU! HA! HA! HA!');
    await ui.say(VO.pal, 'Triff ihn mit Schneebällen! Wenn mein Balken voll ist, drück E. Dann werfe ICH!', 'Hit him with snowballs! When my bar is full, press E. Then I will throw!');
  });
  shot.f = () => ({ x: kid.p.pos.x * 0.35 - 0.6, y: 2, z: 0.2 + (kid.p.pos.z - 4) * 0.12, dist: 30.5, pitch: 0.62 });
  let hp = HP, phase = 0, meter = 0, dizzy = 0, down = false, stop = false, jumping = false, flash = 0; const floor = () => [HP * 2 / 3, HP / 3, 0][phase];
  const damage = (d: number, p?: THREE.Vector3) => { if (stop) return; const n = d * (dizzy > 0 ? 2 : 1) * (kid.easy ? 1.7 : 1); hp = Math.max(floor(), hp - n); K.bump(d > 5 ? 9 : 1.6); flash = 0.12; ui.foe(t('Kaiser Klirr', 'Emperor Clink'), hp / HP); if (d === 1) { meter = Math.min(1, meter + 1 / 13); if (p && Math.random() < 0.22) ui.bark(() => K.headPos().setY(K.pos.y + K.size), ...pick([['Pah!', 'Bah!'], ['Das kitzelt!', 'That tickles!'], ['Grrr!', 'Grrr!'], ['Autsch!', 'Ouch!'], ['Frechheit!', 'How rude!']] as [string, string][]), 0.8, 'hit'); } if (hp <= floor()) stop = true; };
  const tg: Target = { pos: K.pos, r: 2.9, y: 2.9, on: () => !stop && !jumping && hp > 0, hit: damage }; targets.add(tg); const minis: { g: SnowGuy; tg: Target }[] = [];
  const killMini = (m: (typeof minis)[0]) => { const i = minis.indexOf(m); if (i >= 0) minis.splice(i, 1); targets.delete(m.tg); burst(m.g.pos, 16); m.g.remove(); };
  let megaBusy = false; const mega = async () => { megaBusy = true; meter = 0; me.look(K.pos); me.lean = -0.25; ui.bark(() => me.headPos(), 'MEGA-WURF!', 'MEGA THROW!', 1.3, 'hit'); sfx.warn(); await wait(0.45); me.lean = 0.2; me.bump(7); sfx.throw(); await new Promise<void>((done) => shoot(me.headPos().add(new THREE.Vector3(1, 2, 0)), K.pos.clone().setY(K.pos.y + 3.4), { r: 1.35, speed: 24, dmg: 10, passes: true, done: () => { shake(0.5); sfx.boom(); done(); } })); me.lean = 0; me.wave = 1.5; megaBusy = false; };
  const tick = onTick((dt) => {
    flash -= dt; K.mat.emissiveIntensity = flash > 0 ? 0.9 : 0.16; if (!G.control) return; dizzy = Math.max(0, dizzy - dt); if (!jumping) K.feel = dizzy > 0 ? 'dizzy' : 'angry';
    ui.mega(meter, meter >= 1 ? `${input.touch ? 'E' : input.pad ? 'A' : 'E'}: ${t('MEGA-WURF!', 'MEGA THROW!')}` : t('{name}s Kraft', '{name}’s power')); kid.tip = meter >= 1 ? `${ui.kbd('act')} ${t('MEGA-WURF!', 'MEGA THROW!')}` : '';
    if (meter >= 1 && !megaBusy && !jumping && !stop && input.eat('act')) void mega(); if (!jumping && dizzy <= 0) K.look(kid.p.pos);
    for (const m of [...minis]) { const dx = kid.p.pos.x - m.g.pos.x, dz = kid.p.pos.z - m.g.pos.z, d = Math.hypot(dx, dz) || 1; m.g.vel.x += dx / d * 9 * dt; m.g.vel.z += dz / d * 9 * dt; const s = m.g.vel.length(), mx = 4.6; if (s > mx) m.g.vel.multiplyScalar(mx / s); m.g.pos.x += m.g.vel.x * dt; m.g.pos.z += m.g.vel.z * dt; m.g.yawTo = Math.atan2(m.g.vel.x, m.g.vel.z); if (d < 0.85) { hurt(1, m.g.pos); killMini(m); } }
    if (dist2(kid.p.pos, K.pos) < K.radius + 0.5 && !jumping) { const a = Math.atan2(kid.p.pos.x - K.pos.x, kid.p.pos.z - K.pos.z); kid.p.pos.x = K.pos.x + Math.sin(a) * (K.radius + 0.5); kid.p.pos.z = K.pos.z + Math.cos(a) * (K.radius + 0.5); }
  });
  // --- attacks, every one announces itself
  const ease = () => 1 + (kid.max - 5) * 0.14 + (kid.easy ? 0.8 : 0), dead = () => stop || down;
  const fan = async (n: number, times: number) => { if (kid.easy) { n = 2; times = 1; } for (let i = 0; i < times && !dead(); i++) { raise = 0.75; K.bump(-3); await wait(0.62 * ease()); if (dead()) return; sfx.throw(); const p = kid.p.pos, a0 = Math.atan2(p.x - K.pos.x, p.z - K.pos.z), d = dist2(p, K.pos), odd = i % 2; for (let k = 0; k < n; k++) { const a = a0 + (k - (n - 1) / 2) * 0.24 + (odd ? 0.12 : 0); shoot(hands[k % 2].position.clone(), new THREE.Vector3(K.pos.x + Math.sin(a) * d, 0.5, K.pos.z + Math.cos(a) * d), { foe: true, speed: 13 / ease(), r: 0.42 }); } await wait(0.45 * ease()); } };
  const drop = (x: number, z: number, r: number, s: number) => { const w = warnCircle(x, z, r, s); void (async () => { await wait(s - 0.35); const o = new SnowGuy({ size: r * 1.5, tint: 0xd5ccff, feel: 'angry' }); o.leaves = false; at(o, x, z); await tween(0.35, (k) => { o.lift = 16 * (1 - k); }); o.remove(); w.kill(); burst({ x, y: 0.4, z }, 20, { v: 5, up: 5 }); sfx.splat(1.2); shake(0.15); if (dist2(kid.p.pos, { x, z }) < r * 0.95) hurt(1, { x, z }); })(); };
  const rain = async (n: number) => { if (kid.easy) n = 4; raise = 1.4; sfx.roar(); for (let i = 0; i < n && !dead(); i++) { const own = i % 2 === 0, a = rand(6.28), d = own ? rand(0.6) : rand(2.5, 6), x = clamp(kid.p.pos.x + kid.p.vel.x * 0.5 + Math.cos(a) * d, -13, 13), z = clamp(kid.p.pos.z + kid.p.vel.z * 0.5 + Math.sin(a) * d, -2.5, 13); drop(x, z, rand(1.5, 2.1), 1.25 * ease()); await wait(0.36 * ease()); } await wait(1.2); };
  const jump = async () => { if (dead()) return; K.feel = 'angry'; sfx.warn(); K.bump(9); await wait(0.5); if (dead()) return; jumping = true; handHide = true; sfx.throw(); await tween(0.45, (k) => { K.lift = k * k * 26; }); let x = kid.p.pos.x, z = Math.max(0, kid.p.pos.z); const s = 1.5 * ease(), w = warnCircle(x, z, 4.1, s + 0.75); const f = onTick(() => { x += (kid.p.pos.x - x) * 0.05; z += (Math.max(0, kid.p.pos.z) - z) * 0.05; const l = Math.hypot(x, z); if (l > 11) { x *= 11 / l; z *= 11 / l; } w.g.position.set(x, 0.06, z); }); await wait(s); f(); await wait(0.5); K.pos.x = x; K.pos.z = z; await tween(0.25, (k) => { K.lift = 26 * (1 - k); }); K.lift = 0; jumping = false; handHide = false; K.bump(10); shake(0.9); sfx.boom(); for (let i = 0; i < 4; i++) burst({ x: x + rand(-2, 2), y: 0.4, z: z + rand(-2, 2) }, 16, { v: 8, up: 5, size: 0.26 }); if (dist2(kid.p.pos, { x, z }) < 4.1) { if (!hurt(1, { x, z })) { /* dodged */ } } dizzy = 3.4; ui.bark(() => K.headPos().setY(K.size), 'Mir ist schwindelig …', 'I feel dizzy …', 2.6, 'hit'); await until(() => dizzy <= 0 || dead()); await hopHome(); };
  const hopHome = async () => { const x0 = K.pos.x, z0 = K.pos.z; await tween(0.7, (k) => { K.pos.x = x0 + (home.x - x0) * smooth(k); K.pos.z = z0 + (home.z - z0) * smooth(k); K.lift = Math.sin(k * Math.PI) * 5; }); K.lift = 0; K.bump(6); sfx.splat(1); };
  const sendMinis = async (n: number) => { if (kid.easy) n = 1; raise = 1; ui.bark(() => K.headPos().setY(K.size), 'Schnappt das Kind!', 'Get that child!', 1.5, 'bad'); for (let i = 0; i < n && !dead(); i++) { const g = new SnowGuy({ size: 0.9, tint: 0xe3dcff, feel: 'angry', hat: 10, pitch: 800 }); at(g, (i - (n - 1) / 2) * 4, -3.6); const m = { g, tg: { pos: g.pos, r: 0.6, y: 0.45, on: () => true, hit: () => killMini(m) } as Target }; targets.add(m.tg); minis.push(m); sfx.pop(); burst(g.pos, 8); await wait(0.35); } await wait(1.6 * ease()); };
  const sweep = async () => { raise = 2.4; sfx.roar(); ui.bark(() => K.headPos().setY(K.size), 'SCHNEESTURM!', 'BLIZZARD!', 1.6, 'bad'); await wait(0.9); for (let i = 0; i < (kid.easy ? 2 : 4) && !dead(); i++) { const gap = Math.atan2(kid.p.pos.x - K.pos.x, kid.p.pos.z - K.pos.z) + rand(-0.4, 0.4); for (let k = 0; k < 13; k++) { const a = (k - 6) * 0.17; if (Math.abs(a - gap) < (kid.easy ? 0.45 : 0.2)) continue; shoot(new THREE.Vector3(K.pos.x + Math.sin(a) * 3.4, 0.7, K.pos.z + Math.cos(a) * 3.4), new THREE.Vector3(K.pos.x + Math.sin(a) * 22, 0.5, K.pos.z + Math.cos(a) * 22), { foe: true, speed: 8.4 / ease(), r: 0.36, flat: true }); } sfx.throw(); await wait(1.25 * ease()); } };
  const plans = [[() => fan(3, 2), () => rain(5)], [() => fan(3, 2), jump, () => sendMinis(3), () => rain(7), jump], [() => fan(5, 2), jump, sweep, () => rain(8), () => sendMinis(4), jump]];
  kid.max = Math.max(5, kid.max); kid.onDown = () => { down = true; };
  while (phase < 3) {
    hp = [HP, HP * 2 / 3, HP / 3][phase]; stop = down = false; dizzy = 0; kid.hp = kid.max; ui.hearts(kid.hp, kid.max); ui.foe(t('Kaiser Klirr', 'Emperor Clink'), hp / HP); music('boss'); ui.quest(); void ui.title(...([['Runde 1', 'Round 1', 'Wirf, was das Zeug hält!', 'Throw everything you’ve got!'], ['Runde 2', 'Round 2', 'Achtung, er springt!', 'Watch out, he jumps!'], ['Runde 3', 'Round 3', 'Jetzt wird er richtig wütend!', 'Now he is really furious!']][phase] as [string, string, string, string]), 1.5); G.control = true; await wait(1.4);
    for (let i = 0; !dead(); i++) { await plans[phase][i % plans[phase].length](); if (!dead()) await wait(0.7 * ease()); }
    [...minis].forEach(killMini); await until(() => !jumping); if (K.pos.z > -8.5) await hopHome();
    if (down) { await retry(() => at(kid.p, 0, 9)); meter = 0.5; continue; }
    G.control = false; clearShots(); phase++; if (phase < 3) { K.feel = 'wow'; K.sizeTo = 6 + phase * 0.35; sfx.roar(); shake(0.6); burst(K.headPos(), 40, { v: 8, up: 6, size: 0.3 }); ui.bark(() => K.headPos().setY(K.size), ...([['GRRR! Das war nur das Aufwärmen!', 'GRRR! That was just the warm-up!'], ['Jetzt reicht’s mir aber!', 'That’s enough now!']][phase - 1] as [string, string]), 2, 'bad'); await wait(1.6); G.control = true; }
  }
  // --- the very last throw
  kid.onDown = null; targets.delete(tg); tick(); kid.tip = ''; ui.mega(-1); ui.prompt(); ui.hearts(0, 0); ui.foe(); K.feel = 'dizzy'; K.mat.emissiveIntensity = 0.16; me.look(K.pos); at(kid.p, 0, 6); kid.p.vel.set(0, 0, 0); kid.p.look(K.pos); music(''); shot.f = () => ({ x: 0, y: 3.2, z: -4, dist: 15, pitch: 0.2 });
  await wait(0.9); const pr = ui.el(`<div class="banner on"><b>${t('Letzter Wurf!', 'Last throw!')}</b><span>${input.touch ? '❄' : t('Leertaste', 'Space')}</span></div>`); input.clear(); if (ui.auto.on) await wait(0.5); else await until(() => input.eat('throw') || input.eat('act')); pr.remove(); kid.p.throwT = 0.25; sfx.throw(); G.slow = 0.35;
  await new Promise<void>((done) => shoot(kid.p.headPos(), K.pos.clone().setY(K.size * 0.95), { r: 0.3, speed: 10, passes: true, done })); G.slow = 1; shake(1); sfx.crack(); sfx.boom(); K.setHat(-1); const cr = new THREE.Group(); const hatOnly = hatModel(11); hatOnly.scale.setScalar(4); cr.add(hatOnly); scene.add(cr); const y0 = K.size * 0.95;
  void tween(1.6, (k) => { cr.position.set(k * 8, y0 + Math.sin(k * Math.PI) * 6 - k * (y0 - 0.5), -9 + k * 9); cr.rotation.set(k * 9, k * 4, k * 5); });
  handHide = true; K.feel = 'wow'; for (let i = 0; i < 10; i++) { K.sizeTo = 6.6 - i * 0.58; burst({ x: K.pos.x + rand(-2, 2), y: rand(1, 4), z: K.pos.z + 1 }, 16, { v: 6, up: 4, size: 0.28 }); sfx.splat(0.8); await wait(0.16); } K.sizeTo = 0.8; await wait(1); htick(); hands.forEach((h) => scene.remove(h));
  K.feel = 'sad'; K.rolls = true; await K.go(0, -2, 3); kid.p.look(K.pos); me.look(K.pos); shot.f = null; music('calm'); await walk(0, 0.8); K.look(kid.p.pos); K.yawTo = 0.3;
  await scene_(async () => {
    await ui.say(vo, 'Na los. Wirf mich. Wie alle anderen auch.', 'Go on. Throw me. Just like everybody else.'); await ui.say(VO.pal, 'Er ist ja ganz klein! Und er weint. Was machen wir jetzt?', 'He’s tiny! And he’s crying. What do we do now?');
    const a = await ui.ask(VO.kid, 'Was sagst du zu Klirr?', 'What do you say to Clink?', [['Wollen wir Freunde sein?', 'Shall we be friends?'], ['Es tut mir leid. Ab jetzt fragen wir euch!', 'I’m sorry. From now on we’ll ask you!'], ['Magst du mit uns spielen?', 'Would you like to play with us?']]); K.feel = 'wow';
    await ui.say(vo, ['Freunde? Mit MIR? Das hat mich noch nie jemand gefragt.', 'Ihr wollt uns … fragen? Das hat noch nie jemand gesagt.', 'Spielen? Und keiner muss geworfen werden, der nicht will?'][a], ['Friends? With ME? Nobody has ever asked me that.', 'You will … ask us? Nobody has ever said that.', 'Play? And nobody gets thrown who doesn’t want to?'][a]); K.feel = 'happy'; K.jump(6); sfx.grow();
    await ui.say(VO.pal, 'Abgemacht: Erst fragen, dann werfen! Und aus allen, die lieber stehen bleiben, bauen wir Schneemänner.', 'It’s a deal: ask first, then throw! And everyone who’d rather stand still becomes a snowman.'); await ui.say(vo, 'Na gut. Die Weltherrschaft ist abgesagt. Gibt es dort unten … Plätzchen?', 'All right. World domination is cancelled. Are there … cookies down there?'); await ui.fade(true);
  });
  scene.remove(cr); K.remove(); save.step = 7; store();
}

// ---- the party, the credits, and afterwards the valley is open to explore
export async function party() {
  enter('valley'); G.control = false; openGate(); for (const p of Object.values(folk)) p.visible = true; setMood('night', true); music('village'); const me = pal.g; pal.follow = false; me.size = me.sizeTo = 2; at(me, 0, 10.5); me.yaw = me.yawTo = 0; me.leaves = true; me.vel.set(0, 0, 0); ui.quest(); ui.hearts(0, 0); at(kid.p, 2.6, 13.2); kid.p.yaw = kid.p.yawTo = 0; kid.p.vel.set(0, 0, 0);
  at(folk.oma, -5.2, 13.5); at(folk.frack, 4.6, 12.2); at(folk.fips, -7.8, 13.4); const K = new SnowGuy({ size: 0.8, tint: 0xd5ccff, hat: 11, pitch: 300 }); at(K, 1, 14); const crowd = Array.from({ length: 12 }, (_, i) => new SnowGuy({ size: rand(0.6, 0.95), tint: pick([0xffffff, 0xe3dcff]), hat: pick([0, 1, 2, 5, 6, 7, 8, 9, 10]), pitch: 700 + i * 20 })); let time = 0, back = false;
  const off = onTick((dt) => { time += dt; crowd.forEach((g, i) => { const a = i / 12 * Math.PI * 2 + time * 0.35; const x = Math.cos(a) * 8.4, z = back ? 7.5 - Math.abs(Math.sin(a)) * 3 : 13 + Math.sin(a) * 5.2; g.vel.set(0, 0, 0); at(g, x, z); g.look({ x: x - Math.sin(a), z: z + Math.cos(a) }); g.rolls = false; if (Math.random() < 0.02) g.jump(rand(3, 5)); }); if (Math.random() < 0.02) pick([K, me]).jump(3.5); for (const p of [kid.p, ...Object.values(folk)]) if (p.cheer <= 0 && Math.random() < 0.006) p.cheer = 1.6; if (G.control || time < 3 ? Math.random() < dt * 0.12 : Math.random() < dt * 0.9) launch(rand(-16, 16), rand(-22, -8), rand(12, 18), undefined, 0.75); });
  shot.f = () => ({ x: -2.4 + Math.sin(time * 0.12) * 1.5, y: 3.1, z: 10, dist: 22, pitch: 0.2, yaw: Math.sin(time * 0.1) * 0.22 }); await ui.fade(false); await wait(1.2); await ui.title('Frieden im Tal!', 'Peace in the valley!', 'Erst fragen, dann werfen.', 'Ask first, then throw.', 3); const feast = buildParty(K); if (save.step < 8) { back = true; await feast.scene(); back = false; }
  if (save.step < 8) {
    const box = ui.el('<div class="credits"><div><h2></h2><p></p></div></div>'); const pages: [string, string, string, string][] = [['Aufstand der Schneebälle', 'Rise of the Snowballs', 'Danke fürs Spielen!', 'Thank you for playing!'], ['Idee und Geschichte', 'Idea and story', 'ein Kind, 9 Jahre alt,\nmit ein bisschen Hilfe vom Papa', 'a child, 9 years old,\nwith a little help from Dad'], ['Code, Figuren und Musik', 'Code, characters and music', 'Claude Opus 5.5 (KI).\nAlles ist mit Code gebaut.', 'Claude Opus 5.5 (AI).\nEverything is made of code.'], ['Goldflocken', 'Golden flakes', `Gefunden: ${save.stars.length} von ${STAR_MAX}`, `Found: ${save.stars.length} of ${STAR_MAX}`], ['Kein Schneeball wurde', 'No snowball was', 'ohne zu fragen geworfen.\n(Na ja. Fast keiner.)', 'thrown without asking.\n(Well. Almost none.)']];
    for (const p of pages) { box.querySelector('h2')!.textContent = t(p[0], p[1]); box.querySelector('p')!.textContent = t(p[2], p[3]); box.classList.add('on'); let s = 0; const o = onTick((dt) => { s += dt; }); await until(() => s > 4.6 || (s > 0.6 && input.eat('act'))); o(); box.classList.remove('on'); await wait(0.7); } box.remove(); save.step = 8; store();
  }
  shot.f = null; G.control = true; pal.follow = true; me.sizeTo = 1.1; placePal(); ui.showHud(true); feast.open();
  let calm = 0, had = save.stars.length; onTick((dt) => { // the arrow helps with the last golden flakes
    if (save.stars.length !== had) { had = save.stars.length; calm = 0; } calm += G.control ? dt : 0; const n = starHunt.next(); ui.goal.at = n && calm > 12 ? { x: n.x, y: n.y + 0.8, z: n.z } : null;
    if (n) ui.quest(t('Das Tal gehört euch!', 'The valley is yours!'), t('Findet alle Goldflocken! Dann gibt es eine große Überraschung.', 'Find all the golden flakes! Then there is a big surprise.')); else ui.quest(t('Alle Goldflocken!', 'All golden flakes!'), t('Zündet das große Feuerwerk, so oft ihr wollt: an der Kiste neben dem großen Baum.', 'Light the big fireworks as often as you like: at the crate next to the big tree.'));
  });
  await until(() => false); off();
}
