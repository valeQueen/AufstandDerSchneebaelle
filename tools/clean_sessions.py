#!/usr/bin/env python3
"""Make a redacted copy of the Claude Code sessions in which this game was made, for pylon.

The originals are only read. Kept: prompts, answers, and the tool calls that work on this game. Removed: pictures, results
of tools that looked at anything outside of this folder, e-mail addresses, tokens, names from the private word list, and
every field of a session that is not needed to read the conversation (only the fields listed in KEEP survive)."""
import json, os, re, shutil, sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PROJECTS = Path.home() / ".claude" / "projects"
STATE = Path.home() / ".local" / "state" / "snowball-uprising"
slug = lambda p: re.sub(r"[^A-Za-z0-9]", "-", str(p))
NEUTRAL = Path("/mnt/AufstandDerSchneebaelle")  # where tools/pylon.sh shows this folder to pylon, so its real name stays here
TARGET = STATE / "projects" / slug(NEUTRAL)
# private.txt is never part of the repository: one word per line (case is ignored), "re:" before a regular expression,
# "#" before a comment. "since:<time> <word>" hides a word only in lines newer than that time: lines that are already
# uploaded must not change (see LATE_SINCE below).
words_file = STATE / "private.txt"
LINES = [w.strip() for w in words_file.read_text(encoding="utf-8").splitlines()] if words_file.exists() else []
LINES += [v for k, v in os.environ.items() if re.search(r"TOKEN|SECRET|PASSWORD|API_KEY", k) and len(v) >= 8]
LINES += [n for n in REPO.name.split("-", 1)[1:] if n]
pattern = lambda w: re.compile(w[3:] if w.startswith("re:") else re.escape(w), re.I)
PRIVATE = [pattern(w) for w in sorted(set(LINES), key=len, reverse=True) if w and not w.startswith(("#", "since:"))]
SINCE = [(w[6:].split(" ", 1)[0], pattern(w[6:].split(" ", 1)[1].strip())) for w in LINES if w.startswith("since:") and " " in w]
NOW = [""]  # time of the line that is being cleaned
RULES = [(re.compile(re.escape(str(REPO))), str(NEUTRAL)), (re.compile(re.escape(slug(REPO))), slug(NEUTRAL)),
         (re.compile(r"data:(?:image|audio|video)/[\w.+-]+;base64,[A-Za-z0-9+/=]{60,}"), "[picture]"),
         (re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"), "[email]"),
         (re.compile(r"\b(?:192\.168|10\.\d{1,3})\.\d{1,3}\.\d{1,3}\b"), "[home network]"),
         (re.compile(re.escape(str(Path.home()))), "/home/user"),
         (re.compile(re.escape(slug(Path.home()))), "-home-user")]
EMAIL = RULES[3][0]
HIDDEN = "[removed: this was about files outside of the game]"
# the only fields that are copied; everything else (classifier context, raw tool inputs, tool results in full, ...) is dropped
KEEP = {"type", "uuid", "parentUuid", "isSidechain", "timestamp", "sessionId", "cwd", "version", "gitBranch", "userType",
        "entrypoint", "message", "promptId", "origin", "promptSource", "isMeta", "isCompactSummary", "isVisibleInTranscriptOnly", "requestId", "sourceToolAssistantUUID"}
# "origin" tells pylon which lines are prompts. The lines up to this time went to hypolayer without it, and pylon reads on
# from its saved position in the copy, so those lines have to stay exactly as they were sent.
LATE, LATE_SINCE = {"origin", "promptSource"}, "2026-12-24T07:58:04.734Z"
KEEP_MESSAGE = {"role", "content", "model", "id", "type", "stop_reason", "stop_sequence", "usage"}

def text(s):
    for r, to in RULES: s = r.sub(to, s)
    for p in PRIVATE: s = p.sub("[private]", s)
    for t, p in SINCE: s = p.sub("[private]", s) if NOW[0] > t else s
    return s

def clean(v):
    if isinstance(v, str): return text(v)
    if isinstance(v, list): return [clean(x) for x in v]
    if isinstance(v, dict):
        if v.get("type") == "image": return {"type": "text", "text": "[picture]"}
        return {k: "[picture]" if k == "base64" else clean(x) for k, x in v.items()}
    return v

def ours(call):
    """Only calls that clearly stay inside of this folder may keep their results."""
    s = json.dumps(call, ensure_ascii=False)
    rest = s.replace(str(REPO), "")
    return str(REPO) in s and not re.search(r"wintergenjam2026(?!-)|~/|\.config|\.claude|\.ssh|/home/|\benv\b|pgrep|pylon\.json|private\.txt", rest)

def convert(src, dst):
    calls, out = {}, []
    for raw in src.read_text(encoding="utf-8").splitlines():
        try: e = json.loads(raw)
        except json.JSONDecodeError: continue
        if e.get("type") not in ("user", "assistant"): continue  # attachments hold private instructions
        e = {k: v for k, v in e.items() if k in KEEP and (k not in LATE or e.get("timestamp", "") > LATE_SINCE)}
        e["message"] = {k: v for k, v in e.get("message", {}).items() if k in KEEP_MESSAGE}
        content = e["message"].get("content")
        for b in content if isinstance(content, list) else []:
            if b.get("type") == "thinking": b["thinking"] = b["signature"] = ""
            if b.get("type") == "tool_use":
                calls[b["id"]] = ours(b.get("input", {}))
                if not calls[b["id"]]: b["input"] = {"note": HIDDEN}
            if b.get("type") == "tool_result" and not calls.get(b.get("tool_use_id")): b["content"] = HIDDEN
        msg = json.dumps(content, ensure_ascii=False)
        if "<system-reminder" in msg or "agent-message" in msg:
            e["message"]["content"] = re.sub(r"<system-reminder.*?</system-reminder[^>]*>", "", content, flags=re.S) if isinstance(content, str) else [b for b in content if "<system-reminder" not in json.dumps(b) and "agent-message" not in json.dumps(b)]
        cwd = e.get("cwd"); NOW[0] = e.get("timestamp", ""); e = clean(e)
        if cwd: e["cwd"] = str(NEUTRAL)  # pylon finds the session through this folder
        out.append(json.dumps(e, ensure_ascii=False))
    dst.write_text("\n".join(out) + "\n", encoding="utf-8")
    st = src.stat(); os.utime(dst, (st.st_atime, st.st_mtime))  # pylon takes the newest file as the running session
    return len(out)

for old in (STATE / "projects").glob("*"):  # copies made for another path would be uploaded with that path
    if old != TARGET: shutil.rmtree(old)
TARGET.mkdir(parents=True, exist_ok=True)
for folder in {PROJECTS / slug(REPO), PROJECTS / slug(REPO.parent)}:
    for f in folder.glob("*.jsonl") if folder.exists() else []:
        if str(REPO) in f.read_text(encoding="utf-8"): print(f"{f.stem[:8]}: {convert(f, TARGET / f.name)} lines")
bad = [(f.name, p.pattern) for f in TARGET.glob("*.jsonl") for line in f.read_text(encoding="utf-8").splitlines()
       for p in PRIVATE + [EMAIL] + [p for t, p in SINCE if json.loads(line).get("timestamp", "") > t] if p.search(line)]
print("private words left:", len(bad)); sys.exit(bool(bad))
