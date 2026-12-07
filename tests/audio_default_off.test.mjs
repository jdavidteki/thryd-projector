import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const extrasSrc = fs.readFileSync(path.join(root, 'assets/extras.js'), 'utf8');

function el(id, name){
  const classes = new Set();
  const node = {
    id: id || '', name: name || 'div', textContent: '', className: '',
    children: [], style: {},
    classList: {
      add(c){ classes.add(c); node.className = [...classes].join(' '); },
      remove(c){ classes.delete(c); node.className = [...classes].join(' '); },
      contains(c){ return classes.has(c); },
    },
    appendChild(c){ node.children.push(c); c.parent = node; c.parentNode = node; return c; },
    insertBefore(c, ref){ const i = ref ? node.children.indexOf(ref) : -1; if(i>=0) node.children.splice(i,0,c); else node.children.push(c); c.parent = node; c.parentNode = node; return c; },
    addEventListener(){},
    onclick: null,
    onchange: null,
    onkeydown: null,
    onblur: null,
  };
  return node;
}

function loadExtras(opts){
  const store = Object.assign({'thryd_mute': '0'}, opts && opts.store);
  const ids = {
    mute: el('mute', 'button'),
    gifin: el('gifin', 'input'),
    addgif: el('addgif', 'button'),
    user: el('user', 'div'),
    run: el('run', 'div'),
  };
  const body = el('', 'body');
  ids.mute.parentNode = body;
  if(!body.children.includes(ids.mute)) body.children.push(ids.mute);
  const listeners = {};
  const spoken = [];
  const audioPlays = [];
  const audios = [];
  const fetches = [];
  const timers = [];
  const intervals = [];
  const playHolds = [];
  const clock = { offset: 0 };
  let timerId = 0;
  const dateNow = Date.now.bind(Date);
  function FnDate(...args){ return args.length ? new Date(...args) : new Date(dateNow()+clock.offset); }
  FnDate.now = () => dateNow()+clock.offset;
  FnDate.parse = Date.parse;
  FnDate.UTC = Date.UTC;
  const flushTimers = (upto) => {
    const due = timers.filter(t => !t.cleared && !t.fired && (t.ms||0) <= upto);
    for(const t of due){ t.fired = true; t.cleared = true; try{ t.fn && t.fn(); }catch(e){} }
  };
  const noOgg = !!(opts && opts.noOgg);
  const canPlay = (opts && opts.canPlayType) || (type => (noOgg && /ogg/i.test(String(type||'')) ? '' : 'maybe'));
  const ls = {
    getItem(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem(k, v){ store[k] = String(v); },
    removeItem(k){ delete store[k]; },
  };
  const fakeIDBRequest = () => {
    const storeObj = {
      put(){},
      delete(){},
      getAll(){ return { result: [] }; },
    };
    const tx = { objectStore(){ return storeObj; }, oncomplete: null, onerror: null };
    const db = { transaction(){ return tx; } };
    const r = { result: db, onupgradeneeded: null, onsuccess: null, onerror: null };
    return r;
  };
  const ctx = {
    console, Date, Math, JSON, Promise, Object, Array, String, Number, Boolean, Error, TypeError,
    // Do not schedule real timers: extras starts a speech loop that would keep the test process alive.
    setTimeout(fn, ms){ const id=++timerId; timers.push({id, fn, ms: ms||0, cleared:false, fired:false}); return id; },
    clearTimeout(id){ const t=timers.find(x=>x.id===id); if(t) t.cleared=true; },
    setInterval(fn, ms){ const id=++timerId; intervals.push({id, fn, ms: ms||0, cleared:false}); return id; },
    clearInterval(id){ const t=intervals.find(x=>x.id===id); if(t) t.cleared=true; },
    Date: FnDate,
    queueMicrotask(){},
    URLSearchParams, URL,
    location: { search: (opts && opts.search) || '', protocol: (opts && opts.protocol) || undefined, origin: (opts && opts.protocol) ? 'https://jdavidteki.github.io' : undefined },
    document: {
      getElementById(id){ return ids[id] || null; },
      createElement(name){ const n=el('', name); if(name==='audio') n.canPlayType=canPlay; return n; },
      body,
      hidden: !!(opts && opts.hidden),
    },
    matchMedia: (opts && opts.coarse) ? (q => ({ matches: /pointer:\s*coarse/.test(String(q)) })) : undefined,
    localStorage: ls,
    speechSynthesis: {
      speaking: false,
      cancel(){ spoken.push('cancel'); },
      resume(){},
      speak(u){ spoken.push(u); },
      getVoices(){ return []; },
      addEventListener(){},
    },
    SpeechSynthesisUtterance: class { constructor(t){ this.text = t; this.volume = 1; this.lang = ''; this.rate = 1; this.pitch = 1; } },
    Audio: class { constructor(src){ this.src = src || ''; this.paused = true; this.ev = {}; this.currentTime = 0; this.duration = 180; this.readyState = 4; this.volume = 1; this.loop = false; this.preload = ''; audios.push(this); }
      canPlayType(type){ return canPlay(type); }
      play(){ audioPlays.push(this.src); if(opts && opts.block){ const e = new Error('blocked'); e.name = 'NotAllowedError'; return Promise.reject(e); }
        if(opts && opts.holdPlayAfter && audioPlays.length > (opts.holdPlayAfter||0)){
          this.paused = true;
          return new Promise((res, rej) => { playHolds.push({ el: this, res, rej }); });
        }
        this.paused = false; return Promise.resolve(); }
      pause(){ this.paused = true; } load(){} setAttribute(){} removeAttribute(k){ if(k === 'src') this.src = ''; } addEventListener(t, f){ this.ev[t] = f; } },
    fetch: async (u) => { fetches.push(String(u));
      const catalog = /yoki_catalog\.json(?:\?|$)|\/songs\.json(?:\?|$)|songs\.json$/.test(String(u));
      const fail = opts && opts.failFirst && (/yoki_catalog\.json/.test(String(u)) || (opts.failHost && String(u).includes(opts.failHost)));
      if(/people_talking_yt/.test(String(u))){
        const raw = fs.readFileSync(path.join(root, 'data/people_talking_yt.json'), 'utf8');
        return { ok: true, json: async () => JSON.parse(raw), text: async () => raw };
      }
      if(/people_talking/.test(String(u))){
        if(opts && opts.talkClips) return { ok: true, json: async () => ({ v: 1, clips: opts.talkClips }), text: async () => '' };
        const raw = fs.readFileSync(path.join(root, 'data/people_talking.json'), 'utf8');
        return { ok: true, json: async () => JSON.parse(raw), text: async () => raw };
      }
      if(/rain_roof_yt/.test(String(u))){
        const raw = fs.readFileSync(path.join(root, 'data/rain_roof_yt.json'), 'utf8');
        return { ok: true, json: async () => JSON.parse(raw), text: async () => raw };
      }
      if(/rain_roof/.test(String(u))){
        if(opts && opts.rainClips) return { ok: true, json: async () => ({ v: 1, clips: opts.rainClips }), text: async () => '' };
        const raw = fs.readFileSync(path.join(root, 'data/rain_roof.json'), 'utf8');
        return { ok: true, json: async () => JSON.parse(raw), text: async () => raw };
      }
      if(opts && opts.songs && catalog && !fail) return { ok: true, json: async () => ({ songs: opts.songs }) };
      if(opts && opts.songs && /\.lrc$/.test(String(u))){
        if(opts.lrcMap){ const key=Object.keys(opts.lrcMap).find(k=>String(u).includes(k)); if(key) return { ok: true, text: async () => opts.lrcMap[key] }; }
        return { ok: true, text: async () => '[00:00.00]first line\n[00:01.00]second line\n' };
      }
      return { ok: false, json: async () => null, text: async () => '' }; },
    indexedDB: { open(){ return fakeIDBRequest(); } },
    addEventListener(type, fn, cap){ (listeners[type] = listeners[type] || []).push(fn); },
    window: {},
    history: { replaceState(){} },
    sessionStorage: opts && opts.session || null,
    navigator: { mediaSession: opts && opts.mediaSession || undefined },
    MediaMetadata: class { constructor(o){ Object.assign(this, o); } },
    ImageDecoder: undefined,
    AudioContext: opts && opts.AC,
  };
  ctx.sessionStorage = ctx.sessionStorage || {
    _s: Object.assign({}, (opts && opts.sessionInit) || {}),
    getItem(k){ return Object.prototype.hasOwnProperty.call(this._s, k) ? this._s[k] : null; },
    setItem(k, v){ this._s[k] = String(v); },
    removeItem(k){ delete this._s[k]; },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(extrasSrc, ctx, { filename: 'extras.js' });
  const stepTime = (ms) => { clock.offset += ms; for(const t of intervals){ if(!t.cleared){ try{ t.fn(); }catch(e){} } } };
  const releasePlays = () => { const held = playHolds.splice(0); for(const h of held){ h.el.paused = false; h.res(); } };
  return { ids, body, store, listeners, spoken, audioPlays, audios, fetches, ctx, timers, flushTimers, intervals, clock, stepTime, playHolds, releasePlays, contexts: (opts && opts.contexts) || [] };
}

function fire(listeners, type, ev){
  for(const fn of (listeners[type] || [])) fn(ev || { stopPropagation(){}, preventDefault(){} });
}

const STREAM = 'https://stream.audiobookmanager.com/listen/lofi/radio.mp3';
const SONGS = [{ id: 'a1', title: 'Song A', artist: 'Artist A', audio: 'https://storage.googleapis.com/x/music/a1.mp3', lrc: 'lrc/a1.lrc' },
               { id: 'b2', title: 'Song B', artist: 'Artist B', audio: 'https://storage.googleapis.com/x/music/b2.mp3', lrc: null }];
const tick = async (n = 4) => { for(let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const sel = L => L.body.children.find(c => c.id === 'sound') || null;
function findId(node, id){
  if(!node) return null;
  if(node.id===id) return node;
  for(const c of (node.children||[])){ const h=findId(c, id); if(h) return h; }
  return null;
}
const lifePepu = L => findId(L.body, 'life_pepu');
const LIFE_PEPU = '#life - pepu toking';


test('default is off: no saved choice, nothing plays, the old button is hidden', async () => {
  const L = loadExtras({ store: { thryd_mute: undefined } });
  await tick();
  assert.equal(L.audioPlays.length, 0);
  assert.equal(L.ids.mute.style.display, 'none');
  const gate = L.body.children.find(c => c.id === 'sndgate');
  assert.ok(gate && gate.classList.contains('off'));
});

test('saved off (thryd_mute 1) never plays, and a background tap does not turn it on', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  fire(L.listeners, 'pointerdown', { target: {}, stopPropagation(){} });
  await tick();
  assert.equal(L.audioPlays.length, 0);
  assert.equal(L.store.thryd_mute, '1');
});

test('migration: thryd_mute 0 resumes lofi on reload when allowed', async () => {
  const L = loadExtras({ store: { thryd_mute: '0' } });
  await tick();
  assert.equal(L.audioPlays[0], STREAM);
  assert.equal(L.ctx.thrydSound.state().mode, 'lofi');
});

test('saved mode but autoplay blocked: waits, then the next tap anywhere resumes', async () => {
  const L = loadExtras({ store: { thryd_sound: 'lofi' }, block: true });
  await tick();
  const gate = L.body.children.find(c => c.id === 'sndgate');
  assert.equal(gate.classList.contains('off'), false);
  const n = L.audioPlays.length;
  fire(L.listeners, 'pointerdown', { target: {}, stopPropagation(){} });
  assert.equal(L.audioPlays.length, n + 1);
  assert.equal(L.store.thryd_sound, 'lofi', 'a background tap does not rewrite the choice');
});

test('picking lofi plays the ABM stream with its credit; off stops it and drops the connection', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('lofi'); await tick();
  assert.equal(L.audioPlays[0], STREAM);
  assert.equal(L.store.thryd_sound, 'lofi'); assert.equal(L.store.thryd_mute, '0');
  const credit = L.body.children.find(c => c.id === 'lofi_credit');
  assert.equal(credit.textContent, 'ABM Lofi · CC-licensed'); assert.equal(credit.href, 'https://radio.audiobookmanager.com/');
  await L.ctx.thrydSound.set('off');
  assert.equal(L.audios[0].paused, true); assert.equal(L.audios[0].src, '');
  assert.equal(L.store.thryd_sound, 'off'); assert.equal(L.store.thryd_mute, '1');
  assert.equal(L.audios.length, 1, 'one audio element, never two players');
});

test('picking yoki shuffles africariyoki songs from the local catalog with a song credit and LRC', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  assert.ok(L.fetches.some(u => u === 'data/yoki_catalog.json' || /yoki_catalog\.json/.test(u)));
  assert.ok(SONGS.some(s => s.audio === L.audioPlays[0]), 'plays a song from the catalog');
  const st = L.ctx.thrydSound.state();
  const credit = L.body.children.find(c => c.id === 'lofi_credit');
  assert.ok(/ · africariyoki$/.test(credit.textContent) && credit.href === 'https://www.africariyoki.com/');
  assert.equal(L.store.thryd_sound, 'yoki');
  // ended -> next song
  L.audios[0].ev.ended(); await tick();
  assert.equal(L.audioPlays.length, 2);
  assert.ok(SONGS.some(s => s.audio === L.audioPlays[1]));
});

test('v681 yoki: the next song is preloaded and songs bleed with a 12 s equal-power crossfade before ended', async () => {
  assert.match(extrasSrc, /fade:12, preEnd:12, prep:28, skipFade:2, warm:3/);
  assert.match(extrasSrc, /function yokiEarly\(/);
  assert.match(extrasSrc, /function preloadNext\(/);
  assert.match(extrasSrc, /function commitNext\(/);
  assert.match(extrasSrc, /function yokiBleed\(/);
  assert.match(extrasSrc, /const ep=mode==='rain'\|\|mode==='yoki'/);
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const a = L.audios[0];
  assert.equal(L.audioPlays.length, 1);
  assert.ok(a.ev.timeupdate, 'timeupdate is wired');
  // 40 s left: too early to start the next song (preload may already have begun at start)
  a.duration = 180; a.currentTime = 140; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 1, 'not yet: 40 s left');
  assert.ok(L.audios.length >= 2, 'the next MP3 is preloaded as soon as the current song starts');
  assert.equal(L.audios[1].preload, 'auto');
  assert.ok(SONGS.some(s => s.audio === L.audios[1].src && s.audio !== L.audioPlays[0]));
  // 20 s left: still only preloaded, not playing (warm starts ~15 s left)
  a.currentTime = 160; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 1, 'preload does not play yet at 20 s left');
  // 12 s left: start the next song and fade
  const out0 = a.volume;
  a.currentTime = 168; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 2, 'crossfade starts ~12 s before the end, no wait for ended');
  assert.notEqual(L.audioPlays[1], L.audioPlays[0]);
  const b = L.audios.find(x => x.src === L.audioPlays[1]);
  assert.ok(b && !b.paused, 'next song is already playing under the current one');
  assert.ok(b.volume > 0, 'next song is audible (not started muted/0)');
  assert.ok(a !== b && !a.paused, 'both songs overlap during the bleed');
  L.stepTime(6000);
  assert.ok(a.volume < out0 * 0.8, 'outgoing is fading out: ' + a.volume + ' from ' + out0);
  assert.ok(b.volume > 0.1, 'incoming is fading in: ' + b.volume);
  a.ev.timeupdate(); await tick(4);
  assert.equal(L.audioPlays.length, 2, 'only one bleed per song');
  // ended on the outgoing song must not start a third
  a.ev.ended(); await tick(8);
  assert.equal(L.audioPlays.length, 2, 'ended during a fade does not skip ahead');
});

test('v710 yoki: lyrics follow the audible element currentTime during a crossfade, not the fade clock', async () => {
  const songs = [
    { id:'a1', title:'Song A', artist:'Artist A', audio:'https://storage.googleapis.com/x/music/a1.mp3', lrc:'lrc/a1.lrc' },
    { id:'b2', title:'Song B', artist:'Artist B', audio:'https://storage.googleapis.com/x/music/b2.mp3', lrc:'lrc/b2.lrc' },
  ];
  const L = loadExtras({ store:{ thryd_mute:'1' }, songs, lrcMap:{
    'a1.lrc': '[00:00.00]A start\n[00:05.00]A mid\n[00:10.00]A ten\n[02:40.00]A early\n[02:48.00]A late\n',
    'b2.lrc': '[00:00.00]B start\n[00:05.00]B mid\n[00:10.00]B ten\n[02:40.00]B early\n[02:48.00]B late\n',
  }});
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const lyr = L.body.children.find(c => c.id === 'yoki_line');
  assert.ok(lyr, 'lyric pill exists');
  const a = L.audios[0];
  const tag = /a1\.mp3/.test(a.src) ? 'A' : 'B';
  const other = tag === 'A' ? 'B' : 'A';
  a.duration = 180; a.currentTime = 160; a.ev.timeupdate(); await tick(8);
  assert.equal(lyr.textContent, tag + ' early', 'mid-song line follows currentTime (160s = 2:40)');
  a.currentTime = 168; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 2, '12 s bleed has started');
  assert.equal(lyr.textContent, tag + ' late', 'at fade start, still the outgoing line at outgoing currentTime (168s = 2:48)');
  const b = L.audios.find(x => x.src === L.audioPlays[1]);
  assert.ok(b && !b.paused, 'incoming is playing under the outgoing song');
  b.currentTime = 0; b.ev.timeupdate(); await tick(4);
  assert.equal(lyr.textContent, tag + ' late', 'incoming timeupdate does not steal the lyric while outgoing is louder');
  L.stepTime(1000); a.currentTime = 169; a.ev.timeupdate(); await tick(4);
  assert.equal(lyr.textContent, tag + ' late', '1 s into the fade, outgoing is still louder so lyrics stay on it');
  L.stepTime(5000); // 6 s: equal-power crossover
  b.currentTime = 6; b.ev.timeupdate(); await tick(4);
  assert.equal(lyr.textContent, other + ' mid', 'after the volume crossover, lyrics follow the incoming currentTime (6s)');
  L.stepTime(4000); // fade clock now ~10 s
  b.currentTime = 0.5; b.ev.timeupdate(); await tick(4);
  assert.equal(lyr.textContent, other + ' start', 'lyrics use audio.currentTime, not how long the fade has been running');
});

test('v679 yoki: a hard next (⏭) still advances, and rain / talking are untouched', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const first = L.audioPlays[0];
  L.audios[0].currentTime = 30;
  const buttons = [];
  const walk = n => { if(!n) return; if(n.id==='soundnext') buttons.push(n); (n.children||[]).forEach(walk); if(n.parent && n.parent!==n) {} };
  walk(L.body);
  // mute's parent (body) also got the select and ⏭ as siblings of #mute
  (L.body.children||[]).forEach(n => { if(n.id==='soundnext') buttons.push(n); });
  assert.ok(buttons.length, 'next control exists');
  buttons[0].onclick({ stopPropagation(){} });
  await tick(8);
  assert.ok(L.audioPlays.length >= 2, '⏭ starts the next song');
  assert.notEqual(L.audioPlays[L.audioPlays.length-1], first);
  assert.match(extrasSrc, /talkNext\(false\)/);
  assert.match(extrasSrc, /rainEarly\(/);
  assert.match(extrasSrc, /function talkAdoptSync\(/);
  assert.match(extrasSrc, /if\(typeof requestAnimationFrame!=='function'\|\|\(au&&au\.ended\)\) return adoptSame/);
});

test('v680 yoki: when the page is hidden, ended swaps src on the SAME element and play()s it synchronously', async () => {
  assert.match(extrasSrc, /function yokiAdoptSync\(/);
  assert.match(extrasSrc, /function armNext\(/);
  assert.match(extrasSrc, /function yokiOnHide\(/);
  assert.match(extrasSrc, /if\(yokiAdoptSync\(\)\) return/);
  assert.match(extrasSrc, /if\(mode==='yoki'\)\{ yokiOnHide\(\)/);
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const a = L.audios[0], first = a.src, n0 = L.audios.length, plays0 = L.audioPlays.length;
  assert.equal(plays0, 1);
  assert.equal(a.paused, false);
  androidHide(L);
  assert.equal(a.paused, false, 'the current song keeps playing in the background');
  assert.equal(a.muted, false); assert.ok(a.volume > 0.05);
  // ended while hidden: next URL is already resolved, handoff is sync on this element
  a.ev.ended();
  assert.equal(a.paused, false, 'play() ran inside the ended handler, not in a later then()');
  assert.notEqual(a.src, first, 'src swapped to the next song');
  assert.ok(SONGS.some(s => s.audio === a.src && s.audio !== first));
  assert.equal(L.audioPlays.length, 2);
  assert.equal(L.audioPlays[1], a.src);
  assert.equal(a.muted, false); assert.ok(a.volume >= 0.28 - 1e-9, 'full bed volume, not a quiet second element: ' + a.volume);
  assert.equal(L.audios[0], a, 'same persistent element');
  // a second element may have been used only to warm the cache while visible; it must not be the one playing
  assert.ok(L.audios.every(x => x === a || x.paused || !x.src), 'no second element playing in the background');
  // ended again still stays on this element
  const second = a.src;
  a.ev.ended();
  assert.equal(a.paused, false);
  assert.notEqual(a.src, second);
  assert.equal(L.audioPlays.length, 3);
  assert.equal(L.audios[0], a);
  // coming back does not start another copy
  L.ctx.document.hidden = false; fire(L.listeners, 'visibilitychange', {}); await tick(8);
  assert.equal(a.paused, false);
  assert.equal(L.audioPlays.length, 3, 'returning to the page does not double-play');
});


test('v681 yoki: the outgoing song starts fading even if incoming.play() is still pending', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS, holdPlayAfter: 1 });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const a = L.audios[0];
  a.duration = 180; a.currentTime = 168; a.volume = 0.3;
  const out0 = a.volume;
  a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 2, 'play() was called on the next song');
  const b = L.audios.find(x => x.src === L.audioPlays[1]);
  assert.ok(b, 'incoming element exists');
  assert.equal(b.paused, true, 'incoming play() is still pending');
  L.stepTime(6000);
  assert.ok(a.volume < out0 * 0.8, 'outgoing already fading while play() is held: ' + a.volume);
  L.releasePlays(); await tick(4);
  assert.equal(b.paused, false);
});

test('v681 yoki: hiding mid-bleed finishes the fade and keeps the incoming song', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const a = L.audios[0], first = a.src;
  a.duration = 180; a.currentTime = 168; a.ev.timeupdate(); await tick(8);
  const b = L.audios.find(x => x.src === L.audioPlays[1]);
  assert.ok(b && !b.paused && a !== b);
  androidHide(L);
  await tick(4);
  assert.equal(b.paused, false, 'incoming song is kept');
  assert.ok(b.volume >= 0.3 - 1e-9, 'incoming snapped to full volume: ' + b.volume);
  assert.ok(a.paused || !a.src, 'outgoing was dropped');
  assert.notEqual(L.ctx.thrydSound.state().src, first);
  assert.equal(L.audioPlays.length, 2, 'no extra play after the hide');
});

test('v681 yoki: unknown duration falls back to a visible fade-in on ended, hidden still swaps the same element', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  const a = L.audios[0], first = a.src;
  a.duration = Infinity; a.currentTime = 90;
  a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 1, 'no early bleed without a known duration');
  a.ev.ended(); await tick(8);
  assert.equal(L.audioPlays.length, 2, 'ended starts the next song');
  assert.notEqual(L.audioPlays[1], first);
  const b = L.audios.find(x => x.src === L.audioPlays[1]);
  assert.ok(b && b !== a, 'visible ended uses a second element so the new song can fade in');

  const H = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await H.ctx.thrydSound.set('yoki'); await tick(8);
  const h = H.audios[0], hFirst = h.src;
  androidHide(H);
  h.duration = Infinity; h.ev.ended();
  assert.equal(h.paused, false);
  assert.notEqual(h.src, hFirst);
  assert.equal(H.audioPlays[H.audioPlays.length-1], h.src);
  assert.equal(H.audios[0], h, 'hidden ended still swaps src on the same element');
});

test('yoki falls back to the public songs API when the local catalog fails', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS, failFirst: true });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  assert.ok(L.fetches.some(u => u === 'data/yoki_catalog.json' || /yoki_catalog\.json/.test(u)));
  assert.ok(L.fetches.some(u => u === 'https://www.africariyoki.com/api/songs.json' || /raw\.githubusercontent\.com/.test(u)));
  assert.ok(SONGS.some(s => s.audio === L.audioPlays[0]));
});

test('extras.js tries the local africariyoki catalog before the public APIs', () => {
  const js = fs.readFileSync(path.join(root, 'assets/extras.js'), 'utf8');
  const m = js.match(/apis:\[([^\]]+)\]/);
  assert.ok(m, 'YOKI.apis list');
  const apis = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.equal(apis[0], 'data/yoki_catalog.json');
  assert.ok(apis.includes('https://www.africariyoki.com/api/songs.json'));
  assert.ok(apis.some(u => /raw\.githubusercontent\.com\/jdavidteki\/africariyoki/.test(u)));
});

test('yoki_catalog and yoki_songs cover the verified playable africariyoki songs', () => {
  const cat = JSON.parse(fs.readFileSync(path.join(root, 'data/yoki_catalog.json'), 'utf8'));
  const ys = JSON.parse(fs.readFileSync(path.join(root, 'data/yoki_songs.json'), 'utf8'));
  const yi = JSON.parse(fs.readFileSync(path.join(root, 'data/yoki_index.json'), 'utf8'));
  assert.equal(cat.count, cat.songs.length);
  assert.ok(cat.songs.length >= 404, 'full playable catalog, was 403');
  assert.equal(ys.count, ys.songs.length);
  assert.equal(ys.songs.length, cat.songs.length);
  assert.equal(yi.songs.length, cat.songs.length);
  const ids = new Set();
  for (const s of cat.songs) {
    assert.ok(s.id && s.title && /^https:\/\//.test(s.audio), s.id);
    assert.ok(!ids.has(s.id), 'unique id ' + s.id);
    ids.add(s.id);
  }
  const mg = cat.songs.find(s => s.id === 'dHmN2sfVlnE');
  assert.ok(mg && mg.title === 'Mystery Girl' && /dHmN2sfVlnE\.mp3$/.test(mg.audio));
  const djIds = new Set(ys.songs.map(s => s.id));
  for (const id of ids) assert.ok(djIds.has(id), 'DJ catalog missing ' + id);
});

test('spoken lines stay off by default (they would talk over the music)', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('lofi'); await tick();
  assert.equal(L.spoken.filter(x => typeof x === 'object').length, 0);
});

// ---------- brown noise (Jesuye 15 Nov 2026 5:08 AM ET): generated with Web Audio, no network
function fakeAC({ block = false, worklet = false } = {}, contexts){
  const param = v => ({ value: v, ramps: [], cancelScheduledValues(){}, setValueAtTime(x){ this.value = x; }, linearRampToValueAtTime(x, t){ this.ramps.push([x, t]); this.value = x; } });
  const node = extra => Object.assign({ connected: [], connect(n){ this.connected.push(n); return n; }, disconnect(){} }, extra);
  return class {
    constructor(){ this.state = 'suspended'; this.currentTime = 10; this.destination = node({}); this.nodes = []; this.resumes = 0; contexts.push(this);
      if(worklet) this.audioWorklet = { addModule: async () => { throw new Error('no blob modules here'); } }; }
    createBiquadFilter(){ const n = node({ type: '', frequency: param(350), Q: param(1) }); this.nodes.push(n); return n; }
    createGain(){ const n = node({ gain: param(1) }); this.nodes.push(n); return n; }
    createOscillator(){ const n = node({ frequency: param(440), started: false, start(){ this.started = true; } }); this.nodes.push(n); return n; }
    createScriptProcessor(){ const n = node({ kind: 'script', onaudioprocess: null }); this.nodes.push(n); this.script = n; return n; }
    resume(){ this.resumes++; if(!block) this.state = 'running'; return Promise.resolve(); }
    suspend(){ this.state = 'suspended'; return Promise.resolve(); }
  };
}

test('brown noise: generated locally (no fetch, no audio element), fades in to about Lofi level, credit says generated live', async () => {
  const contexts = [];
  const L = loadExtras({ store: { thryd_mute: '1' }, AC: fakeAC({}, contexts), contexts });
  await L.ctx.thrydSound.set('brown'); await tick(8);
  assert.equal(contexts.length, 1);
  const c = contexts[0], st = L.ctx.thrydSound.state();
  assert.equal(c.state, 'running');
  assert.equal(L.fetches.length, 0, 'no network'); assert.equal(L.audioPlays.length, 0, 'no stream');
  assert.equal(st.mode, 'brown'); assert.equal(st.brown.on, true);
  const lp = c.nodes.find(n => n.type === 'lowpass'); assert.ok(lp && lp.frequency.value <= 800, 'gently low-passed');
  assert.ok(c.nodes.find(n => n.started), 'slow swell LFO running');
  const master = c.nodes.filter(n => n.gain).find(n => n.gain.ramps.length);
  assert.deepEqual(master.gain.ramps.at(-1), [0.32, 11.5], 'fades in over 1.5 s to 0.32');
  // the leaky integrator stays bounded and is not white noise
  const out = new Float32Array(48000), buf = { numberOfChannels: 1, getChannelData: () => out };
  c.script.onaudioprocess({ outputBuffer: buf });
  let mx = 0, diff = 0; for(let i = 1; i < out.length; i++){ mx = Math.max(mx, Math.abs(out[i])); diff += Math.abs(out[i] - out[i - 1]); }
  assert.ok(mx > 0.01 && mx <= 1, 'bounded: ' + mx); assert.ok(diff / out.length < 0.05, 'smooth (brown, not white)');
  const credit = L.body.children.find(x => x.id === 'lofi_credit');
  assert.equal(credit.textContent, 'brown noise · generated live'); assert.equal(credit.className, '');
  assert.equal(L.store.thryd_sound, 'brown'); assert.equal(L.store.thryd_mute, '0');
});

test('brown noise: off fades out over 1.5 s; switching to lofi plays the stream', async () => {
  const contexts = [];
  const L = loadExtras({ store: { thryd_mute: '1' }, AC: fakeAC({ worklet: true }, contexts), contexts });
  await L.ctx.thrydSound.set('brown'); await tick(8);
  assert.ok(contexts[0].script, 'falls back to a ScriptProcessor when the worklet module fails');
  await L.ctx.thrydSound.set('lofi'); await tick();
  const master = contexts[0].nodes.filter(n => n.gain).find(n => n.gain.ramps.length);
  assert.deepEqual(master.gain.ramps.at(-1), [0, 11.5]);
  assert.equal(L.audioPlays.at(-1), STREAM); assert.equal(L.ctx.thrydSound.state().brown.on, false);
  await L.ctx.thrydSound.set('brown'); await tick(8);
  assert.equal(contexts.length, 1, 'one audio context, reused');
  await L.ctx.thrydSound.set('off');
  assert.equal(L.store.thryd_sound, 'off'); assert.equal(L.ctx.thrydSound.state().brown.on, false);
});

test('brown noise: a saved choice the browser holds back waits for a tap, then resumes', async () => {
  const contexts = [];
  const L = loadExtras({ store: { thryd_sound: 'brown' }, AC: fakeAC({ block: true }, contexts), contexts });
  await tick(8);
  const gate = L.body.children.find(c => c.id === 'sndgate');
  assert.equal(L.ctx.thrydSound.state().waitTap, true); assert.equal(gate.classList.contains('off'), false);
  contexts[0].resume = function(){ this.resumes++; this.state = 'running'; return Promise.resolve(); };
  fire(L.listeners, 'pointerdown', { target: {}, stopPropagation(){} }); await tick(8);
  assert.equal(L.ctx.thrydSound.state().brown.on, true); assert.equal(L.ctx.thrydSound.state().waitTap, false);
});

test('brown noise without Web Audio stays quiet and does not retry forever', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('brown'); await tick(6);
  assert.equal(L.ctx.thrydSound.state().tries, 0); assert.equal(L.ctx.thrydSound.state().brown, null);
});

test('yoki resumes the same song and spot from sessionStorage after a reload', async () => {
  const sessionInit = { thryd_sound_pos: JSON.stringify({ id: 'b2', t: 42, at: Date.now() }) };
  const L = loadExtras({ store: { thryd_sound: 'yoki' }, songs: SONGS, sessionInit });
  await tick(8);
  assert.equal(L.audioPlays[0], SONGS[1].audio, 'resumes song b2, not a fresh shuffle');
  assert.equal(L.audios[0].currentTime, 42);
  const st = L.ctx.thrydSound.state();
  assert.equal(st.song.id, 'b2');
  assert.equal(st.t, 42);
});

test('yoki sets Media Session metadata and play/pause/next handlers', async () => {
  const handlers = {};
  const ms = {
    metadata: null, playbackState: 'none',
    setActionHandler(name, fn){ handlers[name] = fn; },
  };
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS, mediaSession: ms });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  assert.ok(ms.metadata && /Song [AB]/.test(ms.metadata.title), ms.metadata && ms.metadata.title);
  assert.equal(ms.metadata.album, '#thryd projector');
  assert.equal(ms.playbackState, 'playing');
  assert.equal(typeof handlers.play, 'function');
  assert.equal(typeof handlers.pause, 'function');
  assert.equal(typeof handlers.nexttrack, 'function');
  const n = L.audioPlays.length;
  handlers.nexttrack(); await tick(4);
  assert.ok(L.audioPlays.length > n, 'lock-screen next skips to another song');
  handlers.pause();
  assert.equal(L.audios[0].paused, true);
});

test('a pagehide while yoki plays stores the current song and time', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, songs: SONGS });
  await L.ctx.thrydSound.set('yoki'); await tick(8);
  L.audios[0].currentTime = 17;
  fire(L.listeners, 'pagehide', {});
  const raw = L.ctx.sessionStorage.getItem('thryd_sound_pos');
  const pos = JSON.parse(raw);
  assert.equal(pos.id, L.ctx.thrydSound.state().song.id);
  assert.equal(pos.t, 17);
});

// ---------- people talking (Internet Archive / radio aporee pool; no local file)
const talkPool = () => JSON.parse(fs.readFileSync(path.join(root, 'data/people_talking.json'), 'utf8')).clips;
const talkUrls = () => talkPool().map(c => c.url);

test('dropdown lists a people talking option', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await tick();
  const sound = sel(L);
  assert.ok(sound, 'sound dropdown is present');
  const opts = sound.children || [];
  const talking = opts.find(o => o.value === 'talking');
  assert.ok(talking, 'talking option exists');
  assert.equal(talking.textContent, '🗣️ people talking');
  assert.ok(opts.some(o => o.value === 'off') && opts.some(o => o.value === 'lofi'));
});

test('v694 top-right pill always reads #life - pepu toking; the dropdown is unchanged; strip host is ready', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await tick();
  const pill = lifePepu(L);
  const row = findId(L.body, 'life_row');
  const sound = sel(L);
  const talking = (sound.children || []).find(o => o.value === 'talking');
  assert.ok(row && pill, 'the always-visible life row and pill are in the document while sound is off');
  assert.equal(pill.textContent, LIFE_PEPU);
  assert.equal(talking.textContent, '🗣️ people talking', 'dropdown option is not renamed');
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const clip = talkPool().find(c => c.url === L.audioPlays[0]);
  assert.ok(clip && clip.emoji);
  assert.equal(lifePepu(L).textContent, LIFE_PEPU + ' ' + clip.emoji);
  await L.ctx.thrydSound.set('off'); await tick(4);
  assert.equal(lifePepu(L).textContent, LIFE_PEPU, 'the label stays visible after talking is turned off');
  const credit = L.body.children.find(c => c.id === 'lofi_credit');
  assert.equal(credit.className, 'off');
});

test('picking people talking plays a shuffled pool clip and shows people talking plus tweet emojis (full credit in the tooltip)', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const urls = talkUrls();
  assert.ok(urls.includes(L.audioPlays[0]), 'plays a clip from the Internet Archive pool: ' + L.audioPlays[0]);
  assert.ok(!/market_crowd\.mp3/.test(L.audioPlays[0] || ''), 'does not use a local Gombe loop');
  const st = L.ctx.thrydSound.state();
  assert.equal(st.mode, 'talking');
  assert.equal(st.clips, talkPool().length);
  assert.ok(st.clip && st.clip.id && st.clip.title);
  const credit = lifePepu(L);
  const hidden = L.body.children.find(c => c.id === 'lofi_credit');
  const clip = talkPool().find(c => c.url === L.audioPlays[0]);
  assert.ok(clip, 'played url is in the pool');
  assert.ok(clip.emoji, 'clip has an emoji field');
  assert.ok(credit, 'the #life - pepu toking pill is present');
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + clip.emoji, 'badge leads with the clip emoji');
  assert.equal(hidden.className, 'off', 'the old lofi_credit pill is not also showing talking');
  assert.equal(credit.title, [clip.title, clip.creator, clip.license].join(' · '));
  assert.equal(credit.href, clip.details);
  assert.equal(L.store.thryd_sound, 'talking');
});

test('saved market is treated as people talking', async () => {
  const L = loadExtras({ store: { thryd_sound: 'market' } });
  await tick(8);
  assert.equal(L.ctx.thrydSound.state().mode, 'talking');
  assert.ok(talkUrls().includes(L.audioPlays[0]), 'resumes a pool stream, not a local file');
});

test('when a people talking clip ended, a different pool clip starts', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const first = L.audioPlays[0];
  assert.ok(talkUrls().includes(first));
  const player = L.audios[0];
  assert.equal(player.src, first);
  player.ev.ended(); await tick(8);
  assert.ok(L.audioPlays.length >= 2, 'a new clip starts after ended');
  const next = L.audioPlays[L.audioPlays.length - 1];
  assert.ok(talkUrls().includes(next), 'next clip is still from the pool');
  assert.notEqual(next, first, 'ended starts a different recording');
  assert.equal(L.audios[0].src, next, 'the player src swaps to the new clip');
});

test('switching from people talking to lofi plays the ABM stream', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  assert.ok(talkUrls().includes(L.audioPlays[0]));
  await L.ctx.thrydSound.set('lofi'); await tick(8);
  assert.equal(L.ctx.thrydSound.state().mode, 'lofi');
  assert.equal(L.audioPlays[L.audioPlays.length - 1], STREAM);
  const credit = L.body.children.find(c => c.id === 'lofi_credit');
  assert.equal(credit.textContent, 'ABM Lofi · CC-licensed');
});

const tinyTalk = (n=3) => Array.from({length:n}, (_,i)=>({
  id: 't'+i, title: 'Clip '+i, place: 'place '+i, creator: 'rec '+i, license: 'CC0',
  url: 'https://example.com/crowd-'+i+'.mp3', length: 30, details: 'https://example.com/t'+i
}));

test('startup watchdog auto-skips to the next clip when currentTime does not advance', async () => {
  const clips = tinyTalk(3);
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: clips });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const first = L.audioPlays[0];
  assert.ok(clips.some(c => c.url === first), first);
  assert.equal(L.audios[0].currentTime, 0);
  const n = L.audioPlays.length;
  L.flushTimers(10000); await tick(8); // v669: dead-man window is 9 s (+1 s pre-play watch), was 6 s
  assert.ok(L.audioPlays.length > n, 'watchdog starts another clip');
  const next = L.audioPlays[L.audioPlays.length-1];
  assert.notEqual(next, first, 'skipped the silent clip');
  assert.ok(clips.some(c => c.url === next));
  { const st=L.ctx.thrydSound.state(); assert.ok(st.bad + st.slow >= 1, 'silent clip is rested/marked (slow = 10 min cooldown, not a permanent ban)'); }
});

test('failed clip is blacklisted and not re-picked on the next skip', async () => {
  const clips = tinyTalk(3);
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: clips });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const first = L.audioPlays[0];
  if(L.audios[0].ev.error) L.audios[0].ev.error();
  else L.flushTimers(6000);
  await tick(8);
  assert.ok(L.ctx.thrydSound.state().bad >= 1);
  const after = L.audioPlays.slice(1);
  assert.ok(after.length >= 1, 'skipped ahead');
  assert.ok(after.every(u => u !== first), 'blacklisted url is not re-picked: '+after.join(','));
  // another skip (ended or watchdog) still avoids the first url
  const player = L.audios[0];
  if(player.ev.ended) player.ev.ended();
  await tick(8);
  L.flushTimers(6000); await tick(8);
  assert.ok(L.audioPlays.slice(1).every(u => u !== first), 'still skipped after later picks');
});

test('ogg clip is skipped when canPlayType(audio/ogg) returns empty', async () => {
  const clips = [
    { id:'ogg1', title:'Ogg cafe', place:'cafe', creator:'x', license:'CC0', url:'https://example.com/cafe.ogg', length:30, details:'https://example.com/ogg' },
    { id:'mp31', title:'Mp3 street', place:'street', creator:'y', license:'CC0', url:'https://example.com/street.mp3', length:30, details:'https://example.com/mp3' },
    { id:'oga1', title:'Oga bar', place:'bar', creator:'z', license:'CC0', url:'https://example.com/bar.oga', length:30, details:'https://example.com/oga' },
  ];
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: clips, noOgg: true });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  assert.equal(L.audioPlays[0], 'https://example.com/street.mp3', 'only the mp3 is playable');
  assert.equal(L.ctx.thrydSound.state().clip && L.ctx.thrydSound.state().clip.id, 'mp31');
  if(L.audios[0].ev.ended) L.audios[0].ev.ended();
  await tick(8);
  L.flushTimers(6000); await tick(8);
  assert.ok(L.audioPlays.every(u => !/\.og[ga](\?|#|$)/i.test(u)), 'ogg/oga never played');
});


const rainPool = () => JSON.parse(fs.readFileSync(path.join(root, 'data/rain_roof.json'), 'utf8')).clips;
const rainUrls = () => rainPool().map(c => c.url);

test('dropdown lists rain on a roof directly below people talking', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await tick();
  const opts = sel(L).children || [];
  const iTalk = opts.findIndex(o => o.value === 'talking');
  const iRain = opts.findIndex(o => o.value === 'rain');
  assert.ok(iTalk >= 0 && iRain === iTalk + 1, 'rain sits immediately after talking');
  assert.equal(opts[iRain].textContent, '🌧️ rain on a roof');
});

test('picking rain on a roof plays a shuffled rain pool clip and shows rain on a roof plus tweet emojis (full credit in the tooltip)', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('rain'); await tick(8);
  const urls = rainUrls();
  assert.ok(urls.length >= 20, 'rain pool has verified streams');
  assert.ok(urls.includes(L.audioPlays[0]), 'plays a clip from rain_roof.json: ' + L.audioPlays[0]);
  const st = L.ctx.thrydSound.state();
  assert.equal(st.mode, 'rain');
  assert.equal(st.clips, urls.length);
  const clip = rainPool().find(c => c.url === L.audioPlays[0]);
  const credit = L.body.children.find(c => c.id === 'lofi_credit');
  assert.equal(credit.textContent, 'rain on a roof 🌧️');
  assert.equal(credit.title, [clip.title, clip.creator, clip.license].join(' · '));
  assert.equal(credit.href, clip.details);
  assert.equal(L.store.thryd_sound, 'rain');
});

test('switching between people talking and rain keeps their pools separate', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  assert.ok(talkUrls().includes(L.audioPlays[0]));
  await L.ctx.thrydSound.set('rain'); await tick(8);
  assert.ok(rainUrls().includes(L.audioPlays[L.audioPlays.length - 1]));
});

test('v669 audio-output watchdog: frozen currentTime for 9 s skips to a fresh clip and reports on window.__thrydAudioWatchdog', async () => {
  const clips = tinyTalk(4);
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: clips });
  let fake = Date.now(); const RealDate = Date;
  L.ctx.Date = class extends RealDate { static now(){ return fake; } };
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const wd = L.ctx.__thrydAudioWatchdog;
  assert.ok(wd && typeof wd.tick === 'function', 'status object exposed');
  const first = L.audioPlays[0]; const n = L.audioPlays.length;
  wd.tick(); fake += 3000; wd.tick(); // first sight of the element starts its clock
  fake += 6000; wd.tick();
  assert.equal(wd.recoveries, 0, 'not yet (6 s frozen)');
  fake += 3500; wd.tick(); await tick(8); // 9.5 s frozen
  assert.equal(wd.recoveries, 1);
  assert.match(wd.lastReason, /frozen|buffering|paused/);
  assert.ok(L.audioPlays.length > n, 'advanced to another clip');
  assert.notEqual(L.audioPlays[L.audioPlays.length-1], first);
  assert.equal(wd.mode, 'talking');
});

test('v669 audio-output watchdog: audio that keeps advancing is left alone; off never recovers', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: tinyTalk(3) });
  let fake = Date.now(); const RealDate = Date;
  L.ctx.Date = class extends RealDate { static now(){ return fake; } };
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const wd = L.ctx.__thrydAudioWatchdog; wd.tick();
  for(let i=0;i<6;i++){ fake += 3000; L.audios[L.audios.length-1].currentTime += 3; wd.tick(); }
  assert.equal(wd.recoveries, 0); assert.equal(wd.playing, true);
  await L.ctx.thrydSound.set('off'); fake += 60000; wd.tick();
  assert.equal(wd.recoveries, 0); assert.equal(wd.playing, false);
});

test('v669 fades never depend on requestAnimationFrame (lowheat pauses rAF in a hidden tab, leaving clips at volume 0)', () => {
  const i = extrasSrc.indexOf('function talkFade('), j = extrasSrc.indexOf('function talkBindDead');
  assert.ok(i > 0 && j > i);
  assert.ok(!/requestAnimationFrame/.test(extrasSrc.slice(i, j)));
});

test('v670 talkNext reuses the unlocked element when the tab is hidden or the old clip ended, and when a fresh element is refused', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: tinyTalk(4) });
  L.ctx.requestAnimationFrame = (f)=>0;
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const first = L.audios[0]; const count = L.audios.length;
  L.ctx.document.hidden = true;
  const nx = L.body.children.find(c=>c.id==='soundnext'); nx.onclick({}); await tick(8);
  assert.equal(L.audios.length, count, 'no new Audio element while hidden');
  assert.notEqual(first.src, '', 'same element got the next clip');
  assert.ok(L.audioPlays.length >= 2);
});

test('v670 watchdog also runs on visibilitychange', () => {
  assert.match(extrasSrc, /addEventListener\('visibilitychange',\(\)=>\{ try\{ wdTick\(\)/);
});

// ---------- v677: people talking is group / crowd noise ONLY (Jesuye 4 Dec 2026: "I hear individual voices - i want only group or crowd noises")
const SINGLE_VOICE_T = /interview|speech|speaker|\btalks?\b|\btalk(ed|er|ing)\b|conversation|podcast|sermon|lecture|narrat|vlog|\bstor(y|ies)\b|radio|announce|preach|monologue|audiobook|commentary|call(s|ing)? out|hawk|\bsays?\b|speaking/i;
const CROWD_TALK_T = /\b(people|crowds?|everyone|voices|folks|persons|guests|diners)( are| were)? (talking|chatting)\b|\btalking and laughing\b|\bpeople talking\b/gi;
const singleVoice = x => SINGLE_VOICE_T.test([x.title, x.place, x.creator].map(v => String(v || '').replace(CROWD_TALK_T, ' ')).join(' | '));
test('v677 pool: group / crowd noise only (no interview, speech, talk, conversation, podcast, sermon, lecture, narration, vlog, story, radio) and a verified YouTube pool', () => {
  const pool = talkPool();
  assert.ok(pool.length >= 60, 'crowd pool: ' + pool.length);
  assert.equal(new Set(pool.map(c => c.url)).size, pool.length, 'no duplicate urls');
  assert.equal(new Set(pool.map(c => c.id)).size, pool.length, 'no duplicate ids');
  assert.ok(pool.every(c => c.id && c.url && /^https:\/\//.test(c.url) && c.title && c.creator && c.license && c.details));
  assert.ok(pool.every(c => c.emoji && /\S/u.test(c.emoji)), 'every talking clip has an emoji field');
  assert.equal(pool.filter(c => /radio/i.test(c.emoji||'')).length, 0);
  assert.deepEqual(pool.filter(singleVoice).map(c => c.title), [], 'no single-voice keyword in a clip title / place / creator');
  assert.deepEqual(pool.filter(c => /radio/i.test(c.url + ' ' + c.id + ' ' + c.details)).map(c => c.id), [], 'no radio');
  assert.ok(pool.every(c => /^https:\/\/(cdn\.freesound\.org|archive\.org|upload\.wikimedia\.org)\//.test(c.url)), 'Freesound / Archive field recordings / Commons only');
  assert.ok(pool.filter(c => /freesound/.test(c.url)).every(c => c.license === 'CC0'), 'every Freesound clip is CC0');
  assert.equal(pool.filter(c => c.live).length, 0, 'no live radio streams');
  assert.ok(pool.every(c => (c.source || '') !== 'radio-browser.info' && (c.license || '') !== 'live radio stream'));
  const ytj = JSON.parse(fs.readFileSync(path.join(root, 'data/people_talking_yt.json'), 'utf8'));
  const yt = ytj.streams;
  assert.ok(yt.length >= 15 && yt.every(x => /^[\w-]{11}$/.test(x.yt) && x.title), 'YouTube crowd streams: ' + yt.length);
  assert.ok(yt.every(x => x.emoji && /\S/u.test(x.emoji)), 'every YouTube stream has an emoji field');
  assert.equal(new Set(yt.map(x => x.yt)).size, yt.length, 'unique YouTube ids');
  assert.deepEqual(yt.filter(singleVoice).map(x => x.title), [], 'no single-voice keyword in a YouTube title / creator');
  assert.ok(yt.every(x => /crowd|walla|chatter|ambien|market|bazaar|souk|caf[eé]|coffee|restaurant|food court|cafeteria|canteen|mall|pub|bar\b|stadium|arena|festival|party|people|voices|noise|hall|lobby|tavern|diner|convention|carnival|market/i.test(x.title)), 'every YouTube title names a crowd or ambience');
  assert.ok(!yt.some(x => x.yt === 'ynpAxbyma5Q' || x.yt === 'I4fDG6keJ6c' || x.yt === 'RkmVbsaZDmM'), 'sellers-calling-out / diner-with-oldies streams stay out');
  assert.match(String(ytj.note) + String(JSON.parse(fs.readFileSync(path.join(root, 'data/people_talking.json'), 'utf8')).note), /crowd/i);
});
test('v677 runtime guard: crowdOnly drops single-voice titles for talking only, rain untouched', () => {
  assert.match(extrasSrc, /function crowdOnly\(x\)/);
  assert.match(extrasSrc, /\(key==='rain'\|\|crowdOnly\(x\)\)/g);
  assert.match(extrasSrc, /no live search: only the curated/);
  for (const bad of ['Interview with a vendor', 'Speech at the market', 'Two people in conversation', 'Podcast ambience', 'Sermon', 'Lecture hall', 'Narration', 'Travel vlog', 'Bedtime story', 'Talk radio', 'Vendor calling out'])
    assert.ok(singleVoice({ title: bad }), bad);
  for (const good of ['Busy market walla', 'People talking in a cafe', 'Crowd talking and laughing', 'Food court ambience', 'Stadium crowd'])
    assert.ok(!singleVoice({ title: good }), good);
});

function fakeYT(ctx, log){
  class Player { constructor(id, o){ this.o = o; this.vol = 100; this.t = 0; this.st = -1; this.vid = o.videoId; log.push(['new', o.videoId]); Player.last = this;
      Promise.resolve().then(() => { o.events.onReady({ target: this }); }); }
    playVideo(){ this.st = 1; log.push(['play', this.vid]); Promise.resolve().then(() => this.o.events.onStateChange({ data: 1, target: this })); }
    pauseVideo(){ this.st = 2; log.push(['pause', this.vid]); }
    stopVideo(){ this.st = 5; log.push(['stop', this.vid]); }
    loadVideoById(x){ this.vid = x.videoId; this.playVideo(); }
    setVolume(v){ this.vol = v; } getVolume(){ return this.vol; } getDuration(){ return 36000; } seekTo(t){ this.t = t; log.push(['seek', Math.round(t)]); }
    getCurrentTime(){ return this.t; } getPlayerState(){ return this.st; } }
  ctx.YT = { Player, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 } };
  return Player;
}

test('v671 YouTube: never on the first start or off-https; when picked it plays muted-shadow and a hidden tab hands back to direct audio', async () => {
  const L0 = loadExtras({ store: { thryd_mute: '1', thryd_talk_yt: 'yt' } }); // no http(s) location (tests / file://): direct audio only
  await L0.ctx.thrydSound.set('talking'); await tick(8);
  L0.audios[0].ev.ended(); await tick(8);
  assert.ok(!L0.fetches.some(u => /people_talking_yt/.test(u)), 'no YouTube off http(s)');

  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const first = L.audioPlays[0];
  assert.ok(talkUrls().includes(first), 'first start is always a direct clip');
  assert.equal(log.length, 0);
  assert.ok(L.ctx.__thrydTalkYt.next(), 'helper forces a YouTube stream');
  await tick(20);
  const st = L.ctx.__thrydTalkYt.state();
  assert.equal(st.on, true, 'youtube stream is audible');
  assert.ok(st.stream && /^[\w-]{11}$/.test(st.stream.id));
  assert.ok(log.some(x => x[0] === 'seek' && x[1] >= 60), 'random in-point');
  const box = L.body.children.find(c => c.id === 'talk_yt');
  assert.ok(box && /left:-9999px/.test(box.style.cssText) && /pointer-events:none/.test(box.style.cssText) && /opacity:0/.test(box.style.cssText));
  const au = L.audios[0];
  assert.equal(au.paused, false, 'direct shadow keeps playing under YouTube');
  assert.equal(L.ctx.thrydSound.state().yt, st.stream.id);
  // leave the tab: YouTube is paused/stopped and the shadow is unmuted at once
  L.ctx.document.hidden = true; fire(L.listeners, 'visibilitychange', {}); await tick(4);
  assert.equal(L.ctx.__thrydTalkYt.state().on, false);
  assert.equal(au.muted, false, 'direct audio audible in the background');
  assert.equal(au.paused, false);
  assert.ok(log.some(x => x[0] === 'stop' || x[0] === 'pause'));
  assert.ok(!L.ctx.thrydSound.state().yt);
  // hidden: rotations never pick YouTube
  const n = log.filter(x => x[0] === 'play').length;
  au.ev.ended(); await tick(8);
  assert.equal(log.filter(x => x[0] === 'play').length, n, 'no YouTube while hidden');
  assert.ok(talkUrls().includes(L.audioPlays[L.audioPlays.length - 1]));
});

test('v671 YouTube errors and the audio preference fall back to direct audio', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; const P = fakeYT(L.ctx, log);
  P.prototype.playVideo = function(){ log.push(['play', this.vid]); Promise.resolve().then(() => this.o.events.onError({ data: 150 })); };
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const n = L.audioPlays.length;
  L.ctx.__thrydTalkYt.next(); await tick(20);
  assert.equal(L.ctx.__thrydTalkYt.state().on, false);
  assert.ok(L.audioPlays.length > n, 'an embed error skips to a direct clip');
  assert.equal(L.ctx.__thrydTalkYt.prefer('audio'), 'audio');
  assert.equal(L.store.thryd_talk_yt, 'audio');
});


// ---------- v673: rain on a roof "fixed to perfection"
const rainYt = () => JSON.parse(fs.readFileSync(path.join(root, 'data/rain_roof_yt.json'), 'utf8')).streams;

test('v674 rain direct pool: Freesound CC0 roof-rain recordings, ZERO archive.org, bundled + CDN, verified rain only', () => {
  const pool = rainPool();
  const raw = fs.readFileSync(path.join(root, 'data/rain_roof.json'), 'utf8');
  assert.equal((raw.match(/archive\.org/gi) || []).length, 0, 'no archive.org anywhere in rain_roof.json');
  assert.ok(pool.length >= 20, 'healthy non-Archive pool: ' + pool.length);
  assert.equal(new Set(pool.map(c => c.url)).size, pool.length, 'no duplicate urls');
  assert.equal(new Set(pool.map(c => c.id)).size, pool.length, 'no duplicate ids');
  assert.ok(pool.every(c => c.id && c.title && c.place && c.creator && c.license && c.details), 'complete rows');
  assert.ok(pool.every(c => /^(https:\/\/cdn\.freesound\.org\/previews\/[\w\/-]+-hq\.mp3|assets\/rain\/[\w-]+\.mp3)$/.test(c.url)), 'only local assets/rain mp3 or cdn.freesound.org hq mp3');
  assert.ok(pool.every(c => c.license === 'CC0'), 'CC0 only');
  assert.ok(pool.every(c => c.length >= 40), 'every clip is at least 40 s');
  assert.ok(pool.every(c => c.gain >= 0.12 && c.gain <= 3.3), 'per-clip gain trim in range');
  const local = pool.filter(c => /^assets\//.test(c.url));
  assert.ok(local.length >= 6 && local.length <= 14, 'bundled clips: ' + local.length);
  let bytes = 0; for (const c of local) { const f = path.join(root, c.url); assert.ok(fs.existsSync(f), 'bundled file exists ' + c.url); bytes += fs.statSync(f).size; }
  assert.ok(bytes > 8e6 && bytes < 21e6, 'bundled rain is 8-21 MB: ' + bytes);
  assert.ok(fs.existsSync(path.join(root, 'assets/rain/README.md')), 'credits file next to the bundled clips');
  const bad = /radio|music|song|podcast|orchestra|voices|children|kids|siren|church/i;
  assert.deepEqual(pool.filter(c => bad.test(c.title)).map(c => c.id), [], 'no off-topic clips');
  assert.ok(pool.every(c => /rain|storm|shower|drizzle/i.test(c.title)), 'every title is about rain');
  assert.ok(!/archive\.org|radioaporee|aporee/i.test(extrasSrc.split('\n').filter(l => /RAIN=|rain_roof/.test(l)).join('\n')), 'rain config has no Internet Archive search');
});

test('v674 rain YouTube pool (primary channel): embed-verified rain-on-roof ambience, no music/radio/talking', () => {
  const yt = rainYt();
  assert.ok(yt.length >= 50 && yt.length <= 90, 'count ' + yt.length);
  assert.equal(new Set(yt.map(x => x.yt)).size, yt.length);
  assert.ok(yt.every(x => /^[\w-]{11}$/.test(x.yt) && x.id === 'yt_' + x.yt && x.title && x.creator && x.details === 'https://www.youtube.com/watch?v=' + x.yt));
  assert.ok(yt.every(x => /roof|shed|porch|skylight|cabin|attic/i.test(x.title)), 'every title says roof/shed/porch/skylight/cabin/attic');
  assert.deepEqual(yt.filter(x => /music|lofi|lo-fi|radio|podcast|piano|jazz|guitar|story|fire|beat/i.test(x.title)).map(x => x.yt), []);
  assert.ok(yt.some(x => x.yt === 'XBXpJOvhpZI'), 'starter XBXpJOvhpZI');
  assert.ok(new Set(yt.map(x => x.creator)).size >= 30, 'many different channels');
  for(const id of ['xU5IDxpxXdc', 'PgiqkcjxeF4']) assert.ok(!yt.some(x => x.yt === id), 'oEmbed 404: ' + id + ' is not embeddable');
});

test('v673 rain config: 5-12 min holds, 4.5 s crossfade, early crossfade, intro skip, per-clip gain', async () => {
  assert.match(extrasSrc, /const RAIN=\{[^}]*fade:4\.5[^}]*preEnd:5[^}]*intro:4[^}]*minHold:300, maxHold:720/);
  const clips = [{ id: 'r1', title: 'Rain on a tin roof', creator: 'x', license: 'CC0', url: 'https://archive.org/download/r1/a.mp3', length: 600, gain: 2, details: 'https://archive.org/details/r1' },
                 { id: 'r2', title: 'Rain on a porch roof', creator: 'y', license: 'CC0', url: 'https://archive.org/download/r2/b.mp3', length: 600, gain: 0.5, details: 'https://archive.org/details/r2' }];
  const L = loadExtras({ store: { thryd_mute: '1' }, rainClips: clips });
  await L.ctx.thrydSound.set('rain'); await tick(8);
  const a = L.audios[0];
  assert.ok(a.currentTime >= 4, 'starts past the quiet intro: ' + a.currentTime);
  const first = clips.find(c => c.url === L.audioPlays[0]);
  assert.ok(Math.abs(a.volume - 0.30 * first.gain) < 1e-9, 'volume = vol * gain (' + a.volume + ')');
  assert.equal(L.ctx.__thrydRain.state().hold, '300-720 s');
  // the next crossfade starts ~5 s before the clip ends (visible tab, rAF present)
  L.ctx.requestAnimationFrame = () => 0;
  a.duration = 600; a.currentTime = 500; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 1, 'not yet: 100 s left');
  a.currentTime = 596; a.ev.timeupdate(); await tick(8);
  assert.equal(L.audioPlays.length, 2, 'crossfade to the next clip started 4 s before the end');
  assert.notEqual(L.audioPlays[1], L.audioPlays[0]);
  a.ev.timeupdate(); await tick(4);
  assert.equal(L.audioPlays.length, 2, 'only once per clip');
  // a hidden tab never early-fades (no crossfade there); the ended handler swaps instead
  const L2 = loadExtras({ store: { thryd_mute: '1' }, rainClips: clips, hidden: true });
  await L2.ctx.thrydSound.set('rain'); await tick(8);
  const b = L2.audios[0]; b.duration = 600; b.currentTime = 597; b.ev.timeupdate(); await tick(8);
  assert.equal(L2.audioPlays.length, 1);
  b.ev.ended(); await tick(8);
  assert.equal(L2.audioPlays.length, 2, 'ended -> next clip, background audio never stops');
});

function fakeRainAC(log){
  return class AC { constructor(){ this.state = 'running'; this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; log.push(this); this.gains = []; }
    resume(){ this.state = 'running'; return Promise.resolve(); } suspend(){ this.state = 'suspended'; return Promise.resolve(); }
    createBuffer(ch, len){ const d = []; for(let i=0;i<ch;i++) d.push(new Float32Array(len)); return { getChannelData: i => d[i] }; }
    createBufferSource(){ return { loop: false, start(){}, connect(){} , buffer: null }; }
    createBiquadFilter(){ return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect(){} }; }
    createGain(){ const g = { gain: { value: 1, cancelScheduledValues(){}, setValueAtTime(v){ this.value = v; }, linearRampToValueAtTime(v, t){ g.target = v; g.ramp = t; } }, connect(){} }; this.gains.push(g); return g; } };
}

test('v673 rain cushion: generated roof rain plays only until the real recording is heard, then fades out; never in other modes; stops on off', async () => {
  const log = [];
  const L = loadExtras({ store: { thryd_mute: '1' }, AC: fakeRainAC(log) });
  await L.ctx.thrydSound.set('lofi'); await tick(4);
  assert.equal(L.ctx.__thrydRain.state().starts, 0, 'no cushion in lofi');
  await L.ctx.thrydSound.set('rain'); await tick(8);
  let st = L.ctx.__thrydRain.state();
  assert.equal(st.mode, 'rain'); assert.equal(st.built, true);
  assert.ok(st.starts >= 1 && st.level > 0, 'cushion audible while the first recording buffers: ' + JSON.stringify(st));
  const master = log[0].gains[0];
  assert.ok(master.target > 0 && master.target <= 0.3, 'respects vol: ' + master.target);
  assert.equal(L.audios[0].paused, false, 'the real clip is started at the same time');
  // the real rain is heard: the cushion fades out over ~1.5 s
  L.audios[0].ev.timeupdate(); L.ctx.__thrydRain.tick();
  assert.equal(master.target, 0); assert.equal(master.ramp, 1.5);
  assert.equal(L.ctx.__thrydRain.state().real, true);
  // all clips stall (nothing heard for > 2.2 s): the cushion comes back
  let fake = Date.now() + 5000; const RealDate = Date; L.ctx.Date = class extends RealDate { static now(){ return fake; } };
  L.ctx.__thrydRain.tick();
  assert.ok(master.target > 0, 'cushion returns when the recording goes quiet');
  // muted / off: gone
  await L.ctx.thrydSound.set('off'); await tick(4);
  assert.equal(master.target, 0);
  assert.equal(L.ctx.__thrydRain.state().want, false);
  L.ctx.__thrydRain.tick();
  assert.equal(master.target, 0);
});

test('v673 rain cushion without Web Audio, or when the context is refused, never breaks playback', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('rain'); await tick(8);
  assert.ok(rainUrls().includes(L.audioPlays[0]));
  assert.equal(L.ctx.__thrydRain.state().built, false);
});

test('v674 rain is YouTube 100% of the time while visible (first start, rotation, skip), direct clip is only a near-silent shadow, and hands back when hidden', async () => {
  for (let run = 0; run < 6; run++) {
    const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
    const log = []; fakeYT(L.ctx, log);
    await L.ctx.thrydSound.set('rain'); await tick(30);
    assert.ok(rainUrls().includes(L.audioPlays[0]), 'direct shadow clip comes from rain_roof.json');
    assert.ok(log.length >= 1, 'YouTube started straight away on the first start (run ' + run + ')');
    assert.ok(L.fetches.some(u => /rain_roof_yt\.json/.test(u)) && !L.fetches.some(u => /people_talking_yt\.json/.test(u)), 'rain loads its own YouTube list');
    const st = L.ctx.__thrydTalkYt.state();
    assert.equal(st.on, true); assert.equal(st.mode, 'rain');
    assert.ok(rainYt().some(x => x.yt === st.stream.id), 'stream comes from the rain list');
    const au = L.audios[0]; assert.equal(au.paused, false, 'shadow still playing under YouTube'); assert.notEqual(au.muted, true, 'v675: never muted'); assert.ok(au.volume > 0 && au.volume <= 0.05, 'but near-silent: ' + au.volume);
    // skip: still YouTube, never a direct clip
    const plays = L.audioPlays.length;
    for (let k = 0; k < 4; k++) { L.ctx.__thrydTalkYt.next(); await tick(30); assert.equal(L.ctx.__thrydTalkYt.state().on, true, 'skip stays on YouTube'); }
    if (run === 0) {
      L.ctx.document.hidden = true; fire(L.listeners, 'visibilitychange', {}); await tick(4);
      assert.equal(L.ctx.__thrydTalkYt.state().on, false);
      assert.equal(au.muted, false); assert.equal(au.paused, false, 'direct rain keeps playing in the background');
      L.ctx.document.hidden = false;
      await L.ctx.thrydSound.set('talking'); await tick(8);
      assert.ok(talkUrls().includes(L.audioPlays[L.audioPlays.length - 1]));
    }
  }
});

test('v674 rain with ?talkyt=0 or a failed YouTube load plays the direct Freesound clip out loud (never silent)', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:', search: '?talkyt=0' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(20);
  assert.equal(log.length, 0); assert.equal(L.audios[0].muted, false); assert.ok(rainUrls().includes(L.audioPlays[0]));
  const L2 = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' }); L2.ctx.YT = { Player: class { constructor(){ throw new Error('blocked'); } }, PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 } }; // YouTube blocked
  await L2.ctx.thrydSound.set('rain'); await tick(40);
  assert.equal(L2.audios[0].muted, false, 'YouTube unavailable -> shadow unmuted'); assert.ok(L2.audios[0].volume > 0.05, 'and audible: ' + L2.audios[0].volume);
});

test('v674 rain shuffle: Fisher-Yates deck with crypto RNG, uniform (no length bias), no repeats until the pool cycles, fresh order every start, random start offsets', async () => {
  assert.match(extrasSrc, /function shuffled\(arr\)\{ const a=arr\.slice\(\); for\(let i=a\.length-1;i>0;i--\)\{ const j=Math\.floor\(rnd\(\)\*\(i\+1\)\)/);
  assert.match(extrasSrc, /crypto\.getRandomValues/);
  assert.ok(!/\(\+c\.length\|\|120\)\/120/.test(extrasSrc), 'length-bias weighting removed');
  const clips = []; for (let i = 0; i < 12; i++) clips.push({ id: 'r' + i, title: 'Rain on a tin roof ' + i, creator: 'x', license: 'CC0', url: 'https://cdn.freesound.org/previews/1/' + i + '_1-hq.mp3', length: i === 0 ? 3000 : 70, gain: 1, details: 'https://freesound.org/x' + i });
  const orders = [];
  for (let run = 0; run < 8; run++) {
    const L = loadExtras({ store: { thryd_mute: '1' }, rainClips: clips });
    await L.ctx.thrydSound.set('rain'); await tick(8);
    for (let k = 0; k < 11; k++) { L.audios[0].ev.ended && L.audios[0].ev.ended(); await tick(6); }
    const seq = L.audioPlays.slice(0, 12);
    assert.equal(new Set(seq).size, seq.length, 'no repeat inside one deck: ' + seq.length + ' plays, ' + new Set(seq).size + ' unique');
    orders.push(seq.join(','));
  }
  assert.ok(new Set(orders).size >= 6, 'a fresh random order each start: ' + new Set(orders).size + ' distinct of 8');
  // uniform: the 3000 s clip is no more likely to lead than any other
  const firsts = {}; for (const o of orders) { const f = o.split(',')[0]; firsts[f] = (firsts[f] || 0) + 1; }
  assert.ok(Object.values(firsts).every(n => n <= 4), 'no clip dominates the first slot: ' + JSON.stringify(firsts));
  // toggling off -> rain reshuffles
  const L = loadExtras({ store: { thryd_mute: '1' }, rainClips: clips });
  await L.ctx.thrydSound.set('rain'); await tick(8); const d1 = L.ctx.__thrydRain.decks();
  await L.ctx.thrydSound.set('off'); await tick(4); await L.ctx.thrydSound.set('rain'); await tick(8);
  assert.equal(L.ctx.__thrydRain.decks().direct, 11, 'fresh full deck after off -> rain'); assert.equal(d1.direct, 11);
  // random start offsets inside the clip
  const offs = new Set();
  for (let run = 0; run < 6; run++) { const L3 = loadExtras({ store: { thryd_mute: '1' }, rainClips: [clips[0]] }); await L3.ctx.thrydSound.set('rain'); await tick(8); offs.add(Math.round(L3.audios[0].currentTime)); assert.ok(L3.audios[0].currentTime >= 4 && L3.audios[0].currentTime <= 3000 - 90); }
  assert.ok(offs.size >= 4, 'random direct start offsets: ' + [...offs]);
});

test('v674 rain YouTube shuffle: fresh deck per start, every stream once before any repeat, random seek 60 s..(duration-600 s)', async () => {
  const N = rainYt().length; const seen = [], seeks = [];
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(30);
  const picks = [L.ctx.__thrydTalkYt.state().stream.id];
  for (let k = 0; k < 20; k++) { L.ctx.__thrydTalkYt.next(); await tick(30); picks.push(L.ctx.__thrydTalkYt.state().stream.id); }
  assert.equal(new Set(picks).size, picks.length, '21 consecutive streams, none repeated: ' + picks.length);
  assert.ok(L.ctx.__thrydRain.decks().yt <= N - 20 + 1);
  assert.match(extrasSrc, /if\(mode==='rain'\)\{ if\(d>900\)\{ try\{ p\.seekTo\(60\+rnd\(\)\*\(d-600-60\), true\)/);
});

// ---------- v675: leaving the page must not stop rain (Android Chrome pauses muted / volume-0 media the moment the page is hidden)
// Model of that browser rule: on hide, any element whose effective volume is 0 (muted counts) is paused, and a script play() on it is refused.
function androidHide(L){
  L.ctx.document.hidden = true;
  for (const a of L.audios) if (!a.paused && (a.muted === true || a.volume === 0)) { a.paused = true; a.bgPaused = true; a.play = () => { const e = new Error('refused in background'); e.name = 'NotAllowedError'; return Promise.reject(e); }; }
  fire(L.listeners, 'visibilitychange', {});
}
const isLocalUrl = u => !/^https?:/i.test(u) || /^https:\/\/jdavidteki/.test(u);
const localRainPaths = () => rainPool().filter(c => /^assets\//.test(c.url)).map(c => c.url);

test('v675 root cause: the shadow under YouTube is never muted and never volume 0 (so Android cannot pause it), the first clip is a bundled same-origin one', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(40);
  assert.equal(L.ctx.__thrydTalkYt.state().on, true);
  const a = L.audios[0];
  assert.equal(a.paused, false); assert.notEqual(a.muted, true); assert.ok(a.volume >= 0.01 && a.volume <= 0.05, 'idles at 0.01: ' + a.volume);
  assert.ok(localRainPaths().some(u => L.audioPlays[0].endsWith(u)), 'first clip is bundled: ' + L.audioPlays[0]);
  // a YouTube rotation keeps it that way
  for (let k = 0; k < 3; k++) { L.ctx.__thrydTalkYt.next(); await tick(30); assert.notEqual(L.audios[0].muted, true); assert.ok(L.audios[0].volume >= 0.01); assert.equal(L.audios[0].paused, false); }
  // the speech-ducking supervisor never lifts the shadow
  assert.match(extrasSrc, /!au\.muted&&!au\._shadow\)au\.volume=speechSynthesis/);
});

test('v675 hiding the page while rain plays on YouTube: the SAME element is unmuted, playing and audible synchronously, no new Audio, no rAF, no await', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  L.ctx.requestAnimationFrame = undefined;
  await L.ctx.thrydSound.set('rain'); await tick(40);
  assert.equal(L.ctx.__thrydTalkYt.state().on, true);
  const a = L.audios[0], count = L.audios.length, plays = L.audioPlays.length;
  androidHide(L);                                  // <- nothing awaited from here on
  assert.equal(a.bgPaused, undefined, 'the Android rule found nothing to pause (never muted, never 0)');
  assert.equal(a.paused, false, 'still playing right after the hide event'); assert.equal(a.muted, false);
  assert.ok(a.volume > 0.05, 'audible: ' + a.volume);
  assert.ok(Math.abs(a.volume - 0.30 * rainPool().find(c => L.audioPlays[0].endsWith(c.url.split('/').pop())).gain) < 1e-9, 'same level as the rain heard before leaving (vol*gain)');
  assert.equal(L.audios.length, count, 'no new Audio element'); assert.equal(L.audioPlays.length, plays, 'no extra play() needed');
  assert.equal(L.ctx.__thrydTalkYt.state().on, false, 'YouTube handed back');
  assert.ok(log.some(x => x[0] === 'stop'), 'YouTube stopped');
  await tick(10); assert.equal(a.paused, false); assert.ok(a.volume > 0.05);
});

test('v675 a muted shadow (the v674 design) WOULD have been paused and refused: model sanity check', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('rain'); await tick(8);
  const a = L.audios[0]; a.muted = true; androidHide(L);
  assert.equal(a.bgPaused, true); assert.equal(a.paused, true);
});

test('v675 clip ending while hidden: next bundled clip on the same element (adoptSame), no new Audio, still audible; returning to visible: no double audio, no silence', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(40);
  const a = L.audios[0], count = L.audios.length;
  androidHide(L);
  const before = L.audioPlays.length;
  for (let k = 0; k < 4; k++) {
    a.ev.ended(); await tick(8);
    assert.equal(a.paused, false, 'ended #' + k + ' -> playing the next clip'); assert.ok(a.volume > 0.05); assert.equal(a.muted, false);
    assert.ok(localRainPaths().some(u => a.src.endsWith(u)), 'hidden playback only uses bundled same-origin clips: ' + a.src);
  }
  assert.equal(L.audios.length, count, 'same element all the way'); assert.equal(L.audioPlays.length, before + 4);
  const srcs = L.audioPlays.slice(before); assert.equal(new Set(srcs).size, 4, 'shuffled: no repeats');
  // back to the page
  L.ctx.document.hidden = false; fire(L.listeners, 'visibilitychange', {}); await tick(20);
  assert.equal(a.paused, false); assert.equal(a.muted, false); assert.ok(a.volume > 0.05, 'direct keeps playing, seamless');
  assert.equal(L.ctx.__thrydTalkYt.state().on, false, 'YouTube is not layered on top (no double audio)');
  assert.equal(L.audios.length, count);
});

test('v675 pagehide / freeze / resume: the unlocked element is kept audible and playing; a frozen mid-crossfade finishes at once', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(40);
  const a = L.audios[0];
  fire(L.listeners, 'freeze', {}); assert.equal(L.ctx.__thrydTalkYt.state().on, false); assert.ok(a.volume > 0.05); assert.equal(a.paused, false);
  // pause coming from the browser, then resume
  a.paused = true; L.ctx.document.hidden = false; fire(L.listeners, 'resume', {}); await tick(4); assert.equal(a.paused, false, 'resume restarts the element');
  a.paused = true; fire(L.listeners, 'pageshow', {}); await tick(4); assert.equal(a.paused, false);
  assert.match(extrasSrc, /addEventListener\('pagehide',\(\)=>bgKeep\('pagehide'\)/);
  assert.match(extrasSrc, /addEventListener\('freeze',\(\)=>bgKeep\('freeze'\)/);
});

test('v675 touch phones (pointer:coarse): rain is direct bundled audio only, YouTube is never started, leaving the page keeps it playing', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:', coarse: true });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('rain'); await tick(40);
  assert.equal(log.length, 0, 'no YouTube player on a phone'); assert.ok(!L.fetches.some(u => /rain_roof_yt/.test(u)));
  const a = L.audios[0];
  assert.ok(localRainPaths().some(u => a.src.endsWith(u)), 'bundled clip: ' + a.src);
  assert.equal(a.paused, false); assert.notEqual(a.muted, true); assert.ok(a.volume >= 0.01);
  for (let k = 0; k < 6; k++) { L.ctx.__thrydTalkYt.next(); await tick(30); assert.equal(log.length, 0); const cur = L.audios[L.audios.length - 1]; assert.ok(localRainPaths().some(u => L.audioPlays[L.audioPlays.length - 1].endsWith(u)), 'skip stays on bundled clips'); }
  const n = L.audios.length; androidHide(L);
  const cur = L.ctx.thrydSound.state(); assert.equal(cur.paused, false);
  assert.ok(L.audios.every(x => !x.bgPaused || x.paused), 'nothing playing was caught by the Android rule');
  assert.equal(L.audios.length, n);
  // desktop (fine pointer) still starts YouTube first
  const D = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' }); const dl = []; fakeYT(D.ctx, dl);
  await D.ctx.thrydSound.set('rain'); await tick(40); assert.ok(dl.length >= 1, 'desktop: YouTube first');
  // ?talkyt=1 forces YouTube even on a phone
  const F = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:', coarse: true, search: '?talkyt=1' }); const fl = []; fakeYT(F.ctx, fl);
  await F.ctx.thrydSound.set('rain'); await tick(40); assert.ok(fl.length >= 1);
});

test('v675 rain keeps the v674 behaviour: crypto Fisher-Yates decks, random offsets, no archive, volume never starts at exactly 0', async () => {
  assert.match(extrasSrc, /function shuffled\(arr\)/); assert.match(extrasSrc, /crypto\.getRandomValues/);
  assert.match(extrasSrc, /const QUIET=0\.01;/);
  assert.match(extrasSrc, /\(mode==='rain'\?QUIET:0\)/, 'rain fade-in starts at 0.01, not 0');
  assert.match(extrasSrc, /incoming\.volume=mode==='rain'\?QUIET:0/);
  assert.ok(!/archive\.org/.test(fs.readFileSync(path.join(root, 'data/rain_roof.json'), 'utf8')));
  const L = loadExtras({ store: { thryd_mute: '1' } }); L.ctx.requestAnimationFrame = () => 0;
  await L.ctx.thrydSound.set('rain'); await tick(8);
  assert.ok(L.audios[0].volume > 0, 'first fade-in element never sits at volume 0: ' + L.audios[0].volume);
  assert.ok(L.ctx.__thrydRain.decks().direct + L.ctx.__thrydRain.decks().local > 0);
});

test('v673 rain: background-tab safety (timer-based fades, watchdog covers rain, equal-power crossfade only for rain)', () => {
  const i = extrasSrc.indexOf('function talkFade('), j = extrasSrc.indexOf('function talkBindDead');
  assert.ok(!/requestAnimationFrame/.test(extrasSrc.slice(i, j)));
  assert.match(extrasSrc, /const ep=mode==='rain'/);
  assert.match(extrasSrc, /function wdRecover\(reason, clipSlow\)\{[^]*?isClipMode\(\)/);
  assert.match(extrasSrc, /function rcWant\(\)\{ return RAIN\.bridge&&want&&mode==='rain'&&!waitTap&&!wdUserPause; \}/);
});

// ---------- v676: clip-mode credit is the short label + emojis from the latest popped tweets
test('v676 people talking / rain credit is the short label plus tweet emojis; full credit stays in the tooltip; emojis update when a tweet pops', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const credit = lifePepu(L);
  const clip = talkPool().find(c => c.url === L.audioPlays[0]);
  assert.ok(clip.emoji, 'clip emoji');
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + clip.emoji, 'no tweets yet: the clip emoji, not only a generic fallback');
  assert.equal(credit.title, [clip.title, clip.creator, clip.license].join(' · '));
  assert.equal(credit.href, clip.details);
  // latest tweets that would pop on the projector (archive lines, in order)
  L.ctx.thrydSound.noteTweet('but y police go dey behave like tout like this na #seniorboys');
  L.ctx.thrydSound.noteTweet("it's the background music for me 🤣🤣🤣");
  L.ctx.thrydSound.noteTweet('palm wine music 3. yes yes.');
  L.ctx.thrydSound.noteTweet('the way the owners of nigeria are benefitting from the youth of nigeria not being conscious ehn. bro!');
  L.ctx.thrydSound.noteTweet('music to my ears #EndSARS #EndBadGovernanceinNIGERIA #solvingafrica');
  const em = L.ctx.thrydSound.tweetEmojis();
  assert.ok(em.length >= 3 && em.length <= 5, 'about 3–5 emojis: ' + em.join(' '));
  assert.equal(em.join(' '), '✊ 🎵 👂 🇳🇬 🧑'); // newest first, map order: EndSARS, music, ears; then nigeria, youth from the tweet before
  const marks = []; if(clip.emoji) marks.push(clip.emoji); for(const e of em) if(!marks.includes(e) && marks.length<5) marks.push(e);
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + marks.join(' '), 'clip emoji leads, then tweet emojis');
  assert.equal(credit.title, [clip.title, clip.creator, clip.license].join(' · '), 'tooltip still has the recording credit');
  assert.equal(credit.href, clip.details, 'href still points at the recording');
  // deterministic: same lines, same emojis
  const L2 = loadExtras({ store: { thryd_mute: '1' } });
  await L2.ctx.thrydSound.set('talking'); await tick(8);
  for (const line of L.ctx.thrydSound.recentTweets()) L2.ctx.thrydSound.noteTweet(line);
  assert.equal(L2.ctx.thrydSound.tweetEmojis().join(' '), em.join(' '));
  // a new pop updates the label
  L.ctx.thrydSound.noteTweet('good night, go to sleep under the rain on the roof');
  const em2 = L.ctx.thrydSound.tweetEmojis();
  assert.ok(em2.includes('🌙') && em2.includes('😴') && em2.includes('🌧️') && em2.includes('🏠'), 'new tweet leads: ' + em2.join(' '));
  assert.notEqual(em2.join(' '), em.join(' '));
  const marks2 = []; if(clip.emoji) marks2.push(clip.emoji); for(const e of em2) if(!marks2.includes(e) && marks2.length<5) marks2.push(e);
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + marks2.join(' '));
  // rain uses the same map, different label and fallback
  const R = loadExtras({ store: { thryd_mute: '1' } });
  await R.ctx.thrydSound.set('rain'); await tick(8);
  const rc = R.body.children.find(c => c.id === 'lofi_credit');
  const rclip = rainPool().find(c => c.url === R.audioPlays[0]);
  assert.equal(rc.textContent, 'rain on a roof 🌧️');
  assert.equal(rc.title, [rclip.title, rclip.creator, rclip.license].join(' · '));
  R.ctx.thrydSound.noteTweet('palm wine music 3. yes yes.');
  assert.equal(rc.textContent, 'rain on a roof 🍷 🎵');
  assert.equal(rc.title, [rclip.title, rclip.creator, rclip.license].join(' · '));
  // a tweet with no mapped words keeps the fallback
  const R2 = loadExtras({ store: { thryd_mute: '1' } });
  await R2.ctx.thrydSound.set('rain'); await tick(8);
  R2.ctx.thrydSound.noteTweet('hmm okay ehn');
  assert.equal(R2.body.children.find(c => c.id === 'lofi_credit').textContent, 'rain on a roof 🌧️');
  // lofi is untouched
  const F = loadExtras({ store: { thryd_mute: '1' } });
  await F.ctx.thrydSound.set('lofi'); await tick(8);
  const fc = F.body.children.find(c => c.id === 'lofi_credit');
  assert.match(fc.textContent, /ABM Lofi|Frekvenci|Code Radio/);
  assert.doesNotMatch(fc.textContent, /people talking|rain on a roof/);
});

// ---------- v683: people talking keeps going on next while the page is hidden (Jesuye 5 Dec 2026 1:18 AM EST)
test('v683 people talking: ended while hidden swaps src on the SAME element and play()s it synchronously; no seek, Media Session stays playing', async () => {
  assert.match(extrasSrc, /function talkAdoptSync\(/);
  assert.match(extrasSrc, /function talkEarly\(/);
  assert.match(extrasSrc, /function talkArmNext\(/);
  assert.match(extrasSrc, /if\(document\.hidden\)\{ \/\/ v683/);
  const handlers = {};
  const ms = { metadata: null, playbackState: 'none', setActionHandler(name, fn){ handlers[name] = fn; } };
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: tinyTalk(4), mediaSession: ms });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const a = L.audios[0], first = a.src, n0 = L.audios.length, plays0 = L.audioPlays.length;
  assert.equal(a.paused, false);
  assert.ok(first);
  assert.equal(typeof handlers.play, 'function');
  assert.equal(typeof handlers.pause, 'function');
  assert.equal(typeof handlers.nexttrack, 'function');
  assert.equal(ms.playbackState, 'playing');
  androidHide(L);
  assert.equal(a.paused, false, 'the current clip keeps playing in the background');
  assert.equal(a.muted, false); assert.ok(a.volume > 0.05);
  a.ev.ended();
  assert.equal(a.paused, false, 'play() ran inside the ended handler, not in a later then()');
  assert.notEqual(a.src, first, 'src swapped to the next clip');
  assert.ok(/^https:\/\/example\.com\/crowd-/.test(a.src));
  assert.equal(L.audioPlays.length, plays0 + 1);
  assert.equal(L.audioPlays[L.audioPlays.length - 1], a.src);
  assert.equal(a.currentTime, 0, 'hidden handoff starts at 0, no random in-point seek');
  assert.equal(a.muted, false); assert.ok(a.volume > 0.05, 'full bed volume, not a quiet second element: ' + a.volume);
  assert.equal(L.audios[0], a, 'same persistent element');
  assert.equal(L.audios.length, n0, 'no new Audio element while hidden');
  assert.ok(L.audios.every(x => x === a || x.paused || !x.src), 'no second element playing in the background');
  assert.equal(ms.playbackState, 'playing', 'Media Session stays playing through the handoff');
  assert.ok(ms.metadata && /^Clip /.test(ms.metadata.title), ms.metadata && ms.metadata.title);
  // ended again still stays on this element
  const second = a.src;
  a.ev.ended();
  assert.equal(a.paused, false);
  assert.notEqual(a.src, second);
  assert.equal(L.audioPlays.length, plays0 + 2);
  assert.equal(L.audios[0], a);
  assert.equal(L.audios.length, n0);
  // coming back does not start another copy
  L.ctx.document.hidden = false; fire(L.listeners, 'visibilitychange', {}); await tick(8);
  assert.equal(a.paused, false);
  assert.equal(L.audioPlays.length, plays0 + 2, 'returning to the page does not double-play');
});

test('v683/v686 people talking: a last timeupdate while hidden keeps the playing clip (it loops), no swap and no network gap', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: tinyTalk(4) });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const a = L.audios[0], first = a.src, n0 = L.audios.length, plays0 = L.audioPlays.length;
  androidHide(L);
  a.duration = 180; a.currentTime = 179.4;
  a.ev.timeupdate();
  assert.equal(a.paused, false);
  assert.equal(a.src, first, 'a hidden page never swaps clips on its own');
  assert.equal(a.loop, true, 'the clip loops while hidden');
  assert.equal(L.audioPlays.length, plays0);
  assert.equal(L.audios.length, n0, 'no new Audio while hidden');
  assert.ok(a.volume > 0.05); assert.equal(a.muted, false);
});

// ---------- v686: leaving the screen must not stop people talking (Jesuye 5 Dec 2026 2:43 AM EST)
test('v686 people talking: hiding the page does not pause talking; it keeps the same clip on a loop, never mutes, and is back to normal on return', async () => {
  assert.match(extrasSrc, /function talkLoopHidden\(/);
  const handlers = {};
  const ms = { metadata: null, playbackState: 'none', setActionHandler(name, fn){ handlers[name] = fn; } };
  const L = loadExtras({ store: { thryd_mute: '1' }, talkClips: tinyTalk(4), mediaSession: ms });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const a = L.audios[0], first = a.src, n0 = L.audios.length;
  assert.equal(a.paused, false); assert.equal(a.loop, false, 'visible: no loop');
  for (const ev of ['tab', 'pagehide', 'freeze']) {
    if (ev === 'tab') androidHide(L); else fire(L.listeners, ev, {});
    assert.equal(a.paused, false, ev + ': talking is not paused'); assert.equal(a.muted, false); assert.ok(a.volume > 0.05);
    assert.equal(a.loop, true, ev + ': loops so nothing has to load in the background');
    assert.equal(a.src, first);
    assert.equal(ms.playbackState, 'playing');
  }
  assert.equal(L.audios.length, n0);
  // the 60-120 s hold timer firing while hidden must not swap the clip
  const plays0 = L.audioPlays.length;
  a.currentTime = (a.currentTime || 0) + 5; L.flushTimers(130000); await tick(8);
  assert.equal(a.src, first, 'hold timer while hidden keeps the clip'); assert.equal(a.paused, false); assert.equal(L.audioPlays.length, plays0);
  assert.equal(L.audios.length, n0);
  // media-key next while hidden still swaps on the same element and keeps looping
  handlers.nexttrack(); await tick(8);
  assert.notEqual(a.src, first); assert.equal(a.paused, false); assert.equal(a.loop, true); assert.equal(L.audios.length, n0);
  // coming back: normal playback (no loop), still playing
  L.ctx.document.hidden = false; fire(L.listeners, 'visibilitychange', {}); await tick(8);
  assert.equal(a.loop, false); assert.equal(a.paused, false);
});

test('v686 people talking on a touch phone never uses a YouTube iframe (a backgrounded phone cannot keep it alive); ?talkyt=1 still allows it', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:', coarse: true }); const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('talking'); await tick(8);
  for (let i = 0; i < 6; i++) { L.ctx.__thrydTalkYt.next(); await tick(8); }
  assert.equal(L.ctx.__thrydTalkYt.state().on, false); assert.equal(log.length, 0, 'no YouTube player calls on a phone');
  assert.equal(L.audios[0].paused, false);
  const F = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:', coarse: true, search: '?talkyt=1' }); const fl = []; fakeYT(F.ctx, fl);
  await F.ctx.thrydSound.set('talking'); await tick(8); F.ctx.__thrydTalkYt.next(); await tick(20);
  assert.ok(fl.length > 0, '?talkyt=1 opts in');
});

test('v683 people talking: while hidden, next never starts YouTube or a second element; it stays on the direct-audio pool', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' }, protocol: 'https:' });
  const log = []; fakeYT(L.ctx, log);
  await L.ctx.thrydSound.set('talking'); await tick(8);
  assert.ok(L.ctx.__thrydTalkYt.next(), 'helper forces a YouTube stream while visible');
  await tick(20);
  assert.equal(L.ctx.__thrydTalkYt.state().on, true);
  const a = L.audios[0], n0 = L.audios.length, plays0 = L.audioPlays.length;
  androidHide(L);
  assert.equal(L.ctx.__thrydTalkYt.state().on, false, 'YouTube is handed off on hide');
  assert.equal(a.paused, false); assert.equal(a.muted, false);
  const logAfterHide = log.length;
  a.ev.ended();
  assert.equal(a.paused, false);
  assert.ok(/^https:\/\//.test(a.src), 'next is direct audio: ' + a.src);
  assert.ok(!/\byt=/.test(a.src));
  assert.equal(L.ctx.__thrydTalkYt.state().on, false, 'hidden next never restarts YouTube');
  assert.equal(log.filter((x, i) => i >= 0 && (x[0] === 'new' || x[0] === 'play')).length, log.filter(x => x[0] === 'new' || x[0] === 'play').length);
  assert.equal(log.length, logAfterHide, 'no further YouTube player calls after the hidden ended handoff');
  assert.equal(L.audios[0], a);
  assert.equal(L.audios.length, n0, 'no new Audio while hidden');
  assert.ok(L.audioPlays.length > plays0);
  assert.equal(L.audioPlays[L.audioPlays.length - 1], a.src);
});

// ---------- v684: every people-talking clip shows its emoji (Jesuye 5 Dec 2026 1:44 AM EST)
test('v684 people talking: the now-playing badge shows the clip emoji, and a hidden next still shows the new clip emoji when the page comes back', async () => {
  assert.match(extrasSrc, /function clipEmoji\(/);
  assert.match(extrasSrc, /function creditMarks\(/);
  assert.match(extrasSrc, /setCredit after muted=false/);
  const handlers = {};
  const ms = { metadata: null, playbackState: 'none', setActionHandler(name, fn){ handlers[name] = fn; } };
  const L = loadExtras({ store: { thryd_mute: '1' }, mediaSession: ms });
  await L.ctx.thrydSound.set('talking'); await tick(8);
  const credit = lifePepu(L);
  const first = talkPool().find(c => c.url === L.audios[0].src);
  assert.ok(first && first.emoji);
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + first.emoji);
  assert.ok(credit, 'badge is visible while talking plays');
  assert.ok(ms.metadata && String(ms.metadata.title).startsWith(first.emoji), 'Media Session title leads with the clip emoji: ' + (ms.metadata && ms.metadata.title));
  androidHide(L);
  L.audios[0].ev.ended();
  const second = talkPool().find(c => c.url === L.audios[0].src);
  assert.ok(second && second.emoji);
  assert.notEqual(second.id, first.id);
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + second.emoji, 'hidden handoff updates the badge');
  L.ctx.document.hidden = false; fire(L.listeners, 'visibilitychange', {}); await tick(8);
  assert.equal(credit.textContent, LIFE_PEPU + ' ' + second.emoji, 'coming back still shows the new clip emoji');
  assert.ok(ms.metadata && String(ms.metadata.title).startsWith(second.emoji));
});
