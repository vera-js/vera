/**
 * **<vera-tree selection="checkbox"> as a form field, in real engines**: what a checked tree submits, `required`, a reset and a restore with the
 * branches following, a branch sent before it is loaded, and a disabled fieldset. jsdom has no form association.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree/form';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

let form;
afterEach(() => form.remove());
const li = (name, more = '', kids = null) => `<li id="${name}" data-value="${name}" ${more}><span>${name}</span>${kids === null ? '' : `<ul>${kids}</ul>`}</li>`;
const TREE = li('docs', '', li('guide', 'aria-checked="true"') + li('api')) + li('blog');
const FAR = '<li id="far" data-value="far" aria-expanded="false" MORE><span>far</span><ul data-vera-lazy></ul></li>';
const item = (id) => form.querySelector(`#${id}`);
const mount = async (items = TREE, attributes = '') => {
  form = document.createElement('form');
  form.innerHTML = `<fieldset><vera-tree aria-label="Sections" selection="checkbox" name="section" ${attributes}><ul>${items}</ul></vera-tree></fieldset>`;
  document.body.append(form);
  await until(() => form.querySelector('li').hasAttribute('aria-checked') && form.querySelector('vera-tree')._$veraInternals$ !== undefined, `${ON}: the field is served`, 2000);
};
const press = (id) => item(id).querySelector('span').click();
const sent = () => new FormData(form).getAll('section');
const checked = (id) => item(id).getAttribute('aria-checked');

it('submits each checked item with none in it, in document order, in the task of the press; a branch by its items', async () => {
  await mount();
  expect(sent(), `${ON}: the markup's`).to.deep.equal(['guide']);
  press('blog');
  press('docs');
  expect(sent(), ON).to.deep.equal(['guide', 'api', 'blog']);
  press('docs');
  expect(sent(), ON).to.deep.equal(['blog']);
});

it('required blocks the submission until one is checked', async () => {
  await mount(li('docs', '', li('guide')), 'required');
  expect(form.checkValidity(), ON).to.equal(false);
  press('docs');
  expect(form.checkValidity(), ON).to.equal(true);
});

it('a reset checks what the markup did, the branches follow, and no event is fired', async () => {
  await mount();
  press('docs');
  press('blog');
  expect([sent(), checked('docs')], `${ON}: CONTROL`).to.deep.equal([['guide', 'api', 'blog'], 'true']);
  let told = 0;
  form.addEventListener('treeselect', () => told++);
  form.reset();
  await until(() => checked('docs') === 'mixed', () => `${ON}: the branch is mixed again (now ${checked('docs')})`, 2000);
  expect([sent(), checked('guide'), checked('api'), checked('blog'), told], ON).to.deep.equal([['guide'], 'true', 'false', 'false', 0]);
});

it('a script\'s own write reaches the form, and a branch it writes by its items', async () => {
  await mount();
  item('docs').setAttribute('aria-checked', 'true');
  await until(() => sent().join() === 'guide,api', () => `${ON}: both are sent (now ${sent().join()})`, 2000);
});

it('a branch that is not loaded is sent itself, then by its items; a reset checks them all, since it stood for them', async () => {
  await mount(FAR.replace('MORE', 'aria-checked="true"') + li('blog'));
  expect(sent(), ON).to.deep.equal(['far']);
  item('far').querySelector('ul').innerHTML = li('f1') + li('f2');
  await until(() => sent().join() === 'f1,f2', () => `${ON}: its items are sent (now ${sent().join()})`, 2000);
  press('f1');
  expect(sent(), `${ON}: CONTROL`).to.deep.equal(['f2']);
  form.reset();
  await until(() => checked('far') === 'true', () => `${ON}: whole again (now ${checked('far')})`, 2000);
  expect(sent(), ON).to.deep.equal(['f1', 'f2']);
});

it('a restore checks by value, and a value an item has is that item\'s alone, though a branch around another has it too', async () => {
  await mount(li('docs', '', li('guide') + li('api')) + li('blog'));
  item('blog').setAttribute('data-value', 'docs');
  form.querySelector('vera-tree').formStateRestoreCallback('["docs"]', 'restore');
  await until(() => checked('blog') === 'true', `${ON}: restored`, 2000);
  expect([checked('guide'), checked('api'), checked('docs')], ON).to.deep.equal(['false', 'false', 'false']);
});

it('in a disabled fieldset the checks stay, and nothing is sent (CONTROL: enabled again they change)', async () => {
  await mount();
  form.querySelector('fieldset').disabled = true;
  await until(() => form.querySelector('[role="tree"]').getAttribute('aria-disabled') === 'true', `${ON}: held`, 2000);
  press('docs');
  expect([checked('docs'), sent()], ON).to.deep.equal(['mixed', []]);
  form.querySelector('fieldset').disabled = false;
  await until(() => !form.querySelector('[role="tree"]').hasAttribute('aria-disabled'), `${ON}: let go`, 2000);
  press('docs');
  expect([checked('docs'), sent()], `${ON}: CONTROL`).to.deep.equal(['true', ['guide', 'api']]);
});

it('a branch served mixed and not loaded stays mixed after a reset and a restore that do not name it (CONTROL: one that names it checks it)', async () => {
  await mount(FAR.replace('MORE', 'aria-checked="mixed"') + li('blog'));
  expect(checked('far'), `${ON}: served`).to.equal('mixed');
  press('blog');
  form.reset();
  await until(() => checked('blog') === 'false', () => `${ON}: reset (now ${checked('blog')})`, 2000);
  expect([checked('far'), sent()], ON).to.deep.equal(['mixed', []]);
  form.querySelector('vera-tree').formStateRestoreCallback('["blog"]', 'restore');
  await until(() => checked('blog') === 'true', `${ON}: restored`, 2000);
  expect([checked('far'), sent()], ON).to.deep.equal(['mixed', ['blog']]);
  form.querySelector('vera-tree').formStateRestoreCallback('["far"]', 'restore');
  await until(() => checked('far') === 'true', `${ON}: CONTROL, named`, 2000);
});
