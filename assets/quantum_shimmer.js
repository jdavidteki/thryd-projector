/* v706 — quantum shimmer (Jesuye 6 Dec 2026 staffroom: "you are the engine"). Objects tied to an unsettled open state (the car's
   open thread) or a live entanglement (entangle.py pairs) get a very faint shimmer on the stage; once the db settles them
   (open state collapsed, pair decohered) data/quantum.json says "solid" and the shimmer stops. Cheap: one CSS animation on at most
   6 cuts, data re-read every 2 minutes only while the tab is visible. Reduced motion: no animation, only a static faint glow.
   Never on phone.html (stage.js is not loaded there, and this file bails out on it too). Reads static data only. */
(function(root){
  'use strict';
  if(root.ThrydQ) return;
  const doc = root.document;
  if(!doc || /phone\.html$/i.test((root.location && root.location.pathname) || '')) return;
  const MAX = 6;
  const css = [
    '@keyframes gqsh{0%,100%{filter:none}50%{filter:brightness(1.07) drop-shadow(0 0 3px rgba(185,215,255,.32))}}',
    '#gstage .gcut.gq{animation:gqsh 4.8s ease-in-out infinite}',
    '#gstage .gcut.fl.gq{animation:mcfloat var(--fd,7s) ease-in-out var(--fdl,0s) infinite,gqsh 4.8s ease-in-out infinite}',
    '#gstage .gcut.gq[data-dragging="1"]{animation:none}',
    '#gstage .gcut.gq.gnotice{animation:mcnotice 1.1s ease-out 1 both}',
    '@media (prefers-reduced-motion:reduce){#gstage .gcut.gq,#gstage .gcut.fl.gq{animation:none;filter:drop-shadow(0 0 2px rgba(185,215,255,.28))}}'
  ].join('\n');
  const norm = x => String(x || '').toLowerCase().replace(/^[oc]:/, '').replace(/_[0-9a-f]{4,6}$/, '').replace(/[^a-z0-9]+/g, '').replace(/^the/, '');
  const Q = root.ThrydQ = {items: new Map(), tracked: [], loaded: false, norm};
  function lookup(run, label, sid){
    const ks = [norm(label), norm(sid)].filter(Boolean);
    for(const k of ks){ const hit = Q.items.get((run || '') + '|' + k); if(hit) return hit; }
    return null;
  }
  Q.lookup = lookup;
  function runOf(cut){ return (cut && ((cut.g && cut.g.run) || (cut.home && cut.home.run))) || null; }
  function apply(cut){
    const el = cut && cut.el; if(!el || !el.classList) return;
    const hit = lookup(runOf(cut), cut.label, cut.sid);
    const on = !!(hit && hit.state === 'shimmer') && !/\bgfx-/.test(el.className);
    if(on && !el.classList.contains('gq')){
      const live = Q.tracked.filter(c => c.el && c.el.isConnected && c.el.classList.contains('gq')).length;
      if(live >= MAX) return;
    }
    el.classList.toggle('gq', on);
    el.dataset.q = hit ? hit.state : '';
  }
  Q.apply = apply;
  Q.mark = function(cut){
    Q.tracked = Q.tracked.filter(c => c.el && c.el.isConnected);
    Q.tracked.push(cut);
    apply(cut);
  };
  Q.setData = function(d){
    Q.items = new Map();
    ((d && d.items) || []).forEach(i => { if(i && i.run && i.key) Q.items.set(i.run + '|' + norm(i.key), i); });
    Q.loaded = true;
    Q.tracked = Q.tracked.filter(c => c.el && c.el.isConnected);
    Q.tracked.forEach(apply);
  };
  function load(){
    if(doc.hidden || !root.fetch) return;
    root.fetch('data/quantum.json?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(d => { if(d) Q.setData(d); }).catch(() => {});
  }
  try{ const st = doc.createElement('style'); st.id = 'thryd-quantum-css'; st.textContent = css; (doc.head || doc.documentElement).appendChild(st); }catch(e){}
  load();
  root.setInterval && root.setInterval(load, 120000);
})(typeof window !== 'undefined' ? window : globalThis);
