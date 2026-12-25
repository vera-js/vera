/**
 * **What a page drops is let go in a real engine too**: forty of each of four plain forms, which differ in what listens for them (the clock of a page, a popup's own observers, the root, the window),
 * made and taken out by the `innerHTML` around them, of which nothing tells them. Chromium alone, started with `--expose-gc`; the other engines skip. Every container and an app's own second
 * minification are `tests/plain-retention.test.mjs`'s, in Node.
 *
 * It runs in the production pass as well (`web-test-runner.config.mjs`): the fault it is for was in the minified files alone. Two shapes of it: a listener for each holds all forty, of which fewer
 * than five may live (a collector may be late with the last, as in `memory.test.js`); and the one listener a page has, made as the first is served, holds that first one, which must be gone.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/date-picker/plain';
import '@vera-components/input/plain';
import '@vera-components/menu/plain';
import '@vera-components/relative-time/plain';
import { ON } from './engine.js';
import { until } from './until.js';

/** For the calendar in the date picker's popover. */
wire([renderer]);

const TIMES = 40;
const FORMS = [
  {
    name: 'relative-time',
    markup: () => `<time datetime="${new Date(Date.now() - 3e6).toISOString()}" data-vera-relative-time>then</time>`,
    served: (time) => /50/.test(time.textContent),
  },
  {
    name: 'menu',
    markup: (i) => `<div popover data-vera-menu aria-label="M" id="m${i}"><button type="button">One</button><button type="button">Two</button></div><button type="button" popovertarget="m${i}">Go</button>`,
    /** A closed menu is written on as it opens. */
    served: (menu) => menu.isConnected,
    use: async (menu) => {
      menu.nextElementSibling.click();
      await until(() => menu.matches(':popover-open') && menu.firstElementChild.getAttribute('role') === 'menuitem', `${ON}: open, and served`, 3000);
    },
  },
  {
    name: 'date-picker',
    markup: () => '<div data-vera-date-picker><label>Day <input type="date" value="2026-12-16"></label></div>',
    served: (box) => box.querySelector('[data-vera-part="trigger"]') !== null,
    use: async (box) => {
      box.querySelector('[data-vera-part="trigger"]').click();
      await until(() => box.querySelector('[data-vera-part="popup"]').matches(':popover-open'), `${ON}: open`, 3000);
    },
  },
  {
    name: 'input',
    markup: () => '<input aria-label="Q" data-vera-input data-vera-shortcut="/">',
    served: (input) => input.getAttribute('aria-keyshortcuts') === '/',
    use: (input) => input.focus(),
  },
];

let holder;
afterEach(() => holder?.remove());
const collect = async () => {
  for (let i = 0; i < 6; i++) {
    window.gc();
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
};
/**
 * Forty, one after another, each served and used, and what is left of them once each was dropped: how many, and whether the first is among them. What it answers holds none. `next` runs after the
 * first, while it is still in the page.
 */
const cycle = async ({ markup, served, use }, { hold = () => {}, next = () => {} } = {}) => {
  const refs = [];
  const one = async (i) => {
    holder.innerHTML = markup(i);
    const element = holder.firstElementChild;
    await until(() => served(element), `${ON}: served`, 4000);
    await use?.(element);
    hold(element);
    if (i === 0) await next();
    refs.push(new WeakRef(element));
    holder.innerHTML = '';
  };
  for (let i = 0; i < TIMES; i++) await one(i);
  await collect();
  return { lived: refs.filter((ref) => ref.deref() !== undefined).length, first: refs[0].deref() !== undefined };
};

for (const form of FORMS)
  it(`${form.name}: what the page dropped is let go, while another stays in the page (CONTROL: held by a listener on the document, all live)`, async function () {
    if (!window.gc) this.skip();
    this.timeout(40000);
    const stays = document.body.appendChild(document.createElement('div'));
    const ends = new AbortController();
    try {
      holder = document.body.appendChild(document.createElement('div'));
      /** It comes second, so the first of the page is one that is dropped, and what the page has for all of them goes on. */
      const next = async () => {
        stays.innerHTML = form.markup('stays');
        await until(() => form.served(stays.firstElementChild), `${ON}: the one that stays is served`, 4000);
      };
      const { lived, first } = await cycle(form, { next });
      expect(lived, `${ON}: ${lived} of ${TIMES} live`).to.be.below(5);
      expect(first, `${ON}: the first of the page lives`).to.equal(false);
      expect(form.served(stays.firstElementChild), `${ON}: CONTROL, the one that stays`).to.equal(true);
      const held = await cycle(form, { hold: (element) => document.addEventListener('planted', () => element.isConnected, { signal: ends.signal }) });
      expect(held, `${ON}: CONTROL`).to.deep.equal({ lived: TIMES, first: true });
    } finally {
      ends.abort();
      stays.remove();
    }
  });
