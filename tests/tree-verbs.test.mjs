/**
 * **<vera-tree>'s two verbs, `filter(text)` and `rename(item)`, in jsdom, through the built bundle, both builds**: what a
 * filter hides, opens, counts and gives back, where the keys, typing and the tab stop go past a hidden item, and focus
 * when its item is hidden; what a rename shows, keeps, refuses, says and puts back, its events, and what is left at
 * removal. DOM nodes are compared as booleans. jsdom hides nothing and lays out nothing, so it is the net: the tab stop by
 * a real Tab, the validity message, a form's submission by a real Enter and the look are `tests/browser/tree-verbs.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => said.push(String(error.stack ?? error)));
/** But for the line that the tag goes away, which `tree.test.mjs` holds. */
console.warn = (...args) => String(args[0]).trim().endsWith('(tree-tag-goes)') || said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'FocusEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;

const { flush } = await load('core');
await load('vera-components/tree');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const FILES =
  '<ul>' +
  '<li id="src"><span>src</span><ul>' +
  '<li id="index"><a href="/src/index.ts">index.ts</a></li>' +
  '<li id="components" aria-expanded="false"><span>components</span><ul><li id="tree"><span>Tree.ts</span></li><li id="menu"><span>menu.ts</span></li></ul></li>' +
  '</ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '<li id="license"><span>LICENSE</span></li>' +
  '</ul>';
const mount = async (inner = FILES, attributes = 'aria-label="Files"') => {
  for (const old of doc.querySelectorAll('.holder')) old.remove();
  await settle();
  said.length = 0;
  const holder = doc.createElement('div');
  holder.className = 'holder';
  holder.innerHTML = `<vera-tree ${attributes}>${inner}</vera-tree><button id="outside">outside</button>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const byId = (id) => doc.getElementById(id);
const key = (target, name, init = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const focusedId = () => doc.activeElement.id || doc.activeElement.localName;
const position = (id) => ['aria-level', 'aria-posinset', 'aria-setsize'].map((name) => byId(id).getAttribute(name)).join('/');
/** The ids of the items nothing hides: neither they, nor an item or a group around them, carry `hidden`. */
const shown = (el) => [...el.querySelectorAll('li')].filter((item) => item.closest('[hidden]') === null).map((item) => item.id);
/** Every attribute of every node in the tree: what a filter must give back to the letter. */
const written = (el) => [...el.querySelectorAll('ul, li, span, a')].map((node) => [...node.attributes].map((a) => `${a.name}=${a.value}`).sort().join(' '));
const field = (el) => el.querySelector('input');
const type = (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const spoken = () => [...doc.querySelectorAll('[data-vera-announce]')].map((region) => region.textContent).join('|');
/** Past the announcer's first-write delay (100 ms). */
const heard = () => new Promise((resolve) => setTimeout(resolve, 200));
const events = (el) => {
  const log = [];
  for (const name of ['beforetreerename', 'treerename'])
    el.addEventListener(name, ({ detail }) => log.push([name, detail.item.id, detail.previous, detail.name].join(' ')));
  return log;
};

/* ── an item the author hid ───────────────────────────────────────────────────────────────────────────────────────── */

test('an item the author hid is passed over by the arrows, End, typing and the tab stop (CONTROL: the same item shown is reached)', async () => {
  await mount(FILES.replace('<li id="readme">', '<li id="readme" hidden>').replace('<li id="src">', '<li id="src" hidden>'));
  assert.equal(byId('license').tabIndex, 0, 'the tab stop is the first item that is shown');
  byId('license').focus();
  key(byId('license'), 'ArrowUp');
  assert.equal(focusedId(), 'license', 'one shown item: the arrows stay on it');
  key(byId('license'), 'r');
  assert.equal(focusedId(), 'license', 'typing does not reach a hidden item');
  byId('readme').removeAttribute('hidden');
  key(byId('license'), 'Home');
  assert.equal(focusedId(), 'readme', 'CONTROL: shown, it is the first');
  byId('license').hidden = true;
  key(byId('readme'), 'End');
  assert.equal(focusedId(), 'readme', 'End passes the hidden last item over');
  assert.deepEqual(said, []);
});

test('Right into a branch passes over a hidden first child', async () => {
  const el = await mount(FILES.replace('<li id="index">', '<li id="index" hidden>'));
  byId('src').focus();
  key(byId('src'), 'ArrowRight');
  assert.equal(focusedId(), 'components');
  assert.equal(el.querySelectorAll('li').length, 7, 'CONTROL: the hidden item is in the tree');
});

/* ── filter ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

test('filter: what does not match is hidden, a match keeps its ancestors and they are open, whatever the case; it answers how many match', async () => {
  const el = await mount();
  assert.deepEqual(shown(el), ['src', 'index', 'components', 'readme', 'license'], 'CONTROL: before');
  assert.equal(el.filter('tREE'), 1);
  assert.deepEqual(shown(el), ['src', 'components', 'tree']);
  assert.equal(byId('components').getAttribute('aria-expanded'), 'true');
  assert.equal(position('components'), '2/1/1', 'positions count what is shown');
  assert.equal(position('tree'), '3/1/1');
  assert.equal(position('src'), '1/1/1');
  assert.equal(el.filter('.ts'), 3);
  assert.deepEqual(shown(el), ['src', 'index', 'components', 'tree', 'menu']);
  assert.equal(position('menu'), '3/2/2');
  assert.equal(el.filter('readme'), 1);
  assert.deepEqual(shown(el), ['readme'], 'a narrower text after a wider one');
  assert.deepEqual(said, []);
});

test('filter: an empty text gives back every attribute as it was, a branch the user closed meanwhile included, and the author\'s own hidden', async () => {
  const el = await mount(FILES.replace('<li id="license">', '<li id="license" hidden="until-found">'));
  byId('src').focus();
  const before = written(el);
  el.filter('tree');
  assert.notDeepEqual(written(el), before, 'CONTROL: the filter wrote');
  key(byId('src'), 'ArrowLeft');
  assert.equal(byId('src').getAttribute('aria-expanded'), 'false', 'CONTROL: the user closed a branch');
  el.filter('license');
  assert.equal(byId('license').getAttribute('hidden'), 'until-found', 'an item the author hid is left alone, match or not');
  assert.equal(el.filter(''), 0);
  byId('src').focus();
  assert.deepEqual(written(el), before);
  assert.equal(el.filter(), 0, 'no text is the empty text');
});

test('filter: the text is compared in the tree\'s language (Turkish: I is the capital of the dotless one)', async () => {
  const el = await mount('<ul><li id="a"><span>ILIK</span></li><li id="b"><span>ilik</span></li></ul>', 'aria-label="x" lang="tr"');
  assert.equal(el.filter('ılık'), 1);
  assert.deepEqual(shown(el), ['a']);
  const english = await mount('<ul><li id="a"><span>ILIK</span></li><li id="b"><span>ilik</span></li></ul>', 'aria-label="x" lang="en"');
  assert.equal(english.filter('ilik'), 2, 'CONTROL: in English both are the same letters');
});

test('filter: a composed letter finds a decomposed one', async () => {
  const el = await mount('<ul><li id="a"><span>café.txt</span></li><li id="b"><span>b</span></li></ul>');
  assert.equal(el.filter('café'), 1);
  assert.deepEqual(shown(el), ['a']);
});

test('filter: the arrows, End, typing and the one tab stop are the shown items\'', async () => {
  const el = await mount();
  el.filter('.ts');
  const stops = [...el.querySelectorAll('li')].filter((item) => item.tabIndex === 0).map((item) => item.id);
  assert.deepEqual(stops, ['src']);
  byId('src').focus();
  key(byId('src'), 'End');
  assert.equal(focusedId(), 'menu');
  key(byId('menu'), 'ArrowDown');
  assert.equal(focusedId(), 'src', 'past the last shown one it wraps');
  key(byId('src'), 'l');
  assert.equal(focusedId(), 'src', 'typing does not reach LICENSE');
  el.filter('');
  key(byId('src'), 'l');
  assert.equal(focusedId(), 'license', 'CONTROL: unfiltered, typing reaches it');
});

test('filter: focus on an item that is hidden goes to the branch shown around it, else to the next shown item, else to the last', async () => {
  const el = await mount();
  byId('index').focus();
  el.filter('tree');
  assert.equal(focusedId(), 'src', 'the branch around it');
  el.filter('license');
  assert.equal(focusedId(), 'license', 'the next one');
  el.filter('readme');
  assert.equal(focusedId(), 'readme', 'nothing after it: the last');
  byId('outside').focus();
  el.filter('tree');
  assert.equal(focusedId(), 'outside', 'CONTROL: focus elsewhere is not taken');
});

test('filter: with nothing shown, focus stays in the tree, and goes to an item as soon as one is shown; nothing is said', async () => {
  const el = await mount();
  const list = el.querySelector(':scope > ul');
  byId('readme').focus();
  assert.equal(el.filter('zzz'), 0);
  assert.equal(doc.activeElement === list, true, 'the tree itself holds it');
  el.filter('license');
  assert.equal(focusedId(), 'license');
  assert.equal(list.hasAttribute('tabindex'), false, 'the tabindex it wrote is taken back');
  assert.deepEqual(said, []);
});

test('filter: clearing it with focus inside a branch that closes again puts focus on that branch', async () => {
  const el = await mount();
  el.filter('tree');
  byId('tree').focus();
  el.filter('');
  assert.equal(byId('components').getAttribute('aria-expanded'), 'false', 'CONTROL: closed again');
  assert.equal(focusedId(), 'components');
});

test('filter: a selected item that is hidden stays selected', async () => {
  const el = await mount(FILES, 'aria-label="Files" selection="multiple"');
  byId('readme').focus();
  key(byId('readme'), ' ');
  const chosen = [];
  el.addEventListener('treeselect', (event) => chosen.push(event.detail.items.map((item) => item.id).join()));
  el.filter('license');
  assert.equal(byId('readme').hidden, true, 'CONTROL: hidden');
  assert.equal(byId('readme').getAttribute('aria-selected'), 'true');
  key(byId('license'), ' ');
  assert.deepEqual(chosen, ['readme,license'], 'and is in the selection the next choice makes');
});

test('filter: items the page adds are filtered too, and one that matches in a closed branch opens it', async () => {
  const el = await mount();
  el.filter('needle');
  assert.deepEqual(shown(el), []);
  byId('components').querySelector('ul').insertAdjacentHTML('beforeend', '<li id="new"><span>needle.ts</span></li><li id="other"><span>other.ts</span></li>');
  await settle();
  assert.deepEqual(shown(el), ['src', 'components', 'new']);
  assert.equal(position('new'), '3/1/1');
  key(byId('components'), 'ArrowLeft');
  assert.equal(byId('components').getAttribute('aria-expanded'), 'false');
  byId('src').querySelector('ul').insertAdjacentHTML('beforeend', '<li id="late"><span>needle too</span></li>');
  await settle();
  assert.equal(byId('components').getAttribute('aria-expanded'), 'false', 'a branch the user closed is not opened again by another item');
  el.filter('');
  assert.deepEqual(shown(el), ['src', 'index', 'components', 'late', 'readme', 'license']);
  assert.equal(byId('other').hasAttribute('hidden'), false);
});

test('filter: an item the page takes out of the tree takes no hidden with it', async () => {
  const el = await mount();
  el.filter('license');
  const out = byId('readme');
  assert.equal(out.hidden, true, 'CONTROL: hidden');
  out.remove();
  await settle();
  assert.equal(out.hasAttribute('hidden'), false);
});

test('filter: a branch that matches by its own name shows all its items, at its own state; one around a match is opened; only matches are counted', async () => {
  const el = await mount(FILES.replace('<li id="menu">', '<li id="menu" hidden>'));
  assert.equal(el.filter('components'), 1, 'its items do not match and are not counted');
  assert.equal(byId('components').getAttribute('aria-expanded'), 'false', 'nothing matches inside: it stays closed');
  byId('components').focus();
  key(byId('components'), 'ArrowRight');
  assert.deepEqual(shown(el), ['src', 'components', 'tree'], 'all its items, and not the one the author hid');
  assert.equal(position('tree'), '3/1/1');
  el.filter('');
  assert.equal(el.filter('src'), 1);
  assert.deepEqual(shown(el), ['src', 'index', 'components'], 'every level below it, the closed branch closed');
  assert.equal(el.filter('e'), 5, 'index, components, Tree, README and LICENSE');
  assert.equal(byId('components').getAttribute('aria-expanded'), 'true', 'matching by its name AND around a match: opened');
  assert.equal(el.filter('tree'), 1);
  assert.deepEqual(shown(el), ['src', 'components', 'tree'], 'CONTROL: a branch that does not match by its name shows the matches only');
});

test('filter: a lazy branch is neither loaded nor searched; one the user opens shows what arrives, and focus passes over an item the author hid', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li><li id="local"><span>local</span></li></ul>');
  const asked = [];
  el.addEventListener('treeload', (event) => asked.push(event.detail.item.id));
  assert.equal(el.filter('remote'), 1);
  assert.deepEqual(asked, []);
  assert.equal(byId('lazy').getAttribute('aria-expanded'), 'false');
  byId('lazy').focus();
  key(byId('lazy'), 'ArrowRight');
  assert.deepEqual(asked, ['lazy'], 'CONTROL: the user opening it asks');
  byId('lazy').querySelector('ul').innerHTML = '<li id="x" hidden><span>x</span></li><li id="y"><span>y</span></li>';
  await settle();
  assert.deepEqual(shown(el), ['lazy', 'y']);
  assert.equal(focusedId(), 'y', 'focus goes to the first new item that is shown');
  assert.deepEqual(said, []);
});

test('filter: it stays through a change of selection, and everything it hid is given back when the element goes', async () => {
  const el = await mount();
  el.filter('license');
  el.setAttribute('selection', 'single');
  await settle();
  assert.deepEqual(shown(el), ['license']);
  const readme = byId('readme');
  el.remove();
  await settle();
  assert.equal(readme.hasAttribute('hidden'), false);
  assert.equal(readme.hasAttribute('role'), true, 'CONTROL: it was wired');
});

/* ── rename ───────────────────────────────────────────────────────────────────────────────────────────────────────── */

test('rename: F2 only with renamable; the field holds the name, selected up to its last extension, named for a reader, with no name of its own and no form', async () => {
  const el = await mount();
  byId('readme').focus();
  assert.equal(key(byId('readme'), 'F2').defaultPrevented, false);
  assert.equal(field(el) === null, true, 'CONTROL: no attribute, no field');
  el.setAttribute('renamable', '');
  assert.equal(key(byId('readme'), 'F2').defaultPrevented, true);
  const input = field(el);
  assert.equal(doc.activeElement === input, true);
  assert.equal(input.value, 'README.md');
  assert.deepEqual([input.selectionStart, input.selectionEnd], [0, 6]);
  assert.equal(input.getAttribute('aria-label'), 'Rename README.md');
  assert.equal(input.hasAttribute('name'), false);
  assert.equal(input.form === null, true);
  assert.equal(byId('readme').querySelector('span').hidden, true, 'the label is out of sight');
  key(input, 'Escape');
  assert.equal(field(el) === null, true);
  assert.equal(byId('readme').querySelector('span').hasAttribute('hidden'), false);
  assert.equal(byId('readme').querySelector('span').textContent, 'README.md');
  assert.equal(focusedId(), 'readme');
});

test('rename: a name with no extension, one that starts with its only dot, and a branch\'s are selected whole', async () => {
  const el = await mount('<ul><li id="a"><span>.gitignore</span></li><li id="b"><span>LICENSE</span></li><li id="c"><span>v1.2</span><ul><li><span>x</span></li></ul></li><li id="d"><span>a.tar.gz</span></li></ul>');
  const selected = [];
  for (const id of ['a', 'b', 'c', 'd']) {
    assert.equal(el.rename(byId(id)), true);
    const input = field(el);
    selected.push(input.value.slice(input.selectionStart, input.selectionEnd));
    key(input, 'Escape');
  }
  assert.deepEqual(selected, ['.gitignore', 'LICENSE', 'v1.2', 'a.tar']);
});

test('rename: Enter keeps a new name, as text, with the pair of events, and focus is on the item', async () => {
  const el = await mount();
  const log = events(el);
  const text = byId('readme').querySelector('span').firstChild;
  el.rename(byId('readme'));
  type(field(el), ' <b>x</b> $& ');
  const enter = key(field(el), 'Enter');
  assert.equal(enter.defaultPrevented, true);
  assert.equal(byId('readme').querySelector('span').textContent, '<b>x</b> $&');
  assert.equal(byId('readme').querySelector('b') === null, true, 'never HTML');
  assert.equal(byId('readme').querySelector('span').firstChild === text, true, 'the author\'s own text node');
  assert.deepEqual(log, ['beforetreerename readme README.md <b>x</b> $&', 'treerename readme README.md <b>x</b> $&']);
  assert.equal(focusedId(), 'readme');
  assert.equal(field(el) === null, true);
});

test('rename: canceled, the old label is back and nothing more happens', async () => {
  const el = await mount();
  const log = events(el);
  el.addEventListener('beforetreerename', (event) => event.preventDefault());
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  key(field(el), 'Enter');
  assert.deepEqual(log, ['beforetreerename readme README.md NOTES.md']);
  assert.equal(byId('readme').querySelector('span').textContent, 'README.md');
  assert.equal(byId('readme').querySelector('span').hasAttribute('hidden'), false);
  assert.equal(focusedId(), 'readme');
});

test('rename: an unchanged name fires nothing, by Enter and by leaving', async () => {
  const el = await mount();
  const log = events(el);
  el.rename(byId('readme'));
  key(field(el), 'Enter');
  el.rename(byId('readme'));
  byId('outside').focus();
  await settle();
  assert.deepEqual(log, []);
  assert.equal(field(el) === null, true);
  el.rename(byId('readme'));
  type(field(el), 'x');
  key(field(el), 'Enter');
  assert.equal(log.length, 2, 'CONTROL: a changed one does');
});

test('rename: Enter with an empty name, or with a sibling\'s (shown or not), stays with a message; typing takes the message off', async () => {
  const el = await mount(FILES, 'aria-label="Files" rename-taken-message="{name} exists"');
  const log = events(el);
  el.rename(byId('readme'));
  const input = field(el);
  type(input, '  ');
  key(input, 'Enter');
  assert.equal(field(el) === input, true);
  assert.equal(input.validationMessage, 'A name is needed');
  assert.equal(input.getAttribute('aria-invalid'), 'true');
  byId('license').hidden = true;
  type(input, 'LICENSE');
  assert.equal(input.validationMessage, '');
  assert.equal(input.hasAttribute('aria-invalid'), false);
  key(input, 'Enter');
  assert.equal(input.validationMessage, 'LICENSE exists');
  assert.deepEqual(log, []);
  type(input, 'index.ts');
  key(input, 'Enter');
  assert.deepEqual(log.length, 2, 'CONTROL: a name in another branch is free');
});

test('rename: leaving keeps a name that is valid and changed, and puts an invalid one back and says so', async () => {
  const el = await mount();
  const log = events(el);
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  byId('outside').focus();
  await settle();
  assert.equal(byId('readme').querySelector('span').textContent, 'NOTES.md');
  assert.equal(log.length, 2);
  assert.equal(focusedId(), 'outside', 'focus stays where the user went');
  assert.equal(spoken().includes('Not renamed'), false, 'CONTROL: nothing said yet');
  el.rename(byId('readme'));
  type(field(el), 'LICENSE');
  byId('outside').focus();
  await settle();
  await heard();
  assert.equal(byId('readme').querySelector('span').textContent, 'NOTES.md');
  assert.equal(log.length, 2);
  assert.match(spoken(), /Not renamed\. .*LICENSE/);
});

test('rename: the tree\'s keys leave the field alone, a composing Enter or Escape too, and no key the field used goes on', async () => {
  const el = await mount(FILES, 'aria-label="Files" renamable selection="single"');
  const log = events(el);
  const chosen = [];
  el.addEventListener('treeselect', () => chosen.push(1));
  el.rename(byId('src'));
  const input = field(el);
  for (const name of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', ' ', 'r', 'F2']) {
    const event = key(input, name);
    assert.equal(event.defaultPrevented, false, name);
    assert.equal(doc.activeElement === input, true, name);
  }
  assert.equal(byId('src').getAttribute('aria-expanded'), 'true');
  type(input, 'lib');
  key(input, 'Enter', { isComposing: true });
  key(input, 'Enter', { keyCode: 229 });
  key(input, 'Escape', { isComposing: true });
  assert.equal(field(el) === input, true);
  assert.deepEqual(log, []);
  const outside = [];
  const hear = (event) => outside.push(event.key);
  doc.addEventListener('keydown', hear);
  key(input, 'Enter');
  assert.equal(log.length, 2, 'CONTROL: not composing, it keeps');
  key(byId('src'), 'Enter', { repeat: true });
  assert.deepEqual(chosen, [], 'the held Enter does not choose the item');
  key(byId('src'), 'Enter');
  assert.deepEqual(chosen, [1], 'CONTROL: the next press does');
  el.rename(byId('src'));
  key(field(el), 'Escape');
  doc.removeEventListener('keydown', hear);
  assert.deepEqual(outside, ['Enter'], 'only the press on the item reached the page');
});

test('rename: a link stays the link it was, and an icon stays in the label', async () => {
  const el = await mount('<ul><li id="a"><a href="/a.md"><svg aria-hidden="true"><title>File</title></svg> a.md </a></li><li id="b"><span><i aria-hidden="true">icon</i><b>b.md</b></span></li></ul>');
  const link = el.querySelector('a');
  const svg = el.querySelector('svg');
  el.rename(byId('a'));
  assert.equal(field(el).value, 'a.md');
  assert.equal(field(el).closest('a') === null, true, 'the field is not in the link');
  type(field(el), 'z.md');
  key(field(el), 'Enter');
  assert.equal(el.querySelector('a') === link && link.contains(svg), true);
  assert.equal(link.getAttribute('href'), '/a.md', 'the address is the page\'s');
  assert.equal(link.lastChild.data, ' z.md ');
  el.rename(byId('b'));
  type(field(el), 'y.md');
  key(field(el), 'Enter');
  assert.equal(byId('b').querySelector('b').textContent, 'y.md');
  assert.deepEqual(said, []);
});

test('rename: a label written in two texts, or none, is refused and said once; an item not shown or not in the tree is refused', async () => {
  const el = await mount('<ul><li id="a"><span>a<b>.md</b></span></li><li id="b" aria-expanded="false"><span>b</span><ul><li id="c"><span>c</span></li></ul></li></ul>');
  assert.equal(el.rename(byId('a')), false);
  assert.equal(el.rename(byId('a')), false);
  assert.equal(field(el) === null, true);
  if (isProduction) assert.deepEqual(said, []);
  else {
    assert.equal(said.length, 1, said.join(' | '));
    assert.match(said[0], /^\[vera\] .*tree-rename-label/s);
  }
  assert.equal(el.rename(byId('c')), false, 'inside a closed branch');
  assert.equal(el.rename(byId('outside')), false);
  assert.equal(el.rename(byId('b')), true, 'CONTROL');
});

test('rename: the name is written in the text the label has at that moment, rendered again while the field was open or in an uncanceled beforetreerename', async () => {
  const el = await mount();
  const log = events(el);
  const span = byId('readme').querySelector('span');
  el.rename(byId('readme'));
  type(field(el), 'ONE.md');
  span.textContent = 'README.md';
  key(field(el), 'Enter');
  assert.equal(span.textContent, 'ONE.md', 'a new text node');
  el.rename(byId('readme'));
  type(field(el), 'TWO.md');
  const fresh = doc.createElement('span');
  fresh.textContent = 'ONE.md';
  span.replaceWith(fresh);
  key(field(el), 'Enter');
  assert.equal(fresh.textContent, 'TWO.md', 'a new label');
  el.addEventListener('beforetreerename', () => (fresh.textContent = 'TWO.md'), { once: true });
  el.rename(byId('readme'));
  type(field(el), 'THREE.md');
  key(field(el), 'Enter');
  assert.equal(fresh.textContent, 'THREE.md', 'a render inside the event');
  assert.equal(log.filter((line) => line.startsWith('treerename')).length, 3, 'CONTROL: each was written and said');
});

test('rename: where the one text is gone by then, nothing is written and treerename is not fired', async () => {
  const el = await mount();
  const log = events(el);
  const span = byId('readme').querySelector('span');
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  span.innerHTML = 'README<b>.md</b>';
  key(field(el), 'Enter');
  assert.deepEqual(log, ['beforetreerename readme README.md NOTES.md']);
  assert.equal(span.textContent, 'README.md');
  const license = byId('license');
  el.addEventListener('beforetreerename', () => license.remove(), { once: true });
  el.rename(license);
  type(field(el), 'x');
  key(field(el), 'Enter');
  assert.equal(license.textContent, 'LICENSE', 'an item taken out in the event');
  assert.equal(log.length, 2);
  el.rename(byId('index'));
  type(field(el), 'x.ts');
  key(field(el), 'Enter');
  assert.equal(log.length, 4, 'CONTROL: one text, both events');
});

test('rename: an item the page moves closes its field and keeps nothing (CONTROL: leaving it does keep)', async () => {
  const el = await mount();
  const log = events(el);
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  el.querySelector(':scope > ul').append(byId('readme'));
  await settle();
  assert.deepEqual(log, []);
  assert.equal(field(el) === null, true);
  assert.equal(byId('readme').querySelector('span').textContent, 'README.md');
  assert.equal(byId('readme').querySelector('span').hasAttribute('hidden'), false);
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  byId('outside').focus();
  await settle();
  assert.equal(log.length, 2);
});

test('rename: in a filtered tree the renamed item stays until the next filter', async () => {
  const el = await mount();
  el.filter('readme');
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  key(field(el), 'Enter');
  await settle();
  assert.deepEqual(shown(el), ['readme']);
  assert.equal(focusedId(), 'readme');
  el.filter('license');
  assert.deepEqual(shown(el), ['license'], 'CONTROL: the next one compares it');
});

test('rename: calling filter leaves the field, as a press elsewhere does', async () => {
  const el = await mount();
  const log = events(el);
  el.rename(byId('readme'));
  type(field(el), 'NOTES.md');
  el.filter('notes');
  assert.equal(log.length, 2);
  assert.equal(field(el) === null, true);
  assert.deepEqual(shown(el), ['readme']);
});

test('rename: an item the page removes takes its field with it, and nothing is kept; the element going closes it', async () => {
  const el = await mount();
  const log = events(el);
  const readme = byId('readme');
  el.rename(readme);
  type(field(el), 'NOTES.md');
  readme.remove();
  await settle();
  assert.deepEqual(log, []);
  assert.equal(readme.querySelector('input') === null, true);
  assert.equal(readme.querySelector('span').hasAttribute('hidden'), false);
  const license = byId('license');
  assert.equal(el.rename(license), true, 'CONTROL: another item can be renamed');
  type(field(el), 'x');
  el.remove();
  await settle();
  assert.equal(license.querySelector('input') === null, true);
  assert.equal(license.querySelector('span').hasAttribute('hidden'), false);
  assert.equal(license.querySelector('span').textContent, 'LICENSE');
  assert.deepEqual(log, []);
});

test('both verbs on an element that is in no document do nothing', () => {
  const el = doc.createElement('vera-tree');
  el.innerHTML = FILES;
  assert.equal(el.filter('tree'), 0);
  assert.equal(el.rename(el.querySelector('li')), false);
  assert.equal(el.querySelector('[hidden], input') === null, true);
});
