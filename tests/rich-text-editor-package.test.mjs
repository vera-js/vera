/**
 * **@vera-components/rich-text-editor: its two entries, as a page and a server meet them.** `.` registers <vera-rich-text-editor> once however
 * many copies load, and development says so once; `./element` registers nothing at import, and its `defineAs` registers under the caller's tag;
 * a load that fails and a text that would be lost each leave the textarea and say why; a server importing `.` through `@verajs/ssr` renders it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distUrl, isProduction, load } from './dist.mjs';

const TAG = 'vera-rich-text-editor';
const SCENARIO = process.env.VERA_PACKAGE_SCENARIO;

if (SCENARIO === 'ssr') {
  const { renderToString } = await import('@verajs/ssr');
  const { html } = await renderToString(distUrl('vera-components/rich-text-editor'), { tag: TAG });
  process.stdout.write(JSON.stringify({ html }));
} else if (SCENARIO) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
  for (const key of ['window', 'document', 'HTMLElement', 'Window', 'Text', 'Range', 'ShadowRoot', 'getComputedStyle', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver', 'DOMParser', 'getSelection', 'KeyboardEvent'])
    globalThis[key] = dom.window[key];
  /** This DOM has no layout, and ProseMirror measures. */
  dom.window.Range.prototype.getClientRects = () => [];
  dom.window.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
  const MARKUP = (text = '') => `<div role="toolbar" aria-label="Formatting"><button type="button" data-format="bold">Bold</button><button type="button" data-format="insert">Insert</button><span data-vera-part="turn-label">Text</span><button type="button" data-format="turn" value="paragraph" role="radio" aria-checked="false">Text</button></div><textarea aria-label="Text" placeholder="Write">${text}</textarea>`;
  const said = [];
  /** But for the line that the tag goes away, which `tests/rich-text-editor-plain.test.mjs` holds. */
  console.warn = (...args) => String(args[0]).trim().endsWith('(rich-text-editor-tag-goes)') || said.push(String(args[0]));
  console.error = (...args) => said.push(String(args[0]));
  const { flush, wire } = await load('core');
  wire([(await load('renderer')).renderer]);
  const out = { said };
  const placed = async (tag, text, plugins) => {
    const element = document.createElement(tag);
    element.innerHTML = MARKUP(text);
    if (plugins !== undefined) element.plugins = plugins;
    document.body.append(element);
    flush();
    await Promise.resolve();
    return element;
  };
  if (SCENARIO === 'twice') {
    const a = await load('vera-components/rich-text-editor', '?copy=a');
    const b = await load('vera-components/rich-text-editor', '?copy=b');
    out.one = typeof a.element === 'function' && a.element === b.element && a.element === customElements.get(TAG);
  } else if (SCENARIO === 'element') {
    out.exports = Object.keys(await load('vera-components/rich-text-editor/element')).sort();
    out.untouched = customElements.get(TAG) === undefined;
  } else if (SCENARIO === 'define-as') {
    const { defineAs } = await load('vera-components/rich-text-editor/element');
    const Class = defineAs('my-rich-text-editor');
    out.registered = typeof Class === 'function' && customElements.get('my-rich-text-editor') === Class;
    out.untouched = customElements.get(TAG) === undefined;
    const element = await placed('my-rich-text-editor', '<p>a</p>');
    out.served = (await element.ready()) && element.querySelector('textarea').getAttribute('aria-hidden') === 'true';
    out.state = element.getAttribute('data-vera-state');
  } else if (SCENARIO === 'failed' || SCENARIO === 'kept') {
    await load('vera-components/rich-text-editor');
    /** Two plugins that name one mark cannot make a schema; a frame may not be in the editor. */
    const element = SCENARIO === 'failed'
      ? await placed(TAG, '<p>a</p>', [{ name: 'one', marks: { glow: {} } }, { name: 'two', marks: { glow: {} } }])
      : await placed(TAG, '<p>a</p><iframe></iframe>');
    out.there = await element.ready();
    out.textarea = element.querySelector('textarea').getAttribute('aria-hidden');
    out.state = element.getAttribute('data-vera-state');
    out.note = element.querySelector('textarea').getAttribute('aria-description');
    out.hidden = [...element.querySelectorAll('[data-format]')].every((button) => button.hidden);
  } else if (SCENARIO === 'refused') {
    await load('vera-components/rich-text-editor');
    const refused = async (then) => {
      const element = await placed(TAG, '<p>a</p>');
      await element.ready();
      const field = element.querySelector('textarea');
      field.value = '<p>a</p><iframe></iframe>';
      element.format('bold');
      then(element);
      await new Promise((resolve) => setTimeout(resolve, 0));
      return [field.value, field.getAttribute('aria-hidden'), element.getAttribute('data-vera-state'), element.querySelector('[data-vera-part="editor"]') !== null];
    };
    out.there = await refused(() => {});
    out.said = said.splice(0);
    out.away = await refused((element) => element.remove());
    out.after = said;
  } else if (SCENARIO === 'marks') {
    await load('vera-components/rich-text-editor');
    const marks = (node) => [node.getAttribute('data-vera-rich-text-editor'), node.getAttribute('data-vera-state'), node.querySelector('[role="toolbar"]')?.getAttribute('data-vera-part') ?? null];
    /** What a page styles, from connect; given back at disconnect, to what the page had. */
    const plain = await placed(TAG);
    out.connected = marks(plain);
    plain.setAttribute('data-vera-state', 'draft');
    plain.remove();
    flush();
    await Promise.resolve();
    out.away = marks(plain);
    /** A page that wrote the state itself has it back. */
    const authored = document.createElement(TAG);
    authored.setAttribute('data-vera-state', 'draft');
    authored.innerHTML = MARKUP();
    document.body.append(authored);
    flush();
    await Promise.resolve();
    out.authoredConnected = authored.getAttribute('data-vera-state');
    authored.remove();
    flush();
    await Promise.resolve();
    out.authoredAway = authored.getAttribute('data-vera-state');
    /**
     * An editor in another's light DOM, after the outer's own textarea: the first toolbar is the inner's. Moved out, the inner keeps its
     * toolbar's part when the outer goes.
     */
    const outer = document.createElement(TAG);
    outer.innerHTML = `<textarea aria-label="Outer"></textarea><${TAG}>${MARKUP()}</${TAG}>`;
    document.body.append(outer);
    flush();
    await Promise.resolve();
    const inner = outer.querySelector(TAG);
    out.innerConnected = marks(inner);
    document.body.append(inner);
    flush();
    await Promise.resolve();
    outer.remove();
    flush();
    await Promise.resolve();
    out.innerKept = marks(inner);
  } else if (SCENARIO === 'surface') {
    const { element: Class } = await load('vera-components/rich-text-editor');
    const element = await placed(TAG);
    /** The parts each state renders. */
    const parts = () => [...new Set([...element.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    out.states = { 'at rest': parts() };
    await element.ready();
    out.states['with the live editor'] = parts();
    element.format('insert');
    flush();
    await Promise.resolve();
    out.states['with the / list open'] = parts();
    /** Floating, on a word: this DOM has neither popovers nor layout, so popovers are stubbed for every element (an engine with them has them on all), and the word has a box. */
    const floating = await placed(TAG, '<p>one</p>');
    dom.window.HTMLElement.prototype.showPopover = () => {};
    dom.window.HTMLElement.prototype.hidePopover = () => {};
    floating.setAttribute('toolbar', 'floating');
    await floating.ready();
    dom.window.Range.prototype.getClientRects = () => [{ left: 10, right: 30, top: 10, bottom: 20, width: 20, height: 10 }];
    const editor = floating.querySelector('[data-vera-part="editor"]');
    editor.tabIndex = 0;
    editor.focus();
    const word = editor.querySelector('p').firstChild;
    getSelection().setBaseAndExtent(word, 0, word, 3);
    document.dispatchEvent(new dom.window.Event('selectionchange'));
    for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    flush();
    out.states['floating, on a selected word'] = [...new Set([...floating.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
    dom.window.Range.prototype.getClientRects = () => [];
    /** With the page's link card, which is the page's markup: shown by the editor while the caret is in a link. */
    const linked = document.createElement(TAG);
    linked.innerHTML = `<div data-vera-part="link-card" hidden><a data-vera-part="link-address"></a><button type="button" data-format="link">Unlink</button></div>${MARKUP('<p><a href="https://a.b/">one</a></p>')}`;
    document.body.append(linked);
    await linked.ready();
    flush();
    out.states['with a link card'] = [...new Set([...linked.querySelectorAll('[data-vera-part]')].map((node) => node.getAttribute('data-vera-part')))].sort();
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

  test('defineAs registers under the caller\'s tag, and the element serves the textarea in it', () => {
    const { registered, untouched, served, state, said } = run('define-as');
    assert.equal(registered, true, 'the returned class serves the tag');
    assert.equal(untouched, true, `<${TAG}> stays free`);
    assert.equal(served, true, 'the live editor is in its place');
    assert.equal(state, 'live');
    assert.deepEqual(said, []);
  });

  test('where the live editor cannot be made the textarea stays, the host says failed, and development says rich-text-editor-no-live once', () => {
    const { there, textarea, state, note, hidden, said } = run('failed');
    assert.deepEqual([there, textarea, state, hidden], [false, null, 'failed', true]);
    assert.ok(note.length > 0, 'the textarea is told why');
    assert.deepEqual(said.filter((line) => !line.includes('rich-text-editor-no-live')), []);
    assert.equal(said.length, isProduction ? 0 : 1);
    if (!isProduction) assert.match(said[0], /"glow" is one's and two's/);
  });

  test('a text the editor would lose part of stays in the textarea, the host says kept, and development says what once', () => {
    const { there, textarea, state, note, hidden, said } = run('kept');
    assert.deepEqual([there, textarea, state, hidden], [false, null, 'kept', true]);
    assert.ok(note.length > 0, 'the textarea is told why');
    assert.deepEqual(said.filter((line) => !line.includes('rich-text-editor-kept')), []);
    assert.equal(said.length, isProduction ? 0 : 1);
    if (!isProduction) assert.match(said[0], /<iframe>/);
  });

  test('a text a script writes later that the editor would lose part of: the textarea takes its place back, and an element gone meanwhile is not written on', () => {
    const { there, said, away, after } = run('refused');
    const page = '<p>a</p><iframe></iframe>';
    assert.deepEqual(there, [page, null, 'kept', false]);
    assert.equal(said.length, isProduction ? 0 : 1);
    if (!isProduction) assert.match(said[0], /rich-text-editor-kept/);
    assert.deepEqual(away, [page, null, null, false]);
    assert.deepEqual(after, []);
  });

  /**
   * **The surface stays true** (the drift row): every part any driven state renders is declared in `surface.ts`, every declared part renders in
   * some state, and every attribute the element observes is declared.
   */
  test('what a page styles is there from connect, and goes back to what the page had at disconnect, an inner editor\'s toolbar included', () => {
    const { connected, away, authoredConnected, authoredAway, innerConnected, innerKept, said } = run('marks');
    assert.deepEqual(connected, ['', 'loading', 'toolbar'], 'CONTROL: the marks at connect');
    /** The state the page wrote since is the page's: it stays. */
    assert.deepEqual(away, [null, 'draft', null]);
    assert.deepEqual([authoredConnected, authoredAway], ['loading', 'draft']);
    assert.deepEqual(innerConnected, ['', 'loading', 'toolbar'], 'CONTROL: the inner is marked');
    assert.deepEqual(innerKept, ['', 'loading', 'toolbar'], 'the outer took nothing of the inner\'s');
    assert.deepEqual(said, []);
  });

  test('every part the element renders is declared and every declared part renders; no attribute it observes is undeclared', async () => {
    const { richTextEditorSurface } = await import('../packages/components/rich-text-editor/src/rich-text-editor/surface.ts');
    const { states, observed, said } = run('surface');
    const parts = richTextEditorSurface.parts.map((part) => part.name);
    const rendered = [...new Set(Object.values(states).flat())].sort();
    assert.ok(rendered.length > 0, 'CONTROL: the element rendered a part');
    for (const [state, names] of Object.entries(states))
      assert.deepEqual(names.filter((name) => !parts.includes(name)), [], `a part rendered ${state} and not declared: add it to surface.ts with the element`);
    assert.deepEqual(parts.filter((name) => !rendered.includes(name)), [], 'a part declared and rendered in no state the scenario drives: drive that state, or remove the part');
    const declared = richTextEditorSurface.attributes.map((attribute) => attribute.name);
    assert.deepEqual(observed.filter((name) => !declared.includes(name)), [], 'an attribute observed and not declared: add it to surface.ts with the element');
    assert.deepEqual(said, []);
  });

  test('a server imports "." through @verajs/ssr and renders the element', () => {
    const { html } = run('ssr');
    assert.ok(html.includes(`<${TAG}`), html);
  });
}
