/* v695 — small client-side extras (Jesuye 5 Dec 2026 staffroom: "what other ideas
   will billionaires add to this. implement them with only 5 mins"):
   1. daily 🔥 streak next to the #thryd mode badge (localStorage, New York date)
   2. Share this moment (Web Share API, clipboard fallback + "copied" toast)
   3. Previously on (overlay of seated lines for the current agenda)
   4. today's agenda banner in the header (Wordle-style s → d, same for everyone,
      seeded by YYYY-MM-DD in America/New_York from assets/daily_words.json)
   Standalone. Does not seat, post, or call the engine. */
(function(root){
  'use strict';
  if(root.__thrydBillion) return;
  root.__thrydBillion = 1;

  const TZ = 'America/New_York';
  const STREAK_KEY = 'thryd_streak_v1';
  const SEAT_KEY = 'thryd_prevon_v1';
  const BASE = 'https://jdavidteki.github.io/thryd-projector/';

  const css = [
    '#thryd-daily{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;margin-left:.8em;padding:2px 8px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(0,0,0,.45);color:#ffe9b0;font:600 max(10px,1.3vh)/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.03em;white-space:nowrap;max-width:min(42vw,420px);overflow:hidden;text-overflow:ellipsis}',
    '#thryd-daily .k{color:#c9a95a;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:.85em}',
    '#thryd-daily .p{color:#fff6df;overflow:hidden;text-overflow:ellipsis}',
    '#aibox.cards-on #thryd-streak{order:3;flex:0 0 auto;margin-left:4px;padding:2px 7px 2px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(255,215,106,.08);color:#ffe9b0;font:600 10px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04em;white-space:nowrap}',
    '#aibox.cards-on #thryd-billion-btns{order:4;flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;margin-left:4px}',
    '#aibox.cards-on #thryd-billion-btns button{margin:0;padding:2px 7px;min-height:24px;border-radius:999px;border:1px solid rgba(255,215,106,.28);background:rgba(255,215,106,.08);color:#ffe9b0;font:600 10px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '#aibox.cards-on #thryd-billion-btns button:focus-visible{outline:2px solid #ffd76a;outline-offset:2px}',
    '#thryd-toast{position:fixed;left:50%;bottom:max(12vh,24px);transform:translateX(-50%);z-index:10090;padding:6px 12px;border-radius:999px;background:rgba(14,14,14,.92);color:#ffe9b0;font:600 12px/1.3 ui-sans-serif,system-ui,sans-serif;border:1px solid rgba(255,215,106,.3);opacity:0;pointer-events:none;transition:opacity .2s}',
    '#thryd-toast.on{opacity:1}',
    '#thryd-prevon{position:fixed;inset:0;z-index:10080;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px;padding-bottom:max(12px,env(safe-area-inset-bottom,0px))}',
    '#thryd-prevon .sheet{width:min(94vw,560px);max-height:min(70vh,640px);overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 14px 16px;border-radius:14px;background:rgba(16,15,13,.94);border:1px solid rgba(255,215,106,.22);box-shadow:0 10px 34px rgba(0,0,0,.55);color:#ece6d8;font:400 14px/1.45 ui-sans-serif,system-ui,sans-serif}',
    '#thryd-prevon .sheet h2{margin:0 0 10px;font:700 12px/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.08em;text-transform:uppercase;color:#ffd76a}',
    '#thryd-prevon .sheet .job{margin:10px 0 4px;font:600 11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#c9a95a}',
    '#thryd-prevon .sheet p{margin:0 0 6px;white-space:pre-wrap;word-break:break-word}',
    '#thryd-prevon .sheet .empty{color:#8f897c}',
    '@media (max-width:1100px){#thryd-daily{position:absolute;left:8px;top:max(6px,env(safe-area-inset-top,0px));margin:0;pointer-events:auto;max-width:calc(100vw - 52px - 16px);z-index:1}}',
    '@media (prefers-reduced-motion:reduce){#thryd-toast{transition:none}}'
  ].join('\n');

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  function nyDate(d){
    try{
      return new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).format(d || new Date());
    }catch(e){
      const x = d || new Date();
      const parts = new Intl.DateTimeFormat('en-US', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(x);
      const g = {};
      parts.forEach(p => { g[p.type] = p.value; });
      return g.year + '-' + g.month + '-' + g.day;
    }
  }
  function ymdAdd(ymd, days){
    const p = String(ymd || '').split('-').map(Number);
    if(p.length !== 3 || !p[0]) return ymd;
    const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days));
    return dt.toISOString().slice(0, 10);
  }
  function fnv(s){
    let h = 2166136261;
    s = String(s || '');
    for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rawBase(){
    const host = location.hostname || '';
    const m = host.match(/^([^.]+)\.github\.io$/i);
    const repo = ((location.pathname || '/').split('/')[1] || '').replace(/\/+$/, '');
    return (m && repo) ? ('https://raw.githubusercontent.com/' + m[1] + '/' + repo + '/main/') : '';
  }
  function atMs(s){
    const t = Date.parse(s || '');
    return isFinite(t) ? t : 0;
  }
  function getJson(urls){
    const opts = {cache: 'no-store'};
    return Promise.all((urls || []).map(u => fetch(u, opts).then(r => r.ok ? r.json() : null).catch(() => null)))
      .then(rows => rows.filter(j => j && typeof j === 'object'));
  }
  function openCardUrls(){
    const t = Date.now();
    const local = 'data/open_card.json?t=' + t;
    const base = rawBase();
    return base ? [base + 'data/open_card.json?t=' + t, local] : [local];
  }
  function fetchOpenCard(){
    return getJson(openCardUrls()).then(rows => {
      if(!rows.length) return null;
      rows.sort((a, b) => atMs(b.at) - atMs(a.at));
      return rows[0];
    }).catch(() => null);
  }
  function trimText(s, n){
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if(s.length <= n) return s;
    return s.slice(0, Math.max(0, n - 1)).replace(/\s+\S*$/, '').trim() + '…';
  }
  function toast(msg){
    let el = document.getElementById('thryd-toast');
    if(!el){
      el = document.createElement('div');
      el.id = 'thryd-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.classList.remove('on'); }, 1600);
  }
  function stopDrag(el){
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(ev => {
      el.addEventListener(ev, e => { e.stopPropagation(); }, ev === 'touchstart' ? {passive: true} : false);
    });
  }

  // ---- 1. daily streak next to the mode badge
  function streakState(){
    const today = nyDate();
    let rec = {count: 0, last: ''};
    try{ rec = Object.assign(rec, JSON.parse(localStorage.getItem(STREAK_KEY) || '{}')); }catch(e){}
    const last = String(rec.last || '');
    let count = Math.max(0, +rec.count || 0);
    if(last === today){
      if(!count) count = 1;
    }else if(last && last === ymdAdd(today, -1)){
      count = count + 1;
    }else{
      count = 1;
    }
    rec = {count: count, last: today};
    try{ localStorage.setItem(STREAK_KEY, JSON.stringify(rec)); }catch(e){}
    return rec;
  }
  function paintStreak(){
    const head = document.getElementById('aihead');
    if(!head) return false;
    const rec = streakState();
    let el = document.getElementById('thryd-streak');
    if(!el){
      el = document.createElement('span');
      el.id = 'thryd-streak';
      head.appendChild(el);
    }
    const n = rec.count;
    const label = '🔥 ' + n;
    if(el.textContent !== label) el.textContent = label;
    el.title = n + ' day' + (n === 1 ? '' : 's') + ' in a row';
    el.setAttribute('aria-label', el.title);
    return true;
  }

  // ---- 2. Share this moment
  function shareUrl(card){
    const u = new URL(location.href);
    u.searchParams.delete('r');
    const run = card && card.run;
    const job = card && card.job;
    // ?run= is already used by replay mode; ?job= is kept so the link names the moment.
    if(run) u.searchParams.set('run', run);
    if(job) u.searchParams.set('job', job);
    // Prefer the public projector URL when we are on github.io or a file/local copy.
    if(!/\.github\.io$/i.test(u.hostname || '')){
      try{
        const pub = new URL(BASE);
        u.searchParams.forEach((v, k) => { pub.searchParams.set(k, v); });
        return pub.toString();
      }catch(e){}
    }
    return u.toString();
  }
  function shareText(card){
    const job = (card && card.job) || '';
    const desc = trimText((card && card.prompt) || '', 200);
    const bits = [];
    if(desc) bits.push(desc);
    if(job) bits.push(job);
    return bits.join(' · ') || '#thryd';
  }
  function fallbackCopy(text){
    try{
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    }catch(e){ return false; }
  }
  function shareMoment(){
    return fetchOpenCard().then(card => {
      const text = shareText(card);
      const url = shareUrl(card);
      const payload = {title: '#thryd', text: text, url: url};
      const line = text + '\n' + url;
      const copied = () => toast('copied');
      if(navigator.share){
        return navigator.share(payload).catch(err => {
          if(err && err.name === 'AbortError') return;
          return (navigator.clipboard && navigator.clipboard.writeText
            ? navigator.clipboard.writeText(line)
            : Promise.reject()).then(copied, () => { if(fallbackCopy(line)) copied(); });
        });
      }
      return (navigator.clipboard && navigator.clipboard.writeText
        ? navigator.clipboard.writeText(line)
        : Promise.reject()).then(copied, () => { if(fallbackCopy(line)) copied(); });
    }).catch(() => toast('copied'));
  }

  // ---- 3. Previously on
  function rememberSeats(card){
    let all = {};
    try{ all = JSON.parse(localStorage.getItem(SEAT_KEY) || '{}') || {}; }catch(e){ all = {}; }
    const run = card && card.run;
    if(!run) return {jobs: {}};
    const rec = all[run] && typeof all[run] === 'object' ? all[run] : {jobs: {}};
    rec.jobs = rec.jobs || {};
    const ls = card.last_seat;
    if(ls && ls.job && Array.isArray(ls.lines) && ls.lines.length){
      rec.jobs[ls.job] = {job: ls.job, lines: ls.lines.slice(), at: ls.at || ''};
    }
    all[run] = rec;
    try{ localStorage.setItem(SEAT_KEY, JSON.stringify(all)); }catch(e){}
    return rec;
  }
  function jobNum(j){
    const m = String(j || '').match(/(\d+)/);
    return m ? +m[1] : 0;
  }
  function newsUrls(){
    const t = Date.now();
    const files = ['data/thryd_news2.json?t=' + t, 'data/thryd_news.json?t=' + t];
    const base = rawBase();
    return base ? files.map(f => [base + f, f]).flat() : files;
  }
  function newsLines(run, have){
    return getJson(newsUrls()).then(rows => {
      const items = [];
      rows.forEach(j => (j.items || []).forEach(it => {
        if(!it || it.run !== run) return;
        if((it.tag || '') !== 'story') return;
        const job = it.job || it.card || '';
        const text = String(it.text || '').trim();
        if(!text) return;
        if(have && have[job]) return;
        items.push({job: job, text: text, ts: it.ts || ''});
      }));
      const seen = new Set();
      return items.filter(it => {
        const k = (it.job || '') + '|' + it.text;
        if(seen.has(k)) return false;
        seen.add(k);
        return true;
      }).sort((a, b) => jobNum(a.job) - jobNum(b.job) || atMs(a.ts) - atMs(b.ts));
    }).catch(() => []);
  }
  function closePrev(){
    const el = document.getElementById('thryd-prevon');
    if(el) el.remove();
  }
  function showPrev(){
    closePrev();
    const wrap = document.createElement('div');
    wrap.id = 'thryd-prevon';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Previously on');
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    const h = document.createElement('h2');
    h.textContent = 'Previously on';
    sheet.appendChild(h);
    const body = document.createElement('div');
    body.className = 'empty';
    body.textContent = 'loading…';
    sheet.appendChild(body);
    wrap.appendChild(sheet);
    document.body.appendChild(wrap);
    const close = () => { closePrev(); };
    wrap.addEventListener('pointerdown', close);
    fetchOpenCard().then(card => {
      const rec = rememberSeats(card);
      const jobs = Object.keys(rec.jobs || {}).sort((a, b) => jobNum(a) - jobNum(b));
      const have = rec.jobs || {};
      const run = (card && card.run) || '';
      const paint = (extra) => {
        body.className = '';
        body.textContent = '';
        if(!jobs.length && !(extra || []).length){
          body.className = 'empty';
          body.textContent = run ? 'No seated lines yet for this agenda.' : 'No open agenda to recap yet.';
          return;
        }
        jobs.forEach(jn => {
          const block = have[jn];
          const lab = document.createElement('div');
          lab.className = 'job';
          lab.textContent = jn;
          body.appendChild(lab);
          (block.lines || []).forEach(line => {
            const p = document.createElement('p');
            p.textContent = line;
            body.appendChild(p);
          });
        });
        (extra || []).forEach(it => {
          const lab = document.createElement('div');
          lab.className = 'job';
          lab.textContent = it.job || 'recap';
          body.appendChild(lab);
          const p = document.createElement('p');
          p.textContent = it.text;
          body.appendChild(p);
        });
      };
      if(jobs.length >= 2){ paint([]); return; }
      newsLines(run, have).then(extra => paint(extra), () => paint([]));
    }).catch(() => {
      body.className = 'empty';
      body.textContent = 'No seated lines yet for this agenda.';
    });
  }

  function paintButtons(){
    const head = document.getElementById('aihead');
    if(!head) return false;
    if(document.getElementById('thryd-billion-btns')) return true;
    const row = document.createElement('span');
    row.id = 'thryd-billion-btns';
    const share = document.createElement('button');
    share.type = 'button';
    share.textContent = 'Share';
    share.title = 'Share this moment';
    share.setAttribute('aria-label', 'Share this moment');
    const prev = document.createElement('button');
    prev.type = 'button';
    prev.textContent = 'Prev';
    prev.title = 'Previously on';
    prev.setAttribute('aria-label', 'Previously on');
    share.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); shareMoment(); });
    prev.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); showPrev(); });
    stopDrag(share);
    stopDrag(prev);
    stopDrag(row);
    row.append(share, prev);
    head.appendChild(row);
    return true;
  }

  // ---- 4. today's agenda banner
  function pickPair(list, day){
    if(!list || !list.length) return null;
    return list[fnv(day) % list.length];
  }
  function paintDaily(pair){
    if(!pair || !pair.s || !pair.d) return;
    const bar = document.getElementById('bar');
    if(!bar) return;
    let el = document.getElementById('thryd-daily');
    if(!el){
      el = document.createElement('div');
      el.id = 'thryd-daily';
      const title = document.getElementById('title');
      if(title && title.parentNode === bar) bar.insertBefore(el, title.nextSibling);
      else bar.insertBefore(el, bar.firstChild);
    }
    el.innerHTML = '';
    const k = document.createElement('span'); k.className = 'k'; k.textContent = 'today';
    const p = document.createElement('span'); p.className = 'p'; p.textContent = pair.s + ' → ' + pair.d;
    el.append(k, p);
    el.title = "Today's agenda: " + pair.s + ' → ' + pair.d;
    el.setAttribute('aria-label', el.title);
  }
  function loadDaily(){
    const day = nyDate();
    const t = Date.now();
    return getJson(['assets/daily_words.json?t=' + t]).then(rows => {
      const list = (rows[0] && (rows[0].pairs || rows[0].list)) || [];
      const good = list.filter(p => p && p.s && p.d);
      paintDaily(pickPair(good, day));
    }).catch(() => {});
  }

  function attachPanel(){
    paintStreak();
    paintButtons();
  }
  function boot(){
    attachPanel();
    loadDaily();
    fetchOpenCard().then(c => { if(c) rememberSeats(c); }).catch(() => {});
    const obs = new MutationObserver(() => attachPanel());
    obs.observe(document.body, {childList: true, subtree: true});
    let n = 0;
    const tick = setInterval(() => {
      attachPanel();
      if(document.getElementById('thryd-streak') && document.getElementById('thryd-billion-btns')){
        n = 99;
      }
      if(++n > 40) clearInterval(tick);
    }, 500);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
