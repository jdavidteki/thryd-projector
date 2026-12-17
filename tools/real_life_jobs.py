#!/usr/bin/env python3
"""#thryd Real Life jobs: the data side (Jesuye 2026-12-16 8:11 PM EST, staffroom).

"when customer clicks real life, it should show you jobs that customer can do themselves and how much they get paid
and how much time the job should take. the pool of jobs should come from how the story is going. the jobs can go from
little things like: someone dropped a pencil, pick it up and upload a picture of the pen on the table to major things
like someone needs counseling advice. it should be like real life jobs. it should also show jobs previously completed
and how much customer has made so far."

  python3 real_life_jobs.py gen [--run run-XXXX] [--print]   # rebuild the open pool from the latest story state
  python3 real_life_jobs.py complete <job_id> [proof_url]    # mark a job done (display / tracking only, no money moves)
  python3 real_life_jobs.py show                            # print the current data file

Reads (read-only): the active run (/workspace/run-XXXX via active_job.py), its answers.json (seated picks / lines),
jobs/wN.json (latest posted job narration), run/objects.json (world objects), run/wN_mood.json, and thryd.db
object_events for that run.
Writes: <data dir>/real_life_jobs.json  {run_id, updated_at, open: [...], completed: [...], total_earned_usd}
        <data dir>/real_life_ledger.json  append-only list of completed jobs (+ completed_at, proof_url, pay_usd)

Deterministic and LLM-free: templates + story motifs / invented characters, chosen by a hash of the story state, so the
same story state gives the same pool. No network. Payment is display and tracking only; nothing transfers money.
Env: THRYD_RUNS (runs root, default /workspace), THRYD_RL_DATA (data dir, default /workspace/chief-x-ship/data),
     THRYD_DB, THRYD_RLJOBS_OFF=1 (the fast_next hook does nothing).
"""
import datetime as _dt
import fcntl
import glob
import hashlib
import json
import os
import random
import re
import sqlite3
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
RUNS = os.environ.get('THRYD_RUNS', '/workspace')
DATA = os.environ.get('THRYD_RL_DATA', '/workspace/chief-x-ship/data')
DB = os.environ.get('THRYD_DB', os.path.join(HERE, 'thryd.db'))
JOBS_FILE = 'real_life_jobs.json'
LEDGER_FILE = 'real_life_ledger.json'
SUPPORT_NOTE = 'peer support, not professional advice; urgent crisis → local emergency services'

TIER_RANGE = {  # pay_usd (lo, hi, step), est_minutes (lo, hi)
    'small': ((0.25, 2.0, 0.25), (1, 5)),
    'medium': ((3.0, 12.0, 0.5), (10, 30)),
    'major': ((15.0, 60.0, 1.0), (30, 90)),
}
TIER_COUNT = {'small': 5, 'medium': 4, 'major': 2}   # 11 jobs

# ---------------------------------------------------------------- story motifs
MOTIFS = {
    'money':    (r'\b(money|pay|paid|pays|owe|owed|cash|naira|dollars?)\b|\$\d', 'money and who gets paid'),
    'writing':  (r'\b(writ\w*|pen|pencil|letter|note|page)\b', 'someone wanting to go back to writing'),
    'church':   (r'\b(church|pray\w*|heaven|anointing|anno?inting)\b', 'church and heaven'),
    'silence':  (r'\b(silent|silence|quiet|hush)\b', 'a long silence'),
    'strangers': (r'\b(strangers?)\b', 'being told to stop talking to strangers'),
    'home':     (r'\b(bed|house|home|room|door|kitchen|yard)\b', 'home and who keeps it'),
    'family':   (r'\b(wife|husband|sister|brother|daddy|mother|father|aunty|family)\b', 'family'),
    'heavy':    (r'\b(heavy|heart|cry|cried|tired|sad)\b', 'a heavy heart'),
    'music':    (r'\b(drum|drums|song|sing|music|loud)\b|🎶', 'drums and music'),
    'game':     (r'\b(play|playing|game|gam)\b', 'play and games'),
    'water':    (r'\b(water|rain|shower|river|cup)\b', 'water'),
    'time':     (r'\b(saturday|evening|week|morning|night|sunday)\b', 'time passing'),
    'work':     (r'\b(work|working|job|industry)\b', 'work'),
    'secret':   (r'\b(breach|secret|cheating|gossip|amebo)\b', 'secrets and gossip'),
    'voice':    (r'\b(voice|talk|talking|speak|heard|listen\w*)\b', 'voices and who gets heard'),
    'food':     (r'\b(food|eat|cook\w*|rice|bread)\b', 'food'),
    'travel':   (r'\b(town|road|bus|street|market)\b', 'the road and the town'),
}
MOTIF_RE = {k: re.compile(v[0], re.I) for k, v in MOTIFS.items()}

KNOWN_CAST = ['sessy', 'oyinboman', 'seniorboys', 'seniorgehs', 'juniorgirls', 'juniorboys', 'folake', 'ejiro', 'titi',
              'bisola', 'kunle', 'iffy']   # invented characters / groups only; tags like bta, gam, jgt are not people
CAST_LABEL = {'seniorboys': 'the senior boys', 'seniorgehs': 'the senior girls', 'juniorgirls': 'the junior girls',
              'juniorboys': 'the junior boys', 'oyinboman': 'Oyinboman', 'amebo': 'the amebo neighbour'}
REAL_NAMES = {'kumuyi', 'dangote', 'alikodangote', 'kendrick', 'lamar', 'basketmouth', 'trump', 'biden', 'obama',
              'davido', 'wizkid', 'burna', 'tinubu', 'peter', 'obi', 'elon', 'musk', 'jesus', 'grok'}
UNSAFE_ECHO = re.compile(r'\b(slap\w*|kill\w*|fight\w*|gun|knife|blood|die|died|dead|sex\w*|high|drug\w*|period|'
                         r'cheat\w*|devil|hell|homo|tief|steal|stole|thie\w*)\b', re.I)
OBJECT_STOP = {'12', 'two', 'true', 'people', 'person', 'problem', 'seat', 'saturday', 'sleep', 'actionfilms'}

# ---------------------------------------------------------------- templates
T = lambda key, motifs, title, task, kind, upload, support=False, cast=False: dict(
    key=key, motifs=motifs, title=title, task=task, proof={'kind': kind, 'upload': upload}, support=support, cast=cast)

SMALL = [
    T('pen_table', ['writing'], 'Pick up a pen',
      'Find a pen or pencil in your home, put it neatly on a table, and take a photo of it there.',
      'photo', 'a photo of the pen or pencil lying on the table'),
    T('dropped_pencil', ['writing', 'game'], 'Someone dropped a pencil',
      'If a pencil or pen has rolled onto the floor, pick it up and put it back on the table.',
      'photo', 'a photo of the pencil back on the table'),
    T('cup_shelf', ['water', 'home'], 'Put a cup away',
      'Wash one cup or mug from your kitchen and put it back on its shelf.',
      'photo', 'a photo of the clean cup on the shelf'),
    T('water_plant', ['water'], 'Water a plant',
      'Water a plant in your home or on your balcony with a cup of water.',
      'photo', 'a photo of the plant after watering'),
    T('make_bed', ['home'], 'Make the bed',
      'Straighten your bed: pull the sheet flat and set the pillows in place.',
      'photo', 'a photo of the made bed'),
    T('shoes_door', ['travel', 'home'], 'Line up the shoes',
      'Gather the shoes by your door and line them up side by side.',
      'photo', 'a photo of the shoes lined up by the door'),
    T('fold_towel', ['home'], 'Fold a towel',
      'Fold one clean towel and stack it with the others.',
      'photo', 'a photo of the folded towel'),
    T('thank_line', ['family', 'voice'], 'Write one thank-you line',
      'Write one sentence thanking someone in your household or a friend for something small they did.',
      'text', 'the thank-you sentence you wrote (leave out names)'),
    T('quiet_minute', ['silence', 'church'], 'One quiet minute',
      'Sit somewhere quiet at home for one minute and notice the sounds around you.',
      'audio', 'a short voice note saying what you heard in that quiet minute'),
    T('desk_clear', ['work', 'writing'], 'Clear a corner of the desk',
      'Clear one corner of your desk or table so there is an open space to work.',
      'photo', 'a photo of the cleared corner'),
    T('keys_spot', ['travel'], 'Keys in one spot',
      'Put your keys in one fixed spot where you will always find them.',
      'photo', 'a photo of the keys in their spot'),
    T('window_air', ['time', 'silence'], 'Let some air in',
      'Open a window at home for a few minutes to let fresh air in, if it is safe to do so.',
      'photo', 'a photo of the open window from inside the room'),
    T('hum_beat', ['music'], 'Hum a short beat',
      'Tap or hum a short beat, the way hands on a drum would, for about ten seconds.',
      'audio', 'a ten-second recording of the beat you tapped or hummed'),
    T('tidy_coins', ['money'], 'Sort the loose change',
      'Gather the loose coins around your home and sort them into a jar or tray. Keep them; do not send or spend them.',
      'photo', 'a photo of the sorted coins in the jar or tray'),
    T('write_three', ['writing', 'time'], 'Three lines in a notebook',
      'Write three lines in a notebook about how your day is going.',
      'photo', 'a photo of the three lines in your notebook'),
    T('wipe_table', ['food', 'home'], 'Wipe the table',
      'Wipe down your kitchen or dining table with a clean cloth.',
      'photo', 'a photo of the clean table'),
]

MEDIUM = [
    T('read_aloud', ['writing', 'voice'], 'Read a page aloud',
      'Choose a page from a book you like and read it aloud, slowly and clearly.',
      'audio', 'a recording of you reading the page aloud'),
    T('kind_note', ['family', 'heavy'], 'Write a kind note',
      'Write a short, kind note to an adult you already know, a friend or family member, and give it to them or keep it for them.',
      'text', 'the note you wrote (leave out names)'),
    T('drawer', ['home', 'secret'], 'Sort one drawer',
      'Empty one drawer at home, throw out what is rubbish, and put everything else back neatly.',
      'photo', 'a photo of the sorted drawer'),
    T('meal', ['food'], 'Cook a simple meal',
      'Cook a simple meal for yourself or your household using what you already have.',
      'photo', 'a photo of the finished meal'),
    T('walk_three', ['travel', 'time'], 'Notice three things on a short walk',
      'Take a short walk near your home in daylight, on a familiar route, and notice three things you usually pass by.',
      'text', 'three sentences, one for each thing you noticed'),
    T('tally_week', ['money', 'work'], 'Tally your week',
      'Write down what you spent and what you earned this week in a notebook, and add up both totals. This is for you only.',
      'photo', 'a photo of your written tally (you may cover the numbers)'),
    T('shelf', ['home', 'church'], 'Put a shelf in order',
      'Take the books or items off one shelf, dust it, and put them back in order.',
      'photo', 'a photo of the shelf in order'),
    T('letter_self', ['writing', 'time'], 'A letter to next month',
      'Write a short letter to yourself to read a month from now.',
      'text', 'the letter you wrote'),
    T('playlist_words', ['music'], 'Describe a song',
      'Play one song you love at home and write a few sentences about how it makes you feel.',
      'text', 'your few sentences about the song'),
    T('fix_small', ['work', 'game'], 'Fix one small thing',
      'Fix one small thing at home that has been waiting, like a loose button, a wobbly chair leg or a tangled cable.',
      'photo', 'a photo of the thing after you fixed it'),
    T('water_day', ['water'], 'Fill a water bottle',
      'Fill a water bottle and keep it by your side, refilling it through the day.',
      'photo', 'a photo of your filled water bottle'),
    T('tidy_corner', ['home', 'silence'], 'Tidy a quiet corner',
      'Tidy one quiet corner of your home so it is a calm place to sit.',
      'photo', 'a photo of the tidied corner'),
]

MAJOR = [
    T('listen_friend', ['heavy', 'voice', 'family', 'silence'], 'Listen to a friend',
      'Set aside unhurried time for an adult friend or family member who wants to talk. Listen without interrupting, '
      'ask gentle questions, and let them say what they need to say.',
      'text', 'a few sentences on how the conversation went and how you listened (no names, no private details)',
      support=True, cast=True),
    T('check_in', ['strangers', 'secret', 'silence'], 'Check in on someone',
      'Reach out by phone or message to an adult you already know who has been quiet lately, and ask how they are really doing.',
      'text', 'a short note saying you checked in and how it went (no names, no private details)',
      support=True, cast=True),
    T('encourage_letter', ['writing', 'heavy'], 'Write an encouraging letter',
      'Write a thoughtful, encouraging letter to an adult you know who is going through a hard time.',
      'text', 'the letter you wrote (leave out names)', support=True, cast=True),
    T('help_chore', ['home', 'family', 'work'], 'Help with a household job',
      'Spend half an hour or more helping an adult in your household or a neighbour you know well with a chore they find hard.',
      'photo', 'a photo of the finished chore'),
    T('declutter', ['home', 'money'], 'Declutter and set aside donations',
      'Spend an hour sorting clothes or household items you no longer use, and set aside what is still good to give away later.',
      'photo', 'a photo of the sorted piles'),
    T('cook_share', ['food', 'family'], 'Cook for your household',
      'Plan and cook a full meal for your household, and clean up afterwards.',
      'photo', 'a photo of the meal ready to share'),
    T('journal_reflect', ['writing', 'church', 'time'], 'Reflect on your week',
      'Spend half an hour writing about your week: what went well, what was hard, and one thing you want to do differently.',
      'text', 'your written reflection (leave out names)'),
]
TIERS = {'small': SMALL, 'medium': MEDIUM, 'major': MAJOR}


# ---------------------------------------------------------------- helpers
def _load(p, default=None):
    try:
        with open(p, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def _now():
    return _dt.datetime.now().astimezone().isoformat(timespec='seconds')


def _atomic_write(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=os.path.dirname(path), prefix='.' + os.path.basename(path), suffix='.tmp')
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write('\n')
    os.replace(tmp, path)


class _Lock:
    def __init__(self, data_dir):
        os.makedirs(data_dir, exist_ok=True)
        self.path = os.path.join(data_dir, '.real_life_jobs.lock')

    def __enter__(self):
        self.f = open(self.path, 'a+')
        fcntl.flock(self.f, fcntl.LOCK_EX)
        return self

    def __exit__(self, *a):
        fcntl.flock(self.f, fcntl.LOCK_UN)
        self.f.close()


def _jnum(k):
    m = re.fullmatch(r'[jw](\d{1,3})(?:\.json)?', str(k))
    return int(m.group(1)) if m else None


# ---------------------------------------------------------------- story state
def active_run(runs_root=RUNS):
    try:
        sys.path.insert(0, HERE)
        import active_job
        r = active_job.resolve_active(root=runs_root)
        if r and r.get('run'):
            return r['run']
    except Exception:
        pass
    oc = _load(os.path.join(DATA, 'open_card.json'), {}) or {}
    if oc.get('run') and os.path.isdir(os.path.join(runs_root, oc['run'])):
        return oc['run']
    dirs = [d for d in glob.glob(os.path.join(runs_root, 'run-*')) if os.path.isdir(os.path.join(d, 'jobs'))]
    return os.path.basename(max(dirs, key=os.path.getmtime)) if dirs else None


def story_state(run_id, runs_root=RUNS, db_path=DB, recent=4):
    rd = os.path.join(runs_root, run_id)
    posted = sorted((n for n in (_jnum(os.path.basename(p)) for p in glob.glob(os.path.join(rd, 'jobs', 'w*.json')))
                     if n is not None))
    top = posted[-1] if posted else 0
    card = _load(os.path.join(rd, 'jobs', f'w{top}.json'), {}) or {} if top else {}
    prompt = str(card.get('prompt') or '')
    ans = _load(os.path.join(rd, 'answers.json'), {}) or {}
    seated = sorted(n for n in (_jnum(k) for k in ans) if n is not None
                    and isinstance(ans.get(f'j{n}'), dict) and (ans[f'j{n}'].get('seat') or ans[f'j{n}'].get('picks')))
    last_seated = seated[-1] if seated else 0
    recent_lines, recent_picks = [], []
    for n in seated[-recent:]:
        v = ans.get(f'j{n}') or {}
        recent_lines += [str(x) for x in (v.get('lines') or [])]
        recent_picks += [str(x) for x in (v.get('picks') or [])]
    objs = _load(os.path.join(rd, 'run', 'objects.json'), {}) or {}
    objects = []
    for o in (objs.get('objects') or []) if isinstance(objs, dict) else []:
        if isinstance(o, dict) and o.get('id'):
            objects.append({'id': str(o['id']).lower(), 'state': o.get('state'), 'kind': o.get('kind')})
    mood = _load(os.path.join(rd, 'run', f'w{top}_mood.json'), {}) or {}
    events = []
    try:
        c = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)
        for obj, fn, res in c.execute('select obj, fn, result from object_events where run=? order by n desc limit 15',
                                      (run_id,)):
            events.append({'obj': str(obj), 'fn': str(fn), 'result': str(res or '')})
        c.close()
    except Exception:
        pass
    src_job = f'j{top}' if top else (f'j{last_seated}' if last_seated else 'j0')
    st = {'run_id': run_id, 'source_job': src_job, 'top': top, 'last_seated': last_seated, 'prompt': prompt,
          'recent_lines': recent_lines, 'recent_picks': recent_picks, 'objects': objects,
          'scene_words': [str(w) for w in (mood.get('scene_words') or [])],
          'cast_present': [str(w) for w in (mood.get('cast_present') or [])], 'events': events,
          's_word': ans.get('s_word'), 'd_word': ans.get('d_word')}
    fp_src = json.dumps({k: st[k] for k in ('run_id', 'source_job', 'last_seated', 'prompt', 'recent_lines',
                                            'recent_picks', 'objects', 'scene_words')}, sort_keys=True,
                        ensure_ascii=False)
    st['fingerprint'] = hashlib.sha256(fp_src.encode('utf-8')).hexdigest()[:16]
    return st


def _story_text(st):
    parts = [st['prompt']] + st['recent_lines'] + st['recent_picks'] + st['scene_words']
    parts += [o['id'] for o in st['objects']] + [str(o.get('state') or '') for o in st['objects']]
    parts += [e['obj'] + ' ' + e['result'] for e in st['events']]
    return '\n'.join(parts)


def motifs_ranked(st):
    """Motifs present in the story, strongest first (recent lines weigh more than objects)."""
    weights = {}
    recent = '\n'.join(st['recent_lines'][-8:] + [st['prompt']])
    older = '\n'.join(st['recent_picks'] + st['scene_words'] + [o['id'] for o in st['objects']]
                      + [e['result'] for e in st['events']])
    for k, rx in MOTIF_RE.items():
        w = 2 * len(rx.findall(recent)) + len(rx.findall(older))
        if w:
            weights[k] = w
    return sorted(weights, key=lambda k: (-weights[k], k)), weights


def cast_in_story(st):
    text = _story_text(st).lower()
    tags = re.findall(r'#([a-z][a-z0-9_]{2,})', text)
    present = [x.lower() for x in st['cast_present']]
    found = []
    for c in present + tags + KNOWN_CAST + [o['id'] for o in st['objects']]:
        c = c.lower().lstrip('#')
        if c in REAL_NAMES or c in OBJECT_STOP or not re.fullmatch(r'[a-z][a-z_]{2,}', c):
            continue
        if c in KNOWN_CAST and c not in found and (c in text or c in present):
            found.append(c)
    return found


def cast_label(c):
    return CAST_LABEL.get(c, c[:1].upper() + c[1:])


def _hook(t, tier, st, ranked, cast, rng):
    job = st['source_job']
    present = [m for m in t['motifs'] if m in ranked]
    who = rng.choice(cast) if cast else None
    label = cast_label(who) if who else None
    plural = bool(who and who in ('seniorboys', 'seniorgehs', 'juniorgirls', 'juniorboys'))
    kind = {'small': 'small real-life task', 'medium': 'real-life task', 'major': 'bigger real-life job'}[tier]
    week = 'week' in st['prompt'].lower() and 'passed' in st['prompt'].lower()
    if present:
        phrase = MOTIFS[present[0]][1]
        if t['support'] and label:
            return f'In {job} the story turns on {phrase}, and {label} could use someone who listens.'
        if t['support']:
            return f'In {job} the story turns on {phrase}, and someone in it could use a patient listener.'
        if label and rng.random() < 0.5:
            verb = 'are' if plural else 'is'
            return f'Around {job}, {label} {verb} caught up in {phrase}, and a {kind} keeps that thread going.'
        return f'Around {job}, the story keeps circling {phrase}, so this {kind} picks up that thread.'
    if week:
        return f'A week has passed in the story by {job}, a good moment for an ordinary real-life task.'
    return f'The story at {job} leaves room for an ordinary real-life task.'


# ---------------------------------------------------------------- generation
def _rng(*parts):
    h = hashlib.sha256('|'.join(str(p) for p in parts).encode('utf-8')).hexdigest()
    return random.Random(int(h[:16], 16))


def _pick_templates(tier, ranked, rng, count, used_keys):
    pool = [t for t in TIERS[tier] if t['key'] not in used_keys]
    rank = {m: i for i, m in enumerate(ranked)}
    scored = []
    for t in pool:
        s = sum((len(ranked) - rank[m]) for m in t['motifs'] if m in rank)
        scored.append((-(s + rng.random() * 1.5), t['key'], t))   # jitter keeps variety, still deterministic
    scored.sort(key=lambda x: (x[0], x[1]))
    out = [x[2] for x in scored[:count]]
    if tier == 'major' and not any(t['support'] for t in out):
        sup = [x[2] for x in scored if x[2]['support']]
        if sup:
            out[-1] = sup[0]
    return out


def _amount(tier, rng):
    (lo, hi, step), (mlo, mhi) = TIER_RANGE[tier]
    steps = int(round((hi - lo) / step))
    pay = round(lo + step * rng.randint(0, steps), 2)
    mins = rng.randint(mlo, mhi)
    if tier != 'small':
        mins = int(round(mins / 5.0) * 5) or mlo
    return pay, mins


def build_pool(st, done_ids=()):
    ranked, _ = motifs_ranked(st)
    cast = cast_in_story(st)
    jobs, used = [], set()
    for tier in ('small', 'medium', 'major'):
        rng = _rng(st['fingerprint'], tier)
        chosen = _pick_templates(tier, ranked, rng, TIER_COUNT[tier], used)
        for t in chosen:
            used.add(t['key'])
            r = _rng(st['fingerprint'], tier, t['key'])
            pay, mins = _amount(tier, r)
            jid = f"rl-{st['run_id'].replace('run-', '')}-{st['source_job']}-{t['key']}"
            job = {
                'id': jid,
                'run_id': st['run_id'],
                'source_job': st['source_job'],
                'story_hook': _hook(t, tier, st, ranked, cast, r),
                'title': t['title'],
                'task': t['task'],
                'proof': dict(t['proof']),
                'pay_usd': pay,
                'est_minutes': mins,
                'tier': tier,
                'created_at': None,
            }
            if t['support']:
                job['note'] = SUPPORT_NOTE
            jobs.append(job)
    return [j for j in jobs if j['id'] not in set(done_ids)]


def _safe_job(j):
    blob = ' '.join([j['story_hook'], j['title'], j['task'], j['proof']['upload']])
    if UNSAFE_ECHO.search(j['story_hook']):
        return False
    for rn in REAL_NAMES:
        if re.search(r'\b' + re.escape(rn) + r'\b', blob, re.I):
            return False
    return True


# ---------------------------------------------------------------- data files
def _paths(data_dir):
    return os.path.join(data_dir, JOBS_FILE), os.path.join(data_dir, LEDGER_FILE)


def read_ledger(data_dir=DATA):
    led = _load(_paths(data_dir)[1], [])
    return led if isinstance(led, list) else []


def _completed_view(ledger):
    out, seen = [], set()
    for e in ledger:
        if isinstance(e, dict) and e.get('id') and e['id'] not in seen:
            seen.add(e['id'])
            out.append(e)
    return out


def _total(ledger):
    return round(sum(float(e.get('pay_usd') or 0) for e in _completed_view(ledger)), 2)


def _keep_history(cur):
    """Keep each generated pool in thryd-db/real_life_history so a job offered earlier can still be completed."""
    if not isinstance(cur, dict) or not cur.get('open') or 'run_id' not in cur:
        return
    hd = os.path.join(HERE, 'real_life_history')
    os.makedirs(hd, exist_ok=True)
    p = os.path.join(hd, f"{cur.get('run_id')}_{cur.get('story_fingerprint') or 'x'}.json")
    if not os.path.exists(p):
        _atomic_write(p, {'run_id': cur.get('run_id'), 'story_fingerprint': cur.get('story_fingerprint'),
                          'open': cur.get('open')})


def generate(run_id=None, data_dir=DATA, runs_root=RUNS, db_path=DB):
    run_id = run_id or active_run(runs_root)
    if not run_id:
        raise SystemExit('real_life_jobs: no active run found')
    st = story_state(run_id, runs_root, db_path)
    jp, lp = _paths(data_dir)
    with _Lock(data_dir):
        prev = _load(jp, {}) or {}
        _keep_history(prev)
        ledger = read_ledger(data_dir)
        done = {e.get('id') for e in ledger if isinstance(e, dict)}
        prev_created = {j.get('id'): j.get('created_at') for j in (prev.get('open') or [])
                        if isinstance(j, dict) and j.get('id')}
        pool = [j for j in build_pool(st, done) if _safe_job(j)]
        now = _now()
        for j in pool:
            j['created_at'] = prev_created.get(j['id']) or now
        completed = _completed_view(ledger)
        total = _total(ledger)
        same = (prev.get('run_id') == run_id and prev.get('open') == pool and prev.get('completed') == completed
                and prev.get('total_earned_usd') == total)
        out = {'run_id': run_id, 'updated_at': prev.get('updated_at') if same and prev.get('updated_at') else now,
               'open': pool, 'completed': completed, 'total_earned_usd': total,
               'story_fingerprint': st['fingerprint'],
               'payment_note': 'display and tracking only; no money is transferred'}
        if not same or not os.path.exists(jp):
            _atomic_write(jp, out)
        if not os.path.exists(lp):
            _atomic_write(lp, ledger)
    return out


def _find_job(jid):
    jp, _ = _paths(DATA)
    cur = _load(jp, {}) or {}
    for j in (cur.get('open') or []) if isinstance(cur, dict) else []:
        if isinstance(j, dict) and j.get('id') == jid:
            return j
    for p in sorted(glob.glob(os.path.join(HERE, 'real_life_history', '*.json'))):
        for j in (_load(p, {}) or {}).get('open') or []:
            if isinstance(j, dict) and j.get('id') == jid:
                return j
    return None


def complete(jid, proof_url=None, data_dir=DATA):
    jp, lp = _paths(data_dir)
    with _Lock(data_dir):
        ledger = read_ledger(data_dir)
        if any(isinstance(e, dict) and e.get('id') == jid for e in ledger):
            return {'ok': True, 'already_completed': True, 'job_id': jid,
                    'total_earned_usd': _total(ledger), 'message': 'already completed; not counted twice'}
        # look in this data dir first (tests use a temp dir), then history
        cur = _load(jp, {}) or {}
        job = None
        for j in (cur.get('open') or []) if isinstance(cur, dict) else []:
            if isinstance(j, dict) and j.get('id') == jid:
                job = j
        if job is None and os.path.abspath(data_dir) == os.path.abspath(DATA):
            job = _find_job(jid)
        if not job:
            return {'ok': False, 'job_id': jid, 'message': 'unknown job id (not in the open pool)'}
        entry = dict(job)
        entry['completed_at'] = _now()
        entry['proof_url'] = proof_url if proof_url else None
        entry['pay_usd'] = float(job.get('pay_usd') or 0)
        ledger.append(entry)
        _atomic_write(lp, ledger)
        cur = cur if isinstance(cur, dict) else {}
        cur['open'] = [j for j in (cur.get('open') or []) if not (isinstance(j, dict) and j.get('id') == jid)]
        cur['completed'] = _completed_view(ledger)
        cur['total_earned_usd'] = _total(ledger)
        cur['updated_at'] = _now()
        cur.setdefault('run_id', job.get('run_id'))
        _atomic_write(jp, cur)
        return {'ok': True, 'already_completed': False, 'job_id': jid, 'pay_usd': entry['pay_usd'],
                'total_earned_usd': cur['total_earned_usd']}


def main(argv):
    if not argv or argv[0] in ('-h', '--help'):
        print(__doc__)
        return 0
    cmd = argv[0]
    if cmd == 'gen':
        run_id = argv[argv.index('--run') + 1] if '--run' in argv else None
        out = generate(run_id)
        if '--print' in argv:
            print(json.dumps(out, ensure_ascii=False, indent=1))
        else:
            from collections import Counter
            c = Counter(j['tier'] for j in out['open'])
            print(f"real_life_jobs: {out['run_id']} open={len(out['open'])} {dict(c)} completed={len(out['completed'])} "
                  f"total_earned_usd={out['total_earned_usd']} -> {_paths(DATA)[0]}")
        return 0
    if cmd == 'complete':
        if len(argv) < 2:
            print('usage: real_life_jobs.py complete <job_id> [proof_url]')
            return 2
        res = complete(argv[1], argv[2] if len(argv) > 2 else None)
        print(json.dumps(res, ensure_ascii=False))
        return 0 if res.get('ok') else 1
    if cmd == 'show':
        print(json.dumps(_load(_paths(DATA)[0], {}), ensure_ascii=False, indent=1))
        return 0
    print(f'unknown command {cmd!r}')
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
