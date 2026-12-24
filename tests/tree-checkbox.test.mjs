/**
 * **<vera-tree selection="checkbox">**, through its real bundle in jsdom: what is served, a branch's state from its items, what a press,
 * a key, Shift and Ctrl+A change and what they leave (disabled, hidden, filtered), the events and a cancel, a lazy branch checked
 * before it is loaded, items that come, go and move, and what a script writes. The drawn box, and a press on it, are
 * `tests/browser/tree-checkbox.test.js`. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/files', pretendToBeVisual: true });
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
/** `name` is the id and the label; `more` is the item's attributes; `kids` makes it a branch. */
const li = (name, more = '', kids = null) => `<li id="${name}" ${more}><span>${name}</span>${kids === null ? '' : `<ul>${kids}</ul>`}</li>`;
const TREE = li('a', '', li('a1') + li('a2', '', li('a21') + li('a22'))) + li('b') + li('c');
const byId = (id) => doc.getElementById(id);
let el;
let said;
const mount = async (items = TREE, attributes = 'selection="checkbox"') => {
  doc.body.innerHTML = `<vera-tree aria-label="Files" ${attributes}><ul>${items}</ul></vera-tree>`;
  el = doc.body.firstElementChild;
  said = [];
  for (const type of ['beforetreeselect', 'treeselect'])
    el.addEventListener(type, ({ detail }) => said.push(`${type === 'treeselect' ? '' : 'before '}${detail.items.map((item) => item.id).join(' ')} ${detail.reason}`));
  await settle();
};
/** Every item's state in document order: `+` checked, `-` not, `~` mixed, `?` anything else. */
const state = () => [...el.querySelectorAll('[role="treeitem"]')].map((item) => `${item.id}${{ true: '+', false: '-', mixed: '~' }[item.getAttribute('aria-checked')] ?? '?'}`).join(' ');
const press = (id, init = {}) => !byId(id).firstElementChild.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...init }));
const key = (id, name, init = {}) => {
  byId(id).focus();
  doc.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
};
const SHIFT = { shiftKey: true };

test('every item says aria-checked and none aria-selected, and the tree takes more than one (CONTROL: with no selection nothing is written)', async () => {
  await mount();
  assert.equal(state(), 'a- a1- a2- a21- a22- b- c-');
  assert.deepEqual([el.querySelectorAll('[aria-selected]').length, el.firstElementChild.getAttribute('aria-multiselectable')], [0, 'true']);
  await mount(li('x', 'aria-checked="true"') + li('y'), '');
  assert.equal(state(), 'x+ y?', 'CONTROL: what the author wrote stays, and nothing is added');
  press('y');
  assert.equal(state(), 'x+ y?');
});

test('served: a branch that is checked checks what says nothing itself; where they differ the item wins', async () => {
  await mount(li('a', 'aria-checked="true"', li('a1') + li('a2', '', li('a21'))) + li('b', 'aria-checked="true"', li('b1', 'aria-checked="false"') + li('b2')) + li('c', 'aria-checked="false"', li('c1', 'aria-checked="true"')));
  assert.equal(state(), 'a+ a1+ a2+ a21+ b~ b1- b2+ c+ c1+');
  await mount(li('d', 'aria-checked="true"', li('d1', 'aria-checked="false"', li('d11')) + li('d2', 'aria-checked="mixed"')));
  assert.equal(state(), 'd- d1- d11- d2-', 'the nearest one that says something; a leaf is never mixed');
  assert.deepEqual(said, [], 'and nothing is told');
});

test('a press on a leaf turns it and the branches around it; on a branch it checks all of it, a mixed one too, and unchecks a whole one', async () => {
  await mount();
  press('a21');
  assert.equal(state(), 'a~ a1- a2~ a21+ a22- b- c-');
  press('a');
  assert.equal(state(), 'a+ a1+ a2+ a21+ a22+ b- c-');
  press('a22');
  assert.equal(state(), 'a~ a1+ a2~ a21+ a22- b- c-');
  press('a22');
  press('a');
  assert.equal(state(), 'a- a1- a2- a21- a22- b- c-');
});

test('Space and Enter turn the item, a held key once, and the arrows check nothing, with Shift neither', async () => {
  await mount();
  key('b', ' ');
  assert.equal(byId('b').getAttribute('aria-checked'), 'true');
  key('b', ' ', { repeat: true });
  assert.equal(byId('b').getAttribute('aria-checked'), 'true', 'held');
  key('b', 'Enter');
  assert.equal(byId('b').getAttribute('aria-checked'), 'false');
  key('b', 'ArrowDown');
  assert.equal(doc.activeElement.id, 'c', 'CONTROL: it moved');
  key('b', 'ArrowDown', SHIFT);
  key('a', 'End');
  assert.equal(state(), 'a- a1- a2- a21- a22- b- c-');
  assert.deepEqual(said, ['before b keyboard', 'b keyboard', 'before  keyboard', ' keyboard']);
});

test('the events hold the checked items with none in them, in document order; canceled, nothing is written', async () => {
  await mount();
  press('c');
  press('a2');
  assert.deepEqual(said, ['before c pointer', 'c pointer', 'before a21 a22 c pointer', 'a21 a22 c pointer']);
  el.addEventListener('beforetreeselect', (event) => event.preventDefault(), { once: true });
  const before = state();
  press('a');
  assert.equal(state(), before);
  assert.equal(said.at(-1), 'before a1 a21 a22 c pointer');
});

test('what the page writes in beforetreeselect is kept beside the press', async () => {
  await mount();
  el.addEventListener('beforetreeselect', () => byId('a21').setAttribute('aria-checked', 'true'), { once: true });
  press('b');
  assert.equal(state(), 'a~ a1- a2~ a21+ a22- b+ c-');
});

test('a disabled item keeps its state and still counts; a disabled branch keeps all that is in it; the rest of a branch can be unchecked again', async () => {
  await mount(li('a', '', li('a1') + li('a2', 'aria-disabled="true"')) + li('b', 'aria-disabled="true"', li('b1')) + li('c', '', li('c1', 'aria-disabled="true" aria-checked="true"') + li('c2')));
  press('a');
  assert.equal(state(), 'a~ a1+ a2- b- b1- c~ c1+ c2-');
  press('a');
  assert.equal(state(), 'a- a1- a2- b- b1- c~ c1+ c2-', 'all that can change was checked');
  const told = said.length;
  for (const id of ['a2', 'b', 'b1']) press(id);
  assert.equal(said.length, told, 'nothing is asked for what cannot change');
  press('c');
  assert.equal(state(), 'a- a1- a2- b- b1- c+ c1+ c2+');
  press('c');
  assert.equal(state(), 'a- a1- a2- b- b1- c~ c1+ c2-');
});

test('an item with hidden is not changed by its branch and counts in it', async () => {
  await mount(li('a', '', li('a1') + li('a2', 'hidden')));
  press('a');
  assert.equal(state(), 'a~ a1+ a2-');
  byId('a2').hidden = false;
  press('a');
  assert.equal(state(), 'a+ a1+ a2+', 'CONTROL: shown, it is reached');
});

test('in a filtered tree a branch reaches only what is shown, and Ctrl+A too; a closed branch is reached whole', async () => {
  await mount(li('src', '', li('one') + li('two') + li('deep', 'aria-expanded="false"', li('three'))) + li('other'));
  el.filter('one');
  press('src');
  assert.equal(state(), 'src~ one+ two- deep- three- other-');
  press('src');
  assert.equal(state(), 'src- one- two- deep- three- other-');
  key('src', 'a', { ctrlKey: true });
  assert.equal(state(), 'src~ one+ two- deep- three- other-');
  el.filter('');
  press('src');
  assert.equal(byId('deep').getAttribute('aria-expanded'), 'false', 'CONTROL: closed');
  assert.equal(state(), 'src+ one+ two+ deep+ three+ other-');
  key('src', 'a', { ctrlKey: true });
  assert.equal(state(), 'src+ one+ two+ deep+ three+ other+');
});

test('Shift checks from the item pressed last to this one: an open branch by its own items, a closed one whole', async () => {
  await mount(li('a') + li('b', '', li('b1') + li('b2')) + li('c', 'aria-expanded="false"', li('c1')) + li('d'));
  press('a');
  press('b1', SHIFT);
  assert.equal(state(), 'a+ b~ b1+ b2- c- c1- d-', 'b2 is below the range');
  key('d', ' ', SHIFT);
  assert.equal(state(), 'a+ b+ b1+ b2+ c+ c1+ d+');
  const told = said.length;
  press('a', SHIFT);
  assert.equal(said.length, told, 'it never unchecks, and tells nothing where nothing changes');
  await mount();
  press('b', SHIFT);
  assert.equal(state(), 'a- a1- a2- a21- a22- b+ c-', 'with none pressed before, the one');
});

test('a link: a press on its text and Enter follow it and check nothing, Space checks it, and Shift with a press checks and opens no window', async () => {
  await mount(li('a') + '<li id="k"><a href="#k">k</a></li>');
  assert.equal(press('k'), false, 'the engine follows it');
  let followed = 0;
  byId('k').firstElementChild.addEventListener('click', () => followed++);
  key('k', 'Enter');
  assert.deepEqual([followed, state()], [1, 'a- k-']);
  key('k', ' ');
  assert.deepEqual([followed, state()], [1, 'a- k+']);
  key('k', ' ');
  press('a');
  assert.equal(press('k', SHIFT), true, 'prevented');
  assert.equal(state(), 'a+ k+');
});

test('a lazy branch checked before it is loaded checks what comes, but for one that says otherwise; the events hold it until then', async () => {
  await mount('<li id="far" aria-expanded="false"><span>far</span><ul data-vera-lazy></ul></li>' + li('b'));
  press('far');
  assert.deepEqual([state(), said.at(-1)], ['far+ b-', 'far pointer']);
  el.expand(byId('far'));
  byId('far').querySelector('ul').innerHTML = li('f1') + li('f2');
  await settle();
  assert.equal(state(), 'far+ f1+ f2+ b-');
  press('b');
  assert.equal(said.at(-1), 'f1 f2 b pointer');
  await mount('<li id="far" aria-checked="true" aria-expanded="false"><span>far</span><ul data-vera-lazy></ul></li>');
  byId('far').querySelector('ul').innerHTML = li('f1') + li('f2', 'aria-checked="false"');
  await settle();
  assert.equal(state(), 'far~ f1+ f2-');
});

test('a branch that is not loaded may be served mixed, and a press checks it (CONTROL: an empty one that is no lazy branch is unchecked)', async () => {
  await mount('<li id="far" aria-checked="mixed" aria-expanded="false"><span>far</span><ul data-vera-lazy></ul></li>' + li('empty', 'aria-checked="mixed"', ''));
  assert.equal(state(), 'far~ empty-');
  press('far');
  assert.equal(state(), 'far+ empty-');
});

test('items that come take their branch\'s state or say their own, ones that go are counted out, and a branch left empty stays checked', async () => {
  await mount();
  press('a2');
  const group = byId('a2').querySelector('ul');
  group.insertAdjacentHTML('beforeend', li('a23'));
  byId('a').querySelector('ul').insertAdjacentHTML('beforeend', li('a3'));
  await settle();
  assert.equal(state(), 'a~ a1- a2+ a21+ a22+ a23+ a3- b- c-', 'in a checked branch, and in a mixed one');
  group.insertAdjacentHTML('beforeend', li('a24', 'aria-checked="false"'));
  await settle();
  assert.equal(byId('a2').getAttribute('aria-checked'), 'mixed');
  for (const id of ['a24', 'a1', 'a3']) byId(id).remove();
  await settle();
  assert.equal(state(), 'a+ a2+ a21+ a22+ a23+ b- c-');
  group.replaceChildren();
  await settle();
  assert.equal(state(), 'a+ a2+ b- c-');
  assert.equal(said.length, 2, 'the press alone was told');
});

test('an item that moves keeps its state, and both branches are counted again; a rename changes none', async () => {
  await mount(li('a', '', li('a1', 'aria-checked="true"') + li('a2')) + li('b', '', li('b1')), 'selection="checkbox" movable');
  assert.equal(state(), 'a~ a1+ a2- b- b1-', 'CONTROL');
  el.moveInto([byId('a1')], byId('b'));
  await settle();
  assert.equal(state(), 'a- a2- b~ b1- a1+');
  assert.equal(el.rename(byId('a1')), true, 'CONTROL: the field is open');
  await settle();
  byId('a1').querySelector('input').value = 'new';
  byId('a1').querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await settle();
  assert.equal(byId('a1').textContent, 'new', 'CONTROL: renamed');
  assert.equal(state(), 'a- a2- b~ b1- a1+');
});

test('a script writes an item, or a branch for all in it, the hidden and disabled too; what it writes itself wins; no event', async () => {
  await mount();
  byId('a21').setAttribute('aria-checked', 'true');
  await settle();
  assert.equal(state(), 'a~ a1- a2~ a21+ a22- b- c-');
  byId('a1').setAttribute('aria-disabled', 'true');
  byId('a22').hidden = true;
  byId('a').setAttribute('aria-checked', 'true');
  await settle();
  assert.equal(state(), 'a+ a1+ a2+ a21+ a22+ b- c-');
  byId('a').setAttribute('aria-checked', 'false');
  byId('a22').setAttribute('aria-checked', 'true');
  await settle();
  assert.equal(state(), 'a~ a1- a2~ a21- a22+ b- c-');
  byId('a22').removeAttribute('aria-checked');
  byId('b').setAttribute('aria-checked', 'mixed');
  await settle();
  assert.equal(state(), 'a- a1- a2- a21- a22- b- c-');
  assert.deepEqual(said, []);
});

test('an item turned writes only itself and the branches that change with it (CONTROL: they are written)', async () => {
  await mount(li('a', '', li('a1', '', li('a11') + li('a12')) + li('a2')) + li('b', '', li('b1')));
  const written = [];
  const watch = new MutationObserver((records) => written.push(...records.map(({ target, attributeName }) => `${target.id} ${attributeName}`)));
  watch.observe(el, { subtree: true, attributeFilter: ['aria-checked'] });
  press('a11');
  await settle();
  assert.deepEqual(written.splice(0), ['a11 aria-checked', 'a1 aria-checked', 'a aria-checked']);
  press('a12');
  await settle();
  watch.disconnect();
  assert.deepEqual(written, ['a12 aria-checked', 'a1 aria-checked'], 'a was mixed and is');
});

test('selection taken away takes every aria-checked with it and stops the presses; out of the page and back the checks stay', async () => {
  await mount();
  press('a21');
  const holder = doc.createElement('div');
  doc.body.append(holder);
  el.remove();
  await settle();
  holder.append(el);
  await settle();
  assert.equal(state(), 'a~ a1- a2~ a21+ a22- b- c-');
  press('b');
  assert.equal(byId('b').getAttribute('aria-checked'), 'true', 'CONTROL: it is served again');
  el.setAttribute('selection', 'multiple');
  await settle();
  assert.equal(el.querySelectorAll('[aria-checked]').length, 0);
  press('b');
  assert.deepEqual([byId('b').getAttribute('aria-selected'), byId('b').hasAttribute('aria-checked')], ['true', false]);
  el.setAttribute('selection', 'checkbox');
  await settle();
  assert.deepEqual([state(), el.querySelectorAll('[aria-selected]').length], ['a- a1- a2- a21- a22- b- c-', 0]);
});

test('the detail says a check was toggled, ranged and from where, or all', async () => {
  await mount();
  const asked = [];
  for (const type of ['beforetreeselect', 'treeselect']) el.addEventListener(type, ({ detail: { kind, from } }) => asked.push(`${kind} ${from?.id ?? from}`));
  const each = (what) => assert.deepEqual(asked.splice(0), [what, what]);
  press('a21', SHIFT);
  each('toggle null');
  press('b', SHIFT);
  each('range a21');
  press('b');
  each('toggle null');
  key('c', 'a', { ctrlKey: true });
  each('all null');
});
