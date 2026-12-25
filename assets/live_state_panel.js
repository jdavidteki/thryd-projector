/* v756 live state code panel (Jesuye 25 Dec 2026, staffroom: "this code should naturally show up on the code panel on the right").
   thryd-db/live_state.py writes data/live_state_panel.json on every daemon tick: autonomous location leaps, the world-routine
   chains (getlocation -> check -> setactivity -> setmood ... with [[chain]] and [[because]]), and a live getter snapshot.
   This types those lines into the right-hand #code column (alive.js) through window.__thrydDriftLines, the same queue the
   frequency() log and drift use, so they sit alongside typed code in the same amber/green style.
   First load: the latest chains + the getter snapshot. Later polls: only lines not yet shown. Every few minutes, when nothing
   new arrived, the current getter snapshot is typed again so the living state stays visible. Not on phone.html. */
(()=>{if(/phone\.html$/.test(location.pathname))return;
const KEY='thryd_live_state_seen',SNAP_EVERY=4*60e3;
let seen=[];try{seen=JSON.parse(localStorage.getItem(KEY)||'[]')||[];}catch(e){seen=[];}
const seenSet=new Set(seen);
let q=[],primed=false,lastSnap=0,lastSnapSig='';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(seen.slice(-600)));}catch(e){}};
const line=(t,note)=>({t:String(t||''),a:true,note:note?String(note):''});
async function load(){try{
  const r=await fetch('data/live_state_panel.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;
  const d=await r.json();if(!d||!d.runs)return;
  const runs=Object.keys(d.runs);const fresh=[];let snap=[];
  for(const rn of runs){const R=d.runs[rn]||{};
    for(const x of (Array.isArray(R.lines)?R.lines:[])){if(!x||!x.t)continue;const id=rn+'|'+x.id;if(seenSet.has(id))continue;fresh.push({id,x,rn});}
    for(const s of (Array.isArray(R.snapshot)?R.snapshot:[])){if(s&&s.t)snap.push(line(s.t,(s.note||'')+' · '+rn));}
  }
  if(!primed){
    primed=true;
    // show the most recent chains (tail), mark older history as seen so the column is not flooded
    const tail=fresh.slice(-26);
    fresh.forEach(f=>{seenSet.add(f.id);seen.push(f.id);});
    tail.forEach(f=>q.push(line(f.x.t,f.x.note)));
    if(snap.length){q.push(line('// live getters · '+runs.join(', '),d.runs[runs[0]]&&d.runs[runs[0]].header||''));snap.forEach(s=>q.push(s));lastSnap=Date.now();lastSnapSig=JSON.stringify(snap);}
    save();return;
  }
  if(fresh.length){
    fresh.forEach(f=>{seenSet.add(f.id);seen.push(f.id);q.push(line(f.x.t,f.x.note));});
    if(snap.length){snap.forEach(s=>q.push(s));lastSnap=Date.now();lastSnapSig=JSON.stringify(snap);}
    save();
  }else if(snap.length&&Date.now()-lastSnap>SNAP_EVERY&&!q.length){
    q.push(line('// live getters · '+runs.join(', '),(d.runs[runs[0]]||{}).header||''));snap.forEach(s=>q.push(s));
    lastSnap=Date.now();lastSnapSig=JSON.stringify(snap);
  }
  if(q.length>80)q=q.slice(-80);
 }catch(e){}}
setInterval(()=>{if(!q.length)return;const dl=window.__thrydDriftLines=window.__thrydDriftLines||[];if(dl.length>2)return;dl.push(q.shift());},700);
load();setInterval(load,20000);})();
