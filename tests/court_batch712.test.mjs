import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rd = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const js = rd('assets/job_card.js');

// pull the v712 court block (state helpers through courtPick) into a sandbox with a fake clock, storage and post()
function slice(fromMark, toMark){
  const a = js.indexOf(fromMark), b = js.indexOf(toMark, a);
  assert.ok(a >= 0 && b > a, fromMark);
  return js.slice(a, b);
}
function harness(){
  const store = {};
  const posts = [];
  const timers = [];
  let now = 1_000_000;
  const ctx = {
    console, JSON, Math, Date: class extends Date { static now(){ return now; } },
    localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }},
    setTimeout: (fn, ms) => { const t = {fn, at: now + ms}; timers.push(t); return t; },
    clearTimeout: t => { const i = timers.indexOf(t); if(i >= 0) timers.splice(i, 1); },
    Promise,
    document: {addEventListener(){}},
    window: {addEventListener(){}},
  };
  vm.createContext(ctx);
  const code = `
    const COURT_STORE = 'thryd_court_v708';
    let courtSheet = null, courtData = null, courtOpenId = '';
    let card = {run: 'run-175d', job: 'j13', card: 'w13'};
    function courtState(){ try{ return JSON.parse(localStorage.getItem(COURT_STORE) || '{}') || {}; }catch(e){ return {}; } }
    function courtSave(st){ try{ localStorage.setItem(COURT_STORE, JSON.stringify(st)); }catch(e){} }
    function menuNote(){}
    function courtRebuild(){}
    function render(){}
    function log(){}
    function post(body){ __posts.push(body); return Promise.resolve({ok: true}); }
  ` + slice('  function courtFlush(){', '  function openCourt(){');
  ctx.__posts = posts;
  ctx.__fetches = [];
  ctx.rawBase = () => '';
  ctx.fetch = (u) => { ctx.__fetches.push(String(u)); return Promise.resolve({ok: true, json: () => Promise.resolve(ctx.__pool || null)}); };
  vm.runInContext(code, ctx);
  return {ctx, posts, timers, store, tick: ms => { now += ms; const due = timers.filter(t => t.at <= now); for(const t of due){ timers.splice(timers.indexOf(t), 1); t.fn(); } },
          run: src => vm.runInContext(src, ctx)};
}
const flush = () => new Promise(r => setImmediate(r));
const C = (i) => ({id: 'ct_' + String(i).padStart(10, '0')});
const O = {key: 'hail', label: 'Hail him'};

test('v712 a single ruling is queued, not posted', async () => {
  const h = harness();
  h.run(`courtPick(${JSON.stringify(C(1))}, ${JSON.stringify(O)})`);
  await flush();
  assert.equal(h.posts.length, 0);
  assert.ok(h.timers.length >= 1, '10-minute timer armed');
});

test('v712 five queued rulings go as ONE batch post', async () => {
  const h = harness();
  for(let i = 1; i <= 5; i++) h.run(`courtPick(${JSON.stringify(C(i))}, ${JSON.stringify(O)})`);
  await flush(); await flush();
  assert.equal(h.posts.length, 1);
  const a = h.posts[0].action;
  assert.match(a, /^court batch: /);
  assert.equal((a.match(/ct_\d{10}: hail/g) || []).length, 5);
  assert.match(h.posts[0].event_id, /^courtbatch-[a-z0-9]+-[a-z0-9]+$/);
  assert.ok(h.posts[0].event_id.length >= 16 && h.posts[0].event_id.length <= 64);
});

test('v712 the 10-minute timer sends the queued rulings as one batch', async () => {
  const h = harness();
  h.run(`courtPick(${JSON.stringify(C(1))}, ${JSON.stringify(O)})`);
  h.run(`courtPick(${JSON.stringify(C(2))}, ${JSON.stringify(O)})`);
  h.tick(9 * 60 * 1000);
  await flush();
  assert.equal(h.posts.length, 0);
  h.tick(61 * 1000);
  await flush(); await flush();
  assert.equal(h.posts.length, 1);
  assert.equal((h.posts[0].action.match(/ct_/g) || []).length, 2);
});

test('v712 closing the Court menu or hiding the page sends one batch', () => {
  assert.match(js, /if\(courtSheet\)\{ try\{ courtBatchFlush\('close'\); \}catch\(e\)\{\}/);
  assert.match(js, /visibilitychange', \(\) => \{ if\(document\.hidden\)\{ try\{ courtBatchFlush\('hidden'\)/);
  assert.match(js, /pagehide', \(\) => \{ try\{ courtBatchFlush\('pagehide'\)/);
  // courtPick itself never posts
  const pick = slice('  function courtPick(c, o){', '  // v712: the page hiding');
  assert.doesNotMatch(pick, /courtSend\(/);
});

test('v712 version bump and loader', () => {
  const html = rd('index.html');
  assert.match(html, /var VER=715,/);
  assert.equal(JSON.parse(rd('data/version.json')).v, 715);
  assert.match(html, /job_card\.js\?v=45/);
});

test('v714 a quantum-thread ruling (the car) goes out at once, with anything already queued', async () => {
  const h = harness();
  h.run(`courtPick(${JSON.stringify(C(1))}, ${JSON.stringify(O)})`);
  h.run(`courtPick(${JSON.stringify(C(2))}, ${JSON.stringify(O)})`);
  await flush();
  assert.equal(h.posts.length, 0, 'plain rulings stay queued');
  h.run(`courtPick({id: 'ct_5cbb39aa2e', kind: 'thread'}, {key: 'impounded', label: 'impounded'})`);
  await flush(); await flush();
  assert.equal(h.posts.length, 1, 'one post right away');
  const a = h.posts[0].action;
  assert.match(a, /^court batch: /);
  assert.equal((a.match(/ct_[0-9a-f]{10}: /g) || []).length, 3, 'quantum ruling plus the 2 queued');
  assert.match(a, /ct_5cbb39aa2e: impounded/);
});

test('v714 the pool is re-read after a batch goes out, so ruled cases disappear', async () => {
  const h = harness();
  h.ctx.__pool = {cases: [{id: 'ct_0000000009'}]};
  for(let i = 1; i <= 5; i++) h.run(`courtPick(${JSON.stringify(C(i))}, ${JSON.stringify(O)})`);
  await flush(); await flush(); await flush();
  assert.equal(h.posts.length, 1);
  assert.ok(h.ctx.__fetches.some(u => u.includes('data/court_pool.json')), 'pool refreshed');
  const open = h.run('(courtData.cases || []).map(c => c.id)');
  assert.deepEqual(Array.from(open), ['ct_0000000009']);
});

test('v714 plain rulings are still batched (not sent one by one)', async () => {
  const h = harness();
  for(let i = 1; i <= 4; i++) h.run(`courtPick(${JSON.stringify({id: 'ct_000000000' + i, kind: 'line'})}, ${JSON.stringify(O)})`);
  await flush();
  assert.equal(h.posts.length, 0);
});
