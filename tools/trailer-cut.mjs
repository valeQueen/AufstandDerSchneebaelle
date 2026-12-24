// Puts the recorded trailer scenes together: node tools/trailer-cut.mjs   (first: node tools/trailer.mjs)
// Music: the game's own tracks, calculated without speakers in a browser (needs the dev server, DEV = its address).
// Sounds of each scene: recorded with the scene. Result: release/trailer.mp4 (1920 x 1080, 60 fps) and release/teaser.gif
import { chromium } from 'playwright-core'; import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { CLIPS } from './trailer.mjs';
const DEV = process.env.DEV ?? 'http://127.0.0.1:5210/', OUT = '.work/trailer', FADE = 0.4, FPS = 60;
const info = CLIPS.map((c) => JSON.parse(readFileSync(`${OUT}/${c.name}/info.json`, 'utf8')));
const start = []; let t = 0; for (const c of info) { start.push(t); t += c.dur - FADE; } const total = t + FADE;

// 1. every scene as an even 60 frames per second: for each moment the newest picture that was there
for (const [i, c] of info.entries()) {
  const seq = `${OUT}/${c.name}/seq`; rmSync(seq, { recursive: true, force: true }); mkdirSync(seq);
  let j = 0; for (let k = 0; k < Math.round(c.dur * FPS); k++) { const at = c.times[0] + k / FPS + 1e-4; while (j + 1 < c.times.length && c.times[j + 1] <= at) j++; symlinkSync(`../f/${String(j).padStart(5, '0')}.jpg`, `${seq}/${String(k).padStart(5, '0')}.jpg`); }
}

// 2. music: one track per part of the story, they blend into each other at the cuts
const at = (name) => start[info.findIndex((c) => c.name === name)];
const PARTS = [['village', 0, at('fight')], ['battle', at('fight'), at('boss')], ['boss', at('boss'), at('fireworks')], ['contest', at('fireworks'), total]];
mkdirSync('.work/snd', { recursive: true });
writeFileSync('.work/snd/audio_music.ts', readFileSync('src/audio.ts', 'utf8').replace("from './save'", "from '/src/save'").replace('volumes(); setInterval(schedule, 50);', 'volumes();')
  .replace('function schedule() {', 'export function schedule() {').replace("if (!ctx || !cur || ctx.state !== 'running') return;", 'if (!ctx || !cur) return;'));
const b = await chromium.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--mute-audio'] });
for (const [track, a, z] of PARTS) {
  const p = await b.newPage(); await p.goto(`${DEV}tools/trailer-music.html?track=${track}&len=${(z - a + 1.2).toFixed(2)}`);
  await p.waitForFunction(() => document.title === 'done', null, { timeout: 120000 }); writeFileSync(`${OUT}/music-${track}.wav`, Buffer.from(await p.evaluate(() => window.__wav), 'base64')); await p.close();
}
await b.close();

// 3. sound: scene sounds where they belong, the music a little louder below them, then the same loudness as other
//    videos: measured first, then one even step up, only the loudest snaps are caught by a limiter (nothing pumps)
const aIn = [], aFil = [], mix = [];
for (const [i, c] of info.entries()) {
  if (!existsSync(`${OUT}/${c.name}/sound.webm`)) continue; const k = aIn.push('-i', `${OUT}/${c.name}/sound.webm`) / 2 - 1;
  const off = Math.max(0, c.times[0] - c.a0), d = c.dur, ms = Math.round(start[i] * 1000);
  aFil.push(`[${k}:a]atrim=start=${off.toFixed(3)}:duration=${d},asetpts=PTS-STARTPTS,afade=t=in:d=0.1,afade=t=out:st=${(d - 0.3).toFixed(3)}:d=0.3,adelay=${ms}|${ms}[s${i}]`); mix.push(`[s${i}]`);
}
for (const [j, [track, a, z]] of PARTS.entries()) {
  const k = aIn.push('-i', `${OUT}/music-${track}.wav`) / 2 - 1, len = z - a + 0.6, ms = Math.round(Math.max(0, a - 0.3) * 1000), out = j === PARTS.length - 1 ? 1.6 : 0.6;
  aFil.push(`[${k}:a]atrim=0:${len.toFixed(3)},asetpts=PTS-STARTPTS,volume=5dB${j ? ',afade=t=in:d=0.6' : ''},afade=t=out:st=${(len - out).toFixed(3)}:d=${out},adelay=${ms}|${ms}[m${j}]`); mix.push(`[m${j}]`);
}
aFil.push(`${mix.join('')}amix=inputs=${mix.length}:normalize=0:duration=longest,atrim=0:${total.toFixed(3)},acompressor=threshold=-20dB:ratio=2.5:attack=8:release=180:makeup=2`);
execFileSync('ffmpeg', ['-y', '-v', 'error', ...aIn, '-filter_complex', aFil.join(';'), '-ar', '48000', '-c:a', 'pcm_s24le', `${OUT}/mix.wav`], { stdio: 'inherit' });
const LN = 'loudnorm=I=-14:TP=-1.5:LRA=11', m = JSON.parse(spawnSync('ffmpeg', ['-hide_banner', '-i', `${OUT}/mix.wav`, '-af', `${LN}:print_format=json`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0]
  ?? (() => { throw new Error('loudness not measured'); })());
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${OUT}/mix.wav`, '-af', `volume=${(-14 - m.input_i).toFixed(2)}dB,alimiter=limit=0.75:attack=4:release=80:level=disabled`, '-c:a', 'pcm_s24le', `${OUT}/mix-even.wav`], { stdio: 'inherit' });

// 4. picture: cross-fades between the scenes, fade in from and out to black
const args = ['-y', '-v', 'error'], fil = [];
for (const c of info) args.push('-framerate', String(FPS), '-i', `${OUT}/${c.name}/seq/%05d.jpg`);
let v = '[0:v]'; for (let i = 1; i < info.length; i++) { fil.push(`${v}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${start[i].toFixed(3)}[x${i}]`); v = `[x${i}]`; }
fil.push(`${v}fade=t=in:st=0:d=0.5,fade=t=out:st=${(total - 0.9).toFixed(3)}:d=0.9,format=yuv420p[v]`);
mkdirSync('release', { recursive: true });
execFileSync('ffmpeg', [...args, '-i', `${OUT}/mix-even.wav`, '-filter_complex', fil.join(';'), '-map', '[v]', '-map', `${info.length}:a`, '-t', total.toFixed(3), '-r', String(FPS),
  '-c:v', 'libopenh264', '-b:v', '16M', '-maxrate', '20M', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'release/trailer.mp4'], { stdio: 'inherit' });

// 5. a short silent loop for the page: snowball fight, emperor, fireworks (480 px, 12 frames per second, under 3 MB)
const g = [['fight', 0.8, 2.2], ['boss', 0.6, 2.4], ['fireworks', 1.4, 2.6]].map(([name, a, d]) => `trim=start=${(at(name) + a).toFixed(2)}:duration=${d},setpts=PTS-STARTPTS`);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', 'release/trailer.mp4', '-filter_complex',
  `[0:v]split=3[a][b][c];[a]${g[0]}[g0];[b]${g[1]}[g1];[c]${g[2]}[g2];[g0][g1][g2]concat=n=3:v=1,fps=12,scale=480:-2:flags=lanczos,split[s1][s2];[s1]palettegen=max_colors=96:stats_mode=diff[p];[s2][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
  'release/teaser.gif'], { stdio: 'inherit' });
console.log(`trailer: ${total.toFixed(1)} s`);
