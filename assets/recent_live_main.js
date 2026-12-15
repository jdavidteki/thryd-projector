/* v730: the newest live view of the CURRENT agenda is the main view, crisp and moving (Jesuye 15 Dec 2026 7:47 AM ET, staffroom:
   "project recently live views to main view and video card on the side"; 8:43 AM "fix it!!!" with a phone screenshot).
   v728/v729 put the GIF at z-index 0 inside #gstage, behind every stage cut-out, at .92 opacity under a radial mask that faded it
   into the white stage, so on phones it read as a dull washed-out backdrop buried under the clutter.
   v731: z 5 (over the quote/tweet bubble, which floated over the screen's corner; still under the side cards z 12 and job card).
   v730: the view is its own framed screen above the stage (#recentlive, z 3 after #canvas: over the stage, under the ticker, the side cards
   and the job card), fitted into the free space between the left chips and the right card column and above the ticker, so it
   never overlaps the side cards on a short phone screen. Full opacity, no fade mask, a little contrast/saturation, and a slow
   drift so even a low-motion GIF visibly moves. Current agenda = data/live_time.json run (fallback live_views.json active_run);
   its newest staged live view is shown and labelled with the job it came from and the job the agenda is on now.
   A newly published view jumps on at the next poll. Source: data/live_views.json (append-only, published by the cmd loop).
   ?recentlive=0 turns it off; ?recentlive=back puts it back behind the stage cut-outs (v729 placement). */
(function(){
  if(window.__thrydRecentLiveMain) return; window.__thrydRecentLiveMain=1;
  /* v732 (Jesuye 15 Dec 2026 5:25 PM ET, staffroom: "we break the image into objects and decorate the projector with them. then we take the original gif and place it as one of the sources in the video card on the side"):
     OFF by default. The whole GIF is never a framed screen or backdrop on the main view; stage.js shows each live view as cut-outs and
     video_card.js plays the original GIF in its rotation. Only ?recentlive=1 (or =back) turns this debug view on. */
  if(!/(?:^|[?&])recentlive=(?:1|back)(?:&|$)/.test(location.search)) return;
  var BACK=/(?:^|[?&])recentlive=back(?:&|$)/.test(location.search);
  var RECENT_N=6, POLL_MS=30000;
  var css=document.createElement('style');
  css.textContent='#recentlive{position:fixed;left:50%;top:46%;width:60vw;height:33.75vw;transform:translate(-50%,-50%);z-index:'+(BACK?0:5)+';pointer-events:none;'+
    'opacity:0;transition:opacity .8s ease;border-radius:12px;overflow:hidden;background:#111;box-shadow:0 10px 34px #000a,0 0 0 2px #fff;}'+
    '#recentlive.placed{transform:none}'+
    '#recentlive.on{opacity:1}'+
    /* v731: object-fit contain and no zoom/drift, so the whole live view is shown (v730 cover + 1.02-1.08 drift cropped the edges) */
    '#recentlive img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .9s ease;'+
    'filter:contrast(1.08) saturate(1.22) brightness(1.02);image-rendering:auto}'+
    '#recentlive img.on{opacity:1}'+
    '@media (prefers-reduced-motion:reduce){#recentlive img{animation:none}}'+
    '#recentlive .rl{position:absolute;left:8px;top:8px;font:700 12px/1.2 system-ui,-apple-system,sans-serif;color:#fff;background:#000b;padding:3px 8px;border-radius:6px;white-space:nowrap;z-index:2}'+
    '#recentlive .rl b{color:#ff5a5a;margin-right:4px}'+
    'body.stage-replay #recentlive,body.cerebro #recentlive,body.lovemap #recentlive{display:none}'+
    '@media (max-height:520px){#recentlive{border-radius:9px}#recentlive .rl{font-size:10px;left:6px;top:6px;padding:2px 6px}}';
  document.head.appendChild(css);

  var box=document.createElement('div'); box.id='recentlive'; box.setAttribute('aria-hidden','true');
  var imgs=[document.createElement('img'),document.createElement('img')], front=0;
  imgs.forEach(function(im){ im.alt=''; im.decoding='async'; box.appendChild(im); });
  var lab=document.createElement('span'); lab.className='rl'; box.appendChild(lab);
  var list=[], idx=0, curId='', newestId='', curRun='', curJob='';

  function mount(){
    if(box.parentNode) return;
    if(BACK){ var g=document.getElementById('gstage'); if(g){ g.insertBefore(box, g.firstChild); return; } }
    document.body.appendChild(box);
  }
  function rect(id){ var e=document.getElementById(id); if(!e||e.hidden||!e.getBoundingClientRect) return null; var cs=getComputedStyle(e); if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0) return null; var r=e.getBoundingClientRect(); return r.width&&r.height?r:null; }
  /* fit a 16:9 screen into the free area: right of the left chips, left of the right card column, under the header, over the ticker */
  function place(){
    if(BACK||!box.parentNode) return;
    var W=innerWidth||1024, H=innerHeight||600, short=H<=560;
    var L=Math.round(W*(short?0.13:0.12)), R=W-Math.round(W*0.12);
    ['storycard','videocard','crowdcard','livecards'].forEach(function(id){ var r=rect(id); if(!r || r.top>=H*0.8) return;
      if(r.left>W*0.55) R=Math.min(R, r.left-10); else if(r.right<W*0.45) L=Math.max(L, Math.round(r.right+10)); /* v731: a side column dragged to the left */ });
    var T=short?40:Math.max(56, Math.round(H*0.08)), B=H-(short?30:40);
    var tk=rect('ticker'); if(tk && tk.top>H*0.5) B=Math.min(B, tk.top-8);
    var aw=Math.max(160,R-L), ah=Math.max(90,B-T);
    var w=Math.min(aw, ah*16/9, W*0.7), h=w*9/16;
    var x=L+(aw-w)/2, y=T+(ah-h)/2;
    box.classList.add('placed');
    box.style.left=Math.round(x)+'px'; box.style.top=Math.round(y)+'px'; box.style.width=Math.round(w)+'px'; box.style.height=Math.round(h)+'px';
  }
  function vid(v){ return v.id || ('live:'+v.run+':'+v.card); }
  function jn(c){ var m=/^j(\d+)$/.exec(String(c||'')); return m?+m[1]:-1; }
  function pick(d, run){
    var all=(d.views||[]).filter(function(v){ return v && v.stage!==false && !v.alternate && /^https?:/.test(v.url||'') && /^j\d+$/.test(String(v.card||'')); });
    all.sort(function(a,b){ return (b.mtime||0)-(a.mtime||0); });
    var seen={}, out=[];
    function add(v){ var k=vid(v); if(!seen[k]){ seen[k]=1; out.push(v); } }
    /* current agenda first, highest job first (its newest moment), then everything else by recency */
    all.filter(function(v){ return run && v.run===run; }).sort(function(a,b){ return jn(b.card)-jn(a.card) || (b.mtime||0)-(a.mtime||0); }).forEach(add);
    all.forEach(add);
    return out.slice(0, RECENT_N);
  }
  function label(v){
    var t='\ud83c\udfa5 live view '+(v.card||'')+' \u00b7 '+(v.run||'');
    if(curRun && v.run===curRun && curJob && curJob!==v.card) t+=' \u00b7 agenda now at '+curJob;
    else if(curRun && v.run!==curRun) t+=' \u00b7 from an earlier agenda';
    lab.innerHTML='<b>\u25cf</b>'; lab.appendChild(document.createTextNode(t.replace(/^\ud83c\udfa5 /,'')));
  }
  function show(v){
    if(!v) return;
    mount(); place();
    var id=vid(v); label(v);
    if(id===curId && imgs[front].getAttribute('src')===v.url){ box.classList.add('on'); return; }
    var next=imgs[1-front], prev=imgs[front];
    var go=function(){ next.classList.add('on'); prev.classList.remove('on'); front=1-front; box.classList.add('on'); };
    next.onload=go;
    next.onerror=function(){ list=list.filter(function(x){ return vid(x)!==id; }); if(list.length){ idx=0; show(list[0]); } else box.classList.remove('on'); };
    if(next.getAttribute('src')!==v.url) next.setAttribute('src', v.url); else if(next.complete && next.naturalWidth) go();
    curId=id;
    box.dataset.id=id; box.dataset.url=v.url;
  }
  function getJSON(u){ return fetch(u+'?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); }
  function load(){
    Promise.all([getJSON('data/live_views.json'), getJSON('data/live_time.json')]).then(function(res){
      var d=res[0], lt=res[1]||{};
      if(!d || !Array.isArray(d.views)) return;
      curRun=lt.run||d.active_run||''; curJob=lt.job||'';
      var nl=pick(d, curRun); if(!nl.length) return;
      var nid=vid(nl[0]);
      list=nl;
      if(!curId || nid!==newestId){ newestId=nid; idx=0; show(list[0]); }
      else { label(list[0]); place(); }
    });
  }
  function start(){ load(); setInterval(load, POLL_MS); setTimeout(place, 3000); setTimeout(place, 9000); addEventListener('resize', function(){ place(); }); }
  if(document.body) start(); else addEventListener('DOMContentLoaded', start);
  window.thrydRecentLiveMain={el:box, list:function(){ return list.map(vid); }, current:function(){ var r=box.getBoundingClientRect(); return {id:curId, url:box.dataset.url||'', on:box.classList.contains('on'), parent:box.parentNode&&(box.parentNode.id||box.parentNode.tagName), run:curRun, job:curJob, rect:[r.left,r.top,r.width,r.height].map(Math.round)}; }, next:function(){ if(list.length){ idx=(idx+1)%list.length; show(list[idx]); } }, reload:load, place:place};
})();
