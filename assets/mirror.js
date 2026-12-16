/* #thryd MIRROR (v736: the [[god]] panel drags into a screen corner like the [[god]] workstation, it may hang off an edge with its header strip kept grabbable, on release it snaps to the nearest corner, fully on screen, and the corner is remembered; v735: the 60 s list poll runs on lowheat's poll slot so it really is 60 s; v734: open MIRROR re-reads the agenda list every 60 s and redraws an open picker in place; v733: agenda list auto-updates and includes unlocked/live agendas with a status tag, cache-busted re-fetch on open; v723: each option shows all its safe lines, seated line highlighted; v722: option scan + centre-before-press, reading-time dwell, read/step mode, 0.1x speed, draggable [[god]] panel, no #thryd send button; v721): rematch your previous moves. ?mode=mirror&r=<token> (alias ?mode=replay&r=<token>)
   [[god]] panel centred over the stage on autopilot: seat line, card, picked lines, typed code typing into the input,
   sent ✓, story-map dots s → Hold, ⏪ ⏸ ⏩, scrub, speed 0.25x-4x, notes, Fork from here, lock recap, auto-continue. */
(function(root){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tokenFrom(search){var r='',m='';try{var q=new URLSearchParams(search||'');r=q.get('r')||'';m=(q.get('mode')||'').toLowerCase();}catch(e){}
  if(m!=='mirror'&&m!=='replay')return '';if(!/^rp_[A-Za-z0-9_-]{8,80}$/.test(r))return '';return r;}
function replayUrl(t){return 'data/replays/'+encodeURIComponent(t)+'.json';}
function tc(ms){var s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function tc4(ms){var s=Math.floor(ms/1000),f=Math.floor((ms%1000)/40);function p(n){return String(n).padStart(2,'0');}return p(Math.floor(s/3600))+':'+p(Math.floor(s/60)%60)+':'+p(s%60)+':'+p(f);}
function stripNum(s){return String(s||'').replace(/\s+/g,' ').trim();}
function clean(s){return stripNum(s).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,'').trim();}
function isPick(label,picks){var L=clean(label);if(!L){var RL=stripNum(label);if(!RL)return -1;return picks.findIndex(function(p){return stripNum(p)===RL;});}
  return picks.findIndex(function(p){var P=clean(p);return P&&(P.indexOf(L)>=0||L.indexOf(P)>=0);});}
// v723: every option shows all the lines of its safe description (numbered lines split on " / " or newlines), not just its label.
function descLines(desc){var s=String(desc||'').replace(/\s+$/,'');if(!s||/^\(picked line;/.test(s))return null;
  var year='';var ym=s.match(/\s+((?:19|20)\d{2})$/);if(ym){year=ym[1];s=s.slice(0,ym.index);}
  var title='',body=s;
  if(s.indexOf('\n')>=0){var L=s.split(/\n+/).map(function(x){return x.trim();}).filter(Boolean);
    if(L.length>1&&!/^\d+\.\s/.test(L[0])){title=L[0].replace(/[:\s]+$/,'');L=L.slice(1);}return {title:title,rows:L};}
  var m=s.match(/:\s+(?=\d+\.\s)/);if(m){title=s.slice(0,m.index).trim();body=s.slice(m.index+m[0].length);}
  else{var m2=s.match(/\s(?=1\.\s)/);if(m2){title=s.slice(0,m2.index).trim();body=s.slice(m2.index+1);}}
  var rows=body.split(' / ').map(function(x){return x.trim();}).filter(Boolean);
  if(year)title=title?title+' \u00b7 '+year:year;
  return {title:title,rows:rows};}
function lineKey(x){return clean(String(x||'').replace(/^\d+\.\s*/,'').replace(/[\u00ab\u00bb]/g,''));}
var SPEEDS=[0.1,0.25,0.5,1,1.5,2,3,4];   // v722: down to 0.1x
// v722 reading time: ~230 wpm for the card text + its option lines, floor 4 s, at 1x.
function wordsOf(s){var t=[s.prompt||s.text||'',s.narration||'',s.typed||''].concat((s.options||[]).map(function(o){return o.label||'';})).join(' ');
  return (String(t).match(/[^\s\u2014\u2013\-\u2022]+/g)||[]).length;}
function readingMs(s){return Math.max(4000,Math.round(wordsOf(s)*260));}

function nextSpeed(s,dir){var k=SPEEDS.indexOf(s);if(k<0)k=2;k=Math.max(0,Math.min(SPEEDS.length-1,k+dir));return SPEEDS[k];}
function order(idx){return Array.isArray(idx)?idx.slice():Object.keys(idx||{}).sort().map(function(k){return idx[k];});}
function nextToken(idx,cur){var v=order(idx);var k=v.indexOf(cur);if(k<0||v.length<2)return '';return v[(k+1)%v.length];}
function tagsIn(s){return (String(s||'').match(/\[\[[^\]]+\]\]|#[A-Za-z0-9_]+/g)||[]);}
function stats(D){var J=(D.steps||[]).filter(function(s){return s.kind==='job';}),tags={},calls=0,typed=0,lvp=0;
  J.forEach(function(s){(s.picks||[]).concat([s.typed||'']).forEach(function(x){tagsIn(x).forEach(function(t){tags[t]=1;});});
    if(s.typed){typed++;calls+=String(s.typed).split(';').filter(function(x){return x.trim();}).length;}
    if(s.gif&&(s.picks||[]).some(function(p){return /🎥|📷/.test(p);}))lvp++;});
  var g=D.growth||{};return {tags:Object.keys(tags).length,calls:calls,typed:typed,forced:g.forced,miracles:g.miracles,cr:g.changereality,lva:J.filter(function(s){return s.gif;}).length,lvp:lvp,picks:g.picks,jobs:J.length};}
var api={wordsOf:wordsOf,readingMs:readingMs,esc:esc,tokenFrom:tokenFrom,replayUrl:replayUrl,tc:tc,tc4:tc4,isPick:isPick,nextSpeed:nextSpeed,nextToken:nextToken,stats:stats,SPEEDS:SPEEDS};
if(typeof module!=='undefined'&&module.exports){module.exports=api;}
if(typeof document==='undefined')return;
var AG=[],D=null,TOK='',el=null,i=0,sub=0,timer=0,paused=false,speed=1,started=0,cd=0,cdT=0,REC=[],stopAfter=false;
var readMode=false,scanKey='',choreo=0,deferTyping=false;   // v722
try{var _sp=parseFloat(localStorage.getItem('thryd_mirror_speed'));if(SPEEDS.indexOf(_sp)>=0)speed=_sp;readMode=localStorage.getItem('thryd_mirror_read')==='1';}catch(e){}
var BOOT_SEARCH=location.search;
function cur(){return tokenFrom(location.search)?location.search:BOOT_SEARCH;}
function wants(){return !!tokenFrom(cur());}
function hideDemo(){['pick','slide'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='none';});document.body.classList.add('arp-on');}
function $(q){return el&&el.querySelector(q);}
// ---- v722: drag the whole [[god]] panel by its header (mouse + touch via pointer events); double-tap header = recentre ----
var POS_KEY='thryd_mirror_panel_pos';
function clampPanel(left,top){var w=el.offsetWidth,h=el.offsetHeight;var maxL=Math.max(0,window.innerWidth-w),maxT=Math.max(0,window.innerHeight-h);   // whole panel stays inside the viewport
  return {left:Math.min(maxL,Math.max(0,left)),top:Math.min(maxT,Math.max(0,top)),w:w};}
// ---- v736 (Jesuye 15 Dec 2026 7:41 PM ET "make the mirror draggable into the corner of the screen like the god workstation"):
// the [[god]] workstation (#aibox, intent_ai.js v623) may be dragged partly off any edge as long as a GRIP strip of its [[god]] header
// stays on screen; MIRROR now uses the same clamp while dragging, and on release tucks into the nearest corner the same way: the panel
// hangs off that corner with only a GRIP x header-height piece of its [[god]] header left on screen, so the projector stays clear.
// The corner is remembered (thryd_mirror_panel_pos {corner,left,top,vw,vh}); reload keeps it. Double-tap / double-click recentres.
var CORNER_GAP=8,CORNERS=['tl','tr','bl','br'],GRIP=120;   // GRIP = the workstation's grabbable header strip (intent_ai.js)
function headH(){var hd=el&&el.querySelector('.arp-head');var r=hd&&hd.getBoundingClientRect();return ((r&&r.height)||30)+((hd&&hd.offsetTop)||0)+1;}
function gripClamp(left,top){var w=el.offsetWidth||GRIP;var g=Math.min(GRIP,w);
  var minL=g-w,maxL=Math.max(minL,window.innerWidth-g),maxT=Math.max(0,window.innerHeight-headH());
  return {left:Math.min(maxL,Math.max(minL,left)),top:Math.min(maxT,Math.max(0,top)),w:w};}
function cornerPos(c){var w=el.offsetWidth,vw=window.innerWidth,vh=window.innerHeight,g=Math.min(GRIP,w);
  return {left:(c==='tr'||c==='br')?vw-g:g-w,top:(c==='bl'||c==='br')?Math.max(0,vh-headH()):0};}
function nearestCorner(){var r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  return (cy<window.innerHeight/2?'t':'b')+(cx<window.innerWidth/2?'l':'r');}
function placeFree(left,top){if(!el)return;var c=gripClamp(left,top);
  el.style.left=c.left+'px';el.style.top=c.top+'px';el.style.right='auto';el.style.bottom='auto';el.style.transform='none';el.style.width=c.w+'px';
  el.dataset.moved='1';delete el.dataset.corner;delete el.dataset.tucked;return c;}
function placeCorner(c){if(!el||CORNERS.indexOf(c)<0)return;var p=cornerPos(c);placeFree(p.left,p.top);el.dataset.corner=c;el.dataset.tucked='1';}
function saveCorner(c){try{var p=cornerPos(c);localStorage.setItem(POS_KEY,JSON.stringify({corner:c,left:Math.round(p.left),top:Math.round(p.top),vw:window.innerWidth,vh:window.innerHeight}));}catch(e){}}
function onScreenShare(){var r=el.getBoundingClientRect();var w=Math.max(0,Math.min(r.right,window.innerWidth)-Math.max(r.left,0)),h=Math.max(0,Math.min(r.bottom,window.innerHeight)-Math.max(r.top,0));
  return (r.width&&r.height)?(w*h)/(r.width*r.height):1;}
function snapToCorner(){var c=nearestCorner();placeCorner(c);saveCorner(c);moveGhostAlong();return c;}
function settleAfterDrag(){return snapToCorner();}   // release always docks into the nearest corner; double-tap the header brings it back to the centre
function placePanel(left,top){if(!el)return;var c=clampPanel(left,top);
  el.style.left=c.left+'px';el.style.top=c.top+'px';el.style.right='auto';el.style.bottom='auto';el.style.transform='none';el.style.width=c.w+'px';el.dataset.moved='1';return c;}
function savePanelPos(){try{var r=el.getBoundingClientRect();localStorage.setItem(POS_KEY,JSON.stringify({left:Math.round(r.left),top:Math.round(r.top)}));}catch(e){}}
function resetPanelPos(){if(!el)return;['left','top','right','bottom','transform','width'].forEach(function(k){el.style[k]='';});delete el.dataset.moved;delete el.dataset.corner;try{localStorage.removeItem(POS_KEY);}catch(e){}moveGhostAlong();}
function applyPanelPos(){try{var p=JSON.parse(localStorage.getItem(POS_KEY)||'null');if(!p)return;
  if(p.corner&&CORNERS.indexOf(p.corner)>=0){placeCorner(p.corner);return;}
  if(isFinite(p.left)&&isFinite(p.top)){placeFree(p.left,p.top);settleAfterDrag();}}catch(e){}}   // v722 saved a free position: tuck it only if it sits at an edge
function reclampPanel(){if(!el||el.dataset.moved!=='1')return;if(el.dataset.corner)placeCorner(el.dataset.corner);else{var r=el.getBoundingClientRect();placeFree(r.left,r.top);}moveGhostAlong();}
function moveGhostAlong(){if(!G||!G.classList.contains('on')||!el)return;var s=D&&D.steps[i];if(!s||s.kind!=='job')return;var t=$('.arp-newest')||$('.arp-in');if(t)ghostMove(t);}
function bindPanelDrag(){var head=$('.arp-head');if(!head)return;var lastTap=0,suppressClick=false;
  head.addEventListener('pointerdown',function(ev){
    if(ev.pointerType==='mouse'&&ev.button!==0)return;
    if(ev.target.closest&&ev.target.closest('button,input,select,a,label'))return;
    var r=el.getBoundingClientRect(),sx=ev.clientX,sy=ev.clientY,sl=r.left,st=r.top,moved=false;
    try{head.setPointerCapture(ev.pointerId);}catch(e){}
    function move(e2){var dx=e2.clientX-sx,dy=e2.clientY-sy;if(!moved&&Math.hypot(dx,dy)<5)return;moved=true;el.classList.add('arp-dragging');placeFree(sl+dx,st+dy);moveGhostAlong();if(e2.cancelable)e2.preventDefault();}
    function up(){head.removeEventListener('pointermove',move);head.removeEventListener('pointerup',up);head.removeEventListener('pointercancel',up);el.classList.remove('arp-dragging');
      try{head.releasePointerCapture(ev.pointerId);}catch(e){}
      if(moved){settleAfterDrag();suppressClick=true;   // v736: release = snap into the nearest corner
      setTimeout(function(){suppressClick=false;},350);lastTap=0;return;}
      var now=Date.now();if(now-lastTap<350){resetPanelPos();lastTap=0;}else lastTap=now;}
    head.addEventListener('pointermove',move,{passive:false});head.addEventListener('pointerup',up);head.addEventListener('pointercancel',up);
  });
  head.addEventListener('click',function(e){if(suppressClick){e.stopPropagation();e.preventDefault();}},true);
  head.addEventListener('dblclick',function(e){if(e.target.closest&&e.target.closest('button,input,select,a,label'))return;resetPanelPos();});
}
function build(){el=document.createElement('div');el.id='arp';
  el.innerHTML='<div class="arp-head"><span class="arp-god">[[god]]</span><span class="arp-pill arp-recb"><i class="arp-recdot"></i> MIRROR · autopilot <span class="arp-tc">00:00:00:00</span></span><span class="arp-dots">······</span><span class="arp-pill arp-milk">🥛 milk</span><span class="arp-pill arp-spice">🔥 1</span><button class="arp-agbtn" data-a="agendas" title="all your agendas">▦ agendas</button><span class="arp-faint">Share</span><span class="arp-faint">Prev</span></div>'+
  '<div class="arp-body"></div>'+
  '<div class="arp-menu"><span>⊕ New</span><span>✎ Draw</span><span>✦ Prayers</span><span>⚖ Court</span><span>◎ Real life</span><span class="arp-menuag" data-a="agendas">▦ Agendas</span><span>··· More</span><span class="arp-livebtn">◉ Live</span></div>'+
  '<div class="arp-menu arp-menu2"><span>🔒 Lock now</span><span>✧ Make the Hold</span><span>🐦 Show lines as tweets</span><span>📣 Publish</span></div>'+
  '<div class="arp-mapwrap"><span class="arp-moves"></span><div class="arp-map"></div></div>'+
  '<div class="arp-ctl"><button class="arp-sq" data-a="prev" title="back (← or [)">⏪</button><button class="arp-sq arp-pp" data-a="pp" title="play/pause (space)">⏸</button><button class="arp-sq" data-a="next" title="forward (→ or ])">⏩</button>'+
  '<input class="arp-scrub" type="range" min="1" max="1" value="1" aria-label="scrub">'+
  '<span class="arp-gap"></span><input class="arp-speed" type="range" min="0" max="7" step="1" value="3" aria-label="speed (0.1× to 4×)"><span class="arp-spv">1×</span>'+
  '<button class="arp-tag arp-read" data-a="read" title="read mode: autopilot waits; tap next ▸ for each step">📖 read</button><button class="arp-tag arp-nextstep" data-a="step" title="next step">next ▸</button>'+
  '<button class="arp-tag" data-a="note">✎ notes</button><button class="arp-tag arp-fork" data-a="fork">⑂ Fork from here</button></div>';
  document.body.appendChild(el);
  el.addEventListener('click',onClick);el.addEventListener('change',onChange);
  $('.arp-scrub').addEventListener('input',function(e){go(parseInt(e.target.value,10)-1,true);});
  $('.arp-speed').addEventListener('input',function(e){setSpeed(SPEEDS[+e.target.value]||1,true);});
  bindPanelDrag();applyPanelPos();window.addEventListener('resize',reclampPanel);
  if(window.ResizeObserver){try{new ResizeObserver(function(){if(el&&el.dataset.corner&&!el.classList.contains('arp-dragging'))placeCorner(el.dataset.corner);}).observe(el);}catch(e){}}   // v736: keep a cornered panel in its corner when its content changes height
  syncSpeedUI();syncReadUI();
  document.addEventListener('keydown',onKey);
  setInterval(function(){if(!paused&&started&&el)$('.arp-tc').textContent=tc4(Date.now()-started);},80);}
function syncSpeedUI(){if(!el)return;var k=SPEEDS.indexOf(speed);if(k<0)k=SPEEDS.indexOf(1);$('.arp-speed').value=k;$('.arp-spv').textContent=speed+'×';}
function setSpeed(s,keep){speed=s;try{localStorage.setItem('thryd_mirror_speed',String(s));}catch(e){}syncSpeedUI();if(keep&&!paused&&!readMode&&D){clearTimeout(timer);timer=setTimeout(tick,Math.min(dwell(D.steps[i]),1500/speed));}}
function syncReadUI(){if(!el)return;var b=$('.arp-read');if(b){b.classList.toggle('on',readMode);b.setAttribute('aria-pressed',readMode?'true':'false');b.textContent=readMode?'📖 reading':'📖 read';}el.classList.toggle('arp-readmode',readMode);}
function setRead(on){readMode=!!on;try{localStorage.setItem('thryd_mirror_read',readMode?'1':'0');}catch(e){}syncReadUI();clearTimeout(timer);if(!readMode&&!paused)timer=setTimeout(tick,dwell(D&&D.steps[i]));}
// v722 dwell per sub-step: the card's reading time (1x) spread over its sub-steps, never under 1.2 s at 1x, divided by speed.
function dwell(s){if(!s)return 2600/speed;var n=(s.kind==='job'?(s.picks||[]).length+4:2);return Math.max(readingMs(s)/n,1200)/speed;} 
function onKey(e){if(!el||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||''))return;
  if(e.key==='['||e.key==='ArrowLeft'){go(Math.max(0,i-1),true);}else if(e.key===']'||e.key==='ArrowRight'){go(i+1,true);}
  else if(e.key==='.'){step();}else if(e.key===' '){e.preventDefault();toggle();}
  else if(e.key==='-'){setSpeed(nextSpeed(speed,-1));}else if(e.key==='+'||e.key==='='){setSpeed(nextSpeed(speed,1));}}
function toggle(){paused=!paused;$('.arp-pp').textContent=paused?'▶':'⏸';if(!paused&&!readMode)tick();else clearTimeout(timer);}
function step(){clearTimeout(timer);var s=D.steps[i];if(sub<maxSub(s)){sub++;render();}else go(i+1,true);}
function forkText(){var s=D.steps[i]||{};var J=D.steps.slice(0,i+1).filter(function(x){return x.kind==='job';});
  return 'fork '+(D.run||'')+' from '+(s.card||'')+'\n'+JSON.stringify({parent_run:D.run,parent_token:TOK,from_card:s.card,seeded_through:J.map(function(x){return {card:x.card,picks:x.picks,typed:x.typed||undefined};})},null,1);}
function onClick(e){var t=e.target.closest&&e.target.closest('[data-a],[data-go]');if(!t)return;
  if(t.dataset.go!=null){go(+t.dataset.go,true);return;}
  var a=t.dataset.a;
  if(a==='pp')toggle();else if(a==='next')go(i+1,true);else if(a==='prev')go(Math.max(0,i-1),true);
  else if(a==='read'){setRead(!readMode);}else if(a==='step'){step();}
  else if(a==='fork'){var tx=forkText();try{navigator.clipboard.writeText(tx);}catch(x){}
    var m=document.createElement('div');m.className='arp-modal';m.innerHTML='<div class="arp-mh">⑂ Fork from here</div><div class="arp-ms">Paste this in your #thryd chat. It starts a new agenda from this card and keeps everything before it.</div><pre>'+esc(tx)+'</pre><div><button data-a="mclose">Close</button> <span class="arp-ok">Copied</span></div>';el.appendChild(m);}
  else if(a==='mclose'){var mm=$('.arp-modal');if(mm)mm.remove();}
  else if(a==='note'){var k='thryd_mirror_note_'+TOK+'_'+((D.steps[i]||{}).card||'');var v=prompt('notes for '+((D.steps[i]||{}).card||'')+' (kept on this device)',localStorage.getItem(k)||'');if(v!=null){localStorage.setItem(k,v);render();}}
  else if(a==='stay'){cancelCd();}else if(a==='goon'){cancelCd();nextAgenda();}
  else if(a==='first'){cancelCd();switchTo(REC[0]);}
  else if(a==='agendas'){picker();}
  else if(a==='pick'){var pk=$('.arp-picker');if(pk)pk.remove();cancelCd();switchTo(t.dataset.t);}
  else if(a==='pclose'){var pk2=$('.arp-picker');if(pk2)pk2.remove();}}
function agLabel(t){var x=AG.find(function(a){return a.token===t;});return x?(x.run+' · '+String(x.played||'').slice(0,10)+' · '+(x.s||'?')+' → '+(x.d||'?')+' · '+x.jobs+' jobs'):t;}
function picker(){var old=$('.arp-picker');if(old){old.remove();return;}
  loadRec().then(function(){if(el&&!$('.arp-picker'))pickerDraw();});}   // v733: fresh list each time the picker opens
function pickerDraw(){var m=document.createElement('div');m.className='arp-picker';
  m.innerHTML='<div class="arp-mh">▦ your agendas ('+REC.length+') <button data-a="pclose">×</button></div><div class="arp-ms">newest first · locked and in-progress agendas · tap one to rematch it · autopilot runs on through all of them</div>'+REC.map(function(t,k){var x=AG.find(function(a){return a.token===t;})||{run:t};return '<button class="arp-agrow'+(t===TOK?' cur':'')+'" data-a="pick" data-t="'+esc(t)+'"><b>'+(k+1)+'</b><span>'+esc(x.run)+'</span><span>'+esc(String(x.played||'').slice(0,10))+'</span><span class="arp-agsd">'+esc((x.s||'?')+' → '+(x.d||'?'))+'</span><span>'+esc(x.jobs||'')+' jobs'+(x.hold?' · 🕊️':'')+(x.gifs?' · 🎥'+x.gifs:'')+(agStatus(x)?' · <i class="arp-agstat'+(x.status==='live'?' live':'')+'" style="font-style:normal;'+(x.status==='live'?'color:#7CFC9A;font-weight:700':'opacity:.75')+'">'+esc(agStatus(x))+'</i>':'')+'</span></button>';}).join('');
  el.appendChild(m);var c=m.querySelector('.cur');if(c&&c.scrollIntoView)try{c.scrollIntoView({block:'center'});}catch(e){}}
function onChange(e){var t=e.target;if(t.classList.contains('arp-cmp')&&t.value){cancelCd();switchTo(t.value);}if(t.classList.contains('arp-stop')){stopAfter=t.checked;if(stopAfter)cancelCd();}}
function note(s){try{return localStorage.getItem('thryd_mirror_note_'+TOK+'_'+s.card)||'';}catch(e){return '';}}
function map(){var N=D.steps.length,lo=Math.max(0,Math.min(i-5,N-11)),hi=Math.min(N,lo+11),idx=[];for(var k=lo;k<hi;k++)idx.push(k);
  if(idx[0]!==0)idx[0]=0;if(idx[idx.length-1]!==N-1)idx[idx.length-1]=N-1;
  var pct=idx.length>1?Math.max(0,idx.findIndex(function(k){return k>=i;}))/(idx.length-1)*100:0;
  $('.arp-map').innerHTML='<i class="arp-line"><b style="width:'+pct+'%"></b></i>'+idx.map(function(k){var s=D.steps[k];var lab=s.kind==='lock'?'Hold':(s.card==='s'?'s:':s.card);
    return '<button class="arp-dot '+(k<i?'done':'')+(k===i?' now':'')+(s.gif?' lv':'')+'" data-go="'+k+'" title="'+esc(s.card+(s.when?' · '+s.when:''))+'"><u></u><span>'+esc(lab)+'</span></button>';}).join('');
  var s=D.steps[i]||{};$('.arp-moves').textContent=(D.counter||'Moves')+' '+(s.moves!=null?s.moves:seats(i));}
function seats(n){var c=0;for(var k=0;k<=n&&k<D.steps.length;k++)c+=(D.steps[k].picks||[]).length;return c;}
function cmpSelect(){return '<select class="arp-cmp"><option value="">compare with my earlier agenda…</option>'+REC.filter(function(t){return t!==TOK;}).map(function(t){return '<option value="'+esc(t)+'">'+esc(agLabel(t))+'</option>';}).join('')+'</select>';}
function recap(){var S=stats(D);var rows=[['lines you picked',S.picks],['tags you used',S.tags],['code calls logged',S.calls],['code calls from your picks or notes',S.typed],['forced !',S.forced],['miracles logged',S.miracles],['changereality',S.cr],['🎥 liveviews',S.lva+' archived · '+S.lvp+' picked']];
  var h='<div class="arp-recap"><div class="arp-rh">your control · '+esc(D.run||'')+'</div><table>'+rows.filter(function(r){return r[1]!=null;}).map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>';}).join('')+'</table>'+
    '<div class="arp-hold"><span class="arp-rh">🕊️ [[poetry]]</span> '+(D.hold?'<div class="arp-holdt">'+esc(String(D.hold).replace(/\*\*/g,''))+'</div>':'<i>not recorded</i>')+'</div>'+cmpSelect()+'</div>';
  var nt=REC[REC.indexOf(TOK)+1];
  if(nt&&!stopAfter)h+='<div class="arp-box"><div class="arp-rh">NEXT AGENDA IN <b class="arp-cdn">'+cd+'</b>s</div><button data-a="goon">▶ go now</button> <button data-a="stay">cancel</button></div>';
  else h+='<div class="arp-box"><div class="arp-rh">THAT\'S ALL YOUR AGENDAS</div><button data-a="first">↺ play from the first again</button> <label><input type="checkbox" class="arp-stop"'+(stopAfter?' checked':'')+'> stop after this one</label></div>';
  return h;}
function render(){var s=D.steps[i];if(!s)return;var b=$('.arp-body'),h='';
  deferTyping=!!(s.kind==='job'&&String(s.typed||'').trim()&&(sub===(s.picks||[]).length+1||sub===(s.picks||[]).length+2));
  $('.arp-spice').textContent=(D.spice?String(D.spice).replace(/[^🌶️🔥]/gu,'').slice(0,6)||'🔥':'🔥')+' '+((D.steps.filter(function(x){return x.kind==='job';})).length);
  var sc=$('.arp-scrub');sc.max=D.steps.length;sc.value=i+1;
  if(s.kind==='job'){var picks=s.picks||[],shown=Math.min(sub,picks.length),J=D.steps.filter(function(x){return x.kind==='job';}),jn=J.indexOf(s)+1;
    if(sub>picks.length+1)h+='<div class="arp-seat">✓ '+esc(s.card)+' seated · '+(s.cast&&s.cast.length?esc(s.cast.slice(0,2).join(' & '))+' · ':'')+'Moves: '+seats(i)+' · '+jn+'/'+J.length+' seated</div>'+(s.narration?'<div class="arp-note0">'+esc(s.narration)+'</div>':'');
    var pr=String(s.prompt||'').replace(/^j\d+:\s*/,'');
    h+='<div class="arp-card"><span class="arp-badge">'+esc(s.card)+'</span> '+esc(pr)+'</div>';
    if(s.when)h+='<div class="arp-help">'+esc(s.when)+(s.cast&&s.cast.length?' · '+esc(s.cast.join(', ')):'')+'</div>';
    h+='<div class="arp-opts">'+(s.options||[]).map(function(o){var sp=picks.slice(0,shown);var k=isPick(o.label,sp);var cls='arp-opt'+(k>=0?' on':'')+(k>=0&&k===shown-1&&sub<=picks.length?' arp-land arp-newest':'')+(/🎥|📷/.test(o.label)?' arp-lvopt':'');
      var dl=descLines(o.desc);var inner;
      if(dl&&dl.rows.length>1){var LK=lineKey(o.label);var seatIdx=-1;
        dl.rows.forEach(function(r,ix){if(seatIdx<0&&/«[\s\S]*»/.test(r))seatIdx=ix;});
        if(seatIdx<0)dl.rows.forEach(function(r,ix){var R=lineKey(r);if(seatIdx<0&&LK&&R&&(R.indexOf(LK)>=0||LK.indexOf(R)>=0))seatIdx=ix;});
        inner='<div class="arp-olines">'+(dl.title?'<div class="arp-otitle">'+esc(dl.title)+'</div>':'')+dl.rows.map(function(r,ix){var st=k>=0&&ix===seatIdx;return '<div class="arp-oline'+(st?' seated':'')+'">'+esc(r)+'</div>';}).join('')+'</div>';}
      else inner='<span'+(k>=0?' class="arp-oline seated"':'')+'>'+esc(o.label)+'</span>';
      return '<div class="'+cls+'">'+inner+(k>=0?'<b class="arp-ord">'+(k+1)+'</b>':'')+'</div>';}).join('')+'</div>';
    if(s.gif&&shown)h+='<figure class="arp-lv"><img src="'+esc(s.gif)+'" alt="🎥 liveview '+esc(s.card)+'"><figcaption>🎥 liveview · '+esc(s.card)+'</figcaption></figure>';
    var full=String(s.typed||''),n=sub>picks.length+1?full.length:(sub>picks.length?Math.ceil(full.length*0.5):0),sent=sub>picks.length+1;
    if(deferTyping&&full&&n)n=0;   // v722: typed out only after the input is in view
    h+='<div class="arp-input"><span class="arp-in'+(n?'':' ph')+'">'+(n?esc(full.slice(0,n))+(n<full.length?'▍':''):'or type your own line')+'</span>'+(sent&&!deferTyping?'<span class="arp-st">✓ seated'+(s.narration?' · '+esc(String(s.narration).slice(0,60)):' · seat message not recorded')+'</span><span class="arp-sent">sent ✓</span>':'')+'</div>';
    if(full&&n)h+='<pre class="arp-codecol"><b>code</b>'+esc(full.split(';').filter(function(x){return x.trim();}).slice(0,sent?99:1).map(function(x){return x.trim()+';';}).join('\n'))+'</pre>';
    if(sub>picks.length+2)h+='<div class="arp-why"><b>why the next card came up</b>'+(s.narration?esc(s.narration):'<i>not recorded</i>')+'</div>';
    var nt=note(s);if(nt)h+='<div class="arp-mynote">✎ '+esc(nt)+'</div>';}
  else if(s.kind==='lock'){h+=recap();}
  else if(s.card==='s'){h+='<div class="arp-card"><span class="arp-badge">s:</span> '+esc(s.text||'')+'</div><div class="arp-mono">destination · d: '+esc((D.steps[1]||{}).text||'')+'</div><div class="arp-mono">'+esc(D.run||'')+' · m '+esc(((D.steps[2]||{}).text)||'')+'</div><div class="arp-mono">Your agenda, played back by the [[god]] panel on autopilot. ► plays it like a film; ← → step card by card.</div>';}
  else{h+='<div class="arp-card"><span class="arp-badge">'+esc(s.card)+':</span> '+esc(s.text||'')+'</div>';}
  b.innerHTML=h;b.scrollTop=0;map();afterRender(s);}
var G=null;function ghost(){if(G)return G;G=document.createElement('div');G.className='arp-ghost';G.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l14 9-6 1.2L8 19z" fill="#f0b35a" stroke="#1a1206" stroke-width="1.2"/></svg>';document.body.appendChild(G);return G;}
function ghostHide(){if(G)G.classList.remove('on');}
function ghostMove(t){if(!t){ghostHide();return null;}var r=t.getBoundingClientRect(),x=r.left+Math.min(r.width-20,r.width*0.7),y=r.top+r.height/2,g=ghost();g.classList.add('on');g.style.transform='translate('+x+'px,'+y+'px)';return {g:g,x:x,y:y};}
function ghostPress(t){var m=ghostMove(t);if(!m)return;setTimeout(function(){if(!el)return;var mm=ghostMove(t)||m;mm.g.classList.add('press');var rp=document.createElement('div');rp.className='arp-ripple';rp.style.left=(mm.x+3)+'px';rp.style.top=(mm.y+3)+'px';document.body.appendChild(rp);
  el.dataset.phase='pressed';el.dataset.pressedVisible=inBodyView(t)?'1':'0';el.dataset.pressedAt=String(Date.now());
  setTimeout(function(){rp.remove();mm.g.classList.remove('press');},600);},Math.min(560,700/Math.sqrt(speed)));}
// ---- v722: scroll the option list so every option is seen before the ghost presses a line ----
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function animMs(base){return Math.max(300,Math.min(2600,base/Math.sqrt(Math.max(speed,0.1))));}
function bodyBox(){return $('.arp-body');}
function inBodyView(node){var b=bodyBox();if(!b||!node)return false;var br=b.getBoundingClientRect(),nr=node.getBoundingClientRect();
  return nr.top>=br.top-2&&nr.bottom<=br.bottom+2;}
function clampScroll(v){var b=bodyBox();var max=Math.max(0,b.scrollHeight-b.clientHeight);return Math.max(0,Math.min(max,v));}
function scrollFor(node,align){var b=bodyBox();if(!b||!node)return 0;var br=b.getBoundingClientRect(),nr=node.getBoundingClientRect();var top=b.scrollTop+(nr.top-br.top);
  if(align==='start')return clampScroll(top-6);if(align==='end')return clampScroll(top+nr.height-b.clientHeight+6);
  return clampScroll(top-(b.clientHeight-nr.height)/2);}
function smoothScroll(to,ms,id){var b=bodyBox();return new Promise(function(res){if(!b){res();return;}
  var from=b.scrollTop,d=to-from,t0=performance.now();if(Math.abs(d)<2){res();return;}
  function f(t){if(id!==choreo||!el){res();return;}var p=Math.min(1,(t-t0)/ms),e=p<0.5?2*p*p:1-Math.pow(-2*p+2,2)/2;b.scrollTop=from+d*e;if(p<1)requestAnimationFrame(f);else res();}
  requestAnimationFrame(f);});}
function scanOptions(id){var b=bodyBox();var opts=b?[].slice.call(b.querySelectorAll('.arp-opt')):[];if(!opts.length)return Promise.resolve();
  el.dataset.phase='scan';var start=scrollFor(opts[0],'start'),end=scrollFor(opts[opts.length-1],'end');
  return smoothScroll(start,animMs(500),id).then(function(){if(id!==choreo)return;
    if(Math.abs(end-b.scrollTop)<8&&Math.abs(end-start)<8){ // every option already fits: sweep a highlight over them instead
      var k=0;function sweep(){if(id!==choreo)return Promise.resolve();opts.forEach(function(o){o.classList.remove('arp-scan');});if(k>=opts.length)return Promise.resolve();opts[k++].classList.add('arp-scan');return wait(animMs(260)).then(sweep);}
      return sweep();}
    return smoothScroll(end,animMs(1500),id);}).then(function(){opts.forEach(function(o){o.classList.remove('arp-scan');});});}
function typeOut(s,id){var full=String(s.typed||''),picks=s.picks||[];var sent=sub>picks.length+1;var target=sent?full.length:Math.ceil(full.length*0.5);
  var inp=$('.arp-in');if(!inp||!full||!target)return Promise.resolve();inp.classList.remove('ph');
  var k=0,chunk=Math.max(1,Math.ceil(target/26));
  function one(){if(id!==choreo||!el)return Promise.resolve();k=Math.min(target,k+chunk);inp.textContent=full.slice(0,k)+(k<full.length?'▍':'');
    if(k<target)return wait(Math.max(35,Math.min(400,90/speed))).then(one);   // typing pace, scaled by speed
    var inputRow=$('.arp-input');
    if(!$('.arp-codecol')&&inputRow){var pre=document.createElement('pre');pre.className='arp-codecol';
      pre.innerHTML='<b>code</b>'+esc(full.split(';').filter(function(x){return x.trim();}).slice(0,sent?99:1).map(function(x){return x.trim()+';';}).join('\n'));inputRow.parentNode.insertBefore(pre,inputRow.nextSibling);}
    if(sent&&inputRow&&!$('.arp-sent')){var st=document.createElement('span');st.className='arp-st';st.textContent='✓ seated'+(s.narration?' · '+String(s.narration).slice(0,60):' · seat message not recorded');
      var sb=document.createElement('span');sb.className='arp-sent';sb.textContent='sent ✓';inputRow.appendChild(st);inputRow.appendChild(sb);}
    return Promise.resolve();}
  return one();}
function afterRender(s){var id=++choreo;if(!el)return;el.dataset.phase='show';delete el.dataset.pressedVisible;
  var p=Promise.resolve();
  if(s&&s.kind==='job'){var picks=s.picks||[];var key=TOK+'|'+i;
    var pickStep=sub>=1&&sub<=picks.length;
    var typeStep=!!String(s.typed||'').trim()&&(sub===picks.length+1||sub===picks.length+2);
    if(pickStep){ghostHide();
      if(scanKey!==key){scanKey=key;p=p.then(function(){return wait(animMs(500));}).then(function(){return scanOptions(id);});}
      p=p.then(function(){if(id!==choreo)return;var t=$('.arp-newest');if(!t)return;el.dataset.phase='centre';
        return smoothScroll(scrollFor(t,'center'),animMs(700),id).then(function(){if(id!==choreo)return;return wait(animMs(250));}).then(function(){if(id!==choreo)return;ghostPress(t);});});
    }else if(typeStep){ghostHide();
      p=p.then(function(){if(id!==choreo)return;var inp=$('.arp-input');el.dataset.phase='input';return inp?smoothScroll(scrollFor(inp,'center'),animMs(700),id):null;})
       .then(function(){if(id!==choreo)return;return wait(animMs(200));})
       .then(function(){if(id!==choreo)return;return typeOut(s,id);})
       .then(function(){if(id!==choreo)return;var code=$('.arp-codecol');if(code&&!inBodyView(code))return smoothScroll(scrollFor(code,'center'),animMs(600),id);})
       .then(function(){if(id!==choreo)return;ghostMove($('.arp-in'));});
    }else{ghostHide();if(sub===0)scanKey='';}
  }else ghostHide();
  return p.then(function(){if(id!==choreo)return;scheduleNext();});}
function scheduleNext(){clearTimeout(timer);if(paused||readMode||!D||!el)return;var s=D.steps[i];
  if(s&&s.kind==='lock'){startCd();return;}
  timer=setTimeout(tick,dwell(s));}
function maxSub(s){return s.kind==='job'?(s.picks||[]).length+3:1;}
function cancelCd(){clearInterval(cdT);cdT=0;cd=0;}
function switchTo(t){if(!t)return;var q=new URLSearchParams(location.search);q.set('mode','mirror');q.set('r',t);q.delete('step');
  try{history.replaceState(null,'','?'+q.toString());}catch(e){}BOOT_SEARCH='?'+q.toString();load(t);}
function nextAgenda(){switchTo(REC[REC.indexOf(TOK)+1]);}
function go(n,user){cancelCd();clearTimeout(timer);i=((n%D.steps.length)+D.steps.length)%D.steps.length;sub=0;scanKey='';render();}
function startCd(){if(cdT||stopAfter||!REC[REC.indexOf(TOK)+1])return false;cd=5;cdT=-1;render();if(cdT!==-1)return true;cdT=setInterval(function(){cd--;var c=$('.arp-cdn');if(c)c.textContent=cd;if(cd<=0){cancelCd();nextAgenda();}},1000);return true;}
function tick(){clearTimeout(timer);if(paused||readMode||!D)return;var s=D.steps[i];
  if(sub<maxSub(s)){sub++;}else if(s.kind==='lock'){if(cdT||startCd()||stopAfter||REC.length)return;i=0;sub=0;}else{i=(i+1)%D.steps.length;sub=0;}
  render();}
function load(t){TOK=t;clearTimeout(timer);cancelCd();$('.arp-body').textContent='loading…';
  fetch(replayUrl(t),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){D=j;i=0;sub=0;try{var st=parseInt(new URLSearchParams(cur()).get('step')||'0',10);if(st>0&&st<=D.steps.length){i=st-1;sub=99;}}catch(e){}started=Date.now();scanKey='';render();
    var rn=document.getElementById('run');if(rn)rn.textContent=j.run||'';})
  .catch(function(){$('.arp-body').textContent='this mirror link is not valid';});}
// v733: the list auto-updates (tools/mirror_sync.py publishes new agendas, locked or not), so every read is cache-busted
// and the agenda list is re-fetched whenever MIRROR or its agenda picker opens.
function fresh(u){return u+(u.indexOf('?')<0?'?':'&')+'t='+Date.now();}
function loadRec(){var pa=fetch(fresh('data/replays/agendas.json'),{cache:'no-store'}).then(function(r){return r.ok?r.json():[];}).then(function(x){if(Array.isArray(x))AG=x;}).catch(function(){});
  var pr=fetch(fresh('data/replays/recent.json'),{cache:'no-store'}).then(function(r){return r.ok?r.json():[];}).catch(function(){return [];}).then(function(x){if(Array.isArray(x)&&x.length)REC=x;return REC;});
  return Promise.all([pa,pr]).then(function(){return REC;});}
function agStatus(x){var st=x&&x.status;if(!st)return '';return st==='live'?'● live':st;}
// v734: while MIRROR is open, re-read the agenda list every 60 s (cache-busted). If it changed, REC/AG update and an open
// agenda picker is redrawn in place, so a newly created agenda shows up without a reload. The replay being watched is never reloaded.
var LIST_POLL_MS=60000,listPoll=0;
function sigOf(){return JSON.stringify(REC)+'|'+JSON.stringify(AG.map(function(a){return [a.token,a.status,a.jobs,a.played];}));}
function refreshPicker(){var m=el&&$('.arp-picker');if(!m)return;var top=m.scrollTop;m.remove();pickerDraw();var n=$('.arp-picker');if(n)n.scrollTop=top;}
function pollList(){if(!el||document.hidden)return;var before=sigOf();loadRec().then(function(){if(!el)return;if(sigOf()!==before)refreshPicker();});}
// lowheat.js stretches plain setInterval(>=60 s) to 3 min, so use its poll slot with the same 60 s pace (paused while the tab is hidden, one refresh on return).
function startListPoll(){if(listPoll)return;listPoll=(window.LH&&typeof LH.poll==='function')?LH.poll(pollList,LIST_POLL_MS,LIST_POLL_MS):setInterval(pollList,LIST_POLL_MS);}
function stopListPoll(){clearInterval(listPoll);listPoll=0;}
function open(){var t=tokenFrom(cur());if(!t)return false;hideDemo();if(!el)build();loadRec();load(t);startListPoll();return true;}
function close(){if(G){G.remove();G=null;}clearTimeout(timer);cancelCd();document.removeEventListener('keydown',onKey);stopListPoll();if(el){el.remove();el=null;}document.body.classList.remove('arp-on');}
root.ThrydAgendaReplay={wants:wants,open:open,close:close,api:api};
// header menu: the REPLAY item is now MIRROR and opens the most recent mirror; LIVE leaves it.
window.addEventListener('click',function(e){var b=e.target&&e.target.closest&&e.target.closest('#modes [data-m]');if(!b)return;
  if(b.dataset.m==='replay'){e.preventDefault();e.stopImmediatePropagation();
    loadRec().then(function(rec){var t=TOK||rec[0];if(!t)return;
      var q=new URLSearchParams(location.search);q.set('mode','mirror');q.set('r',t);try{history.pushState(null,'','?'+q.toString());}catch(x){}BOOT_SEARCH='?'+q.toString();
      if(!el){open();setTimeout(function(){if(el&&!$('.arp-picker'))picker();},900);}else picker();});}
  else if(el){close();var q=new URLSearchParams(location.search);q.delete('r');q.delete('step');if(q.get('mode')==='mirror'||q.get('mode')==='replay')q.delete('mode');BOOT_SEARCH='?'+q.toString();try{history.pushState(null,'','?'+q.toString());}catch(x){}}},true);
function label(){document.querySelectorAll('#modes [data-m=replay]').forEach(function(b){if(b.textContent!=='MIRROR')b.textContent='MIRROR';});}
function boot(){label();if(wants()){open();setInterval(hideDemo,2000);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})(typeof window!=='undefined'?window:globalThis);
