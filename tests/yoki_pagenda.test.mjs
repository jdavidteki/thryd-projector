// v726 yoki pagendas: screen-wide idea harvester, 6-song sets drawn out of the crypto Fisher–Yates bag, ?pagenda=0 off switch
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import test from 'node:test';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(root, 'assets/yoki_dj.js'), 'utf8');

const WORDS = ['gate', 'phone', 'fire', 'rain', 'cake', 'rider', 'envelope', 'church', 'money', 'dance', 'wedding', 'market', 'river', 'mother', 'stairs'];
const catalog = Array.from({length: 30}, (_, i) => {
  const w = WORDS[i % WORDS.length];
  return {id: 's' + i, t: 'Song ' + i, a: 'Artist ' + i, k: {[w]: 1, filler: 0.2}, all: ['I see the ' + w + ' tonight', 'na na na']};
});
const el = (text, w = 100) => ({innerText: text, getBoundingClientRect: () => ({width: w, height: 20})});
const SCREEN = {
  '#livecards .sc': [el('A delivery rider pulls up behind the car holding a flat envelope and a cake'), el('Rain on the zinc roof')],
  '#storycard': [el('📐 the story · j68 the wedding at the church')],
  '#code': [el('titi.call(phone) // titi answers the phone on the stairs\nkunle.light(fire) // the fire catches')],
  '#ents': [el('Kunle\nmother at table')],
  '#map': [el('📍☀️ MARKET\n📍 river bank')],
  '#moodstream': [el('🙂 💃 🥰')],
  '#crawl': [el('hidden one', 0)],
};
function load({search = '', screen = SCREEN} = {}){
  const store = {}, sess = {}, body = {children: [], appendChild(c){ this.children.push(c); return c; }};
  const doc = {body, hidden: false,
    createElement: () => ({style: {}, textContent: '', title: '', id: '', appendChild(){}, getBoundingClientRect: () => ({bottom: 120, height: 30})}),
    querySelectorAll: sel => sel.split(/\s*,\s*/).flatMap(s => screen[s] || [])};
  const ctx = {URLSearchParams, Date, Math, JSON, Promise, Set, Map, Array, String, Number, Object, Error, Float32Array, atob,
    Uint32Array, crypto, location: {search}, setInterval(){ return 0; }, clearInterval(){}, setTimeout(){ return 0; }, clearTimeout(){},
    requestAnimationFrame(f){ f(); },
    localStorage: {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }},
    sessionStorage: {getItem: k => sess[k] ?? null, setItem: (k, v) => { sess[k] = String(v); }, removeItem: k => { delete sess[k]; }},
    document: doc,
    fetch: async (u) => { const v = String(u).startsWith('data/yoki_songs.json') ? {songs: catalog} : null; return {ok: !!v, json: async () => v}; }};
  ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  return {DJ: ctx.thrydYokiDJ, body, store, sess};
}

test('harvester pools ideas from every screen part, tagged with their source, skipping hidden parts', () => {
  const {DJ} = load();
  const pool = DJ.harvest();
  const srcs = new Set(pool.map(p => p.src));
  for(const s of ['live views', 'story card', 'world code', 'stage people', 'stage places', 'mood stream']) assert.ok(srcs.has(s), s);
  assert.ok(!srcs.has('news crawl'), 'zero-size element is not on screen');
  assert.ok(pool.find(p => p.src === 'mood stream').words.includes('dance'), 'emoji become mood words');
  assert.ok(pool.every(p => p.text && p.words.length));
});

test('the optional pagenda builder still makes 6 songs from at least 3 screen parts', async () => {
  const {DJ} = load();
  const p = await DJ.buildPagenda(() => true);
  assert.equal(p.tracks.length, 6);
  assert.ok(p.sources.length >= 3, 'sources: ' + p.sources);
  for(const t of p.tracks.filter(t => t.src !== 'shuffle bag')){ const s = catalog.find(c => c.id === t.id); assert.equal(t.term, Object.keys(s.k)[0], t.idea + ' ~ ' + s.t); assert.match(t.line, new RegExp(t.term)); }
  assert.match(p.title, /\w+, \w+ & \w+/);
});

test('default playback no longer plays prebuilt pagenda sets', async () => {
  for(const search of ['', '?mode=live&pagenda=0']){
    const {DJ} = load({search});
    const ids = [];
    for(let i = 0; i < 20; i++){ const r = await DJ.next(() => true); ids.push(r.id); assert.notEqual(DJ.mode, 'pagenda'); }
    assert.equal(new Set(ids).size, ids.length);
  }
  const bare = load({screen: {'#storycard': [el('zzz qqq')]}});
  await bare.DJ.next(() => true);
  assert.equal(bare.DJ.mode, 'shuffle');
});
