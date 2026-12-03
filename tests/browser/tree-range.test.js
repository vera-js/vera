/**
 * **<vera-tree selection="multiple">'s ranges in real engines**: real presses and keys with Shift held. An engine selects the text between
 * two presses and opens a window for a link, so both are asked about here.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

let holder;
let restore = null;
const mount = async () => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<vera-tree aria-label="Files" selection="multiple" style="display:block;inline-size:300px"><ul><li id="a"><span>alpha one</span></li><li id="b"><span>beta two</span><ul><li id="b1"><span>gamma three</span></li></ul></li><li id="c"><span>delta four</span></li><li id="d"><a href="#d">link five</a></li></ul></vera-tree>`;
  await until(() => holder.querySelector('#a').getAttribute('aria-selected') === 'false', `${ON}: the tree is served`, 2000);
};
afterEach(async () => {
  await sendKeys({ up: 'Shift' });
  getSelection().removeAllRanges();
  holder.remove();
  restore?.();
  restore = null;
});
const chosen = () => [...holder.querySelectorAll('[aria-selected="true"]')].map((item) => item.id).join(' ');
const press = async (id) => {
  const box = holder.querySelector(`#${id} > :is(span,a)`).getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left + 40), Math.round(box.top + box.height / 2)] });
};

it('Shift and real presses: the range, a shorter one, no text selected, focus on the item, and a link chosen and not followed', async () => {
  await mount();
  /** Asked at the document, which then holds every press back: a link that is followed would end the run and not the row. */
  const prevented = [];
  const onClick = (event) => {
    prevented.push(event.defaultPrevented);
    event.preventDefault();
  };
  document.addEventListener('click', onClick);
  restore = () => document.removeEventListener('click', onClick);
  await press('a');
  await until(() => chosen() === 'a', `${ON}: CONTROL, one press`, 2000);
  await sendKeys({ down: 'Shift' });
  await press('d');
  await until(() => chosen() === 'a b b1 c d', `${ON}: the range`, 2000);
  expect(prevented, `${ON}: the plain press is the engine's, the link's is not`).to.deep.equal([false, true]);
  /** Playwright's WebKit on Windows selects none between items with a `tabindex` (the browser ledger), so there this cannot fail. */
  expect(getSelection().toString(), `${ON}: no text`).to.equal('');
  expect(document.activeElement.id, `${ON}: focus`).to.equal('d');
  await press('b');
  await until(() => chosen() === 'a b', `${ON}: shorter`, 2000);
  expect(getSelection().toString(), `${ON}: still no text`).to.equal('');
});

it('Shift and real keys: down, back and End', async () => {
  await mount();
  holder.querySelector('#a').focus();
  await sendKeys({ down: 'Shift' });
  await sendKeys({ press: 'ArrowDown' });
  await sendKeys({ press: 'ArrowDown' });
  expect(chosen(), ON).to.equal('a b b1');
  await sendKeys({ press: 'ArrowUp' });
  expect(chosen(), `${ON}: back`).to.equal('a b');
  await sendKeys({ press: 'End' });
  expect(chosen(), `${ON}: End`).to.equal('a b b1 c d');
});
