/**
 * **<vera-notification-center> in the three engines: what jsdom cannot answer.** Real keys and presses open it, where focus is
 * after each button, a held Enter, a link with the middle button, what is put in the live region, what is shown and what is
 * only heard, where the popover is, that the list keeps its place when a row is put first (where the engine anchors scrolling),
 * the look, forced colors, a shadow root, a dialog, and axe-core (its control: axe reports the trigger with its name taken
 * away). No row reads an accessibility tree: that a message is in the region is not that it is spoken.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/notification-center';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  for (const node of document.querySelectorAll('[data-vera-announce] > *')) node.remove();
  history.replaceState(null, '', location.pathname + location.search);
  await emulateMedia({ forcedColors: 'none' });
});

const READ = '<button type="button" data-vera-part="read">Mark as read</button>';
const ROW = (name, more = 'data-unread') => `<li id="${name}" ${more}><a href="#to-${name}">About ${name}</a> ${READ}</li>`;
const INBOX = (rows = ROW('a') + ROW('b') + ROW('c', ''), attributes = '', id = 'inbox') =>
  `<vera-notification-center ${attributes}><button type="button" popovertarget="${id}" data-vera-part="trigger">Notifications <span data-vera-part="count">0</span></button>` +
  `<div id="${id}" popover data-vera-part="popup" aria-label="Notifications"><button type="button" data-vera-part="read-all">Mark all as read</button>` +
  `<ul role="list">${rows}</ul><p data-vera-part="empty" hidden>Nothing new.</p></div></vera-notification-center>`;
/** The markup in a holder, or in a shadow root on it. */
const mount = async (markup, shadow = false) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.style.padding = '20px';
  made.push(holder);
  const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
  root.innerHTML = markup;
  await frame();
  const $ = (selector) => root.querySelector(selector);
  const part = (name) => $(`[data-vera-part="${name}"]`);
  return {
    $,
    part,
    host: $('vera-notification-center'),
    trigger: part('trigger'),
    popup: part('popup'),
    all: part('read-all'),
    link: (name) => $(`#${name} a`),
    read: (name) => $(`#${name} [data-vera-part="read"]`),
    unread: (name) => $(`#${name}`).hasAttribute('data-unread'),
    count: () => [...part('count').children].map((each) => each.textContent),
    active: () => (shadow ? root : document).activeElement,
    isOpen: () => part('popup').matches(':popover-open'),
  };
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const press = (node, button = 'left') => sendMouse({ type: 'click', position: center(node), button });
const opened = (p) => until(() => p.isOpen() && p.active() === p.popup, `${ON}: open, focus in the popup`, 2000);
const closed = (p) => until(() => !p.isOpen(), `${ON}: closed`, 2000);
const display = (node) => getComputedStyle(node).display;
const messages = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((each) => each.textContent);

describe('vera-notification-center', () => {
  it('a press and a key on the button open it with focus in the popup; Escape gives focus back; nothing is marked', async () => {
    const p = await mount(INBOX());
    expect(p.isOpen(), `${ON}: CONTROL, closed at first`).to.equal(false);
    for (const open of [() => press(p.trigger), () => sendKeys({ press: 'Enter' }), () => sendKeys({ press: 'Space' })]) {
      await open();
      await opened(p);
      await sendKeys({ press: 'Escape' });
      await closed(p);
      expect(p.active() === p.trigger, ON).to.equal(true);
    }
    expect(p.count(), ON).to.deep.equal(['2', '2 unread']);
  });

  it('a second press on the button closes it and it stays closed', async () => {
    const p = await mount(INBOX());
    await press(p.trigger);
    await opened(p);
    await press(p.trigger);
    await closed(p);
    await frame();
    expect(p.isOpen(), ON).to.equal(false);
  });

  it('the row\'s button, by a press, Enter and Space: the row is read, the button is gone, and focus is on its link', async () => {
    const p = await mount(INBOX(ROW('a') + ROW('b') + ROW('c')));
    await press(p.trigger);
    await opened(p);
    for (const [name, how] of [['a', () => press(p.read('a'))], ['b', () => sendKeys({ press: 'Enter' })], ['c', () => sendKeys({ press: 'Space' })]]) {
      expect(display(p.read(name)), `${ON}: ${name}: CONTROL`).to.not.equal('none');
      if (name !== 'a') p.read(name).focus();
      await how();
      await until(() => !p.unread(name), `${ON}: ${name} is read`, 2000);
      expect(display(p.read(name)), `${ON}: ${name}`).to.equal('none');
      expect(p.active() === p.link(name), `${ON}: ${name}`).to.equal(true);
    }
    await frame();
    expect(location.hash, `${ON}: no link was followed`).to.equal('');
    expect(p.isOpen(), ON).to.equal(true);
  });

  it('an Enter held on the row\'s button does not follow the link it moved to (CONTROL: one of its own does)', async () => {
    const p = await mount(INBOX());
    await press(p.trigger);
    await opened(p);
    p.read('a').focus();
    await sendKeys({ down: 'Enter' });
    await until(() => p.active() === p.link('a'), `${ON}: focus on the link`, 2000);
    /** A key already down goes down again as a repeat. */
    await sendKeys({ down: 'Enter' });
    await sendKeys({ up: 'Enter' });
    await frame();
    expect(location.hash, ON).to.equal('');
    await sendKeys({ press: 'Enter' });
    await until(() => location.hash === '#to-a', `${ON}: CONTROL`, 2000);
  });

  it('mark all keeps focus, by a key and by a press, and says it is off without being disabled', async () => {
    const p = await mount(INBOX());
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Tab' });
    /** Playwright's WebKit may not tab to buttons. */
    if (ENGINE.name !== 'WebKit') expect(p.active() === p.all, `${ON}: the first stop`).to.equal(true);
    p.all.focus();
    await sendKeys({ press: 'Enter' });
    await until(() => !p.unread('a') && !p.unread('b'), `${ON}: read`, 2000);
    expect(p.active() === p.all, ON).to.equal(true);
    expect([p.all.getAttribute('aria-disabled'), p.all.disabled], ON).to.deep.equal(['true', false]);
    expect(p.part('count').childNodes.length, ON).to.equal(0);
    expect(display(p.part('count')), `${ON}: an empty count has no pill`).to.not.equal('inline-block');
  });

  it('a framework that cancels and takes the button out a moment later: focus is on the row\'s link', async () => {
    const p = await mount(INBOX());
    let events = 0;
    p.host.addEventListener('beforenotificationread', (event) => event.preventDefault());
    p.host.addEventListener('notificationread', () => events++);
    await press(p.trigger);
    await opened(p);
    for (const name of ['a', 'b']) {
      const button = p.read(name);
      if (name === 'a') await press(button);
      else {
        button.focus();
        await sendKeys({ press: 'Enter' });
      }
      await frame();
      expect(p.unread(name), `${ON}: ${name}: CONTROL, canceled`).to.equal(true);
      p.$(`#${name}`).removeAttribute('data-unread');
      button.remove();
      await until(() => p.active() === p.link(name), `${ON}: ${name}: focus on its link`, 2000);
    }
    expect(events, ON).to.equal(0);
    expect(p.part('count').childNodes.length, ON).to.equal(0);
  });

  it('a link that is followed marks its row; so does the middle button, and the right one does not', async () => {
    const p = await mount(INBOX(ROW('a') + ROW('b') + ROW('c')));
    const reasons = [];
    const buttons = [];
    p.host.addEventListener('notificationread', (event) => reasons.push(event.detail.reason));
    /** After the element's own listener: no tab and no menu is opened over the run. */
    const stop = (event) => {
      buttons.push(event.button);
      event.preventDefault();
    };
    for (const type of ['auxclick', 'contextmenu']) document.addEventListener(type, stop);
    try {
      await press(p.trigger);
      await opened(p);
      await press(p.link('a'));
      await until(() => location.hash === '#to-a', `${ON}: CONTROL, followed`, 2000);
      await press(p.link('b'), 'middle');
      await until(() => !p.unread('b'), `${ON}: the middle button`, 2000);
      await press(p.link('c'), 'right');
      await until(() => buttons.includes(2), `${ON}: CONTROL, the right button came`, 2000);
      await frame();
    } finally {
      for (const type of ['auxclick', 'contextmenu']) document.removeEventListener(type, stop);
    }
    expect([p.unread('a'), p.unread('b'), p.unread('c')], ON).to.deep.equal([false, false, true]);
    expect(reasons, ON).to.deep.equal(['link', 'link']);
  });

  it('read-on="open" marks all at the opening, and focus is in the popup', async () => {
    const p = await mount(INBOX(undefined, 'read-on="open"'));
    expect(p.unread('a'), `${ON}: CONTROL`).to.equal(true);
    await press(p.trigger);
    await opened(p);
    await until(() => !p.unread('a') && !p.unread('b'), `${ON}: read`, 2000);
    expect(p.active() === p.popup, ON).to.equal(true);
  });

  it('a row that arrives is put in the live region once, several as one count (CONTROL: those there when served are not)', async () => {
    const p = await mount(INBOX());
    p.$('ul').insertAdjacentHTML('afterbegin', ROW('d'));
    await until(() => messages().length > 0, `${ON}: one message`, 4000);
    expect(messages(), ON).to.deep.equal(['New notification: About d']);
    p.$('ul').insertAdjacentHTML('afterbegin', ROW('e'));
    await frame();
    p.$('ul').insertAdjacentHTML('afterbegin', ROW('f'));
    await until(() => messages().length > 1, `${ON}: the second message`, 4000);
    expect(messages(), ON).to.deep.equal(['New notification: About d', '2 new notifications']);
    expect(p.count(), ON).to.deep.equal(['5', '5 unread']);
  });

  it('the words are heard and not seen, though the page styles spans; the number is seen', async () => {
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    const p = await mount(INBOX());
    page.textContent = 'span{position:static;width:auto;height:auto;clip-path:none}';
    const size = (node) => {
      const { width, height } = node.getBoundingClientRect();
      return Math.max(width, height);
    };
    await press(p.trigger);
    await opened(p);
    const [shown, heard] = p.part('count').children;
    expect(size(shown) > 4, `${ON}: CONTROL`).to.equal(true);
    for (const node of [heard, p.$('#a > [data-vera-part="unread"]')]) {
      expect(size(node) <= 1.5, `${ON}: ${size(node)}px`).to.equal(true);
      expect(display(node), `${ON}: still in the tree`).to.not.equal('none');
    }
    expect(p.trigger.innerText.replace(/\s+/g, ' ').trim(), ON).to.match(/^Notifications 2/);
  });

  it('it is under the button and ends where it ends, right to left too, and under a transformed one', async () => {
    expect(CSS.supports('position-area', 'block-end'), `${ON}: CONTROL, the engine places by anchor`).to.equal(true);
    for (const [style, edge] of [['text-align:end', 'right'], ['direction:rtl;text-align:end', 'left'], ['text-align:end;transform:translate(-30px, 20px)', 'right']]) {
      const p = await mount(`<div style="inline-size:600px;${style}">${INBOX()}</div>`);
      await press(p.trigger);
      await opened(p);
      await until(() => Math.abs(p.popup.getBoundingClientRect()[edge] - p.trigger.getBoundingClientRect()[edge]) < 2, `${ON}: ${style}: ${edge} edges meet`, 2000);
      const gap = p.popup.getBoundingClientRect().top - p.trigger.getBoundingClientRect().bottom;
      expect(gap >= 0 && gap < 12, `${ON}: ${style}: ${gap}px under it`).to.equal(true);
      made.pop().remove();
    }
  });

  it('a part that runs the other way than the page, near either side: the popup is in the window, beside its button', async function () {
    this.timeout(20000);
    /** Taken back however the row ends. */
    made.push({ remove: () => document.documentElement.removeAttribute('dir') });
    for (const page of ['ltr', 'rtl'])
      for (const way of ['ltr', 'rtl'])
        for (const side of ['left', 'right']) {
          document.documentElement.dir = page;
          const p = await mount(`<div dir="${way}" style="position:absolute;top:20px;${side}:4px">${INBOX()}</div>`);
          await press(p.trigger);
          await opened(p);
          await frame();
          const said = `${ON}: ${way} in ${page}, at the ${side}, the button's own direction ${getComputedStyle(p.trigger).direction}`;
          expect(p.popup.hasAttribute('data-vera-crossed'), `${said}: CONTROL, marked where they differ`).to.equal(way !== page);
          const [a, b] = [p.popup.getBoundingClientRect(), p.trigger.getBoundingClientRect()];
          expect(a.left >= -0.5 && a.right <= document.documentElement.clientWidth + 0.5, `${said}: in the window, ${a.left} to ${a.right}`).to.equal(true);
          expect(a.top >= b.bottom || a.bottom <= b.top, `${said}: not over it`).to.equal(true);
          p.popup.hidePopover();
          p.host.remove();
          await frame();
          expect(p.popup.hasAttribute('data-vera-crossed'), `${said}: taken off at release`).to.equal(false);
          made.pop().remove();
        }
  });

  /**
   * The PIN: how far a reader's row moves in a plain painted scroller when a row is put first, on this engine. Not
   * `CSS.supports('overflow-anchor')`: Playwright's WebKit 27 on macOS answers true there, but kept the place only while
   * the list was unpainted (20 of 20 rounds moved once its fade had ended). Chromium and Firefox are held to keeping it.
   */
  const plainMoves = async () => {
    const box = document.body.appendChild(document.createElement('div'));
    box.style.cssText = 'inline-size:300px;block-size:300px;overflow:auto';
    box.innerHTML = `<ul>${Array.from({ length: 60 }, (_, at) => ROW(`pin${at}`)).join('')}</ul>`;
    await frame();
    box.scrollTop = 400;
    await frame();
    await frame();
    const row = box.querySelector('#pin20');
    const before = row.getBoundingClientRect().top;
    expect(box.scrollTop > 0, `${ON}: PIN: CONTROL, the plain list scrolls`).to.equal(true);
    box.querySelector('ul').insertAdjacentHTML('afterbegin', ROW('pin-new'));
    await frame();
    await frame();
    const moved = row.getBoundingClientRect().top - before;
    box.remove();
    if (ENGINE.name !== 'WebKit') expect(Math.abs(moved) < 2, `${ON}: PIN: the plain list keeps the place, moved ${moved}px`).to.equal(true);
    return moved;
  };

  /**
   * Held to what was measured. WebKit 27 on macOS and on Windows: the popup jumps as a plain painted list does (Windows,
   * 3 runs of 3: the popup 41px, the plain list 25px). On Linux, in CI, a plain list jumped but the popup kept the place
   * (1 run). Chromium and Firefox keep it, as their plain list does (the pin asserts it); on WebKit the pin is printed.
   */
  const JUMPS = ENGINE.name === 'WebKit' && !navigator.platform.startsWith('Linux');
  it("a row put first moves what is being read as it does in a plain list, once the popup is painted (WebKit jumps, but on Linux; elsewhere it keeps the place)", async () => {
    const plain = await plainMoves();
    const p = await mount(INBOX(Array.from({ length: 60 }, (_, at) => ROW(`n${at}`)).join('')));
    await press(p.trigger);
    await opened(p);
    /** A reader reads a painted list: the row arrives after the fade, never before it. */
    await until(() => getComputedStyle(p.popup).opacity === '1', `${ON}: faded in`, 2000);
    p.popup.scrollTop = 400;
    await frame();
    await frame();
    const before = p.$('#n20').getBoundingClientRect().top;
    expect(p.popup.scrollTop > 0, `${ON}: CONTROL, the list scrolls`).to.equal(true);
    p.$('ul').insertAdjacentHTML('afterbegin', ROW('new'));
    await frame();
    await frame();
    const moved = p.$('#n20').getBoundingClientRect().top - before;
    /** Kept: within 2px. Not kept (the README says the list jumps there): moved by the new row, more than 2px down. */
    if (JUMPS) expect(moved > 2, `${ON}: moved ${moved}px, where a plain list moved ${plain}px`).to.equal(true);
    else expect(Math.abs(moved) < 2, `${ON}: moved ${moved}px, where a plain list moved ${plain}px`).to.equal(true);
  });

  it('a page rule of one element wins over the look, the look can be dropped, and a press has 24px (CONTROL: it was there)', async () => {
    const p = await mount(`<div style="font-size:8px">${INBOX()}</div>`);
    await press(p.trigger);
    await opened(p);
    for (const node of [p.all, p.read('a')]) {
      const box = node.getBoundingClientRect();
      expect(Math.min(box.width, box.height) >= 23.99, `${ON}: ${box.width}x${box.height}`).to.equal(true);
    }
    const page = document.head.appendChild(document.createElement('style'));
    made.push(page);
    expect(getComputedStyle(p.all).borderTopWidth, `${ON}: CONTROL`).to.equal('1px');
    page.textContent = 'button{border:5px solid red}';
    expect(getComputedStyle(p.all).borderTopWidth, ON).to.equal('5px');
    page.textContent = '';
    const bar = () => getComputedStyle(p.$('#a')).borderInlineStartWidth;
    expect(bar(), `${ON}: CONTROL`).to.equal('3px');
    p.host.setAttribute('data-vera-look', 'none');
    expect(bar(), ON).to.equal('0px');
    expect(getComputedStyle(p.popup).position, `${ON}: the placement stays`).to.equal('fixed');
    p.popup.hidePopover();
    expect(display(p.popup), `${ON}: still a closed popover`).to.equal('none');
  });

  it('unread stands out in the look: its bar and its bold link, and the read row has neither', async () => {
    const p = await mount(INBOX());
    const look = (name) => [getComputedStyle(p.$(`#${name}`)).borderInlineStartColor, getComputedStyle(p.link(name)).fontWeight];
    expect(look('a')[0], ON).to.not.equal(look('c')[0]);
    expect(look('a')[1], ON).to.equal('700');
    expect(look('c')[1], ON).to.not.equal('700');
  });

  it('in forced colors an unread row still stands out (CONTROL: an engine that has them)', async () => {
    await emulateMedia({ forcedColors: 'active' });
    if (!matchMedia('(forced-colors:active)').matches) {
      expect(ENGINE.name, `${ON}: CONTROL, only WebKit has none`).to.equal('WebKit');
      return;
    }
    const p = await mount(INBOX());
    const bar = (name) => getComputedStyle(p.$(`#${name}`)).borderInlineStartColor;
    expect(bar('a'), ON).to.not.equal(bar('c'));
  });

  it('in a shadow root: opens, focuses, marks, and has its look', async () => {
    const p = await mount(INBOX(), true);
    await press(p.trigger);
    await opened(p);
    expect(getComputedStyle(p.$('#a')).borderInlineStartWidth, ON).to.equal('3px');
    await press(p.read('a'));
    await until(() => !p.unread('a'), `${ON}: read`, 2000);
    expect(p.active() === p.link('a'), ON).to.equal(true);
    expect(p.count(), ON).to.deep.equal(['1', '1 unread']);
  });

  it('in a modal dialog Escape closes the popover, not the dialog (CONTROL: the next one does)', async () => {
    const p = await mount(`<dialog aria-label="Account">${INBOX()}</dialog>`);
    const dialog = p.$('dialog');
    dialog.showModal();
    await frame();
    await press(p.trigger);
    await opened(p);
    await sendKeys({ press: 'Escape' });
    await closed(p);
    expect(dialog.open, ON).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, `${ON}: CONTROL`, 2000);
  });

  it('axe finds nothing, closed, open or empty (CONTROL: it reports the trigger with no name)', async () => {
    const p = await mount(`<main>${INBOX()}</main>`);
    /** What axe found, with each node it found it on and why, so a red says which element and by how much. */
    let said = '';
    const faults = async () => {
      const { violations } = await globalThis.axe.run(p.$('main'), { resultTypes: ['violations'] });
      said = violations.map((found) => `${found.id}: ${found.nodes.map((node) => `${node.target.join(' ')} (${node.any.map((check) => check.message).join('; ')})`).join(', ')}`).join(' | ');
      return violations.map((found) => found.id);
    };
    expect(await faults(), `${ON}: ${said}`).to.deep.equal([]);
    await press(p.trigger);
    await opened(p);
    /**
     * Faded in: no animation left and the opacity at 1, both. The opacity alone is not enough in Firefox, where a popover with
     * position-try fallbacks reads 1 all through its fade, and a size change in the fade (the list emptied below) leaves the
     * value it reports stuck partway (0.08 to 0.17 half a second later) while the popup is painted whole; axe then measures
     * the text through that opacity. Open has flushed the style, so the fade is among the animations by now.
     */
    await until(() => p.popup.getAnimations().length === 0 && getComputedStyle(p.popup).opacity === '1', `${ON}: faded in`, 2000);
    expect(await faults(), `${ON}: open: ${said}`).to.deep.equal([]);
    p.$('ul').replaceChildren();
    await until(() => display(p.part('empty')) !== 'none', `${ON}: the empty part shows`, 2000);
    /**
     * What the popup was doing when axe read it, so a red says whether a reported opacity was stuck: Firefox once measured
     * the empty text at #8e8e97, the muted token (#5f5f6b) at 0.71 opacity over white, with the list emptied in the fade.
     */
    const fading = () =>
      `opacity ${getComputedStyle(p.popup).opacity}, running ${p.popup.getAnimations({ subtree: true }).map((each) => `${each.constructor.name}:${each.transitionProperty ?? each.animationName}:${each.playState}`).join(',') || 'none'}, open ${p.popup.matches(':popover-open')}`;
    const before = fading();
    const empty = await faults();
    expect(empty, `${ON}: empty: ${said} (the popup before axe: ${before}; after: ${fading()})`).to.deep.equal([]);
    p.trigger.replaceChildren();
    expect(await faults(), `${ON}: CONTROL`).to.include('button-name');
  });

  it('the last row that shows has no line under it, also when one after it is hidden (CONTROL: before, it has one)', async () => {
    const p = await mount(INBOX());
    const line = (name) => getComputedStyle(p.$(`#${name}`)).borderBlockEndWidth;
    expect([line('b'), line('c')], `${ON}: CONTROL`).to.deep.equal(['1px', '0px']);
    p.$('#c').hidden = true;
    expect(line('b'), ON).to.equal('0px');
  });

  it('what is hidden is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
    const p = await mount(INBOX());
    for (const node of [p.host, p.trigger, p.part('count')]) {
      expect(display(node), `${ON}: CONTROL`).to.not.equal('none');
      node.hidden = true;
      expect(display(node), ON).to.equal('none');
      node.hidden = false;
    }
  });
});

it('an empty list has no margin of the browser\'s, written with a line break in it or not (CONTROL: another list of the page\'s in the popup keeps its own)', async () => {
  const c = await mount(INBOX('\n        '));
  c.trigger.click();
  await until(() => c.popup.matches(':popover-open'), `${ON}: open`, 2000);
  const list = c.$('ul');
  const spaces = (node) => [getComputedStyle(node).marginTop, getComputedStyle(node).paddingLeft];
  expect(spaces(list), `${ON}: a line break`).to.deep.equal(['0px', '0px']);
  list.textContent = '';
  expect(spaces(list), `${ON}: nothing`).to.deep.equal(['0px', '0px']);
  list.insertAdjacentHTML('afterend', '<ul id="own"><li>Settings</li></ul>');
  expect(spaces(c.$('#own')), `${ON}: CONTROL`).to.not.deep.equal(['0px', '0px']);
});
