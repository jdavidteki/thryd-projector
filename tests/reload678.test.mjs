// v678: "tap to reload" must load the new version once and then stay quiet
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const here = new URL('..', import.meta.url);
const html = readFileSync(new URL('index.html', here), 'utf8');
const ver = JSON.parse(readFileSync(new URL('data/version.json', here), 'utf8'));

function autoSrc(){
  const m = html.match(/<script>\/\* auto-update[\s\S]*?\}\)\(\);<\/script>/);
  assert.ok(m, 'auto-update script is in index.html');
  return m[0].replace(/^<script>/, '').replace(/<\/script>$/, '');
}

test('v678: VER matches version.json; a tap cache-busts ?v= and does not use origin raw to decide', () => {
  assert.ok(ver.v >= 678);
  assert.match(html, new RegExp('var VER=' + ver.v + ','));
  assert.equal(html.includes('window.__thrydVer=VER'), true);
  const src = autoSrc();
  assert.match(src, /u\.searchParams\.set\('v',String\(v\)\)/);
  assert.match(src, /u\.searchParams\.set\('r',String\(Date\.now\(\)\)\)/);
  assert.match(src, /location\.replace\(u\.toString\(\)\)/);
  assert.match(src, /searchParams\.delete\('r'\)/);
  assert.match(src, /history\.replaceState/);
  assert.match(src, /if\(!v\|\|v<=VER\)/);
  assert.match(src, /fetch\('data\/version\.json\?t='/);
  assert.equal(/raw\.githubusercontent\.com/.test(src), false, 'Pages version.json only — raw can be ahead during a build');
  assert.equal(/\+j\.at|j\.note/.test(src), false, 'data-only fields are not compared');
  assert.match(html, /window\.thrydReloadNow=/);
});

function boot(opts = {}){
  const href0 = opts.href || 'https://jdavidteki.github.io/thryd-projector/?mode=live&v=677';
  const loc = new URL(href0);
  const fetches = [];
  const events = [];
  const timeouts = [];
  const store = {};
  let now = opts.now || 1_700_000_000_000;
  const location = {
    get href(){ return loc.href; },
    set href(v){ loc.href = String(v); },
    get hostname(){ return loc.hostname; },
    get pathname(){ return loc.pathname; },
    get search(){ return loc.search; },
    replace(u){ this.replaced = String(u); loc.href = String(u); },
    toString(){ return loc.href; }
  };
  const ctx = {
    Date: Object.assign(function Date(){ return new global.Date(); }, { now(){ return now; } }),
    URL: global.URL,
    Promise,
    fetch(u){
      fetches.push(String(u));
      const body = opts.version;
      return Promise.resolve({ ok: !!body, json: async () => body });
    },
    sessionStorage: {
      getItem(k){ return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v){ store[k] = String(v); }
    },
    history: { replaceState(_a, _b, u){ ctx.stripped = String(u); loc.href = new URL(String(u), loc.href).href; } },
    document: {
      hidden: !!opts.hidden,
      body: { classList: { contains(){ return false; } } },
      addEventListener(){},
      querySelector(){ return null; }
    },
    addEventListener(){},
    dispatchEvent(e){ events.push(e); return true; },
    CustomEvent: class CustomEvent { constructor(n, o){ this.type = n; this.detail = o && o.detail; } },
    navigator: {},
    setTimeout(fn, ms){ timeouts.push({fn, ms}); return timeouts.length; },
    setInterval(){ return 0; },
    location,
    window: null
  };
  ctx.window = ctx;
  vm.runInNewContext(autoSrc(), ctx);
  return { ctx, fetches, events, timeouts, store, location, loc,
    async chk(){ const t = timeouts.find(x => x.ms === 1500); assert.ok(t, 'chk is scheduled'); await t.fn(); } };
}

test('v678: when Pages is already this build, the prompt is not raised and nothing reloads', async () => {
  const b = boot({ version: { v: ver.v }, href: 'https://jdavidteki.github.io/thryd-projector/?mode=live&v=' + ver.v });
  assert.equal(b.ctx.__thrydVer, ver.v);
  await b.chk();
  assert.equal(b.ctx.__thrydUpdateReady || 0, 0);
  assert.equal(b.location.replaced, undefined);
  assert.equal(b.fetches.length, 1);
  assert.match(b.fetches[0], /^data\/version\.json\?t=/);
});

test('v678: a newer Pages version raises the prompt; tap rewrites ?v= and cache-busts with ?r=', async () => {
  const newer = ver.v + 1;
  const b = boot({ version: { v: newer }, href: 'https://jdavidteki.github.io/thryd-projector/?mode=live&v=' + ver.v });
  await b.chk();
  assert.equal(b.ctx.__thrydUpdateReady, newer);
  assert.equal(b.location.replaced, undefined, 'not idle, so no auto-reload');
  b.ctx.thrydReloadNow();
  const u = new URL(b.location.replaced);
  assert.equal(u.searchParams.get('v'), String(newer));
  assert.equal(u.searchParams.get('mode'), 'live');
  assert.match(u.searchParams.get('r') || '', /^\d+$/);
});

test('v678: a data-only payload (same v, new at/note) does not raise the prompt', async () => {
  const b = boot({ version: { v: ver.v, at: '2026-12-04T99:00:00-05:00', note: 'open_card ticker' } });
  await b.chk();
  assert.equal(b.ctx.__thrydUpdateReady || 0, 0);
  assert.equal(b.location.replaced, undefined);
});

test('v678: after a cache-busted load, ?r= is stripped so the URL keeps mode and v only', () => {
  const b = boot({ version: { v: ver.v }, href: 'https://jdavidteki.github.io/thryd-projector/?mode=live&v=' + ver.v + '&r=1700000000000' });
  assert.ok(b.ctx.stripped);
  const u = new URL(b.ctx.stripped, 'https://jdavidteki.github.io/thryd-projector/');
  assert.equal(u.searchParams.get('v'), String(ver.v));
  assert.equal(u.searchParams.get('mode'), 'live');
  assert.equal(u.searchParams.has('r'), false);
});
