#!/usr/bin/env python3
"""MIRROR auto-update (v733, Jesuye 15 Dec 2026 6:40 PM ET: "the agendas in mirror should auto update when a new agenda
created so customer can easily see the latest agendas they work on. it doesn't have to only show locked agenda").

Keeps data/replays/ in step with the agenda run folders, read-only on every run folder:
  * every listed agenda keeps its entry; gets a "status" (locked / in progress / live)
  * a new agenda run (/workspace/run-XXXXXX created after the MIRROR list was built, with a posted card) gets a replay
    token + data/replays/<token>.json as soon as it exists, rebuilt whenever its cards/seats change
  * agendas this tool manages are rebuilt when they change or lock (status flips)
  * data/replays/agendas.json + recent.json are rewritten newest first (by when the agenda was last played)
Run folders run-2eb42d, run-888ea9, run-5a58c4 are never read here (their existing entries are kept as they are).
usage: tools/mirror_sync.py [--repo DIR] [--dry]      prints CHANGED or UNCHANGED
"""
import json, os, re, sys, glob, subprocess, datetime, hashlib, tempfile, shutil

REPO = '/workspace/chief-x-ship'
DRY = '--dry' in sys.argv
if '--repo' in sys.argv: REPO = sys.argv[sys.argv.index('--repo') + 1]
ROOT = '/workspace'
RP = os.path.join(REPO, 'data/replays')
STATE = os.path.join(RP, 'auto_state.json')
RUN_RE = re.compile(r'run-[0-9a-f]{6}$')
NEVER_READ = {'run-2eb42d', 'run-888ea9', 'run-5a58c4'}
PROTECTED_LISTED = NEVER_READ          # listed already: keep entry, only add status
LIST_BUILT = datetime.datetime(2026, 12, 10, 6, 41).timestamp()   # v721 built agendas.json
TZ = datetime.datetime.now().astimezone().tzinfo

def load(p, d=None):
    try:
        with open(p, encoding='utf-8') as f: return json.load(f)
    except Exception: return d

def iso(ts): return datetime.datetime.fromtimestamp(ts, TZ).isoformat(timespec='seconds')

def epoch(s):
    try: return datetime.datetime.fromisoformat(str(s)).timestamp()
    except Exception:
        try: return datetime.datetime.strptime(str(s), '%Y-%m-%dT%H:%M:%S%z').timestamp()
        except Exception: return 0.0

def created(d):
    ts = [os.stat(os.path.join(d, f)).st_ctime for f in ('setup.json', 'jobs/s.json') if os.path.exists(os.path.join(d, f))]
    return min(ts) if ts else os.stat(d).st_ctime

def last_activity(d):
    best = 0.0
    for root, _, fs in os.walk(d):
        for f in fs:
            if '.bak' in f or f.endswith('.lock'): continue
            try: best = max(best, os.stat(os.path.join(root, f)).st_mtime)
            except Exception: pass
    return best

def locked(d):
    if os.path.isfile(os.path.join(d, 'hold.md')): return True
    if os.path.isfile(os.path.join(d, 'lock', 'lock.json')): return True
    j = load(os.path.join(d, 'run', 'jump_ahead.json'), {}) or {}
    return bool(isinstance(j, dict) and j.get('locked_early_at'))

def live_run():
    j = load(os.path.join(REPO, 'data/live_time.json'), {}) or {}
    return j.get('run')

def posted_cards(d):
    return [f for f in glob.glob(os.path.join(d, 'jobs', 'w*.json')) if re.fullmatch(r'w\d+\.json', os.path.basename(f))]

def fingerprint(d):
    h = hashlib.sha1()
    files = [os.path.join(d, 'answers.json'), os.path.join(d, 'events.jsonl'), os.path.join(d, 'run', 'jump_ahead.json'),
             os.path.join(d, 'hold.md'), os.path.join(d, 'timeline.json')]
    files += sorted(glob.glob(os.path.join(d, 'jobs', 'w[0-9]*.json')) + glob.glob(os.path.join(d, 'jobs', 'j[0-9]*.json')))
    files = [f for f in files if '_bank_options' not in f]
    files += sorted(glob.glob(os.path.join(REPO, 'assets/live_views', os.path.basename(d), '*.gif')))
    for f in files:
        try: st = os.stat(f); h.update(('%s|%d;' % (os.path.relpath(f, ROOT), st.st_size)).encode())
        except Exception: pass
    return h.hexdigest()

def played_ts(d, fallback):
    best = 0.0
    ans = load(os.path.join(d, 'answers.json'), {}) or {}
    if isinstance(ans, dict):
        for k, v in ans.items():
            if re.fullmatch(r'j\d+', str(k)) and isinstance(v, dict) and isinstance(v.get('ts'), (int, float)):
                best = max(best, float(v['ts']))
    try:
        for ln in open(os.path.join(d, 'events.jsonl'), encoding='utf-8'):
            try: e = json.loads(ln)
            except Exception: continue
            if isinstance(e, dict) and e.get('at'): best = max(best, epoch(e['at']))
    except Exception: pass
    for f in posted_cards(d): best = max(best, os.path.getmtime(f))
    return best or fallback

def build(run, out_dir, token=None):
    cmd = [sys.executable, os.path.join(REPO, 'tools/build_replay.py'), os.path.join(ROOT, run), '--out', out_dir]
    if token: cmd += ['--token', token]
    r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=120)
    if r.returncode != 0: raise RuntimeError('build_replay %s failed: %s' % (run, r.stderr[-400:]))
    idx = load(os.path.join(out_dir, 'index.json'), {})
    return idx[run]

def main():
    idx = load(os.path.join(RP, 'index.json'), {}) or {}
    agendas = load(os.path.join(RP, 'agendas.json'), []) or []
    state = load(STATE, None)
    if state is None:   # first run: agendas listed before auto-update are frozen history
        state = {'frozen': sorted({a['run'] for a in agendas}), 'managed': {}}
    frozen = set(state.get('frozen') or [])
    managed = dict(state.get('managed') or {})
    listed = {a['run'] for a in agendas}
    live = live_run()
    changed = []

    # 1) discover new agenda runs
    for d in sorted(glob.glob(os.path.join(ROOT, 'run-*'))):
        run = os.path.basename(d)
        if not RUN_RE.fullmatch(run) or run in NEVER_READ or run in listed or run in frozen: continue
        if not os.path.isfile(os.path.join(d, 'answers.json')) or not posted_cards(d): continue
        if created(d) < LIST_BUILT and last_activity(d) < LIST_BUILT and run != live: continue   # old runs left out of the v721 list stay out
        managed[run] = {'fp': None}
        listed.add(run)

    work = tempfile.mkdtemp(prefix='mirror_sync.')
    try:
        # 2) (re)build managed agendas whose sources changed
        for run in sorted(managed):
            d = os.path.join(ROOT, run)
            if run in NEVER_READ or not os.path.isdir(d): continue
            fp = fingerprint(d)
            tok = idx.get(run)
            if tok and managed[run].get('fp') == fp and os.path.isfile(os.path.join(RP, tok + '.json')): continue
            shutil.copy(os.path.join(RP, 'index.json'), os.path.join(work, 'index.json'))
            wi = load(os.path.join(work, 'index.json'), {}); wi.update(idx)
            json.dump(wi, open(os.path.join(work, 'index.json'), 'w'))
            newtok = build(run, work, tok)
            D = load(os.path.join(work, newtok + '.json'))
            st = 'locked' if locked(d) else ('live' if run == live else 'in progress')
            D['status'] = st
            if st != 'locked' and D.get('steps') and D['steps'][-1].get('kind') == 'lock':
                D['steps'][-1]['text'] = 'agenda still in progress'
            prev = load(os.path.join(RP, newtok + '.json'), None)
            same = (prev == D)
            if not DRY and not same:
                json.dump(D, open(os.path.join(RP, newtok + '.json'), 'w'), ensure_ascii=False, indent=1)
            idx[run] = newtok
            managed[run] = {'fp': fp, 'token': newtok}
            if not same: changed.append('%s:%s' % (run, 'new' if not tok else 'rebuilt'))
            if run not in {a['run'] for a in agendas}:
                agendas.append({'token': newtok, 'run': run})
    finally:
        shutil.rmtree(work, ignore_errors=True)

    # 3) refresh list fields + status, newest first
    out = []
    for a in agendas:
        a = dict(a); run = a['run']; tok = idx.get(run) or a.get('token'); a['token'] = tok
        d = os.path.join(ROOT, run)
        D = load(os.path.join(RP, tok + '.json'), {}) or {}
        if run in managed and run not in NEVER_READ and os.path.isdir(d):
            a['s'] = D.get('s_word'); a['d'] = D.get('d_word')
            a['jobs'] = sum(1 for s in D.get('steps', []) if s.get('kind') == 'job')
            a['hold'] = bool(D.get('hold'))
            a['gifs'] = len(D.get('liveviews') or [])
            a['played'] = iso(played_ts(d, created(d)))
        if run in NEVER_READ or not os.path.isdir(d):
            st = 'locked'          # protected or not on the box: history
        else:
            st = 'locked' if locked(d) else ('live' if run == live else 'in progress')
        if run in frozen and st != 'locked' and run != live:
            st = 'locked'          # older agendas that ended without a Hold stay history
        a['status'] = st
        out.append(a)
    out.sort(key=lambda a: epoch(a.get('played')), reverse=True)
    recent = [a['token'] for a in out]

    def dump_if(path, obj, **kw):
        new = json.dumps(obj, ensure_ascii=False, **kw) + '\n'
        try: old = open(path, encoding='utf-8').read()
        except Exception: old = None
        if old is not None and json.loads(old) == obj: return False
        if not DRY:
            tmp = path + '.tmp_mirror'; open(tmp, 'w', encoding='utf-8').write(new); os.replace(tmp, path)
        return True
    if dump_if(os.path.join(RP, 'index.json'), idx, indent=1, sort_keys=True): changed.append('index.json')
    if dump_if(os.path.join(RP, 'agendas.json'), out, indent=1): changed.append('agendas.json')
    if dump_if(os.path.join(RP, 'recent.json'), recent): changed.append('recent.json')
    state = {'frozen': sorted(frozen), 'managed': managed}
    if dump_if(STATE, state, indent=1, sort_keys=True): changed.append('auto_state.json')
    print(('CHANGED ' if changed else 'UNCHANGED ') + ' '.join(changed))
    print('top:', ', '.join('%s(%s)' % (a['run'], a['status']) for a in out[:4]))

if __name__ == '__main__':
    main()
