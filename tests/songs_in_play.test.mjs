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
 const ctx={console,Date,Math,JSON,Promise,Set,Map,Array,String,Number,Object,Error,Float32Array,Float64Array,Uint32Array,crypto:f.crypto||crypto,
 location:{search:''},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:f=>f(),
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v)},
 sessionStorage:{getItem:k=>sess[k]??null,setItem:(k,v)=>sess[k]=String(v)},
 document:{body,createElement:()=>({style:{},appendChild(){}})},
 fetch:async u=>{u=String(u);const v=u.startsWith('data/yoki_songs.json')?f.songs:u.startsWith('story/yoki_pulse.json')?f.pulse:u.startsWith('data/singreality_tracks.json')?f.sr:u.startsWith('data/songs_in_play.json')?f.sip:null;
 return {ok:!!v,json:async()=>v};}};
 ctx.window=ctx;vm.createContext(ctx);vm.runInContext(src,ctx);
 return {DJ:ctx.thrydYokiDJ,f,store,body};
}

function set(f,run,titles,artist='Burna Boy'){
 f.sip=f.sip||{active_run:run,runs:{}};
 f.sip.runs[run]={run,card:'w36',job:'j36',artist,songs:titles.map(title=>({title,album:'A',year:2019,reason:'test'})),updated_at:'2026-12-30'};
}
function setup(burna=60){
 const f=fixture();
 for(let i=0;i<burna;i++)f.songs.songs.push({id:'b'+i,t:i===0?'The Realest':'Burna Track '+i,a:'Burna Boy',all:['ocean fire'],k:{ocean:1}});
 f.songs.songs.push({id:'other',t:'Other Artist Same',a:'Someone',all:[],k:{}});
 return f;
}
function seeded(seed){
 let x=seed>>>0;
 return {getRandomValues(a){for(let i=0;i<a.length;i++){x=(Math.imul(x,1664525)+1013904223)>>>0;a[i]=x;}return a;}};
}
const H=e=>JSON.parse(e.store.thryd_yoki_singing||'[]');
const put=(e,h)=>e.store.thryd_yoki_singing=JSON.stringify(h);

test('normalized entrance plays once, carries over without repeating, and discards safely',async()=>{
 const f=setup();f.pulse.agendas=f.pulse.agendas.slice(0,3);
 set(f,'run-0',['THE REALÉST!','Burna Track 1','Not In Catalog','Other Artist Same']);
 const e=load(f);
 let out=[];
 for(let i=0;i<20&&out.filter(r=>r.why.run==='run-0').length<3;i++)out.push(await e.DJ.next());
 const mine=out.filter(r=>r.why.run==='run-0');
 assert.deepEqual(mine.slice(0,2).map(r=>r.id),['b0','b1']);
 assert.ok(mine.slice(0,2).every(r=>r.why.entrance));
 assert.ok(!mine[2].why.entrance);
 assert.ok(H(e).filter(h=>h.entrance).every(h=>h.run==='run-0'&&typeof h.line==='string'));
 e.DJ.showWhy(mine[1].why);
 assert.equal(e.body.children.find(x=>x.id==='yoki_why').textContent.split('\n')[0],"entering 'Burna Track 1'");

 const again=load(f,e.store);
 for(let i=0;i<3;i++){const q=await again.DJ.next();if(q.why.entrance)assert.fail('reload repeated an entrance');}
  // A fresh catalog record: force a scenario with empty history.
 const f2=setup();f2.pulse.agendas=f2.pulse.agendas.slice(0,2);
 set(f2,'run-0',['The Realest']);
 const d=load(f2);
 let p;
 do{p=await d.DJ.next();}while(p.why.run!=='run-0');
 assert.equal(p.why.entrance,true);
 d.DJ.showWhy(p.why);
 assert.equal(d.body.children.find(x=>x.id==='yoki_why').textContent.split('\n')[0],"entering 'The Realest'");
 d.DJ.discardPrepared(p.id,p.why);
 d.DJ.restorePrepared(p.id,p.why);
 assert.equal(H(d).at(-1).entrance,true);
 d.DJ.discardPrepared(p.id,p.why);
 do{p=await d.DJ.next();}while(p.why.run!=='run-0');
 assert.equal(p.why.entrance,true);
 set(f2,'run-0',['The Realest','Not In Catalog']);
 for(let i=0;i<4;i++){const q=await d.DJ.next();assert.ok(!q.why.entrance);}
});

test('entrances are skipped when agenda or line caps are full',async()=>{
 const f=setup();f.pulse.agendas=f.pulse.agendas.slice(0,2);
 const e=load(f);
 const lines=f.pulse.agendas[0].singing.lines;
 const full=[0,1,2,0].map((k,i)=>({run:'run-0',id:'x'+i,line:lines[k].line}));
 put(e,full);
 set(f,'run-0',['The Realest']);
 let r=await e.DJ.next();
 assert.equal(r.why.run,'run-1');assert.ok(!r.why.entrance);
 assert.ok(e.DJ.log.some(l=>l.mode==='entrance-skipped'&&l.why.includes('agenda cap')));

 const f2=setup();f2.pulse.agendas=f2.pulse.agendas.slice(0,2);
 const l2=f2.pulse.agendas[0].singing.lines;
 // Two lines exhausted, one still available.
 const e2=load(f2);
 put(e2,[0,0,1,1].slice(0,3).map((k,i)=>({run:'run-0',id:'y'+i,line:l2[k].line})));
 set(f2,'run-0',['The Realest']);
 do{r=await e2.DJ.next();}while(r.why.run!=='run-0');
 assert.equal(r.why.entrance,true);
 const counts=H(e2).filter(h=>h.run==='run-0'&&h.line===r.why.trigger);
 assert.ok(counts.length<=2);

 // Use a single agenda whose only line has reached the line cap.
 const f3=setup();f3.pulse.agendas=[f3.pulse.agendas[0]];
 f3.pulse.agendas[0].singing.lines=[{job:'j1',line:'only one line'}];
 const e3=load(f3);
 put(e3,[0,1].map(i=>({run:'run-0',id:'z'+i,line:'only one line'})));
 set(f3,'run-0',['The Realest']);
 r=await e3.DJ.next();
 assert.equal(r.why.src,'shuffle');assert.ok(!r.why.entrance);
 assert.equal(H(e3).filter(h=>h.run==='run-0').length,2);

 // A pending entrance is dropped if the agenda reaches its cap before another check.
 const f4=setup();f4.pulse.agendas=f4.pulse.agendas.slice(0,3);
 set(f4,'run-0',['The Realest']);
 const e4=load(f4);
 put(e4,[{run:'run-0',id:'q',line:lines[0].line}]);
 await e4.DJ.next(); // another agenda; entrance remains pending
 put(e4,[...full.slice(0,4),{run:'run-1',id:'z',line:'x'}]);
 await e4.DJ.next();
 assert.ok(e4.DJ.log.some(l=>l.mode==='entrance-skipped'&&l.why.includes('agenda cap')));
});

test('missing or empty song data does not create entrance state',async()=>{
 for(const sip of [null,{runs:{}}]){
   const f=setup();f.sip=sip;const e=load(f);
   for(let i=0;i<60;i++){const r=await e.DJ.next();assert.ok(!r.why.entrance);}
   assert.equal(e.store.thryd_yoki_songs_in_play,undefined);
 }
});

test('simulation: equal agenda odds and both caps hold with frequent entrances',async()=>{
 const N=6000, report={};
 async function sim(withEntrances,seed){
   const f=setup(200);f.crypto=seeded(seed);
   const e=load(f);
   const counts=Object.fromEntries(f.pulse.agendas.map(a=>[a.run,0]));
   let entrances=0,shuffle=0,maxAgenda=0,maxLine=0,minLen=Infinity,maxLen=0;
   const history=[];const entranceSeen=new Set();
   let generation=0,current=new Set();
   for(let i=0;i<N;i++){
     if(withEntrances&&i%8===0){
       generation++;
       const idx=(generation*2)%198;
       const titles=['Burna Track '+(idx+1),'Burna Track '+(idx+2)];
       if(generation%3===0)titles.push('Not In Catalog');
       set(f,'run-0',titles);
       current=new Set(titles);
     }
     const r=await e.DJ.next();
     const run=r.why.run||null;
     if(run)counts[run]++;else shuffle++;
     if(r.why.entrance){
       entrances++;
       assert.equal(run,'run-0');
       assert.ok(current.has(r.why.song));
       const key=f.sip.runs['run-0'].songs.map(s=>s.title).join('|')+'#'+r.why.song+'#'+generation;
       assert.ok(!entranceSeen.has(key));entranceSeen.add(key);
     }
     if(r.why.play){minLen=Math.min(minLen,r.why.play.seconds);maxLen=Math.max(maxLen,r.why.play.seconds);}
     history.push({run,id:r.id,line:String(r.why.trigger||'').trim().toLowerCase()});
     if(i&&history[i-1].run&&run)assert.notEqual(run,history[i-1].run);
     if(i)assert.notEqual(r.id,history[i-1].id);
     const win=history.slice(-60),ac=new Map(),lc=new Map();
     for(const h of win){
       if(!h.run)continue;
       ac.set(h.run,(ac.get(h.run)||0)+1);
       const k=JSON.stringify([h.run,h.line]);lc.set(k,(lc.get(k)||0)+1);
     }
     for(const n of ac.values()){maxAgenda=Math.max(maxAgenda,n);assert.ok(n<=4);}
     for(const n of lc.values()){maxLine=Math.max(maxLine,n);assert.ok(n<=2);}
   }
   const vals=Object.values(counts),expected=N/30;
   const chi=vals.reduce((s,n)=>s+(n-expected)**2/expected,0);
   return {selections:N,agendas:30,counts,min:Math.min(...vals),max:Math.max(...vals),chiSquared:+chi.toFixed(2),
     entrances,skippedEntrances:e.DJ.log.filter(l=>l.mode==='entrance-skipped').length,
     shuffle,maxAgendaIn60:maxAgenda,maxLineIn60:maxLine,playSeconds:[minLen,maxLen],errors:e.DJ.errors};
 }
 report.withEntrances=await sim(true,11);
 report.withoutEntrances=await sim(false,11);

 // First draw: no caps or history, every agenda should have exactly equal probability.
 const first={};
 for(const mode of ['with','without']){
   const f=setup(2);f.crypto=seeded(mode==='with'?21:22);
   f.pulse.agendas=f.pulse.agendas.slice(0,5);
   if(mode==='with')set(f,'run-0',['The Realest']);
   const c=[0,0,0,0,0];let entr=0;
   for(let i=0;i<1000;i++){
     const e=load(f);const r=await e.DJ.next();
     c[Number(r.why.run.slice(4))]++;
     if(r.why.entrance)entr++;
   }
   first[mode]={trials:1000,counts:c,entrances:entr};
 }
 report.firstDraw=first;
 assert.ok(report.withEntrances.entrances>0);
 assert.ok(report.withEntrances.chiSquared<70,String(report.withEntrances.chiSquared));
 assert.equal(report.withEntrances.errors.length,0);
 assert.ok(report.withEntrances.playSeconds[0]>=8&&report.withEntrances.playSeconds[1]<=75);
 if(process.env.SIP_REPORT)fs.writeFileSync(process.env.SIP_REPORT,JSON.stringify(report,null,2)+'\n');
});


test('v798: each run and song enters once across timestamps, returning songs, missing runs and reloads',async()=>{
 const f=setup();f.pulse.agendas=f.pulse.agendas.slice(0,2);
 let e=load(f);
 const entrances=[];
 async function draw(){
   // Isolate entrance memory from the separate agenda and recent-song limits.
   put(e,[{run:'run-1',id:'previous',line:'other'}]);
   e.store.thryd_yoki_recent='[]';
   const q=await e.DJ.next();
   if(q.why&&q.why.entrance)entrances.push(q.why.run+':'+q.id);
   return q;
 }
 for(let i=0;i<60;i++){
   const phase=i%6;
   if(phase===3)set(f,'run-0',['Not In Catalog']);
   else if(phase===4)f.sip={active_run:'run-0',runs:{}};
   else set(f,'run-0',[phase===5?'THE REALÉST!':'The Realest']);
   f.sip.updated_at='time-'+i;
   for(const x of Object.values(f.sip.runs)){x.updated_at='time-'+i;x.card='w'+(i+1);}
   await draw();
   if(i%10===9)e=load(f,e.store);
 }
 assert.deepEqual(entrances.filter(x=>x==='run-0:b0'),['run-0:b0']);
 // The same song in a different run gets its own entrance.
 const f2=setup();f2.pulse.agendas=[f2.pulse.agendas[1]];
 set(f2,'run-1',['The Realest']);
 const e2=load(f2,{thryd_yoki_entrances:JSON.stringify([JSON.stringify(['run-0','the realest']),JSON.stringify(['run-0','id','b0'])])});
 const q2=await e2.DJ.next();
 assert.equal(q2.id,'b0');assert.equal(q2.why.entrance,true);assert.equal(q2.why.run,'run-1');
});

test('v798: migrates entrances already remembered by v797',async()=>{
 const f=setup();f.pulse.agendas=f.pulse.agendas.slice(0,2);
 set(f,'run-0',['Not In Catalog']);
 const store={thryd_yoki_songs_in_play:JSON.stringify({'run-0':{titles:['The Realest'],pending:[],artist:'Burna Boy'}})};
 const e=load(f,store);
 for(let i=0;i<12;i++){
   if(i===1)set(f,'run-0',['The Realest']);
   const q=await e.DJ.next();
   assert.ok(!q.why.entrance);
 }
 assert.ok(JSON.parse(store.thryd_yoki_entrances).length>0);
});
