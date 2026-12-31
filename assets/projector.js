// drag / ntfy requests (Jesuye 15 Nov 2026 4:47 PM ET "no images anymore", page open ~5 h): a stalled ntfy.sh request never ended, they
// piled up for hours until Chrome refused every new request on the page (net::ERR_INSUFFICIENT_RESOURCES), images included. Every
// call to the drag endpoint now gives up after 20 s (body included) and at most 4 are open at once; extra calls are skipped, not queued.
// v571: typelines no longer share that lane with drift. They use thrydSimplePost / thrydTypelinePost (own lane,
// simple CORS, 20s, 3 attempts alternating drag and cli). Drift and typeline counters are separate, so a
// stalled drift can never hold a typed line (Jesuye 18 Nov 2026 2:00 PM ET "timed out!").
window.__thrydPV=576;
window.thrydPageVer=function(){return window.__thrydPV||576;};
window.thrydShortUA=function(){try{const ua=navigator.userAgent||'';const os=(/Android\s+[\d.]+/i.exec(ua)||/iPhone OS [\d_]+/i.exec(ua)||/iPad.*OS [\d_]+/i.exec(ua)||/Mac OS X [\d_]+/i.exec(ua)||/Windows NT [\d.]+/i.exec(ua)||/Linux/i.exec(ua)||['?'])[0];const br=(/(?:Chrome|CriOS|Firefox|FxiOS|Edg|Safari|SamsungBrowser|YaBrowser)\/[\d.]+/i.exec(ua)||['?'])[0];return (os+' '+br).replace(/\s+/g,' ').slice(0,72);}catch(e){return '?';}};
window.thrydStamp=function(body){if(!body||typeof body!=='object')return body;try{body.pv=window.thrydPageVer();body.ua=window.thrydShortUA();}catch(e){}return body;};
window.thrydStampOpts=function(opt){if(!opt||opt.body==null)return opt||{};try{const o=typeof opt.body==='string'?JSON.parse(opt.body):opt.body;if(o&&typeof o==='object')return Object.assign({},opt,{body:JSON.stringify(window.thrydStamp(Object.assign({},o)))});}catch(e){}return opt;};
window.thrydAbortSignal=function(ac,reason){if(!ac)return;const why=reason||'timed out';try{ac.abort(typeof DOMException==='function'?new DOMException(why,'AbortError'):why);}catch(e){try{ac.abort();}catch(e2){}}};
window.thrydIsTimeout=function(e){if(!e)return false;if(e.name==='AbortError'||e.name==='TimeoutError'||e.status==='timeout')return true;return /abort|timed out|The operation was aborted/i.test(String(e.message||e));};
window.thrydNetFetch=window.thrydNetFetch||(()=>{let openDrift=0,openOther=0,waitCall=[];
  const take=prio=>new Promise((res,rej)=>{
    if(prio==='cli'||prio==='typeline')return res(1); // typelines never wait behind drift
    if(prio==='drift'){if(openDrift>=3)return rej(new Error('ntfy_busy'));openDrift++;return res(1);}
    if(prio==='call'){if(openOther<4){openOther++;return res(1);}waitCall.push(res);return;}
    if(openOther>=4)return rej(new Error('ntfy_busy'));openOther++;res(1);
  });
  const give=prio=>{if(prio==='cli'||prio==='typeline')return;if(prio==='drift'){openDrift=Math.max(0,openDrift-1);return;}openOther=Math.max(0,openOther-1);if(waitCall.length&&openOther<4){openOther++;waitCall.shift()(1);}};
  return (url,opt,ms,prio)=>{prio=prio||'normal';opt=window.thrydStampOpts?window.thrydStampOpts(opt):opt;return take(prio).then(()=>{const ac=typeof AbortController==='function'?new AbortController():null;const t=setTimeout(()=>{window.thrydAbortSignal(ac,'timed out');},ms||20000);
    return fetch(url,Object.assign({},opt||{},ac?{signal:ac.signal}:{})).then(r=>r.text().then(tx=>({ok:r.ok,status:r.status,retryAfter:r.headers&&r.headers.get&&r.headers.get('Retry-After')||null,text:()=>Promise.resolve(tx),json:()=>Promise.resolve().then(()=>JSON.parse(tx))})))
      .finally(()=>{clearTimeout(t);give(prio);});});};})();
// Shared ntfy POST for taps and typelines (18 Nov 2026 11:09 AM ET). Call/CLI posts bypass the
// 4-slot limiter (the same limiter was skipping typelines as ntfy_busy while drift held the slots)
// and use a plain fetch with a 20s abort, just like a successful tap.
window.thrydDrag=function(){try{const c=window.thrydCtx&&window.thrydCtx();return (c&&c.DRAG)||window.DRAG||null;}catch(e){return null;}};
window.thrydCallsQueued=function(){if(window.__thrydCallHold)return true;try{const box=JSON.parse(localStorage.getItem('thryd_call_outbox_v1')||'[]');return Array.isArray(box)&&box.some(i=>i&&!i.done&&i.status!=='sent');}catch(e){return false;}};
window.__thrydNtfyPoll={ac:null,p:null};
window.thrydAbortNtfyPolls=function(why){const s=window.__thrydNtfyPoll;if(s&&s.ac)window.thrydAbortSignal(s.ac,why||'call_priority');};
window.thrydNtfyGet=async function(url,ms){
  const slot=window.__thrydNtfyPoll;
  if(slot.p){window.thrydAbortNtfyPolls('superseded');try{await slot.p;}catch(e){}}
  const ac=typeof AbortController==='function'?new AbortController():null;
  const t=setTimeout(()=>window.thrydAbortSignal(ac,'timed out'),ms||8000);
  slot.ac=ac;
  const p=(async()=>{try{
    const r=await fetch(url,Object.assign({cache:'no-store'},ac?{signal:ac.signal}:{}));
    const tx=await r.text();
    return {ok:r.ok,status:r.status,text:()=>Promise.resolve(tx),json:()=>Promise.resolve().then(()=>JSON.parse(tx))};
  }finally{clearTimeout(t);if(slot.p===p){slot.p=null;slot.ac=null;}}})();
  slot.p=p;return p;
};
window.thrydCli=function(){try{return window.CLI||null;}catch(e){return null;}};
window.thrydEnsureCli=async function(){
  let c=null; try{c=(window.thrydCli&&window.thrydCli())||window.CLI||null;}catch(e){c=null;}
  if(c&&c.endpoint) return c;
  try{
    const ac=typeof AbortController==='function'?new AbortController():null;
    const t=setTimeout(()=>window.thrydAbortSignal&&window.thrydAbortSignal(ac,'timed out'),2500);
    try{
      const r=await fetch('data/cli.json?t='+Date.now(),Object.assign({cache:'no-store'},ac?{signal:ac.signal}:{}));
      if(r&&r.ok){const j=await r.json(); if(j&&j.endpoint){window.CLI=j;return j;}}
    }finally{clearTimeout(t);}
  }catch(e){}
  return null;
};
// Parse the ntfy message id from a POST response body (JSON {id} or a bare id).
window.thrydBackup=function(){try{return window.BACKUP||null;}catch(e){return null;}};
window.thrydEnsureBackup=async function(){
  let c=null; try{c=(window.thrydBackup&&window.thrydBackup())||window.BACKUP||null;}catch(e){c=null;}
  if(c&&c.endpoint) return c;
  try{
    const ac=typeof AbortController==='function'?new AbortController():null;
    const t=setTimeout(()=>window.thrydAbortSignal&&window.thrydAbortSignal(ac,'timed out'),2500);
    try{
      const r=await fetch('data/cli_alt.json?t='+Date.now(),Object.assign({cache:'no-store'},ac?{signal:ac.signal}:{}));
      if(r&&r.ok){const j=await r.json(); if(j&&j.endpoint){window.BACKUP=j;return j;}}
    }finally{clearTimeout(t);}
  }catch(e){}
  return null;
};
window.thrydParseNtfyId=function(tx){
  const s=String(tx==null?'':tx).trim();
  if(!s) return null;
  try{const j=JSON.parse(s); if(j&&j.id) return String(j.id);}catch(e){}
  if(/^[A-Za-z0-9_-]{5,64}$/.test(s)) return s;
  return null;
};
window.thrydLogSend=function(info){try{console.log('[thryd send]',info);}catch(e){}};
// Simple CORS POST, no custom headers, so the browser sends text/plain (no preflight) — the same
// shape a drift POST uses. Own AbortController, never the poll controller, never the drift lane.
window.thrydSimplePost=async function(url, body, ms){
  const payload=window.thrydStamp(body&&typeof body==='object'?Object.assign({},body):body);
  const raw=typeof payload==='string'?payload:JSON.stringify(payload);
  const ac=typeof AbortController==='function'?new AbortController():null;
  const t=setTimeout(()=>window.thrydAbortSignal(ac,'timed out'),ms||20000);
  try{
    const r=await fetch(url,{method:'POST',body:raw,mode:'cors',credentials:'omit',cache:'no-store',signal:ac?ac.signal:undefined});
    const tx=await r.text();
    const id=window.thrydParseNtfyId(tx);
    return {ok:r.ok,status:r.status,retryAfter:r.headers&&r.headers.get&&r.headers.get('Retry-After')||null,text:()=>Promise.resolve(tx),json:()=>Promise.resolve().then(()=>JSON.parse(tx)),endpoint:url,ntfyId:id,raw:tx};
  }finally{clearTimeout(t);}
};
// The exact POST a drift uses (thrydNetFetch + DRAG.endpoint, prio drift). Proven on Jesuye's tablet.
window.thrydDriftPost=function(body){
  const DG=(window.thrydDrag&&window.thrydDrag())||window.DRAG;
  if(!DG||!DG.endpoint){const e=new Error('no_endpoint');e.status='no_endpoint';throw e;}
  const payload=window.thrydStamp(body&&typeof body==='object'?Object.assign({},body):body);
  return (window.thrydNetFetch||fetch)(DG.endpoint,{method:'POST',body:JSON.stringify(payload)},20000,'drift');
};
window.thrydSendBeacon=function(url, body){
  try{
    if(!url||!navigator.sendBeacon) return false;
    const payload=window.thrydStamp(body&&typeof body==='object'?Object.assign({},body):body);
    const raw=typeof payload==='string'?payload:JSON.stringify(payload);
    const blob=typeof Blob==='function'?new Blob([raw],{type:'text/plain'}):raw;
    return !!navigator.sendBeacon(url, blob);
  }catch(e){return false;}
};
window.thrydCliTopics=async function(){
  const out=[];
  const DG=(window.thrydDrag&&window.thrydDrag())||window.DRAG;
  if(DG&&DG.endpoint) out.push({name:'drag',ep:DG.endpoint});
  let cli=null; try{cli=(window.thrydCli&&window.thrydCli())||window.CLI||null;}catch(e){cli=null;}
  if((!cli||!cli.endpoint)&&window.thrydEnsureCli){try{cli=await window.thrydEnsureCli();}catch(e){cli=null;}}
  if(cli&&cli.endpoint&&(!DG||cli.endpoint!==DG.endpoint)) out.push({name:'cli',ep:cli.endpoint});
  return out;
};
// Typed lines: ntfy.sh first (own lane, simple CORS). If no 200 within 8s, also post
// in parallel to an independent backup host (data/cli_alt.json, not ntfy.sh).
window.thrydTypelinePost=async function(body, kind){
  let payload=window.thrydStamp(Object.assign({},body||{}));
  try{if(JSON.stringify(payload).length>3900){payload=Object.assign({},payload);delete payload.impl;delete payload.const_diff;delete payload.ran_as;delete payload.body_v;}}catch(e){}
  window.thrydAbortNtfyPolls&&window.thrydAbortNtfyPolls('call');
  const topics=await window.thrydCliTopics();
  let backup=null; try{backup=await window.thrydEnsureBackup();}catch(e){backup=null;}
  if(!topics.length&&!(backup&&backup.endpoint)){const e=new Error('no_endpoint');e.status='no_endpoint';window.thrydLogSend({branch:'no_endpoint',kind:kind,event_id:payload.event_id});throw e;}
  if(topics[0]) try{const ok=window.thrydSendBeacon(topics[0].ep, payload);window.thrydLogSend({branch:'sendBeacon',ok:ok,endpoint:topics[0].ep,event_id:payload.event_id,kind:kind});}catch(e){}
  let lastErr='not posted', winner=null;
  const accept=function(r, via, ep){
    if(winner||!r||!r.ok||!r.ntfyId) return r;
    // v645: the box replies on <the topic that carried it>-r; a cli-topic win used to leave the panel polling drag-r
    r.via=via; r.reply=r.reply||(via==='backup'&&backup&&backup.reply)||(ep?String(ep).replace(/\/?$/,'')+'-r':null);
    winner=r;
    window.thrydLogSend({branch:'typeline_accept',via:via,id:r.ntfyId,event_id:payload.event_id,kind:kind});
    return r;
  };
  const ntfyRun=(async()=>{
    if(!topics.length) return null;
    for(let i=0;i<3;i++){
      if(winner) return winner;
      const dest=topics[i%topics.length];
      try{
        window.thrydLogSend({branch:'typeline_post',attempt:i+1,topic:dest.name,endpoint:dest.ep,event_id:payload.event_id,kind:kind,source:payload.source});
        const r=await window.thrydSimplePost(dest.ep, payload, 20000);
        window.thrydLogSend({branch:'typeline_post_done',attempt:i+1,topic:dest.name,ok:!!(r&&r.ok),status:r&&r.status,id:r&&r.ntfyId,event_id:payload.event_id});
        if(r&&r.ok&&r.ntfyId) return accept(r, dest.name, dest.ep);
        lastErr=r&&r.ok?'ntfy 200 with no id':('HTTP '+(r&&r.status));
      }catch(e){
        lastErr=(window.thrydIsTimeout&&window.thrydIsTimeout(e))?'timed out':String(e&&e.message||e);
        window.thrydLogSend({branch:'typeline_post_throw',attempt:i+1,topic:dest.name,error:lastErr,event_id:payload.event_id});
      }
    }
    return winner;
  })();
  const backupRun=(async()=>{
    if(!backup||!backup.endpoint) return null;
    // v644 picklag: card picks / menu taps (kind 'card') go to the backup host at once, in parallel; the 8 s hold cost every
    // pick ~8 s whenever ntfy.sh did not answer (most picks 11/24-11/27 landed via backup ~7-8 s after the tap). The relay
    // dedupes the two copies by event_id. Typed lines keep the 8 s hold.
    await new Promise(r=>setTimeout(r,kind==='card'?0:8000));
    if(winner) return winner;
    const ev=window.thrydStamp(Object.assign({},payload,{transport:'backup'}));
    window.thrydLogSend({branch:'backup_parallel',event_id:payload.event_id,kind:kind});
    try{window.thrydSendBeacon(backup.endpoint, ev);}catch(e){}
    try{
      const r=await window.thrydSimplePost(backup.endpoint, ev, 20000);
      window.thrydLogSend({branch:'backup_post_done',ok:!!(r&&r.ok),status:r&&r.status,id:r&&r.ntfyId,event_id:payload.event_id});
      if(r&&r.ok&&r.ntfyId) return accept(r, 'backup');
      if(!winner) lastErr=r&&r.ok?'ntfy 200 with no id':('HTTP '+(r&&r.status));
    }catch(e){
      const why=(window.thrydIsTimeout&&window.thrydIsTimeout(e))?'timed out':String(e&&e.message||e);
      window.thrydLogSend({branch:'backup_post_throw',error:why,event_id:payload.event_id});
      if(!winner) lastErr=why;
    }
    return winner;
  })();
  // Return as soon as either path gets a 200+id; leave the other running.
  await Promise.race([
    ntfyRun.then(r=>r&&r.ntfyId?r:new Promise(()=>{})),
    backupRun.then(r=>r&&r.ntfyId?r:new Promise(()=>{})),
    Promise.all([ntfyRun.catch(()=>null), backupRun.catch(()=>null)])
  ]);
  if(winner) return winner;
  const err=new Error(lastErr); if(lastErr==='timed out') err.status='timeout'; throw err;
};
// Beacon a typeline submit immediately, via the proven drift POST plus sendBeacon.
window.thrydCliAttempt=function(raw, path){
  const eid=(function(){try{if(window.crypto&&crypto.randomUUID)return 'att-'+crypto.randomUUID();}catch(e){}return 'att-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);})();
  const ev=window.thrydStamp({v:1,type:'cli_attempt',event_id:eid,rid:eid+'-r',raw:String(raw||'').slice(0,500),path:String(path||''),client_ts:new Date().toISOString()});
  window.thrydLogSend({branch:'cli_attempt',path:ev.path,event_id:eid,raw:ev.raw.slice(0,80)});
  try{const DG=(window.thrydDrag&&window.thrydDrag())||window.DRAG; if(DG&&DG.endpoint) window.thrydSendBeacon(DG.endpoint, ev);}catch(e){}
  try{window.thrydDriftPost(ev).then(r=>{window.thrydLogSend({branch:'cli_attempt_drift',ok:!!(r&&r.ok),status:r&&r.status,event_id:eid});}).catch(e=>{window.thrydLogSend({branch:'cli_attempt_drift_fail',error:String(e&&e.message||e),event_id:eid});});}catch(e){}
  // Own typeline lane too: the drift lane can return ntfy_busy, and sendBeacon is best-effort.
  let landed=false;
  try{const DG=(window.thrydDrag&&window.thrydDrag())||window.DRAG; if(DG&&DG.endpoint) window.thrydSimplePost(DG.endpoint, ev, 20000).then(r=>{if(r&&r.ok) landed=true;window.thrydLogSend({branch:'cli_attempt_simple',ok:!!(r&&r.ok),status:r&&r.status,id:r&&r.ntfyId,event_id:eid});}).catch(e=>{window.thrydLogSend({branch:'cli_attempt_simple_fail',error:String(e&&e.message||e),event_id:eid});});}catch(e){}
  setTimeout(async()=>{
    if(landed) return;
    let backup=null; try{backup=await window.thrydEnsureBackup();}catch(e){backup=null;}
    if(!backup||!backup.endpoint) return;
    const ev2=window.thrydStamp(Object.assign({},ev,{transport:'backup'}));
    window.thrydLogSend({branch:'cli_attempt_backup',event_id:eid});
    try{window.thrydSendBeacon(backup.endpoint, ev2);}catch(e){}
    try{const r=await window.thrydSimplePost(backup.endpoint, ev2, 20000);window.thrydLogSend({branch:'cli_attempt_backup_done',ok:!!(r&&r.ok),status:r&&r.status,id:r&&r.ntfyId,event_id:eid});}catch(e){window.thrydLogSend({branch:'cli_attempt_backup_fail',error:String(e&&e.message||e),event_id:eid});}
  },8000);
  return ev;
};
window.thrydShowPvBadge=function(){
  try{const old=document.getElementById('thrydpv'); if(old) old.remove();}catch(e){}
  return; /* v575: pv badge removed from the top left (Jesuye) */
  try{
    let el=document.getElementById('thrydpv');
    if(!el){
      const css=document.createElement('style');
      css.textContent='#thrydpv{position:fixed;top:max(4px,env(safe-area-inset-top,0px));left:8px;z-index:10050;pointer-events:auto;font:600 11px ui-monospace,Menlo,Consolas,monospace;color:#ffd76a;background:#000c;border:1px solid #8a6d2b;border-radius:6px;padding:3px 7px;line-height:1.3;letter-spacing:.02em}';
      document.head.appendChild(css);
      el=document.createElement('span'); el.id='thrydpv';
      (document.body||document.documentElement).appendChild(el);
    }
    el.textContent='pv:'+window.thrydPageVer();
    el.title='page version '+window.thrydPageVer()+' \u00b7 '+(window.thrydShortUA&&window.thrydShortUA()||'');
  }catch(e){}
};
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',window.thrydShowPvBadge,{once:true});
else window.thrydShowPvBadge();
window.thrydNtfyPost=async function(body, kind){
  const isTypeline=!!(body&&(body.source==='cli'||body.type==='cli_attempt'||kind==='cli'||kind==='outbox'));
  if(isTypeline&&window.thrydTypelinePost) return window.thrydTypelinePost(body, kind||'call');
  const DG=(window.thrydDrag&&window.thrydDrag())||window.DRAG;
  if(!DG||!DG.endpoint||(DG.transport&&DG.transport!=='ntfy')){const e=new Error('no_endpoint');e.status='no_endpoint';window.thrydLogSend({branch:'no_endpoint',kind:kind,source:body&&body.source,event_id:body&&body.event_id});throw e;}
  let payload=window.thrydStamp(Object.assign({},body||{}));
  try{if(JSON.stringify(payload).length>3900){payload=Object.assign({},payload);delete payload.impl;delete payload.const_diff;delete payload.ran_as;delete payload.body_v;}}catch(e){}
  window.thrydAbortNtfyPolls&&window.thrydAbortNtfyPolls('call');
  try{
    const r=await window.thrydSimplePost(DG.endpoint, payload, 20000);
    window.thrydLogSend({branch:'drag_post',kind:kind,source:payload.source,type:payload.type,endpoint:DG.endpoint,ok:!!(r&&r.ok),status:r&&r.status,id:r&&r.ntfyId,event_id:payload.event_id});
    if(r&&r.ok) return r;
    return r;
  }catch(e){
    window.thrydLogSend({branch:'drag_post_throw',kind:kind,source:payload.source,type:payload.type,endpoint:DG.endpoint,error:String(e&&e.message||e),event_id:payload.event_id});
    throw e;
  }
};
window.thrydOutboxLeader=(function(){
  const LOCK='thryd_outbox_lock_v1';
  const id='tab-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  window.__thrydTabId=id;
  const read=()=>{try{return JSON.parse(localStorage.getItem(LOCK)||'null');}catch(e){return null;}};
  const write=()=>{try{localStorage.setItem(LOCK,JSON.stringify({id,at:Date.now()}));}catch(e){}};
  const take=()=>{const now=Date.now(),cur=read();if(cur&&cur.id!==id&&now-(cur.at||0)<2500)return false;write();const chk=read();return !!(chk&&chk.id===id);};
  const mine=()=>{const cur=read();return !!(cur&&cur.id===id&&Date.now()-(cur.at||0)<2500);};
  (window.LH?LH.keep:setInterval)(()=>{if(mine()||take())write();},1000);
  addEventListener('beforeunload',()=>{try{const cur=read();if(cur&&cur.id===id)localStorage.removeItem(LOCK);}catch(e){}});
  try{const ch=new BroadcastChannel('thryd-outbox');window.__thrydOutboxCh=ch;
    ch.onmessage=ev=>{const d=ev&&ev.data;if(d&&d.type==='pump'&&(mine()||take())&&window.__thrydOutboxPump)window.__thrydOutboxPump();};}catch(e){}
  take();
  return function(){return mine()||take();};
})();
window.thrydEnqueueCall=(function(){
  const KEY='thryd_call_outbox_v1';
  let box=[], pumping=false;
  const load=()=>{try{box=JSON.parse(localStorage.getItem(KEY)||'[]')||[];}catch(e){box=[];}if(!Array.isArray(box))box=[];};
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(box.slice(-40)));}catch(e){}window.__thrydCallHold=box.some(i=>i&&!i.done&&i.status!=='sent');};
  load(); save();
  const waiters={};
  const retryMs=(r,attempts)=>{const h=r&&r.retryAfter;if(h){const n=parseInt(h,10);if(isFinite(n))return Math.min(60000,Math.max(500,n*1000));const d=Date.parse(h);if(isFinite(d))return Math.min(60000,Math.max(500,d-Date.now()));}return Math.min(15000,800*Math.pow(2,Math.min(6,attempts||0)));};
  const notify=(item,status,val)=>{const w=waiters[item.id];if(w&&w.opts&&w.opts.onStatus)try{w.opts.onStatus(status,item);}catch(e){}
    if(status==='sent'&&w){delete waiters[item.id];w.resolve(val||item);} };
  // Any tab may pump the typeline outbox (Jesuye 18 Nov 2026 1:11 PM ET). The leader lock
  // is not required here: a backgrounded or frozen Android tab can keep the lock alive
  // while throttling setInterval, leaving the typing tab unable to POST. Items are
  // claimed with sendingAt so two tabs do not double-send the same event in the same moment.
  async function pump(){if(pumping)return;pumping=true;try{load();const now=Date.now();
    const tab=window.__thrydTabId||'tab';
    for(const item of box){if(!item||item.done||item.status==='sent')continue;if((item.nextAt||0)>now)continue;
      if(item.sendingAt&&(now-item.sendingAt)<20000&&item.sendingBy&&item.sendingBy!==tab)continue;
      item.sendingAt=now;item.sendingBy=tab;item.attempts=(item.attempts||0)+1;item.status='retrying';save();notify(item,'retrying');
      try{
        const r=await window.thrydNtfyPost(item.body,'outbox');
        const nid=r&&(r.ntfyId||window.thrydParseNtfyId&&window.thrydParseNtfyId(r.raw||''));
        window.thrydLogSend&&window.thrydLogSend({branch:'outbox_retry',ok:!!(r&&r.ok),status:r&&r.status,id:nid,event_id:item.body&&item.body.event_id,attempts:item.attempts});
        if(r&&r.ok&&nid){item.status='sent';item.done=true;item.ntfyId=nid;item.sentAt=new Date().toISOString();item.lastError=null;item.sendingAt=0;save();notify(item,'sent',r);continue;}
        item.status='queued';item.sendingAt=0;item.nextAt=Date.now()+retryMs(r,item.attempts);item.lastError=r&&r.ok?'ntfy 200 with no id':(r?('HTTP '+r.status):'no_response');save();notify(item,'retrying');
      }catch(e){item.status='queued';item.sendingAt=0;item.nextAt=Date.now()+retryMs(null,item.attempts);item.lastError=(window.thrydIsTimeout&&window.thrydIsTimeout(e))?'timed out':String(e&&e.message||e);save();notify(item,'retrying');}
    }
    box=box.filter(i=>i&&!i.done);save();
  }finally{pumping=false;}}
  window.__thrydOutboxPump=()=>pump().catch(()=>{});
  if(window.__thrydOutboxTimer)clearInterval(window.__thrydOutboxTimer);
  window.__thrydOutboxTimer=(window.LH?LH.keep:setInterval)(()=>pump().catch(()=>{}),1000);
  setTimeout(()=>pump().catch(()=>{}),200);
  const kickPump=()=>{if(document.visibilityState==='hidden')return;pump().catch(()=>{});};
  addEventListener('visibilitychange',kickPump);
  addEventListener('pageshow',()=>pump().catch(()=>{}));
  addEventListener('focus',()=>pump().catch(()=>{}));
  addEventListener('online',()=>pump().catch(()=>{}));
  addEventListener('storage',e=>{if(e.key===KEY)pump().catch(()=>{});});
  return function enqueue(body,opts){opts=opts||{};const id=String((body&&(body.event_id||body.rid))||('out-'+Date.now()));
    load();let item=box.find(i=>i&&i.id===id);
    if(!item){item={id,body,status:'queued',attempts:opts.attempts||0,nextAt:opts.nextAt||0,lastError:opts.lastError||null,at:new Date().toISOString()};box.push(item);save();}
    else if(opts.lastError&&!item.lastError){item.lastError=opts.lastError;}
    window.__thrydCallHold=true;
    try{window.__thrydOutboxCh&&window.__thrydOutboxCh.postMessage({type:'pump',id});}catch(e){}
    return new Promise(resolve=>{waiters[id]={resolve,opts};pump().catch(()=>{});});};
})();
/* v730: state.json stopped updating on 11 Nov (run-dfd59e, "6:10pm, Monday 13 October 1997"), so the stage clock showed a dead agenda.
   data/live_time.json (written every minute by the cmd loop) names the current run, job and story time; it wins when it is newer. */
const LIVE_TIME_MERGE=async s=>{try{const r=await fetch('data/live_time.json?_='+Date.now(),{cache:'no-store'});if(!r.ok)return s;const lt=await r.json();
  if(!lt||!lt.run)return s;const ta=Date.parse(lt.at||'')||0,sa=Date.parse(s&&s.exported_at||'')||0;if(s&&s.run===lt.run&&sa>=ta)return s;
  const previousRun=s&&s.run;s=Object.assign({},s||{});s.run=lt.run;if(lt.job)s.current_card=lt.job;if(lt.story_time){s.story_time_label=lt.story_time;s.story_time=lt.story_time;}else if(s.run&&previousRun!==lt.run||lt.story_time===null){s.story_time_label='';s.story_time='';}if(lt.at)s.exported_at=lt.at;return s;}catch(e){return s;}};
const LIVE_STATE_RAW=async()=>{try{const r=await fetch('https://raw.githubusercontent.com/jdavidteki/thryd-projector/main/data/state.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;return await r.json();}catch(e){try{const r=await fetch('data/state.json?_='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;return await r.json();}catch(e2){throw e2;}}};
const LIVE_STATE=async()=>LIVE_TIME_MERGE(await LIVE_STATE_RAW());
// #thryd projector: live (data/state.json) · timeline loop (data/timeline.json) · replay (data/replays.json + replay_<run>.json)
(()=>{
const Q=new URLSearchParams(location.search);
const SPEED=Math.max(1,parseFloat(Q.get('speed')||'8'))*1000, POLL=10000;
const QA_MODE=Q.get('qa')==='1';
const CUTS_WAIT_MS=4000;
let MODE=(()=>{const m=(Q.get('mode')||'live').toLowerCase();return (m==='replay'||m==='mirror'||m==='lovemap')?(m==='mirror'?'replay':m):'live';})();   // v718: MIRROR; ?mode=replay alias
const BAD=/sex|nasty|dirt|iud|adult|daddy|position|hookup|benefit|porn|nude|naked|horny|kiss|\bbed|breast|moan|lick|bang|thrust|sessy|\bhard\b|body|\bwet\b|strip|fuck|pussy|dick|cock|\bass\b|boob|bitch|nyash|prick|suck|condom|virgin|orgasm|<real/i;
const ok=s=>!!s&&!BAD.test(s);
const $=id=>document.getElementById(id);
const J=async u=>{const r=await fetch(u+(u.includes('?')?'&':'?')+'_='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error(r.status);return r.json();};
let media={backdrops:{},sprites:{}}, runMedia={}, timers=[], gen=0;
const short=p=>(p||'elsewhere').replace(/,? (in )?Miami(, Florida)?/g,'').replace(/^(the|a) /i,'').replace(/ outside the apartment.*$/,'').replace(/^apartment Marisol and Calla share in /,'').slice(0,34);
// ---------- stage: current scene GIF, large & centered, crossfaded
let bgSet=null,bgI=0,bgFlip=0,bgTimer=null,stageN=0; window.THRYD_UG=window.THRYD_UG||[];
// keep the ticker 'loading' label up until the first scene is decoded and on stage
let viewUp=false, heldTicker=null, cutsHintOn=false, flipPending=false;
let queuedSet=null, outgoingSet=null, switchWait=null;
const FLIP_WAIT_MS=25000;
function clearSwitchWait(){ if(switchWait){ clearTimeout(switchWait); switchWait=null; } }
// At most 3 decoded view rasters (current + 2 recent). The catalog (POOL/LXTRA)
// is metadata only and can be 1000+; we never pre-decode it. Evicting a view
// drops img.src and any frame preloads so Chrome can release the GIF frames.
const VIEW_CACHE_MAX=3;
let viewCache=[];
const viewPre=new Map();
function viewKey(set){ return (set && (set.dir || set.url || set.medium_image_id || set.src || '')) || ''; }
function releaseImgSlot(img){
  if(!img) return;
  // Do not assign src='' — the browser resolves that to the page URL and keeps a slot "loaded".
  try{ img.removeAttribute('src'); img.removeAttribute('srcset'); img.style.opacity=''; img.style.transition=''; }catch(e){}
}
function releasePre(key){
  const pres=viewPre.get(key);
  if(!pres) return;
  pres.forEach(im=>{ try{ im.removeAttribute('src'); im.removeAttribute('srcset'); }catch(e){} });
  viewPre.delete(key);
}
function releaseView(key, keepImgs){
  if(!key) return;
  releasePre(key);
  const keep=new Set(keepImgs||[]);
  ['bgA','bgB'].forEach(id=>{
    const im=$(id);
    if(!im || keep.has(im) || im.classList.contains('on')) return;
    const cur=im.currentSrc||im.src||'';
    if(!cur) return;
    const tail=(key.split('/').pop()||'').toLowerCase();
    if((tail && cur.toLowerCase().indexOf(tail)>=0) || cur.indexOf(key)>=0) releaseImgSlot(im);
  });
}
function retainView(set, keepImg){
  const k=viewKey(set);
  if(!k) return;
  const i=viewCache.indexOf(k);
  if(i>=0) viewCache.splice(i,1);
  viewCache.push(k);
  const keep=[];
  if(keepImg) keep.push(keepImg);
  ['bgA','bgB'].forEach(id=>{ const im=$(id); if(im&&im.classList.contains('on')&&!keep.includes(im)) keep.push(im); });
  while(viewCache.length>VIEW_CACHE_MAX){
    const ev=viewCache.shift();
    if(ev!==k) releaseView(ev, keep);
  }
}
function finishSwitch(ok){
  clearSwitchWait();
  flipPending=false;
  if(!ok){
    // Drop a timed-out or failed incoming decode sitting in the hidden slot.
    ['bgA','bgB'].forEach(id=>{ const im=$(id); if(im&&!im.classList.contains('on')) releaseImgSlot(im); });
    if(outgoingSet && !sameView(bgSet, outgoingSet)) bgSet=outgoingSet;
  }
  outgoingSet=null;
  const q=queuedSet; queuedSet=null;
  if(q && !sameView(bgSet, q)) setTimeout(()=>{ try{ backdrop(q,true); }catch(e){} }, 0);
}
function setCutsHint(on){ cutsHintOn=!!on; const u=$('upd'); if(!u)return; if(on){ u.textContent='loading cuts'; u.style.opacity=1; } else if(u.textContent==='loading cuts') u.textContent=''; }
function revealStage(){ if(viewUp)return; viewUp=true; if(heldTicker){ const t=heldTicker; heldTicker=null; ticker(t[0],t[1],t[2]); } else { const u=$('upd'); if(u&&(u.textContent==='loading'||u.textContent==='loading cuts')&&!cutsHintOn) u.textContent=''; } }
function showUser(u){clearSwitchWait();queuedSet=null;outgoingSet=null;flipPending=false;clearInterval(bgTimer);bgSet={dir:'user:'+u.id};const w=$('ug');w.innerHTML='';w.appendChild(u.vis);
  w.classList.add('on');objsFor(null);$('bgA').classList.remove('on');$('bgB').classList.remove('on');$('cap').textContent=u.label;clearScene();revealStage();}
let HOLD=0; // in-scene drag pins the current scene (slideshow paused while dragging + 30s after a drop)
window.thrydHold=ms=>{HOLD=ms?Math.max(HOLD,Date.now()+ms):0;};
function remoteSet(set){return !!(set&&set.how==='medium'&&set.remote&&set.url);}
// same path+mtime (or same url/src when no mtime) is a no-op, even with force — prevents tearing
// on a true remount. A newer mtime (or a changed url) is a new live view at that path and must show.
function sameView(a,b){
  if(!a||!b) return false;
  if((a.dir||'')!==(b.dir||'')) return false;
  if(a.mtime!=null||b.mtime!=null) return String(a.mtime)===String(b.mtime);
  const au=a.url||a.src||'', bu=b.url||b.src||'';
  if(au||bu) return au===bu;
  return true;
}
const libPin=window.ThrydMlibPin.create();
function backdrop(set,force){ if(!libPin.allow(set))return; if(Date.now()<HOLD)return; if(sameView(bgSet,set))return;
  // Never start a second switch while the incoming file is still loading.
  // Stacked fetches + streamed GIF walks on Slow 4G blew the tab (thryd3 r10).
  if(flipPending){ queuedSet=set; return; }
  stageN++;
  const ug=window.THRYD_UG; if(ug.length&&stageN%3===0){return showUser(ug[Math.floor(stageN/3)%ug.length]);}
  if(!set)return; const isCold=!viewUp; outgoingSet=bgSet; bgSet=set;bgI=0; flipPending=true; setCutsHint(false); $('ug').classList.remove('on');
  clearSwitchWait();
  switchWait=setTimeout(()=>{ if(!flipPending||!(bgSet===set||sameView(bgSet,set))) return; finishSwitch(false); }, FLIP_WAIT_MS);
  // on a switch, keep the outgoing GIF (and #mcut) on stage until the incoming image is decoded.
  // detach immediately only on cold boot, when there is nothing to hold.
  if(isCold&&window.ThrydMediumCuts) try{ ThrydMediumCuts.detach(); }catch(e){}
  clearInterval(bgTimer); bgTimer=null; const imgs=[$('bgA'),$('bgB')];
  // load into the hidden image; the visible one stays up until the new view is decoded (no black/partial frame)
  const vis=imgs.findIndex(i=>i.classList.contains('on'));
  // After cuts attach, neither img has .on (the plate is what is showing). Keep the
  // last shown slot as outgoing and always load the incoming GIF into the other one.
  let next=(vis===0||vis===1)?vis^1:bgFlip^1;
  if(imgs[next]&&imgs[next].classList.contains('on')) next^=1;
  bgFlip=next; const on=imgs[bgFlip],off=imgs[bgFlip^1];
  const wantUrl=remoteSet(set)?(set.url||''):'';
  const srcIs=img=>{
    if(!img||!img.naturalWidth) return false;
    if(!wantUrl) return true;
    const cur=img.currentSrc||img.src||'';
    if(!cur) return false;
    const tail=u=>{try{return decodeURIComponent((String(u).split('?')[0].split('#')[0].split('/').pop()||'')).toLowerCase();}catch(e){return String(u).toLowerCase();}};
    return cur===wantUrl || (tail(cur)===tail(wantUrl) && tail(cur).length>0);
  };
  const capText=(remoteSet(set)?(set.medium_image_id||set.label||''):(set.label||''))+viewTag(set);
  let shown=false; const markShown=()=>{
    if(shown)return;
    shown=true;
    const c=$('cap'); if(c)c.textContent=capText;
    if(remoteSet(set)){ objsFor(null); clearScene(); } else objsFor(set);
    finishSwitch(true);
    retainView(set, on);
    revealStage();
    if(heldTicker){ const t=heldTicker; heldTicker=null; ticker(t[0],t[1],t[2]); }
  };
  const flip=()=>{
    if(shown)return; if(!(bgSet===set||sameView(bgSet,set)))return;
    // never flip to a slot without the incoming pixels (keeps the outgoing GIF up on a slow switch).
    // naturalWidth alone is not enough: a reused <img> can still report the previous file after src is changed.
    if(!srcIs(on)) return;
    const hadCut=!!document.getElementById('mcut');
    // If a plate is already on stage, leave it up until attach() swaps in a
    // painted replacement. Flipping the raw incoming GIF under/over the plate
    // is a jump or a black flash (and decodes a second full-size GIF).
    if(!hadCut){
      on.classList.add('on');
      if(off && off!==on) off.classList.remove('on');
    }
    const outKey=viewKey(outgoingSet);
    markShown();
    if(!hadCut){
      if(outKey) releasePre(outKey);
      if(off && off!==on) releaseImgSlot(off);
    }
  };
  const whenReady=(img,go)=>{const ok=()=>{if(!(bgSet===set||sameView(bgSet,set))||!srcIs(img))return; go();}; img.addEventListener('load',ok,{once:true}); if(img.decode)img.decode().then(ok,()=>{}); if(img.complete&&srcIs(img)) ok();};
  on.onerror=null; off.onerror=null; on.onload=null;
  if(remoteSet(set)){
    const beginRemote=cutReady=>{
      if(!(bgSet===set||sameView(bgSet,set))) return;
      // original Medium file, one request. The browser plays a GIF's own timing. No frame split, no retry loop.
      // If a ready cut will attach, do not also decode the animated GIF into <img> — Chrome keeps every
      // frame of that hidden GIF and the tab OOMs (Aw, Snap! code 9) after a cold load or a few switches.
      on.onload=function(){if(bgSet!==set)return; on.dataset.fail='';};
      on.onerror=function(){if(bgSet!==set)return; on.dataset.fail='1';
        if(!cutReady) finishSwitch(false);};
      if(!cutReady){
        if(!(srcIs(on)&&on.complete)) on.src=set.url;
      }
      if(isCold){ objsFor(null); clearScene(); }
      let cutsDone=false;
      const finishCuts=ok=>{
        if(bgSet!==set) return;
        cutsDone=true;
        setCutsHint(false);
        if(ok){
          markShown();
          const outKey=viewKey(outgoingSet);
          if(outKey) releasePre(outKey);
          if(off && off!==on) releaseImgSlot(off);
        } else if(cutReady && set.url){
          if(!(srcIs(on)&&on.complete)) on.src=set.url;
          whenReady(on,flip);
        } else {
          whenReady(on,flip);
        }
      };
      const startAttach=()=>{
        if(!window.ThrydMediumCuts){ if(!cutReady) whenReady(on,flip); else finishSwitch(false); return; }
        try{
          const ap=ThrydMediumCuts.attach(set,{image:on, stage:$('stage')});
          const done=r=>finishCuts(!!(r&&r.ok));
          if(ap&&ap.then) ap.then(done,()=>finishCuts(false));
          else done(ap);
        }catch(e){ finishCuts(false); }
      };
      let capArmed=false, capAt=0;
      const stillThis=()=>bgSet===set||sameView(bgSet,set);
      const decoded=()=>srcIs(on);
      const armCap=()=>{
        if(!isCold||capArmed||shown||cutsDone||!stillThis()||!decoded()) return;
        capArmed=true;
        capAt=Date.now()+CUTS_WAIT_MS;
      };
      if(isCold){
        if(!cutReady) whenReady(on, armCap);
        const capPoll=setInterval(()=>{
          if(!stillThis()||shown||cutsDone){clearInterval(capPoll);return;}
          if(!cutReady && !capArmed && decoded()) armCap();
          if(capArmed&&Date.now()>=capAt){ clearInterval(capPoll); setCutsHint(true); flip(); }
        }, 100);
        startAttach();
      } else if(cutReady){
        // Keep the outgoing plate on stage; attach swaps #mcut only after the incoming plate has painted.
        startAttach();
      } else {
        whenReady(on, ()=>{ flip(); if(shown) startAttach(); });
      }
    };
    if(window.ThrydMediumCuts && ThrydMediumCuts.loadManifest){
      ThrydMediumCuts.loadManifest().then(man=>{
        const row=((man&&man.assets)||[]).find(a=>a && a.medium_image_id===set.medium_image_id);
        beginRemote(!!(row && row.status==='ready'));
      }).catch(()=>beginRemote(false));
    } else beginRemote(false);
    return;
  }
  // frame 0 first (it goes straight into the hidden image); the rest preload once it is up, so a slow link isn't split 40 ways
  const pre=[]; const preload=()=>{if(bgSet!==set||pre.length)return; for(let i=0;i<set.frames;i++){const im=new Image();im.decoding='async';im.src=`${set.dir}/f${String(i).padStart(3,'0')}.webp`;pre.push(im);} const k=viewKey(set); if(k) viewPre.set(k,pre); retainView(set,on);};
  // advance only to a frame that has fully arrived; otherwise hold the current frame (never a half-loaded black frame)
  const tick=()=>{if(bgI>0&&!shown)return; const im=pre[bgI%set.frames]; if(bgI>0&&!(im&&im.complete&&im.naturalWidth))return; on.src=im?im.src:`${set.dir}/f${String(bgI%set.frames).padStart(3,'0')}.webp`;bgI++;};
  tick(); whenReady(on,()=>{flip();preload();});
  bgTimer=(window.LH?LH.slide:setInterval)(tick,bgMs(set));window.__thrydBgTick=tick;window.__thrydBgSet=set;
  bindScene(set);
}
/* story speed link (Jesuye 22 Nov 2026 1:50 PM ET, staffroom: "link them!!!"): the story page's speed slider (localStorage
   thryd_gode_speed, 0.25x-4x) also sets the projector's pace on the same device: slide changes, side steps and GIF frame rate
   all run at that multiple, and a change in the story tab applies here at once via the storage event. */
function storySp(){try{const v=parseFloat(localStorage.getItem('thryd_gode_speed'));if(isFinite(v)&&v>=0.25&&v<=4)return v;}catch(e){}return 1;}
window.thrydStorySp=()=>storySp();function bgMs(set){return Math.max(40,Math.round((set&&set.ms||120)/storySp()));}
addEventListener('storage',e=>{if(e.key!=='thryd_gode_speed')return;try{startSlide();}catch(err){}try{if(bgTimer&&window.__thrydBgTick){clearInterval(bgTimer);bgTimer=(window.LH?LH.slide:setInterval)(window.__thrydBgTick,bgMs(window.__thrydBgSet));}}catch(err){}});
let POOL=[],poolI=0,slideCursor='',LXTRA=[],CUR_RUN=null,coldBooting=false; const RUNX=()=>LXTRA.filter(x=>CUR_RUN&&x.run===CUR_RUN);
// slide speed: 8s default, 30s, 60s (?slide=30 or the bar select; remembered)
let kept=null; try{kept=window.ThrydKeep&&ThrydKeep.settings();}catch(e){kept=null;} if(kept&&(kept.mute===0||kept.mute===1)){try{localStorage.setItem('thryd_mute',kept.mute?'1':'0');}catch(e){}} let SLIDE=+(Q.get('slide')||(kept&&kept.slide)||localStorage.getItem('thryd_slide')||8); if(![8,30,60].includes(SLIDE))SLIDE=8; let slideT=null;
const NEWEST=()=>RUNX().length?RUNX().slice().sort((a,b)=>(b.mtime||0)-(a.mtime||0))[0]:null;
// after ten slideshow changes, return to whatever the newest live view is then
const slideCycle=window.ThrydLiveReturn.create(10);
function startSlide(){clearInterval(slideT);slideT=(window.LH?LH.slide:setInterval)(()=>{
  if(coldBooting||flipPending||document.body.classList.contains('dragmode')||document.body.classList.contains('dwell'))return; /* dwell: someone is reading a tweet pop-up */
  const moved=ThrydLiveReturn.step(slideCycle,{pool:POOL,poolI,cursor:slideCursor,hold:libPin.pinned(),newest:()=>MODE==='live'?NEWEST():null});
  if(moved.action==='idle'||moved.action==='hold'){prefetchNext();return;}
  poolI=moved.poolI; if(moved.cursor)slideCursor=moved.cursor; backdrop(moved.set,true); prefetchNext();
},Math.max(1000,SLIDE*1000/storySp()));}
/* context (17 Nov 2026 2:54 PM ET): warm the likely next scene's file in the browser's idle time (rel=prefetch, once per URL), never on
   Save-Data or 2g, so the next slide flips without a wait */
const PREF=new Set();
function prefetchNext(){ try{ const cn=navigator.connection; if(cn&&(cn.saveData||/(^|-)2g$/.test(cn.effectiveType||'')))return;
  if(!POOL||!POOL.length)return; const nx=POOL[(poolI+1)%POOL.length]; const u=nx&&typeof nx.url==='string'&&/\.(gif|png|jpe?g|webp|mp4|webm)(\?|$)/i.test(nx.url)&&nx.url; if(!u||PREF.has(u)||PREF.size>40)return;
  PREF.add(u); const l=document.createElement('link'); l.rel='prefetch'; l.href=u; l.as='image'; document.head.appendChild(l); window.__thrydPrefetched=[...PREF]; }catch(e){} }
setTimeout(prefetchNext,4000);
window.thrydLibrary={show(id){const q=String(id||'').trim(); const s=LXTRA.find(x=>x&&x.how==='medium'&&(x.medium_image_id===q||x.dir==='medium/'+q||x.url===q)); if(!s)return null; libPin.hold(s); if(window.ThrydKeep)try{ThrydKeep.rememberGif(s.medium_image_id||q);}catch(e){} backdrop(s,true); return s.dir;}, showSet(set){if(!remoteSet(set))return null; backdrop(set,true); return set.dir;}, counts(){const m=LXTRA.filter(x=>x&&x.how==='medium'); return {medium:m.length, gif:m.filter(x=>x.extension==='gif').length, still:m.filter(x=>x.extension!=='gif').length};}};
startSlide();

// ---------- per-GIF scene updates: loop data/timeline.json events for the GIF on stage
let TL={run:null,events:[]}, scKey='', scEv=[], scI=0, scPaused=false, scChars={}, scObjs={}, scNames=[], scHere='', scTimer=null;
const SCENE_MS=Math.min(Math.max(1200,SPEED),2500);
function altKeys(card){const c=String(card||'').toLowerCase(),out=new Set();if(!c)return out;out.add(c);const m=c.match(/^([wj])(\d+)$/);if(m){out.add('w'+m[2]);out.add('j'+m[2]);}return out;}
function cardOfSet(set){if(!set)return null;if(set.card)return String(set.card);const p=set.dir||set.gif||set.src||set.label||'';const m=String(p).match(/(?:^|[\/_\s·.-])([wj]\d+)(?:\b|[\/_.-]|$)/i);return m?m[1]:null;}
function eventsFor(card){const keys=altKeys(card);if(!keys.size)return [];return TL.events.filter(e=>keys.has(String(e.scene||'').toLowerCase())||keys.has(String(e.card||'').toLowerCase()));}
function rebuildNames(){scNames=[...new Set(TL.events.map(e=>short(e.place||'')).filter(Boolean))];}
function syncPauseBtn(){const btn=$('rpause');if(!btn)return;if(scEv.length||cmEv.length){btn.style.display='';btn.textContent=scPaused?'Play':'Pause';}else btn.style.display='none';}
function applySceneEvent(e,card){
  const here=short(e.place||scHere||'elsewhere');scHere=here;if(here&&!scNames.includes(here))scNames.push(here);
  if(e.cast&&e.cast.length)e.cast.forEach(n=>{scChars[n]=here;});
  if(e.object)scObjs[e.object]=here;
  const lab=String(e.label||'');
  const sm=lab.match(/move\s+(\S+)\.setlocation\((.+)\)/i);
  if(sm){const who=sm[1].replace(/^\[\[|\]\]$/g,''),pl=short(sm[2].replace(/^["']|["']$/g,''));if(pl&&!scNames.includes(pl))scNames.push(pl);if(scObjs[who]!==undefined||scChars[who]===undefined&&/^[a-z]/.test(who))scObjs[who]=pl;else scChars[who]=pl;}
  render({regions:scNames.length?scNames:[here],here,chars:Object.entries(scChars).map(([n,r])=>({name:n,region:r,off:r!==here})),objs:Object.entries(scObjs).map(([l,r])=>({label:l,region:r}))});
  if(e.object){pulse(e.object);cmEnqueue(async()=>{await sceneAnim(e.object,e.place||scHere,null);});}
  const n=scEv.length,idx=((scI-1)%n+n)%n;
  ticker(e.world||'',ok(lab)?lab:('update '+(idx+1)),`${card||''} · update ${idx+1}/${n}`);
  const sp=Object.entries(scChars).filter(([n,r])=>r===here).map(([n])=>n);
  maybeBubble(localPrec,sp.length?sp:Object.keys(scChars));
}
function sceneStep(){if(scPaused||!scEv.length)return;const n=scEv.length,idx=scI%n;if(idx===0){scChars={};scObjs={};}const e=scEv[idx];scI++;applySceneEvent(e,cardOfSet(bgSet)||(scKey.split('|')[0]||''));}
function bindScene(set){
  const card=cardOfSet(set);const keys=altKeys(card);const keyStr=[...keys].sort().join('|');
  if(keyStr===scKey){syncPauseBtn();return;}
  scKey=keyStr;scEv=(set&&set.run&&TL.run&&set.run!==TL.run)?[]:eventsFor(card); // another agenda's view never borrows this timeline's captions
  if(set&&set.run&&TL.run&&set.run!==TL.run)scKey=set.run+'|'+keyStr;scI=0;scChars={};scObjs={};scPaused=false;syncPauseBtn();
  if(!scEv.length)return;sceneStep();
}
function clearScene(){scKey='';scEv=[];scI=0;scChars={};scObjs={};scPaused=false;syncPauseBtn();}
async function loadTimeline(){try{const T=await J('data/timeline.json');TL={run:T.run||null,events:(T.events||[]).slice()};rebuildNames();
  if(scKey){const card=cardOfSet(bgSet)||scKey.split('|').find(Boolean)||'';const next=eventsFor(card);const prevLen=scEv.length;scEv=next;if(prevLen===0&&next.length){scI=0;sceneStep();}syncPauseBtn();}
  else if(bgSet){bindScene(bgSet);}
}catch(e){}}
function ensureSceneTimer(){if(scTimer)return;scTimer=(window.LH?LH.slide:setInterval)(()=>{if(!scPaused)sceneStep();},SCENE_MS);}
// ---------- customer moves: loop data/drags.json (past projector-drags + live ntfy), forever; Pause stops this too
let cmEv=[], cmI=0, cmTimer=null, cmSeen=new Set(), cmLastNtfy=0, cmPos={}, DRAGS_RUN=null;
const CM_MS=Math.min(Math.max(1400,SPEED),2800);
function cmSig(e){return e.id||[e.at||'',e.object||'',e.place||'',e.x,e.y].join('|');}
function cmLabel(o){return String(o||'').replace(/_5a58c4$/i,'').trim();}
function cmFindId(label){const want=cmLabel(label).toLowerCase();if(!want)return null;
  const tryId=id=>{const nm=id.slice(2).toLowerCase();return nm===want||nm.replace(/_5a58c4$/,'')===want;};
  for(const id of Object.keys(ents)){if(tryId(id))return id;}
  if(lastM){for(const c of lastM.chars||[]){if(cmLabel(c.name).toLowerCase()===want)return 'c:'+c.name;}
    for(const o of lastM.objs||[]){if(cmLabel(o.label).toLowerCase()===want)return 'o:'+o.label;}}
  return null;}
function cmEnsure(label,region){let id=cmFindId(label);if(id)return id;
  // chip missing (other-run cut-out / not in state yet) — seed a soft entry into lastM so place() can show it
  if(!lastM){lastM={regions:[],here:region||'elsewhere',chars:[],objs:[]};}
  const here=lastM.here||region||'elsewhere';const r=region||here;
  if(r&&!lastM.regions.includes(r))lastM.regions.push(r);
  // prefer object chip for lowercase labels, character for Title Case
  if(/^[A-Z]/.test(label)&&!/\d/.test(label)){lastM.chars.push({name:label,region:r,off:r!==here});return 'c:'+label;}
  lastM.objs.push({label:label,region:r});return 'o:'+label;}
function cmFindBoxes(label){if(!objLayer)return [];const want=cmLabel(label).toLowerCase();if(!want)return [];
  return [...objLayer.querySelectorAll('.ob:not(.dpatch)')].filter(b=>{
    const lab=cmLabel(b.dataset.label||'').toLowerCase(), sid=cmLabel(b.dataset.sid||'').toLowerCase();
    return lab===want||sid===want||lab.replace(/_5a58c4$/,'')===want||sid.replace(/_5a58c4$/,'')===want;});}
function cmHome(b){if(b.dataset.homeL==null){b.dataset.homeL=String(parseFloat(b.style.left)||0);b.dataset.homeT=String(parseFloat(b.style.top)||0);}return [+b.dataset.homeL,+b.dataset.homeT];}
function cmTag(b){let t=b.querySelector('.cmto');if(!t){t=document.createElement('span');t.className='cmto';b.appendChild(t);}return t;}
function cmPatchAway(b,on){const q=objLayer&&objLayer.querySelector(`.dpatch[data-label="${CSS.escape(b.dataset.label||'')}"]`);if(q)q.classList.toggle('away',!!on);}
function cmAtHere(pl){const here=(lastM&&lastM.here)||scHere||'';if(!pl)return true;if(!here)return false;const a=pl.toLowerCase(),b=here.toLowerCase();return a===b||a.includes(b)||b.includes(a);}
const CM_REDUCED=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){return false;}})();
const CM_EASE=(t)=>t<=0?0:t>=1?1:(()=>{ /* cubic-bezier(0.45,0,0.2,1) approx via cubic unit bezier */ const cx=0.45,cy=0,x2=0.2,y2=1;
  // Newton solve for x(u)=t on x(u)=3(1-u)^2 u cx + 3(1-u)u^2 x2 + u^3
  let u=t;for(let i=0;i<6;i++){const u2=u*u,u3=u2*u,mu=1-u;const x=3*mu*mu*u*cx+3*mu*u2*x2+u3;const dx=3*mu*mu*cx+6*mu*u*(x2-cx)+3*u2*(1-x2);if(Math.abs(dx)<1e-6)break;u-=(x-t)/dx;u=Math.min(1,Math.max(0,u));}
  const u2=u*u,u3=u2*u,mu=1-u;return 3*mu*mu*u*cy+3*mu*u2*y2+u3;})();
let cmQ=[], cmBusy=false, cmRaf=0, cmRestT=null;
function cmIdle(b,on){if(CM_REDUCED){b.classList.remove('cm-idle');return;}b.classList.toggle('cm-idle',!!on&&!b.classList.contains('cm-fly'));}
function cmSetXform(b,tx,ty,sc,lift){b.style.transform=`translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${sc.toFixed(4)})`;b.style.filter=lift?`drop-shadow(0 ${6+lift*10}px ${10+lift*14}px rgba(0,0,0,${0.35+lift*0.25}))`:'';b.style.willChange='transform,opacity,filter';}
function cmClearXform(b){b.style.transform='';b.style.filter='';b.style.willChange='';b.style.opacity='';}
function cmFly(b, toL, toT, opts){
  return new Promise(resolve=>{
    if(scPaused){resolve();return;}
    const o=opts||{};
    const parent=b.parentNode; if(!parent){resolve();return;}
    const W=parent.clientWidth||1, H=parent.clientHeight||1;
    const fromL=parseFloat(b.style.left)||0, fromT=parseFloat(b.style.top)||0;
    const dx=(toL-fromL)/100*W, dy=(toT-fromT)/100*H;
    const dist=Math.hypot(dx,dy);
    if(CM_REDUCED || dist<0.5){
      b.style.left=toL+'%';b.style.top=toT+'%';cmClearXform(b);b.style.opacity=o.fadeTo!=null?String(o.fadeTo):'1';resolve();return;}
    const dur=Math.min(2200, Math.max(1400, 900+dist*1.15)); // 1.4–2.2s by distance
    const arc=(o.arc!=null?o.arc: Math.min(48, 12+dist*0.08)) * (o.arcSign|| (dx>=0?-1:1));
    const fadeFrom=o.fadeFrom!=null?o.fadeFrom: (parseFloat(b.style.opacity)||1);
    const fadeTo=o.fadeTo!=null?o.fadeTo:1;
    const tag=cmTag(b);
    if(o.label!=null){tag.classList.remove('on');void tag.offsetWidth;tag.textContent=o.label;requestAnimationFrame(()=>tag.classList.add('on'));}
    else{tag.classList.remove('on'); setTimeout(()=>{if(!tag.classList.contains('on'))tag.textContent='';},400);}
    b.classList.add('cm-fly','cm-live');b.classList.remove('cm-idle');
    cmSetXform(b,0,0,1,0);
    const t0=performance.now();
    const step=(now)=>{
      if(scPaused){cmRaf=requestAnimationFrame(step);return;} // freeze mid-flight visually by holding
      const raw=Math.min(1,(now-t0)/dur); const e=CM_EASE(raw);
      // lift envelope: up first third, settle with tiny overshoot past 1 then back
      let sc=1, lift=0;
      if(raw<0.22){const u=raw/0.22; sc=1+0.04*CM_EASE(u); lift=u;}
      else if(raw<0.78){sc=1.04; lift=1-(raw-0.22)/0.56*0.55;}
      else{const u=(raw-0.78)/0.22; // settle + overshoot
        const over=1.04 - 0.06*CM_EASE(u) + 0.015*Math.sin(u*Math.PI); // dips under then settles
        sc=1 + (over-1)*(1-u) + 0.0; sc=1+(0.04)*(1-CM_EASE(u))+0.012*Math.sin(Math.min(1,u*1.4)*Math.PI)*(1-u);
        lift=Math.max(0,0.45*(1-u));}
      const bx=dx*e, by=dy*e - Math.sin(Math.PI*e)*arc;
      cmSetXform(b,bx,by,sc,lift);
      b.style.opacity=String(fadeFrom+(fadeTo-fadeFrom)*e);
      if(raw<1){cmRaf=requestAnimationFrame(step);}
      else{
        // commit final layout, drop transform in same frame (no snap)
        b.style.left=toL+'%';b.style.top=toT+'%';
        cmClearXform(b);b.style.opacity=String(fadeTo);
        b.classList.remove('cm-fly','lifting');
        if(fadeTo>0.5)cmIdle(b,true); else b.classList.remove('cm-idle');
        resolve();
      }
    };
    cmRaf=requestAnimationFrame(step);
  });
}
async function sceneAnim(label,place,xy){const boxes=cmFindBoxes(label);if(!boxes.length)return false;const pl=short(place||'');
  const atHere=cmAtHere(pl);
  for(const b of boxes){
    const[hl,ht]=cmHome(b);const bw=parseFloat(b.style.width)||1;
    const leftSide=(hl+bw/2)<50;const edgeL=leftSide?(-(bw+10)):(100+6);
    b.classList.add('cm-live');
    if(xy&&xy.x!=null&&xy.y!=null&&objLayer){
      const[cl,ct]=visClamp(objLayer,+xy.x,+xy.y,bw,parseFloat(b.style.height)||1);
      b.classList.remove('cm-out','offscene');cmPatchAway(b,true);b.dataset.dp='1';b.classList.add('away','cm-move');
      const k=objLayer.dataset.key;if(k){DPOS[k+'|'+b.dataset.label]=[+cl.toFixed(3),+ct.toFixed(3)];try{localStorage.setItem('thryd_dpos',JSON.stringify(DPOS));}catch(e){}}
      await cmFly(b,cl,ct,{label:'',arcSign:cl>=hl?-1:1});
      b.classList.remove('pulse');void b.offsetWidth;b.classList.add('pulse');
    }else if(!atHere){
      b.classList.add('cm-out','lifting','away','offscene');cmPatchAway(b,true);
      await cmFly(b,edgeL,ht,{fadeTo:0,label:'→ '+pl,arc:Math.min(56,28),arcSign:leftSide?-1:1});
    }else{
      b.classList.remove('cm-out','offscene');cmPatchAway(b,false);
      // place off-edge without a flash, then glide home
      b.style.transition='none';b.style.left=edgeL+'%';b.style.top=ht+'%';b.style.opacity='0';cmClearXform(b);
      void b.offsetWidth;
      b.classList.add('away','cm-move');
      await cmFly(b,hl,ht,{fadeFrom:0,fadeTo:1,label:'',arcSign:leftSide?1:-1});
      b.classList.remove('pulse');void b.offsetWidth;b.classList.add('pulse');
    }
  }
  return true;}
function cmResetLayers(){if(!objLayer)return;objLayer.querySelectorAll('.ob.cm-out, .ob.cm-live').forEach(b=>{
  const[hl,ht]=cmHome(b);b.style.transition='none';b.classList.remove('cm-out','offscene','lifting','cm-fly');
  b.style.left=hl+'%';b.style.top=ht+'%';cmClearXform(b);b.style.opacity='1';
  const tag=b.querySelector('.cmto');if(tag){tag.classList.remove('on');tag.textContent='';}
  cmPatchAway(b, !!b.dataset.dp);cmIdle(b,true);});}
function cmTicker(e,idx,n){const lab=cmLabel(e.object),pl=short(e.place||'');
  const line=$('cmove');if(line){line.textContent=`${lab} → ${pl} · move ${idx+1} of ${n}`;line.style.display=n?'':'none';}
  const meta=$('meta');if(meta&&(!scEv.length||scPaused))meta.textContent=`customer · move ${idx+1}/${n}`;}
function applyCustMove(e){if(!e)return Promise.resolve();const lab=cmLabel(e.object),full=e.place||'elsewhere',pl=short(full);
  if(pl&&!scNames.includes(pl))scNames.push(pl); if(typeof PFULL!=='undefined')PFULL[pl]=PFULL[pl]||full;
  cmPos[lab]=pl;
  if(scChars[lab]!==undefined)scChars[lab]=pl; else scObjs[lab]=pl;
  const xy=(e.x!=null&&e.y!=null)?{x:+e.x,y:+e.y}:null;
  const id=cmEnsure(lab,pl);if(id&&lastM){setReg(id,pl);pulse(lab);}
  return sceneAnim(lab,full,xy).then(()=>{});}
function cmEnqueue(job){cmQ.push(job);cmPump();}
async function cmPump(){if(cmBusy||scPaused)return;const job=cmQ.shift();if(!job)return;cmBusy=true;
  try{await job();}finally{
    cmBusy=false;
    if(scPaused)return;
    cmRestT=setTimeout(()=>{cmRestT=null;cmPump();}, CM_REDUCED?80:600);
  }}
function cmStep(){if(scPaused||!cmEv.length)return;const n=cmEv.length,idx=cmI%n;
  if(idx===0)cmEnqueue(async()=>{cmResetLayers();});
  const e=cmEv[idx];cmI++;const i=idx;
  cmEnqueue(async()=>{await applyCustMove(e);cmTicker(e,i,n);});}
function ensureCmTimer(){if(cmTimer)return;
  // cadence: only enqueue when the queue is short, so moves never stutter on top of each other
  cmTimer=(window.LH?LH.slide:setInterval)(()=>{if(scPaused)return;if(cmQ.length>1||cmBusy)return;cmStep();}, CM_REDUCED?900:Math.max(CM_MS,2200));}
function cmAppend(e){if(!e||!e.object||!e.place)return false;const s=cmSig(e);if(cmSeen.has(s))return false;cmSeen.add(s);cmEv.push(e);syncPauseBtn();return true;}
async function loadDrags(){try{const D=await J('data/drags.json');DRAGS_RUN=D.run||null;const list=(D.events||[]).slice();
  if(!cmEv.length){cmEv=list;cmI=0;list.forEach(e=>cmSeen.add(cmSig(e)));syncPauseBtn();if(cmEv.length)cmStep();}
  else{list.forEach(e=>cmAppend(e));}}catch(e){}}
async function pollNtfyDrags(){if(!DRAG||!DRAG.endpoint||DRAG.transport!=='ntfy')return;
  if(window.thrydOutboxLeader&&!window.thrydOutboxLeader())return;
  if(window.thrydCallsQueued&&window.thrydCallsQueued())return;
  if(window.__thrydNtfyPoll&&window.__thrydNtfyPoll.p)return;
  try{const since=cmLastNtfy||String(Math.floor(Date.now()/1000)-120);const url=DRAG.endpoint.replace(/\/?$/,'')+'/json?poll=1&since='+encodeURIComponent(since);
    const tx=await(await (window.thrydNtfyGet||thrydNetFetch)(url,8000)).text();
    for(const l of tx.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l);}catch(e){continue;}
      if(m.event!=='message')continue;if(m.id)cmLastNtfy=m.id;
      let body;try{body=JSON.parse(m.message||'{}');}catch(e){continue;}
      if(!DRAG.key||body.key!==DRAG.key)continue;
      if(body.source==='qa'||(body.target&&body.target.source==='qa'))continue;
      let obj=body.object,place=body.place,target=body.target,x=body.x,y=body.y;
      if(target&&typeof target==='object'){obj=obj||target.object;place=place||target.place;if(x==null&&target.x!=null)x=target.x;if(y==null&&target.y!=null)y=target.y;}
      const at=(target&&target.at)||(m.time?new Date(m.time*1000).toISOString():new Date().toISOString());
      const e={at,object:cmLabel(obj||''),place:place||'',src:'ntfy',id:m.id};
      if(target!=null)e.target=target;if(typeof x==='number')e.x=x;if(typeof y==='number')e.y=y;
      if(cmAppend(e)){/* newly stacked — visible on next loop pass */}}}catch(e){}}
function noteLocalDrag(label,place,xy){const e={at:new Date().toISOString(),object:cmLabel(label),place,src:qaOn()?'qa':'local',source:qaOn()?'qa':'local'};
  if(xy&&typeof xy.x==='number')e.x=xy.x;if(xy&&typeof xy.y==='number')e.y=xy.y;
  if(qaOn()){ qaLog(e); return; }
  cmAppend(e);}
// ---------- in-place object sprites (data/objects_map.json): patch at bbox, sprite on top, gentle motion
let OMAP={}, objLayer=null, objKey=null, objState={};
const mapKey=p=>{const r=(p||'').match(/(run-[\w]+)/), j=(p||'').match(/\b(j\d+)(?:_blur)?\.(?:gif|jpe?g|webp)$|\/(j\d+)\/?$/);return r&&j?r[1]+'/'+(j[1]||j[2]):null;};
// lookup order: run+jN, run+gN, replays.json gifs[] (gN -> Nth source gif), card wN -> jN, GIF basename
let RGIFS={}; const runOf=p=>{const r=(p||'').match(/(run-[\w-]+?)(?=\/|$)/);return r?r[1]:null;};
const baseOf=p=>{const b=(p||'').split('/').pop().replace(/\.(gif|webp|jpe?g|png)$/i,'').replace(/_(blur|view)$/,'');return b;};
let OBASE={}; function addOmap(om){OMAP={};OBASE={};Object.entries(om||{}).forEach(([k,v])=>{const mk=mapKey(k);if(mk)OMAP[mk]=v;OMAP[k]=v;
  const r=runOf(k),b=baseOf(k);if(r&&b)OMAP[r+'/'+b]=OMAP[r+'/'+b]||v;if(b)(OBASE[b]=OBASE[b]||[]).push(v);
  if(v&&v.run&&(v.jN||v.j))OMAP[v.run+'/'+(v.jN||v.j)]=OMAP[v.run+'/'+(v.jN||v.j)]||v; if(v&&v.replays_path){OMAP[v.replays_path]=v;const m2=mapKey(v.replays_path);if(m2)OMAP[m2]=OMAP[m2]||v;}});}
function lookup(set){const p=set&&(set.gif||set.src||set.dir)||''; const tries=[];
  for(const t of [set&&set.dir,set&&set.gif,set&&set.src])if(t&&OMAP[t])return [t,OMAP[t]]; // the scene's own frames dir first
  const ownLive=!!(set&&set.dir&&/webp\/live\//.test(set.dir));
  let k=mapKey(p); if(k)tries.push(k);
  const run=runOf(p)||runOf(set&&set.dir||'')||(set&&/^run-/.test(set.run||'')?set.run:'')||(ownLive?'':($('run').textContent||'').trim()); const j=p.match(/(?:^|\/)(j\d+)(?:\/|$|_|\.)/), g=p.match(/(?:^|\/)(g(\d+))\/?$/);
  if(run&&j)tries.push(run+'/'+j[1]);
  if(run&&g){tries.push(run+'/'+g[1]); const src=(RGIFS[run]||[])[+g[2]]; if(src){tries.push(src);const mk=mapKey(src);if(mk)tries.push(mk);tries.push(run+'/'+baseOf(src));}}
  if(run&&set&&/^w\d+$/.test(set.card||''))tries.push(run+'/j'+set.card.slice(1));
  if(p.includes('assets/webp/')&&!runOf(p)){const jj=p.match(/(j\d+)/);if(jj)tries.push('run-5a58c4/'+jj[1]);} // live backdrops are run-5a58c4 views
  for(const t of tries)if(OMAP[t])return [t,OMAP[t]];
  const b=baseOf(p); if(b&&!/^(g\d+|f\d+)$/.test(b)&&OBASE[b]&&OBASE[b].length===1)return ['base:'+b,OBASE[b][0]];
  return [tries[0]||null,null];}
function setKey(set){return lookup(set)[0];}
async function loadOmap(){try{const om=await J('data/objects_map.json');const before=JSON.stringify(Object.keys(OMAP));addOmap(om);
  if(JSON.stringify(Object.keys(OMAP))!==before&&bgSet){objKey=null;objsFor(bgSet);}}catch(e){}}
async function loadRGifs(){try{(await J('data/replays.json')).runs.forEach(r=>RGIFS[r.run]=r.gifs||[]);}catch(e){}}
function fitLayer(){if(!objLayer||!objLayer._fs)return;const st=$('stage'),W=st.clientWidth,H=st.clientHeight,[fw,fh]=objLayer._fs;
  const k=Math.max(W/fw,H/fh),w=fw*k,h=fh*k;Object.assign(objLayer.style,{width:w+'px',height:h+'px',left:(W-w)/2+'px',top:(H-h)/2+'px'});} // cover
const DPOS=JSON.parse(localStorage.getItem('thryd_dpos')||'{}');
function objsFor(set){const [k,e0]=set?lookup(set):[null,null]; if(k===objKey&&objLayer)return; objKey=k;
  if(objLayer){const old=objLayer;const st=$('stage'); if(st)[...st.children].forEach(n=>{ if(n.id==='objs'&&n!==old) n.remove(); }); old.classList.remove('on');old.classList.add('gone');setTimeout(()=>{if(old.isConnected)old.remove();},2600);objLayer=null;}
  const e=e0; if(!e)return;
  const L=document.createElement('div');L.id='objs';L._fs=e.frame_size||[480,270];L.dataset.key=k;
  (e.objects||[]).forEach((o,i)=>{const[x,y,w,h]=o.bbox;const box=document.createElement('div');
    box.className='ob'+(o.sprite?'':' anchor');Object.assign(box.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
    box.dataset.sid=o.state_id||'';box.dataset.label=o.label;if(o.name){box.dataset.name=o.name;box.title=o.name;}
    if(o.sprite){ if(o.patch){const pa=new Image();pa.className='patch';pa.alt='';pa.src=o.patch;box.appendChild(pa);}
      const sp=new Image();sp.className='sp m-'+(/sandal|shoe|slipper/i.test(o.label)?'hop':(o.motion||'sway'));sp.alt=o.label;sp.src=o.sprite;sp.style.animationDelay=(-i*1.7)+'s';
      if(/door|street|window/i.test(o.label))sp.classList.add('small');
      const wr=document.createElement('div');wr.className='spw';wr.appendChild(sp);box.appendChild(wr);}
    else{const t=document.createElement('span');t.className='olab';t.textContent=o.label;box.appendChild(t);}
    if(o.draggable&&o.sprite){const pa=box.querySelector('.patch');if(pa){const ph=document.createElement('div');ph.className='ob dpatch';ph.dataset.label=o.label;Object.assign(ph.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});ph.appendChild(pa);L.appendChild(ph);}box.classList.add('dob');box.style.zIndex=String(3+Math.round((1-w*h)*20));box.dataset.id=(o.kind==='obj'?'o:':'c:')+o.label;const sv=DPOS[k+'|'+o.label];
      if(sv){box.style.left=sv[0]+'%';box.style.top=sv[1]+'%';box.dataset.dp='1';box.classList.add('away');const q=L.querySelector(`.dpatch[data-label="${CSS.escape(o.label)}"]`);if(q)q.classList.add('away');}}
    L.appendChild(box);});
  $('stage').insertBefore(L,$('cap')); objLayer=L; fitLayer(); applyPlaces();
  // stamp home positions for in-scene replay; if a customer-move place is already known, leave/arrive once
  L.querySelectorAll('.ob:not(.dpatch)').forEach(b=>{cmHome(b);cmIdle(b,true);});
  requestAnimationFrame(()=>{L.classList.add('on');Object.entries(cmPos).forEach(([lab,pl])=>cmEnqueue(async()=>{await sceneAnim(lab,pl,null);}));});
  if(Math.random()<0.5)setTimeout(()=>{if(objLayer===L)addVisitor(L,k);},4000+Math.random()*8000);}
// visitors (Jesuye 2026-11-10, "objects from one frame show up in other frames, keeps the stories interesting"):
// now and then one draggable cut-out from ANOTHER scene walks in from the nearer edge and stays (draggable) until the scene changes
function addVisitor(L,k){const pool=[];const seen=new Set();Object.entries(OMAP).forEach(([kk,v])=>{if(!v||seen.has(v)||kk===k||v===(OMAP[k]))return;seen.add(v);
    (v.objects||[]).forEach(o=>{if(o.sprite&&o.bbox&&o.bbox[2]*o.bbox[3]<0.12)pool.push([kk,v,o]);});});
  if(!pool.length||L.querySelector('.visitor'))return 'pool '+pool.length; const [vk,v,o]=pool[Math.floor(Math.random()*pool.length)];
  const [,,w,h]=o.bbox, x=8+Math.random()*(84-w*100), y=Math.max(22,Math.min(66,80-h*100));
  const box=document.createElement('div');box.className='ob dob visitor';Object.assign(box.style,{left:x+'%',top:y+'%',width:w*100+'%',height:h*100+'%',zIndex:'6'});
  const lab='visitor:'+o.label;box.dataset.label=lab;box.dataset.id='v:'+o.label;box.dataset.from=v.run?(v.run+(v.jN?' · '+v.jN:'')):vk;box.title=o.label+' (from '+box.dataset.from+')';
  const sp=new Image();sp.className='sp m-'+(o.motion||'sway');sp.alt=o.label;sp.src=o.sprite;
  const wr=document.createElement('div');wr.className='spw';wr.style.setProperty('--vx',(x+w*50<50?-1:1)*(160+Math.random()*80)+'%');wr.appendChild(sp);box.appendChild(wr);
  const t=document.createElement('span');t.className='vfrom';t.textContent='from '+box.dataset.from;box.appendChild(t);
  L.appendChild(box);cmHome(box);
  try{if(window.thrydDrift)thrydDrift({kind:'arrive',scene:k,scene_kind:'run_view',cut:o.label,label:o.label,from_scene:vk,from_title:box.dataset.from});}catch(e){}
  // the scene notices: once it has walked in, the cut-outs already here hop and turn toward it
  setTimeout(()=>{if(objLayer!==L||!box.isConnected)return;const vx=box.getBoundingClientRect().left;
    L.querySelectorAll('.dob:not(.visitor)').forEach((o,i)=>{const sp=o.querySelector('.sp');if(!sp)return;o.classList.remove('notice');void o.offsetWidth;o.style.setProperty('--face',o.getBoundingClientRect().left>vx?'-1':'1');setTimeout(()=>{o.classList.add('notice');setTimeout(()=>o.classList.remove('notice'),1300);},i*180);});},3400); // no spoken line: a random line rarely fits the scene (Jesuye 11-10: only say it if it works with the context)
  return box.title;}
window.thrydVisitor=()=>objLayer?addVisitor(objLayer,objLayer.dataset.key):'no layer';
// cover math: the layer is the full frame scaled by k=max(W/fw,H/fh) and centred, so the visible window in layer % is
// x in [ox, 100-ox], y in [oy, 100-oy]; keep a dropped box (w%,h%) at least partly inside it
function visClamp(L,l,t,w,h){const st=$('stage'),W=st.clientWidth,H=st.clientHeight,[fw,fh]=L._fs||[480,270],k=Math.max(W/fw,H/fh);
  const ox=(1-W/(fw*k))/2*100,oy=(1-H/(fh*k))/2*100,m=.35;
  return [Math.min(Math.max(l,ox-w*m),100-ox-w*(1-m)),Math.min(Math.max(t,oy-h*m),100-oy-h*(1-m))];}
addEventListener('resize',fitLayer);
// agenda state changed an object -> its sprite glides a bit and pulses
function objChanged(id){if(!objLayer||!id)return;objLayer.querySelectorAll('.ob:not(.dpatch):not([data-dp])').forEach(b=>{if(b.dataset.sid===id||b.dataset.label===id){
  const w=b.querySelector('.spw')||b;w.classList.remove('moved');void w.offsetWidth;w.style.setProperty('--gx',((Math.random()-.5)*6).toFixed(1)+'px');w.style.setProperty('--gy',((Math.random()-.5)*4).toFixed(1)+'px');w.classList.add('moved');}});}
function trackObjs(st){(st.objects||[]).forEach(o=>{const v=JSON.stringify([o.place,o.holder||o.held_by||null,o.state||o.status||null]);
  if(objState[o.label]!==undefined&&objState[o.label]!==v)objChanged(o.label);objState[o.label]=v;});
  (st.characters||[]).forEach(c=>{const id=c.id||c.name,v=JSON.stringify([c.place]);if(objState['c:'+id]!==undefined&&objState['c:'+id]!==v)objChanged(id);objState['c:'+id]=v;});}
window.thrydObjChanged=objChanged;
// object's place != scene's place -> its sprite slides off toward the nearer edge and fades; slides back in when it returns
function applyPlaces(){const m=lastM;if(!objLayer||!m)return;const reg={},cr={};(m.chars||[]).forEach(c=>{reg[c.name]=c.region;cr[c.name]=c.region;});
  (m.objs||[]).forEach(o=>reg[o.label]=(o.holder&&cr[o.holder])||o.region);
  objLayer.querySelectorAll('.ob:not(.dpatch)').forEach(b=>{const id=(b.dataset.sid&&reg[b.dataset.sid]!==undefined)?b.dataset.sid:b.dataset.label;const r=reg[id];
    const w=b.querySelector('.spw');const off=r!==undefined&&r!==m.here;b.classList.toggle('offscene',off);if(!w)return;
    if(off){const x=parseFloat(b.style.left)||0,bw=parseFloat(b.style.width)||1,left=x+bw/2<50;
      w.style.setProperty('--ox',((left?-(x+bw):(100-x))/bw*100+30)*(left?1:1)+'%');w.classList.add('offstage');}
    else w.classList.remove('offstage');});}
window.thrydApplyPlaces=applyPlaces; window.thrydDebug=()=>{const st=$('stage'); const objs=[...((st&&st.children)||[])].filter(n=>n.id==='objs').length; return {run:CUR_RUN,pool:POOL.length,views:LXTRA.length,bg:bgSet&&bgSet.dir,mtime:bgSet&&bgSet.mtime,stageN,url:bgSet&&(bgSet.url||bgSet.src||''),viewUp,flipPending,cap:($('cap')&&$('cap').textContent)||'',stageKids:st?st.childElementCount:0,imgs:document.images.length,canvases:document.querySelectorAll('canvas').length,mcut:!!document.getElementById('mcut'),objs,decoded:viewCache.length,decodedMax:VIEW_CACHE_MAX,preloads:[...viewPre.values()].reduce((n,a)=>n+a.length,0)};};
if(QA_MODE){ window.thrydBackdrop=(set,force)=>backdrop(set,force); window.thrydBgSet=()=>bgSet; }
setInterval(()=>{if(!objLayer)return;const bs=[...objLayer.querySelectorAll('.ob')];if(bs.length){const b=bs[Math.floor(Math.random()*bs.length)];objChanged(b.dataset.sid||b.dataset.label);}},3000);
// LXTRA (data/live_extra.json): original unblurred live views, play as-is
// live loop = clean stills only (no baked terminal panel); replay-mode GIF frames stay out of it
// every posted live view of every run (exact posted GIF frames from data/live_extra.json, no cap); current run first, newest first.
// weighting: startSlide() interrupts on the current newest, then resumes the next library item.
function livePool(){const seen=new Set(),cur=[],oth=[];LXTRA.slice().sort((a,b)=>(b.mtime||0)-(a.mtime||0)).forEach(x=>{if(!x||!x.dir||seen.has(x.dir))return;seen.add(x.dir);(CUR_RUN&&x.run===CUR_RUN?cur:oth).push(x);});const k=oth.map(x=>x.dir).join('|');if(k!==SHUF.k){const a=oth.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}SHUF={k,a};}return cur.concat(SHUF.a);}
let SHUF={k:null,a:[]};
// caption counter: which of the N posted views is on screen
function viewTag(set){const i=POOL.findIndex(x=>x&&set&&x.dir===set.dir);return i<0?'':'  · view '+(i+1)+'/'+POOL.length;}
// no live view for the current run yet -> plain neutral stage (never another run's view)
function liveBackdrop(place){const nw=NEWEST();if(nw)return nw;neutralStage(place);return null;}
function neutralStage(place){if(bgSet&&bgSet.neutral)return;clearSwitchWait();queuedSet=null;outgoingSet=null;flipPending=false;clearInterval(bgTimer);bgSet={dir:'neutral',neutral:1};
  [$('bgA'),$('bgB')].forEach(i=>{i.classList.remove('on');i.removeAttribute('src');});$('ug').classList.remove('on');$('cap').textContent=place?short(place):'';objsFor(null);}
// ---------- gutters: chips grouped by place, left & right of the stage, never over it
const ents={}; let lastM=null, prevReg={}, order={}, regionsKey='';
function ent(id,kind,label,sprite){
  let e=ents[id]; if(!e){e=document.createElement('div');e.className='chip '+kind;
    e.innerHTML=(sprite?`<img alt="" draggable="false" src="${sprite}">`:'<i class="dot"></i>')+'<span class="lab"></span><span class="note"></span>';
    e.querySelector('.lab').textContent=label; e.title=label; e.style.opacity=0;
    e.onclick=ev=>{ev.stopPropagation();Object.values(ents).forEach(x=>x!==e&&x.classList.remove('sel'));e.classList.toggle('sel');};
    $('ents').appendChild(e); ents[id]=e; requestAnimationFrame(()=>e.style.opacity='');}
  return e;}
function hdr(name){let h=$('map').querySelector(`[data-name="${CSS.escape(name)}"]`);
  if(!h){h=document.createElement('div');h.className='ph';h.dataset.name=name;h.textContent=name;h.title=name;$('map').appendChild(h);}return h;}
// model: {regions[],here,chars[{name,region,off,note}],objs[{label,region,holder}]}
function render(m){ lastM=m; place(m); applyPlaces(); }
// ---------- side gutters also draw from the whole library (Jesuye 11-12 2:11 PM: "more places and things and people").
// data/side_pool.json: every live scene's title + its own cut labels, and #thryd story places/people/things. Text chips only, never drop targets.
const SIDES=(()=>{let P=null,cur=[],rot=0,nSc=0;const D={};
  const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  const draw=(k,src,skip)=>{for(let t=0;t<40;t++){if(!D[k]||!D[k].length)D[k]=shuf(src);const v=D[k].pop();if(v!=null&&!(skip&&skip(v)))return v;}return null;};
  const nameOf=x=>short(x).toLowerCase();
  const make=busy=>{if(!P)return null;const S=P.story||{};const useScene=(nSc++%2===0)&&(P.scenes||[]).length;
    if(useScene){const s=draw('sc',P.scenes,v=>!ok(v.place)||busy.has(nameOf(v.place)));if(s)return {name:short(s.place),items:s.items.filter(ok).map(t=>({label:t,kind:/^person|^man |^woman |figure/.test(t)?'char':'obj'}))};}
    const pl=draw('pl',S.places||[],v=>!ok(v)||busy.has(nameOf(v)));if(!pl)return null;
    const it=[];[['pe','char'],['pe','char'],['th','obj']].forEach(([k,kind])=>{const v=draw(k,k==='pe'?(S.people||[]):(S.things||[]),v=>!ok(v)||it.some(x=>x.label===v));if(v)it.push({label:v,kind});});
    return {name:short(pl),items:it};};
  const stageReg=()=>{if(!P||!bgSet||!bgSet.medium_image_id)return null;const s=(P.byId||{})[bgSet.medium_image_id];return s&&ok(s.place)?{name:short(s.place),items:s.items.filter(ok).map(t=>({label:t,kind:/^person|^man |^woman |figure/.test(t)?'char':'obj'})),stage:true}:null;};
  const liveN=()=>(lastM?[lastM.here,...(lastM.regions||[])]:[]).filter(Boolean).map(n=>String(n).toLowerCase());
  const fill=()=>{const busy=new Set([...cur.map(r=>r.name.toLowerCase()),...liveN()]);while(cur.length<3){const r=make(busy);if(!r)break;busy.add(r.name.toLowerCase());cur.push(r);}};
  const step=()=>{if(!P)return;if(cur.length>=3){const busy=new Set([...cur.map(r=>r.name.toLowerCase()),...liveN()]);const r=make(busy);if(r)cur[rot++%3]=r;}else fill();
    try{place(lastM||{regions:[],here:'',chars:[],objs:[]});}catch(e){}};
  const load=async()=>{try{const d=await J('data/side_pool.json');d.byId={};(d.scenes||[]).forEach(s=>d.byId[s.id]=s);if(d.story&&d.story.places){const sn=new Set();d.story.places=d.story.places.filter(p=>{const k=nameOf(p);if(sn.has(k))return false;sn.add(k);return true;});}P=d;fill();step();}catch(e){}};
  const sceneOf=id=>P&&P.byId&&P.byId[id]||null;
  if(MODE==='live'&&Q.get('sides')!=='0'&&!/phone\.html$/.test(location.pathname)){load();setInterval(load,600000);(function tick(){setTimeout(()=>{step();tick();},Math.max(1500,SLIDE*900/storySp()));})();}
  return {augment(m){if(!P||!m)return m;const have=new Set([m.here,...(m.regions||[])].filter(Boolean).map(n=>String(n).toLowerCase()));const libs=[],regs=[];
    const st=stageReg();[...(st?[st]:[]),...cur].forEach(r=>{const k=r.name.toLowerCase();if(have.has(k))return;have.add(k);regs.push(r.name);r.items.forEach(i=>libs.push({region:r.name,label:i.label,kind:i.kind}));});
    return Object.assign({},m,{regions:[...(m.regions||[]),...regs],libs});},
    sceneOf, debug(){return {loaded:!!P,scenes:P?(P.scenes||[]).length:0,cur:cur.map(r=>r.name)};}};})();
window.thrydSides=()=>SIDES.debug();
// ---------- movement link, projector side (Jesuye 11-12 2:33 PM "do it"): every drag/move is recorded with the exact scene + cut identity,
// kept in localStorage (thryd_moves_v1, spec: /workspace/thryd-projector-movement/EVENT_SPEC.md), carried into later scenes that share
// the object, place or person, and linked (caused_by / consequence). Emit is a swappable adapter: local-only until #thryd's contract is plugged
// in via window.thrydMoveEmit = async ev => reply. Nothing here moves pixels in other scenes or generates imagery.
const MOVES=(()=>{const KEY='thryd_moves_v1',MAX=400;let box=null;
  try{box=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){} if(!box||box.v!==1||!Array.isArray(box.events))box={v:1,events:[]};
  const save=()=>{try{if(box.events.length>MAX)box.events=box.events.slice(-MAX);localStorage.setItem(KEY,JSON.stringify(box));return true;}catch(e){return false;}};
  const norm=s=>String(s||'').toLowerCase().replace(/^[oc]:/,'').replace(/_[0-9a-f]{4,}$/,'').replace(/[_\s]*\d+$/,'').replace(/_/g,' ').trim();
  const uid=()=>{try{if(crypto.randomUUID)return crypto.randomUUID();}catch(e){}return 'mv-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);};
  let MAN=null;(async()=>{try{const m=window.ThrydMediumCuts?await ThrydMediumCuts.loadManifest():await J('data/medium_cuts.json');MAN=new Map((m.assets||[]).map(a=>[a.medium_image_id,a]));}catch(e){}})();
  const hereFull=()=>{const h=lastM&&lastM.here;return h?(PFULL[h]||h):null;};
  const people=()=>((lastM&&lastM.chars)||[]).filter(c=>!c.off).map(c=>c.name);
  const runOfKey=k=>((String(k||'').match(/(run-[A-Za-z0-9]+)/)||[])[1])||null;
  const storyOf=scene=>{const a=MAN&&MAN.get(scene),sp=SIDES.sceneOf(scene),o={place:hereFull(),card:(bgSet&&bgSet.card)||null,title:sp?sp.place:null};
    if(a&&a.source==='x'&&a.x){const pid=(String(a.x.post_url||'').match(/(\d{8,})/)||[])[1];o.x_post_url=pid?'https://x.com/notnotnotnotyn/status/'+pid:null;o.x_media_key=a.x.media_key||null;}
    else if(/^\d\*|^0\*/.test(String(scene||'')))o.medium_url='https://miro.medium.com/'+scene;
    return o;};
  const keysOf=ev=>{const k=new Set();if(ev.object_key)k.add('o:'+ev.object_key);if(ev.place)k.add('p:'+String(ev.place).toLowerCase());((ev.story&&ev.story.people)||[]).forEach(n=>k.add('c:'+String(n).toLowerCase()));return k;};
  let line=null,lineT=null;const show=t=>{if(/phone\.html$/.test(location.pathname))return;if(!line){line=document.createElement('div');line.id='mvcarry';Object.assign(line.style,{position:'fixed',left:'1.2vw',bottom:'4.4vh',zIndex:12,maxWidth:'34vw',font:'1.25vh/1.4 ui-monospace,monospace',color:'#f0d7a2',textShadow:'0 1px 2px #000',pointerEvents:'none',whiteSpace:'pre-wrap',transition:'opacity 1.2s',opacity:0});document.body.appendChild(line);}
    line.textContent=t;line.style.opacity=1;clearTimeout(lineT);lineT=setTimeout(()=>{line.style.opacity=0;},9000);};
  // engine body (MOVEMENT_CONTRACT_V1 / EVENT_SPEC "Engine ingest contract"): positions only in raw (percent) + normalized (0-1)
  const n01=p=>({x:Math.min(1,Math.max(0,p.x/100)),y:Math.min(1,Math.max(0,p.y/100))});
  const driftBody=ev=>{const s=ev.source||{},d=ev.drift||{},o={v:1,type:'drift',event_id:ev.event_id,rid:ev.event_id+'-r'};
    const put=(k,v)=>{if(v!=null&&v!=='')o[k]=String(v).slice(0,200);};
    put('run',s.run);if(ev.object_id)put('object_id',ev.object_id);else put('cut',s.cut||ev.label||'object');
    put('from_scene',d.kind==='arrive'?d.from_scene:s.scene);put('to_scene',d.kind==='leave'?'(travelling)':s.scene);
    put('from_frame',d.kind==='arrive'?((String(d.from_scene||'').match(/(?:^|[^A-Za-z0-9])(j\d+)(?![0-9])/)||[])[1]):s.frame);put('to_frame',d.kind==='leave'?null:s.frame);put('client_ts',ev.client_ts);
    if(d.kind==='meet'){put('kind','meet');put('a',ev.label);put('with',d.with);put('verb',d.verb);put('with_scene',d.with_scene);}
    return {body:o};};
  const bodyFor=ev=>{const s=ev.source||{};if(ev.type==='drift')return driftBody(ev);if(ev.type!=='move')return {hold:ev.type==='setlocation'?'place_id_missing':'not_a_move'};
    if(!ev.from||!ev.to)return {hold:'bad_coord'};if(!ev.object_id)return mediumBody(ev);if(!s.run||!/^run-[A-Za-z0-9]+$/.test(s.run)||!s.frame)return {hold:'no_run_frame'};
    const f=n01(ev.from),t=n01(ev.to),out=v=>v<0||v>100,cl=[ev.from.x,ev.from.y,ev.to.x,ev.to.y].some(out);if([ev.from.x,ev.from.y,ev.to.x,ev.to.y].some(v=>!isFinite(v)||v<-50||v>150))return {hold:'raw_out_of_range'};
    return {body:{event_id:ev.event_id,rid:ev.event_id+'-r',run:s.run,frame:s.frame,object_id:ev.object_id,scene:s.scene,cut:s.cut,
      raw:{unit:'percent',from:ev.from,to:ev.to},normalized:{unit:'frame',from:f,to:t,clamped:cl},current_card:(ev.agenda&&ev.agenda.card)||s.frame,client_ts:ev.client_ts}};};
  // unmapped Medium/X cut drags (Jesuye 11-12 11:16 PM): sent to the engine with the exact scene + cut + source frame so it can create/map
  // the object on the spot (same contract shape as mapped moves, object_id left out). The agenda's run and its jN stand in for the frame.
  // A rejection (engine not mapping yet) keeps the local hold and is retried later; nothing is lost.
  const mediumBody=ev=>{const s=ev.source||{},a=ev.agenda||{},st=ev.story||{};if(s.scene_kind!=='medium_cut'||!s.scene||!s.cut)return {hold:'unmapped'};
    const run=a.run||s.run||null,fr=s.frame||((String(a.card||'').match(/^j\d{1,3}$/i)||[])[0]||'').toLowerCase()||null;
    if(!run||!/^run-[A-Za-z0-9_-]+$/.test(run))return {hold:'unmapped',reason2:'no_run'};
    if([ev.from.x,ev.from.y,ev.to.x,ev.to.y].some(v=>!isFinite(v)||v<-50||v>150))return {hold:'raw_out_of_range'};
    const f=n01(ev.from),t=n01(ev.to),cl=[ev.from.x,ev.from.y,ev.to.x,ev.to.y].some(v=>v<0||v>100);
    const x=/^x_/.test(String(s.scene)),url=st.x_post_url||st.medium_url||null;
    const meta={kind:x?'x_cut':'medium_cut',label:ev.label||s.cut};const put=(k,v)=>{if(v!=null&&v!=='')meta[k]=v;};
    put('klass',s.klass);put('title',st.title?String(st.title).slice(0,160):null);if(url&&/^https:\/\/([a-z0-9-]+\.)*(medium\.com|x\.com|twimg\.com)\//.test(url))meta.url=url;
    put('place',st.place?String(st.place).slice(0,120):null);if(Array.isArray(st.people)&&st.people.length)meta.people=st.people.slice(0,8).map(n=>String(n).slice(0,60));
    if(s.source_frame_index!=null)meta.frame_index=s.source_frame_index;if(s.frame_count)meta.frame_count=s.frame_count;if(ev.qa_send)meta.test=true;
    const b={event_id:ev.event_id,rid:ev.event_id+'-r',run,frame:fr,object_id:null,scene:s.scene,cut:s.cut,raw:{unit:'percent',from:ev.from,to:ev.to},normalized:{unit:'frame',from:f,to:t,clamped:cl},
      current_card:a.card?String(a.card).toLowerCase():null,client_ts:ev.client_ts,cut_meta:meta};
    return {body:b,medium:true};};
  let lastDE=0;const DRIFT_POST_GAP=60000; // all automatic drift shares one ntfy slot per minute; calls, taps, and real drags are reserved the rest of the budget
  const driftHeld=()=>!!(window.thrydCallsQueued&&window.thrydCallsQueued());
  const driftBudgetOk=()=>{if(driftHeld())return false;if(window.thrydOutboxLeader&&!window.thrydOutboxLeader())return false;let last=lastDE;try{const n=+localStorage.getItem('thryd_last_drift_post_v1');if(isFinite(n))last=Math.max(last,n);}catch(e){}return Date.now()-(last||0)>=DRIFT_POST_GAP;};
  const ntfySend=async body=>{if(!DRAG||!DRAG.endpoint||DRAG.transport!=='ntfy')throw new Error('no drag endpoint');
    if(body&&body.type==='drift'){if(driftHeld())throw new Error('drift_paused_for_call');if(!driftBudgetOk())throw new Error('drift_throttle');lastDE=Date.now();try{localStorage.setItem('thryd_last_drift_post_v1',String(lastDE));}catch(e){}}
    const t0=Math.floor(Date.now()/1000)-5;const r=(body&&body.type==='call'&&window.thrydNtfyPost)?await window.thrydNtfyPost(body,'call'):await thrydNetFetch(DRAG.endpoint,{method:'POST',body:JSON.stringify(body)},20000,body&&body.type==='drift'?'drift':'normal');if(!r.ok)throw new Error('ntfy HTTP '+r.status+(r.retryAfter?(' retry-after '+r.retryAfter):''));
    for(const w of [2000,4000,8000,16000,30000]){await new Promise(z=>setTimeout(z,w));   // light polling, stops on the ack
      try{const tx=await (await (window.thrydNtfyGet||thrydNetFetch)(DRAG.reply+'/json?poll=1&since='+t0,8000)).text();
        for(const l of tx.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l);m=JSON.parse(m.message||'{}');}catch(e){continue;}if(m.rid===body.rid||m.event_id===body.event_id)return m;}}catch(e){}}
    return null;};
  const emit=async ev=>{try{
    if(typeof window.thrydMoveEmit==='function'){const r=await window.thrydMoveEmit(JSON.parse(JSON.stringify(ev)));ev.emit={status:(r&&r.status)||'sent',reply:r||null,at:new Date().toISOString()};save();return;}
    const b=bodyFor(ev);if(!b.body){ev.emit=Object.assign({},ev.emit||{},{status:'held',reason:b.hold});save();return;}
    // QA: nothing is sent, except an explicit QA test of the Medium create path (window.__THRYD_QA_SEND_MEDIUM), flagged cut_meta.test:true
    if(qaOn()&&!(b.medium&&window.__THRYD_QA_SEND_MEDIUM&&(ev.qa_send=true)&&(b.body=bodyFor(ev).body))){ev.emit={status:'qa_not_sent',body:b.body,medium:!!b.medium};save();return;}
    if(ev.type==='drift'){if(driftHeld()){ev.emit={status:'held',reason:'drift_paused_for_call'};save();return;}if(!driftBudgetOk()){ev.emit={status:'held',reason:'drift_throttle'};save();return;}}
    ev.emit=Object.assign({},ev.emit||{},{status:'sending',attempts:((ev.emit&&ev.emit.attempts)||0)+1,at:new Date().toISOString()});if(b.medium)ev.emit.medium=true;save();
    const m=await ntfySend(b.body);
    ev.emit=Object.assign(ev.emit,m?{status:m.status||(m.ok?'accepted':'rejected'),committed:m.committed===true,reply:m}:{status:'no_reply'});
    if(b.medium&&m){if(m.ok&&m.object_id){ev.object_id=String(m.object_id);ev.emit.mapped=true;ev.emit.object_created=m.object_created===true;}
      else if(!m.ok){ev.emit.status='held';ev.emit.reason='unmapped';ev.emit.engine_code=m.code||m.reason||null;ev.emit.retry=true;}}
    if(m&&m.kind==='drift'&&m.code&&!/phone\.html$/.test(location.pathname)&&/\.(?:meets|interactwith|passes|approaches|leaves|leavesfrom|arrivesat|remembers)\(/.test(String(m.code))&&!/\bcut\d+\b/.test(String(m.code))){(window.__thrydDriftLines=window.__thrydDriftLines||[]).push({t:String(m.code).slice(0,160)+';',a:true,note:'drift ack · engine logged it · no consequence'});}
  }catch(e){ev.emit=Object.assign({},ev.emit||{},{status:'failed',reason:String(e&&e.message||e)});}save();};
  // retry queue: unanswered sends go again (idempotent by event_id), at most 6 tries, every 2 minutes
  setInterval(()=>{box.events.filter(e=>e.type!=='drift'&&e.emit&&(e.emit.status==='no_reply'||e.emit.status==='failed'||e.emit.status==='sending')&&(e.emit.attempts||0)<6&&Date.now()-Date.parse(e.emit.at||0)>110000).slice(0,3).forEach(e=>emit(e));
    // unmapped Medium drags the engine could not map yet: try again every 10 min, up to 30 tries (only ones this build sent, never older holds)
    box.events.filter(e=>e.emit&&e.emit.retry&&e.emit.status==='held'&&e.emit.reason==='unmapped'&&(e.emit.attempts||0)<30&&Date.now()-Date.parse(e.emit.at||0)>600000).slice(0,2).forEach(e=>emit(e));},120000);
  const driftSentAt={},driftPending={};
  setInterval(()=>{if(!driftBudgetOk())return;const keys=Object.keys(driftPending);if(!keys.length)return;const k=keys[keys.length-1];keys.forEach(x=>{const p=driftPending[x];if(x!==k&&p&&p.ev)p.ev.emit={status:'held',reason:'drift_dropped'};delete driftPending[x];});const p=driftPending[k];delete driftPending[k];if(p&&p.ev)emit(p.ev);},2000);
  function record(inp){try{
    const scene=inp.scene||null, ev={v:1,type:inp.type||'move',event_id:uid(),client_ts:new Date().toISOString(),
      source:{scene,scene_kind:inp.scene_kind||null,cut:inp.cut||null,cut_index:inp.cut_index==null?null:inp.cut_index,klass:inp.klass||null,source_frame_index:inp.source_frame_index==null?null:inp.source_frame_index,frame_count:inp.frame_count||null,run:inp.run||runOfKey(scene)||null,...(inp.visitor_in?{visitor_in:inp.visitor_in}:{}),frame:((String(scene||'').match(/(?:^|[^A-Za-z0-9])(j\d+)(?![0-9])/)||[])[1])||null,place_key:inp.place_key||null},
      agenda:{run:CUR_RUN||null,card:window.__thrydCard||null,view_card:(bgSet&&bgSet.card)||null,state_at:window.__thrydStateAt||null},
      object_id:inp.object_id||null,object_key:norm(inp.object_key||inp.klass||inp.cut),label:inp.label||inp.cut||null,
      from:inp.from||null,to:inp.to||null,unit:inp.from?'percent_of_source_frame':null,place:inp.place||hereFull(),from_place:inp.from_place||null,
      story:Object.assign(storyOf(scene),{people:people()}),caused_by:[],applied_in:[]};
    if(ev.type==='drift')ev.drift={kind:inp.kind||'wander',from_scene:inp.from_scene||null,from_title:inp.from_title||null,edge:inp.edge||null,...(inp.kind==='meet'?{with:inp.with||null,verb:inp.verb||null,with_scene:inp.with_scene||null}:{}),note:'automatic trip: recorded and shown as code, never a customer move, never changes the story'};
    const ks=keysOf(ev);if(ev.type!=='drift')ev.caused_by=box.events.filter(p=>p.type!=='consequence'&&p.type!=='drift'&&p.object_key===ev.object_key&&p.event_id!==ev.event_id).slice(-3).map(p=>p.event_id);
    box.events.push(ev);save();
    if(ev.type==='drift'){if(driftHeld()){ev.emit={status:'held',reason:'drift_paused_for_call'};save();return ev;}
      if(!driftBudgetOk()){if(driftPending._one&&driftPending._one.ev&&driftPending._one.ev!==ev)driftPending._one.ev.emit={status:'held',reason:'drift_dropped'};ev.emit={status:'held',reason:'drift_throttle'};driftPending._one={ev,at:Date.now()};save();return ev;}
      emit(ev);return ev;}
    emit(ev);
    const n=box.events.filter(p=>p.type!=='consequence'&&p.type!=='drift'&&p.object_key===ev.object_key).length;
    show(`● ${ev.label||ev.object_key} ${ev.type==='setlocation'?'→ '+short(ev.place||''):'moved'} · saved${n>1?' · move '+n+' for '+ev.object_key:''}`);
    return ev;}catch(e){return null;}}
  // consequences: when a later scene shares the moved object, place or person, the earlier move fires here
  let lastScene='';
  function sceneNow(){const mc=document.getElementById('mcut');return (mc&&mc._mid)||(objLayer&&objLayer.dataset.key)||(bgSet&&(bgSet.medium_image_id||bgSet.dir))||'';}
  function sceneKeys(){const k=new Set();const mc=document.getElementById('mcut');((mc&&mc._klass)||[]).forEach(x=>x&&k.add('o:'+norm(x)));((mc&&mc._labels)||[]).forEach(x=>x&&!/^cut\d+$/.test(x)&&k.add('o:'+norm(x)));
    if(objLayer)objLayer.querySelectorAll('.ob[data-label]').forEach(b=>k.add('o:'+norm(b.dataset.label)));
    const h=hereFull();if(h)k.add('p:'+h.toLowerCase());people().forEach(n=>k.add('c:'+n.toLowerCase()));((lastM&&lastM.objs)||[]).forEach(o=>k.add('o:'+norm(o.label)));return k;}
  function fire(){const sc=sceneNow();if(!sc||sc===lastScene)return;lastScene=sc;const here=sceneKeys();if(!here.size)return;return fireAt(sc,here,null);}
  // ?stage=1 (assets/stage.js): many scenes share the stage, so each story group asks for its own carry-over by scene + object keys
  function fireFor(sc,objs){if(!sc)return null;const here=new Set();(objs||[]).forEach(x=>{const n=norm(x);if(n&&!/^cut\d*$/.test(n))here.add('o:'+n);});if(!here.size)return null;return fireAt(sc,here,'stage_group');}
  function fireAt(sc,here,kind){
    const hits=box.events.filter(e=>e.type!=='consequence'&&e.type!=='drift'&&e.source&&e.source.scene!==sc).filter(e=>[...keysOf(e)].some(k=>here.has(k))).slice(-2);
    if(!hits.length)return;const at=new Date().toISOString();
    const c={v:1,type:'consequence',event_id:uid(),client_ts:at,source:{scene:sc,scene_kind:kind||(document.getElementById('mcut')?'medium_cut':(objLayer?'run_view':'backdrop')),run:runOfKey(sc)},agenda:{run:CUR_RUN||null,card:(bgSet&&bgSet.card)||null,state_at:window.__thrydStateAt||null},
      caused_by:hits.map(e=>e.event_id),shared:[...new Set(hits.flatMap(e=>[...keysOf(e)].filter(k=>here.has(k))))],story:Object.assign(storyOf(sc),{people:people()})};
    hits.forEach(e=>{e.applied_in.push({scene:sc,at,consequence:c.event_id});if(e.applied_in.length>20)e.applied_in=e.applied_in.slice(-20);});
    box.events.push(c);save();emit(c);
    const e=hits[hits.length-1],when=new Date(e.client_ts).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    const why=c.shared[0]||'';const whyT=why.startsWith('o:')?'same '+why.slice(2):why.startsWith('p:')?'same place':why.startsWith('c:')?why.slice(2)+' is here':'linked';
    show(`↺ carried over: ${e.label||e.object_key} was ${e.type==='setlocation'?'sent to '+short(e.place||''):'moved'} at ${when}${e.story&&e.story.title?' in “'+e.story.title+'”':''} · ${whyT}`);
    hits.forEach(h=>{try{pulse(h.label||'');pulse(h.object_key||'');}catch(err){}});
    return {consequence:c,hits:hits.map(h=>({event_id:h.event_id,label:h.label,object_key:h.object_key,scene:h.source&&h.source.scene,at:h.client_ts,title:h.story&&h.story.title})),shared:c.shared};}
  setInterval(()=>{try{fire();}catch(e){}},1500);
  // chips moved to a place stay there on this device until a newer state.json says otherwise
  function carryPlaces(m){if(!m||!m.chars)return m;const st=Date.parse(window.__thrydStateAt||'')||0;const last={};
    box.events.forEach(e=>{if(e.type==='setlocation'&&e.label&&e.place&&Date.parse(e.client_ts)>st)last[e.label]=e;});if(!Object.keys(last).length)return m;
    const regs=(m.regions||[]).slice();const fix=(name,r)=>{const e=last[name];if(!e)return r;const s=short(e.place);PFULL[s]=PFULL[s]||e.place;if(!regs.includes(s))regs.push(s);return s;};
    return Object.assign({},m,{regions:regs,chars:m.chars.map(c=>{const r=fix(c.name,c.region);return r===c.region?c:Object.assign({},c,{region:r,off:r!==m.here});}),objs:(m.objs||[]).map(o=>{const r=fix(o.label,o.region);return r===o.region?o:Object.assign({},o,{region:r});})});}
  // automatic trips (cut life wander / leave / arrive, run-object wander, visitors) = kind "drift": stored here, typed into the #code column,
  // sent only as {kind:'drift'} bodies (throttled), never as customer moves and never as a consequence source (Jesuye/#thryd 11-12 5:07 PM)
  let lastDR=0,lastDL=0;window.__thrydDriftLines=window.__thrydDriftLines||[];
  window.thrydDrift=inf=>{try{if(!inf||/phone\.html$/.test(location.pathname))return null;const now=Date.now(),big=inf.kind==='leave'||inf.kind==='arrive';
    const lab=String(inf.label||inf.cut||'object').replace(/\s+/g,'_'),ttl=s=>String(s||'').slice(0,40);
    // 14 Nov 9:12 AM ET (Jesuye): the panel shows meetings (stage.js, a.meets(b)), not drift; wander / leave / arrive are still
    // recorded and sent as before, never typed into the panel; engine drift acks show only when they are meetings
    if(false){lastDL=now; // drift lines no longer go to the panel (kept for reference)const tt=window.thrydSceneTitle&&thrydSceneTitle(inf.scene);
      const t=inf.kind==='leave'?`drift ${lab}.leave(${inf.edge||'edge'});`:inf.kind==='arrive'?`drift ${lab}.arrive(from ${ttl(inf.from_title||(window.thrydSceneTitle&&thrydSceneTitle(inf.from_scene))||inf.from_scene)});`
        :`drift ${lab}.wander(${inf.from&&inf.to?((inf.to.x-inf.from.x).toFixed(1)+', '+(inf.to.y-inf.from.y).toFixed(1)):''});`;
      window.__thrydDriftLines.push({t,a:true,note:(inf.kind==='leave'?'off the frame'+(tt?' of “'+ttl(tt)+'”':'')+', turns up in a later scene':inf.kind==='arrive'?'walked in from another scene':(tt?ttl(tt):'automatic'))+' · not a customer move'});
      if(window.__thrydDriftLines.length>6)window.__thrydDriftLines.splice(0,window.__thrydDriftLines.length-6);}
    if(!big&&now-lastDR<20000)return null;lastDR=now;
    return record(Object.assign({},inf,{type:'drift',label:inf.label||inf.cut}));}catch(e){return null;}};
  // meetings from stage.js -> the same drift bridge (kind 'meet', both names), at most one a minute; never a customer move
  let lastMeet=0;
  window.thrydMeet=inf=>{try{if(!inf||!inf.a||!inf.b||/phone\.html$/.test(location.pathname))return null;const now=Date.now();if(now-lastMeet<60000)return null;lastMeet=now;
    return record({type:'drift',kind:'meet',scene:inf.scene||null,scene_kind:'stage',cut:inf.a,label:inf.a,with:inf.b,verb:inf.verb||'meets',with_scene:inf.with_scene||null,run:inf.run||null});}catch(e){return null;}};
  window.thrydSceneTitle=mid=>{try{const sp=mid&&SIDES.sceneOf(mid);return (sp&&sp.place)||null;}catch(e){return null;}};
  window.addEventListener('thryd:cutmove',ev=>{const d=ev.detail||{};record(Object.assign({type:'move',scene_kind:'medium_cut',label:d.klass&&d.klass!=='object'?d.klass:d.cut},d));});
  function observeState(st){const a=st&&st.movement_acks;if(!a||a.run!==st.run||!Array.isArray(a.movement_acks)||!a.movement_acks.length)return;const ids=new Set(a.movement_acks);let ch=false;
    box.events.forEach(e=>{if(ids.has(e.event_id)&&e.story_status!=='consumed'){e.story_status='consumed';e.consumed_run=st.run;ch=true;}});if(ch)save();}
  return {record,carryPlaces,fire,fireFor,observeState,list:()=>box.events.slice(),key:KEY};})();
window.thrydMoves=MOVES;
function sidSprite(id){if(!id)return null;const hit=L=>{for(const o of L||[])if(o&&o.sprite&&(o.state_id===id||o.label===id))return o.sprite;return null;};
  const cur=objLayer&&OMAP[objLayer.dataset.key];let r=hit(cur&&cur.objects);if(r)return r;
  for(const v of Object.values(OMAP)){if(v&&(r=hit((v.objects||[]).filter(o=>o.state_id===id))))return r;}return null;}
const chipSp=n=>media.sprites[n]||sidSprite(n);
function place(m){
  m=MOVES.carryPlaces(m); m=SIDES.augment(m); const libN=new Set((m.libs||[]).map(l=>l.region));
  const groups={}; const charReg={}; m.chars.forEach(c=>charReg[c.name]=c.region);
  (m.libs||[]).forEach(l=>(groups[l.region]=groups[l.region]||[]).push({id:'l:'+l.region+'|'+l.label,kind:l.kind+' lib',label:l.label,sp:null,l}));
  const add=(g,it)=>(groups[g]=groups[g]||[]).push(it);
  m.chars.forEach(c=>add(c.region,{id:'c:'+c.name,kind:'char',label:c.name,sp:chipSp(c.name),c}));
  m.objs.forEach(o=>add((o.holder&&charReg[o.holder])||o.region,{id:'o:'+o.label,kind:'obj',label:o.label,sp:chipSp(o.label),o}));
  // held items sit right after their holder
  Object.values(groups).forEach(l=>{l.sort((a,b)=>(order[a.id]??0)-(order[b.id]??0));
    l.filter(it=>it.o&&it.o.holder).forEach(it=>{const i=l.indexOf(it),h=l.findIndex(x=>x.label===it.o.holder);if(h>=0){l.splice(i,1);l.splice(l.findIndex(x=>x.label===it.o.holder)+1,0,it);}});});
  const names=[m.here,...m.regions.filter(r=>r!==m.here)].filter(n=>groups[n]);
  const side=[[],[]],cnt=[0,0]; names.forEach(n=>{const k=cnt[0]<=cnt[1]?0:1;side[k].push(n);cnt[k]+=groups[n].length+1.3;});
  const vh=innerHeight/100,vw=innerWidth/100, top=7*vh, bot=86*vh, seen=new Set(), hs=new Set();
  side.forEach((ns,k)=>{ const units=cnt[k]||1, u=Math.min(5.4*vh,(bot-top)/units), sc=u/(5.4*vh); let y=top;
    const x=k?88*vw:1*vw, w=11*vw;
    ns.forEach(n=>{const h=hdr(n);hs.add(n);h.classList.toggle('lib',libN.has(n));h.style.pointerEvents=libN.has(n)?'none':'';Object.assign(h.style,{left:x+'px',top:y+'px',width:w+'px',fontSize:Math.max(1.2,1.6*sc)+'vh'});h.classList.toggle('here',n===m.here);h.classList.toggle('r',!!k);y+=1.3*u;
      groups[n].forEach(it=>{const e=ent(it.id,it.kind,it.label,it.sp);if(it.sp&&!e.querySelector('img')){const d0=e.querySelector('.dot');const im=new Image();im.alt='';im.draggable=false;im.src=it.sp;d0?d0.replaceWith(im):e.prepend(im);}seen.add(it.id);e.dataset.id=it.id;e.dataset.reg=n;
        const held=it.o&&it.o.holder; e.classList.toggle('held',!!held);e.classList.toggle('r',!!k);
        if(it.l){e.style.pointerEvents='none';Object.assign(e.style,{left:x+'px',top:y+'px',width:w+'px',height:(u*.86)+'px',fontSize:(1.75*sc)+'vh'});y+=u;return;}
        Object.assign(e.style,{left:(x+(held?(k?0:1.2*vw):0))+'px',top:y+'px',width:(w-(held?1.2*vw:0))+'px',height:(u*.86)+'px',fontSize:(1.75*sc)+'vh'});
        const r=it.c?it.c.region:(held?'held':it.o.region); if(prevReg[it.id]!==undefined&&prevReg[it.id]!==r)pulse(it.label); prevReg[it.id]=r;
        if(it.c){e.classList.toggle('off',!!it.c.off);e.querySelector('.note').textContent=it.c.note||'';}
        else{e.querySelector('.note').textContent=held?'held by '+held:'';e.classList.toggle('off',it.o.region!==m.here&&!held);}
        y+=u;});
      y+=.3*u;});});
  [...$('map').children].forEach(h=>{if(!hs.has(h.dataset.name))h.remove();});
  Object.keys(ents).forEach(k=>{if(!seen.has(k)){ents[k].remove();delete ents[k];}});
}
// something moves every 4-6s: swap two chips inside a group, pulse one
(function drift(){setTimeout(()=>{try{if(lastM){const ids=Object.keys(ents);if(ids.length>1){
  const a=ids[Math.floor(Math.random()*ids.length)],b=ids[Math.floor(Math.random()*ids.length)];
  order[a]=Math.random()*10;order[b]=Math.random()*10; place(lastM); Object.values(ents).forEach(x=>x.style.setProperty('--j',((Math.random()-.5)*1.2).toFixed(2)+'vw')); const e=ents[a]; if(e)pulse(e.title);}}}catch(e){} drift();},4000+Math.random()*2000);})();
function ticker(world,upd,meta){
  if(!viewUp||flipPending){ heldTicker=[world,upd,meta]; if(!viewUp){ const u=$('upd'); if(u){u.textContent='loading';u.style.opacity=1;} $('world').textContent=world||'—'; $('meta').textContent=meta||''; } return; }
  $('world').textContent=world||'';const u=$('upd');
  if(cutsHintOn){ u.textContent='loading cuts'; u.style.opacity=1; $('meta').textContent=meta||''; return; }
  u.style.opacity=0;
  setTimeout(()=>{ if(cutsHintOn) return; u.textContent=upd||'';u.style.opacity=1;},400);$('meta').textContent=meta||'';}
function pulse(name){const e=ents['o:'+name]||ents['c:'+name];if(e){e.classList.remove('pulse');void e.offsetWidth;e.classList.add('pulse');}}
let sinceBubble=0, nextBubble=4; window.CUR={lines:[],speakers:[]};
function maybeBubble(lines,speakers){ CUR.lines=lines; CUR.speakers=speakers; sinceBubble++; if(sinceBubble<nextBubble)return; sinceBubble=0; nextBubble=3+Math.floor(Math.random()*3);
  const L=choose(lines); if(!L||!speakers.length)return; say(L,speakers[Math.floor(Math.random()*speakers.length)]);
}
function choose(lines){const pool=lines.filter(l=>ok(l.line)); if(!pool.length)return null;
  // only official post embeds are ever shown, so prefer deck rows that can embed (decimal id, not purged)
  if(TDECK.length){for(let i=0;i<TDECK.length;i++){const t=TDECK[TI++%TDECK.length];if(((t.id&&!t.purged)||(t.kind==='medium'&&!t.purged))&&ok(t.line))return t;}}
  const mv=pool.filter(l=>l.move); const src=(mv.length&&Math.random()<.3)?mv:pool; return src[Math.floor(Math.random()*src.length)];}
let TDECK=[],TI=0;
function say(L,who){ const e=ents['c:'+who]; if(!e)return;
  const r=e.getBoundingClientRect(), b=$('bubble'), right=e.classList.contains('r');
  // never write the speaker label or archive line: the bubble only ever holds the official embed
  const BW=160,BH=132,M=12; b.querySelector('.who').textContent=''; b.querySelector('.txt').textContent='';
  b.classList.toggle('r',right); let x=right?r.left-6:r.right+6; x=right?Math.max(BW+M,innerWidth*.75+BW,Math.min(innerWidth-M,x)):Math.max(M,Math.min(innerWidth*.25-BW,innerWidth-BW-M,x)); b.style.left=x+'px'; /* x clamp keeps it out of the scene's center half */
  b.style.top=Math.min(innerHeight-BH/2-M,Math.max(BH/2+M,r.top+r.height/2))+'px';
  const base=Math.min(Math.max(SLIDE*900,4000),7000)+3000; /* +3000: tweets stay 3s longer */ if(window.ThrydTweet)ThrydTweet.mount(b,L,base); else b.classList.remove('on');
}
const everyS=f=>{const g=gen;const run=()=>{const t=setTimeout(()=>{if(g!==gen)return;f();run();},SLIDE*1000/storySp());timers.push(t);};run();};
const every=(f,ms)=>{const g=gen;const t=(window.LH?LH.slide:setInterval)(()=>{if(g===gen)f();},ms);timers.push(t);};
function reset(){gen++;timers.forEach(t=>{clearInterval(t);clearTimeout(t);});timers=[];Object.keys(ents).forEach(k=>{ents[k].remove();delete ents[k];});regionsKey='';$('bubble').classList.remove('on'); if(window.ThrydTweet)ThrydTweet.dismiss($('bubble'));}
// ---------- LIVE from state.json
let localPrec=[];
const PFULL={}, PEND={};  // short heading -> full place; pending drags {id:{region,until}}
function fromState(s){
  const names=[],add=p=>{const n=short(p);PFULL[n]=PFULL[n]||p;if(!names.includes(n))names.push(n);return n;};
  (s.locations||[]).forEach(p=>{const n=short(p);PFULL[n]=PFULL[n]||p;});
  const pend=(id,r)=>{const q=PEND[id];if(!q)return r;if(q.region===r||Date.now()>q.until){delete PEND[id];return r;}if(!names.includes(q.region))names.push(q.region);return q.region;};
  const here=add(s.current_place);
  const chars=(s.characters||[]).map(c=>({name:c.name,region:pend('c:'+c.name,add(c.place)),note:c.note||'',off:short(c.place)!==here}));
  const objs=(s.objects||[]).map(o=>({label:o.label,region:pend('o:'+o.label,add(o.place)),holder:o.holder||o.held_by||null}));
  return {regions:names,here,chars,objs};
}
async function bootColdFirst(st){
  // cold load: prefer a smaller ready cut pack so the first scene can decode and attach quickly (no ?mlib= pin)
  coldBooting=true;
  let set=NEWEST()||(POOL&&POOL[0])||liveBackdrop(st&&st.current_place);
  try{
    const man=window.ThrydMediumCuts?await ThrydMediumCuts.loadManifest():await J('data/medium_cuts.json');
    const ready=new Map((man.assets||[]).filter(a=>a&&a.status==='ready').map(a=>[a.medium_image_id,a]));
    let cands=(POOL||[]).filter(s=>s&&s.how==='medium'&&ready.has(s.medium_image_id));
    if(!cands.length) cands=(LXTRA||[]).filter(s=>s&&s.how==='medium'&&ready.has(s.medium_image_id));
    if(cands.length){
      const score=s=>{const a=ready.get(s.medium_image_id)||{}; const fs=a.frame_size||[1024,1024]; return (fs[0]||1024)*(fs[1]||1024)*((a.delays_cs||[1]).length);};
      cands.sort((a,b)=>score(a)-score(b));
      set=cands[0];
    }
  }catch(e){}
  try{
    if(!set) return;
    if(!slideCursor){poolI=Math.max(0,POOL.indexOf(set));slideCursor=set.dir||'';}
    backdrop(set,true);
  }finally{coldBooting=false;}
}
async function live(){
  reset(); const g=gen; $('mode').textContent='live';
  let s=null; try{s=await LIVE_STATE();}catch(e){}
  if(!s||!(s.characters||[]).length){return loopTimeline();}
  let last='', step=0, cur=s;
  let first=true; const apply=st=>{CUR_RUN=st.run||CUR_RUN;window.__thrydStateAt=st.exported_at||null;window.__thrydCard=st.current_card||null;try{MOVES.observeState(st);}catch(e){}cur=st;trackObjs(st);if(!scEv.length){const m=fromState(st);render(m);}
    POOL=livePool(); if(first){first=false; if(!Q.get('mlib')) void bootColdFirst(st);}
    $('run').textContent=st.run||'';};
  apply(s);
  const lines=()=>[...(cur.moves||[]).flatMap(m=>(m.precisions||[]).map(p=>({line:p.line,src:'seat '+p.seat,move:/\[\[/.test(p.line)}))),...localPrec];
  const upd=()=>{if(scEv.length)return;const mv=(cur.moves||[]).slice(-10), re=(cur.recent_events||[]).slice(-6);
    const items=[...mv.map(m=>m.move),...re.filter(e=>!/^(cardgen|live_view|tick|export)/.test(e.ev||'')&&e.status).map(e=>`${e.card||''} ${e.ev} · ${e.status}`)];
    const it=(items.length?String(items[step++%items.length]):'waiting').replace(/ ?\(undefined\)/g,'');
    const away=bgSet&&bgSet.run&&cur.run&&bgSet.run!==cur.run; // on stage: a view from another agenda, so say so instead of this agenda's clock
    if(away)ticker(`from ${String(bgSet.run).replace(/^run-/,'agenda ')} · ${bgSet.card||''}`,'now playing: '+(cur.current_place||'')+' · '+(cur.story_time_label||''),`${cur.current_card} · state ${String(cur.exported_at||'').slice(11,16)} ET`);
    else ticker(cur.story_time_label,ok(it)?it:'move (cut away)',`${cur.current_card} · ${cur.seats||''} · state ${String(cur.exported_at||'').slice(11,16)} ET`);
    const m=fromState(cur); maybeBubble(lines(),m.chars.filter(c=>!c.off).map(c=>c.name).concat(m.chars.length?[]:[]).slice(0,4).length?m.chars.filter(c=>!c.off).map(c=>c.name):m.chars.map(c=>c.name));};
  upd(); everyS(upd);
  every(async()=>{try{const n=await LIVE_STATE();if(g!==gen)return;const k=JSON.stringify([n.current_place,n.characters,n.objects,n.current_card,n.seated_count]);
      if(n.characters&&n.characters.length){if(k!==last&&last){(n.objects||[]).forEach(o=>pulse(o.label));} last=k; apply(n);}}catch(e){}},POLL);
}
// ---------- fallback: loop data/timeline.json
async function loopTimeline(){
  const g=gen; await loadTimeline(); if(!TL.events.length){ticker('','no state.json or timeline.json yet','');return;}
  $('mode').textContent='live · timeline'; $('run').textContent=TL.run||''; CUR_RUN=TL.run;
  POOL=livePool();
  if(POOL.length){poolI=0;backdrop(POOL[0],true);}
  else{const e0=TL.events[0];bindScene({card:e0.scene||e0.card,label:e0.label});}
  every(async()=>{if(g!==gen)return;await loadTimeline();},30000);
}
// ---------- REPLAY
async function replay(){
  reset(); const g=gen; $('mode').textContent='replay';
  if(window.ThrydAgendaReplay&&window.ThrydAgendaReplay.wants()){ $('pick').style.display='none'; window.ThrydAgendaReplay.open(); return; }   // v718 MIRROR
  const pick=$('pick'); pick.style.display='';
  let R; try{R=await J('data/replays.json');}catch(e){R=null;}
  const runs=(R&&R.runs||[]).filter(r=>!r.live);
  if(!runs.length){ticker('','no replays yet','');return;}
  if(!pick.options.length) runs.forEach(r=>{const o=document.createElement('option');o.value=r.run;o.textContent=`${r.date||''} · ${r.run} (${r.frames||0})`;pick.appendChild(o);});
  const want=Q.get('run')&&runs.find(r=>r.run===Q.get('run'))?Q.get('run'):(pick.value||([...runs].reverse().find(r=>(r.frames||0)>0)||runs[runs.length-1]).run); pick.value=want;
  const meta=runs.find(r=>r.run===want); let D;
  try{D=await J(meta.replay||`data/replay_${want}.json`);}catch(e){ticker('',`replay for ${want} not built yet`,'');return;}
  if(g!==gen)return;
  $('run').textContent=want;
  const fr=(D.frames||[]).filter(f=>f.card||f.kind==='seat'); if(!fr.length){ticker('','this agenda has no frames','');return;}
  const prec=(D.seated||[]).map(s=>({line:s.line,src:'seat '+s.seat,move:/\[\[/.test(s.line)}));
  const cards=[...new Set(fr.map(f=>f.card).filter(c=>c&&/^w\d+$/.test(c)))]; const regions=(cards.length?cards:['agenda']).map(c=>'card '+c);
  const rm=(runMedia[want]||[]); let i=0, cast=D.cast||[];
  const step=()=>{ if(g!==gen)return; const f=fr[i%fr.length]; if(f.cast&&f.cast.length)cast=f.cast;
    const here=f.card&&/^w\d+$/.test(f.card)?'card '+f.card:regions[0];
    if(rm.length){const mi=rm.find(x=>x.card===f.card)||rm[Math.floor(cards.indexOf(f.card)*rm.length/Math.max(1,cards.length))]||rm[0];backdrop(Object.assign({label:`${want} · ${mi.card||''}`,card:mi.card||f.card},mi));POOL=rm;}
    else if(f.card) bindScene({card:f.card,label:want+' · '+f.card});
    if(scEv.length){i++;return;}
    render({regions,here,chars:(cast.length?cast:[]).slice(0,6).map(n=>({name:n,region:here})),objs:[]});
    const ls=f.latest_seat; const lab=f.kind==='seat'&&ls?`seat ${ls.seat} seated on ${ls.card}`:`${f.card||''} ${f.event||''}${f.status?' · '+f.status:''}`;
    ticker(String(f.t||'').replace('T',' ').slice(0,16)+' ET',lab,`${want} · update ${i%fr.length+1}/${fr.length} · ${f.seated_count||0} seated`);
    maybeBubble(prec,cast.slice(0,6)); i++; };
  step(); everyS(step);
}
window.thrydSay=say; window.thrydChoose=choose;
// ---------- UI
function setMode(m){if(m==='mirror')m='replay';if(m!=='live'&&m!=='replay'&&m!=='lovemap')m='live';
  MODE=m;Q.set('mode',m);history.replaceState(null,'','?'+Q.toString());
  document.querySelectorAll('#modes button[data-m]').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  $('pick').style.display=m==='replay'?'':'none';
  document.body.classList.remove('lovemap');stopLovemap();
  if(m==='lovemap'){bgSet=null;clearScene();document.body.classList.add('lovemap');startLovemap();return;}
  // keep a first scene already started (mlib pin or cold-first pack); wiping bgSet kills the 4s cut-wait cap
  if(!(m==='live'&&bgSet&&(Q.get('mlib')||(typeof libPin!=='undefined'&&libPin.pinned&&libPin.pinned())||viewUp))){ bgSet=null;clearScene(); }
  (m==='replay'?replay:live)();}
document.querySelectorAll('#modes button[data-m]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();libPin.clear();slideCycle.reset();slideCursor='';setMode(b.dataset.m);});
// CEREBRO removed from the projector (Jesuye 11-13 12:43 AM "you can remove cerebro now"); ?mode=cerebro opens LIVE.
// ---------- LOVEMAP
function stopLovemap(){const f=$('lmframe');if(f){f.src='about:blank';}const box=$('lovemap');if(box)box.setAttribute('aria-hidden','true');}
function startLovemap(){const md=$('mode'),rn=$('run');if(md)md.textContent='lovemap';if(rn)rn.textContent='map';
  const box=$('lovemap'),f=$('lmframe');if(box)box.setAttribute('aria-hidden','false');
  if(f)f.src='assets/lovemap.html?t='+Date.now();}

const _rp=$('rpause'); if(_rp)_rp.onclick=ev=>{ev.stopPropagation();if(!scEv.length&&!cmEv.length)return;scPaused=!scPaused;document.body.classList.toggle('cm-paused',scPaused);syncPauseBtn();if(!scPaused){if(scEv.length)sceneStep();cmPump();if(cmEv.length&&!cmBusy&&!cmQ.length)cmStep();}else{if(cmRestT){clearTimeout(cmRestT);cmRestT=null;}}};
$('pick').onclick=e=>e.stopPropagation();
$('pick').onchange=e=>{Q.set('run',e.target.value);history.replaceState(null,'','?'+Q.toString());reset();replay();};
const fs=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.();};
document.addEventListener('click',fs); document.addEventListener('keydown',e=>{if(e.key==='f'||e.key==='F')fs();});
let idleT;const wake=()=>{document.body.classList.remove('idle');clearTimeout(idleT);idleT=setTimeout(()=>document.body.classList.add('idle'),3000);};addEventListener('mousemove',wake);addEventListener('keydown',wake);wake();
addEventListener('resize',()=>{regionsKey='';});
(async()=>{
  try{media=await J('data/media.json');}catch(e){}
  try{LXTRA=(await J('data/live_extra.json')).sets||[];}catch(e){}
  POOL=livePool();
  if(MODE==='live'&&!Q.get('mlib')&&!bgSet) void bootColdFirst(null);
  await loadOmap(); await loadRGifs(); setTimeout(()=>{if(MODE==='live'&&NEWEST()&&!Q.get('mlib')&&!coldBooting&&!viewUp&&!bgSet){const nw=NEWEST();POOL=livePool();if(!slideCursor){poolI=Math.max(0,POOL.indexOf(nw));slideCursor=nw.dir||'';}backdrop(nw,true);}},2500); setInterval(async()=>{if(MODE==='live'){loadOmap();loadRGifs();try{const n=(await J('data/live_extra.json?t='+Date.now())).sets||[];LXTRA=n;POOL=livePool();/* new views join the pool for the next natural slide; never yank the current scene, drags, or tweet bubble */}catch(e){}}},60000);
  const ss=$('slide');if(ss){ss.value=String(SLIDE);ss.onclick=e=>e.stopPropagation();ss.onchange=e=>{SLIDE=+e.target.value;if(window.ThrydKeep)try{ThrydKeep.saveSettings({slide:SLIDE});}catch(err){}else try{localStorage.setItem('thryd_slide',SLIDE);}catch(err){}Q.set('slide',SLIDE);history.replaceState(null,'','?'+Q.toString());startSlide();};}
  const choice=window.ThrydKeep?ThrydKeep.stageChoice(Q.get('mlib'),ThrydKeep.settings().lastGif,Q.get('resume')==='1'):{id:Q.get('mlib')||null,why:Q.get('mlib')?'query':'live'}; /* 17 Nov 2026: the medium-id box, Resume and Reset buttons are gone (Jesuye 1:03 PM ET); ?mlib=<id> and ?resume=1 still restore a library GIF */ if(choice.id){ const hit=window.thrydLibrary&&thrydLibrary.show(choice.id); if(!hit){$('cap').textContent='library · not in inventory';}}
  const mu=$('mute'); if(mu){mu.addEventListener('click',()=>{if(!window.ThrydKeep)return; const off=String(mu.textContent||'').indexOf('off')>=0; try{ThrydKeep.saveSettings({mute:off?1:0});}catch(err){}});}
  try{(await J('assets/runs/media.json')).runs.forEach(r=>runMedia[r.run]=r.media);}catch(e){}
  try{localPrec=(await J('data/precisions.json')).map(p=>({line:p.line,src:p.src,move:p.move}));}catch(e){}
  try{const T=(await J('data/tweets_all.json')).map(p=>window.ThrydTweet?ThrydTweet.deckRow(p):{line:p.line,src:p.src,move:false});for(let i=T.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[T[i],T[j]]=[T[j],T[i]];}TDECK=T;TI=0;}catch(e){}
  await loadTimeline(); ensureSceneTimer(); setInterval(()=>{loadTimeline();},30000);
  await loadDrags(); ensureCmTimer(); setInterval(()=>{loadDrags();},60000);
  setInterval(()=>{pollNtfyDrags();},30000); setTimeout(()=>{pollNtfyDrags();},2500);
  setMode(MODE);
})();
// ---------- drag a chip onto a place heading -> <object>.setlocation(<place>) via data/drag.json endpoint
let DRAG=null,CLI=null; (async()=>{try{DRAG=await J('data/drag.json?t='+Date.now());}catch(e){}})();
(async()=>{try{CLI=window.CLI=await J('data/cli.json?t='+Date.now());}catch(e){}})();(async()=>{try{BACKUP=window.BACKUP=await J('data/cli_alt.json?t='+Date.now());}catch(e){}})();
function toast(msg,bad){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';document.body.appendChild(t);}
  t.textContent=msg;t.className=bad?'bad on':'on';clearTimeout(t._h);t._h=setTimeout(()=>t.className='',2600);}
window.thrydCtx=()=>({toast,DRAG,CLI,PFULL:typeof PFULL!=='undefined'?PFULL:{},lastM:typeof lastM!=='undefined'?lastM:null}); // prophecy module lives outside this scope
function setReg(id,r){if(!lastM)return;const nm=id.slice(2);(id[0]==='c'?lastM.chars:lastM.objs).forEach(x=>{if((x.name||x.label)===nm){x.region=r;if(x.off!==undefined)x.off=r!==lastM.here;}});
  if(!lastM.regions.includes(r))lastM.regions.push(r);place(lastM);}
function qaOn(){ return QA_MODE||!!(typeof window!=='undefined'&&window.__THRYD_QA); }
function qaLog(rec){
  const row=Object.assign({source:'qa', at:rec&&rec.at||new Date().toISOString()}, rec||{});
  row.source='qa';
  try{ const k='thryd_qa_log'; const a=JSON.parse(localStorage.getItem(k)||'[]'); a.push(row); localStorage.setItem(k, JSON.stringify(a.slice(-200))); }catch(e){}
  try{ window.__THRYD_QA_LOG=window.__THRYD_QA_LOG||[]; window.__THRYD_QA_LOG.push(row); }catch(e){}
  try{ console.info('[thryd-qa]', row); }catch(e){}
  try{ const u=window.__THRYD_QA_LOG_URL; if(u) fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(row)}).catch(()=>{}); }catch(e){}
  return row;
}
// prophecy / zoom IIFEs sit outside the main closure — they must use the window handle
window.thrydQA={on:qaOn, log:qaLog, file:'thryd_qa_log', field:'source'};
async function dragSend(body){
  if(qaOn()){ qaLog({kind:'dragSend', ...body, source:'qa'}); return {ok:true, qa:true, skipped:'customer-endpoint'}; }
  if(DRAG.transport!=='ntfy'){const r=await thrydNetFetch(DRAG.endpoint,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)});const j=await r.json().catch(()=>({}));return {status:r.status,...j};}
  const rid=Math.random().toString(36).slice(2,12), t0=Math.floor(Date.now()/1000)-5;
  const r=await thrydNetFetch(DRAG.endpoint,{method:'POST',body:JSON.stringify({...body,rid})});if(!r.ok)throw new Error('relay HTTP '+r.status);
  for(let i=0;i<20;i++){await new Promise(z=>setTimeout(z,1500));
    try{const tx=await (await (window.thrydNtfyGet||thrydNetFetch)(DRAG.reply+'/json?poll=1&since='+t0,8000)).text();
      for(const l of tx.split('\n')){if(!l)continue;let m;try{m=JSON.parse(l);m=JSON.parse(m.message||'{}');}catch(e){continue;}if(m.rid===rid)return m;}}catch(e){}}
  throw new Error('no reply from box (timeout)');}
async function dropTo(id,from,to,xy){
  if(!DRAG||!DRAG.endpoint){toast('drag endpoint not available',1);return;}
  const label=id.slice(2); PEND[id]={region:to,until:Date.now()+8*60e3}; setReg(id,to); toast(`moving ${label} → ${to}…`);
  try{MOVES.record({type:'setlocation',scene_kind:(xy&&typeof xy.x==='number')?'run_view':'chip',scene:(objLayer&&objLayer.dataset.key)||((document.getElementById('mcut')||{})._mid)||(bgSet&&(bgSet.medium_image_id||bgSet.dir))||null,cut:label,label,object_key:label,place:PFULL[to]||to,from_place:from?(PFULL[from]||from):null,to:xy&&typeof xy.x==='number'?{x:xy.x,y:xy.y}:null});}catch(e){}
  const tg=window.thrydTarget&&thrydTarget.make(label,PFULL[to]||to,{type:'chip',id,place:to,...(xy||{})});
  if(tg&&qaOn()) tg.source='qa';
  const body={key:DRAG.key,object:label,place:PFULL[to]||to,...(tg?{target:tg}:{}),...(qaOn()?{source:'qa'}:{})};
  if(xy&&typeof xy.x==='number'){body.x=xy.x;body.y=xy.y;}
  try{const j=await dragSend(body);if(!j.ok)throw new Error(j.error||('HTTP '+j.status));toast(`${label} → ${to} ✓`);pulse(label);noteLocalDrag(label,PFULL[to]||to,xy);}
  catch(e){delete PEND[id];setReg(id,from);toast(`couldn't move ${label}: ${e.message}`,1);}}
(function(){let d=null;
  const hit=(x,y)=>{document.body.classList.add('dragging');let el=null;try{el=document.elementFromPoint(x,y);}finally{document.body.classList.remove('dragging');}
    let h=el&&el.closest&&el.closest('.ph:not(.lib)');if(h)return h;
    const c=el&&el.closest&&el.closest('.chip:not(.ghost)');if(c&&c.dataset.reg)return $('map').querySelector(`[data-name="${CSS.escape(c.dataset.reg)}"]`);
    for(const q of $('map').querySelectorAll('.ph:not(.lib)')){const r=q.getBoundingClientRect();if(x>=r.left-10&&x<=r.right+10&&y>=r.top-12&&y<=r.bottom+12)return q;}return null;};
  const clr=()=>document.querySelectorAll('.ph.drop').forEach(h=>h.classList.remove('drop'));
  const start=dd=>{dd.on=true;const r=dd.c.getBoundingClientRect();dd.g=dd.c.cloneNode(true);dd.g.className=dd.c.className+' ghost lift';dd.g.classList.remove('pulse','sel');
    Object.assign(dd.g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',opacity:''});document.body.appendChild(dd.g);
    dd.c.classList.add('grabbed');document.body.classList.add('dragmode');if(navigator.vibrate)try{navigator.vibrate(15);}catch(e){}};
  const mv=(dd,x,y)=>{dd.g.style.transform=`translate(${x-dd.x}px,${y-dd.y}px) scale(1.12)`;clr();const h=hit(x,y);if(h)h.classList.add('drop');};
  const stop=dd=>{clearTimeout(dd.t);if(dd.g)dd.g.remove();dd.c.classList.remove('grabbed','lift');document.body.classList.remove('dragmode');clr();
    try{dd.c.releasePointerCapture(dd.pid);}catch(e){}};
  document.addEventListener('pointerdown',ev=>{const c=ev.target.closest&&ev.target.closest('.chip:not(.ghost)');if(!c||!c.dataset.id||d)return;
    if(ev.pointerType==='mouse'&&ev.button!==0)return;
    ev.preventDefault();
    d={c,x:ev.clientX,y:ev.clientY,lx:ev.clientX,ly:ev.clientY,on:false,id:c.dataset.id,from:c.dataset.reg,pid:ev.pointerId};
    try{c.setPointerCapture(ev.pointerId);}catch(e){}
    c.classList.add('lift');const dd=d;
    d.t=setTimeout(()=>{if(d===dd&&!dd.on){start(dd);mv(dd,dd.lx,dd.ly);}},ev.pointerType==='mouse'?9e9:280);},{passive:false});
  document.addEventListener('pointermove',ev=>{if(!d||ev.pointerId!==d.pid)return;d.lx=ev.clientX;d.ly=ev.clientY;
    const dx=ev.clientX-d.x,dy=ev.clientY-d.y;if(!d.on){if(dx*dx+dy*dy<36)return;start(d);}
    ev.preventDefault();mv(d,ev.clientX,ev.clientY);},{passive:false});
  const end=ev=>{if(!d||ev.pointerId!==d.pid)return;const dd=d;d=null;const was=dd.on;
    const x=ev.type==='pointercancel'?dd.lx:ev.clientX,y=ev.type==='pointercancel'?dd.ly:ev.clientY;
    const h=was&&hit(x,y);stop(dd);if(!was)return;dd.c._nodrag=Date.now();
    if(!h){toast('drop it on a place name',1);return;}
    if(h.dataset.name===dd.from){toast(`${dd.id.slice(2)} is already at ${h.dataset.name}`);return;}
    dropTo(dd.id,dd.from,h.dataset.name);};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('click',ev=>{const c=ev.target.closest&&ev.target.closest('.chip');if(c&&c._nodrag&&Date.now()-c._nodrag<600){ev.stopPropagation();ev.preventDefault();}},true);
  document.addEventListener('contextmenu',ev=>{if(ev.target.closest&&ev.target.closest('.chip'))ev.preventDefault();});
  document.addEventListener('selectstart',ev=>{if(ev.target.closest&&ev.target.closest('.chip'))ev.preventDefault();});
  document.addEventListener('dragstart',ev=>{if(ev.target.closest&&ev.target.closest('.chip'))ev.preventDefault();});})();


// ---------- autonomous motion (Jesuye 11-10: "make the objects naturally move themselves ... if they've been dragged, they should move using the established trajectory")
// undragged people: small eased drifts around home with random pauses; static props only keep their sway. Dragged: replay the recorded drag path
// (back to its start, pause, forward to the drop) or, with only a drop point, an arc home -> drop. Paused while dragging / Pause / cerebro / hidden tab;
// off for prefers-reduced-motion. Customer moves (cm-live / cm-fly / cm-out) own their box and are skipped.
const DPATH=(()=>{try{return JSON.parse(localStorage.getItem('thryd_dpath')||'{}');}catch(e){return {};}})();
function saveDPath(k,lab,path){if(!k||!path||path.length<2)return;DPATH[k+'|'+lab]=path;const ks=Object.keys(DPATH);if(ks.length>80)delete DPATH[ks[0]];try{localStorage.setItem('thryd_dpath',JSON.stringify(DPATH));}catch(e){}}
function thinPath(p,n){n=n||24;if(p.length<=n)return p.map(q=>[+q[0].toFixed(2),+q[1].toFixed(2)]);const o=[];for(let i=0;i<n;i++){const q=p[Math.round(i*(p.length-1)/(n-1))];o.push([+q[0].toFixed(2),+q[1].toFixed(2)]);}return o;}
const WS=new WeakMap();
const wPaused=()=>scPaused||document.hidden||document.body.classList.contains('dragmode')||document.body.classList.contains('cerebro')||document.body.classList.contains('lovemap');
const wOwned=b=>b.dataset.held==='1'||['lifting','cm-fly','cm-live','cm-out','visitor'].some(c=>b.classList.contains(c));
const wPerson=b=>(b.dataset.id||'').startsWith('c:')&&!/stall|sign|table|tray|cooler|stool|bench|shelter|door|street|window|lamp|board|umbrella|car|bus|danfo|wall|tree/i.test(b.dataset.label||'');
const wRoam=b=>!/stall|sign|table|shelter|door|street|window|board|wall|tree|gate|house|building|kiosk/i.test(b.dataset.label||'');
function wFace(b,dx){return; /* Jesuye 11-10: no sudden left/right flips; cut-outs keep the way they face */ const w=b.querySelector('.spw');if(!w||Math.abs(dx)<0.6||Math.random()>0.4)return;  // an occasional turn as it sets off
  const nf=b.dataset.flip==='1'?'':'1';b.dataset.flip=nf;w.style.scale=nf?'-1 1':'';}
// glide along points [[l,t],...] in layer %, total eased, ~pace %/s; holds while paused, aborts if something else takes the box
function wGlide(b,pts,pace){return new Promise(res=>{const L=b.parentNode;if(!L||pts.length<2){res(false);return;}
  const seg=[];let tot=0;for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(d);tot+=d;}
  if(tot<0.05){res(false);return;}const dur=Math.max(1600,tot/(pace||2.2)*1000);let el=0,last=performance.now();
  const step=now=>{if(!b.isConnected||b.parentNode!==objLayer||wOwned(b)){res(false);return;}
    const dt=now-last;last=now;if(!wPaused())el+=Math.min(dt,100);const u=CM_EASE(Math.min(1,el/dur));let want=u*tot,i=0;
    while(i<seg.length-1&&want>seg[i]){want-=seg[i];i++;}const f=seg[i]?Math.min(1,want/seg[i]):1;
    b.style.left=(pts[i][0]+(pts[i+1][0]-pts[i][0])*f).toFixed(3)+'%';b.style.top=(pts[i][1]+(pts[i+1][1]-pts[i][1])*f).toFixed(3)+'%';
    if(el>=dur){res(true);return;}requestAnimationFrame(step);};requestAnimationFrame(step);});}
function wArc(a,c,n){const o=[],dx=c[0]-a[0],dy=c[1]-a[1],len=Math.hypot(dx,dy)||1,bend=Math.min(6,len*.18)*(Math.random()<.5?-1:1);
  for(let i=0;i<=n;i++){const u=i/n,s=Math.sin(Math.PI*u)*bend;o.push([a[0]+dx*u-dy/len*s*.4,a[1]+dy*u+Math.abs(s)*-.35]);}return o;}
async function wMove(b){const st=WS.get(b)||{};st.busy=true;WS.set(b,st);const L=b.parentNode,k=L&&L.dataset.key,lab=b.dataset.label;
  const[hl,ht]=cmHome(b),bw=parseFloat(b.style.width)||1,bh=parseFloat(b.style.height)||1,cur=[parseFloat(b.style.left)||0,parseFloat(b.style.top)||0];
  const cl=(l,t)=>visClamp(L,l,Math.min(t,ht+0.5),bw,bh);let ok=false;
  try{if(b.dataset.dp){const drop=DPOS[k+'|'+lab]||cur,path=DPATH[k+'|'+lab];
      const vc=q=>visClamp(L,q[0],q[1],bw,bh),fwd=path&&path.length>=2?path.map(vc):wArc([hl,ht],drop,10).map(vc);fwd[fwd.length-1]=drop;
      const back=fwd.slice().reverse();back[0]=cur;wFace(b,back[back.length-1][0]-cur[0]);
      if(await wGlide(b,back,2.6)){await new Promise(z=>setTimeout(z,900+Math.random()*1800));if(!wOwned(b)){wFace(b,drop[0]-fwd[0][0]);ok=await wGlide(b,fwd,2.4);}}
    }else if(wRoam(b)){const away=Math.hypot(cur[0]-hl,cur[1]-ht),home=away>8&&Math.random()<0.25;
      // travel across the frame (Jesuye 11-10: move around the frame, not rock in place)
      const to=home?[hl,ht]:visClamp(L,4+Math.random()*(92-bw),ht+(Math.random()*5-3),bw,bh);
      wFace(b,to[0]-cur[0]);cmPatchAway(b,true);
      ok=await wGlide(b,[cur,[(cur[0]+to[0])/2,Math.min(cur[1],to[1])-0.6],to],(wPerson(b)?2.2:1.6)+Math.random()*1.2);
      if(ok&&window.thrydDrift)thrydDrift({kind:'wander',scene:k,scene_kind:'run_view',cut:lab,label:b.dataset.name||lab,object_id:b.dataset.sid||null,from:{x:+cur[0].toFixed(3),y:+cur[1].toFixed(3)},to:{x:+to[0].toFixed(3),y:+to[1].toFixed(3)}});
      if(home&&ok&&!wOwned(b)){b.style.left=hl+'%';b.style.top=ht+'%';cmPatchAway(b,false);}}
  }finally{st.busy=false;st.next=performance.now()+(b.dataset.dp?14000+Math.random()*16000:1500+Math.random()*4000);}return ok;}
setInterval(()=>{if(CM_REDUCED||!objLayer||wPaused())return;const now=performance.now();
  objLayer.querySelectorAll('.dob').forEach(b=>{if(wOwned(b))return;let st=WS.get(b);if(!st){st={next:now+1500+Math.random()*6000};WS.set(b,st);}
    if(st.busy||now<st.next)return;if(!b.dataset.dp&&!wRoam(b)){st.next=now+60000;return;}wMove(b);});},700);
window.thrydWander={paths:()=>DPATH,move:b=>wMove(b),state:b=>WS.get(b)};
// ---------- drag a person/object INSIDE the scene (cut-out layers from objects_map 'draggable') -> same setlocation path as chips
(function(){let d=null;
  const regOf=id=>{if(!lastM)return null;const nm=id.slice(2);const x=(id[0]==='c'?lastM.chars:lastM.objs).find(z=>(z.name||z.label)===nm);return x?x.region:null;};
  const hit=(x,y)=>{for(const q of $('map').querySelectorAll('.ph:not(.lib)')){const r=q.getBoundingClientRect();if(x>=r.left-10&&x<=r.right+10&&y>=r.top-12&&y<=r.bottom+12)return q;}
    const el=document.elementsFromPoint(x,y).find(e=>e.closest&&e.closest('.chip:not(.ghost)')&&!e.closest('.dob'));const c=el&&el.closest('.chip');
    return c&&c.dataset.reg?$('map').querySelector(`[data-name="${CSS.escape(c.dataset.reg)}"]`):null;};
  const clr=()=>document.querySelectorAll('.ph.drop').forEach(h=>h.classList.remove('drop'));
  const AC=new WeakMap();
  const opaque=(b,x,y)=>{const im=b.querySelector('img');if(!im||!im.naturalWidth)return true;const r=im.getBoundingClientRect();if(x<r.left||x>r.right||y<r.top||y>r.bottom)return false;
    let c=AC.get(im);if(!c){c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;try{c.getContext('2d',{willReadFrequently:true}).drawImage(im,0,0);}catch(e){return true;}AC.set(im,c);}
    try{const px=c.getContext('2d').getImageData(Math.floor((b.dataset.flip==='1'?(r.right-x):(x-r.left))/r.width*c.width),Math.floor((y-r.top)/r.height*c.height),1,1).data;return px[3]>40;}catch(e){return true;}};
  const pickDob=(x,y)=>{const u=[...new Set(document.elementsFromPoint(x,y).map(e=>e.closest&&e.closest('#objs:not(.gone) .dob')).filter(Boolean))];return u.find(b=>opaque(b,x,y))||null;};
  document.addEventListener('pointerdown',ev=>{const b0=ev.target.closest&&ev.target.closest('#objs:not(.gone) .dob');const pk=b0?pickDob(ev.clientX,ev.clientY):null;if(b0&&!pk&&window.thrydZoom&&thrydZoom.get().z>1)return; /* zoomed: transparent bbox area pans */const b=b0?(pk||b0):null;if(!b||d)return;if(ev.pointerType==='mouse'&&ev.button!==0)return;
    ev.preventDefault();ev.stopPropagation();window.thrydHold(60000);const r=b.getBoundingClientRect();
    b.dataset.held='1';d={b,pid:ev.pointerId,x:ev.clientX,y:ev.clientY,l0:parseFloat(b.style.left),t0:parseFloat(b.style.top),on:false,path:[[parseFloat(b.style.left),parseFloat(b.style.top)]],pt:0};try{b.setPointerCapture(ev.pointerId);}catch(e){}},{passive:false,capture:true});
  document.addEventListener('pointermove',ev=>{if(!d||ev.pointerId!==d.pid)return;const dx=ev.clientX-d.x,dy=ev.clientY-d.y;
    if(!d.on){if(dx*dx+dy*dy<25)return;d.on=true;d.b.classList.add('lifting','away');{const q=d.b.parentNode.querySelector(`.dpatch[data-label="${CSS.escape(d.b.dataset.label)}"]`);if(q)q.classList.add('away');}document.body.classList.add('dragmode');d.b.parentNode.appendChild(d.b);}
    ev.preventDefault();const L=d.b.parentNode.getBoundingClientRect();d.b.style.left=(d.l0+dx/L.width*100)+'%';d.b.style.top=(d.t0+dy/L.height*100)+'%';{const n=performance.now();if(n-d.pt>45&&d.path.length<400){d.pt=n;d.path.push([parseFloat(d.b.style.left),parseFloat(d.b.style.top)]);}}
    clr();const h=hit(ev.clientX,ev.clientY);if(h)h.classList.add('drop');},{passive:false});
  const end=ev=>{if(!d||ev.pointerId!==d.pid)return;const dd=d;d=null;try{dd.b.releasePointerCapture(dd.pid);}catch(e){}delete dd.b.dataset.held;
    dd.b.classList.remove('lifting');document.body.classList.remove('dragmode');clr();if(!dd.on){window.thrydHold(0);return;}
    window.thrydHold(30000);const Lp=dd.b.parentNode,k=Lp&&Lp.dataset.key;const[cl,ct]=visClamp(Lp,parseFloat(dd.b.style.left),parseFloat(dd.b.style.top),parseFloat(dd.b.style.width),parseFloat(dd.b.style.height));
    dd.b.style.left=cl+'%';dd.b.style.top=ct+'%';dd.b.dataset.dp='1';DPOS[k+'|'+dd.b.dataset.label]=[+cl.toFixed(3),+ct.toFixed(3)];dd.path.push([cl,ct]);const dpath=thinPath(dd.path.map(q=>visClamp(Lp,q[0],q[1],parseFloat(dd.b.style.width),parseFloat(dd.b.style.height))),24);saveDPath(k,dd.b.dataset.label,dpath);{const w=WS.get(dd.b);if(w)w.next=performance.now()+9000;}
    try{localStorage.setItem('thryd_dpos',JSON.stringify(DPOS));}catch(e){}
    const h=hit(ev.clientX,ev.clientY),id=dd.b.dataset.id,from=regOf(id);
    if(!h&&window.thrydMoves){try{thrydMoves.record({type:'move',scene_kind:'run_view',scene:k,cut:dd.b.dataset.label||'',label:dd.b.dataset.name||dd.b.dataset.label||'',object_id:dd.b.dataset.sid||null,object_key:dd.b.dataset.name||dd.b.dataset.label,from:{x:+(+dd.l0).toFixed(3),y:+(+dd.t0).toFixed(3)},to:{x:+cl.toFixed(3),y:+ct.toFixed(3)}});}catch(e){}}if(!h){toast('dropped in the scene — drop on a place name to move them');if(window.thrydTarget)thrydTarget.scene(dd.b,k,cl,ct,dpath);noteLocalDrag(dd.b.dataset.label,(window.thrydCtx&&thrydCtx().lastM&&thrydCtx().PFULL[thrydCtx().lastM.here])||'',{x:+cl.toFixed(3),y:+ct.toFixed(3)});return;}
    if(h.dataset.name===from){toast(`${id.slice(2)} is already at ${from}`);return;}
    dropTo(id,from,h.dataset.name,{x:+cl.toFixed(3),y:+ct.toFixed(3)});};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);})();
})();

// ---------- zoom/pan the whole canvas (#canvas: scene, GIFs, objects, tweet popups and overlays scale together). 0.5x-3x.
// Buttons zoom around the viewport centre. Drag-pan still works when zoomed in. Pointer math in thrydZoom.toScene / screenDelta
// converts client pixels into unscaled canvas space so object drags and taps stay lined up.
(function(){
  const MIN=0.5, MAX=3, STEP=1.2, ANIM='zoom-anim';
  const ADOPT_IDS={ 'stretchy-bg':1, vignette:1, stage:1, gstage:1, map:1, ents:1, bubble:1, prophs:1, gtweet:1, gmeth:1 };
  const ADOPT_CLASS=['grip','gprom','prophchip','prophcap'];
  const keepOut=el=>!el||el.id==='zoomui'||el.id==='bar'||el.id==='ticker'||el.id==='toast'||el.id==='sndgate'||el.id==='gundo'||el.id==='gpromq'||el.id==='user'||el.id==='cerebro'||el.id==='lovemap'||el.id==='uxhint'||el.id==='phone3310'||el.id==='mvcarry';
  function ensureCanvas(){
    let c=document.getElementById('canvas');
    if(!c){ c=document.createElement('div'); c.id='canvas'; document.body.insertBefore(c, document.body.firstChild); }
    ['stretchy-bg','vignette','stage','gstage','map','ents','bubble','prophs'].forEach(id=>{
      const el=document.getElementById(id); if(el&&el.parentNode!==c) c.appendChild(el);
    });
    return c;
  }
  const rootEl=ensureCanvas();
  rootEl.style.transformOrigin='0 0';
  let z=1,tx=0,ty=0;
  const clampZ=n=>Math.min(MAX,Math.max(MIN,+n||1));
  try{
    const k=window.ThrydKeep&&ThrydKeep.settings&&ThrydKeep.settings();
    const raw=(k&&k.zoom!=null)?k.zoom:(localStorage.getItem('thryd_zoom'));
    if(raw!=null&&raw!=='') z=clampZ(raw);
  }catch(e){}
  const size=()=>({W:rootEl.clientWidth||innerWidth||1, H:rootEl.clientHeight||innerHeight||1});
  const clamp=()=>{const {W,H}=size();
    if(z>=1){ tx=Math.min(0,Math.max(W-W*z,tx)); ty=Math.min(0,Math.max(H-H*z,ty)); }
    else { tx=(W-W*z)/2; ty=(H-H*z)/2; }
  };
  const label=()=>{const l=document.getElementById('zlvl'); if(l) l.textContent=z.toFixed(1)+'\u00d7';};
  const apply=()=>{clamp(); rootEl.style.transform=`translate(${tx}px,${ty}px) scale(${z})`; document.body.classList.toggle('zoomed',z>1); label();};
  const persist=()=>{try{ if(window.ThrydKeep) ThrydKeep.saveSettings({zoom:z}); else localStorage.setItem('thryd_zoom',String(z)); }catch(e){}};
  const anim=on=>{ if(on){ rootEl.classList.add(ANIM); } else { rootEl.classList.remove(ANIM); } };
  const sr=()=>({l:0,t:0});
  const zoomAt=(nz,cx,cy,opts)=>{
    nz=clampZ(nz); const {l,t}=sr(); const px=cx-l, py=cy-t;
    const sx=(px-tx)/z, sy=(py-ty)/z; z=nz; tx=px-sx*z; ty=py-sy*z;
    if(Math.abs(z-1)<1e-6){ z=1; tx=ty=0; }
    apply(); if(!opts||!opts.silent) persist();
  };
  const reset=(opts)=>{ z=1; tx=ty=0; apply(); if(!opts||!opts.silent) persist(); };
  const toScene=(x,y)=>{ const {l,t}=sr(); return [(x-l-tx)/z,(y-t-ty)/z]; };
  const screenDelta=(dx,dy)=>{ const s=z||1; return [dx/s, dy/s]; };
  window.thrydZoom={get:()=>({z,tx,ty}), reset, zoomAt, toScene, screenDelta, MIN, MAX, STEP, root:()=>rootEl};
  const adopt=el=>{
    if(!el||el===rootEl||el.parentNode===rootEl||keepOut(el)) return;
    if(el.id&&ADOPT_IDS[el.id]){ rootEl.appendChild(el); return; }
    if(el.classList&&ADOPT_CLASS.some(c=>el.classList.contains(c))) rootEl.appendChild(el);
  };
  const mo=new MutationObserver(muts=>{
    muts.forEach(m=>m.addedNodes.forEach(n=>{ if(n.nodeType===1) adopt(n); }));
  });
  mo.observe(document.body,{childList:true});
  document.body.querySelectorAll('#gtweet,#gmeth,.grip,.gprom,#stretchy-bg,#gstage').forEach(adopt);

  const onItem=t=>t&&t.closest&&t.closest('.chip,.gcut,.dob,.mcvisit,canvas.sprite,#objs,#mcut,#bar,#zoomui,#user,.ph,#sndgate,#toast,#gmeth,#gtweet,#gundo,#uxhint,#phone3310,#ticker,a,button,select,input,textarea,[role=dialog],[role=menu]');
  addEventListener('wheel',ev=>{const t=ev.target;if(t.closest&&t.closest('#bar,#zoomui,#user,select,#cerebro,#lovemap,#ticker'))return;ev.preventDefault();anim(false);zoomAt(z*Math.exp(-ev.deltaY*(ev.ctrlKey?0.01:0.0015)),ev.clientX,ev.clientY);},{passive:false});
  const P=new Map();let pan=null,pinch=null,moved=0,lastTap=0,lastXY=[0,0],nofs=0;
  document.addEventListener('pointerdown',ev=>{if(onItem(ev.target))return;if(ev.pointerType==='mouse'&&ev.button!==0)return;
    P.set(ev.pointerId,[ev.clientX,ev.clientY]);if(P.size===1)moved=0;
    if(P.size===2){const[a,b]=[...P.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,z0:z};pan=null;anim(false);}
    else if(P.size===1&&z>1){pan={x:ev.clientX,y:ev.clientY,tx,ty};}});
  document.addEventListener('pointermove',ev=>{if(!P.has(ev.pointerId))return;P.set(ev.pointerId,[ev.clientX,ev.clientY]);
    if(pinch&&P.size>=2){ev.preventDefault();const[a,b]=[...P.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);moved=1;zoomAt(pinch.z0*d/pinch.d,(a[0]+b[0])/2,(a[1]+b[1])/2);return;}
    if(pan){anim(false);const dx=ev.clientX-pan.x,dy=ev.clientY-pan.y;if(dx*dx+dy*dy>16){moved=1;document.body.classList.add('panning');}tx=pan.tx+dx;ty=pan.ty+dy;apply();}},{passive:false});
  const up=ev=>{if(!P.has(ev.pointerId))return;P.delete(ev.pointerId);
    if(P.size<2){if(pinch) persist(); pinch=null;}
    if(P.size===1&&z>1){const[a]=[...P.values()];pan={x:a[0],y:a[1],tx,ty};}else if(!P.size){pan=null;document.body.classList.remove('panning');}
    if(moved){nofs=Date.now();return;}
    if(ev.type==='pointerup'&&ev.pointerType!=='mouse'){const n=Date.now();if(n-lastTap<320&&Math.hypot(ev.clientX-lastXY[0],ev.clientY-lastXY[1])<40){anim(true);reset();lastTap=0;nofs=n;}else{lastTap=n;lastXY=[ev.clientX,ev.clientY];}}};
  document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
  ['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
  let tp=null;const td=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)||1;
  document.addEventListener('touchstart',e=>{if(e.touches.length===2&&!onItem(e.target)){tp={d:td(e.touches),z0:z};anim(false);e.preventDefault();}},{passive:false});
  document.addEventListener('touchmove',e=>{if(tp&&e.touches.length===2){e.preventDefault();if(pinch)return;const t=e.touches;moved=1;nofs=Date.now();zoomAt(tp.z0*td(t)/tp.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2);}},{passive:false});
  document.addEventListener('touchend',e=>{if(e.touches.length<2){if(tp) persist(); tp=null;}});
  document.addEventListener('dblclick',ev=>{if(onItem(ev.target))return;anim(true);reset();nofs=Date.now();});
  document.addEventListener('click',ev=>{if(nofs&&Date.now()-nofs<500)ev.stopImmediatePropagation();},true);
  const ui=document.createElement('div');ui.id='zoomui';ui.innerHTML='<button data-z="-" title="zoom out">\u2212</button><span id="zlvl" title="double-click to reset">1.0\u00d7</span><button data-z="+" title="zoom in">+</button><button data-z="0" title="reset zoom">\u27f2</button>';
  ui.addEventListener('click',ev=>{ev.stopPropagation();const b=ev.target.closest('button');if(!b)return;anim(true);
    const cx=innerWidth/2,cy=innerHeight/2;
    if(b.dataset.z==='0')reset();else zoomAt(z*(b.dataset.z==='+'?STEP:1/STEP),cx,cy);});
  ui.addEventListener('dblclick',ev=>{ev.stopPropagation(); if(ev.target&&ev.target.id==='zlvl'){anim(true);reset();}});
  document.body.appendChild(ui);
  addEventListener('resize',()=>{apply();});
  if(z!==1){ const {W,H}=size(); tx=(W-W*z)/2; ty=(H-H*z)/2; }
  apply();
})();

// ---------- prophecies (contract: Chief of Staff cd521af). Every drag = open-ended #thryd.miracle.target(assert(<object>.place == "<place>")).
// Page records drags + draws ghosts; ONLY state.miracles {open:[],fulfilled:[],error?} decides open/fulfilled. miracles.error -> show nothing.
(function(){const LS='thryd_targets',SEEN='thryd_targets_seen';
  const qaOn=()=>window.thrydQA&&window.thrydQA.on();
  const qaLog=rec=>window.thrydQA&&window.thrydQA.log(rec);
  const T=()=>{try{return JSON.parse(localStorage.getItem(LS)||'[]');}catch(e){return [];}};const save=a=>{try{localStorage.setItem(LS,JSON.stringify(a.slice(-60)));}catch(e){}};
  const seen=new Set((()=>{try{return JSON.parse(localStorage.getItem(SEEN)||'[]');}catch(e){return [];}})());
  const mark=k=>{seen.add(k);try{localStorage.setItem(SEEN,JSON.stringify([...seen].slice(-200)));}catch(e){}};
  let st=null,M={open:[],fulfilled:[],error:null};
  const n=x=>String(x||'').toLowerCase().replace(/^the\s+/,'').replace(/\s+/g,' ').trim();
  const toks=x=>n(x).split(/[\/,]| ~ /).map(s=>s.trim()).filter(Boolean);
  const objEq=(a,b)=>{a=n(a);b=n(b);if(!a||!b)return false;if(a===b)return true;const A=toks(a),B=toks(b);return A.some(x=>B.includes(x))||A.some(x=>b.startsWith(x+'/'))||B.some(x=>a.startsWith(x+'/'));};
  const plEq=(a,b)=>{a=n(a);b=n(b);return !!a&&!!b&&(a===b||a.includes(b)||b.includes(a));};
  const asrt=(o,p)=>`${o}.place == "${p}"`; const MT=(o,p)=>`#thryd.miracle.target(assert(${asrt(o,p)}))`;
  const labelOf=o=>{const L=(st&&st.objects||[]).map(x=>x.label).concat((st&&st.characters||[]).map(c=>c.name));return L.find(l=>objEq(l,o))||o;};
  const headFor=p=>[...document.querySelectorAll('#map .ph')].find(h=>plEq(h.dataset.name,p)||(window.thrydCtx&&plEq(thrydCtx().PFULL[h.dataset.name],p)));
  function make(label,place,ghost,near){const t={kind:'miracle.target',object:label,place,...(near?{near}:{}),assert:asrt(label,place),run:(st&&st.run)||(typeof CUR_RUN!=='undefined'?CUR_RUN:'')||'',j:(st&&st.current_card)||'',at:new Date().toISOString(),...(qaOn()?{source:'qa'}:{})};
    if(qaOn()){ qaLog({kind:'miracle.target', target:t, ghost, source:'qa'}); return t; }
    const a=T().filter(x=>!(objEq(x.object,label)&&x.status==='open'));a.push({...t,status:'open',ghost:{...ghost,label}});save(a);draw();setTimeout(()=>pchip(t,ghost),60);return t;}
  // contact on drop (Jesuye 11-10: drags are tracked foreshadows; the server adds them to <run>/foreshadows.json, foreshadow.py checks the story)
  // kiss = top 30% (heads) of both boxes overlap; touch = boxes overlap; next to = no overlap, gap < 6% of the scene width
  function contact(b,L){const R=b.getBoundingClientRect(),LR=L.getBoundingClientRect(),hd=r=>({l:r.left,r:r.right,t:r.top,b:r.top+(r.bottom-r.top)*.3});
    const ov=(a,c)=>Math.max(0,Math.min(a.r,c.r)-Math.max(a.l,c.l))*Math.max(0,Math.min(a.b,c.b)-Math.max(a.t,c.t));const box=r=>({l:r.left,r:r.right,t:r.top,b:r.bottom});
    const A=(R.right-R.left)*(R.bottom-R.top)||1;let best=null;
    L.querySelectorAll('.ob:not(.dpatch)').forEach(o=>{if(o===b||o.classList.contains('visitor'))return;const r=o.getBoundingClientRect(),B=(r.right-r.left)*(r.bottom-r.top)||1;
      const v=ov(box(R),box(r)),h=ov(hd(R),hd(r)),hmin=Math.min(A,B)*.3,gap=Math.max(0,Math.max(R.left,r.left)-Math.min(R.right,r.right),Math.max(R.top,r.top)-Math.min(R.bottom,r.bottom))/(LR.width||1);
      const c={with:o.dataset.name||o.dataset.label,with_cut:o.dataset.label,overlap:+(v/Math.min(A,B)).toFixed(3),head_overlap:+(h/hmin).toFixed(3),gap:+gap.toFixed(3)};
      c.kind=c.head_overlap>=.05?'kiss':v>0?'touch':gap<.06?'next to':null;const sc=(c.kind==='kiss'?3:c.kind==='touch'?2:c.kind?1:0)+c.overlap+c.head_overlap-c.gap;
      if(c.kind&&(!best||sc>best._s))best={...c,_s:sc};});if(best)delete best._s;return best;}
  async function scene(b,k,cl,ct,path){const label=b.dataset.label,name=b.dataset.name||label,L=b.parentNode;const ct0=contact(b,L);
    const C=window.thrydCtx?thrydCtx():{};const place=(st&&st.current_place)||(C.lastM&&C.PFULL[C.lastM.here])||'';
    const near=ct0?(ct0.kind==='next to'?'next to ':ct0.kind==='kiss'?'lips to ':'on top of ')+ct0.with:null;
    const t=make(name,place,{type:'sprite',key:k,left:cl,top:ct,w:b.style.width,h:b.style.height,src:(b.querySelector('.sp')||{}).src||''},near);
    const scard=(/_(j\d+)$/.exec(k||'')||[])[1]||'';
    try{const rec={key:(C.DRAG&&C.DRAG.key)||'',object:name,cut:label,place,x:+(+cl).toFixed(3),y:+(+ct).toFixed(3),
      w:parseFloat(b.style.width)||0,h:parseFloat(b.style.height)||0,scene:String(k||'').slice(0,160),scene_card:scard,contact:ct0,path:Array.isArray(path)?path.slice(0,24):undefined,target:t,rid:Math.random().toString(36).slice(2,12)};
      if(qaOn()){ rec.source='qa'; if(t) t.source='qa'; qaLog({kind:'projector-drag', ...rec}); }
      else { const DG=C.DRAG; if(DG&&DG.endpoint) thrydNetFetch(DG.endpoint,{method:'POST',body:JSON.stringify(rec)}).catch(()=>{}); }
    }catch(e){}
    if(C.toast)C.toast(ct0&&b.dataset.name&&ct0.with!==ct0.with_cut?`👁 tracking: ${name} ↔ ${ct0.with} · ${ct0.kind} (logged only if the story does it)`:'drag saved: '+name+(near?' · '+near:''));}
  async function copy(x){try{await navigator.clipboard.writeText(x);return true;}catch(e){const ta=document.createElement('textarea');ta.value=x;ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch(e2){}ta.remove();return ok;}}
  function pchip(t,g){document.querySelectorAll('.prophchip').forEach(x=>x.remove());const txt=MT(t.object,t.place);const c=document.createElement('button');c.className='prophchip';c.textContent='🔮 prophesy';c.title=txt;c.dataset.text=txt;
    let r=null;if(g.type==='sprite'){const L=document.getElementById('objs');const b=L&&L.querySelector(`.dob[data-label="${CSS.escape(g.label||t.object)}"]`);r=b&&b.getBoundingClientRect();}else{const h=headFor(t.place);r=h&&h.getBoundingClientRect();}
    r=r||{left:innerWidth/2,bottom:innerHeight/2};c.style.left=Math.min(innerWidth-130,Math.max(4,r.left))+'px';c.style.top=Math.min(innerHeight-40,r.bottom+28)+'px';
    ['pointerdown','pointerup','click','dblclick'].forEach(ev=>c.addEventListener(ev,e=>e.stopPropagation()));
    c.addEventListener('click',async()=>{const ok=await copy(txt);c.textContent=ok?'copied — paste in [[nh]]':'copy failed — '+txt;c.classList.add('ok');clearTimeout(c._h);c._h=setTimeout(()=>c.remove(),2500);});
    document.body.appendChild(c);setTimeout(()=>{if(!c.classList.contains('ok'))c.remove();},45000);}
  const lay=()=>{let g=document.getElementById('prophs');if(!g){g=document.createElement('div');g.id='prophs';document.body.appendChild(g);}return g;};
  // ghost spec: {gid, object, place, ghost?}; sprite ghosts sit where dropped (same scene key), others sit under the place heading
  function ghostEl(s){const g=s.ghost||{};let e=document.querySelector(`[data-proph="${CSS.escape(s.gid)}"]`);
    if(g.type==='sprite'){const L=document.getElementById('objs');if(L&&L.dataset.key===g.key){
      if(!e||e.parentNode!==L){if(e)e.remove();e=document.createElement('div');e.className='proph sprite';e.dataset.proph=s.gid;if(g.src){const im=new Image();im.src=g.src;im.alt='';e.appendChild(im);}L.appendChild(e);}
      Object.assign(e.style,{left:g.left+'%',top:g.top+'%',width:g.w,height:g.h});return e;}if(e&&e.classList.contains('sprite')){e.remove();e=null;}}
    const h=headFor(s.place);if(!h){if(e)e.remove();return null;}
    if(!e){e=document.createElement('div');e.className='proph chip';e.dataset.proph=s.gid;e.textContent=labelOf(s.object);lay().appendChild(e);}
    const r=h.getBoundingClientRect();Object.assign(e.style,{left:r.left+'px',top:(r.bottom+4)+'px'});return e;}
  const localFor=(o,p)=>T().find(t=>t.status==='open'&&objEq(t.object,o)&&plEq(t.place,p));
  function specs(){if(M.error)return [];const out=[];
    (M.open||[]).forEach(m=>{const l=localFor(m.object,m.place);out.push({gid:'m:'+(m.id||m.object+'|'+m.place),object:m.object,place:m.place,ghost:l&&l.ghost});});
    T().forEach(t=>{if(t.status!=='open')return;if((M.open||[]).some(m=>objEq(m.object,t.object)&&plEq(m.place,t.place)))return;
      if((M.fulfilled||[]).some(m=>objEq(m.object,t.object)&&plEq(m.place,t.place)))return;out.push({gid:'l:'+t.at,object:t.object,place:t.place,ghost:t.ghost});});return out;}
  function draw(){const S=specs(),ids=new Set(S.map(s=>s.gid));document.querySelectorAll('[data-proph]').forEach(e=>{if(!ids.has(e.dataset.proph)&&!e.classList.contains('done'))e.remove();});S.forEach(ghostEl);}
  function fulfil(m){const l=T().find(t=>objEq(t.object,m.object)&&plEq(t.place,m.place));const gid=[...document.querySelectorAll('[data-proph]')].map(e=>e.dataset.proph).find(g=>g==='m:'+(m.id||m.object+'|'+m.place)||(l&&g==='l:'+l.at));
    const s={gid:gid||'f:'+(m.id||m.object),object:m.object,place:m.place,ghost:l&&l.ghost};let e=ghostEl(s);
    if(!e){e=document.createElement('div');e.className='proph chip';e.dataset.proph=s.gid;e.textContent=labelOf(m.object);e.style.cssText='left:46%;top:40%';lay().appendChild(e);}
    e.classList.add('done');const c=document.createElement('div');c.className='prophcap';c.textContent='✨ prophecy fulfilled: '+asrt(labelOf(m.object),m.place);lay().appendChild(c);
    setTimeout(()=>{e.classList.add('fade');c.classList.add('fade');},4200);setTimeout(()=>{e.remove();c.remove();},5600);
    if(l){const a=T();a.forEach(t=>{if(t.at===l.at)t.status='fulfilled';});save(a);}}
  function fromState(s){if(!s)return;st=s;try{window.thrydFS&&thrydFS(s);}catch(e){}const mi=s.miracles;
    M=mi&&typeof mi==='object'&&!Array.isArray(mi)?{open:Array.isArray(mi.open)?mi.open:[],fulfilled:Array.isArray(mi.fulfilled)?mi.fulfilled:[],error:mi.error||null}:{open:[],fulfilled:[],error:null};
    if(M.error){document.querySelectorAll('[data-proph],.prophcap').forEach(e=>e.remove());return;}
    M.fulfilled.forEach(m=>{const k=m.id||(m.object+'|'+m.place+'|'+(m.fulfilled_card||''));if(seen.has(k))return;mark(k);fulfil(m);});draw();}
  window.thrydTarget={make,scene,fromState,list:T,text:MT,state:()=>M};
  const poll=async()=>{try{fromState(await LIVE_STATE());}catch(e){}draw();};
  poll();setInterval(poll,20000);setInterval(draw,1200);addEventListener('resize',draw);})();

// ---------- foreshadows (read-only view of <run>/foreshadows.json; foreshadow.py alone decides paid_off). Open = faint pin where it was dragged
// (or a faint 'watching' line when no drop spot is known); paid_off = one gold highlight + the posted line that matched, once per entry.
(function(){const SEEN='thryd_fs_seen';let F={open:[],paid_off:[]};
  const seen=new Set((()=>{try{return JSON.parse(localStorage.getItem(SEEN)||'[]');}catch(e){return [];}})());
  const mark=k=>{seen.add(k);try{localStorage.setItem(SEEN,JSON.stringify([...seen].slice(-200)));}catch(e){}};
  const kind=f=>(f.drop&&f.drop.contact&&f.drop.contact.kind)||((f.words||[]).some(w=>/^kiss/.test(w))?'kiss':(f.words||[]).some(w=>/hug|embrac/.test(w))?'touch':'next to');
  const txt=f=>`${(f.actors||[]).join(' ↔ ')} · ${kind(f)}`;
  const lay=()=>{let g=document.getElementById('prophs');if(!g){g=document.createElement('div');g.id='prophs';document.body.appendChild(g);}return g;};
  function pin(f){const d=f.drop,L=document.getElementById('objs');let e=document.querySelector(`[data-fs="${CSS.escape(f.id)}"]`);
    if(!d||!L||L.dataset.key!==d.scene){if(e&&!e.classList.contains('done'))e.remove();return null;}
    if(!e||e.parentNode!==L){if(e)e.remove();e=document.createElement('div');e.className='fspin';e.dataset.fs=f.id;const t=document.createElement('span');t.textContent='👁 '+txt(f);e.appendChild(t);L.appendChild(e);}
    Object.assign(e.style,{left:((+d.x||0)+(+d.w||0)/2)+'%',top:((+d.y||0)+(+d.h||0)*.12)+'%'});return e;}
  function line(){let w=document.getElementById('fswatch');const o=(F.open||[]).filter(f=>!(f.drop&&document.querySelector(`[data-fs="${CSS.escape(f.id)}"]`)));
    if(!o.length){if(w)w.remove();return;}if(!w){w=document.createElement('div');w.id='fswatch';lay().appendChild(w);}
    const t='👁 watching: '+o.map(txt).join(' · ');if(w.textContent!==t)w.textContent=t;w.title='tracked from projector drags; logged only if the agenda writes it';}
  function paid(f){let e=pin(f);if(e)e.classList.add('done');const c=document.createElement('div');c.className='prophcap';
    c.textContent=`✨ came true${f.card?' · '+f.card:''}: `+(f.evidence?`“${f.evidence}”`:txt(f));lay().appendChild(c);
    setTimeout(()=>{c.classList.add('fade');if(e)e.classList.add('fade');},6000);setTimeout(()=>{c.remove();if(e)e.remove();},7400);}
  function draw(){(F.open||[]).forEach(pin);const ids=new Set((F.open||[]).map(f=>f.id));document.querySelectorAll('[data-fs]').forEach(e=>{if(!ids.has(e.dataset.fs)&&!e.classList.contains('done'))e.remove();});line();}
  window.thrydFS=s=>{const x=s&&s.foreshadows;F=x&&!x.error?{open:Array.isArray(x.open)?x.open:[],paid_off:Array.isArray(x.paid_off)?x.paid_off:[]}:{open:[],paid_off:[]};
    F.paid_off.forEach(f=>{const k=s.run+'|'+f.id;if(seen.has(k))return;mark(k);paid(f);});draw();};
  window.thrydFSstate=()=>F;setInterval(draw,1500);})();

// v797 songs in play (Jesuye 30 Dec 2026 12:51 PM EST: "everything should be dynamic. his discography is the reality (canvas)
// we are painting on"). data/songs_in_play.json (thryd-db/songs_in_play_export.py) carries the dynamic blend from each run's
// song_world.json. The displayed agenda's current room shows that blend; the room key (data-name) stays unchanged.
// An agenda without songs in play keeps its original room label.
(function songsInPlayRoom(){
  let DOC=null,styled=false;
  const saved=new WeakMap();
  function current(){
    if(!DOC||!DOC.runs||typeof DOC.runs!=='object')return null;
    let run=null;
    try{run=typeof CUR_RUN!=='undefined'?CUR_RUN:null;}catch(x){}
    if(!run){try{run=new URLSearchParams(location.search).get('run');}catch(x){}}
    if(!run)run=DOC.active_run||null;
    const e=run&&Object.prototype.hasOwnProperty.call(DOC.runs,run)?DOC.runs[run]:null;
    return e&&Array.isArray(e.songs)&&e.songs.some(s=>s&&s.title)?e:null;
  }
  function storyLabel(e,s){
    const title=String(s.title), stories=e&&e.stories;
    if(!stories||typeof stories!=='object'||!Object.prototype.hasOwnProperty.call(stories,title))return title;
    const st=stories[title], l=st&&typeof st.label==='string'?st.label.split(/\s+/).filter(Boolean).join(' '):'';
    return l?title+' · '+l:title;
  }
  function restore(h){
    const o=saved.get(h);if(!o)return;
    h.classList.remove('sip-song','sip-story');
    if(h.textContent===o.label)h.textContent=o.text;
    if(o.hadTitle)h.title=o.title;else h.removeAttribute('title');
    saved.delete(h);
  }
  function paint(){try{
    const map=document.getElementById('map');if(!map)return;
    const e=current(),target=e?map.querySelector('.ph.here:not(.lib)'):null;
    map.querySelectorAll('.ph').forEach(h=>{if(h!==target&&saved.has(h))restore(h);});
    if(!e||!target)return;
    const songs=e.songs.filter(s=>s&&s.title);
    const plain=songs.map(s=>String(s.title)).join(' × ').toLowerCase(); const label=songs.map(s=>storyLabel(e,s)).join(' × ').toLowerCase();
    if(!styled){
      styled=true;const css=document.createElement('style');
      css.textContent='.ph.sip-song{text-transform:lowercase!important;letter-spacing:.025em;font-style:italic;white-space:normal;overflow:visible;line-height:1.2;font-size:clamp(11px,1.35vh,14px)!important;width:min(280px,42vw)!important;opacity:.88;z-index:4}.ph.r.sip-song{left:auto!important;right:1vw}@media(max-width:600px){.ph.sip-song,.ph.r.sip-song{font-size:11px!important;right:auto!important;top:99px!important;left:16%!important;width:54vw!important;text-align:center;background:rgba(255,255,255,.48);backdrop-filter:blur(3px);border:0;border-radius:8px;padding:3px 7px;box-sizing:border-box;color:#34291f;opacity:.95}}@media(max-width:600px){#map .ph.sip-song.sip-story,#map .ph.r.sip-song.sip-story{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;left:8px!important;right:auto!important;width:calc(70vw - 12px)!important;max-width:calc(70vw - 12px)!important;white-space:normal!important;overflow:hidden!important;text-overflow:ellipsis!important;overflow-wrap:anywhere;text-align:left;transition:none}}';
      document.head.appendChild(css);
    }
    if(!saved.has(target))saved.set(target,{text:target.textContent,title:target.title,hadTitle:target.hasAttribute('title'),label});
    const o=saved.get(target);
    if(target.textContent!==label){
      if(target.textContent!==o.label)o.text=target.textContent;
      target.textContent=label;
    }
    o.label=label;
    if(target.classList.contains('sip-story')!==(label!==plain))target.classList.toggle('sip-story',label!==plain);
    if(!target.classList.contains('sip-song'))target.classList.add('sip-song');
    const title=o.text+'\n'+songs.map(s=>[s.title,s.album,s.year].filter(v=>v!==null&&v!==undefined&&v!=='').join(' · ')).join('\n')+(label!==plain?String.fromCharCode(10)+label:'');
    if(target.title!==title)target.title=title;
  }catch(x){}}
  let loading=false;
  async function load(){
    if(loading)return;loading=true;
    try{
      const r=await fetch('data/songs_in_play.json?t='+Date.now(),{cache:'no-store'});
      if(r.ok)DOC=await r.json();else if(r.status===404)DOC=null;
    }catch(x){}
    finally{loading=false;paint();}
  }
  window.thrydSongsInPlay={paint,load,current};
  load();setInterval(load,15000);
  const start=()=>{
    const map=document.getElementById('map');
    if(map&&window.MutationObserver)new MutationObserver(()=>paint()).observe(map,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});
    paint();
  };
  setInterval(paint,2000);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
