/* v742 #thryd.frequency(X) code log (Jesuye 16 Dec 2026, staffroom: "when a user does (everytwoweeks), run two weeks worth of code and
   tell me what the code says"). thryd-db/frequency.py runs the period's world code after a seat and writes data/frequency_log.json
   (one line per real state change: "day N: obj.method(args) [[because]] obj.attr: a → b"). While the next card loads, this types
   that log into the #code column (alive.js) one line at a time through window.__thrydDriftLines, header first. A log is played
   once per browser (localStorage) and only while fresh (45 min); ?freqlog=1 replays the newest one. Not on phone.html. */
(()=>{if(/phone\.html$/.test(location.pathname))return;
const KEY='thryd_freq_seen',FRESH=45*60e3,force=/(?:^|[?&])freqlog=1(?:&|$)/.test(location.search);
let seen=[];try{seen=JSON.parse(localStorage.getItem(KEY)||'[]')||[];}catch(e){seen=[];}
let q=[];
async function load(){try{const r=await fetch('data/frequency_log.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const d=await r.json();
  if(!d||!d.id||!Array.isArray(d.lines))return;
  if(!force&&seen.indexOf(d.id)>=0)return;
  const at=Date.parse(d.at||'');if(!force&&(!at||Date.now()-at>FRESH))return;
  if(q.length&&q.id===d.id)return;
  seen.push(d.id);if(seen.length>30)seen=seen.slice(-30);try{localStorage.setItem(KEY,JSON.stringify(seen));}catch(e){}
  const note='frequency · '+String(d.value||'')+' · '+String(d.card||'next card');
  q=[{t:String(d.header||('#thryd.frequency('+d.value+')')),a:true,note:'world code runs before '+String(d.card||'the next card')}]
    .concat(d.lines.slice(0,80).map(t=>({t:String(t),a:true,note})));q.id=d.id;
  window.__thrydFreqLog=d;
 }catch(e){}}
setInterval(()=>{if(!q.length)return;const dl=window.__thrydDriftLines=window.__thrydDriftLines||[];if(dl.length>1)return;const id=q.id;dl.push(q.shift());q.id=id;},500);
load();setInterval(load,20000);})();
