import json,sys,urllib.request,urllib.parse
UA={'User-Agent':'thryd-projector/1.0 (https://github.com/jdavidteki; crowd card)'}
def api(**p):
    p['format']='json'
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(p)
    return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30))
def subcats(c):
    d=api(action='query',list='categorymembers',cmtitle=c,cmtype='subcat',cmlimit=100)
    return [x['title'] for x in d['query']['categorymembers']]
def files(c,n=100):
    d=api(action='query',list='categorymembers',cmtitle=c,cmtype='file',cmlimit=n)
    return [x['title'] for x in d['query']['categorymembers']]
if __name__=='__main__':
    for c in sys.argv[1:]:
        print(c,'| subs:',subcats(c)[:40]); print('  files:',len(files(c)))
