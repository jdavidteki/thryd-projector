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

test('v720: speed steps 0.25x-4x and next-agenda token', async () => {
  const m = (await import('node:module')).createRequire(import.meta.url)('../assets/mirror.js');
  const assert = (await import('node:assert/strict')).default;
  assert.equal(m.nextSpeed(0.25,-1),0.1); assert.equal(m.nextSpeed(0.1,-1),0.1); assert.equal(m.nextSpeed(4,1),4); assert.equal(m.nextSpeed(1,1),1.5);
  assert.equal(m.nextToken({'run-a':'rp_a','run-b':'rp_b'},'rp_b'),'rp_a');
  const fs = await import('node:fs');
  const idx = JSON.parse(fs.readFileSync(new URL('../data/replays/index.json', import.meta.url)));
  assert.ok(idx['run-0bd7c0']);
  for (const t of Object.values(idx)) { const d = JSON.parse(fs.readFileSync(new URL('../data/replays/'+t+'.json', import.meta.url)));
    for (const s of d.steps) if (s.gif) assert.ok(fs.existsSync(new URL('../'+s.gif, import.meta.url)), s.gif); }
});

test('v722: reading-time estimate and no #thryd send button in mirror', async () => {
  const m = (await import('node:module')).createRequire(import.meta.url)('../assets/mirror.js');
  const assert = (await import('node:assert/strict')).default;
  const fs = await import('node:fs');
  assert.equal(m.SPEEDS[0], 0.1);
  assert.ok(m.readingMs({prompt: 'one two three'}) >= 4000);
  const long = Array(200).fill('word').join(' ');
  assert.ok(m.readingMs({prompt: long}) > 40000);
  const src = fs.readFileSync(new URL('../assets/mirror.js', import.meta.url), 'utf8');
  assert.ok(!src.includes('arp-send'));
});
