#!/usr/bin/env python3
"""Write data/live_time.json for the projector LIVE badge. See live_agenda.py."""
import sys
from live_agenda import write_live_time
if __name__ == "__main__":
    repo = sys.argv[1] if len(sys.argv) > 1 else "/workspace/chief-x-ship"
    d = write_live_time(repo)
    print(d.get("run"), d.get("job"), d.get("story_time"))
