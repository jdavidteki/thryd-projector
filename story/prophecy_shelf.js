/* v791 prophecy shelf on the story page (30 Dec 2026): failed prophecies (triggers that expired unfired), typed echoes
   (a customer's typed code that fuzzy-matches an older seated line, with a thread to the new moment) and fulfilled
   prophecies, all from ../data/prophecies.json. */
(function(){
'use strict';
var RM=false;try{RM=matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
var css=document.createElement('style');
css.textContent='#pshelf{max-width:1100px;margin:18px auto;padding:12px 16px;font:14px/1.45 system-ui,sans-serif;color:#333;border:1px solid #ddd;border-radius:12px;background:#fafafa}'
+'#pshelf h2{font-size:17px;margin:0 0 6px}#pshelf h3{font-size:14px;margin:10px 0 4px;color:#555}'
+'#pshelf ul{list-style:none;padding:0;margin:0}#pshelf li{padding:6px 8px;margin:4px 0;border-radius:8px;background:#fff;border:1px solid #eee}'
+'#pshelf li.broken{filter:grayscale(.8);color:#777;border-style:dashed}#pshelf li.broken .code{font-family:ui-monospace,Menlo,monospace;font-size:12px}'
+'#pshelf li.echo{box-shadow:0 0 0 2px rgba(255,200,80,.0);transition:box-shadow 1.2s}#pshelf li.echo.glow{box-shadow:0 0 14px 3px rgba(255,196,80,.75);background:#fffaf0}'
+'#pshelf .meta{font-size:12px;color:#777}#pshelf a{color:#2563eb}#pshelf .empty{color:#888;font-size:13px}'
+'#pthread{position:absolute;pointer-events:none;z-index:5;overflow:visible}';
document.head.appendChild(css);
var sec=document.createElement('section');sec.id='pshelf';
sec.innerHTML='<h2>prophecies</h2><h3>failed prophecies</h3><ul id="ps-failed"></ul><h3>typed echoes</h3><ul id="ps-echo"></ul><h3>came to pass</h3><ul id="ps-done"></ul>';
var anchor=document.getElementById('liveviews');if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(sec,anchor);else document.body.appendChild(sec);
function url(c){if(!c||!c.source)return null;return /^https?:/.test(c.source)?c.source:'https://'+c.source;}
function cite(li,c){var u=url(c);if(!u)return;var a=document.createElement('a');a.href=u;a.target='_blank';a.rel='noopener';a.textContent=' ⟵ '+(c.kind==='tweet'?'tweet':'medium');li.appendChild(a);}
function li(cls){var l=document.createElement('li');l.className=cls;return l;}
function meta(l,t){var m=document.createElement('div');m.className='meta';m.textContent=t;l.appendChild(m);}
function thread(from,to){var a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),sy=window.scrollY,sx=window.scrollX;
 var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='pthread';var top=Math.min(a.top,b.top)+sy-10,left=0;
 svg.style.left=left+'px';svg.style.top=top+'px';svg.setAttribute('width',document.documentElement.clientWidth);svg.setAttribute('height',Math.abs(a.top-b.top)+40);
 var p=document.createElementNS('http://www.w3.org/2000/svg','path');var x1=a.right+sx-12,y1=a.top+sy+a.height/2-top,x2=b.right+sx-12,y2=b.top+sy+b.height/2-top;
 p.setAttribute('d','M'+x1+' '+y1+' C '+(x1+60)+' '+y1+', '+(x2+60)+' '+y2+', '+x2+' '+y2);p.setAttribute('fill','none');p.setAttribute('stroke','#e0a030');p.setAttribute('stroke-width','2');p.setAttribute('stroke-dasharray','5 4');
 svg.appendChild(p);document.body.appendChild(svg);setTimeout(function(){svg.remove();},9000);}
function render(d){var ev=(d&&d.events)||[];
 var f=document.getElementById('ps-failed'),e=document.getElementById('ps-echo'),dn=document.getElementById('ps-done');f.innerHTML=e.innerHTML=dn.innerHTML='';
 var failed=(d&&d.failed)||ev.filter(function(x){return x.type==='prophecy_broken';});
 failed.forEach(function(x){var l=li('broken');var c=document.createElement('div');c.className='code';c.textContent=x.prophecy;l.appendChild(c);
  var q=document.createElement('div');q.textContent='“'+String((x.citation||{}).line||x.prophecy).toLowerCase()+'” never came to pass';l.appendChild(q);
  meta(l,(x.run||'')+' · '+(x.near&&x.near.label?x.near.label+' · ':'')+'world time '+String(x.world_time||'').toLowerCase());cite(l,x.citation);f.appendChild(l);});
 if(!failed.length)f.innerHTML='<li class="empty">none yet</li>';
 var echoes=ev.filter(function(x){return x.type==='typed_echo';});
 echoes.forEach(function(x){var l=li('echo');var q=document.createElement('div');q.textContent='“'+String(x.prophecy||'').toLowerCase()+'”';l.appendChild(q);
  var t=document.createElement('div');t.className='code';t.textContent='typed '+String(x.typed_job||'')+': '+String(x.typed||'').toLowerCase();l.appendChild(t);
  meta(l,(x.run||'')+' · older seated line '+String(x.job||'')+' · shared: '+((x.shared||{}).words||[]).join(', '));cite(l,x.citation);e.appendChild(l);
  setTimeout(function(){l.classList.add('glow');},300);
  var newer=li('echo');newer.textContent='new moment · '+String(x.typed_job||'')+' · typed '+String(x.typed||'').toLowerCase();e.appendChild(newer);
  setTimeout(function(){thread(l,newer);},600);});
 if(!echoes.length)e.innerHTML='<li class="empty">none yet</li>';
 var done=ev.filter(function(x){return x.type==='prophecy_fulfilled';});
 done.slice(-12).reverse().forEach(function(x){var l=li('done');var q=document.createElement('div');q.textContent='“'+String(x.prophecy||'').toLowerCase()+'” came to pass';l.appendChild(q);
  var ch=x.changed||{};meta(l,(x.run||'')+' · '+String(ch.key||'')+': '+String(ch.old)+' → '+String(ch.new)+' · world time '+String(x.world_time||'').toLowerCase()+(x.test?' · test':''));cite(l,x.citation);dn.appendChild(l);});
 if(!done.length)dn.innerHTML='<li class="empty">none yet</li>';
}
function load(){fetch('../data/prophecies.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.ok?r.json():null;}).then(function(d){if(d)render(d);}).catch(function(){});}
load();setInterval(load,60000);
})();
