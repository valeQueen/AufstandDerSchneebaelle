// All sounds and all music are calculated here, there is not a single sound file.
import { save } from './save';

let ctx: AudioContext | null = null, musicBus: GainNode, sfxBus: GainNode, noise: AudioBuffer;
export function startAudio() {
  if (ctx) { void ctx.resume(); return; }
  try { ctx = new AudioContext(); } catch { return; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); musicBus.connect(comp); sfxBus.connect(comp);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumes(); setInterval(schedule, 50);
}
export function volumes() { if (!ctx) return; musicBus.gain.value = save.music * 0.5; sfxBus.gain.value = save.sfx; }
export const audioPause = (p: boolean) => { if (ctx) void (p ? ctx.suspend() : ctx.resume()); };

function tone(f: number, dur: number, o: { type?: OscillatorType; gain?: number; to?: number; at?: number; attack?: number; bus?: GainNode } = {}) {
  if (!ctx) return;
  const at = o.at ?? ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type ?? 'sine'; osc.frequency.setValueAtTime(f, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(o.gain ?? 0.2, at + (o.attack ?? 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(o.bus ?? sfxBus); osc.start(at); osc.stop(at + dur + 0.02);
}
function hiss(dur: number, f: number, o: { gain?: number; q?: number; to?: number; type?: BiquadFilterType; at?: number; bus?: GainNode } = {}) {
  if (!ctx) return;
  const at = o.at ?? ctx.currentTime, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; b.type = o.type ?? 'bandpass'; b.Q.value = o.q ?? 1; b.frequency.setValueAtTime(f, at);
  if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  g.gain.setValueAtTime(o.gain ?? 0.3, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(b).connect(g).connect(o.bus ?? sfxBus); s.start(at, Math.random() * 0.8); s.stop(at + dur + 0.02);
}
const now = (d = 0) => (ctx?.currentTime ?? 0) + d;
const bell = (f: number, at: number, gain: number, dur = 0.9, bus?: GainNode) => {
  tone(f, dur, { at, gain, bus }); tone(f * 3.01, dur * 0.35, { at, gain: gain * 0.28, bus }); tone(f * 2, dur * 0.6, { at, gain: gain * 0.2, bus });
};
export const sfx = {
  throw: () => hiss(0.22, 500, { to: 1900, gain: 0.35, q: 1.5 }),
  splat: (v = 1) => { hiss(0.16, 1500, { to: 300, gain: 0.5 * v, type: 'lowpass' }); tone(150, 0.1, { to: 60, gain: 0.25 * v }); },
  step: () => hiss(0.07, 2400 + Math.random() * 900, { gain: 0.055, q: 0.8 }),
  roll: () => hiss(0.12, 500, { gain: 0.08, q: 0.7 }),
  dodge: () => hiss(0.3, 1600, { to: 400, gain: 0.25, q: 0.8 }),
  hurt: () => { tone(420, 0.25, { type: 'triangle', to: 160, gain: 0.3 }); sfx.splat(0.8); },
  pop: () => tone(300, 0.12, { to: 900, gain: 0.25 }),
  click: () => tone(720, 0.06, { type: 'triangle', gain: 0.12 }),
  star: () => [0, 1, 2].forEach((i) => bell([1047, 1319, 1568][i], now(i * 0.07), 0.14, 0.7)),
  grow: () => [0, 1, 2, 3, 4, 5].forEach((i) => tone([262, 330, 392, 523, 659, 784][i], 0.22, { type: 'triangle', at: now(i * 0.07), gain: 0.2 })),
  win: () => [0, 1, 2, 3, 4].forEach((i) => { const f = [523, 523, 659, 784, 1047][i], at = now([0, 0.14, 0.28, 0.42, 0.6][i]); tone(f, i > 3 ? 0.9 : 0.2, { type: 'square', at, gain: 0.08 }); bell(f, at, 0.14); }),
  lose: () => [0, 1, 2].forEach((i) => tone([392, 330, 233][i], 0.35, { type: 'triangle', at: now(i * 0.2), gain: 0.22 })),
  splash: () => { hiss(0.6, 900, { to: 250, gain: 0.6, q: 0.5 }); tone(200, 0.3, { to: 600, gain: 0.15 }); },
  boom: () => { tone(110, 0.5, { to: 32, gain: 0.7 }); hiss(0.5, 700, { to: 90, gain: 0.6, type: 'lowpass' }); },
  crack: () => [0, 0.07, 0.16].forEach((d) => hiss(0.1, 3200, { at: now(d), gain: 0.4, q: 3 })),
  warn: () => { tone(660, 0.1, { type: 'square', gain: 0.07 }); tone(880, 0.14, { type: 'square', at: now(0.12), gain: 0.07 }); },
  roar: () => { tone(120, 0.9, { type: 'sawtooth', to: 55, gain: 0.3, attack: 0.08 }); hiss(0.8, 350, { gain: 0.35, q: 0.8 }); },
  bang: () => { hiss(0.5, 1200, { to: 200, gain: 0.3, type: 'lowpass' }); bell(1200 + Math.random() * 900, now(0.05), 0.05, 0.8); },
  rocket: () => tone(500, 0.8, { to: 1700, gain: 0.035, attack: 0.1 }),
  firework: (k: number) => { tone(95, 0.6, { to: 30, gain: 0.4 * k }); hiss(0.7, 1400, { to: 120, gain: 0.35 * k, type: 'lowpass' }); for (let i = 0; i < 7; i++) hiss(0.05, 4500, { at: now(0.35 + Math.random() * 0.9), gain: 0.07, q: 2 }); },
  munch: () => [0, 0.13, 0.27].forEach((d) => hiss(0.08, 1800, { at: now(d), gain: 0.3, q: 1.2 })),
  /** the babble voice of everyone who talks */
  talk: (pitch: number) => { const f = pitch * (0.85 + Math.random() * 0.4); tone(f, 0.075, { type: 'triangle', to: f * (0.8 + Math.random() * 0.5), gain: 0.13 }); },
};

// ---- music: chords and a tune per track, eighth notes
interface Track { bpm: number; beats: number; chords: string[]; tune: string; drums?: 'soft' | 'march' | 'fast'; bass?: 'oom' | 'drive'; lead?: OscillatorType }
const N: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freq = (n: string) => { const m = /^([A-G])(#|b)?(\d)$/.exec(n)!; return 440 * 2 ** ((N[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12 - 9) / 12); };
const chordNotes = (c: string) => { const minor = c.endsWith('m'), root = freq(`${minor ? c.slice(0, -1) : c}3`); return [root, root * 2 ** ((minor ? 3 : 4) / 12), root * 2 ** (7 / 12)]; };
const TRACKS: Record<string, Track> = {
  village: { bpm: 112, beats: 6, bass: 'oom', drums: 'soft', chords: ['G', 'Em', 'C', 'D', 'G', 'C', 'D', 'G'],
    tune: 'D5 . G5 . B5 . | A5 . G5 . E5 . | G5 . E5 . C5 . | D5 . . . A4 . | B4 . D5 . G5 . | E5 . G5 . C6 . | B5 . A5 . F#5 . | G5 . . . . .' },
  calm: { bpm: 84, beats: 6, chords: ['C', 'Am', 'F', 'G', 'Em', 'Am', 'F', 'G'],
    tune: 'E5 . . . G5 . | C6 . . B5 A5 . | A5 . . . F5 . | G5 . . . . . | B5 . . . G5 . | A5 . . E5 C5 . | F5 . A5 . G5 . | D5 . . . . .' },
  contest: { bpm: 132, beats: 8, bass: 'oom', drums: 'soft', chords: ['C', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'C'],
    tune: 'G5 E5 . E5 G5 E5 C5 . | A5 F5 . F5 A5 . C6 . | B5 G5 . G5 D5 E5 F5 . | E5 . G5 . C5 . . . | C6 . B5 A5 E5 . A5 . | F5 . A5 . D5 . F5 . | G5 A5 B5 G5 D6 . B5 . | C6 . G5 . C6 . . .' },
  battle: { bpm: 144, beats: 8, bass: 'drive', drums: 'march', lead: 'square', chords: ['Am', 'Am', 'F', 'G', 'Am', 'Dm', 'E', 'Am'],
    tune: 'A4 . C5 E5 . E5 D5 C5 | A4 . C5 E5 A5 . G5 E5 | F5 . A5 . G5 F5 E5 F5 | G5 . D5 . B4 . D5 . | E5 . A5 . C6 . B5 A5 | F5 . D5 . A5 . F5 . | E5 G#5 . B5 . G#5 E5 . | A5 . E5 . A4 . . .' },
  sumo: { bpm: 108, beats: 8, bass: 'drive', drums: 'march', lead: 'square', chords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Gm', 'A', 'Dm'],
    tune: 'D5 . D5 . F5 . D5 . | A4 . D5 . F5 E5 D5 . | Bb4 . D5 . F5 . D5 . | C5 . E5 . G5 . . . | D5 . F5 . A5 . F5 . | G5 . Bb5 . A5 G5 F5 . | E5 . C#5 . A4 . C#5 E5 | D5 . . . D5 . . .' },
  boss: { bpm: 158, beats: 8, bass: 'drive', drums: 'fast', lead: 'sawtooth', chords: ['Em', 'C', 'D', 'B', 'Em', 'Am', 'B', 'Em'],
    tune: 'E5 . B4 E5 G5 . F#5 E5 | C5 . E5 G5 C6 . B5 G5 | A5 . F#5 D5 A5 . G5 F#5 | D#5 . F#5 . B5 . A5 F#5 | G5 . E5 B5 . G5 E5 B5 | C6 . A5 E5 C6 . B5 A5 | B5 . F#5 D#5 B4 D#5 F#5 A5 | G5 F#5 E5 . E5 . . .' },
};
let cur: { tr: Track; bars: string[][]; step: number; at: number } | null = null, wanted = '';
export function music(name: string) {
  if (wanted === name) return; wanted = name;
  const tr = TRACKS[name];
  cur = tr ? { tr, bars: tr.tune.split('|').map((b) => b.trim().split(/\s+/)), step: 0, at: 0 } : null;
}
function schedule() {
  if (!ctx || !cur || ctx.state !== 'running') return;
  if (cur.at < ctx.currentTime) cur.at = ctx.currentTime + 0.08;
  const { tr, bars } = cur, len = 30 / tr.bpm;
  while (cur.at < ctx.currentTime + 0.25) {
    const bar = Math.floor(cur.step / tr.beats), b = bar % tr.chords.length, i = cur.step % tr.beats, at = cur.at, loop = Math.floor(bar / tr.chords.length);
    const ch = chordNotes(tr.chords[b]), n = bars[b][i];
    if (i === 0) for (const f of ch) tone(f, len * tr.beats * 1.05, { type: 'triangle', at, gain: 0.05, attack: 0.15, bus: musicBus });
    const half = tr.beats === 6 ? 6 : 4;
    if (tr.bass === 'oom') {
      if (i % half === 0) tone(ch[i === 0 ? 0 : 2] / 2, len * 1.8, { type: 'triangle', at, gain: 0.26, bus: musicBus });
      else if (i % 2 === 0) for (const f of ch) tone(f * 2, len * 0.7, { type: 'triangle', at, gain: 0.05, bus: musicBus });
    } else if (tr.bass === 'drive') tone(ch[i === 6 ? 2 : 0] / 2, len * 0.85, { type: 'sawtooth', at, gain: i % 2 ? 0.06 : 0.11, bus: musicBus });
    else bell(ch[[0, 1, 2, 1, 2, 1][i % 6]] * 2, at, 0.05, 0.8, musicBus);
    // every second time round the tune rests for half of the piece, so that it does not get on your nerves
    if (n && n !== '.' && !(loop % 3 === 2 && b < 4)) {
      const f = freq(n);
      if (tr.lead) tone(f, len * 1.5, { type: tr.lead, at, gain: 0.045, bus: musicBus });
      bell(f, at, 0.13, 0.8, musicBus);
    }
    if (tr.drums) {
      if (i % 2 === 0) hiss(0.04, 7500, { at, gain: 0.05, q: 2, bus: musicBus });
      if (tr.drums !== 'soft') {
        if (i % 4 === 0 || (tr.drums === 'fast' && i === 3)) tone(120, 0.16, { to: 42, at, gain: 0.42, bus: musicBus });
        if (i % 4 === 2) hiss(0.12, 1900, { at, gain: 0.2, q: 0.7, bus: musicBus });
        if (tr.drums === 'fast') hiss(0.03, 9000, { at, gain: 0.05, bus: musicBus });
      }
    }
    cur.step++; cur.at += len;
  }
}
