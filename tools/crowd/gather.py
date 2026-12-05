import json,time
from cm import api,files,subcats
cats=["Category:Videos of markets","Category:Videos of pedestrians","Category:Videos of beaches","Category:Videos of Lagos","Category:Videos of Nigeria","Category:Videos of Ibadan","Category:Videos of Abuja","Category:Videos of Ghana","Category:Videos of Accra","Category:Videos of Africa","Category:Videos of street markets","Category:Videos of crowds in India","Category:Videos of bazaars","Category:Videos of festivals","Category:Videos of carnivals","Category:Videos of discotheques","Category:Videos of concerts","Category:Videos of train stations","Category:Videos of railway stations by country","Category:Videos of Shibuya Crossing","Category:Videos of Tokyo","Category:Videos of New York City","Category:Videos of London","Category:Videos of Ibiza","Category:Videos of pedestrian crossings","Category:Videos of shopping streets","Category:Videos of city life","Category:Videos of public transport"]
searches=["crowd walking street","busy street pedestrians","market crowd","street market","shopping street people walking","railway station crowd","metro station passengers","Shibuya crossing","Lagos street","Lagos market","Nigeria market","Nigeria street","Accra market","nightclub dancing crowd","club party dancers","beach people walking","Ibiza beach","Ibiza","pedestrians square plaza","plaza people","bazaar","food market people","rush hour commuters","people walking boulevard","night market","festival crowd dancing","concert crowd","tourists walking"]
out={}
def addlist(ts,tag):
    for t in ts:
        if t.startswith('File:') and t not in out: out[t]=tag
for c in cats:
    try:
        f=files(c,200); addlist(f,c); print(c,len(f))
        for s in subcats(c)[:10]:
            f=files(s,100); addlist(f,s); print('  ',s,len(f))
    except Exception as e: print(c,'ERR',e)
for q in searches:
    try:
        d=api(action='query',list='search',srnamespace=6,srlimit=50,srsearch=q+' filetype:video')
        ts=[x['title'] for x in d['query']['search']]; addlist(ts,'q:'+q); print(q,len(ts))
    except Exception as e: print(q,'ERR',e)
json.dump(out,open('cand_titles.json','w'),indent=0)
print(len(out))
