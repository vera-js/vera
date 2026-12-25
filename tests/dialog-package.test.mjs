/**
 * **@vera-components/dialog: its entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-dialog> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-dialog';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;
const MARKUP = '<button slot="trigger">Open</button><dialog><h2 data-vera-part="title">Title</h2><p data-vera-part="description">Text</p></dialog>';

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/dialog'), { tag: TAG, children: MARKUP });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  const said = [];
  /** But for the line that the tag goes away, which `dialog.test.mjs` holds. */
  console.warn = (...args) => /-tag-goes\)\s*$/.test(String(args[0])) || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/dialog', '?copy=a');
    const b = await load('vera-components/dialog', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (['ask-first', 'ask-late', 'ask-twice'].includes(SCENARIO)) {
    /** This DOM opens no modal: one is acted, with what the platform would say. */
    const proto = dom.window.HTMLDialogElement.prototype;
    const { matches } = proto;
    const say = (dialog, type, fields) => dialog.dispatchEvent(Object.assign(new dom.window.Event(type), fields));
    Object.assign(proto, {
      closedBy: null,
      matches(selector) {
        return selector === ':modal' ? this.open : matches.call(this, selector);
      },
      showModal() {
        say(this, 'beforetoggle', { newState: 'open' });
        this.setAttribute('open', '');
        say(this, 'toggle', { newState: 'open' });
      },
      close() {
        this.removeAttribute('open');
        say(this, 'close');
      },
    });
    globalThis.HTMLDialogElement = dom.window.HTMLDialogElement;
    const asks = ['vera-components/dialog/ask', '?copy=a'];
    const plain = ['vera-components/dialog', '?copy=b'];
    for (const entry of { 'ask-first': [asks, plain], 'ask-late': [plain, asks], 'ask-twice': [asks, [asks[0], '?copy=c']] }[SCENARIO]) await load(...entry);
    document.body.innerHTML = `<vera-dialog dismiss="ask">${MARKUP}</vera-dialog>`;
    flush();
    const dialog = document.querySelector('dialog');
    dialog.showModal();
    out.open = dialog.getAttribute('closedby');
    dialog.close();
    out.closed = dialog.getAttribute('closedby');
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/dialog/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/dialog/element');
    const Class = defineAs('my-dialog');
    out.registered = typeof Class === 'function' && customElements.get('my-dialog') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-dialog');
    element.innerHTML = MARKUP;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.rendered = element.querySelector('dialog[data-vera-part="dialog"][aria-labelledby]') !== null;
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/dialog');
    const element = document.createElement(TAG);
    /** The handle is the author's, as the title and the description are. */
    element.innerHTML = MARKUP.replace('<dialog>', '<dialog><div data-vera-part="handle"></div><form method="dialog"><button>Close</button></form>');
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    out.states = { 'at rest': parts() };
    /** confirm()'s two buttons: its own entry, and a stand-in for the modal dialog this DOM has not. */
    Object.assign(dom.window.HTMLDialogElement.prototype, {
      showModal() {
        this.setAttribute('open', '');
      },
      close(value) {
        this.returnValue = value;
        this.removeAttribute('open');
        this.dispatchEvent(new dom.window.Event('close'));
      },
    });
    const { confirm } = await load('vera-components/dialog/confirm');
    const answer = confirm({ title: 'Title', body: 'Text' });
    out.states['a question'] = [...new Set([...document.querySelectorAll('[data-vera-confirm] [data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    document.querySelector('[data-vera-part="confirm"]').click();
    out.answer = await answer;
    /** A part that renders only in some state (open, invalid, with a value) is reached here: drive the state, flush, read. */
    out.observed = [...(Class.observedAttributes ?? [])].sort();
  }
  process.stdout.write(JSON.stringify(out));
} else {
  const run = (scenario) => {
    const result = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url)], {
      encoding: 'utf8',
      env: { ...process.env, VERA_PACKAGE_SCENARIO: scenario },
    });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  };

  test('two copies of "." register one class, and development says defined-twice once', () => {
    const { one, said } = run('twice');
    assert.equal(one, true, 'both copies export the registered class');
    const lines = said.filter((line) => line.includes('defined-twice'));
    assert.equal(lines.length, isProduction ? 0 : 1, said.join(' | '));
    assert.deepEqual(said.filter((line) => !line.includes('defined-twice')), [], 'nothing else is said');
    if (!isProduction) assert.match(lines[0], /^\[vera\] /);
  });

  test('"./ask" first: a dialog that asks is held, and given back as it closes, and "." stands down without a word; after "." it changes nothing and says so; two copies are named', () => {
    const codes = ({ said }) => said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
    const [first, late, twice] = ['ask-first', 'ask-late', 'ask-twice'].map(run);
    assert.deepEqual([first, late, twice].map(({ open, closed }) => [open, closed]), [['none', null], [null, null], ['none', null]]);
    assert.deepEqual([first, late, twice].map(codes), isProduction ? [[], [], []] : [[], ['dialog-ask-too-late', 'dialog-no-ask'], ['defined-twice']]);
  });

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test('defineAs registers under the caller\'s tag, and the element renders its part', () => {
    const { registered, untouched, rendered, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(rendered, true, 'the dialog part is marked and named');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { dialogSurface } = await import('../packages/components/dialog/src/dialog/surface.ts');
    const { states, observed, answer, said } = run('surface');
    assert.equal(answer, true, 'CONTROL: the question was asked and answered');
    const parts = dialogSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = dialogSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
    assert.ok(html.includes('data-vera-part="dialog"') && html.includes('aria-labelledby'), html);
  });
}
