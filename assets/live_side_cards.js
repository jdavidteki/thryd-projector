/* v725: live views on the side video cards (Jesuye 14 Dec 2026 12:49 AM ET, staffroom:
   "auto add live view gifs and images to the video cards on the side").
   A scrollable column of small cards in the same frame as #storycard / #videocard / #crowdcard (132 px, 100 px on phones,
   same white card look), stacked under #crowdcard on the right. Every staged live view (GIF, image or clip) from
   data/side_live_cards.json is a card, newest first, each with a short label (run + jN) and the scene line when known.
   The list comes from data/live_views.json (published by the 45 s cmd loop after every export), so a newly installed or
   published view shows up with no code change. Scene lines come from each view's scene field (export_live_views.py) or from
   data/side_live_cards.json (thryd-db/side_live_cards.py). If live_views.json cannot be read, the side feed is used.
   The existing video card and crowd card are untouched. Media loads from thryd-media, lazily as cards scroll into view;
   a card whose media fails to load (broken URL) is removed. Re-reads the feed every REFRESH_MS and when the tab is shown.
   ?sidecards=0 turns the column off. */
(function(){
  if(window.__thrydLiveSideCards) return; window.__thrydLiveSideCards=1;
  if(/(?:^|[?&])sidecards=0(?:&|$)/.test(location.search)) return;
  var FEED='data/side_live_cards.json', FALLBACK='data/live_views.json', REFRESH_MS=60000;

  var css=document.createElement('style');
  css.textContent='#livecards{position:fixed;z-index:12;width:132px;display:flex;flex-direction:column;gap:6px;overflow-y:auto;overflow-x:hidden;'+
    'scrollbar-width:thin;overscroll-behavior:contain;padding:0 1px 2px;box-sizing:border-box}'+
    '#livecards[hidden]{display:none}'+
    '#livecards .lvc{flex:0 0 auto;display:flex;flex-direction:column;align-items:stretch;padding:5px;background:#fffffff2;color:#141414;border-radius:9px;'+
    'box-shadow:0 4px 16px #0009;text-decoration:none;font:600 11px/1.25 system-ui,-apple-system,sans-serif;cursor:pointer}'+
    '#livecards .lvc img,#livecards .lvc video{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:5px;background:#111;pointer-events:none}'+
    '#livecards .lvc .lb{display:block;margin-top:4px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}'+
    '#livecards .lvc .sc{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:2px;font-weight:500;font-size:9.5px;line-height:1.25;color:#333;pointer-events:none}'+
    '@media (max-width:640px){#livecards{width:100px}#livecards .lvc{padding:4px;font-size:10px}#livecards .lvc .sc{font-size:8.5px}}';
  document.head.appendChild(css);

  var col=document.createElement('div'); col.id='livecards';
  col.setAttribute('aria-label','🎥 live views, newest first'); col.setAttribute('role','list');
  col.hidden=true;
  ['pointerdown','pointermove','pointerup','click','touchstart','touchmove','wheel','dblclick','contextmenu'].forEach(function(t){
    col.addEventListener(t,function(ev){ev.stopPropagation();},{passive:true});
  });

  var io=null, cards=[], sig='';
  function lazy(){
    if(io || typeof IntersectionObserver!=='function') return io;
    io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(!e.isIntersecting) return;
        var m=e.target, s=m.getAttribute('data-src');
        if(s && !m.getAttribute('src')){ m.setAttribute('src',s); if(m.tagName==='VIDEO'){ try{ m.load(); var p=m.play(); if(p&&p.catch)p.catch(function(){}); }catch(x){} } }
        io.unobserve(m);
      });
    },{root:col,rootMargin:'200px 0px',threshold:0.01});
    return io;
  }
  function rect(id){ var e=document.getElementById(id); if(!e||e.hidden||!e.getBoundingClientRect) return null; var r=e.getBoundingClientRect(); return r.width&&r.height?r:null; }
  function place(){
    if(!cards.length){ col.hidden=true; return; }
    var W=window.innerWidth, H=window.innerHeight, small=W<=640;
    var ids=['storycard','videocard','crowdcard'], anchor=null, right=null;
    ids.forEach(function(id){ var r=rect(id); if(!r) return; if(right===null) right=r.right; if(!anchor||r.bottom>anchor.bottom) anchor=r; });
    var w=col.offsetWidth||(small?100:132);
    var x=(right!==null?right:W-12)-w;
    var top;
    if(anchor) top=anchor.bottom+8;
    else { var bar=document.getElementById('bar'); top=Math.max(8,(bar?bar.getBoundingClientRect().bottom:0)+8); }
    var floor=H-28;
    var tk=rect('ticker'); if(tk && tk.top>0 && tk.top<floor) floor=Math.min(floor, tk.top-6);
    if(floor-top < 70){ /* no room under the stack: sit to its left */
      var leftMost=null; ids.forEach(function(id){ var r=rect(id); if(r && (leftMost===null||r.left<leftMost)) leftMost=r.left; });
      if(anchor && leftMost!==null && leftMost-w-8>=4){ x=leftMost-w-8; top=anchor.top; floor=H-28; if(tk&&tk.top>top) floor=Math.min(floor,tk.top-6); }
      else { col.hidden=true; return; }
    }
    x=Math.max(4,Math.min(W-w-4,x));
    col.style.left=Math.round(x)+'px'; col.style.top=Math.round(top)+'px'; col.style.right='auto';
    col.style.maxHeight=Math.max(60,Math.round(floor-top))+'px';
    col.hidden=false;
  }
  function mk(c){
    var a=document.createElement('a'); a.className='lvc'; a.setAttribute('role','listitem');
    a.href=c.href||c.url; a.target='_blank'; a.rel='noopener'; a.dataset.id=c.id||''; a.dataset.run=c.run||''; a.dataset.card=c.card||'';
    var label=c.label||('🎥 '+(c.card||'')+' · '+(c.run||''));
    a.title=label+(c.scene?(' — '+c.scene):'');
    var m;
    if(c.kind==='video' || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(c.url)){
      m=document.createElement('video'); m.muted=true; m.defaultMuted=true; m.autoplay=true; m.loop=true; m.playsInline=true; m.preload='metadata';
      m.setAttribute('muted',''); m.setAttribute('playsinline',''); m.setAttribute('loop','');
    } else {
      m=document.createElement('img'); m.alt=label; m.decoding='async';
    }
    m.setAttribute('data-src',c.url);
    m.addEventListener('error',function(){ if(a.parentNode) a.parentNode.removeChild(a); cards=cards.filter(function(x){return x!==c;}); if(!col.children.length) col.hidden=true; });
    a.appendChild(m);
    var lb=document.createElement('span'); lb.className='lb'; lb.textContent=label; a.appendChild(lb);
    if(c.scene){ var sc=document.createElement('span'); sc.className='sc'; sc.textContent=c.scene; a.appendChild(sc); }
    return {el:a, media:m};
  }
  function sceneMap(d){
    var m={}; ((d&&d.cards)||[]).forEach(function(c){ if(c&&c.scene){ if(c.id) m[c.id]=c.scene; m[(c.run||'')+':'+(c.card||'')]=c.scene; } });
    return m;
  }
  function fromLiveViews(d, scenes){
    scenes=scenes||{};
    var out=[], seen={};
    ((d&&d.views)||[]).forEach(function(v){
      if(!v||v.stage===false||v.alternate||!/^https?:/.test(v.url||'')) return;
      var k=(v.run||'')+':'+(v.card||''); if(seen[k]) return; seen[k]=1;
      out.push({id:v.id,run:v.run,card:v.card,url:v.url,kind:v.kind,mtime:v.mtime||0,label:'\ud83c\udfa5 '+(v.card||'')+' \u00b7 '+(v.run||''),
        scene:v.scene||scenes[v.id]||scenes[k]||''});
    });
    out.sort(function(a,b){ return (b.mtime||0)-(a.mtime||0); });
    return out;
  }
  function render(list){
    list=(list||[]).filter(function(c){ return c && /^https?:/.test(c.url||''); });
    var s=list.map(function(c){ return c.id+'|'+c.url+'|'+(c.scene||''); }).join('\n');
    cards=list;
    if(s!==sig){
      sig=s;
      var keep=col.scrollTop;
      col.textContent='';
      var o=lazy();
      list.forEach(function(c){ var r=mk(c); col.appendChild(r.el); if(o) o.observe(r.media); else r.media.setAttribute('src',c.url); });
      col.scrollTop=keep;
    }
    if(!col.parentNode) document.body.appendChild(col);
    place();
  }
  function getJSON(u){ return fetch(u+'?t='+Date.now(),{cache:'no-store'}).then(function(r){ return r.ok?r.json():null; }).catch(function(){ return null; }); }
  var busy=false;
  function load(){
    if(busy) return; busy=true;
    Promise.all([getJSON(FALLBACK), getJSON(FEED)]).then(function(ds){
      var lv=ds[0], feed=ds[1];
      var base=(lv && Array.isArray(lv.views)) ? fromLiveViews(lv, sceneMap(feed)) : [];
      var extra=(feed && Array.isArray(feed.cards)) ? feed.cards : [];
      if(base.length){
        var seen={}; base.forEach(function(c){ if(c.id) seen[c.id]=1; if(c.url) seen[c.url]=1; });
        extra.forEach(function(c){
          if(!c || !/^https?:/.test(c.url||'')) return;
          if((c.id && seen[c.id]) || seen[c.url]) return;
          if(c.id) seen[c.id]=1; seen[c.url]=1;
          base.push(c);
        });
        base.sort(function(a,b){ return (b.mtime||0)-(a.mtime||0); });
        render(base);
        return;
      }
      if(extra.length) render(extra.slice().sort(function(a,b){ return (b.mtime||0)-(a.mtime||0); }));
    }).catch(function(){}).then(function(){ busy=false; });
  }
  function start(){ load(); setInterval(load, REFRESH_MS); setInterval(place, 1500); }
  if(document.body) start(); else addEventListener('DOMContentLoaded', start);
  addEventListener('resize', place);
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) load(); });
  window.thrydLiveSideCards={el:col, reload:load, place:place, cards:function(){ return cards.map(function(c){return c.id;}); },
    shown:function(){ return Array.prototype.map.call(col.querySelectorAll('.lvc'), function(a){ var m=a.querySelector('img,video'); return {id:a.dataset.id, src:m&&(m.currentSrc||m.getAttribute('src'))||'', loaded:!!(m&&m.getAttribute('src')), label:(a.querySelector('.lb')||{}).textContent}; }); }};
})();
