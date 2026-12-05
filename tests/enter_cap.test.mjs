// objects walking in must never be evicted mid-flight; when the cap is hit, the oldest settled group fades out
import test from 'node:test';
import assert from 'node:assert';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

const here = new URL('..', import.meta.url);
const st = readFileSync(new URL('assets/stage.js', here), 'utf8');

function kit(){
  const a = st.indexOf('function isEntering(g)');
  const b = st.indexOf('S.isEntering = isEntering');
  assert.ok(a > 0 && b > a, 'isEntering / evictCandidate block present');
  const src = st.slice(a, b);
  const S = {groups: []};
  const ctx = createContext({
    S,
    isNewestGroup: g => !!(g && g.newest),
    lastCutLiveOnStage: g => !!(g && g.lastLive),
    floorHolds: g => !!(g && g.floor),
    isCatalogAnim: g => !!(g && g.catalog),
    isHfGroup: g => !!(g && g.hf)
  });
  runInContext(src + '\nthis.k = {isEntering, evictable, evictCandidate, ROOM_EVICT};', ctx);
  return {S, k: ctx.k};
}
function group(opts){
  const cuts = opts.cuts || [{entering: !!opts.entering, dragging: !!opts.dragging}];
  return Object.assign({gone: false, map: false, live: false, born: 0, cuts}, opts, {cuts});
}

test('source: evictable skips mid-flight groups; room evicts use evictCandidate', ()=>{
  assert.match(st, /function isEntering\(g\)\{ return !!\(g && !g\.gone && \(g\.cuts \|\| \[\]\)\.some\(c => c\.entering\)\); \}/);
  assert.match(st, /function evictable\(g\)\{[^\n]*!isEntering\(g\) && !isNewestGroup\(g\)/);
  assert.match(st, /function evictable\(g\)\{[^\n]*!floorHolds\(g\) && !isCatalogAnim\(g\) && !isHfGroup\(g\)\)/);
  assert.match(st, /function evictCandidate\(why\)/);
  assert.match(st, /const old = evictCandidate\(why\);/);
  assert.match(st, /evictOldest\('live-room'\)/);
  assert.match(st, /evictOldest\('show-on-stage'\)/);
  assert.match(st, /fadeS: fade \? 1 : 1\.5/);
  assert.match(st, /Mid-flight walk-ins are never evicted/);
  assert.match(st, /\|\| isEntering\(g\)\) g\.offSince = 0;/);
  assert.match(st, /&& !isEntering\(g\)\)\{/);
});

test('a group still walking in is not evictable and is never the cap-evict pick', ()=>{
  const {S, k} = kit();
  const oldSettled = group({mid: 'old', born: 1, cuts: [{entering: false}]});
  const incoming = group({mid: 'in', born: 2, entering: true});
  S.groups = [oldSettled, incoming];
  assert.equal(k.isEntering(incoming), true);
  assert.equal(k.isEntering(oldSettled), false);
  assert.equal(k.evictable(incoming), false);
  assert.equal(k.evictable(oldSettled), true);
  assert.equal(k.evictCandidate('room'), oldSettled);
  assert.equal(k.evictCandidate('cap'), oldSettled);
});

test('when only the incoming group is evictable, the cap leaves it alone', ()=>{
  const {S, k} = kit();
  const incoming = group({mid: 'in', born: 1, entering: true});
  S.groups = [incoming];
  assert.equal(k.evictable(incoming), false);
  assert.equal(k.evictCandidate('room'), null);
  assert.equal(k.evictCandidate('cap'), null);
  assert.equal(k.evictCandidate('soft-cap'), null);
});

test('cap full of protected Hugging Face groups retires the oldest settled HF, not the walk-in', ()=>{
  const {S, k} = kit();
  const hfOld = group({mid: 'hf-old', born: 1, hf: true, cuts: [{entering: false}]});
  const hfOlder = group({mid: 'hf-older', born: 0, hf: true, cuts: [{entering: false}]});
  const incoming = group({mid: 'in', born: 9, entering: true});
  const floor = group({mid: 'floor', born: 0, floor: true, cuts: [{entering: false}]});
  S.groups = [hfOlder, hfOld, incoming, floor];
  assert.equal(k.evictable(hfOld), false);
  assert.equal(k.evictable(hfOlder), false);
  assert.equal(k.evictable(incoming), false);
  assert.equal(k.evictable(floor), false);
  assert.equal(k.evictCandidate('room'), hfOlder, 'oldest settled HF, not the floor hold and not the walk-in');
  assert.equal(k.evictCandidate('life'), null, 'life / offscreen still leave HF in place');
});

test('live-room prefers a settled non-live group before a settled live one', ()=>{
  const {S, k} = kit();
  const liveOld = group({mid: 'live', born: 1, live: true, cuts: [{entering: false}]});
  const still = group({mid: 'still', born: 2, cuts: [{entering: false}]});
  const incoming = group({mid: 'in', born: 3, entering: true});
  S.groups = [liveOld, still, incoming];
  assert.equal(k.evictCandidate('live-room'), still);
  assert.equal(k.evictCandidate('cap'), liveOld, 'ordinary cap still picks the oldest settled');
});
