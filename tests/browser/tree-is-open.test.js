/**
 * **<vera-tree>'s `isOpen` in the three engines**: the first frame a folder is painted in shows it as the answer has it, with no `treetoggle`; a lazy one
 * answered true is loaded, its items are asked about before they are painted, and what a person closes stays closed when the items around it change.
 * jsdom paints nothing (`tests/tree.test.mjs` is the net).
 */
import { expect } from '@esm-bundle/chai';
import { sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/tree';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const folder = (id, inner) => `<li id="${id}"><span>${id}</span><ul${inner === '' ? ' data-vera-lazy' : ''}>${inner}</ul></li>`;
const leaf = (id) => `<li id="${id}"><span>${id}</span></li>`;
const LIST = `<ul>${folder('shut', leaf('in-shut'))}${folder('open', leaf('in-open'))}${folder('lazy', '')}${folder('later', '')}</ul>`;
const painted = (el) => [...el.querySelectorAll('li')].filter((item) => item.checkVisibility() && item.getBoundingClientRect().height > 0).map((item) => item.id);
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

let el;
afterEach(() => el.remove());

it('a folder is first painted as isOpen answers, a lazy one it opens is loaded, and a press stands', async () => {
  const answers = { shut: false, open: true, lazy: true, later: false, sub: false };
  const asked = [];
  const log = [];
  el = document.createElement('vera-tree');
  el.setAttribute('aria-label', 'Files');
  el.isOpen = (item) => {
    asked.push(item.id);
    return answers[item.id];
  };
  el.addEventListener('treetoggle', ({ detail }) => log.push(`${detail.expanded ? 'open' : 'close'} ${detail.item.id}`));
  el.addEventListener('treeload', ({ detail: { item } }) => {
    log.push(`load ${item.id}`);
    setTimeout(() => (item.querySelector('ul').innerHTML = folder('sub', leaf('in-sub')) + leaf('last')), 50);
  });
  /** Every frame from the one it comes in, each a set of what is painted. */
  const frames = new Set();
  let watching = true;
  const watch = () => {
    frames.add(painted(el).join(' '));
    if (watching) requestAnimationFrame(watch);
  };
  el.innerHTML = LIST;
  document.body.append(el);
  requestAnimationFrame(watch);
  await until(() => el.querySelector('#sub') !== null, `${ON}: the lazy folder to be loaded`, 4000);
  await nextFrame();
  await nextFrame();
  watching = false;
  expect([...frames], `${ON}: each thing that was painted`).to.deep.equal(['shut open in-open lazy later', 'shut open in-open lazy sub last later']);
  expect(asked, ON).to.deep.equal(['shut', 'open', 'lazy', 'later', 'sub']);
  expect(log, ON).to.deep.equal(['load lazy']);
  expect(el.querySelector('#lazy').hasAttribute('aria-busy'), ON).to.equal(false);

  const { left, top, width, height } = el.querySelector('#open > span').getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  expect(log.at(-1), `${ON}: CONTROL, a press is a toggle`).to.equal('close open');
  el.querySelector('#open ul').insertAdjacentHTML('beforeend', leaf('more'));
  await until(() => el.querySelector('#more').getAttribute('role') === 'treeitem', `${ON}: the new item to be wired`, 4000);
  expect([painted(el).join(' '), asked.length], ON).to.deep.equal(['shut open lazy sub last later', 5]);
});
