// Start: title picture, menus, and the order of the chapters.
import '@fontsource/fredoka/latin-500.css'; import '@fontsource/fredoka/latin-600.css'; import '@fontsource/fredoka/latin-700.css';
import './style.css';
import { G, camera, canvas, onTick, pick, rand, renderer, resize, runTicks, scene, setOnShake, until, wait } from './core';
import { post, render, setPostSize } from './post';
import { LIGHT, setMood, H, sun } from './gfx';
import { audioPause, music, sfx, startAudio, volumes } from './audio';
import { input, pollInput, rumble } from './input';
import { HATS, HAIRS, JACKETS, SKINS } from './people';
import { SnowGuy } from './snowguy';
import { note, save, store, t } from './save';
import { buildWorld, dyn, enter, PLACES, snowBump } from './world';
import { buildStars, dbg, hurt, kid, marker, newKid, pal, placePal, scene_, shot, starHunt, targets, things, updateView, VO } from './game';
import { buildFolk, contest, dresser, folk, intro, spies } from './ch1';
import { fort, sumo } from './ch2';
import { boss, climb, gate, openGate, party } from './ch3';
import { bigShow } from './party';
import * as ui from './ui';

for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, startAudio);
const url = new URLSearchParams(location.search); if (url.has('low')) post.level = 0;
// phones and tablets start without the blur far away, and with a slightly smaller picture
const phone = matchMedia('(pointer: coarse)').matches; if (phone) { post.level = Math.min(post.level, 1); sun.shadow.mapSize.set(1024, 1024); }
if (url.has('low')) sun.castShadow = false;
const fit = () => { resize(); setPostSize(innerWidth, innerHeight, ratio); }; addEventListener('resize', () => fit());
setOnShake((n) => { if (n >= 0.3) rumble(n * 0.7, n, 140 + n * 260); });

// ---- what people say when nothing important is going on
const CHAT: Record<keyof typeof folk, [string, string][][]> = {
  oma: [[['Als ich klein war, haben wir unsere Schneebälle immer erst gefragt. Naja. Fast immer.', 'When I was little, we always asked our snowballs first. Well. Almost always.']], [['Zieh dir eine Mütze auf! Ach, du hast ja schon eine.', 'Put on a hat! Oh, you already have one.']], [['Im Wald glitzert es golden. Meine Augen sind alt, aber das sehe ich noch.', 'Something golden glitters in the forest. My eyes are old, but I can still see that.']]],
  frack: [[['Ein Bürgermeister trägt immer Frack. Ich wurde sogar darin geboren!', 'A mayor always wears a tuxedo. I was even born in mine!']], [['Ordnung muss sein: Schneebälle bitte nur von links werfen.', 'Rules are rules: please throw snowballs from the left only.']]],
  fips: [[['Ich kenne einen Witz! Was ist weiß und geht den Berg hinauf? Eine Lawine mit Heimweh!', 'I know a joke! What is white and goes up the mountain? A homesick avalanche!']], [['Ich habe gestern einen Schneeball gegessen. Er hat sich beschwert.', 'I ate a snowball yesterday. He complained about it.']], [['Pssst: Hinter manchen Häusern liegen Goldflocken!', 'Psst: there are golden flakes behind some of the houses!']]],
};
function chats() { const n: Record<string, number> = {}; for (const k of Object.keys(folk) as (keyof typeof folk)[]) { const p = folk[k]; things.add({ pos: p.pos, r: 2.4, label: () => `${VO[k].name()}: ${t('reden', 'talk')}`, on: () => p.visible && !kid.limit && (save.step !== 2 || k !== 'frack'), use: async () => { p.look(kid.p.pos); const l = CHAT[k]; n[k] = ((n[k] ?? -1) + 1) % l.length; for (const s of l[n[k]]) await ui.say(VO[k], ...s); p.yawTo = 0.2; } }); } }

// ---- pause and options
const settings = (box: HTMLElement) => { for (const k of ['music', 'sfx'] as const) { const r = ui.el(`<label class="range"><span>${k === 'music' ? t('Musik', 'Music') : t('Geräusche', 'Sounds')}</span><input type="range" min="0" max="1" step="0.05" value="${save[k]}"></label>`, box), i = r.querySelector('input')!; i.oninput = () => { save[k] = Number(i.value); volumes(); store(); if (k === 'sfx') sfx.pop(); }; } };
const keysHtml = () => `<div class="keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span><span>${t('Laufen (oder Pfeiltasten)', 'Walk (or arrow keys)')}</span><span><kbd>␣</kbd></span><span>${t('Schneeball werfen (oder Mausklick)', 'Throw a snowball (or click)')}</span><span><kbd>E</kbd></span><span>${t('Reden, Aktion, weiter (oder Enter)', 'Talk, action, next (or Enter)')}</span><span><kbd>⇧</kbd></span><span>${t('Rutschen und ausweichen (Umschalttaste)', 'Slide and dodge (Shift)')}</span><span><kbd>P</kbd></span><span>Pause</span></div><p style="margin-top:.7rem">${t('Gamepad: linker Stick laufen, A reden, X werfen, B rutschen. Mit dem rechten Stick wirfst du in jede Richtung. Touch geht auch.', 'Gamepad: left stick walks, A talks, X throws, B slides. The right stick throws in any direction. Touch works, too.')}</p>`;
let pausing = false;
async function pause() {
  if (pausing) return; pausing = true; G.paused = true; input.clear(); const box = ui.el(`<div class="screen mid"><div class="card"><h2>Pause</h2>${keysHtml()}<div class="set"></div><div class="list"></div></div></div>`); settings(box.querySelector('.set')!);
  const r = await frozenMenu(box.querySelector('.list')!, [t('Weiterspielen', 'Keep playing'), t('Kapitel neu starten', 'Restart this chapter'), save.lang === 'de' ? 'English' : 'Deutsch', t('Zum Titelbild', 'Back to title')]); box.remove();
  if (r === 1) { note.set('go'); location.reload(); return; } if (r === 2) { save.lang = save.lang === 'de' ? 'en' : 'de'; store(); document.documentElement.lang = save.lang; pausing = false; void pause(); return; } if (r === 3) { location.reload(); return; } G.paused = false; pausing = false; input.clear();
}
/** the game clock stands still while paused, so this menu runs on its own */
const frozenMenu = (box: HTMLElement, labels: string[]) => new Promise<number>((done) => { box.innerHTML = labels.map((l) => `<button>${l}</button>`).join(''); const bs = [...box.querySelectorAll('button')]; let sel = 0, was = 0, over = false; const mark = () => bs.forEach((b, i) => b.classList.toggle('sel', i === sel)); mark(); const end = (i: number) => { if (!over) { over = true; sfx.click(); done(i); } }; bs.forEach((b, i) => { b.onclick = () => end(i); }); const loop = () => { if (over) return; const d = Math.abs(input.z) > 0.5 ? Math.sign(input.z) : 0; if (d && d !== was) { sel = (sel + d + bs.length) % bs.length; mark(); } was = d; if (input.eat('act') || input.eat('throw')) return end(sel); if (input.eat('pause')) return end(0); requestAnimationFrame(loop); }; loop(); });

// ---- title picture
async function titleScreen() {
  const b = PLACES.ball; setMood('morning', true); music('calm'); pal.follow = false; const s = save.step; pal.g.setMan(s > 2); if (s > 2) pal.g.dress(save.deco); pal.g.size = pal.g.sizeTo = s > 2 ? 0.95 : 1.5; pal.g.pos.set(b.x + 1.4, H(b.x, b.z), b.z); pal.g.yaw = pal.g.yawTo = -0.2; kid.p.pos.set(b.x + 3.6, 0, b.z + 0.4); kid.p.yaw = kid.p.yawTo = -0.5;
  const rebels = [[-1.4, -3.4, 10], [4.6, -3, 1], [6.8, -1.4, 7], [0.6, -5.6, 8], [3, -6, 9]].map(([x, z, hat]) => { const g = new SnowGuy({ size: rand(0.7, 0.95), tint: 0xe0d8ff, feel: 'angry', hat }); g.pos.set(b.x + x, 0, b.z + z); g.yaw = g.yawTo = -0.15; return g; });
  const hop = onTick(() => { if (Math.random() < 0.02) pick([...rebels, pal.g]).jump(rand(2.5, 4.5)); }); shot.f = () => ({ x: b.x + (camera.aspect < 1.5 ? 0.7 : -0.6) + Math.sin(G.time * 0.25) * 0.4, y: 1.5, z: b.z - 1, dist: 9.4, pitch: 0.16, yaw: Math.sin(G.time * 0.2) * 0.06 }); let start = false;
  while (!start) {
    const big = t('Schneebälle', 'Snowballs'), box = ui.el(`<div class="screen"><h1 class="logo" aria-label="${t('Aufstand der Schneebälle', 'Rise of the Snowballs')}"><small>${t('Aufstand der', 'Rise of the')}</small><b>${ui.logoWord(big)}<i>${ui.SPARK}</i><i>${ui.SPARK}</i></b></h1><div class="list"></div></div>`), cont = save.step > 0, opts = [...(cont ? [['go', t('Weiterspielen', 'Continue')]] : []), ['new', t('Neues Spiel', 'New game')], ['keys', t('Steuerung und Ton', 'Controls and sound')], ['lang', save.lang === 'de' ? 'English' : 'Deutsch']];
    ui.fitLogo(box.querySelector('svg.word')!, big);
    const r = opts[await ui.menu(box.querySelector('.list')!, opts.map((o) => o[1]))][0]; box.remove();
    if (r === 'lang') { save.lang = save.lang === 'de' ? 'en' : 'de'; store(); document.documentElement.lang = save.lang; }
    if (r === 'keys') { const k = ui.el(`<div class="screen mid"><div class="card"><h2>${t('Steuerung', 'Controls')}</h2>${keysHtml()}<div class="set"></div><div class="list"></div></div></div>`); settings(k.querySelector('.set')!); await ui.menu(k.querySelector('.list')!, [t('Zurück', 'Back')]); k.remove(); }
    if (r === 'go') start = true;
    if (r === 'new') { await dressKid(); Object.assign(save, { step: 0, stars: [], name: t('Kulli', 'Rolly'), deco: { hat: 0, nose: 0, eyes: 0, scarf: 0, arms: 0, buttons: 0 } }); store(); note.set('go'); if (cont) { location.reload(); await until(() => false); } note.take(); start = true; }
  }
  await ui.fade(true); hop(); rebels.forEach((g) => g.remove()); shot.f = null;
}
async function dressKid() {
  const l = save.look, sw = (c: number) => `<span class="swatch" style="background:#${c.toString(16).padStart(6, '0')}"></span>`, m = (a: number, n: number) => (a + n) % n; const old = shot.f; shot.f = () => ({ x: kid.p.pos.x + 0.9, y: 1.05, z: kid.p.pos.z, dist: 5, pitch: 0.12 }); kid.p.yawTo = 0.1; const upd = () => { newKid(); kid.p.yaw = kid.p.yawTo = 0.1; };
  const st = (v: number) => { const c = l.hair % 4, s = Math.floor(l.hair / 4); l.hair = m(s + v, 3) * 4 + c; upd(); };
  await dresser(t('Das bist du!', 'This is you!'), [
    { label: t('Jacke', 'Jacket'), text: () => sw(JACKETS[l.jacket]), turn: (v) => { l.jacket = m(l.jacket + v, 6); upd(); } }, { label: t('Mütze', 'Hat'), text: () => sw(HATS[l.hat]), turn: (v) => { l.hat = m(l.hat + v, 6); upd(); } },
    { label: t('Frisur', 'Hair'), text: () => [t('Kurz', 'Short'), t('Lang', 'Long'), t('Zöpfe', 'Plaits')][Math.floor(l.hair / 4)], turn: st }, { label: t('Haarfarbe', 'Hair colour'), text: () => sw(HAIRS[l.hair % 4]), turn: (v) => { l.hair = Math.floor(l.hair / 4) * 4 + m(l.hair % 4 + v, 4); upd(); } }, { label: t('Haut', 'Skin'), text: () => sw(SKINS[l.skin]), turn: (v) => { l.skin = m(l.skin + v, 4); upd(); } },
  ], t('Los geht’s!', 'Let’s go!')); store(); shot.f = old;
}

// ---- the order of the story; every chapter can be the starting point of a saved game
async function story() {
  const s = save.step, g = pal.g; ui.showHud(true); shot.f = null; G.control = false; pal.follow = true; g.setMan(s > 2); if (s > 2) g.dress(save.deco); g.size = g.sizeTo = [0.62, 0.62, 1, 0.74, 0.92, 1.2, 2.1, 2, 2][s]; g.feel = 'happy';
  const p = [PLACES.start, { x: 0, z: 34 }, { x: 0, z: 13 }, { x: 8, z: 11 }, { x: -14, z: -14 }, { x: 24, z: -7 }, { x: 0, z: 9 }, PLACES.square, PLACES.square][s]; kid.p.pos.set(p.x, H(p.x, p.z), p.z); kid.p.yaw = kid.p.yawTo = Math.PI; placePal(); if (s > 5) openGate();
  for (const k of ['oma', 'frack', 'fips'] as const) void k; if (s > 0) G.control = s < 6; void ui.fade(false);
  if (save.step === 0) await intro(); if (save.step === 1) { setMood('morning'); await spies(); } if (save.step === 2) await contest(); if (save.step === 3) await fort(); if (save.step === 4) await sumo(); if (save.step === 5) { await gate(); await climb(); } if (save.step === 6) await boss(); await party();
}

// ---- the clock
let last = performance.now(), slowFrames = 0, ratio = Math.min(devicePixelRatio, phone ? 1.6 : 2); renderer.setPixelRatio(ratio); fit();
function frame(now: number) {
  requestAnimationFrame(frame); let dt = Math.min(0.1, (now - last) / 1000); last = now; pollInput(); if (!pausing && started && input.eat('pause')) void pause();
  if (!G.paused) {
    if (G.stop > 0) G.stop -= dt * G.speed; // a freeze frame: only the camera moves (and shakes)
    else { let left = dt * G.speed * G.slow; while (left > 1e-5) { const s = Math.min(left, 1 / 40); G.time += s; runTicks(s); left -= s; } input.clear(); /* what nobody needed is forgotten */ }
    updateView(Math.min(dt * G.speed, 0.1));
  }
  if (kid.p) render(dt);
  // weak computers get a smaller picture instead of a jerky one
  slowFrames = dt > 0.028 && document.visibilityState === 'visible' ? slowFrames + 1 : Math.max(0, slowFrames - 0.5); if (slowFrames > 90 && !url.has('test')) { slowFrames = 0; if (post.level > 1) post.level = 1; else if (ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); renderer.setPixelRatio(ratio); fit(); } else if (post.level > 0) post.level = 0; else if (sun.castShadow) sun.castShadow = false; }
}
document.addEventListener('visibilitychange', () => { const h = document.visibilityState === 'hidden'; audioPause(h); last = performance.now(); if (h && started && !pausing && !url.has('test')) void pause(); });
let started = false;
async function boot() {
  document.documentElement.lang = save.lang; document.title = t('Aufstand der Schneebälle', 'Rise of the Snowballs'); buildWorld(); enter('valley'); newKid(); pal.g = new SnowGuy({ size: 0.62, pitch: 620 }); VO.pal.who = pal.g; VO.kid.who = undefined; ui.iris.at = () => kid.p.headPos(); buildFolk(); chats(); buildStars(); starHunt.all = () => { void scene_(() => bigShow(true)); }; requestAnimationFrame(frame);
  if (url.has('test')) { const q = url.get('step'); if (q) { save.step = Number(q); } Object.assign(window, { __t: { marker, LIGHT, snowBump, post, G, dbg, starHunt, bigShow, PLACES, kid, pal, save, input, targets, ui, shot, folk, hurt, dyn, scene, renderer, camera, H, wait } }); ui.auto.on = url.has('auto'); }
  const direct = note.take() === 'go' || url.has('step'); canvas.style.opacity = '1'; Object.assign(window, { __ready: true });
  if (!direct) await titleScreen(); else await wait(0.05); started = true;
  const b = ui.el('<button class="corner" aria-label="Pause">II</button>'); b.onclick = () => { b.blur(); void pause(); }; await story();
}
void boot();
