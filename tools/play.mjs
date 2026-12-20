// Lets the bot play: node tools/play.mjs <first step> <last step> [seconds]   prints times, defeats and errors, takes a picture of every step
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
const [, , from = '0', upto = '8', max = '240'] = process.argv; mkdirSync('.work', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] }); let code = 1;
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, locale: process.env.L ?? 'de-DE' }), log = new Set();
  p.on('console', (m) => { if (m.type() === 'error') log.add(m.text().slice(0, 500)); }); p.on('pageerror', (e) => log.add(e.stack.slice(0, 700)));
  await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:5210/'}?test&auto&step=${from}`); await p.waitForFunction(() => window.__ready, null, { timeout: 30000 }); await p.evaluate(() => { window.__t.G.speed = 3; }); await p.evaluate(readFileSync(new URL('./bot.js', import.meta.url), 'utf8'));
  const end = Date.now() + max * 1000; let i = 0, s = Number(from), was = '', still = 0; while (Date.now() < end) { await p.waitForTimeout(1000); s = await p.evaluate(() => window.__t.save.step); if (++i % (process.env.EVERY ?? 8) === 0) await p.screenshot({ path: `.work/play${from}_${String(i).padStart(3, '0')}.png` }); if (s >= Number(upto)) { code = 0; break; } if (log.size > 5) break; const now = await p.evaluate(() => { const T = window.__t; return [T.save.step, T.kid.p.pos.x.toFixed(1), T.kid.p.pos.z.toFixed(1), document.querySelector('.talk p').textContent, document.querySelector('.banner b').textContent].join(); }); still = now === was ? still + 1 : 0; was = now; if (still > 30) { log.add('nothing moves any more'); break; } }
  await p.screenshot({ path: `.work/play${from}_end.png` }); console.log(`from ${from}: ${code ? 'NOT FINISHED' : 'ok'}, step ${s}\n${(await p.evaluate(() => { const T = window.__t; return [...window.__log, JSON.stringify({ x: T.kid.p.pos.x, z: T.kid.p.pos.z, control: T.G.control, hp: T.kid.hp })]; })).join('\n')}\n${[...log].join('\n') || 'no errors'}`);
} finally { await b.close(); } process.exit(code);
