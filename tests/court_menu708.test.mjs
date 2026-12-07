import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const js = rd('assets/job_card.js');
const pool = JSON.parse(rd('data/court_pool.json'));

test('v708 ⚖️ Court menu: button beside Prayers, sheet from the static pool, ruling posted as court: <id>: <key>', () => {
  assert.match(js, /value: 'menu: Court'/);
  assert.match(js, /\\u2696\\ufe0f Court/);
  assert.match(js, /if\(o\.value === 'menu: Court'\)\{ openCourt\(\); return; \}/);
  assert.match(js, /action: 'court: ' \+ id \+ ': ' \+ key/);
  assert.match(js, /function fillCourtCards/);
  assert.match(js, /data\/court_pool\.json/);
  assert.match(js, /const sheet = courtSheet \|\|/);
});

test('v708 court pool: at least 100 open cases, 3-4 rulings each, ids and roles only', () => {
  assert.ok(pool.cases.length >= 100, 'pool floor');
  const ids = new Set();
  for (const c of pool.cases) {
    assert.match(c.id, /^ct_[0-9a-f]{10}$/);
    assert.ok(!ids.has(c.id)); ids.add(c.id);
    assert.ok(c.title && c.charge);
    assert.ok(c.options.length >= 3 && c.options.length <= 4);
    for (const o of c.options) { assert.match(o.key, /^[a-z_]{3,16}$/); assert.ok(o.label); }
  }
  assert.ok(new Set(pool.cases.map(c => c.run)).size >= 10, 'spans many agendas');
  const titles = pool.cases.map(c => c.title);
  const charges = pool.cases.map(c => c.charge);
  assert.equal(new Set(titles).size, titles.length, 'unique titles');
  assert.equal(new Set(charges).size, charges.length, 'unique charges');
  const lines = pool.cases.flatMap(c => c.options.map(o => o.line.toLowerCase()));
  assert.equal(new Set(lines).size, lines.length, 'unique ruling lines');
  for (const c of pool.cases) {
    assert.match(c.title + ' ' + c.charge, /dock|public|street|church|school|office|crowd|police|market|road/i);
    assert.doesNotMatch(c.title + ' ' + c.charge, /\\b(babaoyewole|jidejaido|maninsuit|olderman)\\b/i);
    for (const o of c.options) {
      assert.doesNotMatch(o.label, /guilty|not guilty|bound|cut loose|meant it|broken/i);
    }
  }
});

test('v708 version bump and loader', () => {
  const html = rd('index.html');
  assert.match(html, /var VER=711,/);
  assert.equal(JSON.parse(rd('data/version.json')).v, 711);
  assert.match(html, /job_card\.js\?v=43/);
});
