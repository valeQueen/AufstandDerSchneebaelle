# Veröffentlichen: Schritt für Schritt

Bisher ist nichts hochgeladen und kein Konto verknüpft.

**Abgabe:** Laut itch.io bis 24.12.2026, 15:00 Uhr. Die Seite nennt keine Zeitzone, und hypolayer nennt für denselben Jam
19:00 Uhr EST. Am besten spätestens am **23.12.** abgeben.

## 1. Konten (macht Papa oder Mama)

- **itch.io:** Nutzer müssen laut Bedingungen mindestens 13 sein. Wer veröffentlicht, muss 18 sein oder die Zustimmung der
  Eltern haben. Das Konto also als Elternteil anlegen, eigene E-Mail, Fantasiename ohne echten Namen des Kindes.
- **hypolayer** (nur nötig, wenn man einen Preis gewinnen möchte): zweites Konto unter https://git.hypolayer.com.
- Der Veranstalter hat zu Kindern geschrieben: „Yes, separate accounts if they want to win prizes :)“.
  Am besten kurz nachfragen, ob ein Konto in Ordnung ist, das ein Elternteil für das Kind führt.

## 2. Spiel auf itch.io

Alles für die Seite liegt in `release/` (wird nicht ins Repo gelegt):

| Datei | Wofür |
|---|---|
| `rise-of-the-snowballs.zip` | das Spiel (`tools/pack.sh`) |
| `cover.png` | Titelbild, 630 × 500 in doppelter Schärfe (1260 × 1000) |
| `screenshot-1.png` … `screenshot-7.png` | Bilder für die Seite, 1920 × 1080 (`tools/pics.mjs`) |
| `teaser.gif` | kurze Schleife ohne Ton (Schlacht, Kaiser, Feuerwerk), unter 3 MB, passt zu den Bildern |
| `trailer.mp4` | Trailer, 44 s, 1920 × 1080, 60 Bilder pro Sekunde, mit Musik und Geräuschen aus dem Spiel |

1. `tools/pack.sh` baut das Zip und prüft es auf private Wörter.
2. *Upload new project* → Art **HTML**, ZIP hochladen, **This file will be played in the browser** ankreuzen.
3. Größe 1280 × 720, *Fullscreen button* an, *Mobile friendly* an (Querformat).
4. *Cover image*: `cover.png`. *Screenshots*: die sieben Bilder, gern auch `teaser.gif`.
5. *Gameplay video or trailer*: itch.io nimmt nur einen Link zu YouTube oder Vimeo. Also `trailer.mp4` dort mit einem
   Elternkonto hochladen (öffentlich oder „nicht gelistet“) und den Link eintragen. YouTube fragt, ob das Video
   „speziell für Kinder“ ist: **Ja**, das Spiel ist für Kinder gemacht.
6. KI-Angabe im Formular: **ja**, für Code, Grafik, Ton und Text.
7. Sichtbarkeit **Public**, einmal selbst spielen, dann auf der Jam-Seite *Submit your project*.

Neu machen (der Testserver muss laufen, `npx vite --port 5210`):

- Bilder: `node tools/pics.mjs`
- Trailer: `node tools/trailer.mjs` nimmt die Szenen auf (etwa 5 Minuten), `node tools/trailer-cut.mjs` schneidet sie mit
  der Spielmusik zusammen und macht auch das GIF. Die Untertitel stehen in `tools/trailer.mjs`.

## 3. Pylon (für die Preise)

`tools/pylon.sh` benutzt Pylon mit einem eigenen, getrennten Ordner. Das Konto von Papa bleibt unberührt, und es wird nur
eine bereinigte Kopie der Gespräche benutzt (`tools/clean_sessions.py`: nur die Felder des Gesprächs, keine Bilder, keine
Ergebnisse von Befehlen außerhalb des Spiels, keine E-Mail-Adressen, Tokens oder privaten Wörter). Pylon sieht das Spiel
unter dem neutralen Pfad `/mnt/AufstandDerSchneebaelle`, der echte Ordnername wird nie hochgeladen.

```sh
tools/pylon.sh commit -am "..."     # merkt sich, aus welchem Gespräch der Commit kommt
tools/pylon.sh status               # was noch nicht hochgeladen ist
tools/pylon.sh push                 # lädt die bereinigten Gespräche zu hypolayer, dann git push zu GitHub
```

Die Anmeldung (`tools/pylon.sh login`) ist schon passiert, mit dem Konto für dieses Spiel. Git schickt über den
SSH-Schlüssel des Spiel-Kontos zu GitHub (in `.git/config` eingetragen, nicht im Repository).

Wörter, die nie hochgeladen werden sollen (Namen, Orte), stehen in `~/.local/state/snowball-uprising/private.txt`, eins
pro Zeile (`re:` davor für ein Suchmuster). Diese Datei kommt nie ins Repository.

## Text für die Seite (Englisch)

**Psst! Down here!** A talking snowball needs your help. The other snowballs have had enough: humans only ever throw them
around! Now Emperor Clink is gathering them all to RULE THE WORLD.

- Find three spies in terrible disguises
- Build a snowman and win the Golden Carrot
- Win a snowball fight at the rebels' fort
- Push rival snowmen off the ice
- Watch your little friend grow from a snowball into a giant
- Beat the emperor with the only thing he hates: snowballs
- Find all ten golden flakes for the biggest fireworks in the valley
- Lost a fight? The second try is gentle, your friend protects you
- Gamepad with rumble: the right stick throws in any direction
- Hand-made look: every character is a soft felt toy with sparkle eyes, every house has fairy lights

About 20 to 30 minutes, for everyone from about 7. Keyboard, gamepad or touch. English and German.

*How it fits the theme:* snowballs are the heroes, the villains, the weapons and the question: did anybody ever ask them?

*AI disclosure:* Idea and story come from a child (9) with a little help from a parent. Claude Opus 5.5 wrote the code, the
texts, all models, sounds and music. No image or sound generator was used.

Tags: `adventure` `3d` `kids` `funny` `snow` `winter` `christmas` `family-friendly` `singleplayer`
