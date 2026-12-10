/* #thryd MIRROR (v720): agenda replay on autopilot. ?mode=mirror&r=<token> (alias ?mode=replay&r=<token>)
   film/step modes, speed 0.25x-4x, scrub, keys [ ] . space, liveview GIFs on 🎥 picks, story-map path,
   growth recap ("your control"), Hold only if recorded, fork, notes, auto-continue to the next agenda. */
(function(root){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function tokenFrom(search){var r='',m='';try{var q=new URLSearchParams(search||'');r=q.get('r')||'';m=(q.get('mode')||'').toLowerCase();}catch(e){}
  if(m!=='mirror'&&m!=='replay')return '';if(!/^rp_[A-Za-z0-9_-]{8,80}$/.test(r))return '';return r;}
function replayUrl(t){return 'data/replays/'+encodeURIComponent(t)+'.json';}
function tc(ms){var s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function stripNum(s){return String(s||'').replace(/\s+/g,' ').trim();}
function isPick(label,picks){var L=stripNum(label).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,'').trim();
  if(!L)return -1;
  return picks.findIndex(function(p){var P=stripNum(p).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu,'').trim();return P&&(P.indexOf(L)>=0||L.indexOf(P)>=0);});}
var SPEEDS=[0.25,0.5,1,1.5,2,3,4];
function nextSpeed(s,dir){var k=SPEEDS.indexOf(s);if(k<0)k=2;k=Math.max(0,Math.min(SPEEDS.length-1,k+dir));return SPEEDS[k];}
function nextToken(idx,cur){var v=Object.keys(idx||{}).sort().map(function(k){return idx[k];});var k=v.indexOf(cur);if(k<0||v.length<2)return '';return v[(k+1)%v.length];}
var api={esc:esc,tokenFrom:tokenFrom,replayUrl:replayUrl,tc:tc,isPick:isPick,nextSpeed:nextSpeed,nextToken:nextToken,SPEEDS:SPEEDS};
if(typeof module!=='undefined'&&module.exports){module.exports=api;}
if(typeof document==='undefined')return;
var D=null,TOK='',el=null,i=0,sub=0,timer=0,paused=false,speed=1,started=0,film=true,cd=0,cdT=0,IDX={};
var BOOT_SEARCH=location.search;
function cur(){return tokenFrom(location.search)?location.search:BOOT_SEARCH;}
function wants(){return !!tokenFrom(cur());}
function hideDemo(){['pick','slide'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='none';});document.body.classList.add('arp-on');}
function $(q){return el&&el.querySelector(q);}
function build(){el=document.createElement('div');el.id='arp';
  el.innerHTML='<div class="arp-head"><span class="arp-badge">● REC</span><b>MIRROR</b><span class="arp-tc">00:00</span><button class="arp-min" data-a="min" title="minimise">▁</button></div>'+
  '<div class="arp-meta"></div><div class="arp-body"></div>'+
  '<div class="arp-deck"><div class="arp-map" title="story map: tap a card to jump"></div>'+
  '<input class="arp-scrub" type="range" min="1" max="1" value="1" aria-label="scrub">'+
  '<div class="arp-ctl"><button data-a="prev" title="back ([)">⏮</button><button data-a="pp" title="play/pause (space)">⏸</button><button data-a="next" title="forward (])">⏭</button>'+
  '<button data-a="mode" title="film plays on its own; step waits for ⏭ (.)">🎞 film</button>'+
  '<label class="arp-sp">⏱ <input type="range" min="0" max="6" step="1" value="2" aria-label="speed"><span>1x</span></label>'+
  '<span class="arp-prog"></span></div>'+
  '<div class="arp-ctl2"><button data-a="fork" title="copy a fork line">🍴 fork</button><button data-a="note" title="your notes for this card (kept on this device)">📝 note</button></div></div>';
  document.body.appendChild(el);
  el.addEventListener('click',onClick);
  $('.arp-scrub').addEventListener('input',function(e){go(parseInt(e.target.value,10)-1,true);});
  $('.arp-sp input').addEventListener('input',function(e){speed=SPEEDS[+e.target.value]||1;$('.arp-sp span').textContent=speed+'x';});
  document.addEventListener('keydown',onKey);
  setInterval(function(){if(!paused&&started&&el)$('.arp-tc').textContent=tc(Date.now()-started);},500);}
function setSpeed(s){speed=s;var r=$('.arp-sp input');if(r)r.value=SPEEDS.indexOf(s);$('.arp-sp span').textContent=s+'x';}
function onKey(e){if(!el||/INPUT|TEXTAREA|SELECT/.test((e.target&&e.target.tagName)||''))return;
  if(e.key==='['){go(Math.max(0,i-1),true);}else if(e.key===']'){go(i+1,true);}
  else if(e.key==='.'){step();}else if(e.key===' '){e.preventDefault();toggle();}
  else if(e.key==='-'){setSpeed(nextSpeed(speed,-1));}else if(e.key==='+'||e.key==='='){setSpeed(nextSpeed(speed,1));}}
function toggle(){paused=!paused;$('[data-a=pp]').textContent=paused?'▶':'⏸';if(!paused)tick();}
function step(){var s=D.steps[i];if(sub<maxSub(s)){sub++;render();}else go(i+1,true);}
function onClick(e){var t=e.target.closest&&e.target.closest('[data-a],[data-go]');if(!t)return;
  if(t.dataset.go!=null){go(+t.dataset.go,true);return;}
  var a=t.dataset.a;
  if(a==='pp')toggle();else if(a==='next')go(i+1,true);else if(a==='prev')go(Math.max(0,i-1),true);
  else if(a==='mode'){film=!film;t.textContent=film?'🎞 film':'👣 step';if(film&&!paused)tick();else clearTimeout(timer);}
  else if(a==='min'){el.classList.toggle('arp-small');}
  else if(a==='fork'){var line='fork '+(D.run||'')+' from '+((D.steps[i]||{}).card||'');try{navigator.clipboard.writeText(line);}catch(x){}t.textContent='✔ copied: '+line;setTimeout(function(){t.textContent='🍴 fork';},2500);}
  else if(a==='note'){var k='thryd_mirror_note_'+TOK+'_'+((D.steps[i]||{}).card||'');var v=prompt('note for '+((D.steps[i]||{}).card||'')+' (kept on this device)',localStorage.getItem(k)||'');if(v!=null){localStorage.setItem(k,v);render();}}
  else if(a==='stay'){cancelCd();}
  else if(a==='goon'){cancelCd();nextAgenda();}}
function note(s){try{return localStorage.getItem('thryd_mirror_note_'+TOK+'_'+s.card)||'';}catch(e){return '';}}
function map(){var h=D.steps.map(function(s,k){var cls=(k<i?'done':'')+(k===i?' now':'')+(s.gif?' lv':'')+(s.typed?' ty':'');
  return '<button class="arp-dot '+cls+'" data-go="'+k+'" title="'+esc(s.card+(s.when?' · '+s.when:''))+'">'+esc(s.card)+'</button>';}).join('<i></i>');
  var m=$('.arp-map');m.innerHTML=h;var n=m.querySelector('.now');if(n&&n.scrollIntoView)try{n.scrollIntoView({block:'nearest',inline:'center'});}catch(e){}}
function recap(){var g=D.growth||{};var h='<div class="arp-card arp-recap"><div class="arp-when">lock · your control</div>'+
  '<div class="arp-grow">'+[['jobs',g.jobs],['lines picked',g.picks],['typed code',g.typed],['forced !',g.forced],['miracles',g.miracles],['🎥 liveviews',g.liveviews],['changereality',g.changereality]].filter(function(x){return x[1]!=null;}).map(function(x){return '<div><b>'+esc(x[1])+'</b><span>'+esc(x[0])+'</span></div>';}).join('')+'</div>'+
  '<div class="arp-hold"><div class="arp-when">🕊️ [[poetry]]</div>'+(D.hold?'<div class="arp-holdt">'+esc(D.hold)+'</div>':'<i>not recorded</i>')+'</div>';
  var nt=nextToken(IDX,TOK);
  if(nt&&film)h+='<div class="arp-cd">next agenda in <b>'+cd+'</b>s <button data-a="goon">go now</button> <button data-a="stay">cancel</button></div>';
  return h+'</div>';}
function render(){var s=D.steps[i];if(!s)return;var b=$('.arp-body'),h='';
  $('.arp-meta').textContent=(D.run||'')+' · '+(D.s_word||'')+' → '+(D.d_word||'')+(D.spice?' · '+D.spice:'');
  $('.arp-prog').textContent=(i+1)+'/'+D.steps.length;var sc=$('.arp-scrub');sc.max=D.steps.length;sc.value=i+1;
  if(s.kind==='job'){var picks=s.picks||[],shown=Math.min(sub,picks.length);
    h+='<div class="arp-card"><div class="arp-when">'+esc(s.card)+(s.when?' · '+esc(s.when):'')+(s.cast&&s.cast.length?' · '+esc(s.cast.join(', ')):'')+'</div><div class="arp-prompt">'+esc(s.prompt)+'</div>';
    var opts=s.options||[];
    h+='<ol class="arp-opts">'+opts.map(function(o){var k=isPick(o.label,picks.slice(0,shown));return '<li class="'+(k>=0?'on':'')+'">'+esc(o.label)+'</li>';}).join('')+'</ol>';
    if(shown)h+='<div class="arp-picks">'+picks.slice(0,shown).map(function(p){return '<div>✔ '+esc(p)+'</div>';}).join('')+'</div>';
    if(s.gif&&sub>=1)h+='<figure class="arp-lv"><img src="'+esc(s.gif)+'" alt="🎥 liveview '+esc(s.card)+'" loading="lazy"><figcaption>🎥 liveview · '+esc(s.card)+'</figcaption></figure>';
    if(sub>picks.length&&s.typed){var full=String(s.typed),n=sub>picks.length+1?full.length:Math.max(1,Math.ceil(full.length*0.5));h+='<pre class="arp-code">&gt; '+esc(full.slice(0,n))+(n<full.length?'▍':'')+'</pre>';}
    if(sub>picks.length+1&&s.narration)h+='<div class="arp-narr">'+esc(s.narration)+'</div>';
    var nt=note(s);if(nt)h+='<div class="arp-note">📝 '+esc(nt)+'</div>';
    h+='</div>';}
  else if(s.kind==='lock'){h+=recap();}
  else{h+='<div class="arp-card"><div class="arp-when">'+esc(s.card)+':</div><div class="arp-prompt">'+esc(s.text||'')+'</div></div>';}
  b.innerHTML=h;b.scrollTop=b.scrollHeight;map();}
function maxSub(s){return s.kind==='job'?(s.picks||[]).length+3:1;}
function cancelCd(){clearInterval(cdT);cdT=0;cd=0;var c=$('.arp-cd');if(c)c.textContent='auto-continue cancelled';}
function nextAgenda(){var nt=nextToken(IDX,TOK);if(!nt)return;var q=new URLSearchParams(location.search);q.set('mode','mirror');q.set('r',nt);q.delete('step');
  try{history.replaceState(null,'','?'+q.toString());}catch(e){}BOOT_SEARCH='?'+q.toString();load(nt);}
function go(n,user){clearInterval(cdT);cdT=0;i=((n%D.steps.length)+D.steps.length)%D.steps.length;sub=user?0:0;render();if(user&&film&&!paused){clearTimeout(timer);timer=setTimeout(tick,1800/speed);}}
function startCd(){if(cdT||!nextToken(IDX,TOK))return false;cd=5;render();cdT=setInterval(function(){cd--;var c=$('.arp-cd b');if(c)c.textContent=cd;if(cd<=0){clearInterval(cdT);cdT=0;nextAgenda();}},1000);return true;}
function tick(){clearTimeout(timer);if(paused||!D||!film)return;var s=D.steps[i];
  if(sub<maxSub(s)){sub++;}else if(s.kind==='lock'){if(startCd())return;i=0;sub=0;}else{i=(i+1)%D.steps.length;sub=0;}
  render();if(D.steps[i].kind==='lock'&&startCd())return;timer=setTimeout(tick,(sub===0?2600:1500)/speed);}
function load(t){TOK=t;clearTimeout(timer);$('.arp-body').textContent='loading mirror…';
  fetch(replayUrl(t),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){D=j;i=0;sub=0;try{var st=parseInt(new URLSearchParams(cur()).get('step')||'0',10);if(st>0&&st<=D.steps.length){i=st-1;sub=99;}}catch(e){}started=Date.now();render();timer=setTimeout(tick,2600/speed);
    var m=document.getElementById('mode');if(m)m.textContent='mirror';var rn=document.getElementById('run');if(rn)rn.textContent=j.run||'';})
  .catch(function(){$('.arp-body').textContent='this mirror link is not valid';});}
function open(){var t=tokenFrom(cur());if(!t)return false;hideDemo();if(!el)build();
  fetch('data/replays/index.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():{};}).then(function(x){IDX=x||{};}).catch(function(){});
  load(t);return true;}
function close(){clearTimeout(timer);clearInterval(cdT);document.removeEventListener('keydown',onKey);if(el){el.remove();el=null;}document.body.classList.remove('arp-on');}
root.ThrydAgendaReplay={wants:wants,open:open,close:close,api:api};
function boot(){if(wants()){open();setInterval(hideDemo,2000);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})(typeof window!=='undefined'?window:globalThis);
