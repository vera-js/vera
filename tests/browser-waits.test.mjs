/**
 * **A browser test waits for an event, never for a time** (2026-11-20). Two tests flaked on a loaded Windows machine,
 * and both had one shape: sleep a fixed time, then assert. One slept 200 ms for an image's `onerror` and read the
 * handler as not run; the other sampled a transition once at 120 ms. When the assertion is that something did NOT
 * happen, a fixed sleep cannot even fail: a late event lands in a later test instead. Read from a parse of every file in
 * tests/browser:
 *
 * - no file defines its own `until` (tests/browser/until.js is the one: `until(predicate, what, timeout)`);
 * - no `until` label is a template literal that reads live state (a call with no arguments, `activeElement`): it is
 *   read once, at the call, so a timeout named the state the wait started with; such a label is a function, which
 *   `until` calls when time runs out;
 * - no statement that sleeps a fixed time (`await new Promise((r) => setTimeout(r, N))`, N > 0, or `await settle(N)`
 *   through a local helper of that shape) is followed directly by an `expect(…)`. Wait for the event with `until`, or, for an absence, for a sentinel shown to have fired. A
 *   zero-delay yield orders tasks and measures no time, so it passes; so does `frames()`, a paint.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** The delay argument of `new Promise((r) => setTimeout(r, delay))`, or null. */
const timerDelay = (e) => {
  if (!e || !ts.isNewExpression(e) || e.expression.getText() !== 'Promise') return null;
  const [executor] = e.arguments ?? [];
  if (!executor || !(ts.isArrowFunction(executor) || ts.isFunctionExpression(executor))) return null;
  const call = ts.isCallExpression(executor.body) ? executor.body : null;
  if (!call || call.expression.getText() !== 'setTimeout' || call.arguments.length !== 2) return null;
  return call.arguments[1];
};
/**
 * A local sleep helper, as `[name, delay]`: `const settle = (ms) => new Promise((r) => setTimeout(r, ms))` (delay null:
 * the caller's one argument) or `const settle = () => new Promise((r) => setTimeout(r, 80))` (the literal it fixes).
 */
const helperOf = (node) => {
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer || !ts.isArrowFunction(node.initializer)) return null;
  const params = node.initializer.parameters;
  const delay = timerDelay(node.initializer.body);
  if (!delay) return null;
  if (params.length === 0) return ts.isNumericLiteral(delay) ? [node.name.text, delay] : null;
  return params.length === 1 && ts.isIdentifier(params[0].name) && delay.getText() === params[0].name.text ? [node.name.text, null] : null;
};
/** A timer bound to a name, as `[name, delay]`: `const past = new Promise((r) => setTimeout(r, 300))`, awaited later. */
const timerOf = (node) => {
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name) || !node.initializer) return null;
  const delay = timerDelay(node.initializer);
  return delay && ts.isNumericLiteral(delay) ? [node.name.text, delay] : null;
};
/** The delay of a statement that is exactly a fixed sleep, or null: `await new Promise((r) => setTimeout(r, N))`, a call
 *  to a helper in `helpers` (`await settle(N)`, or `await settle()` for one that fixes its delay), or `await past` for a
 *  timer bound in `timers`. */
const sleepOf = (statement, helpers, timers, times) => {
  const e = ts.isExpressionStatement(statement) && ts.isAwaitExpression(statement.expression) ? statement.expression.expression : null;
  if (e && ts.isIdentifier(e) && timers.has(e.text)) return Number(timers.get(e.text).text);
  const name = e && ts.isCallExpression(e) && ts.isIdentifier(e.expression) && helpers.has(e.expression.text) ? e.expression.text : null;
  const fixed = name ? helpers.get(name) : null;
  const delay = name === null ? timerDelay(e)
    : fixed ? (e.arguments.length === 0 ? fixed : null)
    : e.arguments.length === 1 ? e.arguments[0] : null;
  if (delay && ts.isIdentifier(delay) && times.has(delay.text)) return Number(times.get(delay.text));
  return delay && ts.isNumericLiteral(delay) ? Number(delay.text) : null;
};
const isExpect = (statement) => {
  if (!ts.isExpressionStatement(statement)) return false;
  let e = statement.expression;
  while (ts.isCallExpression(e) || ts.isPropertyAccessExpression(e)) e = e.expression;
  return ts.isIdentifier(e) && e.text === 'expect';
};

/** An expect anywhere inside `node`. */
const asserts = (node) => isExpect(node) || (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'expect') || ts.forEachChild(node, asserts) === true;

/** The waits that end a sleep's reach: until, ever, failedLoad and whenDefined by name, and a promise that is not a timer (an event). */
const EVENT_WAITS = new Set(['until', 'ever', 'whenDefined', 'failedLoad']);
const waitsForEvent = (statement, helpers) => {
  const e = ts.isExpressionStatement(statement) && ts.isAwaitExpression(statement.expression) ? statement.expression.expression
    : ts.isVariableStatement(statement) && statement.declarationList.declarations.length === 1 && statement.declarationList.declarations[0].initializer
      && ts.isAwaitExpression(statement.declarationList.declarations[0].initializer) ? statement.declarationList.declarations[0].initializer.expression
    : null;
  if (!e) return false;
  if (ts.isNewExpression(e)) return e.expression.getText() === 'Promise' && timerDelay(e) === null;
  if (!ts.isCallExpression(e)) return false;
  const callee = ts.isIdentifier(e.expression) ? e.expression.text : ts.isPropertyAccessExpression(e.expression) ? e.expression.name.text : null;
  return callee !== null && EVENT_WAITS.has(callee) && !helpers.has(callee);
};

/** Whether `node` reads state that changes while a wait runs: a call with no arguments, or `activeElement`. */
const readsLive = (node) =>
  (ts.isCallExpression(node) && node.arguments.length === 0) ||
  (ts.isPropertyAccessExpression(node) && node.name.text === 'activeElement') ||
  ts.forEachChild(node, readsLive) === true;

/** Each refused construct in `text`: `line: what`. */
export const timedWaits = (text, name = 'x.js') => {
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  const line = (node) => file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1;
  const helpers = new Map();
  const timers = new Map();
  /** `const LINGERED = 900;` at the top: a name for a time is a time. */
  const named = new Map(
    file.statements.flatMap((s) => (ts.isVariableStatement(s) ? [...s.declarationList.declarations] : [])).flatMap((d) => (ts.isIdentifier(d.name) && d.initializer && ts.isNumericLiteral(d.initializer) ? [[d.name.text, d.initializer.text]] : [])),
  );
  const collect = (node) => {
    const helper = helperOf(node);
    if (helper) helpers.set(...helper);
    const timer = timerOf(node);
    if (timer) timers.set(...timer);
    ts.forEachChild(node, collect);
  };
  collect(file);
  const visit = (node) => {
    const own = (ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) && node.name && ts.isIdentifier(node.name) ? node.name.text : null;
    if (own === 'until') found.push(`${line(node)}: a local until`);
    const label = ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'until' ? node.arguments[1] : undefined;
    if (label && ts.isTemplateExpression(label) && label.templateSpans.some((span) => readsLive(span.expression)))
      found.push(`${line(node)}: an until label that reads live state at the call`);
    const statements = ts.isBlock(node) || ts.isSourceFile(node) ? node.statements : null;
    if (statements)
      statements.forEach((s, i) => {
        const delay = sleepOf(s, helpers, timers, named);
        if (!(delay > 0)) return;
        /** Every later statement of the block, nested blocks included, up to the first wait for an event. */
        for (const next of statements.slice(i + 1)) {
          if (waitsForEvent(next, helpers)) return;
          if (asserts(next)) return void found.push(`${line(s)}: a ${delay} ms sleep, then an expect`);
        }
      });
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
};

const files = execFileSync('git', ['ls-files', '--', 'tests/browser/*.js'], { encoding: 'utf8' }).split('\n').filter(Boolean);

/**
 * **A deliberate timer, pinned.** A row whose claim is that time passed (a persist window, a debounce, a sentinel timer
 * queued after the test's own) sleeps on purpose. Each is pinned by its file, its sleep's line and that line's exact text,
 * with its reason: an entry that no longer names a refused sleep is stale and refused, so a pin cannot outlive its row.
 */
const ALLOWED = [
  [
    'tests/browser/anchor-transform.test.js',
    248,
    'await new Promise((resolve) => setTimeout(resolve, 400));',
    "the claim is that time passed: the list's old close is due 180 ms after the key, and must not hide the list that was reopened inside it",
  ],
  [
    'tests/browser/carousel.test.js',
    273,
    'await wait(400);',
    'the claim is that a change of size alone fires nothing: the time after which a scroll is at rest has passed',
  ],
  [
    'tests/browser/dialog-plain.test.js',
    261,
    'await new Promise((resolve) => setTimeout(resolve, 100));',
    'the claim is that nothing opens it: no animation starts there, so nothing tells when one would have',
  ],
  [
    'tests/browser/dialog-plain.test.js',
    272,
    'await new Promise((resolve) => setTimeout(resolve, 100));',
    'the claim is that an open one is left alone: an event of its closing or opening would have come by then',
  ],
  [
    'tests/browser/copy-button.test.js',
    149,
    'await new Promise((resolve) => setTimeout(resolve, 1200));',
    "the claim is that time passed: the second press comes late in the first one's two seconds",
  ],
  [
    'tests/browser/copy-button.test.js',
    156,
    'await new Promise((resolve) => setTimeout(resolve, 1200));',
    "the claim is that time passed: the first press's two seconds ran out and it is still marked",
  ],
  [
    'tests/browser/copy-button.test.js',
    162,
    'await new Promise((resolve) => setTimeout(resolve, 1200));',
    "an error of the removed button comes from its own two seconds' timer, where nothing else ends",
  ],
  [
    'tests/browser/hover-card.test.js',
    54,
    'await wait(LINGERED);',
    'the claim is that time passed: the time after which a left card closes ran out, and the pointer in it holds it',
  ],
  [
    'tests/browser/hover-card.test.js',
    67,
    'await wait(900);',
    'the claim is that time passed: the 600 ms before a hover opens ran out and nothing opened',
  ],
  [
    'tests/browser/hover-card.test.js',
    77,
    'await wait(900);',
    'the claim is that time passed: the 600 ms before a hover opens ran out and nothing opened',
  ],
  [
    'tests/browser/hover-card.test.js',
    90,
    'await wait(LINGERED);',
    'the claim is that time passed: the time after which a left card closes ran out, and focus in it holds it',
  ],
  [
    'tests/browser/hover-card.test.js',
    95,
    'await wait(900);',
    'the claim is that time passed: the 600 ms before it opens ran out and it is still closed',
  ],
  [
    'tests/browser/hover-card.test.js',
    108,
    'await wait(1000);',
    "nothing opens before the card's own wait is over: no event says so, and it is past the usual one",
  ],
  [
    'tests/browser/hover-card.test.js',
    141,
    'await wait(LINGERED);',
    'the claim is that time passed: the time after which a left card closes ran out, and a selection in it holds it',
  ],
  [
    'tests/browser/hover-card.test.js',
    155,
    'await wait(LINGERED);',
    'the claim is that time passed: the time after which a left card closes ran out, and the popover opened from it holds it',
  ],
  [
    'tests/browser/hover-card.test.js',
    168,
    'await wait(LINGERED);',
    'the claim is that time passed: the time after which a left card closes ran out, and the modal opened from it holds it',
  ],
  [
    'tests/browser/r4-cross-window.test.js',
    236,
    'await past;',
    "the barrier: the pause's own 300 ms timer is set in the same window at removal, and a window runs equal-or-shorter timers in the order they were set, so this fires after it unless the move cleared it",
  ],
  [
    'tests/browser/toast.test.js',
    131,
    'await wait(400);',
    'an error of the leaving toast comes from its own timer, in a region that is out of the page, where nothing else ends; the row wants its whole leaving time to pass',
  ],
  [
    'tests/browser/toast.test.js',
    174,
    'await wait(900);',
    'the claim is that time passed: its 600 ms ran out under the mouse and it is still there',
  ],
  [
    'tests/browser/toast.test.js',
    197,
    'await wait(800);',
    'the claim is that time passed: its 500 ms ran out with focus inside and it is still there',
  ],
  [
    'tests/browser/toast.test.js',
    318,
    'await wait(400);',
    'the swipe is slow because time passes between the move and the up',
  ],
  [
    'tests/browser/toast.test.js',
    388,
    'await wait(600);',
    'the claim is that no time runs in a hidden tab: its 300 ms have passed',
  ],
  [
    'tests/browser/toc.test.js',
    96,
    'await new Promise((resolve) => setTimeout(resolve, 400));',
    'the claim is that time passed: the followed scroll is at rest and its link is still current',
  ],
  [
    'tests/browser/toc.test.js',
    109,
    'await new Promise((resolve) => setTimeout(resolve, 400));',
    'the followed scroll has to be at rest, or the next one is taken as part of it',
  ],
  [
    'tests/browser/tooltip.test.js',
    71,
    'await wait(200);',
    'the press comes in the middle of the 500 ms before a hover opens',
  ],
  [
    'tests/browser/tooltip.test.js',
    74,
    'await wait(600);',
    'the claim is that time passed: the 500 ms before a hover opens ran out and nothing opened',
  ],
  [
    'tests/browser/tooltip.test.js',
    77,
    'await wait(450);',
    'past the time in which the next one opens at once',
  ],
  [
    'tests/browser/tooltip.test.js',
    82,
    'await wait(600);',
    'the claim is that time passed: the 500 ms before a hover opens ran out and it is still closed',
  ],
  [
    'tests/browser/tooltip.test.js',
    129,
    'await wait(450);',
    'past the time in which the next one opens at once',
  ],
  [
    'tests/browser/markdown-editor.test.js',
    714,
    'await new Promise((resolve) => setTimeout(resolve, 60));',
    "the press is held as a hand holds it: CodeMirror hears of a lost focus 10 ms later",
  ],
  [
    'tests/browser/popover.test.js',
    64,
    'await new Promise((resolve) => setTimeout(resolve, 100));',
    "the claim is that time passed: a press the page refused opens nothing; the CONTROL opens in it",
  ],
  [
    'tests/browser/tooltip.test.js',
    154,
    'await wait(250);',
    'the claim is that time passed: the 100 ms after a leave ran out with the pointer on the bubble',
  ],
  [
    'tests/browser/tooltip.test.js',
    198,
    'await wait(600);',
    'the claim is that time passed: the 500 ms before a hover opens ran out and nothing opened',
  ],
  [
    'tests/browser/tooltip.test.js',
    351,
    'await wait(600);',
    'the claim is that time passed: the 500 ms before a hover opens ran out and it is still closed',
  ],
  [
    'tests/browser/copy-button.test.js',
    69,
    'await new Promise((resolve) => setTimeout(resolve, 100));',
    "the claim is that time passed: a press the page canceled copies nothing and marks nothing",
  ],
  [
    'tests/browser/gradient-editor.test.js',
    240,
    'await new Promise((resolve) => setTimeout(resolve, 50));',
    "the claim is that time passed: a drag that ended wrote no label it already had",
  ],
  [
    'tests/browser/inline-edit.test.js',
    117,
    'await new Promise((resolve) => setTimeout(resolve, 50));',
    "the claim is that time passed: taken out, the page's own mark stays and ours is gone",
  ],
];

test('no browser test defines its own until or sleeps a fixed time before an expect', () => {
  assert.ok(files.length >= 100 && files.includes('tests/browser/until.js'), `CONTROL: ${files.length} browser test files`);
  const texts = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
  const hits = files.filter((f) => f !== 'tests/browser/until.js').flatMap((f) => timedWaits(texts.get(f), f).map((hit) => ({ f, at: Number(hit.split(':')[0]), hit })));
  const pinned = ({ f, at }) => ALLOWED.some(([file, line, text]) => file === f && line === at && texts.get(f).split('\n')[at - 1].trim() === text);
  const stale = ALLOWED.filter(([file, line, text]) => texts.get(file)?.split('\n')[line - 1]?.trim() !== text || !hits.some((h) => h.f === file && h.at === line));
  assert.deepEqual(stale.map(([file, line]) => `${file}:${line}`), [], 'an ALLOWED pin no longer names a refused sleep at that line and text: update or delete it');
  assert.deepEqual(hits.filter((h) => !pinned(h)).map(({ f, hit }) => `${f}:${hit}`), [], 'wait with until() from ./until.js for the event, or for a sentinel shown to have fired');
});

test('the reader refuses each shape and passes a poll, a yield, an event and an until (planted)', () => {
  const sleep = (n) => `await new Promise((r) => setTimeout(r, ${n}));`;
  const helper = 'const settle = (ms) => new Promise((r) => setTimeout(r, ms));\n';
  /** The four refused shapes: directly before, later in the block, inside a nested block, through a helper. */
  assert.deepEqual(timedWaits(`it('a', async () => {\n${sleep(200)}\nexpect(window.n).to.equal(0);\n});`), ['2: a 200 ms sleep, then an expect']);
  assert.deepEqual(timedWaits(`it('a', async () => {\n${sleep(120)}\nconst v = read();\nexpect(v, 'b').to.be.true;\n});`), ['2: a 120 ms sleep, then an expect']);
  assert.deepEqual(timedWaits(`it('a', async () => {\n${sleep(50)}\nfor (const x of xs) {\n  expect(x).to.equal(0);\n}\n});`), ['2: a 50 ms sleep, then an expect']);
  assert.deepEqual(timedWaits(`${helper}it('a', async () => {\nawait settle(700);\nexpect(a).to.equal(0);\n});`), ['3: a 700 ms sleep, then an expect']);
  /** A helper that fixes its own delay, the shape seven files used. */
  const fixed = 'const settle = () => new Promise((r) => setTimeout(r, 80));\n';
  assert.deepEqual(timedWaits(`${fixed}it('a', async () => {\nawait settle();\nexpect(a).to.equal(0);\n});`), ['3: a 80 ms sleep, then an expect']);
  assert.deepEqual(timedWaits(`const tick = () => new Promise((r) => setTimeout(r, 0));\nit('a', async () => {\nawait tick();\nexpect(a).to.equal(0);\n});`), [], 'a fixed zero-delay helper yields');
  /** A time with a name of its own. */
  assert.deepEqual(timedWaits(`${helper}const LONG = 900;\nit('a', async () => {\nawait settle(LONG);\nexpect(a).to.equal(0);\n});`), ['4: a 900 ms sleep, then an expect']);
  /** A timer bound to a name and awaited later, reported at the await. */
  assert.deepEqual(timedWaits(`it('a', async () => {\nconst past = new Promise((r) => setTimeout(r, 300));\nwork();\nawait past;\nexpect(a).to.equal(0);\n});`), ['4: a 300 ms sleep, then an expect']);
  assert.deepEqual(timedWaits(`it('a', async () => {\nconst ready = new Promise((r) => el.addEventListener('load', r));\nawait ready;\nexpect(a).to.equal(0);\n});`), [], 'a bound event promise is not a sleep');
  /** A frame is not an event wait: a sleep before it still reaches the expect after it. */
  assert.deepEqual(timedWaits(`it('a', async () => {\n${sleep(300)}\nawait frames(2);\ncheck(() => expect(a).to.equal(0));\n});`), ['2: a 300 ms sleep, then an expect']);
  assert.deepEqual(timedWaits('const until = async () => {};'), ['1: a local until']);
  assert.deepEqual(timedWaits('async function until() {}'), ['1: a local until']);
  /** A label read at the call: a no-argument call or activeElement in a template; a function label, or a fixed value, passes. */
  assert.deepEqual(timedWaits('await until(() => a, `open (focus: ${focused()})`, 2000);'), ['1: an until label that reads live state at the call']);
  assert.deepEqual(timedWaits('await until(() => a, `x (focus: ${document.activeElement?.localName})`, 2000);'), ['1: an until label that reads live state at the call']);
  assert.deepEqual(timedWaits('await until(() => a, () => `open (focus: ${focused()})`, 2000);'), [], 'a function label is read at the timeout');
  assert.deepEqual(timedWaits('await until(() => a, `${ON}: past ${JSON.stringify(before)}`, 2000);'), [], 'a value fixed before the wait');
  for (const near of [
    `it('a', async () => {\n${sleep(0)}\nexpect(a).to.equal(1);\n});`,
    `${helper}it('a', async () => {\nawait settle(0);\nexpect(a).to.equal(0);\n});`,
    `const read = (x) => compute(x);\nit('a', async () => {\nawait read(700);\nexpect(a).to.equal(0);\n});`,
    `it('a', async () => {\n${sleep(100)}\nawait until(() => a, 'a', 1000);\nexpect(a).to.equal(1);\n});`,
    `it('a', async () => {\n${sleep(100)}\nconst seen = await ever(() => a, 900);\nexpect(seen).to.equal(true);\n});`,
    `it('a', async () => {\n${sleep(100)}\nawait new Promise((r) => el.addEventListener('load', r));\nexpect(a).to.equal(1);\n});`,
    `it('a', async () => {\n${sleep(100)}\nawait customElements.whenDefined('x-a');\nexpect(a).to.equal(1);\n});`,
    `it('a', async () => {\nawait frames(2);\nexpect(a).to.equal(1);\n});`,
    `it('a', async () => {\nfor (;;) { if (a) break; ${sleep(10)} }\nexpect(a).to.equal(1);\n});`,
    `it('a', async () => {\n${sleep(50)}\nconst b = read();\n});`,
  ])
    assert.deepEqual(timedWaits(near), [], near);
});

test('until reads a function label when time runs out, not at the call', async () => {
  const { until } = await import('./browser/until.js');
  let state = 'start';
  setTimeout(() => (state = 'moved'), 5);
  await assert.rejects(until(() => false, () => `waiting (state: ${state})`, 40), { message: 'timed out waiting for waiting (state: moved)' });
  /** CONTROL: a string label is the text it was given. */
  await assert.rejects(until(() => false, 'a fixed label', 20), { message: 'timed out waiting for a fixed label' });
  await assert.rejects(until(() => false, 7, 20), TypeError);
});

test("a function label that throws when time runs out leaves the timeout's own message, naming its error", async () => {
  const { until } = await import('./browser/until.js');
  const gone = () => {
    throw new Error('the node is gone');
  };
  await assert.rejects(until(() => false, () => `focus: ${gone()}`, 20), { message: 'timed out waiting for (its label threw: the node is gone)' });
  /** until's own documentation, its params, sits directly above it, so an editor's hover on until still shows them. */
  assert.match(readFileSync(new URL('./browser/until.js', import.meta.url), 'utf8'), /@param \{number\} timeout ms\n \*\/\nexport const until = /);
});
