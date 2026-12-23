// Chapter 1: the snowball on the ground, and three spies in disguise. Chapter 2: the snowman contest.
import * as THREE from 'three';
import { G, clamp, dist2, onTick, rand, scene, smooth, tween, until, wait } from './core';
import { Builder, H, K as SK, burst, setMood, trace } from './gfx';
import { music, sfx } from './audio';
import { input } from './input';
import { Person } from './people';
import { DECO_COUNT, SCARFS, SnowGuy, type Deco } from './snowguy';
import { save, store, t } from './save';
import { PLACES } from './world';
import { VO, dbg, kid, newKid, pal, placePal, scene_, shot, targets, walk, type Target } from './game';
import * as ui from './ui';

const at = (o: { pos: THREE.Vector3 }, x: number, z: number) => o.pos.set(x, H(x, z), z);
export const folk = {} as Record<'oma' | 'frack' | 'fips', Person>;
export function buildFolk() {
  folk.oma = Person.grandma(); folk.frack = Person.penguin(); folk.fips = Person.fox();
  at(folk.oma, -8.5, 33.5); at(folk.frack, 4.2, 5.5); at(folk.fips, -3.5, 12.5); VO.oma.who = folk.oma; VO.frack.who = folk.frack; VO.fips.who = folk.fips;
  for (const p of Object.values(folk)) p.yaw = p.yawTo = 0.2;
}

export async function intro() {
  setMood('morning', true); music('calm'); const b = PLACES.ball; pal.follow = false; pal.g.setMan(false); pal.g.sizeTo = pal.g.size = 0.62; at(pal.g, b.x, b.z); pal.g.feel = 'sad';
  ui.quest(t('Ein neuer Wintertag', 'A new winter day'), t(input.touch ? 'Lauf los: links auf den Bildschirm drücken und ziehen.' : 'Lauf los: mit WASD oder den Pfeiltasten.', input.touch ? 'Walk: press and drag on the left side.' : 'Walk with WASD or the arrow keys.'));
  await ui.title('Aufstand der Schneebälle', 'Rise of the Snowballs', 'Kapitel 1: Psst! Hier unten!', 'Chapter 1: Psst! Down here!', 2.4); G.control = true;
  const off = onTick(() => { if (Math.random() < 0.006) ui.bark(() => pal.g.headPos(), 'Psst! Hier unten!', 'Psst! Down here!', 1.8); });
  ui.bark(() => pal.g.headPos(), 'Psst! Hier unten!', 'Psst! Down here!', 2.5); ui.goal.at = pal.g.headPos().clone();
  await until(() => dist2(kid.p.pos, pal.g.pos) < 3); off(); ui.goal.at = null;
  await scene_(async () => {
    await walk(b.x - 1.5, b.z + 0.7); kid.p.look(pal.g.pos); pal.g.yawTo = -0.25; pal.g.feel = 'wow'; pal.g.jump(5); sfx.pop();
    await ui.say(VO.pal, 'He, du! Ja, du da oben! Nicht erschrecken. Und bitte, bitte nicht werfen!', 'Hey, you! Yes, you up there! Don’t be scared. And please, please don’t throw me!');
    await ui.say(VO.kid, 'Ein Schneeball, der redet?!', 'A snowball that talks?!'); pal.g.feel = 'sad';
    await ui.say(VO.pal, 'Ich brauche deine Hilfe! Die anderen Schneebälle machen einen Aufstand. Sie wollen die WELTHERRSCHAFT!', 'I need your help! The other snowballs are rebelling. They want to RULE THE WORLD!');
    await ui.say(VO.kid, 'Aber warum denn das?', 'But why would they?');
    await ui.say(VO.pal, 'Weil die Menschen uns immer nur herumwerfen! Formen, werfen, platsch. Niemand fragt, ob wir das mögen.', 'Because humans only ever throw us around! Squeeze, throw, splat. Nobody asks if we like it.');
    await ui.say(VO.pal, 'Jetzt sammelt Kaiser Klirr alle Schneebälle um sich. Wir müssen sie finden und aufhalten, du und ich!', 'Now Emperor Clink is gathering all the snowballs. We have to find them and stop them, you and me!');
    const names: [string, string][] = [['Kulli', 'Rolly'], ['Flocke', 'Flake'], ['Schneefried', 'Snowbert'], ['Knödel', 'Dumpling']], i = await ui.ask(VO.pal, 'Ich habe noch nicht mal einen Namen. Wie soll ich heißen?', 'I don’t even have a name. What will you call me?', [...names, ['Eigener Name …', 'My own name …']]);
    save.name = i < 4 ? t(...names[i]) : await ownName(t(...names[0])); store(); pal.g.feel = 'happy'; pal.g.jump(6); sfx.grow();
    await ui.say(VO.pal, '{name}! Das klingt stark! Also los: Drei Spione von Klirr verstecken sich hier im Tal. Sie sind verkleidet!', '{name}! That sounds strong! Let’s go: three of Clink’s spies are hiding in this valley. They are in disguise!');
    await ui.say(VO.pal, 'Wirf sie mit Schneebällen ab! Keine Sorge, das sind meine Cousins. Die fliegen für ihr Leben gern und melden sich freiwillig.', 'Hit them with snowballs! Don’t worry, those are my cousins. They love flying, they all volunteered.');
  });
  pal.follow = true; save.step = 1; store();
}
async function ownName(fallback: string) {
  const box = ui.el(`<div class="screen mid"><div class="card"><h2>${t('Wie heißt der Schneeball?', 'What is the snowball called?')}</h2><div class="side" style="position:static;transform:none;width:auto;border:0;padding:0"><input type="text" maxlength="12"><button class="ok">OK</button></div></div></div>`);
  const i = box.querySelector('input')!; i.focus(); let done = false, n = ''; const ok = () => { if (!done) { done = true; n = i.value.replace(/[<>&{}]/g, '').trim(); } }; box.querySelector('button')!.addEventListener('click', ok); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
  await until(() => done); box.remove(); input.clear(); return n || fallback;
}

// ---- the three spies
interface Spy { x: number; z: number; hat: number; hp: number; hint: [string, string]; name: [string, string]; found: [string, string]; lines: [string, string][]; loop: [number, number][] }
const SPIES: Spy[] = [
  { x: -12.2, z: 29.8, hat: 7, hp: 2, name: ['Spion Blumentopf', 'Spy Flowerpot'], hint: ['Ein Blumentopf, der blinzelt? Hinter Oma Hildes Haus!', 'A flowerpot that blinks? Behind Granny Hilda’s house!'], found: ['Äh … ich bin ein Blumentopf!', 'Er … I’m a flowerpot!'], lines: [['Na gut, erwischt. Ich wollte doch nur mal im Garten stehen. Wie eine Blume. Die wirft keiner.', 'Fine, you got me. I just wanted to stand in a garden. Like a flower. Nobody throws those.']], loop: [[-13, 31], [-4, 31], [4, 30], [3, 22], [-4, 20], [-5, 29]] },
  { x: 14.5, z: 1.5, hat: 9, hp: 2, name: ['Spion Geschenk', 'Spy Present'], hint: ['Wer lässt denn ein Geschenk neben einem Haus liegen? Im Dorf!', 'Who leaves a present next to a house? In the village!'], found: ['Nicht auspacken! Nicht auspacken!', 'Don’t unwrap me! Don’t unwrap me!'], lines: [['Ein Geschenk machen alle vorsichtig auf. Mit so einer Schleife wollte ich auch mal vorsichtig behandelt werden.', 'Everybody opens a present gently. With a bow like this I wanted to be treated gently, too.']], loop: [[13, 3], [8, 7.5], [2, 9], [-3, 6.5], [-2.5, 3], [3, 3.3], [9, 1.2]] },
  { x: -33, z: 14, hat: 8, hp: 3, name: ['Spion Fliegenpilz', 'Spy Toadstool'], hint: ['Pilze wachsen nicht im Winter! Such im Wald, im Westen.', 'Mushrooms don’t grow in winter! Search the forest in the west.'], found: ['Pilze! Giftig! Geh weg!', 'Mushroom! Poisonous! Go away!'], lines: [['Ich gebe auf! Im Wald ist es sowieso langweilig. Die Eichhörnchen bewerfen mich mit Nüssen. MICH!', 'I give up! The forest is boring anyway. The squirrels throw nuts at me. At ME!'], ['Aber Klirr wird nicht aufgeben. Er sitzt oben auf dem Berg und wird immer größer!', 'But Clink won’t give up. He sits on top of the mountain and grows and grows!']], loop: [[-33, 13], [-27, 12.5], [-22, 13], [-24, 10], [-30, 10.5], [-36, 11]] },
];
export async function spies() {
  music('village'); let left = 0; const all = SPIES.map((_, i) => i), bonus = [0.74, 0.86, 1]; const q = (hint = '') => ui.quest(t(`Finde die Spione: ${left}/3`, `Find the spies: ${left}/3`), hint || t(`${input.touch ? '❄' : 'Leertaste oder Klick'}: Schneeball werfen`, `${input.touch ? '❄' : 'Space or click'}: throw a snowball`));
  q(); let time = 0; const open = new Set(all);
  const off = onTick((dt) => { if (!G.control) return; time += dt; if (!chase) { const n = [...open].sort((a, b) => dist2(SPIES[a], kid.p.pos) - dist2(SPIES[b], kid.p.pos))[0]; if (n === undefined) return; const d = dist2(SPIES[n], kid.p.pos); if (time > 9) q(t(...SPIES[n].hint)); ui.goal.at = time > 24 && d > 6 ? { x: SPIES[n].x, y: H(SPIES[n].x, SPIES[n].z) + 1.6, z: SPIES[n].z } : null; } });
  let chase = false;
  await Promise.all(all.map(async (i) => {
    const s = SPIES[i], g = new SnowGuy({ size: 0.78, tint: 0xe7e2ff, feel: 'sleep', hat: s.hat, pitch: 760 + i * 90 }); at(g, s.x, s.z); g.yaw = g.yawTo = 0.3; g.rolls = false;
    await until(() => !busyChase() && G.control && dist2(kid.p.pos, g.pos) < 5.2); chase = true; ui.goal.at = null;
    g.feel = 'wow'; g.jump(6); sfx.pop(); ui.bark(() => g.headPos(), ...s.found, 2); await wait(0.5); g.feel = 'angry'; g.rolls = true;
    let hp = s.hp, k = 0, caught = false, stun = 0; q(t('Schnapp ihn dir! Wirf ihn ab oder fang ihn!', 'Get him! Hit him or catch him!'));
    const tg: Target = { pos: g.pos, r: 0.6, y: 0.4, on: () => !caught, hit: () => { hp--; stun = 0.7; g.feel = 'dizzy'; g.bump(6); sfx.pop(); ui.bark(() => g.headPos(), hp > 0 ? 'Autsch!' : 'Uff!', hp > 0 ? 'Ouch!' : 'Oof!', 0.8, 'hit'); } }; targets.add(tg);
    const run = onTick((dt) => { if (!G.control) { g.vel.set(0, 0, 0); return; } stun -= dt; ui.goal.at = g.headPos().clone(); if (stun > 0) { g.vel.multiplyScalar(0.8); return; } g.feel = 'angry'; const [x, z] = s.loop[k % s.loop.length], dx = x - g.pos.x, dz = z - g.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) k++; const near = dist2(kid.p.pos, g.pos), v = clamp(7.2 - near * 0.42, 2.6, 5.3); g.vel.set(dx / (d || 1) * v, 0, dz / (d || 1) * v); g.pos.x += g.vel.x * dt; g.pos.z += g.vel.z * dt; g.look({ x, z }); });
    await until(() => G.control && (hp <= 0 || dist2(kid.p.pos, g.pos) < 0.95)); caught = true; run(); targets.delete(tg); g.vel.set(0, 0, 0); ui.goal.at = null;
    await scene_(async () => {
      g.feel = 'dizzy'; await wait(0.7); g.feel = 'sad'; g.look({ x: kid.p.pos.x * 0.4 + g.pos.x * 0.6, z: g.pos.z + 4 }); kid.p.look(g.pos); const vo = VO.foe(...s.name, 780 + i * 80, g);
      for (const l of s.lines) await ui.say(vo, ...l);
      if (i === 0 || left === 0) await ui.say(VO.pal, 'Komm zu mir, Cousin! Zusammen sind wir größer.', 'Join me, cousin! Together we are bigger.');
      g.feel = 'happy'; const p = pal.g.pos; await g.go(p.x, p.z, 6, 0.5); g.remove(); pal.g.grow(bonus[left]); left++; await wait(0.8);
      if (left === 1) await ui.say(VO.pal, 'Hui! Hast du das gesehen? Ich bin gewachsen!', 'Whoa! Did you see that? I grew!');
    });
    open.delete(i); chase = false; time = 0; q();
  })); off();
  function busyChase() { return chase; }
  ui.goal.at = null; save.step = 2; store();
}

// ---- chapter 2: the contest
const GOALS = [{ size: 1.02, band: 0.13, de: 'Rolle die große Kugel für unten!', en: 'Roll the big ball for the bottom!' }, { size: 0.72, band: 0.11, de: 'Und jetzt die mittlere Kugel für den Bauch!', en: 'Now the middle ball for the belly!' }];
export async function contest() {
  const c = PLACES.contest, F = 9.4; setMood('noon'); music('village'); ui.quest(t('Schneemann-Wettbewerb', 'Snowman contest'), t('Bürgermeister Frack ruft! Geh zum Dorfplatz.', 'Mayor Tuxedo is calling! Go to the village square.')); ui.goal.at = folk.frack.headPos();
  let go = false; const off = onTick(() => { if (!go && G.control && dist2(kid.p.pos, folk.frack.pos) < 3.2) go = true; if (Math.random() < 0.004) ui.bark(() => folk.frack.headPos(), 'Kommt alle zum Wettbewerb!', 'Come to the contest, everyone!'); });
  await until(() => go); off(); ui.goal.at = null;
  await scene_(async () => {
    folk.frack.look(kid.p.pos);
    await ui.title('Kapitel 2', 'Chapter 2', 'Der große Schneemann-Wettbewerb', 'The great snowman contest', 2);
    await ui.say(VO.frack, 'Willkommen! Wer den schönsten Schneemann baut, gewinnt die Goldene Karotte! Aber ach, die Schneebälle machen auch mit. Sie wollen das Dorf übernehmen!', 'Welcome! Whoever builds the finest snowman wins the Golden Carrot! But oh dear, the snowballs have joined. They want to take over the village!');
    await ui.say(VO.pal, 'Ich habe eine Idee! DU baust MIR einen Körper. Dann werde ich ein richtiger Schneemann!', 'I have an idea! YOU build ME a body. Then I will be a real snowman!');
    await ui.fade(true);
  });
  G.control = false; pal.follow = false; at(kid.p, c.x, c.z + 6); kid.p.vel.set(0, 0, 0); kid.p.yaw = kid.p.yawTo = Math.PI; at(pal.g, c.x - 1.6, c.z - 6.2); pal.g.yawTo = 0.3;
  at(folk.oma, c.x - 8.2, c.z - 5); at(folk.frack, c.x + 0.2, c.z - 8.6); at(folk.fips, c.x + 8.2, c.z - 5); for (const p of Object.values(folk)) p.yawTo = 0;
  const salt = [[-5.2, 2.4], [5.6, -0.8], [0.4, -2.6]].map(([x, z]) => { const b = new Builder().blob(0x9aa3b4, 1.45, 0, 0, 0, { sy: 0.035, k: SK.ice }, 0.12, x, 26).blob(0x8a8f9e, 1.05, 0.1, 0.012, -0.1, { sy: 0.03, k: SK.ice }, 0.2, z, 20); for (let i = 0; i < 26; i++) { const a = rand(6.3), d = Math.sqrt(rand(1)) * 1.25; b.blob(i % 3 ? 0xb98f5e : 0xf2ecd8, rand(0.04, 0.08), Math.cos(a) * d, 0.04, Math.sin(a) * d, { sy: 0.7, k: SK.stone }, 0.35, i, 6); } const g = b.build(false); g.position.set(c.x + x, 0.01, c.z + z); scene.add(g); return g; });
  const rival = new SnowGuy({ size: 0.68, tint: 0xe3dcff, feel: 'angry', man: true, hat: 10, pitch: 260 }); at(rival, c.x + 3.4, c.z - 7.2); rival.lift = 0.28; rival.leaves = false; rival.showParts(false, false, false);
  const helpers = [0, 1].map((i) => { const g = new SnowGuy({ size: 0.6, tint: 0xe3dcff, feel: 'angry', hat: 10, pitch: 800 }); at(g, c.x + 5.2 + i * 1.2, c.z - 6); return g; }); let rt = 0;
  const rtick = onTick((dt) => { if (!G.control) return; rt += dt; helpers.forEach((g, i) => { const a = rt * 2 + i * Math.PI; g.vel.set(Math.cos(a) * 2.4, 0, -Math.sin(a) * 2.4); g.pos.set(c.x + 3.4 + Math.sin(a) * 2, 0, c.z - 6.6 + Math.cos(a) * 1.2); g.yawTo = Math.atan2(g.vel.x, g.vel.z); }); rival.showParts(rt > 14, rt > 30, rt > 44); });
  kid.limit = (p) => { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d > F) { p.x = c.x + (p.x - c.x) * F / d; p.z = c.z + (p.z - c.z) * F / d; } p.z = Math.max(p.z, c.z - 4.6); };
  shot.f = () => ({ x: c.x + (kid.p.pos.x - c.x) * 0.45, y: 0.6, z: c.z - 1.2 + (kid.p.pos.z - c.z) * 0.4, dist: 17.5, pitch: 0.86 });
  await ui.fade(false); let points = 0; const placed: THREE.Object3D[] = [];
  music('contest');
  for (let n = 0; n < 2; n++) {
    const goal = GOALS[n], ball = new SnowGuy({ size: 0.5 }); (ball as SnowGuy).feel = 'sleep'; ball.remove(); // only the snow is needed here
    const geo = ball.root, b = new THREE.Group(); geo.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.attributes.position.count > 900 && !b.children.length) { const m = o.clone(); m.material = pal.g.mat; m.position.set(0, 0, 0); b.add(m); } }); scene.add(b);
    let r = 0.3, off2 = 0; const P = new THREE.Vector3(c.x, 0, c.z + (n ? 2 : 3)), m = b.children[0]; const max = 1.35, vx = { x: 0, z: 0 };
    const gauge = ui.el(`<div class="gauge"><b>${t(goal.de, goal.en)}</b><div><i class="zone" style="left:${(goal.size - goal.band - 0.25) / (max - 0.25) * 100}%;width:${goal.band * 2 / (max - 0.25) * 100}%"></i><i class="pin"></i></div></div>`), pin = gauge.querySelector('.pin') as HTMLElement;
    ui.quest(t(`Kugel ${n + 1} von 2`, `Ball ${n + 1} of 2`), t('Schieb die Kugel durch den Schnee, dann wächst sie. Streusalz lässt sie schmelzen!', 'Push the ball through the snow to make it grow. Road salt melts it!'));
    G.control = true; let done = false;
    const tick = onTick((dt) => {
      const dx = P.x - kid.p.pos.x, dz = P.z - kid.p.pos.z, d = Math.hypot(dx, dz) || 1, need = r + 0.42;
      if (d < need) { const push = need - d; P.x += dx / d * push; P.z += dz / d * push; vx.x = dx / d * 5; vx.z = dz / d * 5; } vx.x *= Math.exp(-4 * dt); vx.z *= Math.exp(-4 * dt);
      const ox = P.x, oz = P.z; P.x += vx.x * dt; P.z += vx.z * dt; const e = Math.hypot(P.x - c.x, P.z - c.z); if (e > F - r * 0.3) { P.x = c.x + (P.x - c.x) * (F - r * 0.3) / e; P.z = c.z + (P.z - c.z) * (F - r * 0.3) / e; vx.x *= -0.5; vx.z *= -0.5; } P.z = Math.max(P.z, c.z - 4.4 + r);
      const mvx = P.x - b.position.x, mvz = P.z - b.position.z, gone = b.position.y ? Math.hypot(mvx, mvz) : 0; void ox; void oz;
      const onSalt = salt.some((s) => Math.hypot(P.x - s.position.x, P.z - s.position.z) < 1.4);
      if (onSalt) { r = Math.max(0.28, r - 0.22 * dt); if (Math.random() < 0.2) burst(P, 1, { size: 0.08, color: 0xbfe6ff }); } else r = Math.min(max, r + gone * 0.026);
      if (gone > 0) { m.rotateOnWorldAxis(new THREE.Vector3(mvz / gone, 0, -mvx / gone), gone / r); off2 += gone; if (off2 > 0.4) { off2 = 0; trace(P.x, P.z, r * 0.55); sfx.roll(); } }
      dbg.ball = { P, good: Math.abs(r - goal.size) <= goal.band * 0.6 }; b.position.set(P.x, r * 0.93, P.z); m.scale.setScalar(r); pin.style.left = `${clamp((r - 0.25) / (max - 0.25)) * 100}%`;
      const good = Math.abs(r - goal.size) <= goal.band; kid.tip = (r > 0.5 ? `${ui.kbd('act')} ${good ? t('Passt genau! Fertig!', 'Just right! Done!') : t('Fertig', 'Done')}` : ''); if (r > 0.5 && G.control && input.eat('act')) done = true;
    });
    await until(() => done); G.control = false; tick(); gauge.remove(); kid.tip = ''; ui.prompt(); const miss = Math.abs(r - goal.size); points += miss <= goal.band ? 5 : miss < goal.band * 2.2 ? 4 : 3;
    await ui.title(...(miss <= goal.band ? ['Perfekt!', 'Perfect!'] : miss < goal.band * 2.2 ? ['Gut!', 'Good!'] : ['Geht so!', 'It’ll do!']) as [string, string], '', '', 0.7); if (miss <= goal.band) sfx.win();
    const from = b.position.clone(), to = new THREE.Vector3(c.x - 3.4, n ? 1.55 : 0.8, c.z - 7.2), r0 = r, r1 = n ? 0.45 : 0.58; await tween(0.8, (k) => { b.position.lerpVectors(from, to, smooth(k)); b.position.y += Math.sin(k * Math.PI) * 3; m.scale.setScalar(r0 + (r1 - r0) * k); }); sfx.splat(1.2); burst(b.position, 14); placed.push(b);
  }
  rtick(); rival.showParts(true, true, true); helpers.forEach((g, i) => { g.vel.set(0, 0, 0); at(g, c.x + 5.6, c.z - 6.6 + i); g.yawTo = 0; });
  // the ball hops on top and becomes the head
  await pal.g.go(c.x - 3.4, c.z - 5.4, 5); const hp = pal.g; hp.yawTo = 0; hp.leaves = false; ui.bark(() => hp.headPos(), 'Alle Mann aufgepasst!', 'Here I come!'); await wait(0.5); const z0 = hp.pos.z; sfx.throw(); await tween(0.7, (k) => { hp.pos.z = z0 + (c.z - 7.2 - z0) * k; hp.lift = Math.sin(k * Math.PI) * 2.2 + k * 1.9; });
  placed.forEach((o) => scene.remove(o)); hp.setMan(true); hp.size = hp.sizeTo = 0.68; hp.lift = 0.28; hp.dress(save.deco); hp.bump(7); sfx.grow(); burst(hp.headPos(), 24);
  shot.f = () => ({ x: c.x - 2.2, y: 1.45, z: c.z - 7.2, dist: 6.6, pitch: 0.16 }); ui.quest(); await wait(0.5); await decorate(); store();
  // the judges
  shot.f = () => ({ x: c.x, y: 1.2, z: c.z - 6, dist: 13.5, pitch: 0.3 }); hp.wave = 2.5; await ui.title('Die Jury hat das Wort!', 'The judges speak!', '', '', 1.3);
  const judge = async (a: number[], txt: [string, string]) => { const box = ui.el('<div class="judges"></div>'); for (const n of a) { await wait(0.55); ui.el(`<i>${n}</i>`, box); sfx.pop(); } await wait(0.4); if (a.length) await ui.title(...txt, '', '', 1.6); box.remove(); };
  const foeV = VO.foe('Team Eisklotz', 'Team Iceblock', 240, rival); await ui.say(foeV, 'Unser Schneemann ist der böseste! Gebt uns die Karotte, sonst …', 'Our snowman is the meanest! Give us the carrot, or else …');
  await judge([5, 6, 4], ['15 Punkte für Team Eisklotz', '15 points for Team Iceblock']); rival.lean = 0.1; const bonus = Math.min(10, points); folk.oma.cheer = folk.frack.cheer = folk.fips.cheer = 5; hp.wave = 4; music('village');
  await judge([bonus, Math.min(10, bonus + 1), 10], [`${bonus + Math.min(10, bonus + 1) + 10} Punkte für {name}!`, `${bonus + Math.min(10, bonus + 1) + 10} points for {name}!`]); sfx.win(); burst({ x: c.x - 3.4, y: 3, z: c.z - 7 }, 50, { color: [0xff5a5a, 0xffd24a, 0x5ad1ff, 0x7be07a], v: 5, up: 7, life: 1.6 });
  rival.feel = 'wow'; await tween(0.9, (k) => { rival.lean = k * k * 1.3; }); sfx.boom(); burst(rival.pos, 40, { v: 5 }); rival.remove(); helpers.forEach((g) => { g.feel = 'wow'; g.jump(6); });
  await ui.say(VO.oma, 'Umgefallen vor Wut! Kind, dein Schneemann ist wunderschön. Und er ist nicht nur zum Werfen da!', 'Fell over with rage! Child, your snowman is beautiful. And he is not just for throwing!');
  await Promise.all(helpers.map((g) => g.go(hp.pos.x, hp.pos.z + 0.6, 6, 0.6).then(() => { g.remove(); hp.grow(hp.sizeTo + 0.03); }))); await wait(0.6);
  await ui.say(VO.pal, 'Die Goldene Karotte! Und ich habe einen Bauch! Aber hörst du das? Im Nordwesten bauen die Rebellen eine Schneeburg!', 'The Golden Carrot! And I have a belly! But do you hear that? In the north-west the rebels are building a snow fort!');
  salt.forEach((s) => scene.remove(s)); kid.limit = null; await ui.fade(true); shot.f = null; hp.lift = 0; hp.leaves = true; pal.follow = true; at(kid.p, c.x - 8, c.z - 2); placePal(); save.step = 3; store(); parkFolk(); await ui.fade(false); G.control = true;
}
export const parkFolk = () => { at(folk.oma, -8.5, 33.5); at(folk.frack, 4.2, 5.5); at(folk.fips, -3.5, 12.5); };

const NAMES: Record<keyof Deco, [string, string][]> = {
  hat: [['Zylinder', 'Top hat'], ['Kochtopf', 'Cooking pot'], ['Mütze', 'Bobble hat'], ['Krone', 'Crown'], ['Pirat', 'Pirate'], ['Schleife', 'Bow'], ['Zauberhut', 'Wizard hat']],
  nose: [['Karotte', 'Carrot'], ['Knopf', 'Button'], ['Zuckerstange', 'Candy cane'], ['Gurke', 'Gherkin'], ['Knubbel', 'Blob']],
  eyes: [['Kohle', 'Coal'], ['Kulleraugen', 'Googly'], ['Sonnenbrille', 'Sunglasses'], ['Riesig', 'Huge']], scarf: SCARFS.map((c) => { const s = `<span class="swatch" style="background:#${c.toString(16).padStart(6, '0')}"></span>`; return [s, s] as [string, string]; }),
  arms: [['Äste', 'Branches'], ['Boxer', 'Boxer'], ['Kochlöffel', 'Spoons'], ['Zucker', 'Candy']], buttons: [['Kohle', 'Coal'], ['Kekse', 'Cookies'], ['Edelsteine', 'Gems'], ['Gold', 'Gold']],
};
const ROWS: [keyof Deco, string, string][] = [['hat', 'Hut', 'Hat'], ['eyes', 'Augen', 'Eyes'], ['nose', 'Nase', 'Nose'], ['scarf', 'Schal', 'Scarf'], ['arms', 'Arme', 'Arms'], ['buttons', 'Knöpfe', 'Buttons']];
/** a list of rows with arrows left and right, for the snowman and for the child */
export async function dresser(head: string, rows: { label: string; text: () => string; turn: (d: number) => void }[], okText: string, extra?: { text: string; run: () => void }) {
  const box = ui.el(`<div class="side"><h2>${head}</h2>${rows.map((r) => `<div class="row"><span>${r.label}</span><button>◀</button><em></em><button>▶</button></div>`).join('')}${extra ? `<button class="ok rnd">${extra.text}</button>` : ''}<button class="ok go">${okText}</button></div>`);
  const rs = [...box.querySelectorAll('.row')] as HTMLElement[], bs = [...box.querySelectorAll('.ok')] as HTMLElement[], n = rs.length + bs.length; let sel = 0, done = false, wx = 0, wz = 0;
  const draw = () => { rs.forEach((r, i) => { r.classList.toggle('sel', sel === i); r.querySelector('em')!.innerHTML = rows[i].text(); }); bs.forEach((b, i) => b.classList.toggle('sel', sel === rs.length + i)); };
  const turn = (i: number, d: number) => { sel = i; rows[i].turn(d); sfx.pop(); draw(); }; rs.forEach((r, i) => { const b = r.querySelectorAll('button'); b[0].onclick = () => turn(i, -1); b[1].onclick = () => turn(i, 1); });
  const press = (b: HTMLElement) => { if (b.classList.contains('rnd')) { extra!.run(); sfx.pop(); draw(); } else done = true; }; bs.forEach((b) => { b.onclick = () => press(b); }); draw(); input.clear();
  if (ui.auto.on) { rows.forEach((r, i) => { for (let k = 0; k <= i; k++) r.turn(1); }); draw(); await wait(1); done = true; }
  await until(() => { const x = Math.abs(input.x) > 0.5 ? Math.sign(input.x) : 0, z = Math.abs(input.z) > 0.5 ? Math.sign(input.z) : 0; if (z && z !== wz) { sel = (sel + z + n) % n; sfx.click(); draw(); } if (x && x !== wx && sel < rs.length) turn(sel, x); wx = x; wz = z; if (input.eat('act') || input.eat('throw')) { if (sel < rs.length) turn(sel, 1); else press(bs[sel - rs.length]); } return done; });
  sfx.click(); input.clear(); box.remove();
}
async function decorate() {
  const d = save.deco, g = pal.g, upd = () => { g.dress(d); g.bump(3); };
  await dresser(t('Verschönere {name}!', 'Dress up {name}!'), ROWS.map(([k, de, en]) => ({ label: t(de, en), text: () => t(...NAMES[k][d[k]]), turn: (v: number) => { d[k] = (d[k] + v + DECO_COUNT[k]) % DECO_COUNT[k]; upd(); } })), t('Fertig!', 'Done!'), { text: t('Überrasch mich!', 'Surprise me!'), run: () => { for (const k of Object.keys(d) as (keyof Deco)[]) d[k] = Math.floor(rand(DECO_COUNT[k])); upd(); } });
}
export { newKid };
