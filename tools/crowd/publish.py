import json,os,shutil,html,datetime
REPO='/workspace/chief-x-ship'
man=json.load(open('manifest_raw.json'))
drop={'train-journey-via-agege-to-lagos-215','p-jara-morro-jable-avenida-saladar-carni-0b','walking-in-bratislava-slovakia-4k-60fps--3000'}
man=[m for m in man if m['id'] not in drop]
os.makedirs(f'{REPO}/crowd/media',exist_ok=True)
for m in man:
    for ext in ('mp4','jpg'): shutil.copy(f"out/{m['id']}.{ext}",f"{REPO}/crowd/media/{m['id']}.{ext}")
man.sort(key=lambda m:m['id'])
doc={'v':1,'updated':datetime.datetime.now().astimezone().isoformat(timespec='seconds'),
 'note':'#thryd crowd card clips: short muted excerpts (no audio track) of people moving around in public, from Wikimedia Commons (CC0 / public domain / CC BY / CC BY-SA). Written by tools/crowd_fetch.py. Data only. Tags: lagos, africa, club, beach, market, street, station.',
 'source':'https://commons.wikimedia.org/','clips':[{k:m[k] for k in ('id','file','poster','label','tags','title','source','start','dur','artist','license','license_url')} for m in man]}
json.dump(doc,open(f'{REPO}/crowd/crowd.json','w'),indent=1,ensure_ascii=False)
rows=''
for m in man:
    c=doc['clips'][man.index(m)]
    lic=f'<a href="{html.escape(c["license_url"])}" rel="noopener">{html.escape(c["license"])}</a>' if c['license_url'] else html.escape(c['license'])
    rows+=f'<li id="{html.escape(c["id"])}"><b>{html.escape(c["label"])}</b> <span class="t">[{", ".join(c["tags"])}]</span><br>“<a href="{html.escape(c["source"])}" rel="noopener">{html.escape(c["title"])}</a>” by {html.escape(c["artist"] or "Wikimedia Commons contributor")}, {lic}. Excerpt {c["start"]:.0f}s–{c["start"]+c["dur"]:.0f}s, resized and re-encoded without audio.</li>\n'
page=f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>#thryd crowd card: credits</title>
<style>body{{font:15px/1.5 system-ui,-apple-system,sans-serif;max-width:760px;margin:24px auto;padding:0 14px;color:#141414}}li{{margin:0 0 10px}}li:target{{background:#fff3cd;border-radius:6px;padding:4px}}.t{{color:#666;font-size:12px}}a{{color:#0b5cad}}</style></head><body>
<h1>👥 #thryd crowd card: credits</h1>
<p>The floating crowd card on <a href="../">the projector</a> plays short, muted clips of people moving around in public. Every clip is a resized excerpt of a freely licensed video on <a href="https://commons.wikimedia.org/">Wikimedia Commons</a>; the audio was removed. Authors and licences are listed below. CC BY-SA clips stay under their CC BY-SA licence.</p>
<ol>
{rows}</ol></body></html>'''
open(f'{REPO}/crowd/index.html','w').write(page)
print(len(man),'clips',sum(os.path.getsize(f"{REPO}/crowd/media/{m['id']}.mp4") for m in man)/1e6,'MB')
