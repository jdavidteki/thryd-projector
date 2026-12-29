/* v613: looping video card again (Jesuye 25 Nov 2026 1:56 PM ET: "now we can make the video card keep playing on its loop like before. shouldn't cause much heating").
   Newest scene from data/videos.json (any run, newest added/ts first; no hardcoded run) (muted, autoplay, looping, playsinline; 264p card_video when present, from v601).
   Plays on a continuous loop like v600/v601. Pauses only when the tab is hidden or the card is off-screen; stays looping while idle (the 23 Nov tap-to-play heat stop is removed; other v612 savings are unchanged).
   Drag only moves it (a moved pointer is not a click). "open ↗" opens /videos/ in a new tab.
   It lives outside the zoom canvas (body-level fixed, z-index 12), so it works the same at 1x and zoomed.
   First load: stacked just under #storycard on the right, so the two cards do not overlap.
   Position is kept per device in localStorage (thryd_videocard_pos).
   v712 rotation (Jesuye 7 Dec 2026 3:00 PM ET: "add more videos to video card. i see many repeats."): the pool is every scene video in
   data/videos.json plus every clip of the free people/crowd footage catalog crowd/crowd.json (Wikimedia Commons, CC0/PD/CC BY/CC BY-SA, muted).
   v715 (Jesuye 7 Dec 2026, correction: "the random videos should pull all the free people crowd api db keep playing random videos"): the Hugging Face
   animated-cut clips that v713 put on this card are taken off it again; the card's random pool is the crowd catalog plus the scene videos.
   Exact duplicates (same file or same content sha256) are dropped. Shuffled no-repeat rotation, remembered per device in localStorage
   (thryd_videocard_rot): a Fisher-Yates order of the whole pool; each clip plays once, then the next; when the order is used up it is
   reshuffled, and the clip that just played is not allowed to open the new order. The order survives reloads, so a clip does not come
   back until the rest of the pool has played. When a newer scene video appears (videos.json current), it plays next, once.
   Each clip stays on for at least DWELL_MS (8 s) of playback before moving on (short 2 s clips loop a few times; 30 s scenes play once).
   A clip that errors or stalls moves on. The <video> keeps loop, so the card never stops playing. */
(function(){
  if(window.__thrydVideoCard) return; window.__thrydVideoCard=1;
  var URL_='https://jdavidteki.github.io/thryd-projector/videos/', KEY='thryd_videocard_pos', TH=6;
  var ROT_KEY='thryd_videocard_rot', DWELL_MS=8000, STALL_MS=6000;

  var css=document.createElement('style');
  css.textContent='#videocard{position:fixed;z-index:12;display:flex;flex-direction:column;align-items:stretch;width:132px;padding:5px;'+
    'background:#fffffff2;color:#141414;border-radius:9px;box-shadow:0 4px 16px #0009;text-decoration:none;touch-action:none;'+
    'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;font:600 11px/1.25 system-ui,-apple-system,sans-serif;animation:thrydVideoBob 5.4s ease-in-out infinite;will-change:transform}'+
    '@keyframes thrydVideoBob{0%,100%{transform:translate(0,0)}25%{transform:translate(1px,-3px)}50%{transform:translate(0,-4px)}75%{transform:translate(-1px,-2px)}}'+
    '@media (prefers-reduced-motion:reduce){#videocard{animation:none}}'+
    '#videocard.drag{animation-play-state:paused;cursor:grabbing;box-shadow:0 0 0 2px #ffb648,0 10px 24px #000c}'+
    '#videocard video{display:block;width:100%;aspect-ratio:1440/900;object-fit:cover;border-radius:5px;background:#111;pointer-events:none}'+
    '#videocard img.lvimg{display:block;width:100%;aspect-ratio:1440/900;object-fit:cover;border-radius:5px;background:#111;pointer-events:none}#videocard img.lvimg[hidden],#videocard video[hidden]{display:none}'+
    '#videocard .jb{font-weight:700;white-space:nowrap}'+
    '#videocard .sl{display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:4px;pointer-events:none}'+
    '#videocard .go{font-size:10px;color:#0b5cad;white-space:nowrap;pointer-events:auto;cursor:pointer;text-decoration:none}'+
    '@media (max-width:640px){#videocard{width:100px;font-size:10px;padding:4px}#videocard .go{display:none}}';
  document.head.appendChild(css);

  var a=document.createElement('div'); a.id='videocard';
  a.title='🎬 scene video'; a.setAttribute('aria-label','🎬 scene video, looping');
  a.setAttribute('role','group'); a.draggable=false; a.hidden=true;
  a.innerHTML='<video muted autoplay loop playsinline preload="auto" aria-hidden="true"></video><img class="lvimg" alt="" aria-hidden="true" hidden>';
  var vid=a.querySelector('video'), jb=a.querySelector('.jb'), go=a.querySelector('.go'), lvimg=a.querySelector('img.lvimg'), curJob='scene';
  /* v728 (Jesuye 15 Dec 2026 7:47 AM ET, staffroom: "project recently live views to main view and video card on the side"):
     the RECENT_N newest staged live views (data/live_views.json, newest first) join this card's rotation and play prominently:
     the card opens on the newest live view, and after every people/scene clip the next recent live view plays (round-robin,
     newest first), so recent live views and the people-from-around-the-world clips alternate. Live views are GIFs/images, shown
     in the <img>; video clips keep the <video>. The list is re-read every LV_POLL_MS, so a newly generated view joins by itself. */
  var RECENT_N=6, LV_POLL_MS=45000, lvList=[], lvI=0, lvNewest='', gifTimer=null, lastWasLive=false;
  function isLive(row){ return !!(row && row.kind==='live'); }
  vid.muted=true; vid.defaultMuted=true; vid.autoplay=true; vid.loop=true; vid.playsInline=true; vid.preload='auto';
  vid.setAttribute('muted',''); vid.setAttribute('autoplay',''); vid.setAttribute('loop','');
  vid.setAttribute('playsinline',''); vid.setAttribute('webkit-playsinline',''); vid.setAttribute('preload','auto');

  function onScreen(){
    if(document.hidden || a.hidden || !a.parentNode) return false;
    var r=a.getBoundingClientRect(), w=window.innerWidth||0, h=window.innerHeight||0;
    return r.right>0 && r.bottom>0 && r.left<w && r.top<h && r.width>0 && r.height>0;
  }
  function tryPlay(){
    if(!onScreen()) return;
    var p=vid.play(); if(p&&p.catch)p.catch(function(){});
  }
  function park(){ try{vid.pause();}catch(e){} }
  function syncPlay(){ if(onScreen()) tryPlay(); else park(); }
  vid.addEventListener('loadeddata',tryPlay);
  vid.addEventListener('canplay',tryPlay);

  function clamp(x,y){var w=a.offsetWidth||132,h=a.offsetHeight||100;return [Math.max(4,Math.min(innerWidth-w-4,x)),Math.max(4,Math.min(innerHeight-h-4,y))];}
  function place(x,y){var p=clamp(x,y);a.style.left=p[0]+'px';a.style.top=p[1]+'px';a.style.right='auto';a.style.bottom='auto';}
  function storyBox(){var s=document.getElementById('storycard');return s&&s.getBoundingClientRect&&s.offsetParent!==null?s.getBoundingClientRect():null;}
  function overlaps(x,y,w,h,r,gap){if(!r)return false;return x<r.right+gap&&x+w>r.left-gap&&y<r.bottom+gap&&y+h>r.top-gap;}
  function home(){
    var bar=document.getElementById('bar');
    var top=Math.max(8,(bar?bar.getBoundingClientRect().bottom:0)+8);
    var w=a.offsetWidth||132,h=a.offsetHeight||100,gap=8,sb=storyBox();
    if(sb&&sb.width){
      var belowX=sb.right-w, belowY=sb.bottom+gap;
      if(belowY+h<=innerHeight-4&&!overlaps(belowX,belowY,w,h,sb,gap-1)){place(belowX,belowY);return;}
      var leftX=sb.left-w-gap, leftY=sb.top;
      if(leftX>=4){place(leftX,leftY);return;}
      var rightX=sb.right+gap;
      if(rightX+w<=innerWidth-4){place(rightX,sb.top);return;}
    }
    place(innerWidth-w-12, top+(sb&&sb.height?sb.height+gap:120));
  }
  function restore(){var s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}
    if(s&&isFinite(s.fx)&&isFinite(s.fy))place(s.fx*innerWidth,s.fy*innerHeight);else home();}
  function save(){try{localStorage.setItem(KEY,JSON.stringify({fx:+(a.offsetLeft/innerWidth).toFixed(4),fy:+(a.offsetTop/innerHeight).toFixed(4)}));}catch(e){}}

  var st=null, dragged=false;
  a.addEventListener('pointerdown',function(ev){ev.stopPropagation();if(ev.pointerType==='mouse'&&ev.button!==0)return;
    if(ev.target&&ev.target.closest&&ev.target.closest('a.go,.go'))return;
    st={id:ev.pointerId,x:ev.clientX,y:ev.clientY,l:a.offsetLeft,t:a.offsetTop};dragged=false;
    try{a.setPointerCapture(ev.pointerId);}catch(e){}});
  a.addEventListener('pointermove',function(ev){if(!st||ev.pointerId!==st.id)return;ev.stopPropagation();
    var dx=ev.clientX-st.x,dy=ev.clientY-st.y;if(!dragged&&dx*dx+dy*dy<TH*TH)return;
    dragged=true;a.classList.add('drag');ev.preventDefault();place(st.l+dx,st.t+dy);});
  function end(ev){if(!st||ev.pointerId!==st.id)return;ev.stopPropagation();try{a.releasePointerCapture(ev.pointerId);}catch(e){}
    st=null;a.classList.remove('drag');if(dragged){save();a.dataset.dragged=String(Date.now());}syncPlay();}
  a.addEventListener('pointerup',end);a.addEventListener('pointercancel',end);
  a.addEventListener('click',function(ev){ev.stopPropagation();
    var open=ev.target&&ev.target.closest&&ev.target.closest('a.go,.go');
    if(dragged){ev.preventDefault();dragged=false;return;}
    if(open)return;});
  a.addEventListener('dragstart',function(ev){ev.preventDefault();});
  ['touchstart','touchmove','wheel','dblclick','contextmenu'].forEach(function(t){a.addEventListener(t,function(ev){ev.stopPropagation();if(t==='contextmenu')ev.preventDefault();},{passive:t!=='contextmenu'});});

  /* ---- v712 pool + shuffled no-repeat rotation (per device) ---- */
  var pool=[], byId={}, deck=[], deckI=0, cur=null, newestId='', rotNewest='', playedMs=0, lastT=0, wrapped=false, stallN=0, stallLast=-1, errs=0;
  function rnd(n){ return Math.floor(Math.random()*n); }
  function fy(arr){ var a=arr.slice(),i,j,t; for(i=a.length-1;i>0;i--){ j=rnd(i+1); t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function loadRot(){ try{ var s=JSON.parse(localStorage.getItem(ROT_KEY)||'null'); if(s&&Array.isArray(s.order)) return s; }catch(e){} return {order:[],i:0,last:null,newest:''}; }
  function saveRot(){ try{ localStorage.setItem(ROT_KEY,JSON.stringify({order:deck,i:deckI,last:cur?cur.id:null,newest:rotNewest})); }catch(e){} }
  function reshuffle(avoidId){
    deck=fy(pool.map(function(x){return x.id;})); deckI=0;
    if(avoidId && deck.length>1 && deck[0]===avoidId){ var j=1+rnd(deck.length-1), t=deck[0]; deck[0]=deck[j]; deck[j]=t; }
  }
  /* keep the saved order, drop ids that left the pool, and slot new ids into the not-yet-played part (shuffled) */
  function reconcile(saved){
    var seen={}, keep=[];
    (saved.order||[]).forEach(function(id){ if(byId[id]&&!seen[id]){ seen[id]=1; keep.push(id); } });
    var i=Math.max(0,Math.min(keep.length, +saved.i||0));
    var fresh=fy(pool.map(function(x){return x.id;}).filter(function(id){ return !seen[id]; }));
    if(!keep.length){ deck=fresh; deckI=0; return; }
    var head=keep.slice(0,i), tail=keep.slice(i);
    /* spread new ids through the remaining tail */
    fresh.forEach(function(id){ var at=rnd(tail.length+1); tail.splice(at,0,id); });
    deck=head.concat(tail); deckI=head.length;
  }
  function buildPool(scenes, extra, currentScene){
    var out=[], ids={}, keys={};
    function add(row, kind){
      if(!row) return;
      var src=row.card_video||row.video||row.file; if(!src) return;   /* crowd clips name their file in `file` */
      var id=kind+':'+(row.id||src);
      var k1='src:'+src, k2=row.src_sha256?('sha:'+row.src_sha256):null;
      if(ids[id]||keys[k1]||(k2&&keys[k2])) return;
      ids[id]=1; keys[k1]=1; if(k2) keys[k2]=1;
      var label=kind==='scene' ? ((row.j||'scene')+(row.place?(' · '+row.place):'')) : (row.label||row.object||'cut');
      out.push({id:id, kind:kind, video:row.video||row.file, card_video:row.card_video, poster:row.poster, label:label, added:row.added||row.ts||'', raw:row});
    }
    (scenes||[]).forEach(function(r){ add(r,'scene'); });
    (extra||[]).forEach(function(r){ add(r,'clip'); });
    pool=out; byId={}; pool.forEach(function(x){ byId[x.id]=x; });
    var ns=null;
    if(currentScene) ns=pool.filter(function(x){ return x.kind==='scene' && x.raw.id===currentScene; })[0];
    if(!ns) ns=(scenes||[]).filter(function(x){return x&&x.video;}).slice().sort(function(a,b){ return String(b.added||b.ts||'').localeCompare(String(a.added||a.ts||'')); }).map(function(r){ return byId['scene:'+(r.id||(r.card_video||r.video))]; }).filter(Boolean)[0];
    newestId=ns?ns.id:'';
  }
  function pickNext(){
    if(!pool.length) return null;
    if(!deck.length || deckI>=deck.length) reshuffle(cur && cur.id);
    /* a newer scene video (videos.json current) plays next, once */
    if(newestId && rotNewest!==newestId){
      var first=!rotNewest; rotNewest=newestId;
      var at=deck.indexOf(newestId, deckI);
      if(at>deckI){ var t=deck[deckI]; deck[deckI]=deck[at]; deck[at]=t; }
      else if(at<0 && !(cur && cur.id===newestId)){
        for(var q=deckI-1;q>=0;q--){ if(deck[q]===newestId){ deck.splice(q,1); deckI--; } }   /* drop its earlier slot so it is not in the order twice */
        deck.splice(deckI,0,newestId);   /* already played this round: bring it back once as the new latest */
      }
      void first;
    }
    var id=deck[deckI++];
    if(cur && id===cur.id && pool.length>1){ if(deckI>=deck.length) reshuffle(cur.id); id=deck[deckI++]; }
    saveRot();
    return byId[id]||null;
  }
  function pickLive(){
    if(!lvList.length) return null;
    /* a newly generated live view plays next, once */
    if(lvList[0].id!==lvNewest){ lvNewest=lvList[0].id; lvI=0; }
    var row=lvList[lvI % lvList.length]; lvI=(lvI+1) % lvList.length;
    return row;
  }
  /* v732 (Jesuye 15 Dec 2026 5:25 PM ET): the original live view GIF is ONE of the sources in the normal rotation, not the lead:
     after every CLIPS_PER_LIVE people/scene clips the next recent live view GIF plays (same on phones and desktop; v730's 2-live-per-clip
     phone boost removed). A brand-new live view still plays next once (pollLive). */
  var CLIPS_PER_LIVE=2, clipsSince=0;
  function advance(){
    var c=null;
    var wantLive=lvList.length && (clipsSince>=CLIPS_PER_LIVE || !pool.length);
    if(wantLive){ c=pickLive(); }
    if(!c) c=pickNext();
    if(!c && lvList.length) c=pickLive();
    if(c) apply(c);
  }
  function lvRows(d){
    var out=[], seen={};
    var anyGenerated=((d&&d.views)||[]).some(function(v){ return v && v.generated===true && v.stage!==false; });
    ((d&&d.views)||[]).slice().sort(function(x,y){ return (y.mtime||0)-(x.mtime||0); }).forEach(function(v){
      if(!v||v.stage===false||v.alternate||!/^https?:/.test(v.url||'')) return;
      if(v.generated===false && anyGenerated) return; /* v784: stock clips never lead while generated views exist */
      var k=(v.run||'')+':'+(v.card||''); if(seen[k]) return; seen[k]=1;
      out.push({id:'live:'+k, kind:'live', url:v.url, video:v.url, label:'\ud83c\udfa5 '+(v.card||'')+' · '+(v.run||''), mtime:v.mtime||0, run:v.run, card:v.card});
    });
    return out.slice(0, RECENT_N);
  }
  function pollLive(){
    getJSON('data/live_views.json').then(function(d){
      if(!d||!Array.isArray(d.views)) return;
      var rows=lvRows(d); if(!rows.length) return;
      var changed=rows[0].id!==lvNewest;
      lvList=rows;
      if(changed && lvNewest && !document.hidden){ /* new live view generated: show it next on this card */
        if(gifTimer){ clearTimeout(gifTimer); gifTimer=null; }
        var n=pickLive(); if(n) apply(n);
      }
    });
  }
  setInterval(pollLive, LV_POLL_MS);

  var curSrc='';
  function applyLive(row){
    if(!row||!row.url||!lvimg) return false;
    cur=row; lastWasLive=true; clipsSince=0;
    var job=row.label||('\ud83c\udfa5 '+(row.card||''));
    curJob=job; if(jb) jb.textContent=job;
    a.title=job+' — recent live view';
    a.setAttribute('aria-label',job+', recent live view');
    a.dataset.item=row.id||'';
    playedMs=0; lastT=0; wrapped=false; stallN=0; stallLast=-1;
    a.hidden=false;
    try{ vid.pause(); }catch(e){}
    vid.hidden=true;
    lvimg.hidden=false;
    if(lvimg.getAttribute('src')!==row.url) lvimg.setAttribute('src', row.url);
    if(gifTimer) clearTimeout(gifTimer);
    gifTimer=setTimeout(function(){ gifTimer=null; if(pool.length>1||lvList.length) advance(); }, Math.max(DWELL_MS, 10000));
    if(!a.parentNode && document.body) mount();
    return true;
  }
  lvimg && lvimg.addEventListener('error', function(){
    if(!isLive(cur)) return;
    lvList=lvList.filter(function(x){ return x.id!==cur.id; });
    if(gifTimer){ clearTimeout(gifTimer); gifTimer=null; }
    advance();
  });

  function rel(u){return !u?'':/^https?:/.test(u)?u:u;}
  function apply(row){
    if(!row||(!row.video&&!isLive(row)))return false;
    if(isLive(row)) return applyLive(row);
    if(gifTimer){ clearTimeout(gifTimer); gifTimer=null; }
    if(lvimg){ lvimg.hidden=true; }
    vid.hidden=false;
    lastWasLive=false; clipsSince++;
    var src=rel(row.card_video||row.video), poster=row.poster?rel(row.poster):'';
    cur=row;
    var job=row.label||((row.j||'scene')+(row.place?(' · '+row.place):''));
    curJob=job; if(jb) jb.textContent=job;
    a.title='🎬 '+job+' — looping';
    a.setAttribute('aria-label','🎬 '+job+' video, looping');
    a.dataset.item=row.id||'';
    if(go){go.href=URL_;go.title='Open the scene videos · '+job;}
    playedMs=0; lastT=0; wrapped=false; stallN=0; stallLast=-1;
    a.hidden=false;
    if(src===curSrc){ if(poster)vid.poster=poster; tryPlay(); return true; }
    curSrc=src;
    vid.src=src;
    if(poster){vid.poster=poster;}
    else{vid.removeAttribute('poster');vid.poster='';}
    tryPlay();
    return true;
  }
  var io=null;
  function watch(){
    if(io||typeof IntersectionObserver!=='function')return;
    try{ io=new IntersectionObserver(function(){syncPlay();},{root:null,threshold:0}); io.observe(a); }catch(e){ io=null; }
  }
  function mount(){if(!a.parentNode)document.body.appendChild(a);restore();watch();tryPlay();}
  function newest(vs){
    return (vs||[]).filter(function(x){return x&&x.video;}).slice().sort(function(a,b){
      return String(b.added||b.ts||'').localeCompare(String(a.added||a.ts||''));
    })[0];
  }
  function getJSON(u){ return fetch(u+'?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).catch(function(){return null;}); }
  Promise.all([getJSON('data/videos.json'), getJSON('crowd/crowd.json'), getJSON('data/live_views.json')]).then(function(docs){
    var sd=docs[0]||{}, pd=docs[1]||{};
    buildPool(sd.videos||[], pd.clips||[], sd.current||'');
    lvList=lvRows(docs[2]);
    if(!pool.length) return;
    var saved=loadRot(); rotNewest=saved.newest||'';
    reconcile(saved);
    var row=null;
    if(lvList.length){ lvNewest=''; row=pickLive(); }   /* opens on the newest recent live view */
    if(!row) row=pickNext();
    if(!apply(row))return;
    if(document.body)mount();else addEventListener('DOMContentLoaded',mount);
  }).catch(function(){});

  /* dwell: count played time; move on at a loop boundary once the clip has had DWELL_MS */
  vid.addEventListener('timeupdate',function(){
    var t=vid.currentTime||0;
    if(!vid.paused){
      if(t>=lastT) playedMs+=(t-lastT)*1000;
      else if(lastT-t>0.3){ playedMs+=t*1000; wrapped=true; }   /* looped back to the start */
    }
    lastT=t;
    if(wrapped){ wrapped=false; if(playedMs>=DWELL_MS && pool.length>1) advance(); }
  });
  vid.addEventListener('ended',function(){ if(pool.length>1) advance(); });
  vid.addEventListener('error',function(){ errs++; if(errs>pool.length+2) return; if(pool.length>1) advance(); });
  vid.addEventListener('playing',function(){ errs=0; });
  setInterval(function(){
    if(!cur||!onScreen()||isLive(cur)){ stallN=0; return; }   /* v728: a live view GIF runs on its own timer */
    var t=vid.currentTime||0;
    if(!vid.paused && Math.abs(t-stallLast)<0.01){ stallN++; if(stallN*2000>=STALL_MS){ stallN=0; if(pool.length>1) advance(); } } else stallN=0;
    stallLast=t;
  },2000);
  addEventListener('resize',function(){if(a.parentNode){place(a.offsetLeft,a.offsetTop);syncPlay();}});
  document.addEventListener('visibilitychange',function(){syncPlay();});

  window.thrydVideoCard={el:a,url:URL_,
    next:advance,
    pool:function(){return pool.map(function(x){return x.id;});},
    liveViews:function(){return lvList.map(function(x){return x.id;});},
    current:function(){return cur&&{id:cur.id,kind:cur.kind,src:isLive(cur)?(lvimg&&lvimg.getAttribute('src')):(vid.currentSrc||vid.src)};},
    rotation:function(){return {order:deck.slice(),i:deckI,current:cur&&cur.id,newest:newestId};},
    home:function(){try{localStorage.removeItem(KEY);}catch(e){}home();syncPlay();},
    moveTo:function(x,y){place(x,y);syncPlay();},
    apply:apply,
    syncPlay:syncPlay,
    video:function(){return {src:vid.currentSrc||vid.src,poster:vid.poster,muted:vid.muted,loop:vid.loop,autoplay:vid.autoplay,paused:vid.paused,time:vid.currentTime,ready:vid.readyState,job:curJob,preload:vid.preload,onScreen:onScreen()};}};
})();
