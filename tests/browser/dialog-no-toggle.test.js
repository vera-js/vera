/**
 * **<vera-dialog> in an engine whose `<dialog>` fires no `beforetoggle` and no `toggle`** (before Chromium 132, Firefox 133 and Safari 26), nor has the
 * invokers and `closedby`: the platform's events for a dialog are taken away in the capture phase, before anything hears them. What the element says itself
 * is not trusted, and is let through.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);
let taken = 0;
for (const type of ['beforetoggle', 'toggle'])
  addEventListener(type, (event) => {
    if (!event.isTrusted || event.target.localName !== 'dialog') return;
    taken++;
    event.stopImmediatePropagation();
  }, true);
delete HTMLButtonElement.prototype.commandForElement;
delete HTMLDialogElement.prototype.closedBy;
await import('../../packages/components/dialog/dist/development/vera-dialog-ask.js');

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (attributes = '') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<vera-dialog ${attributes}><button slot="trigger">Open</button><dialog><h2>Title</h2><form method="dialog"><button autofocus>Close</button></form></dialog></vera-dialog>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  const el = holder.firstElementChild;
  const dialog = el.querySelector('dialog');
  const said = [];
  for (const type of ['beforetoggle', 'toggle']) dialog.addEventListener(type, ({ oldState, newState }) => said.push(`${type} ${oldState} ${newState}`));
  return { el, dialog, said, trigger: el.querySelector('button') };
};
const locked = () => document.documentElement.hasAttribute('data-vera-locked');

for (const by of ['its trigger', "the host's open"])
  it(`opened by ${by}: the host has open, the page is locked, each event is said once, and open taken off closes it`, async () => {
    const { el, dialog, said, trigger } = await mount();
    const before = taken;
    for (let i = 1; i <= 2; i++) {
      if (by === 'its trigger') trigger.click();
      else el.setAttribute('open', '');
      await until(() => dialog.matches(':modal') && el.hasAttribute('open') && said.length === i * 3 - 1, `${ON}: open, time ${i}`, 2000);
      await frame();
      expect([locked(), said.slice(-2)], ON).to.deep.equal([true, ['beforetoggle closed open', 'toggle closed open']]);
      el.removeAttribute('open');
      await until(() => !dialog.open && !locked() && said.length === i * 3, `${ON}: closed, time ${i}`, 2000);
      expect(said.at(-1), ON).to.equal('toggle open closed');
    }
    expect(taken - before, `${ON}: CONTROL: the platform's own were taken away`).to.be.at.least(4);
  });

it('a form and Escape close it, and the host\'s open goes', async () => {
  const { el, dialog, trigger } = await mount();
  for (const close of [() => dialog.querySelector('button').click(), () => sendKeys({ press: 'Escape' })]) {
    trigger.click();
    await until(() => dialog.open && el.hasAttribute('open'), `${ON}: open`, 2000);
    await close();
    await until(() => !dialog.open && !el.hasAttribute('open') && !locked(), `${ON}: closed by ${close}`, 2000);
  }
});

it('dismiss="none" holds against Escape, twice too', async () => {
  const { el, dialog, trigger } = await mount('dismiss="none"');
  trigger.click();
  await until(() => dialog.open && el.hasAttribute('open'), `${ON}: open`, 2000);
  for (let i = 0; i < 3; i++) await sendKeys({ press: 'Escape' });
  await frame();
  expect(dialog.matches(':modal'), ON).to.equal(true);
});

it('dismiss="ask" asks at each Escape', async () => {
  const { el, dialog, trigger } = await mount('dismiss="ask"');
  let asked = 0;
  dialog.addEventListener('cancel', (event) => {
    asked++;
    event.preventDefault();
  });
  trigger.click();
  await until(() => dialog.open && el.hasAttribute('open'), `${ON}: open`, 2000);
  await frame();
  for (let i = 1; i <= 3; i++) {
    await sendKeys({ press: 'Escape' });
    await until(() => asked >= i, `${ON}: try ${i}`, 2000);
    await frame();
    expect([asked, dialog.open], ON).to.deep.equal([i, true]);
  }
});
