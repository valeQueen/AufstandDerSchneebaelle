#!/usr/bin/env bash
# Builds the game and packs it for itch.io. Uploads nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run -s build -- --logLevel warn
{ echo "Rise of the Snowballs uses these parts made by others:"; for p in three @fontsource/fredoka; do printf '\n==== %s ====\n' "$p"; cat node_modules/$p/LICENSE; done; } > dist/THIRD_PARTY_LICENSES.txt
mkdir -p release; rm -f release/rise-of-the-snowballs.zip
(cd dist && zip -q -9 -r ../release/rise-of-the-snowballs.zip .)
if grep -rqE '(src|href)="/' dist/index.html; then echo "absolute path in index.html"; exit 1; fi
# names that must not be published: the ending of the folder name and everything in the private word list
W="$(mktemp)"; trap 'rm -f "$W"' EXIT; { echo /home/; basename "$PWD" | cut -s -d- -f2-; sed -e '/^#/d' -e 's/^since:[^ ]* //' "$HOME/.local/state/snowball-uprising/private.txt" 2>/dev/null || true; } | grep -v '^$' > "$W"
if grep -rqiFf "$W" dist; then echo "private words in the build"; exit 1; fi
ls -lh release/rise-of-the-snowballs.zip | awk '{print $NF, $5}'
