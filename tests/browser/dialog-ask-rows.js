/**
 * **<vera-dialog dismiss="ask"> in real engines, through the `./ask` entry**: the rows, for three files, each its own page. What the entry rests on is read
 * once, at an opening or an import, so each file takes its part of the platform away before it imports the entry: nothing
 * (dialog-ask), `CloseWatcher` (dialog-ask-no-watcher), `closedby` (dialog-ask-no-closedby: Chromium 132 and 133 have the one without the other; the entry then writes no `closedby`, so the platform's own part for the dialog is alive).
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { ON } from './engine.js';
import { until } from './until.js';

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const FORM =
  '<button slot="trigger">Edit</button><dialog><h2>Edit profile</h2><form method="dialog"><input name="n" autofocus>' +
  '<button value="cancel" formnovalidate>Cancel</button><button value="save">Save</button></form></dialog>';

let made = [];
afterEach(() => {
  for (const node of made) node.remove();
  made = [];
});
const mount = async (inner = FORM, attributes = '', tag = 'vera-dialog') => {
  const holder = document.createElement('div');
  holder.innerHTML = `<button class="before">before</button><${tag} ${attributes}>${inner}</${tag}>`;
  document.body.append(holder);
  made.push(holder);
  await frame();
  return holder.querySelector(tag);
};
const dialogOf = (el) => el.querySelector(':scope > dialog');
const modal = (el) => dialogOf(el).matches(':modal');
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};

export const rows = (without) =>
  describe(`dismiss="ask"${without && `, in an engine with no ${without}`}`, () => {
    /** Opened by the page with no press before it, as after a load. `answer` is told of each try, and true lets it close. */
    const opened = async (attributes, answer = () => false, inner = FORM) => {
      const el = await mount(inner, attributes);
      const asked = [];
      dialogOf(el).addEventListener('cancel', (event) => {
        if (event.target !== dialogOf(el)) return;
        asked.push(event.cancelable);
        if (!answer(asked.length)) event.preventDefault();
      });
      el.setAttribute('open', '');
      await until(() => modal(el), 'it is open', 2000);
      await frame();
      if (attributes !== '') expect(dialogOf(el).getAttribute('closedby'), `${ON}: CONTROL: what the platform is told`).to.equal(without === 'closedby' ? null : 'none');
      return { el, asked, dialog: dialogOf(el) };
    };

    it('Escape asks each time and a no keeps it open, with no press on the page before; a yes closes it (CONTROL: without it a second Escape closes)', async () => {
      const { el, asked, dialog } = await opened('dismiss="ask"', (time) => time === 6);
      for (let i = 1; i <= 5; i++) {
        await sendKeys({ press: 'Escape' });
        await until(() => asked.length >= i, `${ON}: try ${i}`, 2000);
        await frame();
        expect([asked.length, dialog.open, modal(el), el.hasAttribute('open')], `${ON}: try ${i}`).to.deep.equal([i, true, true, true]);
      }
      expect(asked, `${ON}: each may be canceled`).to.deep.equal(Array(5).fill(true));
      await sendKeys({ press: 'Escape' });
      await until(() => !dialog.open && !el.hasAttribute('open'), `${ON}: a yes`, 2000);
      /** Open again, it asks again, once a try. */
      el.setAttribute('open', '');
      await until(() => modal(el), 'open again', 2000);
      await frame();
      await sendKeys({ press: 'Escape' });
      await until(() => asked.length >= 7, `${ON}: again`, 2000);
      await frame();
      expect([asked.length, dialog.open], ON).to.deep.equal([7, true]);
      el.remove();

      const plain = await opened('');
      await sendKeys({ press: 'Escape' });
      await sendKeys({ press: 'Escape' });
      await until(() => !plain.dialog.open, `${ON}: CONTROL`, 2000);
    });

    it('a press outside asks by both its ends, and one from inside does not', async () => {
      const { asked, dialog } = await opened('dismiss="ask"');
      const box = dialog.getBoundingClientRect();
      const middle = [Math.round(box.left + box.width / 2), Math.round(box.top + 4)];
      for (let i = 1; i <= 2; i++) {
        await sendMouse({ type: 'click', position: [5, 5] });
        expect([asked.length, dialog.open], `${ON}: press ${i}`).to.deep.equal([i, true]);
      }
      await sendMouse({ type: 'move', position: middle });
      await sendMouse({ type: 'down' });
      await sendMouse({ type: 'move', position: [5, 5] });
      await sendMouse({ type: 'up' });
      await sendMouse({ type: 'click', position: middle });
      expect(asked.length, `${ON}: from inside, and inside`).to.equal(2);
    });

    it('an alert dialog is asked by a press outside and by each Escape, and stays; a yes closes it (CONTROL: without it a press outside asks nothing)', async () => {
      const ALERT = '<dialog role="alertdialog" aria-label="A" aria-description="b"><button autofocus>No</button></dialog>';
      const { el, asked, dialog } = await opened('dismiss="ask"', (time) => time === 5, ALERT);
      const tries = [
        ['a press outside', () => sendMouse({ type: 'click', position: [5, 5] })],
        ['Escape', () => sendKeys({ press: 'Escape' })],
        ['Escape again', () => sendKeys({ press: 'Escape' })],
        ['a press outside again', () => sendMouse({ type: 'click', position: [5, 5] })],
      ];
      for (const [at, [by, leave]] of tries.entries()) {
        await leave();
        await until(() => asked.length > at, `${ON}: asked by ${by}`, 2000);
        await frame();
        expect([asked.length, dialog.open, modal(el), el.hasAttribute('open')], `${ON}: ${by}`).to.deep.equal([at + 1, true, true, true]);
      }
      await sendMouse({ type: 'click', position: [5, 5] });
      await until(() => !dialog.open && !el.hasAttribute('open'), `${ON}: a yes`, 2000);
      el.remove();

      const plain = await opened('', () => true, ALERT);
      await sendMouse({ type: 'click', position: [5, 5] });
      await frame();
      await frame();
      expect([plain.asked.length, plain.dialog.open], `${ON}: CONTROL`).to.deep.equal([0, true]);
    });

    it('a popover open in it, and a dialog over it, take the key first; what the page closes is not asked about', async () => {
      const { el, asked, dialog } = await opened('dismiss="ask"', () => false, '<dialog aria-label="D"><button autofocus popovertarget="ask-pop">Menu</button><div popover id="ask-pop">x</div><dialog aria-label="Sure"><button>Yes</button></dialog></dialog>');
      const popover = dialog.querySelector('#ask-pop');
      dialog.querySelector('button').click();
      await until(() => popover.matches(':popover-open'), 'the popover', 2000);
      await sendKeys({ press: 'Escape' });
      await until(() => !popover.matches(':popover-open'), `${ON}: the popover closed`, 2000);
      const before = asked.length;
      const inner = dialog.querySelector('dialog');
      /** With a press before it: two dialogs opened with none at all are closed by one key, by the platform's rule. */
      await sendMouse({ type: 'click', position: center(dialog.querySelector('button')) });
      popover.hidePopover();
      inner.showModal();
      await frame();
      await sendKeys({ press: 'Escape' });
      await until(() => !inner.open, `${ON}: the one over it closed`, 2000);
      expect([before, asked.length, dialog.open], `${ON}: neither was a try`).to.deep.equal([0, 0, true]);
      await sendKeys({ press: 'Escape' });
      await until(() => asked.length === 1, `${ON}: then its own`, 2000);
      dialog.close();
      await until(() => !el.hasAttribute('open'), `${ON}: the page closed it`, 2000);
      await sendKeys({ press: 'Escape' });
      expect(asked.length, `${ON}: and nothing is asked of a closed one`).to.equal(1);
    });

    /**
     * With none, and no `closedby` to tell the platform to leave the dialog alone, the two are one group to it, and one key closes both (Chromium 126 to 133): nothing here can
     * stop that, and the README says so. So there the rows have a press.
     */
    for (const pressed of without === 'closedby' ? [true] : [true, false])
      for (const by of ['showModal()', 'confirm()'])
        it(`a question the page opens as it is asked, by ${by}, ${pressed ? 'with a press on the page between' : 'with none'}: Escape closes it alone, asked once for each try`, async () => {
          const { confirm } = await import('../../packages/components/dialog/dist/development/vera-dialog-confirm.js');
          const made = await opened('dismiss="ask"', () => false, '<dialog aria-label="D"><button autofocus>Stay</button><dialog aria-label="Sure"><button>Leave</button></dialog></dialog>');
          const { el, asked, dialog } = made;
          const own = dialog.querySelector('dialog');
          let question = null;
          dialog.addEventListener('cancel', (event) => {
            if (event.target !== dialog) return;
            if (by === 'confirm()') confirm({ title: 'Leave?' });
            else own.showModal();
          });
          const shown = () => (question = by === 'confirm()' ? [...document.querySelectorAll('dialog:modal')].find((each) => each !== dialog) : own.open ? own : undefined) !== undefined;
          for (let i = 1; i <= 3; i++) {
            if (pressed) await sendMouse({ type: 'click', position: center(dialog.querySelector('button')) });
            await sendKeys({ press: 'Escape' });
            await until(() => asked.length === i && shown(), `${ON}: question ${i}`, 2000);
            await frame();
            if (pressed) await sendMouse({ type: 'click', position: [Math.round(question.getBoundingClientRect().left + 4), Math.round(question.getBoundingClientRect().top + 4)] });
            await sendKeys({ press: 'Escape' });
            await until(() => !shown(), `${ON}: question ${i} closed`, 2000);
            await frame();
            await frame();
            expect([asked.length, shown(), dialog.open, modal(el)], `${ON}: after question ${i}`).to.deep.equal([i, false, true, true]);
          }
        });
  });
