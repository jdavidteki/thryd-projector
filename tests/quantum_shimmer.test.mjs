// v706: quantum shimmer — objects tied to an unsettled open state or a live pair shimmer faintly; solid once settled.
import test from 'node:test';
import assert from 'node:assert';
import {readFileSync} from 'node:fs';
const here = new URL('..', import.meta.url);
const rd = p => readFileSync(new URL(p, here), 'utf8');
const src = rd('assets/quantum_shimmer.js'), html = rd('index.html'), stage = rd('assets/stage.js'), phone = rd('phone.html');

function el(){ const s = new Set(); return {isConnected: true, className: 'gcut fl', dataset: {},
  classList: {contains: c => s.has(c), toggle: (c, on) => { on ? s.add(c) : s.delete(c); return on; }}}; }
function boot(path){
  const styles = [];
  const win = {location: {pathname: path || '/thryd-projector/'}, fetch: () => Promise.resolve({ok: false}), setInterval: () => 0,
    document: {hidden: false, head: {appendChild: n => styles.push(n)}, documentElement: {}, createElement: () => ({})}};
  new Function('window', 'globalThis', src)(win, win);
  return {win, styles};
}

test('shimmer on for a live pair / unsettled open state, solid once settled', () => {
  const {win} = boot();
  const Q = win.ThrydQ; assert.ok(Q);
  Q.setData({items: [{run: 'run-17efb0', key: 'car', state: 'shimmer'}, {run: 'run-6fb0c0', key: 'the-sister', state: 'shimmer'}]});
  const car = {el: el(), label: 'car', sid: 'car_17efb0', g: {run: 'run-17efb0'}};
  const other = {el: el(), label: 'car', sid: null, g: {run: 'run-6fb0c0'}};      // same word, another agenda: not tied
  const sis = {el: el(), label: 'The sister', sid: null, g: {run: 'run-6fb0c0'}};
  [car, other, sis].forEach(Q.mark);
  assert.equal(car.el.classList.contains('gq'), true);
  assert.equal(other.el.classList.contains('gq'), false);
  assert.equal(sis.el.classList.contains('gq'), true);
  Q.setData({items: [{run: 'run-17efb0', key: 'car', state: 'solid'}]});      // collapsed -> solid
  assert.equal(car.el.classList.contains('gq'), false);
  assert.equal(car.el.dataset.q, 'solid');
  assert.equal(sis.el.classList.contains('gq'), false);
});

test('cheap: at most 6 cuts shimmer at once; fx cuts are left alone', () => {
  const {win} = boot(); const Q = win.ThrydQ;
  Q.setData({items: [{run: 'run-a', key: 'cup', state: 'shimmer'}]});
  const cuts = Array.from({length: 9}, () => ({el: el(), label: 'cup', g: {run: 'run-a'}}));
  cuts.forEach(Q.mark);
  assert.equal(cuts.filter(c => c.el.classList.contains('gq')).length, 6);
  const fx = {el: el(), label: 'cup', g: {run: 'run-a'}}; fx.el.className = 'gcut gfx-rain';
  Q.setData({items: [{run: 'run-a', key: 'cup', state: 'shimmer'}]}); Q.mark(fx);
  assert.equal(fx.el.classList.contains('gq'), false);
});

test('reduced motion: no animation, static glow only; dragging stops it', () => {
  const {styles} = boot(); const css = styles[0].textContent;
  assert.match(css, /prefers-reduced-motion:reduce\)\{#gstage \.gcut\.gq,#gstage \.gcut\.fl\.gq\{animation:none/);
  assert.match(css, /\.gcut\.gq\[data-dragging="1"\]\{animation:none\}/);
  assert.match(css, /mcfloat var\(--fd,7s\)[^}]*gqsh/);       // keeps the idle float
});

test('never on phone.html', () => {
  const {win} = boot('/thryd-projector/phone.html');
  assert.equal(win.ThrydQ, undefined);
  assert.doesNotMatch(phone, /quantum_shimmer/);
});

test('wired: loaded before stage.js, stage marks each cut, versions bumped', () => {
  assert.match(html, /'quantum_shimmer\.js\?v=1','cut_animate\.js\?v=1','stage\.js\?v=688'/);
  assert.match(stage, /ThrydQ\.mark\(cut\)/);
  assert.match(html, /var VER=706,/);
  assert.equal(JSON.parse(rd('data/version.json')).v, 706);
});
