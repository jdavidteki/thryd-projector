#!/usr/bin/env bash
# MIRROR auto-update watcher (v733, Jesuye 15 Dec 2026 6:40 PM ET). Every 60 s runs tools/mirror_sync.py in the projector
# checkout (read-only on run folders). When the MIRROR list or a managed replay changed, commits ONLY the mirror files
# (data/replays/*.json) under the same publish flock cmd_loop.sh/news_loop.sh use (tools/data_publish.lock), merges
# origin/main first (no rebase), and pushes normally. Never force, never --no-verify, never sync_pages.sh, data only
# (no version bump). Skips while /workspace/x-cut-loop/RUNNING exists. A separate process because editing the running
# cmd_loop.sh in place is unsafe.
# Usage: mirror_watch.sh [--once]
TOOLS=/workspace/thryd-projector/tools
REPO=/workspace/chief-x-ship
LOG=$TOOLS/mirror_watch.log
PIDF=$TOOLS/mirror_watch.pid
GITLOCK=$TOOLS/data_publish.lock
LOCK=/workspace/x-cut-loop/RUNNING
INTERVAL=60
MIN_GAP=300
LASTF=$TOOLS/mirror_watch.last
log(){ echo "$(date '+%Y-%m-%d %H:%M:%S %Z') $*" >> "$LOG"; }
cycle(){
  cd "$REPO" || { log "FAIL repo missing"; return; }
  [ -e "$LOCK" ] && { log "skip: $LOCK present"; return; }
  exec 9>"$GITLOCK" || return
  if ! flock -w 120 9; then log "flock busy, retry next cycle"; exec 9>&-; return; fi
  local out; out=$(python3 "$REPO/tools/mirror_sync.py" 2>&1) || { log "FAIL mirror_sync: $(echo "$out" | tail -2 | tr '\n' ' ')"; flock -u 9; exec 9>&-; return; }
  local files; files=$(git status --porcelain -- data/replays | awk '{print $2}' | grep -E '^data/replays/[A-Za-z0-9_-]+\.json$' | tr '\n' ' ')
  # auto_state.json alone is bookkeeping: never worth a commit/deploy by itself
  if [ "$(echo $files | tr ' ' '\n' | grep -vc '^data/replays/auto_state.json$')" = 0 ]; then files=""; fi
  # at most one mirror publish every MIN_GAP seconds (each push triggers a Pages build)
  local now last=0; now=$(date +%s); [ -f "$LASTF" ] && last=$(cat "$LASTF" 2>/dev/null || echo 0)
  if [ -n "$files" ] && [ $((now-last)) -lt $MIN_GAP ]; then flock -u 9; exec 9>&-; return; fi
  local ahead; ahead=$(git rev-list --count @{u}..HEAD 2>/dev/null || echo 0)
  local mine=0; git log -1 --format=%s 2>/dev/null | grep -q '^mirror: auto-update' && mine=1
  if [ -z "$files" ] && { [ "$ahead" = 0 ] || [ "$mine" = 0 ]; }; then flock -u 9; exec 9>&-; return; fi
  if ! git fetch origin -q >>"$LOG" 2>&1; then log "FAIL fetch"; flock -u 9; exec 9>&-; return; fi
  if ! git merge-base --is-ancestor origin/main HEAD 2>/dev/null; then
    if [ -n "$(git diff --cached --name-only)" ]; then log "origin moved and index has staged files, retry next cycle"; flock -u 9; exec 9>&-; return; fi
    if ! git merge --no-edit -q origin/main >>"$LOG" 2>&1; then git merge --abort >/dev/null 2>&1; log "FAIL merge origin/main, retry next cycle"; flock -u 9; exec 9>&-; return; fi
  fi
  if [ -n "$files" ]; then
    if git add -- $files && git commit -q -m "mirror: auto-update agenda list + replays ($(echo "$out" | head -1 | cut -c1-120)); data only, no version bump" -- $files >>"$LOG" 2>&1; then
      echo "$now" > "$LASTF"; log "committed $(git rev-parse --short HEAD): $files"
    else log "FAIL commit"; flock -u 9; exec 9>&-; return; fi
  fi
  if git push -q >>"$LOG" 2>&1; then log "published $(git rev-parse --short HEAD)"; else log "push not done (held or failed), retry next cycle"; fi
  flock -u 9; exec 9>&-
}
if [ "$1" = "--once" ]; then cycle; exit 0; fi
if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then echo "already running: $(cat "$PIDF")"; exit 0; fi
echo $$ > "$PIDF"; trap 'rm -f "$PIDF"' EXIT
log "mirror watch start pid $$ (every ${INTERVAL}s)"
while true; do cycle; sleep "$INTERVAL"; done
