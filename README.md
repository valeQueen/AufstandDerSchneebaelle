# Aufstand der Schneebälle / Rise of the Snowballs

An adventure for the browser, made for the [Winter GenJam 2026](https://itch.io/jam/wintergenjam2026). Theme: **snowball**.

> Psst! Down here! A talking snowball needs your help: the other snowballs have had enough of being thrown around and want
> to rule the world. Find them, stop them, and watch your little friend grow into a giant snowman.

Idea and story: a child, 9 years old. Code, characters, sounds and music: Claude Opus 5.5. Everything is made of code, there
is not a single picture or sound file in the game (only the font Fredoka, SIL Open Font License).

```sh
npm install
npm run dev              # http://127.0.0.1:5210
tools/pack.sh            # release/rise-of-the-snowballs.zip for itch.io
node tools/extras.mjs stars   # single checks: easy3 to easy6, stars, cookies, show, sound
node tools/play.mjs 0 8  # a bot plays the whole game and reports defeats and errors (dev server must run)
```

| File | Chapter |
|---|---|
| `src/ch1.ts` | The snowball on the ground, three spies in disguise, the snowman contest |
| `src/ch2.ts` | The snowball fight at the fort, snowman against snowman on the ice |
| `src/ch3.ts` | The mountain, the fight against Emperor Clink, the party |
| `src/post.ts` | the picture after the 3D scene: glow, blur far away, colours, vignette, red edges when hurt (`?low` turns it off) |
| `src/party.ts`, `src/fireworks.ts` | Granny Hilda's cookies, the big fireworks for all ten golden flakes |
| `src/game.ts` | What all chapters share: walking, throwing, the friend, the camera |
| `src/world.ts` | Village, lake, fort, slope and summit |
| `src/nature.ts` | Pines with snow on their branches, bare trees, rocks, bushes, the far forest and the mountains |
| `src/snowguy.ts`, `src/people.ts` | Everybody made of snow, everybody else |
| `src/sculpt.ts` | The character style ("Funkelfilz"): soft shapes melted into one surface in worker threads, felt material, ink outline, sparkle eyes |
| `src/gfx.ts`, `src/audio.ts`, `src/ui.ts`, `src/input.ts`, `src/save.ts` | Drawing, sound, speech and menus, controls, saved game and languages |
