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
idx=os.path.join(a.out,'index.json'); os.makedirs(a.out,exist_ok=True)
try: IDX=json.load(open(idx))
except Exception: IDX={}
tok=a.token or (None if a.new_token else IDX.get(name)) or ('rp_'+secrets.token_urlsafe(18).replace('-','x').replace('_','y')[:24])
def card(n):
    for p in ('jobs/w%s.json'%n,'jobs/sent/w%s.json'%n,'jobs/j%s.json'%n):
        c=J(p)
        if c and (c.get('options') or 'not on the box' not in str(c.get('prompt',''))): return c
    return None
def opts(c):
    out=[]
    for o in (c or {}).get('options',[]) or []:
        if isinstance(o,dict): out.append({'label':str(o.get('label') or o.get('title') or ''),'desc':str(o.get('description') or '')[:600]})
        else: out.append({'label':str(o),'desc':''})
    return out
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
    c=card(n); t=tl.get(k,{})
    steps.append({'kind':'job','card':k,'prompt':str((c or {}).get('prompt') or k+':')[:900],'options':opts(c),
      'picks':[str(x) for x in (v.get('picks') or v.get('lines') or [])],'typed':str(v.get('typed') or v.get('text') or ''),
      'seat':v.get('seat'),'when':t.get('in_world_date',''),'cast':t.get('characters',[]),'narration':t.get('event','')})
steps.append({'kind':'lock','card':'lock','text':'agenda locked'})
gifs=[]
gd=os.path.join('assets/replays',name)
if os.path.isdir(gd): gifs=sorted('assets/replays/%s/%s'%(name,f) for f in os.listdir(gd) if f.endswith(('.gif','.jpg')))
D={'v':718,'token':tok,'run':name,'s_word':ans.get('s_word'),'d_word':ans.get('d_word'),'spice':ans.get('spice'),
   'cast':sorted({c for s in steps for c in s.get('cast',[])}),'steps':steps,'liveviews':gifs}
json.dump(D,open(os.path.join(a.out,tok+'.json'),'w'),ensure_ascii=False,indent=1)
IDX[name]=tok; json.dump(IDX,open(idx,'w'),indent=1,sort_keys=True)
print(a.base_url.rstrip('/')+'/?mode=mirror&r='+tok)
