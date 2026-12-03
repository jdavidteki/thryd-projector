// sound (Jesuye 15 Nov 2026 1:55 AM ET "a sound drop-down with yoki or lofi"): a small select replaces the on/off button.
//   off   default; nothing plays
//   lofi  a short list of Creative Commons / free-to-stream stations, starting with ABM Lofi
//         (https://radio.audiobookmanager.com/), then Frekvenci Chill and freeCodeCamp Code Radio
//   yoki  africariyoki songs that follow the story's pulse (assets/yoki_dj.js reads story/yoki_pulse.json; shuffle only as fallback), from the africariyoki songs API (www.africariyoki.com/api/songs.json; until that PR is
//         merged, the PR branch's raw copy); a small credit shows song · artist · africariyoki, and the current LRC line faintly
// Audio starts only from a user gesture (autoplay rules). The choice is saved as thryd_sound (migrated from thryd_mute, '0' = lofi);
// a reload with a saved mode tries to resume, and if the browser refuses it waits for the next tap anywhere. One audio element,
// so the modes never overlap. The player is a plain HTMLAudioElement (never a <video>, never paused on visibilitychange/pagehide).
// Media Session metadata + play/pause/next keep yoki/lofi on the lock screen; a hidden tab does not stop the audio (visual loops may idle).
// Song id + position are saved so a reload can resume the same spot; the auto-version refresh will not reload while music is wanted. Stream/song errors retry quietly with backoff (lofi: next mount of the current station; yoki: skip to the next song).
// A small ⏭ next to the dropdown (hidden in off/brown) does whatever next means: yoki calls nextSong(); lofi reconnects on the next station; talking skips to the next recording.
//   brown (Jesuye 15 Nov 2026 5:08 AM ET "find a good brown noise api and add it") brown noise generated live in the browser with
//         Web Audio: leaky-integrated white noise (AudioWorklet, ScriptProcessor fallback), a gentle low-pass and a slow soft swell,
//         1.5 s fade in / out, about Lofi's level, ducked like the music. No network, no external API.
//   talking (people talking): shuffled Internet Archive / radio aporee crowd and market field recordings
//         (data/people_talking.json; CC0, Public Domain Mark, CC BY or CC BY-SA only).
//         A random clip, random in-point, fade in; after 60-120s or ended, crossfade to another (avoids the last few).
//         Credit: title · creator · license, linking the item page. Errors skip ahead. Gentle volume.
//         v671 (Jesuye 3 Dec 2026 "find and add more people talking options. even YouTube apis"): the pool also has Wikimedia Commons
//         recordings and live talk radio (Radio Browser; live:true = never seeked, rotated after the hold). While the tab is visible a
//         rotation may pick a YouTube ambience stream (data/people_talking_yt.json) played through the YouTube IFrame Player API in a
//         hidden 1x1 offscreen box; the direct <audio> keeps playing MUTED underneath as a shadow bed, so when the tab is hidden
//         (browsers pause background iframes) it is simply unmuted and YouTube is paused: the sound never dies. window.__thrydTalkYt.
//   rain (rain on a roof): shuffled Internet Archive / radio aporee rain-on-roof field recordings
//         (data/rain_roof.json; CC0, Public Domain, CC BY or CC BY-SA only), with live IA fallback.
// Spoken lines (speechSynthesis) are opt-in with ?audio=speech and duck the music; ?audio=clips still plays data/audio.json clips.
// Plus local "Add GIF" sprites (IndexedDB, this browser only)
(()=>{
const Q=new URLSearchParams(location.search), $=id=>document.getElementById(id);
const SPEECH=Q.get('audio')==='speech'||Q.get('audio')==='clips';
let muted=true, clips=null; // true until music really plays
const btn=$('mute');
const LOFI={stations:[
  {name:'ABM Lofi', credit:'https://radio.audiobookmanager.com/', text:'ABM Lofi · CC-licensed', title:'Music: ABM Lofi radio (Creative Commons). Credits at radio.audiobookmanager.com', urls:['https://stream.audiobookmanager.com/listen/lofi/radio.mp3','https://stream.audiobookmanager.com/listen/lofi/radio.aac']},
  {name:'Frekvenci Chill', credit:'https://frekvenci.com/station.html?id=st-chill', text:'Frekvenci Chill · CC-licensed', title:'Music: Frekvenci Chill (Creative Commons lo-fi / synthwave). Credits at frekvenci.com', urls:['https://stream.frekvenci.com/chill']},
  {name:'Code Radio', credit:'https://coderadio.freecodecamp.org/', text:'Code Radio · freeCodeCamp', title:'Music: freeCodeCamp Code Radio. coderadio.freecodecamp.org', urls:['https://coderadio-admin-v2.freecodecamp.org/listen/coderadio/radio.mp3']},
], vol:.35, duck:.12};
function lofiSt(){ return LOFI.stations[si%LOFI.stations.length]; }
const YOKI={apis:['data/yoki_catalog.json','https://www.africariyoki.com/api/songs.json','https://raw.githubusercontent.com/jdavidteki/africariyoki/api-songs-json-pages/api/songs.json'],
  site:'https://www.africariyoki.com/', vol:.3};
const BROWN={vol:.32, duck:.12, fade:1.5, lp:520, swellHz:.045, swellDepth:.16};
const TALK={vol:.28, duck:.10, fade:1.2, minHold:60, maxHold:120, recentN:5, deadMs:9000, burst:12, burstPause:6000, listUrl:'data/people_talking.json',
  search:'https://archive.org/advancedsearch.php?q='+encodeURIComponent('(collection:radioaporee OR identifier:aporee_*) AND (market OR souk OR bazaar OR crowd OR traders OR "people talking" OR cafe OR restaurant OR bar OR pub OR street OR plaza OR square OR station OR chatter OR conversation OR voices OR park OR mall OR lobby OR festival OR beach OR campus OR terrace)')+'&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&rows=40&output=json'};
const RAIN={vol:.30, duck:.10, fade:1.2, minHold:90, maxHold:180, recentN:5, deadMs:9000, burst:12, burstPause:6000, listUrl:'data/rain_roof.json',
  search:'https://archive.org/advancedsearch.php?q='+encodeURIComponent('(collection:radioaporee OR identifier:aporee_* OR mediatype:audio) AND ("rain on a roof" OR "rain on roof" OR "rain on tin roof" OR "rain on metal roof" OR (rain AND (roof OR tin OR storm OR porch OR window)))')+'&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&rows=40&output=json'};
const isClipMode=(m=mode)=>m==='talking'||m==='rain';
const TYT={listUrl:'data/people_talking_yt.json', chance:.28, skipChance:.4, list:null, listP:null, apiP:null, player:null, box:null, cur:null, shadow:null, on:false, pending:null,
  pref:null, fails:0, bad:new Set(), recent:[], lastT:0, lastAdvAt:0, fadeId:0, plays:0};
try{ const p=localStorage.getItem('thryd_talk_yt'); if(p==='yt'||p==='audio') TYT.pref=p; }catch(e){}
const clipCfg=(m=mode)=>m==='rain'?RAIN:TALK;
const MODES=['off','lofi','yoki','brown','talking','rain'], LABEL={off:'🔇 sound off', lofi:'🎧 lofi', yoki:'🎤 yoki', brown:'🟤 brown noise', talking:'🗣️ people talking', rain:'🌧️ rain on a roof'};
const bedVol=()=>mode==='yoki'?YOKI.vol:isClipMode()?clipCfg().vol:LOFI.vol;
const bedDuck=()=>isClipMode()?clipCfg().duck:LOFI.duck;
let wdUserPause=false; // v669: the lock-screen/media-key pause is respected by the watchdog, not fought
let mode='off', au=null, want=false, waitTap=false, tries=0, si=0, retryT=0, credit=null, lyr=null;
let ylist=null, ybase='', ybag=[], ysong=null, yfail=0, ylrc=[], yreq=0;
let talkLists={talking:null, rain:null}, talkCur=null, talkRecents={talking:[], rain:[]}, talkHold=0, talkTok=0, talkFails=0, talkPrev=null, talkWatch=0, talkBurst=0, talkBad=new Set(), talkSlow={}, talkFadeAt=0, _oggOk=null;
function savedMode(){ try{ let m=localStorage.getItem('thryd_sound'); if(m==='market') m='talking'; if(MODES.indexOf(m)>=0) return m;
  return localStorage.getItem('thryd_mute')==='0'?'lofi':'off'; }catch(e){ return 'off'; } }
function save(m){ try{ localStorage.setItem('thryd_sound',m); localStorage.setItem('thryd_mute',m==='off'?'1':'0'); }catch(e){}
  try{ if(window.ThrydKeep) ThrydKeep.saveSettings({mute: m==='off'?1:0}); }catch(e){} }
// the select sits where the old button was; the old button stays in the DOM (hidden) for code that looks it up
const sel=document.createElement('select'); sel.id='sound'; sel.title='Sound: off, lofi radio, africariyoki songs, brown noise, people talking or rain on a roof';
MODES.forEach(m=>{const o=document.createElement('option'); o.value=m; o.textContent=LABEL[m]; sel.appendChild(o);});
sel.value='off'; sel.onclick=e=>e.stopPropagation(); sel.onpointerdown=e=>e.stopPropagation&&e.stopPropagation();
if(btn){ btn.style.display='none'; btn.textContent='🔇 audio off'; if(btn.parentNode&&btn.parentNode.insertBefore) btn.parentNode.insertBefore(sel,btn.nextSibling); }
const nxt=document.createElement('button'); nxt.id='soundnext'; nxt.type='button'; nxt.textContent='⏭'; nxt.title='Next'; nxt.style.display='none';
nxt.onclick=e=>{ e&&e.stopPropagation&&e.stopPropagation(); nextSound(); };
nxt.onpointerdown=e=>e.stopPropagation&&e.stopPropagation();
if(sel.parentNode&&sel.parentNode.insertBefore) sel.parentNode.insertBefore(nxt,sel.nextSibling);
const show=()=>{ sel.value=mode; if(nxt){ nxt.style.display=(mode==='lofi'||mode==='yoki'||isClipMode())?'':'none'; nxt.title=mode==='yoki'?'Next song':isClipMode()?'Next recording':'Next lofi station'; } if(btn) btn.textContent=muted?'🔇 audio off':'🔊 audio on'; };
function mkCredit(){ if(credit) return credit; credit=document.createElement('a'); credit.id='lofi_credit'; credit.target='_blank'; credit.rel='noopener';
  credit.onclick=e=>e.stopPropagation(); credit.className='off'; document.body.appendChild(credit);
  lyr=document.createElement('div'); lyr.id='yoki_line'; lyr.className='off'; document.body.appendChild(lyr); return credit; }
function setCredit(){ const c=mkCredit();
  if(mode==='lofi'){ const s=lofiSt(); c.href=s.credit; c.textContent=s.text; c.title=s.title; }
  else if(mode==='brown'){ if(c.removeAttribute) c.removeAttribute('href'); c.textContent='brown noise · generated live'; c.title='Brown noise generated in this browser (Web Audio); nothing is streamed'; }
  else if(isClipMode()&&talkCur){ if(talkCur.details) c.href=talkCur.details; else if(c.removeAttribute) c.removeAttribute('href');
    c.textContent=[talkCur.title, talkCur.creator, talkCur.license].filter(Boolean).join(' · ');
    c.title=talkCur.place||talkCur.title||(mode==='rain'?'rain on a roof':'people talking'); }
  else if(mode==='yoki'&&ysong){ c.href=YOKI.site; c.textContent=(ysong.title||'song')+' · '+(ysong.artist||'')+' · africariyoki'; c.title='Song via africariyoki.com'; }
  c.className=(mode==='off'||muted)?'off':''; if(lyr&&(mode!=='yoki'||muted)){lyr.className='off'; lyr.textContent='';}
  try{ if(window.thrydYokiDJ&&window.thrydYokiDJ.setActive) window.thrydYokiDJ.setActive(mode==='yoki'&&!muted&&want); }catch(e){} }
function mkAudio(){ if(au) return au; au=new Audio(); au.id='lofi'; au.preload='none'; au.volume=LOFI.vol; try{au.setAttribute('data-src',lofiSt().urls[0]);}catch(e){}
  if(au.addEventListener){
    au.addEventListener('playing',()=>{tries=0; yfail=0; if(isClipMode()){talkFails=0; talkBurst=0;} if(want){muted=false; show(); setCredit();}});
    au.addEventListener('ended',()=>{ if(!want||waitTap) return; if(TYT.on&&isClipMode()) return ytShadowNext(); if(mode==='yoki') nextSong(); else if(isClipMode()) talkNext(false); else retry(); });
    au.addEventListener('error',()=>{ if(!want||waitTap) return; if(!(au.src||(au.getAttribute&&au.getAttribute('src')))) return; if(mode==='yoki'){ yfail++; if(yfail<4) setTimeout(()=>{ if(want&&mode==='yoki') nextSong(); },800); else retry(); } else if(isClipMode()){ if(TYT.on){ talkMarkBad(TYT.shadow,au); return ytShadowNext(); } talkMarkBad(talkCur,au); talkNext(true);} else retry(); });
    au.addEventListener('stalled',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,au,talkTok); });
    au.addEventListener('waiting',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,au,talkTok); });
    au.addEventListener('abort',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,au,talkTok); }); // v669: abort also fires when we set a new src; never mark the new clip bad, let the watch/watchdog judge
    au.addEventListener('timeupdate',()=>{ if(isClipMode()) talkOnHeard(au);
      if(mode==='yoki'){ if(!au._posAt||Date.now()-au._posAt>3000){ au._posAt=Date.now(); savePos(); } }
      if(mode!=='yoki'||!ylrc.length||!lyr) return; const t=au.currentTime; let cur='';
      for(let i=0;i<ylrc.length&&ylrc[i][0]<=t+.2;i++) cur=ylrc[i][1]; if(lyr.textContent!==cur){ lyr.textContent=cur; lyr.className=cur?'':'off'; } });
    au.addEventListener('playing',()=>{ setSession(); });
    au.addEventListener('pause',()=>{ setSession(); savePos(); });
  }
  if(document.body&&document.body.appendChild) document.body.appendChild(au); return au; }
function retry(){ if(!want||retryT) return; tries++;
  const ms=Math.min(60000,2000*Math.pow(2,Math.min(tries-1,5))); retryT=setTimeout(()=>{retryT=0; if(want) start(false);},ms); }
function nextSound(){ if(mode==='yoki'){ if(retryT){clearTimeout(retryT);retryT=0;} yfail=0; return nextSong(); }
  if(isClipMode()){ if(retryT){clearTimeout(retryT);retryT=0;} talkFails=0; return talkNext(true); }
  if(mode!=='lofi') return; if(retryT){clearTimeout(retryT);retryT=0;} si=(si+1)%LOFI.stations.length; tries=0; return start(true); }
// ---------- yoki: songs list + shuffle bag + LRC
function loadSongs(){ if(ylist) return Promise.resolve(ylist); let i=0;
  const tryOne=()=>{ if(i>=YOKI.apis.length) return Promise.reject(new Error('no songs api'));
    const u=YOKI.apis[i++]; return fetch(u,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error(r.status))).then(d=>{
      const s=(d&&d.songs||[]).filter(x=>x&&/^https:\/\//.test(String(x.audio||''))); if(!s.length) throw new Error('empty');
      ylist=s; ybase=u.replace(/[^/]*$/,''); return s; }).catch(tryOne); };
  return tryOne(); }
function pick(){ if(!ybag.length){ ybag=ylist.slice(); for(let i=ybag.length-1;i>0;i--){ let j; try{const u=new Uint32Array(1);crypto.getRandomValues(u);j=Math.floor(u[0]/4294967296*(i+1));}catch(e){j=Math.floor(Math.random()*(i+1));} const t=ybag[i]; ybag[i]=ybag[j]; ybag[j]=t;} }
  return ybag.pop(); }
function parseLrc(t){ const out=[]; String(t||'').split('\n').forEach(l=>{ const m=l.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/); if(m){ const x=m[3].trim(); out.push([+m[1]*60+ +m[2], x.length>90?x.slice(0,88)+'…':x]); } });
  return out.sort((a,b)=>a[0]-b[0]); }
function loadLrc(s){ ylrc=[]; if(!s||!s.lrc) return; const id=++yreq; const u=/^https?:/.test(s.lrc)?s.lrc:ybase+s.lrc;
  fetch(u).then(r=>r.ok?r.text():'').then(t=>{ if(id===yreq) ylrc=parseLrc(t); }).catch(()=>{}); }
// yoki DJ (v606, Jesuye 22 Nov "the story should sing its own soundtrack"): assets/yoki_dj.js picks from story/yoki_pulse.json
// (the open card + newest seats ranked against the lyrics), skipping the last 40 played; full-catalog shuffle as fallback.
// If the DJ is missing, slow (6 s) or fails, extras.js's own shuffle bag picks instead.
let ytok=0;
const YDJ=()=>window.thrydYokiDJ&&window.thrydYokiDJ.next?window.thrydYokiDJ:null;
const PLAY_KEY='thryd_sound_pos';
function peekPos(){ try{ const p=JSON.parse(sessionStorage.getItem(PLAY_KEY)||'null'); if(p&&p.id&&Date.now()-(+p.at||0)<6*3600*1000) return p; }catch(e){} return null; }
function savePos(){ if(mode!=='yoki'||!want||!ysong||!au) return; try{ sessionStorage.setItem(PLAY_KEY, JSON.stringify({id:ysong.id, t:au.currentTime||0, at:Date.now()})); }catch(e){} }
function setSession(){ try{ const ms=typeof navigator!=='undefined'&&navigator.mediaSession; if(!ms) return;
    if(mode==='off'||!want){ try{ ms.metadata=null; }catch(e){} try{ ms.playbackState='none'; }catch(e){} return; }
    let title='#thryd', artist='';
    if(mode==='yoki'&&ysong){ title=ysong.title||'yoki'; artist=ysong.artist||'africariyoki'; }
    else if(mode==='lofi'){ const st=lofiSt(); title=st.name; artist='lofi'; }
    else if(mode==='brown'){ title='brown noise'; artist='thryd projector'; }
    else if(isClipMode()&&talkCur){ title=talkCur.title||(mode==='rain'?'rain on a roof':'people talking'); artist=talkCur.creator||(talkCur.yt?'YouTube':'Internet Archive'); }
    if(typeof MediaMetadata==='function') ms.metadata=new MediaMetadata({title:title, artist:artist, album:'#thryd projector'});
    const playing=mode==='brown'?!!BN.on: !!(au&&!au.paused);
    try{ ms.playbackState=playing?'playing':'paused'; }catch(e){}
    if(ms.setActionHandler){ ms.setActionHandler('play', ()=>{ wdUserPause=false; if(TYT.on&&TYT.player){ try{ TYT.player.playVideo(); }catch(e){} } if(mode==='brown') brownStart(true); else if(au){ const p=au.play(); if(p&&p.catch)p.catch(()=>{}); } });
      ms.setActionHandler('pause', ()=>{ wdUserPause=true; if(TYT.on&&TYT.player){ try{ TYT.player.pauseVideo(); }catch(e){} } if(mode==='brown') brownStop(); else if(au) try{au.pause();}catch(e){} });
      ms.setActionHandler('nexttrack', ()=>{ nextSound(); });
      ms.setActionHandler('previoustrack', ()=>{ if(au&&mode==='yoki'){ try{au.currentTime=0; const p=au.play(); if(p&&p.catch)p.catch(()=>{}); }catch(e){} } }); }
  }catch(e){} }
function nextSong(){ if(!ylist||!ylist.length) return start(false); const tok=++ytok, dj=YDJ();
  const go=r=>{ if(tok!==ytok||!want||mode!=='yoki') return; const s=r&&ylist.find(x=>x.id===r.id); return playSong(s||pick(), s?r.why:null); };
  if(!dj) return go(null);
  return Promise.race([dj.next(id=>ylist.some(x=>x.id===id)), new Promise(res=>setTimeout(()=>res(null),6000))]).catch(()=>null).then(go); }
function playSong(s, why){ ysong=s; loadLrc(ysong); if(lyr){lyr.textContent=''; lyr.className='off';}
  const a=mkAudio(); a.src=ysong.audio; a.volume=YOKI.vol; setCredit(); setSession();
  const saved=peekPos(), t=(saved&&saved.id===ysong.id)?(+saved.t||0):0;
  const apply=()=>{ if(t>1){ try{ a.currentTime=t; }catch(e){} } };
  if(a.readyState>=1) apply(); else if(a.addEventListener) a.addEventListener('loadedmetadata', apply, {once:true});
  let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{waitTap=false; muted=false; show(); setCredit(); apply(); savePos(); setSession(); const dj=YDJ(); if(why&&dj&&dj.showWhy) dj.showWhy(why);}).catch(e=>played(e,false)); }
if(window.thrydYokiDJ) window.thrydYokiDJ.onShift=()=>{ if(document.hidden) return; if(mode==='yoki'&&want&&!waitTap&&au&&au.currentTime>25) nextSong(); };
function okLicense(lic, text){ const s=String(lic||'')+' '+String(text||'');
  if(/\/nc(?:-|\/|$)|\/nd(?:-|\/|$)|by-nc|by-nd|non-?commercial|no-?deriv/i.test(s)) return false;
  return /cc0|publicdomain\/(?:zero|mark)|public\s*domain|\/licenses\/by(?:-sa)?\/|CC BY(?:-SA)?/i.test(s); }
function talkLic(url, text){ const s=String(url||'')+' '+String(text||''); const sl=s.toLowerCase();
  if(/cc0|publicdomain\/zero/.test(sl)) return 'CC0';
  if(/publicdomain\/mark|public domain mark/.test(sl)) return 'Public Domain Mark';
  const sa=s.match(/licenses\/by-sa\/([\d.]+)/i); if(sa) return 'CC BY-SA '+sa[1];
  const by=s.match(/licenses\/by\/([\d.]+)/i); if(by) return 'CC BY '+by[1];
  if(/by-sa/i.test(s)) return 'CC BY-SA'; if(/creativecommons.org\/licenses\/by/i.test(s)) return 'CC BY';
  return (text||url||'').toString().trim()||'CC'; }
function talkPickMp3(md){ const files=(md&&md.files)||[]; let best=null;
  for(let i=0;i<files.length;i++){ const f=files[i]||{}, name=String(f.name||''), fmt=String(f.format||'').toLowerCase();
    if(!/\.mp3$/i.test(name)&&fmt.indexOf('mp3')<0) continue; if(name.indexOf('__')===0) continue;
    let len=f.length; if(typeof len==='string'&&len.indexOf(':')>=0){ const p=len.split(':').map(Number); len=p.reduce((a,b)=>a*60+b,0); } else len=parseFloat(len);
    const size=+f.size||0, rec={name,len:isFinite(len)?len:0,size};
    if(!best||rec.len>best.len||(rec.len===best.len&&rec.size>best.size)) best=rec; }
  return best; }
function loadTalk(m=mode){ const key=m==='rain'?'rain':'talking', cfg=clipCfg(key);
  if(talkLists[key]&&talkLists[key].length) return Promise.resolve(talkLists[key]);
  return fetch(cfg.listUrl,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no list'))).then(d=>{
    const list=(d&&Array.isArray(d.clips))?d.clips:(Array.isArray(d)?d:[]);
    const ok=list.filter(x=>x&&x.url&&x.id); if(!ok.length) throw new Error('empty'); talkLists[key]=ok; return ok; }); }
function talkSearchFallback(m=mode){ const key=m==='rain'?'rain':'talking', cfg=clipCfg(key);
  return fetch(cfg.search,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no search'))).then(d=>{
  const docs=(((d||{}).response)||{}).docs||[];
  const ids=[]; for(let i=0;i<docs.length;i++){ const x=docs[i]||{}, id=x.identifier||x.id; if(id&&okLicense(x.licenseurl||'', x.title||'')) ids.push(id); }
  const take=ids.slice(0,12);
  return Promise.all(take.map(id=>fetch('https://archive.org/metadata/'+encodeURIComponent(id),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(md=>{
    if(!md) return null; const meta=md.metadata||{};
    if(!okLicense(meta.licenseurl||meta.license||'', meta.license||'')) return null;
    const mp3=talkPickMp3(md); if(!mp3||!mp3.name) return null;
    const cr=meta.creator; return {id:meta.identifier||id, title:meta.title||id, place:meta.coverage||'',
      creator:Array.isArray(cr)?cr.join(', '):(cr||''), license:talkLic(meta.licenseurl||'', meta.license||''),
      url:'https://archive.org/download/'+id+'/'+encodeURIComponent(mp3.name).replace(/%2F/g,'/'),
      length:+mp3.len||0, details:'https://archive.org/details/'+id};
  }).catch(()=>null))).then(rows=>{ const ok=rows.filter(Boolean); if(!ok.length) throw new Error('no fallback');
    const cur=talkLists[key]||[]; const have=new Set(cur.map(x=>x.id)); const extra=ok.filter(x=>!have.has(x.id));
    talkLists[key]=cur.concat(extra); return talkLists[key]; }); }); }
function talkOggOk(){ if(_oggOk!=null) return _oggOk; _oggOk=true;
  try{ let probe=null; try{ probe=document.createElement('audio'); }catch(e){}
    if(!(probe&&probe.canPlayType)&&typeof Audio==='function'){ try{ probe=Audio.prototype||null; }catch(e){} }
    if(probe&&typeof probe.canPlayType==='function') _oggOk=!!probe.canPlayType('audio/ogg');
    else if(typeof Audio==='function'){ const a=new Audio(); if(a&&typeof a.canPlayType==='function') _oggOk=!!a.canPlayType('audio/ogg'); }
  }catch(e){}
  return _oggOk; }
function talkIsOgg(u){ return /\.og[ga](?:\?|#|$)/i.test(String(u||'')); }
function talkUsable(c){ const u=c&&c.url; if(!u) return false; if(talkBad.has(u)) return false; if((talkSlow[u]||0)>Date.now()) return false; if(talkIsOgg(u)&&!talkOggOk()) return false; return true; }
function talkPick(){ const key=mode==='rain'?'rain':'talking', cfg=clipCfg(key), list=talkLists[key]||[]; if(!list.length) return null;
  const rec=talkRecents[key]||(talkRecents[key]=[]);
  const usable=()=>{ const recent=rec.slice(-cfg.recentN); const cur=talkCur&&talkCur.id;
    let pool=list.filter(c=>talkUsable(c)&&recent.indexOf(c.id)<0&&c.id!==cur); if(!pool.length) pool=list.filter(c=>talkUsable(c)&&c.id!==cur);
    if(!pool.length) pool=list.filter(talkUsable); return pool; };
  let pool=usable();
  if(!pool.length&&(talkBad.size||Object.keys(talkSlow).length)){ talkBad.clear(); talkSlow={}; pool=usable(); }
  if(!pool.length) return null;
  const i=Math.floor(Math.random()*pool.length); const clip=pool[i];
  rec.push(clip.id); if(rec.length>cfg.recentN) talkRecents[key]=rec.slice(-cfg.recentN);
  return clip; }
function talkOffset(clip, audio){ const len=+(clip&&clip.length)||+(audio&&audio.duration)||0; if(!(len>50)) return 0;
  const max=len-50; return max>0?Math.random()*max:0; }
function talkClearHold(){ if(talkHold){clearTimeout(talkHold); talkHold=0;} }
function talkClearWatch(){ if(talkWatch){clearTimeout(talkWatch); talkWatch=0;} }
function talkArmHold(){ talkClearHold(); const tok=talkTok;
  const ms=(clipCfg().minHold+Math.random()*(clipCfg().maxHold-clipCfg().minHold))*1000*(TYT.on?3:1);
  talkHold=setTimeout(()=>{talkHold=0; if(tok===talkTok&&want&&isClipMode()) talkNext(false);}, ms); }
function talkMarkSlow(clip, a){ const u=(clip&&clip.url)||(a&&a.src)||''; if(u) talkSlow[u]=Date.now()+10*60*1000; talkFails++; talkBurst++; } // slow/hung (not 404): rest the clip for 10 min instead of banning it
function talkMarkBad(clip, a){ const u=(clip&&clip.url)||(a&&a.src)||''; if(u) talkBad.add(u); talkFails++; talkBurst++; }
function talkOnHeard(el){ if(!isClipMode()||!el) return; talkFails=0; talkBurst=0; talkClearWatch(); if(!talkHold) talkArmHold(); }
function talkArmStartWatch(clip, a, tok){ if(TYT.on) return; talkClearWatch(); const el=a||au; const t0=+(el&&el.currentTime)||0;
  talkWatch=setTimeout(()=>{ talkWatch=0; if(tok!==talkTok||!want||!isClipMode()) return;
    const x=el||au; const moved=x&&((x.currentTime||0)>t0+0.05); const live=x&&x.readyState>=2&&!x.paused&&moved;
    if(moved||live){ talkOnHeard(x); return; }
    talkMarkSlow(clip,x); talkNext(true); }, clipCfg().deadMs||9000); }
function talkArmStallWatch(clip, a, tok){ if(TYT.on) return; talkClearWatch(); const el=a||au; const t0=+(el&&el.currentTime)||0;
  talkWatch=setTimeout(()=>{ talkWatch=0; if(tok!==talkTok||!want||!isClipMode()) return;
    const x=el||au; if(x&&((x.currentTime||0)>t0+0.05)){ talkOnHeard(x); return; }
    talkMarkSlow(clip,x); talkNext(true); }, clipCfg().deadMs||9000); }
// v669: the old start watch was only armed AFTER play() resolved, so a clip whose request hung before the first byte (no stalled event) kept play() pending and nothing ever skipped it.
function talkArmPlayWatch(clip, a, tok){ talkClearWatch(); talkWatch=setTimeout(()=>{ talkWatch=0; if(tok!==talkTok||!want||!isClipMode()) return;
    if(a&&a._wdPlaying) return; talkMarkSlow(clip,a); talkNext(true); }, (clipCfg().deadMs||9000)+1000); }
function wdTrackEl(a){ if(!a||a._wdTrack||!a.addEventListener) return a; a._wdTrack=true;
  a.addEventListener('loadstart',()=>{ a._wdPlaying=false; }); a.addEventListener('emptied',()=>{ a._wdPlaying=false; });
  a.addEventListener('playing',()=>{ a._wdPlaying=true; }); return a; }
function talkStopExtra(){ talkClearHold(); talkClearWatch(); if(talkPrev&&talkPrev!==au){ try{talkPrev.pause(); if(talkPrev.removeAttribute) talkPrev.removeAttribute('src');}catch(e){} talkPrev=null; } }
// v669: fades run on a timer, not requestAnimationFrame. lowheat.js pauses rAF completely while the tab is hidden, so a hidden projector tab
// never finished the fade-in (volume stuck at 0, "playing" but silent) and never swapped the crossfaded element.
function talkFade(incoming, to, secs, done){ const from=au; const t0=Date.now(); talkFadeAt=t0;
  const startIn=+(incoming.volume||0), startOut=from?+(from.volume||0):0; let id=0, fin=false;
  const step=()=>{ const k=Math.min(1, (Date.now()-t0)/(secs*1000||1));
    try{ incoming.volume=startIn+(to-startIn)*k; if(from&&from!==incoming) from.volume=startOut*(1-k); }catch(e){}
    if(k<1||fin) return; fin=true; if(id){ clearInterval(id); id=0; } if(done) done(); };
  step(); if(fin) return; id=(window.LH?LH.keep:setInterval)(step,100); }
function talkBindDead(a, clip){ if(!a||!a.addEventListener||a._talkDead) return a; a._talkDead=true;
  a.addEventListener('stalled',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('waiting',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('abort',()=>{ if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('error',()=>{ if(isClipMode()&&want&&!waitTap){ talkMarkBad(clip||talkCur,a); talkNext(true);} });
  a.addEventListener('timeupdate',()=>{ if(isClipMode()) talkOnHeard(a); });
  a.addEventListener('playing',()=>{ if(isClipMode()){ talkFails=0; talkBurst=0; } });
  return a; }
function talkWire(a){ if(!a||a._talkWired) return a; a._talkWired=true; a.id='lofi';
  if(a.addEventListener){
    a.addEventListener('playing',()=>{tries=0; talkFails=0; talkBurst=0; if(want){muted=false; show(); setCredit();}});
    a.addEventListener('ended',()=>{ if(!want||waitTap) return; if(TYT.on&&a===au&&isClipMode()) return ytShadowNext(); if(isClipMode()) talkNext(false); });
    a.addEventListener('error',()=>{ if(!want||waitTap) return; if(TYT.on&&a===au&&isClipMode()){ talkMarkBad(TYT.shadow,a); return ytShadowNext(); } if(isClipMode()){ talkMarkBad(talkCur,a); talkNext(true);} });
    a.addEventListener('playing',()=>{ setSession(); });
    a.addEventListener('pause',()=>{ setSession(); });
  }
  talkBindDead(a, talkCur);
  if(document.body&&document.body.appendChild&&!a.parentNode) document.body.appendChild(a); return a; }
function talkHandleErr(e, hard){ if(e&&e.name==='NotAllowedError') return played(e,true);
  return talkNext(true); }
function talkAfterBurst(then){ talkBurst=0; talkBad.clear(); talkSlow={}; // v669: after a failed burst rest 6 s, forget the bans and keep trying (never give up)
  return new Promise(res=>setTimeout(res, clipCfg().burstPause||800)).then(()=>{
    if(!want||!isClipMode()) return;
    return talkSearchFallback().catch(()=>null).then(()=>then&&then());
  }); }
function talkPlay(fromTap){ const tok=++talkTok; const go=()=>{ const clip=talkPick();
    if(!clip) return talkSearchFallback().then(()=>want&&isClipMode()?talkPlay(fromTap):null).catch(()=>retry());
    if(talkBurst>=(clipCfg().burst||12)) return talkAfterBurst(()=>talkPlay(fromTap));
    talkCur=clip; const a=mkAudio(); a.loop=false; wdTrackEl(a); a._wdPlaying=false; a.src=clip.url;
    const vol=(typeof requestAnimationFrame==='function')?0:bedVol(); a.volume=vol;
    const apply=()=>{ const t=talkOffset(clip,a); if(t>0){ try{a.currentTime=t;}catch(e){} } };
    if(a.readyState>=1) apply(); else if(a.addEventListener) a.addEventListener('loadedmetadata', apply, {once:true});
    talkArmPlayWatch(clip,a,tok);
    let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
    return Promise.resolve(p).then(()=>{ if(tok!==talkTok||!want||!isClipMode()) return; waitTap=false; muted=false; show(); setCredit(); setSession();
      talkArmStartWatch(clip,a,tok);
      if(typeof requestAnimationFrame==='function') talkFade(a, bedVol(), clipCfg().fade); }).catch(e=>{
      if(e&&e.name==='NotAllowedError') return played(e,fromTap);
      talkMarkBad(clip,a); return talkNext(true); }); };
  return go(); }
function talkNext(hard, noYt){ if(!want||!isClipMode()) return; const tok=++talkTok; talkClearWatch();
  if(talkBurst>=(clipCfg().burst||12)) return talkAfterBurst(()=>{ if(tok===talkTok||true) return talkNext(hard); });
  if(!noYt&&ytWant(hard)) return ytStart(tok, hard); // v671: visible tab only; falls back to direct audio on any failure
  if(TYT.on||TYT.pending){ if(TYT.on&&au){ try{ au.volume=0; }catch(e){} } ytStop(); } // leaving YouTube: the shadow is unmuted at 0 and faded out by the crossfade below
  const clip=talkPick();
  if(!clip){ return talkSearchFallback().then(()=>{ if(want&&isClipMode()) return talkNext(hard); }).catch(()=>retry()); } // v669: was `hard?retry():null`, so a non-hard skip with a failed fallback search went silent for good
  talkClearHold();
  const applyOff=el=>{ const t=talkOffset(clip,el); if(t>0){ try{el.currentTime=t;}catch(e){} } };
  let incoming=null;
  const adoptSame=()=>{ if(tok!==talkTok||!want||!isClipMode()) return;
    talkCur=clip; const a=au||mkAudio(); a.loop=false; a.src=clip.url; a.volume=bedVol();
    if(a.readyState>=1) applyOff(a); else if(a.addEventListener) a.addEventListener('loadedmetadata',()=>applyOff(a),{once:true});
    wdTrackEl(a); a._wdPlaying=false; talkArmPlayWatch(clip,a,tok);
    let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
    return Promise.resolve(p).then(()=>{ if(tok!==talkTok) return; waitTap=false; muted=false; show(); setCredit(); setSession(); talkArmStartWatch(clip,a,tok); })
      .catch(e=>{ if(e&&e.name==='NotAllowedError') return played(e,true); talkMarkBad(clip,a); return talkHandleErr(e,hard); }); };
  // v670: nothing to crossfade out of (hidden tab: timers are throttled and a second element may be refused; or the old clip already ended) -> reuse the user-unlocked `au` directly
  if(typeof requestAnimationFrame!=='function'||document.hidden||(au&&au.ended)) return adoptSame();
  incoming=new Audio(); incoming.preload='auto'; wdTrackEl(incoming); incoming.src=clip.url; incoming.volume=0;
  if(incoming.addEventListener) incoming.addEventListener('loadedmetadata',()=>applyOff(incoming),{once:true});
  talkBindDead(incoming, clip); talkArmPlayWatch(clip,incoming,tok);
  let p; try{p=incoming.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{ if(tok!==talkTok||!want||!isClipMode()){ try{incoming.pause();}catch(e){} return; }
    talkCur=clip; talkPrev=au; talkFade(incoming, bedVol(), clipCfg().fade, ()=>{
      if(tok!==talkTok) return; if(talkPrev&&talkPrev!==incoming){ try{talkPrev.pause(); if(talkPrev.removeAttribute) talkPrev.removeAttribute('src');}catch(e){} }
      au=talkWire(incoming); talkPrev=null; show(); setCredit(); setSession(); talkArmStartWatch(clip,incoming,tok); });
  }).catch(e=>{ if(e&&e.name==='NotAllowedError'){ try{incoming.pause();}catch(x){} if(au&&tok===talkTok) return adoptSame(); return played(e,true); } // v670: a fresh element was refused: the unlocked one is tried before any tap-to-resume gate
    talkMarkBad(clip,incoming); return talkHandleErr(e,hard); }); }

// ---------- v671 YouTube people talking (IFrame Player API). Only while the tab is visible; never on the first start (that one is direct
// audio, so a user-unlocked <audio> is always playing underneath). While a YouTube stream is audible the direct clip keeps playing muted
// (the "shadow"); a hidden tab unmutes it and pauses YouTube, so background audio never depends on the iframe.
function ytAllowed(){ let proto=''; try{ proto=String((location&&location.protocol)||''); }catch(e){}
  return /^https?:$/.test(proto)&&!document.hidden&&Q.get('talkyt')!=='0'&&TYT.pref!=='audio'&&mode==='talking'&&TYT.fails<5; }
function ytWant(hard){ if(!ytAllowed()) return false; if(!au||!(au.src||(au.getAttribute&&au.getAttribute('src')))) return false;
  if(TYT.pref==='yt'||Q.get('talkyt')==='1') return true; return Math.random()<(hard?TYT.skipChance:TYT.chance); }
function ytLoadList(){ if(TYT.list&&TYT.list.length) return Promise.resolve(TYT.list); if(TYT.listP) return TYT.listP;
  TYT.listP=fetch(TYT.listUrl,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no yt list'))).then(d=>{
    const l=((d&&d.streams)||[]).filter(x=>x&&/^[\w-]{11}$/.test(String(x.yt||''))); if(!l.length) throw new Error('empty yt list'); TYT.list=l; TYT.listP=null; return l; })
    .catch(e=>{ TYT.listP=null; throw e; }); return TYT.listP; }
function ytApi(){ if(window.YT&&window.YT.Player) return Promise.resolve(window.YT); if(TYT.apiP) return TYT.apiP;
  TYT.apiP=new Promise((res,rej)=>{ const prev=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{ try{ if(typeof prev==='function') prev(); }catch(e){} res(window.YT); };
    const sc=document.createElement('script'); sc.src='https://www.youtube.com/iframe_api'; sc.async=true;
    sc.onerror=()=>{ TYT.apiP=null; rej(new Error('yt api failed')); };
    (document.head||document.body).appendChild(sc);
    setTimeout(()=>{ if(!(window.YT&&window.YT.Player)){ TYT.apiP=null; rej(new Error('yt api timeout')); } },10000); });
  return TYT.apiP; }
function ytBox(){ if(TYT.box) return TYT.box; const b=document.createElement('div'); b.id='talk_yt'; try{ b.setAttribute('aria-hidden','true'); }catch(e){}
  b.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;z-index:-1';
  const inner=document.createElement('div'); inner.id='talk_yt_player'; b.appendChild(inner); document.body.appendChild(b); TYT.box=b; return b; }
function ytPick(list){ const pool0=list.filter(x=>!TYT.bad.has(x.yt)); const pool1=pool0.filter(x=>TYT.recent.indexOf(x.yt)<0&&!(TYT.cur&&TYT.cur.yt===x.yt));
  const pool=pool1.length?pool1:pool0; if(!pool.length) return null; const s=pool[Math.floor(Math.random()*pool.length)];
  TYT.recent.push(s.yt); if(TYT.recent.length>8) TYT.recent=TYT.recent.slice(-8); return s; }
function ytFade(to, secs, done){ if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } const p=TYT.player; if(!p) return done&&done();
  let from=0; try{ from=+p.getVolume()||0; }catch(e){} const t0=Date.now(), target=Math.round(to*100);
  const step=()=>{ const k=Math.min(1,(Date.now()-t0)/((secs||1)*1000)); try{ p.setVolume(Math.round(from+(target-from)*k)); }catch(e){}
    if(k>=1){ if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } if(done) done(); } };
  TYT.fadeId=(window.LH?LH.keep:setInterval)(step,100); step(); }
function ytStart(tok, hard){
  if(TYT.on){ const sh=TYT.shadow; TYT.on=false; if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } // YouTube -> YouTube: the shadow carries the sound while the next stream loads
    try{ au.muted=false; au.volume=bedVol(); }catch(e){} if(sh) talkCur=sh; show(); setCredit(); }
  return Promise.all([ytLoadList(), ytApi()]).then(r=>{
    if(tok!==talkTok||!want||mode!=='talking'||document.hidden) throw new Error('stale');
    const s=ytPick(r[0]); if(!s) throw new Error('no yt stream'); return ytPlayStream(s, tok);
  }).catch(e=>{ if(tok!==talkTok||!want||mode!=='talking') return; TYT.fails++; TYT.pending=null; try{ console.info('people talking: youtube skipped ('+((e&&e.message)||e)+'), direct audio'); }catch(x){}
    if(e&&e.message==='hidden'&&au&&!au.paused&&!au.muted){ talkClearHold(); talkArmHold(); return; } // tab hidden while YouTube loaded: the direct clip already playing just keeps going
    return talkNext(hard, true); }); }
function ytPlayStream(s, tok){ return new Promise((res,rej)=>{ let done=false;
  const to=setTimeout(()=>fin(false,new Error('yt start timeout')),12000);
  function fin(ok,err){ if(done) return; done=true; clearTimeout(to); if(TYT.pending&&TYT.pending.tok===tok) TYT.pending=null; if(ok) res(); else { if(err&&err.message!=='hidden') TYT.bad.add(s.yt); try{ if(TYT.player&&!TYT.on) TYT.player.stopVideo(); }catch(e){} rej(err); } }
  TYT.pending={tok:tok, s:s, fin:fin, seeked:false};
  try{
    if(!TYT.player){ ytBox(); const pv={autoplay:1,controls:0,disablekb:1,fs:0,playsinline:1,rel:0,iv_load_policy:3,modestbranding:1};
      try{ if(location.origin) pv.origin=location.origin; }catch(e){}
      TYT.player=new window.YT.Player('talk_yt_player',{width:200,height:200,videoId:s.yt,playerVars:pv,
        events:{onReady:e=>{ try{ e.target.setVolume(0); e.target.playVideo(); }catch(x){} }, onStateChange:ytState, onError:ytErr}}); }
    else { TYT.player.setVolume(0); TYT.player.loadVideoById({videoId:s.yt, startSeconds:0}); }
  }catch(e){ fin(false,e); } }); }
function ytState(e){ const YS=(window.YT&&window.YT.PlayerState)||{ENDED:0,PLAYING:1,PAUSED:2}; const st=e&&e.data, p=TYT.player, pend=TYT.pending;
  if(st===YS.PLAYING&&pend){
    if(pend.tok!==talkTok||!want||mode!=='talking'){ try{ p.stopVideo(); }catch(x){} return pend.fin(false,new Error('stale')); }
    if(!pend.seeked){ pend.seeked=true; let d=0; try{ d=+p.getDuration()||0; }catch(x){} // random in-point, like the direct clips
      if(d>300){ try{ p.seekTo(60+Math.random()*(d-300), true); }catch(x){} } }
    if(document.hidden) return pend.fin(false,new Error('hidden'));
    TYT.shadow=talkCur; TYT.cur=pend.s; TYT.on=true; TYT.fails=0; TYT.plays++; TYT.lastT=0; TYT.lastAdvAt=Date.now();
    talkCur={id:pend.s.id, title:pend.s.title, creator:pend.s.creator, license:pend.s.license||'YouTube', details:pend.s.details, yt:pend.s.yt};
    const a=au; ytFade(bedVol(), clipCfg().fade);
    if(a){ if(a.paused||!(a.src||(a.getAttribute&&a.getAttribute('src')))) ytShadowNext(); else { const v0=+a.volume||0, t0=Date.now();
      const id=(window.LH?LH.keep:setInterval)(()=>{ const k=Math.min(1,(Date.now()-t0)/(clipCfg().fade*1000||1)); if(!TYT.on){ clearInterval(id); return; }
        try{ a.volume=v0*(1-k); }catch(x){} if(k>=1){ clearInterval(id); try{ a.muted=true; a.volume=bedVol(); }catch(x){} } },100); } }
    waitTap=false; muted=false; show(); setCredit(); setSession(); talkClearHold(); talkArmHold(); return pend.fin(true); }
  if(st===YS.ENDED&&TYT.on){ return talkNext(false); }
  if(st===YS.PAUSED&&TYT.on&&!document.hidden&&!wdUserPause){ try{ p.playVideo(); }catch(x){} } }
function ytErr(e){ const code=e&&e.data; const pend=TYT.pending; if(pend) return pend.fin(false,new Error('yt error '+code));
  if(TYT.on){ if(TYT.cur) TYT.bad.add(TYT.cur.yt); ytStop(); return talkNext(true,true); } }
// the muted direct clip under a YouTube stream; it is what a hidden tab falls back to
function ytShadowNext(){ if(!want||!isClipMode()) return; const clip=talkPick(); const a=au||mkAudio(); if(!clip) return;
  TYT.shadow=clip; try{ a.muted=TYT.on; a.loop=false; a.src=clip.url; a.volume=bedVol(); }catch(e){}
  const off=()=>{ const t=talkOffset(clip,a); if(t>0){ try{ a.currentTime=t; }catch(e){} } };
  if(a.readyState>=1) off(); else if(a.addEventListener) a.addEventListener('loadedmetadata',off,{once:true});
  try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
function ytStop(){ const was=TYT.on; TYT.on=false; if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; }
  if(TYT.pending){ const f=TYT.pending.fin; TYT.pending=null; try{ f(false,new Error('hidden')); }catch(e){} }
  try{ if(TYT.player) TYT.player.stopVideo(); }catch(e){} if(au){ try{ au.muted=false; }catch(e){} } return was; }
// hidden tab: YouTube iframes get paused, so hand the sound to the muted direct clip at once (no new element, no timer gap)
function ytHandoff(why){ if(!TYT.on&&!TYT.pending) return; const wasOn=TYT.on; const shadow=TYT.shadow; ytStop();
  if(!wasOn||!want||!isClipMode()) return; const a=au;
  if(a&&(a.src||(a.getAttribute&&a.getAttribute('src')))){ try{ a.muted=false; a.volume=bedVol(); }catch(e){}
    if(shadow) talkCur=shadow; if(a.paused){ try{ const p=a.play(); if(p&&p.catch) p.catch(()=>talkNext(true,true)); }catch(e){ talkNext(true,true); } }
    talkTok++; talkClearHold(); talkArmHold(); show(); setCredit(); setSession(); try{ console.info('people talking: '+why+' -> direct audio'); }catch(e){} return; }
  talkNext(true,true); }
try{ addEventListener('visibilitychange',()=>{ if(document.hidden&&(TYT.on||TYT.pending)) ytHandoff('tab hidden'); },{passive:true}); }catch(e){}
function ytPrefSet(p){ TYT.pref=(p==='yt'||p==='audio')?p:null; try{ if(TYT.pref) localStorage.setItem('thryd_talk_yt',TYT.pref); else localStorage.removeItem('thryd_talk_yt'); }catch(e){}
  if(TYT.pref==='audio'&&TYT.on&&mode==='talking'&&want) talkNext(true,true); return TYT.pref; }
window.__thrydTalkYt={prefer:p=>ytPrefSet(p), // 'yt' = always YouTube while visible, 'audio' = never, null = mix (~28%, ~40% on ⏭)
  next:()=>{ if(mode!=='talking'||!want) return false; const keep=TYT.pref; TYT.pref='yt'; TYT.fails=0; try{ talkNext(true); } finally { TYT.pref=keep; } return true; },
  audio:()=>{ if(mode==='talking'&&want) talkNext(true,true); },
  state:()=>({on:TYT.on, pending:!!TYT.pending, stream:TYT.cur&&{id:TYT.cur.yt,title:TYT.cur.title}, shadow:TYT.shadow&&TYT.shadow.id, pref:TYT.pref, chance:TYT.chance, streams:TYT.list?TYT.list.length:null, bad:TYT.bad.size, fails:TYT.fails, plays:TYT.plays,
    t:(()=>{ try{ return TYT.player?+TYT.player.getCurrentTime():0; }catch(e){ return 0; } })(), state:(()=>{ try{ return TYT.player?TYT.player.getPlayerState():null; }catch(e){ return null; } })()}),
  setChance:c=>{ c=+c; if(c>=0&&c<=1) TYT.chance=c; return TYT.chance; }};

function played(e,fromTap){ if(e&&e.name==='NotAllowedError'){ waitTap=true; muted=true; show(); setCredit();
    gate.textContent=fromTap?'🔊 Tap again to start the music':'🔊 Tap anywhere to resume the music'; gate.classList.remove('off'); return; }
  if(mode==='yoki'&&ylist){ yfail++; if(yfail<4){ setTimeout(()=>{ if(want&&mode==='yoki') nextSong(); },800); return; } }
  retry(); }
// ---------- brown: generated noise (Web Audio). One context, reused; the graph is
//   source (worklet or script processor) -> low-pass -> swell gain (base + slow LFO) -> master gain (fades, ducking) -> speakers
const BN={ctx:null, src:null, lp:null, sw:null, lfo:null, master:null, worklet:false, on:false, offT:0};
const BROWN_WORKLET='class B extends AudioWorkletProcessor{constructor(){super();this.l=[0,0];}process(i,o){const out=o[0];'+
  'for(let c=0;c<out.length;c++){const ch=out[c];let l=this.l[c]||0;for(let n=0;n<ch.length;n++){l=(l+0.02*(Math.random()*2-1))/1.02;ch[n]=l*3.5;}this.l[c]=l;}return true;}}'+
  'registerProcessor("thryd-brown",B);';
function brownScript(ctx){ const sp=ctx.createScriptProcessor(4096,0,2), last=[0,0];
  sp.onaudioprocess=e=>{ for(let c=0;c<e.outputBuffer.numberOfChannels;c++){ const ch=e.outputBuffer.getChannelData(c); let l=last[c]||0;
    for(let n=0;n<ch.length;n++){ l=(l+0.02*(Math.random()*2-1))/1.02; ch[n]=l*3.5; } last[c]=l; } }; return sp; }
function brownGraph(){ if(BN.ctx) return Promise.resolve(BN.ctx);
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return Promise.reject(new Error('no Web Audio'));
  const ctx=BN.ctx=new AC();
  BN.lp=ctx.createBiquadFilter(); BN.lp.type='lowpass'; BN.lp.frequency.value=BROWN.lp; BN.lp.Q.value=.4;
  BN.sw=ctx.createGain(); BN.sw.gain.value=1-BROWN.swellDepth;
  BN.lfo=ctx.createOscillator(); BN.lfo.frequency.value=BROWN.swellHz; const depth=ctx.createGain(); depth.gain.value=BROWN.swellDepth;
  BN.lfo.connect(depth); depth.connect(BN.sw.gain); BN.lfo.start();
  BN.master=ctx.createGain(); BN.master.gain.value=0;
  BN.lp.connect(BN.sw); BN.sw.connect(BN.master); BN.master.connect(ctx.destination);
  const fallback=()=>{ BN.worklet=false; BN.src=brownScript(ctx); BN.src.connect(BN.lp); return ctx; };
  if(ctx.audioWorklet&&window.Blob&&window.URL&&URL.createObjectURL){
    const u=URL.createObjectURL(new Blob([BROWN_WORKLET],{type:'application/javascript'}));
    return ctx.audioWorklet.addModule(u).then(()=>{ BN.src=new AudioWorkletNode(ctx,'thryd-brown',{numberOfInputs:0,outputChannelCount:[2]}); BN.worklet=true; BN.src.connect(BN.lp); return ctx; })
      .catch(fallback).finally(()=>{ try{URL.revokeObjectURL(u);}catch(e){} }); }
  return Promise.resolve(fallback()); }
function brownTo(v, secs){ const g=BN.master&&BN.master.gain, t=BN.ctx&&BN.ctx.currentTime; if(!g) return;
  try{ g.cancelScheduledValues(t); g.setValueAtTime(g.value,t); g.linearRampToValueAtTime(v,t+secs); }catch(e){ g.value=v; } }
const brownVol=()=>(window.speechSynthesis&&speechSynthesis.speaking&&SPEECH)?BROWN.duck:BROWN.vol;
function brownStart(fromTap){ if(BN.offT){clearTimeout(BN.offT); BN.offT=0;}
  return brownGraph().then(ctx=>{ if(!want||mode!=='brown') return;
    const r=ctx.state==='running'?Promise.resolve():ctx.resume();
    // a resume() the browser holds back (no gesture yet) stays pending or leaves the context suspended
    return Promise.race([Promise.resolve(r), new Promise(res=>setTimeout(res,600))]).then(()=>{
      if(!want||mode!=='brown') return;
      if(ctx.state!=='running'){ const e=new Error('suspended'); e.name='NotAllowedError'; throw e; }
      BN.on=true; brownTo(brownVol(), BROWN.fade); waitTap=false; muted=false; show(); setCredit(); }); })
  .catch(e=>{ if(e&&e.name==='NotAllowedError') return played(e,fromTap); if(e&&e.message==='no Web Audio') return; retry(); }); }
function brownStop(){ if(!BN.ctx||!BN.on&&!BN.offT) return; BN.on=false; brownTo(0, BROWN.fade); if(BN.offT) clearTimeout(BN.offT);
  BN.offT=setTimeout(()=>{ BN.offT=0; if(!BN.on&&BN.ctx&&BN.ctx.state==='running') BN.ctx.suspend().catch(()=>{}); }, BROWN.fade*1000+300); }
function start(fromTap){ want=true; wdUserPause=false; if(mode==='brown'){ if(retryT){clearTimeout(retryT);retryT=0;} return brownStart(fromTap); }
  if(isClipMode()){ if(retryT){clearTimeout(retryT);retryT=0;}
    if(waitTap&&au&&((au.getAttribute&&au.getAttribute('src'))||au.src)){ const a=au; let p; try{p=a.play();}catch(e){p=Promise.reject(e);} return Promise.resolve(p).then(()=>{waitTap=false; muted=false; show(); setCredit(); setSession();}).catch(e=>played(e,fromTap)); }
    const go=()=>{ if(want&&isClipMode()) return talkPlay(fromTap); };
    const curList=talkLists[mode==='rain'?'rain':'talking']; if(curList&&curList.length) return go();
    return loadTalk().then(go).catch(()=>talkSearchFallback().then(go).catch(()=>retry())); }
  const a=mkAudio(); if(retryT){clearTimeout(retryT);retryT=0;}
  if(mode==='yoki'){
    if(!ylist){ return loadSongs().then(()=>{ if(want&&mode==='yoki') return start(fromTap); }).catch(()=>retry()); }
    if(waitTap&&ysong&&a.getAttribute&&a.getAttribute('src')){ let p; try{p=a.play();}catch(e){p=Promise.reject(e);} return Promise.resolve(p).then(()=>{waitTap=false; muted=false; show(); setCredit(); setSession();}).catch(e=>played(e,fromTap)); }
    const saved=peekPos(), hit=saved&&ylist.find(x=>x.id===saved.id);
    if(hit) return playSong(hit, 'resumed');
    return nextSong();
  }
  const st=lofiSt(); a.src=st.urls[tries%st.urls.length]+(tries?('?r='+Date.now()):''); a.volume=(window.speechSynthesis&&speechSynthesis.speaking)?LOFI.duck:LOFI.vol;
  let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{waitTap=false; muted=false; show(); setCredit();}).catch(e=>played(e,fromTap)); }
function stop(){ want=false; waitTap=false; tries=0; yfail=0; talkTok++; talkCur=null; if(TYT.on||TYT.pending||TYT.player) ytStop(); TYT.shadow=null; talkClearHold(); talkClearWatch(); talkStopExtra(); if(retryT){clearTimeout(retryT);retryT=0;} brownStop(); if(au){ try{au.pause(); au.removeAttribute('src'); au.load();}catch(e){} }
  muted=true; ylrc=[]; yreq++; ytok++; try{ if(window.thrydYokiDJ&&window.thrydYokiDJ.setActive) window.thrydYokiDJ.setActive(false); }catch(e){} if(credit) credit.className='off'; if(lyr){lyr.className='off'; lyr.textContent='';} setSession(); }
function setMode(m, fromTap){ if(m==='market') m='talking'; if(MODES.indexOf(m)<0) m='off'; stop(); mode=m; save(m); show();
  if(m==='off'){ if(window.speechSynthesis) speechSynthesis.cancel(); gate.classList.add('off'); return Promise.resolve(); }
  unlocked=true; gate.classList.add('off'); si=0; return Promise.resolve(start(!!fromTap)).then(r=>{ setSession(); return r; }); }
sel.onchange=e=>{ e&&e.stopPropagation&&e.stopPropagation(); setMode(sel.value, true); };
if(btn) btn.onclick=e=>{ e&&e.stopPropagation&&e.stopPropagation(); setMode(mode==='off'?'lofi':'off', true); }; // old button, kept working

const loadClips=()=>fetch('data/audio.json?_='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(m=>{
  let a=Array.isArray(m)?m:m&&(m.clips||m.items||m.audio||m.files||m.lines); if(!Array.isArray(a)||!a.length)return;
  clips=a.map(c=>typeof c==='string'?{file:c}:c).map(c=>{let f=c.file||c.src||c.path||c.url||c.audio||'';
    if(f&&!/^(https?:|\/|assets\/|data\/)/.test(f))f='assets/audio/'+f; return {file:f,line:c.line||c.text||c.tweet||'',run:c.run||c.run_id||null};}).filter(c=>c.file);
}).catch(()=>{});
if(Q.get('audio')==='clips'){loadClips(); setInterval(()=>{if(!clips)loadClips();},300000);}
let unlocked=false, VOICE=null;
const pickVoice=()=>{const vs=speechSynthesis.getVoices()||[];VOICE=vs.find(v=>/^en(-|_)?(US|GB|NG)?/i.test(v.lang)&&v.localService)||vs.find(v=>/^en/i.test(v.lang))||vs[0]||null;};
if('speechSynthesis' in window){pickVoice();speechSynthesis.addEventListener?.('voiceschanged',pickVoice);(window.LH?LH.keep:setInterval)(()=>{if(speechSynthesis.speaking)speechSynthesis.resume();},5000);}
const gate=document.createElement('div');gate.id='sndgate';gate.textContent='🔊 Tap anywhere to turn on sound';document.body.appendChild(gate);
gate.classList.add('off');
function speakText(t){if(!SPEECH||muted||!unlocked||!('speechSynthesis' in window))return;
  const parts=(t.replace(/\[\[|\]\]/g,'').match(/[^.!?;,]{1,140}[.!?;,]?/g)||[t]).map(x=>x.trim()).filter(Boolean).slice(0,4);
  speechSynthesis.cancel();speechSynthesis.resume();
  parts.forEach(x=>{const u=new SpeechSynthesisUtterance(x);if(VOICE){u.voice=VOICE;u.lang=VOICE.lang;}else u.lang='en-US';u.rate=.95;u.pitch=.9;speechSynthesis.speak(u);});}
const unlock=e=>{ if(waitTap&&want&&e&&e.target!==btn&&e.target!==sel&&e.target!==nxt){ gate.classList.add('off'); start(true); } // a saved "on" the browser held back
  if(muted||unlocked)return;unlocked=true;gate.classList.add('off');
  try{pickVoice();speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}catch(e){}
  if(SPEECH)setTimeout(()=>{try{speakOnce();}catch(e){}},2500);};
addEventListener('pointerdown',unlock,{capture:true});addEventListener('touchend',unlock,{capture:true});addEventListener('keydown',unlock,{capture:true});
window.thrydSpeak=speakText;
function speakOnce(){
  const C=window.CUR||{lines:[],speakers:[]}; const run=($('run')||{}).textContent;
  if(clips&&clips.length){const pool=clips.filter(c=>!c.run||c.run===run||('run-'+c.run)===run); const c=pool[Math.floor(Math.random()*pool.length)];
    if(c){ if(c.line&&C.speakers.length&&window.thrydSay)window.thrydSay({line:c.line,src:'audio'},C.speakers[Math.floor(Math.random()*C.speakers.length)]);
      if(!muted){const a=new Audio(c.file||c.src);if(au)au.volume=bedDuck();if(BN.on)brownTo(BROWN.duck,.4);a.onended=()=>{if(au)au.volume=bedVol();if(BN.on)brownTo(BROWN.vol,1);};a.play().catch(()=>{});} return;}}
  const L=window.thrydChoose&&window.thrydChoose(C.lines); if(!L)return;
  const who=C.speakers[Math.floor(Math.random()*C.speakers.length)]; if(who&&window.thrydSay)window.thrydSay(L,who);
  speakText(L.line);
}
const lo=+(Q.get('audiomin')||15), hi=+(Q.get('audiomax')||30);
if(SPEECH)(function loop(){setTimeout(()=>{try{speakOnce();}catch(e){} loop();},(lo+Math.random()*(hi-lo))*1000);})();
// duck the music while a line is spoken (only with ?audio=speech)
if(SPEECH&&'speechSynthesis' in window)(window.LH?LH.keep:setInterval)(()=>{if(au&&want&&!au.paused&&!au.muted)au.volume=speechSynthesis.speaking?bedDuck():bedVol();
  if(TYT.on&&TYT.player&&!TYT.fadeId){ try{ TYT.player.setVolume(Math.round((speechSynthesis.speaking?bedDuck():bedVol())*100)); }catch(e){} }
  if(BN.on&&BN.master){ const v=brownVol(); if(BN.duckV!==v){ BN.duckV=v; brownTo(v,.5); } }},500);
// a reload with a saved mode: try to resume the same song and spot; if the browser says no, wait for the next tap
{ const m0=savedMode(); if(m0!=='off'){ mode=m0; show(); want=true; waitTap=true; start(false); } }
['pagehide','visibilitychange','beforeunload'].forEach(ev=>addEventListener(ev,()=>{ if(ev!=='visibilitychange'||document.hidden) savePos(); },{passive:true}));
// watchdog: playback that stops advancing for 20 s while it should play reconnects (lofi) or moves on (yoki), with the same backoff
// ---------- v669 audio-output watchdog (Jesuye 3 Dec 2026: "people talking isn't playing ... the watch dog should be listening to make sure audio is coming out")
// Every 3 s while a mode is wanted (even before the first sound, because `muted` stays true until audio really plays): is the element
// playing (!paused, readyState>=2, currentTime advancing, volume>0 after the fade) and, for brown noise, is the AudioContext running?
// No crossOrigin / MediaElementSource is added to the <audio> (that would break non-CORS hosts); only element state is read.
// Not advancing for 9 s (15 s for lofi/yoki streams), an error, or NETWORK_NO_SOURCE -> note + skip to a fresh clip/song/station. Never gives up:
// each recovery restarts the window, so a dead run keeps being retried every few seconds. Status: window.__thrydAudioWatchdog.
const WD={tickMs:3000, clipMs:9000, otherMs:15000, brownMs:8000};
const wd=window.__thrydAudioWatchdog={mode:'off', playing:false, currentTime:0, lastAdvanceAt:0, recoveries:0, lastReason:'', lastRecoverAt:0, ticks:0, readyState:0, networkState:0, error:null, volume:0, ctx:null, level:null, waitTap:false, running:true};
let wdEl=null, wdSrc='', wdT=-1, wdBrownAt=0; // (wdUserPause is declared with the other state at the top)
function wdNote(reason){ wd.recoveries++; wd.lastReason=reason; wd.lastRecoverAt=Date.now(); wd.lastAdvanceAt=Date.now();
  try{ console.info('watchdog: stalled/silent -> skipping ('+mode+': '+reason+')'); }catch(e){} }
function wdRecover(reason, clipSlow){ wdNote(reason);
  if(retryT){ clearTimeout(retryT); retryT=0; }
  if(isClipMode()){ talkClearWatch(); talkClearHold(); if(clipSlow&&talkCur) talkMarkSlow(talkCur, au); return talkNext(true); }
  if(mode==='yoki'){ yfail=0; return nextSong(); }
  tries=0; return start(false); }
function wdTick(){ const t=Date.now(); wd.ticks++; wd.mode=mode; wd.waitTap=waitTap;
  if(!want||mode==='off'){ wd.playing=false; wdEl=null; wdSrc=''; wdT=-1; wdBrownAt=0; wd.lastAdvanceAt=0; wdUserPause=false; return; }
  if(!wd.lastAdvanceAt){ wd.lastAdvanceAt=t; return; } // just switched on: give start() a full window
  if(wdUserPause){ wd.playing=false; wd.lastAdvanceAt=t; return; }
  if(mode==='brown'){ const ctx=BN.ctx; wd.ctx=ctx?ctx.state:null; wd.playing=!!(BN.on&&ctx&&ctx.state==='running');
    try{ wd.level=brownLevel(); }catch(e){}
    if(wd.playing||waitTap){ wdBrownAt=0; if(wd.playing) wd.lastAdvanceAt=t; return; }
    if(!wdBrownAt) wdBrownAt=t; if(t-wdBrownAt<WD.brownMs) return; wdBrownAt=0; wdNote('brown noise not running (context '+wd.ctx+')');
    try{ if(ctx&&ctx.state==='suspended') ctx.resume().catch(()=>{}); }catch(e){} return brownStart(false); }
  if(isClipMode()&&TYT.on) return ytWdTick(t);
  const a=au; wd.ctx=BN.ctx?BN.ctx.state:null;
  if(waitTap){ wd.playing=false; wd.lastReason=wd.lastReason||'waiting for a tap'; // the browser held back autoplay: re-try quietly, a gesture still resumes it
    if(a&&(a.src||(a.getAttribute&&a.getAttribute('src')))){ try{ const p=a.play(); if(p&&p.then) p.then(()=>{ if(!want||!waitTap) return; waitTap=false; muted=false; show(); setCredit(); setSession(); try{gate.classList.add('off');}catch(e){} }).catch(()=>{}); }catch(e){} }
    wd.lastAdvanceAt=t; return; }
  const limit=isClipMode()?WD.clipMs:WD.otherMs;
  if(!a){ if(!wd.lastAdvanceAt||t-wd.lastAdvanceAt>limit){ wd.playing=false; return wdRecover('no audio element', false); } return; }
  const src=a.currentSrc||a.src||'';
  if(a!==wdEl||src!==wdSrc){ wdEl=a; wdSrc=src; wdT=+a.currentTime||0; wd.lastAdvanceAt=t; } // a new clip/song/station restarts the clock
  const ct=+a.currentTime||0, moved=ct>wdT+0.05; wdT=ct;
  wd.currentTime=ct; wd.readyState=a.readyState; wd.networkState=a.networkState; wd.error=a.error?a.error.code:null; wd.volume=+a.volume||0;
  const flowing=!a.paused&&a.readyState>=2&&moved; wd.playing=flowing;
  if(flowing){ wd.lastAdvanceAt=t;
    if(wd.volume<0.01&&talkFadeAt&&t-talkFadeAt>4500){ try{ a.volume=(SPEECH&&window.speechSynthesis&&speechSynthesis.speaking)?bedDuck():bedVol(); wd.lastReason='volume was 0 after fade; restored'; }catch(e){} }
    return; }
  if(a.paused&&!a.ended&&!a.error){ try{ const p=a.play(); if(p&&p.catch) p.catch(e=>{ if(e&&e.name==='NotAllowedError'){ waitTap=true; muted=true; show(); setCredit(); try{ gate.textContent='🔊 Tap anywhere to resume the music'; gate.classList.remove('off'); }catch(x){} } }); }catch(e){} }
  if(a.error) return wdRecover('media error '+a.error.code, false);
  if(src&&a.networkState===3) return wdRecover('NETWORK_NO_SOURCE', true);
  if(t-wd.lastAdvanceAt>limit) return wdRecover(a.paused?(a.ended?'ended without next':'paused'):(a.readyState<2?'buffering stalled (readyState '+a.readyState+')':'currentTime frozen'), true); }
// v671: while a YouTube stream is audible the watchdog follows the iframe player (getCurrentTime advancing); the muted shadow clip is kept
// alive quietly (ended/error -> another shadow, paused -> play). A YouTube stream frozen for 15 s -> note + direct audio.
function ytWdTick(t){ const p=TYT.player; let ct=0, st=-1; try{ ct=+p.getCurrentTime()||0; st=p.getPlayerState(); }catch(e){}
  wd.yt={id:TYT.cur&&TYT.cur.yt, state:st, t:ct}; wd.currentTime=ct;
  if(ct>TYT.lastT+0.05){ TYT.lastT=ct; TYT.lastAdvAt=t; wd.playing=true; wd.lastAdvanceAt=t; }
  else { wd.playing=false; if(st===2&&!document.hidden){ try{ p.playVideo(); }catch(e){} } }
  const a=au; if(a){ if(a.ended||a.error||(a.networkState===3&&(a.src||''))) ytShadowNext(); else if(a.paused){ try{ const q=a.play(); if(q&&q.catch) q.catch(()=>{}); }catch(e){} } }
  if(document.hidden) return ytHandoff('watchdog: tab hidden');
  if(t-TYT.lastAdvAt>WD.otherMs){ wdNote('youtube stream stalled (state '+st+')'); if(TYT.cur) TYT.bad.add(TYT.cur.yt); ytStop(); return talkNext(true,true); } }
(window.LH?LH.keep:setInterval)(wdTick, WD.tickMs);
try{ addEventListener('visibilitychange',()=>{ try{ wdTick(); }catch(e){} },{passive:true}); }catch(e){} // v670: coming back to the tab (or leaving it) checks the audio at once
window.__thrydAudioWatchdog.tick=wdTick;
// level(): RMS of the brown-noise output right now (for QA; creates one analyser on first use)
function brownLevel(){ if(!BN.ctx||!BN.master) return 0; if(!BN.an){ BN.an=BN.ctx.createAnalyser(); BN.an.fftSize=2048; BN.master.connect(BN.an); }
  const d=new Float32Array(BN.an.fftSize); BN.an.getFloatTimeDomainData(d); let s=0; for(let i=0;i<d.length;i++) s+=d[i]*d[i]; return Math.sqrt(s/d.length); }
window.thrydLofi=window.thrydSound={level:brownLevel,set:m=>setMode(m,true),start:()=>start(true),stop:()=>setMode('off'),state:()=>({mode,want,waitTap,muted,tries,src:au&&au.src,paused:au?au.paused:true,t:au?au.currentTime:0,song:ysong&&{id:ysong.id,title:ysong.title,artist:ysong.artist},songs:ylist?ylist.length:0,lrc:ylrc.length,station:mode==='lofi'&&lofiSt().name,clip:talkCur&&{id:talkCur.id,title:talkCur.title,creator:talkCur.creator,license:talkCur.license,yt:talkCur.yt||null},yt:TYT.on?(TYT.cur&&TYT.cur.yt):null,clips:(talkLists[mode==='rain'?'rain':'talking']||[]).length,bad:talkBad.size,slow:Object.keys(talkSlow).length,
  brown:BN.ctx?{ctx:BN.ctx.state,on:BN.on,worklet:BN.worklet,gain:BN.master?+BN.master.gain.value.toFixed(3):0}:null})};
// ---------- Add GIF
const DB=new Promise((res,rej)=>{const r=indexedDB.open('thryd-projector',1);r.onupgradeneeded=()=>r.result.createObjectStore('gifs',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
const tx=async(mode,f)=>{const db=await DB;return new Promise((res,rej)=>{const t=db.transaction('gifs',mode);const r=f(t.objectStore('gifs'));t.oncomplete=()=>res(r&&r.result);t.onerror=()=>rej(t.error);});};
const put=g=>tx('readwrite',s=>s.put(g)), del=id=>tx('readwrite',s=>s.delete(id)), all=()=>tx('readonly',s=>s.getAll());
async function mount(g){
  const d=document.createElement('div'); d.className='uchip';
  let vis;
  if('ImageDecoder' in window){ try{
      const dec=new ImageDecoder({data:await g.blob.arrayBuffer(),type:g.blob.type||'image/gif'}); await dec.tracks.ready;
      const n=dec.tracks.selectedTrack.frameCount, fr=[];
      for(let i=0;i<Math.min(n,60);i++){const {image}=await dec.decode({frameIndex:i});const bm=await createImageBitmap(image);fr.push([bm,(image.duration||100000)/1000]);image.close();}
      vis=document.createElement('canvas'); vis.width=fr[0][0].width; vis.height=fr[0][0].height; const cx=vis.getContext('2d'); let k=0;
      const tick=()=>{cx.clearRect(0,0,vis.width,vis.height);cx.drawImage(fr[k][0],0,0);const ms=Math.max(40,fr[k][1]);k=(k+1)%fr.length;setTimeout(tick,ms);}; tick();
    }catch(e){vis=null;} }
  if(!vis){vis=document.createElement('img');vis.src=URL.createObjectURL(g.blob);}
  vis.className='uvis';
  const lab=document.createElement('span'); lab.className='lab'; lab.contentEditable='true'; lab.textContent=g.label; d.appendChild(lab);
  const x=document.createElement('button'); x.className='ux'; x.textContent='×'; d.appendChild(x);
  const U={id:g.id,label:g.label,vis}; (window.THRYD_UG=window.THRYD_UG||[]).push(U);
  lab.onclick=e=>e.stopPropagation(); lab.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();lab.blur();}};
  lab.onblur=()=>{g.label=U.label=lab.textContent.trim()||g.label;put(g);};
  x.onclick=e=>{e.stopPropagation();d.remove();del(g.id);const a=window.THRYD_UG,i=a.indexOf(U);if(i>=0)a.splice(i,1);vis.remove();};
  d.onclick=e=>e.stopPropagation(); $('user').appendChild(d);
}
async function addFiles(files){for(const f of files){if(!/^image\/(gif|webp|png)/.test(f.type))continue;
  const g={id:Date.now()+'-'+Math.random().toString(36).slice(2,6),label:f.name.replace(/\.\w+$/,''),blob:f};await put(g);mount(g);}}
/* 17 Nov 2026 1:15 PM ET (Jesuye "we also dont need the gif button"): the + GIF button and its file picker are gone; saved GIFs still mount and a dropped file still adds one */
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drop');});
addEventListener('dragleave',()=>document.body.classList.remove('drop'));
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drop');addFiles(e.dataTransfer.files);});
all().then(gs=>gs.forEach(mount)).catch(()=>{});
})();
