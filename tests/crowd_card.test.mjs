// v691 crowd card: no visible text, muted public-crowd loop, Commons clips only, Fisher-Yates shuffle, light place nudge, no secrets
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
const onMedia = f => /^https:\/\/jdavidteki\.github\.io\/thryd-media\//.test(f || ''); // media moved to jdavidteki/thryd-media (Pages 1 GB limit)

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'assets/crowd_card.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const doc = JSON.parse(fs.readFileSync(path.join(root, 'crowd/crowd.json'), 'utf8'));
const OK_LIC = /^(CC0|Public domain|CC BY(-SA)? \d\.\d( [a-z]{2})?)$/i;

function mkEl(tag){
  const l = {}, attrs = {}, cls = new Set(), style = {};
  const el = {
    tagName: String(tag).toUpperCase(), style, dataset: {}, children: [], parentNode: null, _l: l, attrs,
    offsetWidth: 132, offsetHeight: 100, offsetLeft: 0, offsetTop: 0, offsetParent: {}, hidden: false, id: '', title: '', href: '', poster: '', src: '', textContent: '',
    muted: false, defaultMuted: false, volume: 1, loop: false, autoplay: false, controls: false, playsInline: false, preload: '', paused: true, currentTime: 0, currentSrc: '', readyState: 0,
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    setAttribute(k, v){ attrs[k] = String(v); if(k === 'id') el.id = v; if(k === 'title') el.title = v; },
    removeAttribute(k){ delete attrs[k]; if(k === 'src') el.src = ''; },
    getAttribute(k){ return attrs[k] ?? null; },
    appendChild(c){ el.children.push(c); c.parentNode = el; return c; },
    addEventListener(t, f){ (l[t] = l[t] || []).push(f); },
    getBoundingClientRect(){ return {left: 4, top: 4, right: 136, bottom: 104, width: 132, height: 100}; },
    closest(){ return null; }, setPointerCapture(){}, releasePointerCapture(){},
    play(){ el.paused = false; return Promise.resolve(); }, pause(){ el.paused = true; }, load(){},
    fire(t, ev){ for(const f of (l[t] || [])) f(Object.assign({stopPropagation(){}, preventDefault(){}}, ev || {})); },
  };
  if(tag === 'div'){
    const kids = {video: mkEl('video')};
    Object.defineProperty(el, 'innerHTML', { get(){ return el._html || ''; }, set(h){ el._html = h; el._kids = kids; } });
    el.querySelector = s => kids[s] || null;
    el.querySelectorAll = s => kids[s] ? [kids[s]] : [];
  }
  return el;
}

async function load({place = 'Victoria Island', search = '', reduce = false, hidden = false} = {}){
  const timers = [], store = {};
  const head = mkEl('head'), body = mkEl('body');
  const docL = {};
  const ctx = {
    Date, Math, JSON, Promise, Object, Array, String, Number, Boolean, Error, isFinite, RegExp, encodeURIComponent, decodeURIComponent,
    setTimeout(fn, ms){ timers.push({fn, ms}); return timers.length; }, clearTimeout(){}, setInterval(){ return 0; }, clearInterval(){},
    innerWidth: 800, innerHeight: 600, location: { search },
    matchMedia: () => ({ matches: reduce }),
    localStorage: { getItem: k => store[k] ?? null, setItem(k, v){ store[k] = String(v); }, removeItem(k){ delete store[k]; } },
    document: { hidden, get head(){ return head; }, get body(){ return body; }, createElement: mkEl,
      getElementById(){ return null; }, addEventListener(t, f){ (docL[t] = docL[t] || []).push(f); } },
    fetch: async u => {
      u = String(u);
      if(u.startsWith('crowd/crowd.json')) return {ok: true, json: async () => doc};
      if(u.startsWith('data/live_time.json')) return {ok: true, json: async () => ({place})};
      return {ok: false, json: async () => null};
    },
    addEventListener(){}, IntersectionObserver: function(){ return {observe(){}}; },
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  const boot = timers.find(t => t.ms === 900);
  if(boot){ boot.fn(); for(let i = 0; i < 20; i++) await Promise.resolve(); await new Promise(r => setImmediate(r)); }
  const card = ctx.window.thrydCrowdCard;
  return {ctx, card, body, timers, docL};
}

test('pool: 30+ clips, every clip is a real file, an h264 mp4 with a poster, a Commons source and a free licence', () => {
  assert.ok(doc.clips.length >= 30, 'pool size ' + doc.clips.length);
  const ids = new Set();
  for(const c of doc.clips){
    assert.ok(!ids.has(c.id), 'unique id ' + c.id); ids.add(c.id);
    assert.ok(onMedia(c.file) || fs.existsSync(path.join(root, c.file)), c.file);
    assert.ok(onMedia(c.poster) || fs.existsSync(path.join(root, c.poster)), c.poster);
    if(!onMedia(c.file)) assert.ok(fs.statSync(path.join(root, c.file)).size > 20000, 'not empty ' + c.file);
    assert.match(c.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    assert.match(c.license, OK_LIC, c.id + ' licence ' + c.license);
    assert.ok(c.artist && c.artist.length > 1, 'author credit ' + c.id);
    assert.ok(Array.isArray(c.tags) && c.tags.length, 'tags ' + c.id);
    if(!onMedia(c.file)){ const head = fs.readFileSync(path.join(root, c.file)).subarray(0, 32).toString('latin1');
    assert.match(head, /ftyp/, 'mp4 container ' + c.id); }
  }
  const tags = new Set(doc.clips.flatMap(c => c.tags));
  for(const t of ['lagos', 'club', 'beach', 'market', 'street']) assert.ok(tags.has(t), 'has ' + t + ' clips');
  const page = fs.readFileSync(path.join(root, 'crowd/index.html'), 'utf8');
  for(const c of doc.clips) assert.ok(page.includes('id="' + c.id + '"'), 'credits entry ' + c.id);
});

test('clips carry no audio track (mp4 has a single video track)', () => {
  for(const c of doc.clips){
    if(onMedia(c.file)) continue;
    const buf = fs.readFileSync(path.join(root, c.file));
    assert.ok(!buf.includes(Buffer.from('soun')), 'no sound handler in ' + c.id);
  }
});

const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
test('source: always muted, no controls, no unmute, no volume control, no secrets, no YouTube', () => {
  assert.match(src, /<video muted autoplay loop playsinline/);
  assert.doesNotMatch(code, /muted\s*=\s*false/);
  assert.doesNotMatch(code, /controls\s*=\s*true|setAttribute\('controls'/);
  assert.doesNotMatch(code, /volume\s*=\s*(?!0\b)[0-9.]+/);
  assert.doesNotMatch(code, /youtube|youtu\.be|googleapis|api[_-]?key|apikey|secret|token|pexels|pixabay/i);
  assert.match(src, /addEventListener\('volumechange'/);
  assert.match(html, /'crowd_card\.js\?v=3'/);
  assert.match(html, /var VER=691,/);
});

test('card boots with a muted looping clip and no visible text or credits link', async () => {
  const {card, body} = await load();
  const v = card.video();
  assert.equal(v.muted, true); assert.equal(v.volume, 0); assert.equal(v.loop, true); assert.equal(v.autoplay, true); assert.equal(v.controls, false);
  assert.match(v.src, /^(https:\/\/jdavidteki\.github\.io\/thryd-media\/)?crowd\/media\/.+\.mp4$/);
  assert.equal(v.caption, undefined); assert.equal(v.credit, undefined);
  assert.equal(card.el.hidden, false); assert.equal(card.el.id, 'crowdcard');
  assert.ok(body.children.includes(card.el));
  const htmlInner = card.el.innerHTML;
  assert.match(htmlInner, /<video muted autoplay loop playsinline/);
  assert.doesNotMatch(htmlInner, /credits|👥|licence|license|Wikimedia|CC BY|crowd\//i);
  assert.equal(card.el.querySelector('.go'), null);
  assert.equal(card.el.querySelector('.jb'), null);
  assert.equal(card.el.querySelector('.oc'), null);
  assert.equal(card.el.title, '');
  assert.doesNotMatch(code, /credits ↗|class="go"|class="jb"|class="oc"|class="sl"/);
  assert.doesNotMatch(code, /href=BASE|crowd\/index|crowd\/#/);
  assert.ok(fs.existsSync(path.join(root, 'crowd/index.html')), 'attribution page is kept');
});

test('anything that tries to unmute is re-muted', async () => {
  const {card} = await load();
  const vid = card.el.querySelector('video');
  vid.muted = false; vid.volume = 0.8; vid.fire('volumechange');
  assert.equal(vid.muted, true); assert.equal(vid.volume, 0);
});

test('place tags: Lagos, club, beach, market, station, generic', async () => {
  const {card} = await load();
  const t = p => card.tagsFor(p);
  assert.ok(t('Victoria Island').includes('lagos'));
  assert.ok(t('Ikorodu Town Hall').includes('lagos'));
  assert.ok(t('Quilox, Victoria Island').includes('club') && t('Quilox, Victoria Island').includes('lagos'));
  assert.ok(t('Ibiza beach club').includes('beach'));
  assert.ok(t('Elegushi beach').includes('beach'));
  assert.ok(t('Balogun market').includes('market'));
  assert.ok(t('Ojota bus stop').includes('station'));
  assert.equal(t('at home').length, 0);
});

test('Fisher-Yates: a fresh order on each load, no repeats until the pool is exhausted, then reshuffle without repeating the last clip', async () => {
  const a = await load();
  const b = await load();
  const orderA = a.card.order();
  const orderB = b.card.order();
  assert.equal(orderA.length, a.card.pool().length);
  assert.equal(new Set(orderA).size, orderA.length, 'first cycle is a permutation');
  assert.notDeepEqual(orderA, orderB, 'two loads shuffle differently');
  const seen = new Set();
  seen.add(a.card.video().clip);
  const n = a.card.pool().length;
  for(let i = 1; i < n; i++){
    a.card.next();
    const id = a.card.video().clip;
    assert.ok(!seen.has(id), 'repeat before the pool was exhausted: ' + id);
    seen.add(id);
  }
  assert.equal(seen.size, n);
  const last = a.card.video().clip;
  a.card.next();
  const firstOfNext = a.card.video().clip;
  assert.notEqual(firstOfNext, last, 'reshuffle must not start with the last clip');
  assert.ok(a.card.pool().some(c => c.id === firstOfNext));
});

test('shuffle does not repeat a clip straight away, even across a reshuffle', async () => {
  const {card} = await load();
  let prev = card.video().src, repeats = 0;
  const n = card.pool().length * 2 + 5;
  for(let i = 0; i < n; i++){ card.next(); const s = card.video().src; if(s === prev) repeats++; prev = s; }
  assert.equal(repeats, 0);
});

test('rotation: an error, ended, or two loops move to the next clip', async () => {
  const {card} = await load();
  const vid = card.el.querySelector('video');
  let s = card.video().src;
  vid.fire('error'); assert.notEqual(card.video().src, s); s = card.video().src;
  vid.fire('ended'); assert.notEqual(card.video().src, s); s = card.video().src;
  vid.currentTime = 11; vid.fire('timeupdate'); vid.currentTime = 0.2; vid.fire('timeupdate');
  assert.equal(card.video().src, s, 'one loop keeps the clip');
  vid.currentTime = 11; vid.fire('timeupdate'); vid.currentTime = 0.2; vid.fire('timeupdate');
  assert.notEqual(card.video().src, s, 'second loop moves on');
});

test('reduced motion: a still poster only, no playback', async () => {
  const {card} = await load({reduce: true});
  const v = card.video();
  assert.equal(v.reduced, true); assert.equal(v.src, ''); assert.match(v.poster, /^(https:\/\/jdavidteki\.github\.io\/thryd-media\/)?crowd\/media\/.+\.jpg$/);
  assert.equal(v.autoplay, false); assert.equal(v.paused, true);
});

test('?crowd=0 turns the card off; ?crowd=beach and setPlace still set the place used for the light nudge', async () => {
  const off = await load({search: '?crowd=0'});
  assert.equal(off.card, undefined);
  const b = await load({search: '?crowd=beach'});
  assert.ok(b.card.tagsFor('beach').includes('beach'));
  assert.ok(b.card.order().length > 0);
  const first = b.card.video().clip;
  b.card.setPlace('Elegushi beach');
  assert.notEqual(b.card.video().clip, first);
  assert.ok(b.card.tagsFor('Elegushi beach').includes('beach'));
});
