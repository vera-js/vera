/**
 * **`stagger` looks for its group past any form**, whatever the form's fields are called: a form gives a field of the name in place
 * of its own property (`own-reads.ts`). With a field named `style`, the groups around and beside that form still leave mirrored.
 * Real engines only: jsdom gives no field in place of a form's own property.
 */
import { expect } from '@esm-bundle/chai';
import { until } from './until.js';
import { wireDirectives, motionLite } from '../../packages/motion/dist/development/vera-motion-starter-lite.js';
import { stagger } from '../../packages/motion/dist/development/vera-motion-stagger.js';

wireDirectives([motionLite({ play: 0.1 }), stagger]);

const item = (more = '') => `<p ${more} data-vd-motion="{ keyframes: { opacity: '0, 1' }, run-once: false }">words</p>`;
const offset = (el) => el.style.getPropertyValue('--vm-so');
let place;
beforeEach(() => document.body.append((place = document.createElement('div'))));
afterEach(() => place.remove());

const put = async (html) => {
  place.innerHTML = html;
  const all = [...place.querySelectorAll('p')];
  await until(() => all.every((el) => el.hasAttribute('data-vm-on')), () => `started: ${all.map((el) => el.hasAttribute('data-vm-on'))}`, 2000);
  return all;
};
const group = (html) => `<div class="group" data-vd-motion="{ stagger: 10 }">${html}</div>`;

for (const names of [['parentElement'], ['getAttribute'], ['parentElement', 'nodeType', 'host', 'parentNode']]) {
  const form = `<form>${names.map((name) => `<input name="${name}">`).join('')}${item()}${item()}</form>`;
  it(`a group around a form with ${names.join(', ')}: its children take their places`, async () => {
    expect((await put(group(form))).map(offset)).to.deep.equal(['0', '0.1']);
  });
  it(`no group around a form with ${names.join(', ')}: its elements start, with no place`, async () => {
    expect((await put(form)).map(offset)).to.deep.equal(['', '']);
  });
}

it('a field named style: a form that is a group leaves mirrored, and so do the group around such a form and the one written after it', async () => {
  await put(
    `<form class="group" data-vd-motion="{ stagger: 10 }"><select name="style"></select>${item()}${item()}</form>` + group(`<form><select name="style"></select>${item()}${item()}</form>`) + group(item() + item()),
  );
  const back = [...place.querySelectorAll('.group p')];
  for (const el of back) el.style.translate = '0 9000px';
  await until(() => back.every((el) => !el.hasAttribute('data-vm-on')), () => `left: ${back.map((el) => !el.hasAttribute('data-vm-on'))}`, 2000);
  expect(back.map((el) => el.style.getPropertyValue('--vm-sb'))).to.deep.equal(['0.1', '0', '0.1', '0', '0.1', '0']);
});

it('a moving form with a field named style: it plays with no wait, and what leaves with it still leaves', async () => {
  const form = `<form class="moves" data-vd-motion="{ keyframes: { opacity: '0, 1' }, run-once: false }"><select name="style"></select></form>`;
  const items = await put(form + group(form + item() + item()));
  const all = [...place.querySelectorAll('.moves'), ...items];
  await until(() => all.every((el) => el.hasAttribute('data-vm-on')), () => `started: ${all.map((el) => el.hasAttribute('data-vm-on'))}`, 2000);
  expect(items.map(offset)).to.deep.equal(['0.1', '0.2']);
  place.style.translate = '0 9000px';
  await until(() => all.every((el) => !el.hasAttribute('data-vm-on')), () => `left: ${all.map((el) => !el.hasAttribute('data-vm-on'))}`, 2000);
  expect(items.map((el) => el.style.getPropertyValue('--vm-sb'))).to.deep.equal(['0.1', '0']);
});
