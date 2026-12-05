import json
from cm import api
T=json.load(open('cand_titles.json'));ts=list(T)
info={}
for i in range(0,len(ts),40):
    b=ts[i:i+40]
    d=api(action='query',titles='|'.join(b),prop='imageinfo|categories',iiprop='url|mime|size|extmetadata|mediatype|derivatives',iiextmetadatafilter='LicenseShortName|UsageTerms|Artist|Credit|ImageDescription|Categories|DateTimeOriginal',cllimit='max')
    for p in d['query']['pages'].values():
        ii=(p.get('imageinfo') or [None])[0]
        if not ii: continue
        info[p['title']]=dict(ii=ii,cats=[c['title'] for c in p.get('categories',[])],tag=T.get(p['title']))
json.dump(info,open('cand_info.json','w'))
print(len(info))
from collections import Counter
print(Counter(v['ii']['mime'] for v in info.values()))
