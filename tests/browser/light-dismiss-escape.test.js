/**
 * **An Escape that closes a region is not the page's too**, on both of the hook's paths: `CloseWatcher` where the engine
 * has it, a listener of its own where not. Real keys: a `CloseWatcher` ignores a script's. What the two paths do apart is
 * asserted by which one the engine has, and said.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import { lightDismiss } from '@verajs/hooks/light-dismiss';
import '@vera-components/select';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);
const WATCHES = 'CloseWatcher' in window;
const cleanup = [];
afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
});

/** A form with the region in it, and who hears an Escape: something inside, the form as a page listens, the region itself. */
const mount = () => {
  const form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = '<div class="region"><input class="in" aria-label="In"><div class="inner" popover>Inner</div></div><input class="out" aria-label="Out">';
  const heard = [];
  const region = form.querySelector('.region');
  const own = (name) => (event) => event.key === 'Escape' && heard.push(name);
  form.addEventListener('keydown', own('page'));
  form.querySelector('.in').addEventListener('keydown', own('inside'));
  const dismiss = lightDismiss(region, () => {
    heard.push('dismissed');
    dismiss.deactivate();
  });
  cleanup.push(() => {
    dismiss.deactivate();
    form.remove();
  });
  return { form, heard, dismiss, in: form.querySelector('.in'), out: form.querySelector('.out'), inner: form.querySelector('.inner') };
};
const escape = async () => {
  await sendKeys({ press: 'Escape' });
  await frames(2);
};

describe(`lightDismiss: Escape (${WATCHES ? 'CloseWatcher' : 'its own listener'})`, () => {
  it('open, the key closes the region and the page does not hear it; CONTROL: closed, the page hears it', async () => {
    const c = mount();
    c.in.focus();
    c.dismiss.activate();
    await escape();
    expect(c.heard.includes('dismissed'), ON).to.equal(true);
    expect(c.heard.includes('page'), `${ON}: ${c.heard}`).to.equal(false);
    /** By its own listener the hook takes the key at the document, before anything inside. */
    expect(c.heard.includes('inside'), ON).to.equal(WATCHES);
    c.heard.length = 0;
    await escape();
    expect(c.heard, `${ON}: CONTROL`).to.deep.equal(['inside', 'page']);
  });

  it('a popover inside closes first, and that key is not the page\'s either', async () => {
    const c = mount();
    c.in.focus();
    c.dismiss.activate();
    /** As a user's press opens it: two that open with no gesture between them share one Escape, and both close. */
    await sendKeys({ press: 'a' });
    c.inner.showPopover();
    await escape();
    expect(c.heard.includes('page'), `${ON}: ${c.heard}`).to.equal(false);
    if (!WATCHES) return;
    expect([c.inner.matches(':popover-open'), c.heard.includes('dismissed')], ON).to.deep.equal([false, false]);
    await escape();
    expect([c.heard.includes('dismissed'), c.heard.includes('page')], `${ON}: the next one`).to.deep.equal([true, false]);
  });

  it('a key that something inside canceled closes nothing, and the page hears it (with a CloseWatcher)', async function () {
    if (!WATCHES) this.skip();
    const c = mount();
    c.in.focus();
    c.in.addEventListener('keydown', (event) => event.preventDefault());
    c.dismiss.activate();
    await escape();
    expect(c.heard, ON).to.deep.equal(['inside', 'page']);
  });

  it('LIMIT: with the focus outside the region the page hears the key where there is a CloseWatcher, and not where there is none', async () => {
    const c = mount();
    c.out.focus();
    c.dismiss.activate();
    await escape();
    expect([c.heard.includes('dismissed'), c.heard.includes('page')], ON).to.deep.equal([true, WATCHES]);
  });

  it('a script\'s own Escape goes on where it closes nothing', () => {
    const c = mount();
    c.dismiss.activate();
    c.in.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect([c.heard.includes('dismissed'), c.heard.includes('page')], ON).to.deep.equal([!WATCHES, WATCHES]);
  });

  it("<vera-select>'s list open in a form that closes on Escape, in a dialog: the first closes the list alone, the next goes on", async () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    cleanup.push(() => dialog.remove());
    dialog.innerHTML = '<form><vera-select aria-label="City"><option value="o">Oslo</option><option value="p">Paris</option></vera-select></form>';
    let page = 0;
    dialog.querySelector('form').addEventListener('keydown', (event) => {
      if (event.key === 'Escape') page++;
    });
    dialog.showModal();
    const trigger = await until(() => dialog.querySelector('vera-select').shadowRoot?.querySelector('[part="trigger"]'), `${ON}: drawn`, 3000);
    trigger.focus();
    await sendKeys({ press: 'Enter' });
    const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';
    await until(isOpen, `${ON}: open`, 2000);
    await escape();
    await until(() => !isOpen(), `${ON}: the list closed`, 2000);
    expect([page, dialog.open], ON).to.deep.equal([0, true]);
    await escape();
    expect([page, dialog.open], `${ON}: CONTROL, the next one`).to.deep.equal([1, false]);
  });
});
