/**
 * **`wireActions` — the one place authored JavaScript enters, by NAME (design §17.4).**
 *
 * The value grammar is bounded on purpose: arithmetic, comparisons, a fixed set of pure functions,
 * no `eval` and no `Function`. That is what lets a reader look at markup and know what it can do.
 * The cost is the last one percent — call an API client, format with `Intl`, run a calculation the
 * tier cannot express — and with no door for it the answer is "write a component", which throws
 * away the whole vocabulary for one line of logic.
 *
 * The properties that make it a door rather than a hole are what this file pins: the attribute
 * NAMES a function and never contains one, the registry is enumerable so "what JavaScript can this
 * page run" has a printable answer, and an action runs only while a handler is firing — otherwise
 * `data-vd-text="checkout()"` would charge a card on every re-render.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver',
  'CSSStyleSheet']) globalThis[k] = dom.window[k];
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

const { wireDirectives, expressions, interactions, wireActions, compileExpression, describeActions, settled,
  rejections, stateOf } = await load('directives');
wireDirectives([expressions, interactions]);

const seen = [];
wireActions({
  slug: (_ctx, _event, text) => String(text).toLowerCase().replace(/\s+/g, '-'),
  checkout: (ctx, event) => {
    seen.push([ctx.get('cart'), event.type]);
    ctx.set('status', 'sent');
    return 'ok';
  },
});

const doc = dom.window.document;
const mount = async (html) => {
  const host = doc.createElement('div');
  host.innerHTML = html;
  doc.body.appendChild(host);
  await settled();
  return host;
};
const click = (host, id) =>
  host.querySelector(`#${id}`).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

test('an action takes arguments from state and its return is written back', async () => {
  const host = await mount(`
    <div data-vd-state="{ title: 'Hello World', out: '' }">
      <button id="go" data-vd-on-click="{ out: slug(title) }">go</button>
    </div>`);
  click(host, 'go');
  await settled();
  assert.equal(stateOf(host.querySelector('[data-vd-state]')).out, 'hello-world',
    'arguments in, value out — the compute case needs nothing but that');
  host.remove();
  await settled();
});

test('an action receives a Ctx and the event, and writes through the same door directives use', async () => {
  const host = await mount(`
    <div data-vd-state="{ cart: 3, status: '', res: '' }">
      <button id="buy" data-vd-on-click="{ res: checkout() }">buy</button>
    </div>`);
  click(host, 'buy');
  await settled();
  const carrier = host.querySelector('[data-vd-state]');
  assert.deepEqual(seen.at(-1), [3, 'click'], 'it read state through ctx and was told which event ran it');
  assert.equal(stateOf(carrier).status, 'sent', 'its write landed in the same store, not a private one');
  assert.equal(stateOf(carrier).res, 'ok', 'and the return value was assigned like any other');
  host.remove();
  await settled();
});

test('AN ACTION MAY NOT RUN IN A REFLECTION — the rule that keeps this a door', async () => {
  const host = await mount(`
    <div data-vd-state="{ title: 'Hello World' }">
      <b id="r" data-vd-text="slug(title)"></b>
    </div>`);
  const codes = rejections(host.querySelector('#r')).map((r) => r.code);
  assert.ok(codes.includes('action-outside-handler'),
    'a reflection re-runs whenever its inputs change, so `data-vd-text="checkout()"` would charge ' +
    'a card on every render — an author reaching for an action is thinking about an event');
  assert.equal(host.querySelector('#r').textContent, '', 'and nothing was rendered from it');
  host.remove();
  await settled();
});

test('an unregistered name is refused at CALL time, with the registry named', async () => {
  const host = await mount(`
    <div data-vd-state="{ out: '' }">
      <button id="bad" data-vd-on-click="{ out: nope() }">x</button>
    </div>`);
  click(host, 'bad');
  await settled();
  const complaint = rejections(host.querySelector('#bad')).find((r) => r.code === 'unknown-action');
  assert.ok(complaint, 'it PARSES now: a registry is dynamic, so a parse-time snapshot of one is wrong');
  if (!isProduction) {
    assert.match(complaint.message, /"nope" is not a pure function or a registered action/);
    assert.match(complaint.fix, /slug|checkout/, 'and the fix lists what IS registered');
  }
  assert.equal(stateOf(host.querySelector('[data-vd-state]')).out, '', 'nothing was written');
  host.remove();
  await settled();
});

test('the registry is enumerable — that is most of why actions are named at all', () => {
  const names = describeActions();
  assert.ok(names.includes('slug') && names.includes('checkout'));
  assert.deepEqual(names, [...names].sort(), 'sorted, so a generated page or a diff does not churn');
  /** THE POINT: "what JavaScript can this page run" has a printable answer. */
  assert.ok(names.length > 0, 'the control');
});

test('copy-done: success writes the flag, and it self-clears for the badge pattern', async () => {
  const written = [];
  /** globalThis.navigator is getter-only in node 21+ — define over it, restore after. */
  const restore = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { writeText: (t) => { written.push(t); return Promise.resolve(); } } },
  });
  try {
    const host = doc.createElement('div');
    host.innerHTML = `
      <div data-vd-state="{ copied: false }">
        <button data-vd-copy="hello" data-vd-copy-done="copied">copy</button>
        <span data-vd-show="copied">Copied!</span>
      </div>`;
    doc.body.appendChild(host);
    await settled();
    host.querySelector('button').click();
    await new Promise((r) => setTimeout(r, 20));
    await settled();
    assert.deepEqual(written, ['hello'], 'the text reached the clipboard');
    assert.equal(stateOf(host.firstElementChild).copied, true, 'the flag flipped — the badge shows');
    assert.equal(host.querySelector('span').hidden, false);
    await new Promise((r) => setTimeout(r, 2100));
    await settled();
    assert.equal(stateOf(host.firstElementChild).copied, false, 'and self-cleared two seconds on');
    host.remove();
    await settled();
  } finally {
    if (restore) Object.defineProperty(globalThis, 'navigator', restore);
  }
});

test('scroll-lock compensates the vanished scrollbar and RESTORES the author\'s inline styles', async () => {
  const root = doc.documentElement;
  Object.defineProperty(root, 'clientWidth', { configurable: true, value: 1000 });
  root.style.overflow = 'auto';
  root.style.paddingRight = '3px';
  try {
    const host = doc.createElement('div');
    host.innerHTML = `
      <div data-vd-state="{ open: false }">
        <aside data-vd-scroll-lock="open"></aside>
        <button data-vd-on-click="{ open: !open }">toggle</button>
      </div>`;
    doc.body.appendChild(host);
    await settled();
    const toggle = () => { host.querySelector('button').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })); };
    toggle(); await settled();
    assert.equal(root.style.overflow, 'hidden', 'locked');
    assert.equal(root.style.paddingRight, `${dom.window.innerWidth - 1000}px`,
      'padding sized to the vanished scrollbar — the page must not shift sideways');
    toggle(); await settled();
    assert.equal(root.style.overflow, 'auto', 'the AUTHOR\'S overflow came back, not empty string');
    assert.equal(root.style.paddingRight, '3px', 'and the author\'s padding');
    host.remove();
    await settled();
  } finally {
    delete root.style.overflow;
    root.style.overflow = '';
    root.style.paddingRight = '';
  }
});

/**
 * **What an author's code throws is reported under one of our codes, whatever code it brings.** A `DOMException`'s is a
 * number (a bad selector was filed under `12`), Node's and many libraries' are strings (`ENOENT`), and `null` has none to
 * read: the TypeError that reading it raised left the `catch`. Four catches: a delegated event, `init`, a watch, a
 * directive's own apply. Each row: what is thrown, what development says of it, and our own code where it is a refusal of
 * ours thrown on through an author's code.
 */
const ourRefusal = () => {
  try { compileExpression('nowhere()')(); } catch (error) { return error; }
  assert.fail('CONTROL: it was refused');
};
const THROWN = {
  DOMException: [() => new dom.window.DOMException('not a selector', 'SyntaxError'), 'not a selector'],
  null: [() => null, 'null'],
  undefined: [() => undefined, 'undefined'],
  string: [() => 'only words', 'only words'],
  symbol: [() => Symbol('odd'), 'Symbol(odd)'],
  'object without a prototype': [() => Object.create(null), 'object'],
  'getter that throws': [() => ({ get code() { throw new Error('again'); } }), 'object'],
  'error with a string code': [() => Object.assign(new Error('no such file'), { code: 'ENOENT' }), 'ENOENT: no such file'],
  'error whose message has its code': [() => Object.assign(new Error('ENOENT: no such file'), { code: 'ENOENT' }), 'ENOENT: no such file'],
  'error with a code and arguments': [() => Object.assign(new Error('reverted'), { code: 'CALL_EXCEPTION', args: ['one', 'two'] }), 'CALL_EXCEPTION: reverted'],
  'error with a mark like ours': [() => Object.assign(new Error('no'), { code: 'E_DENIED', refused: true }), 'E_DENIED: no'],
  'error with a code and a place': [() => Object.assign(new Error('bad'), { code: 'E_PARSE', at: '3' }), 'E_PARSE: bad'],
  'refusal of ours': [ourRefusal, 'nowhere', 'unknown-action'],
};
wireActions({ fail: (_ctx, _event, what) => { throw THROWN[what][0](); } });
wireDirectives({ name: 'fail-now', value: 'literal', docs: { summary: 'Throws what it is asked to.', example: 'data-vd-fail-now="null"' }, apply: (_el, what) => { throw THROWN[what][0](); } });
for (const [what, [make, text, own]] of Object.entries(THROWN)) {
  test(`a thrown ${what} is reported by a string code, wherever it was thrown`, async () => {
    if (what === 'DOMException') assert.equal(make().code, 12, 'CONTROL: its code is a number');
    const loud = [];
    const onError = (event) => { loud.push(event.message); event.preventDefault(); };
    dom.window.addEventListener('error', onError);
    const host = await mount(`
      <div data-vd-state="{ out: 0, after: 0, box: 0 }">
        <button id="event" data-vd-on-click="{ out: fail('${what}') }">go</button>
        <button id="good" data-vd-on-click="{ after: 1 }">go</button>
        <i id="apply" data-vd-fail-now="${what}"></i>
        <i id="watch" data-vd-state="{ n: 0, seen: 0 }" data-vd-watch="{ n: { seen: box.bad } }"></i>
      </div>`);
    /** No action runs in `init` (there is no event), so its throw is a getter's. */
    stateOf(host.querySelector('[data-vd-state]')).box = { get bad() { throw make(); } };
    const late = doc.createElement('i');
    late.id = 'init';
    late.setAttribute('data-vd-init', '{ out: box.bad }');
    host.querySelector('[data-vd-state]').append(late);
    stateOf(host.querySelector('#watch')).n = 1;
    click(host, 'event');
    click(host, 'good');
    await settled();
    dom.window.removeEventListener('error', onError);
    for (const id of ['event', 'init', 'apply', 'watch']) {
      const said = rejections(host.querySelector(`#${id}`));
      assert.deepEqual(said.map((r) => r.code), [own ?? 'directive-threw'], `${id}: one refusal, under a code of ours`);
      if (!isProduction) assert.equal(said[0].message.split(text).length - 1, 1, `${id}: and it says what was thrown, once: ${said[0].message}`);
    }
    assert.deepEqual(loud, [], 'nothing left a catch');
    assert.equal(stateOf(host.querySelector('[data-vd-state]')).after, 1, 'and the next handler ran');
    host.remove();
    await settled();
  });
}

test('a handler that cannot be parsed keeps the parser\'s code, and says the text it choked on', async () => {
  const host = await mount('<div data-vd-state="{ n: 0 }"><button id="bad" data-vd-on-click="{ n: ( 1 }">go</button></div>');
  click(host, 'bad');
  const [said, ...more] = rejections(host.querySelector('button'));
  assert.equal(said.code, 'expr-unclosed-paren');
  assert.equal(more.length, 0);
  if (!isProduction) assert.match(said.message, /\{ n: \( 1 \}.*expected "\)"/);
  host.remove();
  await settled();
});
