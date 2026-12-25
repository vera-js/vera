/**
 * **The page's own box around a text field, in the three engines**: its marks, its list and its rows held to the tag's; one added later served by the start of an animation; a choice by real keys;
 * a press outside; and one moved in the page with its list open. The rest is the tag's rows (`mention-input.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/mention-input';
import '@vera-components/mention-input/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/mention-input/dist/vera-mention-input.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let holder;
const INNER = '<label>Comment<br><textarea style="inline-size:300px;block-size:80px;font:16px/20px monospace;padding:4px;border:1px solid"></textarea></label><datalist><option value="ann">Ann Lee</option><option value="bo">Bo Díez</option></datalist>';
const mount = (markup) => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.padding = '20px';
  holder.innerHTML = markup;
  return [...holder.children];
};
afterEach(() => holder?.remove());
const field = (host) => host.querySelector('textarea');
const served = (host) => until(() => field(host).hasAttribute('aria-controls'), `${ON}: served`, 4000);
const list = (host) => host.querySelector('[data-vera-part="list"]');
const isOpen = (host) => list(host).matches(':popover-open');
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');

describe("the page's own box around a text field", () => {
  it('its marks, its list and its rows look as the tag\'s do (CONTROL: with look none they do not)', async () => {
    const seen = [];
    for (const [open, close] of [['<vera-mention-input>', '</vera-mention-input>'], ['<div data-vera-mention-input>', '</div>'], ['<div data-vera-mention-input data-vera-look="none">', '</div>']]) {
      const [host] = mount(open + INNER + close);
      await served(host);
      field(host).focus();
      await sendKeys({ type: '@ann, @b' });
      await until(() => isOpen(host), `${ON}: open`, 2000);
      await until(() => getComputedStyle(list(host)).opacity === '1', `${ON}: shown`, 2000);
      const [a, b] = [field(host).getBoundingClientRect(), list(host).getBoundingClientRect()];
      seen.push([
        look(host, ['display', 'position']),
        look(host.querySelector('[data-vera-part="marks"]'), ['display', 'position', 'color', 'pointerEvents', 'width', 'height']),
        look(host.querySelector('mark') ?? host, ['backgroundColor', 'color', 'borderTopLeftRadius']),
        look(list(host), ['padding', 'borderTopWidth', 'borderTopColor', 'backgroundColor', 'boxShadow', 'maxHeight', 'overflowY']),
        look(host.querySelector('[role="option"][aria-selected="true"]'), ['padding', 'backgroundColor', 'borderLeftColor', 'minHeight']),
        look(host.querySelector('[data-vera-part="option-label"]'), ['display', 'color', 'fontSize']),
        `${Math.round(b.left - a.left)},${Math.round(b.top - a.top)}`,
      ]);
      holder.remove();
    }
    expect(seen[1], ON).to.deep.equal(seen[0]);
    expect([1, 3, 4, 5].map((i) => seen[2][i] !== seen[0][i]), `${ON}: CONTROL`).to.deep.equal([true, true, true, true]);
    expect(seen[2][0], `${ON}: what the list is placed against stays`).to.equal(seen[0][0]);
  });

  it('one added later: typed into, Enter writes the choice, the focus stays, and a press outside closes the list', async () => {
    const [host, outside] = mount(`<div data-vera-mention-input>${INNER}</div><p>Outside</p>`);
    await served(host);
    field(host).focus();
    await sendKeys({ type: 'Hi @a' });
    await until(() => isOpen(host), `${ON}: open`, 2000);
    await sendKeys({ press: 'Enter' });
    expect([field(host).value, document.activeElement === field(host), isOpen(host)], ON).to.deep.equal(['Hi @ann ', true, false]);
    await sendKeys({ type: '@b' });
    await until(() => isOpen(host), `${ON}: open again`, 2000);
    const box = outside.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + 5), Math.round(box.top + box.height / 2)] });
    expect(isOpen(host), `${ON}: a press outside`).to.equal(false);
  });

  it('moved in the page with its list open, it opens at the next letter; taken out, no list is left', async () => {
    const [host, other] = mount(`<div data-vera-mention-input>${INNER}</div><section></section>`);
    await served(host);
    field(host).focus();
    await sendKeys({ type: '@a' });
    await until(() => isOpen(host), `${ON}: open`, 2000);
    other.append(host);
    expect(isOpen(host), `${ON}: CONTROL, the platform closed it`).to.equal(false);
    field(host).focus();
    field(host).setSelectionRange(2, 2);
    await sendKeys({ type: 'n' });
    await until(() => isOpen(host), `${ON}: open where it is now`, 2000);
    host.remove();
    expect(document.querySelectorAll(':popover-open').length, ON).to.equal(0);
  });
});
