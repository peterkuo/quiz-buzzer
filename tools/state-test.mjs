// Exercise the production event handlers with a deterministic clock. No browser or network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const storage = new Map();
const nodes = new Map();
const timers = new Map();
let now = 500;
function element(id) {
  if (!nodes.has(id)) nodes.set(id, {
    dataset:{}, options:[], add(option) { this.options.push(option); },
    setAttribute() {}, addEventListener(event, fn) {
      assert.ok(!this[event], 'Duplicate listener: ' + id + '.' + event);
      this[event] = fn;
    }
  });
  return nodes.get(id);
}
function advance(ms) {
  now += ms;
  for (const [fn, due] of timers) {
    if (due <= now) { timers.delete(fn); fn(); }
  }
}
const context = {
  URLSearchParams, Option: class {}, navigator:{languages:['en']}, location:{search:''},
  document:{documentElement:{}, getElementById:element, querySelectorAll:()=>[], addEventListener(){}},
  window:{addEventListener(){}}, performance:{now:()=>now},
  localStorage:{getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v)},
  setTimeout(fn, ms) { timers.set(fn, now + ms); return fn; },
  clearTimeout:fn=>timers.delete(fn), requestAnimationFrame:fn=>fn()
};
for (const file of ['version','locales','app']) {
  runInNewContext(readFileSync(new URL('../'+file+'.js',import.meta.url),'utf8'),context,{filename:file+'.js'});
}
const read = expr => runInNewContext(expr,context);
const tap = i => element('zone'+i).pointerdown({button:0});
const click = id => element(id).onclick();
const scores = () => Array.from(read('state.scores'));
const seed = 20261228;
let random = seed;
const expected = [0,0,0,0];
let round = 0;
try {
  for (; round < 100; round++) {
    random = (Math.imul(1664525,random) + 1013904223) >>> 0;
    const first = random >>> 30;
    const next = (first + 1) % 4;
    for (let i=0; i<5; i++) click('reset');
    tap(first);
    assert.equal(read('winner'),null);
    advance(250);
    tap(first);
    advance(10);
    tap(next);
    click('passBtn');
    assert.equal(read('winner'),next);
    const stale = read('undoHandler');
    if (round % 2) {
      click('toastUndo');
      assert.equal(read('winner'),first);
      assert.ok(element('srStatus').textContent.includes(String(first + 1)));
    } else {
      click('reset');
      assert.equal(read('undoHandler'),null);
      advance(500);
      tap(next);
      stale();
      assert.equal(read('winner'),next);
    }
    const target = round % 2 ? first : next;
    for (let i=0; i<5; i++) click('award');
    expected[target]++;
    assert.deepEqual(scores(),expected);
    if (round % 3 === 0) {
      advance(150);
      tap(first);
      click('toastUndo');
      expected[target]--;
      assert.equal(read('winner'),first);
    }
    assert.deepEqual(scores(),expected);
    assert.deepEqual(Array.from(read('loadState().scores')),expected);
    assert.ok(timers.size <= 2);
  }
  click('clearScores');
  click('confirmClearScores');
  assert.deepEqual(scores(),[0,0,0,0]);
  click('toastUndo');
  assert.deepEqual(scores(),expected);
  advance(5000);
  assert.equal(timers.size,0);
  console.log('PASS state: 100 rounds, rapid reset/award, pass and score undo, reload, timers');
} catch (error) {
  console.error({seed,round,random});
  throw error;
}
