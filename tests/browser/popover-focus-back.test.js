/**
 * **The focus goes back as a popover closes, in a document and in a shadow root.** The platform does it, but for Chromium in a shadow root
 * (docs/BROWSER-LEDGER.md), where `focusBack` does: the menu, the popover and the notification center. A plain popover beside them says what the engine does
 * alone, so that the day Chromium mends it is seen.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/menu';
import '@vera-components/notification-center';
import { adopt } from '@vera-components/popover';
import { ENGINE, ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer]);
const KINDS = {
  'a menu': '<vera-menu><button id="opener" slot="trigger">File</button><div slot="menu"><button value="new">New</button><button value="old">Old</button></div></vera-menu>',
  'a popover': '<button id="opener" popovertarget="pop">Filters</button><div id="pop" popover data-vera-popover aria-label="Filters"><button>Done</button></div>',
  'a notification center':
    '<vera-notification-center><button id="opener" type="button" data-vera-part="trigger" popovertarget="pop">Notifications</button><div id="pop" data-vera-part="popup" popover aria-label="Notifications"><ul><li data-unread><a href="#one">One</a></li></ul></div></vera-notification-center>',
};
const PLAIN = '<button id="opener" popovertarget="pop">Plain</button><div id="pop" popover><button>Done</button></div>';
let holder;
afterEach(() => holder.remove());
/** What stands in the page beside it: a field a press can go to. */
const mount = async (markup, shadow) => {
  holder = document.body.appendChild(document.createElement('div'));
  const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
  if (shadow) adopt(root);
  const box = root.appendChild(document.createElement('div'));
  box.innerHTML = `${markup}<p style="margin-block-start:300px"><input id="field" aria-label="Field"></p>`;
  await frames(3);
  return box;
};
const focused = () => {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
};
/** Open, with the focus on a control in it, by the keys. */
const open = async (box) => {
  box.querySelector('#opener').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => box.querySelector(':popover-open') !== null, `${ON}: open`, 2000);
  await frames(3);
  const popup = box.querySelector(':popover-open');
  if (!popup.contains(focused())) popup.querySelector('button, a').focus();
  expect(popup.contains(focused()), `${ON}: CONTROL, the focus is inside`).to.equal(true);
  return popup;
};
/** The focus reaches its place in a task of its own after the close. The two frames are for what would take it away again. */
const comesTo = async (id, what) => {
  await until(() => focused()?.id === id, () => `${ON}: ${what}: the focus on #${id}, and it is on ${focused()?.id || focused()?.localName}`, 2000);
  await frames(2);
};
const closed = (box) => until(() => box.querySelector(':popover-open') === null, `${ON}: closed`, 2000);

for (const [name, markup] of Object.entries(KINDS))
  for (const shadow of [false, true]) {
    const where = shadow ? 'a shadow root' : 'a document';
    it(`${name} in ${where}: after Escape, and after hidePopover(), the button has the focus`, async () => {
      const box = await mount(markup, shadow);
      for (const by of ['Escape', 'hidePopover()']) {
        const popup = await open(box);
        if (by === 'Escape') await sendKeys({ press: 'Escape' });
        else popup.hidePopover();
        await closed(box);
        await comesTo('opener', by);
        expect(focused()?.id, `${ON}: ${by}`).to.equal('opener');
      }
    });

    it(`${name} in ${where}: a press on a field of the page closes it, and the field keeps the focus`, async () => {
      const box = await mount(markup, shadow);
      await open(box);
      const { left, top, width, height } = box.querySelector('#field').getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
      await closed(box);
      await comesTo('field', 'a press on it');
      expect(focused()?.id, ON).to.equal('field');
    });
  }

for (const [name, markup] of Object.entries(KINDS))
  for (const type of ['beforetoggle', 'toggle'])
    it(`${name} in a shadow root: where a listener of the page moves the focus at the closing ${type}, it stays there`, async () => {
      const box = await mount(markup, true);
      const popup = await open(box);
      let moved = 0;
      popup.addEventListener(type, (event) => {
        if (event.newState !== 'closed') return;
        moved++;
        box.querySelector('#field').focus();
      });
      await sendKeys({ press: 'Escape' });
      await closed(box);
      await until(() => moved === 1, `${ON}: CONTROL, it was heard`, 2000);
      await frames(2);
      expect(focused()?.id, ON).to.equal('field');
    });

it('a closed popover holds nothing: neither closed with the focus inside, nor after a press elsewhere (CONTROL: an open one holds the button)', async () => {
  const box = await mount(KINDS['a popover'], true);
  const holds = () => Object.getOwnPropertyNames(box.querySelector('#pop')).filter((name) => box.querySelector('#pop')[name] === box.querySelector('#opener'));
  for (const by of ['Escape', 'a press']) {
    await open(box);
    expect(holds(), `${ON}: CONTROL`).to.have.length(1);
    if (by === 'Escape') await sendKeys({ press: 'Escape' });
    else {
      const { left, top } = box.querySelector('#field').getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(left + 5), Math.round(top + 5)] });
    }
    await closed(box);
    expect(holds(), `${ON}: ${by}`).to.deep.equal([]);
  }
});

it('what the page slots into a popover of a shadow root is inside it too', async () => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = '<button id="slotted">Done</button>';
  const root = holder.attachShadow({ mode: 'open' });
  adopt(root);
  root.innerHTML = '<button id="opener" popovertarget="pop">Filters</button><div id="pop" popover data-vera-popover aria-label="Filters"><slot></slot></div>';
  root.querySelector('#opener').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => root.querySelector(':popover-open') !== null, `${ON}: open`, 2000);
  holder.querySelector('#slotted').focus();
  expect(focused()?.id, `${ON}: CONTROL`).to.equal('slotted');
  await sendKeys({ press: 'Escape' });
  await until(() => root.querySelector(':popover-open') === null, `${ON}: closed`, 2000);
  await comesTo('opener', 'Escape');
  expect(focused()?.id, ON).to.equal('opener');
});

it('CONTROL: a plain popover, which nobody helps: in a document the focus goes back, and in a shadow root on Chromium it does not', async () => {
  for (const shadow of [false, true]) {
    const box = await mount(PLAIN, shadow);
    await open(box);
    await sendKeys({ press: 'Escape' });
    await closed(box);
    const lost = shadow && ENGINE.name === 'Chromium';
    if (lost) await frames(2);
    else await comesTo('opener', 'a plain one');
    expect(focused()?.id === 'opener', `${ON}: ${shadow ? 'in a shadow root' : 'in a document'}. Where this changes, the ledger entry and focusBack's note change with it`).to.equal(!lost);
    holder.remove();
  }
});
