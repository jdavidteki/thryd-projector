// v756: #thryd Character Voice & Messaging Handset (DB + Archive + Logistics Math + Cast + Method Bridge)
(function(root){
  if (root.thrydChat) return;

  const PHONE_MODE = /[?&](?:phone|mobile|handset)=1\b/i.test(location.search || '');
  const STORE_KEY = 'thryd_entity_chat_v2';

  // --- Nokia 3310-inspired subtle WebAudio tones (optional, silent if autoplay blocked) ---
  let _actx = null;
  function tone(notes){
    try{
      if (!_actx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        _actx = new AC();
      }
      if (_actx.state === 'suspended') _actx.resume().catch(()=>{});
      let t = _actx.currentTime + 0.01;
      for (const [freq, dur, vol] of notes){
        const o = _actx.createOscillator(), g = _actx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.035, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(_actx.destination);
        o.start(t); o.stop(t + dur + 0.02);
        t += dur + 0.025;
      }
    }catch(e){}
  }
  const SFX = {
    open:   () => tone([[659, 0.05, 0.025], [880, 0.06, 0.025]]),
    send:   () => tone([[587, 0.045, 0.025], [784, 0.055, 0.025]]),
    reply:  () => tone([[880, 0.06, 0.03], [1175, 0.09, 0.03]]),
    defer:  () => tone([[440, 0.07, 0.025], [349, 0.09, 0.022]]),
    method: () => tone([[740, 0.045, 0.025], [988, 0.065, 0.025]]),
  };

  // --- Styles (crisp on both stage-white and dark stage, mobile-friendly) ---
  const CSS = document.createElement('style');
  CSS.textContent = `
#gchat-fab{position:fixed;right:14px;bottom:14px;z-index:20500;display:flex;align-items:center;gap:6px;
  padding:8px 12px;border-radius:999px;background:rgba(12,14,20,0.92);color:#f3f6fb;
  border:1px solid rgba(125,211,252,0.42);box-shadow:0 8px 24px rgba(0,0,0,0.34);
  font:600 12px/1 'JetBrains Mono',ui-monospace,monospace;cursor:pointer;backdrop-filter:blur(8px);
  transition:transform .12s ease,box-shadow .12s ease}
#gchat-fab:hover{transform:translateY(-1px);box-shadow:0 10px 28px rgba(0,0,0,0.44);border-color:#7dd3fc}
#gchat-fab .fab-badge{display:none;min-width:16px;height:16px;padding:0 4px;border-radius:999px;
  background:#22c55e;color:#052e16;font:700 10px/16px monospace;text-align:center}
#gchat-fab .fab-badge.show{display:inline-block}

#gchat{position:fixed;right:14px;bottom:14px;width:min(384px,calc(100vw - 24px));max-height:min(590px,calc(100vh - 82px));
  display:none;flex-direction:column;background:rgba(11,13,18,0.96);color:#edf2f7;
  border:1px solid rgba(148,163,184,0.30);border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,0.58);
  backdrop-filter:blur(14px);font:12.5px/1.42 'Inter',system-ui,-apple-system,sans-serif;z-index:21000;overflow:hidden}
#gchat.open{display:flex}
#gchat.phone{left:50%;right:auto;bottom:12px;transform:translateX(-50%);width:min(410px,calc(100vw - 16px));max-height:calc(100vh - 76px);border-radius:20px;border:2px solid rgba(125,211,252,0.45)}
#gchat-hd{display:flex;align-items:center;gap:8px;padding:10px 12px;background:rgba(255,255,255,0.045);border-bottom:1px solid rgba(255,255,255,0.09)}
#gchat-dot{width:9px;height:9px;border-radius:50%;flex:none;background:#94a3b8;box-shadow:0 0 8px currentColor}
#gchat-dot.off_work{background:#22c55e;color:#22c55e}
#gchat-dot.at_work{background:#f59e0b;color:#f59e0b}
#gchat-dot.sleeping{background:#6366f1;color:#6366f1}
#gchat-dot.in_transit{background:#fb923c;color:#fb923c}
#gchat-dot.resting{background:#38bdf8;color:#38bdf8}
#gchat-who{flex:1;min-width:0}
#gchat-name{font:700 13.5px/1.2 'JetBrains Mono',ui-monospace,monospace;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gchat-sub{font:10.5px/1.25 'JetBrains Mono',ui-monospace,monospace;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.gchat-btn{background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.14);color:#cbd5e1;
  border-radius:7px;padding:4px 7px;font:600 10.5px/1 'JetBrains Mono',monospace;cursor:pointer;flex:none}
.gchat-btn:hover,.gchat-btn.on{background:rgba(125,211,252,0.20);border-color:rgba(125,211,252,0.5);color:#f0f9ff}

#gchat-cast{display:none;padding:7px 10px;background:rgba(3,7,14,0.88);border-bottom:1px solid rgba(255,255,255,0.08);
  gap:5px;flex-wrap:wrap;max-height:110px;overflow-y:auto}
#gchat-cast.open{display:flex}
.gchat-contact{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;
  background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#e2e8f0;
  font:10.5px/1 'JetBrains Mono',monospace;cursor:pointer}
.gchat-contact:hover,.gchat-contact.active{background:rgba(56,189,248,0.20);border-color:rgba(125,211,252,0.55);color:#fff}
.gchat-contact .cd{width:6px;height:6px;border-radius:50%;background:#94a3b8}
.gchat-contact .cd.off_work{background:#22c55e}
.gchat-contact .cd.at_work{background:#f59e0b}
.gchat-contact .cd.sleeping{background:#6366f1}
.gchat-contact .cd.in_transit{background:#fb923c}
.gchat-contact .cd.resting{background:#38bdf8}

#gchat-math{display:none;padding:8px 12px;background:rgba(2,6,14,0.82);border-bottom:1px solid rgba(255,255,255,0.08);
  font:10.5px/1.45 'JetBrains Mono',ui-monospace,monospace;color:#93c5fd}
#gchat-math.open{display:block}
#gchat-math .mbar-row{display:flex;align-items:center;gap:6px;margin:2px 0}
#gchat-math .mbar-lbl{width:76px;color:#94a3b8;flex:none}
#gchat-math .mbar-trk{flex:1;height:5px;background:rgba(255,255,255,0.10);border-radius:3px;overflow:hidden}
#gchat-math .mbar-fill{height:100%;background:#38bdf8;border-radius:3px}
#gchat-math .mbar-val{width:34px;text-align:right;color:#e2e8f0;flex:none}
#gchat-math .mmeta{color:#94a3b8;font-size:10px;margin-top:4px}

#gchat-methods{display:none;padding:5px 10px;gap:5px;flex-wrap:wrap;background:rgba(255,255,255,0.025);
  border-bottom:1px solid rgba(255,255,255,0.07)}
#gchat-methods.show{display:flex}
.gchat-mchip{font:10.5px/1 'JetBrains Mono',monospace;padding:4px 8px;border-radius:6px;
  background:rgba(167,139,250,0.14);border:1px solid rgba(167,139,250,0.34);color:#ddd6fe;cursor:pointer}
.gchat-mchip:hover{background:rgba(167,139,250,0.28);color:#fff}

#gchat-log{flex:1;overflow-y:auto;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-height:148px}
.gchat-msg{max-width:88%;padding:8px 10px;border-radius:11px;word-wrap:break-word;white-space:pre-wrap}
.gchat-msg.user{align-self:flex-end;background:rgba(37,99,235,0.34);border:1px solid rgba(96,165,250,0.40);color:#f0f9ff;border-bottom-right-radius:3px}
.gchat-msg.entity{align-self:flex-start;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.13);color:#f8fafc;border-bottom-left-radius:3px}
.gchat-msg.deferred{align-self:flex-start;background:rgba(245,158,11,0.12);border:1px dashed rgba(245,158,11,0.45);color:#fde68a;font-size:11.5px}
.gchat-msg.sys{align-self:center;background:transparent;color:#94a3b8;font:10.5px/1.3 'JetBrains Mono',monospace;padding:2px 6px;max-width:100%;text-align:center}
.gchat-meta{font:9.5px/1.2 'JetBrains Mono',monospace;color:#94a3b8;margin-top:4px;opacity:0.9}
.gchat-defer-acts{display:flex;gap:6px;margin-top:6px}
.gchat-defer-btn{font:10px/1 'JetBrains Mono',monospace;padding:4px 7px;border-radius:6px;
  background:rgba(245,158,11,0.22);border:1px solid rgba(245,158,11,0.5);color:#fef3c7;cursor:pointer}
.gchat-defer-btn:hover{background:rgba(245,158,11,0.38)}

#gchat-quick{display:flex;gap:5px;padding:6px 10px 4px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,0.07)}
.gchat-chip{font:10.5px/1 'JetBrains Mono',monospace;padding:4px 7px;border-radius:999px;
  background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);color:#cbd5e1;cursor:pointer}
.gchat-chip:hover{background:rgba(125,211,252,0.18);color:#fff;border-color:rgba(125,211,252,0.42)}
#gchat-bar{display:flex;gap:6px;padding:8px 10px;background:rgba(255,255,255,0.03);border-top:1px solid rgba(255,255,255,0.08)}
#gchat-in{flex:1;background:rgba(0,0,0,0.45);border:1px solid rgba(255,255,255,0.16);border-radius:9px;
  color:#f8fafc;padding:7px 9px;font:12.5px/1.3 'Inter',system-ui,sans-serif;outline:none}
#gchat-in:focus{border-color:rgba(125,211,252,0.65)}
#gchat-send{background:#2563eb;color:#fff;border:none;border-radius:9px;padding:7px 12px;font:600 12px/1 'Inter',system-ui,sans-serif;cursor:pointer}
#gchat-send:disabled{opacity:0.45;cursor:default}
@media (max-width: 520px){
  #gchat{right:8px;left:8px;width:auto;bottom:8px;max-height:70vh}
  #gchat-fab{right:10px;bottom:10px}
}
`;
  document.head.appendChild(CSS);

  // --- Floating launcher button ---
  const FAB = document.createElement('button');
  FAB.id = 'gchat-fab';
  FAB.type = 'button';
  FAB.title = 'Message characters in the live agenda';
  FAB.innerHTML = '<span>💬</span><span>Talk</span><span class="fab-badge" id="gchat-fab-badge">0</span>';
  document.body.appendChild(FAB);

  // --- Handset DOM ---
  const EL = document.createElement('div');
  EL.id = 'gchat';
  if (PHONE_MODE) EL.classList.add('phone');
  EL.innerHTML = `
    <div id="gchat-hd">
      <span id="gchat-dot"></span>
      <div id="gchat-who">
        <div id="gchat-name">Character</div>
        <div id="gchat-sub">checking world state…</div>
      </div>
      <button class="gchat-btn" id="gchat-cast-btn" title="Switch character">👥 Cast</button>
      <button class="gchat-btn" id="gchat-math-btn" title="Show DB + logistics math">∑ Math</button>
      <button class="gchat-btn" id="gchat-close" title="Close">✕</button>
    </div>
    <div id="gchat-cast"></div>
    <div id="gchat-math"></div>
    <div id="gchat-methods"></div>
    <div id="gchat-log"></div>
    <div id="gchat-quick">
      <button class="gchat-chip" data-q="Where are you right now?">Where?</button>
      <button class="gchat-chip" data-q="What are you doing right now?">Doing?</button>
      <button class="gchat-chip" data-q="Who is with you?">Who?</button>
      <button class="gchat-chip" data-q="Urgent — can you talk right now?">Urgent!</button>
    </div>
    <form id="gchat-bar">
      <input id="gchat-in" type="text" placeholder="Message…" autocomplete="off" maxlength="400"/>
      <button id="gchat-send" type="submit">Send</button>
    </form>
  `;
  document.body.appendChild(EL);

  const $ = id => document.getElementById(id);
  const state = {
    open: false,
    entity: null,
    pretty: '',
    run: null,
    busy: false,
    unread: 0,
    cast: [],
    methods: [],
    threads: {},
    lastMath: null,
    lastAvail: null,
    lastClock: null,
    pollTimer: null,
  };

  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    if (saved && typeof saved === 'object') state.threads = saved.threads || {};
  } catch(e){}
  function saveLocal(){
    try { localStorage.setItem(STORE_KEY, JSON.stringify({threads: state.threads})); } catch(e){}
  }

  function normEntity(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function prettyName(s){
    return String(s||'').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim() || 'Character';
  }
  function mkId(p){
    try{ if (root.crypto && crypto.randomUUID) return p + '-' + crypto.randomUUID().slice(0,12); }catch(e){}
    return p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,8);
  }
  function currentRun(){
    try {
      const m = (location.search || '').match(/[?&]run=([^&]+)/i);
      if (m) return decodeURIComponent(m[1]);
    } catch(e){}
    return state.run || '';
  }
  function updateBadge(){
    const b = $('gchat-fab-badge');
    if (!b) return;
    b.textContent = String(state.unread || 0);
    b.classList.toggle('show', !state.open && state.unread > 0);
  }

  // --- Reliable dual-path transport (backup host at 0ms in parallel with ntfy.sh) ---
  async function rpc(payload){
    const eid = mkId('em'), rid = eid + '-r';
    const body = Object.assign({v:1, event_id: eid, rid: rid, client_ts: new Date().toISOString()}, payload);
    const t0 = Math.floor(Date.now()/1000) - 5;

    // Prefer thrydTypelinePost with kind='card' so backup host fires at 0ms in parallel!
    const post = root.thrydTypelinePost || root.thrydNtfyPost;
    if (!post) throw new Error('no_transport');

    const r = await post(body, 'card');
    const DG = (root.thrydDrag && root.thrydDrag()) || root.DRAG || {};
    let replyBase = (r && r.reply) || DG.reply || (DG.endpoint ? String(DG.endpoint).replace(/\/?$/,'') + '-r' : '');
    if (!replyBase) throw new Error('no_reply_topic');

    const getter = root.thrydNtfyGet || ((u, ms)=>fetch(u, {cache:'no-store'}));
    const waits = [300, 600, 1000, 1500, 2200, 3200, 4500];
    for (const w of waits){
      await new Promise(res => setTimeout(res, w));
      try{
        const res = await getter(replyBase + '/json?poll=1&since=' + t0, 8000);
        const tx = await res.text();
        for (const line of tx.split('\n')){
          if (!line.trim()) continue;
          let row; try{ row = JSON.parse(line); }catch(e){ continue; }
          let msg = row.message || row;
          if (typeof msg === 'string'){ try{ msg = JSON.parse(msg); }catch(e){ continue; } }
          if (msg && msg.rid === rid) return msg;
        }
      }catch(e){}
    }
    throw new Error('reply_timeout');
  }

  function renderHeader(){
    $('gchat-name').textContent = state.pretty || prettyName(state.entity);
    const dot = $('gchat-dot');
    const av = state.lastAvail;
    const st = (av && av.state) || '';
    dot.className = st;
    if (!av){
      $('gchat-sub').textContent = 'checking world state…';
    } else {
      const clk = state.lastClock && state.lastClock.time_str ? state.lastClock.time_str : '';
      const place = av.entity_place ? (' · ' + av.entity_place) : '';
      const stLabel = st === 'at_work' ? ('at work · ' + (av.due_label || 'later'))
                    : st === 'sleeping' ? ('asleep · ' + (av.due_label || 'morning'))
                    : st === 'in_transit' ? ('moving · ' + (av.due_label || 'soon'))
                    : st === 'resting' ? 'resting · available'
                    : 'off work · available';
      $('gchat-sub').textContent = stLabel + place + (clk ? (' · ' + clk) : '');
    }
  }

  function renderCast(){
    const box = $('gchat-cast');
    if (!state.cast || !state.cast.length){
      box.innerHTML = '<span style="color:#94a3b8;font:10.5px monospace">Loading cast from world DB…</span>';
      return;
    }
    box.innerHTML = '';
    for (const c of state.cast){
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gchat-contact' + (c.entity === state.entity ? ' active' : '');
      b.title = `${c.pretty}: ${c.state} (P=${Math.round((c.p_reply||0)*100)}%)`;
      b.innerHTML = `<span class="cd ${c.state||''}"></span><span>${c.pretty}</span>`;
      b.addEventListener('click', () => {
        $('gchat-cast').classList.remove('open');
        $('gchat-cast-btn').classList.remove('on');
        openChat(c.entity, {pretty: c.pretty});
      });
      box.appendChild(b);
    }
  }

  function renderMethods(){
    const box = $('gchat-methods');
    const ms = state.methods || [];
    if (!ms.length){
      box.classList.remove('show');
      box.innerHTML = '';
      return;
    }
    box.classList.add('show');
    box.innerHTML = '';
    for (const m of ms){
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gchat-mchip';
      b.textContent = '⚡ ' + m.label;
      b.addEventListener('click', () => runMethod(m));
      box.appendChild(b);
    }
  }

  function renderMath(){
    const box = $('gchat-math');
    const m = state.lastMath, av = state.lastAvail;
    if (!m){
      box.innerHTML = '<div class="mmeta">No math snapshot yet.</div>';
      return;
    }
    const bars = [
      ['P(reply)', m.p_reply, '#22c55e'],
      ['Busy (B)', m.B, '#f59e0b'],
      ['Bond (R)', m.R, '#38bdf8'],
      ['Urgent (U)', m.U, '#ef4444'],
      ['Mood (M)', (m.M + 1)/2, '#a78bfa'],
      ['Wear (W)', m.W, '#94a3b8'],
    ];
    let html = bars.map(([lbl, val, col]) => {
      const pct = Math.max(0, Math.min(100, Math.round((Number(val)||0)*100)));
      return `<div class="mbar-row"><span class="mbar-lbl">${lbl}</span><span class="mbar-trk"><span class="mbar-fill" style="width:${pct}%;background:${col}"></span></span><span class="mbar-val">${pct}%</span></div>`;
    }).join('');
    const shift = av && av.shift_window ? `shift ${av.shift_window}` : '';
    const why = m.logistics_reason || (av && av.reason) || '';
    html += `<div class="mmeta">${why}${shift ? ' · ' + shift : ''}</div>`;
    if (m.archive_hits && m.archive_hits.length){
      html += `<div class="mmeta">archive: ${m.archive_hits.map(h => h.safe + ' (' + h.score + ')').join(', ')}</div>`;
    }
    box.innerHTML = html;
  }

  function renderThread(){
    const log = $('gchat-log');
    log.innerHTML = '';
    const items = state.threads[state.entity] || [];
    if (!items.length){
      const d = document.createElement('div');
      d.className = 'gchat-msg sys';
      d.textContent = `Direct line to ${state.pretty || state.entity}. Replies come from the live DB, world clock, and archive.`;
      log.appendChild(d);
      return;
    }
    for (const it of items){
      const d = document.createElement('div');
      d.className = 'gchat-msg ' + (it.cls || it.sender || 'entity');
      d.textContent = it.text || '';
      if (it.meta){
        const sm = document.createElement('div');
        sm.className = 'gchat-meta';
        sm.textContent = it.meta;
        d.appendChild(sm);
      }
      if (it.cls === 'deferred'){
        const acts = document.createElement('div');
        acts.className = 'gchat-defer-acts';
        const b1 = document.createElement('button');
        b1.type = 'button'; b1.className = 'gchat-defer-btn'; b1.textContent = '⚡ Urgent ping';
        b1.onclick = () => sendMessage('URGENT — please answer right now, it cannot wait!');
        const b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'gchat-defer-btn'; b2.textContent = '🔓 Check now';
        b2.onclick = () => refreshInbox(false);
        acts.appendChild(b1); acts.appendChild(b2);
        d.appendChild(acts);
      }
      log.appendChild(d);
    }
    log.scrollTop = log.scrollHeight;
  }

  function pushLocal(ent, item){
    if (!state.threads[ent]) state.threads[ent] = [];
    state.threads[ent].push(item);
    if (state.threads[ent].length > 60) state.threads[ent] = state.threads[ent].slice(-60);
    saveLocal();
    if (state.entity === ent) renderThread();
  }

  function writeStageCode(line){
    try{
      if (!line) return;
      const st = root.__thrydStage;
      if (st && typeof st.codeLine === 'function') st.codeLine(line);
    }catch(e){}
  }

  function applyServerThread(ent, rows){
    if (!Array.isArray(rows) || !rows.length) return;
    const mapped = [];
    for (const r of rows){
      if (r.sender === 'user'){
        mapped.push({cls:'user', text: r.text, meta: r.story_time || ''});
        if (r.status === 'deferred'){
          mapped.push({
            cls:'deferred',
            text: `⏳ Deferred (${r.logistics_state || 'busy'}) — waiting for ${r.due_story_hour ? ('~' + Math.floor(r.due_story_hour) + ':00') : 'window to open'}.`,
            meta: 'Will auto-reply when story time moves or they clock off.'
          });
        }
      } else {
        mapped.push({
          cls:'entity',
          text: r.text,
          meta: (r.story_time || '') + (r.logistics_state ? (' · ' + r.logistics_state) : '')
        });
      }
    }
    state.threads[ent] = mapped;
    saveLocal();
    if (state.entity === ent) renderThread();
  }

  async function refreshInbox(silent){
    if (!state.entity) return;
    try{
      const res = await rpc({type:'entity_inbox', object: state.entity, run: currentRun()});
      if (!res || !res.ok) return;
      if (res.run) state.run = res.run;
      if (res.clock) state.lastClock = res.clock;
      if (res.availability) state.lastAvail = res.availability;
      if (res.math) state.lastMath = res.math;
      if (Array.isArray(res.cast) && res.cast.length) state.cast = res.cast;
      if (Array.isArray(res.methods)) state.methods = res.methods;
      renderHeader();
      renderCast();
      renderMethods();
      renderMath();
      if (Array.isArray(res.thread) && res.thread.length){
        applyServerThread(state.entity, res.thread);
      }
      if (res.deferred_unlocked && res.deferred_unlocked.length){
        SFX.reply();
        if (!state.open){ state.unread += res.deferred_unlocked.length; updateBadge(); }
        for (const u of res.deferred_unlocked) writeStageCode(u.code_line);
      }
    }catch(e){
      if (!silent){
        $('gchat-sub').textContent = 'retrying world link…';
      }
    }
  }

  async function runMethod(m){
    if (!state.entity || state.busy) return;
    state.busy = true;
    SFX.method();
    const callTxt = `${state.entity}.${m.fn}(${(m.args||[]).map(a=>JSON.stringify(a)).join(', ')})`;
    pushLocal(state.entity, {cls:'sys', text: `⚡ Running ${callTxt}…`});
    try{
      const res = await rpc({
        type: 'call',
        object: state.entity,
        fn: m.fn,
        args: m.args || [],
        source: 'entity_chat',
        run: currentRun()
      });
      writeStageCode(callTxt);
      pushLocal(state.entity, {cls:'sys', text: `✓ ${callTxt} applied to world DB.`});
      // Immediately re-check inbox & logistics (e.g. offwork() unlocks deferred messages!)
      await refreshInbox(true);
    }catch(e){
      pushLocal(state.entity, {cls:'sys', text: `Could not run ${callTxt} (${e && e.message || e}).`});
    }finally{
      state.busy = false;
    }
  }

  async function sendMessage(text){
    const msg = String(text || '').trim();
    if (!msg || !state.entity || state.busy) return;
    state.busy = true;
    $('gchat-send').disabled = true;
    SFX.send();
    pushLocal(state.entity, {cls:'user', text: msg, meta: (state.lastClock && state.lastClock.time_str) || 'now'});
    try{
      const res = await rpc({
        type: 'entity_msg',
        object: state.entity,
        text: msg,
        run: currentRun()
      });
      if (res && res.ok){
        if (res.run) state.run = res.run;
        if (res.clock) state.lastClock = res.clock;
        if (res.availability) state.lastAvail = res.availability;
        if (res.math) state.lastMath = res.math;
        if (Array.isArray(res.methods)) state.methods = res.methods;
        renderHeader();
        renderMethods();
        renderMath();
        if (res.status === 'replied'){
          SFX.reply();
          pushLocal(state.entity, {
            cls: 'entity',
            text: res.reply,
            meta: `${res.clock && res.clock.time_str || ''} · P=${Math.round((res.math && res.math.p_reply || 0)*100)}%`
          });
          writeStageCode(res.code_line);
        } else if (res.status === 'deferred'){
          SFX.defer();
          pushLocal(state.entity, {
            cls: 'deferred',
            text: `⏳ ${res.notice || 'Busy right now — will reply later.'}`,
            meta: `P(now)=${Math.round((res.math && res.math.p_reply || 0)*100)}% · ${res.availability && res.availability.state || 'busy'}`
          });
          writeStageCode(res.code_line);
        }
      } else {
        pushLocal(state.entity, {cls:'sys', text: 'World did not answer yet — try again.'});
      }
    }catch(e){
      pushLocal(state.entity, {cls:'sys', text: `Could not reach the world (${e && e.message || e}).`});
    }finally{
      state.busy = false;
      $('gchat-send').disabled = false;
      $('gchat-in').focus();
    }
  }

  function openChat(entity, opts){
    const ent = normEntity(entity) || (state.cast[0] && state.cast[0].entity) || 'mamaronke';
    state.entity = ent;
    state.pretty = (opts && opts.pretty) || prettyName(entity || ent);
    state.open = true;
    state.unread = 0;
    updateBadge();
    FAB.style.display = 'none';
    EL.classList.add('open');
    SFX.open();
    renderHeader();
    renderCast();
    renderMethods();
    renderMath();
    renderThread();
    setTimeout(() => { try{ $('gchat-in').focus(); }catch(e){} }, 40);
    refreshInbox(false);
    if (!state.pollTimer){
      state.pollTimer = setInterval(() => { if (state.entity) refreshInbox(true); }, 30000);
    }
  }

  function closeChat(){
    state.open = false;
    EL.classList.remove('open');
    FAB.style.display = 'flex';
    updateBadge();
  }

  // --- Events ---
  FAB.addEventListener('click', () => {
    const first = state.entity || (state.cast[0] && state.cast[0].entity) || 'mamaronke';
    openChat(first, {pretty: prettyName(first)});
  });
  $('gchat-close').addEventListener('click', closeChat);
  $('gchat-cast-btn').addEventListener('click', () => {
    const on = $('gchat-cast').classList.toggle('open');
    $('gchat-cast-btn').classList.toggle('on', on);
    if (on && !state.cast.length) refreshInbox(true);
  });
  $('gchat-math-btn').addEventListener('click', () => {
    const on = $('gchat-math').classList.toggle('open');
    $('gchat-math-btn').classList.toggle('on', on);
  });
  $('gchat-bar').addEventListener('submit', ev => {
    ev.preventDefault();
    const inp = $('gchat-in');
    const v = inp.value;
    inp.value = '';
    sendMessage(v);
  });
  EL.querySelectorAll('.gchat-chip').forEach(btn => {
    btn.addEventListener('click', () => sendMessage(btn.getAttribute('data-q')));
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && state.open) closeChat();
  });

  // Auto-open in ?phone=1 mode
  if (PHONE_MODE){
    setTimeout(() => {
      if (!state.open) openChat('mamaronke', {pretty: 'Mamaronke'});
    }, 900);
  }

  root.thrydChat = {
    open: openChat,
    close: closeChat,
    send: sendMessage,
    refresh: refreshInbox,
    isPhoneMode: () => PHONE_MODE,
    state: state,
  };
})(window);
