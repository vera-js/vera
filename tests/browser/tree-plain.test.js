/**
 * **The page's own nested list as a tree, in the three engines**: its look held to the tag's, left to right and right to left, one added later served by the start of an animation, and a form's own
 * reading, submit and reset of it. The rest is the tag's rows (`tree*.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/tree';
import '@vera-components/tree/plain';
import '@vera-components/tree/plain-form';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/tree/dist/vera-tree.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
let sent;
const mount = (markup, dir = 'ltr') => {
  form = document.body.appendChild(document.createElement('form'));
  form.dir = dir;
  form.innerHTML = markup;
  sent = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent.push([...new FormData(form)].map((pair) => pair.join('=')).join('&'));
  });
};
afterEach(() => form?.remove());
const items = (state) => `<li><span>src</span><ul><li ${state}="true" data-vera-value="a"><span>a.ts</span></li><li data-vera-value="b"><a href="#b">b.ts</a></li></ul></li><li aria-expanded="false"><span>lib</span><ul><li><span>c.ts</span></li></ul></li><li data-vera-drop=""><span>top</span></li>`;
const treeIn = (box) => box.querySelector('[role="tree"]');
const look = (node, names, more = null) => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');

describe('the page\'s own tree', () => {
  for (const [dir, selection, state] of [['ltr', 'multiple', 'aria-selected'], ['rtl', 'checkbox', 'aria-checked']])
    it(`${dir}, ${selection}: looks as it does in the tag (CONTROL: with look none it does not)`, async () => {
      const boxes = [
        `<vera-tree aria-label="T" selection="${selection}" data-vera-guides><ul>${items(state)}</ul></vera-tree>`,
        `<ul data-vera-tree aria-label="P" data-vera-selection="${selection}" data-vera-guides>${items(state)}</ul>`,
        `<ul data-vera-tree aria-label="N" data-vera-selection="${selection}" data-vera-look="none">${items(state)}</ul>`,
      ].map((markup) => {
        const box = document.createElement('div');
        box.style.inlineSize = '300px';
        box.innerHTML = markup;
        return box;
      });
      mount('', dir);
      form.append(...boxes);
      await Promise.all(boxes.map((box) => until(() => treeIn(box) !== null && treeIn(box).querySelectorAll('[role="treeitem"]').length === 6, `${ON}: served`, 4000)));
      await until(() => boxes.every((box) => box.getAnimations({ subtree: true }).length === 0), `${ON}: the chevrons rest`, 4000);
      const read = (box) => {
        const tree = treeIn(box);
        return [
          look(tree, ['display', 'listStyleType', 'paddingLeft', 'paddingRight', 'marginTop', 'height']),
          ...[...tree.querySelectorAll('[role="group"]')].map((group) => look(group, ['display', 'paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth', 'height'])),
          ...[...tree.querySelectorAll('[data-vera-part="label"]')].map((label) => `${look(label, ['display', 'paddingLeft', 'backgroundColor', 'fontWeight', 'textDecorationLine', 'outlineStyle', 'height'])}|${look(label, ['content', 'width', 'clipPath', 'rotate'], '::before')}|${look(label, ['content', 'width', 'backgroundColor', 'boxShadow'], '::after')}`),
        ].join('\n');
      };
      const [tag, plain, none] = boxes.map(read);
      expect(plain, ON).to.equal(tag);
      expect(none, `${ON}: CONTROL`).to.not.equal(tag);
    });

  it('a required one: a submit is blocked with a line and the focus on the tree; an item chosen, the form is sent with it; a reset takes the choice back', async () => {
    mount(`<ul data-vera-tree data-vera-selection="single" data-vera-name="file" data-vera-required aria-label="F">${items('data-none')}</ul><button>Send</button>`);
    const list = form.querySelector('ul');
    await until(() => list.getAttribute('role') === 'tree' && form.querySelector('[data-vera-tree-required]') !== null, `${ON}: served`, 4000);
    const line = () => form.querySelector('[data-vera-tree-error]');
    form.querySelector('button').click();
    expect([sent.length, line()?.textContent], `${ON}: blocked`).to.deep.equal([0, 'Choose an item']);
    await until(() => document.activeElement === list.firstElementChild, `${ON}: the focus is on the first item`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Space' });
    expect(line() === null, ON).to.equal(true);
    form.querySelector('button').click();
    expect(sent, `${ON}: sent`).to.deep.equal(['file=a']);
    form.reset();
    await until(() => list.querySelector('[aria-selected="true"]') === null, `${ON}: reset`, 2000);
    expect(form.checkValidity(), `${ON}: and asked for again`).to.equal(false);
  });
});
