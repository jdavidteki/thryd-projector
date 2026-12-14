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

test('a pagenda is 6 songs matched to ideas from at least 3 screen parts, with a title from those ideas', async () => {
  const {DJ, store} = load();
  const r = await DJ.next(() => true);
  assert.equal(r.why.src, 'pagenda');
  const p = DJ.pagenda();
  assert.equal(p.tracks.length, 6);
  assert.ok(p.sources.length >= 3, 'sources: ' + p.sources);
  for(const t of p.tracks.filter(t => t.src !== 'shuffle bag')){ const s = catalog.find(c => c.id === t.id); assert.equal(t.term, Object.keys(s.k)[0], t.idea + ' ~ ' + s.t); assert.match(t.line, new RegExp(t.term)); }
  assert.match(p.title, /\w+, \w+ & \w+/);
  const bag = JSON.parse(store.thryd_yoki_bag).bag;
  for(const t of p.tracks) assert.ok(!bag.includes(t.id), 'pagenda songs are taken out of the bag');
  assert.equal(DJ.mode, 'pagenda');
});

test('bag fairness: no song repeats until the bag empties and refills, pagendas or not', async () => {
  const {DJ, store} = load();
  const ids = [];
  for(let i = 0; i < catalog.length; i++) ids.push((await DJ.next(() => true)).id);
  assert.equal(new Set(ids).size, catalog.length, 'first 30 picks are all different');
  // over three more laps: a song can only come back after a refill that happened since it last played
  const lastAt = new Map(), refills = []; let prev = JSON.parse(store.thryd_yoki_bag).bag.length;
  for(let i = 0; i < catalog.length * 3; i++){
    const id = (await DJ.next(() => true)).id;
    const n = JSON.parse(store.thryd_yoki_bag).bag.length; if(n > prev) refills.push(i); prev = n;
    if(lastAt.has(id)) assert.ok(refills.some(r => r > lastAt.get(id)), id + ' repeated at ' + i + ' without a refill since ' + lastAt.get(id));
    assert.ok(!JSON.parse(store.thryd_yoki_bag).bag.includes(id), 'a played song is never still in the bag');
    lastAt.set(id, i);
  }
  assert.ok(refills.length >= 2);
  assert.ok((DJ.pagendas || 0) >= 2);
});

test('the panel shows the pagenda title and each track\'s screen part under the why pill', async () => {
  const {DJ, body} = load();
  const r = await DJ.next(() => true);
  DJ.showWhy(r.why);
  const pill = body.children.find(n => n.id === 'yoki_why');
  assert.match(pill.textContent, /▤ /);
  const panel = body.children.find(n => n.id === 'yoki_pagenda');
  assert.ok(panel, 'panel mounted');
  assert.match(panel.textContent, /^▤ pagenda · /);
  assert.match(panel.textContent, /▸ 1\. Song \d+ — Artist \d+  ·  [a-z ]+: “/);
  assert.match(panel.style.cssText, /top:126px/);
  DJ.hideWhy(); assert.equal(panel.style.opacity, '0');
});

test('?pagenda=0 switches it off, and too few matching ideas falls back to the pulse / shuffle', async () => {
  const off = load({search: '?mode=live&pagenda=0'});
  const r = await off.DJ.next(() => true);
  assert.notEqual(r.why && r.why.src, 'pagenda'); assert.equal(off.DJ.pagendaOn, false);
  const bare = load({screen: {'#storycard': [el('zzz qqq')]}});
  const r2 = await bare.DJ.next(() => true);
  assert.notEqual(r2.why && r2.why.src, 'pagenda'); assert.equal(bare.DJ.mode, 'shuffle');
});
