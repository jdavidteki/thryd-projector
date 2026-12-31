/* prophecy fx (v790, 30 Dec 2026). Jesuye 7:17 AM ET, staffroom: "since the world clock doesn't stop, there should be
   random explosions everywhere when random prophecies come to pass ... do a nice explosion css around the object or person
   close to the event".
   Reads data/prophecies.json (written by thryd-db/prophecies.py). New events play once per device (localStorage):
   - prophecy_fulfilled: CSS explosion (flash, shockwave rings, embers, slight shake) anchored on the nearest object/person
     (scene object, gutter chip, place head, map pin), or at the panel edge with a small label if it is not on screen.
     Caption: the prophecy line, "came to pass", the changed value, a tappable citation.
   - prophecy_near_miss: brief heat shimmer + flicker on the nearest object.
   - prophecy_broken: the object cracks and greys out.
   Pending triggers get a faint countdown halo that tightens toward the due world time.
   Hard cap: at most 2 explosions visible at once; the rest queue. prefers-reduced-motion: gentle glow instead.
   Test events (test:true) only play with ?prophecytest=1. ?prophecyfx=0 turns everything off. */
(function(){
'use strict';
if(/(?:^|[?&])prophecyfx=0(?:&|$)/.test(location.search)) return;
const TEST=/(?:^|[?&])prophecytest=1(?:&|$)/.test(location.search);
const SEEN_KEY='thryd_prophecy_seen_v1';
const RM=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}};
const POLL=20000, MAX_LIVE=2;
let data=null, live=0, queue=[], firstLoad=true;

function seen(){try{return JSON.parse(localStorage.getItem(SEEN_KEY)||'{}')||{};}catch(e){return {};}}
function markSeen(id){const s=seen();s[id]=Date.now();const ks=Object.keys(s);if(ks.length>400){ks.sort((a,b)=>s[a]-s[b]).slice(0,ks.length-400).forEach(k=>delete s[k]);}try{localStorage.setItem(SEEN_KEY,JSON.stringify(s));}catch(e){}}

function css(){if(document.getElementById('prophecy-fx-css'))return;const st=document.createElement('style');st.id='prophecy-fx-css';
st.textContent=`
.pfx{position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:2147483000;overflow:visible}
.pfx .flash{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#fff3c4 25%,#ffb347 50%,rgba(255,90,30,.0) 72%);opacity:0;animation:pfxFlash .9s ease-out forwards;mix-blend-mode:screen}
.pfx .ring{position:absolute;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid rgba(255,214,120,.95);box-shadow:0 0 18px 4px rgba(255,140,40,.65),inset 0 0 12px rgba(255,230,170,.6);opacity:0;animation:pfxRing 1.6s cubic-bezier(.15,.7,.3,1) forwards}
.pfx .ring.r2{border-color:rgba(255,120,60,.8);animation-delay:.18s;animation-duration:1.8s}
.pfx .ring.r3{border-width:2px;border-color:rgba(255,240,200,.55);animation-delay:.36s;animation-duration:2s}
.pfx .ember{position:absolute;left:0;top:0;width:var(--s,6px);height:var(--s,6px);margin:calc(var(--s,6px)/-2) 0 0 calc(var(--s,6px)/-2);border-radius:50%;background:radial-gradient(circle,#fff6d0,#ff9d2e 55%,rgba(255,60,20,0) 75%);box-shadow:0 0 6px 1px rgba(255,150,50,.7);opacity:0;animation:pfxEmber var(--d,1.1s) cubic-bezier(.1,.6,.3,1) forwards}
.pfx .spark{position:absolute;left:0;top:0;width:3px;height:22px;margin:-11px 0 0 -1.5px;border-radius:2px;background:linear-gradient(#fff,#ffb347,rgba(255,80,20,0));opacity:0;transform-origin:50% 50%;animation:pfxSpark .8s ease-out forwards}
@keyframes pfxFlash{0%{opacity:0;transform:scale(.2)}10%{opacity:1;transform:scale(1.8)}45%{opacity:.85;transform:scale(2.6)}100%{opacity:0;transform:scale(3.6)}}
@keyframes pfxRing{0%{opacity:0;transform:scale(.2)}8%{opacity:1}60%{opacity:.7}100%{opacity:0;transform:scale(5.2)}}
@keyframes pfxEmber{0%{opacity:0;transform:translate(0,0) scale(.4)}8%{opacity:1}65%{opacity:.9}100%{opacity:0;transform:translate(var(--x,0),var(--y,0)) scale(.2)}}
@keyframes pfxSpark{0%{opacity:0;transform:rotate(var(--a,0deg)) translateY(0) scaleY(.3)}15%{opacity:1}100%{opacity:0;transform:rotate(var(--a,0deg)) translateY(calc(var(--r,-60px))) scaleY(1)}}
.pfx-shake{animation:pfxShake .55s cubic-bezier(.36,.07,.19,.97) both}
@keyframes pfxShake{10%,90%{transform:translate3d(-1px,0,0)}20%,80%{transform:translate3d(2px,1px,0)}30%,50%,70%{transform:translate3d(-3px,-1px,0)}40%,60%{transform:translate3d(3px,1px,0)}}
.pfx-glow{animation:pfxGlow 2.2s ease-in-out both}
@keyframes pfxGlow{0%{filter:none}30%{filter:drop-shadow(0 0 10px rgba(255,200,90,.95)) brightness(1.25)}100%{filter:none}}
.pfx-halo-glow{position:absolute;left:0;top:0;width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;background:radial-gradient(circle,rgba(255,220,140,.55),rgba(255,160,60,.18) 55%,rgba(255,120,40,0) 72%);animation:pfxHaloGlow 2.2s ease-in-out both}
@keyframes pfxHaloGlow{0%{opacity:0;transform:scale(.6)}30%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.3)}}
.pfx-edge{position:absolute;transform:translate(-50%,-50%)}
.pfx-edgelab{position:absolute;left:0;top:0;transform:translate(-50%,22px);white-space:nowrap;font:11px system-ui,sans-serif;color:#ffe9b0;background:rgba(20,12,4,.72);padding:2px 7px;border-radius:9px;animation:pfxCap 5.5s ease both}
.pfx-cap{position:fixed;z-index:2147483001;max-width:min(320px,86vw);padding:8px 12px 9px;border-radius:13px;background:rgba(16,10,4,.84);color:#ffe9b0;font:13px/1.35 system-ui,sans-serif;box-shadow:0 0 18px rgba(255,170,60,.45),0 4px 18px rgba(0,0,0,.45);pointer-events:auto;animation:pfxCap 7s ease both;backdrop-filter:blur(3px)}
.pfx-cap .ln{font-style:italic}
.pfx-cap .cp{color:#ffc46b;margin-top:2px}
.pfx-cap .ch{color:#fff3d6;font-family:ui-monospace,Menlo,monospace;font-size:12px;margin-top:2px}
.pfx-cap a{color:#9fd3ff;text-decoration:underline;font-size:12px;display:inline-block;margin-top:3px}
.pfx-cap .wt{color:#c9b48a;font-size:11px;margin-top:2px}
@keyframes pfxCap{0%{opacity:0;transform:translateY(6px)}8%{opacity:1;transform:none}86%{opacity:1}100%{opacity:0}}
.pfx-cap.near{box-shadow:0 0 14px rgba(120,200,255,.45),0 4px 18px rgba(0,0,0,.45)}
.pfx-shimmer{animation:pfxShimmer 1.3s ease-in-out both}
@keyframes pfxShimmer{0%{filter:none}15%{filter:blur(.6px) hue-rotate(25deg) brightness(1.2);transform:skewX(2deg) scaleY(1.02)}30%{filter:blur(.3px) hue-rotate(-20deg);transform:skewX(-2deg)}45%{opacity:.55}55%{opacity:1;filter:blur(.5px) hue-rotate(15deg)}70%{transform:skewX(1deg)}100%{filter:none;transform:none;opacity:1}}
.pfx-crack{animation:pfxCrack 6s ease both}
@keyframes pfxCrack{0%{filter:none}20%{filter:grayscale(.9) brightness(.7) contrast(1.3)}100%{filter:grayscale(.75) brightness(.8)}}
.pfx-crackline{position:absolute;inset:0;pointer-events:none;background:linear-gradient(115deg,transparent 46%,rgba(255,255,255,.75) 48%,rgba(0,0,0,.6) 50%,transparent 52%),linear-gradient(20deg,transparent 60%,rgba(255,255,255,.55) 61%,transparent 63%);mix-blend-mode:overlay;animation:pfxCap 6s ease both}
.pfx-count{position:fixed;z-index:2147482999;pointer-events:none;border-radius:50%;border:1.5px solid rgba(255,214,140,.55);box-shadow:0 0 8px rgba(255,190,90,.35), inset 0 0 6px rgba(255,210,140,.25);transition:left 1s linear,top 1s linear,width 1s linear,height 1s linear,opacity 1s;animation:pfxTick 1s steps(2,end) infinite}
@keyframes pfxTick{0%,100%{border-color:rgba(255,214,140,.55)}50%{border-color:rgba(255,236,190,.85)}}
@media (prefers-reduced-motion: reduce){.pfx .flash,.pfx .ring,.pfx .ember,.pfx .spark{display:none}.pfx-shake,.pfx-shimmer{animation:pfxGlow 2.2s ease-in-out both}.pfx-count{animation:none}.pfx-cap{animation:pfxFade 7s ease both}@keyframes pfxFade{0%{opacity:0}8%{opacity:1}86%{opacity:1}100%{opacity:0}}}
`;document.head.appendChild(st);}

const norm=s=>String(s||'').toLowerCase().replace(/^visitor:/,'').replace(/[_\-]+/g,' ').replace(/\d+$/,'').replace(/[^\w\s']/g,' ').replace(/\s+/g,' ').trim();
function visible(el){if(!el||!el.isConnected)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0)return false;return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;}
function labelMatch(a,b){a=norm(a);b=norm(b);if(!a||!b)return false;if(a===b)return true;const A=a.split(' '),B=b.split(' ');return (a.length>=4&&B.includes(a))||(b.length>=4&&A.includes(b));}

function findTarget(ev){
  const near=ev.near||{}, lab=near.label, loc=near.location;
  const objs=[...document.querySelectorAll('#objs:not(.gone) .ob:not(.dpatch)')];
  for(const key of [lab, loc]){ if(!key) continue; const hit=objs.find(o=>visible(o)&&(labelMatch(o.dataset.name,key)||labelMatch(o.dataset.label,key)||labelMatch(o.dataset.sid,key))); if(hit) return {el:hit,how:'scene object'}; }
  const chips=[...document.querySelectorAll('#ents .chip')];
  for(const key of [lab, loc]){ if(!key) continue; const hit=chips.find(c=>{const l=c.querySelector('.lab');return visible(c)&&labelMatch(l&&l.textContent,key);}); if(hit) return {el:hit,how:'character chip'}; }
  const heads=[...document.querySelectorAll('#map .ph')];
  for(const key of [loc, lab]){ if(!key) continue; const hit=heads.find(h=>visible(h)&&labelMatch(h.dataset.name,key)); if(hit) return {el:hit,how:'place'}; }
  const pins=[...document.querySelectorAll('.gpin')];
  const pin=pins.find(p=>p.dataset.run===ev.run&&visible(p)); if(pin) return {el:pin,how:'map pin'};
  return null;
}
function edgePoint(ev){
  const pins=[...document.querySelectorAll('.gpin')].filter(p=>p.dataset.run===ev.run);
  if(pins.length){const r=pins[0].getBoundingClientRect();return {x:Math.min(innerWidth-30,Math.max(30,r.left+r.width/2)),y:Math.min(innerHeight-60,Math.max(60,r.top+r.height/2)),label:(ev.near&&(ev.near.label||ev.near.location))||ev.run};}
  const h=(ev.id||'').split('').reduce((a,c)=>a+c.charCodeAt(0),0);
  const side=h%4, f=((h*7)%60+20)/100;
  if(side===0) return {x:innerWidth*f,y:70,label:''};
  if(side===1) return {x:innerWidth-26,y:innerHeight*f,label:''};
  if(side===2) return {x:innerWidth*f,y:innerHeight-90,label:''};
  return {x:26,y:innerHeight*f,label:''};
}

function explode(x,y){
  css();const box=document.createElement('div');box.className='pfx';box.style.left=x+'px';box.style.top=y+'px';
  if(RM()){const g=document.createElement('div');g.className='pfx-halo-glow';box.appendChild(g);}
  else{
    const fl=document.createElement('div');fl.className='flash';box.appendChild(fl);
    ['','r2','r3'].forEach(k=>{const r=document.createElement('div');r.className='ring '+k;box.appendChild(r);});
    const n=innerWidth<500?16:22;
    for(let i=0;i<n;i++){const e=document.createElement('div');e.className='ember';const a=Math.random()*Math.PI*2,d=40+Math.random()*90;e.style.setProperty('--x',(Math.cos(a)*d).toFixed(1)+'px');e.style.setProperty('--y',(Math.sin(a)*d+18+Math.random()*30).toFixed(1)+'px');e.style.setProperty('--s',(5+Math.random()*5).toFixed(1)+'px');e.style.setProperty('--d',(1.4+Math.random()*0.8).toFixed(2)+'s');e.style.animationDelay=(Math.random()*0.12).toFixed(2)+'s';box.appendChild(e);}
    for(let i=0;i<10;i++){const s=document.createElement('div');s.className='spark';s.style.setProperty('--a',(i*36+Math.random()*18).toFixed(0)+'deg');s.style.setProperty('--r',(-40-Math.random()*40).toFixed(0)+'px');box.appendChild(s);}
  }
  document.body.appendChild(box);setTimeout(()=>box.remove(),2800);return box;
}
function shake(el){if(!el)return;const cls=RM()?'pfx-glow':'pfx-shake';el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);setTimeout(()=>el.classList.remove(cls),2400);}

function citeUrl(c){if(!c)return null;const s=c.source||'';if(!s)return null;return /^https?:/.test(s)?s:'https://'+s;}
function fmt(v){if(v===null||v===undefined||v==='')return 'none';return String(v);}
function caption(ev,x,y,kind){
  const c=document.createElement('div');c.className='pfx-cap'+(kind==='near'?' near':'');
  const line=document.createElement('div');line.className='ln';line.textContent='“'+String(ev.prophecy||'').toLowerCase()+'”';c.appendChild(line);
  const cp=document.createElement('div');cp.className='cp';cp.textContent=kind==='near'?'almost came to pass':kind==='broken'?'never came to pass':'came to pass';c.appendChild(cp);
  const ch=ev.changed||{};const cd=document.createElement('div');cd.className='ch';cd.textContent=String(ch.key||'').toLowerCase()+': '+fmt(ch.old).toLowerCase()+' → '+fmt(ch.new).toLowerCase();c.appendChild(cd);
  const cit=ev.citation||{};const url=citeUrl(cit);
  if(url){const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent='⟵ '+(cit.line&&cit.line!==ev.prophecy?'“'+String(cit.line).toLowerCase()+'” · ':'')+(cit.kind==='tweet'?'tweet':'medium');c.appendChild(a);}
  else if(cit.typed){const t=document.createElement('div');t.className='wt';t.textContent='typed: '+String(cit.typed).toLowerCase();c.appendChild(t);}
  if(ev.world_time){const w=document.createElement('div');w.className='wt';w.textContent='world time '+String(ev.world_time).toLowerCase()+(ev.test?' · test':'');c.appendChild(w);}
  document.querySelectorAll('.pfx-cap').forEach(o=>o.remove());
  document.body.appendChild(c);
  const w=c.offsetWidth,h=c.offsetHeight;
  let left=Math.min(innerWidth-w-8,Math.max(8,x-w/2));let top=y+58;if(top+h>innerHeight-8)top=y-h-58;if(top<8)top=Math.min(innerHeight-h-8,y+58);
  c.style.left=left+'px';c.style.top=top+'px';
  setTimeout(()=>c.remove(),7200);
}

function play(ev){
  css();
  const t=findTarget(ev);
  let x,y,edge=false;
  if(t){const r=t.el.getBoundingClientRect();x=r.left+r.width/2;y=r.top+r.height/2;}
  else{const p=edgePoint(ev);x=p.x;y=p.y;edge=true;}
  if(ev.type==='prophecy_fulfilled'){
    live++;
    const box=explode(x,y);
    if(t) shake(t.el);
    else{const lab=(ev.near&&(ev.near.label||ev.near.location));if(lab){const l=document.createElement('div');l.className='pfx-edgelab';l.textContent='✦ '+String(lab).toLowerCase();box.appendChild(l);}}
    caption(ev,x,y,'fulfilled');
    try{dispatchEvent(new CustomEvent('thryd-prophecy-fulfilled',{detail:ev}));}catch(e){}
    setTimeout(()=>{live--;next();},3200);
  }else if(ev.type==='prophecy_near_miss'){
    if(t){const cls=RM()?'pfx-glow':'pfx-shimmer';t.el.classList.add(cls);setTimeout(()=>t.el.classList.remove(cls),1600);}
    caption(ev,x,y,'near');setTimeout(next,1800);
  }else if(ev.type==='prophecy_broken'){
    if(t){t.el.classList.add('pfx-crack');const k=document.createElement('div');k.className='pfx-crackline';if(getComputedStyle(t.el).position==='static')t.el.style.position='relative';t.el.appendChild(k);setTimeout(()=>{t.el.classList.remove('pfx-crack');k.remove();},6100);}
    caption(ev,x,y,'broken');setTimeout(next,1800);
  }else if(ev.type==='coincidence'&&window.thrydProphecyExtras){window.thrydProphecyExtras.coincidence(ev);setTimeout(next,2200);}
  else if(ev.type==='news_echo'&&window.thrydProphecyExtras){window.thrydProphecyExtras.newsEcho(ev);setTimeout(next,2200);}
  else if(ev.type==='quiet_text'&&window.thrydProphecyExtras){window.thrydProphecyExtras.quietText(ev);setTimeout(next,1500);}
  else if(ev.type==='typed_echo'){setTimeout(next,100);}
  else setTimeout(next,100);
  window.__pfxLast={id:ev.id,type:ev.type,anchored:!!t,how:t?t.how:'edge',x:Math.round(x),y:Math.round(y)};
}
let busy=false;
function next(){
  if(!queue.length){busy=false;return;}
  const ev=queue[0];
  if(ev.type==='prophecy_fulfilled'&&live>=MAX_LIVE){busy=false;setTimeout(next,800);return;}
  queue.shift();busy=true;play(ev);
}
function enqueue(ev){queue.push(ev);if(!busy)next();}

function fresh(ev){
  if(ev.test&&!TEST)return false;
  const s=seen();if(s[ev.id])return false;
  const t=Date.parse(ev.at||'');if(t&&Date.now()-t>6*3600*1000&&!ev.test)return false; // stale events are history, not a show
  return true;
}

// countdown halo for pending triggers
let halos={};
function countdowns(){
  const pend=(data&&data.pending)||[];const keep=new Set();
  pend.forEach(p=>{
    if(!p.due_world||!p.armed_world)return;
    const a=Date.parse(p.armed_world),d=Date.parse(p.due_world);if(!a||!d||d<=a)return;
    // world clock now: use the latest known world time from events of this run if present, else interpolate by real time is not valid;
    // the halo uses progress = (world now - armed) / (due - armed) when the run publishes world_now.
    const wn=data.world_now&&data.world_now[p.run];const w=wn?Date.parse(wn):NaN;if(!w)return;
    const prog=Math.max(0,Math.min(1,(w-a)/(d-a)));
    const t=findTarget({near:p.near,run:p.run});if(!t)return;
    const key=p.run+'|'+p.id;keep.add(key);
    let h=halos[key];if(!h){h=document.createElement('div');h.className='pfx-count';h.title='';document.body.appendChild(h);halos[key]=h;}
    const r=t.el.getBoundingClientRect();const base=Math.max(r.width,r.height)+34;const size=base-(base-Math.max(r.width,r.height)-6)*prog;
    Object.assign(h.style,{left:(r.left+r.width/2-size/2)+'px',top:(r.top+r.height/2-size/2)+'px',width:size+'px',height:size+'px',opacity:String(0.35+0.5*prog)});
  });
  Object.keys(halos).forEach(k=>{if(!keep.has(k)){halos[k].remove();delete halos[k];}});
}

async function load(){
  if(document.hidden&&!firstLoad)return;
  try{
    const r=await fetch('data/prophecies.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;
    data=await r.json();
  }catch(e){return;}
  const evs=(data&&data.events)||[];
  if(firstLoad&&!TEST){
    // on a device's very first load, events older than 10 min are marked seen so history does not replay
    const s=seen();if(!Object.keys(s).length){evs.forEach(e=>{const t=Date.parse(e.at||'');if(!t||Date.now()-t>10*60*1000)markSeen(e.id);});}
  }
  firstLoad=false;
  evs.filter(fresh).forEach(ev=>{markSeen(ev.id);enqueue(ev);});
  countdowns();
}
css();
window.thrydProphecyFX={explode,reload:load,play:ev=>{markSeen(ev.id);enqueue(ev);},state:()=>({live,queued:queue.length,last:window.__pfxLast||null,events:(data&&data.events)||[]})};
setTimeout(load,2500);setInterval(load,POLL);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
})();

// ---------- v791 follow-ons on the same pipeline ----------
(function(){
'use strict';
if(/(?:^|[?&])prophecyfx=0(?:&|$)/.test(location.search)) return;
const RM=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}};
const TEST=/(?:^|[?&])prophecytest=1(?:&|$)/.test(location.search);
function css2(){if(document.getElementById('prophecy-fx-css2'))return;const st=document.createElement('style');st.id='prophecy-fx-css2';
st.textContent=`
.pfx-bolt{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482998}
.pfx-bolt path{fill:none;stroke-linecap:round;stroke-linejoin:round}
.pfx-bolt .glow{stroke:rgba(170,200,255,.55);stroke-width:7;filter:blur(3px);animation:pfxBolt 1.8s ease-out both}
.pfx-bolt .core{stroke:#f4f8ff;stroke-width:2;animation:pfxBolt 1.8s ease-out both}
@keyframes pfxBolt{0%{opacity:0}4%{opacity:1}9%{opacity:.2}13%{opacity:1}20%{opacity:.35}26%{opacity:.95}70%{opacity:.6}100%{opacity:0}}
.pfx-ripple{position:fixed;z-index:2147482998;pointer-events:none;border-radius:50%;border:2px solid rgba(120,210,255,.85);box-shadow:0 0 14px rgba(120,210,255,.5);transform:translate(-50%,-50%);animation:pfxRipple 2.6s ease-out both}
.pfx-ripple.r2{animation-delay:.5s}.pfx-ripple.r3{animation-delay:1s}
@keyframes pfxRipple{0%{width:8px;height:8px;opacity:.9}100%{width:260px;height:260px;opacity:0}}
.pfx-spark{position:fixed;z-index:2147482998;pointer-events:none;width:7px;height:7px;margin:-3.5px 0 0 -3.5px;border-radius:50%;background:radial-gradient(circle,#fff7d6,#ffb347 60%,rgba(255,90,20,0));box-shadow:0 0 8px 2px rgba(255,170,60,.8);animation:pfxSparkFly 1.4s cubic-bezier(.3,.6,.4,1) both}
@keyframes pfxSparkFly{0%{opacity:0;transform:translate(0,0) scale(.5)}10%{opacity:1}100%{opacity:0;transform:translate(var(--dx,0),var(--dy,0)) scale(.6)}}
.pfx-amb{position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden}
.pfx-amb i{position:absolute;display:block;opacity:0}
.pfx-amb.embers i{width:4px;height:4px;border-radius:50%;background:radial-gradient(circle,#ffd28a,#ff7a2a 60%,rgba(255,60,0,0));box-shadow:0 0 6px rgba(255,140,50,.8);animation:pfxEmb var(--d,9s) linear infinite;animation-delay:var(--dl,0s)}
@keyframes pfxEmb{0%{opacity:0;transform:translate(0,0)}15%{opacity:.8}100%{opacity:0;transform:translate(var(--sx,20px),-70vh)}}
.pfx-amb.rain i{width:1.5px;height:16px;background:linear-gradient(rgba(170,200,255,0),rgba(180,210,255,.75));animation:pfxRain var(--d,1.6s) linear infinite;animation-delay:var(--dl,0s)}
@keyframes pfxRain{0%{opacity:0;transform:translateY(-20px)}10%{opacity:.7}100%{opacity:0;transform:translateY(105vh)}}
.pfx-amb.confetti i{width:6px;height:9px;background:var(--c,#ffd166);animation:pfxConf var(--d,5s) linear infinite;animation-delay:var(--dl,0s)}
@keyframes pfxConf{0%{opacity:0;transform:translateY(-20px) rotate(0)}10%{opacity:.9}100%{opacity:0;transform:translateY(105vh) rotate(540deg)}}
.pfx-loopghost{transition:opacity 2s}
.pfx-dim{transition:opacity 3s,filter 3s}
.pfx-text{position:fixed;z-index:2147483001;right:10px;bottom:120px;max-width:min(280px,80vw);padding:9px 12px;border-radius:16px 16px 4px 16px;background:#1f7a4d;color:#f3fff8;font:14px/1.35 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35);cursor:pointer;animation:pfxCap 14s ease both}
.pfx-text .who{font-size:11px;opacity:.8;margin-bottom:2px}
.pfx-text .rev{display:none;margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,.25);font-size:12px;font-style:italic}
.pfx-text .rev a{color:#d6f5ff}
.pfx-text.open .rev{display:block}
.pfx-text .hint{font-size:10px;opacity:.65;margin-top:3px}
.pfx-pulse{position:fixed;inset:0;pointer-events:none;z-index:2147482997;animation:pfxPulse .7s ease-out both;background:radial-gradient(circle at 50% 50%,rgba(255,200,120,.28),rgba(255,140,60,.08) 45%,rgba(0,0,0,0) 70%)}
@keyframes pfxPulse{0%{opacity:0}20%{opacity:1}100%{opacity:0}}
.pfx-cap.coin{box-shadow:0 0 16px rgba(160,190,255,.55),0 4px 18px rgba(0,0,0,.45)}
.pfx-cap .ln2{font-style:italic;margin-top:3px}
@media (prefers-reduced-motion: reduce){.pfx-bolt .glow,.pfx-bolt .core{animation:pfxFade 2.4s ease both}.pfx-ripple{animation:pfxFade 2.4s ease both;width:90px;height:90px}.pfx-spark{display:none}.pfx-amb i{animation:none!important;opacity:.25}.pfx-pulse{animation:pfxFade 1.4s ease both}}
`;document.head.appendChild(st);}
css2();
const norm=s=>String(s||'').toLowerCase().replace(/^visitor:/,'').replace(/[_\-]+/g,' ').replace(/\d+$/,'').replace(/[^\w\s']/g,' ').replace(/\s+/g,' ').trim();
function vis(el){if(!el||!el.isConnected)return false;const r=el.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')return false;return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;}
function lm(a,b){a=norm(a);b=norm(b);if(!a||!b)return false;if(a===b)return true;return (a.length>=4&&b.split(' ').includes(a))||(b.length>=4&&a.split(' ').includes(b));}
function center(el){const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};}
function objEl(label){if(!label)return null;const objs=[...document.querySelectorAll('#objs:not(.gone) .ob:not(.dpatch)')];let h=objs.find(o=>vis(o)&&(lm(o.dataset.name,label)||lm(o.dataset.label,label)));if(h)return h;
  h=[...document.querySelectorAll('#ents .chip')].find(c=>{const l=c.querySelector('.lab');return vis(c)&&lm(l&&l.textContent,label);});return h||null;}
function pinEl(run){return [...document.querySelectorAll('.gpin')].find(p=>p.dataset.run===run&&vis(p))||null;}
function runPoint(run,label){const o=objEl(label);if(o)return center(o);const p=pinEl(run);if(p)return center(p);return null;}
function citeUrl(c){if(!c||!c.source)return null;return /^https?:/.test(c.source)?c.source:'https://'+c.source;}
function card(lines,x,y,cls){const c=document.createElement('div');c.className='pfx-cap '+(cls||'');document.querySelectorAll('.pfx-cap').forEach(o=>o.remove());
  lines.forEach(l=>{const d=document.createElement(l.href?'a':'div');d.className=l.cls||'';if(l.href){d.href=l.href;d.target='_blank';d.rel='noopener';}d.textContent=l.t;c.appendChild(d);});
  document.body.appendChild(c);const w=c.offsetWidth,h=c.offsetHeight;c.style.left=Math.min(innerWidth-w-8,Math.max(8,x-w/2))+'px';let top=y+58;if(top+h>innerHeight-8)top=Math.max(8,y-h-58);c.style.top=top+'px';setTimeout(()=>c.remove(),7600);return c;}
function citeLine(cit,prefix){const u=citeUrl(cit);return u?{t:(prefix||'⟵ ')+(cit.kind==='tweet'?'tweet':'medium'),href:u}:null;}

function bolt(a,b){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','pfx-bolt');svg.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
  const pts=[[a.x,a.y]];const n=9;for(let i=1;i<n;i++){const t=i/n;const mx=a.x+(b.x-a.x)*t,my=a.y+(b.y-a.y)*t;const off=(Math.random()-.5)*Math.min(60,Math.hypot(b.x-a.x,b.y-a.y)*.25+10);const ang=Math.atan2(b.y-a.y,b.x-a.x)+Math.PI/2;pts.push([mx+Math.cos(ang)*off,my+Math.sin(ang)*off]);}pts.push([b.x,b.y]);
  const d='M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' L');
  ['glow','core'].forEach(k=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('class',k);svg.appendChild(p);});
  // small branches
  for(let i=2;i<pts.length-2;i+=3){const p0=pts[i];const br=document.createElementNS('http://www.w3.org/2000/svg','path');const ex=p0[0]+(Math.random()-.5)*50,ey=p0[1]+(Math.random()-.5)*50;br.setAttribute('d',`M${p0[0]} ${p0[1]} L${(p0[0]+ex)/2+6} ${(p0[1]+ey)/2-4} L${ex} ${ey}`);br.setAttribute('class','core');br.style.strokeWidth='1.2';svg.appendChild(br);}
  document.body.appendChild(svg);setTimeout(()=>svg.remove(),2000);}

function coincidence(ev){const a=runPoint(ev.run)||{x:innerWidth*.3,y:innerHeight*.4};const b=runPoint(ev.other_run)||{x:innerWidth*.7,y:innerHeight*.55};
  bolt(a,b);const sh=ev.shared||{};const what=[...(sh.numbers||[]).map(String),...(sh.words||[])].join(', ');
  const L=[{t:'coincidence · '+what.toLowerCase(),cls:'cp'},{t:'“'+String(ev.prophecy||'').toLowerCase()+'” · '+ev.run,cls:'ln'},{t:'“'+String((ev.other||{}).line||'').toLowerCase()+'” · '+ev.other_run,cls:'ln2'}];
  const c1=citeLine(ev.citation,'⟵ '+ev.run+' · ');if(c1)L.push(c1);const c2=citeLine((ev.other||{}).citation,'⟵ '+ev.other_run+' · ');if(c2)L.push(c2);
  card(L,(a.x+b.x)/2,(a.y+b.y)/2,'coin');}

function ripple(x,y){for(const k of ['','r2','r3']){const r=document.createElement('div');r.className='pfx-ripple '+k;r.style.left=x+'px';r.style.top=y+'px';if(k){}document.body.appendChild(r);setTimeout(()=>r.remove(),3800);}}
function newsEcho(ev){const p=runPoint(ev.run)||{x:innerWidth/2,y:innerHeight*.45};ripple(p.x,p.y);
  const L=[{t:'news echo · @'+String(ev.source_account||'').toLowerCase(),cls:'cp'},{t:String(ev.headline||'').toLowerCase(),cls:'ln'},{t:'echoes seated line “'+String(ev.prophecy||'').toLowerCase()+'”',cls:'ln2'}];
  if(ev.post_url)L.push({t:'⟵ post',href:ev.post_url});const c=citeLine(ev.citation);if(c)L.push(c);card(L,p.x,p.y);}

function sparks(chain){const src=runPoint(chain.run,chain.source);if(!src)return;let k=0;(chain.connected||[]).forEach(cn=>{const t=objEl(cn.label);if(!t)return;const e=center(t);for(let j=0;j<3;j++){const s=document.createElement('div');s.className='pfx-spark';s.style.left=src.x+'px';s.style.top=src.y+'px';s.style.setProperty('--dx',(e.x-src.x+(Math.random()-.5)*10).toFixed(1)+'px');s.style.setProperty('--dy',(e.y-src.y+(Math.random()-.5)*10).toFixed(1)+'px');s.style.animationDelay=(k*0.08+j*0.12).toFixed(2)+'s';document.body.appendChild(s);setTimeout(()=>s.remove(),2600);}k++;});}

// archive weather
let amb=null, ambMode=null;
function weather(w){const mode=(w&&w.mode)||'calm';if(mode===ambMode)return;const prev=ambMode;ambMode=mode;if(amb){const old=amb;amb=null;if(prev==='confetti'&&mode!=='confetti'&&w&&w.confetti==='off'){const fs=Math.max(5,Math.min(180,+(w.fade_s)||60));old.style.transition='opacity '+fs+'s linear';old.style.opacity='1';requestAnimationFrame(()=>{old.style.opacity='0';});setTimeout(()=>old.remove(),fs*1000+500);}else{old.remove();}}if(mode==='calm')return;
  amb=document.createElement('div');amb.className='pfx-amb '+mode;const n=RM()?8:(innerWidth<500?16:26);const cols=['#ffd166','#ef476f','#06d6a0','#118ab2','#f78c6b'];
  for(let i=0;i<n;i++){const e=document.createElement('i');e.style.left=(Math.random()*100).toFixed(1)+'%';if(mode==='embers')e.style.top=(60+Math.random()*40).toFixed(1)+'%';else e.style.top='-20px';
    e.style.setProperty('--d',(mode==='rain'?1.2+Math.random()*.8:mode==='confetti'?4+Math.random()*3:7+Math.random()*5).toFixed(1)+'s');e.style.setProperty('--dl',(-Math.random()*8).toFixed(1)+'s');e.style.setProperty('--sx',((Math.random()-.5)*60).toFixed(0)+'px');if(mode==='confetti')e.style.setProperty('--c',cols[i%cols.length]);amb.appendChild(e);}
  document.body.appendChild(amb);}

// loop flicker: opening card objects ghost back as the agenda nears its Hold
let ghosts=[];
function loopFlicker(loops, active){ghosts.forEach(g=>g.remove());ghosts=[];const L=loops&&loops[active];if(!L||!L.near_hold)return;
  let op=Math.max(0,Math.min(.55,(L.progress-.75)/.25*.55));if(L.gap_ratio!==null&&L.gap_ratio<1)op=Math.min(.6,op+(1-L.gap_ratio)*.2);if(op<=0.02)return;
  const pins=[...document.querySelectorAll('.gpin')].filter(p=>p.dataset.run===active&&vis(p));
  const host=pins[0]||document.querySelector('#objs:not(.gone)')||document.getElementById('stage');if(!host)return;const r=pins[0]||document.querySelector('#objs:not(.gone)')?host.getBoundingClientRect():{left:innerWidth/2-30,top:innerHeight*0.42};
  const srcs=[...document.querySelectorAll('#objs:not(.gone) .ob .sp')].slice(0,4).map(i=>i.src);
  const n=Math.max(1,srcs.length||3);
  for(let i=0;i<n;i++){const g=document.createElement(srcs[i]?'img':'div');g.className='pfx-loopghost';if(srcs[i])g.src=srcs[i];
    Object.assign(g.style,{position:'fixed',left:(r.left-30+i*26)+'px',top:(r.top-34-(i%2)*14)+'px',width:'28px',height:'28px',opacity:String(op),pointerEvents:'none',zIndex:'5',filter:'grayscale(.4) drop-shadow(0 0 6px rgba(255,230,170,.6))',borderRadius:'6px',background:srcs[i]?'transparent':'rgba(255,230,170,.35)'});
    if(!RM())g.animate([{opacity:op},{opacity:op*.35},{opacity:op}],{duration:1800+i*400,iterations:Infinity});
    document.body.appendChild(g);ghosts.push(g);}}

// quiet characters dim
function quietDim(quiet){(quiet||[]).forEach(q=>{const el=objEl(q.character);if(!el)return;el.classList.add('pfx-dim');el.style.opacity=String(1-(q.dim||.3));el.style.filter='saturate(.6)';});}
function quietText(ev){const t=document.createElement('div');t.className='pfx-text';const who=document.createElement('div');who.className='who';who.textContent=String(ev.character||'').toLowerCase()+' · #textyng';t.appendChild(who);
  const b=document.createElement('div');b.textContent=ev.text||'';t.appendChild(b);const hint=document.createElement('div');hint.className='hint';hint.textContent='tap to see where this came from';t.appendChild(hint);
  const rev=document.createElement('div');rev.className='rev';rev.textContent='⟵ “'+String(ev.archive_line||'').toLowerCase()+'” ';const u=citeUrl(ev.citation);if(u){const a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';a.textContent=ev.citation.kind==='tweet'?'tweet':'medium';rev.appendChild(a);}t.appendChild(rev);
  t.addEventListener('click',e=>{if(e.target.tagName!=='A')t.classList.toggle('open');});document.body.appendChild(t);setTimeout(()=>t.remove(),14200);}

// yoki drop: bass hit + single screen pulse only while yoki plays; queue a title echo for the next pick
function yokiOn(){try{const s=window.thrydSound&&thrydSound.state&&thrydSound.state();return !!(s&&s.want&&!s.muted&&(s.mode==='yoki'||(s.layers&&s.layers.yoki)));}catch(e){return false;}}
function bass(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ctx=bass.ctx||(bass.ctx=new AC());const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(110,ctx.currentTime);o.frequency.exponentialRampToValueAtTime(42,ctx.currentTime+.45);g.gain.setValueAtTime(.0001,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.5,ctx.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.6);o.connect(g).connect(ctx.destination);o.start();o.stop(ctx.currentTime+.65);}catch(e){}}
addEventListener('thryd-prophecy-fulfilled',e=>{const ev=e.detail||{};if(!yokiOn())return;bass();const p=document.createElement('div');p.className='pfx-pulse';document.body.appendChild(p);setTimeout(()=>p.remove(),1600);
  try{const ws=norm(ev.prophecy).split(' ').filter(w=>w.length>=5);if(ws.length&&window.thrydYokiDJ&&thrydYokiDJ.queueEcho)thrydYokiDJ.queueEcho(ws);}catch(x){}});

const playedChains=new Set();
async function tick(){let d=null;try{const r=await fetch('data/prophecies.json?t='+Date.now(),{cache:'no-store'});if(r.ok)d=await r.json();}catch(e){}if(!d)return;
  weather(d.weather);loopFlicker(d.loops,d.active_run);quietDim(d.quiet);
  (d.chains||[]).forEach(ch=>{if(playedChains.has(ch.id))return;playedChains.add(ch.id);const t=Date.parse(ch.at||'');if(t&&Date.now()-t<10*60*1000)sparks(ch);});
  window.__pfxExtras={weather:d.weather,loops:d.loops&&d.loops[d.active_run],quiet:d.quiet};}
window.thrydProphecyExtras={coincidence,newsEcho,quietText,sparks,weather,bolt,ripple,yokiOn};
setTimeout(tick,3500);setInterval(tick,30000);
})();

// ---------- v800: story tangents that happened pop at the agenda's map pin ----------
(function(){
'use strict';
if(/(?:^|[?&])prophecyfx=0(?:&|$)/.test(location.search)) return;
const KEY='thryd_song_tangents_seen_v1', memory=new Map();
let first=true, loading=null, doc=null, busy=false;
const queue=[];

function stamp(v){
  if(typeof v==='number')return v<1e12?v*1000:v;
  if(typeof v!=='string'||!v)return NaN;
  return Date.parse(v);
}
function readSeen(){
  try{
    const s=JSON.parse(localStorage.getItem(KEY)||'[]');
    if(Array.isArray(s))s.forEach(k=>{if(typeof k==='string'&&!memory.has(k))memory.set(k,true);});
  }catch(e){}
}
function writeSeen(current){
  // Keep every entry still present in the exported data, plus recent history.
  if(memory.size>2000){
    for(const k of memory.keys()){
      if(memory.size<=2000)break;
      if(!current.has(k))memory.delete(k);
    }
  }
  try{localStorage.setItem(KEY,JSON.stringify([...memory.keys()]));}catch(e){}
}
function activeRun(){
  let run=null;
  try{run=window.thrydDebug?window.thrydDebug().run:null;}catch(e){}
  if(!run){try{run=new URLSearchParams(location.search).get('run');}catch(e){}}
  if(!run){try{const c=window.thrydSongsInPlay&&window.thrydSongsInPlay.current();run=c&&c.run;}catch(e){}}
  return run||(doc&&(doc.active_run||doc.run))||null;
}
function pinFor(run){
  const pins=[...document.querySelectorAll('#gstage .gcut.gpin')].filter(p=>p.dataset.run===run);
  return pins.find(p=>{
    const r=p.getBoundingClientRect(),s=getComputedStyle(p);
    return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0&&
      r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
  })||null;
}
function style(){
  if(document.getElementById('song-tangent-fx-css'))return;
  const s=document.createElement('style');s.id='song-tangent-fx-css';
  s.textContent='.song-tangent-cap{position:fixed;z-index:2147483001;box-sizing:border-box;width:max-content;max-width:min(560px,calc(100vw - 16px));padding:4px 9px;border-radius:10px;background:rgba(16,10,4,.84);color:#ffe9b0;font:11px/1.4 system-ui,sans-serif;font-style:italic;text-transform:lowercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;animation:pfxCap 5s ease both}@media(prefers-reduced-motion:reduce){.song-tangent-cap{animation:none}}';
  document.head.appendChild(s);
}
function show(item,pin){
  const mark=pin.querySelector('.gmappin')||pin;
  let r=mark.getBoundingClientRect();
  if(!r.width||!r.height)r=pin.getBoundingClientRect();
  const x=r.left+r.width/2,y=r.top+r.height/2;
  const fx=window.thrydProphecyFX;
  if(!fx||!fx.explode)return false;
  const box=fx.explode(x,y);
  box.dataset.songTangent='1';box.dataset.run=item.run;
  style();
  const cap=document.createElement('div');cap.className='song-tangent-cap';
  cap.setAttribute('role','status');
  const clean=v=>String(v==null?'':v).split(/[ \t\r\n]+/).filter(Boolean).join(' ');
  const text=[clean(item.ev.label),clean(item.ev.tangent)].filter(Boolean).join(' · ').toLowerCase();
  cap.textContent=text;cap.title=text;
  document.querySelectorAll('.song-tangent-cap').forEach(c=>c.remove());
  document.body.appendChild(cap);
  const started=Date.now();
  function follow(){
    const target=pinFor(item.run)||pin;
    const marker=target.querySelector('.gmappin')||target;
    let rect=marker.getBoundingClientRect();
    if(!rect.width||!rect.height)rect=target.getBoundingClientRect();
    const px=rect.left+rect.width/2,py=rect.top+rect.height/2;
    if(target.isConnected){
      if(box.isConnected){box.style.left=px+'px';box.style.top=py+'px';}
      if(cap.isConnected){
        const w=cap.offsetWidth,h=cap.offsetHeight;
        const left=Math.max(8,Math.min(innerWidth-w-8,px-w/2));
        let top=py+42;
        if(top+h>innerHeight-8)top=py-h-42;
        top=Math.max(8,Math.min(innerHeight-h-8,top));
        cap.style.left=left+'px';cap.style.top=top+'px';
      }
    }
  }
  follow();
  const timer=setInterval(()=>{
    if(Date.now()-started>=5000){clearInterval(timer);cap.remove();return;}
    follow();
  },50);
  return true;
}
function pump(){
  if(busy||!queue.length)return;
  if(performance.now()<3000||document.readyState==='loading')return;
  const item=queue[0];
  if(document.hidden)return;
  const active=activeRun();
  if(active&&item.run!==active){
    if(Date.now()-item.queuedAt>60000){queue.shift();pump();}
    return;
  }
  const pin=pinFor(item.run);
  if(!pin){
    if(Date.now()-item.queuedAt>60000){queue.shift();pump();}
    return;
  }
  // Respect the existing limit of two simultaneous prophecy explosions.
  if(document.querySelectorAll('.pfx .flash, .pfx .pfx-halo-glow').length>=2)return;
  if(!show(item,pin))return;
  queue.shift();busy=true;
  setTimeout(()=>{busy=false;pump();},5200);
}
function accept(d){
  if(!d||typeof d!=='object')return;
  doc=d;
  readSeen();
  const runs=d.runs&&typeof d.runs==='object'?d.runs:(d.run?{[d.run]:d}:{});
  const current=new Set();let changed=false;
  for(const [run,e] of Object.entries(runs)){
    if(!e||!Array.isArray(e.fired))continue;
    for(const ev of e.fired){
      if(!ev||typeof ev!=='object'||ev.tangent==null||String(ev.tangent).trim()==='')continue;
      const key=JSON.stringify([run,String(ev.card==null?'':ev.card),String(ev.song==null?'':ev.song),String(ev.tangent)]);
      current.add(key);
      if(memory.has(key))continue;
      memory.set(key,true);changed=true;
      const t=stamp(ev.at);
      if(first&&(!Number.isFinite(t)||Date.now()-t>10*60*1000))continue;
      const active=activeRun();
      if(active&&run!==active)continue;
      queue.push({run,ev,queuedAt:Date.now()});
    }
  }
  first=false;
  if(changed)writeSeen(current);
  pump();
}
function load(){
  if(loading)return loading;
  if(document.hidden)return Promise.resolve();
  loading=fetch('data/songs_in_play.json?t='+Date.now(),{cache:'no-store'})
    .then(r=>r.ok?r.json():null)
    .then(d=>{if(d)accept(d);})
    .catch(()=>{})
    .finally(()=>{loading=null;});
  return loading;
}
window.thrydSongTangentFX={load,state:()=>({queued:queue.length,busy,seen:memory.size})};
load();setInterval(load,15000);setInterval(pump,700);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){load();pump();}});
})();
