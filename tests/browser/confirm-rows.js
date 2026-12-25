/**
 * **confirm()'s rows, over both dialogs it asks with**: `dialog-confirm.test.js` runs them on a page that has `<vera-dialog>` and
 * `dialog-confirm-plain.test.js` on one that has the plain dialog. The first focus, Escape and a press outside, focus given back, two over each other,
 * the Enter that asked, the page's lock, and that the dialog leaves the page.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { confirm } from '@vera-components/dialog/confirm';
import { ON } from './engine.js';
import { until } from './until.js';

/** `tag`: what each question is, `vera-dialog` or `dialog`. */
export const confirmRows = (tag) => {
  let opener;
  /** What was answered, by its place in the asking. */
  let answers;
  beforeEach(() => {
    answers = [];
    opener = document.body.appendChild(document.createElement('button'));
    opener.textContent = 'Ask';
    opener.focus();
  });
  afterEach(async () => {
    for (const host of document.querySelectorAll('[data-vera-confirm]')) host.remove();
    opener.remove();
  });
  const hosts = () => [...document.querySelectorAll('[data-vera-confirm]')];
  /** The question's own `<dialog>`: the tag is around it, and the plain form is it. */
  const dialogOf = (host) => (host?.localName === 'vera-dialog' ? host.firstElementChild : host);
  const part = (name, host = hosts().at(-1)) => host.querySelector(`[data-vera-part="${name}"]`);
  const ask = (options = {}) => {
    const at = answers.push(undefined) - 1;
    confirm({ title: 'Delete this file?', body: 'It cannot\nbe restored.', ...options }).then((answer) => (answers[at] = answer));
  };
  const answered = (at = 0) => until(() => answers[at] !== undefined, `${ON}: the answer ${at}`, 4000);
  const gone = () => until(() => hosts().length === 0, `${ON}: the dialog to leave the page`, 4000);
  const middle = (node) => {
    const box = node.getBoundingClientRect();
    return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
  };

  it('it opens at once as a modal, focused on confirm, or on cancel when dangerous, and the page is locked while it is open', async () => {
    for (const [danger, focused] of [[false, 'confirm'], [true, 'cancel']]) {
      ask({ danger });
      const dialog = dialogOf(hosts()[0]);
      expect(dialog.matches(':modal'), `${ON}: at once`).to.equal(true);
      expect(document.activeElement === part(focused), `${ON}: focus on ${focused}`).to.equal(true);
      expect(document.documentElement.hasAttribute('data-vera-locked'), `${ON}: locked`).to.equal(true);
      await sendKeys({ press: 'Enter' });
      await answered(answers.length - 1);
      expect(answers.at(-1), `${ON}: Enter on ${focused}`).to.equal(!danger);
      await gone();
      expect(document.documentElement.hasAttribute('data-vera-locked'), `${ON}: CONTROL, unlocked`).to.equal(false);
      expect(document.activeElement === opener, `${ON}: focus given back`).to.equal(true);
    }
  });

  it('Escape is false, dangerous or not, and gives the focus back', async () => {
    for (const danger of [false, true]) {
      ask({ danger });
      await sendKeys({ press: 'Escape' });
      await answered(answers.length - 1);
      expect(answers.at(-1), ON).to.equal(false);
      await gone();
      expect(document.activeElement === opener, ON).to.equal(true);
    }
  });

  it('a press outside is false; a dangerous one stays open (CONTROL: and is answered by its button)', async () => {
    ask();
    await sendMouse({ type: 'click', position: [2, 2] });
    await answered();
    expect(answers[0], ON).to.equal(false);
    await gone();
    ask({ danger: true });
    let pressed = 0;
    hosts()[0].addEventListener('pointerup', () => pressed++);
    await sendMouse({ type: 'click', position: [2, 2] });
    await until(() => pressed === 1, `${ON}: CONTROL, the press came to the dialog`, 2000);
    expect([dialogOf(hosts()[0]).open, answers[1]], ON).to.deep.equal([true, undefined]);
    await sendMouse({ type: 'click', position: middle(part('confirm')) });
    await answered(1);
    expect(answers[1], `${ON}: CONTROL`).to.equal(true);
    await gone();
  });

  it('two at once: the later is on top and answered first, and focus goes back into the earlier', async () => {
    ask({ title: 'First' });
    ask({ title: 'Second' });
    const [first] = hosts();
    await sendKeys({ press: 'Enter' });
    await answered(1);
    expect(answers, ON).to.deep.equal([undefined, true]);
    await until(() => hosts().length === 1, `${ON}: the second to leave`, 4000);
    expect(document.activeElement === part('confirm', first), `${ON}: focus in the first`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await answered(0);
    expect(answers, ON).to.deep.equal([false, true]);
    await gone();
    expect(document.activeElement === opener, ON).to.equal(true);
  });

  it('asked at the keydown of an Enter that is held, it is not answered by it (CONTROL: pressed anew, it is)', async () => {
    let heard = 0;
    const count = () => heard++;
    window.addEventListener('keydown', count);
    opener.addEventListener('keydown', (event) => event.key === 'Enter' && ask(), { once: true });
    await sendKeys({ down: 'Enter' });
    await sendKeys({ down: 'Enter' });
    await sendKeys({ down: 'Enter' });
    await sendKeys({ up: 'Enter' });
    await until(() => heard === 3, `${ON}: the keys to be heard`, 2000);
    window.removeEventListener('keydown', count);
    /** An answer of theirs would have closed the dialog in the key's own task. */
    expect([hosts().length, dialogOf(hosts()[0])?.open], ON).to.deep.equal([1, true]);
    await sendKeys({ press: 'Enter' });
    await answered();
    expect(answers[0], `${ON}: CONTROL`).to.equal(true);
    await gone();
  });

  it('with a wait the focus is on cancel, and a click and an Enter held on confirm answer nothing until it is over (CONTROL: after it a click does)', async () => {
    ask({ wait: 1500 });
    const from = performance.now();
    expect(document.activeElement === part('cancel'), `${ON}: the first focus`).to.equal(true);
    expect(getComputedStyle(part('confirm')).opacity, ON).to.equal('0.55');
    await sendMouse({ type: 'click', position: middle(part('confirm')) });
    part('confirm').focus();
    expect(document.activeElement === part('confirm'), `${ON}: it can be reached`).to.equal(true);
    await sendKeys({ down: 'Enter' });
    await sendKeys({ down: 'Enter' });
    /** Slower than the wait, this machine's presses would say nothing. */
    expect(performance.now() - from, `${ON}: CONTROL, still waiting`).to.be.below(1500);
    expect([part('confirm').getAttribute('aria-disabled'), dialogOf(hosts()[0]).open], ON).to.deep.equal(['true', true]);
    await until(() => !part('confirm').hasAttribute('aria-disabled'), `${ON}: the wait to be over`, 20000);
    expect(performance.now() - from, ON).to.be.at.least(1400);
    await sendKeys({ down: 'Enter' });
    await sendKeys({ up: 'Enter' });
    expect(dialogOf(hosts()[0]).open, `${ON}: the Enter held from before`).to.equal(true);
    await sendMouse({ type: 'click', position: middle(part('confirm')) });
    await answered();
    expect(answers[0], `${ON}: CONTROL`).to.equal(true);
    await gone();
  });

  it('a Space that goes down on confirm in the wait and up after it answers nothing (CONTROL: pressed anew, it is true)', async () => {
    ask({ wait: 1500 });
    part('confirm').focus();
    let released = 0;
    const count = (event) => event.key === ' ' && released++;
    window.addEventListener('keyup', count);
    await sendKeys({ down: 'Space' });
    expect(part('confirm').getAttribute('aria-disabled'), `${ON}: CONTROL, still waiting`).to.equal('true');
    await until(() => !part('confirm').hasAttribute('aria-disabled'), `${ON}: the wait to be over`, 20000);
    await sendKeys({ up: 'Space' });
    await until(() => released === 1, `${ON}: the key to be let go`, 2000);
    window.removeEventListener('keyup', count);
    expect([answers[0], hosts().length, dialogOf(hosts()[0])?.open], ON).to.deep.equal([undefined, 1, true]);
    await sendKeys({ press: 'Space' });
    await answered();
    expect(answers[0], `${ON}: CONTROL`).to.equal(true);
    await gone();
  });

  it('a signal closes it, and an opening the page cancels is false', async () => {
    const off = new AbortController();
    ask({ signal: off.signal });
    expect(dialogOf(hosts()[0]).open, `${ON}: CONTROL`).to.equal(true);
    off.abort();
    await answered();
    expect(answers[0], ON).to.equal(false);
    await gone();
    const refuse = (event) => event.preventDefault();
    document.addEventListener('beforetoggle', refuse, { capture: true });
    ask();
    document.removeEventListener('beforetoggle', refuse, { capture: true });
    await answered(1);
    expect(answers[1], ON).to.equal(false);
    await gone();
  });

  it('a line break in the body is one on the screen, and the buttons are at least 24px high', async () => {
    ask();
    const lines = (text) => {
      part('description').textContent = text;
      return part('description').getBoundingClientRect().height;
    };
    expect(lines('a\nb'), ON).to.be.greaterThan(lines('a b') * 1.5);
    for (const name of ['cancel', 'confirm']) expect(part(name).getBoundingClientRect().height, `${ON}: ${name}`).to.be.at.least(24);
    expect(getComputedStyle(part('confirm')).backgroundColor, `${ON}: they do not look alike`).to.not.equal(getComputedStyle(part('cancel')).backgroundColor);
    await sendKeys({ press: 'Escape' });
    await answered();
    await gone();
  });

  it('asked at the keydown of a Space that is held, it is not answered by it (CONTROL: pressed anew, it is)', async () => {
    let released = 0;
    const count = (event) => event.key === ' ' && released++;
    window.addEventListener('keyup', count);
    opener.addEventListener('keydown', (event) => event.key === ' ' && ask(), { once: true });
    await sendKeys({ down: 'Space' });
    expect(document.activeElement === part('confirm'), `${ON}: CONTROL, the focus is on confirm`).to.equal(true);
    await sendKeys({ down: 'Space' });
    await sendKeys({ down: 'Space' });
    await sendKeys({ up: 'Space' });
    await until(() => released === 1, `${ON}: the key to be let go`, 2000);
    window.removeEventListener('keyup', count);
    /** A press by it would have closed the dialog in the key's own task. */
    expect([hosts().length, dialogOf(hosts()[0])?.open], ON).to.deep.equal([1, true]);
    await sendKeys({ press: 'Space' });
    await answered();
    expect(answers[0], `${ON}: CONTROL`).to.equal(true);
    await gone();
  });

  it(`CONTROL: the question is a <${tag}>`, async () => {
    ask();
    expect([hosts()[0].localName, dialogOf(hosts()[0]).matches(':modal')], ON).to.deep.equal([tag, true]);
    await sendKeys({ press: 'Escape' });
    await answered();
    await gone();
  });
};
