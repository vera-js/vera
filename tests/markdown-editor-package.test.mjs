/**
 * **@vera-components/markdown-editor: its two entries, as a page and a server meet them** (written by `scripts/new-package.mjs`). `.` registers
 * <vera-markdown-editor> once however many copies load, and development says so once; `./element` registers nothing at import, and
 * its `defineAs` registers under the caller's tag; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-markdown-editor';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/markdown-editor'), { tag: TAG });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'Window', 'Text', 'Range', 'ShadowRoot', 'getComputedStyle', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
  /** This DOM has no layout, and CodeMirror measures. */
  dom.window.Range.prototype.getClientRects = () => [];
  dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
  const MARKUP = '<button type="button" data-format="bold">Bold</button><textarea aria-label="Text">| a |\n| - |\n| b |\n\n- [ ] c</textarea>';
  const said = [];
  /** But for the line that the tag goes away, which `tests/markdown-editor-plain.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(markdown-editor-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/markdown-editor', '?copy=a');
    const b = await load('vera-components/markdown-editor', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/markdown-editor/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/markdown-editor/element');
    const Class = defineAs('my-markdown-editor');
    out.registered = typeof Class === 'function' && customElements.get('my-markdown-editor') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = document.createElement('my-markdown-editor');
    element.innerHTML = MARKUP;
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.served = (await element.ready()) && element.querySelector('textarea').getAttribute('aria-hidden') === 'true';
  } else if (SCENARIO === 'no-live') {
    await load('vera-components/markdown-editor');
    const element = document.createElement(TAG);
    element.innerHTML = MARKUP;
    element.plugins = [{ name: 'broken', extensions: () => Promise.reject(new Error('of a plugin')) }];
    document.body.append(element);
    flush();
    await Promise.resolve();
    out.there = await element.ready();
    out.textarea = element.querySelector('textarea').getAttribute('aria-hidden');
    out.received = [await element.receive('a text'), await element.receive('another', { from: 'an older one' }), element.querySelector('textarea').value];
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/markdown-editor');
    const element = document.createElement(TAG);
    element.innerHTML = MARKUP;
    document.body.append(element);
    /** The parts each state renders. `flush()` drains the scheduler synchronously, so each read sees that state's render. */
    const parts = (of = element) => [...new Set([...of.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    flush();
    await Promise.resolve();
    out.states = { 'at rest': parts() };
    await element.ready();
    /** CodeMirror gives a text's first parse 20 ms and reads the rest later, so on a busy machine the list under the table is not drawn yet. */
    for (const end = Date.now() + 10000; !parts().includes('task') && Date.now() < end; ) await new Promise((resolve) => setTimeout(resolve, 20));
    out.states['with the live editor'] = parts();
    const unseen = document.createElement(TAG);
    unseen.setAttribute('symbols', 'never');
    unseen.innerHTML = '<textarea aria-label="Text">- a\n\n---\n\n| b |\n| - |\n| c |</textarea>';
    element.after(unseen);
    flush();
    await unseen.ready();
    for (const end = Date.now() + 10000; !['bullet', 'cells', 'divider'].every((name) => parts(unseen).includes(name)) && Date.now() < end; ) await new Promise((resolve) => setTimeout(resolve, 20));
    out.states['with no sign in sight'] = parts(unseen);
    unseen.remove();
    const { marks, setMarks } = await load('vera-components/markdown-editor/marks');
    const { propose, suggestions } = await load('vera-components/markdown-editor/suggestions');
    const planned = document.createElement(TAG);
    planned.innerHTML = '<textarea aria-label="Text">one two</textarea>';
    planned.plugins = [{ name: 'marks', extensions: () => Promise.resolve(marks()) }, { name: 'suggestions', extensions: () => Promise.resolve(suggestions()) }];
    element.replaceWith(planned);
    flush();
    await planned.ready();
    out.drew = [setMarks(planned, 'comments', [{ id: '1', from: 0, to: 3, kind: 'comment' }]), propose(planned, 'one ten')];
    out.states['with marks and suggestions'] = parts(planned);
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

  test('"./element" registers nothing at import, and exports only defineAs', () => {
    const { exports, untouched, said } = run('element');
    assert.deepEqual(exports, ['defineAs']);
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.deepEqual(said, []);
  });

  test('where the live editor cannot load the textarea stays, and development says markdown-editor-no-live once', () => {
    const { there, textarea, received, said } = run('no-live');
    assert.deepEqual([there, textarea], [false, null]);
    assert.deepEqual(received, [{ taken: true }, { taken: false, now: 'a text', clashes: [{ from: 0, to: 6 }] }, 'a text'], 'receive writes it, but no text made from another one');
    assert.deepEqual(said.filter((line) => !line.includes('markdown-editor-no-live')), []);
    assert.equal(said.length, isProduction ? 0 : 1);
    if (!isProduction) assert.match(said[0], /of a plugin/);
  });

  test('defineAs registers under the caller\'s tag, and the element serves the textarea in it', () => {
    const { registered, untouched, served, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(served, true, 'the live editor is in its place');
    assert.deepEqual(said, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`,
   * every declared part renders in some state, and every attribute the element observes is declared, so a name added
   * to the element and not to its surface is red here, in the change that made it. An attribute read only at use
   * (`getAttribute`) is declared and never observed, which is not drift.
   */
  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { markdownEditorSurface } = await import('../packages/components/markdown-editor/src/markdown-editor/surface.ts');
    const { states, observed, said, drew } = run('surface');
    assert.deepEqual(drew, [true, true], 'CONTROL: the plugins are in the editor');
    const parts = markdownEditorSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    /** Drawn by an entry a page asks for: each has rows of its own, in tests/browser/markdown-editor.test.js. */
    const others = ['picture', 'upload', 'link-card', 'link-address', 'link-input'];
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), others, 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    /** One way only: an attribute read at connect (`getAttribute`) is declared and never observed, which is not drift. */
    const declared = markdownEditorSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
  });
}
