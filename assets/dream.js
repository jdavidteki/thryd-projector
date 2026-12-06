// v697: dreamy [[god]] background. Builds the aurora/mote layer, staggers each
// cut's dissolve cycle, and sets --dream-fog from distance to the viewport
// centre. Off on phone.html and when the user prefers reduced motion.
// No canvas, no tight rAF; fog is sampled a few times a second.
(function(root){
  if(typeof document === 'undefined' || typeof location === 'undefined') return;
  if(/phone\.html$/.test(location.pathname)) return;
  var reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
  if(reduce && reduce.matches) return;

  var SEL = '#gstage .gcut.fl, #gstage .gcut.mcvisit, #mcut canvas.sprite.fl, #mcut .mcvisit';
  var coarse = !!(root.matchMedia && root.matchMedia('(pointer:coarse)').matches);

  function holdable(el){
    return el && el.closest && el.closest('#gstage .gcut, #mcut canvas.sprite, #mcut .mcvisit');
  }

  function seed(el){
    if(!el || el.nodeType !== 1 || el.dataset.dream === '1') return;
    if(el.classList && el.classList.contains('gpin')) return;
    el.dataset.dream = '1';
    var i = 0, s = (el.getAttribute('data-i') || el.getAttribute('src') || el.className || '') + (el.width || 0);
    for(var k = 0; k < s.length; k++) i = (i * 33 + s.charCodeAt(k)) >>> 0;
    var dur = 12 + (i % 1301) / 100;          // 12.00–25.00 s
    var delay = -((i >> 3) % 2200) / 100;     // already mid-cycle
    var bob = 5 + ((i >> 7) % 501) / 100;     // 5.00–10.00 s
    var bobd = -((i >> 11) % 800) / 100;
    el.style.setProperty('--dream-dur', dur.toFixed(2) + 's');
    el.style.setProperty('--dream-delay', delay.toFixed(2) + 's');
    el.style.setProperty('--dream-bob-dur', bob.toFixed(2) + 's');
    el.style.setProperty('--dream-bob-delay', bobd.toFixed(2) + 's');
  }

  function scan(){
    var list = document.querySelectorAll(SEL);
    for(var i = 0; i < list.length; i++) seed(list[i]);
  }

  function fogTick(){
    if(document.hidden) return;
    if(document.body.classList.contains('cerebro') || document.body.classList.contains('lovemap') || document.body.classList.contains('stage-replay')) return;
    var cx = root.innerWidth / 2, cy = root.innerHeight / 2;
    var span = Math.hypot(cx, cy) || 1;
    var list = document.querySelectorAll(SEL);
    for(var i = 0; i < list.length; i++){
      var el = list[i];
      if(el.classList.contains('gpin') || el.classList.contains('dream-held') || el.getAttribute('data-dragging') === '1'){
        el.style.setProperty('--dream-fog', '0');
        continue;
      }
      var r = el.getBoundingClientRect();
      if(r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > root.innerWidth || r.top > root.innerHeight){
        el.style.setProperty('--dream-fog', '0.6');
        continue;
      }
      var d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) / span;
      var fog = Math.max(0, Math.min(1, (d - 0.22) / 0.65));
      el.style.setProperty('--dream-fog', fog.toFixed(3));
    }
  }

  function motes(host, n){
    var box = document.createElement('div');
    box.className = 'dream-motes';
    for(var i = 0; i < n; i++){
      var s = document.createElement('span');
      var x = (8 + (i * 37 + 13) % 84);
      var size = 3 + (i % 4);
      var dur = 16 + (i * 5 + 3) % 14;
      var delay = -(i * 3.7);
      var drift = (i % 2 ? 1 : -1) * (8 + (i * 5) % 18);
      var op = (0.22 + (i % 5) * 0.04).toFixed(2);
      s.style.setProperty('--mx', x + '%');
      s.style.setProperty('--ms', size + 'px');
      s.style.setProperty('--md', dur + 's');
      s.style.setProperty('--mdl', delay + 's');
      s.style.setProperty('--mxd', drift + 'px');
      s.style.setProperty('--mo', op);
      box.appendChild(s);
    }
    host.appendChild(box);
  }

  function buildAtm(){
    var atm = document.getElementById('dream-atm');
    if(atm) return atm;
    atm = document.createElement('div');
    atm.id = 'dream-atm';
    atm.setAttribute('aria-hidden', 'true');
    var glow = document.createElement('div'); glow.className = 'dream-glow'; atm.appendChild(glow);
    ['a','b','c'].forEach(function(k){ var p = document.createElement('div'); p.className = 'dream-par dream-par-' + k; atm.appendChild(p); });
    motes(atm, coarse ? 6 : 10);
    return atm;
  }

  function placeAtm(){
    var atm = buildAtm();
    var g = document.getElementById('gstage');
    var stage = document.getElementById('stage');
    var onReplay = document.body.classList.contains('stage-replay');
    if(g && !onReplay){
      if(atm.parentNode !== g) g.insertBefore(atm, g.firstChild);
    }else if(stage){
      if(atm.parentNode !== stage) stage.insertBefore(atm, stage.firstChild);
    }else if(!atm.parentNode){
      document.body.insertBefore(atm, document.body.firstChild);
    }
  }

  function onDown(ev){
    var el = holdable(ev.target);
    if(!el) return;
    el.classList.add('dream-held');
    el.style.setProperty('--dream-fog', '0');
  }
  function onUp(ev){
    var el = holdable(ev.target) || document.querySelector('.dream-held');
    if(!el) return;
    // leave full presence until the pointer is really gone, then ease back in
    setTimeout(function(){ if(el.getAttribute('data-dragging') !== '1') el.classList.remove('dream-held'); }, 280);
  }

  function hidden(){
    if(!document.body) return;
    document.body.classList.toggle('dream-paused', !!document.hidden);
  }

  function start(){
    placeAtm();
    scan();
    fogTick();
    var host = document.getElementById('gstage') || document.getElementById('stage') || document.body;
    try{
      var mo = new MutationObserver(function(){ placeAtm(); scan(); });
      mo.observe(host, {childList:true, subtree:true});
    }catch(e){}
    var fogMs = coarse ? 400 : 250;
    setInterval(function(){ scan(); fogTick(); }, fogMs);
    document.addEventListener('pointerdown', onDown, {passive:true, capture:true});
    document.addEventListener('pointerup', onUp, {passive:true, capture:true});
    document.addEventListener('pointercancel', onUp, {passive:true, capture:true});
    document.addEventListener('visibilitychange', hidden);
    hidden();
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  // stage.js mounts #gstage after this file; retry a few times
  setTimeout(placeAtm, 400);
  setTimeout(function(){ placeAtm(); scan(); }, 1600);
})(window);
