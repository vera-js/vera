/**
 * **<vera-tree>'s `moveInto` and its `movable` keys and drag, in jsdom, through the built bundle, both builds**: what moves, what is refused, the events, focus, the
 * words, a lazy branch, and what is taken off at the end. jsdom has no drag and drop: its events are imitated here, and the engines' own drag is
 * `tests/browser/tree-move.test.js`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

const said = [];
const virtualConsole = new VirtualConsole();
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
  '<li id="src"><span>src</span><ul><li id="index"><span>index.ts</span></li><li id="lib" aria-expanded="false"><span>lib</span><ul><li id="deep"><span>deep.ts</span></li></ul></li></ul></li>' +
  '<li id="docs" aria-expanded="false"><span>docs</span><ul data-vera-lazy></ul></li>' +
  '<li id="readme"><span>README.md</span></li>' +
  '<li id="license"><span>LICENSE</span></li>' +
  '</ul>';
const byId = (id) => doc.getElementById(id);
let el;
let log;
const mount = async (attributes = 'movable') => {
  for (const old of doc.querySelectorAll('.holder')) old.remove();
  await settle();
  said.length = 0;
  const holder = doc.createElement('div');
  holder.className = 'holder';
  holder.innerHTML = `<vera-tree aria-label="Files" ${attributes}>${FILES}</vera-tree>`;
  doc.body.append(holder);
  await settle();
  el = holder.firstElementChild;
  log = [];
  for (const type of ['beforetreemove', 'treemove'])
    el.addEventListener(type, ({ detail: { items, to, before, reason } }) => log.push([type, items.map(({ id }) => id).join('+'), to?.id ?? to, before, reason].join(' ')));
};
/** The whole tree as ids, a branch's items in brackets. */
const shape = (list = el.firstElementChild) =>
  [...list.children].map((item) => item.id + (item.querySelector(':scope > ul') ? `[${shape(item.querySelector(':scope > ul'))}]` : '')).join(' ');
const key = (id, name, init = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  byId(id).focus();
  byId(id).dispatchEvent(event);
  return event.defaultPrevented;
};
const cut = (id) => key(id, 'x', { ctrlKey: true });
const put = (id) => key(id, 'v', { ctrlKey: true });
const marked = () => [...doc.querySelectorAll('[data-vera-cut]')].map(({ id }) => id);
const START = 'src[index lib[deep]] docs[] readme license';

test('moveInto: to the end of a branch and to the top, with both events, the positions and the words', async () => {
  await mount('');
  assert.equal(shape(), START, 'CONTROL');
  assert.equal(el.moveInto([byId('readme'), byId('license')], byId('src')), true);
  assert.equal(shape(), 'src[index lib[deep] readme license] docs[]');
  assert.deepEqual(log.splice(0), ['beforetreemove readme+license src  script', 'treemove readme+license src  script']);
  assert.deepEqual(['aria-level', 'aria-posinset', 'aria-setsize'].map((name) => byId('readme').getAttribute(name)), ['2', '3', '4'], 'at once');
  assert.equal(el.moveInto([byId('deep')], null), true);
  assert.equal(shape(), 'src[index lib[] readme license] docs[] deep');
  await settle();
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.match([...doc.querySelectorAll('[data-vera-announce]')].map((each) => each.textContent).join('|'), /1 moved to Files/);
  assert.deepEqual(said, []);
});

test('refused, with no event: into itself, below itself, where it is, into no branch, and what is not of the tree', async () => {
  await mount('');
  const other = doc.createElement('li');
  for (const [items, to] of [[['src'], 'src'], [['src'], 'lib'], [['index'], 'src'], [['readme'], 'license'], [['readme'], null], [[], 'src']])
    assert.equal(el.moveInto(items.map(byId), to && byId(to)), false, `${items} to ${to}`);
  assert.equal(el.moveInto([other], byId('src')), false, 'not of the tree');
  assert.equal(el.moveInto([byId('readme')], other), false, 'nor is the branch');
  assert.deepEqual([shape(), log], [START, []]);
  assert.equal(el.moveInto([byId('index'), byId('readme')], byId('src')), true, 'CONTROL, the one that is not there yet');
  assert.deepEqual(log[0], 'beforetreemove readme src  script');
});

test('an item inside another that moves goes with it; canceled, or changed by the page in the event, nothing moves', async () => {
  await mount('');
  assert.equal(el.moveInto([byId('lib'), byId('deep')], null), true);
  assert.equal(shape(), 'src[index] docs[] readme license lib[deep]');
  el.addEventListener('beforetreemove', (event) => event.preventDefault(), { once: true });
  assert.equal(el.moveInto([byId('readme')], byId('src')), false);
  el.addEventListener('beforetreemove', () => byId('license').remove(), { once: true });
  assert.equal(el.moveInto([byId('license')], byId('src')), false);
  assert.equal(shape(), 'src[index] docs[] readme lib[deep]');
  assert.equal(log.filter((each) => each.startsWith('treemove')).length, 1);
});

test('a lazy branch that is not loaded takes the items off the page and stays lazy', async () => {
  await mount();
  byId('readme').focus();
  assert.equal(el.moveInto([byId('readme')], byId('docs')), true);
  await settle();
  assert.deepEqual([byId('readme'), byId('docs').querySelector('ul').hasAttribute('data-vera-lazy'), doc.activeElement.id], [null, true, 'docs']);
});

test('the keys: cut and put down, a leaf means the branch around it, focus, and nothing without movable', async () => {
  await mount();
  assert.equal(put('src'), false, 'nothing is cut: the page has the key');
  assert.equal(cut('readme'), true);
  assert.deepEqual(marked(), ['readme']);
  assert.equal(put('index'), true);
  assert.deepEqual([shape(), marked(), doc.activeElement.id], ['src[index lib[deep] readme] docs[] license', [], 'readme']);
  assert.equal(log[1], 'treemove readme src  keyboard');
  cut('license');
  put('lib');
  assert.deepEqual([byId('license').parentElement.parentElement.id, doc.activeElement.id], ['lib', 'lib'], 'into a closed branch: focus is on it');
  await mount('');
  assert.deepEqual([cut('readme'), marked()], [false, []]);
  el.setAttribute('movable', '');
  await settle();
  assert.deepEqual([cut('readme'), marked()], [true, ['readme']], 'CONTROL, written later');
  el.removeAttribute('movable');
  await settle();
  assert.deepEqual([cut('readme'), marked()], [false, []], 'and taken off, with its mark');
});

test('the keys: Escape is taken only while something is marked; a refused put down keeps the marks; selected items go together', async () => {
  await mount('movable selection="multiple"');
  let heard = 0;
  const listen = (event) => (heard += event.key === 'Escape' ? 1 : 0);
  doc.addEventListener('keydown', listen);
  assert.deepEqual([key('readme', 'Escape'), heard], [false, 1], 'the page has it');
  for (const id of ['readme', 'license']) byId(id).setAttribute('aria-selected', 'true');
  cut('license');
  assert.deepEqual(marked(), ['readme', 'license']);
  assert.deepEqual([put('readme'), marked(), shape()], [true, ['readme', 'license'], START], 'they are at the top already');
  assert.deepEqual([key('readme', 'Escape'), heard, marked()], [true, 1, []]);
  cut('index');
  assert.deepEqual(marked(), ['index'], 'one that is not selected goes alone');
  doc.removeEventListener('keydown', listen);
});

const fire = (id, type, more = {}) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: { setData() {} }, relatedTarget: null, ...more });
  (id.nodeType ? id : byId(id).firstElementChild).dispatchEvent(event);
  return event.defaultPrevented;
};
test('a drag: only the pressed item is draggable, the branch is marked, a drop moves, and nothing is left', async () => {
  await mount();
  fire('readme', 'pointerdown');
  assert.deepEqual([...doc.querySelectorAll('[draggable]')].map(({ id }) => id), ['readme']);
  assert.equal(fire('src', 'dragover'), false, 'CONTROL, a drag that is not ours');
  fire('readme', 'dragstart');
  assert.equal(fire('license', 'dragover'), false, 'it is at the top already');
  assert.equal(fire('index', 'dragover'), true);
  assert.deepEqual([...doc.querySelectorAll('[data-vera-drop]')].map(({ id }) => id), ['src']);
  assert.equal(fire('index', 'drop'), true);
  assert.equal(shape(), 'src[index lib[deep] readme] docs[] license');
  assert.equal(log[1], 'treemove readme src  pointer');
  assert.equal(doc.querySelectorAll('[data-vera-drop],[draggable]').length, 0);
  assert.equal(fire('lib', 'dragover'), false, 'and the drag is over');
});

test('a press WebKit says as a pointermove, after a drag, makes the item draggable too; a plain move does not, and a tap leaves nothing', async () => {
  await mount();
  const marked = () => [...doc.querySelectorAll('[draggable]')].map(({ id }) => id);
  fire('readme', 'pointermove', { button: -1 });
  assert.deepEqual(marked(), []);
  fire('readme', 'pointermove', { button: 0 });
  assert.deepEqual(marked(), ['readme']);
  fire('readme', 'pointermove', { button: -1 });
  assert.deepEqual(marked(), ['readme'], 'the moves after it leave it so');
  fire('readme', 'pointerup', { button: 0 });
  assert.deepEqual(marked(), []);
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) fire('readme', type, { button: 0 });
  assert.deepEqual(marked(), [], "a finger's tap, in its order");
});

test('a drag that stays on a closed branch opens it, and closes it again where nothing was put in', async () => {
  await mount();
  const open = () => byId('lib').getAttribute('aria-expanded');
  fire('readme', 'dragstart');
  fire('lib', 'dragover');
  assert.equal(open(), 'false');
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(open(), 'true');
  fire('readme', 'dragend');
  assert.equal(open(), 'false');
  fire('readme', 'dragstart');
  fire('lib', 'dragover');
  await new Promise((resolve) => setTimeout(resolve, 900));
  fire('deep', 'drop');
  assert.deepEqual([open(), byId('readme').parentElement.parentElement.id], ['true', 'lib'], 'CONTROL, put in, it stays open');
  byId('lib').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
  assert.equal(open(), 'false', 'CONTROL, closed again');
  el.addEventListener('beforetreemove', (event) => event.preventDefault(), { once: true });
  fire('license', 'dragstart');
  fire('lib', 'dragover');
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(open(), 'true');
  fire('lib', 'drop');
  assert.deepEqual([open(), byId('license').parentElement === el.firstElementChild], ['false', true], 'canceled by the page: closed');
  assert.deepEqual(said, []);
});

test('a drag whose leaves name no target, inside one closed branch, still opens it; one that is gone unmarks it', async () => {
  await mount();
  fire('readme', 'dragstart');
  for (let i = 0; i < 18; i++) {
    fire('lib', 'dragleave');
    fire('lib', 'dragover');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.equal(byId('lib').getAttribute('aria-expanded'), 'true');
  fire('lib', 'dragleave');
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0);
});

test('a drag that starts in the rename field is the field\'s, and so is a press', async () => {
  await mount('movable renamable');
  el.rename(byId('readme'));
  const input = byId('readme').querySelector('input');
  fire(input, 'pointerdown');
  fire(input, 'dragstart');
  assert.deepEqual([doc.querySelectorAll('[draggable]').length, fire('src', 'dragover')], [0, false]);
  el.rename(byId('license'));
  fire('readme', 'dragstart');
  assert.equal(fire('src', 'dragover'), true, 'CONTROL, from a label');
});

test('a layout with no Latin letters; a filter that is on; a page that renders the tree again in treemove', async () => {
  await mount();
  assert.deepEqual([key('readme', 'ч', { code: 'KeyX', ctrlKey: true }), marked()], [true, ['readme']]);
  assert.equal(key('src', 'м', { code: 'KeyV', ctrlKey: true }), true);
  assert.equal(byId('readme').parentElement.parentElement.id, 'src');
  el.filter('i');
  assert.equal(el.moveInto([byId('license')], byId('src')), true);
  await settle();
  assert.equal(byId('license').hidden, false, 'it matches');
  el.filter('');
  assert.equal(shape(), 'src[index lib[deep] readme license] docs[]');
  el.addEventListener('treemove', () => (el.firstElementChild.innerHTML = '<li id="new"><span>new</span></li>'), { once: true });
  assert.equal(el.moveInto([byId('license')], null), true);
  await settle();
  assert.deepEqual([shape(), byId('new').tabIndex, said], ['new', 0, []]);
});

test('treerenameend comes once for each rename that opened: kept, kept as it was, put back, refused, canceled, and the item or the element gone', async () => {
  await mount('');
  const ends = [];
  el.addEventListener('treerenameend', ({ detail: { item, name, reason } }) => ends.push(`${item.id} ${name} ${reason}`));
  const rename = (id, value) => {
    assert.equal(el.rename(byId(id)), true);
    const input = byId(id).querySelector('input');
    if (value !== undefined) input.value = value;
    return (name) => input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  };
  rename('readme', 'a.md')('Enter');
  rename('readme')('Enter');
  rename('readme', 'b.md')('Escape');
  assert.deepEqual(ends.splice(0), ['readme a.md written', 'readme a.md kept', 'readme null undone']);
  el.addEventListener('beforetreerename', (event) => event.preventDefault(), { once: true });
  rename('readme', 'c.md')('Enter');
  rename('readme', 'LICENSE');
  el.rename(byId('license'));
  assert.deepEqual(ends.splice(0), ['readme null canceled', 'readme null refused'], 'canceled, and left with a name that is taken');
  byId('license').remove();
  await settle();
  assert.deepEqual(ends.splice(0), ['license null cut']);
  rename('index');
  el.remove();
  await settle();
  assert.deepEqual(ends.splice(0), ['index null cut']);
});

test('a page that cancels a rename and renders the name itself is told so, and the item stands by the recipe rule', async () => {
  await mount('');
  el.addEventListener('beforetreerename', (event) => {
    event.preventDefault();
    event.detail.item.firstElementChild.textContent = event.detail.name;
  });
  el.addEventListener('treerenameend', ({ detail: { item, reason } }) => {
    if (reason === 'undone' || reason === 'refused') item.remove();
  });
  const end = (value, name) => {
    el.rename(byId('readme'));
    const input = byId('readme').querySelector('input');
    input.value = value;
    input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  };
  end('mine.md', 'Enter');
  assert.equal(byId('readme')?.textContent, 'mine.md');
  end('x', 'Escape');
  assert.equal(byId('readme'), null, 'CONTROL, the rule does remove one that was put back');
});

test('files dropped on the tree are told with their branch; without accepts-files, and where a listener inside took them, they are not', async () => {
  const file = { name: 'a.txt' };
  const entry = { isDirectory: true };
  const dataTransfer = { types: ['Files'], files: [file], items: [{ kind: 'file', webkitGetAsEntry: () => entry }, { kind: 'string' }] };
  const told = [];
  await mount('movable');
  el.addEventListener('treefiles', ({ detail }) => told.push(detail));
  assert.deepEqual([fire('index', 'dragover', { dataTransfer }), fire('index', 'drop', { dataTransfer }), told], [false, false, []]);
  await mount('accepts-files');
  el.addEventListener('treefiles', ({ detail }) => told.push(detail));
  assert.equal(fire('index', 'dragover', { dataTransfer }), true);
  assert.equal(byId('src').hasAttribute('data-vera-drop'), true);
  assert.equal(fire('index', 'drop', { dataTransfer }), true);
  assert.equal(told.length, 1);
  assert.deepEqual([told[0].files[0] === file, told[0].entries.length, told[0].entries[0] === entry, told[0].to === byId('src')], [true, 1, true, true]);
  fire('readme', 'drop', { dataTransfer });
  assert.equal(told[1].to, null);
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0);
  byId('readme').firstElementChild.addEventListener('drop', (event) => event.preventDefault());
  fire('readme', 'drop', { dataTransfer });
  assert.equal(told.length, 2, 'taken inside');
  assert.deepEqual([cut('readme'), fire('src', 'pointerdown'), doc.querySelectorAll('[draggable],[data-vera-cut]').length], [false, false, 0], 'and nothing moves without movable');
});

test('a thousand selected items: a dragover asks nothing again while it is over one branch', async () => {
  await mount('movable selection="multiple"');
  el.firstElementChild.insertAdjacentHTML('beforeend', Array.from({ length: 1000 }, (_, i) => `<li id="n${i}" aria-selected="true"><span>n${i}</span></li>`).join(''));
  await settle();
  fire('n5', 'dragstart');
  fire('src', 'dragover');
  const { contains } = dom.window.Node.prototype;
  let asked = 0;
  dom.window.Node.prototype.contains = function (node) {
    asked++;
    return contains.call(this, node);
  };
  for (let i = 0; i < 20; i++) fire('src', 'dragover');
  dom.window.Node.prototype.contains = contains;
  assert.ok(asked > 0 && asked < 200, `CONTROL, it was counted: ${asked}`);
  fire('src', 'drop');
  assert.equal(byId('src').querySelectorAll('li').length, 1003);
});

test('mayMove: a drag asks once a place and again at the drop; refused there is no mark, no drop and no event, and moveInto asks nothing', async () => {
  await mount();
  const asked = [];
  let answer = (to) => to?.id === 'src';
  el.mayMove = function (to, before, items) {
    asked.push([this === el, to?.id ?? to, before, items.map(({ id }) => id).join('+')].join(' '));
    return answer(to);
  };
  fire('readme', 'dragstart');
  for (let i = 0; i < 3; i++) assert.equal(fire('docs', 'dragover'), false);
  assert.deepEqual([asked.splice(0), doc.querySelectorAll('[data-vera-drop]').length], [['true docs  readme'], 0]);
  assert.equal(fire('license', 'dragover'), false, 'it is at the top level already');
  assert.deepEqual(asked, [], 'so there is nothing to ask');
  assert.equal(fire('index', 'dragover'), true, 'CONTROL: this one may');
  assert.equal(byId('src').hasAttribute('data-vera-drop'), true);
  answer = () => false;
  assert.equal(fire('index', 'drop'), true, 'the drop is the tree\'s all the same');
  assert.deepEqual([asked.splice(0).length, shape(), log, doc.querySelectorAll('[data-vera-drop]').length], [2, START, [], 0]);
  assert.equal(el.moveInto([byId('readme')], byId('src')), true);
  assert.deepEqual([asked, log.length], [[], 2], 'a script is not asked about');
  answer = () => true;
  fire('license', 'dragstart');
  fire('index', 'dragover');
  fire('index', 'drop');
  assert.equal(shape(), 'src[index lib[deep] readme license] docs[]', 'CONTROL: allowed, it moves');
});

test('mayMove: a put down that is refused says so and keeps the marks, and another branch takes them', async () => {
  await mount();
  el.mayMove = (to) => to?.id !== 'docs';
  cut('readme');
  put('docs');
  assert.deepEqual([shape(), marked(), log], [START, ['readme'], []]);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.match(doc.querySelector('[data-vera-announce]').textContent, /Not moved/);
  put('src');
  assert.deepEqual([shape(), marked()], ['src[index lib[deep] readme] docs[] license', []]);
});

test('mayMove is told what asks: a drag at a place and at its drop is the pointer, a put down the keyboard, once for one press', async () => {
  await mount();
  const asked = [];
  let answer = false;
  el.mayMove = (to, before, items, reason) => {
    asked.push(`${to?.id} ${reason}`);
    return answer;
  };
  fire('readme', 'dragstart');
  fire('index', 'dragover');
  assert.deepEqual(asked.splice(0), ['src pointer']);
  fire('index', 'drop');
  assert.deepEqual(asked.splice(0), ['src pointer']);
  cut('readme');
  put('src');
  assert.deepEqual([asked.splice(0), marked(), shape(), log], [['src keyboard'], ['readme'], START, []], 'refused, it stays marked');
  answer = true;
  put('src');
  assert.deepEqual([asked, marked(), log.length], [['src keyboard'], [], 2], 'CONTROL: allowed, it moves');
});

test('takeDrag asks its may with the place alone, at a place and at the drop', async () => {
  await mount();
  const asked = [];
  give(row(), 'x', (...all) => asked.push(all.length) > 0);
  fire('index', 'dragover');
  fire('index', 'drop');
  assert.deepEqual(asked, [2, 2]);
});

test('mayMove: one that throws throws once a place and refuses it; one that is no function refuses nothing, and development says so once', async () => {
  await mount();
  let calls = 0;
  el.mayMove = () => {
    calls++;
    throw new Error('planted');
  };
  fire('readme', 'dragstart');
  for (let i = 0; i < 3; i++) assert.equal(fire('index', 'dragover'), false);
  assert.equal(calls, 1);
  fire('index', 'drop');
  assert.deepEqual([calls, shape(), fire('index', 'dragover')], [2, START, false], 'asked at the drop, and over, though it threw');
  cut('readme');
  put('src');
  assert.deepEqual([calls, shape(), marked()], [3, START, ['readme']]);
  assert.equal(said.filter((line) => line.includes('planted')).length, 3, 'the page hears of each');
  said.length = 0;
  el.mayMove = 'src';
  put('src');
  cut('license');
  put('src');
  assert.equal(shape(), 'src[index lib[deep] readme license] docs[]');
  assert.deepEqual([said.length, said.every((line) => line.includes('tree-may-move'))], [process.env.VERA_DIST === 'production' ? 0 : 1, true]);
  said.length = 0;
  for (const none of [null, undefined]) {
    el.mayMove = none;
    cut(none === null ? 'readme' : 'license');
    put('lib');
  }
  assert.deepEqual([shape(), said], ['src[index lib[deep readme license]] docs[]', []], 'CONTROL: absent');
});

test('a closed branch that mayMove refuses opens under the drag, and one that is dragged itself does not', async () => {
  await mount();
  const state = (id) => byId(id).getAttribute('aria-expanded');
  const stay = () => new Promise((resolve) => setTimeout(resolve, 900));
  el.mayMove = () => false;
  fire('readme', 'dragstart');
  assert.deepEqual([fire('lib', 'dragover'), doc.querySelectorAll('[data-vera-drop]').length], [false, 0]);
  await stay();
  assert.equal(state('lib'), 'true');
  fire('lib', 'dragend');
  assert.equal(state('lib'), 'false', 'closed again: nothing was put in it');
  el.mayMove = null;
  fire('lib', 'dragstart');
  fire('lib', 'dragover');
  await stay();
  assert.equal(state('lib'), 'false', 'nothing goes into itself');
  fire('lib', 'dragend');
});

/** Outside the tree: a row of the page's that gives its drag to it. */
const row = () => {
  const node = doc.body.appendChild(doc.createElement('p'));
  node.className = 'holder';
  return node;
};
/** Its `dragstart`, with `takeDrag` called in it; answers what that answered. */
const give = (node, data, may) => {
  let took;
  node.addEventListener('dragstart', (event) => (took = el.takeDrag(event, data, may)), { once: true });
  node.dispatchEvent(new dom.window.Event('dragstart', { bubbles: true, cancelable: true }));
  return took;
};

test('takeDrag: a drop is told once, with the data and the branch, and moves nothing; a branch that may not has no mark and no drop', async () => {
  await mount();
  const told = [];
  el.addEventListener('treedrop', ({ detail }) => told.push([detail.data, detail.to?.id ?? detail.to]));
  const was = shape();
  const data = { path: 'a' };
  assert.equal(give(row(), data, (to) => to?.id === 'src'), true);
  assert.equal(fire('index', 'dragover'), true);
  assert.equal(byId('src').hasAttribute('data-vera-drop'), true);
  assert.equal(fire('readme', 'dragover'), false, 'the top level may not');
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0);
  assert.equal(fire('index', 'dragover'), true, 'and back');
  assert.equal(fire('index', 'drop'), true);
  assert.deepEqual(told, [[data, 'src']]);
  assert.equal(told[0][0] === data, true);
  assert.equal(shape(), was);
  fire('index', 'drop');
  assert.equal(told.length, 1, 'it is over');
  assert.deepEqual([doc.querySelectorAll('[data-vera-drop]').length, log], [0, []]);
});

test('takeDrag: may is asked again at the drop, and one that throws throws once a branch', async () => {
  await mount();
  let allowed = true;
  let told = 0;
  el.addEventListener('treedrop', () => told++);
  give(row(), 1, () => allowed);
  assert.equal(fire('index', 'dragover'), true, 'CONTROL');
  allowed = false;
  fire('index', 'drop');
  assert.equal(told, 0);
  let calls = 0;
  give(row(), 1, () => {
    calls++;
    throw new Error('planted');
  });
  for (let i = 0; i < 3; i++) assert.equal(fire('index', 'dragover'), false, 'refused until it is answered');
  assert.equal(calls, 1);
  fire('index', 'drop');
  assert.equal(calls, 2, 'asked at the drop');
  assert.equal(fire('index', 'dragover'), false, 'and over, though it threw');
  assert.equal(calls, 2);
  said.length = 0;
});

test('takeDrag: its end is heard on the source, in the page or out of it; after it a drag is nobody\'s', async () => {
  await mount();
  for (const gone of [false, true]) {
    const source = row();
    assert.equal(give(source, 1), true);
    assert.equal(fire('index', 'dragover'), true, 'CONTROL');
    if (gone) source.remove();
    source.dispatchEvent(new dom.window.Event('dragend', { bubbles: true }));
    assert.deepEqual([fire('index', 'dragover'), doc.querySelectorAll('[data-vera-drop]').length], [false, 0], String(gone));
  }
});

test('takeDrag answers false without movable, for a drag that began in the tree, and outside a dragstart; the tree\'s own drag stays its own', async () => {
  await mount('accepts-files');
  assert.equal(give(row(), 1), false);
  await mount();
  const source = row();
  let took = null;
  source.addEventListener('drag', (event) => (took = el.takeDrag(event, 1)), { once: true });
  source.dispatchEvent(new dom.window.Event('drag'));
  assert.equal(took, false, 'outside a dragstart');
  took = null;
  el.parentNode.addEventListener('dragstart', (event) => (took = el.takeDrag(event, 1)), { once: true });
  let told = 0;
  el.addEventListener('treedrop', () => told++);
  fire('readme', 'dragstart');
  assert.equal(took, false);
  fire('index', 'dragover');
  fire('index', 'drop');
  assert.deepEqual([told, log.length], [0, 2], 'beforetreemove and treemove');
});

test('takeDrag: a may that ends the drag, or gives another, leaves nothing marked and throws nothing', async () => {
  await mount();
  const source = row();
  give(source, 1, () => {
    source.dispatchEvent(new dom.window.Event('dragend'));
    return true;
  });
  assert.equal(fire('index', 'dragover'), false);
  assert.deepEqual([doc.querySelectorAll('[data-vera-drop]').length, said], [0, []]);
});

test('takeDrag: a closed branch opens under it and closes again where nothing was put in it; the release ends it', async () => {
  await mount();
  const source = row();
  const state = () => byId('lib').getAttribute('aria-expanded');
  give(source, 1);
  fire('lib', 'dragover');
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(state(), 'true', 'opened');
  source.dispatchEvent(new dom.window.Event('dragend'));
  assert.equal(state(), 'false', 'and closed');
  give(source, 1);
  assert.equal(fire('index', 'dragover'), true, 'CONTROL');
  el.removeAttribute('movable');
  await settle();
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0);
  el.setAttribute('movable', '');
  await settle();
  assert.equal(fire('index', 'dragover'), false, 'the release ended it');
});

test('takeDrag: a closed branch that is refused opens under it all the same, unmarked and with no drop: what is in it may be allowed', async () => {
  await mount();
  const told = [];
  el.addEventListener('treedrop', ({ detail }) => told.push(detail.to?.id ?? detail.to));
  byId('deep').insertAdjacentHTML('beforeend', '<ul></ul>');
  await settle();
  const state = () => byId('lib').getAttribute('aria-expanded');
  give(row(), 1, (to) => to?.id === 'deep');
  assert.deepEqual([fire('lib', 'dragover'), doc.querySelectorAll('[data-vera-drop]').length, state()], [false, 0, 'false']);
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(state(), 'true', 'opened');
  assert.deepEqual([fire('lib', 'dragover'), doc.querySelectorAll('[data-vera-drop]').length], [false, 0], 'and it still may not');
  assert.equal(fire('deep', 'dragover'), true, 'CONTROL: the one in it may');
  fire('deep', 'drop');
  assert.deepEqual([told, state()], [['deep'], 'true'], 'it stays open around the drop');
});

test('takeDrag: a second one closes what the first opened; a pointer that moves with no button ends it; a tree out of the page takes none', async () => {
  await mount();
  give(row(), 1);
  fire('lib', 'dragover');
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(byId('lib').getAttribute('aria-expanded'), 'true', 'CONTROL, opened');
  assert.equal(give(row(), 2), true);
  assert.equal(byId('lib').getAttribute('aria-expanded'), 'false');
  assert.equal(fire('index', 'dragover'), true, 'CONTROL, the second stands');
  doc.body.dispatchEvent(Object.assign(new dom.window.Event('pointermove', { bubbles: true }), { buttons: 0 }));
  assert.deepEqual([doc.querySelectorAll('[data-vera-drop]').length, fire('index', 'dragover')], [0, false]);
  el.remove();
  await settle();
  assert.equal(give(row(), 3), false);
});

test('takeDrag: out of the tree and back in, it goes on', async () => {
  await mount();
  let told = 0;
  el.addEventListener('treedrop', () => told++);
  give(row(), 1);
  fire('index', 'dragover');
  fire('index', 'dragleave');
  await new Promise((resolve) => setTimeout(resolve, 150));
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0, 'CONTROL, it was left');
  assert.equal(fire('index', 'dragover'), true);
  fire('index', 'drop');
  assert.equal(told, 1);
});

test('a drag whose item went says no end: files brought after it are told as files, and move nothing (the pointer moves between)', async () => {
  await mount('movable accepts-files');
  const told = [];
  el.addEventListener('treefiles', ({ detail }) => told.push(detail.to?.id ?? detail.to));
  const dataTransfer = { types: ['Files'], files: [], items: [] };
  fire('readme', 'dragstart');
  fire('index', 'dragover');
  byId('readme').remove();
  const moves = (buttons) => doc.body.dispatchEvent(Object.assign(new dom.window.Event('pointermove', { bubbles: true }), { buttons }));
  moves(1);
  assert.equal(byId('src').hasAttribute('data-vera-drop'), true, 'CONTROL: with the button held it ends nothing');
  moves(0);
  assert.equal(doc.querySelectorAll('[data-vera-drop]').length, 0, 'ended');
  assert.equal(fire('index', 'dragover', { dataTransfer }), true);
  fire('index', 'drop', { dataTransfer });
  assert.deepEqual([told, log], [['src'], []]);
  fire('license', 'dragstart');
  fire('index', 'dragover');
  fire('index', 'drop');
  assert.equal(log.length, 2, 'CONTROL: the next drag is one');
});

/** The main effect reads these, and runs again when one changes. */
for (const [attribute, value] of [['selection', 'multiple'], ['movable', ''], ['accepts-files', '']])
  test(`${attribute} written while an item has the focus: its tab stop stays, and a page that removes it hands the focus on`, async () => {
    await mount('');
    byId('readme').focus();
    const stops = () => [...el.querySelectorAll('[role="treeitem"][tabindex="0"]')].map(({ id }) => id);
    assert.deepEqual(stops(), ['readme'], 'CONTROL: before');
    el.setAttribute(attribute, value);
    await settle();
    assert.deepEqual([stops(), doc.activeElement.id], [['readme'], 'readme']);
    byId('readme').remove();
    await settle();
    assert.equal(doc.activeElement.id, 'license');
  });

test('an attribute written when the focus has left the tree: a removal then moves no focus', async () => {
  await mount('');
  const outside = el.parentElement.appendChild(doc.createElement('button'));
  byId('readme').focus();
  outside.focus();
  outside.blur();
  el.setAttribute('selection', 'multiple');
  await settle();
  byId('readme').remove();
  await settle();
  assert.equal(doc.activeElement, doc.body);
});

test('a tree the page takes out and puts in again begins anew: its first item is the tab stop, and it hands on no focus it no longer has', async () => {
  await mount('');
  const holder = el.parentElement;
  byId('readme').focus();
  el.remove();
  await settle();
  holder.append(el);
  await settle();
  assert.deepEqual([...el.querySelectorAll('[role="treeitem"][tabindex="0"]')].map(({ id }) => id), ['src']);
  byId('readme').remove();
  await settle();
  assert.equal(doc.activeElement, doc.body);
});

test('data-vera-dragging is on each item a drag took up, in a task after its start, and gone after a drop, an end, a drag that never said it ended, and a drag over at once (CONTROL: no other item has it)', async () => {
  await mount('movable selection="multiple"');
  const rows = () => [...doc.querySelectorAll('[data-vera-dragging]')].map(({ id }) => id);
  const task = () => new Promise((resolve) => setTimeout(resolve, 0));
  const click = (id, init) => byId(id).firstElementChild.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }));
  click('lib');
  click('src', { ctrlKey: true });
  click('readme', { ctrlKey: true });
  fire('readme', 'dragstart');
  assert.deepEqual(rows(), [], 'not in the picture the engine takes');
  await task();
  assert.deepEqual(rows(), ['src', 'readme'], 'lib is inside src');
  fire('readme', 'dragend');
  assert.deepEqual(rows(), []);
  click('license');
  fire('license', 'dragstart');
  await task();
  assert.deepEqual(rows(), ['license']);
  fire('readme', 'dragstart');
  await task();
  assert.deepEqual(rows(), ['readme'], 'the one before it said no end');
  fire('index', 'dragover');
  fire('index', 'drop');
  assert.deepEqual([rows(), byId('readme').parentElement.parentElement.id], [[], 'src']);
  fire('license', 'dragstart');
  fire('license', 'dragend');
  await task();
  assert.deepEqual(rows(), [], 'over before its task');
  fire('license', 'dragstart');
  await task();
  el.removeAttribute('movable');
  el.remove();
  await settle();
  assert.equal(el.querySelectorAll('[data-vera-dragging]').length, 0, 'the tree left the page');
});
