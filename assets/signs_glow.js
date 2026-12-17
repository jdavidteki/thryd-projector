/* v744 — signs stage glow (reads data/signs.json from thryd-db/signs.py).
   - stage "sign"   (4+ jobs or 7+ miracle logs): warm amber third-return glow on matching stage cuts + #gsigns strip.
   - stage "answer" (agenda locked): radiant golden-white final glow on matching stage cuts + #gsigns strip.
   - stages "seed" and "echo" stay quiet on the stage.
   Low-heat: polls data/signs.json every 90s while visible, caps glowing cuts at 6, respects prefers-reduced-motion,
   and skips phone.html. Reads static data only. */
(function(root){
  'use strict';
  if(root.ThrydSigns) return;
  const doc = root.document;
  if(!doc || /phone\.html$/i.test((root.location && root.location.pathname) || '')) return;

  const MAX_CUTS = 6;
  const MAX_PILLS = 4;
  const css = [
    '@keyframes gsign3{0%,100%{filter:drop-shadow(0 0 4px rgba(255,196,92,.45))}50%{filter:brightness(1.12) drop-shadow(0 0 11px rgba(255,204,102,.82))}}',
    '@keyframes gsignA{0%,100%{filter:brightness(1.08) drop-shadow(0 0 7px rgba(255,244,200,.72))}50%{filter:brightness(1.2) drop-shadow(0 0 16px rgba(255,232,150,.96))}}',
    '#gstage .gcut.gsign-sign{animation:gsign3 3.8s ease-in-out infinite}',
    '#gstage .gcut.fl.gsign-sign{animation:mcfloat var(--fd,7s) ease-in-out var(--fdl,0s) infinite,gsign3 3.8s ease-in-out infinite}',
    '#gstage .gcut.gsign-answer{animation:gsignA 3.2s ease-in-out infinite}',
    '#gstage .gcut.fl.gsign-answer{animation:mcfloat var(--fd,7s) ease-in-out var(--fdl,0s) infinite,gsignA 3.2s ease-in-out infinite}',
    '#gstage .gcut.gsign-sign[data-dragging="1"],#gstage .gcut.gsign-answer[data-dragging="1"]{animation:none}',
    '#gstage .gcut.gsign-sign.gnotice,#gstage .gcut.gsign-answer.gnotice{animation:mcnotice 1.1s ease-out 1 both}',
    '#gsigns{position:fixed;top:6vh;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:74vw;pointer-events:none;z-index:6;opacity:0;transition:opacity .6s ease}',
    '#gsigns.on{opacity:1}',
    '#gsigns .gsign-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font:600 11px/1.2 "IBM Plex Mono",ui-monospace,Menlo,monospace;letter-spacing:.02em;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);white-space:nowrap}',
    '#gsigns .gsign-pill.is-sign{color:#ffe8b8;background:rgba(36,24,8,.62);border:1px solid rgba(255,198,96,.58);box-shadow:0 0 12px rgba(255,190,82,.38),inset 0 0 6px rgba(255,210,120,.16);animation:gsign3 3.8s ease-in-out infinite}',
    '#gsigns .gsign-pill.is-answer{color:#fffdf0;background:rgba(48,36,12,.72);border:1px solid rgba(255,240,185,.88);box-shadow:0 0 18px rgba(255,230,140,.65),inset 0 0 10px rgba(255,248,210,.28);animation:gsignA 3.2s ease-in-out infinite}',
    '#gsigns .gsign-pill .gsign-n{opacity:.78;font-weight:500}',
    '@media (prefers-reduced-motion:reduce){#gstage .gcut.gsign-sign,#gstage .gcut.fl.gsign-sign,#gsigns .gsign-pill.is-sign{animation:none;filter:drop-shadow(0 0 6px rgba(255,198,96,.65))}#gstage .gcut.gsign-answer,#gstage .gcut.fl.gsign-answer,#gsigns .gsign-pill.is-answer{animation:none;filter:drop-shadow(0 0 10px rgba(255,238,175,.85))}}'
  ].join('\n');

  const norm = x => String(x || '')
    .toLowerCase()
    .replace(/^\[\[|\]\]$/g, '')
    .replace(/^[oc]:/, '')
    .replace(/_[0-9a-f]{4,6}$/, '')
    .replace(/[^a-z0-9]+/g, '')
    .replace(/^the/, '');

  const S = root.ThrydSigns = {
    runId: '',
    signs: [],
    byKey: new Map(),
    tracked: [],
    loaded: false,
    norm
  };

  function glowStage(stage){
    return (stage === 'sign' || stage === 'answer') ? stage : '';
  }

  function activeSigns(list){
    return (list || S.signs || []).filter(item => item && glowStage(item.stage));
  }
  S.activeSigns = activeSigns;

  function lookup(run, label, sid){
    if(run && S.runId && run !== S.runId) return null;
    const ks = [norm(label), norm(sid)].filter(Boolean);
    for(const k of ks){
      const exact = S.byKey.get(k);
      if(exact) return exact;
    }
    for(const k of ks){
      for(const [sk, item] of S.byKey.entries()){
        if(sk.length >= 3 && (k.includes(sk) || sk.includes(k))) return item;
      }
    }
    return null;
  }
  S.lookup = lookup;

  function runOf(cut){
    return (cut && ((cut.g && cut.g.run) || (cut.home && cut.home.run))) || null;
  }

  function apply(cut){
    const el = cut && cut.el;
    if(!el || !el.classList) return;
    const hit = lookup(runOf(cut), cut.label, cut.sid);
    const st = hit ? glowStage(hit.stage) : '';
    const blocked = /\bgfx-/.test(el.className);
    let want = (!blocked && st) ? st : '';
    const wasOn = el.classList.contains('gsign-sign') || el.classList.contains('gsign-answer');
    if(want && !wasOn){
      const live = S.tracked.filter(c => c.el && c.el.isConnected && (c.el.classList.contains('gsign-sign') || c.el.classList.contains('gsign-answer'))).length;
      if(live >= MAX_CUTS) want = '';
    }
    el.classList.toggle('gsign-sign', want === 'sign');
    el.classList.toggle('gsign-answer', want === 'answer');
    el.dataset.signStage = want;
  }
  S.apply = apply;

  function ensureBar(){
    let bar = doc.getElementById('gsigns');
    if(bar) return bar;
    const host = doc.getElementById('gstage') || doc.body;
    if(!host) return null;
    bar = doc.createElement('div');
    bar.id = 'gsigns';
    bar.setAttribute('aria-hidden', 'true');
    host.appendChild(bar);
    return bar;
  }

  function renderBar(){
    const items = activeSigns(S.signs).slice(0, MAX_PILLS);
    const bar = ensureBar();
    if(!bar) return;
    if(!items.length){
      bar.classList.remove('on');
      bar.textContent = '';
      return;
    }
    bar.textContent = '';
    items.forEach(item => {
      const st = glowStage(item.stage);
      const pill = doc.createElement('span');
      pill.className = 'gsign-pill ' + (st === 'answer' ? 'is-answer' : 'is-sign');
      pill.dataset.signStage = st;
      const glyph = st === 'answer' ? '✧' : '✦';
      const lab = String(item.key || '').replace(/^\[\[|\]\]$/g, '');
      const count = Number(item.count) || 0;
      const t = doc.createElement('span');
      t.textContent = glyph + ' ' + lab;
      pill.appendChild(t);
      if(count > 0){
        const n = doc.createElement('span');
        n.className = 'gsign-n';
        n.textContent = String(count);
        pill.appendChild(n);
      }
      bar.appendChild(pill);
    });
    bar.classList.add('on');
  }
  S.renderBar = renderBar;

  S.mark = function(cut){
    S.tracked = S.tracked.filter(c => c.el && c.el.isConnected);
    S.tracked.push(cut);
    apply(cut);
  };

  S.setData = function(d){
    S.runId = (d && d.run_id) ? String(d.run_id) : '';
    S.signs = Array.isArray(d && d.signs) ? d.signs : [];
    S.byKey = new Map();
    activeSigns(S.signs).forEach(item => {
      const k = norm(item.key);
      if(k && !S.byKey.has(k)) S.byKey.set(k, item);
    });
    S.loaded = true;
    S.tracked = S.tracked.filter(c => c.el && c.el.isConnected);
    S.tracked.forEach(apply);
    renderBar();
  };

  function load(){
    if(doc.hidden || !root.fetch) return;
    root.fetch('data/signs.json?t=' + Date.now(), {cache: 'no-store'})
      .then(r => r.ok ? r.json() : null)
      .then(d => { if(d) S.setData(d); })
      .catch(() => {});
  }
  S.load = load;

  try{
    const st = doc.createElement('style');
    st.id = 'thryd-signs-css';
    st.textContent = css;
    (doc.head || doc.documentElement).appendChild(st);
  }catch(e){}

  load();
  if(root.setInterval) root.setInterval(load, 90000);
})(typeof window !== 'undefined' ? window : globalThis);
