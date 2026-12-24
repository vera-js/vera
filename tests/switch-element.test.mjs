/**
 * **<vera-switch> in jsdom, through the built bundle, both builds**: the marks on the author's input and their release,
 * the switch's semantics with and without the platform's `switch`, a swapped input served and the old one given back,
 * and the development warnings. jsdom is the regression net; the engines' own answers (the native switch, paint, the
 * accessibility tree) are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isProduction, load } from './dist.mjs';

const SCENARIO = process.env.VERA_SWITCH_SCENARIO;

if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  /** The native switch, faked present: the IDL attribute the element detects (WebKit's), reflecting the content attribute. */
  if (SCENARIO === 'native-switch')
    Object.defineProperty(dom.window.HTMLInputElement.prototype, 'switch', {
      configurable: true,
      get() {
        return this.hasAttribute('switch');
      },
    });
  const said = [];
  /** The line that the tag goes away, once for a page, has a row of its own. */
  const goes = [];
  console.warn = (...args) => (String(args[0]).trim().endsWith('(switch-tag-goes)') ? goes : said).push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  await load('vera-components/switch');
  const out = { said, goes };
  const settle = async () => {
    flush();
    await Promise.resolve();
    flush();
    await new Promise((resolve) => setTimeout(resolve, 10));
    flush();
  };
  const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]));

  if (SCENARIO === 'switch' || SCENARIO === 'native-switch') {
    document.body.innerHTML =
      '<vera-switch><label><input type="checkbox"> A</label></vera-switch>' +
      '<vera-switch><label><input type="checkbox" role="checkbox"> Theirs</label></vera-switch>' +
      '<vera-switch data-vera-look="none"><label><input type="checkbox"> Plain</label></vera-switch>';
    await settle();
    const [a, theirs, plain] = document.querySelectorAll('input');
    out.served = [attrs(a), attrs(theirs), attrs(plain)];
    a.closest('vera-switch').remove();
    await settle();
    out.released = attrs(a);
  } else if (SCENARIO === 'marks') {
    document.body.innerHTML =
      '<vera-switch id="a"><label><input type="checkbox"> A</label></vera-switch>' +
      '<vera-switch id="b" data-vera-look="none"><label><input type="checkbox"> B</label></vera-switch>' +
      '<vera-switch id="c" data-vera-look="none"><label><input type="checkbox" data-vera-look="mine"> C</label></vera-switch>';
    await settle();
    const [a, b, c] = document.querySelectorAll('input');
    out.served = [attrs(a), attrs(b), attrs(c)];
    /** The host's opt-out is read when the input is served: written on the host later, it does not reach the input. */
    document.getElementById('a').setAttribute('data-vera-look', 'none');
    await settle();
    out.later = attrs(a);
    /** Swapped for a new input in the same task (a framework re-render): the new one is served, the old one is as written. */
    const fresh = document.createElement('input');
    fresh.type = 'checkbox';
    fresh.setAttribute('aria-label', 'Fresh');
    b.replaceWith(fresh);
    await settle();
    out.swapped = { old: attrs(b), fresh: attrs(fresh) };
  } else if (SCENARIO === 'warnings') {
    document.body.innerHTML =
      '<vera-switch id="none"><label>No input</label></vera-switch>' +
      '<vera-switch id="empty"><label><input type="checkbox"></label></vera-switch>' +
      '<vera-switch id="hidden"><label><input type="checkbox"><span hidden>Hidden text</span></label></vera-switch>' +
      '<vera-switch><label><input type="checkbox"> Wrapped</label></vera-switch>' +
      '<vera-switch><input type="checkbox" id="f"><label for="f">For</label></vera-switch>' +
      '<vera-switch><input type="checkbox" aria-label="Aria"></vera-switch>' +
      '<span id="ext">External</span><vera-switch><input type="checkbox" aria-labelledby="ext"></vera-switch>' +
      '<vera-switch><label><input type="checkbox"><img alt="Image"></label></vera-switch>';
    await settle();
  }
  process.stdout.write(JSON.stringify(out));
} else {
  const run = (scenario) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_SWITCH_SCENARIO: scenario },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('a switch takes role="switch" where the engine has no native switch, keeps a role the author wrote, and gives it back', () => {
    const { served, released, said } = run('switch');
    assert.deepEqual(served[0], { type: 'checkbox', 'data-vera-switch': '', role: 'switch' });
    assert.deepEqual(served[1], { type: 'checkbox', role: 'checkbox', 'data-vera-switch': '' }, "the author's role is theirs");
    assert.deepEqual(served[2], { type: 'checkbox', 'data-vera-switch': '', 'data-vera-look': 'none', role: 'switch' }, 'no native switch to take, so the role, look or not');
    assert.deepEqual(released, { type: 'checkbox' });
    assert.deepEqual(said, []);
  });

  test('where the engine has the native switch, a switch takes it only without the look, and role="switch" under it: exactly one of the two', () => {
    const { served, released, said } = run('native-switch');
    /** The look draws the track on the input; the platform's switch would override its layout (macOS WebKit: display inline, 3px wide). */
    assert.deepEqual(served[0], { type: 'checkbox', 'data-vera-switch': '', role: 'switch' }, 'under the look: the role, no switch attribute');
    assert.deepEqual(served[2], { type: 'checkbox', 'data-vera-switch': '', 'data-vera-look': 'none', switch: '' }, 'without the look: the platform switch, no role');
    assert.deepEqual(released, { type: 'checkbox' });
    assert.deepEqual(said, []);
  });

  test("the host's look opt-out reaches the input unless it has its own, and a swapped input is served while the old one is given back", () => {
    const { served, later, swapped, said } = run('marks');
    assert.deepEqual(served[0], { type: 'checkbox', 'data-vera-switch': '', role: 'switch' }, 'CONTROL: served, with no opt-out');
    assert.deepEqual(served[1], { type: 'checkbox', 'data-vera-switch': '', 'data-vera-look': 'none', role: 'switch' });
    assert.deepEqual(served[2], { type: 'checkbox', 'data-vera-look': 'mine', 'data-vera-switch': '', role: 'switch' }, "the author's own opt-out stays");
    assert.deepEqual(later, { type: 'checkbox', 'data-vera-switch': '', role: 'switch' }, "the host's opt-out is read when the input is served, so one written later does not reach it (set it on the input instead)");
    assert.deepEqual(swapped.old, { type: 'checkbox' }, 'the input swapped out is as the author wrote it');
    assert.deepEqual(swapped.fresh, { type: 'checkbox', 'aria-label': 'Fresh', 'data-vera-switch': '', 'data-vera-look': 'none', role: 'switch' }, 'the new input is served');
    assert.deepEqual(said, []);
  });

  test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
    const { goes } = run('switch');
    assert.equal(goes.length, isProduction ? 0 : 1);
    if (!isProduction) assert.match(goes[0], /<input type="checkbox" data-vera-switch role="switch">/);
  });

  test('development warns for a host with no input and for an input with no name, and names every labeled one', () => {
    const { said } = run('warnings');
    if (isProduction) return assert.deepEqual(said, []);
    const codes = said.map((line) => /\(([a-z-]+)\)'?$/.exec(line.trim())?.[1] ?? line);
    assert.deepEqual(codes, ['switch-no-control', 'switch-no-name', 'switch-no-name'], said.join(' | '));
    for (const line of said) {
      assert.match(line, /^\[vera\] /);
      assert.ok(line.includes('<vera-switch>'), `the line names its tag: ${line}`);
    }
  });
}
