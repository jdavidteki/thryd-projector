/* v702: objects pass through the [[god]] panel, and the words they touch turn into code.
   Jesuye 6 Dec 2026 2:32 AM staffroom, on the three panel mockups: "it really should be 3. and it should lead to
   interactions between objects and the words they touch. and make sure the words still legible despite the objects.
   interactions should turn to code".
   - Ghosts: every world object (stage cuts, #objs sprites, #mcut sprites) whose box crosses the open panel is redrawn
     inside the panel as a faint glowing copy, between the v700 wash (z -1) and the text (z 2). Where it crosses a text
     line it is cut back and blurred, so the words stay crisp. The text gets one more dark halo.
   - Touch: when an object's core touches a word, that word glows and tints toward the object's colour for ~1.6 s and
     the object's glow circles the word once. At most once per object-word pair per 20 s, at most 3 a minute.
   - Code: each touch types one everyday line into the #code column, e.g. kettle.hold("promise");, and is posted to
     the engine like drift (type:"touch"), which logs it in touch_events.jsonl. No consequences beyond the log and the line.
   Paused while anything is dragged or the tab is hidden; reduced motion keeps the tint and drops the movement.
   Nothing runs while the panel is closed. ?godtouch=0 turns it off. */
(function(root){
  'use strict';
  if(/(?:^|[?&])(?:godtouch=0|cards=0|slides=1)(?:&|$)/.test(String(location.search||''))) return;
  if(/phone\.html$/.test(location.pathname)) return;
  const RM = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
  const PAIR_GAP = 20000, MIN_GAP = 6000, PER_MIN = 3, FPS_MS = 83;
  const STOP = new Set('the and for are but not you your yours with this that from have has had was were will would could should into onto than then them they their there here what when where which while who whom whose why how all any can did does done its it\'s our out own she her his him hers just like more most much very also only over such too off upon been being about after again before because between both each few some same so nor yet per via said says let lets one two'.split(' '));
  const css = document.createElement('style'); css.id = 'godtouch-css';
  css.textContent = [
    '#godghost,#godfx{position:absolute;inset:0;pointer-events:none;border-radius:inherit}',
    '#godghost{z-index:1;width:100%;height:100%}',
    '#godfx{z-index:3;overflow:hidden}',
    '#aibox.cards-on #aicard,#aibox.on #aicard{text-shadow:0 0 3px rgba(0,0,0,.95),0 1px 8px rgba(0,0,0,.85),0 0 14px rgba(0,0,0,.55)}',
    '#godfx .gtw{position:absolute;white-space:pre;margin:0;padding:0;line-height:1;opacity:0;will-change:opacity,transform;animation:gtw 1.7s ease-out forwards}',
    '@keyframes gtw{0%{opacity:0;transform:translate(0,0)}18%{opacity:1;transform:translate(0,-2px)}55%{opacity:1;transform:translate(1px,0)}100%{opacity:0;transform:translate(0,0)}}',
    '@media (prefers-reduced-motion:reduce){#godfx .gtw{animation:gtwr 1.7s linear forwards}@keyframes gtwr{0%{opacity:0}20%{opacity:1}70%{opacity:1}100%{opacity:0}}}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(css);

  const hash = s => { let h = 0; s = String(s || 'thryd'); for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  const hueCol = k => 'hsl(' + (hash(k) % 360) + ',85%,68%)';
  const hexOk = h => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(h || '').trim()) ? ('#' + String(h).trim().replace(/^#/, '')) : null;
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const shrink = (r, f) => { const dx = r.width * f, dy = r.height * f; return {left:r.left + dx, right:r.right - dx, top:r.top + dy, bottom:r.bottom - dy, width:r.width - 2*dx, height:r.height - 2*dy}; };
  const dragging = () => { const b = document.body; return !!(b && (b.classList.contains('dragmode') || document.querySelector('[data-dragging="1"],#objs .dob.lifting,#objs .dob[data-held="1"],#mcut.dragging'))); };

  // ---------- world objects on screen right now: {el, draw (canvas/img or null), rect, colour, name, klass, scene, frame, key}
  function objects(){
    const out = [];
    const S = root.__thrydStage;
    if(S && Array.isArray(S.cuts)) S.cuts.forEach(c => {
      const el = c && c.el; if(!el || !el.isConnected || c.dragging || c.entering || c.leaving || el.dataset.dragging === '1') return;
      if(c.g && c.g.gone) return;
      const r = el.getBoundingClientRect(); if(r.width < 10 || r.height < 10) return;
      const g = c.g || {}, col = hexOk((g.colour && (g.colour.hex || g.colour)) || (g.row && g.row.colour && (g.row.colour.hex || g.row.colour)) || el.style.getPropertyValue('--pin'));
      const draw = (c.ctx && c.ctx.canvas) || (el.tagName === 'CANVAS' ? el : el.querySelector('canvas,img'));
      out.push({el, draw, rect:r, colour:col || hueCol(g.run || g.mid || c.label), name:c.label || '', klass:c.klass || '', scene:g.mid || g.title || '', frame:g.card || '', run:g.run || '', key:'s:' + (g.mid || '') + ':' + (c.label || c.i)});
    });
    const L = [...document.querySelectorAll('#objs.on')].filter(n => !n.classList.contains('gone')).pop();
    if(L) L.querySelectorAll('.ob:not(.dpatch):not(.anchor):not(.lifting):not(.offscene)').forEach(b => {
      const sp = b.querySelector('img.sp'); if(!sp || !sp.complete || !sp.naturalWidth || b.dataset.held === '1') return;
      const r = sp.getBoundingClientRect(); if(r.width < 10 || r.height < 10) return;
      out.push({el:b, draw:sp, rect:r, colour:hueCol(L.dataset.key), name:b.dataset.label || '', klass:'', scene:L.dataset.key || '', frame:'', run:'', key:'o:' + (L.dataset.key || '') + ':' + (b.dataset.label || '')});
    });
    const M = document.getElementById('mcut');
    if(M && !M.classList.contains('dragging')) M.querySelectorAll('canvas.sprite').forEach(c => {
      const i = +c.dataset.i; if(c.dataset.dragging === '1' || (M._gone && M._gone[i])) return;
      const r = c.getBoundingClientRect(); if(r.width < 10 || r.height < 10) return;
      out.push({el:c, draw:c, rect:r, colour:hueCol(M._mid || 'medium'), name:(M._labels && M._labels[i]) || '', klass:(M._klass && M._klass[i]) || '', scene:M._mid || '', frame:'', run:'', key:'m:' + (M._mid || '') + ':' + i});
    });
    return out;
  }

  // ---------- everyday names and verbs (no magic, no randomness: the same object and word always give the same line)
  const ident = (name, klass) => {
    const clean = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    let n = clean(name);
    if(!n || /^(cut|object|obj|sprite|item)\s*\d*$/.test(n) || /^\d+$/.test(n)) n = clean(klass);
    if(!n || /^(cut|object|obj|sprite|item|pin)\s*\d*$/.test(n)) n = 'object';
    let w = n.split(' ').filter(x => x && !/^\d+$/.test(x));
    if(w.length > 2) w = w.slice(-2);
    let id = w.join('_') || 'object'; if(/^\d/.test(id)) id = 'o_' + id;
    return id.slice(0, 32);
  };
  const VERBS = [
    [/\b(lamp|light|bulb|candle|torch|lantern|sun|fire|bonfire|flame|moon|star|neon)\b/, ['light']],
    [/\b(car|bus|danfo|keke|okada|bike|bicycle|motorcycle|motorbike|truck|lorry|van|train|boat|canoe|ship|taxi|plane|aeroplane|wheelchair|stroller|cart)\b/, ['carry']],
    [/\b(cup|mug|kettle|bottle|glass|bowl|pot|plate|jar|bag|box|basket|bucket|tray|suitcase|handbag|backpack)\b/, ['hold']],
    [/\b(book|paper|letter|newspaper|note|card|envelope|bible|quran|notebook)\b/, ['mark']],
    [/\b(phone|tv|television|laptop|computer|screen|radio|monitor|tablet)\b/, ['show']],
    [/\b(camera)\b/, ['record']],
    [/\b(clock|watch)\b/, ['time']],
    [/\b(dog|cat|goat|sheep|cow|horse|chicken|hen|rabbit)\b/, ['sniff']],
    [/\b(bird|parrot|pigeon|crow|eagle)\b/, ['peck']],
    [/\b(tree|plant|flower|palm|bush|umbrella|parasol)\b/, ['shade']],
    [/\b(chair|bench|bed|sofa|couch|stool|table|desk)\b/, ['rest']],
    [/\b(door|gate|window|key|lock)\b/, ['open']],
    [/\b(drum|guitar|piano|speaker|microphone|mic|trumpet|saxophone)\b/, ['play']],
    [/\b(ball|football)\b/, ['bounce']],
    [/\b(stop|street|road|market|church|mosque|school|house|home|hotel|station|park|junction|estate|bridge|beach|kitchen|office|shop|tent|hall|town|city|village)\b/, ['host']],
    [/\b(person|man|woman|child|boy|girl|baby|lady|mama|papa|mum|dad|uncle|aunt|friend|people|crowd)\b/, ['read','say','point']]
  ];
  const verbFor = (obj, klass, word) => {
    if(String(klass || '').toLowerCase() === 'pin') return 'pin';
    const s = (String(obj).replace(/_/g, ' ') + ' ' + String(klass || '').toLowerCase());
    for(const [re, vs] of VERBS) if(re.test(s)) return vs[hash(obj + '|' + word) % vs.length];
    if(/^[A-Z][a-z]+(?:\s[A-Z][a-z]+)?$/.test(String(klass || ''))) return 'read';
    return 'touch';
  };

  // ---------- words and text lines in the panel (cached; recomputed while objects are over the panel)
  let words = [], lines = [], wordsAt = 0;
  function scanWords(box){
    words = []; lines = [];
    const host = box.querySelector('#aicard'); if(!host) return;
    const tw = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {acceptNode:n => {
      const p = n.parentElement; if(!p || !n.nodeValue || !/[A-Za-z]{3}/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
      if(p.closest('textarea,input,select,script,style,#godfx,[aria-hidden="true"]')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT; }});
    const br = box.getBoundingClientRect(), rg = document.createRange(), lineMap = new Map();
    let n, count = 0;
    while((n = tw.nextNode()) && count < 600){
      const txt = n.nodeValue, re = /[A-Za-z][A-Za-z’'-]*[A-Za-z]/g; let m;
      const cs = getComputedStyle(n.parentElement);
      if(cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      while((m = re.exec(txt)) && count < 600){
        try{ rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); }catch(e){ break; }
        const rs = rg.getClientRects(); if(!rs.length) continue; const r = rs[0];
        if(r.width < 2 || r.bottom < br.top || r.top > br.bottom || r.right < br.left || r.left > br.right) continue;
        const lk = Math.round(r.top / 4);
        const ln = lineMap.get(lk); if(ln){ ln.left = Math.min(ln.left, r.left); ln.right = Math.max(ln.right, r.right); ln.top = Math.min(ln.top, r.top); ln.bottom = Math.max(ln.bottom, r.bottom); }
        else lineMap.set(lk, {left:r.left, right:r.right, top:r.top, bottom:r.bottom});
        count++;
        const w = m[0].replace(/[’']s$/i, '');
        if(w.length < 3 || STOP.has(w.toLowerCase())) continue;
        words.push({w, r:{left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height}, el:n.parentElement, cs});
      }
    }
    lines = [...lineMap.values()];
    wordsAt = performance.now();
  }

  // ---------- layers inside the panel
  let ghost = null, fx = null, off = null, octx = null;
  function layers(box){
    if(!ghost || ghost.parentNode !== box){ ghost = document.createElement('canvas'); ghost.id = 'godghost'; ghost.setAttribute('aria-hidden', 'true'); box.appendChild(ghost); }
    if(!fx || fx.parentNode !== box){ fx = document.createElement('div'); fx.id = 'godfx'; fx.setAttribute('aria-hidden', 'true'); box.appendChild(fx); }
    const dpr = Math.min(2, root.devicePixelRatio || 1), w = Math.max(1, Math.round(box.clientWidth * dpr)), h = Math.max(1, Math.round(box.clientHeight * dpr));
    if(ghost.width !== w || ghost.height !== h){ ghost.width = w; ghost.height = h; }
    if(!off){ off = document.createElement('canvas'); octx = off.getContext('2d'); }
    if(off.width !== w || off.height !== h){ off.width = w; off.height = h; }
    return dpr;
  }

  // ---------- touch bookkeeping
  const pairAt = new Map(), recent = []; let lastAny = 0; const orbits = [];
  function allowed(pair, now){
    if(now - lastAny < MIN_GAP) return false;
    while(recent.length && now - recent[0] > 60000) recent.shift();
    if(recent.length >= PER_MIN) return false;
    if(now - (pairAt.get(pair) || 0) < PAIR_GAP) return false;
    return true;
  }
  const uid = () => { try{ if(crypto.randomUUID) return crypto.randomUUID(); }catch(e){} return 'gt-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12); };
  function curRun(){ try{ return (root.thrydDebug && root.thrydDebug().run) || ''; }catch(e){ return ''; } }

  function react(box, o, wd, now){
    const obj = ident(o.name, o.klass), word = wd.w.toLowerCase().replace(/[’']/g, ''), verb = verbFor(obj, o.klass === 'pin' ? 'pin' : (o.klass || o.name), word);
    const code = obj + '.' + verb + '("' + word + '")';
    pairAt.set(o.key + '|' + word, now); recent.push(now); lastAny = now;
    // the word: same glyphs, tinted toward the object's colour, glowing, a small nudge
    try{
      const b0 = box.getBoundingClientRect(), br = {left:b0.left + box.clientLeft, top:b0.top + box.clientTop}, s = document.createElement('span'), cs = wd.cs;
      s.className = 'gtw'; s.textContent = wd.w;
      Object.assign(s.style, {left:(wd.r.left - br.left) + 'px', top:(wd.r.top - br.top) + 'px', height:wd.r.height + 'px', lineHeight:wd.r.height + 'px',
        fontFamily:cs.fontFamily, fontSize:cs.fontSize, fontWeight:cs.fontWeight, fontStyle:cs.fontStyle, letterSpacing:cs.letterSpacing,
        color:'color-mix(in srgb, ' + o.colour + ' 55%, #fff)', textShadow:'0 0 3px rgba(0,0,0,.95),0 0 10px ' + o.colour + ',0 0 18px ' + o.colour});
      fx.appendChild(s); setTimeout(() => s.remove(), 1900);
    }catch(e){}
    // the object: its glow circles the word once (reduced motion: a still halo)
    orbits.push({o, cx:(wd.r.left + wd.r.right) / 2, cy:(wd.r.top + wd.r.bottom) / 2, rad:Math.max(14, wd.r.width * 0.7), t0:now, dur:1500});
    // the code line, in the #code column like drift
    try{ const dl = root.__thrydDriftLines = root.__thrydDriftLines || []; dl.unshift({t:code + ';', a:true, note:'touched a word on the [[god]] panel · not a customer move'}); if(dl.length > 8) dl.length = 8; }catch(e){}
    // the engine: same POST path as drift, logged only
    try{
      const run = o.run || curRun(), frame = ((String(o.frame || o.scene || '').match(/(?:^|[^A-Za-z0-9])(j\d+)(?![0-9])/) || [])[1]) || (/^j\d+$/i.test(String(root.__thrydCard || '')) ? String(root.__thrydCard).toLowerCase() : '');
      const eid = uid(), body = {v:1, type:'touch', event_id:eid, rid:eid + '-r', object:obj, word, verb, code, client_ts:new Date().toISOString()};
      const put = (k, v) => { if(v != null && v !== '') body[k] = String(v).slice(0, 200); };
      put('run', /^run-[A-Za-z0-9_-]+$/.test(run) ? run : ''); put('cut', o.name); put('scene', o.scene); put('frame', frame);
      (root.__thrydTouchLog = root.__thrydTouchLog || []).push({at:body.client_ts, code, body});
      if(root.__thrydTouchLog.length > 20) root.__thrydTouchLog.shift();
      if(typeof root.thrydDriftPost === 'function' && !root.__THRYD_TOUCH_NOPOST) Promise.resolve().then(() => root.thrydDriftPost(body)).catch(() => {});
    }catch(e){}
  }

  // ---------- frame loop: only while the panel is open, the tab is visible and something crosses the panel
  let last = 0, timer = 0;
  function frame(){
    timer = 0;
    const box = document.getElementById('aibox');
    const open = box && (box.classList.contains('cards-on') || box.classList.contains('on')) && getComputedStyle(box).display !== 'none';
    if(!open || document.hidden){ if(ghost && ghost.width > 1){ const c = ghost.getContext('2d'); c.clearRect(0, 0, ghost.width, ghost.height); } schedule(600); return; }
    const now = performance.now(); if(now - last < FPS_MS){ schedule(FPS_MS - (now - last)); return; } last = now;
    const dpr = layers(box), b0 = box.getBoundingClientRect(), br = {left:b0.left + box.clientLeft, top:b0.top + box.clientTop, right:b0.right, bottom:b0.bottom}, ctx = ghost.getContext('2d');
    const over = objects().filter(o => hit(o.rect, br));
    octx.clearRect(0, 0, off.width, off.height);
    if(!over.length && !orbits.length){ ctx.clearRect(0, 0, ghost.width, ghost.height); schedule(250); return; }
    if(now - wordsAt > 500) scanWords(box);
    octx.save(); octx.scale(dpr, dpr);
    over.forEach(o => {
      const x = o.rect.left - br.left, y = o.rect.top - br.top, w = o.rect.width, h = o.rect.height;
      octx.shadowColor = o.colour; octx.shadowBlur = 16; octx.globalAlpha = 0.32;
      let drew = false;
      if(o.draw && (o.draw.tagName === 'CANVAS' ? o.draw.width > 0 : (o.draw.complete && o.draw.naturalWidth))){ try{ octx.drawImage(o.draw, x, y, w, h); drew = true; }catch(e){} }
      if(!drew){ const g = octx.createRadialGradient(x + w/2, y + h/2, 0, x + w/2, y + h/2, Math.max(w, h) / 2); g.addColorStop(0, o.colour); g.addColorStop(1, 'rgba(0,0,0,0)'); octx.fillStyle = g; octx.globalAlpha = 0.35; octx.fillRect(x, y, w, h); }
    });
    // orbits: the touching object's glow circles the word once
    for(let i = orbits.length - 1; i >= 0; i--){
      const b = orbits[i], k = (now - b.t0) / b.dur; if(k >= 1){ orbits.splice(i, 1); continue; }
      const a = RM.matches ? 0 : k * Math.PI * 2, cx = b.cx - br.left + Math.cos(a) * b.rad, cy = b.cy - br.top + Math.sin(a) * b.rad * 0.55;
      const s = Math.max(10, Math.min(28, b.o.rect.width * 0.35)), alpha = 0.55 * Math.sin(Math.PI * k);
      octx.globalAlpha = alpha; octx.shadowColor = b.o.colour; octx.shadowBlur = 14;
      if(RM.matches){ octx.strokeStyle = b.o.colour; octx.lineWidth = 2; octx.beginPath(); octx.ellipse(b.cx - br.left, b.cy - br.top, b.rad, b.rad * 0.55, 0, 0, Math.PI * 2); octx.stroke(); }
      else if(b.o.draw){ try{ octx.drawImage(b.o.draw, cx - s/2, cy - s/2, s, s); }catch(e){} }
      else { octx.fillStyle = b.o.colour; octx.beginPath(); octx.arc(cx, cy, s / 4, 0, Math.PI * 2); octx.fill(); }
    }
    octx.restore();
    // composite: full ghost, then behind each text line the ghost is cut back and blurred so the words stay crisp
    ctx.clearRect(0, 0, ghost.width, ghost.height); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.drawImage(off, 0, 0);
    if(lines.length){
      ctx.save(); ctx.beginPath();
      lines.forEach(l => ctx.rect((l.left - br.left - 4) * dpr, (l.top - br.top - 2) * dpr, (l.right - l.left + 8) * dpr, (l.bottom - l.top + 4) * dpr));
      ctx.clip(); ctx.clearRect(0, 0, ghost.width, ghost.height);
      try{ ctx.filter = 'blur(' + Math.round(4 * dpr) + 'px)'; }catch(e){}
      ctx.globalAlpha = 0.3; ctx.drawImage(off, 0, 0); ctx.restore(); ctx.filter = 'none'; ctx.globalAlpha = 1;
    }
    // touches
    if(over.length && words.length && !dragging()){
      const t = Date.now();
      outer: for(const o of over){
        const core = shrink(o.rect, 0.22);
        for(const wd of words){
          if(!hit(core, wd.r)) continue;
          const word = wd.w.toLowerCase().replace(/[’']/g, '');
          if(!allowed(o.key + '|' + word, t)) continue;
          react(box, o, wd, t); break outer;
        }
      }
    }
    schedule(FPS_MS);
  }
  function schedule(ms){ if(timer) return; timer = setTimeout(() => { if(document.hidden){ timer = 0; schedule(1000); return; } root.requestAnimationFrame ? requestAnimationFrame(frame) : frame(); }, Math.max(16, ms)); }
  schedule(1500);
  root.thrydGodTouch = {state:() => ({words:words.length, lines:lines.length, recent:recent.length, log:(root.__thrydTouchLog || []).slice(-5)}), ident, verbFor,
    test(objName, word){ const box = document.getElementById('aibox'); if(!box) return null; layers(box); scanWords(box); const wd = words.find(x => x.w.toLowerCase() === String(word || '').toLowerCase()) || words[0]; if(!wd) return null;
      const r = {left:wd.r.left - 10, top:wd.r.top - 10, right:wd.r.right + 10, bottom:wd.r.bottom + 10, width:wd.r.width + 20, height:wd.r.height + 20};
      react(box, {name:objName || 'kettle', klass:'', rect:r, colour:'#ffb347', draw:null, key:'test:' + (objName || 'kettle'), scene:'', frame:'', run:''}, wd, Date.now()); return (root.__thrydTouchLog || []).slice(-1)[0]; }};
})(typeof window !== 'undefined' ? window : this);
