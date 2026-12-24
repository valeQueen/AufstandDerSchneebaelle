// Everything flat: speech, hints, hearts, menus. Plain HTML over the 3D picture.
import * as THREE from 'three';
import { G, camera, onTick, until, wait } from './core';
import { input, keyName, touchControls } from './input';
import { sfx } from './audio';
import { t } from './save';

const root = document.getElementById('ui')!;
// shared colours for the little pictures in the HUD (glossy hearts and the sparkle star)
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <linearGradient id="gH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a95"/><stop offset=".55" stop-color="#f0364f"/><stop offset="1" stop-color="#b81d45"/></linearGradient>
  <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".5" stop-color="#ffc93a"/><stop offset="1" stop-color="#f08a00"/></linearGradient></defs></svg>`);
const HEART = '<svg viewBox="0 0 32 30"><path d="M16 28C6 21 2 15.5 2 10a7 7 0 0 1 14-2.6A7 7 0 0 1 30 10c0 5.5-4 11-14 18z" fill="url(#gH)" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><ellipse cx="9.4" cy="9.6" rx="3.2" ry="2.1" fill="#fff" opacity=".75" transform="rotate(-30 9.4 9.6)"/><circle cx="13.3" cy="7.4" r="1" fill="#fff" opacity=".8"/></svg>';
export const SPARK = '<svg viewBox="0 0 32 32"><path d="M16 1.5C17.6 11 21 14.4 30.5 16 21 17.6 17.6 21 16 30.5 14.4 21 11 17.6 1.5 16 11 14.4 14.4 11 16 1.5z" fill="url(#gS)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 7c.8 4.4 2.1 6.3 5.5 7.6" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/></svg>';
/** The big logo word: icy letters, and on top of every letter a cap of snow that follows its shape and drips a little.
 *  The snow is the top of each letter: everything that lies less than D below the highest point of the letter in that column.
 *  (a stack of copies shifted further and further down hides the rest, the drips come from a noise that only moves up and down) */
export function logoWord(word: string) {
  const U = 7, D = 6, T = (y: number, x = 0) => `<text x="${x}" y="${y}">${word}</text>`;
  // copies a little to the left and right as well: on steep sides the snow slides off, like real snow
  let hide = ''; for (let k = 0; k < 11; k++) for (const x of [-5, 0, 5]) hide += T(100 + D + k * 9, x);
  const big = 'x="-200" y="-200" width="4000" height="600"', cap = (y: number, fill: string) => `<g transform="translate(0 ${y})" mask="url(#lgM)" fill="${fill}" stroke="${fill}">${T(100 - U)}</g>`;
  return `<svg class="word" viewBox="0 0 ${word.length * 60} 120" aria-hidden="true"><defs>
    <linearGradient id="lgF" gradientUnits="userSpaceOnUse" x1="0" y1="22" x2="0" y2="104"><stop offset="0" stop-color="#e4f6ff"/><stop offset=".38" stop-color="#9ddaff"/><stop offset=".72" stop-color="#5fb2f4"/><stop offset="1" stop-color="#3a7fdb"/></linearGradient>
    <filter id="lgD" filterUnits="userSpaceOnUse" ${big}><feTurbulence type="fractalNoise" baseFrequency="0.03 0" numOctaves="1" seed="11"/>
      <feComponentTransfer><feFuncR type="table" tableValues="0 .1 .25 .42 .55 .6 .62 .62 .6 .58 .56"/><feFuncG type="discrete" tableValues=".5"/><feFuncA type="discrete" tableValues="1"/></feComponentTransfer>
      <feDisplacementMap in="SourceGraphic" scale="22" xChannelSelector="G" yChannelSelector="R"/><feGaussianBlur stdDeviation=".8"/></filter>
    <mask id="lgM" maskUnits="userSpaceOnUse" ${big}><rect ${big} fill="#fff"/><g filter="url(#lgD)" fill="#000">${hide}</g></mask>
  </defs><g class="ink">${T(100)}${T(100 - U)}</g><g fill="url(#lgF)">${T(100)}</g>${cap(7, 'var(--ink)')}${cap(3.5, '#b3dbf8')}${cap(0, '#fff')}</svg>`;
}
/** sizes the logo word to its letters, once the font is there */
export function fitLogo(svg: SVGSVGElement, word: string) {
  const fit = () => {
    const c = document.createElement('canvas').getContext('2d')!; c.font = '700 100px Fredoka'; const m = c.measureText(word);
    const x0 = -m.actualBoundingBoxLeft - 12, y0 = 100 - m.actualBoundingBoxAscent - 19, w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 24 + word.length, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 30;
    svg.setAttribute('viewBox', `${x0} ${y0} ${w} ${h}`); svg.style.width = `${w / 100}em`; svg.style.height = `${h / 100}em`;
  };
  fit(); void document.fonts.load('700 100px Fredoka').then(fit);
}
export const el = (html: string, parent: HTMLElement = root) => { const d = document.createElement('div'); d.innerHTML = html.trim(); const e = d.firstElementChild as HTMLElement; parent.append(e); return e; };
const hud = el(`<div class="hud off">
  <div class="quest"><b></b><span></span></div><div class="stars"><i>${SPARK}</i> <b>0</b></div><div class="hearts"></div>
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
  h.innerHTML = max ? Array.from({ length: max }, (_, i) => `<i class="${i < n ? '' : 'gone'} ${same && i >= n && i < w.n ? 'lost' : ''} ${(same && i < n && i >= w.n) || (same && i >= w.max) ? 'got' : ''}">${HEART}</i>`).join('') : '';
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
