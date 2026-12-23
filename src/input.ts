// Keyboard, mouse, gamepad and touch become one stick and three buttons.
import { canvas } from './core';

export type Btn = 'throw' | 'act' | 'dodge' | 'pause';
const keys = new Set<string>();
const hit = new Set<Btn>();       // pressed since the last step
const held = new Set<Btn>();
export const input = {
  x: 0, z: 0, touch: false, pad: false,
  /** the right gamepad stick: throws in its direction while it is pushed */
  stick2: null as null | { x: number; z: number },
  /** where the mouse points on the screen (-1..1), set with every click */
  aim: null as null | { x: number; y: number },
  bot: null as null | { x: number; z: number },
  pressed: (b: Btn) => hit.has(b),
  held: (b: Btn) => held.has(b),
  push: (b: Btn) => { hit.add(b); },
  eat: (b: Btn) => { const h = hit.has(b); hit.delete(b); return h; },
  clear: () => hit.clear(),
};
const MAP: Record<string, Btn> = { Space: 'throw', KeyF: 'throw', KeyJ: 'throw', KeyE: 'act', Enter: 'act', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyK: 'dodge', Escape: 'pause', KeyP: 'pause' };
const typing = () => document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'text';
addEventListener('keydown', (e) => {
  if (typing()) return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  input.touch = false; input.pad = false;
  keys.add(e.code);
  const b = MAP[e.code]; if (b) { hit.add(b); held.add(b); if (b === 'throw') input.aim = null; }
});
addEventListener('keyup', (e) => { keys.delete(e.code); const b = MAP[e.code]; if (b) held.delete(b); });
addEventListener('blur', () => { keys.clear(); held.clear(); stick.x = stick.y = 0; });
addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  input.touch = false;
  input.aim = { x: (e.clientX / innerWidth) * 2 - 1, y: -(e.clientY / innerHeight) * 2 + 1 };
  hit.add(e.button === 2 ? 'dodge' : 'throw');
});

// touch: left half is the stick, buttons sit in the right corner
const stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0 };
export function touchControls(root: HTMLElement) {
  const el = document.createElement('div'); el.className = 'touch';
  el.innerHTML = '<div class="pad"><i></i></div><button data-b="throw">❄</button><button data-b="act">E</button><button data-b="dodge">»</button>';
  root.append(el);
  const pad = el.querySelector('.pad') as HTMLElement, knob = pad.querySelector('i') as HTMLElement;
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    input.touch = true; document.body.classList.add('touching');
    if (e.target !== canvas || e.clientX > innerWidth * 0.55 || stick.id !== -1) return;
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY });
    pad.style.left = `${e.clientX}px`; pad.style.top = `${e.clientY}px`; pad.classList.add('on');
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    const dx = (e.clientX - stick.ox) / 50, dy = (e.clientY - stick.oy) / 50, l = Math.max(1, Math.hypot(dx, dy));
    stick.x = dx / l; stick.y = dy / l; knob.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`;
  });
  const up = (e: PointerEvent) => { if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; knob.style.transform = ''; pad.classList.remove('on'); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  for (const b of el.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); input.aim = null; hit.add(b.dataset.b as Btn); });
}

const was: boolean[] = [];
export function pollInput() {
  let x = 0, z = 0; input.stick2 = null;
  const k = (...c: string[]) => c.some((v) => keys.has(v)) ? 1 : 0;
  x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
  if (stick.id !== -1) { x = stick.x; z = stick.y; }
  for (const p of navigator.getGamepads?.() ?? []) {
    if (!p || !p.connected) continue;
    const gx = p.axes[0] ?? 0, gz = p.axes[1] ?? 0;
    if (Math.hypot(gx, gz) > 0.25) { x = gx; z = gz; input.pad = true; }
    const ax = p.axes[2] ?? 0, az = p.axes[3] ?? 0, al = Math.hypot(ax, az); if (al > 0.55) { input.stick2 = { x: ax / al, z: az / al }; input.pad = true; input.aim = null; }
    const d = (i: number) => p.buttons[i]?.pressed;
    if (d(14)) x = -1; if (d(15)) x = 1; if (d(12)) z = -1; if (d(13)) z = 1;
    const list: [number, Btn][] = [[0, 'act'], [2, 'throw'], [7, 'throw'], [1, 'dodge'], [5, 'dodge'], [9, 'pause']];
    for (const [i, b] of list) { const on = !!d(i); if (on && !was[i]) { hit.add(b); input.pad = true; if (b === 'throw') input.aim = null; } was[i] = on; }
    break;
  }
  if (input.bot) { x = input.bot.x; z = input.bot.z; }
  const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
  input.x = x; input.z = z;
}
/** a short buzz in the gamepad; does nothing without one */
export function rumble(strong: number, weak: number, ms: number) {
  if (!input.pad) return;
  for (const p of navigator.getGamepads?.() ?? []) { const a = (p as unknown as { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } } | null)?.vibrationActuator; if (a?.playEffect) { a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) }).catch(() => undefined); return; } }
}
/** The name of a button as the player sees it. */
export const keyName = (b: Btn) => input.touch ? { throw: '❄', act: 'E', dodge: '»', pause: 'II' }[b]
  : input.pad ? { throw: 'X', act: 'A', dodge: 'B', pause: 'Start' }[b] : { throw: '␣', act: 'E', dodge: '⇧', pause: 'P' }[b];
