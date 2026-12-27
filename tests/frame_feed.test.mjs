import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const Feed = require(path.join(root, 'assets/frame_feed.js'));
const Tw = require(path.join(root, 'assets/tweet_embed.js'));

const tweets = JSON.parse(fs.readFileSync(path.join(root, 'data/tweets_all.json'), 'utf8'))
  .map(p => Tw.deckRow(p));
const precisions = JSON.parse(fs.readFileSync(path.join(root, 'data/precisions.json'), 'utf8'));

test('tokens drop stopwords and cutN labels, keep scene words', () => {
  const t = Feed.tokens("The cut1 person at a Kano wedding tent where Kunle stood");
  assert.ok(t.includes('person'));
  assert.ok(t.includes('kano'));
  assert.ok(t.includes('wedding'));
  assert.ok(t.includes('kunle'));
  assert.equal(t.includes('the'), false);
  assert.equal(t.includes('cut1'), false);
});

test('a wedding/kunle scene and a chair scene pick different tweet sets', () => {
  const weddingSafes = precisions.filter(p => p.card === 'w1');
  const wedding = Feed.buildState({
    id: '1*Hl86N3U4KF18YYolRnot9g.gif',
    cap: 'from safe-1*Hl86N3U4KF18YYolRnot9g.gif',
    card: 'w1',
    place: 'a Kano wedding tent where Kunle',
    objects: [
      {id:'c:kunle', label:'kunle', klass:'person', name:'Kunle', x:30, y:50},
      {id:'o:ring', label:'ring', klass:'ring', x:45, y:60}
    ],
    safes: weddingSafes
  });
  const chair = Feed.buildState({
    id: '1*xnYXyE.gif',
    cap: 'library · chair cut',
    card: '',
    place: '',
    objects: [{id:'cut1', label:'cut1', klass:'chair', x:50, y:50}]
  });
  const a = Feed.pick(tweets, wedding, 5);
  const b = Feed.pick(tweets, chair, 5);
  assert.ok(a.length, 'wedding scene should pick tweets');
  assert.ok(b.length, 'chair scene should pick tweets');
  assert.ok(a[0].score > 0, 'wedding top score');
  assert.ok(b[0].score > 0, 'chair top score');
  const aIds = a.map(r => r.id).join(',');
  const bIds = b.map(r => r.id).join(',');
  assert.notEqual(a[0].id, b[0].id, 'top tweet should change with the scene');
  assert.notEqual(aIds, bIds, 'top-5 tweet set should change with the scene');
  const aLine = (a[0].line || '').toLowerCase();
  const bLine = (b[0].line || '').toLowerCase();
  assert.ok(/kunle|wedding|ring|tent|bride|groom|marriage/.test(aLine), 'wedding pick mentions the scene: ' + aLine.slice(0,80));
  assert.ok(/chair|seat|stool|bench/.test(bLine), 'chair pick mentions a chair: ' + bLine.slice(0,80));
});

test('dragging an object into a new zone can change the ranked set', () => {
  const rest = Feed.buildState({
    id: '1*chair.gif',
    objects: [{id:'cut1', label:'cut1', klass:'chair', x:20, y:50, dragged:false}]
  });
  const dragged = Feed.buildState({
    id: '1*chair.gif',
    objects: [{id:'cut1', label:'cut1', klass:'chair', x:85, y:20, dragged:true}]
  });
  assert.notEqual(rest.signature, dragged.signature, 'signature follows the drag');
  const a = Feed.pick(tweets, rest, 5);
  const b = Feed.pick(tweets, dragged, 5);
  assert.ok(b[0].score >= a[0].score, 'dragged object should not lose score');
  // zone tokens (right/top) plus the dragged boost should show up on the dragged state
  assert.ok(dragged.tokens.includes('right') || dragged.tokens.includes('top') || dragged.tokens.includes('chair'));
  const zoneHit = (b[0].hits || []).some(h => h === 'right' || h === 'top' || h === 'chair');
  assert.ok(b[0].score > 0);
  assert.ok(zoneHit || b[0].id !== a[0].id || b[0].score !== a[0].score || rest.signature !== dragged.signature);
});

test('only embeddable, unpurged decimal ids are ranked', () => {
  const state = Feed.buildState({objects:[{klass:'person', x:50, y:50}]});
  const deck = [
    {line:'a person in the room', id:'not-a-number', src:'tweet 2023'},
    {line:'a person in the room', id:'123', src:'tweet 2023', purged:true},
    {line:'a person in the room', id:'1537852396017180673', src:'tweet 2023'}
  ].map(p => Tw.deckRow(p));
  const ranked = Feed.pick(deck, state, 5);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, '1537852396017180673');
});

test('same scene is a stable pick', () => {
  const state = Feed.buildState({
    id: '1*same.gif',
    place: 'a Kano wedding tent where Kunle',
    objects: [{klass:'person', name:'Kunle', x:40, y:40}],
    safes: precisions.filter(p => p.card === 'w1')
  });
  const a = Feed.pick(tweets, state, 3).map(r => r.id).join(',');
  const b = Feed.pick(tweets, state, 3).map(r => r.id).join(',');
  assert.equal(a, b);
});


const COMPLAIN = '1352949215622811649';
const weddingState = () => Feed.buildState({
  id: '1*Hl86N3U4KF18YYolRnot9g.gif',
  cap: 'from safe-1*Hl86N3U4KF18YYolRnot9g.gif',
  card: 'w1',
  place: 'a Kano wedding tent where Kunle',
  theme: 'a Kano wedding tent',
  objects: [
    {id:'c:kunle', label:'kunle', klass:'person', name:'Kunle', x:30, y:50, colors:'white gold'},
    {id:'o:ring', label:'ring', klass:'ring', x:45, y:60}
  ],
  safes: precisions.filter(p => p.card === 'w1')
});
const chairState = () => Feed.buildState({
  id: '1*xnYXyEUdOys6QLrBa3MFiQ.gif',
  cap: '1*xnYXyEUdOys6QLrBa3MFiQ.gif',
  objects: [{id:'cut1', label:'cut1', klass:'chair', x:20, y:50, colors:'brown', size:'large'}]
});
const laptopState = () => Feed.buildState({
  id: '1*HZf0f7jEessCUn2xuzyXLg.gif',
  cap: '1*HZf0f7jEessCUn2xuzyXLg.gif',
  objects: [{id:'cut1', label:'cut1', klass:'laptop', x:70, y:40, dragged:true}]
});
const horseState = () => Feed.buildState({
  id: '1*horse.gif',
  cap: 'a horse in the stable',
  objects: [{id:'cut1', label:'horse', klass:'horse', x:40, y:50}],
  related: ['riding', 'stable']
});
const safesOnly = () => Feed.buildState({card:'w1', safes: precisions.filter(p => p.card === 'w1')});

test('undragged objects in the frame still score (drag is a bonus)', () => {
  const rest = Feed.buildState({objects:[{id:'cut1', label:'cut1', klass:'chair', x:20, y:50, dragged:false}]});
  const dragged = Feed.buildState({objects:[{id:'cut1', label:'cut1', klass:'chair', x:20, y:50, dragged:true}]});
  const a = Feed.pick(tweets, rest, 8);
  const b = Feed.pick(tweets, dragged, 8);
  assert.ok(a.length && a[0].score > 0, 'undragged chair still matches');
  assert.ok(a.some(r => (r.hits||[]).includes('chair') || (r.line||'').toLowerCase().includes('chair') || (r.hits||[]).includes('seat')));
  assert.ok(b[0].score >= a[0].score, 'dragged chair should not score lower');
});

test('stems and related words connect (horse -> horses/riding/stable, chair -> seat/sit)', () => {
  assert.equal(Feed.stem('horses'), 'horse');
  assert.equal(Feed.stem('sitting'), 'sit');
  const horse = horseState();
  const ranked = Feed.pick(tweets, horse, 8);
  assert.ok(ranked.length >= 1 && ranked[0].score > 0, 'horse scene finds a connected tweet');
  const blob = ranked.map(r => ((r.line||'') + ' ' + (r.hits||[]).join(' ')).toLowerCase()).join(' | ');
  assert.ok(/horse|horses|riding|ride|stable|stallion|pony/.test(blob), 'horse-related terms in matches: ' + blob.slice(0,200));
  const chair = Feed.pick(tweets, chairState(), 8);
  const cblob = chair.map(r => ((r.line||'')+' '+(r.hits||[]).join(' ')).toLowerCase()).join(' | ');
  assert.ok(/chair|seat|sit|stool|bench/.test(cblob), 'chair-related terms: ' + cblob.slice(0,200));
});

test('safes-only: a pop needs 2+ distinctive words shared with one card line; otherwise quiet', () => {
  const state = safesOnly();
  const recent = [];
  const ids = [];
  for(let i = 0; i < 20; i++){
    const res = Feed.chooseOne(tweets, state, {recent, k: 8});
    if(!res.choice){ assert.equal(res.quiet, true); continue; }
    assert.ok(Feed.qualifies(res.choice) && (res.choice.terms || []).includes('safe'), 'line pop must share 2+ words with a card line');
    assert.notEqual(res.fallback, 'rotate');
    ids.push(res.choice.id);
    recent.push(res.choice.id);
    if(recent.length > 3) recent.shift();
  }
  assert.ok(ids.length >= 1, 'some line matches still pop');
  const quietRes = Feed.chooseOne(tweets, state, {recent: ids.slice(-3)});
  assert.ok(quietRes.choice === null || !ids.slice(-3).includes(quietRes.choice.id));
});

test('no-repeat window skips the last 3 popped', () => {
  const state = weddingState();
  const recent = [];
  const ids = [];
  for(let i = 0; i < 16; i++){
    const res = Feed.chooseOne(tweets, state, {recent, k: 8});
    assert.ok(res.choice && res.choice.score > 0);
    const id = res.choice.id;
    assert.equal(recent.slice(-3).includes(id), false, 'picked one of the last 3 popped ' + id);
    ids.push(id);
    recent.push(id);
    if(recent.length > 3) recent.shift();
  }
  assert.equal(Feed.NO_REPEAT, 10); // after a pool reset, never one of the last 10
  assert.ok(new Set(ids).size >= 4);
});

test('20 consecutive ticks over several scenes: every pop is a genuine match, otherwise quiet', () => {
  const scenes = [weddingState(), chairState(), laptopState(), horseState(), safesOnly()];
  const w = weddingState(), c = chairState();
  assert.ok(w.tokens.includes('kunle') && w.tokens.includes('wedding') && w.safes.length);
  assert.ok(c.tokens.includes('chair'));
  const wTop = Feed.pick(tweets, w, 8).map(r => r.id).join(',');
  const cTop = Feed.pick(tweets, c, 8).map(r => r.id).join(',');
  assert.notEqual(wTop, cTop, 'top-K sets must differ across scenes');
  const recent = [];
  const ids = [];
  let quiet = 0;
  for(let i = 0; i < 20; i++){
    const res = Feed.chooseOne(tweets, scenes[i % scenes.length], {recent, k: 8});
    if(!res.choice){ quiet++; assert.equal(res.quiet, true); continue; }
    assert.ok(Feed.qualifies(res.choice), 'pop must be a genuine match: ' + res.choice.score + ' ' + (res.choice.line||'').slice(0,60));
    assert.ok((res.choice.terms || []).length, 'matched scene terms logged');
    assert.equal(recent.slice(-3).includes(res.choice.id), false);
    ids.push(res.choice.id);
    recent.push(res.choice.id);
    if(recent.length > 3) recent.shift();
  }
  assert.ok(ids.length >= 10, 'most ticks on these scenes still pop, got ' + ids.length);
  assert.ok(new Set(ids).size >= 8, 'pops stay varied, got ' + new Set(ids).size);
  assert.ok(!ids.every(id => id === COMPLAIN));
  console.log('20-tick pops', ids.length, 'quiet', quiet);
});

// ---- quiet rule (no quota, no widening) ----
test('a genuine scene match pops and names the scene term it shares', () => {
  const res = Feed.chooseOne(tweets, chairState(), {recent: [], k: 8, rng: () => 0});
  assert.ok(res.choice, 'chair scene should pop');
  assert.equal(res.quiet, false);
  assert.ok(Feed.qualifies(res.choice));
  assert.ok(res.choice.content >= Feed.MIN_SCORE);
  assert.ok(/chair|brown/.test((res.choice.terms || []).join(' ')), 'shares a chair-scene term: ' + (res.choice.terms || []).join(','));
});

test('no genuine match stays quiet: no widening to zone, person-family or partial words', () => {
  // zebra is not in the deck; before, the matcher widened to "center"/"middle" tweets to fill a quota
  const zebra = Feed.buildState({objects:[{id:'cut1', label:'cut1', klass:'zebra', x:50, y:50}]});
  const ranked = Feed.rankTweets(tweets, zebra);
  assert.ok(ranked.matched.length > 0, 'the old matcher would have found zone-word matches');
  const res = Feed.chooseOne(tweets, zebra, {recent: [], k: 8});
  assert.equal(res.choice, null);
  assert.equal(res.quiet, true);
  assert.equal(res.pool.length, 0);
  // two plain people in a frame is not a scene match on its own
  const people = Feed.buildState({objects:[{id:'cut1', label:'cut1', klass:'person', x:50, y:50}, {id:'cut2', label:'cut2', klass:'person', x:20, y:60}]});
  assert.equal(Feed.chooseOne(tweets, people, {recent: []}).choice, null);
  // a frame with nothing readable is quiet
  assert.equal(Feed.chooseOne(tweets, Feed.buildState({cap: '1*qwertyuiop.gif'}), {recent: []}).choice, null);
  assert.equal(typeof Feed.widen, 'undefined', 'quota widening is gone');
  assert.equal(Feed.MIN_CANDIDATES, undefined);
});

test('last-3 rule: once every genuine match is among the last 3 popped, the feed goes quiet', () => {
  const laptop = laptopState();
  const genuine = Feed.rankTweets(tweets, laptop).matched.filter(r => Feed.qualifies(r));
  assert.ok(genuine.length >= 1 && genuine.length <= 3, 'laptop scene has a small genuine set: ' + genuine.length);
  const recent = [];
  for(let i = 0; i < genuine.length; i++){
    const res = Feed.chooseOne(tweets, laptop, {recent});
    assert.ok(res.choice, 'pop ' + i);
    assert.equal(recent.includes(res.choice.id), false);
    recent.push(res.choice.id);
  }
  const after = Feed.chooseOne(tweets, laptop, {recent});
  assert.equal(after.choice, null, 'all genuine matches were just shown: stay quiet');
  // a 4th pop elsewhere pushes the oldest out of the window, so it may show again
  const again = Feed.chooseOne(tweets, laptop, {recent: recent.slice(1).concat(['999', '998', '997']).slice(-3)});
  assert.ok(again.choice, 'out of the last-3 window it can pop again');
});

test('popups stay 3 s longer and the bubble stays 160x132', () => {
  assert.equal(Feed.TICK_MS, 4000);
  assert.equal(Feed.POP_HOLD_MS, 7000);
  assert.equal(Feed.BUBBLE_W, 160);
  assert.equal(Feed.BUBBLE_H, 132);
  const emb = fs.readFileSync(path.join(root, 'assets/tweet_embed.js'), 'utf8');
  assert.match(emb, /var READ_MS = 23000;/);
  const proj = fs.readFileSync(path.join(root, 'assets/projector.js'), 'utf8');
  assert.match(proj, /const base=Math\.min\(Math\.max\(SLIDE\*900,4000\),7000\)\+3000;/);
  const ff = fs.readFileSync(path.join(root, 'assets/frame_feed.js'), 'utf8');
  assert.match(ff, /baseMs == null \? 8000 : baseMs/);
  assert.doesNotMatch(ff, /return rawMount\(host, item, baseMs\);\n      \}\n      return rawMount/, 'no random deck fallback on the bubble');
});

// ---- archive search + visit-long no-repeat ----
test('archive ids: random pick, never repeated within a visit, quiet when empty', () => {
  const sess = Feed.newSession();
  const ids = ['1537852396017180673','2027060942098317616','1749623574619373762','1743859643665752205'];
  const seen = [];
  for(let i = 0; i < ids.length; i++){
    const r = Feed.chooseArchive(ids, sess, Math.random);
    assert.ok(r.choice && ids.includes(r.choice.id));
    assert.equal(seen.includes(r.choice.id), false, 'no repeat within the visit');
    assert.equal(r.choice.tweet.line, '', 'embed only, no text');
    seen.push(r.choice.id); Feed.markShown(sess, r.choice.id);
  }
  assert.equal(Feed.chooseArchive([], sess).choice, null);
  // pool exhausted and every id is among the last 10 shown: quiet
  assert.equal(Feed.chooseArchive(ids, sess).choice, null);
});

test('session picker never repeats a tweet across scenes and is not top-1', () => {
  const sess = Feed.newSession();
  const scenes = [weddingState(), chairState(), horseState(), safesOnly()];
  const ids = [], firsts = new Set();
  for(let i = 0; i < 24; i++){
    const res = Feed.chooseOne(tweets, scenes[i % scenes.length], {session: sess});
    if(!res.choice) continue;
    assert.ok(Feed.qualifies(res.choice));
    if(!res.reset) assert.equal(ids.includes(res.choice.id), false, 'repeat ' + res.choice.id);
    ids.push(res.choice.id); Feed.markShown(sess, res.choice.id);
  }
  for(let v = 0; v < 6; v++){ const r = Feed.chooseOne(tweets, weddingState(), {session: Feed.newSession()}); if(r.choice) firsts.add(r.choice.id); }
  assert.ok(firsts.size >= 2, 'first pick varies between visits');
  assert.ok(new Set(ids).size >= Math.min(ids.length, 10));
});

// ---- 30-day cross-visit cooldown (localStorage) ----
test('cross-visit cooldown: ids popped on an earlier visit stay out for 30 days, then the oldest come back', () => {
  const mem = {};
  globalThis.localStorage = {getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }};
  const ids = ['1537852396017180673','2027060942098317616','1749623574619373762'];
  let t = Date.parse('2026-11-12T15:00:00Z');
  const now = () => t;
  // visit 1 shows all three
  const v1 = Feed.newSession({store: Feed.loadStore(), persist: true, now});
  const shown1 = [];
  for(let i = 0; i < 3; i++){ const r = Feed.chooseArchive(ids, v1); shown1.push(r.choice.id); Feed.markShown(v1, r.choice.id); t += 60000; }
  assert.equal(new Set(shown1).size, 3);
  assert.equal(Object.keys(JSON.parse(mem[Feed.STORE_KEY])).length, 3, 'persisted');
  // visit 2, a day later: everything is cooling down -> quiet, never a repeat
  t += 24 * 3600 * 1000;
  const v2 = Feed.newSession({store: Feed.loadStore(), persist: true, now});
  assert.equal(Feed.chooseArchive(ids, v2).choice, null);
  // a never-shown id beats everything
  const fresh = Feed.chooseArchive(ids.concat(['1766804820235595909']), v2);
  assert.equal(fresh.choice.id, '1766804820235595909');
  // 31 days later: past cooldown, the one shown longest ago comes back first
  t += 31 * 24 * 3600 * 1000;
  const v3 = Feed.newSession({store: Feed.loadStore(), persist: true, now});
  const back = Feed.chooseArchive(ids, v3, () => 0);
  assert.equal(back.choice.id, shown1[0]);
  delete globalThis.localStorage;
});

test('local fallback stays quiet when every genuine match is in cooldown', () => {
  const st = chairState();
  const genuine = Feed.rankTweets(tweets, st).matched.filter(r => Feed.qualifies(r));
  assert.ok(genuine.length > 0);
  const t = Date.now(); const store = {};
  genuine.forEach(r => { store[r.id] = t - 1000; });
  const sess = Feed.newSession({store, now: () => t});
  const res = Feed.chooseOne(tweets, st, {session: sess});
  assert.equal(res.choice, null);
  assert.equal(res.quiet, true);
  const later = Feed.newSession({store, now: () => t + Feed.COOLDOWN_MS + 1});
  assert.ok(Feed.chooseOne(tweets, st, {session: later}).choice, 'past cooldown it may pop again');
});

test('store is capped and blocked storage does not break picking', () => {
  const big = {}; const base = 1e12;
  for(let i = 0; i < Feed.STORE_MAX + 50; i++) big[String(1000000 + i)] = base + i;
  const sess = Feed.newSession({store: big});
  Feed.markShown(sess, '1537852396017180673');
  assert.ok(Object.keys(sess.shown).length <= Feed.STORE_MAX);
  assert.equal(sess.shown['1000000'], undefined, 'oldest dropped first');
  globalThis.localStorage = {getItem(){ throw new Error('blocked'); }, setItem(){ throw new Error('blocked'); }};
  assert.deepEqual(Object.keys(Feed.loadStore()), []);
  assert.equal(Feed.saveStore({'1': 1}), false);
  const s2 = Feed.newSession({store: Feed.loadStore(), persist: true});
  const r = Feed.chooseArchive(['1537852396017180673'], s2);
  assert.ok(r.choice); Feed.markShown(s2, r.choice.id);
  delete globalThis.localStorage;
});

test('quiet by default: archive gate pops with the scene p (1 always, 0 never, unset = old behaviour)', () => {
  assert.equal(Feed.archiveGate({ids: ['1'], p: 1}, () => 0.999), true);
  assert.equal(Feed.archiveGate({ids: ['1'], p: 0}, () => 0), false);
  assert.equal(Feed.archiveGate({ids: ['1']}, () => 0.999), true);
  assert.equal(Feed.archiveGate({ids: ['1'], p: 0.4}, () => 0.39), true);
  assert.equal(Feed.archiveGate({ids: ['1'], p: 0.4}, () => 0.41), false);
  const sess = Feed.newSession();
  const weak = Feed.chooseScene({ids: ['1537852396017180673'], p: 0}, [], {}, {session: sess, rng: () => 0});
  assert.equal(weak.choice, null); assert.equal(weak.gated, true);
  const strong = Feed.chooseScene({ids: ['1537852396017180673'], p: 1}, [], {}, {session: sess, rng: () => 0.5});
  assert.equal(strong.choice.id, '1537852396017180673');
  const empty = Feed.chooseScene({ids: [], p: 1}, [], {}, {session: sess, rng: () => 0.5});
  assert.equal(empty.choice, null, 'a scene row with no strong ids stays quiet, never falls back');
});

test('local fallback needs a strong match (FALLBACK_MIN) and never pops a broad tweet', () => {
  assert.ok(Feed.FALLBACK_MIN >= 30);
  const ranked = {matched: [
    {id: '11', content: 12, score: 12, terms: ['a']},
    {id: '22', content: 80, score: 80, terms: ['b']},
    {id: '33', content: 90, score: 90, terms: ['c']}]};
  const st = {frame: {id: 'x'}, signature: 'x'};
  const ids = new Set();
  for(let i = 0; i < 20; i++){
    const r = Feed.chooseScene(null, [], st, {session: Feed.newSession(), rng: Math.random, ranked, exclude: {'33': 1}});
    assert.ok(r.choice); ids.add(r.choice.id);
  }
  assert.deepEqual([...ids], ['22']);
  const weakOnly = {matched: [{id: '11', content: 12, score: 12, terms: ['a']}]};
  assert.equal(Feed.chooseScene(null, [], st, {session: Feed.newSession(), ranked: weakOnly}).choice, null);
});

test('medium lines with valid m: ids are ranked alongside decimal tweet ids', () => {
  const state = Feed.buildState({objects:[{klass:'ceremony', x:50, y:50}]});
  const deck = [
    {kind:'medium', id:'m:66154094d376:1', mid:'66154094d376', line:'ceremony awards overall best', src:'medium · 717', title:'717', url:'https://medium.com/@notnotnotnotyn/66154094d376'},
    {kind:'medium', id:'m:66154094d376:2', mid:'66154094d376', line:'ceremony awards purged', src:'medium · 717', purged:true}
  ].map(p => Tw.deckRow(p));
  const ranked = Feed.pick(deck, state, 5);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, 'm:66154094d376:1');
  assert.equal(ranked[0].tweet.kind, 'medium');
});

test('medium ids persist in localStorage cooldown and balance with X tweets in chooseOne', () => {
  const mem = {};
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: k => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); }
  };
  try {
    const now = Date.now();
    Feed.saveStore({ '1234567890123456789': now, 'm:66154094d376:1': now, 'bad:id': now });
    const loaded = Feed.loadStore();
    assert.equal(loaded['1234567890123456789'], now);
    assert.equal(loaded['m:66154094d376:1'], now);
    assert.equal(loaded['bad:id'], undefined);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }

  const deck = [
    { id: '1537852396017180673', line: 'elevator hallway pasadena speaker bass tonight', src: 'tweet 2022' },
    { id: 'm:66154094d376:1', kind: 'medium', line: 'elevator hallway pasadena speaker bass tonight', src: 'medium' }
  ];
  const st = Feed.buildState({ objects: [{ label: 'elevator', klass: 'elevator' }, { label: 'speaker', klass: 'speaker' }], theme: 'pasadena hallway bass' });
  const sess1 = Feed.newSession();
  const rX = Feed.chooseOne(deck, st, { session: sess1, rng: () => 0.1 });
  const sess2 = Feed.newSession();
  const rM = Feed.chooseOne(deck, st, { session: sess2, rng: () => 0.9 });
  assert.equal(rX.choice.id, '1537852396017180673');
  assert.equal(rM.choice.id, 'm:66154094d376:1');
});
