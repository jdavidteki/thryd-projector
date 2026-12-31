/* v802 (31 Dec 2026): coverage weighting, see the v802 block below.
   v788 (30 Dec 2026): every next song is a fresh crypto-random weighted draw. The singing agenda is drawn with equal
   odds; moves never change how often an agenda sings. Never the same agenda or song twice in a row. Its seated archive lines
   (words, numbers, mood, spice) and world updates weight the whole catalog, including #thryd.singreality tracks.
   The older pagenda builder below remains available as an API, but next() no longer plays prebuilt six-song sets.

   yoki DJ v6 — the story sings its own soundtrack (Jesuye 22 Nov 2026 3:15 PM EST, staffroom: "turn that feature back on ...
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
      songs = (d.songs || []).map(normalizeSong).filter(s => s && s.id);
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
  function remember(id){ const r = recent().filter(x => x !== id); r.push(id); try{ localStorage.setItem(RKEY, JSON.stringify(r.slice(-RECENT))); }catch(e){} countPlay(id, 1); }

  // ---------- v802: coverage. Every song gets airtime over a day or two, while the stories still steer.
  // (Jesuye 31 Dec 2026 2:49 AM EST, staffroom: "yes! we want to touch everything, still based on how the stories move.")
  // A persistent per-browser play-count ledger (localStorage thryd_yoki_plays, by song id). Each pick builds an 8-song pool
  // from the story-matched ranking: the 4 best story matches, plus 4 reserved for the least-played songs among the top 150
  // by match whose match is still non-trivial (>= 12% of the best match). The draw inside the pool is crypto-random,
  // weighted by match x novelty, novelty = (1 + plays)^-1.3, so never-played songs get the strongest boost.
  const PKEY_PLAYS = 'thryd_yoki_plays';
  const COVER_SLOTS = 8, COVER_RESERVE = 4, COVER_DEEP = 150, COVER_FLOOR = 0.12, COVER_POW = 1.3;
  function ledger(){
    try{ const d = JSON.parse(localStorage.getItem(PKEY_PLAYS) || '{}'); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; }catch(e){ return {}; }
  }
  function playsOf(led, id){ const n = +led[id]; return n > 0 ? n : 0; }
  function countPlay(id, delta){
    if(!id) return;
    try{ const led = ledger(); const n = playsOf(led, id) + delta; if(n > 0) led[id] = n; else delete led[id]; localStorage.setItem(PKEY_PLAYS, JSON.stringify(led)); }catch(e){}
  }
  function novelty(led, id){ return Math.pow(1 + playsOf(led, id), -COVER_POW); }
  // ranked: [{key, match}] sorted by match desc (story ranking). Returns the pool.
  function coveragePool(ranked, led, slots, reserve){
    slots = slots || COVER_SLOTS; reserve = reserve == null ? COVER_RESERVE : reserve;
    if(ranked.length <= slots) return ranked.slice();
    const story = ranked.slice(0, Math.max(1, slots - reserve));
    const seen = new Set(story.map(x => x.key));
    const deep = ranked.slice(0, COVER_DEEP);
    const floor = Math.max(0, deep[0].match) * COVER_FLOOR;
    const cand = deep.filter(x => !seen.has(x.key) && x.match > 0 && x.match >= floor);
    // least played first; among equal counts, the better story match first
    cand.sort((a, b) => (playsOf(led, a.key) - playsOf(led, b.key)) || (b.match - a.match));
    const out = story.concat(cand.slice(0, reserve));
    for(const x of ranked){ if(out.length >= slots) break; if(!out.includes(x)) out.push(x); }
    return out;
  }
  function coverageDraw(pool, led, matchOf){
    return weighted(pool, x => Math.max(1e-9, matchOf(x)) * novelty(led, x.key));
  }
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
      // v802: the bag stays the source, but the draw inside it leans toward songs played less often.
      const ok = bag.filter(c => accept(c) && !rec.has(c));
      if(ok.length){
        const led = ledger();
        const c = weighted(ok, id => novelty(led, id));
        bag = bag.filter(x => x !== c);
        return c;
      }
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

  let nextQueue = Promise.resolve();
  function next(ok){
    const run = nextQueue.then(() => nextOne(ok));
    nextQueue = run.catch(() => {});
    return run;
  }
  async function nextOne(ok){
    await loadSongs();
    const accept = typeof ok === 'function' ? ok : ()=> true;
    try{
      const sung = await singingNext(accept);
      if(sung) return sung;
    }catch(e){
      DJ.errors.push('agenda: ' + String(e && e.message || e));
      if(DJ.errors.length > 20) DJ.errors.shift();
    }
    const rec = new Set(recent());
    const known = new Set(songs.map(s => s.id));
    const p = await loadPulse();
    let pick = null, why = null, mode = 'shuffle';
    const idle = !!p && pulseAge(p) > IDLE_MS;
    DJ.idle = idle;
    if(p && !(idle && rnd(1) < IDLE_MIX)){
      // v802: idle widens the story slots (30), and the coverage reserve still pulls in least-played matches.
      const ranked = p.candidates.filter(c => c && c.id && known.has(c.id) && !rec.has(c.id) && accept(c.id))
        .map(c => ({key: c.id, c, match: Math.max(0.01, +c.score || 0)})).sort((a, b) => b.match - a.match);
      const led = ledger();
      const pool = coveragePool(ranked, led, (idle ? IDLE_POOL : POOL) + COVER_RESERVE, COVER_RESERVE);
      const pc = coverageDraw(pool, led, x => x.match);
      if(pc) pick = pc.c;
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
        // v802: instead of always the single best song, draw from the idea's top matches with coverage weighting.
        const opts1 = [], optsRec = [];
        x.sc.forEach((r, i) => { const id = songs[i].id; if(!inBag.has(id) || chosen.has(id) || !accept(id) || r.s <= 0) return;
          const v = usedTerms.has(r.term) ? r.s * 0.5 : r.s; // a fresh word beats one this set already used
          (rec.has(id) ? optsRec : opts1).push({key: id, r, match: v}); });
        const ledP = ledger();
        const use = opts1.length ? opts1 : optsRec;
        use.sort((a, b) => b.match - a.match);
        const pcP = use.length ? coverageDraw(coveragePool(use, ledP), ledP, x => x.match) : null;
        if(pcP){ if(opts1.length){ pick = pcP.key; pr = pcP.r; } else { pickRec = pcP.key; prRec = pcP.r; } }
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
    if(w.src === 'agenda' && w.entrance){
      return "entering '" + String(w.song || w.title || '') + "'" + (w.play && w.play.text ? '\n' + w.play.text : '');
    }
    if(w.src === 'agenda'){
      const name = String(w.agenda || w.run || 'agenda').trim();
      const called = String(w.trigger || '').trim();
      let dash = called;
      if(called && !/^[-–—]/.test(called)) dash = '- ' + called;
      const lyric = String(w.line || '').trim();
      const head = name + ' is singing' + (called ? '  ·  ' + dash : '');
      return ((lyric ? '♪ “' + lyric + '”\n' : '') + head + (w.play && w.play.text ? '\n' + w.play.text : '')).toLowerCase();
    }
    const song = (w.line && String(w.line).trim()) ? ('♪ “' + String(w.line).trim() + '”') : (w.text || '');
    const trig = (w.trigger && String(w.trigger).trim()) || '';
    if(!trig) return song + (w.play && w.play.text ? '\n' + w.play.text : '');
    const job = (w.trigger_job && String(w.trigger_job).trim()) || '';
    const ag = (w.agenda && String(w.agenda).trim()) || '';
    let second = trig;
    if(job) second = job + ': ' + trig;
    if(ag) second += '  ·  ' + ag;
    return song + '\n' + second + (w.play && w.play.text ? '\n' + w.play.text : '');
  }
  DJ.showWhy = function(w){ w = w || DJ.why; if(!w || !(w.text || w.line) || !document.body) return;
    if(!note){ note = document.createElement('div'); note.id = 'yoki_why'; document.body.appendChild(note); }
    const text = whyText(w);
    if(!text) return;
    note.style.cssText = CSS + (w.src === 'agenda' || w.src === 'bridge' ? ';font-size:max(9px,1.0vh);color:#222;background:rgba(255,255,255,.62);text-transform:lowercase;max-width:min(72vw,620px);font-family:inherit' : ''); note.textContent = text; note.title = text; requestAnimationFrame(()=>{ note.style.opacity = '1'; });
    if(w.src === 'pagenda' && cur && w.pagenda === cur.at){ cur.playing = w.k; keep();
      let top = null; try{ const r = note.getBoundingClientRect && note.getBoundingClientRect(); if(r && r.height) top = Math.round(r.bottom + 6) + 'px'; }catch(e){}
      paintPanel(top); }
    else if(panel) panel.style.opacity = '0'; };
  DJ.hideWhy = ()=>{ if(note) note.style.opacity = '0'; if(panel) panel.style.opacity = '0'; };


  // ---------- v788: the agendas sing through the music
  // Every pick is a fresh crypto-random weighted draw. All agendas have equal odds; moves affect only lines and songs.
  // The Fisher-Yates bag (thryd_yoki_bag) still nudges coverage across the whole catalog, without dictating an order.
  const HKEY = 'thryd_yoki_singing', FRESH_MS = 30 * 60 * 1000;
  const CAP_WINDOW = 60, CAP_AGENDA = 4, CAP_LINE = 2;
  let singHist = [], singFeatures = null, singFeaturesFor = null;
  try{ const h = JSON.parse(localStorage.getItem(HKEY) || '[]'); if(Array.isArray(h)) singHist = h.filter(x => x && typeof x === 'object'); }catch(e){}
  const NUMWORDS = ['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
  const NUMMAP = Object.create(null); NUMWORDS.forEach((w, i) => { NUMMAP[w] = String(i); });
  Object.assign(NUMMAP, {thirty:'30', forty:'40', fifty:'50', sixty:'60', seventy:'70', eighty:'80', ninety:'90', hundred:'100', thousand:'1000'});
  const SING_STOP = new Set([...STOP, 'are','were','don','doesn','didn','isn','aren','wasn','won','can','could','would','should','have','has','had','having','there','their','they','them','then','than','when','what','where','who','why','which','while','with','your','yours','you','myself','yourself','himself','herself','itself','ourselves','themselves','about','after','again','because','before','being','below','between','during','through','until','very','just','like','some','more','most','other','only','also','into','onto','over','under','here','want','wanted','know','said','says','say','tell','told','come','came','going','gonna','make','made','take','took','see','seen','think','thing','things','really','even','still','ever','never','always','every','everything','something','anything','nothing','shey','abeg','dey','wetin','una','wana','weh','don','doh','naa','am','and','the','for','not','but','his','her','him','its','our','out','off','who','yes','nah','okay','that','this','these','those','will','shall','may','might','must','been','has','ill','im','ive','dont','cant','thryd','need','seniorboys','juniorboys','seniorgehs']);
  const MOOD_WORDS = {
    tension: 'tension tense fear afraid scare scared worry danger threat fight conflict pressure trouble wahala war anger angry kill hate',
    joy: 'joy joyful happy happiness proud celebrate celebration enjoy smile smiling glad sweet love lovely love baby',
    sorrow: 'sorrow sad sadness cry crying tears pain painful lonely alone hurt broken heartbreak grief miss missing lost die dead',
    hope: 'hope hopeful promise faith pray prayer heaven miracle bless blessing blessed future amen grace god dream dreams',
    humour: 'humour humor laugh laughing laughter joke funny comedy yeye playful silly haha clown',
    energy: 'energy energetic loud fire dance dancing running run shake party vibe vibes groove power night club'
  };
  const CALM_WORDS = new Set('calm peace peaceful quiet soft slow sleep rest gentle moon river rain dream hold home'.split(' '));
  const MOODS = Object.keys(MOOD_WORDS);

  function singTokens(text){
    const out = new Set();
    const t = String(text || '').toLowerCase().replace(/https?:\/\/\S+/g, ' ');
    const m = t.match(/\d+|[a-z\u00c0-\u024f]+(?:'[a-z]+)?/g) || [];
    for(let w of m){
      w = w.replace(/'s$/, '');
      if(/^\d+$/.test(w)){ out.add(String(+w)); continue; }
      if(NUMMAP[w] !== undefined){ out.add(NUMMAP[w]); continue; }
      if(w.length < 3 || w.length > 24 || SING_STOP.has(w)) continue;
      out.add(w);
      if(w.length > 4 && w.endsWith('ies')) out.add(w.slice(0, -3) + 'y');
      else if(w.length > 4 && w.endsWith('s') && !w.endsWith('ss')) out.add(w.slice(0, -1));
      else if(w.length > 5 && w.endsWith('ing')) out.add(w.slice(0, -3));
    }
    return out;
  }

  function features(){
    if(singFeatures && singFeaturesFor === songs && singFeatures.length === songs.length) return singFeatures;
    const fs = songs.map(s => {
      const title = singTokens(s.t), artist = singTokens(s.a), terms = new Map();
      const add = (w, v) => { if(v > (terms.get(w) || 0)) terms.set(w, v); };
      (s.all || []).forEach(l => singTokens(l).forEach(w => add(w, 0.65)));
      if(s.k && typeof s.k === 'object') for(const k in s.k) singTokens(k).forEach(w => add(w, 0.55 + 0.45 * Math.min(1, Math.max(0, +s.k[k] || 0))));
      artist.forEach(w => add(w, 1.05));
      (s.tags || []).forEach(w => singTokens(w).forEach(x => add(x, 0.9)));
      title.forEach(w => add(w, 1.6));
      const mood = {}; let calm = 0;
      for(const m of MOODS){
        let n = 0;
        for(const w of new Set(MOOD_WORDS[m].split(' '))) if(terms.has(w)) n += terms.get(w);
        mood[m] = n;
      }
      CALM_WORDS.forEach(w => { if(terms.has(w)) calm += terms.get(w); });
      let total = calm;
      MOODS.forEach(m => { total += mood[m]; });
      if(total > 0){ MOODS.forEach(m => { mood[m] /= total; }); calm /= total; }
      return {terms, mood, calm};
    });
    const inv = new Map();
    fs.forEach((f, i) => f.terms.forEach((v, w) => { let a = inv.get(w); if(!a){ a = []; inv.set(w, a); } a.push([i, v]); }));
    fs.inv = inv;
    singFeatures = fs; singFeaturesFor = songs;
    return fs;
  }

  function weighted(items, weight){
    if(!items.length) return null;
    let total = 0; const ws = new Array(items.length);
    for(let i = 0; i < items.length; i++){ const w = Math.max(0, +weight(items[i], i) || 0); ws[i] = w; total += w; }
    if(!(total > 0)) return items[Math.min(items.length - 1, Math.floor(rnd(items.length)))];
    let x = rnd(total), lastPositive = -1;
    for(let i = 0; i < items.length; i++){ if(ws[i] <= 0) continue; lastPositive = i; x -= ws[i]; if(x < 0) return items[i]; }
    return items[lastPositive];
  }

  function timedFetch(url, ms){
    return new Promise(resolve => {
      let done = false;
      const timer = setTimeout(() => finish(null), ms || 1800);
      function finish(v){ if(done) return; done = true; clearTimeout(timer); resolve(v); }
      try{
        Promise.resolve(fetch(url, {cache:'no-store'})).then(r => r && r.ok ? r.json() : null).then(finish, () => finish(null));
      }catch(e){ finish(null); }
    });
  }
  let liveSig = {card:null, tracks:null}, liveAt = 0, liveP = null;
  function normalizeSong(s){
    const tags = [];
    for(const k of ['genre','mood','album','country']) if(typeof s[k] === 'string' && s[k]) tags.push(s[k]);
    for(const k of ['tags','moods']) if(Array.isArray(s[k])) s[k].forEach(x => { if(typeof x === 'string') tags.push(x); });
    return {id:s.id, t:s.t || s.title || '', a:s.a || s.artist || '', k:s.k || null,
      all:Array.isArray(s.all) ? s.all : (Array.isArray(s.l) ? s.l : (typeof s.line === 'string' ? [s.line] : [])),
      v:typeof s.v === 'string' ? s.v : null, tags, source:s.source || '', run:s.run || ''};
  }
  function loadLive(){
    if(liveP) return liveP;
    if(liveAt && Date.now() - liveAt < 10000) return Promise.resolve(liveSig);
    liveP = Promise.all([
      timedFetch('data/open_card.json?t=' + Date.now()),
      timedFetch('data/singreality_tracks.json?t=' + Date.now())
    ]).then(([card, tracks]) => {
      if(card && typeof card.run === 'string') liveSig.card = card;
      if(tracks && Array.isArray(tracks.tracks)){
        liveSig.tracks = tracks.tracks.filter(t => t && t.id);
        for(const t of liveSig.tracks){
          const have = songs && songs.find(s => s.id === t.id);
          if(have){ have.source = 'singreality'; have.run = have.run || t.run || ''; }
          else if(songs){ songs.push(normalizeSong(Object.assign({}, t, {source:'singreality'}))); idx = null; }
        }
      }
      liveAt = Date.now(); liveP = null; return liveSig;
    }).catch(() => { liveP = null; return liveSig; });
    return liveP;
  }

  function timeMs(v){
    if(!v) return 0;
    if(typeof v === 'number') return v < 1e12 ? v * 1000 : v;
    const s = String(v).replace(/([+-]\d\d)(\d\d)$/, '$1:$2');
    const t = Date.parse(s);
    return isFinite(t) ? t : 0;
  }
  const observed = new Map();
  function agendasFrom(p){
    const map = new Map(), now = Date.now();
    const ensure = run => {
      run = String(run || '');
      if(!map.has(run)) map.set(run, {run, title:run, lines:[], spice:'', mood:{}, world:[], moved:0, fresh:0, legacy:false});
      return map.get(run);
    };
    if(!p) return [];
    for(const a of (Array.isArray(p.agendas) ? p.agendas : [])){
      if(!a || !a.run) continue;
      const g = ensure(a.run), s = a.singing;
      if(s && typeof s === 'object'){
        g.title = String(s.title || a.run);
        g.lines = (Array.isArray(s.lines) ? s.lines : []).filter(l => l && typeof l.line === 'string' && l.line.trim()).map(l => ({line:l.line, job:String(l.job || '')}));
        g.spice = s.spice || ''; g.mood = s.mood || {};
        g.world = Array.isArray(s.world) ? s.world : [];
        g.moved = timeMs(s.moved);
      }else g.legacy = true;
    }
    // Compatibility with an older published pulse.
    for(const c of (p.candidates || [])){
      if(!c || !c.src_run) continue;
      const g = ensure(c.src_run);
      if(!g.legacy) continue;
      if(c.agenda_title && g.title === g.run) g.title = c.agenda_title;
      if(c.trigger && c.via !== 'singreality' && !g.lines.some(l => l.line === c.trigger)) g.lines.push({line:String(c.trigger), job:String(c.trigger_job || '')});
    }
    if(p.run && p.pulse && map.has(p.run)){
      const g = map.get(p.run);
      if(g.legacy){
        for(const l of (p.pulse.seats || [])) if(l && l.line && !g.lines.some(x => x.line === l.line)) g.lines.push({line:String(l.line), job:String(l.job || '')});
        g.spice = p.pulse.spice || ''; g.mood = (p.pulse.mood && p.pulse.mood.vector) || {};
        g.world = (p.pulse.consequences || []).map(c => c && c.consequence).filter(Boolean);
      }
    }
    // The open card can publish a seat before the full pulse catches up.
    const card = liveSig.card;
    if(card && card.run && map.has(card.run)){
      const g = map.get(card.run), seat = card.last_seat, at = seat && timeMs(seat.at);
      if(seat && Array.isArray(seat.lines)){
        for(const raw of seat.lines){
          if(typeof raw !== 'string') continue;
          for(const part of raw.split(/\n+|\s+\/\s+/)){
            const line = part.replace(/^[jw]\d+:\s*/, '').trim();
            if(line && /[a-z\u00c0-\u024f]/i.test(line) && !g.lines.some(l => l.line.toLowerCase() === line.toLowerCase()))
              g.lines.push({line, job:String(seat.job || '')});
          }
        }
        if(at > g.moved) g.moved = at;
      }
      const help = String(card.helpText || '');
      const peppers = help.match(/🌶/gu);
      if(peppers && timeMs(card.at) >= g.moved) g.spice = peppers.join('');
    }
    const out = [...map.values()];
    for(const g of out){
      const signature = JSON.stringify([g.moved, g.lines.length, g.lines.length ? g.lines[g.lines.length - 1] : null, g.world]);
      const prev = observed.get(g.run);
      let seenAt = prev ? prev.seenAt : 0;
      if(prev && prev.signature !== signature){
        // A content change noticed while listening is a move, unless it is an older cached snapshot.
        if(!prev.moved || !g.moved || g.moved >= prev.moved) seenAt = g.moved && now - g.moved < FRESH_MS ? Math.min(now, g.moved) : (!g.moved ? now : seenAt);
      }
      observed.set(g.run, {signature, moved:g.moved, seenAt});
      const latest = Math.max(g.moved && g.moved <= now + 120000 ? g.moved : 0, seenAt);
      g.fresh = latest ? Math.max(0, 1 - Math.max(0, now - latest) / FRESH_MS) : 0;
    }
    return out;
  }

  function spiceOf(v){
    if(typeof v === 'number') return Math.max(0, Math.min(1, v > 1 ? v / 3 : v));
    const s = String(v || '').toLowerCase(), n = (s.match(/🌶/gu) || []).length;
    if(/extra spicy|🔥|oomph/.test(s)) return 1;
    if(/mild/.test(s)) return 0;
    if(n) return Math.min(1, Math.max(0, (n - 1) / 2));
    if(/spicy|hot/.test(s)) return 0.67;
    return 0.5;
  }
  function addEvidence(arr, fs, tokens, scale){
    if(!tokens || !tokens.size) return;
    const norm = 1 / Math.pow(Math.max(2, tokens.size), 0.3);
    for(const w of tokens){
      const hits = fs.inv.get(w); if(!hits) continue;
      const idf = Math.min(1.5, Math.log(1 + (songs.length + 1) / (hits.length + 1)) / 2.2);
      for(const [i, v] of hits) arr[i] += scale * v * idf * norm;
    }
  }

  // ---------- v797: entrance of a song newly in play
  // The agenda is still chosen by the normal equal-odds draw. On that agenda's next turn, one newly entered song may replace
  // its usual song, recorded against the same archive line, so both caps count it. No agenda gets an extra turn.
  const SIPKEY = 'thryd_yoki_songs_in_play';
  let sipState = null;
  const sipNorm = t => String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\((feat|ft|with)\.?[^)]*\)|\[(feat|ft)[^\]]*\]/g, ' ').replace(/\b(feat|ft)\.?\s.*$/, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function sipSave(){ try{ localStorage.setItem(SIPKEY, JSON.stringify(sipState)); }catch(e){} }
  function sipRead(){
    try{
      const v = JSON.parse(localStorage.getItem(SIPKEY) || 'null');
      if(v && typeof v === 'object' && !Array.isArray(v)) return v;
    }catch(e){}
    return sipState || {};
  }
  function sipMatch(title, artist, accept){
    const want = sipNorm(title); if(!want) return -1;
    const hits = [];
    songs.forEach((s, i) => { if(sipNorm(s.t) === want) hits.push(i); });
    if(!hits.length) return -1;
    let pool = hits;
    if(artist){
      const a = String(artist).toLowerCase();
      pool = hits.filter(i => String(songs[i].a || '').toLowerCase().includes(a));
    }
    const ok = pool.find(i => !accept || accept(songs[i].id));
    return ok === undefined ? -1 : ok;
  }
  function sipSkip(run, title, reason){
    DJ.log.push({at:new Date().toISOString(), mode:'entrance-skipped', run, title, why:"entering '" + title + "': " + reason});
    if(DJ.log.length > 300) DJ.log.shift();
  }
  // v798: permanent once-per-run entrance memory, independent of snapshots, cards and timestamps.
  const ENTERED_KEY = 'thryd_yoki_entrances';
  let entered = null;
  const enteredKey = (run, title) => JSON.stringify([String(run), sipNorm(title)]);
  const enteredIdKey = (run, id) => JSON.stringify([String(run), 'id', String(id)]);
  function enteredSave(){ try{ localStorage.setItem(ENTERED_KEY, JSON.stringify([...entered])); }catch(e){} }
  function enteredSync(){
    let saved = null;
    try{ saved = JSON.parse(localStorage.getItem(ENTERED_KEY) || 'null'); }catch(e){}
    if(Array.isArray(saved)){
      if(!entered) entered = new Set();
      for(const k of saved) if(typeof k === 'string') entered.add(k);
    }else if(!entered){
      entered = new Set();
      // Migrate v797 browsers: a previously seen title that is no longer pending already used its entrance.
      const old = sipRead();
      for(const run of Object.keys(old)){
        const st = old[run];
        if(!st || !Array.isArray(st.titles)) continue;
        const pending = Array.isArray(st.pending) ? st.pending.map(sipNorm) : [];
        for(const t of st.titles){
          if(!pending.includes(sipNorm(t))){
            entered.add(enteredKey(run,t));
            const i = songs ? sipMatch(t,st.artist) : -1;
            if(i >= 0) entered.add(enteredIdKey(run,songs[i].id));
          }
        }
      }
      let h = singHist;
      try{ const v = JSON.parse(localStorage.getItem(HKEY) || 'null'); if(Array.isArray(v)) h = v; }catch(e){}
      for(const x of h){
        if(x && x.entrance && x.run != null && x.id != null){
          entered.add(enteredIdKey(x.run,x.id));
          const song = songs && songs.find(y => y.id === x.id);
          if(song) entered.add(enteredKey(x.run,song.t));
        }
      }
      enteredSave();
    }
    return entered;
  }
  function hasEntered(run, title, i){
    const e = enteredSync();
    if(e.has(enteredKey(run,title))) return true;
    return typeof i === 'number' && i >= 0 && !!songs && !!songs[i] && e.has(enteredIdKey(run,songs[i].id));
  }
  function markEntered(run, title, i){
    const e = enteredSync();
    e.add(enteredKey(run,title));
    if(typeof i === 'number' && i >= 0 && songs && songs[i]) e.add(enteredIdKey(run,songs[i].id));
    enteredSave();
  }
  function unmarkEntered(id, w){
    const keys = [enteredKey(w.run,w.song), enteredIdKey(w.run,id)];
    const e = enteredSync();
    keys.forEach(k => e.delete(k));
    enteredSave();
  }

  function sipSync(doc, accept, agendaCounts){
    if(!doc || typeof doc !== 'object' || !doc.runs || typeof doc.runs !== 'object') return null;
    if(!Object.keys(doc.runs).length && !sipState){
      try{ if(!localStorage.getItem(SIPKEY)) return null; }catch(e){ return null; }
    }
    enteredSync(); // migrate before removing any run from the v797 snapshot
    sipState = sipRead();
    let dirty = false;
    for(const run of Object.keys(sipState)){
      if(!Object.prototype.hasOwnProperty.call(doc.runs, run)){ delete sipState[run]; dirty = true; }
    }
    for(const run of Object.keys(doc.runs)){
      const e = doc.runs[run];
      if(!e || !Array.isArray(e.songs)) continue;
      const titles = [];
      for(const s of e.songs){
        if(s && typeof s.title === 'string' && s.title && !titles.some(t => sipNorm(t) === sipNorm(s.title))) titles.push(s.title);
      }
      const prev = sipState[run];
      const before = prev && Array.isArray(prev.titles) ? prev.titles.map(sipNorm) : [];
      const now = titles.map(sipNorm);
      let pending = prev && Array.isArray(prev.pending) ? prev.pending.filter(t => now.includes(sipNorm(t)) && !hasEntered(run,t,sipMatch(t,e.artist))) : [];
      const fresh = titles.filter(t => !before.includes(sipNorm(t)) && !hasEntered(run,t,sipMatch(t,e.artist)) && !pending.some(p => sipNorm(p) === sipNorm(t)));
      for(const t of fresh){
        const i = sipMatch(t, e.artist, accept);
        if(i < 0){ sipSkip(run, t, 'not available in the yoki catalog'); markEntered(run,t,-1); continue; }
        pending.push(t);
      }
      if(pending.length && (agendaCounts.get(run) || 0) >= CAP_AGENDA){
        pending.forEach(t => { sipSkip(run, t, 'agenda cap'); markEntered(run,t,sipMatch(t,e.artist)); });
        pending = [];
      }
      const nextState = {titles, pending, artist:e.artist || ''};
      if(JSON.stringify(prev || null) !== JSON.stringify(nextState)){ sipState[run] = nextState; dirty = true; }
    }
    if(dirty) sipSave();
    return sipState;
  }
  DJ.songsInPlayMatch = (title, artist) => { const i = songs ? sipMatch(title, artist) : -1; return i < 0 ? null : songs[i].id; };

  async function singingNext(accept){
    const results = await Promise.all([loadPulse(), loadLive(), loadPhil(), loadWeather(), loadTyped(), timedFetch('data/songs_in_play.json?t=' + Date.now(), 1800)]);
    const p = results[0];
    const agendas = agendasFrom(p);
    if(!agendas.length) return null;
    let hist;
    try{ const h = JSON.parse(localStorage.getItem(HKEY) || 'null'); hist = Array.isArray(h) ? h.filter(x => x && typeof x === 'object') : singHist.slice(); }
    catch(e){ hist = singHist.slice(); }

    const available = songs.map((s, i) => i).filter(i => accept(songs[i].id));
    if(!available.length) throw new Error('no song');
    const rec = recent().slice();
    if(last && rec[rec.length - 1] !== last) rec.push(last);
    // Strictly avoid the previous song; shrink the longer window only for very small catalogs.
    const windowN = Math.max(0, Math.min(RECENT, available.length - 1));
    const blocked = new Set(windowN ? rec.slice(-windowN) : []);
    if(available.length > 1 && last) blocked.add(last);
    let eligible = available.filter(i => !blocked.has(songs[i].id));
    if(!eligible.length){
      // Relax the oldest exclusions first, never the immediately previous song unless it is the only one.
      const prevIds = new Set([last, rec[rec.length - 1]].filter(Boolean));
      eligible = available.filter(i => available.length === 1 || !prevIds.has(songs[i].id));
      if(!eligible.length) eligible = available.filter(i => available.length === 1 || songs[i].id !== last);
    }
    // Different catalog entries with the same title are still the same song to a listener.
    const previousSong = last ? songs.find(x => x.id === last) : null;
    const previousTitle = previousSong ? sipNorm(previousSong.t) : '';
    if(previousTitle){
      const different = eligible.filter(i => sipNorm(songs[i].t) !== previousTitle);
      if(different.length) eligible = different;
    }

    const prevAgenda = hist.length ? hist[hist.length - 1].run : null;
    // Dec 28 caps came from the 60-song pulse set. Enforce them over every sliding 60 songs,
    // including across set boundaries. Lines are scoped to their agenda, as in the original pulse.
    const capHist = hist.slice(-(CAP_WINDOW - 1));
    const agendaCounts = new Map(), lineCounts = new Map();
    const lineKey = (run, line) => JSON.stringify([run, String(line || '').trim().toLowerCase()]);
    for(const h of capHist){
      agendaCounts.set(h.run, (agendaCounts.get(h.run) || 0) + 1);
      const k = lineKey(h.run, h.line);
      lineCounts.set(k, (lineCounts.get(k) || 0) + 1);
    }
    const lineAllowed = (a, line) => (lineCounts.get(lineKey(a.run, line)) || 0) < CAP_LINE;
    const agendaPool = agendas.filter(a =>
      (agendas.length === 1 || a.run !== prevAgenda) &&
      (agendaCounts.get(a.run) || 0) < CAP_AGENDA &&
      (a.lines.length ? a.lines.some(l => lineAllowed(a, l.line)) : lineAllowed(a, '')));
    if(!agendaPool.length){
      try{ sipSync(results[5], accept, agendaCounts); }catch(e){}
      // Only possible when there are too few agendas or lines to fill a 60-song window under the caps.
      // Keep playing a random song without attributing it to a capped agenda or line.
      const ledS = ledger();
      const s = songs[weighted(eligible, i => novelty(ledS, songs[i].id))];
      last = s.id; remember(s.id);
      bag = bag.filter(id => id !== s.id);
      if(!bag.length) refill(); else save();
      hist.push({run:null, id:s.id, line:''});
      singHist = hist.slice(-100);
      try{ localStorage.setItem(HKEY, JSON.stringify(singHist)); }catch(e){}
      let splay = null;
      try{ await Promise.all([loadPhil(), loadWeather(), loadTyped()]); const card = liveSig.card, seat = card && card.last_seat;
        const ls = seat && Array.isArray(seat.lines) ? seat.lines.filter(x => typeof x === 'string') : [];
        splay = archivePlan({title:'', lines:[], world:[], mood:{}, spice:''}, ls.length ? {line: ls[ls.length - 1]} : null, s, weatherNow); }catch(e){}
      const why = {src:'shuffle', text:'♪ ' + String(s.t || '').toLowerCase(), line:'', trigger:'', trigger_job:'', agenda:'', play: splay || undefined};
      DJ.state = 'ok'; DJ.mode = 'shuffle'; DJ.why = why;
      DJ.idle = !agendas.some(a => a.fresh > 0) && !!p && pulseAge(p) > IDLE_MS;
      DJ.log.push({at:new Date().toISOString(), id:s.id, title:s.t, artist:s.a, mode:'shuffle', idle:DJ.idle, why:why.text});
      if(DJ.log.length > 300) DJ.log.shift();
      DJ.preparedSignal = signalKey(p);
      return {id:s.id, title:s.t, artist:s.a, why};
    }
    try{ sipSync(results[5], accept, agendaCounts); }catch(e){ DJ.errors.push('songs in play: ' + String(e && e.message || e)); }
    // Exactly equal odds for every agenda that the caps and the no-back-to-back rule still allow.
    const g = agendaPool[Math.min(agendaPool.length - 1, Math.floor(rnd(agendaPool.length)))];

    const fs = features();
    DJ.idle = !agendas.some(a => a.fresh > 0) && !!p && pulseAge(p) > IDLE_MS;
    const usedLines = new Set(hist.slice(-60).filter(h => h.run === g.run).map(h => h.line));
    const allLines = g.lines;
    const allowedLines = allLines.filter(l => lineAllowed(g, l.line));
    let linePool = allowedLines.filter(l => !usedLines.has(l.line));
    if(!linePool.length){
      const lastLine = hist.slice().reverse().find(h => h.run === g.run);
      linePool = allowedLines.length > 1 && lastLine ? allowedLines.filter(l => l.line !== lastLine.line) : allowedLines.slice();
      if(!linePool.length) linePool = allowedLines.slice();
    }
    // Prefer lines that contain something the catalog can echo, while every line remains possible.
    const newest = new Set(allLines.slice(-4));
    const lineWeight = l => {
      const ts = singTokens(l.line + ' ' + emoWords(l.line));
      let echo = 0; for(const w of ts) if(fs.inv.has(w)) echo++;
      return echo ? 1 : 0.08;
    };
    let called = null;
    // While an agenda is fresh, most (not all) of its songs come from its newest seated job.
    const latestJob = [...allLines].reverse().find(l => /^j\d+$/.test(l.job));
    const freshJob = latestJob ? latestJob.job : null;
    const freshLines = freshJob && g.fresh > 0 ? linePool.filter(l => l.job === freshJob) : [];
    if(freshLines.length && rnd(1) < 0.65 * g.fresh) called = weighted(freshLines, lineWeight);
    else called = weighted(linePool, lineWeight);

    const lineScore = new Float64Array(songs.length), otherScore = new Float64Array(songs.length);
    const worldScore = new Float64Array(songs.length), screenScore = new Float64Array(songs.length);
    const lineTokens = called ? singTokens(called.line + ' ' + emoWords(called.line)) : new Set();
    addEvidence(lineScore, fs, lineTokens, 1);
    // Fresh seats and world updates add a light echo even when an older line is calling this song.
    if(g.fresh > 0){
      const freshTokens = new Set();
      allLines.slice(-4).forEach(l => singTokens(l.line).forEach(w => freshTokens.add(w)));
      addEvidence(otherScore, fs, freshTokens, 0.35 * g.fresh);
    }
    const worldTokens = singTokens(g.world.join(' ').replace(/[_.()]/g, ' '));
    addEvidence(worldScore, fs, worldTokens, 0.12 + 0.30 * g.fresh);

    // Ideas elsewhere on the screen remain occasional, light influences; no ordered screen tour.
    if(PAG_ON && rnd(1) < 0.35){
      try{
        let pool = harvest();
        if(!pool.length && root.parent && root.parent !== root && root.parent.document) pool = harvest(root.parent.document);
        if(pool.length){
          const idea = pool[Math.min(pool.length - 1, Math.floor(rnd(pool.length)))];
          addEvidence(screenScore, fs, singTokens(idea.text + ' ' + emoWords(idea.text)), 0.18);
        }
      }catch(e){}
    }

    const spice = spiceOf(g.spice);
    const mood = {};
    let mt = 0;
    MOODS.forEach(m => { mood[m] = Math.max(0, +((g.mood || {})[m]) || 0); });
    MOODS.forEach(m => { for(const w of new Set(MOOD_WORDS[m].split(' '))) if(lineTokens.has(w)) mood[m] += 0.5; mt += mood[m]; });
    if(mt > 0) MOODS.forEach(m => { mood[m] /= mt; });

    const pulseScores = new Map();
    for(const c of (p.candidates || [])) if(c && c.id && c.src_run === g.run) pulseScores.set(c.id, Math.max(0, Math.min(1, +c.semantic || 0)));

    if(!bag.length) refill();
    // Remove songs that are no longer known; newly published songs join on refill or immediately below.
    let inBag = new Set(bag);
    const prevSong = last ? songs.find(s => s.id === last) : null;
    const spiceTemp = 0.9 + 0.25 * spice;
    // Some picks wander more freely, but still start from the agenda and its archive line.
    const wander = rnd(1) < (DJ.idle ? 0.18 : 0.10);
    const weight = i => {
      const s = songs[i], f = fs[i];
      let affinity = 2.6 * Math.min(2.2, lineScore[i]) + Math.min(1, otherScore[i]) + Math.min(0.8, worldScore[i]) + Math.min(0.5, screenScore[i]);
      let moodFit = 0;
      if(mt > 0) MOODS.forEach(m => { moodFit += mood[m] * f.mood[m]; });
      affinity += 0.65 * moodFit + 0.2 * (pulseScores.get(s.id) || 0);
      const energetic = f.mood.energy + f.mood.tension;
      affinity += 0.45 * (spice * energetic + (1 - spice) * f.calm);
      if(wander) affinity *= 0.25;
      let w = Math.exp(Math.min(6.2, affinity) * spiceTemp);
      if(inBag.has(s.id)) w *= 1.15;
      if(prevSong && prevSong.a && s.a === prevSong.a) w *= 0.65;
      if(s.source === 'singreality'){
        // Keep generated tracks audible as a small part of the pool, especially for the agenda that made them.
        w *= s.run && s.run === g.run ? 3 : 1.5;
      }
      // Independent crypto jitter on every song and every draw.
      return w * (0.75 + rnd(0.5));
    };
    // Most draws hear an actual echo of the calling line. The remaining draws are wider:
    // mood, spice and world changes steer those, and every eligible song keeps a chance.
    const echoes = eligible.filter(i => lineScore[i] > 0);
    const songPool = !wander && echoes.length && rnd(1) < 0.78 ? echoes : eligible;
    // Wider draws lean more on the agenda's mood and spice.
    const widerWeight = i => {
      const f = fs[i];
      let fit = 0;
      if(mt > 0) MOODS.forEach(m => { fit += mood[m] * f.mood[m]; });
      return weight(i) * Math.exp(1.2 * fit);
    };
    let chosen = weighted(songPool, songPool === echoes || wander ? weight : widerWeight);
    // v802 coverage: 4 best story matches + 4 least-played songs from the top 150 by match, drawn by match x novelty.
    let cover = null;
    try{
      const baseW = songPool === echoes || wander ? weight : widerWeight;
      const led = ledger();
      const ranked = songPool.map(i => ({key: songs[i].id, i, match: Math.max(0, baseW(i))})).sort((a, b) => b.match - a.match);
      const pool = coveragePool(ranked, led);
      const pc = coverageDraw(pool, led, x => x.match);
      if(pc){ chosen = pc.i; cover = {pool: pool.length, reserved: pool.slice(COVER_SLOTS - COVER_RESERVE).map(x => x.key), plays: playsOf(led, pc.key)}; }
    }catch(e){ DJ.errors.push('coverage: ' + String(e && e.message || e)); }
    // v791 prophecy drop (Jesuye 30 Dec 2026): after a prophecy comes to pass, if a song title echoes the prophecy's words,
    // that song is queued next. The agenda was already drawn with equal odds and the caps above, and the pick is recorded
    // in the same history, so it counts toward the per-agenda and per-line caps like any other song.
    let prophecyEcho = null;
    try{
      const echo = DJ._prophecyEcho;
      if(echo && Date.now() - echo.at < 30 * 60 * 1000 && echo.words && echo.words.length){
        const hits = eligible.filter(i => { const t = String(songs[i].t || '').toLowerCase(); return echo.words.some(w => t.includes(w)); });
        if(hits.length){ chosen = hits[Math.min(hits.length - 1, Math.floor(rnd(hits.length)))]; prophecyEcho = echo.words.filter(w => String(songs[chosen].t || '').toLowerCase().includes(w)); }
      }
      DJ._prophecyEcho = null;
    }catch(e){}

    let entrance = null;
    let entranceIndex = chosen;
    try{
      const st = results[5] && results[5].runs && sipState ? sipState[g.run] : null;
      if(st && Array.isArray(st.pending) && st.pending.length && !prophecyEcho){
        const line = called ? called.line : '';
        while(st.pending.length){
          const t = st.pending.shift();
          const i = sipMatch(t, st.artist, accept);
          if(hasEntered(g.run,t,i)) continue;
          let skip = '';
          if((agendaCounts.get(g.run) || 0) >= CAP_AGENDA) skip = 'agenda cap';
          else if(!lineAllowed(g, line)) skip = 'line cap';
          else if(i < 0) skip = 'not available in the yoki catalog';
          else if(!eligible.includes(i)) skip = 'played recently';
          markEntered(g.run, t, i);
          if(skip){ sipSkip(g.run, t, skip); continue; }
          entranceIndex = i;
          entrance = {run:g.run, title:t, text:"entering '" + t + "'"};
          break;
        }
        sipSave();
      }
    }catch(e){ DJ.errors.push('songs in play: ' + String(e && e.message || e)); }

    const s = songs[entrance ? entranceIndex : chosen];

    let lyric = '';
    if(s.all && s.all.length){
      let best = 0; const tied = [];
      for(const l of s.all){
        let n = 0; for(const w of singTokens(l)) if(lineTokens.has(w)) n++;
        if(n > best){ best = n; tied.length = 0; tied.push(l); }
        else if(n > 0 && n === best) tied.push(l);
      }
      if(tied.length) lyric = clip(tied[Math.min(tied.length - 1, Math.floor(rnd(tied.length)))], 100);
      else lyric = clip(s.all.find(l => String(l || '').trim()) || '', 100);
    }
    const shared = [];
    for(const w of lineTokens) if(fs[entrance ? entranceIndex : chosen].terms.has(w)) shared.push(w);
    let play = null;
    try{ play = archivePlan(g, called, s, weatherNow); play.lyric = lyric || ''; }catch(e){ DJ.errors.push('plan: ' + String(e && e.message || e)); }

    last = s.id; remember(s.id);
    bag = bag.filter(id => id !== s.id);
    if(!bag.length) refill(); else save();
    hist.push(entrance ? {run:g.run, id:s.id, line:called ? called.line : '', entrance:true} : {run:g.run, id:s.id, line:called ? called.line : ''});
    singHist = hist.slice(-100);
    try{ localStorage.setItem(HKEY, JSON.stringify(singHist)); }catch(e){}

    const why = {
      src:'agenda', text:g.title + ' is singing', line:lyric, title:s.t,
      job:called ? called.job : '', trigger:called ? called.line : '',
      trigger_job:called ? called.job : '', agenda:g.title, run:g.run, prophecy_echo: prophecyEcho || undefined,
      matched:shared, fresh:g.fresh > 0, play: play || undefined
    };
    if(entrance){ why.entrance = true; why.song = entrance.title; why.text = entrance.text; }
    DJ.state = 'ok'; DJ.mode = 'agenda'; DJ.why = why;
    DJ.log.push({at:new Date().toISOString(), id:s.id, title:s.t, artist:s.a, mode:'agenda', idle:DJ.idle,
      run:g.run, agenda:g.title, job:why.job, sig:p && p.sig, trigger:why.trigger, matched:shared,
      fresh:Math.round(g.fresh * 1000) / 1000, wander, why:why.text, play:play ? play.text : undefined, coverage: cover || undefined});
    if(DJ.log.length > 300) DJ.log.shift();
    DJ.preparedSignal = signalKey(p);
    return {id:s.id, title:s.t, artist:s.a, why};
  }

  function signalKey(p){
    try{
      const card = liveSig.card;
      return JSON.stringify([p && p.sig, p && p.agendas ? p.agendas.map(a => [a.run, a.singing && a.singing.moved]) : [],
        card && [card.run, card.last_seat && card.last_seat.at], (liveSig.tracks || []).map(t => t.id)]);
    }catch(e){ return ''; }
  }

  // Called shortly before the next song is due: did an agenda move since the prepared pick?
  DJ.changedSincePrepared = async function(){
    if(!songs || DJ.mode !== 'agenda') return false;
    try{
      pulseAt = 0; liveAt = 0;
      const [p] = await Promise.all([loadPulse(), loadLive()]);
      return !!DJ.preparedSignal && signalKey(p) !== DJ.preparedSignal;
    }catch(e){ return false; }
  };
  DJ.singrealityTracks = () => (liveSig.tracks || []).slice();
  DJ.discardPrepared = function(id, w){
    if(!w || w.src !== 'agenda') return;
    let h = singHist.slice();
    try{ const saved = JSON.parse(localStorage.getItem(HKEY) || 'null'); if(Array.isArray(saved)) h = saved; }catch(e){}
    const tail = h[h.length - 1];
    if(!tail || tail.id !== id || tail.run !== w.run) return;
    h.pop(); singHist = h;
    if(w.entrance && w.song){
      try{ unmarkEntered(id,w); }catch(e){}
      try{
        sipState = sipRead();
        const st = sipState[w.run];
        if(st && Array.isArray(st.titles) && st.titles.some(t => sipNorm(t) === sipNorm(w.song))){
          st.pending = Array.isArray(st.pending) ? st.pending : [];
          if(!st.pending.some(t => sipNorm(t) === sipNorm(w.song))) st.pending.unshift(w.song);
          sipSave();
        }
      }catch(e){}
    }
    try{
      localStorage.setItem(HKEY, JSON.stringify(h));
      const r = recent(); if(r[r.length - 1] === id){ r.pop(); localStorage.setItem(RKEY, JSON.stringify(r)); countPlay(id, -1); }
    }catch(e){}
    last = h.length ? h[h.length - 1].id : (recent().slice(-1)[0] || null);
    if(!bag.includes(id)) bag.unshift(id);
    save();
  };
  DJ.restorePrepared = function(id, w){
    if(!w || w.src !== 'agenda') return;
    singHist.push(w.entrance ? {run:w.run,id,line:w.trigger || '',entrance:true} : {run:w.run,id,line:w.trigger || ''});
    if(w.entrance && w.song){
      try{ markEntered(w.run,w.song,songs ? songs.findIndex(x => x.id === id) : -1); }catch(e){}
      try{
        sipState = sipRead();
        const st = sipState[w.run];
        if(st && Array.isArray(st.pending)){ st.pending = st.pending.filter(t => sipNorm(t) !== sipNorm(w.song)); sipSave(); }
      }catch(e){}
    }
    singHist = singHist.slice(-100);
    try{ localStorage.setItem(HKEY, JSON.stringify(singHist)); }catch(e){}
    last=id; remember(id); bag=bag.filter(x=>x!==id); save();
  };


  // ---------- v793: the archive decides how long a song plays and which section it starts from
  // (Jesuye 30 Dec 2026 9:59 AM ET, staffroom: "the archive should also control how long each song plays, which section plays,
  // same for the people crowd"). The singing agenda's calling line (length, ? ! ..., emoji, [[safe]] tags), the agenda's mood
  // and spice, archive weather (data/prophecies.json) and, when present, an archive philosophy (data/archive_philosophy.json)
  // set WEIGHTS over the five sections and a RANGE of play lengths. A fresh crypto draw picks inside them, so the same line
  // does not always give the same section or length. This never touches which agenda or song is drawn, or the caps.
  // The plan is recorded on the pick (why.play) and shown in plain words on the why pill.
  const SECTIONS = ['intro', 'verse', 'hook', 'bridge', 'outro'];
  const SECTION_AT = {intro: 0, verse: 0.12, hook: 0.36, bridge: 0.66, outro: 0.85};
  let phil = null, philAt = 0, weatherNow = null, weatherAt = 0;
  function loadPhil(){
    if(philAt && Date.now() - philAt < 120000) return Promise.resolve(phil);
    return timedFetch('data/archive_philosophy.json?t=' + Date.now(), 1500).then(d => { philAt = Date.now(); if(d && Array.isArray(d.archives)) phil = d; return phil; });
  }
  function loadWeather(){
    if(weatherAt && Date.now() - weatherAt < 60000) return Promise.resolve(weatherNow);
    return timedFetch('data/prophecies.json?t=' + Date.now(), 1500).then(d => { weatherAt = Date.now(); if(d && d.weather) weatherNow = d.weather; return weatherNow; });
  }
  const EMOJI_RE = /\p{Extended_Pictographic}/gu;
  function lineSignals(line, g){
    const s = String(line || '');
    const words = (s.replace(/\[\[[^\]]*\]\]/g, ' ').match(/[\p{L}\p{N}']+/gu) || []).length;
    const emoji = s.match(EMOJI_RE) || [];
    const mood = (g && g.mood) || {};
    const mv = k => Math.max(0, Math.min(1, +mood[k] || 0));
    return {
      words, chars: s.length,
      q: (s.match(/\?/g) || []).length, bang: (s.match(/!/g) || []).length, dots: (s.match(/\.{2,}|…/g) || []).length,
      safes: (s.match(/\[\[[^\]]+\]\]/g) || []).length,
      cry: emoji.filter(e => /😭|😢|🥺|💔|😔/.test(e)).length,
      laugh: emoji.filter(e => /🤣|😂|😆/.test(e)).length,
      coffin: emoji.filter(e => /⚰️|💀|☠/.test(e)).length,
      fire: emoji.filter(e => /🔥|🎉|🥳|⚡/.test(e)).length,
      emoji: emoji.length,
      spice: spiceOf(g && g.spice),
      tension: mv('tension'), joy: mv('joy'), sorrow: mv('sorrow'), hope: mv('hope'), humour: mv('humour'), energy: mv('energy')
    };
  }
  function philosophyFor(g, song){
    if(!phil || !g) return null;
    const hay = (String(g.title || '') + ' ' + (g.lines || []).map(l => l.line).join(' ') + ' ' + (g.world || []).join(' ')).toLowerCase();
    const songTag = song && phil.archives.map(a => a.song_tags && a.song_tags[song.id]).find(Boolean);
    for(const a of phil.archives){
      const hit = (a.match || []).some(m => hay.includes(String(m).toLowerCase())) || (song && a.song_tags && a.song_tags[song.id]);
      if(!hit || !Array.isArray(a.themes) || !a.themes.length) continue;
      // Belief: the song's own philosophy tag when it has one, else the belief whose name, alias or song titles the line echoes.
      const tags = song && a.song_tags && a.song_tags[song.id] && a.song_tags[song.id].tags;
      let theme = null;
      if(tags && tags.length) theme = a.themes.find(t => t.id === tags[0]);
      if(!theme){
        const lt = singTokens(String(g._called || ''));
        let best = 0;
        for(const t of a.themes){
          let n = 0;
          [t.name].concat(t.aliases || [], t.songs || []).forEach(x => singTokens(x).forEach(w => { if(lt.has(w)) n++; }));
          if(n > best){ best = n; theme = t; }
        }
      }
      if(!theme) theme = a.themes[Math.min(a.themes.length - 1, Math.floor(rnd(a.themes.length)))];
      return {world: a.world, theme};
    }
    return null;
  }
  const PHIL_LEAN = {
    outsider_pride: {verse: 1, hook: 0.6}, pan_african_bigness: {hook: 1.4, len: 8}, hustle_wealth_gap: {verse: 1.2},
    defiance: {hook: 1.2, bridge: 0.5}, wisdom: {verse: 0.8, bridge: 0.8, len: 4}, endurance: {verse: 0.8, outro: 0.6, len: 8},
    heartbreak_to_release: {bridge: 1.2, outro: 0.8}, vindication: {hook: 1.3}, ancestors: {intro: 0.8, outro: 0.6, len: 6},
    destiny: {hook: 0.8, verse: 0.5}, spirituality: {intro: 0.6, bridge: 0.8}, love_gratitude: {verse: 0.6, bridge: 0.6, len: 4},
    independence: {verse: 0.8, outro: 0.4}, celebration: {hook: 1.6, len: -4}
  };
  function sectionWeights(sig, philHit, weather){
    const w = {intro: 1, verse: 1.6, hook: 1.5, bridge: 0.9, outro: 0.7};
    const why = [];
    if(sig.words <= 4){ w.intro += 1.2; why.push('short line'); }
    else if(sig.words >= 14){ w.verse += 1.0; w.bridge += 0.4; why.push('long line'); }
    if(sig.q){ w.bridge += 0.9; w.verse += 0.5; why.push('a question'); }
    if(sig.bang){ w.hook += 0.8 * Math.min(2, sig.bang); why.push('an exclamation'); }
    if(sig.dots){ w.outro += 0.9; w.bridge += 0.5; why.push('a trailing off'); }
    if(sig.cry || sig.laugh || sig.coffin){ w.hook += 1.6; why.push('😭🤣⚰️ emoji'); }
    if(sig.fire){ w.hook += 1.0; why.push('fire emoji'); }
    if(sig.safes){ w.bridge += 0.6; w.intro += 0.4; why.push('a [[safe]] tag'); }
    if(sig.energy + sig.joy > 0.6){ w.hook += 0.8; }
    if(sig.sorrow > 0.3){ w.bridge += 0.6; w.outro += 0.4; }
    if(sig.tension > 0.4){ w.bridge += 0.4; }
    if(sig.spice > 0.7){ w.hook += 0.5; }
    if(weather && weather.mode){
      if(weather.mode === 'confetti'){ w.hook += 0.7; why.push('confetti weather'); }
      else if(weather.mode === 'rain'){ w.verse += 0.4; w.outro += 0.4; why.push('rain weather'); }
      else if(weather.mode === 'embers'){ w.bridge += 0.5; why.push('embers weather'); }
    }
    if(philHit && philHit.theme){
      const lean = PHIL_LEAN[philHit.theme.id] || {};
      SECTIONS.forEach(k => { if(lean[k]) w[k] += lean[k]; });
      why.push('the ' + philHit.theme.name + ' belief');
      const pw = ((philHit.theme.mood || '') + ' ' + (philHit.theme.weather || '') + ' ' + (philHit.theme.tension || '')).toLowerCase();
      if(/grie|loss|mourn|heartbreak|cold|funeral/.test(pw)){ w.bridge += 0.5; w.outro += 0.4; }
      if(/party|celebrat|dance|joy|laugh/.test(pw)){ w.hook += 0.5; }
    }
    return {w, why};
  }
  function pickWeighted(w){
    let total = 0; SECTIONS.forEach(k => { total += Math.max(0, w[k]); });
    let x = rnd(total);
    for(const k of SECTIONS){ x -= Math.max(0, w[k]); if(x < 0) return k; }
    return 'verse';
  }

  const GRIEF_RE = /\b(grief|grieve|grieving|cry|crying|cried|tears?|sad|sorrow|pain|hurt|die|died|dead|death|funeral|lost|loss|lonely|alone|miss|missing|broken|heartbreak|goodbye|mourn|grave|bury|buried|rip)\b/i;
  const HEAVY_RE = /\b(heavy|fear|afraid|scared|danger|war|fight|blood|prison|suffer|suffering|trauma|pray|prayer|god|amen|silence|quiet)\b/i;
  const LAUGH_RE = /\b(lol|lmao|haha+|hahaha|laugh|laughing|laughter|funny|joke|jokes|chuckle|giggle|yeye)\b|😂|🤣|😆/i;
  // v794 play-length sources (Jesuye 10:03 AM ET: "the 20 seconds can come from the code or db or random. not just always 20";
  // 10:20 AM ET: "no gaps! the 20s is for how long it should play before the next one"). Each pick draws its source at random among:
  // (a) the archive line, (b) world state, (c) typed code yoki.play = N / yoki_play / yoki.play(N) (yoki.gap accepted as an alias),
  // (d) pure crypto-random about 10-35 s. A source with nothing to say falls back to random, never a fixed 20.
  let typedCmds = null, typedAt = 0;
  function loadTyped(){
    if(typedAt && Date.now() - typedAt < 60000) return Promise.resolve(typedCmds);
    return timedFetch('data/agenda_cmds.json?t=' + Date.now(), 1500).then(d => { typedAt = Date.now(); if(d) typedCmds = d; return typedCmds; });
  }
  const CODE_PLAY_RE = /yoki\s*[._]\s*(?:play|gap)\s*(?:=|\(|:)\s*['"]?(\d+(?:\.\d+)?)/i;
  function typedPlay(g){
    const texts = ((g && g.world) || []).map(String).concat(((g && g.lines) || []).map(l => String(l.line || '')));
    try{
      const calls = typedCmds && Array.isArray(typedCmds.calls) ? typedCmds.calls : [];
      calls.forEach(c => { if(c && (!c.run || !g || c.run === g.run)) texts.push(String(c.cmd || c.code || c.text || c.raw || '')); });
    }catch(e){}
    for(let i = texts.length - 1; i >= 0; i--){ const m = texts[i].match(CODE_PLAY_RE); if(m) return {n: +m[1], raw: m[0]}; }
    return null;
  }
  // v796 (Jesuye 12:10 PM ET: "i've not heard any yoki stay up to one minute. these things should follow numbers from the world"):
  // world numbers now set the length directly (8-75 s), so a 70-degree room can mean a 70-second song.
  const PLAY_MIN = 8, PLAY_MAX = 75;
  function foldSeconds(n){
    n = Math.abs(Math.round(n));
    if(n >= PLAY_MIN && n <= PLAY_MAX) return n;
    if(n >= 1000 && n <= 2999) n = n % 100;                       // a year like 2027 -> 27
    if(n > PLAY_MAX) n = PLAY_MIN + (n % (PLAY_MAX - PLAY_MIN + 1));
    if(n < PLAY_MIN) n = PLAY_MIN + n * 3;                         // small counts stretch a little
    return Math.max(PLAY_MIN, Math.min(PLAY_MAX, n));
  }
  function worldNumbers(g, weather){
    const out = [];
    const world = ((g && g.world) || []).map(String);
    const tm = world.join(' ').match(/(?:temperature|temp)\w*\s*(?:\(|,|=)\s*[^,)]*?,?\s*(-?\d+(?:\.\d+)?)/i) || world.join(' ').match(/(-?\d+(?:\.\d+)?)\s*(?:°|degrees)/i);
    if(tm) out.push({n:+tm[1], why:'temperature=' + tm[1]});
    for(let i = world.length - 1; i >= 0 && out.length < 12; i--){
      const ms = world[i].match(/-?\d+(?:\.\d+)?/g) || [];
      ms.forEach(m => { const v = +m; if(isFinite(v) && v !== 0) out.push({n:v, why:'world number ' + m + ' (' + clip(world[i], 40) + ')'}); });
    }
    if(weather && weather.temp != null && isFinite(+weather.temp)) out.push({n:+weather.temp, why:'weather temp ' + weather.temp});
    return out;
  }
  function dbPlay(g, weather){
    const nums = worldNumbers(g, weather);
    if(nums.length){
      const pick = nums[Math.min(nums.length - 1, Math.floor(rnd(nums.length)))];
      const sec = foldSeconds(pick.n);
      return {range:[sec, sec], why:pick.why + ' -> ' + sec + 's'};
    }
    const mood = (g && g.mood) || {};
    const mv = k => Math.max(0, Math.min(1, +mood[k] || 0));
    const sorrow = mv('sorrow'), joy = mv('joy') + mv('humour') + mv('energy'), tension = mv('tension');
    if(sorrow > 0.3 || tension > 0.5) return {range:[35, 70], why:sorrow > 0.3 ? 'mood=grief/sorrow' : 'mood=tension'};
    if(joy > 0.8) return {range:[12, 28], why:'mood=joy'};
    if(weather && weather.mode === 'confetti') return {range:[15, 35], why:'weather=confetti'};
    if(weather && (weather.mode === 'rain' || weather.mode === 'embers')) return {range:[30, 65], why:'weather=' + weather.mode};
    return null;
  }
  function playLength(line, sig, section, g, philHit, weather){
    const s = String(line || '');
    const make = (source, range, why, extra) => {
      const seconds = Math.round(range[0] + rnd(range[1] - range[0]));
      return Object.assign({seconds, range, source, why, text:source + ': ' + why}, extra || {});
    };
    const randomPlay = (drawn, note) => {
      // Even crypto draw across 10-35 s, centred near 20 s, without piling up on any one length.
      // Log-spread crypto draw 8-75 s: mostly around 20, sometimes past a minute.
      const seconds = Math.round(PLAY_MIN * Math.pow(PLAY_MAX / PLAY_MIN, rnd(1)));
      const why = note || 'crypto-random 8–75 s';
      return {seconds, range:[PLAY_MIN, PLAY_MAX], source:'random', drawn, why, text:'random: ' + why};
    };
    // World numbers lead (half the picks), then the line, typed code and pure chance.
    const u = rnd(1); const drawn = u < 0.5 ? 'db' : u < 0.7 ? 'line' : u < 0.85 ? 'code' : 'random';
    let out = null;
    if(drawn === 'random') return randomPlay(drawn);
    if(drawn === 'code'){
      const t = typedPlay(g);
      if(t && isFinite(t.n) && t.n > 0){ const n = Math.max(3, Math.min(180, t.n));
        return {seconds:n, range:[n, n], source:'code', drawn, why:'typed ' + t.raw, text:'code: ' + t.raw}; }
      return randomPlay(drawn, 'no typed yoki.play, so random');
    }
    if(drawn === 'db'){
      const d = dbPlay(g, weather);
      if(!d) return randomPlay(drawn, 'world state says nothing, so random');
      out = make('db', d.range, d.why);
    }else{
      // The line source reads the seated line itself; the drawn section is part of what the archive chose.
      const grief = GRIEF_RE.test(s) || sig.cry > 0 || sig.coffin > 0;
      const heavy = HEAVY_RE.test(s) || sig.dots > 0;
      const laugh = LAUGH_RE.test(s) || sig.laugh > 0;
      if(grief || heavy) out = make('line', grief ? [40, 75] : [30, 60], grief ? 'a grief line' : 'a heavy line');
      else if(laugh || section === 'hook') out = make('line', [12, 25], laugh ? 'a laugh line' : 'the hook');
      else return randomPlay(drawn, 'the line suggests nothing, so random');
    }
    out.drawn = drawn;
    return out;
  }
  function archivePlan(g, called, song, weather){
    const line = called ? called.line : '';
    const sig = lineSignals(line, g);
    const philHit = philosophyFor(Object.assign({}, g, {_called: line}), song);
    const sw = sectionWeights(sig, philHit, weather);
    const section = pickWeighted(sw.w);
    const length = playLength(line, sig, section, g, philHit, weather);
    const range = length.range, seconds = length.seconds;
    const loud = !!((sig.cry || sig.laugh || sig.coffin || sig.bang || sig.fire) && section === 'hook');
    const total = SECTIONS.reduce((a, k) => a + sw.w[k], 0);
    const short = line.length > 48 ? line.slice(0, 46).trim() + '…' : line;
    const reasons = sw.why.length ? sw.why.join(', ') : 'no strong signal';
    const text = 'line “' + short + '” → the ' + section + ', ' + seconds + 's · ' + length.text + ' (' + reasons + ')';
    return {section, seconds, range, lengthSource:length.source, lengthDrawn:length.drawn, lengthWhy:length.why, lyric: '', startFrac: SECTION_AT[section], loud, line, reasons: sw.why,
      weights: Object.fromEntries(SECTIONS.map(k => [k, Math.round(100 * sw.w[k] / total) / 100])),
      philosophy: philHit && philHit.theme ? {world: philHit.world, belief: philHit.theme.name, tension: philHit.theme.tension || ''} : undefined,
      weather: weather && weather.mode || undefined, text};
  }
  DJ.archivePlan = archivePlan;
  DJ.lineSignals = lineSignals;

  DJ.next = next;
  DJ.queueEcho = words => { DJ._prophecyEcho = {words: (words || []).map(w => String(w).toLowerCase()).filter(w => w.length >= 5).slice(0, 8), at: Date.now()}; return DJ._prophecyEcho; };
  DJ.setActive = on => { DJ.active = !!on; if(!on) DJ.hideWhy(); };
  DJ.match = ()=> ({state: DJ.state, mode: DJ.mode, n: songs ? songs.length : 0, job: pulse && pulse.job, sig: pulse && pulse.sig, recent: recent().slice(-10)});
  DJ.recent = ()=> recent().slice(-10);
  DJ.coverage = ()=>{
    const led = ledger();
    const ids = songs ? songs.map(s => s.id) : Object.keys(led);
    const counts = ids.map(id => playsOf(led, id));
    const played = counts.filter(n => n > 0).length;
    return {played, total: ids.length, text: played + '/' + ids.length, unplayed: ids.length - played,
      min: counts.length ? Math.min(...counts) : 0, max: counts.length ? Math.max(...counts) : 0,
      plays: counts.reduce((a, b) => a + b, 0)};
  };
  DJ.plays = ()=> ledger();
})(typeof window !== 'undefined' ? window : globalThis);
