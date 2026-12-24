#!/usr/bin/env bash
# pylon with its own, separate home: it never sees the login of somebody else on this computer.
# It also sees this folder under a neutral path, /mnt/AufstandDerSchneebaelle (a private mount that only pylon sees), so
# the name of the folder on this computer is never uploaded.
#   tools/pylon.sh commit -m "..."     commits and registers the commit with the conversation
#   tools/pylon.sh login               sign in with the account for THIS game
#   tools/pylon.sh push                uploads the cleaned conversations, then git push
set -euo pipefail
cd "$(dirname "$0")/.."
S="$HOME/.local/state/snowball-uprising"; mkdir -p "$S/home/.config/pylon"; chmod 700 "$S"
[ -f "$S/home/.config/pylon/pylon.json" ] || printf '{"hub":{"url":"https://git.hypolayer.com"},"addons":{"pylon_skill_install":false},"projects_dir":"%s"}\n' "$S/projects" > "$S/home/.config/pylon/pylon.json"
[ -f "$S/ssh_config" ] || { : > "$S/ssh_config"; chmod 600 "$S/ssh_config"; }  # ssh in the private mount may not read /etc/ssh
python3 tools/clean_sessions.py
export S
exec unshare -rm --propagation private sh -c '
  mount -t tmpfs tmpfs /mnt && mkdir /mnt/AufstandDerSchneebaelle && mount --bind "$PWD" /mnt/AufstandDerSchneebaelle && cd /mnt/AufstandDerSchneebaelle \
    || { echo "pylon.sh: could not show the game under its neutral path, stopping (nothing was sent)" >&2; exit 1; }
  exec env HOME="$S/home" XDG_CONFIG_HOME="$S/home/.config" XDG_STATE_HOME="$S/home/.local/state" XDG_DATA_HOME="$S/home/.local/share" XDG_CACHE_HOME="$S/home/.cache" pylon "$@"' sh "$@"
