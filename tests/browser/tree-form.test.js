/**
 * **<vera-tree selection> as a form field, in real engines**: with a `name` it submits each chosen item's `data-value`
 * (else its label's text) in document order, a collapsed branch's chosen item included; `required` blocks an empty
 * submission and lets a chosen one through; a form reset chooses the markup's items again and fires no `treeselect`; a
 * `<fieldset disabled>` keeps the selection as it is; a tree with no `name` submits nothing. Each row has its control: the
 * same form read before the change, so a row that passed on nothing would fail. jsdom has no form association.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree/form';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const ITEMS =
  '<ul>' +
  '<li id="docs" data-value="docs"><span>Docs</span><ul>' +
  '<li id="guide" data-value="guide" aria-selected="true"><span>Guide</span></li>' +
  '</ul></li>' +
  '<li id="blog"><span>Blog</span></li>' +
  '<li id="news" data-value="news"><span>News</span></li>' +
  '</ul>';

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (attributes, inner = ITEMS, around = (tree) => tree) => {
  const form = document.createElement('form');
  form.innerHTML = around(`<vera-tree aria-label="Sections" ${attributes}>${inner}</vera-tree>`);
  document.body.append(form);
  made.push(form);
  await frame();
  return { form, tree: form.querySelector('vera-tree') };
};
const press = async (id) => {
  document.getElementById(id).querySelector('span').click();
  await frame();
};
const sent = (form) => new FormData(form).getAll('section');

describe('tree-form', () => {
  it(`${ON}: in multiple an aria-disabled item served chosen is still sent after a plain press on another (CONTROL: one that is not disabled is replaced)`, async () => {
    for (const [disabled, want] of [[true, ['guide', 'news']], [false, ['news']]]) {
      const { form } = await mount('selection="multiple" name="section"', disabled ? ITEMS.replace('id="guide"', 'id="guide" aria-disabled="true"') : ITEMS);
      expect(sent(form), `${ON}: as served`).to.deep.equal(['guide']);
      await press('news');
      expect(sent(form), ON).to.deep.equal(want);
      form.remove();
    }
  });

  it(`${ON}: a list that comes after the element is a field too: sent, required, held in a disabled fieldset, and reset to its markup`, async () => {
    const { form, tree } = await mount('selection="single" name="section" required', '', (inner) => `<fieldset>${inner}</fieldset>`);
    expect(sent(form), `${ON}: CONTROL, no list yet`).to.deep.equal([]);
    tree.insertAdjacentHTML('beforeend', ITEMS);
    await frame();
    expect(sent(form), ON).to.deep.equal(['guide']);
    await press('news');
    expect(sent(form), ON).to.deep.equal(['news']);
    form.querySelector('fieldset').disabled = true;
    await frame();
    await press('blog');
    form.querySelector('fieldset').disabled = false;
    await frame();
    expect(sent(form), `${ON}: held while disabled`).to.deep.equal(['news']);
    form.reset();
    await frame();
    expect(sent(form), `${ON}: the markup's choice`).to.deep.equal(['guide']);
    for (const item of tree.querySelectorAll('[aria-selected="true"]')) item.setAttribute('aria-selected', 'false');
    await frame();
    expect(form.checkValidity(), `${ON}: required`).to.equal(false);
  });

  it(`${ON}: submits each chosen item's data-value, else its text, in document order; a collapsed branch's included`, async () => {
    const { form, tree } = await mount('selection="multiple" name="section"');
    expect(sent(form), `${ON}: CONTROL, the markup's choice`).to.deep.equal(['guide']);
    tree.expand(document.getElementById('docs'), false);
    await frame();
    expect(sent(form), `${ON}: a chosen item in a closed branch still submits`).to.deep.equal(['guide']);
    document.getElementById('news').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    document.getElementById('blog').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    await frame();
    expect(sent(form), `${ON}: document order, the text where there is no data-value`).to.deep.equal(['guide', 'Blog', 'news']);
  });

  it(`${ON}: single submits the one chosen item, and a press replaces it`, async () => {
    const { form } = await mount('selection="single" name="section"');
    expect(sent(form), `${ON}: CONTROL`).to.deep.equal(['guide']);
    await press('news');
    expect(sent(form), ON).to.deep.equal(['news']);
  });

  it(`${ON}: no name submits nothing, while the selection still works`, async () => {
    const { form } = await mount('selection="single"');
    await press('news');
    expect(document.getElementById('news').getAttribute('aria-selected'), `${ON}: CONTROL, chosen`).to.equal('true');
    expect([...new FormData(form).keys()], ON).to.deep.equal([]);
  });

  it(`${ON}: required blocks an empty submission with its message, and a choice lets it through`, async () => {
    const inner = ITEMS.replace(' aria-selected="true"', '');
    const { form, tree } = await mount('selection="single" name="section" required required-message="Pick a section"', inner);
    expect(form.checkValidity(), `${ON}: nothing chosen`).to.equal(false);
    expect(tree.matches(':invalid'), `${ON}: the tree is :invalid`).to.equal(true);
    await press('news');
    expect(form.checkValidity(), `${ON}: one chosen`).to.equal(true);
  });

  it(`${ON}: moved and returned, a form reset still goes back to the markup's choice (CONTROL: without the move, the same)`, async () => {
    const control = await mount('selection="multiple" name="section"');
    document.getElementById('news').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    await frame();
    expect(sent(control.form), `${ON}: CONTROL, chosen`).to.deep.equal(['guide', 'news']);
    control.form.reset();
    await frame();
    expect(sent(control.form), `${ON}: CONTROL, reset`).to.deep.equal(['guide']);
    control.form.remove();
    made = made.filter((node) => node !== control.form);
    const { form, tree } = await mount('selection="multiple" name="section"');
    document.getElementById('news').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    await frame();
    tree.remove();
    await frame();
    form.append(tree);
    await frame();
    expect(sent(form), `${ON}: the choice came back with it`).to.deep.equal(['guide', 'news']);
    form.reset();
    await frame();
    expect(sent(form), ON).to.deep.equal(['guide']);
  });

  it(`${ON}: a reset matches by value, as the README says: two items of one value both come back (CONTROL: the markup chose one)`, async () => {
    const inner = '<ul><li id="a1" data-value="x" aria-selected="true"><span>A</span></li><li id="a2" data-value="x"><span>B</span></li><li id="c" data-value="c"><span>C</span></li></ul>';
    const { form } = await mount('selection="multiple" name="section"', inner);
    expect(document.getElementById('a2').getAttribute('aria-selected'), `${ON}: CONTROL, the markup chose one`).to.equal('false');
    document.getElementById('c').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    await frame();
    form.reset();
    await frame();
    expect(['a1', 'a2', 'c'].map((id) => document.getElementById(id).getAttribute('aria-selected')), ON).to.deep.equal(['true', 'true', 'false']);
    expect(sent(form), ON).to.deep.equal(['x', 'x']);
  });

  it(`${ON}: single, a reset over two items of one value chooses the first in document order`, async () => {
    const inner = '<ul><li id="s1" data-value="x"><span>A</span></li><li id="s2" data-value="x" aria-selected="true"><span>B</span></li><li id="t" data-value="t"><span>T</span></li></ul>';
    const { form } = await mount('selection="single" name="section"', inner);
    await press('t');
    expect(sent(form), `${ON}: CONTROL, changed`).to.deep.equal(['t']);
    form.reset();
    await frame();
    expect(['s1', 's2', 't'].map((id) => document.getElementById(id).getAttribute('aria-selected')), ON).to.deep.equal(['true', 'false', 'false']);
  });

  it(`${ON}: items swapped for new nodes of the same values, a reset still finds the markup's choice`, async () => {
    const { form, tree } = await mount('selection="multiple" name="section"');
    const list = tree.querySelector('[role="tree"]');
    list.innerHTML = ITEMS.replace(/^<ul>|<\/ul>$/g, '').replace(' aria-selected="true"', '').replace(/id="/g, 'id="new-');
    await frame();
    expect(sent(form), `${ON}: CONTROL, the new nodes are not chosen`).to.deep.equal([]);
    form.reset();
    await frame();
    expect(document.getElementById('new-guide').getAttribute('aria-selected'), ON).to.equal('true');
    expect(sent(form), ON).to.deep.equal(['guide']);
  });

  it('two items of one value in a named tree warn once, tree-value-twice (CONTROL: unique values warn nothing)', async () => {
    const said = [];
    const warn = console.warn;
    console.warn = (...args) => said.push(String(args[0]));
    try {
      const unique = await mount('selection="multiple" name="section"');
      await frame();
      expect(said.filter((line) => line.includes('tree-value-twice')), `${ON}: CONTROL`).to.deep.equal([]);
      unique.form.remove();
      made = made.filter((node) => node !== unique.form);
      const inner = '<ul><li id="d1" data-value="x" aria-selected="true"><span>A</span></li><li id="d2" data-value="x"><span>B</span></li><li id="d3" data-value="y"><span>C</span></li></ul>';
      await mount('selection="multiple" name="section"', inner);
      document.getElementById('d3').querySelector('span').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
      await frame();
    } finally {
      console.warn = warn;
    }
    const lines = said.filter((line) => line.includes('tree-value-twice'));
    expect(lines.length, `${ON}: ${JSON.stringify(said)}`).to.equal(1);
    expect(lines[0].startsWith('[vera]'), ON).to.equal(true);
  });

  it(`${ON}: a required-message changed later is the message at once (CONTROL: the first one is)`, async () => {
    const inner = ITEMS.replace(' aria-selected="true"', '');
    const { tree } = await mount('selection="single" name="section" required required-message="Pick one"', inner);
    expect(tree._$veraInternals$.validationMessage, `${ON}: CONTROL`).to.equal('Pick one');
    tree.setAttribute('required-message', 'Choose a section');
    await frame();
    expect(tree._$veraInternals$.validationMessage, ON).to.equal('Choose a section');
  });

  it(`${ON}: a form reset chooses the markup's items again and fires no treeselect`, async () => {
    const { form, tree } = await mount('selection="single" name="section"');
    await press('news');
    expect(sent(form), `${ON}: CONTROL, changed`).to.deep.equal(['news']);
    let told = 0;
    tree.addEventListener('treeselect', () => told++);
    form.reset();
    await frame();
    expect(sent(form), ON).to.deep.equal(['guide']);
    expect(document.getElementById('news').getAttribute('aria-selected'), ON).to.equal('false');
    expect(told, `${ON}: no event`).to.equal(0);
  });

  it(`${ON}: a tree that is not a field still selects inside a disabled fieldset`, async () => {
    const { form, tree } = await mount('selection="single"', ITEMS, (inner) => `<fieldset disabled>${inner}</fieldset>`);
    expect(form.querySelector('fieldset').disabled, `${ON}: CONTROL, the fieldset is disabled`).to.equal(true);
    await press('news');
    expect(document.getElementById('news').getAttribute('aria-selected'), ON).to.equal('true');
    expect(tree.querySelector('[role="tree"]').hasAttribute('aria-disabled'), ON).to.equal(false);
  });

  it(`${ON}: inside a disabled fieldset a field's selection stays, and comes back when it is enabled`, async () => {
    const { form, tree } = await mount('selection="single" name="section"', ITEMS, (inner) => `<fieldset>${inner}</fieldset>`);
    const fieldset = form.querySelector('fieldset');
    await press('news');
    expect(sent(form), `${ON}: CONTROL, enabled it changes`).to.deep.equal(['news']);
    fieldset.disabled = true;
    await frame();
    expect(tree.querySelector('[role="tree"]').getAttribute('aria-disabled'), ON).to.equal('true');
    await press('blog');
    expect(document.getElementById('blog').getAttribute('aria-selected'), `${ON}: refused`).to.equal('false');
    fieldset.disabled = false;
    await frame();
    await press('blog');
    expect(document.getElementById('blog').getAttribute('aria-selected'), `${ON}: enabled again`).to.equal('true');
  });
  it(`${ON}: one press writes the form once, though the observer sees the same change after treeselect did`, async () => {
    const { form, tree } = await mount('selection="single" name="section"');
    const own = ElementInternals.prototype.setFormValue;
    let writes = 0;
    ElementInternals.prototype.setFormValue = function (...args) {
      writes++;
      return own.apply(this, args);
    };
    try {
      await press('news');
      expect(sent(form), `${ON}: CONTROL, the press changed the value`).to.deep.equal(['news']);
      expect(writes, `${ON}: one write`).to.equal(1);
      await press('news');
      expect(writes, `${ON}: a press that changes nothing writes nothing`).to.equal(1);
    } finally {
      ElementInternals.prototype.setFormValue = own;
    }
    expect(tree.isConnected, ON).to.equal(true);
  });

  it(`${ON}: a page that stops treeselect before the host still gets the form written (the observer catches up)`, async () => {
    const { form } = await mount('selection="single" name="section"');
    const stop = (event) => {
      if (event.type === 'treeselect') event.stopImmediatePropagation();
    };
    form.addEventListener('treeselect', stop, true);
    let reached = false;
    const tree = form.querySelector('vera-tree');
    const saw = () => (reached = true);
    tree.addEventListener('treeselect', saw);
    await press('news');
    form.removeEventListener('treeselect', stop, true);
    expect(reached, `${ON}: CONTROL, treeselect never reached the host`).to.equal(false);
    expect(sent(form), ON).to.deep.equal(['news']);
  });

  it(`${ON}: a script's own aria-selected write and an added chosen item reach the form`, async () => {
    const { form, tree } = await mount('selection="multiple" name="section"');
    expect(sent(form), `${ON}: CONTROL`).to.deep.equal(['guide']);
    document.getElementById('news').setAttribute('aria-selected', 'true');
    await frame();
    expect(sent(form), `${ON}: the write`).to.deep.equal(['guide', 'news']);
    const item = document.createElement('li');
    item.setAttribute('data-value', 'more');
    item.setAttribute('aria-selected', 'true');
    item.innerHTML = '<span>More</span>';
    tree.querySelector('[role="tree"]').append(item);
    await frame();
    expect(sent(form), `${ON}: the added item`).to.deep.equal(['guide', 'news', 'more']);
  });

  it(`${ON}: held by a disabled fieldset, a press moves neither the choice nor the value (CONTROL: enabled, both move)`, async () => {
    const { form } = await mount('selection="single" name="section"', ITEMS, (inner) => `<fieldset>${inner}</fieldset>`);
    await press('news');
    expect(sent(form), `${ON}: CONTROL, enabled the value moves`).to.deep.equal(['news']);
    form.querySelector('fieldset').disabled = true;
    await frame();
    await press('blog');
    expect(document.getElementById('blog').getAttribute('aria-selected'), ON).to.equal('false');
    form.querySelector('fieldset').disabled = false;
    expect(sent(form), `${ON}: the value stayed`).to.deep.equal(['news']);
  });

  /** Chromium alone gives forced gc (`--expose-gc`); the others skip, so Firefox's cycle collector is not read here. */
  it(`${ON}: a removed form tree is collected, its observer with it (CONTROL: a kept one lives)`, async function () {
    if (!window.gc) this.skip();
    const collect = async () => {
      for (let i = 0; i < 5; i++) {
        window.gc();
        await new Promise((resolve) => setTimeout(resolve, 30));
      }
    };
    const kept = (await mount('selection="single" name="section"')).tree;
    let dropped = (await mount('selection="single" name="section"', ITEMS.replace(/id="[^"]*"/g, ''))).form;
    const keptRef = new WeakRef(kept);
    const droppedRef = new WeakRef(dropped.querySelector('vera-tree'));
    dropped.remove();
    made = made.filter((node) => node !== dropped);
    dropped = null;
    await collect();
    expect(keptRef.deref() !== undefined, `${ON}: CONTROL, the kept tree lives`).to.equal(true);
    expect(droppedRef.deref() === undefined, `${ON}: the dropped tree is collected`).to.equal(true);
  });
});

it(`${ON}: a tree named by a property sends its choice, and again after a reset (CONTROL: with no name, nothing)`, async () => {
  const form = document.createElement('form');
  document.body.append(form);
  made.push(form);
  const all = () => JSON.stringify([...new FormData(form)]);
  const entry = (...values) => JSON.stringify(values.map((value) => ['section', value]));
  const tree = document.createElement('vera-tree');
  tree.setAttribute('aria-label', 'Sections');
  Object.assign(tree, { selection: 'single', name: 'section' });
  tree.innerHTML = ITEMS;
  form.append(tree);
  await until(() => all() === entry('guide'), () => `the markup's choice: ${all()}`, 4000);
  await press('news');
  expect(all(), `${ON}: a choice`).to.equal(entry('news'));
  form.reset();
  expect(all(), `${ON}: a reset`).to.equal(entry('guide'));
  tree.name = undefined;
  await until(() => all() === entry(), () => `CONTROL: ${all()}`, 4000);
  await press('news');
  expect(all(), `${ON}: CONTROL, still none after a choice`).to.equal(entry());
});
