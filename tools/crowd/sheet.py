import json,subprocess,sys,os,concurrent.futures as cf,urllib.parse
from PIL import Image,ImageDraw
I=json.load(open('cand_info.json'))
UA='thryd-projector/1.0 (jdavidteki)'
def tr(url,res='360p'):
    u=url.split('?')[0]; pre,rest=u.split('/wikipedia/commons/'); name=rest.split('/')[-1]; ext=name.rsplit('.',1)[1]
    return f'{pre}/wikipedia/commons/transcoded/{rest}/{name}'+(f'.{res}.vp9.webm' if ext=='webm' else f'.{res}.webm')
def head(u):
    r=subprocess.run(['curl','-sIL','-A',UA,u,'-o','/dev/null','-w','%{http_code}'],capture_output=True,text=True);return r.stdout.strip()=='200'
def src(t):
    u=I[t]['ii']['url'].split('?')[0]
    v=tr(u)
    if head(v): return v
    sz=I[t]['ii']['size']
    if u.endswith(('.ogv','.ogg','.mpg')) and sz<80e6:
        os.makedirs('dl',exist_ok=True); p='dl/'+''.join(c if c.isalnum() else '_' for c in t)[:60]+'.'+u.rsplit('.',1)[1]
        if not os.path.exists(p): subprocess.run(['curl','-sL','-A',UA,u,'-o',p],timeout=300)
        return p
    return u
def frames(t,n=6):
    s=src(t);d=I[t]['ii']['duration'];os.makedirs('fr',exist_ok=True)
    key=''.join(c if c.isalnum() else '_' for c in t)[:60]
    ims=[]
    for i in range(n):
        at=min(d-2,max(0,d*(i+0.5)/n)); out=f'fr/{key}_{i}.jpg'
        if not os.path.exists(out):
            subprocess.run(['ffmpeg','-v','error','-y','-ss',f'{at:.1f}','-i',s,'-frames:v','1','-vf','scale=224:-2',out],timeout=120,capture_output=True)
        if os.path.exists(out): ims.append(Image.open(out))
    return t,s,ims
def sheet(titles,fn):
    with cf.ThreadPoolExecutor(6) as ex: res=list(ex.map(lambda t:(lambda: frames(t))() if True else 0,titles))
    W=224*6;rowh=150;im=Image.new('RGB',(W,rowh*len(res)),'black');dr=ImageDraw.Draw(im)
    for r,(t,s,ims) in enumerate(res):
        for i,f in enumerate(ims): im.paste(f.crop((0,0,224,min(f.height,rowh-14))),(i*224,r*rowh+14))
        dr.text((2,r*rowh+1),f"{r}: {t[5:70]}",fill='yellow')
    im.save(fn,quality=80)
if __name__=='__main__':
    titles=json.load(open(sys.argv[1])); sheet(titles,sys.argv[2])
