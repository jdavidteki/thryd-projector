import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const extrasSrc = fs.readFileSync(path.join(root, 'assets/extras.js'), 'utf8');

function fire(map, ev, arg) { (map[ev] || []).slice().forEach(fn => fn(arg)); }
const tick = (ms = 10) => new Promise(r => setTimeout(r, ms));

function loadExtras(opts = {}) {
  const store = Object.assign({}, opts.store || {});
  const listeners = {};
  const audios = [];
  const intervals = [], timers = [];
  let blockSecondPlayWhenHidden = !!opts.blockSecondPlayWhenHidden;

  function mkEl(tag) {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '', className: '', textContent: '', title: '', value: '', href: '',
      style: {}, children: [], parentNode: null, attrs: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) { if (f === undefined) f = !this._set.has(c); f ? this._set.add(c) : this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
      insertBefore(c) { this.children.push(c); c.parentNode = this; return c; },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      removeAttribute(k) { delete this.attrs[k]; },
      addEventListener(ev, fn) { (this._ev = this._ev || {})[ev] = (this._ev[ev] || []).concat(fn); },
      querySelectorAll() { return []; },
      querySelector() { return null; },
    };
    return el;
  }

  const body = mkEl('body');
  const head = mkEl('head');
  const doc = {
    hidden: !!opts.hidden,
    visibilityState: opts.hidden ? 'hidden' : 'visible',
    body, head,
    documentElement: mkEl('html'),
    createElement: tag => mkEl(tag),
    getElementById: id => body.children.find(c => c.id === id) || null,
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    querySelectorAll() { return []; },
  };

  class FakeAudio {
    constructor(src) {
      this.src = src || '';
      this.paused = true;
      this.ended = false;
      this.loop = false;
      this.muted = false;
      this.preload = '';
      this.volume = 1;
      this.currentTime = 0;
      this.duration = 120;
      this.readyState = 4;
      this.networkState = 1;
      this.error = null;
      this._ev = {};
      this.playCalls = 0;
      audios.push(this);
    }
    addEventListener(ev, fn, o) {
      const wrap = o && o.once ? (...a) => { this._ev[ev] = (this._ev[ev] || []).filter(x => x !== wrap); fn(...a); } : fn;
      (this._ev[ev] = this._ev[ev] || []).push(wrap);
    }
    emit(ev, arg) { (this._ev[ev] || []).slice().forEach(fn => fn(arg)); }
    removeAttribute(k) { if (k === 'src') this.src = ''; }
    load() {}
    pause() { this.paused = true; this.emit('pause'); }
    play() {
      this.playCalls++;
      if (blockSecondPlayWhenHidden && doc.hidden && audios.indexOf(this) > 0) {
        const err = new Error('blocked while hidden');
        err.name = 'NotAllowedError';
        return Promise.reject(err);
      }
      this.paused = false;
      this.ended = false;
      this.emit('playing');
      return Promise.resolve();
    }
  }

  const rainClips = [
    { id: 'r1', title: 'Rain 1', creator: 'c1', license: 'CC0', url: 'assets/rain/r1.mp3', length: 120 },
    { id: 'r2', title: 'Rain 2', creator: 'c2', license: 'CC0', url: 'assets/rain/r2.mp3', length: 120 },
    { id: 'r3', title: 'Rain 3', creator: 'c3', license: 'CC0', url: 'assets/rain/r3.mp3', length: 120 },
  ];
  const talkClips = [
    { id: 't1', title: 'Cafe crowd 1', creator: 'c1', license: 'CC0', url: 'https://cdn.freesound.org/previews/1/t1-hq.mp3', length: 120 },
    { id: 't2', title: 'Market crowd 2', creator: 'c2', license: 'CC0', url: 'https://cdn.freesound.org/previews/2/t2-hq.mp3', length: 120 },
    { id: 't3', title: 'Plaza crowd 3', creator: 'c3', license: 'CC0', url: 'https://cdn.freesound.org/previews/3/t3-hq.mp3', length: 120 },
  ];

  const ctx = {
    console: { info() {}, warn() {}, error() {}, log() {} },
    document: doc,
    location: { search: '?talkyt=0', protocol: 'https:', href: 'https://example.com/' },
    URLSearchParams,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; },
    },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: {},
    Audio: FakeAudio,
    fetch: async u => {
      const s = String(u);
      if (/rain_roof\.json/.test(s)) return { ok: true, json: async () => ({ clips: rainClips }) };
      if (/people_talking\.json/.test(s)) return { ok: true, json: async () => ({ clips: talkClips }) };
      return { ok: false, json: async () => ({}) };
    },
    requestAnimationFrame: fn => setTimeout(() => fn(Date.now()), 16),
    setTimeout: (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; }, clearTimeout,
    setInterval: (fn, ms) => { const id = setInterval(fn, ms); intervals.push(id); return id; },
    clearInterval,
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    matchMedia: () => ({ matches: false }),
    Date, Math, Set, Map, Array, Object, Promise, Error, Number, String, Boolean, JSON, RegExp, Uint32Array,
  };
  ctx.window = ctx;
  ctx.self = ctx;
  vm.runInNewContext(extrasSrc, ctx);
  return {
    ctx, doc, listeners, audios,
    cleanup() { intervals.forEach(id => clearInterval(id)); timers.forEach(id => clearTimeout(id)); }
  };
}

for (const mode of ['rain', 'talking']) {
  test(`v754 ${mode}: screen-off keeps loop=true safety rail AND crossfades into the next clip`, async () => {
    const L = loadExtras({ store: { thryd_mute: '1' } });
    try {
      await L.ctx.thrydSound.set(mode);
      await tick(30);
      const a0 = L.audios[0];
      assert.ok(a0 && !a0.paused, `${mode} started playing`);
      const firstSrc = a0.src;

      // User turns screen off / switches to a different screen
      L.doc.hidden = true;
      L.doc.visibilityState = 'hidden';
      fire(L.listeners, 'visibilitychange', {});
      await tick(10);

      assert.equal(a0.loop, true, `${mode} keeps loop=true safety rail so AudioFocus never drops`);
      assert.equal(a0.paused, false, `${mode} keeps playing when screen is off`);

      // Simulate playback approaching end (inside prep window -> preloads + warms)
      a0.currentTime = 102;
      a0.emit('timeupdate');
      await tick(10);
      assert.ok(L.audios.length >= 2, `${mode} preloaded next deck while screen is off`);

      // Advance past preEnd after 2.5s fade guard
      a0.currentTime = 113;
      await tick(2600);
      a0.emit('timeupdate');
      await tick(30);

      const st = L.ctx.thrydSound.state();
      assert.notEqual(st.src, firstSrc, `${mode} transitioned to a new clip while screen is off`);
      assert.equal(st.paused, false, `${mode} new clip is actively playing while screen is off`);
      const active = L.audios.find(x => x.src === st.src && !x.paused);
      assert.ok(active, `${mode} active audio element found`);
      assert.equal(active.loop, true, `${mode} new clip keeps loop=true safety rail`);
    } finally {
      L.cleanup();
    }
  });

  test(`v754 ${mode}: if browser blocks second Audio on screen-off, falls back cleanly on same element with loop safety rail`, async () => {
    const L = loadExtras({ store: { thryd_mute: '1' }, blockSecondPlayWhenHidden: true });
    try {
      await L.ctx.thrydSound.set(mode);
      await tick(30);
      const a0 = L.audios[0];
      const firstSrc = a0.src;

      L.doc.hidden = true;
      L.doc.visibilityState = 'hidden';
      fire(L.listeners, 'visibilitychange', {});
      await tick(10);
      assert.equal(a0.loop, true, `${mode} loop safety rail stays true`);

      // Trigger clip end while hidden (and second Audio is blocked)
      a0.ended = true;
      a0.emit('ended');
      await tick(30);

      assert.notEqual(a0.src, firstSrc, `${mode} swapped to a new clip on the same element`);
      assert.equal(a0.paused, false, `${mode} same element resumed playing`);
      assert.equal(a0.loop, true, `${mode} same element keeps loop=true safety rail`);
    } finally {
      L.cleanup();
    }
  });
}

test('v754 rain: stale ended/error on outgoing element never interrupts active clip', async () => {
  const L = loadExtras({ store: { thryd_mute: '1' } });
  try {
    await L.ctx.thrydSound.set('rain');
    await tick(30);
    const a0 = L.audios[0];
    assert.ok(a0 && !a0.paused);

    L.doc.hidden = true;
    L.doc.visibilityState = 'hidden';
    fire(L.listeners, 'visibilitychange', {});
    await tick(2600);

    a0.currentTime = 113;
    a0.emit('timeupdate');
    await tick(30);

    const st = L.ctx.thrydSound.state();
    const a1 = L.audios.find(x => x !== a0 && x.src === st.src && !x.paused);
    assert.ok(a1, 'second rain clip is playing');
    const activeSrc = a1.src;

    // Fire stale error/ended/stalled on old element a0: must NOT disturb a1
    a0.emit('error');
    a0.emit('ended');
    a0.emit('stalled');
    await tick(30);

    assert.equal(L.ctx.thrydSound.state().src, activeSrc, 'active rain clip unchanged after stale old-element events');
    assert.equal(a1.paused, false, 'active rain clip still playing');
  } finally {
    L.cleanup();
  }
});
