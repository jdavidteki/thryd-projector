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
  }else setTimeout(next,100);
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
window.thrydProphecyFX={reload:load,play:ev=>{markSeen(ev.id);enqueue(ev);},state:()=>({live,queued:queue.length,last:window.__pfxLast||null,events:(data&&data.events)||[]})};
setTimeout(load,2500);setInterval(load,POLL);document.addEventListener('visibilitychange',()=>{if(!document.hidden)load();});
})();
