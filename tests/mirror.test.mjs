import test from 'node:test'; import assert from 'node:assert/strict';
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url); const M = require('../assets/mirror.js');
test('tokenFrom needs mirror/replay mode and rp_ token', () => {
  assert.equal(M.tokenFrom('?mode=mirror&r=rp_S6wVyb3yKjhvSIQaSm5iec8E'), 'rp_S6wVyb3yKjhvSIQaSm5iec8E');
  assert.equal(M.tokenFrom('?mode=replay&r=rp_S6wVyb3yKjhvSIQaSm5iec8E'), 'rp_S6wVyb3yKjhvSIQaSm5iec8E');
  assert.equal(M.tokenFrom('?mode=live&r=rp_S6wVyb3yKjhvSIQaSm5iec8E'), '');
  assert.equal(M.tokenFrom('?mode=mirror&r=1796700000123'), '');
  assert.equal(M.tokenFrom('?mode=mirror&r=../x'), '');
});
test('replayUrl', () => assert.equal(M.replayUrl('rp_abcdefgh'), 'data/replays/rp_abcdefgh.json'));
test('timecode', () => { assert.equal(M.tc(0), '00:00'); assert.equal(M.tc(61500), '01:01'); });
test('esc', () => assert.equal(M.esc('<a&"'), '&lt;a&amp;&quot;'));
test('isPick ignores emoji-only option', () => { assert.equal(M.isPick('🎥', ['- x']), -1); assert.equal(M.isPick('- e pain me 💌', ['- e pain me']), 0); });
test('every mirror json is valid and indexed', () => {
  const idx = JSON.parse(fs.readFileSync(new URL('../data/replays/index.json', import.meta.url)));
  for (const [run, tok] of Object.entries(idx)) {
    const D = JSON.parse(fs.readFileSync(new URL('../data/replays/' + tok + '.json', import.meta.url)));
    assert.equal(D.token, tok); assert.equal(D.run, run); assert.ok(D.steps.length > 3);
    assert.ok(D.steps.some(s => s.kind === 'job' && s.picks.length));
  }
});
test('index loads mirror.js and VER matches version.json', () => {
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const v = JSON.parse(fs.readFileSync(new URL('../data/version.json', import.meta.url))).v;
  assert.match(h, /assets\/mirror\.js/); assert.ok(h.includes('VER=' + v));
});
test('reload keeps mirror tokens in ?r=', () => {
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.match(h, /\^rp_/);
});
test('projector accepts ?mode=mirror', () => {
  const s = fs.readFileSync(new URL('../assets/projector.js', import.meta.url), 'utf8');
  assert.match(s, /m==='mirror'/); assert.match(s, /ThrydAgendaReplay\.wants\(\)/);
});
test('mirrors not in the public #pick list', () => {
  const R = JSON.parse(fs.readFileSync(new URL('../data/replays.json', import.meta.url)));
  assert.ok(!JSON.stringify(R).includes('rp_'));
});
