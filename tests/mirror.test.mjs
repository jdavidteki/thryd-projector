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
    for (const s of d.steps) if (s.gif) assert.ok(/^https:\/\/jdavidteki\.github\.io\/thryd-media(-2)?\//.test(s.gif) || fs.existsSync(new URL('../'+s.gif, import.meta.url)), s.gif); } // v734: live-view GIFs live in the thryd-media repos since 10 Dec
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

test('v733/v734: MIRROR list includes the live in-progress agenda first, newest first', async () => {
  const fs = await import('node:fs'); const assert = (await import('node:assert/strict')).default;
  const ag = JSON.parse(fs.readFileSync(new URL('../data/replays/agendas.json', import.meta.url)));
  const rec = JSON.parse(fs.readFileSync(new URL('../data/replays/recent.json', import.meta.url)));
  const idx = JSON.parse(fs.readFileSync(new URL('../data/replays/index.json', import.meta.url)));
  assert.ok(ag.length >= 42, 'every previously listed agenda is kept');
  assert.equal(ag[0].run, 'run-78af48'); assert.notEqual(ag[0].status, 'locked');
  assert.equal(rec[0], ag[0].token); assert.equal(idx['run-78af48'], ag[0].token);
  assert.deepEqual(rec, ag.map(a => a.token));
  const t = ag.map(a => Date.parse(a.played)); for (let k = 1; k < t.length; k++) assert.ok(t[k - 1] >= t[k], 'newest first');
  for (const a of ag) { assert.ok(['live', 'in progress', 'locked'].includes(a.status), a.run + ' status'); assert.ok(fs.existsSync(new URL('../data/replays/' + a.token + '.json', import.meta.url)), a.token); }
  assert.ok(ag.some(a => a.run === 'run-fa5946'));
});

test('v733/v734: auto-update pipeline and front-end refresh', async () => {
  const fs = await import('node:fs'); const assert = (await import('node:assert/strict')).default;
  const sync = fs.readFileSync(new URL('../tools/mirror_sync.py', import.meta.url), 'utf8');
  assert.match(sync, /build_replay\.py/); assert.match(sync, /in progress/);
  const watch = fs.readFileSync(new URL('../tools/mirror_watch.sh', import.meta.url), 'utf8');
  assert.match(watch, /mirror_sync\.py/); assert.match(watch, /data\/replays/);
  assert.ok(!watch.split('\n').some(l => /git push/.test(l) && /--force| -f\b/.test(l)));
  const src = fs.readFileSync(new URL('../assets/mirror.js', import.meta.url), 'utf8');
  assert.match(src, /function fresh\(/); assert.match(src, /cache:'no-store'/);
  assert.match(src, /LIST_POLL_MS=60000/); assert.match(src, /LH\.poll\(pollList,LIST_POLL_MS,LIST_POLL_MS\)/);
  assert.match(src, /LH\.poll\(pollList,LIST_POLL_MS,LIST_POLL_MS\)/); assert.match(src, /startListPoll\(\)/); assert.match(src, /stopListPoll\(\)/);
  assert.match(src, /locked and in-progress agendas/);
});

test('v738: MIRROR header drag is free like the [[god]] workstation and may go partly past a screen edge', async () => {
  const fs = await import('node:fs'); const assert = (await import('node:assert/strict')).default;
  const src = fs.readFileSync(new URL('../assets/mirror.js', import.meta.url), 'utf8');
  const god = fs.readFileSync(new URL('../assets/intent_ai.js', import.meta.url), 'utf8');
  assert.match(god, /const GRIP = 120/);
  assert.match(src, /var GRIP=120/);
  assert.match(src, /function gripClamp\(left,top\)/);
  assert.match(src, /var minL=g-w,maxL=Math\.max\(minL,window\.innerWidth-g\),maxT=Math\.max\(0,window\.innerHeight-headH\(\)\)/);
  assert.match(src, /var gc=gripClamp\(left,top\)/);
  assert.ok(!/snapToCorner|placeCorner|cornerPos/.test(src), 'no corner snap');
  assert.match(src, /placePanel\(sl\+dx,st\+dy\)/);
  assert.match(src, /if\(moved\)\{savePanelPos\(\);/);
  assert.match(src, /pointerdown/);
  const css = fs.readFileSync(new URL('../assets/projector.css', import.meta.url), 'utf8');
  assert.match(css, /#arp \.arp-head\{cursor:grab;touch-action:none/);   // touch drag on phones
  const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(h, /mirror\.js\?v=740/);
});
