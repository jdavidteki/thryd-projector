// v756: live state chains reach the right-hand #code column through __thrydDriftLines.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rd = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('loader includes live_state_panel.js and VER matches version.json (>= 756)', () => {
  const html = rd('index.html');
  assert.match(html, /live_state_panel\.js\?v=\d+/);
  const ver = JSON.parse(rd('data/version.json')).v;
  assert.ok(ver >= 756);
  assert.equal(+(/var VER=(\d+)/.exec(html)[1]), ver);
});

test('panel feed has run-6fb0c0 chains with [[chain]] and live getters', () => {
  const d = JSON.parse(rd('data/live_state_panel.json'));
  const r = d.runs['run-6fb0c0'];
  assert.ok(r && r.lines.length > 0);
  assert.ok(r.lines.some(x => /eleanor\.getlocation\(\)/.test(x.t) && /\[\[chain\]\]/.test(x.note)));
  assert.ok(r.lines.some(x => /\[\[because\]\]/.test(x.note)));
  assert.ok(r.snapshot.some(x => x.t === 'eleanor.getlocation()'));
  assert.ok(!Object.keys(d.runs).some(k => ['run-2eb42d','run-5a58c4','run-888ea9'].includes(k)));
});

test('script queues latest chains and getter snapshot into the #code drift queue', async () => {
  const feed = JSON.parse(rd('data/live_state_panel.json'));
  const timers = [];
  const ctx = {
    location: {pathname: '/thryd-projector/'},
    localStorage: {_: {}, getItem(k){return this._[k] ?? null;}, setItem(k,v){this._[k]=v;}},
    fetch: async () => ({ok: true, json: async () => feed}),
    setInterval: (fn) => { timers.push(fn); return timers.length; },
    Date, JSON, Set, Object, String,
    window: {},
  };
  vm.createContext(ctx);
  vm.runInContext(rd('assets/live_state_panel.js'), ctx);
  await new Promise(r => setTimeout(r, 20));
  const dl = [];
  for (let i = 0; i < 200; i++) { timers.forEach(fn => fn()); const q = ctx.window.__thrydDriftLines || []; while (q.length) dl.push(q.shift()); }
  assert.ok(dl.length > 5, 'queued lines');
  assert.ok(dl.some(x => /\[\[chain\]\]/.test(x.t + ' ' + x.note)));
  assert.ok(dl.some(x => x.t === 'eleanor.getlocation()' && /=>/.test(x.note)));
  assert.ok(dl.every(x => x.a === true));
});
