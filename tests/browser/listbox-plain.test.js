/**
 * **The page's own list as a listbox, in the three engines**: its look held to the tag's, one added later served by the start of an animation, and the engine's own submit: blocked by a hidden
 * control, answered by a line and the focus, and let through after a choice; `checkValidity()` quiet. The rest is the tag's rows (`listbox.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/listbox';
import '@vera-components/listbox/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/listbox/dist/vera-listbox.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
let sent;
const mount = (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = markup;
  sent = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  return form;
};
afterEach(() => form?.remove());
const rows = (name) => `<li><label><input type="checkbox" name="${name}" value="a" checked> Ann</label></li><li><label><input type="checkbox" name="${name}" value="b"> Ben <small data-vera-part="description">On call</small></label></li><hr><li><span>More</span><ul><li><label><input type="checkbox" name="${name}" value="c" disabled> Cy</label></li></ul></li>`;
const open = (name) => ['Ann', 'Ben'].map((who) => `<li><label><input type="checkbox" name="${name}" value="${who}"> ${who}</label></li>`).join('');
const served = (list) => until(() => list.getAttribute('role') === 'listbox' && list.querySelector('[role="option"]') !== null, `${ON}: served`, 4000);
const look = (node, names, more = null) => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');
const line = () => form.querySelector('[data-vera-listbox-error]');

describe('the page\'s own listbox', () => {
  for (const grid of [false, true])
    it(`looks as it does in the tag${grid ? ', in a grid' : ''} (CONTROL: with look none it does not)`, async () => {
      const [tag, plain, none] = [
        [`<vera-listbox aria-label="T" ${grid ? 'layout="grid"' : ''}><ul>${rows('t')}</ul></vera-listbox>`],
        [`<ul data-vera-listbox aria-label="P" ${grid ? 'data-vera-layout="grid"' : ''}>${rows('p')}</ul>`],
        [`<ul data-vera-listbox data-vera-look="none" aria-label="N">${rows('n')}</ul>`],
      ].map(([markup]) => {
        const box = document.createElement('div');
        box.style.inlineSize = '400px';
        box.innerHTML = markup;
        return box;
      });
      mount('').append(tag, plain, none);
      const listIn = (box) => box.querySelector('[role="listbox"]');
      await Promise.all([tag, plain, none].map(async (box) => {
        await until(() => listIn(box) !== null, `${ON}: served`, 4000);
        await served(listIn(box));
      }));
      const read = (box) => {
        const list = listIn(box);
        return [
          look(list, ['display', 'gridTemplateColumns', 'maxHeight', 'overflowY', 'paddingLeft', 'listStyleType', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'backgroundColor', 'height']),
          ...[...list.querySelectorAll('[role="option"]')].map((row) => `${look(row, ['display', 'paddingLeft', 'minHeight', 'opacity', 'cursor', 'height'])}|${look(row, ['content', 'width', 'backgroundColor', 'clipPath'], '::before')}`),
          look(list.querySelector('hr'), ['height', 'borderTopWidth', 'marginTop', 'width']),
          look(list.querySelector('span'), ['display', 'fontSize', 'fontWeight', 'color']),
          look(list.querySelector('small'), ['display', 'fontSize', 'color']),
          look(list.querySelector('input'), ['display']),
        ].join('\n');
      };
      expect(read(plain), ON).to.equal(read(tag));
      expect(read(none), `${ON}: CONTROL`).to.not.equal(read(tag));
    });

  it('a submit it blocks shows a line and puts the focus on the list; after a choice the form is sent', async () => {
    mount(`<ul data-vera-listbox data-vera-required aria-label="To">${open('to')}</ul><button>Send</button>`);
    const list = form.querySelector('ul');
    await served(list);
    expect(form.checkValidity(), `${ON}: a quiet check`).to.equal(false);
    expect(line() === null, `${ON}: nothing shown for it`).to.equal(true);
    form.querySelector('button').click();
    expect(sent, `${ON}: blocked`).to.equal(0);
    expect(line()?.textContent, ON).to.equal(form.querySelector('input').validationMessage);
    expect(getComputedStyle(line()).marginBottom, `${ON}: our rule`).to.equal('0px');
    await until(() => document.activeElement === list.firstElementChild, `${ON}: the focus is on the first option`, 2000);
    await sendKeys({ press: 'Space' });
    expect([form.querySelector('input').checked, line() === null], ON).to.deep.equal([true, true]);
    form.querySelector('button').click();
    expect(sent, `${ON}: sent`).to.equal(1);
  });

  it('with a text field after it that is wrong too, the focus ends on the list, the first; before it, on the field', async () => {
    const LIST = `<ul data-vera-listbox data-vera-required aria-label="To">${open('to')}</ul>`;
    const FIELD = '<input id="who" aria-label="Who" required>';
    for (const [markup, first] of [[LIST + FIELD, 'list'], [FIELD + LIST, 'who']]) {
      mount(`${markup}<button>Send</button>`);
      const list = form.querySelector('ul');
      await served(list);
      form.querySelector('button').click();
      await until(() => (first === 'who' ? document.activeElement.id === 'who' : list.contains(document.activeElement)), `${ON}: on ${first}`, 2000);
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      expect(first === 'who' ? document.activeElement.id : list.contains(document.activeElement), `${ON}: and stays`).to.equal(first === 'who' ? 'who' : true);
      form.remove();
    }
  });
});
