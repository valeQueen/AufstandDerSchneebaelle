#!/usr/bin/env bash
# pylon with its own, separate home: it never sees the login of somebody else on this computer.
#   tools/pylon.sh commit -m "..."     works without any account, nothing is uploaded
#   tools/pylon.sh login               later: sign in with the account for THIS game
#   tools/pylon.sh push                later: uploads code and conversations
set -euo pipefail
cd "$(dirname "$0")/.."
S="$HOME/.local/state/snowball-uprising"; mkdir -p "$S/home/.config/pylon"; chmod 700 "$S"
[ -f "$S/home/.config/pylon/pylon.json" ] || printf '{"hub":{"url":"https://git.hypolayer.com"},"addons":{"pylon_skill_install":false},"projects_dir":"%s"}\n' "$S/projects" > "$S/home/.config/pylon/pylon.json"
python3 tools/clean_sessions.py
exec env HOME="$S/home" XDG_CONFIG_HOME="$S/home/.config" XDG_STATE_HOME="$S/home/.local/state" XDG_DATA_HOME="$S/home/.local/share" XDG_CACHE_HOME="$S/home/.cache" pylon "$@"
