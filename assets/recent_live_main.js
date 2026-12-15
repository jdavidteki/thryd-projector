/* v728: recent live views projected onto the main view (Jesuye 15 Dec 2026 7:47 AM ET, staffroom:
   "project recently live views to main view and video card on the side").
   The stage shows live views only as cut-outs (17 Nov rule), so a recent live view whose cut found little foreground
   (e.g. run-78af48 j13: two small pieces) was barely visible on the main view. This layer projects the whole recent
   live view GIF onto the main view, behind the stage cut-outs (#gstage stays transparent over the stretchy field):
   the newest staged live view of the current agenda (data/live_views.json active_run) first, and stays on as the main visual. A newly published view jumps on at the next poll.
   Source: data/live_views.json (published by the cmd loop after every export_live_views.py run), so newly generated
   views flow in with no code change. Skips stage:false and alternates. ?recentlive=0 turns it off. */
(function(){
  if(window.__thrydRecentLiveMain) return; window.__thrydRecentLiveMain=1;
  if(/(?:^|[?&])recentlive=0(?:&|$)/.test(location.search)) return;
  var RECENT_N=6, HOLD_MS=14000, POLL_MS=30000;
  var css=document.createElement('style');
  css.textContent='#recentlive{position:fixed;left:50%;top:47%;transform:translate(-50%,-50%);width:min(70vw,118vh);aspect-ratio:16/9;'+  
    'z-index:0;pointer-events:none;opacity:0;transition:opacity 1.6s ease;-webkit-mask-image:radial-gradient(ellipse 62% 62% at 50% 50%,#000 62%,transparent 100%);'+  
    'mask-image:radial-gradient(ellipse 62% 62% at 50% 50%,#000 62%,transparent 100%)}'+  
    '#recentlive.on{opacity:.92}'+
    '#recentlive img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.4s ease}'+
    '#recentlive img.on{opacity:1}'+
    '#recentlive .rl{position:absolute;left:50%;bottom:7%;transform:translateX(-50%);font:600 12px/1.2 system-ui,-apple-system,sans-serif;color:#fff;background:#0009;padding:3px 8px;border-radius:6px;white-space:nowrap;opacity:.85}'+
    'body.stage-replay #recentlive,body.cerebro #recentlive,body.lovemap #recentlive{display:none}'+
    '@media (max-width:640px){#recentlive{width:94vw;top:42%}#recentlive .rl{font-size:10px}}';
  document.head.appendChild(css);

  var box=document.createElement('div'); box.id='recentlive'; box.setAttribute('aria-hidden','true');
  var imgs=[document.createElement('img'),document.createElement('img')], front=0;
  imgs.forEach(function(im){ im.alt=''; im.decoding='async'; box.appendChild(im); });
  var lab=document.createElement('span'); lab.className='rl'; box.appendChild(lab);
  var list=[], idx=0, curId='', newestId='', lastStep=0;

  function mount(){
    if(box.parentNode) return;
    var g=document.getElementById('gstage');
    if(g) g.insertBefore(box, g.firstChild); else document.body.appendChild(box);
  }
  function vid(v){ return v.id || ('live:'+v.run+':'+v.card); }
  function pick(d){
    var run=d.active_run, all=(d.views||[]).filter(function(v){ return v && v.stage!==false && !v.alternate && /^https?:/.test(v.url||'') && /^j\d+$/.test(String(v.card||'')); });
    all.sort(function(a,b){ return (b.mtime||0)-(a.mtime||0); });
    var seen={}, out=[];
    function add(v){ var k=vid(v); if(!seen[k]){ seen[k]=1; out.push(v); } }
    all.filter(function(v){ return run && v.run===run; }).forEach(add);
    all.forEach(add);
    return out.slice(0, RECENT_N);
  }
  function show(v){
    if(!v) return;
    mount();
    var id=vid(v);
    if(id===curId && imgs[front].getAttribute('src')===v.url){ box.classList.add('on'); return; }
    var next=imgs[1-front], prev=imgs[front];
    var go=function(){ next.classList.add('on'); prev.classList.remove('on'); front=1-front; box.classList.add('on'); };
    next.onload=go;
    next.onerror=function(){ /* broken media: skip to the next recent view */ list=list.filter(function(x){ return vid(x)!==id; }); if(list.length) step(true); else box.classList.remove('on'); };
    if(next.getAttribute('src')!==v.url) next.setAttribute('src', v.url); else if(next.complete && next.naturalWidth) go();
    curId=id;
    lab.textContent='\ud83c\udfa5 '+(v.card||'')+' \u00b7 '+(v.run||'');
    box.dataset.id=id; box.dataset.url=v.url;
  }
  function step(force){
    if(!list.length) return;
    if(!force && document.hidden) return;
    idx=(idx+1)%list.length;
    show(list[idx]); lastStep=Date.now();
  }
  function load(){
    fetch('data/live_views.json?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).then(function(d){
      if(!d || !Array.isArray(d.views)) return;
      var nl=pick(d); if(!nl.length) return;
      var nid=vid(nl[0]);
      list=nl;
      if(!curId || nid!==newestId){ newestId=nid; idx=0; show(list[0]); lastStep=Date.now(); }
      else { var at=list.map(vid).indexOf(curId); idx=at<0?0:at; }
    }).catch(function(){});
  }
  function start(){ load(); setInterval(load, POLL_MS); /* lvmain 15 Dec 2026: no idle cycling; the newest live view of the current agenda stays the main visual (older recent views live in the side column and video card). */ }
  if(document.body) start(); else addEventListener('DOMContentLoaded', start);
  window.thrydRecentLiveMain={el:box, list:function(){ return list.map(vid); }, current:function(){ return {id:curId, url:box.dataset.url||'', on:box.classList.contains('on'), parent:box.parentNode&&box.parentNode.id}; }, next:function(){ step(true); }, reload:load};
})();
