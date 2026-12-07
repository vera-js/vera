/**
 * **The tick door**: the retired motion pack's suite (`directives-motion-functions`), carried over to the scroll driver
 * with its claims unchanged; every value says `play: 'scroll'`, how the lean host picks this driver.
 *
 * `wireFunctions({ name: fn })` registers what `function: 'name'` in the attribute names; the attribute NAMES a function
 * and never contains one. These are the door's own guarantees: registration semantics (first wins, junk refused),
 * delivery (the tick sees the same number CSS sees, at the write moment), containment (a throwing tick dies alone,
 * once), and the `{ tick, setup }` lifecycle (setup at activation, teardown at removal). `wireFunctions` is the scroll
 * bundle's own: a bundle carries its own registry.
 *
 * jsdom: value-level CSS claims live in the browser suites; the tick's own calls are JS and fully observable here.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { isProduction } from './dist.mjs';
import { capture, codeOf, dom, mount, rejections, scrollModule, settled } from './motion-scroll-env.mjs';

const { wireFunctions } = scrollModule;

const seen = [];
let throws = 0;
let setups = 0;
let teardowns = 0;
wireFunctions({
  probe: (el, p) => seen.push({ el, p }),
  thrower: () => { throws++; throw new Error('boom'); },
  /** Throws a value that cannot even be printed: its every trap throws (see `thrownMessage` in shared-utils). */
  hostile: () => {
    const trap = () => { throw new Error('trap'); };
    throw new Proxy({}, { get: trap, getPrototypeOf: trap });
  },
  lifecycled: {
    run: () => {},
    setup: () => { setups++; return () => { teardowns++; }; },
  },
});

test('a tick-only element is a real shape: the function IS the animation, and it sees the number', async () => {
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', function: 'probe', scroll: '100%, 0%' }">x</div>`);
  const el = host.querySelector('div');

  assert.ok(seen.length > 0, 'the CONTROL: the tick actually ran');
  assert.equal(seen.at(-1).el, el, 'handed the element itself');
  const p = seen.at(-1).p;
  assert.ok(p > 0 && p <= 1, `progress in range, got ${p}`);
  /** The same number, same moment — the FUNCTION gets it exact, the CSS-facing string is
   *  quantized to four decimals (sub-pixel on any transit; the 16-digit float was line static). */
  assert.equal(dom.window.getComputedStyle(el).getPropertyValue('--vm-p'),
    String(Math.round(p * 1e4) / 1e4),
    'the variable is the function\'s number, quantized for CSS');
  assert.equal(rejections(el).length, 0, 'nothing refused');

  host.remove();
  await settled();
});

test('a throwing tick dies alone, once — no console storm, no page damage', async () => {
  const host = await mount(`
    <div id="bad" data-vd-motion="{ play: 'scroll', function: 'thrower', scroll: '100%, 0%' }">x</div>
    <div id="good" data-vd-motion="{ play: 'scroll', keyframes: { opacity: '0% 0, 100% 1' } }">x</div>`);
  const bad = host.querySelector('#bad');

  assert.equal(throws, 1, 'called once, dead from that frame on');
  const reasons = rejections(bad);
  assert.ok(reasons.some((r) => r.code === 'motion-function-threw'), 'reported where a GUI reads');
  if (!isProduction) assert.ok(reasons.some((r) => /boom/.test(r.line)), 'carrying the error');
  /** The neighbor is untouched — one bad tick costs its own element, never the page. */
  assert.match(host.querySelector('#good').getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/);

  host.remove();
  await settled();
});

test('a tick that throws an unprintable value is still reported, and never crashes the report', async () => {
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', function: 'hostile', scroll: '100%, 0%' }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-function-threw'), 'reported');
  if (!isProduction) assert.ok(reasons.some((r) => /\[unprintable value thrown\]/.test(r.line)), 'with the fixed phrase');
  host.remove();
  await settled();
});

test('an unregistered name is refused by name, with the wiring line', async () => {
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', function: 'nobody' }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-function-unknown'));
  if (!isProduction) assert.ok(reasons.some((r) => /wireFunctions/.test(r.line)), 'told how');
  host.remove();
  await settled();
});

test('a { tick, setup } module gets its lifecycle: setup at activation, teardown at removal', async () => {
  const before = { setups, teardowns };
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', function: 'lifecycled', scroll: '100%, 0%' }">x</div>`);
  assert.equal(setups, before.setups + 1, 'setup ran once at activation');
  assert.equal(teardowns, before.teardowns, 'no teardown while alive');
  host.remove();
  await settled();
  assert.equal(teardowns, before.teardowns + 1, 'teardown ran when the element left');
});

test('registration is first-wins and junk is refused, both reported', async () => {
  const { lines } = await capture(() => {
    wireFunctions({ probe: () => {} });
    wireFunctions({ junk: 42 });
  });
  const added = lines.map((line) => ({ code: codeOf(line), line }));
  assert.ok(added.some((r) => r.code === 'motion-function-redefined'), 'a taken name is refused');
  assert.ok(added.some((r) => r.code === 'motion-function-not-function'), 'a non-function is refused');
});

test('a bad tick VALUE is refused as grammar — parentheses are code, and code never rides an attribute', async () => {
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', keyframes: { opacity: '0, 1' }, function: 'alert(1)' }">x</div>`);
  const reasons = rejections(host.querySelector('div'));
  assert.ok(reasons.some((r) => r.code === 'motion-setting-function'), JSON.stringify(reasons.map((r) => r.code)));
  host.remove();
  await settled();
});

test('tick beside keyframes: both destinations fire from one number', async () => {
  const before = seen.length;
  const host = await mount(
    `<div data-vd-motion="{ play: 'scroll', keyframes: { opacity: '0% 0, 100% 1' }, function: 'probe', scroll: '100%, 0%' }">x</div>`);
  const el = host.querySelector('div');
  assert.match(el.getAttribute('data-vm-motion') ?? '', /^[0-9a-z]{14}$/, 'the CSS half generated');
  assert.ok(seen.length > before, 'and the tick half ran beside it');
  host.remove();
  await settled();
});

test('LATE BINDING: a function registered AFTER the element activated still runs — the natural page order', async () => {
  /** Found live by the scrub lab: churn activation runs synchronously inside wireDirectives,
   *  so `wireDirectives([motion]); wireFunctions({...})` — the order every page naturally
   *  writes — registered one statement too late and the tick silently never ran. The door is
   *  late-bound now: the unknown-name report still fires at activation, and the binding keeps
   *  asking until the registry answers. */
  const host = await mount(`<div data-vd-motion="{ play: 'scroll', function: 'latecomer', scroll: '100%, 0%' }">x</div>`);
  const el = host.querySelector('div');
  assert.ok(rejections(el).some((r) => r.code === 'motion-function-unknown'),
    'the activation-time report still fires — the trap is named the moment it exists');

  const landed = [];
  wireFunctions({ latecomer: (node, p) => landed.push(p) });
  /** Any drive write re-runs the tick; a resize/measure pass is the cheapest trigger. */
  dom.window.dispatchEvent(new dom.window.Event('scroll'));
  await new Promise((r) => setTimeout(r, 80));
  await settled();
  assert.ok(landed.length > 0, 'the late registration was found — one Map.get per frame only while unresolved');
  host.remove();
  await settled();
});
