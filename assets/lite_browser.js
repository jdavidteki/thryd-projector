/* #thryd lightweight browser panel (Jesuye, 2026-12-28, staffroom):
   - Main menu button (#thrydbrowserbtn) right beside [[god]] (#aicmd) in #modes.
   - Opens/closes like [[god]] (#aibox): toggle button, Escape, or × in header.
   - Free-drag by header (mouse + touch), GRIP=120 px, double-tap header to recenter.
   - Routes external sites through Cloudflare Worker proxy (strips X-Frame-Options/CSP),
     auto-embeds YouTube/Vimeo/SoundCloud natively, and loads same-origin projector pages directly.
   - Audio coordination: automatically pauses Yoki / projector sound & page media whenever
     the browser plays audio or opens a media site, with one-tap & on-close resume.
   - DB sync: pushes every visit, search query, page title/snippet, and audio event to the
     Cloudflare KV ingest (/api/event) so thryd.db browser_visits stays in sync. */
(function(root){
  'use strict';
  const Q = (root.location && root.location.search) || '';
  if(/(?:^|[?&])slides=1(?:&|$)/.test(Q)) return;

  const POS_KEY = 'thryd_browser_pos_v2';
  const URL_KEY = 'thryd_browser_url_v1';
  const DB_KEY = 'thryd_browser_db_v1';
  const DEFAULT_URL = 'https://www.bing.com/';
  const PROXY_ORIGIN = 'https://thryd-browser-proxy.thryd-projector.workers.dev';
  const PROXY_BASE = PROXY_ORIGIN + '/?u=';
  const DISTILL_BASE = PROXY_ORIGIN + '/distill?u=';
  const MODE_KEY = 'thryd_browser_mode_v2';
  const MIRROR_API = PROXY_ORIGIN + '/api/mirror-url';
  const VOL_KEY = 'thryd_browser_vol_v1';
  const EVENT_API = PROXY_ORIGIN + '/api/event';
  const GRIP = 120;

  const css = document.createElement('style');
  css.textContent = [
    '#thrydbrowserbtn{min-width:auto;white-space:nowrap}',
    '#thrydbrowserbtn.active{border-color:#ffd76a;color:#ffd76a}',
    '#tbbox{position:fixed;left:50%;top:5vh;top:5dvh;bottom:auto;transform:translateX(-50%);z-index:10065;display:none;flex-direction:column;'
      + 'width:min(94vw,760px);height:90vh;height:90dvh;min-height:88dvh;max-height:92dvh;min-width:300px;overflow:hidden;'
      + 'border-radius:14px;background:rgba(16,15,13,.92);-webkit-backdrop-filter:blur(10px) saturate(1.1);backdrop-filter:blur(10px) saturate(1.1);'
      + 'border:1px solid rgba(255,215,106,.24);box-shadow:0 10px 34px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.05);'
      + 'font:600 13px ui-monospace,Menlo,Consolas,monospace;color:#fff;resize:both}',
    '#tbbox.on{display:flex}',
    '#tbhead{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:7px 10px 6px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;'
      + 'font:700 12px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.05em;color:#ffd76a;'
      + 'background:rgba(255,215,106,.06);border-bottom:1px solid rgba(255,255,255,.08)}',
    '#tbhead:active{cursor:grabbing}',
    "#tbhead .tbgrip{flex:1 1 auto;height:4px;margin:0 4px;background:radial-gradient(circle,rgba(255,255,255,.28) 1.2px,transparent 1.6px) 0 0/7px 4px repeat-x;opacity:.8}",
    '#tbhead button{flex:0 0 auto;touch-action:manipulation;min-width:26px;height:24px;padding:0 6px;border-radius:6px;'
      + 'background:#1e1c18;color:#e6dfd0;border:1px solid rgba(255,255,255,.14);font:600 12px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#tbhead button:hover{border-color:#ffd76a;color:#ffd76a}',
    '#tbhead button.tbaudio-on{border-color:#ffd76a;color:#ffd76a;background:rgba(255,215,106,.14)}',
    '#tbvolbar{display:flex;align-items:center;gap:6px;padding:5px 10px;border-bottom:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.025);font-size:11px;color:rgba(255,255,255,.78)}',
    '#tbvolbar button{min-width:26px;height:24px;padding:0 7px;border-radius:7px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#f3ebd9;font-size:13px;font-weight:700;cursor:pointer;line-height:1}',
    '#tbvolbar button:active,#tbvolbar button:hover{border-color:#ffd76a;color:#ffd76a}',
    '#tbvol{flex:1;min-width:60px;height:6px;accent-color:#ffd76a;cursor:pointer;margin:0}',
    '#tbvolpct{min-width:34px;text-align:right;font-variant-numeric:tabular-nums;color:#ffd76a;font-weight:700}',
    '#tbbar{flex:0 0 auto;display:flex;align-items:center;gap:5px;padding:7px 10px 6px;border-bottom:1px solid rgba(255,255,255,.07)}',
    '#tbbar .tbnav{flex:0 0 auto;min-width:28px;height:32px;padding:0 7px;border-radius:7px;background:#222;color:#eee;border:1px solid #4a463d;cursor:pointer;font:600 13px/1 ui-sans-serif,system-ui,sans-serif}',
    '#tbbar .tbnav:disabled{opacity:.38;cursor:default}',
    '#tbbar .tbnav:not(:disabled):hover{border-color:#ffd76a;color:#ffd76a}',
    '#tburl{flex:1 1 auto;min-width:0;height:32px;padding:0 9px;border-radius:7px;background:#1b1a17;color:#fff;border:1px solid #555;outline:none;'
      + "font:400 13px/1.2 'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}",
    '#tburl:focus{border-color:#ffd76a}',
    '#tbgo{flex:0 0 auto;height:32px;padding:0 11px;border-radius:7px;background:#ffd76a;color:#111;border:1px solid #c9a227;font:700 12px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#tbwrap{flex:1 1 auto;min-height:0;position:relative;background:#111}',
    '#tbrelay{position:absolute;inset:0;z-index:6;display:none;flex-direction:column;overflow-x:hidden;overflow-y:auto;background:#0e0d0b;color:#f3ebd9;padding:8px;gap:8px}',
    '#tbrelay.on{display:flex}',
    '#tbrelay .tbrelaymsg{margin:auto auto 0;font:700 16px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#ffd76a;text-align:center}',
    '#tbrelay .tbrelaysub{margin:0 auto auto;font:600 11px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#c7bfa9;text-align:center;word-break:break-all}',
    '#tbrelay .tbrelayhead{flex:0 0 auto}',
    '#tbrelay .tbrelaytitle{font:700 15px/1.3 ui-monospace,Menlo,Consolas,monospace;color:#ffd76a}',
    '#tbrelay .tbrelayurl{font:600 11px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#c7bfa9;word-break:break-all}',
    '#tbrelay .tbrelayshot{display:block;width:100%;max-width:100%;height:auto;margin:0;border-radius:8px;border:1px solid rgba(255,215,106,.2);cursor:pointer;touch-action:manipulation}',
    '#tbrelay .tbrelaybar{display:flex;gap:6px;flex:0 0 auto}',
    '#tbrelay .tbrelaybar button{flex:1 1 0;min-width:0;height:34px;border-radius:7px;border:1px solid rgba(255,215,106,.35);background:#1e1c18;color:#ffd76a;font:700 12px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#tbrelay .tbrelaystate{flex:0 0 auto;font:600 11px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#ffd76a;text-align:center}',
    '#tbrelay .tbrelaytext{white-space:pre-wrap;font:500 12px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#e6dfd0}',
    '#tbframe{width:100%;height:100%;border:0;display:block;background:#fff}',
    '#tbfoot{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 10px;'
      + 'font:400 11px/1.3 ui-sans-serif,system-ui,sans-serif;color:#9a9384;background:rgba(0,0,0,.35);border-top:1px solid rgba(255,255,255,.06)}',
    '#tbfoot .tbstat{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1 1 auto;min-width:0}',
    '#tbfoot .tbrs{display:none;flex:0 0 auto;padding:2px 7px;border-radius:999px;background:rgba(255,215,106,.16);color:#ffd76a;border:1px solid rgba(255,215,106,.38);font:600 11px/1.2 ui-sans-serif,system-ui,sans-serif;cursor:pointer}',
    '#tbfoot .tbrs.on{display:inline-block}',
    '#tbfoot a{color:#ffd76a;text-decoration:none;flex:0 0 auto}',
    '#tbfoot a:hover{text-decoration:underline}'
  ].join('\n');
  document.head.appendChild(css);

  let box = null, inp = null, frame = null, btn = null, backB = null, fwdB = null, statEl = null, extA = null, audB = null, resB = null, modeB = null;
  let browserMode = 'live';
  let liveMirrorUrl = "https://provide-continent-steady-democrats.trycloudflare.com";
  let liveFrameActive = false;
  const knownMirrors = new Set([liveMirrorUrl]);
  let mirrorLoadedAt = 0, mirrorBroken = false, mirrorHealthy = false, mirrorEverHealthy = false;
  let mirrorLastCheck = 0, mirrorChildAlive = 0;
  let mirrorTarget = '', mirrorUndelivered = false;
  let mirrorRefreshPromise = null, mirrorCheckPromise = null;
  let mirrorPollTimer = null, mirrorWatchTimer = null, mirrorRetryTimer = null;

  function mirrorOrigin(u){ try { return new URL(u).origin; } catch(e){ return ''; } }
  function mirrorPanelOpen(){ return !!(box && box.classList.contains('on')); }
  function shownMirror(){
    if(!frame || !liveFrameActive || browserMode !== 'live') return '';
    const src = frame.getAttribute('src') || '';
    if(!/^https?:\/\//i.test(src)) return '';
    const origin = mirrorOrigin(src);
    return knownMirrors.has(origin) ? origin : '';
  }
  function resetMirrorTracking(){
    mirrorLoadedAt = Date.now();
    mirrorLastCheck = Date.now();
    mirrorHealthy = false;
    mirrorBroken = false;
    mirrorEverHealthy = false;
    mirrorChildAlive = 0;
  }
  function mirrorGet(url, json){
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timer;
    const p = fetch(url, ctl ? {cache:'no-store', signal:ctl.signal} : {cache:'no-store'}).then(r => {
      if(!r.ok) throw new Error('HTTP ' + r.status);
      return json ? r.json() : true;
    });
    return Promise.race([
      p,
      new Promise((_, reject) => {
        timer = setTimeout(() => { try { if(ctl) ctl.abort(); } catch(e){} reject(new Error('timeout')); }, 7000);
      })
    ]).finally(() => clearTimeout(timer));
  }
  function probeMirrorSocket(base){
    return new Promise(resolve => {
      let sock = null, finished = false;
      const timer = setTimeout(() => finish(false), 6000);
      function finish(ok){
        if(finished) return;
        finished = true;
        clearTimeout(timer);
        if(sock){
          sock.onopen = sock.onerror = sock.onclose = null;
          try { sock.close(); } catch(e){}
        }
        resolve(ok);
      }
      try {
        sock = new WebSocket(base.replace(/^http/, 'ws') + '/ws');
        sock.onopen = () => finish(true);
        sock.onerror = () => finish(false);
        sock.onclose = () => finish(false);
      } catch(e){ finish(false); }
    });
  }
  function reconnectMirror(){
    if(!shownMirror()) return;
    // Preserve the remote browser's current page unless a requested navigation never reached it.
    const target = (mirrorUndelivered || !mirrorEverHealthy) ? mirrorTarget : '';
    const src = liveMirrorUrl + '/?' + (target ? 'u=' + encodeURIComponent(target) + '&' : '')
      + 'vol=' + encodeURIComponent(browserVol) + '&_r=' + Date.now();
    liveFrameActive = true;
    frame.src = src;
    resetMirrorTracking();
    if(!target) mirrorEverHealthy = true;
    else mirrorUndelivered = true;
  }
  function switchMirrorIfChanged(){
    const shown = shownMirror();
    if(shown && mirrorPanelOpen() && shown !== mirrorOrigin(liveMirrorUrl)){
      reconnectMirror();
      return true;
    }
    return false;
  }
  function refreshMirrorUrl(){
    if(mirrorRefreshPromise) return mirrorRefreshPromise;
    mirrorRefreshPromise = (async () => {
      try {
        const d = await mirrorGet(MIRROR_API + '?t=' + Date.now(), true);
        if(d && typeof d.url === 'string' && /^https:\/\//.test(d.url)){
          const origin = mirrorOrigin(d.url);
          if(origin){ liveMirrorUrl = origin; knownMirrors.add(origin); }
        }
      } catch(e){}
      switchMirrorIfChanged();
    })().finally(() => { mirrorRefreshPromise = null; });
    return mirrorRefreshPromise;
  }
  function checkMirror(){
    if(mirrorCheckPromise) return mirrorCheckPromise;
    const shown = shownMirror();
    if(!shown || !mirrorPanelOpen()) return Promise.resolve();
    if(switchMirrorIfChanged()) return Promise.resolve();
    mirrorCheckPromise = (async () => {
      const startedSrc = frame.getAttribute('src');
      mirrorLastCheck = Date.now();
      let ok = false;
      try {
        ok = !!(await mirrorGet(shown + '/?_health=' + Date.now(), false));
        if(ok) ok = await probeMirrorSocket(shown);
      } catch(e){ ok = false; }
      if(!frame || frame.getAttribute('src') !== startedSrc || shownMirror() !== shown) return;
      if(ok){
        const recovered = mirrorBroken;
        mirrorBroken = false;
        if(recovered){
          if(mirrorPanelOpen()) reconnectMirror();
        } else {
          mirrorHealthy = true;
          mirrorEverHealthy = true;
          mirrorUndelivered = false;
        }
        relayMirrorLive();
        return;
      }
      if(!mirrorEverHealthy && mirrorTarget) mirrorUndelivered = true;
      mirrorHealthy = false;
      mirrorBroken = true;
      await refreshMirrorUrl();
    })().finally(() => { mirrorCheckPromise = null; });
    return mirrorCheckPromise;
  }
  function mirrorFailed(){
    if(!shownMirror() || !mirrorPanelOpen() || mirrorRetryTimer) return;
    mirrorRetryTimer = setTimeout(async () => {
      if(!shownMirror() || !mirrorPanelOpen()){ mirrorRetryTimer = null; return; }
      try {
        await refreshMirrorUrl();
        await checkMirror();
      } finally {
        mirrorRetryTimer = null;
      }
    }, 1000);
  }
  function stopMirrorWatch(){
    clearInterval(mirrorPollTimer); clearInterval(mirrorWatchTimer); clearTimeout(mirrorRetryTimer);
    mirrorPollTimer = mirrorWatchTimer = mirrorRetryTimer = null;
  }
  function startMirrorWatch(){
    stopMirrorWatch();
    switchMirrorIfChanged();
    const now = Date.now();
    mirrorLoadedAt = now;
    mirrorChildAlive = 0;
    refreshMirrorUrl();
    mirrorPollTimer = setInterval(async () => {
      if(!mirrorPanelOpen()){ stopMirrorWatch(); return; }
      await refreshMirrorUrl();
      if(mirrorPanelOpen()) await checkMirror();
    }, 60000);
    mirrorWatchTimer = setInterval(async () => {
      if(!mirrorPanelOpen()){ stopMirrorWatch(); return; }
      if(!shownMirror() || switchMirrorIfChanged()) return;
      const t = Date.now();
      const stalled = (!mirrorHealthy && t - mirrorLoadedAt >= 10000)
        || (mirrorChildAlive && t - mirrorChildAlive >= 15000);
      if(mirrorBroken || stalled){
        if(t - mirrorLastCheck >= 4000){
          await refreshMirrorUrl();
          await checkMirror();
        }
      }
    }, 5000);
  }
  function bindMirrorFrame(){
    frame.addEventListener('load', () => {
      if(!shownMirror() || !mirrorPanelOpen()) return;
      if(switchMirrorIfChanged()) return;
      const pending = mirrorCheckPromise;
      if(pending) pending.then(() => checkMirror());
      else checkMirror();
    });
    frame.addEventListener('error', () => {
      if(!shownMirror()) return;
      if(!mirrorEverHealthy && mirrorTarget) mirrorUndelivered = true;
      mirrorHealthy = false;
      mirrorBroken = true;
      mirrorFailed();
    });
  }
  addEventListener('message', ev => {
    if(!ev || !ev.data || typeof ev.data !== 'object' || !frame || ev.source !== frame.contentWindow) return;
    const shown = shownMirror();
    if(!shown || ev.origin !== shown || ev.data.type !== 'thryd-live-connection') return;
    mirrorChildAlive = Date.now();
    if(ev.data.state === 'connected'){
      relayMirrorLive();
      mirrorHealthy = true;
      mirrorEverHealthy = true;
      mirrorBroken = false;
      mirrorUndelivered = false;
    } else if(ev.data.state === 'disconnected'){
      mirrorHealthy = false;
      mirrorBroken = true;
      mirrorFailed();
    }
  });
  function resumeMirrorWatch(){
    if(!mirrorPanelOpen()) return;
    mirrorLoadedAt = Date.now();
    mirrorChildAlive = 0;
    refreshMirrorUrl().then(() => checkMirror());
  }
  addEventListener('online', resumeMirrorWatch);
  document.addEventListener('visibilitychange', () => {
    if(document.visibilityState === 'visible') resumeMirrorWatch();
  });

  // ---------- Vercel relay fallback (v785, Jesuye 29 Dec 2026 1:13 PM ET: "add vercel so it wakes you up and you process requests")
  // The free Cloudflare mirror stays the main path. If the live mirror has not connected within a few
  // seconds, the requested page is queued on the always-on Vercel relay, which wakes Chief of Staff;
  // the box opens it in the live Chrome and posts back the final URL, title, text and a screenshot.
  // The panel shows that result and keeps retrying the live mirror, switching back as soon as it connects.
  const RELAY = 'https://thryd-browser-relay.vercel.app';
  const RELAY_QUEUE = 'https://thryd-browser-proxy.thryd-projector.workers.dev/api/relay';
  const RELAY_WAIT_MS = 6000;
  let relayEl = null, relayTimer = null, relayPollTimer = null, relayId = '', relayKey = '', relayActive = false, relayShownFor = '';
  let relayDownSince = 0;

  function relayEnsureEl(){
    if(relayEl || !box) return relayEl;
    const wrap = document.getElementById('tbwrap');
    if(!wrap) return null;
    relayEl = document.createElement('div');
    relayEl.id = 'tbrelay';
    relayEl.setAttribute('aria-live', 'polite');
    wrap.appendChild(relayEl);
    return relayEl;
  }
  function relayHide(){
    relayActive = false;
    relayId = '';
    relayKey = '';
    clearTimeout(relayPollTimer); relayPollTimer = null;
    if(relayEl){ relayEl.classList.remove('on'); relayEl.innerHTML = ''; }
  }
  function relayMirrorLive(){
    // Called when the live mirror is confirmed connected: go back to the mirror.
    relayDownSince = 0;
    if(relayActive) relayHide();
  }
  function relayMsg(text, sub){
    const el = relayEnsureEl();
    if(!el) return;
    el.classList.add('on');
    el.innerHTML = '';
    const m = document.createElement('div'); m.className = 'tbrelaymsg'; m.textContent = text;
    el.appendChild(m);
    if(sub){ const s = document.createElement('div'); s.className = 'tbrelaysub'; s.textContent = sub; el.appendChild(s); }
  }
  function relayRender(result){
    const el = relayEnsureEl();
    if(!el) return;
    el.classList.add('on');
    el.innerHTML = '';
    const state = document.createElement('div');
    state.className = 'tbrelaystate';
    state.textContent = 'snapshot mode — tap to interact, updates in ~5s';
    el.appendChild(state);
    const bar = document.createElement('div');
    bar.className = 'tbrelaybar';
    const mk = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); fn(); });
      bar.appendChild(b);
    };
    mk('←', () => relayEnqueue('back', ''));
    mk('→', () => relayEnqueue('forward', ''));
    mk('↑', () => relayEnqueue('scroll', '', 0, {dy: -600}));
    mk('↓', () => relayEnqueue('scroll', '', 0, {dy: 600}));
    el.appendChild(bar);
    if(result.screenshot){
      const img = document.createElement('img');
      img.className = 'tbrelayshot';
      img.alt = result.title || 'page snapshot';
      img.src = result.screenshot;
      img.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const rect = img.getBoundingClientRect();
        if(!rect.width || !rect.height) return;
        const x = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
        relayEnqueue('click', '', 0, {x: x, y: y});
      });
      el.appendChild(img);
    }
    if(result.final_url){
      if(inp && document.activeElement !== inp) inp.value = result.final_url;
      if(statEl) statEl.textContent = (result.title ? result.title + ' · ' : '') + result.final_url;
    }
  }
  function relayPoll(id, key){
    clearTimeout(relayPollTimer);
    const started = Date.now();
    const tick = async () => {
      if(!relayActive || relayId !== id || relayKey !== key) return;
      if(mirrorHealthy && shownMirror()){ relayMirrorLive(); return; }
      try {
        let r;
        try {
          r = await fetch(RELAY_QUEUE + '/status?id=' + encodeURIComponent(id), {cache:'no-store'});
        } catch(e) {
          if(!relayActive || relayId !== id || relayKey !== key) return;
          r = await fetch(RELAY + '/api/status?id=' + encodeURIComponent(id), {cache:'no-store'});
        }
        const d = await r.json();
        if(!relayActive || relayId !== id || relayKey !== key) return;
        if(d && d.status === 'done' && d.result){ relayRender(d.result); return; }
        if(d && d.status === 'error'){
          relayMsg('the engine could not open this page', (d.result && d.result.error) || '');
          return;
        }
        if(r.status === 404 || r.status === 400){
          relayMsg('this page request has expired', 'open another address to retry · the live mirror keeps retrying');
          return;
        }
      } catch(e){}
      if(!relayActive || relayId !== id || relayKey !== key) return;
      const elapsed = Date.now() - started;
      if(elapsed >= 30 * 60 * 1000){
        relayMsg('still waiting for the engine…', 'stopped checking this request · open another address to retry');
        return;
      }
      // Poll quickly for about two minutes after a request, then slow down.
      let delay = elapsed < 2 * 60 * 1000 ? 1500 : 15000;
      if(document.hidden) delay = Math.max(delay, 8000);
      relayPollTimer = setTimeout(tick, delay);
    };
    relayPollTimer = setTimeout(tick, 1000);
  }
  async function relayEnqueue(action, url, retry, extra){
    extra = extra || {};
    const key = action + '|' + (url || '') + '|' + (extra.x == null ? '' : extra.x) + '|' + (extra.y == null ? '' : extra.y) + '|' + (extra.dy == null ? '' : extra.dy) + '|' + Date.now();
    const interactive = action === 'click' || action === 'scroll' || action === 'back' || action === 'forward';
    relayActive = true;
    relayKey = key;
    relayId = '';
    clearTimeout(relayPollTimer); relayPollTimer = null;
    if(!retry && !interactive) relayMsg('waking the engine…', url || '');
    else if(!retry && interactive && relayEl){
      const st = relayEl.querySelector('.tbrelaystate');
      if(st) st.textContent = 'snapshot mode — updating…';
    }
    const attempt = retry || 0;
    const again = (message, error) => {
      if(!relayActive || relayKey !== key) return;
      const delays = [8000, 20000, 45000];
      if(error === 'daily_limit' || attempt >= delays.length){
        relayMsg('the engine is unavailable right now', 'open another address to retry · the live mirror keeps retrying');
        return;
      }
      if(!interactive) relayMsg('waking the engine…', message);
      relayPollTimer = setTimeout(() => {
        if(!relayActive || relayKey !== key || relayId) return;
        if(mirrorHealthy && shownMirror()){ relayMirrorLive(); return; }
        relayEnqueue(action, url, attempt + 1, extra);
      }, delays[attempt]);
    };
    try {
      const payload = {url: url || '', action: action || 'goto', client: 'projector-panel'};
      if(action === 'click'){ payload.x = extra.x; payload.y = extra.y; }
      if(action === 'scroll'){ payload.dy = extra.dy; }
      const r = await fetch(RELAY + '/api/enqueue', {
        method: 'POST',
        headers: {'Content-Type': 'text/plain'},
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if(!relayActive || relayKey !== key) return;
      if(d && d.ok && d.id){ relayId = d.id; relayPoll(d.id, key); }
      else again('relay busy, retrying', d && d.error);
    } catch(e){
      again('relay unreachable, retrying', '');
    }
  }
  function relayCurrentTarget(){
    return mirrorTarget || ((hIdx >= 0 && hist[hIdx]) || '') || DEFAULT_URL;
  }
  function relayTick(){
    if(!mirrorPanelOpen() || browserMode !== 'live'){ if(relayActive) relayHide(); return; }
    if(!liveFrameActive) return;
    if(mirrorHealthy && shownMirror()){ relayMirrorLive(); return; }
    const down = mirrorBroken || !mirrorHealthy;
    if(!down) return;
    if(!relayDownSince) relayDownSince = Date.now();
    if(Date.now() - relayDownSince < RELAY_WAIT_MS) return;
    const target = relayCurrentTarget();
    if(!/^https?:\/\//i.test(target)) return;
    if(relayActive) return;
    relayEnqueue('goto', target);
  }
  function relayStartTimer(){
    clearInterval(relayTimer);
    relayDownSince = Date.now();
    relayTimer = setInterval(relayTick, 1500);
  }
  function relayStopTimer(){
    clearInterval(relayTimer); relayTimer = null;
    relayHide();
  }
  refreshMirrorUrl();
  let browserVol = 0.7;
  let lastNonZeroVol = 0.7;
  let volRange = null, volBtn = null, volPct = null;
  try { const sv = parseFloat(localStorage.getItem(VOL_KEY)); if(isFinite(sv) && sv >= 0 && sv <= 1){ browserVol = sv; if(sv > 0) lastNonZeroVol = sv; } } catch(e){}
  function pushBrowserVolume(explicit){
    try { if(frame && frame.contentWindow) frame.contentWindow.postMessage({type:'thryd-browser-set-volume', volume: browserVol, explicit: !!explicit}, '*'); } catch(e){}
    try {
      const doc = frame && (frame.contentDocument || (frame.contentWindow && frame.contentWindow.document));
      if(doc) doc.querySelectorAll('audio, video').forEach(el => { try { el.volume = browserVol; if(browserVol <= 0.001) el.muted = true; else if(explicit) el.muted = false; } catch(e){} });
    } catch(e){}
  }
  function syncVolUi(){
    const pct = Math.round(browserVol * 100);
    if(volRange) volRange.value = String(browserVol);
    if(volPct) volPct.textContent = pct + '%';
    if(volBtn){
      volBtn.textContent = browserVol <= 0.001 ? '🔇' : (browserVol < 0.45 ? '🔉' : '🔊');
      volBtn.title = 'Browser volume (' + pct + '%) — tap to mute/unmute browser only';
    }
  }
  function setBrowserVolume(v){
    const nv = Math.max(0, Math.min(1, Number(v)));
    if(!isFinite(nv)) return;
    browserVol = nv;
    if(nv > 0.01) lastNonZeroVol = nv;
    try { localStorage.setItem(VOL_KEY, String(browserVol)); } catch(e){}
    syncVolUi();
    pushBrowserVolume(true);
  }
  function keepProjectorPlaying(){
    if(browserTookAudio) return;
    const kick = () => {
      if(browserTookAudio) return;
      try {
        const ts = root.thrydSound || root.thrydLofi;
        if(ts && typeof ts.state === 'function'){
          const st = ts.state();
          if(st && st.want && st.paused && typeof ts.start === 'function') ts.start();
        }
      } catch(e){}
    };
    kick();
    setTimeout(kick, 350);
    setTimeout(kick, 1000);
  }
  try { const m = localStorage.getItem(MODE_KEY); if(m === 'live' || m === 'raw' || m === 'reader') browserMode = m; } catch(e){}
  let pos = null, booted = false;
  const hist = [];
  let hIdx = -1;
  let lastLoggedKey = '';

  // Audio coordination state
  let savedSoundModes = null;
  let pausedDomMedia = [];
  let browserTookAudio = false;

  try { const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); if(p && isFinite(p.left) && isFinite(p.top)) pos = {left: +p.left, top: +p.top}; } catch(e){}

  function currentRunId(){
    try {
      const S = root.thrydStage || root.ST;
      if(S && typeof S.currentRun === 'function') return String(S.currentRun() || '');
    } catch(e){}
    try {
      const m = (document.body && document.body.innerText || '').match(/\brun-[a-f0-9]{6}\b/i);
      if(m) return m[0];
    } catch(e){}
    return '';
  }

  function extractQuery(url){
    try {
      const u = new URL(url, root.location.href);
      return u.searchParams.get('q') || u.searchParams.get('search') || u.searchParams.get('query') || '';
    } catch(e){ return ''; }
  }

  function extractHost(url){
    try { return new URL(url, root.location.href).hostname; } catch(e){ return ''; }
  }

  function pushToDb(rec){
    if(!rec || !rec.url || rec.url === 'about:blank') return;
    const dedupe = (rec.kind || 'visit') + '|' + rec.url + '|' + (rec.title || '');
    if(dedupe === lastLoggedKey) return;
    lastLoggedKey = dedupe;
    const ts = Date.now();
    const payload = {
      id: ts + '-' + Math.random().toString(36).slice(2, 8),
      ts,
      visited_at: new Date(ts).toISOString(),
      run_id: currentRunId(),
      kind: rec.kind || (rec.query ? 'search' : 'visit'),
      url: String(rec.url).slice(0, 1024),
      host: extractHost(rec.url).slice(0, 180),
      title: String(rec.title || '').slice(0, 220),
      query: String(rec.query || extractQuery(rec.url) || '').slice(0, 260),
      snippet: String(rec.snippet || '').slice(0, 400),
      audio_played: rec.audio_played ? 1 : 0,
    };
    try {
      const arr = JSON.parse(localStorage.getItem(DB_KEY) || '[]');
      arr.push(payload);
      if(arr.length > 200) arr.splice(0, arr.length - 200);
      localStorage.setItem(DB_KEY, JSON.stringify(arr));
    } catch(e){}
    const body = JSON.stringify(payload);
    try {
      fetch(EVENT_API, {
        method: 'POST',
        keepalive: true,
        cache: 'no-store',
        headers: {'Content-Type': 'text/plain;charset=UTF-8'},
        body,
      }).catch(() => {
        try { navigator.sendBeacon && navigator.sendBeacon(EVENT_API, new Blob([body], {type: 'text/plain;charset=UTF-8'})); } catch(e){}
      });
    } catch(e){
      try { navigator.sendBeacon && navigator.sendBeacon(EVENT_API, new Blob([body], {type: 'text/plain;charset=UTF-8'})); } catch(e2){}
    }
  }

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
    if(box){ box.style.left = '50%'; box.style.top = '5vh'; box.style.transform = 'translateX(-50%)'; }
  }

  // ---------- Audio coordination
  function syncAudioUi(){
    if(audB){
      audB.classList.toggle('tbaudio-on', browserTookAudio);
      audB.textContent = browserTookAudio ? '🔇' : '🔊';
      audB.title = browserTookAudio ? 'Projector audio paused — tap to resume projector sound' : 'Pause projector audio for browser';
    }
    if(resB) resB.classList.toggle('on', browserTookAudio);
  }

  function pauseProjectorAudio(reason){
    let pausedAny = false;
    try {
      const ts = root.thrydSound || root.thrydLofi;
      if(ts && typeof ts.state === 'function'){
        const st = ts.state();
        const activeModes = (Array.isArray(st.modes) && st.modes.length)
          ? st.modes.filter(m => m && m !== 'off')
          : (st.mode && st.mode !== 'off' ? [st.mode] : []);
        const isOn = activeModes.length > 0 && (st.want || !st.muted || !st.paused);
        if(isOn){
          if(!savedSoundModes) savedSoundModes = activeModes.slice();
          if(typeof ts.stop === 'function') ts.stop();
          else if(typeof ts.set === 'function') ts.set('off');
          pausedAny = true;
        }
      }
    } catch(e){}
    try {
      document.querySelectorAll('audio, video').forEach(el => {
        if(!el.paused && !el.ended){
          el.pause();
          if(pausedDomMedia.indexOf(el) < 0) pausedDomMedia.push(el);
          pausedAny = true;
        }
      });
    } catch(e){}
    if(pausedAny || reason === 'manual'){
      browserTookAudio = true;
      syncAudioUi();
    }
    return pausedAny;
  }

  function resumeProjectorAudio(){
    try {
      const ts = root.thrydSound || root.thrydLofi;
      if(savedSoundModes && savedSoundModes.length && ts && typeof ts.set === 'function'){
        ts.set(savedSoundModes.length === 1 ? savedSoundModes[0] : savedSoundModes);
      }
    } catch(e){}
    try {
      pausedDomMedia.forEach(el => {
        if(el && el.isConnected){
          const p = el.play();
          if(p && p.catch) p.catch(() => {});
        }
      });
    } catch(e){}
    savedSoundModes = null;
    pausedDomMedia = [];
    browserTookAudio = false;
    syncAudioUi();
  }

  function isMediaUrl(u){
    const s = String(u || '').toLowerCase();
    if(/^(?:videos\/?|podcasts\/?)/i.test(s)) return true;
    if(/\.(?:mp3|mp4|m4a|wav|ogg|webm|m3u8)(?:[?#]|$)/i.test(s)) return true;
    return /(?:youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com|soundcloud\.com|spotify\.com|twitch\.tv|tiktok\.com|bandcamp\.com|mixcloud\.com|music\.apple\.com|podcasts\.apple\.com)/i.test(s);
  }

  function isSameOriginPath(u){
    if(/^(?:videos\/?|podcasts\/?|lovemap\.html|\?mode=|\/)/i.test(u)) return true;
    try {
      const parsed = new URL(u, root.location.href);
      return parsed.origin === root.location.origin;
    } catch(e){ return false; }
  }

  function normalizeTarget(raw){
    const s = String(raw || '').trim();
    if(!s) return DEFAULT_URL;
    if(/^(?:https?:\/\/|about:)/i.test(s)) return s;
    if(/^(?:videos\/?|podcasts\/?|lovemap\.html|\?mode=)/i.test(s)) return s;
    if(/^[^\s]+\.[a-z]{2,}(?:\/.*)?$/i.test(s)) return 'https://' + s;
    return 'https://www.bing.com/search?q=' + encodeURIComponent(s);
  }

  function toFrameSrc(target){
    if(!target || target === 'about:blank') return 'about:blank';
    if(isSameOriginPath(target)) return target;
    try {
      const u = new URL(target);
      const h = u.hostname.replace(/^www\.|^m\./i, '').toLowerCase();
      if(h === 'youtube.com' || h === 'music.youtube.com'){
        const vid = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,})/) || [])[1];
        if(vid) return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?autoplay=1&rel=0&enablejsapi=1';
      }
      if(h === 'youtu.be'){
        const vid = u.pathname.replace(/^\/+/, '').split('/')[0];
        if(vid) return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?autoplay=1&rel=0&enablejsapi=1';
      }
      if(h === 'vimeo.com'){
        const vid = (u.pathname.match(/^\/(\d+)/) || [])[1];
        if(vid) return 'https://player.vimeo.com/video/' + vid + '?autoplay=1';
      }
      if(h === 'soundcloud.com' && u.pathname.split('/').filter(Boolean).length >= 2){
        return 'https://w.soundcloud.com/player/?url=' + encodeURIComponent(target) + '&auto_play=true';
      }
    } catch(e){}
    if(browserMode === 'live' && liveMirrorUrl){
      return liveMirrorUrl + '/?u=' + encodeURIComponent(target) + '&vol=' + encodeURIComponent(browserVol);
    }
    return (browserMode === 'reader' ? DISTILL_BASE : PROXY_BASE) + encodeURIComponent(target);
  }

  function syncNav(){
    if(browserMode === 'live'){
      if(backB) backB.disabled = false;
      if(fwdB) fwdB.disabled = false;
      return;
    }
    if(backB) backB.disabled = hIdx <= 0;
    if(fwdB) fwdB.disabled = hIdx < 0 || hIdx >= hist.length - 1;
  }

  function loadUrl(url, push){
    ui();
    const raw = String(url || '').trim();
    const target = normalizeTarget(raw);
    const typedQuery = (!/^(?:https?:\/\/|about:|videos\/?|podcasts\/?|lovemap\.html|\?mode=)/i.test(raw) && !/^[^\s]+\.[a-z]{2,}(?:\/.*)?$/i.test(raw)) ? raw : extractQuery(target);
    if(push !== false){
      if(hIdx < hist.length - 1) hist.splice(hIdx + 1);
      if(hist[hIdx] !== target){ hist.push(target); hIdx = hist.length - 1; }
    }
    const media = isMediaUrl(target);
    if(inp) inp.value = target;
    if(frame){
      const mirrorSrc = toFrameSrc(target);
      const isLiveMirror = browserMode === 'live' && mirrorOrigin(mirrorSrc) === mirrorOrigin(liveMirrorUrl);
      if(browserMode === 'live' && liveFrameActive && !isSameOriginPath(target) && frame.contentWindow){
        if(isLiveMirror && shownMirror()){
          mirrorTarget = target;
          if(!mirrorHealthy || shownMirror() !== mirrorOrigin(liveMirrorUrl)){
            mirrorUndelivered = true;
            reconnectMirror();
            refreshMirrorUrl();
          } else {
            mirrorUndelivered = false;
            try { frame.contentWindow.postMessage({type:'thryd-live-cmd', cmd:'goto', url: target}, '*'); } catch(e){ frame.src = mirrorSrc; resetMirrorTracking(); }
          }
        } else {
          try { frame.contentWindow.postMessage({type:'thryd-live-cmd', cmd:'goto', url: target}, '*'); } catch(e){ frame.src = toFrameSrc(target); }
        }
      } else {
        liveFrameActive = (browserMode === 'live' && !isSameOriginPath(target) && !!liveMirrorUrl);
        if(isLiveMirror){
          mirrorTarget = target;
          mirrorUndelivered = false;
          resetMirrorTracking();
        }
        frame.src = mirrorSrc;
      }
    }
    if(relayActive && browserMode === 'live' && /^https?:\/\//i.test(target) && !(mirrorHealthy && shownMirror())){
      relayEnqueue('goto', target);
    }
    if(extA) extA.href = target;
    if(statEl) statEl.textContent = target;
    try { localStorage.setItem(URL_KEY, target); } catch(e){}
    pushToDb({url: target, query: typedQuery, kind: typedQuery ? 'search' : 'visit', audio_played: media ? 1 : 0});
    syncNav();
    return target;
  }

  function hookSameOriginAudio(){
    pushBrowserVolume();
    try {
      const doc = frame && frame.contentDocument;
      if(!doc || doc.__thrydAudioHooked) return;
      doc.__thrydAudioHooked = true;
      const curUrl = (hIdx >= 0 && hist[hIdx]) || '';
      if(doc.title) pushToDb({url: curUrl, title: doc.title, kind: 'visit'});
      const onPlay = e => {
        if(e && e.target && (e.target.tagName === 'AUDIO' || e.target.tagName === 'VIDEO')){
          pushToDb({url: curUrl, title: doc.title || '', kind: 'audio', audio_played: 1});
        }
      };
      doc.addEventListener('play', onPlay, true);
      doc.addEventListener('playing', onPlay, true);
    } catch(e){}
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

  // ---------- 🕘 History drawer: You + every character's live browser history (2026-12-28)
  const HIST_URL = 'story/browser_history.json';
  const CLEAR_KEY = 'thryd_browser_cleared_at_v1';
  function clearedAt(){ try { return Number(localStorage.getItem(CLEAR_KEY) || 0) || 0; } catch(e){ return 0; } }
  const KIND_ICON = {search: '🔍', visit: '🌐', video: '🎬', shop: '🛒', map: '📍', recipe: '🍳', news: '📰', private: '🕶️', audio: '🔊'};
  let histB = null, drawer = null, pillsEl = null, whoEl = null, listEl = null, histData = null, histSel = 'you', histLoading = false;

  const histCss = document.createElement('style');
  histCss.textContent = [
    '#tbhead button.tbhist-on{border-color:#ffd76a;color:#ffd76a;background:rgba(255,215,106,.14)}',
    '#tbhist{position:absolute;left:0;right:0;bottom:0;z-index:5;display:none;flex-direction:column;background:rgba(14,13,11,.97);'
      + 'border-top:1px solid rgba(255,215,106,.22);transform:translateX(100%);transition:transform .22s ease;font:500 12px/1.35 ui-sans-serif,system-ui,sans-serif;color:#eee}',
    '#tbhist.on{display:flex;transform:translateX(0)}',
    '#tbhist .tbhpills{flex:0 0 auto;display:flex;gap:6px;padding:8px 10px 6px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid rgba(255,255,255,.06)}',
    '#tbhist .tbhpills::-webkit-scrollbar{display:none}',
    '#tbhist .tbhpill{flex:0 0 auto;height:26px;padding:0 10px;border-radius:999px;background:#23211c;color:#ddd6c5;border:1px solid rgba(255,215,106,.22);font:600 12px/1 ui-sans-serif,system-ui,sans-serif;cursor:pointer;white-space:nowrap}',
    '#tbhist .tbhpill .n{opacity:.65;margin-left:5px;font-weight:500}',
    '#tbhist .tbhpill.sel{background:rgba(255,215,106,.18);border-color:#ffd76a;color:#ffd76a}',
    '#tbhist .tbhwho{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:6px 10px;color:#cfc7b6;border-bottom:1px solid rgba(255,255,255,.06)}',
    '#tbhist .tbhwho .who{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#tbhist .tbhwho .who b{color:#ffd76a}',
    '#tbhist .tbhwho button{flex:0 0 auto;height:24px;padding:0 8px;border-radius:6px;background:#1e1c18;color:#e6dfd0;border:1px solid rgba(255,255,255,.14);cursor:pointer;font:600 12px/1 ui-monospace,Menlo,Consolas,monospace}',
    '#tbhist .tbhwho button:hover{border-color:#ffd76a;color:#ffd76a}',
    '#tbhist .tbhlist{flex:1 1 auto;min-height:0;overflow-y:auto;padding:4px 6px 8px}',
    '#tbhist .tbhrow{display:flex;gap:9px;align-items:flex-start;width:100%;text-align:left;padding:7px 8px;border:0;border-radius:8px;background:transparent;color:inherit;cursor:pointer;font:inherit}',
    '#tbhist .tbhrow:hover,#tbhist .tbhrow:focus-visible{background:rgba(255,215,106,.09);outline:none}',
    '#tbhist .tbhrow .ic{flex:0 0 auto;font-size:15px;line-height:1.3}',
    '#tbhist .tbhrow .tx{flex:1 1 auto;min-width:0}',
    '#tbhist .tbhrow .ti{display:block;color:#fff;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#tbhist .tbhrow:hover .ti{color:#ffd76a;text-decoration:underline}',
    '#tbhist .tbhrow .mt{display:block;color:#9a9384;font-size:11px;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#tbhist .tbhrow .nt{display:inline-block;margin-top:3px;padding:1px 7px;border-radius:999px;background:rgba(255,215,106,.10);border:1px solid rgba(255,215,106,.25);color:#e8cf8a;font-size:10.5px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#tbhist .tbhempty{padding:22px 14px;color:#9a9384;text-align:center}'
  ].join('\n');
  document.head.appendChild(histCss);

  function relTime(ts){
    ts = Number(ts) || 0;
    if(!ts) return '';
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if(s < 60) return 'just now';
    if(s < 3600) return Math.floor(s / 60) + 'm ago';
    if(s < 86400) return Math.floor(s / 3600) + 'h ago';
    if(s < 7 * 86400) return Math.floor(s / 86400) + 'd ago';
    try { return new Date(ts).toLocaleDateString(); } catch(e){ return ''; }
  }

  function hostOf(u){
    const h = extractHost(u);
    return h ? h.replace(/^www\./, '') : String(u || '').split(/[?#]/)[0];
  }

  function localHistory(){
    try {
      const arr = JSON.parse(localStorage.getItem(DB_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch(e){ return []; }
  }

  function youEntries(){
    const remote = (histData && Array.isArray(histData.user_history)) ? histData.user_history : [];
    const seen = new Set(), out = [];
    remote.concat(localHistory()).forEach(e => {
      if(!e || !e.url || e.url === 'about:blank') return;
      const ts = Number(e.ts_ms || e.ts) || Date.parse(e.visited_at || '') || 0;
      const ca = clearedAt();
      if(ca && (!ts || ts <= ca)) return;
      const key = String(e.url) + '|' + Math.round(ts / 1000);
      const key2 = String(e.event_id || e.id || '');
      if(seen.has(key) || (key2 && seen.has(key2))) return;
      seen.add(key); if(key2) seen.add(key2);
      const q = e.query || extractQuery(e.url);
      out.push({
        kind: q ? 'search' : (e.kind || 'visit'),
        url: e.url,
        host: e.host || hostOf(e.url),
        title: e.title || q || e.url,
        query: q,
        ts_ms: ts,
        note: e.snippet || '',
      });
    });
    out.sort((a, b) => (b.ts_ms || 0) - (a.ts_ms || 0));
    return out.slice(0, 80);
  }

  function characters(){
    const list = (histData && Array.isArray(histData.characters)) ? histData.characters : [];
    const ca = clearedAt();
    if(!ca) return list;
    return list.map(c => {
      const ents = (c.entries || []).filter(e => {
        const ts = Number(e.ts_ms || e.ts) || Date.parse(e.visited_at || '') || 0;
        return ts > ca;
      });
      return Object.assign({}, c, { entries: ents, count: ents.length });
    });
  }

  function buildDrawer(){
    if(drawer) return;
    drawer = document.createElement('div');
    drawer.id = 'tbhist';
    drawer.setAttribute('role', 'region');
    drawer.setAttribute('aria-label', 'Browser history');
    pillsEl = document.createElement('div'); pillsEl.className = 'tbhpills';
    whoEl = document.createElement('div'); whoEl.className = 'tbhwho';
    listEl = document.createElement('div'); listEl.className = 'tbhlist';
    drawer.append(pillsEl, whoEl, listEl);
    box.appendChild(drawer);
    drawer.addEventListener('keydown', e => {
      if(e.key === 'Escape'){ e.stopPropagation(); closeHistory(); }
    });
  }

  function placeDrawer(){
    if(!drawer || !box) return;
    const hd = box.querySelector('#tbhead');
    drawer.style.top = ((hd ? hd.offsetTop + hd.offsetHeight : 32)) + 'px';
  }

  function pill(id, label, count){
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tbhpill' + (histSel === id ? ' sel' : '');
    b.textContent = label;
    const n = document.createElement('span'); n.className = 'n'; n.textContent = String(count);
    b.appendChild(n);
    b.addEventListener('click', e => { e.stopPropagation(); histSel = id; renderHistory(); });
    return b;
  }

  function stateBits(c){
    const bits = [];
    if(c.location) bits.push('📍 ' + c.location);
    if(c.mood) bits.push(c.mood);
    if(c.activity) bits.push(c.activity);
    return bits.join(' · ');
  }

  function renderHistory(){
    if(!drawer) return;
    pillsEl.textContent = '';
    const you = youEntries();
    pillsEl.appendChild(pill('you', 'You', you.length));
    characters().forEach(c => pillsEl.appendChild(pill(c.id, c.name || c.id, c.count != null ? c.count : (c.entries || []).length)));

    whoEl.textContent = '';
    const who = document.createElement('span'); who.className = 'who';
    const clearB = document.createElement('button'); clearB.type = 'button'; clearB.textContent = '🗑 Clear all'; clearB.title = 'Delete browser history for everyone including you';
    let clearArmed = false, clearArmTimer = null;
    clearB.addEventListener('click', e => {
      e.stopPropagation();
      if(!clearArmed){
        clearArmed = true;
        clearB.textContent = 'Confirm?';
        clearB.style.borderColor = '#ff6b6b';
        clearB.style.color = '#ff8a8a';
        clearTimeout(clearArmTimer);
        clearArmTimer = setTimeout(() => { clearArmed = false; clearB.textContent = '🗑 Clear all'; clearB.style.borderColor = ''; clearB.style.color = ''; }, 3500);
        return;
      }
      clearArmed = false;
      clearTimeout(clearArmTimer);
      clearB.disabled = true;
      clearB.textContent = 'Clearing…';
      const nowMs = Date.now();
      try { localStorage.setItem(CLEAR_KEY, String(nowMs)); } catch(err){}
      try { localStorage.setItem(DB_KEY, '[]'); } catch(err){}
      hist.length = 0; hIdx = -1; syncNav();
      if(histData){
        histData.user_history = [];
        if(Array.isArray(histData.characters)){
          histData.characters = histData.characters.map(c => Object.assign({}, c, { entries: [], count: 0 }));
        }
      }
      const reqs = [
        fetch(PROXY_ORIGIN + '/api/clear-history', { method: 'POST', keepalive: true }).catch(() => {}),
      ];
      if(liveMirrorUrl){
        reqs.push(fetch(liveMirrorUrl + '/api/clear-history', { method: 'POST', keepalive: true }).catch(() => {}));
      }
      Promise.all(reqs).finally(() => { renderHistory(); });
    });
    const refresh = document.createElement('button'); refresh.type = 'button'; refresh.textContent = '↻'; refresh.title = 'Refresh history';
    refresh.addEventListener('click', e => { e.stopPropagation(); loadHistory(); });
    const closeB = document.createElement('button'); closeB.type = 'button'; closeB.textContent = '×'; closeB.title = 'Close history';
    closeB.addEventListener('click', e => { e.stopPropagation(); closeHistory(); });

    let entries = [];
    if(histSel === 'you'){
      who.innerHTML = '<b>You</b> · your visits in 🌐 browser';
      entries = you;
    } else {
      const c = characters().find(x => x.id === histSel);
      if(c){
        const b = document.createElement('b'); b.textContent = c.name || c.id;
        who.appendChild(b);
        const sb = stateBits(c);
        who.appendChild(document.createTextNode(sb ? ' · ' + sb : ''));
        entries = (c.entries || []).slice().sort((a, b2) => (b2.ts_ms || 0) - (a.ts_ms || 0));
      } else {
        histSel = 'you';
        return renderHistory();
      }
    }
    whoEl.append(who, clearB, refresh, closeB);

    listEl.textContent = '';
    if(histLoading && !histData){
      const d = document.createElement('div'); d.className = 'tbhempty'; d.textContent = 'loading history…'; listEl.appendChild(d); return;
    }
    if(!entries.length){
      const d = document.createElement('div'); d.className = 'tbhempty';
      d.textContent = histSel === 'you' ? 'No browsing yet — open a page and it shows up here.' : 'No history for this character yet.';
      if(!histData && histSel !== 'you') d.textContent = 'Character history is not available yet.';
      listEl.appendChild(d);
      return;
    }
    entries.forEach(en => {
      const row = document.createElement('button');
      row.type = 'button'; row.className = 'tbhrow';
      row.title = en.url;
      const ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = KIND_ICON[en.kind] || '🌐';
      const tx = document.createElement('span'); tx.className = 'tx';
      const ti = document.createElement('span'); ti.className = 'ti'; ti.textContent = en.title || en.query || en.url;
      const mt = document.createElement('span'); mt.className = 'mt';
      const when = [relTime(en.ts_ms || Date.parse(en.visited_at || ''))];
      if(en.in_world_time) when.push('story ' + en.in_world_time);
      mt.textContent = [(en.host || hostOf(en.url)).replace(/^www\./, '')].concat(when.filter(Boolean)).join(' · ');
      tx.append(ti, mt);
      if(en.note){
        const nt = document.createElement('span'); nt.className = 'nt'; nt.textContent = en.note; tx.appendChild(nt);
      }
      row.append(ic, tx);
      row.addEventListener('click', e => {
        e.stopPropagation();
        closeHistory();
        loadUrl(en.url, true);
      });
      listEl.appendChild(row);
    });
  }

  function loadHistory(){
    histLoading = true;
    renderHistory();
    return fetch(HIST_URL + '?t=' + Date.now(), {cache: 'no-store'})
      .then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))
      .then(d => { histData = (d && typeof d === 'object') ? d : {characters: [], user_history: []}; })
      .catch(() => { if(!histData) histData = {characters: [], user_history: [], _error: true}; })
      .then(() => { histLoading = false; if(drawer && drawer.classList.contains('on')) renderHistory(); });
  }

  function openHistory(){
    ui();
    buildDrawer();
    placeDrawer();
    drawer.classList.add('on');
    if(histB) histB.classList.add('tbhist-on');
    loadHistory();
  }

  function closeHistory(){
    if(drawer) drawer.classList.remove('on');
    if(histB) histB.classList.remove('tbhist-on');
  }

  function toggleHistory(){
    if(drawer && drawer.classList.contains('on')) closeHistory();
    else openHistory();
  }

  function historyOpen(){
    return !!(drawer && drawer.classList.contains('on'));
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
    audB = document.createElement('button'); audB.type = 'button'; audB.textContent = '🔊'; audB.title = 'Pause projector audio for browser';
    const relB = document.createElement('button'); relB.type = 'button'; relB.textContent = '↺'; relB.title = 'Reload page';
    const popB = document.createElement('button'); popB.type = 'button'; popB.textContent = '↗'; popB.title = 'Open in new tab';
    const clsB = document.createElement('button'); clsB.type = 'button'; clsB.textContent = '×'; clsB.title = 'Close (Esc)';
    histB = document.createElement('button'); histB.type = 'button'; histB.id = 'tbhistbtn'; histB.textContent = '🕘 History'; histB.title = 'History: you + characters';
    histB.setAttribute('aria-label', 'Browser history');
    modeB = document.createElement('button'); modeB.type = 'button'; modeB.id = 'tbmodebtn';
    function syncModeUi(){
      if(!modeB) return;
      if(browserMode === 'live'){
        modeB.textContent = '📺 Live';
        modeB.title = 'Live Chrome mirror (real video, audio & clicks) — tap for ✨ Reader';
        modeB.classList.add('tbaudio-on');
      } else if(browserMode === 'reader'){
        modeB.textContent = '✨ Reader';
        modeB.title = 'Distilled #thryd reader mode — tap for 🌐 Raw';
        modeB.classList.remove('tbaudio-on');
      } else {
        modeB.textContent = '🌐 Raw';
        modeB.title = 'Raw proxy mode — tap for 📺 Live Chrome mirror';
        modeB.classList.remove('tbaudio-on');
      }
    }
    modeB.addEventListener('click', e => {
      e.stopPropagation();
      browserMode = browserMode === 'live' ? 'reader' : (browserMode === 'reader' ? 'raw' : 'live');
      liveFrameActive = false;
      try { localStorage.setItem(MODE_KEY, browserMode); } catch(err){}
      syncModeUi();
      syncNav();
      if(hIdx >= 0) loadUrl(hist[hIdx], false);
      else loadUrl(DEFAULT_URL, true);
    });
    syncModeUi();
    head.append(modeB, histB, relB, popB, clsB);
    histB.addEventListener('click', e => { e.stopPropagation(); toggleHistory(); });

    const bar = document.createElement('form');
    bar.id = 'tbbar';
    bar.setAttribute('novalidate', '');
    backB = document.createElement('button'); backB.type = 'button'; backB.className = 'tbnav'; backB.textContent = '←'; backB.title = 'Back';
    fwdB = document.createElement('button'); fwdB.type = 'button'; fwdB.className = 'tbnav'; fwdB.textContent = '→'; fwdB.title = 'Forward';
    inp = document.createElement('input'); inp.id = 'tburl'; inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.placeholder = 'enter any URL or search the web…';
    const goB = document.createElement('button'); goB.id = 'tbgo'; goB.type = 'submit'; goB.textContent = 'Go';
    bar.append(backB, fwdB, inp, goB);


    const wrap = document.createElement('div');
    wrap.id = 'tbwrap';
    frame = document.createElement('iframe');
    frame.id = 'tbframe';
    frame.allow = 'autoplay; fullscreen; clipboard-read; clipboard-write';
    frame.title = 'Lightweight browser';
    frame.src = 'about:blank';
    frame.setAttribute('referrerpolicy', 'no-referrer');
    frame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture; fullscreen');
    frame.setAttribute('allowfullscreen', '');
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation');
    frame.addEventListener('load', hookSameOriginAudio);
    bindMirrorFrame();
    wrap.appendChild(frame);

    const foot = document.createElement('div');
    foot.id = 'tbfoot';
    statEl = document.createElement('span'); statEl.className = 'tbstat'; statEl.textContent = 'ready';
    resB = document.createElement('button'); resB.type = 'button'; resB.className = 'tbrs'; resB.textContent = '▶ resume projector audio';
    extA = document.createElement('a'); extA.href = DEFAULT_URL; extA.target = '_blank'; extA.rel = 'noopener noreferrer'; extA.textContent = 'open ↗';
    foot.append(statEl, resB, extA);

    const volBar = document.createElement('div'); volBar.id = 'tbvolbar';
    volBtn = document.createElement('button'); volBtn.type = 'button'; volBtn.id = 'tbvolbtn';
    const volDn = document.createElement('button'); volDn.type = 'button'; volDn.textContent = '−'; volDn.title = 'Lower browser volume';
    volRange = document.createElement('input'); volRange.id = 'tbvol'; volRange.type = 'range';
    volRange.min = '0'; volRange.max = '1'; volRange.step = '0.05'; volRange.value = String(browserVol);
    volRange.setAttribute('aria-label', 'Browser volume');
    const volUp = document.createElement('button'); volUp.type = 'button'; volUp.textContent = '+'; volUp.title = 'Raise browser volume';
    volPct = document.createElement('span'); volPct.id = 'tbvolpct';
    volBtn.addEventListener('click', e => { e.stopPropagation(); setBrowserVolume(browserVol <= 0.001 ? (lastNonZeroVol || 0.7) : 0); });
    volDn.addEventListener('click', e => { e.stopPropagation(); setBrowserVolume(Math.round((browserVol - 0.1) * 100) / 100); });
    volUp.addEventListener('click', e => { e.stopPropagation(); setBrowserVolume(Math.round((browserVol + 0.1) * 100) / 100); });
    volRange.addEventListener('input', e => { e.stopPropagation(); setBrowserVolume(volRange.value); });
    volRange.addEventListener('pointerdown', e => e.stopPropagation());
    volBar.append(volBtn, volDn, volRange, volUp, volPct);
    syncVolUi();
    box.append(head, bar, volBar, wrap, foot);
    document.body.appendChild(box);
    bindDrag(head);

    ['pointerdown', 'click'].forEach(ev => box.addEventListener(ev, e => e.stopPropagation()));
    audB.addEventListener('click', e => {
      e.stopPropagation();
      if(browserTookAudio) resumeProjectorAudio();
      else pauseProjectorAudio('manual');
    });
    resB.addEventListener('click', e => { e.stopPropagation(); resumeProjectorAudio(); });
    clsB.addEventListener('click', e => { e.stopPropagation(); close(); });
    relB.addEventListener('click', e => {
      e.stopPropagation();
      if(browserMode === 'live' && liveFrameActive && frame && frame.contentWindow){
        try { frame.contentWindow.postMessage({type:'thryd-live-cmd', cmd:'reload'}, '*'); return; } catch(err){}
      }
      if(hIdx >= 0) loadUrl(hist[hIdx], false);
    });
    popB.addEventListener('click', e => { e.stopPropagation(); const u = (hIdx >= 0 && hist[hIdx]) || (inp && inp.value) || DEFAULT_URL; window.open(normalizeTarget(u), '_blank', 'noopener'); });
    backB.addEventListener('click', e => {
      e.stopPropagation();
      if(relayActive && !(mirrorHealthy && shownMirror())){ relayEnqueue('back', ''); return; }
      if(browserMode === 'live' && liveFrameActive && frame && frame.contentWindow){
        try { frame.contentWindow.postMessage({type:'thryd-live-cmd', cmd:'back'}, '*'); return; } catch(err){}
      }
      if(hIdx > 0){ hIdx--; loadUrl(hist[hIdx], false); }
    });
    fwdB.addEventListener('click', e => {
      e.stopPropagation();
      if(relayActive && !(mirrorHealthy && shownMirror())){ relayEnqueue('forward', ''); return; }
      if(browserMode === 'live' && liveFrameActive && frame && frame.contentWindow){
        try { frame.contentWindow.postMessage({type:'thryd-live-cmd', cmd:'forward'}, '*'); return; } catch(err){}
      }
      if(hIdx < hist.length - 1){ hIdx++; loadUrl(hist[hIdx], false); }
    });
    bar.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); loadUrl(inp.value, true); });
    inp.addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Escape'){ close(); } });
    syncNav();
    syncAudioUi();
  }

  addEventListener('message', ev => {
    if(!ev || !ev.data || typeof ev.data !== 'object') return;
    if(ev.origin && ev.origin !== PROXY_ORIGIN && ev.origin !== root.location.origin) return;
    const d = ev.data;
    if(d.type === 'thryd-browser-audio' && d.playing){
      pushBrowserVolume();
      pushToDb({url: d.url || (hIdx >= 0 ? hist[hIdx] : ''), title: d.title || '', kind: 'audio', audio_played: 1});
    } else if(d.type === 'thryd-browser-nav' && d.url){
      pushBrowserVolume();
      if(inp && document.activeElement !== inp) inp.value = d.url;
      if(extA) extA.href = d.url;
      if(statEl) statEl.textContent = d.title ? (d.title + ' · ' + d.url) : d.url;
      if(hist[hIdx] !== d.url){
        if(hIdx < hist.length - 1) hist.splice(hIdx + 1);
        hist.push(d.url);
        hIdx = hist.length - 1;
        syncNav();
      }
      try { localStorage.setItem(URL_KEY, d.url); } catch(e){}
      const media = isMediaUrl(d.url);
      pushToDb({url: d.url, title: d.title || '', snippet: d.snippet || '', kind: extractQuery(d.url) ? 'search' : 'visit', audio_played: media ? 1 : 0});
    }
  });

  function open(url){
    ui();
    box.classList.add('on');
    if(btn) btn.classList.add('active');
    if(!mirrorPollTimer) startMirrorWatch();
    relayStartTimer();
    applyPos();
    placeDrawer();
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
    stopMirrorWatch();
    relayStopTimer();
    closeHistory();
    if(box) box.classList.remove('on');
    if(btn) btn.classList.remove('active');
    try { inp && inp.blur(); } catch(e){}
    if(browserTookAudio){
      if(frame) frame.src = 'about:blank';
      booted = false;
      resumeProjectorAudio();
    }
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

  addEventListener('resize', () => { applyPos(); placeDrawer(); });
  addEventListener('keydown', e => {
    if(e.key === 'Escape' && box && box.classList.contains('on')){ if(historyOpen()) closeHistory(); else close(); }
  });

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountButton(0), {once: true});
  else mountButton(0);

  root.thrydBrowser = {
    open, close, toggle,
    navigate: u => open(u),
    history: {open: openHistory, close: closeHistory, toggle: toggleHistory, data: () => histData, select: id => { histSel = id; renderHistory(); }},
    pauseProjectorAudio,
    resumeProjectorAudio,
    localLog: () => { try { return JSON.parse(localStorage.getItem(DB_KEY) || '[]'); } catch(e){ return []; } },
    state: () => ({
      open: !!(box && box.classList.contains('on')),
      url: hIdx >= 0 ? hist[hIdx] : null,
      historyLen: hist.length,
      browserTookAudio,
    }),
  };
})(typeof window !== 'undefined' ? window : globalThis);
