// v757: #thryd Character Voice & Messaging — Archive-first, Tap-to-Inspect Provenance, Simple & Classy
(function(root){
  if (root.thrydChat) return;

  const PHONE_MODE = /[?&](?:phone|mobile|handset)=1\b/i.test(location.search || '');
  const STORE_KEY = 'thryd_entity_chat_v3';

  // --- Subtle WebAudio tones (silent if autoplay blocked) ---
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
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.025, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(_actx.destination);
        o.start(t); o.stop(t + dur + 0.02);
        t += dur + 0.025;
      }
    }catch(e){}
  }
  const SFX = {
    open:   () => tone([[587, 0.045, 0.018], [880, 0.055, 0.018]]),
    send:   () => tone([[523, 0.04, 0.018], [659, 0.05, 0.018]]),
    reply:  () => tone([[659, 0.055, 0.022], [988, 0.08, 0.022]]),
    defer:  () => tone([[440, 0.06, 0.018], [349, 0.08, 0.016]]),
    method: () => tone([[698, 0.045, 0.018], [880, 0.06, 0.018]]),
  };

  // --- Simple, classy, editorial styling ---
  const CSS = document.createElement('style');
  CSS.textContent = `
#gchat-fab{position:fixed;right:16px;bottom:16px;z-index:20500;display:flex;align-items:center;gap:7px;
  padding:9px 14px;border-radius:999px;background:rgba(15,17,22,0.92);color:#f1f5f9;
  border:1px solid rgba(255,255,255,0.16);box-shadow:0 8px 26px rgba(0,0,0,0.28);
  font:500 12px/1 'Inter',system-ui,-apple-system,sans-serif;letter-spacing:0.01em;cursor:pointer;
  backdrop-filter:blur(10px);transition:transform .14s ease,border-color .14s ease}
/* v757: draggable #textyng pill (mouse + touch) */
#gchat-fab{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#gchat-fab.gchat-dragging{cursor:grabbing;transition:none}
#gchat-fab.gchat-dragging:hover{transform:none}
#gchat-fab:hover{transform:translateY(-1px);border-color:rgba(255,255,255,0.34)}
#gchat-fab .fab-badge{display:none;min-width:16px;height:16px;padding:0 5px;border-radius:999px;
  background:#e2e8f0;color:#0f172a;font:600 10px/16px 'JetBrains Mono',monospace;text-align:center}
#gchat-fab .fab-badge.show{display:inline-block}

#gchat{position:fixed;right:16px;bottom:16px;width:min(392px,calc(100vw - 24px));max-height:min(600px,calc(100vh - 82px));
  display:none;flex-direction:column;background:rgba(14,16,21,0.96);color:#eceff4;
  border:1px solid rgba(255,255,255,0.12);border-radius:16px;box-shadow:0 22px 60px rgba(0,0,0,0.50);
  backdrop-filter:blur(18px);font:13px/1.48 'Inter',system-ui,-apple-system,sans-serif;z-index:21000;overflow:hidden}
#gchat.open{display:flex}
#gchat.phone{left:50%;right:auto;bottom:12px;transform:translateX(-50%);width:min(410px,calc(100vw - 16px));
  max-height:calc(100vh - 76px);border-radius:20px;border:1px solid rgba(255,255,255,0.20)}

#gchat-hd{display:flex;align-items:center;gap:9px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,0.08)}
#gchat-dot{width:8px;height:8px;border-radius:50%;flex:none;background:#64748b}
#gchat-dot.off_work{background:#34d399}
#gchat-dot.at_work{background:#fbbf24}
#gchat-dot.sleeping{background:#818cf8}
#gchat-dot.in_transit{background:#fb923c}
#gchat-dot.resting{background:#7dd3fc}
#gchat-who{flex:1;min-width:0}
#gchat-name{font:600 13.5px/1.2 'Inter',system-ui,sans-serif;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#gchat-sub{font:10.5px/1.3 'JetBrains Mono',ui-monospace,monospace;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}
.gchat-btn{background:transparent;border:1px solid rgba(255,255,255,0.12);color:#cbd5e1;
  border-radius:8px;padding:4px 8px;font:500 10.5px/1.1 'JetBrains Mono',monospace;cursor:pointer;flex:none}
.gchat-btn:hover,.gchat-btn.on{background:rgba(255,255,255,0.10);border-color:rgba(255,255,255,0.26);color:#fff}

#gchat-cast{display:none;padding:8px 12px;background:rgba(255,255,255,0.02);border-bottom:1px solid rgba(255,255,255,0.07);
  gap:6px;flex-wrap:wrap;max-height:112px;overflow-y:auto}
#gchat-cast.open{display:flex}
.gchat-contact{display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;
  background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.10);color:#cbd5e1;
  font:10.5px/1.1 'JetBrains Mono',monospace;cursor:pointer}
.gchat-contact:hover,.gchat-contact.active{background:rgba(255,255,255,0.12);border-color:rgba(255,255,255,0.28);color:#fff}
.gchat-contact .cd{width:6px;height:6px;border-radius:50%;background:#64748b}
.gchat-contact .cd.off_work{background:#34d399}
.gchat-contact .cd.at_work{background:#fbbf24}
.gchat-contact .cd.sleeping{background:#818cf8}
.gchat-contact .cd.in_transit{background:#fb923c}
.gchat-contact .cd.resting{background:#7dd3fc}

#gchat-math{display:none;padding:9px 14px;background:rgba(255,255,255,0.02);border-bottom:1px solid rgba(255,255,255,0.07);
  font:10.5px/1.45 'JetBrains Mono',ui-monospace,monospace;color:#cbd5e1}
#gchat-math.open{display:block}
#gchat-math .mbar-row{display:flex;align-items:center;gap:8px;margin:2px 0}
#gchat-math .mbar-lbl{width:72px;color:#94a3b8;flex:none}
#gchat-math .mbar-trk{flex:1;height:4px;background:rgba(255,255,255,0.09);border-radius:2px;overflow:hidden}
#gchat-math .mbar-fill{height:100%;background:#cbd5e1;border-radius:2px}
#gchat-math .mbar-val{width:34px;text-align:right;color:#e2e8f0;flex:none}
#gchat-math .mmeta{color:#94a3b8;font-size:10px;margin-top:5px}

#gchat-methods{display:none;padding:6px 12px;gap:6px;flex-wrap:wrap;border-bottom:1px solid rgba(255,255,255,0.06)}
#gchat-methods.show{display:flex}
.gchat-mchip{font:10.5px/1.1 'JetBrains Mono',monospace;padding:4px 8px;border-radius:6px;
  background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);color:#cbd5e1;cursor:pointer}
.gchat-mchip:hover{background:rgba(255,255,255,0.10);color:#fff}

#gchat-log{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px;min-height:156px}
.gchat-msg{max-width:90%;padding:9px 12px;border-radius:12px;word-wrap:break-word;white-space:pre-wrap}
.gchat-msg.user{align-self:flex-end;background:rgba(255,255,255,0.11);border:1px solid rgba(255,255,255,0.14);color:#f8fafc;border-bottom-right-radius:3px}
.gchat-msg.entity{align-self:flex-start;background:rgba(255,255,255,0.065);border:1px solid rgba(255,255,255,0.09);color:#f1f5f9;border-bottom-left-radius:3px}
.gchat-msg.deferred{align-self:flex-start;background:rgba(251,191,36,0.08);border:1px dashed rgba(251,191,36,0.35);color:#fde68a;font-size:12px}
.gchat-msg.sys{align-self:center;background:transparent;color:#94a3b8;font:10.5px/1.35 'JetBrains Mono',monospace;padding:2px 6px;max-width:100%;text-align:center}
.gchat-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
.gchat-meta{font:9.5px/1.25 'JetBrains Mono',monospace;color:#8b9ab0}
.gchat-arch-btn{font:9.5px/1 'JetBrains Mono',monospace;padding:3px 8px;border-radius:999px;
  background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);color:#94a3b8;cursor:pointer;white-space:nowrap}
.gchat-arch-btn:hover,.gchat-msg.expanded .gchat-arch-btn{background:rgba(255,255,255,0.13);color:#f8fafc;border-color:rgba(255,255,255,0.30)}

/* Classy tap-to-inspect provenance drawer inside a character message */
.gchat-prov{display:none;margin-top:9px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.10);
  font:10.5px/1.45 'JetBrains Mono',ui-monospace,monospace;color:#94a3b8;white-space:normal}
.gchat-msg.expanded .gchat-prov{display:block}
.gchat-prov-hd{font-size:9px;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;margin:6px 0 4px}
.gchat-prov-hd:first-child{margin-top:0}
.gchat-prov-quote{border-left:2px solid rgba(255,255,255,0.20);padding-left:8px;margin:4px 0;color:#d6dde8;
  font:italic 11.5px/1.42 Georgia,'Times New Roman',serif}
.gchat-prov-tag{font:9.5px/1 'JetBrains Mono',monospace;font-style:normal;color:#64748b;margin-left:5px}
.gchat-prov-state{font:10px/1.4 'JetBrains Mono',monospace;color:#94a3b8;margin:2px 0}

.gchat-defer-acts{display:flex;gap:6px;margin-top:7px}
.gchat-defer-btn{font:10px/1.1 'JetBrains Mono',monospace;padding:4px 8px;border-radius:6px;
  background:rgba(251,191,36,0.14);border:1px solid rgba(251,191,36,0.38);color:#fef3c7;cursor:pointer}
.gchat-defer-btn:hover{background:rgba(251,191,36,0.26)}

#gchat-quick{display:flex;gap:5px;padding:7px 12px 5px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,0.06)}
.gchat-chip{font:10.5px/1.1 'Inter',system-ui,sans-serif;padding:4px 9px;border-radius:999px;
  background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.10);color:#cbd5e1;cursor:pointer}
.gchat-chip:hover{background:rgba(255,255,255,0.10);color:#fff}

#gchat-bar{display:flex;gap:7px;padding:9px 12px;border-top:1px solid rgba(255,255,255,0.08)}
#gchat-in{flex:1;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.12);border-radius:10px;
  color:#f8fafc;padding:8px 10px;font:12.5px/1.3 'Inter',system-ui,sans-serif;outline:none}
#gchat-in:focus{border-color:rgba(255,255,255,0.30)}
#gchat-tmisu{background:rgba(251,191,36,0.12);color:#fde68a;border:1px solid rgba(251,191,36,0.38);border-radius:10px;padding:8px 10px;font:600 11.5px/1 'JetBrains Mono',ui-monospace,monospace;cursor:pointer;white-space:nowrap;letter-spacing:-0.01em}
#gchat-tmisu:hover{background:rgba(251,191,36,0.24);border-color:rgba(251,191,36,0.62);color:#fffbeb}
#gchat-tmisu:disabled{opacity:0.4;cursor:default}
.gchat-defer-btn.tmisu{background:rgba(251,191,36,0.22);border-color:rgba(251,191,36,0.58);color:#fffbeb;font-weight:600}
#gchat-send{background:#f1f5f9;color:#0f172a;border:none;border-radius:10px;padding:8px 13px;font:600 12px/1 'Inter',system-ui,sans-serif;cursor:pointer}
#gchat-send:disabled{opacity:0.4;cursor:default}

/* v762: natural texting cadence — receipts, typing bubble, multi-beat bubbles */
.gchat-msg.user.receipt-seen .gchat-meta{color:#a5d8ff}
.gchat-msg.typing{align-self:flex-start;padding:10px 14px;display:flex;gap:4px;align-items:center}
.gchat-msg.typing i{width:6px;height:6px;border-radius:50%;background:#94a3b8;display:inline-block;animation:gchatDot 1.1s infinite ease-in-out}
.gchat-msg.typing i:nth-child(2){animation-delay:.16s}
.gchat-msg.typing i:nth-child(3){animation-delay:.32s}
.gchat-msg.typing.paused i{animation:none;opacity:.45}
@keyframes gchatDot{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-3px);opacity:1}}
.gchat-msg.entity.beat{margin-top:-6px}
.gchat-msg.entity.beat-more{border-bottom-left-radius:12px}
@media (prefers-reduced-motion: reduce){.gchat-msg.typing i{animation:none}}

@media (max-width: 520px){
  #gchat{right:8px;left:8px;width:auto;bottom:8px;max-height:72vh}
  #gchat-fab{right:10px;bottom:10px}
}
`;
  document.head.appendChild(CSS);

  // --- Floating launcher ---
  const FAB = document.createElement('button');
  FAB.id = 'gchat-fab';
  FAB.type = 'button';
  FAB.title = '#textyng characters in the live agenda';
  FAB.innerHTML = '<span>💬</span><span id="gchat-fab-lbl">#textyng</span><span class="fab-badge" id="gchat-fab-badge">0</span>';
  document.body.appendChild(FAB);

  // --- v757: drag the #textyng pill anywhere inside the screen (Jesuye 25 Dec 2026) ---
  // Pointer Events cover mouse + touch. A move of more than 6px is a drag (the click that
  // follows is swallowed so the drawer never opens by accident); <= 6px stays a normal tap.
  // Position is kept as left/top px in localStorage 'thryd_textyng_pill_pos'; with no saved
  // position the pill keeps its default bottom-right corner. Always clamped 10px inside the
  // viewport (plus safe-area insets), and re-clamped on resize / label growth.
  (function makePillDraggable(){
    const POS_KEY = 'thryd_textyng_pill_pos';
    const MARGIN = 10;
    const THRESHOLD = 6;
    let saved = null;          // {left, top} once the user has dragged it
    let drag = null;           // active pointer gesture
    let suppressClick = false;

    // safe-area insets via a hidden probe (env() resolves to px in computed style)
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    function insets(){
      try{
        if (!probe.isConnected) document.body.appendChild(probe);
        const cs = getComputedStyle(probe);
        return {
          top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0,
          bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0,
        };
      }catch(e){ return {top: 0, right: 0, bottom: 0, left: 0}; }
    }
    function viewport(){
      const vv = window.visualViewport;
      if (vv && vv.width && vv.height) return {left: vv.offsetLeft || 0, top: vv.offsetTop || 0, width: vv.width, height: vv.height};
      return {left: 0, top: 0, width: window.innerWidth, height: window.innerHeight};
    }
    function bounds(){
      const vp = viewport(), ins = insets();
      const w = FAB.offsetWidth || 0, h = FAB.offsetHeight || 0;
      const minL = vp.left + Math.max(MARGIN, ins.left + MARGIN / 2);
      const minT = vp.top + Math.max(MARGIN, ins.top + MARGIN / 2);
      const maxL = vp.left + vp.width - w - Math.max(MARGIN, ins.right + MARGIN / 2);
      const maxT = vp.top + vp.height - h - Math.max(MARGIN, ins.bottom + MARGIN / 2);
      return {minL, minT, maxL: Math.max(minL, maxL), maxT: Math.max(minT, maxT)};
    }
    function clamp(left, top){
      const b = bounds();
      return {left: Math.round(Math.min(Math.max(left, b.minL), b.maxL)), top: Math.round(Math.min(Math.max(top, b.minT), b.maxT))};
    }
    function place(left, top){
      const p = clamp(left, top);
      FAB.style.left = p.left + 'px';
      FAB.style.top = p.top + 'px';
      FAB.style.right = 'auto';
      FAB.style.bottom = 'auto';
      return p;
    }
    function persist(){
      try{
        if (saved) localStorage.setItem(POS_KEY, JSON.stringify(saved));
      }catch(e){}
    }
    let reclamping = false;
    function reclamp(){
      if (!saved || reclamping || drag) return;   // default corner: CSS right/bottom handles it; never fight an in-progress drag
      if (FAB.style.display === 'none' || !FAB.offsetWidth) return;  // hidden while drawer open
      reclamping = true;
      try{ place(saved.left, saved.top); }       // keep saved spot, just pull it back on-screen
      finally { reclamping = false; }
    }
    try{
      const raw = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (raw && Number.isFinite(raw.left) && Number.isFinite(raw.top)) saved = {left: raw.left, top: raw.top};
    }catch(e){ saved = null; }
    if (saved) place(saved.left, saved.top);

    FAB.addEventListener('pointerdown', ev => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (drag) return;
      const r = FAB.getBoundingClientRect();
      drag = {id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, left0: r.left, top0: r.top, moved: false};
      suppressClick = false;
      try{ FAB.setPointerCapture(ev.pointerId); }catch(e){}
    });
    FAB.addEventListener('pointermove', ev => {
      if (!drag || ev.pointerId !== drag.id) return;
      const dx = ev.clientX - drag.x0, dy = ev.clientY - drag.y0;
      if (!drag.moved){
        if (Math.hypot(dx, dy) <= THRESHOLD) return;
        drag.moved = true;
        FAB.classList.add('gchat-dragging');
      }
      ev.preventDefault();
      place(drag.left0 + dx, drag.top0 + dy);
    });
    function endDrag(ev, cancelled){
      if (!drag || (ev && ev.pointerId !== drag.id)) return;
      const wasDrag = drag.moved;
      drag = null;
      FAB.classList.remove('gchat-dragging');
      try{ if (ev && FAB.hasPointerCapture && FAB.hasPointerCapture(ev.pointerId)) FAB.releasePointerCapture(ev.pointerId); }catch(e){}
      if (!wasDrag) return;
      const r = FAB.getBoundingClientRect();
      if (cancelled && !FAB.offsetWidth){ if (saved) place(saved.left, saved.top); return; }
      saved = place(r.left, r.top);
      persist();
      suppressClick = true;   // swallow the click generated by this release
      setTimeout(() => { suppressClick = false; }, 400);
    }
    FAB.addEventListener('pointerup', ev => endDrag(ev, false));
    FAB.addEventListener('pointercancel', ev => endDrag(ev, true));
    FAB.addEventListener('lostpointercapture', ev => { if (drag && ev.pointerId === drag.id) endDrag(ev, true); });
    FAB.addEventListener('click', ev => {
      if (!suppressClick) return;
      suppressClick = false;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
    }, true);
    // no native image/text drag ghost, no long-press context menu mid-drag
    FAB.addEventListener('dragstart', ev => ev.preventDefault());

    window.addEventListener('resize', reclamp);
    window.addEventListener('orientationchange', () => setTimeout(reclamp, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', reclamp);
    // label text can grow ("#textyng <name>") and change the pill width
    try{ new MutationObserver(reclamp).observe(FAB, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style']}); }catch(e){}
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reclamp).catch(() => {});
  })();

  // --- Handset DOM ---
  const EL = document.createElement('div');
  EL.id = 'gchat';
  if (PHONE_MODE) EL.classList.add('phone');
  EL.innerHTML = `
    <div id="gchat-hd">
      <span id="gchat-dot"></span>
      <div id="gchat-who">
        <div id="gchat-name">Character</div>
        <div id="gchat-sub">listening to the world…</div>
      </div>
      <button class="gchat-btn" id="gchat-cast-btn" title="Switch character">Cast</button>
      <button class="gchat-btn" id="gchat-math-btn" title="Logistics & DB math">∑ Math</button>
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
      <button class="gchat-chip" data-q="Urgent — can you talk right now?">Urgent</button>
    </div>
    <form id="gchat-bar">
      <input id="gchat-in" type="text" placeholder="Write to them…" autocomplete="off" maxlength="400"/>
      <button id="gchat-tmisu" type="button" title="Force an immediate reply right now">#tmisu</button>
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

  // --- Reliable dual-path transport (0ms parallel backup host + ntfy) ---
  async function rpc(payload){
    const eid = mkId('em'), rid = eid + '-r';
    const body = Object.assign({v:1, event_id: eid, rid: rid, client_ts: new Date().toISOString()}, payload);
    const t0 = Math.floor(Date.now()/1000) - 5;

    const post = root.thrydTypelinePost || root.thrydNtfyPost;
    if (!post) throw new Error('no_transport');

    const r = await post(body, 'card');
    const DG = (root.thrydDrag && root.thrydDrag()) || root.DRAG || {};
    let replyBase = (r && r.reply) || DG.reply || (DG.endpoint ? String(DG.endpoint).replace(/\/?$/,'') + '-r' : '');
    if (!replyBase) throw new Error('no_reply_topic');

    const getter = root.thrydNtfyGet || ((u)=>fetch(u, {cache:'no-store'}));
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
      $('gchat-sub').textContent = 'listening to the world…';
    } else {
      const clk = state.lastClock && state.lastClock.time_str ? state.lastClock.time_str : '';
      const place = av.entity_place ? (' · ' + av.entity_place) : '';
      const stLabel = st === 'at_work' ? ('at work · ' + (av.due_label || 'later'))
                    : st === 'sleeping' ? ('asleep · ' + (av.due_label || 'morning'))
                    : st === 'in_transit' ? ('moving · ' + (av.due_label || 'soon'))
                    : st === 'resting' ? 'resting'
                    : 'off work';
      $('gchat-sub').textContent = stLabel + place + (clk ? (' · ' + clk) : '');
    }
  }

  function renderCast(){
    const box = $('gchat-cast');
    if (!state.cast || !state.cast.length){
      box.innerHTML = '<span style="color:#64748b;font:10.5px monospace">Loading cast…</span>';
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
      b.textContent = m.label;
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
      ['P(reply)', m.p_reply, '#34d399'],
      ['Busy (B)', m.B, '#fbbf24'],
      ['Bond (R)', m.R, '#7dd3fc'],
      ['Urgent (U)', m.U, '#f87171'],
      ['Mood (M)', ((Number(m.M)||0) + 1)/2, '#a78bfa'],
      ['Wear (W)', m.W, '#94a3b8'],
    ];
    let html = bars.map(([lbl, val, col]) => {
      const pct = Math.max(0, Math.min(100, Math.round((Number(val)||0)*100)));
      return `<div class="mbar-row"><span class="mbar-lbl">${lbl}</span><span class="mbar-trk"><span class="mbar-fill" style="width:${pct}%;background:${col}"></span></span><span class="mbar-val">${pct}%</span></div>`;
    }).join('');
    const shift = av && av.shift_window ? `shift ${av.shift_window}` : '';
    const why = m.logistics_reason || (av && av.reason) || '';
    html += `<div class="mmeta">${why}${shift ? ' · ' + shift : ''}</div>`;
    box.innerHTML = html;
  }

  // v792: the live server may still compact a safe-open reply to 2 archive lines and 80-char state notes.
  // data/safe_texts.json carries the full lines, sources and state notes, so the tap reveal shows all of them.
  let safeTexts = null, safeTextsAt = 0;
  function loadSafeTexts(){
    if (safeTexts && Date.now() - safeTextsAt < 60000) return;
    safeTextsAt = Date.now();
    fetch('data/safe_texts.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(d => {
      if (!d) return;
      const changed = JSON.stringify(d) !== JSON.stringify(safeTexts);
      safeTexts = d;
      if (changed && state.entity) renderThread();
    }).catch(() => {});
  }
  function fullSafeProv(prov){
    if (!prov || !safeTexts) return prov;
    const lines = prov.archive_lines || [];
    const safe = prov.safe || ((lines.map(a => (String(a.text || '').match(/\[\[([^\]\]]+)\]\]/) || [])[1]).find(Boolean)) ? '[[' + lines.map(a => (String(a.text || '').match(/\[\[([^\]\]]+)\]\]/) || [])[1]).find(Boolean) + ']]' : '');
    if (!safe) return prov;
    const open = (safeTexts.opens || []).find(o => o.safe === safe && (!state.entity || o.entity === state.entity));
    if (!open) return prov;
    const mine = lines.some(a => String(a.text || '').includes(safe)) || (prov.state_updates || []).some(s => /opened the safe/.test(s));
    if (!mine) return prov;
    return Object.assign({}, prov, {
      archive_lines: (open.lines || []).map(l => ({text: l.line, card: (l.kind === 'tweet' ? 'tweet' : (l.title || 'medium')) + ' · ' + l.source, source: l.source, kind: l.kind})),
      state_updates: (open.state_updates && open.state_updates.length) ? open.state_updates : [
        'opened the safe ' + safe + ' from a text',
        open.object ? (safe + ' now sits at ' + [open.object.place, open.object.near].filter(Boolean).join(', ')) : '',
        open.scene || '',
        open.trigger ? ('prophecy seeded: ' + open.trigger.raw + (open.trigger.citation ? ' — “' + open.trigger.citation.line + '”' : '')) : '',
      ].filter(Boolean),
    });
  }
  function buildProvenanceEl(prov0){
    loadSafeTexts();
    const prov = fullSafeProv(prov0);
    const wrap = document.createElement('div');
    wrap.className = 'gchat-prov';
    const lines = (prov && prov.archive_lines) || [];
    const updates = (prov && prov.state_updates) || [];

    if (lines.length){
      const hd = document.createElement('div');
      hd.className = 'gchat-prov-hd';
      hd.textContent = 'Archive lines';
      wrap.appendChild(hd);
      for (const a of lines){
        const q = document.createElement('div');
        q.className = 'gchat-prov-quote';
        q.textContent = '“' + (a.text || '') + '”';
        if (a.card){
          const tag = document.createElement('span');
          tag.className = 'gchat-prov-tag';
          tag.textContent = a.card;
          q.appendChild(tag);
        }
        // v792: a safe opened by text cites its Medium / tweet source as a link
        const srcU = a.source || ((String(a.card || '').match(/https?:\/\/\S+/) || [])[0]);
        if (srcU && /^https?:\/\//.test(srcU) && !a.card){
          const lk = document.createElement('a');
          lk.className = 'gchat-prov-tag'; lk.href = srcU; lk.target = '_blank'; lk.rel = 'noopener';
          lk.textContent = a.kind === 'tweet' ? 'tweet' : 'medium';
          lk.addEventListener('click', ev => ev.stopPropagation());
          q.appendChild(lk);
        } else if (srcU && /^https?:\/\//.test(srcU)){
          const lk = document.createElement('a');
          lk.href = srcU; lk.target = '_blank'; lk.rel = 'noopener'; lk.style.color = 'inherit';
          lk.textContent = '';
        }
        wrap.appendChild(q);
      }
    }
    if (updates.length){
      const hd2 = document.createElement('div');
      hd2.className = 'gchat-prov-hd';
      hd2.textContent = 'State & code';
      wrap.appendChild(hd2);
      for (const s of updates){
        const row = document.createElement('div');
        row.className = 'gchat-prov-state';
        row.textContent = '· ' + s;
        wrap.appendChild(row);
      }
    }
    return wrap;
  }

  // --- v762 cadence helpers ---
  const sleep = ms => new Promise(res => setTimeout(res, Math.max(0, ms || 0)));
  const TEST_FAST = /[?&]chatfast=1\b/.test(location.search || '');
  function splitBubbles(text){
    const t = String(text || '').trim();
    if (!t) return [];
    let parts = [];
    for (const line of t.split('\n')){
      parts = parts.concat(line.trim().split(/(?<=[.!?…])\s+(?=[^\s])/).map(x => x.trim()).filter(Boolean));
    }
    if (parts.length <= 1 || t.length < 48) return [t];
    const merged = [];
    for (const p of parts){
      if (merged.length && (p.length < 14 || merged[merged.length - 1].length < 14)) merged[merged.length - 1] += ' ' + p;
      else merged.push(p);
    }
    while (merged.length > 3){
      let best = 0;
      for (let i = 1; i < merged.length - 1; i++){
        if (merged[i].length + merged[i + 1].length < merged[best].length + merged[best + 1].length) best = i;
      }
      merged[best] += ' ' + merged[best + 1];
      merged.splice(best + 1, 1);
    }
    return merged;
  }
  function cadenceOf(rep, tmisu, text){
    const c = (rep && rep.cadence) || null;
    const n = String(text || '').length;
    let read = c ? Number(c.read_ms) : 900, typing = c ? Number(c.typing_ms) : 600 + n * 26;
    let pause = c ? Number(c.pause_ms) : 300, between = c ? Number(c.between_ms) : 600;
    if (tmisu){ read = Math.min(read, 250); typing = Math.min(typing, 900); }
    const k = TEST_FAST ? 0.05 : 1;
    return {
      read: Math.min(2600, Math.max(150, read || 0)) * k,
      typing: Math.min(4200, Math.max(350, typing || 0)) * k,
      pause: Math.min(900, Math.max(80, pause || 0)) * k,
      between: Math.min(1300, Math.max(350, between || 600)) * k,
    };
  }
  function setReceipt(ent, item, label){
    item.receipt = label;
    if (state.entity === ent) renderThread();
  }
  function showTyping(ent, paused){
    state.typing = {ent, paused: !!paused};
    if (state.entity === ent) renderThread();
  }
  function hideTyping(){
    if (!state.typing) return;
    const ent = state.typing.ent;
    state.typing = null;
    if (state.entity === ent) renderThread();
  }
  async function playReply(ent, bubbles, prov, meta, cad, t0){
    // delivered -> seen -> typing -> brief mid-thought pause -> bubbles
    const items = state.threads[ent] || [];
    const lastUser = [...items].reverse().find(it => it.cls === 'user');
    const waited = Date.now() - t0;
    await sleep(Math.max(0, cad.read - waited));
    if (lastUser) setReceipt(ent, lastUser, 'Seen');
    await sleep(Math.min(500, cad.read * 0.25));
    showTyping(ent, false);
    await sleep(cad.typing * 0.62);
    if (bubbles.length > 1 || cad.pause > 300){
      showTyping(ent, true);   // mid-thought pause
      await sleep(cad.pause);
      showTyping(ent, false);
      await sleep(cad.typing * 0.38);
    } else {
      await sleep(cad.typing * 0.38);
    }
    for (let i = 0; i < bubbles.length; i++){
      if (i > 0){
        showTyping(ent, false);
        await sleep(cad.between);
      }
      hideTyping();
      pushLocal(ent, {
        cls: 'entity',
        text: bubbles[i],
        meta: i === bubbles.length - 1 ? meta : '',
        provenance: prov,
        beat: i > 0,
        more: i < bubbles.length - 1,
      });
      if (i < bubbles.length - 1) await sleep(120);
    }
    hideTyping();
  }

  function renderThread(){
    const log = $('gchat-log');
    log.innerHTML = '';
    const items = state.threads[state.entity] || [];
    if (!items.length){
      const d = document.createElement('div');
      d.className = 'gchat-msg sys';
      d.textContent = `${state.pretty || state.entity} answers from the archive, world clock, and DB. Tap any reply to see what led to it.`;
      log.appendChild(d);
      return;
    }
    for (const it of items){
      const d = document.createElement('div');
      d.className = 'gchat-msg ' + (it.cls || 'entity') + (it.beat ? ' beat' : '') + (it.more ? ' beat-more' : '')
        + (it.cls === 'user' && it.receipt === 'Seen' ? ' receipt-seen' : '');

      const body = document.createElement('div');
      body.textContent = it.text || '';
      d.appendChild(body);

      const hasProv = it.cls === 'entity' && it.provenance && (
        (it.provenance.archive_lines && it.provenance.archive_lines.length) ||
        (it.provenance.state_updates && it.provenance.state_updates.length)
      );

      if (it.meta || hasProv){
        const foot = document.createElement('div');
        foot.className = 'gchat-foot';
        const sm = document.createElement('div');
        sm.className = 'gchat-meta';
        sm.textContent = (it.meta || '') + (it.cls === 'user' && it.receipt ? ((it.meta ? ' · ' : '') + it.receipt) : '');
        foot.appendChild(sm);
        if (hasProv){
          const ab = document.createElement('button');
          ab.type = 'button';
          ab.className = 'gchat-arch-btn';
          ab.textContent = 'Archive';
          ab.title = 'Show archive lines & state behind this text';
          ab.addEventListener('click', ev => {
            ev.stopPropagation();
            const on = d.classList.toggle('expanded');
            ab.textContent = on ? 'Hide archive' : 'Archive';
          });
          foot.appendChild(ab);
        }
        d.appendChild(foot);
      }

      if (hasProv){
        d.appendChild(buildProvenanceEl(it.provenance));
      }

      if (it.cls === 'deferred'){
        const acts = document.createElement('div');
        acts.className = 'gchat-defer-acts';
        const b1 = document.createElement('button');
        b1.type = 'button'; b1.className = 'gchat-defer-btn tmisu'; b1.textContent = '#tmisu';
        b1.title = 'Force them to answer immediately';
        b1.onclick = () => forceTmisu();
        const b2 = document.createElement('button');
        b2.type = 'button'; b2.className = 'gchat-defer-btn'; b2.textContent = 'Check now';
        b2.onclick = () => refreshInbox(false);
        acts.appendChild(b1); acts.appendChild(b2);
        d.appendChild(acts);
      }
      // v792: tapping a reply reveals the archive lines and sources behind it
      if (hasProv){
        d.style.cursor = 'pointer';
        d.addEventListener('click', ev => {
          if (ev.target && ev.target.closest && ev.target.closest('a,button')) return;
          const on = d.classList.toggle('expanded');
          const ab = d.querySelector('.gchat-arch-btn');
          if (ab) ab.textContent = on ? 'Hide archive' : 'Archive';
        });
      }
      log.appendChild(d);
    }
    if (state.typing && state.typing.ent === state.entity){
      const t = document.createElement('div');
      t.className = 'gchat-msg entity typing' + (state.typing.paused ? ' paused' : '');
      t.setAttribute('aria-label', (state.pretty || state.entity) + ' is typing');
      t.innerHTML = '<i></i><i></i><i></i>';
      log.appendChild(t);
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
    if (state.busy && ent === state.entity) return;  // don't clobber an in-flight cadence
    const mapped = [];
    for (const r of rows){
      const isUser = r.direction === 'in' || r.sender === 'user';
      const txt = r.body || r.text || '';
      if (isUser){
        mapped.push({cls:'user', text: txt, meta: r.story_time || ''});
        if (r.status === 'deferred'){
          mapped.push({
            cls:'deferred',
            text: `Deferred (${(r.availability_state || 'busy').replace('_',' ')}) — ${r.due_label || 'will answer when free'}.`,
            meta: 'Answers automatically once story time moves or they clock off.'
          });
        }
      } else {
        const prov = (r.math && r.math.provenance) || (r.archive_anchor ? {
          archive_lines: [{text: r.archive_anchor, card: '', score: 0}],
          state_updates: [
            r.story_time ? ('clock: ' + r.story_time + (r.place ? ' · ' + r.place : '')) : '',
            r.availability_state ? ('logistics: ' + r.availability_state.replace('_',' ')) : '',
            r.code_line ? ('code: ' + r.code_line) : '',
          ].filter(Boolean)
        } : null);
        const parts = splitBubbles(txt);
        parts.forEach((p, i) => mapped.push({
          cls:'entity',
          text: p,
          meta: i === parts.length - 1 ? (r.story_time || '') : '',
          provenance: prov,
          beat: i > 0,
          more: i < parts.length - 1,
        }));
      }
    }
    state.threads[ent] = mapped;
    saveLocal();
    if (state.entity === ent) renderThread();
  }

  async function refreshInbox(silent, forceNow){
    if (!state.entity) return;
    try{
      const payload = {type:'entity_inbox', object: state.entity, run: currentRun()};
      if (forceNow) payload.tmisu = true;
      const res = await rpc(payload);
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
        $('gchat-sub').textContent = 'reconnecting to world…';
      }
    }
  }

  async function runMethod(m){
    if (!state.entity || state.busy) return;
    state.busy = true;
    SFX.method();
    const callTxt = `${state.entity}.${m.fn}(${(m.args||[]).map(a=>JSON.stringify(a)).join(', ')})`;
    pushLocal(state.entity, {cls:'sys', text: `Running ${callTxt}…`});
    try{
      await rpc({
        type: 'call',
        object: state.entity,
        fn: m.fn,
        args: m.args || [],
        source: 'entity_chat',
        run: currentRun()
      });
      writeStageCode(callTxt);
      pushLocal(state.entity, {cls:'sys', text: `${callTxt} applied to world DB.`});
      await refreshInbox(true);
    }catch(e){
      pushLocal(state.entity, {cls:'sys', text: `Could not run ${callTxt} (${e && e.message || e}).`});
    }finally{
      state.busy = false;
    }
  }

  async function forceTmisu(){
    if (!state.entity || state.busy) return;
    const inp = $('gchat-in');
    const typed = String(inp && inp.value || '').trim();
    if (typed){
      inp.value = '';
      return sendMessage(typed, {tmisu: true});
    }
    const cur = state.threads[state.entity] || [];
    const hasDeferred = cur.some(it => it.cls === 'deferred');
    if (hasDeferred){
      state.busy = true;
      $('gchat-send').disabled = true;
      $('gchat-tmisu').disabled = true;
      SFX.method();
      try{
        await refreshInbox(false, true);
      }finally{
        state.busy = false;
        $('gchat-send').disabled = false;
        $('gchat-tmisu').disabled = false;
        $('gchat-in').focus();
      }
      return;
    }
    return sendMessage('#tmisu — answer right now.', {tmisu: true});
  }

  async function sendMessage(text, opts){
    const msg = String(text || '').trim();
    const tmisu = !!(opts && opts.tmisu);
    if (!msg || !state.entity || state.busy) return;
    state.busy = true;
    $('gchat-send').disabled = true;
    $('gchat-tmisu').disabled = true;
    SFX.send();
    const ent0 = state.entity;
    const userItem = {cls:'user', text: msg, meta: ((state.lastClock && state.lastClock.time_str) || 'now') + (tmisu ? ' · #tmisu' : ''), receipt: 'Sending…'};
    pushLocal(ent0, userItem);
    const t0 = Date.now();
    const deliveredTimer = setTimeout(() => { if (userItem.receipt === 'Sending…') setReceipt(ent0, userItem, 'Delivered'); }, TEST_FAST ? 20 : 450);
    try{
      const req = {
        type: 'entity_msg',
        object: state.entity,
        text: msg,
        run: currentRun()
      };
      if (tmisu) req.tmisu = true;
      const res = await rpc(req);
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
          clearTimeout(deliveredTimer);
          if (userItem.receipt === 'Sending…') userItem.receipt = 'Delivered';
          const replyObj = (res.reply && typeof res.reply === 'object') ? res.reply : null;
          const bodyTxt = replyObj ? (replyObj.body || '') : String(res.reply || '');
          const prov = (replyObj && replyObj.provenance) || (res.math && res.math.provenance) || null;
          const bubbles = (replyObj && Array.isArray(replyObj.bubbles) && replyObj.bubbles.length) ? replyObj.bubbles : splitBubbles(bodyTxt);
          await playReply(ent0, bubbles.length ? bubbles : [bodyTxt], prov, (res.clock && res.clock.time_str) || '', cadenceOf(replyObj, tmisu, bodyTxt), t0);
          SFX.reply();
          writeStageCode(res.code_line || (res.reply && res.reply.code_line));
        } else if (res.status === 'deferred'){
          clearTimeout(deliveredTimer);
          userItem.receipt = 'Delivered';
          SFX.defer();
          const due = (res.availability && res.availability.due_label) || 'later';
          const why = (res.availability && res.availability.reason) || 'busy right now';
          pushLocal(state.entity, {
            cls: 'deferred',
            text: `No answer yet — ${why} (${due}).`,
            meta: `P(now)=${Math.round((res.math && res.math.p_reply || 0)*100)}%`
          });
          writeStageCode(res.code_line);
        }
      } else {
        pushLocal(state.entity, {cls:'sys', text: 'World did not answer yet — try again.'});
      }
    }catch(e){
      pushLocal(state.entity, {cls:'sys', text: `Could not reach the world (${e && e.message || e}).`});
    }finally{
      clearTimeout(deliveredTimer);
      hideTyping();
      state.busy = false;
      $('gchat-send').disabled = false;
      $('gchat-tmisu').disabled = false;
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
  function setFocus(name){
    const ent = normEntity(name);
    if (!ent) return;
    state.lastTapped = ent;
    state.lastTappedPretty = prettyName(name);
    const lbl = $('gchat-fab-lbl');
    if (lbl) lbl.textContent = '#textyng ' + state.lastTappedPretty;
  }
  FAB.addEventListener('click', () => {
    const first = state.lastTapped || state.entity || (state.cast[0] && state.cast[0].entity) || 'mamaronke';
    const pr = (state.lastTapped === first && state.lastTappedPretty) || prettyName(first);
    openChat(first, {pretty: pr});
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
  $('gchat-tmisu').addEventListener('click', () => forceTmisu());
  EL.querySelectorAll('.gchat-chip').forEach(btn => {
    btn.addEventListener('click', () => sendMessage(btn.getAttribute('data-q')));
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && state.open) closeChat();
  });

  if (PHONE_MODE){
    setTimeout(() => {
      if (!state.open) openChat('mamaronke', {pretty: 'Mamaronke'});
    }, 900);
  }

  const API = {
    open: openChat,
    close: closeChat,
    send: sendMessage,
    tmisu: forceTmisu,
    refresh: refreshInbox,
    setFocus: setFocus,
    phoneMode: PHONE_MODE,
    isPhoneMode: () => PHONE_MODE,
    state: state,
    splitBubbles: splitBubbles,
  };
  root.thrydChat = API;
  root.ThrydEntityChat = API;
})(window);
