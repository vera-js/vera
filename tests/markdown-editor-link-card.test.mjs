/**
 * **The card for the link the caret is in** (`./link-card`), from source, in jsdom: which link it is for, what is written in the page's card and given back, and
 * its keys. jsdom has no layout, so the link's box is given here; the real place, the top layer and focus by a press are the browser suite's.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { extendSeeds } from './fuzz-seeds.mjs';
import { popovers } from './popovers.mjs';

const SOURCES = { '@verajs/components-utils': 'components-utils', '@verajs/field-editor': 'field-editor', '@verajs/shared-utils': 'shared-utils' };
registerHooks({
  resolve: (specifier, context, next) => {
    if (Object.hasOwn(SOURCES, specifier)) return next(new URL(`../packages/${SOURCES[specifier]}/src/index.ts`, import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'DocumentFragment', 'ShadowRoot', 'Range', 'Window'])
  globalThis[key] = win[key];
if (globalThis.navigator === undefined) globalThis.navigator = win.navigator;
win.Range.prototype.getClientRects = () => [];
win.Range.prototype.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
popovers(win);

const SRC = new URL('../packages/components/markdown-editor/src/', import.meta.url);
const { createLive } = await import(new URL('live/live.ts', SRC).href);
const { linkCard } = await import(new URL('link-card/link-card.ts', SRC).href);
const { isOpenable, readAddress, written } = await import(new URL('markdown-editor/address.ts', SRC).href);
const { markdownLanguage } = await import('@codemirror/lang-markdown');

const CARD = '<div data-vera-part="link-card" hidden=""><a data-vera-part="link-address">Address</a><input data-vera-part="link-input" aria-label="Address"></div>';
/** Two frames: one places the card, and the first may be asked for in the other's microtask. */
const settled = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => win.requestAnimationFrame(resolve));
};
const make = async (text, { card = CARD, box = { left: 10, right: 60, top: 100, bottom: 120 }, options } = {}) => {
  const host = win.document.body.appendChild(win.document.createElement('div'));
  host.innerHTML = `<textarea></textarea>${card}`;
  const field = host.querySelector('textarea');
  field.value = text;
  const no = () => false;
  const live = createLive({ field, label: 'Text', symbols: 'caret', rules: null, onKeyDown: no, onPaste: no, onDrop: no, onMove: no, extensions: await linkCard(options).extensions() });
  const asked = [];
  /** As the element serves it, for the entry that finds it there. */
  host._$veraMarkdown$ = {
    prefix: '',
    format: (name, value) => {
      asked.push([name, value]);
      const change = live.format(name, value);
      return change !== null && live.apply(change);
    },
  };
  field.after(live.view.dom);
  live.view.coordsAtPos = () => box;
  const its = host.querySelector('[data-vera-part="link-card"]');
  live.view.focus();
  await settled();
  const at = async (from, to = from) => {
    live.view.dispatch({ selection: { anchor: from, head: to } });
    await settled();
  };
  return { host, field, live, asked, at, card: its, anchor: host.querySelector('a'), input: host.querySelector('input'), isOpen: () => its.matches(':popover-open') && its.style.display === '', done: () => (live.release(), host.remove()) };
};

test('it is open while the caret is in a link, with that link\'s address, and for nothing else', async () => {
  const text = 'a [b](https://www.x.y/z/ "T") c <https://q.r> [d][1] `[e](/f)` ![g](/h) [i](</j k>)\n\n[1]: /l';
  const it = await make(text);
  const inside = (words) => text.indexOf(words) + 1;
  assert.equal(it.isOpen(), false, 'the caret is before every link');
  for (const [words, address] of [['[b]', 'https://www.x.y/z/'], ['<https', null], ['[d]', null], ['[e]', null], ['[g]', null], ['[i]', '/j k']]) {
    await it.at(inside(words));
    assert.equal(it.isOpen(), address !== null, words);
    if (address !== null) assert.deepEqual([it.input.value, it.anchor.getAttribute('href')], [address, address], words);
  }
  await it.at(inside('[b]'));
  assert.equal(it.anchor.textContent, 'x.y/z', 'short, for the eye');
  await it.at(inside('[b]'), inside(' c '));
  assert.equal(it.isOpen(), false, 'a selection past its end is in no link');
  it.done();
});

test('an address that would run something is shown and does not open', async () => {
  for (const [address, href] of [['javascript:alert(1)', null], ['java\tscript:x', undefined], ['JAVASCRIPT:x', null], ['data:text/html,x', null], ['mailto:a@b.c', 'mailto:a@b.c'], ['#d', '#d']]) {
    const it = await make(`[b](<${address}>)`);
    await it.at(1);
    if (href === undefined) assert.equal(it.anchor.getAttribute('href'), null, address);
    else assert.deepEqual([it.isOpen(), it.input.value, it.anchor.getAttribute('href')], [true, address, href], address);
    it.done();
  }
});

test('`opens` says which addresses open, each as the text has it: one it refuses is shown, and one that would run something is never asked about (CONTROL: left out, all open)', async () => {
  const text = '[a](https://q.r) [b](tel:1) [c](/in) [d](javascript:x) [e](mailto:a@b.c) [f](< tel:2>) [g](/x?a=1&amp;b=2) end';
  const addresses = ['https://q.r', 'tel:1', '/in', 'javascript:x', 'mailto:a@b.c', ' tel:2', '/x?a=1&b=2'];
  /** The caret goes from each link to the next, so an address that opens follows one that does not, and the other way round. */
  const through = async (options) => {
    const it = await make(text, { options });
    const found = [];
    for (const name of 'abcdefg') {
      await it.at(text.indexOf(`[${name}]`) + 1);
      found.push([it.isOpen(), it.input.value, it.anchor.textContent !== '', it.anchor.getAttribute('href')]);
    }
    it.done();
    return found;
  };
  const shown = (opening) => addresses.map((address) => [true, address, true, opening(address) ? address : null]);
  assert.deepEqual(await through(undefined), shown((address) => address !== 'javascript:x'), 'CONTROL');
  assert.deepEqual(await through({}), shown((address) => address !== 'javascript:x'));
  assert.deepEqual(await through({ opens: (address) => /^(?:https?|mailto):/i.test(address) }), shown((address) => /^(?:https|mailto)/.test(address)));
  const asked = [];
  assert.deepEqual(await through({ opens: (address) => asked.push(address) > 0 }), shown((address) => address !== 'javascript:x'));
  assert.deepEqual(asked, addresses.filter((address) => address !== 'javascript:x'));
});

/** What a renderer makes of a link's address, by CommonMark's own rules (2.4, 2.5 and 6.3), with every named sign the platform knows. */
const rendered = (text) => {
  const inner = text.startsWith('<') ? text.slice(1, -1) : text;
  const sign = win.document.createElement('textarea');
  let out = '';
  for (let i = 0; i < inner.length; i++) {
    const entity = /^&(?:#[xX][0-9a-fA-F]{1,6}|#[0-9]{1,7}|[A-Za-z][A-Za-z0-9]*);/.exec(inner.slice(i))?.[0];
    if (inner[i] === '\\' && '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'.includes(inner[i + 1] ?? 'none')) out += inner[++i];
    else if (entity !== undefined) {
      sign.innerHTML = entity;
      out += sign.value;
      i += entity.length - 1;
    } else out += inner[i];
  }
  return out;
};
const PIECES = ['\\', '&', '&copy;', '&#58;', '&#x3A;', '&amp;', '&colon;', '&not a', ';', '#', '(', ')', '<', '>', ' ', '_', '*', '[', ']', '"', 'a', '1', '/', ':', '?a=1', '|', 'é'];

test('an address is written so that a renderer, and the card, read back what was typed', () => {
  assert.equal(rendered(String.raw`<https://x.y/?a=1&copy;2\_\b&#58;>`), 'https://x.y/?a=1©2_\\b:', 'CONTROL: the reading does read signs');
  let signs = 0;
  for (const seed of extendSeeds([1, 2, 3])) {
    let state = seed;
    const next = (n) => (state = (state * 48271) % 2147483647) % n;
    for (let i = 0; i < 500; i++) {
      const address = `/${Array.from({ length: 1 + next(6) }, () => PIECES[next(PIECES.length)]).join('')}x`;
      const text = written(address);
      const meant = address.replace(/</g, '%3C').replace(/>/g, '%3E');
      assert.equal(rendered(text), meant, `seed ${seed}: ${JSON.stringify(address)} as ${text}`);
      assert.equal(readAddress(text), meant, `seed ${seed}: read back from ${text}`);
      const link = markdownLanguage.parser.parse(`[w](${text})`).topNode.firstChild.firstChild;
      const url = link.getChild('URL');
      assert.deepEqual([link.name, url.from, url.to], ['Link', 4, 4 + text.length], `seed ${seed}: the editor's own reading of ${text}`);
      if (text !== address) signs++;
    }
  }
  assert.ok(signs > 500, `CONTROL: ${signs} had something to write another way`);
});

test('a scheme spelled with signs opens nothing: typed it is an address of this site, and in the text it is read first', () => {
  for (const typed of ['javascript&#58;alert(1)', 'javascript&#x3a;x', 'javascript&colon;x']) assert.equal(rendered(written(typed)), typed);
  for (const text of ['javascript&#58;x', 'javascript&#x3A;x', String.raw`javascript\:x`, '&#106;avascript:x']) {
    assert.equal(rendered(text), 'javascript:x', `CONTROL: a renderer runs ${text}`);
    assert.equal(isOpenable(readAddress(text)), false, text);
  }
});

const press = (node, key) => {
  const event = new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  node.dispatchEvent(event);
  return event.defaultPrevented;
};

test('Enter in its field changes the address by the link command, and Escape goes back to the text; neither reaches the form', async () => {
  const it = await make('a [b](/x "T") c');
  await it.at(3);
  it.input.focus();
  await settled();
  assert.equal(it.isOpen(), true, 'focus went into it, so it stays');
  it.input.value = '/new';
  assert.equal(press(it.input, 'Enter'), true);
  assert.deepEqual([it.asked, it.field.value], [[['link', '/new']], 'a [b](/new "T") c']);
  assert.equal(it.live.view.hasFocus, true, 'the editor has the focus again');
  await settled();
  it.input.focus();
  it.input.value = 'javascript:x';
  press(it.input, 'Enter');
  assert.equal(it.field.value, 'a [b](/new "T") c', 'refused');
  assert.equal(press(it.input, 'Escape'), true);
  assert.deepEqual([it.input.value, it.live.view.hasFocus], ['/new', true], 'what was typed and not taken goes');
  it.input.focus();
  it.input.value = '';
  press(it.input, 'Enter');
  assert.equal(it.field.value, 'a b c', 'an empty address is no link');
  await settled();
  assert.equal(it.isOpen(), false);
  it.done();
});

test('the page has its card back as it was, and a card that is a popover of the page\'s own is left alone', async () => {
  const it = await make('[b](/x)');
  const before = CARD;
  await it.at(1);
  assert.notEqual(it.card.outerHTML, before, 'CONTROL: it was changed');
  it.live.release();
  assert.equal(it.card.outerHTML, before);
  assert.equal(it.input.value, '');
  it.host.remove();
  const own = CARD.replace(' hidden=""', ' popover="auto"');
  const other = await make('[b](/x)', { card: own });
  await other.at(1);
  assert.equal(other.card.outerHTML, own);
  other.done();
  const none = await make('[b](/x)', { card: '' });
  await none.at(1);
  none.done();
});

test('it is under the link, over it where there is no room below, inside the window, and gone with a link out of sight', async () => {
  const place = async (box) => {
    const it = await make('[b](/x)', { box });
    it.card.getBoundingClientRect = () => ({ width: 200, height: 40 });
    Object.defineProperty(win.document.documentElement, 'clientWidth', { value: 1000, configurable: true });
    await it.at(1);
    const its = it.isOpen() ? [it.card.style.left, it.card.style.top] : null;
    it.done();
    return its;
  };
  const { innerHeight } = win;
  assert.deepEqual(await place({ left: 10, right: 60, top: 100, bottom: 120 }), ['10px', '124px']);
  assert.deepEqual(await place({ left: 10, right: 60, top: innerHeight - 30, bottom: innerHeight - 10 }), ['10px', `${innerHeight - 74}px`]);
  assert.deepEqual(await place({ left: 950, right: 990, top: 100, bottom: 120 }), ['796px', '124px']);
  assert.equal(await place({ left: 10, right: 60, top: -50, bottom: -30 }), null);
});
