// #thryd Character Voice & Messaging Handset (v755).
// Reuses Nokia 3310 tones & phone-mode (?phone=1) DNA from phone3310_ui.js.
// Talks live to /workspace/thryd-drag/server.py via thrydNtfyPost + replyBase
// (type: 'entity_msg' | 'entity_inbox'). The DB, code, and seated archive control
// what they say, when they say it (e.g. at work vs off work), and how they say it.
(function(root){
  'use strict';
  if(root.ThrydEntityChat) return;

  const PHONE_MODE = /(?:^|[?&])phone=1(?:&|$)/.test(location.search);
  const STORE_KEY = 'thryd.entity.chat.v1';
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ---------- Nokia 3310 audio tones (respects thryd_mute === '0') ----------
  let actx = null;
  function soundOn(){ try{ return localStorage.getItem('thryd_mute') === '0'; }catch(e){ return false; } }
  function tone(seq){
    if(!soundOn()) return;
    try{
      actx = actx || new (root.AudioContext || root.webkitAudioContext)();
      let t = actx.currentTime + 0.01;
      seq.forEach(n => {
        if(n[0]){
          const o = actx.createOscillator(), g = actx.createGain();
          o.type = 'square'; o.frequency.value = n[0]; g.gain.value = 0.032;
          o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + n[1] / 1000);
        }
        t += (n[1] + (n[2] || 0)) / 1000;
      });
    }catch(e){}
  }
  const keyBeep = () => tone([[1760, 28]]);
  const smsTone = () => { const d = 65, D = 195, f = 1568; tone([[f,d,55],[f,d,55],[f,d,150],[f,D,55],[f,D,150],[f,d,55],[f,d,55],[f,d,0]]); };

  // ---------- local cache ----------
  function readStore(){ try{ return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }catch(e){ return {}; } }
  function writeStore(o){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(o)); }catch(e){} }
  function normKey(s){ return String(s || '').trim().toLowerCase().replace(/[^a-z0-9_ -]+/g, '').replace(/\s+/g, '_') || 'someone'; }
  function prettyName(s){ return String(s || 'Someone').replace(/_[0-9a-f]{4,6}$/i, '').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
  function uid(p){
    try{ if(root.crypto && crypto.randomUUID) return (p || 'msg') + '-' + crypto.randomUUID(); }catch(e){}
    return (p || 'msg') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  // ---------- CSS ----------
  const CSS = document.createElement('style');
  CSS.id = 'gchatcss';
  CSS.textContent = [
    '#gchat{position:fixed;right:14px;bottom:14px;z-index:10090;width:min(94vw,390px);max-height:min(78vh,600px);display:flex;flex-direction:column;border-radius:14px;background:rgba(14,17,15,.96);color:#e9efe6;border:1px solid rgba(154,196,120,.38);box-shadow:0 12px 38px rgba(0,0,0,.62);font:13px/1.4 ui-monospace,Menlo,Consolas,monospace;overflow:hidden;backdrop-filter:blur(8px)}',
    '#gchat *{box-sizing:border-box}',
    '#gchat .gc-hd{display:flex;align-items:center;gap:8px;padding:10px 12px;background:linear-gradient(180deg,rgba(45,62,38,.78),rgba(22,30,20,.92));border-bottom:1px solid rgba(154,196,120,.25)}',
    '#gchat .gc-who{font-weight:700;font-size:14px;color:#d6f5b0;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#gchat .gc-pill{font-size:11px;padding:2px 7px;border-radius:999px;background:rgba(255,255,255,.08);color:#c7d4bf;white-space:nowrap}',
    '#gchat .gc-pill.free{background:rgba(76,175,80,.22);color:#a7f3a8}',
    '#gchat .gc-pill.busy{background:rgba(255,193,7,.20);color:#ffe082}',
    '#gchat .gc-pill.sleep{background:rgba(121,134,203,.24);color:#c5cae9}',
    '#gchat .gc-btn{font:inherit;font-size:11px;color:#d6f5b0;background:rgba(255,255,255,.07);border:1px solid rgba(154,196,120,.35);border-radius:7px;padding:4px 8px;cursor:pointer}',
    '#gchat .gc-btn:hover{background:rgba(154,196,120,.2)}',
    '#gchat .gc-math{display:none;padding:8px 11px;background:rgba(10,14,10,.92);border-bottom:1px solid rgba(154,196,120,.2);font-size:11px;color:#b8cca9;gap:5px;flex-direction:column}',
    '#gchat .gc-math.open{display:flex}',
    '#gchat .gc-mrow{display:flex;flex-wrap:wrap;gap:6px 10px}',
    '#gchat .gc-mbar{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:2px}',
    '#gchat .gc-mcell{background:rgba(255,255,255,.05);padding:3px 5px;border-radius:5px;text-align:center}',
    '#gchat .gc-mcell b{display:block;color:#d6f5b0;font-size:10px}',
    '#gchat .gc-log{flex:1;overflow-y:auto;padding:10px 11px;display:flex;flex-direction:column;gap:8px;min-height:150px}',
    '#gchat .gc-msg{max-width:86%;padding:7px 10px;border-radius:10px;word-wrap:break-word;white-space:pre-wrap}',
    '#gchat .gc-msg.in{align-self:flex-end;background:#274428;color:#ecfaea;border:1px solid rgba(154,196,120,.35);border-bottom-right-radius:3px}',
    '#gchat .gc-msg.out{align-self:flex-start;background:#1c221d;color:#eef3eb;border:1px solid rgba(255,255,255,.12);border-bottom-left-radius:3px}',
    '#gchat .gc-msg.sys{align-self:center;max-width:96%;background:rgba(255,193,7,.11);color:#ffe082;border:1px dashed rgba(255,193,7,.35);font-size:11px;text-align:center}',
    '#gchat .gc-meta{font-size:10px;color:#93a88a;margin-top:4px;display:flex;gap:8px;flex-wrap:wrap}',
    '#gchat .gc-anc{font-size:10px;color:#a5c790;opacity:.85;margin-top:3px;border-left:2px solid rgba(154,196,120,.45);padding-left:6px}',
    '#gchat .gc-chips{display:flex;gap:5px;padding:6px 10px 4px;overflow-x:auto;border-top:1px solid rgba(255,255,255,.08)}',
    '#gchat .gc-chip{font:inherit;font-size:11px;white-space:nowrap;color:#cfe4c0;background:rgba(255,255,255,.06);border:1px solid rgba(154,196,120,.25);border-radius:999px;padding:4px 9px;cursor:pointer}',
    '#gchat .gc-chip:hover{background:rgba(154,196,120,.18)}',
    '#gchat .gc-form{display:flex;gap:6px;padding:8px 10px 10px;border-top:1px solid rgba(154,196,120,.2);background:rgba(10,13,10,.9)}',
    '#gchat .gc-inp{flex:1;min-width:0;font:inherit;font-size:13px;color:#f1f7ee;background:#1a211b;border:1px solid rgba(154,196,120,.35);border-radius:8px;padding:7px 9px;outline:none}',
    '#gchat .gc-inp:focus{border-color:#a7f3a8}',
    '#gchat .gc-send{font:inherit;font-weight:700;color:#111a10;background:#9ed87a;border:none;border-radius:8px;padding:7px 12px;cursor:pointer}',
    '#gchat .gc-send:disabled{opacity:.45;cursor:default}',
    '#gchat-badge{position:fixed;right:14px;bottom:14px;z-index:10085;display:none;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(16,22,16,.94);color:#d6f5b0;border:1px solid rgba(154,196,120,.55);box-shadow:0 4px 18px rgba(0,0,0,.5);font:600 12px ui-monospace,Menlo,Consolas,monospace;cursor:pointer}',
    '#gmeth button.gmsg{border-color:#6ca85a;background:#1f3320;color:#d6f5b0}',
    '#gmeth button.gmsg:hover{background:#2b472c;border-color:#a7f3a8}'
  ].join('');
  document.head.appendChild(CSS);

  // ---------- state ----------
  let panel = null, curEntity = null, curRun = null, curCard = null, curCut = null, sending = false;
  let mathOpen = false, lastClock = null, lastAvail = null, lastStyle = null, lastMath = null;
  let badge = null, unreadList = [];

  function ctxNow(){
    const ctx = root.thrydCtx ? root.thrydCtx() : {};
    return {
      run: curRun || (ctx.AG && ctx.AG.active) || null,
      card: curCard || root.__thrydCard || null,
      toast: ctx.toast || (()=>{}),
      DG: ctx.DRAG || null,
    };
  }

  // ---------- transport: rides exact same ntfy post + replyBase poll as stage.js fireMethod ----------
  async function rpc(body){
    const ctx = ctxNow();
    const net = root.thrydNetFetch || ((u, o) => fetch(u, o));
    const post = root.thrydNtfyPost;
    let replyBase = ctx.DG && ctx.DG.reply;
    const t0 = Math.floor(Date.now() / 1000) - 5;

    let ok = false;
    if(post){
      const r = await post(body, 'call');
      if(r && r.reply) replyBase = r.reply;
      if(r && r.ok) ok = true;
    } else if(ctx.DG && ctx.DG.endpoint){
      const r = await net(ctx.DG.endpoint, {method:'POST', body:JSON.stringify(body)}, 15000, 'normal');
      if(r && r.ok) ok = true;
    }
    if(!ok || !replyBase) throw new Error('relay_unavailable');

    for(const w of [900, 1500, 2400, 4000, 7000]){
      await sleep(w);
      try{
        const getter = root.thrydNtfyGet || net;
        const tx = await (await getter(replyBase + '/json?poll=1&since=' + t0, 8000)).text();
        for(const line of tx.split('\n')){
          if(!line) continue;
          let m;
          try{ m = JSON.parse(line); m = JSON.parse(m.message || '{}'); }catch(e){ continue; }
          if(m.rid === body.rid || m.event_id === body.event_id) return m;
        }
      }catch(e){}
    }
    throw new Error('no_reply');
  }

  // ---------- UI rendering ----------
  function availClass(st){
    if(st === 'off_work' || st === 'free') return 'free';
    if(st === 'sleeping') return 'sleep';
    return 'busy';
  }
  function availLabel(av, clk){
    if(!av) return clk ? (clk.place || 'live') : 'checking…';
    const st = (av.state || 'live').replace(/_/g, ' ');
    const pl = av.entity_place || (clk && clk.place) || '';
    return st + (pl ? ' · ' + pl : '');
  }

  function renderMath(){
    if(!panel) return;
    const box = panel.querySelector('.gc-math');
    if(!box) return;
    box.classList.toggle('open', mathOpen);
    if(!lastMath && !lastAvail){ box.textContent = 'Waiting for DB & story clock…'; return; }
    const m = lastMath || {}, s = lastStyle || {}, av = lastAvail || {};
    const pPct = typeof m.p_reply === 'number' ? Math.round(m.p_reply * 100) + '%' : '—';
    box.innerHTML = '';
    const r1 = document.createElement('div'); r1.className = 'gc-mrow';
    r1.textContent = `P(now)=${pPct} · B=${m.B ?? '—'} · R=${m.R ?? '—'} · U=${m.U ?? '—'} · M=${m.M ?? '—'} · W=${m.W ?? '—'}`;
    box.appendChild(r1);
    if(av.reason || av.work_window){
      const r2 = document.createElement('div');
      r2.textContent = (av.work_window ? `shift ${av.work_window} · ` : '') + (av.reason || '');
      box.appendChild(r2);
    }
    if(Object.keys(s).length){
      const bar = document.createElement('div'); bar.className = 'gc-mbar';
      [['brev', s.brevity], ['warm', s.warmth], ['guard', s.guardedness], ['urg', s.urgency], ['slang', s.slang]].forEach(([k, v]) => {
        const c = document.createElement('div'); c.className = 'gc-mcell';
        c.innerHTML = `<b>${k}</b>${v != null ? v : '—'}`;
        bar.appendChild(c);
      });
      box.appendChild(bar);
    }
  }

  function renderThread(items){
    if(!panel) return;
    const log = panel.querySelector('.gc-log');
    if(!log) return;
    log.innerHTML = '';
    if(!items || !items.length){
      const d = document.createElement('div'); d.className = 'gc-msg sys';
      d.textContent = `Text ${prettyName(curEntity)}. Their reply depends on thryd.db, story time, and the seated archive.`;
      log.appendChild(d);
      return;
    }
    items.forEach(it => {
      const d = document.createElement('div');
      d.className = 'gc-msg ' + (it.direction === 'in' ? 'in' : (it.direction === 'sys' ? 'sys' : 'out'));
      const body = document.createElement('div');
      body.textContent = it.body || '';
      d.appendChild(body);
      if(it.archive_anchor){
        const anc = document.createElement('div'); anc.className = 'gc-anc';
        anc.textContent = 'archive: ' + it.archive_anchor;
        d.appendChild(anc);
      }
      const meta = document.createElement('div'); meta.className = 'gc-meta';
      const bits = [];
      if(it.story_time) bits.push(it.story_time.split(',')[0]);
      if(it.direction === 'in'){
        if(it.status === 'deferred') bits.push('⏳ ' + (it.due_label || 'deferred'));
        else if(it.status === 'delivered_late') bits.push('✓✓ answered later');
        else if(it.status === 'replied') bits.push('✓✓');
        else bits.push('✓');
      } else if(it.direction === 'out' && typeof it.p_reply === 'number'){
        bits.push('P=' + Math.round(it.p_reply * 100) + '%');
      }
      meta.textContent = bits.join(' · ');
      d.appendChild(meta);
      log.appendChild(d);
    });
    log.scrollTop = log.scrollHeight;
  }

  function updateHeader(){
    if(!panel) return;
    const who = panel.querySelector('.gc-who');
    const pill = panel.querySelector('.gc-pill');
    if(who) who.textContent = '📱 ' + prettyName(curEntity);
    if(pill){
      pill.className = 'gc-pill ' + (lastAvail ? availClass(lastAvail.state) : '');
      pill.textContent = availLabel(lastAvail, lastClock);
    }
    renderMath();
  }

  function cacheThread(ent, thread){
    const st = readStore();
    st[ent] = {thread: (thread || []).slice(-30), updated: Date.now()};
    writeStore(st);
  }
  function getCachedThread(ent){
    const st = readStore();
    return (st[ent] && Array.isArray(st[ent].thread)) ? st[ent].thread : [];
  }

  function ensureBadge(){
    if(badge) return badge;
    badge = document.createElement('button');
    badge.id = 'gchat-badge';
    badge.type = 'button';
    badge.addEventListener('click', () => {
      const next = unreadList.shift();
      updateBadge();
      if(next) open(next.entity, {run: next.run});
      else if(curEntity) open(curEntity);
    });
    document.body.appendChild(badge);
    return badge;
  }
  function updateBadge(){
    const b = ensureBadge();
    if(unreadList.length){
      b.style.display = 'flex';
      b.textContent = `📩 ${unreadList.length} message${unreadList.length > 1 ? 's' : ''} (${prettyName(unreadList[0].entity)})`;
    } else if(PHONE_MODE && !panel){
      b.style.display = 'flex';
      b.textContent = '📱 Phone mode';
    } else {
      b.style.display = 'none';
    }
  }

  function close(){
    if(panel){ panel.remove(); panel = null; }
    updateBadge();
  }

  async function sendText(raw){
    const text = String(raw || '').trim();
    if(!text || sending || !curEntity) return;
    sending = true;
    keyBeep();
    const inp = panel && panel.querySelector('.gc-inp');
    const btn = panel && panel.querySelector('.gc-send');
    if(inp) inp.value = '';
    if(btn) btn.disabled = true;

    const ent = normKey(curEntity);
    const ctx = ctxNow();
    const thread = getCachedThread(ent).slice();
    const eid = uid('emsg');
    thread.push({event_id: eid, direction: 'in', status: 'sending', body: text, story_time: lastClock && lastClock.story_time || ''});
    renderThread(thread);

    // Show typing indicator
    const log = panel && panel.querySelector('.gc-log');
    const typ = document.createElement('div');
    typ.className = 'gc-msg sys';
    typ.textContent = `Checking ${prettyName(ent)}'s schedule & archive…`;
    if(log){ log.appendChild(typ); log.scrollTop = log.scrollHeight; }

    try{
      const res = await rpc({
        v: 1, type: 'entity_msg', event_id: eid, rid: eid + '-r',
        run: ctx.run, card: ctx.card, object: ent, text,
        cut: curCut && curCut.label ? String(curCut.label).slice(0, 60) : null,
        client_ts: new Date().toISOString()
      });
      if(typ.isConnected) typ.remove();
      lastClock = res.clock || lastClock;
      lastAvail = res.availability || lastAvail;
      lastStyle = res.style || lastStyle;
      lastMath = res.math || lastMath;
      updateHeader();

      if(res.status === 'replied' && res.reply){
        // Brief realistic typing pause scaled down so UI feels alive
        const waitMs = Math.min(2200, Math.max(450, Math.round((res.reply.delay_ms || 1200) * 0.45)));
        const t2 = document.createElement('div'); t2.className = 'gc-msg sys'; t2.textContent = `${prettyName(ent)} is typing…`;
        if(log){ log.appendChild(t2); log.scrollTop = log.scrollHeight; }
        await sleep(waitMs);
        if(t2.isConnected) t2.remove();
        smsTone();
      } else if(res.status === 'deferred'){
        ctx.toast(`${prettyName(ent)} is ${(res.availability && res.availability.state || 'busy').replace(/_/g, ' ')} · ${res.availability && res.availability.due_label || 'will reply later'}`);
      }

      if(Array.isArray(res.thread)){
        cacheThread(ent, res.thread);
        renderThread(res.thread);
      }
      // Show code line in #code column if stage exposes it
      if(res.code_line && root.thrydStage && root.thrydStage.codeLine){
        try{ root.thrydStage.codeLine(res.code_line, 'message · ' + res.status); }catch(e){}
      }
    }catch(e){
      if(typ.isConnected) typ.remove();
      thread.push({direction: 'sys', body: `Could not reach the box (${e && e.message || 'offline'}). Message kept locally.`});
      renderThread(thread);
    } finally {
      sending = false;
      if(btn) btn.disabled = false;
      if(inp) inp.focus();
    }
  }

  async function syncInbox(ent){
    const ctx = ctxNow();
    const eid = uid('einbox');
    try{
      const res = await rpc({v: 1, type: 'entity_inbox', event_id: eid, rid: eid + '-r', run: ctx.run, object: ent, client_ts: new Date().toISOString()});
      lastClock = res.clock || lastClock;
      lastAvail = res.availability || lastAvail;
      lastStyle = res.style || lastStyle;
      lastMath = res.math || lastMath;
      if(Array.isArray(res.thread)){
        cacheThread(ent, res.thread);
        if(panel && normKey(curEntity) === ent) renderThread(res.thread);
      }
      if(res.deferred_unlocked && res.deferred_unlocked.length){
        smsTone();
        res.deferred_unlocked.forEach(u => {
          if(!panel || normKey(curEntity) !== u.entity){
            unreadList.push({entity: u.entity, run: ctx.run});
          }
        });
        updateBadge();
      }
      if(panel && normKey(curEntity) === ent) updateHeader();
    }catch(e){}
  }

  function open(entityName, opts){
    opts = opts || {};
    const ent = normKey(entityName);
    curEntity = ent;
    curRun = opts.run || curRun || null;
    curCard = opts.card || curCard || null;
    curCut = opts.cut || null;
    unreadList = unreadList.filter(u => u.entity !== ent);
    if(panel) panel.remove();

    panel = document.createElement('div');
    panel.id = 'gchat';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Message ' + prettyName(ent));
    panel.addEventListener('pointerdown', e => e.stopPropagation());

    panel.innerHTML = [
      '<div class="gc-hd">',
      '  <div class="gc-who">📱 ' + prettyName(ent) + '</div>',
      '  <span class="gc-pill">checking…</span>',
      '  <button type="button" class="gc-btn gc-mbtn" title="Show response math">∑ Math</button>',
      '  <button type="button" class="gc-btn gc-x" aria-label="Close">×</button>',
      '</div>',
      '<div class="gc-math"></div>',
      '<div class="gc-log"></div>',
      '<div class="gc-chips">',
      '  <button type="button" class="gc-chip">Where are you?</button>',
      '  <button type="button" class="gc-chip">What are you doing?</button>',
      '  <button type="button" class="gc-chip">Who is with you?</button>',
      '  <button type="button" class="gc-chip">Urgent — pick up!</button>',
      '</div>',
      '<form class="gc-form">',
      '  <input class="gc-inp" type="text" maxlength="500" placeholder="Message ' + prettyName(ent) + '…" autocomplete="off">',
      '  <button type="submit" class="gc-send">Send</button>',
      '</form>'
    ].join('');

    panel.querySelector('.gc-x').addEventListener('click', close);
    panel.querySelector('.gc-mbtn').addEventListener('click', () => { mathOpen = !mathOpen; renderMath(); });
    panel.querySelectorAll('.gc-chip').forEach(ch => ch.addEventListener('click', () => sendText(ch.textContent)));
    panel.querySelector('.gc-form').addEventListener('submit', e => {
      e.preventDefault();
      sendText(panel.querySelector('.gc-inp').value);
    });
    panel.querySelector('.gc-inp').addEventListener('keydown', e => { if(e.key === 'Escape') close(); });

    document.body.appendChild(panel);
    updateBadge();
    renderThread(getCachedThread(ent));
    syncInbox(ent);
    setTimeout(() => { try{ panel && panel.querySelector('.gc-inp').focus(); }catch(e){} }, 50);
  }

  // Background check for deferred replies when story time advances
  async function checkDeferred(){
    const st = readStore();
    const hasDeferred = Object.keys(st).some(k => (st[k].thread || []).some(m => m.status === 'deferred'));
    if(!hasDeferred) return;
    const ctx = ctxNow();
    try{
      const eid = uid('edefer');
      const res = await rpc({v: 1, type: 'entity_inbox', event_id: eid, rid: eid + '-r', run: ctx.run, client_ts: new Date().toISOString()});
      if(res && res.deferred_unlocked && res.deferred_unlocked.length){
        smsTone();
        res.deferred_unlocked.forEach(u => {
          unreadList.push({entity: u.entity, run: ctx.run});
          ctx.toast(`📩 ${u.pretty}: ${u.body.slice(0, 70)}`);
        });
        updateBadge();
      }
    }catch(e){}
  }

  setInterval(() => { if(!document.hidden) checkDeferred(); }, 45000);
  if(PHONE_MODE) updateBadge();

  root.ThrydEntityChat = {
    open, close,
    isOpen: () => !!panel,
    checkDeferred,
    phoneMode: PHONE_MODE
  };
})(window);
