/* #thryd lightweight browser panel (Jesuye, 2026-12-28 7:10 AM EST, staffroom):
   "we should add in a light weight browser. put it inside the main menu. it should open and close like the god panel."
   - Main menu button (#thrydbrowserbtn) right beside [[god]] (#aicmd) in #modes.
   - Opens/closes exactly like [[god]] (#aibox): toggle button, Escape, or × in header.
   - Free-drag by header (mouse + touch), can slide partly past any edge with GRIP=120 px kept on screen,
     double-tap header to recenter, position & last URL remembered in localStorage.
   - Zero overhead when closed: iframe stays about:blank until first opened. */
(function(root){
  'use strict';
  const Q = (root.location && root.location.search) || '';
  if(/(?:^|[?&])slides=1(?:&|$)/.test(Q)) return;

  const POS_KEY = 'thryd_browser_pos_v1';
  const URL_KEY = 'thryd_browser_url_v1';
  const DEFAULT_URL = 'https://en.m.wikipedia.org/wiki/Main_Page';
  const GRIP = 120;

  const css = document.createElement('style');
  css.textContent = [
    '#thrydbrowserbtn{min-width:auto;white-space:nowrap}',
    '#thrydbrowserbtn.active{border-color:#ffd76a;color:#ffd76a}',
    '#tbbox{position:fixed;left:50%;top:10vh;transform:translateX(-50%);z-index:10065;display:none;flex-direction:column;'
      + 'width:min(94vw,760px);height:min(76vh,640px);height:min(76dvh,640px);min-width:300px;min-height:240px;overflow:hidden;'
      + 'border-radius:14px;background:rgba(16,15,13,.92);-webkit-backdrop-filter:blur(10px) saturate(1.1);backdrop-filter:blur(10px) saturate(1.1);'
      + 'border:1px solid rgba(255,215,106,.24);box-shadow:0 10px 34px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.05);'
      + 'font:600 13px ui-monospace,Menlo,Consolas,monospace;color:#fff;resize:both}',
    '#tbbox.on{display:flex}',
    '#tbhead{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:7px 10px 6px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;'
      + 'font:700 12px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.05em;color:#ffd76a;'
      + 'background:rgba(255,215,106,.06);border-bottom:1px solid rgba(255,255,255,.08)}',
    '#tbhead:active{cursor:grabbing}',
    "#tbhead .tbgrip{flex:1 1 auto;height:4px;margin:0 4px;background:radial-gradient(circle,rgba(255,255,255,.28) 1.2px,transparent 1.6px) 0 0/7px 4px repeat-x;opacity:.8}",
    '#tbhead button{flex:0 0 auto;touch-action:manipulation;min-width:26px;height:24px;padding:0 6px;border-radius:6px;'
      + 'background:#1e1c18;color:#e6dfd0;border:1px solid rgba(255,255,255,.14);font:600 12px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#tbhead button:hover{border-color:#ffd76a;color:#ffd76a}',
    '#tbbar{flex:0 0 auto;display:flex;align-items:center;gap:5px;padding:7px 10px 6px;border-bottom:1px solid rgba(255,255,255,.07)}',
    '#tbbar .tbnav{flex:0 0 auto;min-width:28px;height:32px;padding:0 7px;border-radius:7px;background:#222;color:#eee;border:1px solid #4a463d;cursor:pointer;font:600 13px/1 ui-sans-serif,system-ui,sans-serif}',
    '#tbbar .tbnav:disabled{opacity:.38;cursor:default}',
    '#tbbar .tbnav:not(:disabled):hover{border-color:#ffd76a;color:#ffd76a}',
    '#tburl{flex:1 1 auto;min-width:0;height:32px;padding:0 9px;border-radius:7px;background:#1b1a17;color:#fff;border:1px solid #555;outline:none;'
      + "font:400 13px/1.2 'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}",
    '#tburl:focus{border-color:#ffd76a}',
    '#tbgo{flex:0 0 auto;height:32px;padding:0 11px;border-radius:7px;background:#ffd76a;color:#111;border:1px solid #c9a227;font:700 12px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#tbchips{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:5px 10px 6px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid rgba(255,255,255,.06)}',
    '#tbchips::-webkit-scrollbar{display:none}',
    '#tbchips button{flex:0 0 auto;height:24px;padding:0 8px;border-radius:999px;background:#23211c;color:#ddd6c5;border:1px solid rgba(255,215,106,.22);font:500 11px/1 ui-sans-serif,system-ui,sans-serif;cursor:pointer}',
    '#tbchips button:hover{border-color:#ffd76a;color:#ffd76a}',
    '#tbwrap{flex:1 1 auto;min-height:0;position:relative;background:#111}',
    '#tbframe{width:100%;height:100%;border:0;display:block;background:#fff}',
    '#tbfoot{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 10px;'
      + 'font:400 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#9a9384;background:rgba(0,0,0,.35);border-top:1px solid rgba(255,255,255,.06)}',
    '#tbfoot .tbstat{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#tbfoot a{color:#ffd76a;text-decoration:none;flex:0 0 auto}',
    '#tbfoot a:hover{text-decoration:underline}'
  ].join('\n');
  document.head.appendChild(css);

  let box = null, inp = null, frame = null, btn = null, backB = null, fwdB = null, statEl = null, extA = null;
  let pos = null, booted = false;
  const hist = [];
  let hIdx = -1;

  try { const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); if(p && isFinite(p.left) && isFinite(p.top)) pos = {left: +p.left, top: +p.top}; } catch(e){}

  function boxSize(){
    if(!box) return {w: 0, h: 0};
    const r = box.getBoundingClientRect();
    return {w: r.width || box.offsetWidth || 0, h: r.height || box.offsetHeight || 0};
  }
  function headH(){
    const hd = box && box.querySelector('#tbhead');
    const r = hd && hd.getBoundingClientRect();
    return ((r && r.height) || 32) + ((hd && hd.offsetTop) || 0) + 1;
  }
  function clampPos(left, top){
    const {w, h} = boxSize();
    if(!w || !h) return {left, top};
    const g = Math.min(GRIP, w);
    return {
      left: Math.max(g - w, Math.min(window.innerWidth - g, left)),
      top: Math.max(0, Math.min(window.innerHeight - headH(), top)),
    };
  }
  function applyPos(){
    if(!box || !pos) return;
    const c = clampPos(pos.left, pos.top);
    pos = c;
    box.style.left = Math.round(c.left) + 'px';
    box.style.top = Math.round(c.top) + 'px';
    box.style.transform = 'none';
  }
  function setPos(left, top){
    pos = clampPos(left, top);
    applyPos();
    try { localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch(e){}
  }
  function recenter(){
    pos = null;
    try { localStorage.removeItem(POS_KEY); } catch(e){}
    if(box){ box.style.left = '50%'; box.style.top = '10vh'; box.style.transform = 'translateX(-50%)'; }
  }

  function normalizeTarget(raw){
    const s = String(raw || '').trim();
    if(!s) return DEFAULT_URL;
    if(/^(?:https?:\/\/|about:)/i.test(s)) return s;
    if(/^(?:videos\/?|podcasts\/?|lovemap\.html|\?mode=)/i.test(s)) return s;
    if(/^[^\s]+\.[a-z]{2,}(?:\/.*)?$/i.test(s)) return 'https://' + s;
    return 'https://en.m.wikipedia.org/w/index.php?search=' + encodeURIComponent(s);
  }

  function syncNav(){
    if(backB) backB.disabled = hIdx <= 0;
    if(fwdB) fwdB.disabled = hIdx < 0 || hIdx >= hist.length - 1;
  }

  function loadUrl(url, push){
    ui();
    const target = normalizeTarget(url);
    if(push !== false){
      if(hIdx < hist.length - 1) hist.splice(hIdx + 1);
      if(hist[hIdx] !== target){ hist.push(target); hIdx = hist.length - 1; }
    }
    if(inp) inp.value = target;
    if(frame) frame.src = target;
    if(extA) extA.href = target;
    if(statEl) statEl.textContent = target;
    try { localStorage.setItem(URL_KEY, target); } catch(e){}
    syncNav();
    return target;
  }

  function bindDrag(head){
    let lastTap = 0;
    head.addEventListener('pointerdown', ev => {
      if(ev.button != null && ev.button !== 0) return;
      if(ev.target && ev.target.closest && ev.target.closest('button,input,a')) return;
      const now = Date.now();
      if(now - lastTap < 320){ lastTap = 0; recenter(); return; }
      lastTap = now;
      ev.preventDefault();
      const r = box.getBoundingClientRect();
      const sx = ev.clientX, sy = ev.clientY, sl = r.left, st = r.top;
      try { head.setPointerCapture(ev.pointerId); } catch(e){}
      const move = ev2 => setPos(sl + ev2.clientX - sx, st + ev2.clientY - sy);
      const up = ev2 => {
        try { head.releasePointerCapture(ev2.pointerId); } catch(e){}
        head.removeEventListener('pointermove', move);
        head.removeEventListener('pointerup', up);
        head.removeEventListener('pointercancel', up);
      };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up);
      head.addEventListener('pointercancel', up);
    }, {passive: false});
  }

  function ui(){
    if(box) return;
    box = document.createElement('div');
    box.id = 'tbbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Lightweight browser');

    const head = document.createElement('div');
    head.id = 'tbhead';
    head.innerHTML = '<span>🌐 browser</span><span class="tbgrip" title="Drag to move · double-tap to recenter"></span>';
    const relB = document.createElement('button'); relB.type = 'button'; relB.textContent = '↺'; relB.title = 'Reload page';
    const popB = document.createElement('button'); popB.type = 'button'; popB.textContent = '↗'; popB.title = 'Open in new tab';
    const clsB = document.createElement('button'); clsB.type = 'button'; clsB.textContent = '×'; clsB.title = 'Close (Esc)';
    head.append(relB, popB, clsB);

    const bar = document.createElement('form');
    bar.id = 'tbbar';
    bar.setAttribute('novalidate', '');
    backB = document.createElement('button'); backB.type = 'button'; backB.className = 'tbnav'; backB.textContent = '←'; backB.title = 'Back';
    fwdB = document.createElement('button'); fwdB.type = 'button'; fwdB.className = 'tbnav'; fwdB.textContent = '→'; fwdB.title = 'Forward';
    inp = document.createElement('input'); inp.id = 'tburl'; inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.placeholder = 'enter URL or search Wikipedia…';
    const goB = document.createElement('button'); goB.id = 'tbgo'; goB.type = 'submit'; goB.textContent = 'Go';
    bar.append(backB, fwdB, inp, goB);

    const chips = document.createElement('div');
    chips.id = 'tbchips';
    const bookmarks = [
      ['Wikipedia', 'https://en.m.wikipedia.org/wiki/Main_Page'],
      ['Archive.org', 'https://archive.org'],
      ['Videos', 'videos/'],
      ['Podcasts', 'podcasts/'],
      ['Lovemap', '?mode=lovemap'],
    ];
    bookmarks.forEach(([lbl, u]) => {
      const c = document.createElement('button');
      c.type = 'button'; c.textContent = lbl;
      c.addEventListener('click', e => { e.stopPropagation(); loadUrl(u, true); });
      chips.appendChild(c);
    });

    const wrap = document.createElement('div');
    wrap.id = 'tbwrap';
    frame = document.createElement('iframe');
    frame.id = 'tbframe';
    frame.title = 'Lightweight browser';
    frame.src = 'about:blank';
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
    wrap.appendChild(frame);

    const foot = document.createElement('div');
    foot.id = 'tbfoot';
    statEl = document.createElement('span'); statEl.className = 'tbstat'; statEl.textContent = 'ready';
    extA = document.createElement('a'); extA.href = DEFAULT_URL; extA.target = '_blank'; extA.rel = 'noopener noreferrer'; extA.textContent = 'site blocked embed? open ↗';
    foot.append(statEl, extA);

    box.append(head, bar, chips, wrap, foot);
    document.body.appendChild(box);
    bindDrag(head);

    ['pointerdown', 'click'].forEach(ev => box.addEventListener(ev, e => e.stopPropagation()));
    clsB.addEventListener('click', e => { e.stopPropagation(); close(); });
    relB.addEventListener('click', e => { e.stopPropagation(); if(hIdx >= 0) loadUrl(hist[hIdx], false); });
    popB.addEventListener('click', e => { e.stopPropagation(); const u = (hIdx >= 0 && hist[hIdx]) || (inp && inp.value) || DEFAULT_URL; window.open(normalizeTarget(u), '_blank', 'noopener'); });
    backB.addEventListener('click', e => { e.stopPropagation(); if(hIdx > 0){ hIdx--; loadUrl(hist[hIdx], false); } });
    fwdB.addEventListener('click', e => { e.stopPropagation(); if(hIdx < hist.length - 1){ hIdx++; loadUrl(hist[hIdx], false); } });
    bar.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); loadUrl(inp.value, true); });
    inp.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Escape'){ close(); } });
    syncNav();
  }

  function open(url){
    ui();
    box.classList.add('on');
    if(btn) btn.classList.add('active');
    applyPos();
    if(url){
      booted = true;
      loadUrl(url, true);
    } else if(!booted){
      booted = true;
      let saved = DEFAULT_URL;
      try { saved = localStorage.getItem(URL_KEY) || DEFAULT_URL; } catch(e){}
      loadUrl(saved, true);
    }
    setTimeout(() => { try { inp && inp.focus(); inp && inp.select(); } catch(e){} }, 0);
  }

  function close(){
    if(box) box.classList.remove('on');
    if(btn) btn.classList.remove('active');
    try { inp && inp.blur(); } catch(e){}
  }

  function toggle(){
    if(box && box.classList.contains('on')) close();
    else open();
  }

  function mountButton(tries){
    const bar = document.getElementById('modes');
    if(!bar){ if((tries || 0) < 20) setTimeout(() => mountButton((tries || 0) + 1), 250); return; }
    if(document.getElementById('thrydbrowserbtn')) return;
    btn = document.createElement('button');
    btn.id = 'thrydbrowserbtn';
    btn.type = 'button';
    btn.textContent = '🌐 browser';
    btn.title = 'Lightweight browser';
    btn.setAttribute('aria-label', 'Lightweight browser');
    btn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    const god = document.getElementById('aicmd');
    if(god && god.parentNode === bar) bar.insertBefore(btn, god.nextSibling);
    else bar.appendChild(btn);
  }

  addEventListener('resize', () => applyPos());
  addEventListener('keydown', e => {
    if(e.key === 'Escape' && box && box.classList.contains('on')) close();
  });

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountButton(0), {once: true});
  else mountButton(0);

  root.thrydBrowser = {
    open, close, toggle,
    navigate: u => open(u),
    state: () => ({open: !!(box && box.classList.contains('on')), url: hIdx >= 0 ? hist[hIdx] : null, historyLen: hist.length}),
  };
})(typeof window !== 'undefined' ? window : globalThis);
