/**
 * **<vera-command-palette> in the three engines: what jsdom cannot answer.** A real modal dialog, real keys and presses, a link
 * followed from a closed dialog, where focus goes before and after a command, an Enter held down, Escape in a search field
 * with a text, the shortcut reaching the page before the browser takes it, the active command in view, a shadow root,
 * `<vera-dialog>`, the look, and axe-core's rules (its control: axe reports a link left inside an option). No row opens a real
 * page: `window.open` is replaced. A real IME, a phone and screen readers are by hand.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/command-palette';
import '@vera-components/dialog';
import '@vera-components/popover';
import { ENGINE, ON } from './engine.js';
import { ever, frames, until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const made = [];
const url = location.href;
const { open: windowOpen } = window;
afterEach(async () => {
  /** A key a row that failed left down would repeat in the next one. */
  await sendKeys({ up: 'Enter' });
  window.open = windowOpen;
  for (const node of made.splice(0)) node.remove();
  history.replaceState(null, '', url);
  window.scrollTo(0, 0);
  await emulateMedia({ forcedColors: 'none' });
});

/** Those that a palette can break: the test page around it is no page. */
const AXE_RULES = ['aria-allowed-attr', 'aria-dialog-name', 'aria-input-field-name', 'aria-required-attr', 'aria-required-children', 'aria-required-parent', 'aria-valid-attr-value', 'duplicate-id-aria', 'label', 'list', 'listitem', 'nested-interactive'];
/** A palette in a popover at its button, with a field after both. */
const POPOVER = (host = '', kind = 'auto', items = ITEMS) =>
  `<button type="button" class="at" popovertarget="vcp-pop" style="margin-inline-start:120px">Insert</button><div id="vcp-pop" popover="${kind}" data-vera-popover role="dialog" aria-label="Insert" style="inline-size:18rem"><vera-command-palette${host}><input type="search" placeholder="Find"><ul>${items}</ul></vera-command-palette></div><input class="after" aria-label="After" style="position:fixed;inset-block-end:0;inset-inline-end:0">`;

/** The modifier `mod` is, as the element tells it. */
const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const ITEMS =
  '<li><strong>Pages</strong><ul><li><a href="#vcp-reset">Reset</a></li><li><a href="#vcp-settings" data-keywords="preferences">Settings</a></li></ul></li>' +
  '<li><button type="button" value="new">New file <kbd>Ctrl+N</kbd></button></li>';
const MANY = Array.from({ length: 60 }, (_, at) => `<li><button type="button">Room ${at}</button></li>`).join('');
const PALETTE = (items = ITEMS, host = '', after = '') =>
  `<vera-command-palette${host}><dialog aria-label="Commands"><input type="search" placeholder="Type a command"><ul>${items}</ul>${after}</dialog></vera-command-palette>`;
/** The markup in a holder after an opener that has focus, or in a shadow root on it. */
const mount = async (markup, shadow = false) => {
  const holder = document.body.appendChild(document.createElement('div'));
  holder.lang = 'en-US';
  made.push(holder);
  const root = shadow ? holder.attachShadow({ mode: 'open' }) : holder;
  root.innerHTML = `<button type="button" class="opener">Open</button>${markup}`;
  await frames(2);
  const $ = (selector) => root.querySelector(selector);
  const $$ = (selector) => [...root.querySelectorAll(selector)];
  const at = shadow ? root : document;
  $('.opener').focus();
  return {
    $,
    $$,
    holder,
    host: $('vera-command-palette'),
    get input() {
      return $('vera-command-palette input');
    },
    dialog: () => $('vera-command-palette').closest('dialog') ?? $('vera-command-palette > dialog'),
    isOpen: () => ($('vera-command-palette').closest('dialog') ?? $('vera-command-palette > dialog')).matches(':modal'),
    /** The node is the one with focus, as a boolean. */
    has: (node) => at.activeElement === node,
    active: () => {
      const id = $('vera-command-palette input').getAttribute('aria-activedescendant');
      return id === null ? null : at.getElementById(id);
    },
    shown: () => $$('[role="option"]').filter((node) => node.getClientRects().length > 0).map((node) => node.textContent),
  };
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
};
const press = (node) => sendMouse({ type: 'click', position: center(node) });

describe('vera-command-palette', () => {
  it('show(): a modal with focus in the input; typing finds, and Enter follows a link from the closed dialog', async () => {
    const c = await mount(PALETTE());
    expect(c.isOpen(), `${ON}: CONTROL, closed at first`).to.equal(false);
    c.host.show();
    expect([c.isOpen(), c.has(c.input), c.active()?.textContent], ON).to.deep.equal([true, true, 'Reset']);
    await sendKeys({ type: 'set' });
    expect([c.shown(), c.active()?.textContent], ON).to.deep.equal([['Reset', 'Settings'], 'Settings']);
    expect(location.hash, `${ON}: CONTROL`).to.equal('');
    await sendKeys({ press: 'Enter' });
    await until(() => location.hash === '#vcp-settings', `${ON}: the link was followed`, 2000);
    expect([c.isOpen(), c.has(c.$('.opener'))], `${ON}: closed, and focus is back`).to.deep.equal([false, true]);
  });

  it('opened by showModal alone, it is served before the next frame, and the last text is gone', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await sendKeys({ type: 'new' });
    expect(c.shown().length, `${ON}: CONTROL`).to.equal(1);
    c.dialog().close();
    await frames(1);
    c.dialog().showModal();
    await frames(1);
    expect([c.input.value, c.shown().length, c.has(c.input)], ON).to.deep.equal(['', 3, true]);
  });

  it('the shortcut reaches the page, opens it, and closes it again', async () => {
    const c = await mount(PALETTE(ITEMS, ' shortcut="mod+k"'));
    const heard = [];
    const listen = (event) => heard.push(event.defaultPrevented);
    window.addEventListener('keydown', listen);
    await sendKeys({ press: `${MOD}+k` });
    await until(c.isOpen, `${ON}: open`, 2000);
    expect(c.has(c.input), ON).to.equal(true);
    await sendKeys({ press: `${MOD}+k` });
    await until(() => !c.isOpen(), `${ON}: closed`, 2000);
    window.removeEventListener('keydown', listen);
    expect(heard.filter(Boolean).length, `${ON}: both presses were taken from the browser`).to.equal(2);
    c.host.removeAttribute('shortcut');
    await frames(1);
    /** Another key of the same kind, since the browser may have this one. */
    c.host.setAttribute('shortcut', 'alt+j');
    await frames(1);
    await sendKeys({ press: 'Alt+j' });
    await until(c.isOpen, `${ON}: CONTROL, the attribute is what is heard`, 2000);
  });

  it('a command that focuses a field keeps that focus, and one that opens a dialog is in it', async () => {
    const c = await mount(`<input class="field" aria-label="Field"><dialog class="next" aria-label="Next"><button type="button" class="in">In</button></dialog>${PALETTE('<li><button type="button" class="a">Focus</button></li><li><button type="button" class="b">Open</button></li>')}`);
    const activated = [];
    c.$('.a').addEventListener('click', () => {
      activated.push(navigator.userActivation?.isActive ?? true);
      c.$('.field').focus();
    });
    c.$('.b').addEventListener('click', () => c.$('.next').showModal());
    c.host.show();
    await sendKeys({ press: 'Enter' });
    await frames(2);
    expect([c.isOpen(), c.has(c.$('.field')), activated], ON).to.deep.equal([false, true, [true]]);
    c.host.show();
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    await frames(2);
    expect([c.isOpen(), c.$('.next').matches(':modal'), c.has(c.$('.in'))], ON).to.deep.equal([false, true, true]);
  });

  it('a press on a command runs it, and on one that stays focus stays in the input; CONTROL: a press on a field beside it takes focus', async () => {
    const c = await mount(PALETTE('<li><button type="button" data-stay>Stay <kbd>S</kbd></button></li><li><a href="#vcp-pressed">Go</a></li>', '', '<input class="other" aria-label="Other">'));
    const log = [];
    c.host.addEventListener('beforecommand', (event) => log.push(event.detail.value));
    c.$('button[data-stay]').addEventListener('click', () => log.push('clicked'));
    c.host.show();
    await frames(2);
    await press(c.$('kbd'));
    expect([log, c.isOpen(), c.has(c.input)], ON).to.deep.equal([['Stay', 'clicked'], true, true]);
    await press(c.$('.other'));
    expect(c.has(c.$('.other')), `${ON}: CONTROL`).to.equal(true);
    await press(c.$('a'));
    await until(() => location.hash === '#vcp-pressed', `${ON}: followed`, 2000);
    expect(c.isOpen(), ON).to.equal(false);
  });

  it('canceled, a press follows no link and the dialog stays; CONTROL: not canceled, it does', async () => {
    const c = await mount(PALETTE('<li><a href="#vcp-canceled">Go</a></li>'));
    c.host.addEventListener('beforecommand', (event) => event.preventDefault(), { once: true });
    c.host.show();
    await frames(2);
    await press(c.$('a'));
    await frames(2);
    expect([location.hash, c.isOpen()], ON).to.deep.equal(['', true]);
    await press(c.$('a'));
    await until(() => location.hash === '#vcp-canceled', `${ON}: CONTROL`, 2000);
  });

  it('Control with Enter on a link asks for a new page, once, and follows nothing here; on a button it is a click', async () => {
    const c = await mount(PALETTE());
    const asked = [];
    window.open = (...args) => (asked.push(args), null);
    let clicks = 0;
    c.$('button[value]').addEventListener('click', () => clicks++);
    c.host.show();
    await sendKeys({ press: 'Control+Enter' });
    expect([asked.length, asked[0]?.[0].endsWith('#vcp-reset'), asked[0]?.slice(1), location.hash, c.isOpen()], ON).to.deep.equal([1, true, ['_blank', 'noopener'], '', false]);
    c.host.show();
    await sendKeys({ type: 'new' });
    await sendKeys({ press: 'Control+Enter' });
    expect([asked.length, clicks], ON).to.deep.equal([1, 1]);
  });

  it('an Enter held down after a command does not press the button that has focus again; CONTROL: a new one does', async () => {
    const c = await mount(PALETTE());
    let pressed = 0;
    c.$('.opener').addEventListener('click', () => pressed++);
    c.host.show();
    await sendKeys({ type: 'new' });
    await sendKeys({ down: 'Enter' });
    await until(() => c.has(c.$('.opener')), `${ON}: focus is back`, 2000);
    await sendKeys({ down: 'Enter' });
    await sendKeys({ down: 'Enter' });
    await frames(2);
    expect([pressed, c.isOpen()], ON).to.deep.equal([0, false]);
    await sendKeys({ up: 'Enter' });
    await sendKeys({ press: 'Enter' });
    await until(() => pressed === 1, `${ON}: CONTROL`, 2000);
  });

  it('Escape with a text in the search field closes the dialog at once, and cancel can refuse it', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await sendKeys({ type: 'set' });
    expect(c.input.value, `${ON}: CONTROL`).to.equal('set');
    let refused = 0;
    c.dialog().addEventListener('cancel', (event) => (refused++, event.preventDefault()), { once: true });
    await sendKeys({ press: 'Escape' });
    await frames(2);
    expect([refused, c.isOpen()], `${ON}: refused`).to.deep.equal([1, true]);
    await sendKeys({ press: 'Escape' });
    await until(() => !c.isOpen(), `${ON}: closed`, 2000);
    expect(c.has(c.$('.opener')), ON).to.equal(true);
  });

  it('the active command is in view in the list, the group\'s name over the first, and the page behind does not move', async () => {
    const c = await mount(`<div style="block-size:3000px"></div>${PALETTE(`<li><strong>Rooms</strong><ul>${MANY}</ul></li>`)}`);
    window.scrollTo(0, 400);
    await frames(1);
    const before = window.scrollY;
    expect(before, `${ON}: CONTROL, the page is scrolled`).to.be.greaterThan(0);
    c.host.show();
    const inView = (node) => {
      const box = node.getBoundingClientRect();
      const list = c.$('[role="listbox"]').getBoundingClientRect();
      return box.top >= list.top - 1 && box.bottom <= list.bottom + 1;
    };
    await sendKeys({ press: 'ArrowUp' });
    await frames(1);
    expect([c.active().textContent, inView(c.active()), inView(c.$('strong'))], ON).to.deep.equal(['Room 59', true, false]);
    expect(c.$('[role="listbox"]').scrollTop, `${ON}: CONTROL, the list scrolled`).to.be.greaterThan(0);
    await sendKeys({ press: 'ArrowDown' });
    await frames(1);
    expect([c.active().textContent, inView(c.active()), inView(c.$('strong'))], ON).to.deep.equal(['Room 0', true, true]);
    expect(window.scrollY, ON).to.equal(before);
  });

  it('Tab goes to what is after the list, and to no command', async () => {
    const c = await mount(PALETTE(MANY, '', '<input class="after" aria-label="After">'));
    c.host.show();
    await frames(1);
    await sendKeys({ press: 'Tab' });
    expect(c.has(c.$('.after')), ON).to.equal(true);
  });

  it('what is said is in the dialog, where a modal leaves it heard', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await sendKeys({ type: 'zzz' });
    await until(() => c.dialog().querySelector('[data-vera-announce]')?.textContent.includes('No results'), `${ON}: said`, 4000);
    expect([c.isOpen(), c.has(c.input)], ON).to.deep.equal([true, true]);
  });

  it('in a shadow root: opened by the shortcut, the active command resolved in its own root, and run', async () => {
    const c = await mount(PALETTE(ITEMS, ' shortcut="alt+j"'), true);
    await sendKeys({ press: 'Alt+j' });
    await until(c.isOpen, `${ON}: open`, 2000);
    expect([c.has(c.input), c.active()?.textContent], ON).to.deep.equal([true, 'Reset']);
    if ('ariaActiveDescendantElement' in c.input) expect(c.input.ariaActiveDescendantElement === c.active(), `${ON}: the engine resolves it`).to.equal(true);
    await sendKeys({ press: 'Enter' });
    await until(() => location.hash === '#vcp-reset', `${ON}: followed`, 2000);
    expect(c.has(c.$('.opener')), ON).to.equal(true);
  });

  it('in a <vera-dialog>: its trigger opens it, a command closes it, and its look is the dialog\'s', async () => {
    const c = await mount(
      `<vera-dialog><button slot="trigger">Commands</button><dialog aria-label="Commands"><vera-command-palette><input type="search" placeholder="Type a command"><ul>${ITEMS}</ul></vera-command-palette></dialog></vera-dialog>`,
    );
    const dialog = c.$('vera-dialog > dialog');
    await press(c.$('[slot="trigger"]'));
    await until(() => dialog.matches(':modal') && c.active() !== null, `${ON}: open and served`, 2000);
    expect([c.has(c.input), getComputedStyle(dialog).paddingTop], ON).to.deep.equal([true, '24px']);
    await sendKeys({ press: 'Enter' });
    await until(() => !dialog.open && !c.$('vera-dialog').hasAttribute('open'), `${ON}: closed, the host too`, 2000);
    expect(location.hash, ON).to.equal('#vcp-reset');
  });

  it('in a popover: its button opens it with focus in the field in the frame it is painted in, and a command closes it before its click', async () => {
    const c = await mount(POPOVER());
    const popup = c.$('#vcp-pop');
    const open = () => popup.matches(':popover-open');
    await press(c.$('.at'));
    await until(() => open() && c.has(c.input), `${ON}: open and served`, 2000);
    await sendKeys({ type: 'set' });
    expect([c.shown(), c.active()?.textContent], ON).to.deep.equal([['Reset', 'Settings'], 'Settings']);
    await sendKeys({ press: 'Enter' });
    await until(() => location.hash === '#vcp-settings', `${ON}: the link was followed`, 2000);
    expect([open(), c.has(c.$('.at'))], `${ON}: closed, and focus is on its button`).to.deep.equal([false, true]);
    popup.showPopover();
    await frames(1);
    expect([c.has(c.input), c.input.value, c.shown().length], `${ON}: a script, one frame later`).to.deep.equal([true, '', 3]);
    popup.hidePopover();
    popup.showPopover();
    await frames(1);
    expect(c.has(c.input), `${ON}: closed and opened in one task`).to.equal(true);
  });

  it('in a popover: show() and the shortcut place it at its button, as a press does', async () => {
    const c = await mount(POPOVER(' shortcut="alt+j"'));
    const popup = c.$('#vcp-pop');
    const place = () => [popup.getBoundingClientRect().left, popup.getBoundingClientRect().top].map(Math.round);
    const close = async () => {
      popup.hidePopover();
      await frames(2);
    };
    await press(c.$('.at'));
    await frames(2);
    const pressed = place();
    await close();
    c.host.show();
    await frames(2);
    expect([place(), c.has(c.input)], `${ON}: show()`).to.deep.equal([pressed, true]);
    await close();
    await sendKeys({ press: 'Alt+j' });
    await until(() => popup.matches(':popover-open'), `${ON}: the shortcut`, 2000);
    await frames(2);
    expect([place(), c.has(c.input)], `${ON}: the shortcut`).to.deep.equal([pressed, true]);
    await close();
    await sendKeys({ press: 'Alt+j' });
    await until(() => popup.matches(':popover-open'), `${ON}: again`, 2000);
    await sendKeys({ press: 'Alt+j' });
    await until(() => !popup.matches(':popover-open'), `${ON}: and it closes it`, 2000);
  });

  it('in a popover: Escape closes it with a text typed, one that is manual too, and focus goes back; a press outside closes the auto one alone', async () => {
    for (const kind of ['auto', 'manual']) {
      const c = await mount(POPOVER('', kind));
      const popup = c.$('#vcp-pop');
      const open = () => popup.matches(':popover-open');
      c.$('.at').focus();
      c.host.show();
      await sendKeys({ type: 'set' });
      expect([open(), c.input.value], `${ON}, ${kind}: CONTROL`).to.deep.equal([true, 'set']);
      await sendKeys({ press: 'Escape' });
      await until(() => !open(), `${ON}, ${kind}: closed by one Escape`, 2000);
      expect(c.has(c.$('.at')), `${ON}, ${kind}: focus is back`).to.equal(true);
      c.$('.after').focus();
      c.host.show();
      await sendKeys({ press: 'Escape' });
      await until(() => !open(), `${ON}, ${kind}: closed again`, 2000);
      expect(c.has(c.$('.after')), `${ON}, ${kind}: back where it was, not at the button`).to.equal(true);
      c.host.show();
      await frames(2);
      await press(c.$('.after'));
      await frames(2);
      expect([open(), c.has(c.$('.after'))], `${ON}, ${kind}: a press outside`).to.deep.equal([kind === 'manual', true]);
      made.pop().remove();
    }
  });

  it('in a popover: a list the page writes while a press outside closes it is no new opening', async () => {
    const c = await mount(POPOVER());
    const popup = c.$('#vcp-pop');
    let closings = 0;
    /** After the palette's own listener, which was added as the element came in. */
    popup.addEventListener('beforetoggle', (event) => {
      if (event.newState !== 'closed') return;
      closings++;
      c.$('ul').replaceChildren();
    });
    c.host.show();
    await sendKeys({ type: 'set' });
    let inputs = 0;
    c.host.addEventListener('input', () => inputs++);
    await sendKeys({ type: 't' });
    expect([inputs, c.input.value], `${ON}: CONTROL`).to.deep.equal([1, 'sett']);
    await press(c.$('.after'));
    await until(() => !popup.matches(':popover-open'), `${ON}: closed`, 2000);
    await frames(2);
    expect([closings, inputs, c.input.value, c.has(c.$('.after'))], ON).to.deep.equal([1, 1, 'sett', true]);
  });

  it('in a popover in a modal dialog: the shortcut opens it, Escape closes it alone, and the next closes the dialog', async () => {
    const c = await mount(`<dialog class="around" aria-label="Around">${POPOVER(' shortcut="alt+j"')}</dialog>`);
    const popup = c.$('#vcp-pop');
    c.$('.around').showModal();
    await frames(1);
    await sendKeys({ press: 'Alt+j' });
    await until(() => popup.matches(':popover-open') && c.has(c.input), `${ON}: open`, 2000);
    await sendKeys({ press: 'Escape' });
    await until(() => !popup.matches(':popover-open'), `${ON}: closed`, 2000);
    await frames(2);
    expect(c.$('.around').open, `${ON}: the dialog stays`).to.equal(true);
    await sendKeys({ press: 'Escape' });
    await until(() => !c.$('.around').open, `${ON}: CONTROL, its own Escape`, 2000);
  });

  it('axe: an open popover has no violation', async () => {
    const c = await mount(POPOVER());
    c.host.show();
    await frames(2);
    const { violations } = await window.axe.run(c.$('#vcp-pop'), { runOnly: { type: 'rule', values: AXE_RULES } });
    expect(violations.map(({ id }) => id), ON).to.deep.equal([]);
  });

  it('the look: the active command is told, hidden hides, and data-vera-look="none" drops it and keeps the list scrolling', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await frames(1);
    const [active, other] = c.$$('[role="option"]').map((node) => getComputedStyle(node).borderInlineStartColor);
    expect(active, ON).to.not.equal(other);
    expect(getComputedStyle(c.$$('[role="option"]')[0]).display, `${ON}: CONTROL`).to.equal('flex');
    c.$$('[role="option"]')[0].hidden = true;
    expect(getComputedStyle(c.$$('[role="option"]')[0]).display, ON).to.equal('none');
    expect(getComputedStyle(c.dialog()).paddingTop, `${ON}: CONTROL`).to.equal('0px');
    c.dialog().close();
    const plain = await mount(PALETTE(MANY, ' data-vera-look="none"'));
    plain.host.show();
    await frames(1);
    expect(getComputedStyle(plain.dialog()).paddingTop, ON).to.not.equal('0px');
    const list = plain.$('[role="listbox"]');
    expect([getComputedStyle(list).overflowY, list.scrollHeight > list.clientHeight], ON).to.deep.equal(['auto', true]);
  });

  it('forced colors: where the engine emulates them, the active command is on the system\'s highlight', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await emulateMedia({ forcedColors: 'active' });
    /** The setting comes from the runner's process: waited for, longer where it must come. */
    const emulated = await ever(() => matchMedia('(forced-colors: active)').matches, ENGINE?.name === 'Chromium' ? 2000 : 500);
    await frames(2);
    /** Firefox and WebKit may emulate none, and then there is nothing to read; Chromium does, or this row reads nothing anywhere. */
    if (ENGINE?.name === 'Chromium') expect(emulated, `${ON}: CONTROL`).to.equal(true);
    if (!emulated) return;
    const probe = c.holder.appendChild(document.createElement('div'));
    probe.style.cssText = 'forced-color-adjust:none;background:Highlight';
    const [active, other] = c.$$('[role="option"]').map((node) => getComputedStyle(node).backgroundColor);
    expect(active, ON).to.equal(getComputedStyle(probe).backgroundColor);
    expect(other, `${ON}: CONTROL`).to.not.equal(active);
  });

  it('axe: the open dialog has no violation; CONTROL: a link left inside an option has one', async () => {
    const c = await mount(PALETTE());
    c.host.show();
    await frames(2);
    const run = async () => {
      const { violations } = await window.axe.run(c.holder, {
        runOnly: {
          type: 'rule',
          values: AXE_RULES,
        },
      });
      return violations.map(({ id }) => id);
    };
    expect(await run(), ON).to.deep.equal([]);
    const row = c.$('button[value]').parentElement;
    row.setAttribute('role', 'option');
    row.innerHTML = '<a href="#x">Link</a>';
    expect(await run(), `${ON}: CONTROL`).to.include('nested-interactive');
  });

  it('filter="fuzzy": the commands are drawn best first, groups with them, and the arrows go down the page in that order', async () => {
    const c = await mount(
      PALETTE(
        '<li><strong>A</strong><ul><li><button type="button">Reset</button></li><li><button type="button">Settings</button></li></ul></li>' +
          '<li><strong>B</strong><ul><li><button type="button">Set up</button></li></ul></li>',
        ' filter="fuzzy"',
      ),
    );
    c.host.show();
    await frames(1);
    /** The commands shown, top to bottom, as drawn. */
    const drawn = () =>
      c.$$('[role="option"]')
        .filter((node) => node.getClientRects().length > 0)
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
        .map((node) => node.textContent);
    expect(drawn(), `${ON}: CONTROL: at rest, the author's order`).to.deep.equal(['Reset', 'Settings', 'Set up']);
    await sendKeys({ type: 'set' });
    await frames(1);
    expect(drawn(), `${ON}: best first, its group with it`).to.deep.equal(['Settings', 'Reset', 'Set up']);
    const reached = [c.active()?.textContent];
    for (let i = 0; i < 2; i++) {
      await sendKeys({ press: 'ArrowDown' });
      reached.push(c.active()?.textContent);
    }
    expect(reached, `${ON}: the arrows follow what is drawn`).to.deep.equal(drawn());
  });

  it('a row\'s margins are the same at rest and while ranked: one layout either way', async () => {
    const c = await mount(PALETTE('<li style="margin:6px 0"><button type="button">Alpha</button></li><li style="margin:6px 0"><button type="button">Beta</button></li>', ' filter="fuzzy"'));
    c.host.show();
    await frames(1);
    const gap = () => {
      const [a, b] = c.$$('[role="option"]').map((node) => node.getBoundingClientRect());
      return Math.round(b.top - a.bottom);
    };
    const rest = gap();
    await sendKeys({ type: 'a' });
    await frames(1);
    expect(c.$$('li')[0].style.order, `${ON}: CONTROL: ranked`).to.equal('0');
    expect([gap(), rest >= 12], ON).to.deep.equal([rest, true]);
  });
});
