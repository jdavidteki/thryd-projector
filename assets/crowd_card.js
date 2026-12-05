/* v688: crowd card (Jesuye 5 Dec 2026, staffroom: "we can hook a public crowd video api into a card that looks like the video and story card. it should have no audio. just people moving around in public").
   A small floating card in the same frame, size and caption style as #videocard / #storycard (132 px, 100 px on phones, same float, drag and per-device position).
   It plays short real clips of people moving around in public (streets, markets, stations, plazas, beaches, carnival and club crowds), always muted:
   `muted autoplay loop playsinline`, no controls, no volume control, the clips carry no audio track, and a volumechange guard re-mutes if anything ever touches it.
   Source: Wikimedia Commons video (public, keyless, freely licensed: CC0, public domain, CC BY, CC BY-SA). The Commons API runs on the box (tools/crowd_fetch.py), picks and cuts
   ~12 s excerpts, re-encodes them small (320x200 H.264, no audio) and writes crowd/crowd.json + crowd/media/*. The page only reads those static files, so there is no key or secret in this code.
   Attribution: the second line shows the author and licence of the clip on screen, and "credits" opens crowd/index.html at that clip with its Commons page.
   Place: the clip is chosen from the scene's place (data/live_time.json -> Lagos, club, beach, market, station, street). Tags: lagos, africa, club, beach, market, street, station.
   Override for testing: ?crowd=beach or thrydCrowdCard.setPlace('Quilox'). ?crowd=0 turns the card off.
   Plays on a loop (2 loops, then the next clip; an error, a stall or 'ended' also moves on). Shuffled with a recent-memory so a clip does not come straight back.
   Pauses while the tab is hidden or the card is off-screen. prefers-reduced-motion: a still frame only, no playback. Position kept in localStorage (thryd_crowdcard_pos). */
(function(){
  if(window.__thrydCrowdCard) return; window.__thrydCrowdCard=1;
  if(/(?:^|[?&])crowd=0(?:&|$)/.test(location.search)) return;
  var KEY='thryd_crowdcard_pos', TH=6, BASE='crowd/', LOOPS=2, STALL_MS=4000;
  var reduce=false; try{reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);}catch(e){}

  var css=document.createElement('style');
  css.textContent='#crowdcard{position:fixed;z-index:12;display:flex;flex-direction:column;align-items:stretch;width:132px;padding:5px;'+
    'background:#fffffff2;color:#141414;border-radius:9px;box-shadow:0 4px 16px #0009;text-decoration:none;touch-action:none;'+
    'user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;cursor:grab;font:600 11px/1.25 system-ui,-apple-system,sans-serif;animation:thrydCrowdBob 5.8s ease-in-out infinite;will-change:transform}'+
    '@keyframes thrydCrowdBob{0%,100%{transform:translate(0,0)}25%{transform:translate(-1px,-3px)}50%{transform:translate(0,-4px)}75%{transform:translate(1px,-2px)}}'+
    '@media (prefers-reduced-motion:reduce){#crowdcard{animation:none}}'+
    '#crowdcard.drag{animation-play-state:paused;cursor:grabbing;box-shadow:0 0 0 2px #ffb648,0 10px 24px #000c}'+
    '#crowdcard video{display:block;width:100%;aspect-ratio:1440/900;object-fit:cover;border-radius:5px;background:#111;pointer-events:none}'+
    '#crowdcard .jb{font-weight:700;white-space:nowrap}'+
    '#crowdcard .sl{display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:4px;pointer-events:none}'+
    '#crowdcard .sl>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
    '#crowdcard .go{font-size:10px;color:#0b5cad;white-space:nowrap;pointer-events:auto;cursor:pointer;text-decoration:none}'+
    '#crowdcard .oc{display:block;margin-top:3px;font:700 8px/1.25 system-ui,-apple-system,sans-serif;color:#222;pointer-events:none;letter-spacing:-0.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '@media (max-width:640px){#crowdcard{width:100px;font-size:10px;padding:4px}#crowdcard .go{display:none}#crowdcard .oc{font-size:7px}}';
  document.head.appendChild(css);

  var a=document.createElement('div'); a.id='crowdcard';
  a.title='👥 people in public'; a.setAttribute('aria-label','👥 crowd, people moving around in public, muted loop');
  a.setAttribute('role','group'); a.draggable=false; a.hidden=true;
  a.innerHTML='<video muted autoplay loop playsinline preload="metadata" aria-hidden="true" tabindex="-1" disablepictureinpicture></video>'+
    '<span class="sl"><span>👥 <span class="jb">crowd</span></span><a class="go" href="'+BASE+'" target="_blank" rel="noopener">credits ↗</a></span>'+
    '<span class="oc" aria-live="off"></span>';
  var vid=a.querySelector('video'), jb=a.querySelector('.jb'), go=a.querySelector('.go'), oc=a.querySelector('.oc');
  function hardMute(){ try{vid.muted=true; vid.defaultMuted=true; vid.volume=0;}catch(e){} }
  hardMute(); vid.autoplay=!reduce; vid.loop=true; vid.playsInline=true; vid.controls=false; vid.preload='metadata';
  vid.setAttribute('muted',''); vid.setAttribute('autoplay',''); vid.setAttribute('loop','');
  vid.setAttribute('playsinline',''); vid.setAttribute('webkit-playsinline',''); vid.removeAttribute('controls');
  if(reduce) vid.removeAttribute('autoplay');
  vid.addEventListener('volumechange',function(){ if(!vid.muted||vid.volume!==0) hardMute(); });

  /* ---- place -> tags ---- */
  var RULES=[
    ['club',/quilox|club|lounge|disco|afterparty|after-party|nightlife|night\s?club|party|rave|dance|concert|festival|carnival|wedding|reception|owambe|bar\b|pub\b/i],
    ['beach',/beach|ibiza|elegushi|tarkwa|lagoon|waterfront|shore|coast|resort|seaside|lekki\s?beach|bar\s?beach|boardwalk|marina|island hotel|pool/i],
    ['market',/market|mile\s?12|oyingbo|balogun|alaba|computer village|shop|mall|bazaar|stall|trader|vendor|store|supermarket/i],
    ['station',/station|terminal|airport|bus\s?stop|danfo|bus\b|brt|train|rail|metro|interchange|garage/i],
    ['lagos',/lagos|victoria island|ikoyi|ikeja|lekki|yaba|surulere|ikorodu|ajah|apapa|mushin|oshodi|maryland|ojota|festac|badagry|eko|nigeria|abuja|ibadan|port harcourt|kano|enugu|benin city|warri|kaduna|ogun|ondo|abeokuta/i]
  ];
  function tagsFor(place){
    var s=String(place||''), out=[];
    for(var i=0;i<RULES.length;i++){ if(RULES[i][1].test(s)) out.push(RULES[i][0]); }
    /* a Lagos place also draws on the wider Africa clips; anything else falls back to street, market and station */
    if(out.indexOf('lagos')>=0 && out.indexOf('africa')<0) out.push('africa');
    return out;
  }
  var FALLBACK=['street','market','station'];

  /* ---- pool, shuffle ---- */
  var pool=[], recent=[], cur=null, place='', manual=null, loops=0, lastT=0, stallN=0, stallLast=-1, errs=0;
  try{ var q=/(?:^|[?&])crowd=([^&]+)/.exec(location.search); if(q&&q[1]!=='1') manual=decodeURIComponent(q[1]); }catch(e){}
  function rnd(n){ return Math.floor(Math.random()*n); }
  function pickNext(){
    if(!pool.length) return null;
    var want=tagsFor(manual!=null?manual:place), cand=[];
    /* a tier never excludes more recent clips than it can spare, so a small pool (beach, Lagos) still shuffles instead of running dry */
    function tier(tags){
      var all=pool.filter(function(c){ return c.tags&&tags.some(function(t){return c.tags.indexOf(t)>=0;}); });
      var skip=recent.slice(-Math.max(0,Math.min(10,all.length-1)));
      return all.filter(function(c){ return skip.indexOf(c.id)<0; });
    }
    var primary=want.length?tier(want.slice(0,2)):[];
    var generic=tier(FALLBACK);
    if(primary.length && (generic.length===0 || Math.random()<0.8)) cand=primary;
    else cand=generic.length?generic:primary;
    if(!cand.length) cand=pool.slice();
    return cand[rnd(cand.length)];
  }
  function remember(c){ recent.push(c.id); while(recent.length>10) recent.shift(); }

  /* ---- play control ---- */
  function onScreen(){
    if(document.hidden || a.hidden || !a.parentNode) return false;
    var r=a.getBoundingClientRect(), w=window.innerWidth||0, h=window.innerHeight||0;
    return r.right>0 && r.bottom>0 && r.left<w && r.top<h && r.width>0 && r.height>0;
  }
  function tryPlay(){
    if(reduce || !onScreen() || !vid.src) return;
    hardMute(); var p=vid.play(); if(p&&p.catch)p.catch(function(){});
  }
  function park(){ try{vid.pause();}catch(e){} }
  function syncPlay(){ if(onScreen()) tryPlay(); else park(); }
  vid.addEventListener('loadeddata',tryPlay); vid.addEventListener('canplay',tryPlay);

  function show(c){
    cur=c; loops=0; lastT=0; stallN=0; stallLast=-1;
    var lab=c.label||'crowd';
    jb.textContent=lab;
    var by=(c.artist||'Wikimedia Commons'), lic=(c.license||'');
    oc.textContent=by+(lic?' · '+lic:'');
    a.title='👥 '+lab+' — '+by+(lic?', '+lic:'')+' (muted loop)';
    a.setAttribute('aria-label','👥 '+lab+', people moving around in public, muted loop');
    go.href=BASE+'#'+encodeURIComponent(c.id); go.title='Credits and source: '+(c.title||c.id);
    vid.poster=c.poster||'';
    if(reduce){ vid.removeAttribute('src'); try{vid.load();}catch(e){} a.hidden=false; return; }
    vid.src=c.file; hardMute();
    try{vid.load();}catch(e){}
    a.hidden=false; tryPlay();
  }
  function next(){
    var c=pickNext(); if(!c) return;
    if(cur && c.id===cur.id && pool.length>1){ c=pickNext()||c; }
    remember(c); show(c);
  }
  vid.addEventListener('ended',function(){ next(); });
  vid.addEventListener('error',function(){ errs++; if(errs>pool.length+2) return; next(); });
  vid.addEventListener('playing',function(){ errs=0; });
  vid.addEventListener('timeupdate',function(){
    var t=vid.currentTime||0;
    if(lastT>1 && t+0.5<lastT){ loops++; if(loops>=LOOPS) next(); }
    lastT=t;
  });
  /* stall watchdog: a clip that is on screen and not advancing moves on */
  setInterval(function(){
    if(reduce||!cur||!onScreen()) { stallN=0; return; }
    var t=vid.currentTime||0;
    if(!vid.paused && Math.abs(t-stallLast)<0.01){ stallN++; if(stallN*1000*2>=STALL_MS){ stallN=0; next(); } } else stallN=0;
    if(vid.paused) tryPlay();
    stallLast=t;
  },2000);
  /* refresh the scene place now and then, so the next clip follows the story */
  function loadPlace(){
    return fetch('data/live_time.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(j){
      if(j&&j.place) place=String(j.place);
      return place;
    }).catch(function(){return place;});
  }
  setInterval(function(){ if(onScreen()) loadPlace(); },60000);

  /* ---- layout: same float / drag / home logic as the video card ---- */
  function clamp(x,y){var w=a.offsetWidth||132,h=a.offsetHeight||100;return [Math.max(4,Math.min(innerWidth-w-4,x)),Math.max(4,Math.min(innerHeight-h-4,y))];}
  function place_(x,y){var p=clamp(x,y);a.style.left=p[0]+'px';a.style.top=p[1]+'px';a.style.right='auto';a.style.bottom='auto';}
  function box(id){var s=document.getElementById(id);return s&&s.getBoundingClientRect&&s.offsetParent!==null&&!s.hidden?s.getBoundingClientRect():null;}
  function overlaps(x,y,w,h,r,gap){if(!r||!r.width)return false;return x<r.right+gap&&x+w>r.left-gap&&y<r.bottom+gap&&y+h>r.top-gap;}
  function home(){
    var bar=document.getElementById('bar');
    var top=Math.max(8,(bar?bar.getBoundingClientRect().bottom:0)+8);
    var w=a.offsetWidth||132,h=a.offsetHeight||100,gap=8,sb=box('storycard'),vb=box('videocard');
    var anchor=vb||sb;
    var others=[sb,vb];
    function free(x,y){ if(x<4||y<4||x+w>innerWidth-4||y+h>innerHeight-4) return false; return !others.some(function(r){return overlaps(x,y,w,h,r,gap-1);}); }
    if(anchor&&anchor.width){
      var tries=[[anchor.right-w,anchor.bottom+gap],[anchor.left-w-gap,anchor.top],[anchor.right+gap,anchor.top],[anchor.left-w-gap,anchor.bottom+gap]];
      for(var i=0;i<tries.length;i++){ if(free(tries[i][0],tries[i][1])){ place_(tries[i][0],tries[i][1]); return; } }
      place_(innerWidth-w-12, Math.min(innerHeight-h-8, anchor.bottom+gap)); return;
    }
    place_(innerWidth-w-12, top+240);
  }
  function restore(){var s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}
    if(s&&isFinite(s.fx)&&isFinite(s.fy))place_(s.fx*innerWidth,s.fy*innerHeight);else home();}
  function save(){try{localStorage.setItem(KEY,JSON.stringify({fx:+(a.offsetLeft/innerWidth).toFixed(4),fy:+(a.offsetTop/innerHeight).toFixed(4)}));}catch(e){}}

  var st=null, dragged=false;
  a.addEventListener('pointerdown',function(ev){ev.stopPropagation();if(ev.pointerType==='mouse'&&ev.button!==0)return;
    if(ev.target&&ev.target.closest&&ev.target.closest('a.go,.go'))return;
    st={id:ev.pointerId,x:ev.clientX,y:ev.clientY,l:a.offsetLeft,t:a.offsetTop};dragged=false;
    try{a.setPointerCapture(ev.pointerId);}catch(e){}});
  a.addEventListener('pointermove',function(ev){if(!st||ev.pointerId!==st.id)return;ev.stopPropagation();
    var dx=ev.clientX-st.x,dy=ev.clientY-st.y;if(!dragged&&dx*dx+dy*dy<TH*TH)return;
    dragged=true;a.classList.add('drag');ev.preventDefault();place_(st.l+dx,st.t+dy);});
  function end(ev){if(!st||ev.pointerId!==st.id)return;ev.stopPropagation();try{a.releasePointerCapture(ev.pointerId);}catch(e){}
    st=null;a.classList.remove('drag');if(dragged){save();a.dataset.dragged=String(Date.now());}syncPlay();}
  a.addEventListener('pointerup',end);a.addEventListener('pointercancel',end);
  a.addEventListener('click',function(ev){ev.stopPropagation();
    var open=ev.target&&ev.target.closest&&ev.target.closest('a.go,.go');
    if(dragged){ev.preventDefault();dragged=false;return;}
    if(open)return;});
  a.addEventListener('dragstart',function(ev){ev.preventDefault();});
  ['touchstart','touchmove','wheel','dblclick','contextmenu'].forEach(function(t){a.addEventListener(t,function(ev){ev.stopPropagation();if(t==='contextmenu')ev.preventDefault();},{passive:t!=='contextmenu'});});

  var io=null;
  function watch(){
    if(io||typeof IntersectionObserver!=='function')return;
    try{ io=new IntersectionObserver(function(){syncPlay();},{root:null,threshold:0}); io.observe(a); }catch(e){ io=null; }
  }
  function mount(){
    if(!a.parentNode)document.body.appendChild(a);
    restore(); watch(); tryPlay();
    /* the video card places itself after its own fetch; settle once more so the two never overlap */
    setTimeout(function(){ var s=null;try{s=localStorage.getItem(KEY);}catch(e){} if(!s) home(); },1800);
  }
  function boot(){
    Promise.all([
      fetch(BASE+'crowd.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}),
      loadPlace()
    ]).then(function(res){
      var doc=res[0]; pool=((doc&&doc.clips)||[]).filter(function(c){return c&&c.file;});
      if(!pool.length) return;
      next();
      if(document.body)mount();else addEventListener('DOMContentLoaded',mount);
    }).catch(function(){});
  }
  /* wait for the video and story cards to settle first so the first home() lands beneath them */
  setTimeout(boot,900);
  addEventListener('resize',function(){if(a.parentNode){place_(a.offsetLeft,a.offsetTop);syncPlay();}});
  document.addEventListener('visibilitychange',function(){syncPlay();});

  window.thrydCrowdCard={el:a,url:BASE,tagsFor:tagsFor,
    home:function(){try{localStorage.removeItem(KEY);}catch(e){}home();syncPlay();},
    moveTo:function(x,y){place_(x,y);syncPlay();},
    setPlace:function(p){manual=(p==null||p==='')?null:String(p);next();},
    next:next, syncPlay:syncPlay,
    pool:function(){return pool.slice();},
    video:function(){return {src:vid.currentSrc||vid.src,poster:vid.poster,muted:vid.muted,volume:vid.volume,loop:vid.loop,autoplay:vid.autoplay,controls:vid.controls,paused:vid.paused,time:vid.currentTime,ready:vid.readyState,clip:cur&&cur.id,tags:cur&&cur.tags,caption:jb.textContent,credit:oc.textContent,reduced:reduce,onScreen:onScreen()};}};
})();
