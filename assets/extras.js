// sound (Jesuye 15 Nov 2026 1:55 AM ET "a sound drop-down with yoki or lofi"): a small select replaces the on/off button.
//   off   default; nothing plays
//   lofi  a short list of Creative Commons / free-to-stream stations, starting with ABM Lofi
//         (https://radio.audiobookmanager.com/), then Frekvenci Chill and freeCodeCamp Code Radio
//   yoki  africariyoki songs that follow the story's pulse (assets/yoki_dj.js reads story/yoki_pulse.json; shuffle only as fallback), from the africariyoki songs API (www.africariyoki.com/api/songs.json; until that PR is
//         merged, the PR branch's raw copy); a small credit shows song · artist · africariyoki, and the current LRC line faintly.
//         v679 (Jesuye 4 Dec 2026 "why does it take so long between the current and next yoki? make the songs bleed into each other"):
//         the next song is resolved and preloaded during the current track, and an equal-power crossfade starts before the end.
//         Every yoki source is a direct MP3 on an <audio> element (no YouTube/iframe). A ⏭ or mid-song shift uses a 2 s fade.
//         v680 (Jesuye 4 Dec 2026 "yoki also stops playing when i leave the screen"): the current song already keeps playing
//         in the background; the break was the handoff. Android Chrome blocks play() on a new/second element while hidden, and
//         throttled timers never fire the bleed. The next song (including the pulse fetch) is resolved as soon as the current
//         one starts. When the page is hidden, ended (or a last timeupdate) swaps src on the SAME already-playing element and
//         calls play() synchronously — no second Audio, no awaited fetch. Visible tabs still crossfade.
//         v681 (Jesuye 4 Dec 2026 "make the end of the yoki song fade out as the next one fades in"): many africariyoki
//         files already decay or sit silent in the last 2–5 s, and the v679 bleed only started after incoming.play()
//         resolved, so the outgoing often ended at full volume (or faded silence). A 12 s equal-power crossfade now
//         starts 12 s before the file end; the outgoing fades immediately, and the next MP3 is preloaded as soon as the
//         current one starts, then warmed (~3 s before the bleed) so both overlap. Unknown or short durations fall back
//         to a fade-in on ended. GCS MP3 GET responses have no Access-Control-Allow-Origin (only the OPTIONS preflight
//         does), so a Web Audio MediaElementSource graph would be silent or would break playback if crossOrigin were
//         set — not used. Hidden tabs keep the v680 same-element handoff (no second play()); a mid-bleed hide finishes
//         the fade and keeps the incoming song rather than reverting to the ending current track.
//         v710 (Jesuye 7 Dec 2026 3:33 AM EST "the yoki fading in and out messed with the lyric timing"): the 12 s bleed
//         used to switch au and load the next song's LRC (and wipe #yoki_line) as soon as the fade started, so the
//         incoming opening lines appeared ~12 s early while the outgoing vocal was still the one you heard. Lyrics now
//         stay on the louder element and always use that element's currentTime (never the fade's wall-clock). A volume
//         fade only changes volume.
// v719 (Jesuye 8 Dec 2026 9:20 PM EST "make sound multi select so I can hear people talking and yoki at the same time"): the sound picker is now a
//   toggle dropdown (#soundmulti + #soundpanel) - tap any of lofi / yoki / brown / people talking / rain to layer them; "sound off" clears all.
//   Each extra layer is its OWN page in a hidden same-origin iframe (soundlayer.html?layer=<mode> at the site root, so its data/ and story/ fetches resolve, loads this same file with its own <audio>, watchdog,
//   hidden-tab keep-alive and retries), so layers never stop each other. The page itself runs the highest-priority picked mode (talking > yoki > lofi > rain > brown):
//   people talking stays in the page (its pill, YouTube and tweet emojis), while a yoki layer's credit and lyric line are mirrored onto #lofi_credit / #yoki_line.
//   Talking sits at 0.65x under a yoki layer. The set is saved as thryd_sound_set (JSON); thryd_sound still holds the main mode and is read as the old single-mode key.
//   The old <select id="sound"> stays in the DOM (hidden) for code that looks it up. window.thrydSound.set('talking+yoki') / set(['talking','yoki']) / state().modes.
// Audio starts only from a user gesture (autoplay rules). The choice is saved as thryd_sound (migrated from thryd_mute, '0' = lofi);
// a reload with a saved mode tries to resume, and if the browser refuses it waits for the next tap anywhere. One audio element,
// so the modes never overlap. The player is a plain HTMLAudioElement (never a <video>, never paused on visibilitychange/pagehide).
// Media Session metadata + play/pause/next keep yoki/lofi on the lock screen; a hidden tab does not stop the audio (visual loops may idle).
// Song id + position are saved so a reload can resume the same spot; the auto-version refresh will not reload while music is wanted. Stream/song errors retry quietly with backoff (lofi: next mount of the current station; yoki: skip to the next song).
// A small ⏭ next to the dropdown (hidden in off/brown) does whatever next means: yoki calls nextSong(); lofi reconnects on the next station; talking skips to the next recording.
//   brown (Jesuye 15 Nov 2026 5:08 AM ET "find a good brown noise api and add it") brown noise generated live in the browser with
//         Web Audio: leaky-integrated white noise (AudioWorklet, ScriptProcessor fallback), a gentle low-pass and a slow soft swell,
//         1.5 s fade in / out, about Lofi's level, ducked like the music. No network, no external API.
//   talking (people talking): v677 GROUP / CROWD NOISE ONLY (no single voice); shuffled Freesound CC0 / Internet Archive / Commons crowd, walla, market, cafe and food-court recordings
//         (data/people_talking.json; CC0, Public Domain Mark, CC BY or CC BY-SA only).
//         A random clip, random in-point, fade in; after 60-120s or ended, crossfade to another (avoids the last few).
//         Credit: title · creator · license, linking the item page. Errors skip ahead. Gentle volume.
//         v671 (Jesuye 3 Dec 2026 "find and add more people talking options. even YouTube apis"): the pool also has Wikimedia Commons
//         recordings and live talk radio (Radio Browser; live:true = never seeked, rotated after the hold). While the tab is visible a
//         rotation may pick a YouTube ambience stream (data/people_talking_yt.json) played through the YouTube IFrame Player API in a
//         hidden 1x1 offscreen box; the direct <audio> keeps playing MUTED underneath as a shadow bed, so when the tab is hidden
//         (browsers pause background iframes) it is simply unmuted and YouTube is paused: the sound never dies. window.__thrydTalkYt.
//   v675 (Jesuye 3 Dec 2026 9:58 PM "leaving the page stops the rain sound", Android Chrome): ROOT CAUSE = Chrome for Android pauses any media element whose
//         effective volume is exactly 0 (muted counts as 0) as soon as the page is hidden (PauseMutedBackgroundAudio). The v671-v674 YouTube "shadow" <audio>
//         was muted, so it was already paused when the handoff unmuted it. Fix: the shadow is never muted and never at volume 0, it idles at QUIET (0.01) so
//         it keeps counting as playing sound and the hidden-tab handoff only raises the volume (synchronous, same element). On touch phones (pointer:coarse)
//         rain is direct audio only (bundled same-origin clips), YouTube is desktop-first; hidden/pagehide/freeze/resume are all handled.
//   v683 (Jesuye 5 Dec 2026 1:18 AM EST "people talking stops on next when i'm not on the page"): the v670 adoptSame path swapped src
//         after the clip had already ended (or after a throttled hold timer). Android Chrome treats play() on an ended element, or on a
//         new/second element, as a fresh start and blocks it while the tab is hidden; a seek to a random in-point after the swap can
//         also stall the element. Same fix as yoki v680/v681: the next direct-audio clip is pre-picked as soon as the current one starts;
//         while hidden, a last timeupdate (or the hold) swaps src on the SAME already-playing element and calls play() synchronously —
//         no second Audio, no YouTube/iframe, no awaited fetch, no seek. Embeds that cannot play hidden are skipped in favour of the
//         direct-audio pool. Media Session stays 'playing' through the handoff (play / pause / nexttrack already wired). Visible tabs
//         still crossfade. Rain while hidden still uses bundled same-origin clips. No Web Audio (cross-origin sources send no CORS).
//   rain (rain on a roof): v674 (Jesuye 3 Dec 2026 "internet archive rain on roof isn't coming out well, find better channel and shuffle randomly
//         every time"): NO Internet Archive any more (no archive.org clips, no live IA search). While the tab is visible rain is YouTube 100% of
//         the time (data/rain_roof_yt.json, IFrame Player API, random start offset inside each long stream); the direct <audio> underneath is a muted
//         shadow of CC0 Freesound rain-on-roof recordings (data/rain_roof.json: a few bundled in assets/rain/, the rest on cdn.freesound.org) that
//         becomes audible the moment the tab is hidden or YouTube is unavailable. Every rain start, rotation and skip draws from a fresh
//         Fisher-Yates deck (crypto.getRandomValues when present), every track equally likely, no repeat until the deck is spent.
//         v673 (Jesuye 3 Dec 2026 "the rain on the roof should be fixed to perfection"): the pool is curated (every clip verified rain on a
//         roof / tin / porch / window / tent / shed, 60 s or longer, per-clip `gain` loudness trim so drizzle and storm sit at one level);
//         holds are 5-12 min with a slow 4.5 s equal-power crossfade that starts ~5 s BEFORE a clip ends (no seam); a clip starts ~4 s in
//         (past the quiet intro); the tab-visible YouTube layer (data/rain_roof_yt.json) is shared with people talking; and a generated
//         Web Audio roof-rain cushion (pink hiss + soft patter) plays ONLY while no real recording is audible (first clip buffering, a clip
//         swap, every clip stalled) and fades out over 1.5 s when the real rain arrives, so tapping rain is never silent. window.__thrydRain.
// Spoken lines (speechSynthesis) are opt-in with ?audio=speech and duck the music; ?audio=clips still plays data/audio.json clips.
// Plus local "Add GIF" sprites (IndexedDB, this browser only)
(()=>{
const Q=new URLSearchParams(location.search), $=id=>document.getElementById(id);
const LAYER=(()=>{ const l=Q.get('layer'); return ['lofi','yoki','brown','rain'].indexOf(l)>=0?l:''; })(); // v719: set only inside assets/soundlayer.html (a hidden iframe that plays one extra layer)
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
  site:'https://www.africariyoki.com/', vol:.3, fade:12, preEnd:12, prep:28, skipFade:2, warm:3};
const BROWN={vol:.32, duck:.12, fade:1.5, lp:520, swellHz:.045, swellDepth:.16, url:'assets/brown/brown-loop.mp3'};
const TALK={vol:.28, duck:.10, fade:8, firstFade:1.5, preEnd:8, prep:22, warm:3, skipFade:2, minHold:60, maxHold:120, recentN:5, deadMs:9000, burst:12, burstPause:6000, listUrl:'data/people_talking.json', ytUrl:'data/people_talking_yt.json',
  search:'https://archive.org/advancedsearch.php?q='+encodeURIComponent('(collection:radioaporee OR identifier:aporee_*) AND (market OR souk OR bazaar OR crowd OR traders OR "people talking" OR cafe OR restaurant OR bar OR pub OR street OR plaza OR square OR station OR chatter OR conversation OR voices OR park OR mall OR lobby OR festival OR beach OR campus OR terrace)')+'&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&rows=40&output=json'};
const RAIN={vol:.30, duck:.10, fade:10, firstFade:1.5, preEnd:10, prep:25, warm:3, skipFade:2, intro:4, tail:90, minHold:300, maxHold:720, recentN:8, deadMs:12000, burst:12, burstPause:6000, listUrl:'data/rain_roof.json', ytUrl:'data/rain_roof_yt.json', ytChance:1, ytSkipChance:1, minLen:60, bridge:true, bridgeFade:1.5, noArchive:true};
const isClipMode=(m=mode)=>m==='talking'||m==='rain';
const TYT={listUrl:'data/people_talking_yt.json', chance:.28, skipChance:.4, list:null, listP:null, lists:{}, listPs:{}, apiP:null, player:null, box:null, cur:null, shadow:null, on:false, pending:null,
  pref:null, fails:0, bad:new Set(), recent:[], lastT:0, lastAdvAt:0, fadeId:0, plays:0};
try{ const p=localStorage.getItem('thryd_talk_yt'); if(p==='yt'||p==='audio') TYT.pref=p; }catch(e){}
const clipCfg=(m=mode)=>m==='rain'?RAIN:TALK;
const MODES=['off','lofi','yoki','brown','talking','rain'], LABEL={off:'🔇 sound off', lofi:'🎧 lofi', yoki:'🎤 yoki', brown:'🟤 brown noise', talking:'🗣️ people talking', rain:'🌧️ rain on a roof'};
const clipGain=()=>{ if(mode!=='rain'||!talkCur||talkCur.yt) return 1; const g=+talkCur.gain; return (g>0)?Math.max(.12,Math.min(3.3,g)):1; }; // v673: per-clip loudness trim from rain_roof.json
const PRIO=['talking','yoki','lofi','rain','brown']; // v719: which picked mode runs in the page; the rest run as iframe layers
const SHORT={lofi:'🎧',yoki:'🎤',brown:'🟤',talking:'🗣️',rain:'🌧️'};
let SET=[]; const layers={};
const TALK_UNDER_YOKI=.65;
const mixDuck=()=>(!LAYER&&mode==='talking'&&layers.yoki)?TALK_UNDER_YOKI:1; // people talking a bit quieter under a yoki layer
const bedVol=()=>mode==='yoki'?YOKI.vol:isClipMode()?clipCfg().vol*clipGain()*mixDuck():LOFI.vol;
const bedDuck=()=>isClipMode()?clipCfg().duck:LOFI.duck;
let wdUserPause=false; // v669: the lock-screen/media-key pause is respected by the watchdog, not fought
let mode='off', au=null, want=false, waitTap=false, tries=0, si=0, retryT=0, credit=null, lyr=null, lifeRow=null, lifePepu=null;
let ylist=null, ybase='', ybag=[], ysong=null, yfail=0, ylrc=[], yreq=0;
let talkFadeCur=null;
let talkLists={talking:null, rain:null}, talkCur=null, talkRecents={talking:[], rain:[]}, talkHold=0, talkHoldUntil=0, talkTok=0, talkFails=0, talkPrev=null, talkWatch=0, talkBurst=0, talkBad=new Set(), talkSlow={}, talkFadeAt=0, _oggOk=null, talkNextClip=null, talkHanding=false, talkPre=null, talkSpare=null;
function normSet(x){ const a=Array.isArray(x)?x:String(x==null?'':x).split(/[+,|\s]+/); const out={}; a.forEach(m=>{ m=String(m||'').trim(); if(m==='market') m='talking'; if(PRIO.indexOf(m)>=0) out[m]=1; }); return PRIO.filter(m=>out[m]); }
const primaryOf=s=>PRIO.find(m=>s.indexOf(m)>=0)||'off';
function savedSet(){ if(LAYER) return [LAYER]; const m=savedMode();
  try{ const raw=localStorage.getItem('thryd_sound_set'); if(raw){ const a=normSet(JSON.parse(raw)); if(primaryOf(a)===m) return a; } }catch(e){}
  return m==='off'?[]:[m]; }
function savedMode(){ if(LAYER) return LAYER; try{ let m=localStorage.getItem('thryd_sound'); if(m==='market') m='talking'; if(MODES.indexOf(m)>=0) return m;
  return localStorage.getItem('thryd_mute')==='0'?'lofi':'off'; }catch(e){ return 'off'; } }
function save(m){ if(LAYER) return; try{ localStorage.setItem('thryd_sound',m); localStorage.setItem('thryd_mute',m==='off'?'1':'0'); localStorage.setItem('thryd_sound_set',JSON.stringify(SET)); }catch(e){}
  try{ if(window.ThrydKeep) ThrydKeep.saveSettings({mute: m==='off'?1:0}); }catch(e){} }
// the select sits where the old button was; the old button stays in the DOM (hidden) for code that looks it up
const sel=document.createElement('select'); sel.id='sound'; sel.title='Sound: off, lofi radio, africariyoki songs, brown noise, people talking or rain on a roof';
MODES.forEach(m=>{const o=document.createElement('option'); o.value=m; o.textContent=LABEL[m]; sel.appendChild(o);});
sel.value='off'; sel.onclick=e=>e.stopPropagation(); sel.onpointerdown=e=>e.stopPropagation&&e.stopPropagation();
if(btn){ btn.style.display='none'; btn.textContent='🔇 audio off'; if(btn.parentNode&&btn.parentNode.insertBefore) btn.parentNode.insertBefore(sel,btn.nextSibling); }
const nxt=document.createElement('button'); nxt.id='soundnext'; nxt.type='button'; nxt.textContent='⏭'; nxt.title='Next'; nxt.style.display='none';
nxt.onclick=e=>{ e&&e.stopPropagation&&e.stopPropagation(); nextSound(); try{ Object.keys(layers).forEach(m=>layerCall(m,'next')); }catch(x){} };
nxt.onpointerdown=e=>e.stopPropagation&&e.stopPropagation();
if(sel.parentNode&&sel.parentNode.insertBefore) sel.parentNode.insertBefore(nxt,sel.nextSibling);
const show=()=>{ sel.value=mode; if(nxt){ const any=SET.some(m=>m==='lofi'||m==='yoki'||m==='talking'||m==='rain'); nxt.style.display=(any||mode==='lofi'||mode==='yoki'||isClipMode())?'':'none'; nxt.title=SET.length>1?'Next song / recording':mode==='yoki'?'Next song':isClipMode()?'Next recording':'Next lofi station'; } if(btn) btn.textContent=muted?'🔇 audio off':'🔊 audio on'; try{ showMulti(); }catch(e){} };
function mkCredit(){ if(credit) return credit; credit=document.createElement('a'); credit.id='lofi_credit'; credit.target='_blank'; credit.rel='noopener';
  credit.onclick=e=>e.stopPropagation(); credit.className='off'; document.body.appendChild(credit);
  lyr=document.createElement('div'); lyr.id='yoki_line'; lyr.className='off'; document.body.appendChild(lyr); mkLifeRow(); return credit; }
// v694 (Jesuye 5 Dec 2026 staffroom: "I meant the people talking at the top right not another item on the menu - change that to #life - pepu toking.").
// The top-right pill is this always-visible #life_pepu label, not the sound dropdown. The flowing mood strip
// mounts beside it. When talking is playing, the pill keeps its clip/tweet emojis, tooltip and link; when that
// sound is off, the label and strip stay on screen. Other modes still use #lofi_credit, parked just below.
const LIFE_PEPU='#life - pepu toking';
function mkLifeRow(){
  if(!lifeRow) lifeRow=document.getElementById('life_row');
  if(!lifePepu) lifePepu=document.getElementById('life_pepu');
  if(!lifeRow){ lifeRow=document.createElement('div'); lifeRow.id='life_row'; }
  if(!lifePepu){
    lifePepu=document.createElement('a'); lifePepu.id='life_pepu'; lifePepu.target='_blank'; lifePepu.rel='noopener';
    lifePepu.onclick=e=>e.stopPropagation(); lifePepu.textContent=LIFE_PEPU; lifePepu.title=LIFE_PEPU;
  }
  if(lifePepu.parentNode!==lifeRow) lifeRow.appendChild(lifePepu);
  if(document.body && lifeRow.parentNode!==document.body) document.body.appendChild(lifeRow);
  return lifePepu; }
function setLifePepu(playing){
  const lab=mkLifeRow(); if(!lab) return;
  if(playing && mode==='talking' && talkCur && !muted){
    if(talkCur.details) lab.href=talkCur.details; else if(lab.removeAttribute) lab.removeAttribute('href');
    lab.title=[talkCur.title, talkCur.creator, talkCur.license].filter(Boolean).join(' · ');
    lab.textContent=LIFE_PEPU+' '+creditMarks().join(' ');
  } else {
    if(lab.removeAttribute) lab.removeAttribute('href');
    try{ lab.href=''; }catch(e){}
    lab.title=LIFE_PEPU; lab.textContent=LIFE_PEPU;
  } }
// v676 (Jesuye 3 Dec 2026 11:36 PM EST): clip-mode credit is just "people talking" or "rain on a roof" plus 3–5 emojis
// that describe the latest tweets popping up on the projector. Everyday keyword → emoji, deterministic, no random.
// The full title · creator · license stays in the tooltip; the link still goes to the recording.
// v684 (Jesuye 5 Dec 2026 1:44 AM EST "how come no emojis are showing for people talking"): every talking clip
// has its own emoji in data/people_talking.json (and the YouTube list). The now-playing badge always leads with
// that clip emoji (visible and after a hidden-page handoff); tweet emojis still follow. Rain is unchanged.
const TWEET_EMOJI=[
  [/palm\s*wine|\bwine\b/i,'🍷'],[/end\s*sars|\bendsars\b/i,'✊'],[/bad\s*governance/i,'✊'],
  [/thunder|lightning|thunderstorm/i,'⛈️'],[/\brain\b|\brainy\b|\bdrizzle\b|\bdownpour\b|\bstorm\b/i,'🌧️'],[/\broof\b|\broofs\b/i,'🏠'],
  [/\bpolice\b|\bofficers?\b|\bcops?\b|\bsars\b/i,'🚨'],
  [/\bmusic\b|\bsongs?\b|\bsing(?:ing|er)?s?\b|\bbeat\b|\bdrums?\b|\bdj\b/i,'🎵'],
  [/\bnigeria\b|\bnigerian\b|\bnaija\b/i,'🇳🇬'],[/\bafrica\b|\bafrican\b/i,'🌍'],
  [/\bpresident|\bpresidency|\belections?\b|\bvot(?:e|ing|es|ed)\b|\bgovernment\b/i,'🏛️'],
  [/\byouth\b|\bteenage|\bteens\b/i,'🧑'],[/\bears?\b|\blisten(?:ing)?\b/i,'👂'],
  [/\blove\b|\bhearts?\b|\bkiss(?:es|ing)?\b/i,'❤️'],
  [/\bgod\b|\bpray(?:er|ing|ers)?\b|\bamen\b|\bchurch\b|\bpastor\b|\bheaven\b|\bbible\b/i,'🙏'],
  [/\bpeople\b|\bcrowd\b|\beverybody\b/i,'👥'],[/\btalk(?:ing|s)?\b|\bspeaking\b|\bvoices?\b/i,'🗣️'],
  [/\btime\b|\bclock\b|\bhour\b|\bminutes?\b/i,'⏰'],[/\blife\b|\balive\b|\bliving\b/i,'🌱'],
  [/\bnight\b|\bmidnight\b|\bevening\b/i,'🌙'],[/\bmorning\b|\bdawn\b|\bsunrise\b/i,'🌅'],[/\bsun\b|\bsunny\b|\bdaylight\b|\bafternoon\b/i,'☀️'],
  [/\bmoon\b|\bstars?\b/i,'⭐'],[/\bfire\b|\bflames?\b/i,'🔥'],[/\bwater\b|\briver\b|\bocean\b|\bsea\b/i,'💧'],
  [/\bfood\b|\beat(?:ing|s)?\b|\bhungry\b|\bjollof\b|\brice\b|\bcook(?:ing)?\b/i,'🍽️'],
  [/\bbeer\b|\bdrink(?:ing|s)?\b/i,'🍺'],[/\bphone\b|\bcall(?:ing|ed)?\b|\btext(?:ing)?\b/i,'📱'],
  [/\bcar\b|\bbus\b|\btraffic\b|\broad\b|\bokada\b/i,'🚗'],[/\bplane\b|\bflight\b|\bairport\b/i,'✈️'],
  [/\bhouse\b|\bhome\b|\bdoor\b|\bwindow\b/i,'🏠'],[/\bmoney\b|\bnaira\b|\bdollars?\b|\brich\b|\bpay\b/i,'💰'],
  [/\bwork\b|\bjob\b|\boffice\b/i,'💼'],[/\bschool\b|\bstudent\b|\bteacher\b|\bexam\b/i,'📚'],
  [/\bsleep(?:ing|s)?\b|\bdream(?:ing|s)?\b|\btired\b/i,'😴'],[/\bdance\b|\bdancing\b|\bparty\b/i,'💃'],
  [/\blaugh|\blol\b|\blmao\b|\brofl\b|\bhaha/i,'😂'],[/\bcry(?:ing|s)?\b|\btears?\b|\bsad\b/i,'😢'],
  [/\bbaby\b|\bchild\b|\bkids?\b|\bchildren\b/i,'👶'],[/\bmother\b|\bmum\b|\bmom\b|\bfather\b|\bdad\b/i,'👪'],
  [/\bfootball\b|\bsoccer\b|\bball\b|\bgame\b/i,'⚽'],[/\bbook\b|\bread(?:ing)?\b|\bwrite\b|\bwriting\b/i,'📖'],
  [/\bphoto\b|\bcamera\b|\bpicture\b|\bpics?\b/i,'📷'],[/\bmarket\b|\bshop\b|\bbuy\b|\bsell\b/i,'🛒'],
  [/\bfriend(?:s|ship)?\b/i,'🤝'],[/\bcity\b|\blagos\b|\babuja\b|\bibadan\b|\babeokuta\b/i,'🏙️'],
  [/\bwar\b|\bfight(?:ing|s)?\b|\bgun\b|\bsoldier\b|\barmy\b/i,'⚔️'],[/\bpeace\b/i,'☮️'],
  [/\bhospital\b|\bdoctor\b|\bsick\b|\bmedicine\b/i,'🏥'],[/\bdeath\b|\bdied\b|\bdead\b|\bgrave\b/i,'💀'],
  [/\bwedding\b|\bmarry\b|\bmarriage\b/i,'💍'],[/\bchristmas\b|\bbirthday\b/i,'🎉']
];
let recentTweetLines=[];
function noteTweet(line){ line=String(line||'').trim(); if(!line) return recentTweetLines.slice();
  if(recentTweetLines.length&&recentTweetLines[recentTweetLines.length-1]===line) return recentTweetLines.slice();
  recentTweetLines.push(line); if(recentTweetLines.length>5) recentTweetLines=recentTweetLines.slice(-5);
  if(isClipMode()&&want&&!muted) setCredit(); return recentTweetLines.slice(); }
function tweetEmojis(){ const fb=mode==='rain'?'🌧️':'🗣️'; const seen=Object.create(null), out=[];
  for(let i=recentTweetLines.length-1;i>=0&&out.length<5;i--){ const t=recentTweetLines[i];
    for(let k=0;k<TWEET_EMOJI.length&&out.length<5;k++){ const re=TWEET_EMOJI[k][0], em=TWEET_EMOJI[k][1];
      if(re.test(t)&&!seen[em]){ seen[em]=1; out.push(em); } } }
  return out.length?out:[fb]; }
function clipEmoji(c){ const e=c&&String(c.emoji||'').trim(); return e; }
function creditMarks(){ // rain: tweet emojis (fallback 🌧️). talking: the clip's own emoji first, then tweet emojis
  if(mode==='rain') return tweetEmojis();
  const seen=Object.create(null), out=[];
  const cur=(typeof TYT!=='undefined'&&TYT.on&&TYT.cur)||talkCur;
  const ce=clipEmoji(cur); if(ce){ out.push(ce); seen[ce]=1; }
  const tweets=tweetEmojis();
  const noTweets=!recentTweetLines.length, onlyFb=noTweets&&tweets.length===1&&tweets[0]==='🗣️';
  if(!(onlyFb&&ce)){ for(let i=0;i<tweets.length&&out.length<5;i++){ const em=tweets[i]; if(!seen[em]){ seen[em]=1; out.push(em); } } }
  if(!out.length) out.push('🗣️');
  return out; }
function hookTweetPops(){ try{ if(window.ThrydTweet&&typeof ThrydTweet.onPop==='function') ThrydTweet.onPop(function(r){ noteTweet(r&&r.line); }); }catch(e){}
  try{ if(window.ThrydTweet&&typeof ThrydTweet.recentPops==='function') ThrydTweet.recentPops().forEach(function(r){ noteTweet(r&&r.line); }); }catch(e){}
  try{ document.addEventListener('thryd-tweet-pop', function(e){ noteTweet(e&&e.detail&&e.detail.line); }, {passive:true}); }catch(e){} }
function setCredit(){ const c=mkCredit();
  const talkingOn=mode==='talking'&&talkCur&&!muted&&mode!=='off';
  setLifePepu(talkingOn);
  if(mode==='lofi'){ const s=lofiSt(); c.href=s.credit; c.textContent=s.text; c.title=s.title; }
  else if(mode==='brown'){ if(c.removeAttribute) c.removeAttribute('href'); c.textContent='brown noise · generated live'; c.title='Brown noise generated in this browser (Web Audio); nothing is streamed'; }
  else if(mode==='talking'&&talkCur){ if(c.removeAttribute) c.removeAttribute('href'); c.title=''; c.textContent=''; }
  else if(isClipMode()&&talkCur){ if(talkCur.details) c.href=talkCur.details; else if(c.removeAttribute) c.removeAttribute('href');
    c.title=[talkCur.title, talkCur.creator, talkCur.license].filter(Boolean).join(' · ');
    c.textContent='rain on a roof '+creditMarks().join(' '); }
  else if(mode==='yoki'&&ysong){ if(ysong.source==='singreality'){ if(ysong.page) c.href=ysong.page; else if(c.removeAttribute) c.removeAttribute('href'); c.textContent=(ysong.title||'song')+' · '+(ysong.artist||'#thryd')+' · singreality'; c.title='Generated by #thryd.singreality'; } else { c.href=(ysong.id?(YOKI.site+'karaoke/'+encodeURIComponent(ysong.id)):YOKI.site); c.textContent=(ysong.title||'song')+' · '+(ysong.artist||'')+' · africariyoki'; c.title='Open on africariyoki.com'; } }
  c.className=(mode==='off'||muted||mode==='talking')?'off':''; if(lyr&&(mode!=='yoki'||muted)){lyr.className='off'; lyr.textContent='';}
  try{ if(window.thrydYokiDJ&&window.thrydYokiDJ.setActive) window.thrydYokiDJ.setActive((mode==='yoki'&&!muted&&want)||!!layers.yoki); }catch(e){}
  try{ applyBridge(); }catch(e){} }

try{ mkLifeRow(); }catch(e){}
function wireMedia(a){ if(!a||a._wired||!a.addEventListener) return a; a._wired=true;
  a.addEventListener('playing',()=>{ if(a!==au) return; tries=0; yfail=0; if(isClipMode()){talkFails=0; talkBurst=0;} if(want){muted=false; show(); setCredit(); setSession();}});
  a.addEventListener('ended',()=>{ if(!want||waitTap) return; if(TYT.on&&isClipMode()){ if(a!==au) return; return ytShadowNext(); }
    if(mode==='yoki'){ if(a!==au){ yokiDrop(a); return; } if(yFading) return;
      if(a._yplan){ if(!a._yended) ysecNext(a); return; }
      if(document.hidden){ if(yokiAdoptSync()) return; nextSong(false); } else nextSong(false,{fadeIn:true}); }
    else if(isClipMode()){ if(a!==au) return; if(document.hidden){ if(talkAdoptSync(null,'hidden ended')) return; } talkNext(false); } else if(a===au) retry(); });
  a.addEventListener('error',()=>{ if(!want||waitTap) return; if(!(a.src||(a.getAttribute&&a.getAttribute('src')))) return;
    if(mode==='yoki'){ if(a!==au){ yokiDrop(a); return; } yfail++; if(yfail<4) setTimeout(()=>{ if(want&&mode==='yoki') nextSong(true); },800); else retry(); }
    else if(isClipMode()){ if(a!==au) return; if(TYT.on){ talkMarkBad(TYT.shadow,a); return ytShadowNext(); } talkMarkBad(talkCur,a); talkNext(true);} else if(a===au) retry(); });
  a.addEventListener('stalled',()=>{ if(a!==au) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,a,talkTok); });
  a.addEventListener('waiting',()=>{ if(a!==au) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,a,talkTok); });
  a.addEventListener('abort',()=>{ if(a!==au||talkHanding) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(talkCur,a,talkTok); }); // v669: abort also fires when we set a new src; never mark the new clip bad, let the watch/watchdog judge
  a.addEventListener('durationchange',()=>{ if(mode==='yoki'&&a===au) yokiEarly(a); });
  a.addEventListener('loadedmetadata',()=>{ if(mode==='yoki'&&a===au) yokiEarly(a); });
  a.addEventListener('timeupdate',()=>{ if(isClipMode()){ if(talkFadeCur&&(a===au||a===talkPrev)){ try{ talkFadeCur.step(); }catch(e){} } if(a===au){ talkOnHeard(a); talkEarly(a); } }
    if(mode==='yoki'){ if(a===au){ if(!a._posAt||Date.now()-a._posAt>3000){ a._posAt=Date.now(); savePos(); } yokiEarly(a); }
      if(a===au||a===yPrev) yokiPaintLyrics(); } });
  a.addEventListener('pause',()=>{ if(a===au){ if(!talkHanding&&!(document.hidden&&want&&isClipMode()&&!wdUserPause)) setSession(); savePos(); } });
  return a; }
function mkAudio(){ if(au) return au; au=new Audio(); au.id='lofi'; au.preload='none'; au.volume=LOFI.vol; try{au.setAttribute('data-src',lofiSt().urls[0]);}catch(e){}
  wireMedia(au);
  if(document.body&&document.body.appendChild) document.body.appendChild(au); return au; }
function retry(){ if(!want||retryT) return; tries++;
  const ms=Math.min(60000,2000*Math.pow(2,Math.min(tries-1,5))); retryT=setTimeout(()=>{retryT=0; if(want) start(false);},ms); }
function nextSound(){ if(mode==='yoki'){ if(retryT){clearTimeout(retryT);retryT=0;} yfail=0; return nextSong(true); }
  if(isClipMode()){ if(retryT){clearTimeout(retryT);retryT=0;} talkFails=0; return talkNext(true); }
  if(mode!=='lofi') return; if(retryT){clearTimeout(retryT);retryT=0;} si=(si+1)%LOFI.stations.length; tries=0; return start(true); }
// ---------- yoki: songs list + shuffle bag + LRC
function loadSongs(){ if(ylist) return Promise.resolve(ylist); let i=0;
  const tryOne=()=>{ if(i>=YOKI.apis.length) return Promise.reject(new Error('no songs api'));
    const u=YOKI.apis[i++]; return fetch(u,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error(r.status))).then(d=>{
      const s=(d&&d.songs||[]).filter(x=>x&&/^https:\/\//.test(String(x.audio||''))); if(!s.length) throw new Error('empty');
      ylist=s; ybase=u.replace(/[^/]*$/,''); return s; }).catch(tryOne); };
  return tryOne(); }
function pick(){ if(!ylist||!ylist.length) return null;
  if(ylist.length>1){
    let rec=[];try{rec=JSON.parse(localStorage.getItem('thryd_yoki_recent')||'[]')||[];}catch(e){}
    let opts=ylist.filter(s=>s!==ysong&&(!ysong||s.id!==ysong.id)&&!rec.includes(s.id));
    if(!opts.length)opts=ylist.filter(s=>s!==ysong&&(!ysong||s.id!==ysong.id));
    if(opts.length){let i=Math.floor(Math.random()*opts.length);try{const u=new Uint32Array(1);crypto.getRandomValues(u);i=Math.floor(u[0]/4294967296*opts.length);}catch(e){}
      const s=opts[i];try{localStorage.setItem('thryd_yoki_recent',JSON.stringify(rec.filter(id=>id!==s.id).concat([s.id]).slice(-40)));}catch(e){}
      return s;}
  }
  if(!ybag.length){ ybag=ylist.slice(); for(let i=ybag.length-1;i>0;i--){ let j; try{const u=new Uint32Array(1);crypto.getRandomValues(u);j=Math.floor(u[0]/4294967296*(i+1));}catch(e){j=Math.floor(Math.random()*(i+1));} const t=ybag[i]; ybag[i]=ybag[j]; ybag[j]=t;} }
  return ybag.pop(); }
function parseLrc(t){ const out=[]; String(t||'').split('\n').forEach(l=>{ const m=l.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/); if(m){ const x=m[3].trim(); out.push([+m[1]*60+ +m[2], x.length>90?x.slice(0,88)+'…':x]); } });
  return out.sort((a,b)=>a[0]-b[0]); }
function yokiLyricSrc(){ if(yFading&&yPrev&&yPrev!==au&&!yPrev.ended&&!yPrev.paused){ const pv=+(yPrev.volume||0), iv=+(au&&au.volume||0); if(pv>iv) return yPrev; } return au; }
function yokiPaintLyrics(from){ if(!lyr||mode!=='yoki') return; const src=from||yokiLyricSrc(); if(!src){ lyr.textContent=''; lyr.className='off'; return; }
  const lines=src._ylrc||[]; const t=+src.currentTime||0; let cur=''; for(let i=0;i<lines.length&&lines[i][0]<=t+.2;i++) cur=lines[i][1];
  if(lyr.textContent!==cur){ lyr.textContent=cur; lyr.className=cur?'':'off'; } }
function loadLrc(s, el){ const target=el||au; if(!s||!s.lrc){ if(target) target._ylrc=[]; if(!yokiLyricSrc()||target===yokiLyricSrc()){ ylrc=[]; yokiPaintLyrics(target); } return; }
  const id=++yreq; if(target) target._lrcReq=id; const u=/^https?:/.test(s.lrc)?s.lrc:ybase+s.lrc;
  fetch(u).then(r=>r.ok?r.text():'').then(t=>{ const lines=parseLrc(t); if(target){ if(target._lrcReq!==id) return; target._ylrc=lines; } else if(id!==yreq) return;
    if(!target||target===yokiLyricSrc()){ ylrc=lines; yokiPaintLyrics(target||au); } }).catch(()=>{}); }
// yoki DJ (v606, Jesuye 22 Nov "the story should sing its own soundtrack"): assets/yoki_dj.js picks from story/yoki_pulse.json
// (the open card + newest seats ranked against the lyrics), skipping the last 40 played; full-catalog shuffle as fallback.
// If the DJ is missing, slow (6 s) or fails, extras.js's own shuffle bag picks instead.
let ytok=0, yPrepTok=0, yNext=null, yPrev=null, yNextSong=null, yNextWhy=null, yFading=false;
const YDJ=()=>window.thrydYokiDJ&&window.thrydYokiDJ.next?window.thrydYokiDJ:null;
const PLAY_KEY='thryd_sound_pos';
function peekPos(){ try{ const p=JSON.parse(sessionStorage.getItem(PLAY_KEY)||'null'); if(p&&p.id&&Date.now()-(+p.at||0)<6*3600*1000) return p; }catch(e){} return null; }
function savePos(){ if(mode!=='yoki'||!want||!ysong||!au) return; try{ sessionStorage.setItem(PLAY_KEY, JSON.stringify({id:ysong.id, t:au.currentTime||0, at:Date.now()})); }catch(e){} }
function setSession(){ try{ if(LAYER) return; const ms=typeof navigator!=='undefined'&&navigator.mediaSession; if(!ms) return;
    if(mode==='off'||!want){ try{ ms.metadata=null; }catch(e){} try{ ms.playbackState='none'; }catch(e){} return; }
    let title='#thryd', artist='';
    if(mode==='yoki'&&ysong){ title=ysong.title||'yoki'; artist=ysong.artist||'africariyoki'; }
    else if(mode==='lofi'){ const st=lofiSt(); title=st.name; artist='lofi'; }
    else if(mode==='brown'){ title='brown noise'; artist='thryd projector'; }
    else if(isClipMode()&&talkCur){ const em=clipEmoji((TYT.on&&TYT.cur)||talkCur);
      title=(em&&mode==='talking'?em+' ':'')+(talkCur.title||(mode==='rain'?'rain on a roof':'people talking')); artist=talkCur.creator||(talkCur.yt?'YouTube':(mode==='rain'?'Freesound':'Internet Archive')); }
    if(typeof MediaMetadata==='function') ms.metadata=new MediaMetadata({title:title, artist:artist, album:'#thryd projector'});
    const playing=!!(au&&!au.paused);
    try{ ms.playbackState=playing?'playing':'paused'; }catch(e){}
    if(ms.setActionHandler){ ms.setActionHandler('play', ()=>{ wdUserPause=false; if(TYT.on&&TYT.player){ try{ TYT.player.playVideo(); }catch(e){} } if(mode==='brown') brownStart(true); else if(au){ const p=au.play(); if(p&&p.catch)p.catch(()=>{}); } });
      ms.setActionHandler('pause', ()=>{ wdUserPause=true; if(TYT.on&&TYT.player){ try{ TYT.player.pauseVideo(); }catch(e){} } if(mode==='brown') brownStop(); else if(au) try{au.pause();}catch(e){} });
      ms.setActionHandler('nexttrack', ()=>{ nextSound(); });
      ms.setActionHandler('previoustrack', ()=>{ if(au&&mode==='yoki'){ try{au.currentTime=0; const p=au.play(); if(p&&p.catch)p.catch(()=>{}); }catch(e){} } }); }
  }catch(e){} }
function yokiDrop(a){ if(!a) return; try{ a.pause(); if(a.removeAttribute) a.removeAttribute('src'); }catch(e){} if(a===yNext) yNext=null; if(a===yPrev) yPrev=null; }
function yokiClear(){ yFading=false; yNextSong=null; yNextWhy=null; yPrepTok++; if(yNext&&yNext!==au) yokiDrop(yNext); if(yPrev&&yPrev!==au) yokiDrop(yPrev); yNext=null; yPrev=null; }
// ---------- v794 archive sections (Jesuye 30 Dec 2026 10:20 AM ET: "no gaps! the 20s is for how long it should play before the next one") ----------
// Each yoki pick starts at the archive-chosen section (why.play from yoki_dj.js) and plays for the archive-chosen length.
// Then the next song starts right away, with a short crossfade (1 s or less). The lyric the archive steered toward (why.line)
// is used as the start when it falls inside the chosen section (from the song's LRC timing).
// ?yokisections=0 turns this off (songs play in full, as before).
const YSEC_ON=!/(?:^|[?&])yokisections=0(?:&|$)/.test(location.search);
const YSEC_EDGE={intro:[0,0.12], verse:[0.12,0.36], hook:[0.36,0.66], bridge:[0.66,0.85], outro:[0.85,1]};
let yPrevSongForCrowd=null;
function ysecEmit(name, detail){ try{ dispatchEvent(new CustomEvent(name,{detail})); }catch(e){}
  try{ if(LAYER&&parent&&parent!==window) parent.dispatchEvent(new CustomEvent(name,{detail})); }catch(e){} }
function ysecPlan(why){ const p=why&&why.play; return YSEC_ON&&p&&p.section&&YSEC_EDGE[p.section]?p:null; }
function ysecNorm(t){ return String(t||'').toLowerCase().replace(/…$/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim(); }
function ysecLyricAt(el, lyric){ const L=el&&el._ylrc||[]; const want=ysecNorm(lyric); if(!want||want.length<3) return null;
  for(const [t,txt] of L){ const n=ysecNorm(txt); if(n&&(n===want||n.startsWith(want)||want.startsWith(n))) return t; } return null; }
function ysecPlace(el){ const plan=el&&el._yplan; if(!plan||el._yplaced||!el.duration||!isFinite(el.duration)) return;
  const d=+el.duration, [a,b]=YSEC_EDGE[plan.section]; let start=a*d, how='section start';
  const lt=ysecLyricAt(el, plan.lyric);
  if(lt!=null&&lt>=a*d-2&&lt<=b*d){ start=Math.max(a*d, lt-0.6); how='the lyric the archive steered toward'; }
  if(start+plan.seconds>d&&d>plan.seconds){ start=Math.max(0,d-plan.seconds-1); how+=' (moved back so the full '+plan.seconds+'s fits)'; } // v796
  const end=Math.min(d, start+plan.seconds); // v794: play the chosen length, but never past the song's end
  plan.startAt=Math.round(start*10)/10; plan.endAt=Math.round(end*10)/10; plan.startHow=how; plan.playedSeconds=Math.round(end-start);
  el._yplaced=true;
  if(!(el._yresume>1)){ try{ el.currentTime=start; }catch(e){} }
  try{ yokiPaintLyrics(el); }catch(e){}
  ysecEmit('thryd-yoki-section',{id:el._yokiSong&&el._yokiSong.id, plan:{section:plan.section, seconds:plan.playedSeconds, startAt:plan.startAt, loud:!!plan.loud, line:plan.line||''}});
}
function ysecAttach(el, why, resume){ if(!el) return; const plan=ysecPlan(why);
  el._yplan=plan?Object.assign({},plan):null; el._yplaced=false; el._yresume=resume||0; el._yended=false; el._yEndedAt=0;
  const prev=yPrevSongForCrowd;
  yPrevSongForCrowd={id:ysong&&ysong.id, line:(plan&&plan.line)||'', section:plan?plan.section:''};
  if(prev) ysecEmit('thryd-yoki-song-change',{id:ysong&&ysong.id, previous:prev, plan:{section:plan?plan.section:'', line:(plan&&plan.line)||''}});
  if(!plan) return;
  const go=()=>ysecPlace(el);
  if(el.readyState>=1) go(); else el.addEventListener('loadedmetadata', go, {once:true});
  // LRC arrives later: if the steered lyric is found inside the section, move to it once, early in the section
  let tries=0; const t=setInterval(()=>{ tries++; if(tries>20||el!==au||!el._yplan){ clearInterval(t); return; }
    if(!el._yplaced) ysecPlace(el);
    const p=el._yplan; if(!p||p.startHow!=='section start'||!(el._ylrc&&el._ylrc.length)) return;
    const lt=ysecLyricAt(el,p.lyric); if(lt==null){ clearInterval(t); return; }
    if(el._yresume>1||(+el.currentTime||0)>p.startAt+4){ clearInterval(t); return; }
    el._yplaced=false; ysecPlace(el); clearInterval(t); }, 500);
}
// ---------- v795: every Yoki song fades in and out over 2-2.8 s (Jesuye 30 Dec 2026 10:28 AM ET: "and keep the fading in and out") ----------
function yokiFadeDraw(){ let r=Math.random(); try{ const u=new Uint32Array(1); crypto.getRandomValues(u); r=u[0]/4294967296; }catch(e){}
 return Math.round((2+0.8*r)*100)/100; }
function yokiFadeTarget(){ try{ if(SPEECH&&window.speechSynthesis&&speechSynthesis.speaking) return bedDuck(); }catch(e){} return YOKI.vol; }
function yokiCancelFade(a){ if(!a) return; if(a._yFadeTimer){ clearInterval(a._yFadeTimer); a._yFadeTimer=0; } a._yFadingIn=false; }
function yokiFadeIn(a){ if(!a) return; yokiCancelFade(a);
 const secs=yokiFadeDraw(), src=a.getAttribute&&a.getAttribute('src');
 let t0=0, began=Date.now();
 a._yFadingIn=true;
 try{ a.volume=QUIET; }catch(e){}
 a._yFadeTimer=(window.LH?LH.keep:setInterval)(()=>{
   if(a!==au||mode!=='yoki'||!want||(a.getAttribute&&a.getAttribute('src'))!==src){ yokiCancelFade(a); return; }
   if(!t0){
     if(a.paused||a.readyState<2){ if(Date.now()-began>15000){ try{ a.volume=yokiFadeTarget(); }catch(e){} yokiCancelFade(a); } return; }
     t0=Date.now();
   }
   const k=Math.min(1,(Date.now()-t0)/(secs*1000)), to=yokiFadeTarget();
   try{ a.volume=Math.max(QUIET,QUIET+(to-QUIET)*k); }catch(e){}
   if(k>=1) yokiCancelFade(a);
 },50);
}
function ysecNext(el){
  if(!el||el._yended) return;
  el._yended=true; el._yEndedAt=Date.now();
  const ct=+el.currentTime||0, plan=el._yplan||{};
  const fade=plan.fade||yokiFadeDraw();
  el._early=true;
  if(el.ended||!yokiPlaying()) return commitNext(false,{fadeIn:true,sectionFade:fade});
  // Hidden tabs also overlap when the next song is already preloaded; otherwise keep the background-safe same-element path.
  if(document.hidden&&!(yNext&&yNextSong&&yNext._yokiId===yNextSong.id)) return commitNext(false);
  return commitNext(false,{sectionFade:fade,hiddenOverlap:document.hidden});
}
function ysecCheck(el){ const plan=el&&el._yplan; if(!plan||el!==au||yFading) return;
  if(!el._yplaced) ysecPlace(el);
  if(!plan.endAt) return;
  // If a transition could not start, let a later check try again.
  if(el._yended){ if(Date.now()-el._yEndedAt<6000) return; el._yended=false; }
  const ct=+el.currentTime||0;
  const remaining=plan.endAt-ct;
  if(!plan.fade) plan.fade=yokiFadeDraw();
  // Start a little early when the section ends with the audio file, leaving time for the next song to load.
  const atFileEnd=isFinite(+el.duration)&&(+el.duration-plan.endAt)<1;
  const lead=plan.fade+(atFileEnd?0.6:0);
  if(remaining<=lead && (!el.paused||el.ended) && (ct>=plan.startAt-1||el.ended)) ysecNext(el);
}
function yokiLeft(el){ const a=el||au; if(!a) return Infinity; const d=+a.duration; if(!isFinite(d)||d<=0) return Infinity; return d-(+a.currentTime||0); }
function yokiPlaying(){ return !!(au&&!au.ended&&!au.paused&&(au.src||(au.getAttribute&&au.getAttribute('src')))&&(+au.currentTime||0)>0.2); }
function resolveNext(){ if(yNextSong&&ylist&&ylist.some(x=>x.id===yNextSong.id)&&yNextSong!==ysong) return Promise.resolve({s:yNextSong, why:yNextWhy});
  const tok=++yPrepTok, dj=YDJ(), avoid=ysong&&ysong.id;
  const go=r=>{ if(tok!==yPrepTok||!want||mode!=='yoki') return null; addSingreality(); const s=r&&ylist.find(x=>x.id===r.id&&x.id!==avoid); yNextSong=s||pick(); yNextWhy=s?r.why:null; if(yNextSong&&yNextSong===ysong) yNextSong=pick(); return yNextSong?{s:yNextSong, why:yNextWhy}:null; };
  if(!dj) return Promise.resolve(go(null));
  addSingreality();
  return Promise.race([dj.next(id=>{addSingreality();return ylist.some(x=>x.id===id)&&id!==avoid;}), new Promise(res=>setTimeout(()=>res(null),6000))]).catch(()=>null).then(go); }
function preloadNext(){ return resolveNext().then(r=>{ if(!r||!r.s||!want||mode!=='yoki') return r;
    if(yNext&&yNext._yokiId===r.s.id) return r;
    if(yNext&&yNext!==au) yokiDrop(yNext);
    const a=new Audio(); a.preload='auto'; a._yokiId=r.s.id; a.src=r.s.audio; a.volume=QUIET; try{ a.muted=false; a.load(); }catch(e){}
    yNext=wireMedia(a); if(document.body&&document.body.appendChild&&!a.parentNode) document.body.appendChild(a); return r; }); }
function armNext(){ if(mode!=='yoki'||!want) return; if(yNextSong){ if(!yNext) preloadNext(); return; } resolveNext().then(()=>{ if(want&&mode==='yoki') preloadNext(); }); }
function yokiFadeSecs(el, hard){ if(hard) return YOKI.skipFade;
  const d=el&&isFinite(+el.duration)&&+el.duration>0?+el.duration:0;
  const left=yokiLeft(el), cap=d>0?Math.max(YOKI.skipFade,Math.min(YOKI.fade,d*0.35)):YOKI.fade;
  if(isFinite(left)&&left>0&&left<1e8) return Math.max(1.2, Math.min(cap, Math.max(0.8,left-0.05)));
  return cap; }
function warmNext(){ if(!yNext||!(yNext.src||(yNext.getAttribute&&yNext.getAttribute('src')))||!yNext.paused) return;
  try{ yNext.muted=false; if(!(+yNext.volume>=QUIET)) yNext.volume=QUIET; }catch(e){}
  try{ const p=yNext.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
// v681: equal-power bleed that starts the outgoing fade immediately, even if incoming.play() has not resolved yet
function yokiBleedLegacy(old, incoming, to, secs, done){ const t0=Date.now(); const startOut=old?+(old.volume||0):0, startIn=+(incoming.volume||0);
  let id=0, fin=false, force=false;
  const step=()=>{ const k=force?1:Math.min(1,(Date.now()-t0)/(secs*1000||1)); const kin=Math.sin(k*Math.PI/2), kout=Math.cos(k*Math.PI/2);
    try{ if(old&&old!==incoming) old.volume=Math.max(0,Math.min(1,startOut*kout)); }catch(e){}
    try{ incoming.volume=Math.max(0,Math.min(1,startIn+(to-startIn)*kin)); }catch(e){}
    try{ yokiPaintLyrics(); }catch(e){}
    if(k<1||fin) return; fin=true; if(talkFadeCur&&talkFadeCur.step===step) talkFadeCur=null; if(id){ clearInterval(id); id=0; } if(done) done(); };
  talkFadeCur={step, finish:()=>{ if(fin) return; force=true; step(); }};
  step(); if(fin) return; id=(window.LH?LH.keep:setInterval)(step,80); }
function yokiBleed(old, incoming, to, secs, done){
  if(!YSEC_ON) return yokiBleedLegacy(old,incoming,to,secs,done);
  if(talkFadeCur&&talkFadeCur.y795){ try{ talkFadeCur.cancel(); }catch(e){} }
  yokiCancelFade(incoming); yokiCancelFade(old);
  const hasOld=!!(old&&old!==incoming), startOut=hasOld?+(old.volume||0):0, startIn=Math.min(+(incoming.volume||0)||QUIET,QUIET);
  const waited=Date.now();
  let t0=0,id=0,fin=false,force=false;
  incoming._yFadingIn=true;
  if(hasOld) old._yFadingIn=true;
  try{ incoming.volume=startIn; }catch(e){}
  const step=()=>{ if(fin) return;
    // Hold the outgoing song at full level until the incoming song is actually playing, so there is no silent moment.
    if(!t0){
      const ready=!incoming.paused&&incoming.readyState>=2&&!incoming.seeking;
      if(ready||force||Date.now()-waited>1800) t0=Date.now();
    }
    const k=force?1:(t0?Math.min(1,(Date.now()-t0)/(secs*1000)):0);
    const target=to===YOKI.vol?yokiFadeTarget():to;
    const duck=to>0?target/to:1;
    const kin=Math.sin(k*Math.PI/2), kout=Math.cos(k*Math.PI/2);
    try{ if(hasOld){ const base=duck<1?Math.min(startOut,target):startOut; old.volume=Math.max(0,Math.min(1,base*kout)); } }catch(e){}
    try{ incoming.volume=Math.max(0,Math.min(1,startIn+(target-startIn)*kin)); }catch(e){}
    try{ yokiPaintLyrics(); }catch(e){}
    if(k<1) return;
    fin=true; incoming._yFadingIn=false; if(hasOld) old._yFadingIn=false;
    if(talkFadeCur&&talkFadeCur.step===step) talkFadeCur=null;
    if(id){ clearInterval(id); id=0; }
    if(done) done();
  };
  talkFadeCur={y795:true,step,finish:()=>{ if(fin) return; force=true; step(); },
    cancel:()=>{ fin=true; incoming._yFadingIn=false; if(hasOld) old._yFadingIn=false; if(id) clearInterval(id); id=0; }};
  step(); if(fin) return; id=(window.LH?LH.keep:setInterval)(step,50);
}
function yokiAdoptSync(s, why){ // v680: same already-playing element, no second Audio, no awaited fetch — safe while hidden
  s=s||yNextSong; if(why===undefined) why=yNextWhy; if(!s||!s.audio||!want||mode!=='yoki') return false;
  const a=mkAudio(); yFading=false;
  if(yNext&&yNext!==a) yokiDrop(yNext); if(yPrev&&yPrev!==a) yokiDrop(yPrev); yNext=null; yPrev=null;
  ysong=s; yNextSong=null; yNextWhy=null; a._yokiSong=s; loadLrc(ysong, a); if(lyr){lyr.textContent=''; lyr.className='off'; lyr.style.opacity='';} ysecAttach(a, why, 0);
  try{ a.preload='auto'; a.muted=false; }catch(e){} a.volume=YOKI.vol; a._early=false; a.src=s.audio; if(YSEC_ON) yokiFadeIn(a);
  setCredit(); setSession();
  try{ const p=a.play(); if(p&&p.then) p.then(()=>{ if(!want||mode!=='yoki') return; waitTap=false; muted=false; show(); setCredit(); savePos(); setSession(); const dj=YDJ(); if(why&&dj&&dj.showWhy) dj.showWhy(why); armNext(); }).catch(e=>played(e,false)); }
  catch(e){ played(e,false); return false; }
  waitTap=false; muted=false; show(); armNext(); return true; }
function yokiOnHide(){ if(mode!=='yoki'||!want) return;
  // v681: if a bleed is already running, finish it and KEEP the incoming song. Reverting to the ending current
  // track (v680) made a mid-fade hide into a hard cut at ended. Do not start a second element while hidden.
  if(yFading){ if(talkFadeCur){ try{ talkFadeCur.finish(); }catch(e){} }
    if(yPrev&&yPrev!==au) yokiDrop(yPrev); yPrev=null; yFading=false;
    try{ if(au){ au.muted=false; au.volume=YOKI.vol; } }catch(e){}
    if(au&&au.paused&&!au.ended&&!wdUserPause){ try{ const p=au.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
    setCredit(); setSession(); }
  armNext(); }
// Newly dropped #thryd.singreality tracks become playable without reloading the projector.
function addSingreality(){ const dj=YDJ(); if(!ylist||!dj||!dj.singrealityTracks) return;
  for(const t of dj.singrealityTracks()) if(t&&t.id&&/^https:\/\//.test(String(t.audio||''))&&!ylist.some(x=>x.id===t.id)) ylist.push(Object.assign({},t,{source:'singreality'})); }
// The next song is prepared early for background playback. Near the end, redraw that prepared pick once
// if an agenda moved in the meantime, so the newest seats and world updates reach the very next song.
let yRefresh=null;
function refreshPreparedNext(left){
  const dj=YDJ(); if(!dj||!dj.changedSincePrepared||yRefresh||!yNextSong||!ysong||!isFinite(left)) return;
  const current=ysong, prepared=yNextSong, preparedWhy=yNextWhy;
  if(left>YOKI.prep+8){current._yokiRefreshed=false;return;}
  if(current._yokiRefreshed||left<=YOKI.preEnd+7) return;
  current._yokiRefreshed=true;
  const token=yPrepTok;
  yRefresh=Promise.resolve().then(()=>Promise.race([dj.changedSincePrepared(),new Promise(res=>setTimeout(()=>res(false),2500))])).then(changed=>{
    if(!changed||token!==yPrepTok||ysong!==current||yNextSong!==prepared||yFading||!want||mode!=='yoki') return;
    if(yokiLeft()<YOKI.preEnd+2) return;
    // Keep the old prepared song if the replacement fails.
    const accept=id=>{addSingreality();return ylist.some(x=>x.id===id)&&id!==current.id;};
    dj.discardPrepared&&dj.discardPrepared(prepared.id,preparedWhy);
    return preloadReplacement(dj,accept,current,prepared,preparedWhy,token);
  }).catch(()=>{}).finally(()=>{yRefresh=null;});
}
function preloadReplacement(dj,accept,current,prepared,preparedWhy,token){
  return dj.next(accept).then(r=>{
    addSingreality();
    if(token!==yPrepTok||ysong!==current||yNextSong!==prepared||yFading||!want||mode!=='yoki'){
      if(r&&dj.discardPrepared)dj.discardPrepared(r.id,r.why);
      // The prepared song may already have started because the listener skipped ahead.
      if(ysong===prepared&&dj.restorePrepared)dj.restorePrepared(prepared.id,preparedWhy);
      return;
    }
    const s=r&&ylist.find(x=>x.id===r.id&&x.id!==current.id);
    if(!s){ if(dj.restorePrepared)dj.restorePrepared(prepared.id,preparedWhy); return; }
    if(yNext&&yNext!==au)yokiDrop(yNext);
    yNext=null;yNextSong=s;yNextWhy=r.why;
    return preloadNext();
  }).catch(()=>{if(ysong===current&&yNextSong===prepared&&dj.restorePrepared)dj.restorePrepared(prepared.id,preparedWhy);});
}
function yokiEarly(el){ if(mode!=='yoki'||!want||waitTap||yFading||!el||el!==au) return;
  if(el._yplan){ ysecCheck(el); if(el._yended||el!==au) return;
    armNext();
    const pl=el._yplan; if(pl.endAt){ const left=pl.endAt-(+el.currentTime||0); if(left<=YOKI.prep&&(!yNextSong||!yNext)) preloadNext(); }
    return; }
  armNext();
  const left=yokiLeft(el); const known=left<1e8;
  refreshPreparedNext(left);
  if(known&&left<=YOKI.prep){ if(!yNextSong||!yNext) preloadNext();
    if(!document.hidden&&yNext&&left<=YOKI.preEnd+(YOKI.warm||3)&&left>YOKI.preEnd+0.35) warmNext(); }
  if(document.hidden){ // v680: no second-element bleed while hidden; ended will swap src on this element
    if(known&&left<=0.35&&left>0&&yNextSong&&!el._early){ el._early=true; yokiAdoptSync(yNextSong, yNextWhy); }
    return; }
  if(!known) return; // duration unknown (stream / no metadata): fade-in on ended instead
  if(left<=YOKI.preEnd+0.35&&left>0.05){ if(el._early) return; el._early=true; commitNext(false); } }
let yHiddenOverlap=false;
function commitNext(hard, opts){ if(!ylist||!ylist.length) return start(false);
  if(yFading&&!hard) return; if(hard&&yFading){ yokiClear(); yFading=false; }
  const visible=!document.hidden, playing=yokiPlaying(), fadeInOnly=!!(opts&&opts.fadeIn)&&!playing;
  // only bleed when a song is already playing (or fade-in after ended). a fresh start must use the existing element.
  const fade=(visible||(opts&&opts.hiddenOverlap))&&(playing||fadeInOnly)?(YSEC_ON?(opts&&opts.sectionFade?Math.max(1.5,Math.min(3,opts.sectionFade)):yokiFadeDraw()):(hard?YOKI.skipFade:fadeInOnly?Math.min(4,YOKI.fade):yokiFadeSecs(au,hard))):0;
  if(fade>0&&document.hidden){ yHiddenOverlap=true; } else yHiddenOverlap=false;
  if(!(fade>0)){ if(yNextSong&&yokiAdoptSync(yNextSong, yNextWhy)) return; return resolveNext().then(r=>{ if(!want||mode!=='yoki'||!r||!r.s) return; yokiAdoptSync(r.s, r.why); }); }
  return resolveNext().then(r=>{ if(!want||mode!=='yoki'||!r||!r.s) return; return startIncoming(r.s, r.why, fade, fadeInOnly); }); }
function startIncoming(s, why, fade, fadeInOnly){ if(!s) return;
  const cut=()=>{ yFading=false; yPrev=null; return yokiAdoptSync(s, why)||playSong(s, why); };
  if(!(fade>0)||(document.hidden&&!yHiddenOverlap)) return cut();
  if(!yokiPlaying()&&!fadeInOnly) return cut();
  let incoming=(yNext&&yNext._yokiId===s.id)?yNext:null;
  if(!incoming){ incoming=new Audio(); incoming.preload='auto'; incoming._yokiId=s.id; incoming.src=s.audio; }
  if(YSEC_ON||!(+incoming.volume>0)) incoming.volume=QUIET; try{ incoming.muted=false; }catch(e){}
  wireMedia(incoming); if(document.body&&document.body.appendChild&&!incoming.parentNode) document.body.appendChild(incoming);
  const tok=++ytok; yFading=true;
  const old=au; if(old){ old._yokiSong=old._yokiSong||ysong; if(!(old._ylrc&&old._ylrc.length)&&ylrc&&ylrc.length) old._ylrc=ylrc; }
  ysong=s; yNextSong=null; yNext=null; yNextWhy=null; loadLrc(s, incoming); ysecAttach(incoming, why, 0);
  yPrev=(old&&old!==incoming)?old:null; au=incoming; au.id='lofi'; incoming._yokiSong=s; incoming._early=false;
  try{ yokiPaintLyrics(); }catch(e){}
  setCredit(); setSession(); savePos(); waitTap=false; muted=false; show(); const dj=YDJ(); if(why&&dj&&dj.showWhy) dj.showWhy(why);
  // start the outgoing fade NOW — do not wait for incoming.play() (that wait was why the current song often ended cold)
  yokiBleed((fadeInOnly||!old||old===incoming)?null:old, incoming, YOKI.vol, fade, ()=>{ if(tok!==ytok) return; yFading=false;
    if(yPrev&&yPrev!==incoming){ yokiDrop(yPrev); } yPrev=null; setSession(); });
  let p; try{p=incoming.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{ if(tok!==ytok||!want||mode!=='yoki'){ try{incoming.pause();}catch(e){} return; }
    waitTap=false; muted=false; show(); setCredit(); savePos(); setSession();
  }).catch(e=>{ yFading=false; if(talkFadeCur){ try{ talkFadeCur.finish(); }catch(x){} }
    if(incoming&&incoming!==old) yokiDrop(incoming);
    if(old) au=old; yPrev=null; try{ yokiPaintLyrics(au); }catch(x){}
    if(e&&e.name==='NotAllowedError'){ if(au&&tok===ytok) return playSong(s, why); return played(e,false); }
    return playSong(s, why); }); }
function nextSong(hard, opts){ if(!ylist||!ylist.length) return start(false); return commitNext(!!hard, opts); }
function playSong(s, why){ if(!s) return; ysong=s; yNextSong=null; yNextWhy=null; if(yNext&&yNext!==au) yokiDrop(yNext); yFading=false;
  const a=mkAudio(); a.src=ysong.audio; a.volume=YOKI.vol; if(YSEC_ON) yokiFadeIn(a); a._early=false; a._yokiSong=s; loadLrc(ysong, a); if(lyr){lyr.textContent=''; lyr.className='off';} try{ a.muted=false; a.preload='auto'; }catch(e){} setCredit(); setSession();
  const saved=peekPos(), t=(saved&&saved.id===ysong.id)?(+saved.t||0):0;
  ysecAttach(a, why, t);
  const apply=()=>{ if(t>1){ try{ a.currentTime=t; }catch(e){} } try{ yokiPaintLyrics(a); }catch(e){} };
  if(a.readyState>=1) apply(); else if(a.addEventListener) a.addEventListener('loadedmetadata', apply, {once:true});
  let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{waitTap=false; muted=false; show(); setCredit(); apply(); savePos(); setSession(); const dj=YDJ(); if(why&&dj&&dj.showWhy) dj.showWhy(why); armNext(); }).catch(e=>played(e,false)); }
if(window.thrydYokiDJ) window.thrydYokiDJ.onShift=()=>{ if(document.hidden) return; if(mode==='yoki'&&want&&!waitTap&&au&&au.currentTime>25) nextSong(true); };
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
// v677 (Jesuye 4 Dec 2026 "I hear individual voices - i want only group or crowd noises"): people talking plays group / crowd noise ONLY.
// Any entry whose title, place or creator names a single voice (interview, speech, talk, conversation, podcast, sermon, lecture,
// narration, vlog, story, radio ...) is dropped at load time, in addition to the curated, audio-checked lists. "people talking" /
// "crowd talking" phrasing is a crowd label and stays. Rain is untouched.
const SINGLE_VOICE=/interview|speech|speaker|\btalks?\b|\btalk(ed|er|ing)\b|conversation|podcast|sermon|lecture|narrat|vlog|\bstor(y|ies)\b|radio|announce|preach|monologue|audiobook|commentary|call(s|ing)? out|hawk|\bsays?\b|speaking/i;
const CROWD_TALK_OK=/\b(people|crowds?|everyone|voices|folks|persons|guests|diners)( are| were)? (talking|chatting)\b|\btalking and laughing\b|\bpeople talking\b/gi;
function crowdOnly(x){ const t=[x&&x.title,x&&x.place,x&&x.creator].map(v=>String(v||'').replace(CROWD_TALK_OK,' ')).join(' | '); return !SINGLE_VOICE.test(t); }
function loadTalk(m=mode){ const key=m==='rain'?'rain':'talking', cfg=clipCfg(key);
  if(talkLists[key]&&talkLists[key].length) return Promise.resolve(talkLists[key]);
  return fetch(cfg.listUrl,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no list'))).then(d=>{
    const list=(d&&Array.isArray(d.clips))?d.clips:(Array.isArray(d)?d:[]);
    const ok=list.filter(x=>x&&x.url&&x.id&&(key==='rain'||crowdOnly(x))); if(!ok.length) throw new Error('empty'); talkLists[key]=ok; return ok; }); }
function talkSearchFallback(m=mode){ const key=m==='rain'?'rain':'talking', cfg=clipCfg(key);
  if(key==='rain') return Promise.reject(new Error('rain never uses the Internet Archive')); // v674
  return Promise.reject(new Error('no live search: only the curated, audio-checked crowd pool plays')); // v677: the live Internet Archive search could surface single voices
  return fetch(cfg.search,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no search'))).then(d=>{
  const docs=(((d||{}).response)||{}).docs||[];
  const ids=[]; for(let i=0;i<docs.length;i++){ const x=docs[i]||{}, id=x.identifier||x.id; if(id&&okLicense(x.licenseurl||'', x.title||'')) ids.push(id); }
  const take=ids.slice(0,12);
  return Promise.all(take.map(id=>fetch('https://archive.org/metadata/'+encodeURIComponent(id),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(md=>{
    if(!md) return null; const meta=md.metadata||{};
    if(!okLicense(meta.licenseurl||meta.license||'', meta.license||'')) return null;
    const mp3=talkPickMp3(md); if(!mp3||!mp3.name) return null;
    if(key==='rain'){ const tt=String(meta.title||''); if(!/rain|storm|regen|pluie|lluvia|thunder|shower|drizzle|downpour/i.test(tt)||/radio|music|song|podcast|orchestra|remix|band\b/i.test(tt)||(mp3.len&&mp3.len<(RAIN.minLen||60))) return null; }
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
// v674: true random shuffle for rain. A deck is a fresh Fisher-Yates shuffle (crypto.getRandomValues when available, Math.random otherwise) of the
// whole verified list; every track is equally likely, draws pop the deck, and a spent deck is reshuffled (never starting with the track just played).
// Decks are dropped every time rain is (re)started, so a reload / off -> rain / rotation / skip never replays an order.
const RD={direct:null, yt:null, local:null};
const QUIET=0.01; // v675: the floor for any playing element: Chrome Android pauses background media whose effective volume is exactly 0 (muted included)
let VOLOK=null; function volOk(){ if(VOLOK===null){ try{ const t=new Audio(); t.volume=.5; VOLOK=Math.abs(t.volume-.5)<.01; }catch(e){ VOLOK=true; } } return VOLOK; } // iOS keeps volume read-only: only there the shadow stays muted
function coarse(){ try{ return !!(window.matchMedia&&matchMedia('(pointer:coarse)').matches); }catch(e){ return false; } }
const isLocalClip=c=>!!(c&&c.url&&!/^https?:\/\//i.test(c.url));
function shadowSet(a){ if(!a) return; a._shadow=true; try{ if(volOk()){ a.muted=false; a.volume=QUIET; } else { a.muted=true; a.volume=bedVol(); } }catch(e){} }
function rainLocalNow(){ return mode==='rain'&&(coarse()||document.hidden||TYT.on||!!TYT.pending||ytAllowed()); } // bundled same-origin clips whenever the sound may end up in the background
function rnd(){ try{ if(window.crypto&&crypto.getRandomValues){ const u=new Uint32Array(1); crypto.getRandomValues(u); return u[0]/4294967296; } }catch(e){} return Math.random(); }
function shuffled(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); const t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
function deckPick(name, list, idf, okf, avoid){
  for(let pass=0;pass<2;pass++){
    if(!RD[name]||!RD[name].length){ RD[name]=shuffled(list.filter(okf)); const d=RD[name];
      if(avoid&&d.length>1&&idf(d[d.length-1])===avoid){ const j=Math.floor(rnd()*(d.length-1)); const t=d[d.length-1]; d[d.length-1]=d[j]; d[j]=t; } }
    const d=RD[name]; while(d.length){ const x=d.pop(); if(okf(x)) return x; } RD[name]=null; }
  return null; }
function talkPick(){ const key=mode==='rain'?'rain':'talking', cfg=clipCfg(key), list=talkLists[key]||[]; if(!list.length) return null;
  if(key==='rain'){ const cur=talkCur&&talkCur.id; const loc=rainLocalNow()&&list.some(isLocalClip); const dn=loc?'local':'direct', okf=loc?(x=>isLocalClip(x)&&talkUsable(x)):talkUsable;
    let c=deckPick(dn,list,x=>x.id,okf,cur);
    if(!c&&(talkBad.size||Object.keys(talkSlow).length)){ talkBad.clear(); talkSlow={}; RD.direct=null; RD.local=null; c=deckPick(dn,list,x=>x.id,okf,cur); }
    return c; }
  const rec=talkRecents[key]||(talkRecents[key]=[]);
  const usable=()=>{ const recent=rec.slice(-cfg.recentN); const cur=talkCur&&talkCur.id;
    let pool=list.filter(c=>talkUsable(c)&&recent.indexOf(c.id)<0&&c.id!==cur); if(!pool.length) pool=list.filter(c=>talkUsable(c)&&c.id!==cur);
    if(!pool.length) pool=list.filter(talkUsable); return pool; };
  let pool=usable();
  if(!pool.length&&(talkBad.size||Object.keys(talkSlow).length)){ talkBad.clear(); talkSlow={}; pool=usable(); }
  if(!pool.length) return null;
  let i=Math.floor(Math.random()*pool.length);
  const clip=pool[i];
  rec.push(clip.id); if(rec.length>cfg.recentN) talkRecents[key]=rec.slice(-cfg.recentN);
  return clip; }
function talkOffset(clip, audio){ const cfg=clipCfg(), intro=+cfg.intro||0, tail=+cfg.tail||50, len=+(clip&&clip.length)||+(audio&&audio.duration)||0; if(!(len>50)) return 0;
  if(intro){ const hi=len-Math.min(tail,len*.5); if(hi>intro+10) return intro+rnd()*(hi-intro); return len>intro+30?intro:0; } // v674: random in-point inside every direct rain clip (crypto RNG), short clips keep >= half to play // v673 rain: always start past the quiet intro, leaving at least `tail` s to play
  const max=len-50; return max>0?Math.random()*max:0; }
function talkClearHold(){ if(talkHold){clearTimeout(talkHold); talkHold=0;} talkHoldUntil=0; }
function talkClearWatch(){ if(talkWatch){clearTimeout(talkWatch); talkWatch=0;} }
function talkArmHold(){ talkClearHold(); const tok=talkTok;
  const ms=(clipCfg().minHold+Math.random()*(clipCfg().maxHold-clipCfg().minHold))*1000*(TYT.on?3:1);
  talkHoldUntil=Date.now()+ms;
  talkHold=setTimeout(()=>{talkHold=0; if(tok===talkTok&&want&&isClipMode()){ talkNext(false);} }, ms); }
function talkMarkSlow(clip, a){ const u=(clip&&clip.url)||(a&&a.src)||''; if(u) talkSlow[u]=Date.now()+10*60*1000; talkFails++; talkBurst++; } // slow/hung (not 404): rest the clip for 10 min instead of banning it
function talkMarkBad(clip, a){ const u=(clip&&clip.url)||(a&&a.src)||''; if(u) talkBad.add(u); talkFails++; talkBurst++; }
function talkOnHeard(el){ if(!isClipMode()||!el) return; talkFails=0; talkBurst=0; RC.heardAt=Date.now(); talkClearWatch(); if(!talkHold) talkArmHold(); talkArmNext(); rainEarly(el); talkEarly(el); }
// v673: rain starts its next crossfade `preEnd` s before the clip ends, so the equal-power fade finishes exactly at the end (no seam). Visible tab only
// (a hidden tab has no crossfade; its `ended` handler swaps and the Web Audio cushion bridges the gap).
function rainEarly(el){ return talkEarly(el); }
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
function talkFadeSecs(el, hard){ const cfg=clipCfg(); if(hard) return cfg.skipFade||2;
  const d=el&&isFinite(+el.duration)&&+el.duration>0?+el.duration:0;
  const left=d>0?d-(+el.currentTime||0):Infinity;
  const cap=d>0?Math.max(cfg.skipFade||2,Math.min(cfg.fade,d*0.35)):cfg.fade;
  if(isFinite(left)&&left>0&&left<1e8) return Math.max(1.2, Math.min(cap, Math.max(0.8,left-0.05)));
  return cap; }
function talkFade(incoming, to, secs, done, fromEl){ const from=fromEl!==undefined?fromEl:au; const t0=Date.now(); talkFadeAt=t0;
  const startIn=+(incoming.volume||0), startOut=from?+(from.volume||0):0; let id=0, fin=false, force=false;
  const ep=mode==='rain'||mode==='yoki'||mode==='talking'; // v750: equal-power (sin/cos) crossfade for talking, rain, and yoki
  const step=()=>{ const k=force?1:Math.min(1, (Date.now()-t0)/(secs*1000||1)); const kin=ep?Math.sin(k*Math.PI/2):k, kout=ep?Math.cos(k*Math.PI/2):1-k;
    try{ incoming.volume=Math.max(0,Math.min(1,startIn+(to-startIn)*kin)); if(from&&from!==incoming) from.volume=Math.max(0,Math.min(1,startOut*kout)); }catch(e){}
    if(k<1||fin) return; fin=true; if(talkFadeCur&&talkFadeCur.step===step) talkFadeCur=null; if(id){ clearInterval(id); id=0; } if(done) done(); };
  talkFadeCur={step, finish:()=>{ if(fin) return; force=true; step(); }}; // v675: a hidden page finishes a running crossfade synchronously
  step(); if(fin) return; id=(window.LH?LH.keep:setInterval)(step,100); }
function talkBindDead(a, clip){ if(!a||!a.addEventListener||a._talkDead) return a; a._talkDead=true;
  a.addEventListener('stalled',()=>{ if(a!==au) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('waiting',()=>{ if(a!==au) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('abort',()=>{ if(a!==au||talkHanding) return; if(isClipMode()&&want&&!waitTap) talkArmStallWatch(clip||talkCur,a,talkTok); });
  a.addEventListener('error',()=>{ if(a!==au) return; if(isClipMode()&&want&&!waitTap){ talkMarkBad(clip||talkCur,a); talkNext(true);} });
  a.addEventListener('timeupdate',()=>{ if(!isClipMode()) return; if(talkFadeCur&&(a===au||a===talkPrev)){ try{ talkFadeCur.step(); }catch(e){} } if(a!==au) return; talkOnHeard(a); talkEarly(a); });
  a.addEventListener('playing',()=>{ if(a!==au) return; if(isClipMode()){ talkFails=0; talkBurst=0; } });
  return a; }
function talkWire(a){ if(!a||a._talkWired) return a; a._talkWired=true; a.id='lofi';
  if(a.addEventListener){
    a.addEventListener('playing',()=>{ if(a!==au) return; tries=0; talkFails=0; talkBurst=0; if(want){muted=false; show(); setCredit();}});
    a.addEventListener('ended',()=>{ if(a!==au||!want||waitTap) return; if(TYT.on&&isClipMode()) return ytShadowNext(); if(isClipMode()){ if(document.hidden){ if(talkAdoptSync(null,'hidden ended')) return; } talkNext(false); } });
    a.addEventListener('error',()=>{ if(a!==au||!want||waitTap) return; if(TYT.on&&isClipMode()){ talkMarkBad(TYT.shadow,a); return ytShadowNext(); } if(isClipMode()){ talkMarkBad(talkCur,a); talkNext(true);} });
    a.addEventListener('playing',()=>{ if(a!==au) return; setSession(); });
    a.addEventListener('pause',()=>{ if(a!==au) return; if(!talkHanding&&!(document.hidden&&want&&isClipMode()&&!wdUserPause)) setSession(); });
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
function talkPlay(fromTap){ const tok=++talkTok; const go=()=>{
    if(document.hidden&&au){ talkAdoptSync(null,'hidden play'); return; }
    const clip=talkPick();
    if(!clip) return talkSearchFallback().then(()=>want&&isClipMode()?talkPlay(fromTap):null).catch(()=>retry());
    if(talkBurst>=(clipCfg().burst||12)) return talkAfterBurst(()=>talkPlay(fromTap));
    talkCur=clip; const a=mkAudio(); a.loop=true; wdTrackEl(a); a._wdPlaying=false; a.src=clip.url;
    const ytFirst=mode==='rain'&&ytAllowed(); try{ a.muted=false; a._shadow=false; }catch(e){}
    const vol=ytFirst?QUIET:(typeof requestAnimationFrame==='function')?(mode==='rain'?QUIET:0):bedVol(); a.volume=vol; if(ytFirst) shadowSet(a); // v675: shadow = quiet (0.01), never muted/0; rain never starts at exactly 0 either
    const apply=()=>{ const t=talkOffset(clip,a); if(t>0){ try{a.currentTime=t;}catch(e){} } };
    if(a.readyState>=1) apply(); else if(a.addEventListener) a.addEventListener('loadedmetadata', apply, {once:true});
    talkArmPlayWatch(clip,a,tok);
    let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
    return Promise.resolve(p).then(()=>{ if(tok!==talkTok||!want||!isClipMode()) return; waitTap=false; muted=false; show(); setCredit(); setSession();
      talkArmStartWatch(clip,a,tok); talkArmNext();
      if(ytFirst&&mode==='rain'&&!document.hidden){ shadowSet(a); return ytStart(tok,false); }
      try{ a.muted=false; a._shadow=false; }catch(e){}
      if(typeof requestAnimationFrame==='function') talkFade(a, bedVol(), clipCfg().firstFade||clipCfg().fade); }).catch(e=>{
      if(e&&e.name==='NotAllowedError') return played(e,fromTap);
      talkMarkBad(clip,a); return talkNext(true); }); };
  return go(); }
function talkDirectOk(c){ return !!(c&&talkUsable(c)&&c.url&&!c.yt&&!c.embed); } // hidden play: direct <audio> only (no YouTube / iframe / embed)
function talkPark(el){ if(!el||el===au) return;
  try{ el.pause(); el.loop=false; el._early=false; }catch(e){}
  if(!talkSpare&&el!==talkPre){ talkSpare=el; return; }
  if(el!==talkSpare){ try{ if(el.removeAttribute) el.removeAttribute('src'); }catch(e){} } }
function talkDropPre(){ if(talkPre&&talkPre!==au) talkPark(talkPre); talkPre=null; }
function talkArmNext(){ if(!want||!isClipMode()||TYT.on||TYT.pending) return; if(!talkNextClip||!talkDirectOk(talkNextClip)){ talkNextClip=talkPick(); } }
function talkPreload(){ if(!want||!isClipMode()||TYT.on||TYT.pending) return;
  talkArmNext(); const clip=talkNextClip; if(!clip||!clip.url) return;
  if(talkPre&&talkPre._clipUrl===clip.url) return;
  talkDropPre();
  const a=(talkSpare&&talkSpare!==au)?talkSpare:new Audio(); if(a===talkSpare) talkSpare=null;
  a.preload='auto'; a.loop=true; a._clipUrl=clip.url; a._early=false; a.src=clip.url; a.volume=QUIET; try{ a.muted=false; }catch(e){}
  const off=()=>{ const t=talkOffset(clip,a); if(t>0){ try{ a.currentTime=t; }catch(e){} } };
  if(a.readyState>=1) off(); else if(a.addEventListener) a.addEventListener('loadedmetadata', off, {once:true});
  try{ a.load(); }catch(e){}
  talkPre=a; if(document.body&&document.body.appendChild&&!a.parentNode) document.body.appendChild(a); }
function talkWarm(){ if(!talkPre||!want||!isClipMode()||!talkPre.paused) return;
  try{ talkPre.muted=false; if(!(+talkPre.volume>=QUIET)) talkPre.volume=QUIET; }catch(e){}
  try{ const p=talkPre.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
function talkEarly(el){ if(!isClipMode()||!want||waitTap||!el||el!==au||TYT.on||TYT.pending) return;
  // v754 (Jesuye 23 Dec 2026 4:03 PM EST "Rain stops after screen off for about 20mins. fix"):
  // Keep a.loop=true as a continuous-audio safety rail so Android Chrome NEVER sees an `ended` gap and drops AudioFocus,
  // while timeupdate (audio-clock driven, never throttled by Chrome's 1/min background timer throttle) drives both crossfade steps and clip rotation.
  if(!el.loop){ try{ el.loop=true; }catch(e){} }
  const dur=+el.duration, ct=+el.currentTime||0, known=isFinite(dur)&&dur>0, left=known?dur-ct:Infinity;
  const cfg=clipCfg(), preEnd=cfg.preEnd||8, prep=cfg.prep||22, warm=cfg.warm||3;
  const holdLeft=talkHoldUntil?Math.max(0,(talkHoldUntil-Date.now())/1000):Infinity;
  const holdDue=!!(talkHoldUntil&&Date.now()>=talkHoldUntil);
  const rem=Math.min(left, holdLeft);
  if(rem<=prep){ if(!talkPre) talkPreload(); if(talkPre&&rem<=preEnd+warm&&rem>preEnd+0.35) talkWarm(); }
  if(el._early) return;
  const nearEnd=known&&left<=preEnd+0.35&&left>0.05;
  if((holdDue||nearEnd)&&Date.now()-talkFadeAt>=2500){ el._early=true; talkNext(false); } }
function talkLoopHidden(){ if(!want||!isClipMode()||!document.hidden) return false; const a=au; if(!a||!(a.src||(a.getAttribute&&a.getAttribute('src')))) return false;
  try{ a.loop=true; a.muted=false; a._shadow=false; if(!(+a.volume>=QUIET)) a.volume=bedVol(); }catch(e){}
  if(a.paused&&!a.ended&&!wdUserPause){ try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
  talkArmNext(); if(!talkHold) talkArmHold();
  return true; }
function talkLoopOff(){ /* v754: keep loop=true safety rail; talkEarly handles all clip transitions */ }
function talkAdoptSync(clip, why){ // same already-playing element fallback when a second Audio is blocked — keeps a.loop=true so AudioFocus can never drop on ended
  if(!want||!isClipMode()) return false;
  if(TYT.on||TYT.pending) ytHandoff(why||'hidden adopt');
  clip=clip||talkNextClip;
  if(!talkDirectOk(clip)){ talkNextClip=null; clip=talkPick(); }
  if(!talkDirectOk(clip)) return false;
  const a=au; if(!a) return false; // never new Audio() while hidden: a fresh element cannot play()
  const tok=++talkTok; talkHanding=true; talkNextClip=null; talkCur=clip; talkClearHold(); talkClearWatch(); talkDropPre();
  if(talkPrev&&talkPrev!==a){ talkPark(talkPrev); talkPrev=null; }
  if(talkFadeCur){ try{ talkFadeCur.finish(); }catch(e){} }
  try{ a.loop=true; a.preload='auto'; a.muted=false; a._shadow=false; a._early=false; }catch(e){}
  a.volume=QUIET;
  a.src=clip.url;
  try{ a.currentTime=0; }catch(e){} // real browsers reset this on src change; the handoff must not seek to an in-point
  wdTrackEl(a); a._wdPlaying=true;
  try{ if(navigator.mediaSession) navigator.mediaSession.playbackState='playing'; }catch(e){}
  waitTap=false; muted=false; show(); setCredit(); setSession(); // v684: setCredit after muted=false so the badge is not left display:none
  let ok=true;
  const fadeInSecs=Math.min(3, clipCfg().firstFade||2);
  try{ const p=a.play();
    talkFade(a, bedVol(), fadeInSecs, null, null);
    if(p&&p.then) p.then(()=>{ talkHanding=false; if(tok!==talkTok||!want||!isClipMode()) return; waitTap=false; muted=false; show(); setCredit(); setSession(); talkArmStartWatch(clip,a,tok); talkArmHold(); talkArmNext(); }).catch(e=>{ talkHanding=false; if(e&&e.name==='NotAllowedError'){ if(!a||a.paused) return played(e,true); return; } talkMarkBad(clip,a); }); }
  catch(e){ talkHanding=false; if(e&&e.name==='NotAllowedError'){ if(!a||a.paused) played(e,true); } else talkMarkBad(clip,a); ok=false; }
  talkArmHold(); talkArmNext(); return ok; }
function talkNext(hard, noYt){ if(!want||!isClipMode()) return;
  const tok=++talkTok; talkClearWatch();
  if(talkBurst>=(clipCfg().burst||12)){
    if(document.hidden){ talkBurst=0; talkBad.clear(); talkSlow={}; }
    else return talkAfterBurst(()=>{ if(tok===talkTok||true) return talkNext(hard); }); }
  if(!noYt&&ytWant(hard)) return ytStart(tok, hard); // v671: visible tab only; falls back to direct audio on any failure
  if(TYT.on||TYT.pending){ if(TYT.on&&au){ try{ au.volume=0; }catch(e){} } ytStop(); } // leaving YouTube: the shadow is unmuted at 0 and faded out by the crossfade below
  const usePre=(talkNextClip&&talkDirectOk(talkNextClip));
  const clip=usePre?talkNextClip:talkPick();
  talkNextClip=null;
  if(!clip){ talkDropPre(); return talkSearchFallback().then(()=>{ if(want&&isClipMode()) return talkNext(hard); }).catch(()=>retry()); }
  talkClearHold();
  const applyOff=el=>{ const t=talkOffset(clip,el); if(t>0){ try{el.currentTime=t;}catch(e){} } };
  let incoming=(talkPre&&talkPre._clipUrl===clip.url)?talkPre:null;
  if(incoming) talkPre=null; else talkDropPre();
  const adoptSame=()=>{ if(tok!==talkTok||!want||!isClipMode()) return;
    if(document.hidden&&au) return talkAdoptSync(clip, 'hidden fallback');
    talkCur=clip; const a=au||mkAudio(); a.loop=true; a._early=false; a.src=clip.url; a.volume=bedVol(); try{ a.muted=false; a._shadow=false; }catch(e){}
    if(a.readyState>=1) applyOff(a); else if(a.addEventListener) a.addEventListener('loadedmetadata',()=>applyOff(a),{once:true});
    wdTrackEl(a); a._wdPlaying=false; talkArmPlayWatch(clip,a,tok);
    let p; try{p=a.play();}catch(e){p=Promise.reject(e);}
    return Promise.resolve(p).then(()=>{ if(tok!==talkTok) return; waitTap=false; muted=false; show(); setCredit(); setSession(); talkArmStartWatch(clip,a,tok); talkArmHold(); talkArmNext(); })
      .catch(e=>{ if(e&&e.name==='NotAllowedError') return played(e,true); talkMarkBad(clip,a); return talkHandleErr(e,hard); }); };
  // v670: nothing to crossfade out of -> reuse the user-unlocked `au` directly.
  const old=au, oldPlaying=!!(old&&!old.ended&&!old.paused&&(old.src||(old.getAttribute&&old.getAttribute('src'))));
  if(typeof requestAnimationFrame!=='function'||!oldPlaying){ if(incoming&&incoming!==au) talkPark(incoming); return adoptSame(); }
  if(!incoming){ incoming=(talkSpare&&talkSpare!==old)?talkSpare:new Audio(); if(incoming===talkSpare) talkSpare=null;
    incoming.preload='auto'; incoming.loop=true; incoming._clipUrl=clip.url; incoming.src=clip.url; incoming.volume=QUIET;
    if(incoming.addEventListener) incoming.addEventListener('loadedmetadata',()=>applyOff(incoming),{once:true}); }
  if(!(+incoming.volume>0)) incoming.volume=QUIET; try{ incoming.loop=true; incoming.muted=false; incoming._shadow=false; incoming._early=false; old.loop=true; }catch(e){}
  wdTrackEl(incoming); talkWire(incoming); talkArmPlayWatch(clip,incoming,tok);
  const fadeSecs=talkFadeSecs(old, hard);
  if(talkPrev&&talkPrev!==old&&talkPrev!==incoming){ talkPark(talkPrev); talkPrev=null; }
  const startFade=()=>{
    talkCur=clip; talkPrev=(old&&old!==incoming)?old:null; au=incoming;
    show(); setCredit(); setSession();
    // v750/v754: equal-power bleed so outgoing fades smoothly into incoming with zero gap (visible and screen-off, stepped by both timer and timeupdate)
    talkFade(incoming, bedVol(), fadeSecs, ()=>{
      if(tok!==talkTok) return;
      if(talkPrev&&talkPrev!==incoming){ talkPark(talkPrev); }
      talkPrev=null; show(); setCredit(); setSession(); talkArmStartWatch(clip,incoming,tok); talkArmHold(); talkArmNext(); }, old); };
  const hiddenDeferred=!!(document.hidden&&incoming.paused);
  if(!hiddenDeferred) startFade();
  let p; try{p=incoming.play();}catch(e){p=Promise.reject(e);}
  return Promise.resolve(p).then(()=>{ if(tok!==talkTok||!want||!isClipMode()){ talkPark(incoming); return; }
    if(hiddenDeferred) startFade();
    waitTap=false; muted=false; show(); setCredit(); setSession(); talkArmStartWatch(clip,incoming,tok);
  }).catch(e=>{ if(!hiddenDeferred&&talkFadeCur){ try{ talkFadeCur.finish(); }catch(x){} }
    talkPark(incoming);
    if(old&&old!==incoming){ au=old; try{ old.loop=true; old._early=false; old.muted=false; if(!old.paused) old.volume=bedVol(); }catch(x){} }
    talkPrev=null;
    if(e&&e.name==='NotAllowedError'){ if(au&&tok===talkTok) return adoptSame(); return played(e,true); }
    talkMarkBad(clip,incoming);
    if(document.hidden&&old&&!old.paused&&tok===talkTok){ talkArmHold(); talkArmNext(); return; }
    if(document.hidden&&au&&tok===talkTok) return talkAdoptSync(null, 'hidden error fallback');
    return talkHandleErr(e,hard); }); }

// ---------- v671 YouTube people talking (IFrame Player API). Only while the tab is visible; never on the first start (that one is direct
// audio, so a user-unlocked <audio> is always playing underneath). While a YouTube stream is audible the direct clip keeps playing muted
// (the "shadow"); a hidden tab unmutes it and pauses YouTube, so background audio never depends on the iframe.
function ytAllowed(){ let proto=''; try{ proto=String((location&&location.protocol)||''); }catch(e){}
  return /^https?:$/.test(proto)&&!document.hidden&&Q.get('talkyt')!=='0'&&TYT.pref!=='audio'&&(mode==='talking'||mode==='rain')&&TYT.fails<5&&!(coarse()&&Q.get('talkyt')!=='1'); } // v675: touch phones play rain as direct audio only (a backgrounded phone cannot keep an iframe alive)
function ytWant(hard){ if(!ytAllowed()) return false; if(!au||!(au.src||(au.getAttribute&&au.getAttribute('src')))) return false;
  if(mode==='rain') return true; // v674: rain is YouTube 100% of the time while visible (any rotation or skip)
  if(TYT.pref==='yt'||Q.get('talkyt')==='1') return true; const rn=mode==='rain'; return Math.random()<(hard?(rn?RAIN.ytSkipChance:TYT.skipChance):(rn?RAIN.ytChance:TYT.chance)); }
function ytLoadList(){ const key=mode==='rain'?'rain':'talking', url=clipCfg(key).ytUrl||TYT.listUrl; // v673: one YouTube list per sound mode
  if(TYT.lists[key]&&TYT.lists[key].length){ TYT.list=TYT.lists[key]; return Promise.resolve(TYT.lists[key]); } if(TYT.listPs[key]) return TYT.listPs[key];
  TYT.listPs[key]=fetch(url,{cache:'no-cache'}).then(r=>r.ok?r.json():Promise.reject(new Error('no yt list'))).then(d=>{
    const l=((d&&d.streams)||[]).filter(x=>x&&/^[\w-]{11}$/.test(String(x.yt||''))&&(key==='rain'||crowdOnly(x))); if(!l.length) throw new Error('empty yt list'); TYT.lists[key]=l; TYT.list=l; TYT.listPs[key]=null; return l; })
    .catch(e=>{ TYT.listPs[key]=null; throw e; }); return TYT.listPs[key]; }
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
function ytPick(list){ if(mode==='rain') return deckPick('yt',list,x=>x.yt,x=>!TYT.bad.has(x.yt),TYT.cur&&TYT.cur.yt); // v674: fresh Fisher-Yates deck, every stream equally likely
  const pool0=list.filter(x=>!TYT.bad.has(x.yt)); const pool1=pool0.filter(x=>TYT.recent.indexOf(x.yt)<0&&!(TYT.cur&&TYT.cur.yt===x.yt));
  const pool=pool1.length?pool1:pool0; if(!pool.length) return null; const s=pool[Math.floor(Math.random()*pool.length)];
  TYT.recent.push(s.yt); if(TYT.recent.length>8) TYT.recent=TYT.recent.slice(-8); return s; }
function ytFade(to, secs, done){ if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } const p=TYT.player; if(!p) return done&&done();
  let from=0; try{ from=+p.getVolume()||0; }catch(e){} const t0=Date.now(), target=Math.round(to*100);
  const step=()=>{ const k=Math.min(1,(Date.now()-t0)/((secs||1)*1000)); try{ p.setVolume(Math.round(from+(target-from)*k)); }catch(e){}
    if(k>=1){ if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } if(done) done(); } };
  TYT.fadeId=(window.LH?LH.keep:setInterval)(step,100); step(); }
function ytStart(tok, hard){
  if(TYT.on){ const sh=TYT.shadow; TYT.on=false; if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; } // YouTube -> YouTube: the shadow carries the sound while the next stream loads
    try{ au.muted=false; au._shadow=false; au.volume=bedVol(); }catch(e){} if(sh) talkCur=sh; show(); setCredit(); }
  return Promise.all([ytLoadList(), ytApi()]).then(r=>{
    if(tok!==talkTok||!want||!isClipMode()||document.hidden) throw new Error('stale');
    const s=ytPick(r[0]); if(!s) throw new Error('no yt stream'); return ytPlayStream(s, tok);
  }).catch(e=>{ if(tok!==talkTok||!want||!isClipMode()) return; TYT.fails++; TYT.pending=null; try{ console.info(mode+': youtube skipped ('+((e&&e.message)||e)+'), direct audio'); }catch(x){}
    if(au&&(au._shadow||au.muted)&&!TYT.on){ try{ au.muted=false; au._shadow=false; au.volume=(document.hidden||typeof requestAnimationFrame!=='function')?bedVol():QUIET; }catch(x){} if(typeof requestAnimationFrame==='function'&&!document.hidden) talkFade(au, bedVol(), clipCfg().firstFade||clipCfg().fade); } // v674: YouTube failed -> the muted shadow becomes the sound
    if(e&&e.message==='hidden'&&au&&!au.paused&&!au.muted){ try{ au._shadow=false; au.volume=bedVol(); }catch(x){} talkClearHold(); talkArmHold(); return; } // tab hidden while YouTube loaded: the direct clip already playing just keeps going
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
    if(pend.tok!==talkTok||!want||!isClipMode()){ try{ p.stopVideo(); }catch(x){} return pend.fin(false,new Error('stale')); }
    if(!pend.seeked){ pend.seeked=true; let d=0; try{ d=+p.getDuration()||0; }catch(x){} // random in-point, like the direct clips
      if(mode==='rain'){ if(d>900){ try{ p.seekTo(60+rnd()*(d-600-60), true); }catch(x){} } } // v674: rain starts anywhere from 1 min to 10 min before the end of a long stream, fresh every time
      else if(d>300){ try{ p.seekTo(60+Math.random()*(d-300), true); }catch(x){} } }
    if(document.hidden) return pend.fin(false,new Error('hidden'));
    TYT.shadow=talkCur; TYT.cur=pend.s; TYT.on=true; TYT.fails=0; TYT.plays++; TYT.lastT=0; TYT.lastAdvAt=Date.now();
    talkCur={id:pend.s.id, title:pend.s.title, creator:pend.s.creator, license:pend.s.license||'YouTube', details:pend.s.details, yt:pend.s.yt};
    const a=au; ytFade(bedVol(), clipCfg().fade);
    if(a){ if(a.paused||!(a.src||(a.getAttribute&&a.getAttribute('src')))) ytShadowNext(); else { const v0=+a.volume||0, t0=Date.now();
      const id=(window.LH?LH.keep:setInterval)(()=>{ const k=Math.min(1,(Date.now()-t0)/(clipCfg().fade*1000||1)); if(!TYT.on){ clearInterval(id); return; }
        try{ a.volume=Math.max(volOk()?QUIET:0,v0*(1-k)); }catch(x){} if(k>=1){ clearInterval(id); shadowSet(a); } },100); } }
    waitTap=false; muted=false; show(); setCredit(); setSession(); talkClearHold(); talkArmHold(); return pend.fin(true); }
  if(st===YS.ENDED&&TYT.on){ return talkNext(false); }
  if(st===YS.PAUSED&&TYT.on&&!document.hidden&&!wdUserPause){ try{ p.playVideo(); }catch(x){} } }
function ytErr(e){ const code=e&&e.data; const pend=TYT.pending; if(pend) return pend.fin(false,new Error('yt error '+code));
  if(TYT.on){ if(TYT.cur) TYT.bad.add(TYT.cur.yt); ytStop(); return talkNext(true,true); } }
// the muted direct clip under a YouTube stream; it is what a hidden tab falls back to
function ytShadowNext(){ if(!want||!isClipMode()) return; const clip=talkPick(); const a=au||mkAudio(); if(!clip) return;
  TYT.shadow=clip; try{ a.loop=false; a.src=clip.url; a.volume=bedVol(); a.muted=false; a._shadow=false; }catch(e){} if(TYT.on) shadowSet(a);
  const off=()=>{ const t=talkOffset(clip,a); if(t>0){ try{ a.currentTime=t; }catch(e){} } };
  if(a.readyState>=1) off(); else if(a.addEventListener) a.addEventListener('loadedmetadata',off,{once:true});
  try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
function ytStop(){ const was=TYT.on; TYT.on=false; if(TYT.fadeId){ clearInterval(TYT.fadeId); TYT.fadeId=0; }
  if(TYT.pending){ const f=TYT.pending.fin; TYT.pending=null; try{ f(false,new Error('hidden')); }catch(e){} }
  try{ if(TYT.player) TYT.player.stopVideo(); }catch(e){} if(au){ try{ au.muted=false; au._shadow=false; }catch(e){} } return was; }
// hidden tab: YouTube iframes get paused, so hand the sound to the muted direct clip at once (no new element, no timer gap)
function ytHandoff(why){ if(!TYT.on&&!TYT.pending) return; const wasOn=TYT.on; const shadow=TYT.shadow; ytStop();
  if(!wasOn||!want||!isClipMode()) return; const a=au;
  if(a&&(a.src||(a.getAttribute&&a.getAttribute('src')))){ if(shadow) talkCur=shadow; try{ a.muted=false; a._shadow=false; a.volume=bedVol(); }catch(e){}
    if(a.paused){ try{ const p=a.play(); if(p&&p.catch) p.catch(()=>talkNext(true,true)); }catch(e){ talkNext(true,true); } }
    try{ a.loop=false; }catch(e){} talkTok++; talkClearHold(); talkArmHold(); talkArmNext(); show(); setCredit(); setSession(); try{ console.info(mode+': '+why+' -> direct audio'); }catch(e){} return; }
  talkNext(true,true); }
// v675: every way of leaving the page runs the same synchronous, gesture-free routine on the already-unlocked element (no rAF, no new Audio, no deferred play)
function bgKeep(why){ if(!want) return;
  if(mode==='yoki'){ yokiOnHide(); try{ setSession(); }catch(e){} return; }
  if(mode==='brown'){
    brownClearFade();
    if(au&&(au.src||(au.getAttribute&&au.getAttribute('src')))){
      try{ au.loop=true; au.muted=false; au._shadow=false; au.volume=brownVol(); }catch(e){}
      if(au.paused&&!wdUserPause){ try{ const p=au.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
    }
    try{ setSession(); }catch(e){} return; }
  if(!isClipMode()) return;
  if(TYT.on||TYT.pending) ytHandoff(why);
  else if(au&&(au.src||(au.getAttribute&&au.getAttribute('src')))){
    const a=au; try{ a.loop=true; a.muted=false; a._shadow=false; if(!talkFadeCur&&(!(+a.volume>=QUIET)||(+a.volume<.05&&!(SPEECH&&window.speechSynthesis&&speechSynthesis.speaking)))) a.volume=bedVol(); }catch(e){}
    if(a.ended&&!wdUserPause) talkAdoptSync(null, why||'hidden ended');
    else if(a.paused&&!a.ended&&!wdUserPause){ try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
    talkArmNext(); if(!talkHold) talkArmHold(); } // v752: keep blending clips on screen-off instead of looping one clip
  try{ setSession(); }catch(e){} }
try{ addEventListener('visibilitychange',()=>{ if(document.hidden) bgKeep('tab hidden'); else if(want&&(isClipMode()||mode==='brown')){ if(isClipMode()) talkLoopOff(); if(mode==='brown'&&au){ try{ au.loop=true; }catch(e){} } if(au&&au.paused&&!au.ended&&!wdUserPause&&(au.src||'')){ try{ const p=au.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} } try{ show(); setCredit(); setSession(); }catch(e){} } },{passive:true}); }catch(e){}
try{ addEventListener('pagehide',()=>bgKeep('pagehide'),{passive:true}); addEventListener('freeze',()=>bgKeep('freeze'),{passive:true});
  const back=()=>{ if(!want||!(isClipMode()||mode==='brown')||document.hidden) return; if(isClipMode()) talkLoopOff(); if(mode==='brown'&&au){ try{ au.loop=true; }catch(e){} } if(au&&au.paused&&!au.ended&&!wdUserPause&&(au.src||'')){ try{ const p=au.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} } try{ show(); setCredit(); setSession(); }catch(e){} try{ wdTick(); }catch(e){} };
  addEventListener('resume',back,{passive:true}); addEventListener('pageshow',back,{passive:true});
  document.addEventListener('freeze',()=>bgKeep('freeze'),{passive:true}); document.addEventListener('resume',back,{passive:true}); }catch(e){}
function ytPrefSet(p){ TYT.pref=(p==='yt'||p==='audio')?p:null; try{ if(TYT.pref) localStorage.setItem('thryd_talk_yt',TYT.pref); else localStorage.removeItem('thryd_talk_yt'); }catch(e){}
  if(TYT.pref==='audio'&&TYT.on&&isClipMode()&&want) talkNext(true,true); return TYT.pref; }
window.__thrydTalkYt={prefer:p=>ytPrefSet(p), // 'yt' = always YouTube while visible, 'audio' = never, null = mix (~28%, ~40% on ⏭)
  next:()=>{ if(!isClipMode()||!want) return false; const keep=TYT.pref; TYT.pref='yt'; TYT.fails=0; try{ talkNext(true); } finally { TYT.pref=keep; } return true; },
  audio:()=>{ if(isClipMode()&&want) talkNext(true,true); },
  state:()=>({on:TYT.on, pending:!!TYT.pending, stream:TYT.cur&&{id:TYT.cur.yt,title:TYT.cur.title}, shadow:TYT.shadow&&TYT.shadow.id, pref:TYT.pref, chance:TYT.chance, mode:mode, streams:TYT.list?TYT.list.length:null, lists:{talking:(TYT.lists.talking||[]).length, rain:(TYT.lists.rain||[]).length}, bad:TYT.bad.size, fails:TYT.fails, plays:TYT.plays,
    t:(()=>{ try{ return TYT.player?+TYT.player.getCurrentTime():0; }catch(e){ return 0; } })(), state:(()=>{ try{ return TYT.player?TYT.player.getPlayerState():null; }catch(e){ return null; } })()}),
  setChance:c=>{ c=+c; if(c>=0&&c<=1) TYT.chance=c; return TYT.chance; }};

function played(e,fromTap){ if(e&&e.name==='NotAllowedError'){ waitTap=true; muted=true; show(); setCredit();
    gate.textContent=fromTap?'🔊 Tap again to start the music':'🔊 Tap anywhere to resume the music'; gate.classList.remove('off'); return; }
  if(mode==='yoki'&&ylist){ yfail++; if(yfail<4){ setTimeout(()=>{ if(want&&mode==='yoki') nextSong(); },800); return; } }
  retry(); }
// ---------- v673 rain cushion: a generated Web Audio roof-rain bed (pink hiss + soft patter + low roof body) that is audible ONLY while no real
// rain recording is: the first clip still buffering, a crossfade-less swap in a hidden tab, every clip stalled. It fades in over 0.6 s, fades out over
// `bridgeFade` s the moment a real clip is heard (heardAt) or YouTube is playing, never plays in other modes, and follows want / waitTap /
// media-key pause / speech ducking. No network. A separate AudioContext from brown noise. State: window.__thrydRain.
const RC={ctx:null, master:null, built:false, sup:0, heardAt:0, level:0, offT:0, starts:0, quietAt:0};
function rcAC(){ return window.AudioContext||window.webkitAudioContext||null; }
function rcWant(){ return RAIN.bridge&&want&&mode==='rain'&&!waitTap&&!wdUserPause; }
function rcReal(){ return !!TYT.on||(Date.now()-RC.heardAt<2200&&!!au&&!au.paused&&!au.muted); }
function rcVol(){ return RAIN.vol*.55*((SPEECH&&window.speechSynthesis&&speechSynthesis.speaking)?RAIN.duck/RAIN.vol:1); }
function rcBuild(){ if(RC.built) return RC.ctx; const AC=rcAC(); if(!AC) return null; const ctx=RC.ctx=new AC(), sr=ctx.sampleRate||44100, len=Math.floor(sr*8);
  const hb=ctx.createBuffer(2,len,sr), db=ctx.createBuffer(2,len,sr);
  for(let c=0;c<2;c++){ const h=hb.getChannelData(c), d=db.getChannelData(c); let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for(let n=0;n<len;n++){ const w=Math.random()*2-1; b0=.99886*b0+w*.0555179; b1=.99332*b1+w*.0750759; b2=.969*b2+w*.153852; b3=.8665*b3+w*.3104856; b4=.55*b4+w*.5329522; b5=-.7616*b5-w*.016898;
      h[n]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11; b6=w*.115926; }
    const drops=Math.floor(8*34); for(let k=0;k<drops;k++){ const pos=Math.floor(Math.random()*len), amp=.15+Math.pow(Math.random(),2)*.85, dl=Math.floor(sr*(.003+Math.random()*.011));
      for(let n=0;n<dl;n++){ d[(pos+n)%len]+=(Math.random()*2-1)*amp*Math.exp(-n/(dl*.28)); } } }
  const mk=(buf,off)=>{ const s=ctx.createBufferSource(); s.buffer=buf; s.loop=true; try{ s.start(0,off); }catch(e){ s.start(0); } return s; };
  const bq=(type,f,q)=>{ const x=ctx.createBiquadFilter(); x.type=type; x.frequency.value=f; x.Q.value=q||.7; return x; };
  const g=v=>{ const x=ctx.createGain(); x.gain.value=v; return x; };
  RC.master=g(0); RC.master.connect(ctx.destination);
  const hs=mk(hb,Math.random()*4), ds=mk(db,Math.random()*4), hp=bq('highpass',320,.5), lp=bq('lowpass',7200,.5), gh=g(.22);
  hs.connect(hp); hp.connect(lp); lp.connect(gh); gh.connect(RC.master);
  const dp=bq('bandpass',2900,.6), gd=g(1.6); ds.connect(dp); dp.connect(gd); gd.connect(RC.master);
  const rb=bq('bandpass',950,2.2), gr=g(1.2); ds.connect(rb); rb.connect(gr); gr.connect(RC.master);
  RC.built=true; return ctx; }
function rcTo(v,secs){ RC.level=v; const g=RC.master&&RC.master.gain, t=RC.ctx&&RC.ctx.currentTime; if(!g) return;
  try{ g.cancelScheduledValues(t); g.setValueAtTime(g.value,t); g.linearRampToValueAtTime(v,t+Math.max(.05,secs)); }catch(e){ try{ g.value=v; }catch(x){} } }
function rcTick(){ if(!rcWant()){ if(RC.level>0) rcTo(0,.35); if(mode!=='rain'||!want) rcHalt(); return; }
  const ctx=RC.ctx; if(!ctx||!RC.master) return; const real=rcReal(), now=Date.now();
  if(real){ if(RC.level>0) rcTo(0,TYT.on?Math.min(RAIN.fade,3):RAIN.bridgeFade); // the real rain arrived: ~1.5 s fade-out
    else if(!RC.quietAt) RC.quietAt=now; else if(now-RC.quietAt>6000&&ctx.state==='running'){ try{ ctx.suspend().catch(()=>{}); }catch(e){} } // silent for good: stop burning CPU
    return; }
  RC.quietAt=0; if(ctx.state==='suspended'){ try{ ctx.resume().catch(()=>{}); }catch(e){} }
  const target=rcVol(); if(Math.abs(RC.level-target)>.005) rcTo(target,.6); }
function rcStart(){ if(!rcWant()) return; if(RC.offT){ clearTimeout(RC.offT); RC.offT=0; }
  let ctx=null; try{ ctx=rcBuild(); }catch(e){ ctx=null; } if(!ctx) return;
  const go=()=>{ if(!rcWant()) return; RC.starts++; if(!RC.sup) RC.sup=(window.LH?LH.keep:setInterval)(rcTick,500); rcTick(); };
  try{ if(ctx.state==='running') return go(); const r=ctx.resume(); Promise.race([Promise.resolve(r), new Promise(res=>setTimeout(res,600))]).then(()=>{ if(ctx.state==='running') go(); }).catch(()=>{}); }catch(e){} }
function rcHalt(){ if(RC.sup){ try{ clearInterval(RC.sup); }catch(e){} RC.sup=0; } }
function rcStop(){ rcHalt(); if(!RC.master) return; rcTo(0,.3); if(RC.offT) clearTimeout(RC.offT); RC.offT=setTimeout(()=>{ RC.offT=0; try{ if(RC.level===0&&RC.ctx&&RC.ctx.state==='running') RC.ctx.suspend().catch(()=>{}); }catch(e){} },700); }
window.__thrydRain={decks:()=>({direct:RD.direct?RD.direct.length:0, yt:RD.yt?RD.yt.length:0, local:RD.local?RD.local.length:0}), state:()=>({mode:mode, want:!!want, running:!!RC.sup, built:RC.built, ctx:RC.ctx?RC.ctx.state:null, level:RC.level, real:rcReal(), starts:RC.starts, hold:RAIN.minHold+'-'+RAIN.maxHold+' s', fade:RAIN.fade, gain:clipGain()}), tick:rcTick};
// ---------- brown: generated noise (Web Audio). One context, reused; the graph is
//   source (worklet or script processor) -> low-pass -> swell gain (base + slow LFO) -> master gain (fades, ducking) -> speakers
// v750 (Jesuye 22 Dec 2026: "make brown noise keep playing even when on another screen"): play brown noise through
// a real looping same-origin <audio> element (assets/brown/brown-loop.mp3) with MediaSession instead of a standalone
// Web Audio AudioContext, which mobile/background browsers suspend when switching screens or locking the phone.
const BN={ctx:null, src:null, lp:null, sw:null, lfo:null, master:null, worklet:false, on:false, offT:0, fadeId:0, duckV:null};
function brownClearFade(){ if(BN.fadeId){ clearInterval(BN.fadeId); BN.fadeId=0; } }
function brownTo(v, secs, done){ brownClearFade(); const a=au; if(!a) return;
  const target=Math.max(0,Math.min(1,+v||0));
  if(!(secs>0)||document.hidden){ try{ a.volume=target; }catch(e){} if(done) done(); return; }
  const startV=+(a.volume||0), t0=Date.now();
  BN.fadeId=(window.LH?LH.keep:setInterval)(()=>{ const k=Math.min(1,(Date.now()-t0)/(secs*1000||1));
    try{ a.volume=Math.max(0,Math.min(1,startV+(target-startV)*k)); }catch(e){}
    if(k>=1){ brownClearFade(); if(done) done(); } }, 60); }
const brownVol=()=>(window.speechSynthesis&&speechSynthesis.speaking&&SPEECH)?BROWN.duck:BROWN.vol;
function brownStart(fromTap){ if(BN.offT){clearTimeout(BN.offT); BN.offT=0;} brownClearFade();
  const a=mkAudio(); try{ a.loop=true; a.preload='auto'; a.muted=false; a._shadow=false; }catch(e){}
  const curSrc=a.getAttribute&&a.getAttribute('src')||'';
  if(curSrc!==BROWN.url){ a.src=BROWN.url; try{ a.volume=QUIET; }catch(e){} }
  let p; try{ p=a.play(); }catch(e){ p=Promise.reject(e); }
  return Promise.resolve(p).then(()=>{ if(!want||mode!=='brown') return;
    BN.on=true; waitTap=false; muted=false; brownTo(brownVol(), BROWN.fade); show(); setCredit(); setSession(); })
  .catch(e=>{ if(e&&e.name==='NotAllowedError') return played(e,fromTap); retry(); }); }
function brownStop(){ brownClearFade(); if(BN.offT){ clearTimeout(BN.offT); BN.offT=0; } if(!BN.on) return; BN.on=false;
  if(au&&mode==='brown'){ try{ au.loop=false; au.pause(); }catch(e){} } }
function start(fromTap){ want=true; wdUserPause=false; if(mode==='brown'){ if(retryT){clearTimeout(retryT);retryT=0;} return brownStart(fromTap); }
  if(isClipMode()){ if(retryT){clearTimeout(retryT);retryT=0;}
    if(mode==='rain') rcStart(); // v673: roof-rain cushion until the first real recording is heard (needs this tap's gesture)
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
function stop(){ want=false; waitTap=false; tries=0; yfail=0; yokiClear(); talkTok++; talkCur=null; talkNextClip=null; talkHanding=false; talkDropPre(); if(talkSpare&&talkSpare!==au){ try{talkSpare.pause(); if(talkSpare.removeAttribute) talkSpare.removeAttribute('src');}catch(e){} } talkSpare=null; rcStop(); if(TYT.on||TYT.pending||TYT.player) ytStop(); TYT.shadow=null; talkClearHold(); talkClearWatch(); talkStopExtra(); if(retryT){clearTimeout(retryT);retryT=0;} brownStop(); if(au){ try{au.pause(); au.removeAttribute('src'); au.load();}catch(e){} }
  muted=true; ylrc=[]; yreq++; ytok++; try{ if(window.thrydYokiDJ&&window.thrydYokiDJ.setActive) window.thrydYokiDJ.setActive(false); }catch(e){} if(credit) credit.className='off'; if(lyr){lyr.className='off'; lyr.textContent='';} try{ setLifePepu(false); }catch(e){} setSession(); }
function setMode(m, fromTap, inSet){ if(m==='market') m='talking'; if(MODES.indexOf(m)<0) m='off'; if(!inSet&&!LAYER){ SET=m==='off'?[]:[m]; syncLayers(); } stop(); TYT.fails=0; RD.direct=null; RD.yt=null; RD.local=null; mode=m; save(m); show();
  if(m==='off'){ if(window.speechSynthesis) speechSynthesis.cancel(); gate.classList.add('off'); return Promise.resolve(); }
  unlocked=true; gate.classList.add('off'); si=0; return Promise.resolve(start(!!fromTap)).then(r=>{ setSession(); return r; }); }
// v719: several sounds at once. The page runs the main mode; every other picked mode is an iframe layer (own <audio>, watchdog, keep-alive).
function setSet(list, fromTap){ const s=normSet(list);
  if(LAYER) return setMode(s[0]||'off', fromTap, true);
  const p=primaryOf(s);
  if(p!=='off'&&p===mode&&want){ SET=s; save(mode); syncLayers(); try{ if(au&&isClipMode()&&!TYT.on&&!au.paused&&!TYT.fadeId) au.volume=bedVol(); }catch(e){} show(); try{ setCredit(); }catch(e){} return Promise.resolve(); } // main mode keeps playing; only layers change
  SET=s; syncLayers(); return setMode(p, fromTap, true); }
function layerCall(m, fn){ const L=layers[m]; if(!L) return; try{ const api=L.frame.contentWindow.thrydLayerApi; if(api&&api[fn]) return api[fn](); }catch(e){} }
function addLayer(m){ try{ const f=document.createElement('iframe'); f.id='soundlayer_'+m; f.setAttribute('allow','autoplay'); f.setAttribute('aria-hidden','true'); f.tabIndex=-1; f.title='sound layer: '+m;
    f.style.cssText='position:fixed;left:0;bottom:0;width:2px;height:2px;border:0;opacity:.01;pointer-events:none;z-index:-1';
    f.src='soundlayer.html?layer='+m+'&t='+Date.now(); layers[m]={frame:f, info:null}; document.body.appendChild(f); }catch(e){ delete layers[m]; } }
function dropLayer(m){ const L=layers[m]; if(!L) return; delete layers[m]; try{ L.frame.contentWindow.thrydLayerApi.stop(); }catch(e){} try{ L.frame.remove(); }catch(e){}
  if(m==='yoki'){ try{ if(window.thrydYokiDJ&&window.thrydYokiDJ.setActive&&mode!=='yoki') window.thrydYokiDJ.setActive(false); }catch(e){} } }
function syncLayers(){ if(LAYER) return; const p=primaryOf(SET), need=SET.filter(m=>m!==p);
  Object.keys(layers).forEach(m=>{ if(need.indexOf(m)<0) dropLayer(m); });
  need.forEach(m=>{ if(!layers[m]) addLayer(m); });
  if(Object.keys(layers).length&&!layerPoll) layerPoll=setInterval(pollLayers,700);
  else if(!Object.keys(layers).length&&layerPoll){ clearInterval(layerPoll); layerPoll=0; } }
let layerPoll=0, whySeen='';
function pollLayers(){ Object.keys(layers).forEach(m=>{ try{ layers[m].info=layers[m].frame.contentWindow.thrydLayerApi.info(); }catch(e){ layers[m].info=null; } }); try{ applyBridge(); }catch(e){} }
function tapLayers(){ Object.keys(layers).forEach(m=>layerCall(m,'tap')); }
// a layer has no screen of its own: when the page's main mode is people talking (credit lives in the life pill), the yoki / lofi / rain credit and the yoki lyric line are shown on the page
function applyBridge(){ if(LAYER||mode!=='talking'||!want||!credit) return;
  const order=['yoki','lofi','rain','brown']; let shown=false;
  for(const m of order){ const L=layers[m], i=L&&L.info; if(!i||!i.credit||i.credit.cls==='off'||!i.credit.text) continue;
    if(i.credit.href) credit.href=i.credit.href; else if(credit.removeAttribute) credit.removeAttribute('href');
    credit.textContent=i.credit.text; credit.title=i.credit.title||''; credit.className=''; shown=true; break; }
  const y=layers.yoki&&layers.yoki.info;
  if(lyr){ if(y&&y.lyric&&y.lyric.text&&y.lyric.cls!=='off'){ lyr.textContent=y.lyric.text; lyr.className=''; } else { lyr.className='off'; lyr.textContent=''; } }
  if(y&&y.why&&y.why!==whySeen){ whySeen=y.why; try{ window.thrydYokiDJ.showWhy({src:'bridge',text:String(y.why).toLowerCase()}); }catch(e){} }
  if(!shown) credit.className='off'; }
sel.onchange=e=>{ e&&e.stopPropagation&&e.stopPropagation(); setMode(sel.value, true); };
// compact toggle dropdown that replaces the visible select (same place in #modes); the panel is fixed to the body so it never hides behind the menu
let msb=null, panel=null, panelOpen=false;
function showMulti(){ if(!msb) return; const lab=!SET.length?LABEL.off:SET.length===1?LABEL[SET[0]]:SET.map(m=>SHORT[m]).join('+');
  msb.textContent=lab+' ▾'; msb.title='Sound: tap several to play them together ('+(SET.length?SET.map(m=>LABEL[m]).join(' + '):'off')+')';
  if(panel&&panel.children) Array.prototype.forEach.call(panel.children, b=>{ const m=b.getAttribute&&b.getAttribute('data-m'); if(!m) return; const on=m==='off'?!SET.length:SET.indexOf(m)>=0; b.setAttribute('aria-pressed',on?'true':'false'); b.className=on?'on':''; b.textContent=(on?'✓ ':'')+LABEL[m]; }); }
function placePanel(){ if(!panel||!msb) return; const r=msb.getBoundingClientRect(), W=window.innerWidth||390, H=window.innerHeight||844, w=Math.min(250,W-16);
  panel.style.width=w+'px'; const left=Math.max(8,Math.min(r.right-w,W-w-8)); panel.style.left=left+'px';
  const h=panel.offsetHeight||240; let top=r.bottom+6; if(top+h>H-8) top=Math.max(8,r.top-h-6); panel.style.top=top+'px'; }
function openPanel(on){ if(!panel) return; panelOpen=on; panel.style.display=on?'block':'none'; if(msb) msb.setAttribute('aria-expanded',on?'true':'false'); if(on){ showMulti(); placePanel(); } }
function buildMulti(){ if(LAYER||!sel.parentNode||!document.head||!document.body) return;
  const st=document.createElement('style'); st.textContent='#soundpanel{position:fixed;z-index:100000;display:none;box-sizing:border-box;padding:6px;background:#111e;color:#eee;border:1px solid #555;border-radius:10px;box-shadow:0 6px 24px #000a;font:13px system-ui,sans-serif}'
    +'#soundpanel button{display:block;width:100%;box-sizing:border-box;text-align:left;margin:0 0 4px;padding:0 12px;height:38px;min-height:38px;font:inherit;color:#ddd;background:#0008;border:1px solid #444;border-radius:8px;cursor:pointer}'
    +'#soundpanel button.on{color:#000;background:var(--acc,#ffd76a);border-color:var(--acc,#ffd76a)}#soundpanel small{display:block;opacity:.6;padding:2px 4px 0;font-size:11px}'
    +'#soundmulti{flex:0 0 auto;white-space:nowrap}@media (max-width:1100px){body.menu-open #thryd-daily{visibility:hidden;pointer-events:none}}' // v719: the floating today pill sat on top of the menu buttons (incl. this one) while the menu is open
    +'body.cerebro #soundmulti,body.lovemap #soundmulti,body.cerebro #soundpanel,body.lovemap #soundpanel{display:none!important}'; document.head.appendChild(st);
  msb=document.createElement('button'); msb.id='soundmulti'; msb.type='button'; msb.setAttribute('aria-haspopup','true'); msb.setAttribute('aria-expanded','false');
  msb.onpointerdown=e=>e.stopPropagation&&e.stopPropagation(); msb.onclick=e=>{ e&&e.stopPropagation&&e.stopPropagation(); openPanel(!panelOpen); };
  sel.parentNode.insertBefore(msb,sel); sel.style.display='none'; sel.setAttribute('aria-hidden','true'); sel.tabIndex=-1;
  panel=document.createElement('div'); panel.id='soundpanel'; panel.setAttribute('role','group'); panel.setAttribute('aria-label','Sounds (tap several)');
  panel.onpointerdown=e=>e.stopPropagation&&e.stopPropagation(); panel.onclick=e=>e&&e.stopPropagation&&e.stopPropagation();
  ['lofi','yoki','talking','rain','brown','off'].forEach(m=>{ const b=document.createElement('button'); b.type='button'; b.setAttribute('data-m',m); b.setAttribute('aria-pressed','false'); b.textContent=LABEL[m];
    b.onclick=e=>{ e&&e.stopPropagation&&e.stopPropagation(); if(m==='off'){ setSet([],true); openPanel(false); return; }
      const next=SET.indexOf(m)>=0?SET.filter(x=>x!==m):SET.concat([m]); setSet(next,true); showMulti(); setTimeout(placePanel,0); };
    panel.appendChild(b); });
  const hint=document.createElement('small'); hint.textContent='tap several to layer them · off clears all'; panel.appendChild(hint);
  document.body.appendChild(panel);
  addEventListener('pointerdown',e=>{ if(!panelOpen) return; const t=e.target; if(t===msb||(panel.contains&&panel.contains(t))) return; openPanel(false); },{capture:true});
  addEventListener('keydown',e=>{ if(panelOpen&&e&&e.key==='Escape') openPanel(false); },{capture:true});
  addEventListener('resize',()=>{ if(panelOpen) placePanel(); });
  showMulti(); }
try{ buildMulti(); }catch(e){}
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
const unlock=e=>{ try{ if(Object.keys(layers).length) tapLayers(); }catch(x){}
  if(waitTap&&want&&e&&e.target!==btn&&e.target!==sel&&e.target!==nxt&&e.target!==msb){ gate.classList.add('off'); start(true); } // a saved "on" the browser held back
  if(muted||unlocked)return;unlocked=true;gate.classList.add('off');
  try{pickVoice();speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}catch(e){}
  if(SPEECH)setTimeout(()=>{try{speakOnce();}catch(e){}},2500);};
addEventListener('pointerdown',unlock,{capture:true});addEventListener('touchend',unlock,{capture:true});addEventListener('keydown',unlock,{capture:true});
window.thrydSpeak=speakText;
function speakOnce(){
  const C=window.CUR||{lines:[],speakers:[]}; const run=($('run')||{}).textContent;
  if(clips&&clips.length){const pool=clips.filter(c=>!c.run||c.run===run||('run-'+c.run)===run); const c=pool[Math.floor(Math.random()*pool.length)];
    if(c){ if(c.line&&C.speakers.length&&window.thrydSay)window.thrydSay({line:c.line,src:'audio'},C.speakers[Math.floor(Math.random()*C.speakers.length)]);
      if(!muted){const a=new Audio(c.file||c.src);if(au&&!(mode==='yoki'&&au._yFadingIn))au.volume=bedDuck();if(BN.on)brownTo(BROWN.duck,.4);a.onended=()=>{if(au&&!(mode==='yoki'&&au._yFadingIn))au.volume=bedVol();if(BN.on)brownTo(BROWN.vol,1);};a.play().catch(()=>{});} return;}}
  const L=window.thrydChoose&&window.thrydChoose(C.lines); if(!L)return;
  const who=C.speakers[Math.floor(Math.random()*C.speakers.length)]; if(who&&window.thrydSay)window.thrydSay(L,who);
  speakText(L.line);
}
const lo=+(Q.get('audiomin')||15), hi=+(Q.get('audiomax')||30);
if(SPEECH)(function loop(){setTimeout(()=>{try{speakOnce();}catch(e){} loop();},(lo+Math.random()*(hi-lo))*1000);})();
// duck the music while a line is spoken (only with ?audio=speech)
if(SPEECH&&'speechSynthesis' in window)(window.LH?LH.keep:setInterval)(()=>{if(au&&want&&!au.paused&&!au.muted&&!au._shadow&&!(mode==='yoki'&&au._yFadingIn))au.volume=speechSynthesis.speaking?bedDuck():bedVol();
  if(TYT.on&&TYT.player&&!TYT.fadeId){ try{ TYT.player.setVolume(Math.round((speechSynthesis.speaking?bedDuck():bedVol())*100)); }catch(e){} }
  if(BN.on&&mode==='brown'&&au){ const v=brownVol(); if(BN.duckV!==v){ BN.duckV=v; brownTo(v,.5); } }},500);
// a reload with a saved mode: try to resume the same song and spot; if the browser says no, wait for the next tap
{ SET=savedSet(); const m0=primaryOf(SET); if(m0!=='off'){ mode=m0; show(); want=true; waitTap=true; start(false); try{ syncLayers(); }catch(e){} } }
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
  if(mode==='yoki'){ yfail=0; return nextSong(true); }
  tries=0; return start(false); }
function wdTick(){ const t=Date.now(); wd.ticks++; wd.mode=mode; wd.waitTap=waitTap;
  if(!want||mode==='off'){ wd.playing=false; wdEl=null; wdSrc=''; wdT=-1; wdBrownAt=0; wd.lastAdvanceAt=0; wdUserPause=false; return; }
  if(!wd.lastAdvanceAt){ wd.lastAdvanceAt=t; return; } // just switched on: give start() a full window
  if(wdUserPause){ wd.playing=false; wd.lastAdvanceAt=t; return; }
  if(mode==='brown'){
    const a=au; wd.ctx='audio';
    if(waitTap){ wd.playing=false; if(a&&(a.src||(a.getAttribute&&a.getAttribute('src')))){ try{ const p=a.play(); if(p&&p.then) p.then(()=>{ if(!want||mode!=='brown'||!waitTap) return; BN.on=true; waitTap=false; muted=false; brownTo(brownVol(),BROWN.fade); show(); setCredit(); setSession(); try{gate.classList.add('off');}catch(e){} }).catch(()=>{}); }catch(e){} } wd.lastAdvanceAt=t; return; }
    const playing=!!(BN.on&&a&&!a.paused&&a.readyState>=2);
    wd.playing=playing; wd.currentTime=a?+a.currentTime||0:0; wd.volume=a?+a.volume||0:0; wd.level=brownLevel();
    if(playing){ wdBrownAt=0; wd.lastAdvanceAt=t; try{ a.loop=true; }catch(e){} return; }
    if(a&&a.paused&&!a.error&&!wdUserPause){ try{ const p=a.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
    if(!wdBrownAt) wdBrownAt=t; if(t-wdBrownAt<WD.brownMs) return; wdBrownAt=0; wdNote('brown noise not running');
    return brownStart(false); }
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
  if(mode==='yoki'&&a) yokiEarly(a);
  if(isClipMode()&&a) talkEarly(a);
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
function brownLevel(){ if(mode==='brown'&&au&&!au.paused&&!au.ended) return +(au.volume||0); return 0; }
hookTweetPops();
if(LAYER) window.thrydLayerApi={next:()=>nextSound(), stop:()=>{ try{ stop(); }catch(e){} },
  tap:()=>{ if(!want) return; if(waitTap) return start(true); if(au&&au.paused&&!wdUserPause){ try{ const p=au.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} } },
  info:()=>{ const c=credit, y=document.getElementById('yoki_why'); return {mode, want, waitTap, muted, playing:!!(au&&!au.paused&&!au.ended&&(+au.currentTime||0)>0), paused:au?au.paused:true, t:au?au.currentTime:0, src:au&&au.src, volume:au?au.volume:0, song:ysong&&{id:ysong.id,title:ysong.title,artist:ysong.artist},
    credit:c?{text:c.textContent,href:(c.getAttribute&&c.getAttribute('href'))||'',title:c.title||'',cls:c.className}:null, lyric:lyr?{text:lyr.textContent,cls:lyr.className}:null, why:(y&&y.style&&y.style.opacity!=='0')?(y.textContent||''):'', wd:{recoveries:wd.recoveries,lastReason:wd.lastReason}}; } };
window.thrydLofi=window.thrydSound={level:brownLevel,set:m=>((Array.isArray(m)||/[+,|]/.test(String(m)))?setSet(m,true):setMode(m,true)),toggle:m=>setSet(SET.indexOf(m)>=0?SET.filter(x=>x!==m):SET.concat([m]),true),layerInfo:()=>{ const o={}; Object.keys(layers).forEach(m=>{ o[m]=layers[m].info; }); return o; },start:()=>start(true),stop:()=>setMode('off'),state:()=>({mode,modes:SET.slice(),layers:Object.keys(layers),want,waitTap,muted,tries,src:au&&au.src,paused:au?au.paused:true,t:au?au.currentTime:0,song:ysong&&{id:ysong.id,title:ysong.title,artist:ysong.artist},songs:ylist?ylist.length:0,lrc:ylrc.length,station:mode==='lofi'&&lofiSt().name,clip:talkCur&&{id:talkCur.id,title:talkCur.title,creator:talkCur.creator,license:talkCur.license,yt:talkCur.yt||null},yt:TYT.on?(TYT.cur&&TYT.cur.yt):null,clips:(talkLists[mode==='rain'?'rain':'talking']||[]).length,bad:talkBad.size,slow:Object.keys(talkSlow).length,
  brown:{mode:'audio',on:BN.on,gain:(mode==='brown'&&au)?+(+au.volume||0).toFixed(3):0,url:BROWN.url}})};
window.thrydSound.noteTweet=noteTweet; window.thrydSound.tweetEmojis=tweetEmojis; window.thrydSound.creditMarks=creditMarks; window.thrydSound.clipEmoji=clipEmoji; window.thrydSound.recentTweets=()=>recentTweetLines.slice();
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
if(!LAYER) all().then(gs=>gs.forEach(mount)).catch(()=>{});
})();
