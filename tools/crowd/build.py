import json,os,re,subprocess,sys,html,concurrent.futures as cf
from spec import SPEC
from sheet import I,src
from cm import api
os.makedirs('out',exist_ok=True)
def slug(t,st):
    x=slug0(t,st)
    return x+'b' if '(1) 04' in t else x
def slug0(t,st): return re.sub(r'[^a-z0-9]+','-',t[5:].rsplit('.',1)[0].lower()).strip('-')[:40]+f'-{st}'
def find(p):
    m=[t for t in I if p in t]
    return m[0] if m else None
def lic_info(titles):
    out={}
    for i in range(0,len(titles),40):
        d=api(action='query',titles='|'.join(titles[i:i+40]),prop='imageinfo',iiprop='extmetadata',iiextmetadatafilter='LicenseShortName|LicenseUrl|Artist|Credit|AttributionRequired')
        for p in d['query']['pages'].values():
            out[p['title']]=(p.get('imageinfo') or [{}])[0].get('extmetadata',{})
    return out
def strip(h): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',h or ''))).strip()
def make(item):
    p,st,du,tags,label=item
    t=find(p)
    if not t: return ('missing',p)
    cid=slug(t,st); mp4=f'out/{cid}.mp4'; jpg=f'out/{cid}.jpg'
    d=I[t]['ii']['duration']
    if st+du>d: st=max(0,d-du-0.5)
    if not os.path.exists(mp4):
        s=src(t)
        r=subprocess.run(['ffmpeg','-v','error','-y','-ss',str(st),'-i',s,'-t',str(du),'-an','-vf','scale=320:200:force_original_aspect_ratio=increase,crop=320:200,fps=24,setsar=1','-c:v','libx264','-profile:v','baseline','-level','3.0','-pix_fmt','yuv420p','-crf','31','-preset','slow','-movflags','+faststart',mp4],capture_output=True,text=True,timeout=900)
        if r.returncode or not os.path.exists(mp4) or os.path.getsize(mp4)<20000:
            if os.path.exists(mp4): os.remove(mp4)
            return ('fail',p,r.stderr[-200:])
    if not os.path.exists(jpg):
        subprocess.run(['ffmpeg','-v','error','-y','-ss','2','-i',mp4,'-frames:v','1','-q:v','5',jpg],capture_output=True)
    return ('ok',cid,t,st,du,tags,label,mp4,jpg)
if __name__=='__main__':
    with cf.ThreadPoolExecutor(4) as ex: res=list(ex.map(make,SPEC))
    ok=[r for r in res if r[0]=='ok']
    for r in res:
        if r[0]!='ok': print(r)
    meta=lic_info(sorted({r[2] for r in ok}))
    man=[]
    for r in ok:
        _,cid,t,st,du,tags,label,mp4,jpg=r
        m=meta.get(t,{}); ii=I[t]['ii']
        man.append(dict(id=cid,file=f'crowd/media/{cid}.mp4',poster=f'crowd/media/{cid}.jpg',label=label,tags=tags,
          title=t[5:],source=ii['descriptionurl'],start=st,dur=du,
          artist=strip(m.get('Artist',{}).get('value'))[:80],license=strip(m.get('LicenseShortName',{}).get('value')),
          license_url=strip(m.get('LicenseUrl',{}).get('value')),bytes=os.path.getsize(mp4)))
    json.dump(man,open('manifest_raw.json','w'),indent=1)
    print(len(man),sum(x['bytes'] for x in man)/1e6,'MB')
