// control bar (Jesuye 17 Nov 2026 1:03 PM ET): no Reset / Resume / medium-id box, even spacing, ux.js loaded, ?mlib restore kept
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('reset, resume and the medium id box are gone; the URL restore stays', () => {
  for(const f of ['index.html', 'phone.html']){ const h = read(f); assert.ok(!/id="kresume"|id="kreset"|id="mlib"|id="addgif"|id="gifin"/.test(h), f); assert.match(h, /'ux\.js\?v=1'/); assert.match(h, /projector\.css\?v=ux\d+/); }
  const js = read('assets/projector.js'); assert.ok(!/kresume|kreset|\$\('mlib'\)/.test(js)); assert.match(js, /stageChoice\(Q\.get\('mlib'\)/); assert.match(js, /if\(choice\.id\)\{ const hit=window\.thrydLibrary/);
  const css = read('assets/projector.css'); assert.match(css, /#modes\{gap:10px;flex-wrap:wrap/); assert.match(css, /#modes input\[type=file\]\{display:none!important\}/);
  const ux = read('assets/ux.js'); assert.match(ux, /aria-label/); assert.match(ux, /e\.key === '\?'/); assert.match(ux, /touchstart/);
});
test('africariyoki lyric and credit are dark on a light pill in both stage colours', () => {
  const css = read('assets/projector.css');
  assert.match(css, /body\.stage-white #yoki_line,body\.stage-white #lofi_credit\{color:#111!important;background:rgba\(255,255,255,\.78\)/);
  assert.match(css, /#yoki_line\{opacity:\.95!important/);
});
test('the + GIF button and its handler are gone; saved GIFs still mount', () => {
  const x = read('assets/extras.js'); assert.ok(!/\$\('addgif'\)|\$\('gifin'\)/.test(x)); assert.match(x, /all\(\)\.then\(gs=>gs\.forEach\(mount\)\)/);
});

test('v694 mood stream sits beside the always-visible #life - pepu toking pill, not in the menu', () => {
  const css = read('assets/projector.css');
  assert.match(css, /#life_row\{position:fixed;top:5\.6vh;right:1\.5vw/);
  assert.match(css, /#life_pepu,#moodstream\{pointer-events:auto/);
  assert.doesNotMatch(css, /#modes a#vidlink,#moodstream\{/);
  const html = read('index.html');
  assert.match(html, /mood_stream\.js\?v=2/);
  assert.match(html, /extras\.js\?v=77/);
  assert.match(html, /projector\.css\?v=ux13/);
  const ms = read('assets/mood_stream.js');
  assert.match(ms, /getElementById\('life_row'\)/);
  assert.doesNotMatch(ms, /getElementById\('soundnext'\)/);
  const x = read('assets/extras.js');
  assert.match(x, /const LIFE_PEPU='#life - pepu toking'/);
  assert.match(x, /talking:'🗣️ people talking'/);
});

test('v707 yoki lyrics wrap to 2 lines and sit above the code column', () => {
  const css = read('assets/projector.css');
  assert.match(css, /#yoki_line\{[^}]*z-index:70/);
  assert.match(css, /#yoki_line\{[^}]*-webkit-line-clamp:2/);
  assert.match(css, /#yoki_line\{[^}]*white-space:normal/);
  assert.match(css, /#yoki_why\{[^}]*z-index:70/);
  assert.doesNotMatch(css, /#yoki_line\{[^}]*white-space:nowrap/);
  const dj = read('assets/yoki_dj.js');
  assert.match(dj, /z-index:70/);
  assert.match(dj, /white-space:pre-line/);
  const html = read('index.html');
  assert.match(html, /yoki_dj\.js\?v=10/);
  assert.match(html, /var VER=713,/);
});
