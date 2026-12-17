import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function makeEl(tag, id = '') {
  const classes = new Set();
  const children = [];
  return {
    tagName: tag.toUpperCase(),
    id,
    className: '',
    dataset: {},
    isConnected: true,
    children,
    _text: '',
    get textContent() { return this._text; },
    set textContent(v) { this._text = String(v); if (v === '') children.length = 0; },
    setAttribute() {},
    appendChild(c) { children.push(c); return c; },
    classList: {
      add(...xs) { xs.forEach(x => classes.add(x)); },
      remove(...xs) { xs.forEach(x => classes.delete(x)); },
      contains(x) { return classes.has(x); },
      toggle(x, on) { if (on) classes.add(x); else classes.delete(x); return on; },
    },
  };
}

function loadSigns() {
  const gstage = makeEl('div', 'gstage');
  const head = makeEl('head');
  const body = makeEl('body');
  const byId = new Map([['gstage', gstage]]);
  const doc = {
    hidden: false,
    head,
    body,
    documentElement: head,
    createElement(tag) { return makeEl(tag); },
    getElementById(id) {
      if (byId.has(id)) return byId.get(id);
      return gstage.children.find(c => c.id === id) || null;
    },
  };
  const sandbox = {
    document: doc,
    location: { pathname: '/' },
    fetch: null,
    setInterval: null,
  };
  sandbox.window = sandbox;
  const code = fs.readFileSync(new URL('../assets/signs_glow.js', import.meta.url), 'utf8');
  vm.runInNewContext(code, sandbox);
  return { S: sandbox.ThrydSigns, gstage, makeEl };
}

test('applies third-return sign glow and final answer glow; ignores seed and echo', () => {
  const { S, gstage, makeEl } = loadSigns();
  S.setData({
    run_id: 'run-78af48',
    signs: [
      { key: 'miracle', kind: 'miracle', count: 27, stage: 'sign' },
      { key: 'play', kind: 'word', count: 9, stage: 'sign' },
      { key: 'money', kind: 'word', count: 4, stage: 'answer' },
      { key: 'voice', kind: 'word', count: 3, stage: 'echo' },
      { key: 'church', kind: 'word', count: 2, stage: 'seed' },
    ],
  });

  const cutSign = { el: makeEl('canvas'), label: 'play', sid: 'o:play_12ab', g: { run: 'run-78af48' } };
  const cutAns = { el: makeEl('canvas'), label: 'money', sid: 'o:money', g: { run: 'run-78af48' } };
  const cutEcho = { el: makeEl('canvas'), label: 'voice', sid: 'o:voice', g: { run: 'run-78af48' } };
  const cutSeed = { el: makeEl('canvas'), label: 'church', sid: 'o:church', g: { run: 'run-78af48' } };

  [cutSign, cutAns, cutEcho, cutSeed].forEach(c => S.mark(c));

  assert.equal(cutSign.el.classList.contains('gsign-sign'), true);
  assert.equal(cutSign.el.classList.contains('gsign-answer'), false);
  assert.equal(cutSign.el.dataset.signStage, 'sign');

  assert.equal(cutAns.el.classList.contains('gsign-answer'), true);
  assert.equal(cutAns.el.classList.contains('gsign-sign'), false);
  assert.equal(cutAns.el.dataset.signStage, 'answer');

  assert.equal(cutEcho.el.classList.contains('gsign-sign'), false);
  assert.equal(cutEcho.el.classList.contains('gsign-answer'), false);
  assert.equal(cutSeed.el.classList.contains('gsign-sign'), false);

  const bar = gstage.children.find(c => c.id === 'gsigns');
  assert.ok(bar);
  assert.equal(bar.classList.contains('on'), true);
  assert.equal(bar.children.length, 3);
  assert.equal(bar.children[0].dataset.signStage, 'sign');
  assert.equal(bar.children[2].dataset.signStage, 'answer');
});

test('upgrades glowing cuts to answer when agenda locks', () => {
  const { S, makeEl } = loadSigns();
  const cut = { el: makeEl('canvas'), label: 'play', sid: 'o:play', g: { run: 'run-78af48' } };
  S.setData({ run_id: 'run-78af48', signs: [{ key: 'play', count: 9, stage: 'sign' }] });
  S.mark(cut);
  assert.equal(cut.el.classList.contains('gsign-sign'), true);

  S.setData({ run_id: 'run-78af48', signs: [{ key: 'play', count: 9, stage: 'answer' }] });
  assert.equal(cut.el.classList.contains('gsign-sign'), false);
  assert.equal(cut.el.classList.contains('gsign-answer'), true);
});
