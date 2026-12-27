/**
 * **A closed popup of ours is placed by nothing**: one closed popover that computes a `position-area`, a fallback or an `anchor-size()` makes a computed
 * style read after a restyling lay the page out (Chromium 159: 20 layouts in 20 reads, against 0 or 1). It is placed from before it shows until it has faded out,
 * and a page's own place wins throughout. The marks are `data-vera-placed` and, for one that runs the other way than the page, `data-vera-crossed`.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { adopt as adoptTooltip } from '@vera-components/tooltip';
import { adopt as adoptPopover } from '@vera-components/popover';
import { adopt as adoptCard } from '@vera-components/hover-card';
import '@vera-components/menu';
import { adopt as adoptMenu } from '@vera-components/menu/plain';
import '@vera-components/time-picker';
import '@vera-components/notification-center';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);
/** After the wiring: a select renders where it is defined. */
await import('@vera-components/date-picker');
await import('@vera-components/select');

const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const over = (node) => node.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, composed: true, pointerType: 'mouse' }));
const press = (selector) => (root) => root.querySelector(selector).click();
const popover = (root) => root.querySelector('[popover]');

/** A plain form's sheet is the page's to link, in a shadow root too. */
const MENU_LOOK = `<link rel="stylesheet" href="${new URL('../../packages/components/menu/dist/vera-menu.css', import.meta.url).href}">`;
/** Each part's markup, what adopts its sheet in a shadow root, and how a person opens it. */
const PARTS = {
  tooltip: { html: '<button aria-describedby="p">B</button><span id="p" data-vera-tooltip data-vera-delay="0" popover="manual">Words</span>', adopt: adoptTooltip, open: (root) => over(root.querySelector('button')) },
  popover: { html: '<button popovertarget="p">B</button><div id="p" popover data-vera-popover aria-label="P">Words</div>', adopt: adoptPopover, open: press('button') },
  'hover-card': { html: '<a href="#x" data-vera-hover-card="p">A</a><div id="p" popover="manual" data-vera-hover-card data-vera-delay="0">Words</div>', adopt: adoptCard, open: (root) => over(root.querySelector('a')) },
  menu: { html: '<vera-menu><button slot="trigger">B</button><div slot="menu"><button value="a">A</button></div></vera-menu>', open: press('button') },
  'plain menu': { html: `${MENU_LOOK}<button popovertarget="p" aria-haspopup="menu">B</button><div id="p" popover data-vera-menu><button type="button" value="a">A</button></div>`, adopt: adoptMenu, open: press('button') },
  'date-picker': { html: '<vera-date-picker><label>D <input type="date"></label></vera-date-picker>', open: press('[data-vera-date-picker-part="trigger"]') },
  'time-picker': { html: '<vera-time-picker><label>T <input type="time"></label></vera-time-picker>', open: press('[data-vera-time-picker-part="trigger"]') },
  'notification-center': { html: '<vera-notification-center><button popovertarget="p" data-vera-part="trigger">N</button><div id="p" popover data-vera-part="popup" aria-label="N">Words</div></vera-notification-center>', open: press('button') },
  select: { html: '<vera-select aria-label="S"><option value="a">A</option></vera-select>', popup: (root) => popover(root.querySelector('vera-select').shadowRoot), open: (root) => root.querySelector('vera-select').shadowRoot.querySelector('[part="trigger"]').click(), close: (root) => root.querySelector('vera-select').shadowRoot.querySelector('[part="trigger"]').click() },
};

const made = [];
afterEach(() => { while (made.length > 0) made.pop().remove(); });

const mount = async (html, { inShadow = false, adopt, style = '' } = {}) => {
  const box = document.body.appendChild(document.createElement('div'));
  made.push(box);
  box.style.cssText = `position:absolute;left:200px;top:120px;${style}`;
  const root = inShadow ? box.attachShadow({ mode: 'open' }) : box;
  if (inShadow) adopt?.(root);
  root.innerHTML = html;
  await until(() => [...root.querySelectorAll('link')].every(({ sheet }) => sheet !== null), `${ON}: its sheet`, 3000);
  await frames();
  return root;
};
const page = (css) => {
  const sheet = document.head.appendChild(document.createElement('style'));
  made.push(sheet);
  sheet.textContent = css;
};

/** What asks for an anchor, as the engine computes it. */
const asks = (popup) => {
  const style = getComputedStyle(popup);
  return {
    area: style.getPropertyValue('position-area'),
    fallbacks: style.getPropertyValue('position-try-fallbacks'),
    sized: /anchor/.test(style.getPropertyValue('min-inline-size')),
  };
};
const NOTHING = { area: 'none', fallbacks: 'none', sized: false };
const marks = (popup) => ['data-vera-placed', 'data-vera-crossed'].filter((name) => popup.hasAttribute(name));

for (const [name, part] of Object.entries(PARTS))
  for (const inShadow of [false, true])
    it(`${name}, ${inShadow ? 'in a shadow root' : 'in the document'}: closed, before and after an opening, it asks for no place (CONTROL: open, it does)`, async function () {
      if (!CSS.supports('position-area', 'block-end')) return this.skip();
      const root = await mount(part.html, { inShadow, adopt: part.adopt });
      const popup = (part.popup ?? popover)(root);
      expect(popup.matches(':popover-open'), `${ON}: CONTROL, closed`).to.equal(false);
      expect(asks(popup), `${ON}: before`).to.deep.equal(NOTHING);
      part.open(root);
      await until(() => popup.matches(':popover-open'), `${ON}: ${name} opened`, 3000);
      expect(asks(popup).area, `${ON}: CONTROL, open`).to.not.equal('none');
      if (part.close) part.close(root);
      else popup.hidePopover();
      await until(() => !popup.matches(':popover-open') && marks(popup).length === 0, `${ON}: ${name} closed, its marks gone`, 3000);
      expect(asks(popup), `${ON}: after`).to.deep.equal(NOTHING);
    });

const FADE = '#p{transition:opacity .3s linear,display .3s allow-discrete,overlay .3s allow-discrete}#p:not(:popover-open){opacity:0}';
const KEEPS = CSS.supports('transition-behavior', 'allow-discrete') && CSS.supports('overlay', 'auto');

/**
 * Slows a fade that has just begun a hundredfold, so that a long frame cannot end it before it is looked at; answers what lets it go on. Not paused:
 * the mark stays for what runs, and a paused one does not.
 */
const slowFade = (popup) => {
  const fades = popup.getAnimations();
  expect(fades.length, `${ON}: CONTROL, it fades`).to.be.above(0);
  for (const fade of fades) fade.playbackRate = 0.01;
  return () => {
    for (const fade of fades) fade.playbackRate = 1;
  };
};

it('one that a page fades out stays where it is until it is gone; opened again meanwhile, its mark goes once, at the end', async () => {
  page(FADE);
  const root = await mount(PARTS.popover.html);
  const popup = popover(root);
  const button = root.querySelector('button');
  button.click();
  await until(() => popup.matches(':popover-open') && getComputedStyle(popup).opacity === '1', `${ON}: open`, 3000);
  const { left, top } = popup.getBoundingClientRect();
  expect(top, `${ON}: CONTROL, under its button`).to.be.at.least(button.getBoundingClientRect().bottom);
  let gone = 0;
  const seen = new MutationObserver((records) => { for (const record of records) if (record.oldValue !== null && !popup.hasAttribute('data-vera-placed')) gone++; });
  seen.observe(popup, { attributes: true, attributeFilter: ['data-vera-placed'], attributeOldValue: true });
  popup.hidePopover();
  if (KEEPS) slowFade(popup);
  await frames();
  if (KEEPS) {
    const now = popup.getBoundingClientRect();
    expect([now.width > 0, Math.round(now.left - left), Math.round(now.top - top)], `${ON}: as it fades`).to.deep.equal([true, 0, 0]);
    expect(marks(popup), `${ON}: marked as it fades`).to.deep.equal(['data-vera-placed']);
    button.click();
    await frames();
    expect([popup.matches(':popover-open'), gone], `${ON}: open again, its mark never off`).to.deep.equal([true, 0]);
    popup.hidePopover();
    const goOn = slowFade(popup);
    await frames();
    expect(Math.round(popup.getBoundingClientRect().top - top), `${ON}: as it fades again`).to.equal(0);
    goOn();
  }
  await until(() => gone > 0, `${ON}: its mark came off`, 3000);
  await frames();
  seen.disconnect();
  expect([popup.getClientRects().length, gone, marks(popup)], `${ON}: once, when it was gone`).to.deep.equal([0, 1, []]);
});

for (const [said, attributes, style] of [['dir', 'dir="rtl"', ''], ['the CSS direction alone', '', 'direction:rtl'], ['CONTROL: the page\'s way', '', '']])
  it(`the way of the part, by ${said}: marked for a script's opening, a press and a command`, async function () {
    if (!CSS.supports('position-area', 'block-end')) return this.skip();
    const ways = { script: (popup) => popup.showPopover(), press: (_popup, root) => root.querySelector('button').click(), command: (_popup, root) => root.querySelector('[commandfor]').click() };
    for (const [how, open] of Object.entries(ways)) {
      if (how === 'command' && !('commandForElement' in HTMLButtonElement.prototype)) continue;
      const root = await mount(`<div ${attributes} style="${style}">${PARTS.popover.html}<button command="show-popover" commandfor="p">C</button></div>`);
      const popup = popover(root);
      open(popup, root);
      await until(() => popup.matches(':popover-open'), `${ON}: ${how}: opened`, 3000);
      expect(marks(popup), `${ON}: ${how}`).to.deep.equal(attributes + style === '' ? ['data-vera-placed'] : ['data-vera-placed', 'data-vera-crossed']);
      popup.hidePopover();
      made.pop().remove();
    }
  });

for (const own of ['block-start', 'none'])
  it(`a page's own position-area: ${own} stands, closed and open, either way round`, async function () {
    if (!CSS.supports('position-area', 'block-end')) return this.skip();
    page(`#p{position-area:${own}}`);
    for (const dir of ['ltr', 'rtl']) {
      const root = await mount(`<div dir="${dir}">${PARTS.popover.html}</div>`);
      const popup = popover(root);
      const closed = asks(popup).area;
      root.querySelector('button').click();
      await until(() => popup.matches(':popover-open'), `${ON}: opened`, 3000);
      expect([closed, asks(popup).area, marks(popup)], `${ON}: ${dir}`).to.deep.equal([own, own, ['data-vera-placed']]);
      popup.hidePopover();
      made.pop().remove();
    }
  });

it('a mark that came in the markup goes at the next closing', async () => {
  const root = await mount(PARTS.popover.html.replace(' popover ', ' popover data-vera-placed data-vera-crossed '));
  const popup = popover(root);
  expect(marks(popup).length, `${ON}: CONTROL`).to.equal(2);
  root.querySelector('button').click();
  await until(() => popup.matches(':popover-open'), `${ON}: opened`, 3000);
  expect(marks(popup), `${ON}: open`).to.deep.equal(['data-vera-placed']);
  popup.hidePopover();
  await until(() => marks(popup).length === 0, `${ON}: off`, 3000);
});

it('one opened before our script heard it stays where it is too as a page fades it out', async function () {
  if (!KEEPS) return this.skip();
  page(FADE);
  const root = await mount(PARTS.popover.html);
  const popup = popover(root);
  /** Nothing of ours heard this opening: the window is before the document, where we listen. */
  const stop = (event) => event.stopImmediatePropagation();
  addEventListener('beforetoggle', stop, true);
  popup.showPopover({ source: root.querySelector('button') });
  removeEventListener('beforetoggle', stop, true);
  await until(() => getComputedStyle(popup).opacity === '1', `${ON}: open`, 3000);
  expect(marks(popup), `${ON}: CONTROL, not marked`).to.deep.equal([]);
  const { left, top } = popup.getBoundingClientRect();
  popup.hidePopover();
  const goOn = slowFade(popup);
  await frames();
  const now = popup.getBoundingClientRect();
  expect([now.width > 0, Math.round(now.left - left), Math.round(now.top - top)], ON).to.deep.equal([true, 0, 0]);
  goOn();
  await until(() => marks(popup).length === 0, `${ON}: off`, 3000);
});

for (const name of ['menu', 'date-picker', 'time-picker', 'notification-center'])
  it(`${name} taken off the page while it is open leaves no mark on its popup`, async () => {
    const root = await mount(PARTS[name].html);
    const popup = popover(root);
    PARTS[name].open(root);
    await until(() => popup.matches(':popover-open'), `${ON}: opened`, 3000);
    expect(marks(popup), `${ON}: CONTROL`).to.deep.equal(['data-vera-placed']);
    root.firstElementChild.remove();
    await frames();
    expect(marks(popup), `${ON}: off`).to.deep.equal([]);
  });
