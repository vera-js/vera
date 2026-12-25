/**
 * **The page's own list with the mark, in the three engines**: its look held to the tag's, one added later served by the start of an animation, a real drag and real presses, where the list is its
 * own host. The rest is the tag's rows (`sortable-list.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/sortable-list';
import '@vera-components/sortable-list/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/sortable-list/dist/vera-sortable-list.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let fixture;
const mount = (markup) => {
  fixture = document.body.appendChild(document.createElement('div'));
  fixture.innerHTML = markup;
  return fixture;
};
afterEach(async () => {
  await resetMouse();
  fixture?.remove();
});
const rows = (id) => ['Milk', 'Bread', 'Eggs'].map((name) => `<li id="${id}${name}"><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`).join('');
const served = (list) => until(() => list.hasAttribute('data-vera-sortable'), `${ON}: served`, 4000);
const order = (list) => [...list.children].map((item) => item.textContent.trim()).join(' ');
const middle = (node, by = 0) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2 + by)];
};
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

describe('the page\'s own sortable list', () => {
  for (const name of ['ul', 'ol'])
    it(`<${name}> looks as it does in the tag, at rest and held (CONTROL: with look none it does not)`, async () => {
      mount(`<vera-sortable-list><${name}>${rows('t')}</${name}></vera-sortable-list><${name} data-vera-sortable-list>${rows('p')}</${name}><${name} data-vera-sortable-list data-vera-look="none">${rows('n')}</${name}>`);
      const [tag, plain, none] = [fixture.children[0].firstChild, fixture.children[1], fixture.children[2]];
      await Promise.all([fixture.children[0], plain, none].map(served));
      const read = (list) =>
        [
          look(list, ['marginTop', 'paddingLeft', 'listStyleType', 'listStylePosition', 'color', 'width']),
          ...[...list.children].map((item) => look(item, ['marginBottom', 'paddingTop', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'backgroundColor', 'outlineStyle', 'boxShadow', 'cursor', 'position', 'height'])),
          look(list.querySelector('button'), ['display', 'width', 'height', 'backgroundColor', 'cursor', 'touchAction', 'userSelect']),
        ].join('\n');
      expect(read(plain), ON).to.equal(read(tag));
      expect(read(none), `${ON}: CONTROL`).to.not.equal(read(tag));
      /** One is held at a time: the focus leaving it puts it down. */
      const held = [tag, plain].map((list) => {
        list.querySelector('button').click();
        return read(list);
      });
      expect(held[1], `${ON}: held`).to.equal(held[0]);
      expect(getComputedStyle(plain.children[0]).outlineStyle, `${ON}: CONTROL, it is held`).to.equal('solid');
    });

  it('one added later: a mouse drag moves the item, and a press on another row is a place', async () => {
    const list = mount(`<ul data-vera-sortable-list style="inline-size:300px">${rows('q')}</ul>`).firstChild;
    await served(list);
    const [milk, , eggs] = list.children;
    await sendMouse({ type: 'move', position: middle(milk.querySelector('button')) });
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: middle(eggs, 6) });
    expect(list.getAttribute('data-vera-sorting'), ON).to.equal('pointer');
    await sendMouse({ type: 'up' });
    expect(order(list), ON).to.equal('Bread Eggs Milk');
    await until(() => milk.getAnimations().length === 0, `${ON}: settled`, 3000);
    await sendMouse({ type: 'click', position: middle(milk.querySelector('button')) });
    expect(list.getAttribute('data-vera-sorting'), ON).to.equal('keyboard');
    const box = list.children[0].getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.right - 20), Math.round(box.top + 10)] });
    expect(order(list), ON).to.equal('Milk Bread Eggs');
  });
});
