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

1. `tools/pack.sh` baut `release/rise-of-the-snowballs.zip`.
2. *Upload new project* → Art **HTML**, ZIP hochladen, **This file will be played in the browser** ankreuzen.
3. Größe 1280 × 720, *Fullscreen button* an, *Mobile friendly* an (Querformat).
4. Titelbild und Bilder liegen in `release/`. KI-Angabe im Formular: **ja**, für Code, Grafik, Ton und Text.
5. Sichtbarkeit **Public**, einmal selbst spielen, dann auf der Jam-Seite *Submit your project*.

## 3. Pylon (für die Preise)

`tools/pylon.sh` benutzt Pylon mit einem eigenen, getrennten Ordner. Das Konto von Papa bleibt unberührt, und es wird nur
eine bereinigte Kopie der Gespräche benutzt (`tools/clean_sessions.py`).

```sh
tools/pylon.sh commit -am "..."     # geht ohne Konto, merkt sich den Commit nur auf diesem Rechner
# wenn das Konto da ist:
tools/pylon.sh login                # ACHTUNG: im Browser vorher bei Papas Konto abmelden (oder privates Fenster)
git remote add origin https://git.hypolayer.com/<konto>/<spiel>.git
tools/pylon.sh session diff         # zeigt, was hochgeladen würde. Bitte lesen!
tools/pylon.sh push                 # erst das lädt Code und Gespräche hoch
```

Wörter, die nie hochgeladen werden sollen (Namen, Orte), vorher in
`~/.local/state/snowball-uprising/private.txt` schreiben, eins pro Zeile. Der Name des Projektordners kann in den Daten
von Pylon vorkommen: Wer das nicht möchte, benennt den Ordner vor dem Hochladen um.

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
