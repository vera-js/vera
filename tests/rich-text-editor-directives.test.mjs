/**
 * **The directives in a page's text**, through the live rich text module in jsdom, from source: kept with the text, refused by name under a `data-vd-untrusted`, and
 * asked about by the kernel's own event, which decides what development says and nothing else.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'DOMParser', 'getSelection'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });

const SRC = new URL('../packages/components/rich-text-editor/src/', import.meta.url);
const { createLive, isKept } = await import(new URL('live/live.ts', SRC).href);

const UNLENT = { borrow: () => assert.fail('borrow: nothing here floats'), borrowStyle: () => assert.fail('borrowStyle: nothing here floats') };
/** The editor on a field in `into`, over a field that is there or a new one. */
const make = (text, { into = win.document.body, ...given } = {}) => {
  const field = typeof text === 'string' ? win.document.createElement('textarea') : text;
  if (typeof text === 'string') field.value = text;
  into.append(field);
  const live = createLive({ field, host: into, label: 'Text', plugins: [], lossy: () => false, prompt: () => '', before: () => true, onMove: () => {}, lend: UNLENT, ...given });
  const { prose: view } = live;
  const type = (words = '!') => view.dispatch(view.state.tr.insertText(words, view.state.doc.content.size - 1));
  return { field, live, view, type };
};
const keptOf = (...given) => {
  try {
    make(...given).live.release();
    return null;
  } catch (error) {
    if (!isKept(error)) throw error;
    return error.kept;
  }
};
/** A holder in the page: the marker on it, above it, or above the host of the shadow root it is in. */
const holderOf = (where) => {
  const outer = win.document.createElement('div');
  const inner = win.document.createElement('div');
  win.document.body.append(outer);
  if (where === 'shadow') outer.attachShadow({ mode: 'open' }).append(inner);
  else outer.append(inner);
  if (where !== 'none') (where === 'on' ? inner : outer).setAttribute('data-vd-untrusted', '');
  return inner;
};
const TEXT = '<p data-vd-tip="a" data-app-vd-motion="fade" class="c">x</p>\n<table data-vd-sort=""><tbody></tbody></table>\n<p>end</p>';

test('under a data-vd-untrusted the text\'s directives keep the textarea, each by its name, and lossy opens it with none', () => {
  for (const where of ['on', 'above', 'shadow']) {
    const into = holderOf(where);
    assert.deepEqual(keptOf(TEXT, { into }), ['data-vd-tip', 'data-app-vd-motion', 'data-vd-sort'], where);
    const { field, type, live } = make(TEXT, { into, lossy: () => true });
    type();
    assert.equal(field.value, '<p class="c">x</p>\n<table><tbody></tbody></table>\n<p>end!</p>', where);
    live.release();
    /** The marker starts nothing, and neither do these. */
    assert.equal(keptOf('<div data-vd-untrusted=""><p data-vdx="1" data-x="1" data-vd="1" data-svd-x="1">x</p></div>', { into }), null, where);
  }
  const { field, type, live } = make(TEXT, { into: holderOf('none') });
  type();
  assert.equal(field.value, TEXT.replace('end', 'end!'), 'CONTROL: under none they stay');
  live.release();
});

test('a value from a script is asked about as the first one was', () => {
  const into = holderOf('none');
  let refused = null;
  const { field, live } = make('<p>x</p>', { into, refuse: (error) => (refused = error.kept) });
  field.value = '<p data-vd-tip="a">x</p>';
  live.adopt();
  into.setAttribute('data-vd-untrusted', '');
  field.value = '<p data-vd-tip="b">x</p>';
  live.adopt();
  return Promise.resolve().then(() => {
    assert.deepEqual(refused, ['data-vd-tip']);
    live.release();
  });
});

test('an editor moved under a marker reads its text again by the rules there, and one moved beside it goes on', () => {
  const text = '<p data-vd-tip="a">x</p>';
  const first = make(text, { into: holderOf('none') });
  first.type();
  first.live.release();
  const second = make(first.field, { into: holderOf('none') });
  assert.equal(second.live.format('undo'), true, 'CONTROL: undo goes on');
  assert.equal(second.field.value, text);
  second.live.release();
  assert.deepEqual(keptOf(second.field, { into: holderOf('on') }), ['data-vd-tip']);
});

/** What development said of a name while `run` ran, and in the 30 ms after; not what the texts before it still had to say. */
const heardIn = async (run) => {
  await new Promise((resolve) => setTimeout(resolve, 30));
  const heard = [];
  const was = console.warn;
  console.warn = (line) => heard.push(String(line));
  try {
    await run();
    await new Promise((resolve) => setTimeout(resolve, 30));
  } finally {
    console.warn = was;
  }
  return heard.filter((line) => line.includes('rich-text-editor-unanswered')).map((line) => /kept (\S+) in/.exec(line)?.[1]);
};
/** An engine that runs these names, as `@verajs/directives/core` answers for its own. */
const engineOf = (...names) => {
  const answer = (event) => names.includes(event.detail) && event.preventDefault();
  win.document.addEventListener('vera-holds', answer);
  return () => win.document.removeEventListener('vera-holds', answer);
};

test('development says once a name that no engine answers for it, and never of one that is answered for, with its options', async () => {
  const stop = engineOf('one', 'two-words');
  const text = '<p data-vd-one="" data-vd-one-delay="1" data-vd-two-words="" data-vd-silent="" data-app-vd-other="">x</p><p data-vd-silent="">y</p>';
  const editors = [];
  assert.deepEqual(await heardIn(() => void editors.push(make(text), make(text))), ['data-vd-silent']);
  editors[0].type();
  assert.equal(editors[0].field.value.replaceAll('\n', ''), text.replace('y<', 'y!<'), 'kept, whatever was answered');
  for (const { live } of editors) live.release();
  stop();
});

test('before the page has loaded nothing is asked: an engine wired until then is heard', async () => {
  const { document: doc } = win;
  let state = 'interactive';
  Object.defineProperty(doc, 'readyState', { configurable: true, get: () => state });
  let asked = 0;
  const count = () => asked++;
  doc.addEventListener('vera-holds', count);
  let stop;
  try {
    let live;
    const names = await heardIn(async () => {
      ({ live } = make('<p data-vd-late="" data-vd-never="">x</p>'));
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal(asked, 0, 'not yet');
      stop = engineOf('late');
      state = 'complete';
      win.dispatchEvent(new win.Event('load'));
    });
    assert.deepEqual(names, ['data-vd-never']);
    /** At a key nothing is asked. */
    const before = asked;
    assert.ok(before > 0, 'CONTROL');
    live.prose.dispatch(live.prose.state.tr.insertText('!', 2));
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(asked, before);
    live.release();
  } finally {
    delete doc.readyState;
    doc.removeEventListener('vera-holds', count);
    stop?.();
  }
});
