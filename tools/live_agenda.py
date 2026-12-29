#!/usr/bin/env python3
"""Newest agenda, by the latest posted card, and that card's in-story time.

active_run follows the newest posted card across /workspace/run-* (the ts
values inside run/cards_posted.json), not a hardcoded run-5a58c4 and not
file mtimes. story_time is parsed from the first sentence after the header
lines of that run's latest posted card. If a card has no time, the last
parsed time from an earlier card of the same run is kept. Dates follow
timeguard's world clock, including continuation cards and flashbacks.
Never carries a story time over from another agenda.
"""
import glob, json, os, re, datetime as dt

TZ = dt.timezone(dt.timedelta(hours=-5))
RUN_RE = re.compile(r"run-[0-9A-Za-z-]+$")
CARD_KEY = re.compile(r"^[jw](\d+)$", re.I)
# skip "j11: …" and "16 lines in." so the first story sentence is what we parse
HDR = re.compile(r"^(?:[jw]\d+:.*$|.*\blines in\.?\s*$|\s*$)", re.I)
TIME = re.compile(
    r"^(\d{1,2}:\d{2}\s?[ap]m),\s*([A-Z][a-z]+day\s+\d{1,2}\s+[A-Z][a-z]+\s+\d{4})"
)

DEFAULT_TZ = "Africa/Lagos"
# longer names first so "Port Harcourt" / "New York" win over shorter tokens
PLACE_TZ = [
    ("port harcourt", "Africa/Lagos"), ("benin city", "Africa/Lagos"),
    ("victoria island", "Africa/Lagos"), ("addis ababa", "Africa/Addis_Ababa"),
    ("dar es salaam", "Africa/Dar_es_Salaam"), ("cape town", "Africa/Johannesburg"),
    ("cape coast", "Africa/Accra"), ("los angeles", "America/Los_Angeles"),
    ("san francisco", "America/Los_Angeles"), ("new york", "America/New_York"),
    ("united states", "America/New_York"), ("united kingdom", "Europe/London"),
    ("washington", "America/New_York"), ("johannesburg", "Africa/Johannesburg"),
    ("abuja", "Africa/Lagos"), ("ibadan", "Africa/Lagos"), ("lagos", "Africa/Lagos"),
    ("kano", "Africa/Lagos"), ("kaduna", "Africa/Lagos"), ("enugu", "Africa/Lagos"),
    ("abeokuta", "Africa/Lagos"), ("ilorin", "Africa/Lagos"), ("warri", "Africa/Lagos"),
    ("onitsha", "Africa/Lagos"), ("calabar", "Africa/Lagos"), ("owerri", "Africa/Lagos"),
    ("awka", "Africa/Lagos"), ("asaba", "Africa/Lagos"), ("jos", "Africa/Lagos"),
    ("maiduguri", "Africa/Lagos"), ("sokoto", "Africa/Lagos"), ("zaria", "Africa/Lagos"),
    ("ikeja", "Africa/Lagos"), ("lekki", "Africa/Lagos"), ("yaba", "Africa/Lagos"),
    ("surulere", "Africa/Lagos"), ("ajah", "Africa/Lagos"), ("ikoyi", "Africa/Lagos"),
    ("nigeria", "Africa/Lagos"), ("accra", "Africa/Accra"), ("kumasi", "Africa/Accra"),
    ("tamale", "Africa/Accra"), ("ghana", "Africa/Accra"), ("nairobi", "Africa/Nairobi"),
    ("mombasa", "Africa/Nairobi"), ("kisumu", "Africa/Nairobi"), ("kenya", "Africa/Nairobi"),
    ("kampala", "Africa/Kampala"), ("uganda", "Africa/Kampala"), ("kigali", "Africa/Kigali"),
    ("london", "Europe/London"), ("manchester", "Europe/London"), ("birmingham", "Europe/London"),
    ("england", "Europe/London"), ("britain", "Europe/London"),
    ("brooklyn", "America/New_York"), ("manhattan", "America/New_York"),
    ("nyc", "America/New_York"), ("chicago", "America/Chicago"),
    ("boston", "America/New_York"), ("houston", "America/Chicago"),
    ("atlanta", "America/New_York"), ("miami", "America/New_York"),
    ("seattle", "America/Los_Angeles"), ("paris", "Europe/Paris"),
    ("france", "Europe/Paris"), ("berlin", "Europe/Berlin"), ("germany", "Europe/Berlin"),
    ("toronto", "America/Toronto"), ("cairo", "Africa/Cairo"), ("dubai", "Asia/Dubai"),
    ("tokyo", "Asia/Tokyo"), ("mumbai", "Asia/Kolkata"), ("delhi", "Asia/Kolkata"),
    ("sydney", "Australia/Sydney"), ("melbourne", "Australia/Melbourne"),
    ("usa", "America/New_York"),
]
PLACE_RE = re.compile(
    r"(?<![A-Za-z])(" + "|".join(re.escape(k) for k, _ in PLACE_TZ) + r")(?![A-Za-z])",
    re.I,
)
TZ_FOR = {k: tz for k, tz in PLACE_TZ}


def infer_place(text, prev=None):
    """First place-name in text (story sentence preferred). Keep prev if none."""
    if not text:
        return prev
    m = PLACE_RE.search(str(text))
    if m:
        return m.group(1)
    return prev


def tz_for_place(place, prev_tz=None):
    if place:
        return TZ_FOR.get(place.lower(), prev_tz or DEFAULT_TZ)
    return prev_tz or DEFAULT_TZ


def _places_fields(obj, out=None):
    if out is None:
        out = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            if str(k).lower() in ("places", "place", "city", "location"):
                if isinstance(v, list):
                    out.extend(str(x) for x in v if x)
                elif v:
                    out.append(str(v))
            else:
                _places_fields(v, out)
    elif isinstance(obj, list):
        for v in obj:
            _places_fields(v, out)
    return out


def _body_text(prompt):
    started = False
    body = []
    for line in str(prompt or "").replace("\r\n", "\n").split("\n"):
        if not started and HDR.match(line):
            continue
        started = True
        body.append(line)
    return "\n".join(body).lstrip()


def place_for_run(run_dir, job=None, prev=None):
    """Walk posted cards in order; prefer the latest card's story text over setting.places."""
    cards = posted_cards(run_dir)
    if not cards:
        return prev
    want = None
    if job:
        m = re.match(r"[jw](\d+)$", str(job), re.I)
        if m:
            want = int(m.group(1))
    place = prev
    for _ts, j, _k in cards:
        n = int(j[1:])
        if want is not None and n > want:
            break
        jobd = _load(os.path.join(run_dir, "jobs", f"w{n}.json"), {}) or {}
        body = _body_text(jobd.get("prompt") or "")
        # first sentence of the story, then the rest of the prompt, then places[] fields
        first = body.split(".", 1)[0] if body else ""
        found = infer_place(first) or infer_place(body)
        if not found and not place:
            # setting.places is only a fallback before any story names a place;
            # short stories that omit the city must not flip it (e.g. Lagos -> Accra)
            found = infer_place(" ".join(_places_fields(jobd)))
        if found:
            place = found
    return place


def _load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def _ts(v):
    if isinstance(v, dict):
        for k in ("ts", "at", "t", "time"):
            if v.get(k) is not None:
                try:
                    n = float(v[k])
                    return n / 1e3 if n > 1e12 else n
                except (TypeError, ValueError):
                    pass
    return None


def posted_cards(run_dir):
    """[(ts, job, key), ...] for scene cards in cards_posted.json (jN / wN keys)."""
    d = _load(os.path.join(run_dir, "run", "cards_posted.json"), {})
    if not isinstance(d, dict):
        return []
    out = []
    for k, v in d.items():
        m = CARD_KEY.fullmatch(str(k))
        if not m:
            continue
        ts = _ts(v)
        if ts is None:
            continue
        out.append((ts, "j" + m.group(1), k))
    out.sort()
    return out


def latest_posted_run(root="/workspace"):
    """Run id whose newest posted card (by cards_posted.json ts) is the latest."""
    best = None
    for d in glob.glob(os.path.join(root, "run-*")):
        name = os.path.basename(d)
        if not RUN_RE.fullmatch(name) or ".dup" in name or name.endswith("-old"):
            continue
        cards = posted_cards(d)
        if not cards:
            continue
        ts = cards[-1][0]
        if best is None or ts > best[0] or (ts == best[0] and name > best[1]):
            best = (ts, name, cards[-1][1], d)
    if not best:
        return None
    return best[1]


def latest_posted(root="/workspace"):
    """{run, job, run_dir, ts} for the newest posted card across runs."""
    best = None
    for d in glob.glob(os.path.join(root, "run-*")):
        name = os.path.basename(d)
        if not RUN_RE.fullmatch(name) or ".dup" in name or name.endswith("-old"):
            continue
        cards = posted_cards(d)
        if not cards:
            continue
        ts, job, _key = cards[-1]
        if best is None or ts > best["ts"] or (ts == best["ts"] and name > best["run"]):
            best = {"run": name, "job": job, "run_dir": d, "ts": ts, "cards": cards}
    return best


def story_time_from_prompt(prompt, prev=None):
    """Parse the first story sentence after header lines. Keep prev if none."""
    if not prompt:
        return prev
    started = False
    body = []
    for line in str(prompt).replace("\r\n", "\n").split("\n"):
        if not started and HDR.match(line):
            continue
        started = True
        body.append(line)
    text = "\n".join(body).lstrip()
    m = TIME.match(text)
    if m:
        clock, day = m.group(1), m.group(2)
        clock = re.sub(r"\s+", "", clock)  # keep '7:35pm' form when the card has no space
        # if the source had a space before am/pm, keep a compact canonical form
        m2 = re.match(r"(\d{1,2}:\d{2})\s*([ap]m)", clock, re.I)
        if m2:
            clock = m2.group(1) + m2.group(2).lower()
        return f"{clock}, {day}"
    return prev


def _format_world(d):
    hour = d.hour % 12 or 12
    return f"{hour}:{d.minute:02d}{'am' if d.hour < 12 else 'pm'}, {d.strftime('%A')} {d.day} {d.strftime('%B')} {d.year}"


# Read-only equivalent of async_jobs.card_date and timeguard.card_world.
# timeguard.card_world also writes card_ts, which a display export must not do.
_MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"
_DAYS = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday"
WORLD_DATE = re.compile(
    rf"(?:(?:{_DAYS}),?\s+)?(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTHS})\s+(\d{{4}})"
    rf"|(?:(?:{_DAYS}),?\s+)?({_MONTHS})\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(\d{{4}})"
)
WORLD_TIME = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(noon|midnight)\b", re.I)


def _world_datetime(dm, tm):
    g = dm.groups()
    if g[0] is not None:
        day, mon, yr = g[0], g[1], g[2]
    else:
        mon, day, yr = g[3], g[4], g[5]
    d = dt.datetime.strptime(f"{day} {mon} {yr}", "%d %B %Y")
    hh = mm = 0
    if tm:
        if tm.group(4):
            hh = 12 if tm.group(4).lower() == "noon" else 0
        else:
            hh, mm = int(tm.group(1)) % 12 + (12 if tm.group(3).lower() == "pm" else 0), int(tm.group(2) or 0)
    return d.replace(hour=hh, minute=mm)


def _scene(run_dir, n):
    posted = _load(os.path.join(run_dir, "run", "cards_posted.json"), {})
    if not isinstance(posted, dict):
        posted = {}
    w = f"w{n}"
    base = os.path.join(run_dir, "jobs", w + ".json")
    names = [w + "_continue", w] if w + "_continue" in posted or not os.path.exists(base) else [w, w + "_continue"]
    for name in names:
        data = _load(os.path.join(run_dir, "jobs", name + ".json"), {}) or {}
        if not isinstance(data, dict):
            continue
        pr = str(data.get("prompt") or "").split("\n", 1)
        scene = pr[1] if len(pr) > 1 and re.match(r"^[jw]\d+:", pr[0]) else pr[0]
        dm = WORLD_DATE.search(scene)
        if dm:
            return scene, dm
    return None, None


def world_time_for_card(run_dir, n):
    """Main-timeline time stated by this agenda's card, or None."""
    try:
        scene, dm = _scene(run_dir, n)
        if dm is None:
            job = _load(os.path.join(run_dir, "jobs", f"j{n}.json"), {}) or {}
            return story_time_from_prompt(job.get("prompt")) if isinstance(job, dict) else None
        marker = "Back to the main timeline:"
        if scene.lstrip().lower().startswith("flashback") and marker in scene:
            main = scene.split(marker, 1)[1]
            dm = WORLD_DATE.search(main)
            if not dm:
                return None
            tm = WORLD_TIME.search(main[max(0, dm.start() - 60):dm.end() + 40])
            return _format_world(_world_datetime(dm, tm))
        d = _world_datetime(dm, WORLD_TIME.search(scene))
        # Keep the original wording of the classic opening timestamp.
        original = _load(os.path.join(run_dir, "jobs", f"w{n}.json"), {}) or {}
        prompt = str(original.get("prompt") or "") if isinstance(original, dict) else ""
        classic = story_time_from_prompt(prompt)
        formatted = _format_world(d)
        if classic:
            try:
                parsed = dt.datetime.strptime(classic, "%I:%M%p, %A %d %B %Y")
                if parsed == d:
                    return classic
            except ValueError:
                pass
        return formatted
    except (ValueError, TypeError, OverflowError):
        return None


def story_time_for_run(run_dir, job=None, prev=None):
    """Walk this run's posted cards in card order and keep the last stated world time."""
    posted = _load(os.path.join(run_dir, "run", "cards_posted.json"), {})
    if not isinstance(posted, dict) or not posted:
        return prev
    want = None
    if job:
        m = re.match(r"[jw](\d+)$", str(job), re.I)
        if m:
            want = int(m.group(1))
    nums = set()
    for k in posted:
        m = re.fullmatch(r"[jw](\d+)(?:_continue)?", str(k), re.I)
        if m:
            nums.add(int(m.group(1)))
    if not nums:
        return prev
    t = prev
    for n in sorted(nums):
        if want is not None and n > want:
            break
        got = world_time_for_card(run_dir, n)
        if got is not None:
            t = got
    return t


def export_live_time(repo, root="/workspace", prev_path=None):
    info = latest_posted(root)
    prev_file = {}
    if prev_path and os.path.isfile(prev_path):
        prev_file = _load(prev_path, {}) or {}
    elif repo:
        prev_file = _load(os.path.join(repo, "data", "live_time.json"), {}) or {}
    if not isinstance(prev_file, dict):
        prev_file = {}
    prev = prev_file.get("story_time")
    prev_place = prev_file.get("place")
    prev_tz = prev_file.get("tz")
    if info and prev_file.get("run") != info["run"]:
        # The previous export belongs to another agenda: start clean.
        prev = prev_place = prev_tz = None
    if not info:
        return {
            "run": None,
            "job": None,
            "story_time": prev,
            "place": prev_place,
            "tz": prev_tz or DEFAULT_TZ,
            "at": dt.datetime.now(TZ).isoformat(timespec="seconds"),
        }
    # Rebuild from this agenda's cards so even a previously cached wrong time is discarded.
    story = story_time_for_run(info["run_dir"], info["job"], None)
    place = place_for_run(info["run_dir"], info["job"], prev_place)
    tz = tz_for_place(place, prev_tz)
    return {
        "run": info["run"],
        "job": info["job"],
        "story_time": story,
        "place": place,
        "tz": tz,
        "at": dt.datetime.now(TZ).isoformat(timespec="seconds"),
    }


def write_live_time(repo, root="/workspace"):
    os.makedirs(os.path.join(repo, "data"), exist_ok=True)
    path = os.path.join(repo, "data", "live_time.json")
    payload = export_live_time(repo, root, path)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=1, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, path)
    return payload


if __name__ == "__main__":
    import sys
    repo = sys.argv[1] if len(sys.argv) > 1 else "/workspace/chief-x-ship"
    d = write_live_time(repo)
    print(d.get("run"), d.get("job"), d.get("story_time"))
