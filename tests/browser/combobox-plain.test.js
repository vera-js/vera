/**
 * **The page's own box around an `<input list>`, in the three engines**: its list, its rows, its headings and its open button held to the tag's; one added later served by the start of an
 * animation, then driven by real keys and a real press; and one moved in the page with its list open. The rest is the tag's rows (`combobox.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/combobox';
import '@vera-components/combobox/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/combobox/dist/vera-combobox.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let form;
const INNER =
  '<label>City <input name="city" list="plain-c"></label><button data-vera-part="trigger" aria-label="Show">v</button><datalist id="plain-c"><optgroup label="Europe"><option value="OSL">Oslo</option><option value="LIS" disabled>Lisbon</option></optgroup><option>Lima</option></datalist>';
const mount = (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.style.padding = '20px';
  form.innerHTML = markup;
  return [...form.children];
};
afterEach(() => form?.remove());
const input = (host) => host.querySelector('input');
const served = (host) => until(() => input(host).getAttribute('role') === 'combobox', `${ON}: served`, 4000);
const list = (host) => host.querySelector('[data-vera-part="list"]');
const isOpen = (host) => list(host).matches(':popover-open');
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

describe("the page's own box around an input with a datalist", () => {
  it('its list, its rows, its heading and its button look as the tag\'s do (CONTROL: with look none they do not)', async () => {
    const seen = [];
    for (const [open, close] of [['<vera-combobox>', '</vera-combobox>'], ['<div data-vera-combobox>', '</div>'], ['<div data-vera-combobox data-vera-look="none">', '</div>']]) {
      const [host] = mount(open + INNER + close);
      await served(host);
      input(host).focus();
      await sendKeys({ press: 'ArrowDown' });
      await until(() => isOpen(host), `${ON}: open`, 2000);
      await until(() => getComputedStyle(list(host)).opacity === '1', `${ON}: shown`, 2000);
      const [a, b] = [input(host).getBoundingClientRect(), list(host).getBoundingClientRect()];
      seen.push([
        look(host, ['display', 'columnGap']),
        look(host.querySelector('button'), ['display', 'minWidth', 'borderTopColor', 'backgroundColor', 'borderTopLeftRadius']),
        look(list(host), ['padding', 'borderTopWidth', 'borderTopColor', 'backgroundColor', 'boxShadow', 'maxHeight', 'overflowY']),
        look(host.querySelector('[role="option"][aria-selected="true"]'), ['padding', 'backgroundColor', 'borderLeftColor', 'minHeight']),
        look(host.querySelector('[aria-disabled="true"]'), ['color', 'textDecorationLine']),
        look(host.querySelector('[data-vera-part="group-label"]'), ['display', 'padding', 'color', 'fontWeight']),
        `${Math.round(b.left - a.left)},${Math.round(b.top - a.bottom)},${Math.round(b.width - a.width)}`,
      ]);
      form.remove();
    }
    expect(seen[1], ON).to.deep.equal(seen[0]);
    expect([1, 2, 3, 4, 5].map((i) => seen[2][i] !== seen[0][i]), `${ON}: CONTROL`).to.deep.equal([true, true, true, true, true]);
  });

  it('one added later: typed into, the arrow and Enter write what the form sends, and a press on a row does too', async () => {
    const [host] = mount(`<div data-vera-combobox>${INNER}</div>`);
    await served(host);
    expect(input(host).hasAttribute('list'), `${ON}: one list opens`).to.equal(false);
    input(host).focus();
    await sendKeys({ type: 'os' });
    await until(() => isOpen(host), `${ON}: open`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    expect([new FormData(form).get('city'), document.activeElement === input(host), isOpen(host)], ON).to.deep.equal(['OSL', true, false]);
    const button = host.querySelector('button').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(button.left + button.width / 2), Math.round(button.top + button.height / 2)] });
    await until(() => isOpen(host), `${ON}: opened by its button`, 2000);
    const row = [...list(host).querySelectorAll('[role="option"]')].at(-1).getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(row.left + 10), Math.round(row.top + row.height / 2)] });
    expect(new FormData(form).get('city'), `${ON}: pressed`).to.equal('Lima');
  });

  it('moved in the page with its list open, it says it is closed once it has the focus, and opens again', async () => {
    const [host, other] = mount(`<div data-vera-combobox>${INNER}</div><section></section>`);
    await served(host);
    input(host).focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => isOpen(host), `${ON}: open`, 2000);
    other.append(host);
    expect(isOpen(host), `${ON}: CONTROL, the platform closed it`).to.equal(false);
    input(host).focus();
    expect(input(host).getAttribute('aria-expanded'), ON).to.equal('false');
    await sendKeys({ press: 'ArrowDown' });
    await until(() => isOpen(host), `${ON}: open where it is now`, 2000);
    host.remove();
    expect(document.querySelectorAll(':popover-open').length, ON).to.equal(0);
  });
});
