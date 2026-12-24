// Records the trailer scenes from the running game: node tools/trailer.mjs [only-this-clip ...]
// Every scene: 1920 x 1080 frames at 60 per second (Chrome screencast) and the game's own sounds (taken from the audio
// output, music muted). Captions are shown inside the page in the style of the game. Output: .work/trailer/<clip>/
// Then tools/trailer-cut.mjs puts the scenes together with the music.   BASE = address of the game (default :5210)
import { chromium } from 'playwright-core'; import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE ?? 'http://127.0.0.1:5210/', OUT = '.work/trailer', bot = readFileSync(new URL('./bot.js', import.meta.url), 'utf8');
const quest = (re, part = 'b') => `${re}.test(document.querySelector('.quest ${part}').textContent) && window.__t.G.control`;
export const CLIPS = [
  { name: 'title', url: '', dur: 3.4 },
  { name: 'intro', url: 'auto&step=0', cond: "[...document.querySelectorAll('.bub')].some((e) => /Psst/.test(e.textContent))", dur: 4.6, cap: 'A little snowball needs your help!' },
  { name: 'spies', url: 'auto&step=1', cond: quest('/Get him/', 'span'), dur: 4.4, cap: 'Unmask spies in terrible disguises' },
  { name: 'roll', url: 'auto&step=2', cond: quest('/Ball 1 of 2/'), wait: 1.2, dur: 4.4, cap: 'Roll the biggest snowman in the village' },
  { name: 'fight', url: 'auto&step=3', cond: quest('/Hit: [12]\\//', 'span'), dur: 4.8, cap: 'Win the snowball fight!' },
  { name: 'sumo', url: 'auto&step=4', cond: quest('/Fight 2/'), wait: 0.6, dur: 4.6, cap: 'Push rival snowmen off the ice' },
  { name: 'climb', url: 'auto&step=5', cond: quest('/Chapter 5/'), wait: 1.5, dur: 4.2, cap: 'Climb to the ice castle' },
  { name: 'boss', url: 'auto&step=6', cond: "[...document.querySelectorAll('.bub')].some((e) => /MEGA/.test(e.textContent))", dur: 5.8, cap: 'Beat Emperor Clink with snowballs!' },
  { name: 'fireworks', url: 'auto&step=8', cond: 'window.__t.G.control', show: true, wait: 16.5, dur: 6.6, cap: 'Ten golden flakes: the biggest fireworks!' },
  { name: 'end', url: '', dur: 4.6, end: true },
];
const CSS = `.quest,.prompt,.hearts,.stars,.corner{display:none!important}
.promo-cap{position:fixed;left:50%;top:10.5%;transform:translateX(-50%) scale(.5);opacity:0;font:700 66px Fredoka,sans-serif;color:#fff;
 -webkit-text-stroke:15px #1f2d5a;paint-order:stroke fill;filter:drop-shadow(0 7px 0 #1f2d5a66);white-space:nowrap;z-index:99;pointer-events:none;
 transition:transform .4s cubic-bezier(.3,1.7,.5,1),opacity .2s}
.promo-cap.on{opacity:1;transform:translateX(-50%) scale(1)} .promo-cap.off{opacity:0;transform:translateX(-50%) scale(.9);transition:.3s}
.screen .list{display:none!important} .screen{justify-content:flex-start!important;align-items:center!important;padding-top:5vh!important} .screen h1.logo{font-size:205px!important}
.promo-end{display:flex;flex-direction:column;align-items:center;gap:.2em;margin-top:.35em;color:#fff;font:700 58px Fredoka,sans-serif;
 -webkit-text-stroke:13px #1f2d5a;paint-order:stroke fill;filter:drop-shadow(0 6px 0 #1f2d5a66)} .promo-end small{font-size:.55em;-webkit-text-stroke-width:9px}`;
// taps the audio output: everything that goes to the speakers also goes to a recorder
const TAP = () => {
  const old = AudioNode.prototype.connect; let dest = null, rec = null, chunks = [];
  AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { if (!dest || dest.context !== this.context) dest = this.context.createMediaStreamDestination(); old.call(this, dest); } return old.call(this, d, ...a); };
  window.__recStart = () => { if (!dest) return 0; chunks = []; rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }); rec.ondataavailable = (e) => chunks.push(e.data); rec.start(); return Date.now() / 1000; };
  window.__recStop = () => new Promise((ok) => { if (!rec) return ok(''); rec.onstop = async () => { const u = new Uint8Array(await new Blob(chunks).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); ok(btoa(s)); }; rec.stop(); });
};
async function record(b, c) {
  const dir = `${OUT}/${c.name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(`${dir}/f`, { recursive: true });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'en-GB' }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(TAP);
  await p.goto(`${BASE}?test&${c.url}`); await p.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  await p.evaluate(() => { const T = window.__t; Object.assign(T.save, { music: 0, sfx: 1, name: 'Rolly' }); Object.assign(T.save.deco, { hat: 6, eyes: 1, scarf: 3, buttons: 2 }); if (T.save.step > 2) T.pal.g.dress(T.save.deco); });
  await p.keyboard.press('KeyQ'); await p.addStyleTag({ content: CSS });
  if (c.cond) { await p.evaluate(bot); await p.evaluate(() => { window.__t.G.speed = 2; }); await p.waitForFunction(c.cond, null, { timeout: 300000, polling: 30 }); await p.evaluate(() => { window.__t.G.speed = 1; }); }
  if (c.show) await p.evaluate(() => { const T = window.__t; clearInterval(window.__bot); T.input.bot = { x: 0, z: 0 }; T.save.stars = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; void T.bigShow(false); });
  if (c.end) await p.evaluate(() => { const s = document.querySelector('.screen'); s.insertAdjacentHTML('beforeend', '<div class="promo-end">Play free in your browser<small>Made for WinterGenJam 2026</small></div>'); });
  if (c.wait) await p.waitForTimeout(c.wait * 1000);
  const cdp = await ctx.newCDPSession(p), times = []; let n = 0;
  cdp.on('Page.screencastFrame', (f) => { writeFileSync(`${dir}/f/${String(n++).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); times.push(f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  const a0 = await p.evaluate(() => window.__recStart());
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 });
  if (c.cap) await p.evaluate(([cap, dur]) => { const e = document.createElement('div'); e.className = 'promo-cap'; e.textContent = cap; document.body.append(e); setTimeout(() => e.classList.add('on'), 250); setTimeout(() => e.classList.add('off'), dur * 1000 - 450); }, [c.cap, c.dur]);
  await p.waitForTimeout(c.dur * 1000 + 250); await cdp.send('Page.stopScreencast');
  const audio = await p.evaluate(() => window.__recStop()); if (audio) writeFileSync(`${dir}/sound.webm`, Buffer.from(audio, 'base64'));
  writeFileSync(`${dir}/info.json`, JSON.stringify({ ...c, times, a0, errors: errs }));
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((x, y) => x - y);
  console.log(`${c.name}: ${times.length} frames, worst gap ${(gaps.at(-1) * 1000).toFixed(0)} ms, sound ${audio ? 'yes' : 'no'}, errors ${errs.length}`);
  await ctx.close();
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2), b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  try { for (const c of CLIPS) if (!only.length || only.includes(c.name)) await record(b, c); } finally { await b.close(); }
}
