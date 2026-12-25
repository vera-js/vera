/**
 * **The plain dialog that asks (`@vera-components/dialog/plain-ask`), and an engine with no invokers.** The invokers are read once, at the import, so they are taken away
 * before it: a button's `command` is then ours to answer. What a try to leave is, by each door, is held for the tag by `dialog-ask-rows.js`: the same code hears it.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { ON } from './engine.js';
import { until } from './until.js';

const had = 'commandForElement' in HTMLButtonElement.prototype;
delete HTMLButtonElement.prototype.commandForElement;
await import('../../packages/components/dialog/dist/development/vera-dialog-plain-ask.js');

const mount = (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  return wrap;
};
const frames = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
afterEach(() => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

it('each Escape and each press outside asks; a no keeps it open, and a yes closes it', async () => {
  const wrap = mount('<dialog data-vera-dialog data-vera-dismiss="ask" aria-label="Edit"><button>x</button></dialog>');
  const dialog = wrap.firstElementChild;
  let asked = 0, yes = false;
  dialog.addEventListener('cancel', (event) => {
    asked++;
    if (!yes) event.preventDefault();
  });
  dialog.showModal();
  await until(() => dialog.getAttribute('closedby') === 'none', `${ON}: armed`, 4000);
  for (let time = 1; time <= 3; time++) {
    await sendKeys({ press: 'Escape' });
    await until(() => asked === time, `${ON}: try ${time}`, 4000);
    await frames();
  }
  await sendMouse({ type: 'click', position: [3, 3] });
  await until(() => asked === 4, `${ON}: a press outside`, 4000);
  expect(dialog.matches(':modal'), ON).to.equal(true);
  yes = true;
  await sendKeys({ press: 'Escape' });
  await until(() => !dialog.open, `${ON}: a yes`, 4000);
  await until(() => !dialog.hasAttribute('closedby'), `${ON}: given back`, 4000);
});

it('with no invokers a button shows it as a modal, closes it and asks it to close, in a form too (CONTROL: a press the page refuses does nothing)', async () => {
  expect('commandForElement' in HTMLButtonElement.prototype, `${ON}: CONTROL, taken away of ${had}`).to.equal(false);
  const wrap = mount('<form><button commandfor="old" command="show-modal">Open</button></form><dialog id="old" data-vera-dialog aria-label="Old"><button commandfor="old" command="close">Close</button><button commandfor="old" command="request-close">Leave</button></dialog>');
  const [open, close, leave] = wrap.querySelectorAll('button'), dialog = wrap.querySelector('dialog');
  let sent = 0;
  wrap.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  const refuse = (event) => event.preventDefault();
  open.addEventListener('click', refuse);
  open.click();
  await frames();
  expect(dialog.open, `${ON}: CONTROL`).to.equal(false);
  open.removeEventListener('click', refuse);
  open.click();
  await until(() => dialog.matches(':modal'), `${ON}: open`, 4000);
  close.click();
  await until(() => !dialog.open, `${ON}: closed`, 4000);
  open.click();
  await until(() => dialog.matches(':modal'), `${ON}: open again`, 4000);
  const hold = (event) => event.preventDefault();
  dialog.addEventListener('cancel', hold);
  leave.click();
  await frames();
  expect(dialog.open, `${ON}: asked, and refused`).to.equal(true);
  dialog.removeEventListener('cancel', hold);
  leave.click();
  await until(() => !dialog.open, `${ON}: asked`, 4000);
  expect(sent, `${ON}: the form was not sent`).to.equal(0);
});
