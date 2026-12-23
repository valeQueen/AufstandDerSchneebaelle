// Chapter 3: the snowball fight at the fort. Chapter 4: snowman against snowman on the ice.
import * as THREE from 'three';
import { G, angDamp, clamp, dist2, onTick, pick, rand, shake, tween, until, wait } from './core';
import { H, burst, setMood } from './gfx';
import { music, sfx } from './audio';
import { input } from './input';
import { SnowGuy, type Deco } from './snowguy';
import { save, store, t } from './save';
import { FORT_WALLS, PLACES } from './world';
import { VO, clearShots, dbg, heal, hurt, kid, pal, placePal, scene_, shoot, shot, targets, type Target } from './game';
import { folk } from './ch1';
import * as ui from './ui';

void hurt;
const at = (o: { pos: THREE.Vector3 }, x: number, z: number) => o.pos.set(x, H(x, z), z);
const OUCH: [string, string][] = [['Autsch!', 'Ouch!'], ['Platsch!', 'Splat!'], ['Menno!', 'Aww!'], ['Kalt!', 'Cold!'], ['Uff!', 'Oof!']], TAUNT: [string, string][] = [['Weltherrschaft!', 'World domination!'], ['Jetzt werfen WIR!', 'Now WE do the throwing!'], ['Nimm das!', 'Take that!'], ['Für den Kaiser!', 'For the emperor!'], ['Nie wieder platsch!', 'Never splat again!']];

export async function fort() {
  const c = PLACES.fort; setMood('noon'); music('village'); ui.quest(t('Die Schneeburg', 'The snow fort'), t('Geh mit {name} nach Nordwesten zur Burg der Rebellen.', 'Go north-west with {name}, to the rebels’ fort.'));
  ui.goal.at = { x: c.x + 5, y: 2, z: c.z + 11 }; await until(() => G.control && dist2(kid.p.pos, { x: c.x + 4, z: c.z + 9 }) < 7); ui.goal.at = null;
  const boss = new SnowGuy({ size: 1.5, tint: 0xd9d2ff, feel: 'angry', hat: 10, pitch: 300 }); at(boss, c.x, c.z - 9.6); boss.yawTo = 0;
  const vo = VO.foe('General Graupel', 'General Sleet', 290, boss);
  await scene_(async () => {
    await ui.title('Kapitel 3', 'Chapter 3', 'Die große Schneeballschlacht', 'The great snowball fight', 2);
    await ui.say(vo, 'HALT! Hier ist die Burg der freien Schneebälle! Jahrelang habt ihr uns geworfen. Heute werfen WIR!', 'HALT! This is the fort of the free snowballs! For years you threw us. Today WE do the throwing!');
    await ui.say(VO.pal, 'Versteck dich hinter den Mauern! Wenn sie auftauchen: werfen! Ich helfe dir.', 'Hide behind the walls! When they pop up: throw! I’ll help you.');
    pal.follow = false; void pal.g.go(c.x - 7.6, c.z + 6.5, 6);
  });
  kid.easy = false; boss.visible = false; kid.limit = (p) => { const dx = p.x - c.x, dz = p.z - c.z; p.x = c.x + clamp(dx, -8.6, 8.6); p.z = c.z + clamp(dz, 0.4, 11); };
  shot.f = () => ({ x: c.x + (kid.p.pos.x - c.x) * 0.5, y: 0.5, z: c.z + 0.6 + (kid.p.pos.z - c.z - 3) * 0.55, dist: 22.5, pitch: 0.82 }); kid.max = Math.max(5, kid.max);
  for (let wave = 0; wave < 3; wave++) while (!(await fight(wave, boss))) { await retry(() => { at(kid.p, c.x, c.z + 8.5); }); }
  kid.limit = null; music('village'); clearShots(); ui.hearts(0, 0);
  await scene_(async () => {
    shot.f = null; kid.p.cheer = 2; pal.g.wave = 3; sfx.win(); await ui.title('Gewonnen!', 'Victory!', '', '', 1.4); boss.visible = true; boss.feel = 'sad'; at(boss, c.x, c.z - 1.6); at(kid.p, c.x, c.z + 2.4); kid.p.look(boss.pos); boss.look(kid.p.pos);
    await ui.say(vo, 'Wir ergeben uns! Puh. Ehrlich gesagt … das hat Spaß gemacht. So von beiden Seiten.', 'We surrender! Phew. To be honest … that was fun. With both sides throwing.');
    await ui.say(VO.pal, 'Siehst du? Mitspielen ist besser als beherrschen. Kommt, rollt mit mir!', 'See? Playing together beats ruling. Come on, roll with me!');
    boss.feel = 'happy'; await boss.go(pal.g.pos.x, pal.g.pos.z, 8, 0.9); boss.remove(); pal.g.grow(0.92); await wait(1);
    await ui.say(VO.pal, 'Boah, bin ich schwer geworden! Im Osten, auf dem See, warten Klirrs stärkste Schneemänner. Jetzt bin ICH dran!', 'Whoa, I got heavy! In the east, on the lake, Clink’s strongest snowmen are waiting. Now it’s MY turn!');
  });
  pal.follow = true; save.step = 4; store();
}
/** after a defeat: back on your feet with one more heart, and from now on gentle */
export async function retry(place: () => void) {
  G.control = false; clearShots(); sfx.lose(); kid.p.stun = 1; kid.easy = true; await ui.title('Uff! Noch mal!', 'Oof! Once more!', 'Jetzt beschützt dich {name}!', '{name} will protect you now!', 2.2); await ui.fade(true, 0.3);
  place(); kid.p.vel.set(0, 0, 0); kid.max = Math.min(9, kid.max + 1); kid.hp = kid.max; kid.safe = 2; ui.hearts(kid.hp, kid.max); await ui.fade(false, 0.3);
}
interface Foe { g: SnowGuy; hp: number; t: number; st: 'hide' | 'up' | 'move' | 'out'; spot: number; tg: Target }
async function fight(wave: number, chief: SnowGuy) {
  const c = PLACES.fort, spots = FORT_WALLS.slice(3).flatMap(([x, z, w]) => [-0.28, 0.28].map((k) => ({ x: c.x + x + k * w, z: c.z + z - 0.95 }))), total = [4, 7, 8][wave], atOnce = kid.easy ? 2 : [2, 3, 4][wave], foes: Foe[] = []; let made = 0, out = 0; const slow = 1 + (kid.max - 5) * 0.12 + (kid.easy ? 0.9 : 0);
  kid.hp = kid.max; ui.hearts(kid.hp, kid.max); let down = false; kid.onDown = () => { down = true; }; G.control = false; music('battle');
  await ui.title(`Welle ${wave + 1}`, `Wave ${wave + 1}`, ...(wave === 2 ? ['General Graupel greift ein!', 'General Sleet joins in!'] : ['Wirf sie alle ab!', 'Hit them all!']) as [string, string], 1.3); G.control = true;
  const free = () => { const u = new Set(foes.filter((f) => f.st !== 'out').map((f) => f.spot)); return pick(spots.map((_, i) => i).filter((i) => !u.has(i))); }, all = total + (wave === 2 ? 1 : 0);
  const add = (g: SnowGuy, hp: number) => { const s = free(), f: Foe = { g, hp, t: rand(0.6, 1.8), st: 'move', spot: s, tg: null as unknown as Target }; f.tg = { pos: g.pos, r: g.radius + 0.12, y: g.radius, on: () => f.st !== 'out', hit: (d) => { f.hp -= d; g.bump(7); g.feel = 'dizzy'; sfx.pop(); ui.bark(() => g.headPos(), ...pick(OUCH), 0.7, 'hit'); f.t = 1; f.st = 'move'; if (f.hp <= 0) { f.st = 'out'; out++; targets.delete(f.tg); void leave(f); } } }; targets.add(f.tg); foes.push(f); return f; };
  const leave = async (f: Foe) => { const g = f.g; if (g === chief) { g.visible = false; burst(g.pos, 30, { v: 5 }); return; } g.feel = 'dizzy'; await g.go(pal.g.pos.x, pal.g.pos.z - 0.5, 9, 0.9); if (!g.gone) { g.remove(); pal.g.bump(3); burst(pal.g.pos, 8); sfx.pop(); } };
  if (wave === 2) { at(chief, c.x, c.z - 9); chief.visible = true; add(chief, kid.easy ? 3 : 6); }
  let spawn = 0.2, help = 2; const info = () => ui.quest(t('Schneeballschlacht!', 'Snowball fight!'), t(`Getroffen: ${out}/${all}`, `Hit: ${out}/${all}`));
  const off = onTick((dt) => {
    info(); if (down) return; spawn -= dt; help -= dt;
    if (spawn <= 0 && made < total && foes.filter((f) => f.st !== 'out').length < atOnce + (wave === 2 ? 1 : 0)) { spawn = 0.7; made++; const g = new SnowGuy({ size: rand(0.85, 1.05), tint: 0xe3dcff, feel: 'angry', hat: pick([10, 1, 2, 7]), pitch: rand(650, 900) }); at(g, c.x + rand(-5, 5), c.z - 11.5); add(g, 1); }
    if (help <= 0) { help = rand(2.4, 3.6); const a = foes.filter((f) => f.st === 'up'); if (a.length && pal.g.vel.length() < 0.5) { const f = pick(a); pal.g.look(f.g.pos); pal.g.bump(4); shoot(pal.g.headPos(), f.g.pos.clone().setY(f.g.pos.y + 0.6), { r: 0.28 }); sfx.throw(); } }
    for (const f of foes) { if (f.st === 'out') continue; const g = f.g, s = spots[f.spot]; f.t -= dt;
      if (f.st === 'move') { const dx = s.x - g.pos.x, dz = s.z - g.pos.z, d = Math.hypot(dx, dz); if (d > 0.2) { const v = Math.min(5, d * 6); g.vel.set(dx / d * v, 0, dz / d * v); g.pos.x += g.vel.x * dt; g.pos.z += g.vel.z * dt; g.look(s); } else { g.vel.set(0, 0, 0); g.look(kid.p.pos); if (f.t <= 0) { f.st = 'up'; f.t = 0.75 * slow; g.feel = 'angry'; g.jump(7.5); if (Math.random() < 0.3) ui.bark(() => g.headPos(), ...pick(TAUNT), 1.3, 'bad'); } } }
      else if (f.st === 'up' && f.t <= 0) { const n = g === chief && !kid.easy ? 3 : 1; for (let i = 0; i < n; i++) { const tx = kid.p.pos.x + kid.p.vel.x * 0.35 + (i - (n - 1) / 2) * 2.2, tz = kid.p.pos.z + kid.p.vel.z * 0.3; shoot(g.headPos(), new THREE.Vector3(tx, 0.7, tz), { foe: true, speed: 10.5 / Math.sqrt(slow), r: g === chief ? 0.36 : 0.26 }); } sfx.throw(); g.bump(4); f.st = 'move'; f.t = rand(1.4, 2.8) * slow; if (Math.random() < 0.6) f.spot = free() ?? f.spot; } }
  });
  await until(() => down || out >= all); off(); kid.onDown = null; if (!down) { await wait(0.8); heal(1); }
  for (const f of foes) { targets.delete(f.tg); if (f.g !== chief && !f.g.gone && down) f.g.remove(); } if (down) chief.visible = false; return !down;
}

// ---- chapter 4: two snowmen on a floe, whoever falls into the water loses
const RIVALS: { name: [string, string]; deco: Deco; size: number; tint: number; mass: number; speed: number; rest: number; say: [string, string]; bye: [string, string]; pitch: number }[] = [
  { name: ['Wackel-Willi', 'Wobbly Willy'], deco: { hat: 2, nose: 1, eyes: 1, scarf: 3, arms: 0, buttons: 1 }, size: 0.78, tint: 0xe6f2ff, mass: 0.8, speed: 5, rest: 1.7, say: ['Ich b-b-bin gar nicht wackelig! Komm nur her!', 'I’m n-n-not wobbly at all! Come on!'], bye: ['Huch! Nass!', 'Eek! Wet!'], pitch: 560 },
  { name: ['Kantige Kordula', 'Crusty Cordelia'], deco: { hat: 4, nose: 2, eyes: 2, scarf: 5, arms: 2, buttons: 3 }, size: 0.92, tint: 0xf1e2ff, mass: 1, speed: 6, rest: 1.25, say: ['Ich habe schon zwölf Schneemänner versenkt. Du wirst Nummer dreizehn, Schätzchen.', 'I have sunk twelve snowmen. You will be number thirteen, sweetie.'], bye: ['Meine Sonnenbrille!', 'My sunglasses!'], pitch: 430 },
  { name: ['Eisen-Egon', 'Iron Igor'], deco: { hat: 10, nose: 0, eyes: 0, scarf: 4, arms: 1, buttons: 0 }, size: 1.12, tint: 0xcfd6f6, mass: 1.3, speed: 6.6, rest: 1, say: ['EGON GROSS. EGON STARK. EGON … hat heute noch nichts gefrühstückt.', 'IGOR BIG. IGOR STRONG. IGOR … has not had breakfast yet.'], bye: ['EGON … SCHWIMMEN?', 'IGOR … SWIM?'], pitch: 210 },
];
export async function sumo() {
  const c = PLACES.lake, ring = 8.75; setMood('gold'); music('village'); ui.quest(t('Schneemann gegen Schneemann', 'Snowman against snowman'), t('Geh mit {name} zum See im Osten.', 'Go with {name} to the lake in the east.'));
  ui.goal.at = { x: 27, y: 2, z: c.z }; await until(() => G.control && dist2(kid.p.pos, { x: 26.5, z: c.z }) < 4.5); ui.goal.at = null; const me = pal.g;
  await scene_(async () => { await ui.title('Kapitel 4', 'Chapter 4', 'Schneemann gegen Schneemann', 'Snowman against snowman', 2); await ui.say(VO.pal, 'Das ist ihre Eisscholle. Wer ins Wasser fällt, hat verloren. Du steuerst mich, ja? Wir schaffen das!', 'That is their ice floe. Whoever falls into the water loses. You steer me, all right? We can do this!'); await ui.fade(true); });
  G.control = false; kid.frozen = true; pal.follow = false; at(kid.p, c.x - 15.2, c.z + 8); kid.p.look(c); at(folk.fips, c.x - 14, c.z + 9.6); folk.fips.look(c); at(folk.oma, c.x - 16.4, c.z + 6.2); folk.oma.look(c); me.leaves = false;
  const wide = () => ({ x: c.x, y: 0, z: c.z + 0.5, dist: 25, pitch: 0.8 }); shot.f = wide; let lost = 0;
  for (let n = 0; n < 3; n++) {
    const R = RIVALS[n], f = new SnowGuy({ size: R.size, tint: R.tint, feel: 'angry', man: true, deco: R.deco, pitch: R.pitch }), vo = VO.foe(...R.name, R.pitch, f); f.leaves = false; let first = true;
    for (;;) {
      const a = { g: me, v: new THREE.Vector3(), mass: 1 + me.size * 0.1 + (lost ? 0.7 : 0), dash: 0, cd: 0, charge: 0 }, b = { g: f, v: new THREE.Vector3(), mass: R.mass, dash: 0, cd: 0, charge: 0 };
      for (const [o, x] of [[a, -4.5], [b, 4.5]] as const) { o.g.visible = true; o.g.lift = 0.3; o.g.air = 0; at(o.g, c.x + x, c.z); o.g.vel.set(0, 0, 0); o.g.yaw = o.g.yawTo = x < 0 ? 1.2 : -1.2; o.g.lean = 0; } f.feel = 'angry'; me.feel = 'happy'; await ui.fade(false, 0.35); music('sumo');
      if (first) { const old = wide; shot.f = () => ({ x: c.x + 4, y: 1.6, z: c.z, dist: 8.5, pitch: 0.25 }); await ui.say(vo, ...R.say); shot.f = old; first = false; }
      ui.quest(t(`Kampf ${n + 1} von 3: ${R.name[0]}`, `Fight ${n + 1} of 3: ${R.name[1]}`), t(`Schieb ihn vom Eis! ${input.touch ? '❄' : 'Leertaste'}: Rammstoß`, `Push the rival off the ice! ${input.touch ? '❄' : 'Space'}: ram`)); await ui.title('Fertig?', 'Ready?', '', '', 0.7); sfx.warn(); void ui.title('LOS!', 'GO!', '', '', 0.5); G.control = true; input.clear();
      dbg.rival = b; let over: 'won' | 'lost' | null = null, rest = R.rest + (lost ? 1.2 : 0), dir = new THREE.Vector3(), aim = 0; const rel = new THREE.Vector3();
      const off = onTick((dt) => {
        if (over || !G.control) return; a.cd -= dt; a.dash -= dt; b.dash -= dt; ui.mega(clamp(1 - a.cd / 1.1), t('Rammstoß', 'Ram'));
        a.v.x += input.x * 21 * dt; a.v.z += input.z * 21 * dt; if (Math.hypot(input.x, input.z) > 0.2) { me.yawTo = Math.atan2(input.x, input.z); }
        if ((input.eat('throw') || input.eat('dodge')) && a.cd <= 0) { a.cd = 1.1; a.dash = 0.4; let x = input.x, z = input.z; if (Math.hypot(x, z) < 0.3) { x = f.pos.x - me.pos.x; z = f.pos.z - me.pos.z; } const l = Math.hypot(x, z) || 1; a.v.x += x / l * 10.5; a.v.z += z / l * 10.5; sfx.dodge(); burst(me.pos, 12); } input.aim = null;
        // the rival: creeps closer, winds up (you can see it), rams, then needs a breather
        rest -= dt; rel.set(me.pos.x - f.pos.x, 0, me.pos.z - f.pos.z); const d = rel.length() || 1; const fx = f.pos.x - c.x, fz = f.pos.z - c.z, edge = Math.hypot(fx, fz);
        if (b.charge > 0) { b.charge -= dt; aim = angDamp(aim, Math.atan2(rel.x, rel.z), 2.2, dt); f.yawTo = aim; f.lean = -0.22; b.v.multiplyScalar(Math.exp(-4 * dt)); if (Math.random() < 0.4) burst({ x: f.pos.x, y: 0.5, z: f.pos.z }, 1); if (b.charge <= 0) { const p = (9.2 + n * 1.4) * (lost ? 0.6 : 1); dir.set(Math.sin(aim), 0, Math.cos(aim)); b.v.addScaledVector(dir, p); b.dash = 0.45; f.lean = 0.2; sfx.dodge(); rest = R.rest + (lost ? 1.2 : 0) + rand(0.6); } }
        else { f.lean = b.dash > 0 ? 0.2 : 0; if (rest <= 0 && d < 8) { b.charge = 0.75 - n * 0.08 + (lost ? 0.4 : 0); aim = Math.atan2(rel.x, rel.z); sfx.warn(); ui.bark(() => f.headPos(), 'Grrr!', 'Grrr!', 0.7, 'bad'); } else { const s = R.speed * 1.25; b.v.x += rel.x / d * s * dt; b.v.z += rel.z / d * s * dt; if (edge > 5.4) { b.v.x -= fx / edge * 8 * dt; b.v.z -= fz / edge * 8 * dt; } f.yawTo = Math.atan2(rel.x, rel.z); } }
        for (const o of [a, b]) { o.v.multiplyScalar(Math.exp(-(o === a ? 2.1 : 1.9) * dt)); o.g.vel.copy(o.v); o.g.pos.x += o.v.x * dt; o.g.pos.z += o.v.z * dt; }
        const need = me.radius + f.radius; rel.set(f.pos.x - me.pos.x, 0, f.pos.z - me.pos.z); const e = rel.length() || 1;
        if (e < need) { rel.divideScalar(e); const over2 = need - e; me.pos.addScaledVector(rel, -over2 / 2); f.pos.addScaledVector(rel, over2 / 2); const vr = (a.v.x - b.v.x) * rel.x + (a.v.z - b.v.z) * rel.z; if (vr > 0) { const ma = a.mass * (a.dash > 0 ? 2.4 : 1), mb = b.mass * (b.dash > 0 ? 2 : 1), j = 1.75 * vr / (1 / ma + 1 / mb); a.v.addScaledVector(rel, -j / ma); b.v.addScaledVector(rel, j / mb); if (vr > 3) { sfx.boom(); shake(Math.min(0.4, vr * 0.03)); burst({ x: me.pos.x + rel.x * me.radius, y: 1.3, z: me.pos.z + rel.z * me.radius }, 18, { v: 5 }); me.bump(5); f.bump(5); if (b.charge > 0 && a.dash > 0) { b.charge = 0; rest = 1.4; ui.bark(() => f.headPos(), 'Uff!', 'Oof!', 0.8, 'hit'); } } } }
        // after a defeat the friend holds on to the edge and cannot fall in any more
        const mx = me.pos.x - c.x, mz = me.pos.z - c.z, me2 = Math.hypot(mx, mz); if (lost && me2 > ring - 0.5) { me.pos.x = c.x + mx / me2 * (ring - 0.5); me.pos.z = c.z + mz / me2 * (ring - 0.5); const out = (a.v.x * mx + a.v.z * mz) / me2; if (out > 0) { a.v.x -= 1.5 * out * mx / me2; a.v.z -= 1.5 * out * mz / me2; if (out > 2) ui.bark(() => me.headPos(), 'Ich halt mich fest!', 'I’m holding on!', 1); } }
        if (Math.hypot(f.pos.x - c.x, f.pos.z - c.z) > ring) over = 'won'; else if (Math.hypot(me.pos.x - c.x, me.pos.z - c.z) > ring) over = 'lost';
      });
      await until(() => !!over); off(); G.control = false; ui.mega(-1); const g = over === 'won' ? f : me, v = (over === 'won' ? b : a).v; g.feel = 'wow'; if (over === 'won') ui.bark(() => f.headPos(), ...R.bye, 1.4, 'hit');
      const l = v.length() || 1, vx = v.x / l * 4.5, vz = v.z / l * 4.5; await tween(0.7, (k) => { g.pos.x += vx * 0.016; g.pos.z += vz * 0.016; g.lift = 0.3 + Math.sin(k * Math.PI) * 1 - k * k * 3.4; g.lean = k; }); sfx.splash(); burst({ x: g.pos.x, y: 0.3, z: g.pos.z }, 50, { color: [0x7ec8ff, 0xffffff], v: 5, up: 8, size: 0.2 }); g.visible = false;
      if (over === 'won') { me.vel.set(0, 0, 0); me.wave = 3; kid.p.cheer = folk.fips.cheer = folk.oma.cheer = 2.5; sfx.win(); await ui.title('Platsch!', 'Splash!', '', '', 1.5); f.remove(); me.grow([1, 1.08, 1.2][n]); await wait(0.9); break; }
      lost++; sfx.lose(); await ui.title('Noch mal!', 'Once more!', 'Jetzt hält sich {name} am Eis fest!', 'Now {name} holds on to the ice!', 2.2); await ui.fade(true, 0.3); me.visible = true;
    }
  }
  music('village'); await ui.fade(true); shot.f = null; kid.frozen = false; me.lift = 0; me.lean = 0; me.leaves = true; at(kid.p, 25.5, c.z + 1); pal.follow = true; pal.side = -1; placePal(); await ui.fade(false); pal.side = 1; void save;
  await scene_(async () => { await ui.say(VO.pal, 'Schau mich an! Ich bin riesig! Jetzt breche ich sogar durch das Eistor im Norden. Dahinter wohnt Kaiser Klirr!', 'Look at me! I’m huge! Now I can even smash the ice gate in the north. Emperor Clink lives behind it!'); });
  save.step = 5; store();
}
