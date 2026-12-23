/**
 * **`@verajs/directives/poll`: a fetch with `every` asks again on its rhythm.** The rules are the shared fixture's
 * (`docs/directives-spec/fixtures/polling-rhythm.json`): its tables against the pure functions, its sequences against the
 * module on a held clock. Then the whole path, a wired page with a `fetch` of its own: what is asked, what is applied and
 * what stops. Its own file, so its own process: the remote pack's settings are the page's.
 */
import assert from 'node:assert/strict';
import test, { mock } from 'node:test';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';
import { printed } from './console-args.mjs';
import { cappedWait, catchUpWait, nextStep, rhythmOf, span } from '../packages/directives/src/poll-rhythm.ts';

const fixture = JSON.parse(readFileSync(new URL('../docs/directives-spec/fixtures/polling-rhythm.json', import.meta.url), 'utf8'));

/** Node's own, for the page that is a plain EventTarget: jsdom's replaces it below. */
const NodeEvent = Event;
const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://127.0.0.1/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element', 'DocumentFragment', 'Text',
  'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet', 'location', 'AbortController', 'AbortSignal']) globalThis[k] = dom.window[k];
const doc = dom.window.document;
let isHidden = false;
Object.defineProperty(doc, 'hidden', { configurable: true, get: () => isHidden });

const { wireDirectives, expressions, interactions, remote, rejections, stateOf } = await load('directives');
const { poll } = await load('directives/poll');

/* ── the fixture ─────────────────────────────────────────────────────────────────────────── */

test('the pure rules answer every row of the shared fixture', () => {
  const rows = { spans: 12, rhythms: 3, nextStep: 6, cappedWait: 3, catchUpWait: 4 };
  for (const [table, count] of Object.entries(rows)) assert.equal(fixture[table].length, count, `CONTROL: ${table} has its rows`);
  for (const row of fixture.spans) assert.equal(span(row.in), row.ms, `span '${row.in}'`);
  for (const row of fixture.rhythms) assert.deepEqual(rhythmOf(row.in), row.ms, `rhythm '${row.in}'`);
  for (const row of fixture.nextStep) assert.equal(nextStep(row.step, row.answer === 'true', row.length), row.next, row.why);
  for (const row of fixture.cappedWait) assert.equal(cappedWait(row.left, row.first), row.wait, row.why);
  for (const row of fixture.catchUpWait) assert.equal(catchUpWait(row.since, row.first), row.wait, row.why);
});

/** The clock held at 0, and the timers that are set, as the times they are due. */
const holdClock = () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const { setTimeout: set, clearTimeout: clear } = globalThis;
  const due = new Map();
  globalThis.setTimeout = (then, wait) => {
    const id = set(() => { due.delete(id); then(); }, wait);
    due.set(id, Date.now() + wait);
    return id;
  };
  globalThis.clearTimeout = (id) => { due.delete(id); clear(id); };
  return {
    due: () => [...due.values()],
    release: () => {
      Object.assign(globalThis, { setTimeout: set, clearTimeout: clear });
      mock.timers.reset();
    },
  };
};

test('the module follows every sequence of the shared fixture, with one timer at most', () => {
  assert.equal(fixture.sequences.length, 7, 'CONTROL: the fixture has its sequences');
  for (const { name, rhythm, idleMs, events } of fixture.sequences) {
    const clock = holdClock();
    try {
      const page = Object.assign(new EventTarget(), { hidden: false });
      const WHEN = Symbol('when');
      let isOn = true;
      let calls = 0;
      let body = 0;
      let event;
      const perElement = poll();
      const apply = () => perElement({
        element: { ownerDocument: page },
        context: { eval: (value) => (value === WHEN ? isOn : value), reject: (code) => assert.fail(`${name}: ${code}`) },
        cfg: { every: rhythm.join(' '), idle: String(idleMs), when: WHEN },
        method: 'GET',
        href: '/thread',
        call: () => {
          if (event.formSending) return;
          calls++;
          if (event.answer === 'true') body++;
          if (event.answer !== 'failed') polling.answer(String(body), true);
          polling.end();
        },
      });
      let polling = apply();
      for (event of events) {
        const before = calls;
        mock.timers.tick(event.t - Date.now());
        if (event.ev === 'hidden' || event.ev === 'shown') {
          page.hidden = event.ev === 'hidden';
          page.dispatchEvent(new NodeEvent('visibilitychange'));
        } else if (event.ev === 'input') page.dispatchEvent(new NodeEvent('keydown'));
        else if (event.ev !== 'tick') {
          isOn = event.ev === 'when-on';
          polling.stop();
          polling = apply();
        }
        mock.timers.tick(0);
        const waiting = clock.due();
        assert.ok(waiting.length <= 1, `${name} @${event.t}: ${waiting.length} timers`);
        assert.deepEqual({ call: calls > before, next: waiting[0] ?? null }, event.expect, `${name} @${event.t}`);
      }
      polling.stop();
      assert.deepEqual(clock.due(), [], `${name}: stop leaves no timer`);
    } finally {
      clock.release();
    }
  }
});

/* ── a wired page ────────────────────────────────────────────────────────────────────────── */

const turns = async () => { for (let i = 0; i < 8; i++) await new Promise((resolve) => setImmediate(resolve)); };
const said = [];
console.warn = (...args) => { said.push(printed(args).join(' ')); };

/** Before `poll` is wired: the pack takes its options when it is connected, and an element keeps what it was set up with. */
test('`every` on a page without the module asks once, and development names what is missing', async () => {
  wireDirectives([expressions, interactions, remote()]);
  const clock = holdClock();
  const asked = [];
  globalThis.fetch = async (url) => { asked.push(url); return answerOf(url, '{}', 'application/json'); };
  try {
    doc.body.innerHTML = `<p data-vd-state="{ n: 0 }"><b data-vd-fetch="{ url: '/a', on: 'load', every: '1s' }"></b><i data-vd-fetch="{ url: '/b', on: 'load' }"></i></p>`;
    await turns();
    mock.timers.tick(10_000);
    await turns();
    assert.equal(asked.length, 2, 'each asked at load, and never again');
    assert.equal(said.filter((line) => line.includes('fetch-poll-unwired')).length, isProduction ? 0 : 1, said.join(' | '));
  } finally {
    await leave(clock);
  }
});

/** A `null` body is a 204, which has no type either. */
const answerOf = (url, body, type = 'text/html') =>
  Object.defineProperties(new Response(body, body === null ? { status: 204 } : { headers: { 'content-type': type } }), { url: { value: String(url) }, type: { value: 'basic' } });
const leave = async (clock) => {
  doc.body.textContent = '';
  await turns();
  const left = clock.due();
  clock.release();
  assert.deepEqual(left, [], 'an element that left keeps no timer');
};

/**
 * A page whose requests are answered by hand: `asked` lists them, `answer` answers the oldest one still out. `pass` moves
 * the clock and lets everything it started settle.
 */
let isWired = false;
const open = async (markup) => {
  if (!isWired) wireDirectives([remote({ poll })]);
  isWired = true;
  isHidden = false;
  const clock = holdClock();
  const asked = [];
  const out = [];
  globalThis.fetch = (url, { signal, method }) => new Promise((resolve, reject) => {
    const { pathname } = new URL(url);
    asked.push(`${method} ${pathname}`);
    const request = { url, resolve, reject };
    out.push(request);
    signal.addEventListener('abort', () => {
      out.splice(out.indexOf(request), 1);
      reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    });
  });
  doc.body.innerHTML = markup;
  await turns();
  return {
    asked,
    out,
    timers: clock.due,
    pass: async (ms) => { mock.timers.tick(ms); await turns(); },
    answer: async (body, type) => {
      const request = out.shift();
      assert.ok(request, 'CONTROL: a request is out');
      request.resolve(answerOf(request.url, body, type));
      await turns();
    },
    fail: async () => { out.shift().reject(new Error('offline')); await turns(); },
    close: () => leave(clock),
    release: clock.release,
  };
};
const $ = (selector) => doc.querySelector(selector);
const page = (entries, more = '') =>
  `<div id="page" data-vd-state="{ on: true, at: '/a', n: 0 }"><button id="ask" data-vd-fetch="{ url: at, into: '#out', ${entries} }">ask</button>${more}<div id="out"></div></div>`;
/** What the page has refused since the last row asked. */
const refused = () => rejections().map(({ code }) => code);

/** One page, and nothing of it left behind; a row that fails says so itself, not through what it left. */
const row = (name, markup, body) => test(name, async () => {
  const at = await open(markup);
  try {
    await body(at);
  } catch (error) {
    doc.body.textContent = '';
    await turns();
    at.release();
    throw error;
  }
  await at.close();
});

row('the first call waits; a tick that brings the same body leaves the region alone, and another is swapped in', page("every: '1s 5s'"), async (at) => {
  assert.deepEqual(at.asked, [], 'the page is the first answer');
  await at.pass(999);
  assert.deepEqual(at.asked, []);
  await at.pass(1);
  assert.deepEqual(at.asked, ['GET /a']);
  await at.answer('<input id="typed">');
  const typed = $('#typed');
  assert.ok(typed, 'the first answer is applied');
  await at.pass(1000);
  assert.equal(at.asked.length, 1, 'it had no other to differ from, so it steps on');
  await at.pass(4000);
  await at.answer('<input id="typed">');
  assert.equal($('#typed'), typed, 'the same body: the reader keeps the input they are typing in');
  await at.pass(5000);
  await at.answer('<input id="typed" value="new">');
  assert.notEqual($('#typed'), typed, 'another body is applied');
  await at.pass(1000);
  assert.equal(at.asked.length, 4, 'and starts the rhythm again');
  await at.answer('<input id="typed" value="new">');
});

row('a tick whose answer is refused for its type writes nothing and polls on; the last good body is still the one compared with', page("every: '1s 5s', status: 'state'").replace('n: 0', "n: 0, state: 'new'"), async (at) => {
  await at.pass(1000);
  await at.answer('<i id="kept"></i>');
  const kept = $('#kept');
  const before = refused().length;
  await at.pass(5000);
  await at.answer('not markup', 'text/plain');
  assert.deepEqual(refused().slice(before), ['fetch-not-html']);
  assert.equal($('#kept'), kept, 'nothing is written');
  assert.equal(stateOf($('#page')).state, 'error', 'as a failed answer');
  assert.equal(at.timers().length, 1, 'it polls on');
  await at.pass(5000);
  await at.answer('<i id="kept"></i>');
  assert.equal(at.asked.length, 3, 'CONTROL: it asked again');
  assert.equal($('#kept'), kept, 'the body it has: left alone');
  assert.equal(stateOf($('#page')).state, 'idle');
  await at.pass(5000);
  await at.answer('<i id="next"></i>');
  assert.ok($('#next'), 'another body is applied');
});

row('a tick answered 204 keeps what is there and polls on', page("every: '1s 5s'"), async (at) => {
  await at.pass(1000);
  await at.answer('<i id="kept"></i>');
  const kept = $('#kept');
  const before = refused().length;
  await at.pass(5000);
  await at.answer(null);
  assert.deepEqual(refused().slice(before), []);
  assert.equal($('#kept'), kept);
  await at.pass(5000);
  await at.answer('<i id="next"></i>');
  assert.equal(at.asked.length, 3, 'CONTROL: it asked again');
  assert.ok($('#next'), 'another body is applied');
});

row("a click's answer is always applied, the same body or not", page("every: '1s 5s'"), async (at) => {
  await at.pass(1000);
  await at.answer('<i id="was"></i>');
  const was = $('#was');
  $('#ask').click();
  await turns();
  await at.answer('<i id="was"></i>');
  assert.ok($('#was'), 'CONTROL: the region holds the answer');
  assert.notEqual($('#was'), was);
});

row('a tick finds a request out: it asks nothing, aborts nothing and waits the same step again', page("every: '1s 5s'"), async (at) => {
  await at.pass(500);
  $('#ask').click();
  await turns();
  assert.equal(at.out.length, 1, 'CONTROL: the click is out');
  await at.pass(500);
  assert.deepEqual([at.asked.length, at.out.length], [1, 1]);
  assert.deepEqual(at.timers(), [2000], 'the first step, not the second');
  await at.answer('<i id="late"></i>');
  assert.ok($('#late'), 'and the click still gets its answer');
});

row("a tick never writes 'loading' to `status`; how it ends is written, and a click writes both", page("every: '1s 5s', status: 'state'").replace('n: 0', "n: 0, state: 'new'"), async (at) => {
  const state = stateOf($('#page'));
  await at.pass(1000);
  assert.deepEqual([at.out.length, state.state], [1, 'new'], 'a tick is out');
  await at.fail();
  assert.equal(state.state, 'error');
  await at.pass(5000);
  assert.deepEqual([at.out.length, state.state], [1, 'error']);
  await at.answer('<i></i>');
  assert.equal(state.state, 'idle');
  $('#ask').click();
  await turns();
  assert.equal(state.state, 'loading', 'CONTROL: a click says it');
  await at.answer('<i></i>');
  assert.equal(state.state, 'idle');
});

row('a click while a tick is out takes its place: the aborted tick is no answer, so the rhythm does not step', page("every: '1s 5s'"), async (at) => {
  await at.pass(1000);
  $('#ask').click();
  await turns();
  assert.deepEqual([at.asked.length, at.out.length], [2, 1], 'CONTROL: the tick was aborted');
  assert.deepEqual(at.timers(), [2000]);
  await at.answer('<i></i>');
  assert.deepEqual(at.timers(), [6000], 'one answer, one step');
});

/** An element whose arrival asks again, at once and once: the request inside starts while the one that brought it is being applied. */
let asksAgain = false;
let arrived = 0;
customElements.define('asks-again', class extends HTMLElement {
  connectedCallback() {
    arrived++;
    if (!asksAgain) return;
    asksAgain = false;
    /** Not `click()`: called inside another `click()` of the same element, it does nothing (HTML Standard). */
    $('#ask').dispatchEvent(new dom.window.Event('click'));
  }
});
row('an answer from the cache whose own markup asks again steps the rhythm once', page("every: '1s 5s 9s 13s', cache: 60"), async (at) => {
  $('#ask').click();
  await turns();
  await at.answer('<asks-again></asks-again>');
  assert.deepEqual(at.timers(), [5000], 'CONTROL: one answer, one step');
  assert.equal(arrived, 1);
  asksAgain = true;
  $('#ask').click();
  await turns();
  assert.equal(arrived, 3, 'CONTROL: the cached answer was applied, and the one it asked for inside it');
  assert.equal(at.asked.length, 1, 'CONTROL: both answers came from the cache');
  assert.deepEqual(at.timers(), [9000], 'two answers, the first one replaced before it ended: one step');
});

row('a failure steps on, and the poll goes on', page("every: '1s 5s'"), async (at) => {
  await at.pass(1000);
  await at.fail();
  assert.deepEqual(at.timers(), [6000]);
  await at.pass(5000);
  assert.equal(at.asked.length, 2);
  await at.answer('<i></i>');
});

row('a hidden page asks nothing; shown again, it asks at once when the first wait has passed', page("every: '1s 5s'"), async (at) => {
  const show = async (visible) => { isHidden = !visible; doc.dispatchEvent(new dom.window.Event('visibilitychange')); await at.pass(0); };
  await show(false);
  assert.deepEqual(at.timers(), []);
  await at.pass(60_000);
  assert.deepEqual(at.asked, []);
  await show(true);
  assert.equal(at.asked.length, 1);
  await at.answer('<i></i>');
});

row('no input for `idle` stops it; input starts it again', page("every: '1s', idle: '3s'"), async (at) => {
  for (const body of ['1', '2']) { await at.pass(1000); await at.answer(body); }
  await at.pass(1000);
  assert.deepEqual([at.asked.length, at.timers().length], [2, 0], 'the third tick finds nobody there');
  await at.pass(60_000);
  assert.equal(at.asked.length, 2);
  doc.body.dispatchEvent(new dom.window.Event('pointerdown', { bubbles: true }));
  await at.pass(0);
  assert.equal(at.asked.length, 3);
  await at.answer('3');
});

row('`when` stops it and starts it again from state', page("every: '1s 5s', when: on"), async (at) => {
  const state = stateOf($('#page'));
  state.on = false;
  await turns();
  assert.deepEqual(at.timers(), []);
  await at.pass(60_000);
  assert.deepEqual(at.asked, []);
  state.on = true;
  await at.pass(0);
  assert.equal(at.asked.length, 1);
  await at.answer('<i></i>');
});

row('an element removed while it waits asks nothing more', page("every: '1s'"), async (at) => {
  assert.equal(at.timers().length, 1, 'CONTROL: it waits');
  $('#ask').remove();
  await turns();
  assert.deepEqual(at.timers(), []);
  await at.pass(10_000);
  assert.deepEqual(at.asked, []);
});

/** `on: 'load'` does not abort its request when the element is set up again or leaves, so each of these answers late. */
row("on: 'load', another address while the first request is out: its late answer moves neither the rhythm nor the last body", page("on: 'load', every: '1s 5s'"), async (at) => {
  assert.deepEqual(at.asked, ['GET /a']);
  stateOf($('#page')).at = '/b';
  await turns();
  assert.deepEqual(at.asked, ['GET /a', 'GET /b']);
  const before = at.timers();
  await at.answer('<i>a</i>');
  assert.deepEqual(at.timers(), before, "the first address's answer leaves the second's wait alone");
  await at.answer('<i>b</i>');
  assert.equal($('#out').textContent, 'b');
  assert.deepEqual(at.timers(), [5000], "/b's first answer had no other to differ from, so it steps on");
});

row("on: 'load', a tick still out when the address changes is not painted over the new one", page("on: 'load', every: '1s 5s 5s'"), async (at) => {
  await at.answer('<i>a</i>');
  await at.pass(5000);
  assert.deepEqual(at.asked, ['GET /a', 'GET /a'], 'CONTROL: a tick is out');
  stateOf($('#page')).at = '/b';
  await turns();
  const tick = at.out.shift();
  await at.answer('<i>b</i>');
  tick.resolve(answerOf(tick.url, '<i>a, late</i>'));
  await turns();
  assert.equal($('#out').textContent, 'b');
});

row("on: 'load', the element removed while its request is out: the late answer starts no timer", page("on: 'load', every: '1s 5s'"), async (at) => {
  $('#ask').remove();
  await turns();
  await at.answer('<i></i>');
  assert.deepEqual(at.timers(), []);
  await at.pass(10_000);
  assert.equal(at.asked.length, 1);
});

row('another address forgets the last body: the same text from it is applied', page("every: '1s 5s 9s'"), async (at) => {
  await at.pass(1000);
  await at.answer('<i id="same"></i>');
  const same = $('#same');
  stateOf($('#page')).at = '/b';
  await turns();
  assert.deepEqual(at.timers(), [2000], 'the rhythm starts again');
  await at.pass(1000);
  assert.deepEqual(at.asked, ['GET /a', 'GET /b']);
  await at.answer('<i id="same"></i>');
  assert.ok($('#same'), 'CONTROL: the region holds the answer');
  assert.notEqual($('#same'), same);
  assert.deepEqual(at.timers(), [7000], 'and the wait after it is the second, not the third');
});

row('a body that could not be applied is not tried again until it changes', page("every: '1s'").replace('id="out"', 'id="elsewhere"'), async (at) => {
  const missing = () => refused().filter((code) => code === 'fetch-target-missing').length;
  const before = missing();
  await at.pass(1000);
  await at.answer('<i>1</i>');
  assert.equal(missing(), before + 1);
  $('#elsewhere').id = 'out';
  await at.pass(1000);
  await at.answer('<i>1</i>');
  assert.deepEqual([missing(), $('#out').textContent], [before + 1, '']);
  await at.pass(1000);
  await at.answer('<i>2</i>');
  assert.equal($('#out').textContent, '2');
});

test('what cannot poll is refused by name, and its trigger still asks', async () => {
  for (const [entries, code, method] of [
    ["every: '1s', method: 'post'", 'fetch-poll-method', 'POST'],
    ["every: '1s', body: { n: n }", 'fetch-poll-method', 'POST'],
    ["every: 'soon'", 'fetch-bad-every', 'GET'],
    ["every: '1s 0'", 'fetch-bad-every', 'GET'],
  ]) {
    const before = refused().filter((one) => one === code).length;
    const at = await open(page(entries));
    try {
      assert.equal(refused().filter((one) => one === code).length, before + 1, `${entries}: ${code}`);
      assert.deepEqual(at.timers(), [], entries);
      $('#ask').click();
      await turns();
      assert.deepEqual(at.asked, [`${method} /a`], entries);
      await at.answer('<i></i>');
      assert.deepEqual(at.timers(), [], `${entries}: and its answer starts none`);
    } finally {
      await at.close();
    }
  }
});

row('an `idle` that is no span is refused by name, and it polls with the default', page("every: '1s', idle: 'never'"), async (at) => {
  assert.ok(refused().includes('fetch-bad-idle'));
  await at.pass(1000);
  assert.equal(at.asked.length, 1);
  await at.answer('<i></i>');
});

test('a fetch without `every` gets no timer and no listener on a page that has the module', async () => {
  const heard = [];
  const { addEventListener } = doc;
  doc.addEventListener = function (type, ...rest) { heard.push(type); return addEventListener.call(this, type, ...rest); };
  try {
    const plain = await open(page("on: 'click'"));
    assert.ok(!heard.includes('visibilitychange') && !plain.timers().length);
    await plain.close();
    const polled = await open(page("every: '1s'"));
    assert.ok(heard.includes('visibilitychange'), 'CONTROL: `every` listens');
    await polled.close();
  } finally {
    delete doc.addEventListener;
  }
});
