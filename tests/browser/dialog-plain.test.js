/**
 * **The plain dialog (`@vera-components/dialog/plain`) in the three engines**: what `<vera-dialog>` does, on the page's own `<dialog data-vera-dialog>`. The first group runs
 * over both forms; the second is the plain form's own: a dialog opened by any of the platform's ways, an attribute that opens it, one taken out and moved while open.
 * Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/dialog/dist/development/vera-dialog.js';
import { adopt } from '../../packages/components/dialog/dist/development/vera-dialog-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/dialog/dist/vera-dialog.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  await settle();
  return wrap;
};
const root = document.documentElement;
const locked = () => root.hasAttribute('data-vera-locked') && getComputedStyle(root).overflowY === 'hidden';
const shown = (dialog) => until(() => dialog.matches(':modal'), `${ON}: open as a modal`, 4000);
const gone = (dialog) => until(() => !dialog.open, `${ON}: closed`, 4000);
const unlocked = () => until(() => !root.hasAttribute('data-vera-locked'), `${ON}: the page scrolls again`, 4000);

const FORMS = [
  {
    form: 'the tag',
    html: (inner = '<h2>Edit</h2><form method="dialog"><button>Close</button></form>', marks = {}) =>
      `<vera-dialog ${marks.placement ? `placement="${marks.placement}"` : ''} ${marks.beside ? 'nonmodal' : ''} ${marks.stays ? 'dismiss="none"' : ''} ${marks.outside ? 'dismiss="outside"' : ''}><button slot="trigger" type="button">Open</button><dialog>${inner}</dialog></vera-dialog>`,
    want: (dialog, on) => dialog.parentNode.toggleAttribute('open', on),
    wants: (dialog) => dialog.parentNode.hasAttribute('open'),
  },
  {
    form: 'the plain form',
    html: (inner = '<h2>Edit</h2><form method="dialog"><button>Close</button></form>', marks = {}) =>
      `<button type="button" commandfor="plain" command="${marks.beside ? '--vera-toggle' : 'show-modal'}">Open</button><dialog id="plain" data-vera-dialog ${marks.placement ? `data-vera-placement="${marks.placement}"` : ''} ${marks.beside ? 'data-vera-nonmodal' : ''} ${marks.stays ? 'closedby="none"' : ''} ${marks.outside ? 'closedby="any"' : ''}>${inner}</dialog>`,
    want: (dialog, on) => dialog.toggleAttribute('data-vera-open', on),
    wants: (dialog) => dialog.hasAttribute('data-vera-open'),
  },
];

afterEach(async () => {
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
  /** Each row leaves the page as it was. */
  await unlocked();
});

for (const { form, html, want, wants } of FORMS)
  describe(`a dialog: ${form}`, () => {
    it('its button opens it as a modal: named by its heading, the page locked; its form closes it, the lock goes and the focus is on the button', async () => {
      const wrap = await mount(html());
      const button = wrap.querySelector('button'), dialog = wrap.querySelector('dialog');
      expect(locked(), `${ON}: CONTROL`).to.equal(false);
      button.focus();
      button.click();
      await shown(dialog);
      expect(wrap.querySelector(`#${dialog.getAttribute('aria-labelledby')}`)?.textContent, ON).to.equal('Edit');
      expect(locked(), `${ON}: locked`).to.equal(true);
      dialog.querySelector('button').click();
      await gone(dialog);
      await unlocked();
      expect(document.activeElement === button, `${ON}: the focus is back`).to.equal(true);
    });

    it('opened by the page, its attribute opens and closes it, and a user\'s close takes it off; with no opener the focus goes to its button', async () => {
      const wrap = await mount(html());
      const dialog = wrap.querySelector('dialog');
      document.activeElement?.blur();
      want(dialog, true);
      await settle();
      await shown(dialog);
      want(dialog, false);
      await settle();
      await gone(dialog);
      want(dialog, true);
      await settle();
      await shown(dialog);
      await sendKeys({ press: 'Escape' });
      await gone(dialog);
      await until(() => !wants(dialog), `${ON}: the attribute goes`, 4000);
      await until(() => document.activeElement === wrap.querySelector('button'), `${ON}: the focus`, 4000);
    });

    it('a listener that cancels the opening keeps it closed, the attribute goes and the page is not locked', async () => {
      const wrap = await mount(html());
      const dialog = wrap.querySelector('dialog');
      dialog.addEventListener('beforetoggle', (event) => event.preventDefault());
      want(dialog, true);
      await settle();
      await until(() => !wants(dialog), `${ON}: the attribute goes`, 4000);
      expect(dialog.open, ON).to.equal(false);
      await unlocked();
    });

    it('one that stays: Escape twice does not close it; one with a press outside allowed closes by it', async () => {
      let wrap = await mount(html(undefined, { stays: true }));
      let dialog = wrap.querySelector('dialog');
      wrap.querySelector('button').click();
      await shown(dialog);
      await sendKeys({ press: 'Escape' });
      await sendKeys({ press: 'Escape' });
      expect(dialog.open, `${ON}: stays`).to.equal(true);
      dialog.close();
      wrap.remove();
      await unlocked();
      wrap = await mount(html(undefined, { outside: true }));
      dialog = wrap.querySelector('dialog');
      wrap.querySelector('button').click();
      await shown(dialog);
      await sendMouse({ type: 'click', position: [3, 3] });
      await gone(dialog);
    });

    it('closed and taken out in one step, the page scrolls again', async () => {
      const wrap = await mount(html());
      const dialog = wrap.querySelector('dialog');
      want(dialog, true);
      await settle();
      await shown(dialog);
      expect(locked(), `${ON}: CONTROL`).to.equal(true);
      dialog.close();
      wrap.remove();
      await unlocked();
    });

    it('a drawer stands at its edge, full height', async () => {
      const wrap = await mount(html(undefined, { placement: 'end' }));
      const dialog = wrap.querySelector('dialog');
      wrap.querySelector('button').click();
      await shown(dialog);
      await until(() => Math.abs(dialog.getBoundingClientRect().right - root.clientWidth) < 1, () => `${ON}: at the edge, ${dialog.getBoundingClientRect().right} of ${root.clientWidth}`, 4000);
      expect(Math.abs(dialog.getBoundingClientRect().height - window.innerHeight), ON).to.be.below(1);
    });

    it('its handle drags a drawer out over its edge, and a short drag gives it back', async () => {
      const wrap = await mount(html('<div data-vera-part="handle"></div><h2>Edit</h2><button>x</button>', { placement: 'bottom' }));
      const dialog = wrap.querySelector('dialog');
      wrap.querySelector('button').click();
      await shown(dialog);
      await until(() => getComputedStyle(dialog).translate === 'none' || /^0(px)?( 0(px)?)?$/.test(getComputedStyle(dialog).translate), `${ON}: slid in`, 4000);
      const drag = async (by) => {
        const { left, top, width, height } = dialog.querySelector('[data-vera-part="handle"]').getBoundingClientRect();
        const [x, y] = [Math.round(left + width / 2), Math.round(top + height / 2)];
        await sendMouse({ type: 'move', position: [x, y] });
        await sendMouse({ type: 'down' });
        await sendMouse({ type: 'move', position: [x, y + 2] });
        await sendMouse({ type: 'move', position: [x, y + by] });
        await new Promise((resolve) => setTimeout(resolve, 120));
        await sendMouse({ type: 'up' });
      };
      await drag(5);
      expect(dialog.open, `${ON}: CONTROL, a short one`).to.equal(true);
      await until(() => getComputedStyle(dialog).translate === 'none' || /^0(px)?( 0(px)?)?$/.test(getComputedStyle(dialog).translate), `${ON}: back`, 4000);
      await drag(Math.round(dialog.getBoundingClientRect().height * 0.6));
      await gone(dialog);
    });

    it('beside the page: its button opens and closes it and says which, nothing is locked, and Escape inside closes it', async () => {
      const wrap = await mount(html(undefined, { beside: true }));
      const button = wrap.querySelector('button'), dialog = wrap.querySelector('dialog');
      button.click();
      await until(() => dialog.open && button.getAttribute('aria-expanded') === 'true', `${ON}: open`, 4000);
      expect([dialog.matches(':modal'), locked()], ON).to.deep.equal([false, false]);
      button.click();
      await until(() => !dialog.open && button.getAttribute('aria-expanded') === 'false', `${ON}: closed by the button`, 4000);
      button.click();
      await until(() => dialog.open, `${ON}: open again`, 4000);
      dialog.querySelector('button').focus();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await sendKeys({ press: 'Escape' });
      await gone(dialog);
      await until(() => document.activeElement === button, `${ON}: the focus is back`, 4000);
    });

    it('taken out while open, by itself or with a parent, the page scrolls again; moved, it is a modal still and the page is locked', async () => {
      const wrap = await mount(`<section>${html()}</section><section></section>`);
      const [first, second] = wrap.children, dialog = wrap.querySelector('dialog');
      want(dialog, true);
      await settle();
      await shown(dialog);
      second.append(...first.childNodes);
      await until(() => dialog.matches(':modal') && locked(), () => `${ON}: moved: open ${dialog.open}, modal ${dialog.matches(':modal')}, locked ${locked()}, wanted ${wants(dialog)}, animation ${getComputedStyle(dialog).animationName}`, 4000);
      expect(wants(dialog), `${ON}: moved, still wanted`).to.equal(true);
      second.remove();
      await unlocked();
      wrap.append(second);
      await until(() => dialog.matches(':modal') && locked(), `${ON}: put back`, 4000);
      wrap.remove();
      await unlocked();
      dialog.close();
    });
  });

describe('the plain dialog', () => {
  const PLAIN = FORMS[1];

  it('looks as the one in the tag does, open', async () => {
    const boxes = [];
    for (const { html, want } of FORMS) {
      const wrap = await mount(html());
      const dialog = wrap.querySelector('dialog');
      want(dialog, true);
      await settle();
      await shown(dialog);
      await until(() => getComputedStyle(dialog).opacity === '1', `${ON}: faded in`, 4000);
      const { width, height, x, y } = dialog.getBoundingClientRect();
      const { padding, borderRadius, backgroundColor, boxShadow } = getComputedStyle(dialog);
      boxes.push([width, height, x, y, padding, borderRadius, backgroundColor, boxShadow, getComputedStyle(dialog, '::backdrop').backgroundColor]);
      dialog.close();
      wrap.remove();
      await unlocked();
    }
    expect(boxes[1], ON).to.deep.equal(boxes[0]);
    expect(boxes[0][4], `${ON}: CONTROL, it is ours`).to.equal('24px');
  });

  it('a script\'s own showModal() locks the page and names it, in the same task; show() locks nothing', async () => {
    const wrap = await mount(PLAIN.html());
    const dialog = wrap.querySelector('dialog');
    dialog.showModal();
    expect([locked(), dialog.hasAttribute('aria-labelledby')], ON).to.deep.equal([true, true]);
    dialog.close();
    await unlocked();
    dialog.show();
    await unlocked();
    expect([dialog.open, dialog.matches(':modal')], ON).to.deep.equal([true, false]);
  });

  it('added wanted open, it opens; "false" does not', async () => {
    const wrap = await mount('<dialog data-vera-dialog data-vera-open="false" aria-label="No"><button>x</button></dialog><dialog data-vera-dialog data-vera-open aria-label="Yes"><button>x</button></dialog>');
    await shown(wrap.lastElementChild);
    expect(wrap.firstElementChild.open, ON).to.equal(false);
    expect(getComputedStyle(wrap.firstElementChild).display, ON).to.equal('none');
  });

  it('added wanted open to a page whose rule turns animations off, it opens as adopt(document) is asked again (CONTROL: until then it is closed), and one that is open already is left alone', async () => {
    const style = document.createElement('style');
    style.textContent = '*{animation:none!important}';
    document.head.append(style);
    try {
      const wrap = await mount('<dialog data-vera-dialog data-vera-open aria-label="Yes"><button>x</button></dialog>');
      const dialog = wrap.firstElementChild;
      await new Promise((resolve) => setTimeout(resolve, 100));
      const before = dialog.open;
      expect(before, `${ON}: CONTROL`).to.equal(false);
      adopt(document);
      await shown(dialog);
      let told = 0;
      for (const type of ['beforetoggle', 'toggle', 'close']) dialog.addEventListener(type, () => told++);
      /** The opening's own word comes a task after it. */
      await until(() => told > 0, `${ON}: its toggle`, 2000).catch(() => {});
      told = 0;
      adopt(document);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(`${told} ${dialog.matches(':modal')} ${locked()}`, ON).to.equal('0 true true');
    } finally {
      style.remove();
    }
  });

  it('wanted open while it or what is around it is hidden, it opens when it is shown, in a root that is adopted later too (CONTROL: before that nothing is open or locked)', async () => {
    const wrap = await mount('<dialog data-vera-dialog data-vera-open hidden aria-label="Later"><button>x</button></dialog><section></section>');
    const root = wrap.lastElementChild.attachShadow({ mode: 'open' });
    root.innerHTML = `${LINK}<dialog data-vera-dialog data-vera-open hidden aria-label="In a root"><button>x</button></dialog><div hidden><dialog data-vera-dialog data-vera-open aria-label="In a hidden part"><button>x</button></dialog></div>`;
    await new Promise((resolve) => root.firstElementChild.addEventListener('load', resolve));
    adopt(root);
    const dialogs = [wrap.firstElementChild, ...root.querySelectorAll('dialog')];
    /** One that is not hidden, added after them and heard as they would be. */
    const sentinel = (await mount('<dialog data-vera-dialog data-vera-open aria-label="Now"><button>x</button></dialog>')).firstElementChild;
    await shown(sentinel);
    sentinel.close();
    await unlocked();
    expect(dialogs.map((dialog) => dialog.open), `${ON}: CONTROL`).to.deep.equal([false, false, false]);
    for (const dialog of dialogs) {
      (dialog.closest('div[hidden]') ?? dialog).hidden = false;
      await shown(dialog);
      dialog.close();
      await unlocked();
    }
  });

  it('two over each other lock the page until the last is closed', async () => {
    const wrap = await mount('<dialog data-vera-dialog aria-label="A"><button>x</button></dialog><dialog data-vera-dialog aria-label="B"><button>x</button></dialog>');
    const [a, b] = wrap.children;
    a.showModal();
    b.showModal();
    b.close();
    await new Promise((resolve) => b.addEventListener('close', () => setTimeout(resolve, 0), { once: true }));
    expect(locked(), ON).to.equal(true);
    a.close();
    await unlocked();
  });

  it('in a shadow root with adopt(root) it locks the page; its host taken out, the page scrolls again (CONTROL: with no adopt, no lock)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const each of [bare, adopted]) each.innerHTML = `${LINK}${PLAIN.html()}`;
    adopt(adopted);
    bare.querySelector('dialog').showModal();
    expect(locked(), `${ON}: CONTROL`).to.equal(false);
    bare.querySelector('dialog').close();
    adopted.querySelector('button').click();
    await shown(adopted.querySelector('dialog'));
    expect(locked(), ON).to.equal(true);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    wrap.lastElementChild.remove();
    await unlocked();
  });

  it('a closed dialog has nothing written on it (CONTROL: opened, it has a name)', async () => {
    const wrap = await mount('<dialog data-vera-dialog><h2>Quiet</h2><button>x</button></dialog>');
    const dialog = wrap.firstElementChild;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(dialog.getAttributeNames(), ON).to.deep.equal(['data-vera-dialog']);
    dialog.showModal();
    expect(dialog.getAttributeNames(), `${ON}: CONTROL`).to.include('aria-labelledby');
  });
});
