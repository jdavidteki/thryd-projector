/* v705 — 🔄 tap works on a phone: the [[god]] header is a drag handle (touch-action:none), so a finger
   tap on 🔄 must use pointerup, not only click. v696 — 🔄 turn around (Jesuye 5 Dec 2026 staffroom): replay a seated moment from another
   character's seat. Small 🔄 button in the panel header beside Share / Prev. First tap opens the
   latest seated moment that has other seats, from the first seat after yours; each tap on 🔄
   moves to the next seat (you → his wife → a neighbour → ... → back to you). ‹ › step between
   moments. Reads static data/turnaround.json (written by tools/turnaround/export_turnaround.py);
   no engine calls, nothing is seated or posted. Works on GitHub Pages. */
(function(root){
  'use strict';
  if(root.__thrydTurn) return;
  root.__thrydTurn = 1;

  const css = [
    '#aibox.cards-on #thryd-billion-btns #thryd-turn-btn{min-width:44px;min-height:44px;padding:8px 10px;font-size:16px;line-height:1;touch-action:manipulation;-webkit-user-select:none}',
    '#aibox.cards-on #thryd-turn-btn.solo{order:4;flex:0 0 auto;margin:0 0 0 4px;padding:8px 10px;min-height:44px;min-width:44px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(255,215,106,.08);color:#ffe9b0;font:600 16px/1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#aibox.cards-on #thryd-turn-btn:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}',
    '#thryd-turn{position:fixed;inset:0;z-index:10085;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px;padding-bottom:max(12px,env(safe-area-inset-bottom,0px))}',
    '#thryd-turn .sheet{width:min(94vw,560px);max-height:min(72vh,640px);max-height:min(72dvh,640px);display:flex;flex-direction:column;border-radius:14px;background:rgba(16,15,13,.95);border:1px solid rgba(255,215,106,.22);box-shadow:0 10px 34px rgba(0,0,0,.55);color:#ece6d8;font:400 14px/1.5 ui-sans-serif,system-ui,sans-serif;overflow:hidden}',
    '#thryd-turn .hd{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:9px 10px 7px 14px;border-bottom:1px solid rgba(255,255,255,.07);background:rgba(255,215,106,.06)}',
    '#thryd-turn .ttl{flex:1 1 auto;min-width:0;font:700 11px/1.25 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.05em;color:#ffd76a;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}',
    '#thryd-turn .hd button{flex:0 0 auto;margin:0;min-height:28px;min-width:28px;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(255,215,106,.08);color:#ffe9b0;font:600 12px/1.1 ui-monospace,Menlo,Consolas,monospace;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '#thryd-turn .hd button:disabled{opacity:.35;cursor:default}',
    '#thryd-turn .hd button:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}',
    '#thryd-turn .body{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:10px 14px 14px}',
    '#thryd-turn .seat{display:flex;align-items:center;gap:8px;margin:0 0 8px;font:600 11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#c9a95a;letter-spacing:.04em;text-transform:uppercase}',
    '#thryd-turn .dots{display:inline-flex;gap:4px}',
    '#thryd-turn .dots i{width:6px;height:6px;border-radius:50%;background:rgba(255,215,106,.25)}',
    '#thryd-turn .dots i.on{background:#ffd76a}',
    '#thryd-turn p{margin:0 0 8px;white-space:pre-wrap;word-break:break-word}',
    '#thryd-turn p.now{padding:7px 10px;border-left:3px solid rgba(255,215,106,.4);background:rgba(255,255,255,.04);border-radius:0 8px 8px 0;color:#d9d2c0}',
    '#thryd-turn .empty{color:#8f897c}',
    '@media (max-height:480px){#thryd-turn{padding:6px}#thryd-turn .sheet{max-height:92vh;max-height:92dvh}#thryd-turn .body{padding:8px 12px 10px}}'
  ].join('\n');
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const st = {data: null, run: '', jobs: [], idx: -1, seat: 0};

  function rawBase(){
    const host = location.hostname || '';
    const m = host.match(/^([^.]+)\.github\.io$/i);
    const repo = ((location.pathname || '/').split('/')[1] || '').replace(/\/+$/, '');
    return (m && repo) ? ('https://raw.githubusercontent.com/' + m[1] + '/' + repo + '/main/') : '';
  }
  function getJson(urls){
    return Promise.all(urls.map(u => fetch(u, {cache: 'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(rows => rows.filter(j => j && typeof j === 'object'));
  }
  function urlsFor(file){
    const t = Date.now();
    const base = rawBase();
    const local = 'data/' + file + '?t=' + t;
    return base ? [base + 'data/' + file + '?t=' + t, local] : [local];
  }
  function atMs(s){ const t = Date.parse(s || ''); return isFinite(t) ? t : 0; }
  function jobNum(j){ const m = String(j || '').match(/(\d+)/); return m ? +m[1] : 0; }

  function loadAll(){
    return Promise.all([getJson(urlsFor('turnaround.json')), getJson(urlsFor('open_card.json'))]).then(r => {
      const tr = r[0].sort((a, b) => atMs(b.updated) - atMs(a.updated))[0] || null;
      const card = r[1].sort((a, b) => atMs(b.at) - atMs(a.at))[0] || null;
      return {tr: tr, card: card};
    });
  }

  function pickStart(tr, card){
    const run = (card && card.run) || '';
    const runs = (tr && tr.runs) || {};
    const rec = runs[run];
    if(!rec || !rec.jobs) return null;
    const jobs = Object.keys(rec.jobs).sort((a, b) => jobNum(a) - jobNum(b));
    if(!jobs.length) return null;
    const ref = jobNum((card && card.last_seat && card.last_seat.job) || (card && card.job));
    let idx = jobs.length - 1;
    if(ref){
      idx = -1;
      jobs.forEach((j, i) => { if(jobNum(j) <= ref) idx = i; });
      if(idx < 0) idx = 0;
    }
    return {run: run, jobs: jobs, rec: rec, idx: idx};
  }

  function close(){
    const el = document.getElementById('thryd-turn');
    if(el) el.remove();
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e){ if(e.key === 'Escape'){ close(); } }

  function el(tag, cls, text){
    const e = document.createElement(tag);
    if(cls) e.className = cls;
    if(text != null) e.textContent = text;
    return e;
  }

  function render(){
    let wrap = document.getElementById('thryd-turn');
    if(!wrap){
      wrap = el('div');
      wrap.id = 'thryd-turn';
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-label', 'Turn around');
      wrap.addEventListener('pointerdown', e => { if(e.target === wrap) close(); });
      ['click', 'touchstart', 'mousedown'].forEach(ev => wrap.addEventListener(ev, e => e.stopPropagation(), ev === 'touchstart' ? {passive: true} : false));
      document.body.appendChild(wrap);
      document.addEventListener('keydown', onKey, true);
    }
    wrap.textContent = '';
    const sheet = el('div', 'sheet');
    wrap.appendChild(sheet);
    const hd = el('div', 'hd');
    sheet.appendChild(hd);
    const body = el('div', 'body');
    sheet.appendChild(body);

    const job = st.jobs[st.idx];
    const rec = st.rec && st.rec.jobs && st.rec.jobs[job];
    if(!rec){
      hd.appendChild(el('div', 'ttl', '🔄 turn around'));
      const x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', close);
      hd.appendChild(x);
      body.appendChild(el('p', 'empty', 'No other seats for this moment yet.'));
      return;
    }
    const seats = rec.seats || [];
    if(st.seat >= seats.length || st.seat < 0) st.seat = 0;
    const s = seats[st.seat];

    const prevJob = el('button', '', '‹'); prevJob.type = 'button'; prevJob.title = 'earlier moment'; prevJob.setAttribute('aria-label', 'Earlier moment'); prevJob.disabled = st.idx <= 0;
    const nextJob = el('button', '', '›'); nextJob.type = 'button'; nextJob.title = 'later moment'; nextJob.setAttribute('aria-label', 'Later moment'); nextJob.disabled = st.idx >= st.jobs.length - 1;
    const turn = el('button', '', '🔄 next seat'); turn.type = 'button'; turn.id = 'thryd-turn-next'; turn.setAttribute('aria-label', 'Next seat');
    const x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    prevJob.addEventListener('click', () => { st.idx--; st.seat = Math.min(1, (st.rec.jobs[st.jobs[st.idx]].seats || []).length - 1); render(); });
    nextJob.addEventListener('click', () => { st.idx++; st.seat = Math.min(1, (st.rec.jobs[st.jobs[st.idx]].seats || []).length - 1); render(); });
    turn.addEventListener('click', advance);
    x.addEventListener('click', close);
    hd.append(prevJob, el('div', 'ttl', job + ' · ' + (rec.title || '')), nextJob, turn, x);

    const seatRow = el('div', 'seat');
    seatRow.appendChild(el('span', '', 'seat ' + (st.seat + 1) + '/' + seats.length + ' · ' + s.label));
    const dots = el('span', 'dots');
    seats.forEach((_, i) => dots.appendChild(el('i', i === st.seat ? 'on' : '')));
    seatRow.appendChild(dots);
    body.appendChild(seatRow);
    body.appendChild(el('p', 'story', s.text));
    if(s.now) body.appendChild(el('p', 'now', '📖 ' + s.now));
    wrap.dataset.job = job;
    wrap.dataset.seat = s.id;
  }

  function advance(){
    const job = st.jobs[st.idx];
    const seats = (st.rec && st.rec.jobs[job] && st.rec.jobs[job].seats) || [];
    st.seat = seats.length ? (st.seat + 1) % seats.length : 0;
    render();
    const b = document.querySelector('#thryd-turn .body'); if(b) b.scrollTop = 0;
  }

  // v704 (Jesuye 6 Dec 2026 5:36 AM staffroom: "turning should give you another angle of the story. so you would change the
  // description that I can be the mother or the other brother or somebody else from the thryd"): the open card carries
  // banked angles (open_card.angles = {you, list:[{id,label,text,now,src}]}), the same moment told by other people in it.
  // Each tap on 🔄 (or on the "you are:" chip) swaps What / Now in place and cycles: you -> angle 1 .. n -> (old other seats, when
  // this moment has them) -> you. Nothing is fetched on the tap; the angles arrived with the card. job_card.js renders the swap.
  function curCard(){ try{ return root.__thrydCardNow ? root.__thrydCardNow() : null; }catch(e){ return null; } }
  function hasAngles(c){ return !!(c && c.job && c.angles && Array.isArray(c.angles.list) && c.angles.list.length); }
  function rerender(){ try{ if(root.__thrydCardRerender) root.__thrydCardRerender(); }catch(e){} }
  function openLegacy(start){
    st.run = start.run; st.jobs = start.jobs; st.rec = start.rec; st.idx = start.idx;
    const seats = (start.rec.jobs[start.jobs[start.idx]].seats) || [];
    st.seat = seats.length > 1 ? 1 : 0;
    render();
  }
  function angleTap(c){
    let A = root.__thrydAngle;
    if(!A || A.job !== c.job || A.run !== c.run){
      A = root.__thrydAngle = {job: c.job, run: c.run, i: -1, started: true, legacy: null};
      loadAll().then(r => {
        const start = pickStart(r.tr, r.card);
        if(start && start.run === c.run && ((start.rec.jobs[start.jobs[start.idx]] || {}).seats || []).length > 1) A.legacy = start;
      }).catch(() => {});
    }
    A.started = true;
    const n = c.angles.list.length;
    let next = A.i + 1;
    if(next === n && A.legacy){ A.i = n; rerender(); openLegacy(A.legacy); return; }
    if(next >= n) next = -1;
    A.i = next;
    rerender();
  }
  root.__thrydTurnTap = function(){ tap(); };
  function tap(){
    if(document.getElementById('thryd-turn') && st.rec){ advance(); return; }
    const cc = curCard();
    if(hasAngles(cc)){ angleTap(cc); return; }
    if(cc && cc.job && cc.run && !cc.angles){
      // the lane card carried no angles: use the published copy of the same card when it has them
      loadAll().then(r => {
        const rc = r.card;
        if(rc && rc.run === cc.run && rc.job === cc.job && hasAngles(rc)){ cc.angles = rc.angles; angleTap(cc); return; }
        legacyTap(r);
      }).catch(() => { st.rec = null; render(); });
      return;
    }
    loadAll().then(legacyTap).catch(() => { st.rec = null; render(); });
  }
  function legacyTap(r){
    const start = pickStart(r.tr, r.card);
    if(!start){
      st.rec = null; st.jobs = []; st.idx = -1;
      render();
      return;
    }
    openLegacy(start);
  }
  function makeBtn(){
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'thryd-turn-btn';
    b.textContent = '🔄';
    b.title = 'Turn around: this moment from another person in it';
    b.setAttribute('aria-label', 'Turn around: this moment from another person in it');
    // v705: #aihead is a drag handle (touch-action:none). On Android Chrome a finger tap on a header
    // button often never fires click, so we treat a short pointerup as the tap. Debounced so click+pointerup
    // does not advance two angles.
    let last = 0, sx = 0, sy = 0;
    const fire = e => {
      if(e){ e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); }
      const n = Date.now();
      if(n - last < 400) return;
      last = n;
      tap();
    };
    b.addEventListener('pointerdown', e => {
      sx = e.clientX; sy = e.clientY;
      e.stopPropagation();
    });
    b.addEventListener('pointerup', e => {
      const moved = Math.hypot((e.clientX || 0) - sx, (e.clientY || 0) - sy) > 12;
      if(moved) return;
      fire(e);
    });
    b.addEventListener('click', fire);
    ['touchstart', 'mousedown'].forEach(ev => b.addEventListener(ev, e => e.stopPropagation(), ev === 'touchstart' ? {passive: true} : false));
    return b;
  }
  let t0 = Date.now();
  function attach(){
    if(document.getElementById('thryd-turn-btn')) return true;
    const row = document.getElementById('thryd-billion-btns');
    if(row){ row.insertBefore(makeBtn(), row.firstChild); return true; }
    const head = document.getElementById('aihead');
    if(head && Date.now() - t0 > 6000){ const b = makeBtn(); b.classList.add('solo'); head.appendChild(b); return true; }
    return false;
  }
  function boot(){
    attach();
    const obs = new MutationObserver(() => { if(!document.getElementById('thryd-turn-btn')) attach(); });
    obs.observe(document.body, {childList: true, subtree: true});
    let n = 0;
    const tick = setInterval(() => { attach(); if(++n > 60) clearInterval(tick); }, 500);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
