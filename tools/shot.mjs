// Pictures of the running game: node tools/shot.mjs '<query>' <name> <ms,ms,...> [js before] [WxH]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [, , query = '', name = 'shot', times = '1500', js = '', size = '1280x720'] = process.argv, [width, height] = size.split('x').map(Number);
mkdirSync('.work', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width, height }, locale: process.env.L ?? 'de-DE' }); const log = new Set();
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.add(`[${m.type()}] ${m.text().slice(0, 600)}`); }); p.on('pageerror', (e) => log.add(`[pageerror] ${e.stack}`));
  await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:5210/'}?test&${query}`); await p.waitForFunction(() => window.__ready, null, { timeout: 30000 }); if (js) console.log('js ->', await p.evaluate(js));
  let t0 = 0; for (const [i, t] of times.split(',').map(Number).entries()) { await p.waitForTimeout(t - t0); t0 = t; await p.screenshot({ path: `.work/${name}_${i}.png` }); }
  console.log([...log].join('\n') || 'no errors');
} finally { await b.close(); }
