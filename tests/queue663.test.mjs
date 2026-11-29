// v663 queue: banked-card preview while the box sleeps (Jesuye 12:29 AM "discretion!")
import test from 'node:test';
import assert from 'node:assert';
import {readFileSync} from 'node:fs';
const here = new URL('..', import.meta.url);
const js = readFileSync(new URL('assets/job_card.js', here), 'utf8');
const a = js.indexOf('  const QSTORE'), b = js.indexOf('  function showView(');
assert.ok(a > 0 && b > a, 'queue helper block present');
const block = js.slice(a, b);
function make(){
  const store = {};
  const localStorage = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }};
  const f = new Function('localStorage', 'jn', `let card = null, status = {job:null,text:'',kind:''};
    ${block}; return {qAdd, qAll, qList, cacheBanks, viewFor, nextSeq, getStatus: () => status};`);
  return f(localStorage, j => { const m = /^j(\d+)$/i.exec(String(j || '')); return m ? +m[1] : 0; });
}
const opts = k => [0, 1, 2, 3].map(i => ({label: 'x' + i, value: `j${k}: line ${k}.${i}`, line: `line ${k}.${i}`}));
const live = (extra) => Object.assign({open: true, run: 'run-aaaa11', job: 'j22', card: 'w22', prompt: 'j22: rap \u2192 champagne \u00b7 84 lines in\nWhat just happened: x',
  helpText: 'h', options: opts(22), lines: 84, next_lock_at_lines: 107, resolved: [], menus: {main: [], lock: []},
  banked: [{job: 'j23', card: 'w23', options: opts(23), sig: 's23'}, {job: 'j24', card: 'w24', options: opts(24), sig: 's24'}]}, extra || {});

test('unsent live card shows as is', () => {
  const Q = make(); const j = live(); Q.cacheBanks(j);
  assert.strictEqual(Q.viewFor(j), j);
});

test('after a pick on the live card the banked j23 shows at once, marked preview, then j24, then saving', () => {
  const Q = make(); const j = live(); Q.cacheBanks(j);
  Q.qAdd({run: j.run, job: 'j22', event_id: 'pick-a', seq: 1, n: 2, line: 'line 22.0'});
  let v = Q.viewFor(j);
  assert.equal(v.preview, true); assert.equal(v.job, 'j23'); assert.equal(v.options[0].value, 'j23: line 23.0');
  assert.match(v.prompt, /^j23: rap .* 86 lines in\n\ud83d\udcd6 Now: Get the next line, the one that answers \u201cline 22\.0\u201d\./);
  Q.qAdd({run: j.run, job: 'j23', event_id: 'pick-b', seq: 2, n: 1});
  v = Q.viewFor(j); assert.equal(v.job, 'j24'); assert.equal(v.preview, true);
  Q.qAdd({run: j.run, job: 'j24', event_id: 'pick-c', seq: 3, n: 1});
  v = Q.viewFor(j); assert.equal(v.saving, true); assert.equal(v.open, false);   // 2 ahead: quiet saving state
});

test('the live card replaces the preview when the box opens it; seated picks settle out of the queue', () => {
  const Q = make(); let j = live(); Q.cacheBanks(j);
  Q.qAdd({run: j.run, job: 'j22', event_id: 'pick-a', n: 2});
  assert.equal(Q.viewFor(j).job, 'j23');
  j = live({job: 'j23', card: 'w23', options: opts(23), lines: 86, resolved: [{event_id: 'pick-a', status: 'seated'}],
    last_seat: {job: 'j22'}, banked: [{job: 'j24', card: 'w24', options: opts(24), sig: 's24'}]});
  Q.cacheBanks(j);
  assert.strictEqual(Q.viewFor(j), j);                        // real j23, not the preview
  assert.equal(Q.qAll().length, 0);
});

test('a queued pick the box could not seat (card changed) drops out and the live card is shown again', () => {
  const Q = make(); let j = live(); Q.cacheBanks(j);
  Q.qAdd({run: j.run, job: 'j22', event_id: 'pick-a', n: 1});
  Q.qAdd({run: j.run, job: 'j23', event_id: 'pick-b', n: 1});
  j = live({job: 'j23', card: 'w23', options: opts(23), lines: 85, last_seat: {job: 'j22'},
    resolved: [{event_id: 'pick-a', status: 'seated'}, {event_id: 'pick-b', status: 'needs_repick'}], banked: []});
  Q.cacheBanks(j);
  assert.strictEqual(Q.viewFor(j), j);
  assert.match(Q.getStatus().text, /j23 changed before it opened/);
});

test('no preview past the lock: saving state instead', () => {
  const Q = make(); const j = live({lines: 105}); Q.cacheBanks(j);
  Q.qAdd({run: j.run, job: 'j22', event_id: 'pick-a', n: 2});
  assert.equal(Q.viewFor(j).saving, true);
});

test('waiting between a seat and the next card: the banked next card shows instead of waiting', () => {
  const Q = make(); const j0 = live(); Q.cacheBanks(j0);
  const w = {open: false, waiting: true, run: j0.run, seated_job: 'j22', lines: 86, next_lock_at_lines: 107, resolved: [], menus: {},
    banked: [{job: 'j23', card: 'w23', options: opts(23), sig: 's23'}]};
  Q.cacheBanks(w);
  const v = Q.viewFor(w); assert.equal(v.job, 'j23'); assert.equal(v.preview, true);
});

test('send path: preview picks carry queued/seq/after/bank_sig, skip the stale-card check, and never chatter', () => {
  assert.match(js, /const fresh = isPreview \? null : await fetchOpen\(6000\)/);
  assert.match(js, /body\.queued = true; body\.bank_sig = card\.sig/);
  assert.match(js, /body\.seq = nextSeq\(\)/);
  assert.match(js, /body\.after = prev\.event_id/);
  assert.match(js, /if\(advanceView\(\)\)\{/);
  assert.match(js, /'saving your picks'/);
  assert.match(js, /if\(m\.code === 'banked_wait'/);
  assert.match(js, /client_ts:new Date\(\)\.toISOString\(\), seq:nextSeq\(\)\}/);   // menu taps carry the order too
});
