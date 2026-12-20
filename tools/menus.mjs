// Clicks through the menus like a person: new game, dressing, intro by keyboard, pause, language, restart, continue.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', headless: true, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] }), out = []; let code = 0;
const ok = (n, v) => { out.push(`${v ? 'ok  ' : 'FAIL'} ${n}`); if (!v) code = 1; };
try {
  const c = await b.newContext({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' }), p = await c.newPage(), url = `${process.env.BASE ?? 'http://127.0.0.1:5210/'}?test`; p.on('pageerror', (e) => { out.push(e.stack); code = 1; });
  const T = (f) => p.evaluate(f), btn = (t) => p.locator('button', { hasText: t }).first(), step = () => T(() => window.__t.save.step);
  await p.goto(url); await btn('Neues Spiel').click(); await p.waitForSelector('.side'); for (const x of await p.locator('.row button:last-child').all()) await x.click(); await p.waitForTimeout(200); ok('child is dressed', await T(() => Object.values(window.__t.save.look).join() === '1,2,5,1')); await btn('Los geht').click();
  await p.waitForFunction(() => window.__t.G.control, null, { timeout: 15000 }); ok('new game starts', (await step()) === 0); const z0 = await T(() => window.__t.kid.p.pos.z);
  await p.keyboard.down('w'); await p.waitForTimeout(600); ok('walking with W', (await T(() => window.__t.kid.p.pos.z)) < z0 - 1.5); await p.waitForFunction(() => !window.__t.G.control, null, { timeout: 8000 }); await p.keyboard.up('w');
  for (let i = 0; i < 60 && !(await p.locator('.opts button').count()); i++) { await p.keyboard.press('e'); await p.waitForTimeout(120); } await btn('Eigener Name').click(); await p.fill('input[type=text]', 'Wuschel'); await p.keyboard.press('Enter');
  for (let i = 0; i < 60 && (await step()) === 0; i++) { await p.keyboard.press('e'); await p.waitForTimeout(120); } ok('own name, intro by keyboard', (await step()) === 1 && (await T(() => window.__t.save.name)) === 'Wuschel');
  await p.waitForFunction(() => window.__t.G.control); await p.keyboard.press('Space'); await p.waitForTimeout(100); ok('throwing with space', await T(() => window.__t.kid.throwCd > 0)); await p.keyboard.press('p'); await p.waitForSelector('.card'); const a = await T(() => window.__t.G.time); await p.waitForTimeout(300); ok('pause stops the clock', a === (await T(() => window.__t.G.time)));
  await btn('English').click(); await btn('Keep playing').waitFor(); ok('language changes', true); await btn('Restart').click(); await p.waitForFunction(() => window.__t?.G.control, null, { timeout: 15000 }); ok('chapter restarts', (await step()) === 1 && (await T(() => window.__t.save.name)) === 'Wuschel');
  await p.goto(url); await btn('Continue').click(); await p.waitForFunction(() => window.__t.G.control, null, { timeout: 15000 }); ok('continue from the title', (await step()) === 1);
  await p.goto(url); await btn('New game').click(); await btn('Let’s go').click(); await p.waitForFunction(() => window.__t?.G.control && window.__t.save.step === 0, null, { timeout: 20000 }); ok('new game over an old one', true);
} catch (e) { out.push(String(e).slice(0, 600)); code = 1; } finally { await b.close(); } console.log(out.join('\n')); process.exit(code);
