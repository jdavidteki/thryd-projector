/* yoki DJ v6 — the story sings its own soundtrack (Jesuye 22 Nov 2026 3:15 PM EST, staffroom: "turn that feature back on ...
   the story should sing its own soundtrack"). v554 (17 Nov) had reverted yoki to a plain full-catalog shuffle; this turns the
   story-following pick back on, now from the CURRENT church story instead of the old 10-agenda pool:
   - story/yoki_pulse.json, rebuilt on the box after every seat (tools/story_yoki_pulse.py, run by story_edges_publish.sh): the open
     card's storyline, place, 📖 problem and d, the newest seated lines and their func_call consequences, ranked against every
     africariyoki lyric line (BM25). Top 60 candidates with scores and a why-line.
   - each next(): the best 8 candidates NOT in the last 40 played (localStorage thryd_yoki_recent) are picked with probability
     proportional to score (crypto random). A new job means a new pulse, so the next song follows it; the playing song is never cut.
   - missing/broken pulse, or nothing unplayed left in it: Fisher–Yates shuffle of the full catalog (data/yoki_songs.json), which
     also skips the last 40 played.
   - idle loosen (Jesuye 23 Nov 10:37 PM EST, staffroom "yes", after "before african queen is always for you"): when no agenda has
     moved for 15 min (newest pulse activity/generated), the pulse pool widens to 30 and half the picks come from the full-catalog
     shuffle, so a frozen ranking stops replaying the same walk. During a live agenda nothing changes.
   extras.js still owns the sound choice: this file never plays anything by itself, so Off stays off.
   Lyric lines in #yoki_line are painted by extras.js from the audible element's currentTime (v710: a fade only changes volume).
   - pagendas (v726, Jesuye 14 Dec 2026 1:27 AM EST, staffroom: "make yokis pagendas. ideas from every part of the screen, not just the
     agendas"): by default yoki plays short sets ("pagendas", play-agendas) of 6 songs. Each set is built from an idea pool harvested
     from the whole screen (job card, live view cards, story / video / crowd cards, world code, stage people and places, quantum
     shimmer, medium cuts, tweets, news crawl, ticker, mood stream, promises, minds), each idea tagged with the screen part it came
     from. Ideas are matched to songs by lyric terms (the catalog's TF-IDF k terms + lyric lines; MiniLM centroids too when
     intent_ai's model is already loaded), round-robin across screen parts so one set draws on several parts. Pagenda songs are taken
     OUT of the crypto Fisher-Yates bag (thryd_yoki_bag), so no song repeats until the bag empties. Title + track list show in a small
     panel under the why pill. ?pagenda=0 turns it off (story pulse as before). If fewer than 2 ideas match, the pulse picks instead. */
(function(root){
  'use strict';
  const KEY = 'thryd_yoki_bag', RKEY = 'thryd_yoki_recent', RECENT = 40, POOL = 8, IDLE_POOL = 30, IDLE_MS = 15 * 60 * 1000, IDLE_MIX = 0.5, PULSE_URL = 'story/yoki_pulse.json';
  const DJ = root.thrydYokiDJ = {state: 'idle', mode: 'pulse', why: null, errors: [], active: false, log: []};
  let songs = null, songsP = null, bag = [], last = null, pulse = null, pulseAt = 0, idx = null;

  const rnd = (n)=>{ try{ if(root.crypto && crypto.getRandomValues){ const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] / 4294967296 * n; } }catch(e){} return Math.random() * n; };
  function fy(arr){ const a = arr.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd(i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  function loadSongs(){
    if(songs) return Promise.resolve(songs);
    if(songsP) return songsP;
    songsP = fetch('data/yoki_songs.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : Promise.reject(new Error('yoki_songs ' + r.status))).then(d => {
      songs = (d.songs || []).map(s => ({id: s.id, t: s.t, a: s.a, k: s.k || null, all: Array.isArray(s.all) ? s.all : (Array.isArray(s.l) ? s.l : []), v: typeof s.v === 'string' ? s.v : null})).filter(s => s && s.id);
      idx = null;
      if(!songs.length) throw new Error('empty catalog');
      restore(); DJ.state = 'ok'; return songs;
    }).catch(e => { songsP = null; DJ.errors.push(String(e && e.message || e)); DJ.state = 'error'; throw e; });
    return songsP;
  }
  function loadPulse(){
    if(pulse && Date.now() - pulseAt < 20000) return Promise.resolve(pulse);
    return fetch(PULSE_URL + '?t=' + Date.now(), {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(d => {
      if(d && Array.isArray(d.candidates) && d.candidates.length){ pulse = d; pulseAt = Date.now(); }
      return pulse;
    }).catch(()=> pulse);
  }
  const recent = ()=>{ try{ const r = JSON.parse(localStorage.getItem(RKEY) || '[]'); return Array.isArray(r) ? r : []; }catch(e){ return []; } };
  function remember(id){ const r = recent().filter(x => x !== id); r.push(id); try{ localStorage.setItem(RKEY, JSON.stringify(r.slice(-RECENT))); }catch(e){} }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify({bag, last, n: songs ? songs.length : 0})); }catch(e){} }
  function restore(){
    const ids = new Set(songs.map(s => s.id));
    try{ const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(!d || !Array.isArray(d.bag) || (d.n && Math.abs(d.n - songs.length) > 40)){ refill(); return; }
      bag = d.bag.filter(id => ids.has(id)); last = ids.has(d.last) ? d.last : null; if(!bag.length) refill();
    }catch(e){ refill(); }
  }
  function refill(){ const ids = songs.map(s => s.id); bag = fy(last && ids.length > 1 ? ids.filter(id => id !== last) : ids); save(); }

  function shuffle(accept, rec){
    for(let pass = 0; pass < 2; pass++){
      if(!bag.length) refill();
      const skipped = []; let id = null;
      while(bag.length){ const c = bag.pop(); if(accept(c) && !rec.has(c)){ id = c; break; } skipped.push(c); }
      if(skipped.length) bag = bag.concat(skipped.reverse());
      if(id) return id;
      bag = [];
    }
    return null;
  }

  function pulseAge(p){
    let t = 0;
    try{ (p.agendas || []).forEach(a => { const x = Date.parse(a && a.activity); if(x > t) t = x; });
      const g = Date.parse(p.generated); if(g > t) t = g; }catch(e){}
    return t ? Date.now() - t : 0;
  }
  DJ.pulseAge = pulseAge;

  async function next(ok){
    await loadSongs();
    const accept = typeof ok === 'function' ? ok : ()=> true;
    if(PAG_ON){ try{ const r = await pagendaNext(accept); if(r) return r; }catch(e){ DJ.errors.push('pagenda: ' + String(e && e.message || e)); if(DJ.errors.length > 20) DJ.errors.shift(); } }
    const rec = new Set(recent());
    const known = new Set(songs.map(s => s.id));
    const p = await loadPulse();
    let pick = null, why = null, mode = 'shuffle';
    const idle = !!p && pulseAge(p) > IDLE_MS;
    DJ.idle = idle;
    if(p && !(idle && rnd(1) < IDLE_MIX)){
      const pool = p.candidates.filter(c => c && c.id && known.has(c.id) && !rec.has(c.id) && accept(c.id)).slice(0, idle ? IDLE_POOL : POOL);
      const tot = pool.reduce((s, c) => s + Math.max(0.01, +c.score || 0), 0);
      let x = rnd(tot);
      for(const c of pool){ x -= Math.max(0.01, +c.score || 0); if(x <= 0){ pick = c; break; } }
      if(!pick && pool.length) pick = pool[pool.length - 1];
      if(pick){ mode = 'pulse'; why = {src: 'match', text: pick.why, line: pick.line, title: pick.title, job: p.job, trigger: pick.trigger || '', trigger_job: pick.trigger_job || '', agenda: pick.agenda_title || ''}; }
    }
    let id = pick ? pick.id : shuffle(accept, rec);
    if(!id){ id = shuffle(accept, new Set()); }
    if(!id) throw new Error('no song');
    if(PAG_ON && pick) bag = bag.filter(x => x !== id); // v726: with pagendas on, a pulse pick also leaves the bag (no repeat before it empties)
    last = id; remember(id); save();
    const s = songs.find(x => x.id === id) || {id};
    DJ.state = 'ok'; DJ.mode = mode; DJ.why = why;
    DJ.log.push({at: new Date().toISOString(), id, title: s.t, artist: s.a, mode, idle, job: p && p.job, sig: p && p.sig,
      score: pick ? pick.score : null, rank: pick ? p.candidates.indexOf(pick) + 1 : null, why: why ? why.text : 'shuffle'});
    if(DJ.log.length > 300) DJ.log.shift();
    return {id: s.id, title: s.t, artist: s.a, why};
  }


  // ---------- pagendas (v726): ideas from every part of the screen -> a 6-song set drawn out of the shuffle bag
  const PAG_ON = !/(?:^|[?&])pagenda=0(?:&|$)/.test((root.location && root.location.search) || '');
  const PAG_N = 6, PAG_PER_SRC = 8, PKEY = 'thryd_yoki_pagenda';
  const SOURCES = DJ.sources = [
    ['job card', '#aicard .aictitle, #aicard .aicopt, #aicard .aicnarr, #aicard .aichelt'],
    ['live views', '#livecards .sc'],
    ['story card', '#storycard'],
    ['video card', '#videocard'],
    ['crowd card', '#crowdcard'],
    ['world code', '#code'],
    ['stage people', '#ents'],
    ['stage places', '#map'],
    ['quantum shimmer', '.gq'],
    ['medium cut', '#mcut'],
    ['tweets', '.twembed'],
    ['news crawl', '#crawl'],
    ['ticker', '#world, #cmove, #sclk'],
    ['mood stream', '#moodstream'],
    ['promises', '#gpromq'],
    ['minds', '#thryd-minds'],
    ['turn around', '#thryd-turn']];
  const EMO = {'🙂':'smile','😊':'smile happy','😌':'calm peace','🕊️':'peace','🕊':'peace','😘':'kiss','🥰':'love','😍':'love','❤️':'love heart','❤':'love heart','💔':'heartbreak broken','😢':'cry tears','😭':'cry tears','😡':'angry','😠':'angry','🔥':'fire','💃':'dance','🕺':'dance','🎉':'party celebrate','🙏':'pray god','😂':'laugh','🤣':'laugh','😴':'sleep night','🌧️':'rain','🌦️':'rain sun','☀️':'sun shine','☁️':'cloud sky','🌙':'night moon','💰':'money','🎶':'music song','😎':'cool','😮':'wow','🤔':'think','😇':'heaven angel','👑':'king queen'};
  const STOP = new Set(('a an the and or but if of to in on at by for from with without into onto over under up down out off is are was were be been being am do does did done have has had having i me my mine you your yours he him his she her hers it its we us our they them their this that these those there here what which who whom whose when where why how all any both each few more most other some such no nor not only own same so than too very can will just should now then also get got gets let lets yes yeah oh ooh ah eh ehn na o e ya la di ni ti mi wa ko se je ba ma sha gan oo ' +
    'run live stage story card cards open move moves job jobs agenda agendas thryd pending view views video crowd code null true false new old one two three tap via pm am wat est today news tv').split(' '));
  const toks = (t)=> String(t || '').toLowerCase().replace(/[_.()\[\]{}#@:;,!?"“”‘’\/\\|+=*<>~^$%&-]+/g, ' ').split(/\s+/).map(w => w.replace(/^'+|'+$/g, '')).filter(w => w.length >= 3 && w.length <= 18 && !STOP.has(w) && !/\d/.test(w) && /^[a-z\u00c0-\u024f']+$/.test(w));
  const emoWords = (t)=>{ const out = []; for(const k in EMO) if(String(t).includes(k)) out.push(EMO[k]); return out.join(' '); };
  function clip(t, n){ t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; }
  function textOf(el){ let t = ''; try{ t = el.innerText || el.textContent || ''; }catch(e){}
    if(!String(t).trim() && el.getAttribute){ t = el.getAttribute('title') || el.getAttribute('alt') || el.getAttribute('aria-label') || el.getAttribute('data-name') || ''; }
    return String(t || ''); }
  function shown(el){ try{ if(!el.getBoundingClientRect) return true; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }catch(e){ return true; } }

  // the idea pool: every visible text, label and caption on screen, split into short ideas, tagged with its screen part
  function harvest(doc){
    doc = doc || root.document; const pool = [], seen = new Set();
    if(!doc || typeof doc.querySelectorAll !== 'function') return pool;
    for(const [src, sel] of SOURCES){
      let els = []; try{ els = Array.from(doc.querySelectorAll(sel) || []); }catch(e){ continue; }
      let n = 0;
      for(const el of els){
        if(n >= PAG_PER_SRC) break; if(!el || !shown(el)) continue;
        const parts = textOf(el).split(/\n+|(?<=[.!?])\s+|\s+·\s+|\s+—\s+|\/\/+/);
        for(let p of parts){
          if(n >= PAG_PER_SRC) break;
          p = clip(p, 160); const words = toks(p + ' ' + emoWords(p));
          if(!words.length) continue;
          const key = words.join(' '); if(seen.has(key)) continue; seen.add(key);
          pool.push({src, text: p, words: [...new Set(words)]}); n++;
        }
      }
    }
    DJ.pool = pool; return pool;
  }
  DJ.harvest = harvest;

  // lyric index: term -> songs (catalog TF-IDF k weights) and term -> first lyric line containing it
  function index(){
    if(idx) return idx;
    const kInv = new Map(), lInv = new Map(), at = new Map();
    songs.forEach((s, i) => { at.set(s.id, i);
      const k = s.k && typeof s.k === 'object' ? s.k : {};
      for(const w in k){ const ww = String(w).toLowerCase(); if(!kInv.has(ww)) kInv.set(ww, []); kInv.get(ww).push([i, +k[w] || 0]); }
      (s.all || []).forEach((line, li) => { for(const w of new Set(toks(line))){ let m = lInv.get(w); if(!m){ m = new Map(); lInv.set(w, m); } if(!m.has(i)) m.set(i, li); } }); });
    idx = {kInv, lInv, at}; return idx;
  }
  function scoreIdea(idea){
    const {kInv, lInv} = index(), sc = new Map();
    const get = i => { let r = sc.get(i); if(!r){ r = {s: 0, term: '', tw: -1, li: -1, lines: 0}; sc.set(i, r); } return r; };
    for(const w of idea.words){
      for(const [i, wt] of (kInv.get(w) || [])){ const r = get(i); r.s += wt; if(wt > r.tw){ r.tw = wt; r.term = w; } }
      const m = lInv.get(w); if(m) for(const [i, li] of m){ const r = get(i); if(r.lines < 4){ r.lines++; r.s += 0.25; } if(r.tw < 0.2){ r.tw = 0.2; r.term = r.term || w; r.li = li; } if(r.li < 0) r.li = li; }
    }
    if(idea.vec) songs.forEach((s, i) => { const c = centroid(s); if(!c) return; let d = 0; for(let j = 0; j < c.length; j++) d += c[j] * idea.vec[j]; if(d > 0.25){ get(i).s += (d - 0.25) * 2; } });
    return sc;
  }
  const cents = new Map();
  function centroid(s){ if(cents.has(s.id)) return cents.get(s.id); let c = null;
    try{ if(s.v && typeof atob === 'function'){ const b = atob(s.v), dim = 384, sc = 0.0027559055118110236; if(b.length >= dim){ c = new Float32Array(dim); for(let j = 0; j < dim; j++){ let x = b.charCodeAt(j); if(x > 127) x -= 256; c[j] = x * sc; } } } }catch(e){ c = null; }
    cents.set(s.id, c); return c; }
  async function embedIdeas(ideas){
    const AI = root.thrydIntentAI; if(!AI || AI.state !== 'ready' || typeof AI.embed !== 'function' || !ideas.length) return 'letters';
    try{ const vs = await Promise.race([AI.embed(ideas.map(i => i.text)), new Promise(r => setTimeout(()=> r(null), 2500))]);
      if(!vs) return 'letters'; ideas.forEach((i, k) => { if(vs[k] && vs[k].length === 384) i.vec = vs[k]; }); return 'embeddings'; }catch(e){ return 'letters'; }
  }
  const titleCase = w => w.charAt(0).toUpperCase() + w.slice(1);
  function titleOf(tracks){
    const terms = []; for(const t of tracks){ if(t.term && !terms.includes(t.term)) terms.push(t.term); if(terms.length >= 3) break; }
    if(terms.length >= 2) return terms.slice(0, -1).map(titleCase).join(', ') + ' & ' + titleCase(terms[terms.length - 1]);
    return clip((tracks[0] && tracks[0].idea) || 'the screen', 48);
  }

  // a pagenda: round-robin over screen parts (strongest part first), each idea's best song still in the bag
  async function buildPagenda(accept, opts){
    await loadSongs(); accept = typeof accept === 'function' ? accept : ()=> true;
    const pool = (opts && opts.pool) || harvest();
    const how = await embedIdeas(pool);
    const rec = new Set(recent()), chosen = new Set(), tracks = [], usedTerms = new Set();
    if(!bag.length) refill();
    let work = bag.slice(); // the bag is only changed once the set is real (matched >= 2)
    const byId = new Map(songs.map(s => [s.id, s]));
    const scored = pool.map(idea => { const sc = scoreIdea(idea); let best = 0; sc.forEach(r => { if(r.s > best) best = r.s; }); return {idea, sc, best}; }).filter(x => x.best > 0);
    const groups = new Map(); scored.forEach(x => { if(!groups.has(x.idea.src)) groups.set(x.idea.src, []); groups.get(x.idea.src).push(x); });
    groups.forEach(g => g.sort((a, b) => b.best - a.best));
    const order = [...groups.keys()].sort((a, b) => groups.get(b)[0].best - groups.get(a)[0].best);
    let guard = 0;
    while(tracks.length < PAG_N && order.some(k => groups.get(k).length) && guard++ < 200){
      for(const src of order){
        if(tracks.length >= PAG_N) break;
        const x = groups.get(src).shift(); if(!x) continue;
        if(!work.length){ work = fy(songs.map(s => s.id).filter(id => !chosen.has(id))); }
        const inBag = new Set(work); let pick = null, pr = null, pickRec = null, prRec = null, ps = 0, psRec = 0;
        x.sc.forEach((r, i) => { const id = songs[i].id; if(!inBag.has(id) || chosen.has(id) || !accept(id) || r.s <= 0) return;
          const v = usedTerms.has(r.term) ? r.s * 0.5 : r.s; // a fresh word beats one this set already used
          if(rec.has(id)){ if(!prRec || v > psRec){ pickRec = id; prRec = r; psRec = v; } return; }
          if(!pr || v > ps){ pick = id; pr = r; ps = v; } });
        if(!pick && pickRec){ pick = pickRec; pr = prRec; }
        if(!pick) continue;
        const s = byId.get(pick); chosen.add(pick); work = work.filter(x => x !== pick); usedTerms.add(pr.term);
        let li = (s.all || []).findIndex(l => toks(l).includes(pr.term)); if(li < 0) li = pr.li;
        tracks.push({id: pick, t: s.t, a: s.a, src, idea: clip(x.idea.text, 110), term: pr.term, line: li >= 0 ? clip(s.all[li], 90) : '', score: Math.round(pr.s * 100) / 100});
      }
    }
    const matched = tracks.length;
    if(matched >= 2){ // fill any gap straight from the bag (fair shuffle), tagged as such
      let g = 0; while(tracks.length < PAG_N && g++ < 1000){ if(!work.length) work = fy(songs.map(s => s.id).filter(id => !chosen.has(id))); const id = work.pop(); if(!id) break; if(chosen.has(id) || !accept(id)) continue; const s = byId.get(id) || {}; chosen.add(id); tracks.push({id, t: s.t, a: s.a, src: 'shuffle bag', idea: '', term: '', line: '', score: 0}); }
    }
    if(matched >= 2){ bag = work; save(); } // only a real pagenda takes its songs out of the bag
    const p = {title: titleOf(tracks), at: new Date().toISOString(), how, matched, ideas: pool.length, sources: [...new Set(tracks.filter(t => t.src !== 'shuffle bag').map(t => t.src))], tracks, i: 0, playing: -1};
    return p;
  }
  DJ.buildPagenda = buildPagenda;

  let cur = null;
  try{ const d = JSON.parse((root.sessionStorage && sessionStorage.getItem(PKEY)) || 'null'); if(d && Array.isArray(d.tracks) && d.i < d.tracks.length) cur = d; }catch(e){}
  const keep = ()=>{ try{ if(root.sessionStorage) sessionStorage.setItem(PKEY, JSON.stringify(cur)); }catch(e){} };
  async function pagendaNext(accept){
    for(let round = 0; round < 2; round++){
      if(!cur || cur.i >= cur.tracks.length){
        const p = await buildPagenda(accept);
        if(!p || p.matched < 2){ DJ.pagendaWhy = 'too few screen ideas matched (' + (p ? p.matched : 0) + ')'; return null; }
        cur = p; DJ.pagendas = (DJ.pagendas || 0) + 1; DJ.history = (DJ.history || []).concat([{title: p.title, at: p.at, sources: p.sources}]).slice(-20);
      }
      while(cur.i < cur.tracks.length){
        const k = cur.i++, t = cur.tracks[k];
        if(!accept(t.id) || !songs.some(s => s.id === t.id)) continue;
        last = t.id; remember(t.id); save(); keep();
        const why = {src: 'pagenda', line: t.line, text: t.idea ? (t.src + ': ' + t.idea) : 'shuffle bag', trigger: t.idea || '', trigger_job: t.src, agenda: '▤ ' + cur.title + ' · ' + (k + 1) + '/' + cur.tracks.length, pagenda: cur.at, k};
        DJ.state = 'ok'; DJ.mode = 'pagenda'; DJ.why = why;
        DJ.log.push({at: new Date().toISOString(), id: t.id, title: t.t, artist: t.a, mode: 'pagenda', pagenda: cur.title, src: t.src, idea: t.idea, why: why.text});
        if(DJ.log.length > 300) DJ.log.shift();
        return {id: t.id, title: t.t, artist: t.a, why};
      }
    }
    return null;
  }
  DJ.pagenda = ()=> cur ? JSON.parse(JSON.stringify(cur)) : null;
  DJ.pagendaOn = PAG_ON;

  // the panel: under the why pill, title + now playing; hover shows the full track list with each idea's screen part
  let panel = null, panelOpen = false;
  const PCSS = 'position:fixed;right:1.5vw;max-width:min(60vw,440px);z-index:70;box-sizing:border-box;font-size:max(9px,1.0vh);line-height:1.4;color:#111;background:rgba(255,255,255,.62);border-radius:10px;padding:3px 10px;text-align:right;white-space:pre-line;overflow:hidden;overflow-wrap:break-word;cursor:default;transition:opacity .8s ease;pointer-events:auto;';
  function panelText(){
    if(!cur) return ''; const head = '▤ pagenda · ' + cur.title;
    const row = (t, k) => (k === cur.playing ? '▸ ' : '') + (k + 1) + '. ' + (t.t || t.id) + (t.a ? ' — ' + t.a : '') + '  ·  ' + t.src + (t.idea ? ': “' + clip(t.idea, 60) + '”' : '');
    if(!panelOpen){ const k = cur.playing >= 0 ? cur.playing : 0, t = cur.tracks[k]; return head + (t ? '\n' + row(t, k) : ''); }
    return head + '\n' + cur.tracks.map(row).join('\n');
  }
  function songUrl(id){ return id ? ('https://www.africariyoki.com/karaoke/' + encodeURIComponent(id)) : 'https://www.africariyoki.com/'; }
  function renderPanel(){
    if(!panel || !cur || !root.document) return;
    panel.textContent = '';
    const head = document.createElement('div'); head.textContent = '▤ pagenda · ' + cur.title; panel.appendChild(head);
    const list = panelOpen ? cur.tracks.map((t, k) => [t, k]) : (()=>{ const k = cur.playing >= 0 ? cur.playing : 0; return cur.tracks[k] ? [[cur.tracks[k], k]] : []; })();
    for(const [t, k] of list){
      const d = document.createElement('div');
      d.appendChild(document.createTextNode((k === cur.playing ? '▸ ' : '') + (k + 1) + '. '));
      const a = document.createElement('a');
      a.href = songUrl(t.id); a.target = '_blank'; a.rel = 'noopener';
      a.style.cssText = 'color:inherit;text-decoration:underline;text-underline-offset:2px;pointer-events:auto';
      a.textContent = (t.t || t.id) + (t.a ? ' — ' + t.a : '');
      a.title = 'Open on africariyoki.com';
      d.appendChild(a);
      d.appendChild(document.createTextNode('  ·  ' + t.src + (t.idea ? ': “' + clip(t.idea, 60) + '”' : '')));
      panel.appendChild(d);
    }
  }
  function paintPanel(top){
    if(!PAG_ON || !cur || !root.document || !document.body) return;
    if(!panel){ panel = document.createElement('div'); panel.id = 'yoki_pagenda'; document.body.appendChild(panel);
      if(panel.addEventListener){ panel.addEventListener('mouseenter', ()=>{ panelOpen = true; paintPanel(); }); panel.addEventListener('mouseleave', ()=>{ panelOpen = false; paintPanel(); }); } }
    if(top != null) panel._top = top;
    panel.style.cssText = PCSS + 'top:' + (panel._top || 'calc(7.4vh + 2.15em + 18px + 2.7 * max(10px,1.3vh) + 3.2em)') + ';opacity:1';
    if(typeof document.createElement === 'function' && typeof document.createTextNode === 'function'){ renderPanel(); }
    else { panel.textContent = panelText(); }
    panel.title = cur.tracks.map((t, k) => (k + 1) + '. ' + (t.t || t.id) + ' · ' + t.src + (t.idea ? ': ' + t.idea : '')).join('\n');
  }
  DJ.paintPanel = paintPanel;

  // the light pill under the lyrics: why this song, in story terms; stays while the song plays
  let note = null;
  const CSS = 'position:fixed;right:1.5vw;top:calc(7.4vh + 2.15em + 18px + 2.7 * max(10px,1.3vh));max-width:min(72vw,820px);z-index:70;pointer-events:none;box-sizing:border-box;font-size:max(10px,1.15vh);line-height:1.35;color:#111;background:rgba(255,255,255,.78);border:0;border-radius:12px;padding:4px 12px;opacity:0;transition:opacity .8s ease;text-align:right;white-space:pre-line;overflow:hidden;overflow-wrap:break-word';
  function whyText(w){
    const song = (w.line && String(w.line).trim()) ? ('♪ “' + String(w.line).trim() + '”') : (w.text || '');
    const trig = (w.trigger && String(w.trigger).trim()) || '';
    if(!trig) return song;
    const job = (w.trigger_job && String(w.trigger_job).trim()) || '';
    const ag = (w.agenda && String(w.agenda).trim()) || '';
    let second = trig;
    if(job) second = job + ': ' + trig;
    if(ag) second += '  ·  ' + ag;
    return song + '\n' + second;
  }
  DJ.showWhy = function(w){ w = w || DJ.why; if(!w || !(w.text || w.line) || !document.body) return;
    if(!note){ note = document.createElement('div'); note.id = 'yoki_why'; document.body.appendChild(note); }
    const text = whyText(w);
    if(!text) return;
    note.style.cssText = CSS; note.textContent = text; note.title = text; requestAnimationFrame(()=>{ note.style.opacity = '1'; });
    if(w.src === 'pagenda' && cur && w.pagenda === cur.at){ cur.playing = w.k; keep();
      let top = null; try{ const r = note.getBoundingClientRect && note.getBoundingClientRect(); if(r && r.height) top = Math.round(r.bottom + 6) + 'px'; }catch(e){}
      paintPanel(top); }
    else if(panel) panel.style.opacity = '0'; };
  DJ.hideWhy = ()=>{ if(note) note.style.opacity = '0'; if(panel) panel.style.opacity = '0'; };

  DJ.next = next;
  DJ.setActive = on => { DJ.active = !!on; if(!on) DJ.hideWhy(); };
  DJ.match = ()=> ({state: DJ.state, mode: DJ.mode, n: songs ? songs.length : 0, job: pulse && pulse.job, sig: pulse && pulse.sig, recent: recent().slice(-10)});
  DJ.recent = ()=> recent().slice(-10);
})(typeof window !== 'undefined' ? window : globalThis);
