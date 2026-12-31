#!/usr/bin/env python3
"""MIRROR (v718): build data/replays/<token>.json from a locked agenda run dir (read-only use of the run).
usage: tools/build_replay.py <run dir> [--out data/replays] [--token X | --new-token] [--base-url URL]"""
import json, os, sys, secrets, argparse, re
ap=argparse.ArgumentParser(); ap.add_argument('run'); ap.add_argument('--out',default='data/replays')
ap.add_argument('--token'); ap.add_argument('--new-token',action='store_true'); ap.add_argument('--db',default=None)
ap.add_argument('--base-url',default='https://jdavidteki.github.io/thryd-projector/')
a=ap.parse_args(); R=a.run.rstrip('/'); name=os.path.basename(R)
def J(p,d=None):
    try: return json.load(open(os.path.join(R,p)))
    except Exception: return d
ans=J('answers.json',{}) or {}
if isinstance(ans,list): ans={'entries':ans}
if not any(re.fullmatch(r'j\d+',k) for k in ans):
    # older answers shape: per-pick or per-card entries; read-only normalisation, the run folder is never written
    for e in ans.get('entries') or []:
        if not isinstance(e,dict): continue
        cid=str(e.get('job') or e.get('card') or '')
        m=re.fullmatch(r'[wj](\d+)',cid) or re.fullmatch(r'[wj](\d+)',str(e.get('card') or ''))
        if not m or e.get('seated') is False: continue
        k='j'+m.group(1); v=ans.setdefault(k,{'picks':[],'typed':''})
        pk=e.get('picks') if isinstance(e.get('picks'),list) else [e.get('pick') or e.get('label')]
        for x in pk:
            if x and str(x) not in v['picks']: v['picks'].append(str(x))
        ty=e.get('typed')
        if isinstance(ty,list): ty='; '.join(str(t) for t in ty if t)
        if ty and str(ty) not in v['typed']: v['typed']=(v['typed']+' ' if v['typed'] else '')+str(ty)
idx=os.path.join(a.out,'index.json'); os.makedirs(a.out,exist_ok=True)
try: IDX=json.load(open(idx))
except Exception: IDX={}
tok=a.token or (None if a.new_token else IDX.get(name)) or ('rp_'+secrets.token_urlsafe(18).replace('-','x').replace('_','y')[:24])
def _labels(c):
    return [str((o.get('label') if isinstance(o,dict) else o) or '') for o in ((c or {}).get('options') or [])]
def _score(c,picks):
    L=_labels(c); sc=0
    for p in picks:
        P=p.strip()[:24]
        if any(P and (P in l or l.strip()[:24] in p) for l in L if l.strip() and l.strip()!='🎥'): sc+=1
    return sc
def card(n,picks=()):
    best=None;bs=-1
    for p in ('jobs/w%s.json'%n,'jobs/sent/w%s.json'%n,'jobs/j%s.json'%n,'jobs/sent/j%s.json'%n,'jobs/j%s_full.json'%n,'jobs/w%s_bank_options.json'%n):
        c=J(p)
        if not isinstance(c,dict) or not (c.get('options') or 'not on the box' not in str(c.get('prompt',''))): continue
        sc=_score(c,picks)
        if sc>bs: best,bs=c,sc
        if picks and sc==len(picks): break
    return best,bs
def opts(c):
    out=[]
    for o in (c or {}).get('options',[]) or []:
        if isinstance(o,dict): out.append({'label':str(o.get('label') or o.get('title') or ''),'desc':str(o.get('description') or '')[:600]})
        else: out.append({'label':str(o),'desc':''})
    seen=set(); ded=[]
    for o in out:
        k=o['label'].strip()
        if k in seen: continue
        seen.add(k); ded.append(o)
    return ded
tl={}
for e in (J('timeline.json',{}) or {}).get('entries',[]):
    if e.get('card'): tl.setdefault(e['card'],e)
steps=[]
setup=J('setup.json',{}) or {}
steps.append({'kind':'start','card':'s','text':str(ans.get('s') or ''),'word':ans.get('s_word')})
steps.append({'kind':'dest','card':'d','text':str(ans.get('d') or ''),'word':ans.get('d_word')})
steps.append({'kind':'m','card':'m','text':'%s jobs · %s'%(ans.get('m',''),ans.get('spice',''))})
js=sorted([k for k in ans if re.fullmatch(r'j\d+',k)],key=lambda k:int(k[1:]))
for k in js:
    n=int(k[1:]); v=ans[k] if isinstance(ans[k],dict) else {}
    _pk=[str(x) for x in (v.get('picks') or v.get('lines') or [])]
    c,_bs=card(n,_pk); t=tl.get(k,{})
    if _pk and _bs<len(_pk):
        _o=opts(c); _have=_labels(c)
        for p in _pk:
            if p.strip() in [l.strip() for l in _have]: continue
            if not any(p.strip()[:24] in l or (l.strip()[:24] and l.strip()[:24] in p) for l in _have if l.strip() and l.strip()!='🎥'): _o.insert(len(_o)-1 if _o and _o[-1]['label'].strip()=='🎥' else len(_o),{'label':p,'desc':'(picked line; the card file on the box was rebuilt after the pick)'})
        c=dict(c or {}); c['_opts']=_o
    steps.append({'kind':'job','card':k,'prompt':str((c or {}).get('prompt') or k+':')[:900],'options':(c or {}).get('_opts') or opts(c),
      'picks':[str(x) for x in (v.get('picks') or v.get('lines') or [])],'typed':str(v.get('typed') or v.get('text') or ''),
      'seat':v.get('seat'),'when':t.get('in_world_date',''),'cast':t.get('characters',[]),'narration':t.get('event','')})
ev={}
try:
    for ln in open(os.path.join(R,'events.jsonl')):
        try: e=json.loads(ln.strip().rstrip('}')+'}' if ln.strip().endswith('}}') else ln)
        except Exception: continue
        k=e.get('job') or e.get('card')
        if k and e.get('note') and e.get('status') in ('seated','woven'): ev.setdefault(k,str(e['note'])[:600])
except Exception: pass
LV=os.path.join('assets/live_views',name)
def media_url(rel):  # 2026-12-14 CoS: names the media repo the GIF is / will be in (thryd-media or overflow thryd-media-2)
    try:
        sys.path.insert(0,'/workspace/thryd-db'); import media_target as _MT
        return _MT.url_for(rel)
    except Exception:
        return 'https://jdavidteki.github.io/thryd-media/'+rel
for st in steps:
    if st.get('kind')!='job': continue
    if (not st.get('narration') or re.match(r'^j\d+ seat:',st['narration'])) and ev.get(st['card']): st['narration']=ev[st['card']]
    if st.get('narration') and re.match(r'^j\d+ seat:',st['narration']): st['narration']=None
    g=os.path.join(LV,st['card']+'.gif')
    st['gif']=(media_url(g.replace(os.sep,'/'))) if os.path.isfile(g) else None  # live-view GIFs are served from jdavidteki/thryd-media (Pages 1 GB limit)
steps.append({'kind':'lock','card':'lock','text':'agenda locked'})
hold=None
try:
    h=open(os.path.join(R,'hold.md')).read().strip()
    if h: hold=h[:4000]
except Exception: pass
def _miracle_count():
    if '/workspace/thryd-db' not in sys.path: sys.path.insert(0,'/workspace/thryd-db')
    import miracle_ledger as ML
    return ML.count(R)
J_=[x for x in steps if x.get('kind')=='job']
growth={'jobs':len(J_),'picks':sum(len(x.get('picks') or []) for x in J_),
  'typed':sum(1 for x in J_ if x.get('typed')),
  'forced':sum(1 for x in J_ if '!' in (x.get('typed') or '')),
  'miracles':_miracle_count(),
  'liveviews':sum(1 for x in J_ if x.get('gif')),
  'changereality':sum(1 for x in J_ if 'changereality' in (x.get('typed') or ''))}
gifs=[]
gd=os.path.join('assets/replays',name)
if os.path.isdir(gd): gifs=sorted('assets/replays/%s/%s'%(name,f) for f in os.listdir(gd) if f.endswith(('.gif','.jpg')))
D={'v':720,'hold':hold,'growth':growth,'token':tok,'run':name,'s_word':ans.get('s_word'),'d_word':ans.get('d_word'),'spice':ans.get('spice'),
   'cast':sorted({c for s in steps for c in s.get('cast',[])}),'steps':steps,'liveviews':gifs}
json.dump(D,open(os.path.join(a.out,tok+'.json'),'w'),ensure_ascii=False,indent=1)
IDX[name]=tok; json.dump(IDX,open(idx,'w'),indent=1,sort_keys=True)
print(a.base_url.rstrip('/')+'/?mode=mirror&r='+tok)
