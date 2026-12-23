// Everything flat: speech, hints, hearts, menus. Plain HTML over the 3D picture.
import * as THREE from 'three';
import { G, camera, onTick, until, wait } from './core';
import { input, keyName, touchControls } from './input';
import { sfx } from './audio';
import { t } from './save';

const root = document.getElementById('ui')!;
export const el = (html: string, parent: HTMLElement = root) => { const d = document.createElement('div'); d.innerHTML = html.trim(); const e = d.firstElementChild as HTMLElement; parent.append(e); return e; };
const hud = el(`<div class="hud off">
  <div class="quest"><b></b><span></span></div><div class="stars"><i>✦</i> <b>0</b></div><div class="hearts"></div>
  <div class="foe"><b></b><div><i></i></div></div><div class="mega"><div><i></i></div><b></b></div>
  <div class="prompt"></div><div class="arrow"><i>➤</i></div></div>`);
const q = (s: string, p: HTMLElement = hud) => p.querySelector(s) as HTMLElement;
const talkBox = el('<div class="talk"><b class="who"></b><p></p><span class="next"></span><div class="opts"></div></div>');
const banner = el('<div class="banner"><b></b><span></span></div>'), fader = el('<div class="fader"><i>❄</i></div>'), bubbles = el('<div class="bubbles"></div>');
touchControls(root);
export const showHud = (on: boolean) => hud.classList.toggle('off', !on);
let questWas = '';
export function quest(title = '', text = '') { if (title && title !== questWas) again(q('.quest'), 'new'); questWas = title; q('.quest').classList.toggle('on', !!title); q('.quest b').textContent = title; q('.quest span').textContent = text; }
/** restarts a little CSS animation on an element */
const again = (e: HTMLElement, cls: string) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };
let starsWas = -1;
export const stars = (n: number, max: number) => { q('.stars b').textContent = `${n}/${max}`; if (starsWas >= 0 && n > starsWas) again(q('.stars'), 'bump'); starsWas = n; };
let heartsWas = { n: 0, max: 0 };
export function hearts(n: number, max: number) {
  const h = q('.hearts'), w = heartsWas, same = w.max > 0 && max >= w.max; heartsWas = { n, max };
  h.innerHTML = max ? Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'gone'} ${same && i >= n && i < w.n ? 'lost' : ''} ${(same && i < n && i >= w.n) || (same && i >= w.max) ? 'got' : ''}">♥</i>`).join('') : '';
  h.classList.toggle('few', n <= 1 && max > 0); if (same && n < w.n) again(h, 'shake');
}
export function foe(name = '', v = 0) { q('.foe').classList.toggle('on', !!name); q('.hearts').classList.toggle('low', !!name); q('.foe b').textContent = name; q('.foe i').style.width = `${Math.max(0, v) * 100}%`; }
export function mega(v: number, label = '') { const m = q('.mega'); m.classList.toggle('on', v >= 0); m.classList.toggle('full', v >= 1); q('.mega i').style.width = `${Math.min(1, v) * 100}%`; q('.mega b').textContent = label; }
let promptText = '';
export function prompt(s = '') { if (s === promptText) return; promptText = s; const p = q('.prompt'); p.classList.toggle('on', !!s); if (s) p.innerHTML = s; }
export const kbd = (b: Parameters<typeof keyName>[0]) => `<kbd>${keyName(b)}</kbd>`;

// ---- an arrow that shows the way
export const goal = { at: null as null | { x: number; y: number; z: number } };
const v = new THREE.Vector3();
onTick(() => {
  const a = q('.arrow'), on = !!goal.at && G.control; a.classList.toggle('on', on); if (!on) return;
  v.set(goal.at!.x, goal.at!.y, goal.at!.z).project(camera); const back = v.z > 1; let x = back ? -v.x : v.x, y = back ? -v.y : v.y;
  const m = Math.max(Math.abs(x) / 0.86, Math.abs(y) / 0.74), inside = m <= 1 && !back; if (!inside) { x /= m; y /= m; }
  a.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px,${(0.5 - y * 0.5) * innerHeight}px)`;
  q('i', a).style.transform = `rotate(${inside ? 90 : Math.atan2(-y * innerHeight, x * innerWidth) * 180 / Math.PI}deg)`; a.classList.toggle('in', inside);
});

// ---- speech
export interface Voice { name: () => string; pitch: number; color: string; who?: { talk: number; pos: THREE.Vector3; headPos: (v?: THREE.Vector3) => THREE.Vector3 } }
export const talking = { who: undefined as Voice['who'] };
let clicked = false; talkBox.addEventListener('pointerdown', () => { clicked = true; });
const go = () => { const r = clicked || input.eat('act') || input.eat('throw'); clicked = false; return r; };
export const auto = { on: false };
export async function say(vo: Voice, de: string, en: string) {
  const s = t(de, en), p = q('p', talkBox), n = q('.next', talkBox); talking.who = vo.who;
  q('.who', talkBox).textContent = vo.name(); talkBox.style.setProperty('--c', vo.color); p.textContent = ''; talkBox.classList.add('on'); talkBox.classList.remove('done', 'asks');
  n.innerHTML = input.touch ? '▶' : `${kbd('act')}`; clicked = false; input.clear();
  let i = 0, time = 0;
  const off = onTick((dt) => { time += dt * 42; while (i < s.length && i < time) { i++; if (/\p{L}/u.test(s[i - 1]) && i % 3 === 0) sfx.talk(vo.pitch); if (vo.who) vo.who.talk = 0.12; } p.textContent = s.slice(0, i); if (i < s.length && go()) { i = s.length; time = 1e9; input.clear(); } });
  await until(() => i >= s.length); off(); p.textContent = s; talkBox.classList.add('done');
  if (auto.on) await wait(0.05); else await until(go);
  sfx.click(); input.clear(); clicked = false; talkBox.classList.remove('on'); talking.who = undefined;
}
/** a question with buttons; resolves with the number of the answer */
export async function ask(vo: Voice, de: string, en: string, options: [string, string][], wide = false) {
  const p = q('p', talkBox), box = q('.opts', talkBox); talking.who = vo.who; if (vo.who) vo.who.talk = 0.8;
  q('.who', talkBox).textContent = vo.name(); talkBox.style.setProperty('--c', vo.color); p.textContent = t(de, en); talkBox.classList.add('on', 'asks'); talkBox.classList.toggle('wide', wide);
  const r = await menu(box, options.map(([a, b]) => t(a, b))); box.innerHTML = ''; talkBox.classList.remove('on', 'asks', 'wide'); talking.who = undefined; return r;
}
/** buttons that work with mouse, finger, keyboard and gamepad */
export async function menu(box: HTMLElement, labels: string[], start = 0) {
  box.innerHTML = labels.map((l) => `<button>${l}</button>`).join(''); const bs = [...box.querySelectorAll('button')]; let sel = start, res = -1, was = 0;
  const mark = () => bs.forEach((b, i) => b.classList.toggle('sel', i === sel)); mark(); input.clear();
  bs.forEach((b, i) => { b.addEventListener('click', () => { res = i; }); b.addEventListener('pointerenter', () => { sel = i; mark(); }); });
  if (auto.on) { await wait(0.05); return 0; }
  await until(() => { const d = Math.abs(input.x) > 0.5 ? Math.sign(input.x) : Math.abs(input.z) > 0.5 ? Math.sign(input.z) : 0; if (d && d !== was) { sel = (sel + d + bs.length) % bs.length; mark(); sfx.click(); } was = d; if (input.eat('act') || input.eat('throw')) res = sel; return res >= 0; });
  sfx.click(); input.clear(); return res;
}
export async function title(de: string, en: string, subDe = '', subEn = '', s = 1.7) { q('b', banner).textContent = t(de, en); q('span', banner).textContent = t(subDe, subEn); banner.classList.remove('on'); void banner.offsetWidth; banner.classList.add('on'); await wait(s); banner.classList.remove('on'); }
/** where the circle closes: on the child, if it can be seen */
export const iris = { at: null as null | (() => THREE.Vector3) };
export async function fade(on: boolean, s = 0.45) {
  const p = iris.at?.(); let x = innerWidth / 2, y = innerHeight / 2; if (p) { v.copy(p).project(camera); if (v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9) { x = (v.x * 0.5 + 0.5) * innerWidth; y = (0.5 - v.y * 0.5) * innerHeight; } }
  fader.style.setProperty('--x', `${x}px`); fader.style.setProperty('--y', `${y}px`); if (on) fader.style.setProperty('--d', `${Math.ceil(2 * Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 8}px`); fader.style.transitionDuration = `${s}s`; fader.classList.toggle('on', on); await wait(s);
}

// ---- little speech bubbles over heads
interface Bub { e: HTMLElement; at: () => THREE.Vector3; t: number }
const bubs: Bub[] = [];
export function bark(at: () => THREE.Vector3, de: string, en: string, s = 1.8, cls = '') { const e = el(`<div class="bub ${cls}"></div>`, bubbles); e.textContent = t(de, en); bubs.push({ e, at, t: s }); if (bubs.length > 7) { bubs[0].e.remove(); bubs.shift(); } }
onTick((dt) => { for (let i = bubs.length - 1; i >= 0; i--) { const b = bubs[i]; b.t -= dt; if (b.t <= 0) { b.e.remove(); bubs.splice(i, 1); continue; } v.copy(b.at()); v.y += 0.75; v.project(camera); b.e.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(0.5 - v.y * 0.5) * innerHeight}px) translate(-50%,-100%)`; b.e.style.opacity = v.z > 1 ? '0' : String(Math.min(1, b.t * 4)); } });
