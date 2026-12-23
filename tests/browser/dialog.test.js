/**
 * **<vera-dialog> in real engines**: opening by the trigger and by the platform's invokers (with no script at all, too),
 * the host's `open` both ways, every user close going through a cancelable `cancel`, a form's `returnValue`, light
 * dismiss by the press-and-release rule (and never for an alertdialog), focus back to the trigger when the opener is gone,
 * and the page not scrolling while open. jsdom has no `showModal`, so these are the engines' rows.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse, setViewport } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/dialog';
/** The element entry is its own bundle carrying its own copy of the setup, so it stands in for a second copy of the package. */
import { defineAs } from '@vera-components/dialog/element';
import '@vera-components/resizer';
import { until } from './until.js';
import { ON } from './engine.js';

wire([renderer, styles]);

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const INVOKERS = 'commandForElement' in HTMLButtonElement.prototype;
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
/** The tag of the element's own copy, made while the engine says that it has no `closedby`. */
const withoutClosedby = async () => {
  const tag = 'x-dialog-no-closedby';
  if (customElements.get(tag) !== undefined) return tag;
  const proto = HTMLDialogElement.prototype;
  const own = Object.getOwnPropertyDescriptor(proto, 'closedBy');
  delete proto.closedBy;
  try {
    (await import('../../packages/components/dialog/dist/development/vera-dialog-element.js?no-closedby')).defineAs(tag);
  } finally {
    if (own !== undefined) Object.defineProperty(proto, 'closedBy', own);
  }
  return tag;
};
const center = (node) => {
  const rect = node.getBoundingClientRect();
  return [Math.round(rect.left + rect.width / 2), Math.round(rect.top + rect.height / 2)];
};

it('with no script: a commandfor invoker opens the served dialog as a modal where the engine has invokers', async () => {
  const el = await mount('<button slot="trigger" commandfor="ns-d" command="show-modal">Open</button><dialog id="ns-d"><h2>Hi</h2></dialog>', '', 'x-dialog-unscripted');
  expect(customElements.get('x-dialog-unscripted'), 'no element is defined').to.equal(undefined);
  el.querySelector('button').click();
  await frame();
  expect(modal(el), `${ON}: ${INVOKERS ? 'the invoker opened it' : 'no invokers here: it stays closed'}`).to.equal(INVOKERS);
  if (INVOKERS) {
    await sendKeys({ press: 'Escape' });
    await until(() => !modal(el), 'Escape closed it', 2000);
  }
});

it('the trigger opens it as a modal with the autofocus field focused, and the host gains open', async () => {
  const el = await mount();
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el), `${ON}: open as a modal`, 2000);
  await until(() => el.hasAttribute('open'), `${ON}: the host reflects open`, 2000);
  expect(document.activeElement === dialogOf(el).querySelector('input'), `${ON}: autofocus decided the first focus`).to.equal(true);
});

it('a dialog that comes after its host opens by the trigger beside it and by the host\'s open, and closes with it', async () => {
  const el = await mount('');
  el.innerHTML = FORM;
  await until(() => dialogOf(el).getAttribute('data-vera-part') === 'dialog', `${ON}: served`, 2000);
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el) && el.hasAttribute('open'), `${ON}: the trigger opened it, and the host says so`, 2000);
  el.removeAttribute('open');
  await until(() => !dialogOf(el).open, `${ON}: the host closed it`, 2000);
  el.setAttribute('open', '');
  await until(() => modal(el), `${ON}: the host opened it`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(el).open && !el.hasAttribute('open'), `${ON}: Escape closed both`, 2000);
});

it('the host\'s open both ways: writing it opens and closes; Escape removes it and the dialog fires close', async () => {
  const el = await mount();
  const heard = [];
  dialogOf(el).addEventListener('cancel', () => heard.push('cancel'));
  dialogOf(el).addEventListener('close', () => heard.push('close'));
  el.setAttribute('open', '');
  await until(() => modal(el), `${ON}: open attribute opened it`, 2000);
  el.removeAttribute('open');
  await until(() => !dialogOf(el).open, `${ON}: removing it closed it`, 2000);
  el.setAttribute('open', '');
  await until(() => modal(el), 'open again', 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(el).open, `${ON}: Escape closed it`, 2000);
  await until(() => !el.hasAttribute('open'), `${ON}: and removed the host's open`, 2000);
  expect(heard.slice(-2), `${ON}: a cancel, then close`).to.deep.equal(['cancel', 'close']);
});

it('a form closes it with its returnValue, and the host\'s open goes', async () => {
  const el = await mount();
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  dialogOf(el).querySelector('button[value="save"]').click();
  await until(() => !dialogOf(el).open, `${ON}: the form closed it`, 2000);
  expect(dialogOf(el).returnValue).to.equal('save');
  await until(() => !el.hasAttribute('open'), `${ON}: the host's open went`, 2000);
});

it('dismiss="outside": a press and release outside close it through a cancelable cancel; a drag from inside does not', async () => {
  const el = await mount('<dialog><h2>Filters</h2><p style="block-size:120px">x</p></dialog>', 'dismiss="outside"');
  const heard = [];
  dialogOf(el).addEventListener('cancel', (event) => {
    heard.push('cancel');
    if (heard.length === 1) event.preventDefault();
  });
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  const box = dialogOf(el).getBoundingClientRect();
  const out = [Math.round(box.left / 2), Math.round(box.top / 2) + 2];
  const [ix, iy] = center(dialogOf(el));
  await sendMouse({ type: 'move', position: [ix, iy] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: out });
  await sendMouse({ type: 'up' });
  await frame();
  expect(modal(el), `${ON}: a drag from inside out does not close it`).to.equal(true);
  expect(heard, 'and asks nothing').to.deep.equal([]);
  await sendMouse({ type: 'click', position: out });
  await until(() => heard.length === 1, `${ON}: an outside press asked through cancel`, 2000);
  expect(modal(el), `${ON}: canceled, it stays open`).to.equal(true);
  await sendMouse({ type: 'click', position: out });
  await until(() => !dialogOf(el).open, `${ON}: the second outside press closed it`, 2000);
});

it('an alertdialog never closes on a press outside, even with dismiss="outside" (CONTROL: Escape still closes it)', async () => {
  const el = await mount('<dialog role="alertdialog"><h2>Delete?</h2><p data-vera-part="description">Gone.</p><button autofocus>Cancel</button></dialog>', 'dismiss="outside"');
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  const box = dialogOf(el).getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left / 2), Math.round(box.top / 2) + 2] });
  await frame();
  await frame();
  expect(modal(el), `${ON}: still open`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(el).open, `${ON}: CONTROL: Escape closed it`, 2000);
});

for (const has of [true, false])
  it(`dismiss="none"${has ? '' : ', in an engine with no closedby'}: Escape, twice too, and a press outside leave it open; the page, a form and an invoker close it, and with the attribute off Escape does (CONTROL: Escape closes one without it)`, async () => {
    const tag = has ? 'vera-dialog' : await withoutClosedby();
    const el = await mount(FORM, 'dismiss="none"', tag);
    const dialog = dialogOf(el);
    if (!has) expect(dialog.hasAttribute('closedby'), `${ON}: CONTROL: the platform is asked for nothing`).to.equal(false);
    const other = await mount(FORM, '', tag);
    const keys = [];
    const onKey = ({ key }) => keys.push(key);
    addEventListener('keydown', onKey);
    try {
      el.querySelector('[slot="trigger"]').click();
      await until(() => modal(el), 'it is open', 2000);
      for (let i = 0; i < 3; i++) await sendKeys({ press: 'Escape' });
      await sendMouse({ type: 'click', position: [5, 5] });
      for (let i = 0; i < 2; i++) await sendKeys({ press: 'Escape' });
      await frame();
      expect([modal(el), el.hasAttribute('open'), keys], ON).to.deep.equal([true, true, Array(5).fill('Escape')]);
      /** One over it closes by the key, and it stays. */
      other.setAttribute('open', '');
      await until(() => modal(other), 'the other is open over it', 2000);
      await sendKeys({ press: 'Escape' });
      await until(() => !dialogOf(other).open, `${ON}: CONTROL: Escape closed the one without it`, 2000);
      await sendKeys({ press: 'Escape' });
      await frame();
      expect(modal(el), `${ON}: under it`).to.equal(true);
      dialog.querySelector('[value="save"]').click();
      await until(() => !dialog.open && !el.hasAttribute('open'), `${ON}: its form closed it`, 2000);
      for (const close of [() => dialog.close(), () => el.removeAttribute('open'), ...(dialog.requestClose ? [() => dialog.requestClose()] : [])]) {
        el.setAttribute('open', '');
        await until(() => modal(el), 'open again', 2000);
        close();
        /** The host's `open` goes as the dialog tells of its close, a task later: written before that, it would be no change. */
        await until(() => !dialog.open && !el.hasAttribute('open'), `${ON}: ${close}`, 2000);
      }
      /** Asked for no longer: from the next opening on it closes as any other. */
      el.removeAttribute('dismiss');
      el.setAttribute('open', '');
      await until(() => modal(el), 'open with nothing asked', 2000);
      expect(dialog.hasAttribute('closedby'), `${ON}: the element's own is gone`).to.equal(false);
      await sendKeys({ press: 'Escape' });
      await until(() => !dialog.open, `${ON}: Escape closes it again`, 2000);
    } finally {
      removeEventListener('keydown', onKey);
    }
  });

/** The window has no CloseWatcher as the dialog opens, or the element's copy knows no `closedby`, as Chromium 126 to 133 have the one without the other. */
for (const without of ['', 'CloseWatcher', 'closedby'])
  describe(`dismiss="ask"${without && `, in an engine with no ${without}`}`, () => {
    const own = Object.getOwnPropertyDescriptor(window, 'CloseWatcher');
    beforeEach(() => {
      if (without === 'CloseWatcher') delete window.CloseWatcher;
    });
    afterEach(() => {
      if (own !== undefined) Object.defineProperty(window, 'CloseWatcher', own);
    });
    /** Opened by the page with no press before it, as after a load. `answer` is told of each try, and true lets it close. */
    const opened = async (attributes, answer = () => false, inner = FORM) => {
      const el = await mount(inner, attributes, without === 'closedby' ? await withoutClosedby() : undefined);
      const asked = [];
      dialogOf(el).addEventListener('cancel', (event) => {
        if (event.target !== dialogOf(el)) return;
        asked.push(event.cancelable);
        if (!answer(asked.length)) event.preventDefault();
      });
      el.setAttribute('open', '');
      await until(() => modal(el), 'it is open', 2000);
      await frame();
      return { el, asked, dialog: dialogOf(el) };
    };

    it('Escape asks each time and a no keeps it open, with no press on the page before; a yes closes it (CONTROL: without it the second Escape closes)', async () => {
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

    it('a press outside asks by both its ends, and one from inside does not; an alert dialog is asked by Escape alone', async () => {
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
      dialog.parentElement.remove();

      const alert = await opened('dismiss="ask"', () => false, '<dialog role="alertdialog" aria-label="A" aria-description="b"><button autofocus>No</button></dialog>');
      await sendMouse({ type: 'click', position: [5, 5] });
      expect([alert.asked.length, alert.dialog.open], ON).to.deep.equal([0, true]);
      await sendKeys({ press: 'Escape' });
      await until(() => alert.asked.length === 1, `${ON}: the alert dialog`, 2000);
      expect(alert.dialog.open, ON).to.equal(true);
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

    for (const pressed of [true, false])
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

it('dismiss="none" with no button in it: development says so once it opens (CONTROL: not with one)', async () => {
  const said = [];
  const { warn } = console;
  console.warn = (...args) => said.push(args.join(' '));
  try {
    for (const [inner, count] of [['<dialog aria-label="D"><button>Done</button></dialog>', 0], ['<dialog aria-label="D"><p>x</p></dialog>', 1]]) {
      const el = await mount(inner, 'dismiss="none" open');
      await until(() => modal(el), 'it is open', 2000);
      await until(() => said.length >= count, 'it is said', 2000);
      expect(said.filter((line) => line.includes('dialog-stays-no-button')), `${ON}: ${inner}`).to.have.length(count);
      el.remove();
    }
  } finally {
    console.warn = warn;
  }
});

it('focus goes back to the trigger when what opened it is gone (CONTROL: the platform returns it when it is not)', async () => {
  const el = await mount();
  const opener = document.createElement('button');
  opener.textContent = 'opener';
  el.parentElement.append(opener);
  opener.focus();
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(el).open, 'closed', 2000);
  expect(document.activeElement === opener, `${ON}: CONTROL: the platform returned focus to the opener`).to.equal(true);
  el.setAttribute('open', '');
  await until(() => modal(el), 'open again', 2000);
  opener.remove();
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(el).open, 'closed again', 2000);
  await until(() => document.activeElement === el.querySelector('[slot="trigger"]'), () => `${ON}: the trigger took focus (focus: ${document.activeElement?.localName})`, 2000);
});

/**
 * The page's scrollbar while locked: a page that scrolled keeps its scrollbar's room (`scrollbar-gutter: stable` on the
 * root), a page that did not gets no gutter, which would move its content. The runner draws overlay scrollbars, which
 * never shift anything, so the row reads the mechanism, which every engine answers: the root's mark and its computed
 * gutter. That a gutter keeps classic-scrollbar content still was measured headed on Chromium (the browser ledger).
 */
for (const tall of [false, true])
  it(`a ${tall ? 'scrolling' : 'short'} page ${tall ? 'keeps' : 'gets no'} scrollbar gutter while a dialog is open`, async () => {
    const page = document.createElement('div');
    page.style.blockSize = tall ? '3000px' : '0';
    document.body.append(page);
    made.push(page);
    const el = await mount();
    const root = document.documentElement;
    expect(getComputedStyle(root).scrollbarGutter, 'CONTROL: no gutter before it opens').to.equal('auto');
    /** The runner's bars take no room, so the window says they do where the page scrolls, as a classic one makes it. */
    const real = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    if (tall) Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => root.clientWidth + 15 });
    try {
      el.setAttribute('open', '');
      await until(() => modal(el), 'open', 2000);
    } finally {
      Object.defineProperty(window, 'innerWidth', real);
    }
    expect(root.hasAttribute('data-vera-scrolled'), `${ON}: the root's mark`).to.equal(tall);
    expect(getComputedStyle(root).scrollbarGutter, `${ON}: the root's gutter while open`).to.equal(tall ? 'stable' : 'auto');
    el.removeAttribute('open');
    await until(() => !dialogOf(el).open, 'closed', 2000);
    expect(getComputedStyle(root).scrollbarGutter, `${ON}: no gutter after it closes`).to.equal('auto');
  });

it('the page does not scroll while a dialog is open (CONTROL: it does again after)', async () => {
  const el = await mount();
  const html = document.documentElement;
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  expect(getComputedStyle(html).overflow, `${ON}: locked`).to.equal('hidden');
  el.removeAttribute('open');
  await until(() => !dialogOf(el).open, 'closed', 2000);
  await frame();
  expect(getComputedStyle(html).overflow, `${ON}: CONTROL: released`).to.not.equal('hidden');
});

const locked = () => document.documentElement.hasAttribute('data-vera-locked');

it('a dialog closing in the page leaves it locked under one still open in a shadow root (CONTROL: the last one unlocks it)', async () => {
  const outer = document.body.appendChild(document.createElement('div'));
  made.push(outer);
  const root = outer.attachShadow({ mode: 'open' });
  root.innerHTML = '<vera-dialog><dialog><h2>Under</h2><button>a</button></dialog></vera-dialog>';
  const el = await mount();
  root.querySelector('dialog').showModal();
  dialogOf(el).showModal();
  await frame();
  dialogOf(el).close();
  await frame();
  expect(root.querySelector('dialog').matches(':modal'), `${ON}: CONTROL, the other is open`).to.equal(true);
  expect(locked(), `${ON}: still locked`).to.equal(true);
  root.querySelector('dialog').close();
  await until(() => !locked(), `${ON}: CONTROL, the last one unlocks`, 2000);
});

it('a page rule that always shows the scrollbar does not undo the lock (CONTROL: it applies while nothing is open)', async () => {
  const rule = document.head.appendChild(document.createElement('style'));
  made.push(rule);
  rule.textContent = 'html{overflow-y:scroll}';
  const overflow = () => getComputedStyle(document.documentElement).overflowY;
  const el = await mount();
  expect(overflow(), `${ON}: CONTROL`).to.equal('scroll');
  /** Where the engine's bars take room. A page shorter than the window has one too under this rule. */
  const bar = innerWidth - document.documentElement.clientWidth;
  const width = document.body.getBoundingClientRect().width;
  dialogOf(el).showModal();
  expect(overflow(), ON).to.equal('hidden');
  expect(document.body.getBoundingClientRect().width, `${ON}: the page does not move (a bar of ${bar}px)`).to.equal(width);
  dialogOf(el).close();
  await until(() => overflow() === 'scroll', `${ON}: CONTROL, after`, 2000);
});

it('a dialog the page shows with show() stays as it is and locks nothing, and one whose opening it canceled leaves no lock (CONTROL: a modal locks)', async () => {
  const el = await mount();
  dialogOf(el).show();
  await frame();
  await frame();
  await until(() => !locked(), `${ON}: show(), no lock`, 2000);
  expect([dialogOf(el).open, modal(el), el.hasAttribute('open')], `${ON}: show()`).to.deep.equal([true, false, false]);
  dialogOf(el).close();
  await frame();
  dialogOf(el).addEventListener('beforetoggle', (event) => event.preventDefault(), { once: true });
  dialogOf(el).showModal();
  await frame();
  expect(dialogOf(el).open, `${ON}: canceled`).to.equal(false);
  await until(() => !locked(), `${ON}: canceled, no lock`, 2000);
  dialogOf(el).showModal();
  await frame();
  expect([modal(el), locked()], `${ON}: CONTROL`).to.deep.equal([true, true]);
});

it('a drawer comes from its own side in both directions (CONTROL: the two sides differ)', async () => {
  const side = async (dir, placement) => {
    const el = await mount(FORM, `dir="${dir}" placement="${placement}"`);
    return getComputedStyle(dialogOf(el)).translate;
  };
  const ltr = [await side('ltr', 'end'), await side('ltr', 'start')];
  expect(ltr, `${ON}: CONTROL`).to.deep.equal(['100%', '-100%']);
  expect([await side('rtl', 'end'), await side('rtl', 'start')], `${ON}: rtl`).to.deep.equal(['-100%', '100%']);
});

/** Where each drawer rests once open. `until` waits out the slide: a drawer still off its edge, or centered, never meets its line. */
const near = (a, b) => Math.abs(a - b) < 2;
const wide = (r) => near(r.left, 0) && near(r.right, innerWidth);
const high = (r) => near(r.top, 0) && near(r.bottom, innerHeight);
for (const [placement, dir, docked] of [
  ['end', 'ltr', (r) => high(r) && near(r.right, innerWidth) && r.left > 2],
  ['end', 'rtl', (r) => high(r) && near(r.left, 0) && r.right < innerWidth - 2],
  ['start', 'ltr', (r) => high(r) && near(r.left, 0) && r.right < innerWidth - 2],
  ['start', 'rtl', (r) => high(r) && near(r.right, innerWidth) && r.left > 2],
  ['top', 'ltr', (r) => wide(r) && near(r.top, 0) && r.bottom < innerHeight - 2],
  ['bottom', 'ltr', (r) => wide(r) && near(r.bottom, innerHeight) && r.top > 2],
])
  it(`placement="${placement}" ${dir}: open, it rests on its own edge`, async () => {
    const el = await mount(FORM, `dir="${dir}" placement="${placement}"`);
    el.querySelector('[slot="trigger"]').click();
    await until(() => modal(el), `${ON}: open`, 2000);
    await until(() => docked(dialogOf(el).getBoundingClientRect()), `${ON}: at its edge`, 2000);
  });

it('a top drawer comes from above and a bottom one from below (CONTROL: a centered dialog does not move)', async () => {
  const off = async (placement) => getComputedStyle(dialogOf(await mount(FORM, `placement="${placement}"`))).translate;
  expect([await off('top'), await off('bottom'), await off('')], ON).to.deep.equal(['0px -100%', '0px 100%', 'none']);
});

it('placement-narrow is the placement under 640 pixels, and placement at 640 and over, for an open one too; without it placement holds at both', async () => {
  const [width, height] = [innerWidth, innerHeight];
  /** Which edge a closed one is off, by its translate. */
  const off = (el) => getComputedStyle(dialogOf(el)).translate;
  const both = await mount(FORM, 'placement="end" placement-narrow="bottom"');
  const middle = await mount(FORM, 'placement="end" placement-narrow="center"');
  const one = await mount(FORM, 'placement="end"');
  const go = async (to, high = 600) => {
    await setViewport({ width: to, height: high });
    await until(() => innerWidth === to && innerHeight === high, `${ON}: ${to} wide`, 2000);
    /** WebKit 27 answers the new viewport, and matchMedia with it, up to a frame before getComputedStyle answers the new query. */
    await frame();
  };
  const read = async (to) => {
    await go(to);
    /** The slide to the other edge is a transition too. */
    const still = () => [both, middle, one].every((el) => dialogOf(el).getAnimations().length === 0);
    await until(still, `${ON}: at rest`, 2000);
    return [off(both), off(middle), off(one)];
  };
  try {
    expect(await read(640), `${ON}: 640`).to.deep.equal(['100%', '100%', '100%']);
    expect(await read(639), `${ON}: 639`).to.deep.equal(['0px 100%', 'none', '100%']);
    await go(640);
    both.querySelector('[slot="trigger"]').click();
    await until(() => modal(both) && high(dialogOf(both).getBoundingClientRect()), `${ON}: CONTROL, open at 640 it has the full height`, 2000);
    await go(639);
    await until(() => modal(both) && wide(dialogOf(both).getBoundingClientRect()) && near(dialogOf(both).getBoundingClientRect().bottom, innerHeight), `${ON}: narrowed while open, at the bottom`, 2000);
    expect(dialogOf(both).getBoundingClientRect().top, `${ON}: not full height, as an end drawer is`).to.be.above(2);
  } finally {
    await go(width, height);
  }
});

const HANDLED = '<button slot="trigger">Open</button><dialog aria-label="D" style="inline-size:300px;block-size:300px"><div data-vera-part="handle"></div><p>text</p><button>Close</button></dialog>';
/** Opened and at rest, its handle held and taken `dx`, `dy` in two moves, the button still down. */
const pull = async (el, dx, dy, on = '[data-vera-part="handle"]') => {
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el) && dialogOf(el).getAnimations().length === 0, `${ON}: open and at rest`, 2000);
  const was = dialogOf(el).getBoundingClientRect();
  const [x, y] = center(el.querySelector(on));
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [x + Math.round(dx / 2), y + Math.round(dy / 2)] });
  await sendMouse({ type: 'move', position: [x + dx, y + dy] });
  const is = dialogOf(el).getBoundingClientRect();
  /** A rounded -0 is not 0 to chai. */
  return [Math.round(is.left - was.left) + 0, Math.round(is.top - was.top) + 0];
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
for (const [placement, dir, dx, dy] of [
  ['end', 'ltr', 120, 0],
  ['end', 'rtl', -120, 0],
  ['start', 'ltr', -120, 0],
  ['start', 'rtl', 120, 0],
  ['top', 'ltr', 0, -120],
  ['bottom', 'ltr', 0, 120],
])
  it(`a ${placement} drawer, ${dir}: its handle takes it outward, and let go far out it closes with no inline style left`, async () => {
    const el = await mount(HANDLED, `dir="${dir}" placement="${placement}"`);
    /** A top drawer's handle is near the top edge, so the pointer has nowhere to go: the handle is put at its other end. */
    if (placement === 'top') el.querySelector('[data-vera-part="handle"]').style.marginBlockStart = '200px';
    expect(await pull(el, dx, dy), `${ON}: it follows`).to.deep.equal([dx, dy]);
    /** A hand that stopped is slow, so the way alone closes it: time is what this waits for. */
    await wait(400);
    await sendMouse({ type: 'up' });
    await until(() => !dialogOf(el).open && !el.hasAttribute('open'), `${ON}: closed`, 2000);
    const { translate, transition, inlineSize } = dialogOf(el).style;
    expect([translate, transition, inlineSize], `${ON}: ours are gone, the author's is not`).to.deep.equal(['', '', '300px']);
  });

it('a short slow drag, one inward, one Escape ended and one that cancel refuses leave it open and at its edge (CONTROL: the same drag, not refused, closes it)', async () => {
  const el = await mount(HANDLED, 'placement="end"');
  const home = () => Math.abs(dialogOf(el).getBoundingClientRect().right - innerWidth) < 2;
  const rest = async (what) => {
    await until(home, `${ON}: back, ${what}`, 2000);
    expect(dialogOf(el).open, `${ON}: open, ${what}`).to.equal(true);
    dialogOf(el).close();
    await until(() => !el.hasAttribute('open'), `${ON}: closed by hand`, 2000);
  };
  expect(await pull(el, 30, 0), ON).to.deep.equal([30, 0]);
  await wait(400);
  await sendMouse({ type: 'up' });
  await until(home, `${ON}: short`, 2000);
  await rest('short');
  expect(await pull(el, -60, 0), `${ON}: not inward`).to.deep.equal([0, 0]);
  await sendMouse({ type: 'up' });
  await rest('inward');
  expect(await pull(el, 120, 0), ON).to.deep.equal([120, 0]);
  await sendKeys({ press: 'Escape' });
  await sendMouse({ type: 'up' });
  await rest('Escape');
  dialogOf(el).addEventListener('cancel', (event) => event.preventDefault(), { once: true });
  await pull(el, 120, 0);
  await wait(400);
  await sendMouse({ type: 'up' });
  await until(home, `${ON}: refused`, 2000);
  await rest('refused');
  await pull(el, 120, 0);
  await wait(400);
  await sendMouse({ type: 'up' });
  await until(() => !dialogOf(el).open, `${ON}: CONTROL, it closes`, 2000);
});

it('a flick closes it short of a quarter of its size (CONTROL: the same way gone slowly does not)', async () => {
  const el = await mount(HANDLED, 'placement="end"');
  /** Events of our own in one task, so the time between them is this row's and not the machine's. */
  const go = (ms) => {
    const handle = el.querySelector('[data-vera-part="handle"]');
    const fire = (type, clientX, buttons) => handle.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, button: type === 'pointermove' ? -1 : 0, buttons, clientX }));
    const from = performance.now();
    fire('pointerdown', 500, 1);
    fire('pointermove', 550, 1);
    /** The frame a real hand has between two events: a style nobody computed is no place to slide from. */
    dialogOf(el).getBoundingClientRect();
    while (performance.now() - from < ms);
    fire('pointerup', 550, 0);
  };
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el) && dialogOf(el).getAnimations().length === 0, `${ON}: open and at rest`, 2000);
  go(400);
  expect(dialogOf(el).open, `${ON}: CONTROL, slow`).to.equal(true);
  go(30);
  /** The translate the exit slides from; none where the engine closes at once. */
  const slides = () => dialogOf(el).getAnimations().filter((each) => each.transitionProperty === 'translate').map((each) => parseFloat(each.effect.getKeyframes()[0].translate) || 0);
  const flicked = slides();
  expect(dialogOf(el).open, `${ON}: a flick`).to.equal(false);
  await until(() => !el.hasAttribute('open') && dialogOf(el).getAnimations().length === 0, `${ON}: at rest`, 2000);
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el) && dialogOf(el).getAnimations().length === 0, `${ON}: open again`, 2000);
  dialogOf(el).close();
  const plain = slides();
  expect(flicked, `${ON}: the exit goes on from where the hand left it, where a plain close slides at all (${plain})`).to.deep.equal(plain.map(() => 50));
  expect(plain, `${ON}: CONTROL, a plain close slides from its edge`).to.deep.equal(plain.map(() => 0));
});

for (const [placement, dir, inset, way, dx, dy] of [
  ['end', 'ltr', 'inset-block:0;inset-inline-start:0', 'vertical', -60, 0],
  ['end', 'rtl', 'inset-block:0;inset-inline-start:0', 'vertical', 60, 0],
  ['start', 'ltr', 'inset-block:0;inset-inline-end:0', 'vertical', 60, 0],
  ['top', 'ltr', 'inset-inline:0;inset-block-end:0', 'horizontal', 0, 60],
  ['bottom', 'ltr', 'inset-inline:0;inset-block-start:0', 'horizontal', 0, -60],
])
  it(`a ${placement} drawer, ${dir}, with a resizer on its inner edge: it grows and keeps its edge, Escape in a drag and Enter leave it open`, async () => {
    const el = await mount(
      `<button slot="trigger">Open</button><dialog id="rd" aria-label="D" style="${way === 'vertical' ? 'width' : 'height'}:300px;overflow:hidden"><button>Close</button><div class="edge" data-vera-resizer role="separator" tabindex="0" aria-orientation="${way}" aria-valuenow="300" aria-controls="rd" aria-label="Size" style="position:absolute;${inset}"></div></dialog>`,
      `dir="${dir}" placement="${placement}"`,
    );
    const dialog = dialogOf(el);
    const side = way === 'vertical' ? 'width' : 'height';
    const size = () => dialog.getBoundingClientRect()[side];
    /** The edge it stands on, which no resize moves. */
    const stood = () => {
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      return placement === 'top' ? near(top, 0) : placement === 'bottom' ? near(bottom, innerHeight) : (placement === 'end') === (dir === 'ltr') ? near(right, innerWidth) : near(left, 0);
    };
    await pull(el, dx, dy, '.edge');
    expect(near(size(), 360) && stood(), `${ON}: under way, ${size()}`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await sendMouse({ type: 'up' });
    await until(() => near(size(), 300), `${ON}: Escape puts the size back`, 2000);
    expect(dialog.open, `${ON}: and closes nothing`).to.equal(true);
    el.querySelector('.edge').focus();
    await sendKeys({ press: way === 'vertical' ? (dx < 0 ? 'ArrowLeft' : 'ArrowRight') : dy < 0 ? 'ArrowUp' : 'ArrowDown' });
    expect(near(size(), 310) && stood(), `${ON}: an arrow, ${size()}`).to.equal(true);
    await sendKeys({ press: 'Enter' });
    expect([dialog.open, dialog.hasAttribute('hidden')], `${ON}: Enter does not collapse it`).to.deep.equal([true, false]);
  });

const PANEL = '<button slot="trigger">Details</button><dialog aria-label="Details"><input class="in"><form method="dialog"><button value="saved">Close</button></form></dialog><input class="page">';
const trigger = (el) => el.querySelector('[slot="trigger"]');
const shown = (el) => until(() => dialogOf(el).open && el.hasAttribute('open') && trigger(el).getAttribute('aria-expanded') === 'true', `${ON}: shown`, 2000);
const gone = (el, what = 'closed') => until(() => !dialogOf(el).open && !el.hasAttribute('open') && trigger(el).getAttribute('aria-expanded') === 'false', `${ON}: ${what}`, 2000);
const focused = (el, selector) => document.activeElement === el.querySelector(selector);

/** Tailwind's reset is in a layer, an older one in none. */
for (const [name, css] of [['in no layer', '*{margin:0;padding:0}'], ['in a layer', '@layer base{*,::backdrop{box-sizing:border-box;margin:0;padding:0;border:0 solid}}']])
  for (const attributes of ['', 'data-vera-look="none"', 'nonmodal', 'placement="end"', 'placement="bottom"'])
    it(`a page's reset ${name} moves no open dialog: ${attributes || 'centered'}`, async () => {
      const el = await mount('<dialog style="inline-size:200px;block-size:100px"><p>Text</p></dialog>', attributes);
      el.toggleAttribute('open', true);
      await until(() => dialogOf(el).open, `${ON}: open`, 2000);
      dialogOf(el).style.transition = 'none';
      await frame();
      const place = () => center(dialogOf(el));
      const before = place();
      const reset = made[made.push(document.head.appendChild(document.createElement('style'))) - 1];
      reset.textContent = css;
      const plain = made[made.push(document.body.appendChild(document.createElement('p'))) - 1];
      expect(getComputedStyle(plain).marginTop, `${ON}: CONTROL, the reset is there`).to.equal('0px');
      expect(place(), ON).to.deep.equal(before);
      if (!attributes.startsWith('placement')) {
        const { clientWidth } = document.documentElement;
        expect([Math.abs(before[0] - clientWidth / 2) < 10, Math.abs(before[1] - innerHeight / 2) < 2], `${ON}: in the middle`).to.deep.equal([true, true]);
      }
    });

/** What the README says of a margin of the page's own. */
for (const [css, top] of [['dialog{margin-block-start:80px}', true], ['@layer utilities{.down{margin-block-start:80px}}', false], ['@layer utilities{.down{margin-block-start:80px!important}}', true]])
  it(`a page's own margin ${top ? 'moves' : 'does not move'} a centered dialog: ${css}`, async () => {
    const el = await mount('<dialog class="down" style="inline-size:200px;block-size:100px"><p>Text</p></dialog>');
    made[made.push(document.head.appendChild(document.createElement('style'))) - 1].textContent = css;
    el.toggleAttribute('open', true);
    await until(() => dialogOf(el).open, `${ON}: open`, 2000);
    expect(getComputedStyle(dialogOf(el)).marginTop === '80px', ON).to.equal(top);
  });

it('nonmodal: beside a page that is in use, not locked for a moment (CONTROL: the modal locks it)', async () => {
  const marked = [];
  const observer = new MutationObserver(() => marked.push(locked()));
  observer.observe(document.documentElement, { attributeFilter: ['data-vera-locked'] });
  const el = await mount(PANEL, 'nonmodal placement="end"');
  trigger(el).click();
  await shown(el);
  expect([modal(el), getComputedStyle(dialogOf(el)).position], ON).to.deep.equal([false, 'fixed']);
  await until(() => near(dialogOf(el).getBoundingClientRect().right, innerWidth) && high(dialogOf(el).getBoundingClientRect()), `${ON}: at its edge`, 2000);
  expect(focused(el, '.in'), `${ON}: the focus is in it`).to.equal(true);
  await sendMouse({ type: 'click', position: center(el.querySelector('.page')) });
  expect([focused(el, '.page'), dialogOf(el).open], `${ON}: a press on the page does what it does, and closes nothing`).to.deep.equal([true, true]);
  await frame();
  expect(marked, `${ON}: no lock`).to.deep.equal([]);
  trigger(el).click();
  await gone(el);
  const other = await mount();
  trigger(other).click();
  await until(() => marked.includes(true), `${ON}: CONTROL`, 2000);
  observer.disconnect();
});

it('nonmodal: the focus goes back when it was inside, and stays on the page when it was there; a form gives its value', async () => {
  const el = await mount(PANEL, 'nonmodal');
  el.setAttribute('open', '');
  await shown(el);
  el.querySelector('.in').focus();
  dialogOf(el).querySelector('form button').click();
  await gone(el);
  await until(() => focused(el, '[slot="trigger"]'), `${ON}: inside, with no opener: the trigger`, 2000);
  expect(dialogOf(el).returnValue, ON).to.equal('saved');
  trigger(el).focus();
  trigger(el).click();
  await shown(el);
  el.querySelector('.page').focus();
  el.removeAttribute('open');
  await gone(el);
  await frame();
  expect(focused(el, '.page'), `${ON}: on the page it stays`).to.equal(true);
});

for (const attrs of ['nonmodal', 'nonmodal placement="end"'])
  it(`${attrs}: opened by the trigger and closed by its form's button before the next frame, it stays closed, and the host's open still drives it`, async () => {
    const el = await mount(PANEL, attrs);
    trigger(el).click();
    /** One microtask: the host has followed the dialog, and the effect that its `open` queues has not run yet. */
    await Promise.resolve();
    expect([dialogOf(el).open, el.hasAttribute('open')], `${ON}: CONTROL, open, and the host followed`).to.deep.equal([true, true]);
    dialogOf(el).querySelector('form button').click();
    await frame();
    await frame();
    expect([dialogOf(el).open, el.hasAttribute('open')], `${ON}: closed, and the host says so`).to.deep.equal([false, false]);
    el.setAttribute('open', '');
    await shown(el);
    el.removeAttribute('open');
    await gone(el);
    trigger(el).click();
    await shown(el);
    expect(el.hasAttribute('open'), `${ON}: CONTROL, the trigger opens it and the host follows`).to.equal(true);
  });

it('nonmodal: Escape closes it from inside alone, through a cancel that can refuse, and after a popover open in it', async () => {
  const el = await mount(PANEL.replace('<form', '<button type="button" popovertarget="dm-pop">Menu</button><div id="dm-pop" popover>menu</div><form'), 'nonmodal');
  const pop = el.querySelector('#dm-pop');
  trigger(el).click();
  await shown(el);
  el.querySelector('.page').focus();
  let heard = 0;
  el.querySelector('.page').addEventListener('keydown', () => heard++);
  await sendKeys({ press: 'Escape' });
  expect([heard, dialogOf(el).open], `${ON}: from the page`).to.deep.equal([1, true]);
  el.querySelector('.in').focus();
  pop.showPopover();
  await sendKeys({ press: 'Escape' });
  await until(() => !pop.matches(':popover-open'), `${ON}: the popover's`, 2000);
  expect(dialogOf(el).open, `${ON}: not also the drawer's`).to.equal(true);
  let asked = 0;
  dialogOf(el).addEventListener('cancel', (event) => {
    asked++;
    event.preventDefault();
  }, { once: true });
  await sendKeys({ press: 'Escape' });
  expect([asked, dialogOf(el).open], `${ON}: refused`).to.deep.equal([1, true]);
  await sendKeys({ press: 'Escape' });
  await gone(el, 'CONTROL, by Escape from inside');
});

it('nonmodal: a popover elsewhere on the page, opened from inside, takes Escape first (CONTROL: the next one closes the drawer)', async () => {
  const el = await mount(PANEL, 'nonmodal');
  const pop = el.parentElement.appendChild(document.createElement('div'));
  pop.popover = 'auto';
  pop.textContent = 'elsewhere';
  trigger(el).click();
  await shown(el);
  el.querySelector('.in').focus();
  pop.showPopover();
  await sendKeys({ press: 'Escape' });
  await until(() => !pop.matches(':popover-open'), `${ON}: the popover's`, 2000);
  expect(dialogOf(el).open, `${ON}: not also the drawer's`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  await gone(el, 'CONTROL');
});

it('nonmodal: in a form the trigger submits nothing (CONTROL: a plain button there does)', async () => {
  const holder = document.createElement('form');
  holder.innerHTML = `<vera-dialog nonmodal>${PANEL.replace('<form method="dialog"><button value="saved">Close</button></form>', '')}</vera-dialog><button class="plain">Send</button>`;
  let submits = 0;
  holder.addEventListener('submit', (event) => {
    event.preventDefault();
    submits++;
  });
  document.body.append(holder);
  made.push(holder);
  await frame();
  const el = holder.querySelector('vera-dialog');
  trigger(el).click();
  await shown(el);
  trigger(el).click();
  await gone(el);
  expect(submits, ON).to.equal(0);
  holder.querySelector('.plain').click();
  expect(submits, `${ON}: CONTROL`).to.equal(1);
});

it('nonmodal: Escape in a drawer inside a drawer closes the inner one; a modal opened over both gives them back', async () => {
  const el = await mount(PANEL.replace('<form', '<vera-dialog class="inner" nonmodal><dialog aria-label="Inner"><input class="deep"></dialog></vera-dialog><form'), 'nonmodal');
  const inner = el.querySelector('.inner');
  trigger(el).click();
  await shown(el);
  inner.setAttribute('open', '');
  await until(() => dialogOf(inner).open, `${ON}: the inner`, 2000);
  const over = await mount();
  trigger(over).click();
  await until(() => modal(over), `${ON}: a modal`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(over).open, `${ON}: it alone`, 2000);
  expect([dialogOf(el).open, dialogOf(inner).open], ON).to.deep.equal([true, true]);
  inner.querySelector('.deep').focus();
  await sendKeys({ press: 'Escape' });
  await until(() => !dialogOf(inner).open, `${ON}: the inner one`, 2000);
  expect(dialogOf(el).open, `${ON}: the outer stays`).to.equal(true);
});

it('nonmodal: served or written open by the dialog\'s own attribute it takes no focus and the host follows; a move leaves it open', async () => {
  const el = await mount(PANEL.replace('<dialog', '<dialog open'), 'nonmodal');
  await shown(el);
  el.querySelector('.page').focus();
  dialogOf(el).removeAttribute('open');
  await gone(el);
  dialogOf(el).setAttribute('open', '');
  await shown(el);
  expect(focused(el, '.page'), `${ON}: the focus is where it was`).to.equal(true);
  let closes = 0;
  dialogOf(el).addEventListener('close', () => closes++);
  el.parentElement.prepend(el);
  await frame();
  await frame();
  expect([dialogOf(el).open, el.hasAttribute('open'), modal(el), closes], `${ON}: moved`).to.deep.equal([true, true, false, 0]);
});

it('the content does not drag it, nor does a centered dialog\'s handle (CONTROL: the drawer\'s handle does)', async () => {
  const el = await mount(HANDLED, 'placement="end"');
  expect(await pull(el, 60, 0, 'p'), `${ON}: the text`).to.deep.equal([0, 0]);
  await sendMouse({ type: 'up' });
  dialogOf(el).close();
  await until(() => !el.hasAttribute('open'), ON, 2000);
  expect(await pull(el, 60, 0), `${ON}: CONTROL`).to.deep.equal([60, 0]);
  await sendKeys({ press: 'Escape' });
  await sendMouse({ type: 'up' });
  dialogOf(el).close();
  const middle = await mount(HANDLED);
  expect(await pull(middle, 60, 0), `${ON}: centered`).to.deep.equal([0, 0]);
  await sendMouse({ type: 'up' });
});

it('a dialog inside another element\'s shadow root locks the page too (CONTROL: released after)', async () => {
  const outer = document.createElement('div');
  document.body.append(outer);
  made.push(outer);
  const root = outer.attachShadow({ mode: 'open' });
  root.innerHTML = `<vera-dialog>${FORM}</vera-dialog>`;
  await frame();
  const el = root.querySelector('vera-dialog');
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  expect(getComputedStyle(document.documentElement).overflow, `${ON}: the page is locked from a shadow root`).to.equal('hidden');
  el.removeAttribute('open');
  await until(() => !dialogOf(el).open, 'closed', 2000);
  await frame();
  expect(getComputedStyle(document.documentElement).overflow, `${ON}: CONTROL: released`).to.not.equal('hidden');
});

it('moving an open dialog keeps it open as a modal, with the host\'s open, and the page stays locked; removing it for good unlocks the page', async () => {
  const el = await mount();
  const heard = [];
  dialogOf(el).addEventListener('close', () => heard.push('close'));
  el.setAttribute('open', '');
  await until(() => modal(el), 'open', 2000);
  const holder = el.parentElement;
  el.remove();
  holder.append(el);
  await frame();
  await frame();
  expect(dialogOf(el).open && modal(el), `${ON}: open as a modal where it landed`).to.equal(true);
  expect(el.hasAttribute('open'), `${ON}: the host keeps open`).to.equal(true);
  expect(getComputedStyle(document.documentElement).overflow, `${ON}: still locked`).to.equal('hidden');
  expect(heard.length <= 1, `${ON}: at most one close reached the app (${heard.length})`).to.equal(true);
  el.remove();
  await frame();
  expect(getComputedStyle(document.documentElement).overflow, `${ON}: removed for good, the page scrolls again`).to.not.equal('hidden');
});

it('a dialog open at load is a modal and locks the page', async () => {
  const el = await mount(FORM, 'open');
  await until(() => modal(el), `${ON}: open as a modal at load`, 2000);
  expect(getComputedStyle(document.documentElement).overflow, `${ON}: the page is locked`).to.equal('hidden');
  await sendKeys({ press: 'Escape' });
  await until(() => !el.hasAttribute('open'), 'closed', 2000);
});

it('a dialog moved from the page into a shadow root in one task still reflects a user open and close there (CONTROL: it lives in that root)', async () => {
  const el = await mount();
  const outer = document.createElement('div');
  document.body.append(outer);
  made.push(outer);
  const root = outer.attachShadow({ mode: 'open' });
  root.append(el);
  await frame();
  expect(el.getRootNode() === root, 'CONTROL: it lives in the shadow root').to.equal(true);
  el.querySelector('[slot="trigger"]').click();
  await until(() => modal(el), `${ON}: open as a modal`, 2000);
  await until(() => el.hasAttribute('open'), `${ON}: the host reflects a user open from its new root`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !el.hasAttribute('open'), `${ON}: and a user close`, 2000);
});

it('two copies of the package on one page: a dialog defined from the second copy reflects open and close', async () => {
  const first = await mount();
  if (!customElements.get('x-dialog-two')) defineAs('x-dialog-two');
  expect(customElements.get('x-dialog-two') !== customElements.get('vera-dialog'), 'CONTROL: two classes, from two bundles').to.equal(true);
  const second = await mount(FORM, '', 'x-dialog-two');
  second.querySelector('[slot="trigger"]').click();
  await until(() => modal(second), `${ON}: the second copy's dialog opened`, 2000);
  await until(() => second.hasAttribute('open'), `${ON}: its host reflects open`, 2000);
  await sendKeys({ press: 'Escape' });
  await until(() => !second.hasAttribute('open'), `${ON}: and close`, 2000);
  first.setAttribute('open', '');
  await until(() => modal(first), `${ON}: the first copy's dialog still opens`, 2000);
  first.removeAttribute('open');
  await until(() => !dialogOf(first).open, `${ON}: and closes`, 2000);
});

/**
 * Opened by a real click on the trigger, closed by Escape or by the form's own button: focus comes back to the trigger.
 * Where a clicked button takes no focus (Safari on macOS; Playwright's WebKit build was measured on Windows here), the
 * platform finds no opener and the element's own fallback returns it.
 */
for (const close of ['Escape', 'the form\'s button']) {
  it(`a real click on the trigger, then ${close}: focus comes back to the trigger, and the host's open goes`, async () => {
    const el = await mount();
    const trigger = el.querySelector('[slot="trigger"]');
    const [x, y] = center(trigger);
    await sendMouse({ type: 'click', position: [x, y] });
    await until(() => modal(el) && el.hasAttribute('open'), `${ON}: open as a modal, the host reflects it`, 2000);
    if (close === 'Escape') await sendKeys({ press: 'Escape' });
    else dialogOf(el).querySelector('button[value="cancel"]').click();
    await until(() => !dialogOf(el).open && !el.hasAttribute('open'), `${ON}: closed, the host's open gone`, 2000);
    await until(() => document.activeElement === trigger, `${ON}: focus back on the trigger`, 2000);
  });
}

it('an author\'s own invoker elsewhere on the page still opens it, and the host reflects open through toggle', async () => {
  if (!INVOKERS) return;
  const el = await mount();
  const own = document.createElement('button');
  own.setAttribute('commandfor', dialogOf(el).id);
  own.setAttribute('command', 'show-modal');
  own.textContent = 'elsewhere';
  el.parentElement.append(own);
  own.click();
  await until(() => modal(el) && el.hasAttribute('open'), `${ON}: the author's invoker opened it and the host reflects open`, 2000);
});

/**
 * An open that a `beforetoggle` listener cancels leaves the host's `open` absent, whichever path asked for it, and is
 * tried once: no retry reopens it. The listener is a capture one on the dialog, so it runs before the element's own.
 */
for (const path of ['the trigger', 'the host\'s open']) {
  it(`an open from ${path} that a beforetoggle listener cancels: the dialog stays closed and the host's open is absent, asked once`, async () => {
    const el = await mount();
    let asked = 0;
    const refuse = (event) => {
      if (event.newState !== 'open') return;
      asked++;
      event.preventDefault();
    };
    dialogOf(el).addEventListener('beforetoggle', refuse, { capture: true });
    if (path === 'the trigger') el.querySelector('[slot="trigger"]').click();
    else el.setAttribute('open', '');
    await frame();
    await frame();
    expect(dialogOf(el).open, `${ON}: the dialog stayed closed`).to.equal(false);
    expect(el.hasAttribute('open'), `${ON}: the host's open is absent`).to.equal(false);
    expect(asked, `${ON}: the open was asked exactly once`).to.equal(1);
    dialogOf(el).removeEventListener('beforetoggle', refuse, { capture: true });
    el.querySelector('[slot="trigger"]').click();
    await until(() => modal(el) && el.hasAttribute('open'), `${ON}: CONTROL: with the listener gone, the trigger opens it`, 2000);
  });
}
