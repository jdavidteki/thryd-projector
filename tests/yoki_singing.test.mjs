import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import test from 'node:test';

const root=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const src=fs.readFileSync(path.join(root,'assets/yoki_dj.js'),'utf8');

const words=['ocean','purple','garden','fire','mountain','silver','twenty','river'];
function fixture(){
 const songs=Array.from({length:80},(_,i)=>({id:'s'+i,t:'Song '+words[i%8],a:'Artist '+i,all:['I remember '+(i%8===6?'20':words[i%8])],k:{[words[i%8]]:1}}));
 const agendas=Array.from({length:30},(_,i)=>({run:'run-'+i,weight:1,singing:{
   title:'Agenda '+String.fromCharCode(65+i),spice:i%2?'🌶️ mild':'🌶️🌶️🌶️ extra spicy',
   mood:{joy:i%2,energy:1-i%2},world:[],moved:'2020-01-01T00:00:00-0500',
   lines:[{job:'j1',line:'-- '+words[i]+' is here'},{job:'j2',line:words[(i+1)%8]+' again'},{job:'j3',line:words[(i+2)%8]}]
 }}));
 return {songs:{songs},pulse:{v:2,run:'run-0',sig:'one',generated:new Date().toISOString(),agendas,candidates:[{id:'s0',score:1,why:'x'}]},
   sr:{tracks:[{id:'sr_new',title:'New Drop',artist:'#thryd',run:'run-2',line:'Garden drop',audio:'https://example.com/new.mp3'}]}};
}
function load(f=fixture(),store={},sess={}){
 const body={children:[],appendChild(c){this.children.push(c);}};
 const ctx={console,Date,Math,JSON,Promise,Set,Map,Array,String,Number,Object,Error,Float32Array,Float64Array,Uint32Array,crypto,
 location:{search:''},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:f=>f(),
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v)},
 sessionStorage:{getItem:k=>sess[k]??null,setItem:(k,v)=>sess[k]=String(v)},
 document:{body,createElement:()=>({style:{},appendChild(){}})},
 fetch:async u=>{u=String(u);const v=u.startsWith('data/yoki_songs.json')?f.songs:u.startsWith('story/yoki_pulse.json')?f.pulse:u.startsWith('data/singreality_tracks.json')?f.sr:null;
 return {ok:!!v,json:async()=>v};}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
 return {DJ:ctx.thrydYokiDJ,f,store,body};
}

test('equal random agendas, attributed lines, no back-to-back repeats, old pagenda ignored',async()=>{
 const old={tracks:[{id:'s1',src:'job card'}],i:0,playing:-1};
 const e=load(undefined,{}, {thryd_yoki_pagenda:JSON.stringify(old)});
 const out=[];
 for(let i=0;i<240;i++)out.push(await e.DJ.next());
 for(let i=0;i<out.length;i++){
  const r=out[i];assert.equal(r.why.src,'agenda');
  const a=e.f.pulse.agendas.find(a=>a.run===r.why.run);
  assert.ok(a.singing.lines.some(l=>l.line===r.why.trigger));
  if(i){assert.notEqual(r.why.run,out[i-1].why.run);assert.notEqual(r.id,out[i-1].id);}
  for(let j=Math.max(0,i-40);j<i;j++)assert.notEqual(r.id,out[j].id);
 }
 for(const a of e.f.pulse.agendas){const n=out.filter(r=>r.why.run===a.run).length;assert.ok(n>=1&&n<=24,a.run+': '+n);}
 for(let i=0;i<out.length;i++){
  const win=out.slice(Math.max(0,i-59),i+1), ag=new Map(), ln=new Map();
  for(const r of win){
   ag.set(r.why.run,(ag.get(r.why.run)||0)+1);
   const k=JSON.stringify([r.why.run,r.why.trigger.trim().toLowerCase()]);ln.set(k,(ln.get(k)||0)+1);
  }
  assert.ok(Math.max(...ag.values())<=4);assert.ok(Math.max(...ln.values())<=2);
 }
 assert.ok(Array.isArray(JSON.parse(e.store.thryd_yoki_bag).bag));
});

test('reload keeps the previous agenda and song out of the next pick',async()=>{
 const e=load();const a=await e.DJ.next();
 const again=load(e.f,e.store);const b=await again.DJ.next();
 assert.notEqual(a.id,b.id);assert.notEqual(a.why.run,b.why.run);
});

test('lower-case subtle attribution preserves archive dashes',()=>{
 const e=load();
 e.DJ.showWhy({src:'agenda',text:'x',line:'Some Lyric',agenda:'1209. THIS Agenda',trigger:'-- Keep This Dash',trigger_job:'j2'});
 let n=e.body.children.find(x=>x.id==='yoki_why');
 assert.equal(n.textContent,'♪ “some lyric”\n1209. this agenda is singing  ·  -- keep this dash');
 e.DJ.showWhy({src:'agenda',text:'x',line:'',agenda:'Other',trigger:'No Dash'});
 assert.equal(n.textContent,'other is singing  ·  - no dash');
});

test('singreality tracks join the pool and numbers match across digits and words',async()=>{
 const f=fixture();
 f.pulse.agendas.forEach(a=>{a.singing.lines=[{job:'j1',line:'twenty'},{job:'j2',line:'- twenty'}];});
 f.sr.tracks[0].line='twenty';
 f.songs.songs=f.songs.songs.filter((s,i)=>i%8===6||i%8===0);
 const e=load(f);let sr=0,numeric=0;
 for(let i=0;i<200;i++){const r=await e.DJ.next();if(r.id==='sr_new')sr++;if(r.why.matched.includes('20'))numeric++;}
 assert.ok(sr>0,'singreality played');assert.ok(numeric>80,'numeric matches '+numeric);
});

test('a recent move favors its newest lines without boosting the agenda',async()=>{
 const f=fixture();const a=f.pulse.agendas[4];
 a.singing.moved=new Date().toISOString();
 a.singing.lines.push({job:'j4',line:'- silver silver'});
 const e=load(f);let n=0,fresh=0;
 for(let i=0;i<300;i++){const r=await e.DJ.next();if(r.why.run===a.run){n++;if(r.why.trigger_job==='j4')fresh++;}}
 assert.ok(n>0&&n<=24,'agenda count '+n);
 assert.ok(fresh>0,'fresh lines '+fresh+'/'+n);
 // On the first pick every agenda has the same chance, including the one that moved.
 let first=0;
 for(let i=0;i<600;i++){const freshEnv=load(f);const r=await freshEnv.DJ.next();if(r.why.run===a.run)first++;}
 assert.ok(first>=5&&first<=40,'first-pick count '+first+'/600');
 const before=await e.DJ.changedSincePrepared();assert.equal(before,false);
 f.pulse.sig='two';a.singing.world=['garden changed'];
 assert.equal(await e.DJ.changedSincePrepared(),true);
});

test('prepared pick can be discarded and restored',async()=>{
 const e=load();const a=await e.DJ.next();const b=await e.DJ.next();
 e.DJ.discardPrepared(b.id,b.why);
 let h=JSON.parse(e.store.thryd_yoki_singing);assert.equal(h[h.length-1].id,a.id);
 e.DJ.restorePrepared(b.id,b.why);
 h=JSON.parse(e.store.thryd_yoki_singing);assert.equal(h[h.length-1].id,b.id);
});

test('caps persist across reloads and remain strict when very few agendas exist',async()=>{
 const f=fixture();f.pulse.agendas=[f.pulse.agendas[0]];
 const store={};const out=[];
 for(let i=0;i<120;i++){const e=load(f,store);out.push(await e.DJ.next());}
 for(let i=0;i<out.length;i++){
  const win=out.slice(Math.max(0,i-59),i+1);
  assert.ok(win.filter(r=>r.why.run==='run-0').length<=4);
  const lines=new Map();
  for(const r of win)if(r.why.run){const k=r.why.trigger.toLowerCase();lines.set(k,(lines.get(k)||0)+1);}
  for(const n of lines.values())assert.ok(n<=2);
  if(i)assert.notEqual(out[i].id,out[i-1].id);
 }
});
