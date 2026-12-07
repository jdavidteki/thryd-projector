// v704: 🔄 turn around = the same moment from another person in it (angles ride with the open card)
import test from 'node:test';
import assert from 'node:assert';
import {readFileSync} from 'node:fs';
const here = new URL('..', import.meta.url);
const rd = p => readFileSync(new URL(p, here), 'utf8');
const js = rd('assets/job_card.js'), ta = rd('assets/turnaround.js'), html = rd('index.html'), ver = JSON.parse(rd('data/version.json'));

function load(){
  const grab = name => { const i = js.indexOf('  function ' + name + '('); assert.ok(i > 0, name); let d = 0, j = js.indexOf('{', i);
    for(let k = j; k < js.length; k++){ if(js[k] === '{') d++; else if(js[k] === '}'){ d--; if(d === 0) return js.slice(i, k + 1); } } };
  const src = grab('angleOf') + '\n' + grab('angleText') + '\nreturn {angleOf, angleText};';
  const root = {};
  return {root, fns: new Function('root', src)(root)};
}
const card = {job: 'j19', run: 'run-x', prompt: 'j19: pick\nWhat just happened: Original story.\n\ud83d\udcd6 Now: Original now.',
  angles: {you: 'the older sibling', list: [{id: 'mother', label: 'your mother', text: 'Mother story.', now: 'Mother now.'}, {id: 'uncle', label: 'your uncle', text: 'Uncle story.', now: ''}]}};

test('versions are bumped together', () => {
  assert.match(html, /var VER=711,/);
  assert.match(html, /job_card\.js\?v=43/);
  assert.match(html, /turnaround\.js\?v=3/);
  assert.equal(ver.v, 711);
});

test('angleText leaves the card alone until an angle is chosen for this very card', () => {
  const {root, fns} = load();
  assert.equal(fns.angleText(card), card.prompt);
  root.__thrydAngle = {job: 'j19', run: 'run-x', i: -1, started: true};
  assert.equal(fns.angleText(card), card.prompt);                       // "you" = the original
  root.__thrydAngle = {job: 'j18', run: 'run-x', i: 0, started: true};  // a different card: ignored
  assert.equal(fns.angleText(card), card.prompt);
  root.__thrydAngle = {job: 'j19', run: 'run-other', i: 0, started: true};
  assert.equal(fns.angleText(card), card.prompt);
});

test('angleText swaps What and Now in place, keeps the title, keeps Now when the angle has none', () => {
  const {root, fns} = load();
  root.__thrydAngle = {job: 'j19', run: 'run-x', i: 0, started: true};
  assert.equal(fns.angleText(card), 'j19: pick\nWhat just happened: Mother story.\n\ud83d\udcd6 Now: Mother now.');
  root.__thrydAngle.i = 1;
  assert.equal(fns.angleText(card), 'j19: pick\nWhat just happened: Uncle story.\n\ud83d\udcd6 Now: Original now.');
  root.__thrydAngle.i = 2;                                              // past the last angle (other seats / back to you)
  assert.equal(fns.angleText(card), card.prompt);
});

test('card without angles is untouched', () => {
  const {root, fns} = load();
  root.__thrydAngle = {job: 'j19', run: 'run-x', i: 0, started: true};
  assert.equal(fns.angleText({job: 'j19', run: 'run-x', prompt: card.prompt}), card.prompt);
});

test('job_card exposes the card and a rerender; the chip says who you are', () => {
  assert.match(js, /root\.__thrydCardNow = function/);
  assert.match(js, /root\.__thrydCardRerender = function/);
  assert.match(js, /you are: /);
  assert.match(js, /promptEl\(angleText\(c\), false, !!c\._narrFade, c\)/);
  assert.match(js, /root\.__thrydTurnTap/);
});

test('turnaround cycles angles first, old seats last, and never says no seats when angles exist', () => {
  assert.match(ta, /function angleTap\(c\)/);
  assert.match(ta, /root\.__thrydTurnTap = function/);
  assert.match(ta, /if\(next === n && A\.legacy\)/);
  assert.match(ta, /if\(next >= n\) next = -1/);
  assert.match(ta, /hasAngles\(cc\)\)\{ angleTap\(cc\)/);
  assert.match(ta, /No other seats for this moment yet\./);
});

const ai = rd('assets/intent_ai.js');

test('v705: header controls are not treated as the panel drag, and 🔄 listens for pointerup', () => {
  assert.match(ai, /#thryd-billion-btns/);
  assert.match(ai, /fromControl/);
  assert.match(ai, /touch-action:manipulation/);
  assert.match(ta, /pointerup/);
  assert.match(ta, /n - last < 400/);
  assert.match(js, /pointerup/);
  assert.match(html, /intent_ai\.js\?v=617/);
});
