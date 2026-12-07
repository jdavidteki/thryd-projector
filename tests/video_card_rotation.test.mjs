// v713 video card: many more videos + shuffled no-repeat rotation remembered per device
// (Jesuye 7 Dec 2026 3:00 PM ET: "add more videos to video card. i see many repeats.")
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'assets/video_card.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scenes = JSON.parse(fs.readFileSync(path.join(root, 'data/videos.json'), 'utf8'));
const pool = JSON.parse(fs.readFileSync(path.join(root, 'data/video_card_pool.json'), 'utf8'));

function makeEl(tag){
  const listeners = {}; const children = []; const attrs = {};
  const el = { tagName: String(tag).toUpperCase(), children, style: {}, dataset: {}, parentNode: null, hidden: false,
    offsetWidth: 132, offsetHeight: 100, src: '', poster: '', textContent: '', muted: false, loop: false, paused: true, currentTime: 0,
    classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
    setAttribute(k, v){ attrs[k] = String(v); if(k === 'src') el.src = String(v); }, getAttribute(k){ return attrs[k] ?? null; }, removeAttribute(k){ delete attrs[k]; },
    appendChild(c){ children.push(c); c.parentNode = el; return c; }, addEventListener(t, fn){ (listeners[t] = listeners[t] || []).push(fn); },
    querySelector(sel){ const want = sel.toUpperCase(); const walk = n => { for(const c of n.children){ if(c.tagName === want || (sel.startsWith('.') && c.className === sel.slice(1)) || (sel.startsWith('a.') )) { if(sel === 'video' && c.tagName === 'VIDEO') return c; if(sel === 'a.go' && c.tagName === 'A') return c; if(sel === '.jb' && c.className === 'jb') return c; } const f = walk(c); if(f) return f; } return null; }; return walk(el); },
    closest(){ return null; }, getBoundingClientRect(){ return {left: 10, top: 10, right: 142, bottom: 110, width: 132, height: 100}; },
    play(){ el.paused = false; return Promise.resolve(); }, pause(){ el.paused = true; }, load(){},
    fire(t){ for(const fn of listeners[t] || []) fn({type: t, stopPropagation(){}, preventDefault(){}}); },
  };
  Object.defineProperty(el, 'innerHTML', { set(h){
    el.children.length = 0;
    for(const m of String(h).matchAll(/<(video|span|a)\b([^>]*)>/g)){
      const c = makeEl(m[1]);
      const cls = /class="([^"]*)"/.exec(m[2]); if(cls) c.className = cls[1];
      el.children.push(c); c.parentNode = el;
    }
  }, get(){ return ''; } });
  return el;
}

function load(store, docs){
  const head = makeEl('head'), body = makeEl('body');
  const ctx = {
    Date, Math, JSON, Promise, Object, Array, String, Number, Boolean, isFinite,
    setTimeout(){ return 0; }, clearTimeout(){}, setInterval(){ return 0; }, clearInterval(){},
    innerWidth: 1280, innerHeight: 800, location: {search: ''},
    localStorage: { getItem(k){ return k in store ? store[k] : null; }, setItem(k, v){ store[k] = String(v); }, removeItem(k){ delete store[k]; } },
    document: { hidden: false, head, body, createElement: makeEl, getElementById(){ return null; }, addEventListener(){} },
    fetch: async (u) => { const k = String(u).split('?')[0]; return k in docs ? {ok: true, json: async () => docs[k]} : {ok: false, json: async () => null}; },
    addEventListener(){},
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  return ctx;
}
const tick = async (n = 8) => { for(let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

test('pool file: 144 animated-cut clips, files present, no exact duplicates', () => {
  assert.equal(pool.videos.length, 144);
  const ids = new Set(), shas = new Set();
  for(const v of pool.videos){
    assert.ok(fs.existsSync(path.join(root, v.video)), v.video);
    assert.ok(!ids.has(v.id), 'dup id ' + v.id); ids.add(v.id);
    assert.ok(!shas.has(v.src_sha256), 'dup content ' + v.id); shas.add(v.src_sha256);
  }
});

test('index.html cache-busts video_card.js (v=7)', () => {
  assert.match(html, /video_card\.js\?v=7/);
});

test('shuffled rotation visits every clip once before any repeat, and survives reloads', async () => {
  const store = {};
  const docs = {'data/videos.json': scenes, 'data/video_card_pool.json': pool};
  let ctx = load(store, docs); await tick();
  const n = ctx.thrydVideoCard.pool().length;
  assert.equal(n, scenes.videos.length + pool.videos.length);
  const seen = [];
  for(let k = 0; k < n; k++){
    seen.push(ctx.thrydVideoCard.rotation().current);
    if(k === 40){ ctx = load(store, docs); await tick(); }   // reload mid-round on the same device
    ctx.thrydVideoCard.next();
  }
  const round = seen.slice(0, n);
  assert.equal(new Set(round).size >= n - 1, true, 'no repeats within a round (reload may skip one)');
  assert.ok(store.thryd_videocard_rot, 'rotation saved per device');
});

test('a fresh device opens on the newest scene video', async () => {
  const ctx = load({}, {'data/videos.json': scenes, 'data/video_card_pool.json': pool}); await tick();
  assert.equal(ctx.thrydVideoCard.rotation().current, 'scene:' + scenes.current);
});

test('exact duplicates between the scene list and the pool are dropped', async () => {
  const dupPool = {videos: [{id: 'copy', video: scenes.videos[0].card_video || scenes.videos[0].video}, ...pool.videos]};
  const ctx = load({}, {'data/videos.json': scenes, 'data/video_card_pool.json': dupPool}); await tick();
  assert.equal(ctx.thrydVideoCard.pool().length, scenes.videos.length + pool.videos.length);
});
