/* #thryd MIRROR (v718): agenda replay on autopilot. ?mode=mirror&r=<token> (alias ?mode=replay&r=<token>)
   loads data/replays/<token>.json (tools/build_replay.py) and plays the agenda card by card:
   card text, the lines picked one at a time, typed code, narration, then the next card. */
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
  return picks.findIndex(function(p){var P=stripNum(p);return P&&(P.indexOf(L)>=0||L.indexOf(P)>=0);});}
var api={esc:esc,tokenFrom:tokenFrom,replayUrl:replayUrl,tc:tc,isPick:isPick};
if(typeof module!=='undefined'&&module.exports){module.exports=api;}
if(typeof document==='undefined')return;
var D=null,el=null,i=0,sub=0,timer=0,t0=0,paused=false,speed=1,started=0;
var BOOT_SEARCH=location.search;
function cur(){return tokenFrom(location.search)?location.search:BOOT_SEARCH;}
function wants(){return !!tokenFrom(cur());}
function hideDemo(){['pick','slide'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.display='none';});document.body.classList.add('arp-on');}
function build(){el=document.createElement('div');el.id='arp';el.innerHTML='<div class="arp-head"><span class="arp-badge">● REC</span><b>MIRROR · autopilot</b><span class="arp-tc">00:00</span></div><div class="arp-meta"></div><div class="arp-body"></div><div class="arp-ctl"><button data-a="prev">⏮</button><button data-a="pp">⏸</button><button data-a="next">⏭</button><button data-a="sp">1x</button><span class="arp-prog"></span></div>';
  document.body.appendChild(el);
  el.querySelector('.arp-ctl').addEventListener('click',function(e){var a=e.target&&e.target.dataset&&e.target.dataset.a;if(!a)return;
    if(a==='pp'){paused=!paused;e.target.textContent=paused?'▶':'⏸';if(!paused)tick();}
    else if(a==='next'){go(i+1);}else if(a==='prev'){go(Math.max(0,i-1));}
    else if(a==='sp'){speed=speed>=4?0.5:speed*2;e.target.textContent=speed+'x';}});
  setInterval(function(){if(!paused&&started)el.querySelector('.arp-tc').textContent=tc(Date.now()-started);},500);}
function render(){var s=D.steps[i];if(!s)return;var b=el.querySelector('.arp-body'),h='';
  el.querySelector('.arp-meta').textContent=(D.s_word||'')+' → '+(D.d_word||'')+(D.spice?' · '+D.spice:'');
  el.querySelector('.arp-prog').textContent=(i+1)+'/'+D.steps.length;
  if(s.kind==='job'){var picks=s.picks||[],shown=Math.min(sub,picks.length);
    h+='<div class="arp-card"><div class="arp-when">'+esc(s.when||'')+(s.cast&&s.cast.length?' · '+esc(s.cast.join(', ')):'')+'</div><div class="arp-prompt">'+esc(s.prompt)+'</div>';
    var opts=s.options||[];
    h+='<ol class="arp-opts">'+opts.map(function(o){var k=isPick(o.label,picks.slice(0,shown));return '<li class="'+(k>=0?'on':'')+'">'+esc(o.label)+'</li>';}).join('')+'</ol>';
    if(shown)h+='<div class="arp-picks">'+picks.slice(0,shown).map(function(p){return '<div>✔ '+esc(p)+'</div>';}).join('')+'</div>';
    if(sub>picks.length&&s.typed)h+='<pre class="arp-code">&gt; '+esc(s.typed)+'</pre>';
    if(sub>picks.length+1&&s.narration)h+='<div class="arp-narr">'+esc(s.narration)+'</div>';
    h+='</div>';}
  else{h+='<div class="arp-card"><div class="arp-when">'+esc(s.card)+':</div><div class="arp-prompt">'+esc(s.text||'')+'</div></div>';}
  b.innerHTML=h;b.scrollTop=b.scrollHeight;}
function maxSub(s){return s.kind==='job'?(s.picks||[]).length+3:1;}
function go(n){i=n%D.steps.length;sub=0;render();}
function tick(){clearTimeout(timer);if(paused||!D)return;var s=D.steps[i];
  if(sub<maxSub(s)){sub++;}else{i=(i+1)%D.steps.length;sub=0;}
  render();timer=setTimeout(tick,(sub===0?2600:1500)/speed);}
function open(){var t=tokenFrom(cur());if(!t)return false;hideDemo();if(!el)build();
  el.querySelector('.arp-body').textContent='loading mirror…';
  fetch(replayUrl(t),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.json();}).then(function(j){D=j;i=0;sub=0;try{var st=parseInt(new URLSearchParams(cur()).get('step')||'0',10);if(st>0&&st<=D.steps.length){i=st-1;sub=99;}}catch(e){}started=Date.now();render();timer=setTimeout(tick,2600);
    var m=document.getElementById('mode');if(m)m.textContent='mirror';var rn=document.getElementById('run');if(rn)rn.textContent=j.run||'';})
  .catch(function(){el.querySelector('.arp-body').textContent='this mirror link is not valid';});return true;}
function close(){clearTimeout(timer);if(el){el.remove();el=null;}document.body.classList.remove('arp-on');}
root.ThrydAgendaReplay={wants:wants,open:open,close:close,api:api};
function boot(){if(wants()){open();setInterval(hideDemo,2000);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})(typeof window!=='undefined'?window:globalThis);
