/**
 * **<vera-tree> over the author's nested lists**, through its real bundle in jsdom: the roles and position attributes it
 * writes at connect and keeps current on insert and remove, collapsed groups hidden, the keys that open, close and move
 * (Right, Left, Enter, Space, typing), selection and its cancelable event pair, lazy branches (`treeload`, busy, done),
 * focus kept on collapse and on removal (and NOT taken when nothing held it), what it warns (once, with a code), and its
 * listeners gone with the element. jsdom has no `hidden="until-found"` or `beforematch`, no `:dir()` from layout and no
 * real focus ring: find-in-page, right-to-left and the look are an engine's to answer (`tests/browser/tree.test.js`).
 * Runs against both builds.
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
/** The line that the tag goes away, once for a page, has a row of its own. */
const goes = [];
console.warn = (...args) => (String(args[0]).trim().endsWith('(tree-tag-goes)') ? goes : said).push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true, virtualConsole });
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
  '<li id="components" aria-expanded="false"><span>components</span><ul><li id="tree"><span>tree.ts</span></li></ul></li>' +
  '</ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '<li id="files"><a href="/files">Files</a></li>' +
  '</ul>';
const mount = async (inner = FILES, attributes = 'aria-label="Files"') => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-tree ${attributes}>${inner}</vera-tree>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.parentElement.remove();
const byId = (el, id) => el.querySelector(`#${id}`);
const key = (target, name, init = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const position = (item) => ['aria-level', 'aria-posinset', 'aria-setsize'].map((name) => item.getAttribute(name)).join('/');
const saidOnce = (code) => {
  const lines = said.splice(0);
  if (isProduction) return assert.deepEqual(lines, [], 'production: nothing said');
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], code);
  assert.match(lines[0], /^\[vera\] /);
};

test('at connect: roles, all three position attributes, collapsed groups hidden, and nothing is said', async () => {
  const el = await mount();
  const tree = el.querySelector(':scope > ul');
  assert.equal(tree.getAttribute('role'), 'tree');
  assert.equal(tree.getAttribute('aria-label'), 'Files');
  assert.equal(tree.hasAttribute('aria-multiselectable'), false);
  assert.equal(byId(el, 'src').getAttribute('role'), 'treeitem');
  assert.equal(position(byId(el, 'src')), '1/1/3');
  assert.equal(position(byId(el, 'readme')), '1/2/3');
  assert.equal(position(byId(el, 'components')), '2/2/2');
  assert.equal(position(byId(el, 'tree')), '3/1/1');
  assert.equal(byId(el, 'src').getAttribute('aria-expanded'), 'true', 'a branch starts open unless served closed');
  assert.equal(byId(el, 'components').getAttribute('aria-expanded'), 'false');
  assert.equal(byId(el, 'readme').hasAttribute('aria-expanded'), false, 'a leaf has no aria-expanded');
  const closed = byId(el, 'components').querySelector(':scope > ul');
  assert.equal(closed.getAttribute('role'), 'group');
  assert.equal(closed.hasAttribute('hidden'), true);
  assert.equal(byId(el, 'index').querySelector('a').getAttribute('tabindex'), '-1', 'a label link takes no tab stop of its own');
  assert.equal(byId(el, 'files').getAttribute('aria-current'), 'page', 'the link to this page is current');
  assert.equal(byId(el, 'readme').hasAttribute('aria-selected'), false, 'no selection: no aria-selected');
  assert.equal([...el.querySelectorAll('[role="treeitem"]')].filter((item) => item.tabIndex === 0).length, 1, 'one tab stop');
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('isOpen: asked once for each folder with no aria-expanded, before it is seen; a lazy one it opens is loaded', async () => {
  const el = doc.createElement('vera-tree');
  el.setAttribute('aria-label', 'Files');
  const asked = [];
  const log = [];
  const answers = { a: false, a1: true, lazy: true, shut: false, late: true, none: undefined };
  el.isOpen = function (item) {
    asked.push([item.id, this === el, item.hasAttribute('aria-expanded')].join(' '));
    return answers[item.id];
  };
  el.addEventListener('treetoggle', () => log.push('toggle'));
  el.addEventListener('treeload', ({ detail: { item } }) => {
    log.push(`load ${item.id}`);
    if (item.id === 'lazy') item.querySelector('ul').innerHTML = '<li id="in"><span>in</span><ul><li id="deep"><span>deep</span></li></ul></li>';
  });
  const folder = (id, inner, more = '') => `<li id="${id}"${more}><span>${id}</span><ul${inner === '' ? ' data-vera-lazy' : ''}>${inner}</ul></li>`;
  const leaf = (id) => `<li id="${id}"><span>${id}</span></li>`;
  el.innerHTML = `<ul>${folder('a', folder('a1', leaf('x')))}${folder('lazy', '')}${folder('shut', '')}${folder('mine', leaf('y'), ' aria-expanded="false"')}${folder('none', leaf('z'))}${leaf('leaf')}</ul>`;
  const holder = doc.createElement('div');
  holder.append(el);
  doc.body.append(holder);
  await settle();
  const state = (id) => byId(el, id).getAttribute('aria-expanded');
  const hidden = (id) => byId(el, id).querySelector('ul').hasAttribute('hidden');
  assert.deepEqual(asked.splice(0), ['a true false', 'a1 true false', 'lazy true false', 'shut true false', 'none true false', 'in true false']);
  assert.deepEqual(['a', 'a1', 'lazy', 'shut', 'mine', 'none', 'in', 'leaf'].map(state), ['false', 'true', 'true', 'false', 'false', 'true', 'true', null]);
  assert.deepEqual(['a', 'a1', 'lazy', 'shut'].map(hidden), [true, false, false, true]);
  assert.deepEqual([log.splice(0), byId(el, 'lazy').hasAttribute('aria-busy')], [['load lazy'], false]);

  /** What a person did stands, and so does an answer given: the last item out and one in again is not a new folder. */
  key(byId(el, 'none'), 'ArrowLeft');
  assert.equal(state('none'), 'false');
  byId(el, 'z').remove();
  await settle();
  assert.equal(state('none'), null, 'CONTROL: a leaf now');
  byId(el, 'none').querySelector('ul').innerHTML = leaf('z2');
  el.querySelector('ul').insertAdjacentHTML('beforeend', folder('late', ''));
  await settle();
  assert.deepEqual([asked.splice(0), state('none'), state('late'), byId(el, 'late').getAttribute('aria-busy')], [['late true false'], 'true', 'true', 'true']);
  assert.deepEqual(log, ['toggle', 'load late'], 'the press alone is a toggle');

  /** An empty folder that gets the mark later is closed, unless it is opened by the answer. */
  answers.mark = true;
  el.querySelector('ul').insertAdjacentHTML('beforeend', '<li id="mark"><span>mark</span><ul></ul></li><li id="mark2"><span>mark2</span><ul></ul></li>');
  await settle();
  assert.deepEqual(asked.splice(0), [], 'nothing to open: not asked about');
  for (const id of ['mark', 'mark2']) byId(el, id).querySelector('ul').setAttribute('data-vera-lazy', '');
  await settle();
  assert.deepEqual([asked, state('mark'), state('mark2'), log.at(-1)], [['mark true false', 'mark2 true false'], 'true', 'false', 'load mark']);
  assert.deepEqual(said.splice(0), []);
  drop(el);
});

test('isOpen that throws, or is no function: heard once, and each folder starts as it would without it', async () => {
  for (const [isOpen, words] of [[() => { throw new Error('planted'); }, 'planted'], ['src', 'function']]) {
    const el = doc.createElement('vera-tree');
    el.setAttribute('aria-label', 'Files');
    el.isOpen = isOpen;
    el.innerHTML = FILES.replace('</ul></li><li id="readme">', '</ul></li><li id="two"><span>two</span><ul><li><span>x</span></li></ul></li><li id="readme">');
    const holder = doc.createElement('div');
    holder.append(el);
    const heard = [];
    const uncaught = globalThis.reportError;
    globalThis.reportError = (error) => heard.push(error.message);
    try {
      doc.body.append(holder);
      await settle();
    } finally {
      globalThis.reportError = uncaught;
    }
    assert.deepEqual(['src', 'components', 'two'].map((id) => byId(el, id).getAttribute('aria-expanded')), ['true', 'false', 'true']);
    assert.deepEqual([heard.length, heard[0]?.includes(words)], [1, true], heard.join(' | '));
    if (isProduction) assert.deepEqual(said.splice(0), []);
    else saidOnce(/tree-is-open/);
    drop(el);
  }
});

test('a change to the tree writes again only what differs (CONTROL: a new item is written)', async () => {
  const el = await mount();
  const written = [];
  const watch = new MutationObserver((records) => written.push(...records.map((record) => `${record.target.id || record.target.localName} ${record.attributeName}`)));
  watch.observe(el, { attributes: true, subtree: true });
  byId(el, 'readme').querySelector('span').append(doc.createElement('b'));
  await settle();
  const again = written.splice(0);
  byId(el, 'components').querySelector(':scope > ul').append(Object.assign(doc.createElement('li'), { id: 'new', innerHTML: '<span>new.ts</span>' }));
  await settle();
  watch.disconnect();
  assert.deepEqual([again, written.some((each) => each.startsWith('new role'))], [[], true]);
  drop(el);
});

test('aria-current goes from a link whose page is left, at the next change (CONTROL: it was there)', async () => {
  const el = await mount();
  assert.equal(byId(el, 'files').getAttribute('aria-current'), 'page', 'CONTROL');
  dom.window.history.pushState(null, '', '/src/index.ts');
  el.querySelector(':scope > ul').append(Object.assign(doc.createElement('li'), { innerHTML: '<span>more</span>' }));
  await settle();
  assert.deepEqual([byId(el, 'files').hasAttribute('aria-current'), byId(el, 'index').getAttribute('aria-current')], [false, 'page']);
  dom.window.history.pushState(null, '', '/files');
  drop(el);
});

test('* opens every closed branch beside the item; Ctrl+A chooses all that can be seen in multiple (CONTROL: not in single)', async () => {
  const el = await mount('<ul><li id="a" aria-expanded="false"><span>a</span><ul><li><span>a1</span></li></ul></li><li id="b" aria-expanded="false"><span>b</span><ul><li><span>b1</span></li></ul></li><li id="c"><span>c</span></li></ul>', 'aria-label="T" selection="multiple"');
  const a = byId(el, 'a');
  a.focus();
  assert.equal(key(a, '*'), false, '* is taken');
  assert.deepEqual(['a', 'b'].map((id) => byId(el, id).getAttribute('aria-expanded')), ['true', 'true']);
  assert.equal(doc.activeElement, a, 'the typeahead did not move');
  key(a, 'a', { ctrlKey: true });
  assert.equal(el.querySelectorAll('li[aria-selected="true"]').length, 5);
  drop(el);
  const single = await mount('<ul><li id="x"><span>x</span></li><li><span>y</span></li></ul>', 'aria-label="T" selection="single"');
  byId(single, 'x').focus();
  key(byId(single, 'x'), 'a', { ctrlKey: true });
  assert.equal(single.querySelectorAll('li[aria-selected="true"]').length, 0, 'CONTROL');
  drop(single);
});

test('the count of a lazy branch is said in the plural form the language asks', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>', 'aria-label="T" loaded-message-one="just {count} came" loaded-message="{count} came"');
  const lazy = byId(el, 'lazy');
  lazy.focus();
  key(lazy, 'ArrowRight');
  await settle();
  const group = lazy.querySelector(':scope > ul');
  group.append(Object.assign(doc.createElement('li'), { innerHTML: '<span>one</span>' }));
  for (let i = 0; i < 100 && !doc.body.textContent.includes('just 1 came'); i++) await settle();
  assert.equal(doc.body.textContent.includes('just 1 came'), true);
  drop(el);
});

test('positions stay current when items are added and removed', async () => {
  const el = await mount();
  const tree = el.querySelector(':scope > ul');
  const added = doc.createElement('li');
  added.id = 'added';
  added.innerHTML = '<span>LICENSE</span>';
  tree.insertBefore(added, byId(el, 'readme'));
  await settle();
  assert.equal(position(added), '1/2/4');
  assert.equal(position(byId(el, 'readme')), '1/3/4');
  byId(el, 'src').remove();
  await settle();
  assert.equal(position(added), '1/1/3');
  assert.equal(position(byId(el, 'files')), '1/3/3');
  drop(el);
});

test('keys: Right opens then enters, Left closes then goes to the parent, typing jumps', async () => {
  const el = await mount();
  const components = byId(el, 'components');
  components.focus();
  key(components, 'ArrowRight');
  await settle();
  assert.equal(components.getAttribute('aria-expanded'), 'true');
  assert.equal(components.querySelector(':scope > ul').hasAttribute('hidden'), false);
  key(components, 'ArrowRight');
  assert.equal(doc.activeElement, byId(el, 'tree'));
  key(byId(el, 'tree'), 'ArrowLeft');
  assert.equal(doc.activeElement, components, 'Left on a leaf goes to the parent');
  key(components, 'ArrowLeft');
  assert.equal(components.getAttribute('aria-expanded'), 'false');
  key(components, 'r');
  assert.equal(doc.activeElement, byId(el, 'readme'));
  drop(el);
});

test('treetoggle reports the item, the state and the reason', async () => {
  const el = await mount();
  const log = [];
  el.addEventListener('treetoggle', (event) => log.push([event.detail.item.id, event.detail.expanded, event.detail.reason]));
  const components = byId(el, 'components');
  components.focus();
  key(components, 'ArrowRight');
  components.querySelector(':scope > span').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  assert.deepEqual(log, [
    ['components', true, 'keyboard'],
    ['components', false, 'pointer'],
  ]);
  drop(el);
});

test('collapsing a branch that holds focus moves focus to the branch', async () => {
  const el = await mount();
  const src = byId(el, 'src');
  byId(el, 'index').focus();
  key(src, 'ArrowLeft');
  assert.equal(src.getAttribute('aria-expanded'), 'false');
  assert.equal(doc.activeElement, src);
  drop(el);
});

test('removing the focused item hands focus to the next sibling, else the previous, else the parent', async () => {
  const el = await mount();
  byId(el, 'readme').focus();
  byId(el, 'readme').remove();
  await settle();
  assert.equal(doc.activeElement, byId(el, 'files'), 'next sibling');
  byId(el, 'files').remove();
  await settle();
  assert.equal(doc.activeElement, byId(el, 'src'), 'previous sibling');
  byId(el, 'index').focus();
  byId(el, 'components').remove();
  await settle();
  assert.equal(doc.activeElement, byId(el, 'index'), 'removing another item leaves focus alone');
  byId(el, 'index').remove();
  await settle();
  assert.equal(doc.activeElement, byId(el, 'src'), 'the parent');
  drop(el);
});

test('a batch that removes the focused item and its neighbor hands focus to the parent', async () => {
  const el = await mount();
  byId(el, 'index').focus();
  byId(el, 'index').remove();
  byId(el, 'components').remove();
  await settle();
  assert.equal(doc.activeElement, byId(el, 'src'));
  drop(el);
});

test('removing an item that did not hold focus takes no focus', async () => {
  const el = await mount();
  doc.activeElement?.blur?.();
  assert.equal(doc.activeElement, doc.body, 'CONTROL: nothing focused');
  byId(el, 'readme').remove();
  await settle();
  assert.equal(doc.activeElement, doc.body, 'focus stays where the page had it');
  drop(el);
});

test('selection: single replaces, multiple adds, the pair fires and canceling keeps the old choice', async () => {
  const el = await mount(FILES, 'aria-label="Files" selection="single"');
  const log = [];
  el.addEventListener('treeselect', (event) => log.push(event.detail.items.map((item) => item.id).join(',')));
  assert.equal(byId(el, 'readme').getAttribute('aria-selected'), 'false');
  byId(el, 'readme').focus();
  key(byId(el, 'readme'), ' ');
  byId(el, 'src').focus();
  key(byId(el, 'src'), 'Enter');
  assert.equal(byId(el, 'readme').getAttribute('aria-selected'), 'false');
  assert.equal(byId(el, 'src').getAttribute('aria-selected'), 'true');
  el.addEventListener('beforetreeselect', (event) => event.preventDefault(), { once: true });
  key(byId(el, 'src'), ' ');
  byId(el, 'readme').focus();
  key(byId(el, 'readme'), 'Enter');
  assert.deepEqual(log, ['readme', 'src', 'readme']);
  el.setAttribute('selection', 'multiple');
  await settle();
  const tree = el.querySelector(':scope > ul');
  assert.equal(tree.getAttribute('aria-multiselectable'), 'true', 'follows the attribute');
  byId(el, 'src').focus();
  key(byId(el, 'src'), ' ');
  assert.deepEqual(
    [...el.querySelectorAll('[aria-selected="true"]')].map((item) => item.id),
    ['src', 'readme'],
  );
  el.removeAttribute('selection');
  await settle();
  assert.equal(tree.hasAttribute('aria-multiselectable'), false);
  assert.deepEqual([...el.querySelectorAll('[aria-selected]')].map((item) => item.id), [], 'a tree that stops selecting says nothing of selection');
  drop(el);
});

test('a lazy branch asks for its items, is busy until they arrive, then is done', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  const asked = [];
  el.addEventListener('treeload', (event) => asked.push(event.detail.item.id));
  const lazy = byId(el, 'lazy');
  lazy.focus();
  key(lazy, 'ArrowRight');
  assert.deepEqual(asked, ['lazy']);
  assert.equal(lazy.getAttribute('aria-busy'), 'true');
  lazy.querySelector(':scope > ul').innerHTML = '<li id="a"><span>a</span></li><li id="b"><span>b</span></li>';
  await settle();
  assert.equal(lazy.hasAttribute('aria-busy'), false);
  assert.equal(lazy.querySelector(':scope > ul').hasAttribute('data-vera-lazy'), false);
  assert.equal(position(byId(el, 'b')), '2/2/2');
  assert.equal(doc.activeElement, byId(el, 'a'), 'the branch had focus, so its first new item takes it');
  drop(el);
});

test('expand opens and closes a branch, says so once, and answers whether it is as asked', async () => {
  const el = await mount('<ul><li id="a" aria-expanded="false"><span>a</span><ul><li id="b"><span>b</span></li></ul></li><li id="c"><span>c</span></li></ul>');
  const log = [];
  el.addEventListener('treetoggle', ({ detail }) => log.push([detail.item.id, detail.expanded, detail.reason]));
  el.addEventListener('treeload', () => log.push('load'));
  const a = byId(el, 'a');
  const group = a.querySelector('ul');
  assert.equal(group.hasAttribute('hidden'), true, 'CONTROL: closed');
  assert.deepEqual([el.expand(a), a.getAttribute('aria-expanded'), group.hasAttribute('hidden')], [true, 'true', false]);
  assert.equal(el.expand(a), true, 'as it is already');
  byId(el, 'b').focus();
  assert.deepEqual([el.expand(a, false), a.getAttribute('aria-expanded'), group.hasAttribute('hidden')], [true, 'false', true]);
  assert.equal(doc.activeElement, a, 'the focus that was in it is on it');
  assert.deepEqual(log, [['a', true, 'script'], ['a', false, 'script']]);
  assert.deepEqual([el.expand(byId(el, 'c')), el.expand(el.querySelector(':scope > ul')), el.expand(doc.createElement('li'))], [false, false, false], 'no branch of this tree');
  /** Put in and closed in one task, before the tree has seen it: a branch starts open otherwise. */
  const late = doc.createElement('li');
  late.innerHTML = '<span>late</span><ul><li><span>in</span></li></ul>';
  el.querySelector(':scope > ul').append(late);
  el.expand(late, false);
  await settle();
  assert.deepEqual([late.getAttribute('aria-expanded'), late.querySelector('ul').hasAttribute('hidden')], ['false', true]);
  drop(el);
});

test('a lazy branch that was not loaded is closed, is not busy, and asks again; one that was filled is opened and asks nothing', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  let asked = 0;
  el.addEventListener('treeload', () => asked++);
  const lazy = byId(el, 'lazy');
  el.expand(lazy);
  assert.deepEqual([asked, lazy.getAttribute('aria-busy')], [1, 'true'], 'CONTROL');
  el.expand(lazy, false);
  assert.equal(lazy.hasAttribute('aria-busy'), false);
  el.expand(lazy);
  assert.equal(asked, 2);
  el.expand(lazy, false);
  lazy.querySelector('ul').innerHTML = '<li id="x"><span>x</span></li>';
  await settle();
  assert.equal(lazy.querySelector('ul').hasAttribute('hidden'), true, 'CONTROL: filled while closed, it is closed');
  el.expand(lazy);
  assert.deepEqual([asked, lazy.querySelector('ul').hasAttribute('hidden')], [2, false]);
  drop(el);
});

/**
 * A selecting tree says "not selected" on every item, including the ones that arrive after setup (a lazy branch's, or
 * one the page appends), or a reader treats them as unselectable among selectable siblings.
 */
test('a selecting tree marks every item arriving later aria-selected=false: a lazy branch\'s and an appended one', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>', 'aria-label="Files" selection="single"');
  const lazy = byId(el, 'lazy');
  assert.equal(lazy.getAttribute('aria-selected'), 'false', 'CONTROL: an item present at setup says it');
  lazy.focus();
  key(lazy, 'ArrowRight');
  lazy.querySelector(':scope > ul').innerHTML = '<li id="a"><span>a</span></li><li id="b"><span>b</span></li>';
  await settle();
  assert.equal(position(byId(el, 'b')), '2/2/2', 'CONTROL: the arrivals were wired');
  assert.deepEqual(['a', 'b'].map((id) => byId(el, id).getAttribute('aria-selected')), ['false', 'false'], 'each lazy arrival says not selected');
  const appended = doc.createElement('li');
  appended.id = 'late';
  appended.innerHTML = '<span>late</span>';
  el.querySelector(':scope > ul').append(appended);
  await settle();
  assert.equal(byId(el, 'late').getAttribute('aria-selected'), 'false', 'an appended item says not selected');
  drop(el);
});

test('warnings: no list, no name, an item with no label, a button label, each once with its code', async () => {
  drop(await mount('<p>nothing</p>'));
  saidOnce(/tree-no-list/);
  drop(await mount('<ul><li><span>a</span></li></ul>', ''));
  saidOnce(/tree-no-label/);
  drop(await mount('<ul><li></li><li></li></ul>'));
  saidOnce(/tree-item-no-label/);
  drop(await mount('<ul><li><button>a</button></li><li><button>b</button></li></ul>'));
  saidOnce(/tree-button-label/);
});

test('a list that comes after the host is served and nothing is said; the host removed before it came hears nothing, and back in the page serves it at once', async () => {
  const el = await mount('');
  saidOnce(/tree-no-list/);
  el.innerHTML = FILES;
  await settle();
  assert.deepEqual([el.querySelector(':scope > ul').getAttribute('role'), position(byId(el, 'readme'))], ['tree', '1/2/3']);
  key(byId(el, 'src'), 'ArrowLeft');
  assert.equal(byId(el, 'src').getAttribute('aria-expanded'), 'false', 'its keys are heard');
  assert.equal(el.expand(byId(el, 'src')), true, 'and its methods answer');
  el.setAttribute('selection', 'single');
  await settle();
  assert.equal(byId(el, 'readme').getAttribute('aria-selected'), 'false', 'its effect follows the host');
  const list = el.querySelector(':scope > ul');
  drop(el);
  await settle();
  key(byId(el, 'src'), 'ArrowLeft');
  assert.equal(byId(el, 'src').getAttribute('aria-expanded'), 'true', 'removed, its listeners go');
  list.remove();

  const soon = doc.createElement('vera-tree');
  soon.setAttribute('aria-label', 'Files');
  doc.body.append(soon);
  flush();
  soon.innerHTML = FILES;
  await settle();
  assert.equal(soon.querySelector(':scope > ul').getAttribute('role'), 'tree');
  soon.remove();
  assert.deepEqual(said.splice(0), [], 'a list within a task of the host: nothing said');

  const out = doc.createElement('vera-tree');
  out.setAttribute('aria-label', 'Files');
  doc.body.append(out);
  flush();
  out.remove();
  out.innerHTML = FILES;
  await settle();
  assert.equal(out.querySelector(':scope > ul').hasAttribute('role'), false, 'out of the page nothing watches');
  doc.body.append(out);
  flush();
  assert.equal(out.querySelector(':scope > ul').getAttribute('role'), 'tree', 'and back it is served at once');
  await settle();
  assert.deepEqual(said.splice(0), []);
  out.remove();
});

test('removed: its listeners go with it', async () => {
  const el = await mount();
  const tree = el.querySelector(':scope > ul');
  const components = byId(el, 'components');
  drop(el);
  await settle();
  key(components, 'ArrowRight');
  assert.equal(components.getAttribute('aria-expanded'), 'false');
  tree.append(doc.createElement('li'));
  await settle();
  assert.equal(tree.lastElementChild.hasAttribute('role'), false, 'the observer is gone');
});

test('a lazy branch that turns out empty: data-vera-lazy taken off its group ends the wait, and 0 is announced (CONTROL: it was busy)', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  const lazy = byId(el, 'lazy');
  lazy.focus();
  key(lazy, 'ArrowRight');
  await settle();
  assert.equal(lazy.getAttribute('aria-busy'), 'true', 'CONTROL');
  el.setAttribute('loaded-message', 'came: {count}');
  lazy.querySelector(':scope > ul').removeAttribute('data-vera-lazy');
  await settle();
  assert.equal(lazy.hasAttribute('aria-busy'), false);
  assert.equal(lazy.hasAttribute('aria-expanded'), false, 'nothing in it to open');
  assert.equal(doc.activeElement, lazy);
  for (let i = 0; i < 100 && !doc.body.textContent.includes('came: 0'); i++) await settle();
  assert.equal(doc.body.textContent.includes('came: 0'), true);
  drop(el);
});

test('items put into a lazy branch and its mark taken off together: the wait ends, the first takes the focus, and the count is said once', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  el.setAttribute('loaded-message', 'both: {count}');
  const heard = [];
  const ear = new MutationObserver((records) => {
    for (const { addedNodes } of records) for (const node of addedNodes) if (node.textContent.includes('both: ')) heard.push(node.textContent);
  });
  ear.observe(doc.documentElement, { childList: true, subtree: true });
  const lazy = byId(el, 'lazy');
  lazy.focus();
  key(lazy, 'ArrowRight');
  await settle();
  const group = lazy.querySelector(':scope > ul');
  group.innerHTML = '<li id="a"><span>a</span></li><li id="b"><span>b</span></li>';
  group.removeAttribute('data-vera-lazy');
  await settle();
  assert.equal(lazy.hasAttribute('aria-busy'), false);
  assert.equal(doc.activeElement?.id, 'a');
  for (let i = 0; i < 100 && heard.length === 0; i++) await settle();
  for (let i = 0; i < 20; i++) await settle();
  ear.disconnect();
  assert.deepEqual(heard, ['both: 2']);
  drop(el);
});

test('items that come into a lazy branch by themselves: the count is said once, though the tree takes the mark off itself', async () => {
  const el = await mount('<ul><li id="lazy" aria-expanded="false"><span>remote</span><ul data-vera-lazy></ul></li></ul>');
  el.setAttribute('loaded-message', 'alone: {count}');
  const heard = [];
  const ear = new MutationObserver((records) => {
    for (const { addedNodes } of records) for (const node of addedNodes) if (node.textContent.includes('alone: ')) heard.push(node.textContent);
  });
  ear.observe(doc.documentElement, { childList: true, subtree: true });
  const lazy = byId(el, 'lazy');
  lazy.focus();
  key(lazy, 'ArrowRight');
  await settle();
  const group = lazy.querySelector(':scope > ul');
  group.innerHTML = '<li id="a"><span>a</span></li><li id="b"><span>b</span></li>';
  await settle();
  assert.equal(group.hasAttribute('data-vera-lazy'), false, 'CONTROL: the tree took it off');
  for (let i = 0; i < 100 && heard.length === 0; i++) await settle();
  for (let i = 0; i < 20; i++) await settle();
  ear.disconnect();
  assert.deepEqual(heard, ['alone: 2']);
  drop(el);
});

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', () => {
  assert.equal(goes.length, isProduction ? 0 : 1);
  if (!isProduction) assert.match(goes[0], /<ul data-vera-tree/);
});
