# crowd card clip pipeline (v688)
Runs on the box, never in the page. Keyless: the Wikimedia Commons API only.
1. `python3 gather.py && python3 info.py` search Commons for crowd, street, market, beach, club and Lagos videos and cache their file info + licences (cand_titles.json, cand_info.json).
2. Pick excerpts by hand in `spec.py` (title, start, length, tags, label). Look at contact sheets (`sheet.py`) first: no talking heads, no ads, nothing violent or explicit.
3. `python3 build.py` cuts each excerpt (320x200 H.264, 24 fps, no audio track, faststart) + a poster, and writes manifest_raw.json.
4. `python3 publish.py` copies clips to crowd/media, writes crowd/crowd.json and crowd/index.html (credits with author + licence per clip).
Only CC0 / public domain / CC BY / CC BY-SA are used. No key or secret is involved anywhere.
