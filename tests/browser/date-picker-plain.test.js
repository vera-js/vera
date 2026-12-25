/**
 * **The page's own box around a date input, in the three engines**: its button, its calendar and where that opens held to the tag's; one added later served by the start of an animation; a choice by real
 * keys, and the focus after it; a press outside; and one moved in the page and one taken out while it is open. The rest is the tag's rows (`date-picker.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/date-picker';
import '@vera-components/date-picker/plain';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/date-picker/dist/vera-date-picker.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let holder;
const INNER = '<label>Start <input type="date" value="2026-12-16"></label>';
const mount = (markup) => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.style.padding = '20px';
  holder.innerHTML = markup;
  return holder.firstElementChild;
};
afterEach(() => holder?.remove());
const part = (host, name) => host.querySelector(`[data-vera-part="${name}"]`);
const isOpen = (host) => part(host, 'popup').matches(':popover-open');
const served = (host) => until(() => part(host, 'trigger') !== null, `${ON}: served`, 4000);
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
const press = (position) => sendMouse({ type: 'click', position });
const opened = async (host) => {
  await press(middle(part(host, 'trigger')));
  await until(() => isOpen(host) && part(host, 'popup').contains(document.activeElement) && part(host, 'popup').getAnimations().length === 0, `${ON}: open, with the focus in it`, 3000);
};
const look = (node, names) => names.map((name) => `${name}:${getComputedStyle(node)[name]}`).join(';');
const PLAIN = (more = '') => `<div data-vera-date-picker ${more}>${INNER}</div>`;

describe("the page's own box around a date input", () => {
  it("its button and its calendar look as the tag's do and open in the same place (CONTROL: with look none they do not look so)", async () => {
    const seen = [];
    for (const markup of [`<vera-date-picker>${INNER}</vera-date-picker>`, PLAIN(), PLAIN('data-vera-look="none"')]) {
      const host = mount(markup);
      await served(host);
      /** Where the last one's button was pressed is where this one's is. */
      await resetMouse();
      await until(() => !part(host, 'trigger').matches(':hover'), `${ON}: the pointer is off it`, 3000);
      const button = look(part(host, 'trigger'), ['width', 'height', 'borderTopWidth', 'borderTopLeftRadius', 'backgroundColor', 'color']);
      await opened(host);
      const [field, popup] = [host.querySelector('input').getBoundingClientRect(), part(host, 'popup').getBoundingClientRect()];
      seen.push([
        look(host, ['display', 'columnGap', 'alignItems']),
        button,
        look(part(host, 'popup'), ['paddingTop', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius', 'backgroundColor', 'boxShadow', 'width']),
        [Math.round(popup.left - field.left), Math.round(popup.top - field.bottom)].join(),
      ]);
      holder.remove();
    }
    expect(seen[1], ON).to.deep.equal(seen[0]);
    expect([0, 1, 2].map((i) => seen[2][i] !== seen[0][i]), `${ON}: CONTROL`).to.deep.equal([true, true, true]);
    expect(seen[2][3], `${ON}: the place stays`).to.equal(seen[0][3]);
  });

  it('a real key in the calendar chooses, the input says it once, and the focus is back on the button', async () => {
    const host = mount(PLAIN());
    await served(host);
    const heard = [];
    for (const type of ['input', 'change']) host.addEventListener(type, () => heard.push(type));
    await opened(host);
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    await until(() => !isOpen(host), `${ON}: closed`, 2000);
    expect([host.querySelector('input').value, heard, document.activeElement === part(host, 'trigger')], ON).to.deep.equal(['2026-12-23', ['input', 'change'], true]);
  });

  it('a press outside closes it, and Escape too; nothing is written', async () => {
    const host = mount(PLAIN());
    await served(host);
    await opened(host);
    await press([innerWidth - 5, innerHeight - 5]);
    await until(() => !isOpen(host), `${ON}: closed by the press`, 2000);
    await opened(host);
    await sendKeys({ press: 'Escape' });
    await until(() => !isOpen(host), `${ON}: closed by Escape`, 2000);
    expect([host.querySelector('input').value, document.activeElement === part(host, 'trigger')], ON).to.deep.equal(['2026-12-16', true]);
  });

  it('one taken out while it is open, by a node around it, and put back: it is closed, and opens again', async () => {
    const section = mount(`<section>${PLAIN()}</section>`);
    const host = section.firstElementChild;
    await served(host);
    await opened(host);
    section.remove();
    holder.append(section);
    expect(isOpen(host), `${ON}: the platform closed it`).to.equal(false);
    await opened(host);
    expect(host.querySelectorAll('[data-vera-part="popup"]').length, ON).to.equal(1);
  });
});
