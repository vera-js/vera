/**
 * **confirm(), from @vera-components/dialog/confirm, in jsdom, through the built bundles, both builds**: what it builds, each way to
 * answer, the signal, text that is never markup, two at once, the Enter that asked, and what it says where it cannot ask. jsdom has
 * `<dialog>` with no `showModal`, so a stand-in here opens and closes it; the focus, Escape and a press outside are an engine's:
 * tests/browser/dialog-confirm.test.js.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

const { confirm } = await load('vera-components/dialog/confirm');
/** Before there is a document, as on a server. */
const served = await confirm({ title: 'x' }).catch((error) => error.message);

const said = [];
const virtualConsole = new VirtualConsole();
/** The net's named limit: jsdom cannot parse some CSS an engine accepts. */
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'HTMLDialogElement', 'HTMLButtonElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
console.warn = console.error = (...args) => said.push(String(args[0]));

const bare = await confirm({ title: 'x' }).catch((error) => error.message);
const { prototype } = dom.window.HTMLDialogElement;
const modal = new Set();
const { matches } = dom.window.Element.prototype;
dom.window.Element.prototype.matches = function (selector) {
  return selector === ':modal' ? modal.has(this) : matches.call(this, selector);
};
prototype.showModal = function () {
  this.setAttribute('open', '');
  modal.add(this);
};
/** The event comes in a task of its own, as the platform's does. */
prototype.close = function (value) {
  if (!this.hasAttribute('open')) return;
  if (value !== undefined) this.returnValue = value;
  this.removeAttribute('open');
  modal.delete(this);
  dom.window.setTimeout(() => this.dispatchEvent(new dom.window.Event('close')), 0);
};
const unregistered = await confirm({ title: 'x' }).catch((error) => error.message);
const { flush } = await load('core');
await load('vera-components/dialog');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => dom.window.setTimeout(resolve, 0));
  }
};
const hosts = () => [...document.querySelectorAll('vera-dialog')];
const part = (name, host = hosts()[0]) => host.querySelector(`[data-vera-part="${name}"]`);

test('where it cannot ask it rejects, by its code: on a server, in a DOM with no modal dialog, and with the element not registered', () => {
  for (const [message, code] of [[served, 'dialog-confirm-no-page'], [bare, 'dialog-confirm-no-page'], [unregistered, 'dialog-confirm-no-element']]) {
    assert.match(String(message), /^confirm\(\): /);
    assert.ok(message.includes(code), message);
  }
});

test('it is a dialog named by its title and described by its body, with two buttons; the confirm button is true, the cancel button false', async () => {
  for (const [press, expected] of [['confirm', true], ['cancel', false]]) {
    const answer = confirm({ title: 'Publish?', body: 'Everybody sees it.', confirmLabel: 'Publish', cancelLabel: 'Not yet' });
    await settle();
    const [host] = hosts();
    const dialog = host.firstElementChild;
    assert.deepEqual([dialog.open, dialog.getAttribute('role'), host.getAttribute('dismiss')], [true, null, 'outside']);
    assert.deepEqual([dialog.getAttribute('aria-labelledby'), dialog.getAttribute('aria-describedby')], [part('title').id, part('description').id]);
    assert.deepEqual(['title', 'description', 'cancel', 'confirm'].map((name) => part(name).textContent), ['Publish?', 'Everybody sees it.', 'Not yet', 'Publish']);
    assert.deepEqual(['cancel', 'confirm'].map((name) => part(name).hasAttribute('autofocus')), [false, true]);
    part(press).click();
    assert.equal(await answer, expected, press);
    await settle();
    assert.equal(hosts().length, 0, 'gone from the page');
  }
  assert.deepEqual(said.splice(0), []);
});

test('dangerous: an alert dialog no press outside closes, the first focus on cancel; its words default to OK and Cancel', async () => {
  const answer = confirm({ title: 'Delete?', body: 'For good.', danger: true });
  await settle();
  const [host] = hosts();
  assert.deepEqual([host.firstElementChild.getAttribute('role'), host.hasAttribute('dismiss'), host.getAttribute('data-vera-confirm')], ['alertdialog', false, 'danger']);
  assert.deepEqual(['cancel', 'confirm'].map((name) => [part(name).hasAttribute('autofocus'), part(name).textContent]), [[true, 'Cancel'], [false, 'OK']]);
  part('cancel').click();
  assert.equal(await answer, false);
  assert.deepEqual(said.splice(0), []);
});

test('its options are text, never markup', async () => {
  const text = '<img src=x onerror=alert(1)>';
  const answer = confirm({ title: text, body: text, confirmLabel: text, cancelLabel: text });
  await settle();
  assert.equal(document.querySelector('img'), null);
  assert.deepEqual(['title', 'description', 'cancel', 'confirm'].map((name) => part(name).textContent), Array(4).fill(text));
  part('cancel').click();
  await answer;
});

test('a signal closes it with false, in the task it opened in too, and one aborted already opens nothing (CONTROL: unaborted it opens)', async () => {
  const late = new AbortController();
  const waiting = confirm({ title: 'x', signal: late.signal });
  await settle();
  assert.equal(hosts().length, 1, 'CONTROL');
  late.abort();
  assert.equal(await waiting, false);
  const soon = new AbortController();
  const answer = confirm({ title: 'x', signal: soon.signal });
  const [host] = hosts();
  soon.abort();
  await settle();
  assert.deepEqual([await answer, host.firstElementChild.open, hosts().length], [false, false, 0]);
  const pending = confirm({ title: 'x', signal: soon.signal });
  assert.equal(hosts().length, 0);
  assert.equal(await pending, false);
});

test('two at once are two dialogs, each with its own answer', async () => {
  const first = confirm({ title: 'First' });
  const second = confirm({ title: 'Second' });
  await settle();
  assert.deepEqual(hosts().map((host) => part('title', host).textContent), ['First', 'Second']);
  part('confirm', hosts()[1]).click();
  assert.equal(await second, true);
  await settle();
  part('cancel').click();
  assert.equal(await first, false);
});

test('the Enter that asked presses nothing, held or on its way; one pressed anew does (CONTROL)', async () => {
  const answer = confirm({ title: 'x' });
  await settle();
  const button = part('confirm');
  const taken = (type, more = {}) => {
    const event = new dom.window.KeyboardEvent(type, { key: 'Enter', bubbles: true, cancelable: true, ...more });
    button.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.deepEqual([taken('keypress'), taken('keydown', { repeat: true })], [true, true]);
  assert.deepEqual([taken('keydown'), taken('keypress')], [false, false], 'CONTROL');
  button.click();
  assert.equal(await answer, true);
});

test('an opening the page cancels is false, and leaves nothing behind', async () => {
  const { showModal } = prototype;
  prototype.showModal = () => {};
  try {
    assert.equal(await confirm({ title: 'x' }), false);
  } finally {
    prototype.showModal = showModal;
  }
  assert.equal(hosts().length, 0);
});

test('a dangerous question with no body: development asks for one', { skip: isProduction && 'the warning is development-only' }, async () => {
  said.length = 0;
  const answer = confirm({ title: 'Delete?', danger: true });
  await settle();
  part('cancel').click();
  await answer;
  assert.equal(said.length, 1, said.join(' | '));
  assert.match(said[0], /dialog-alert-no-description/);
});

test('the Space that asked presses nothing while it is held; one pressed anew does (CONTROL)', async () => {
  const answer = confirm({ title: 'x' });
  await settle();
  const button = part('confirm');
  const taken = (type, more = {}) => !button.dispatchEvent(new dom.window.KeyboardEvent(type, { key: ' ', bubbles: true, cancelable: true, ...more }));
  assert.deepEqual([taken('keydown', { repeat: true }), taken('keypress')], [true, true]);
  assert.deepEqual([taken('keydown'), taken('keypress')], [false, false], 'CONTROL');
  button.click();
  assert.equal(await answer, true);
});

test('wait: the confirm button cannot be pressed until the frames that draw it add up to it; cancel can (CONTROL: with no wait it is pressed at once)', async () => {
  const win = dom.window;
  const { requestAnimationFrame: real } = win;
  let frames = [];
  win.requestAnimationFrame = (run) => frames.push(run);
  const frame = (now) => {
    const due = frames;
    frames = [];
    for (const run of due) run(now);
  };
  const state = () => ['cancel', 'confirm'].map((name) => part(name).hasAttribute('autofocus')).concat(part('confirm').getAttribute('aria-disabled'));
  const press = (type, more = {}) => !part('confirm').dispatchEvent(new win.KeyboardEvent(type, { key: 'Enter', bubbles: true, cancelable: true, ...more }));
  try {
    let answer = confirm({ title: 'x', body: 'y', wait: 250 });
    await settle();
    assert.deepEqual([state(), part('confirm').disabled], [[true, false, 'true'], false]);
    /** The first frame draws it; the long one is a tab that came back, and counts for 100. */
    for (const now of [5000, 5016, 65000, 65100]) frame(now);
    part('confirm').click();
    assert.deepEqual([press('keydown'), press('keypress'), press('keydown', { repeat: true })], [true, true, true], 'a key on it is taken');
    assert.deepEqual([state()[2], hosts()[0].firstElementChild.open], ['true', true]);
    frame(65140);
    assert.equal(state()[2], null);
    assert.deepEqual([press('keydown', { repeat: true }), press('keypress')], [true, true], 'the key held from before presses nothing after it');
    assert.deepEqual([press('keydown'), press('keypress')], [false, false], 'CONTROL: pressed anew');
    part('confirm').click();
    assert.equal(await answer, true);
    await settle();

    answer = confirm({ title: 'x', body: 'y', wait: 250 });
    await settle();
    const enter = new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    assert.equal(part('cancel').dispatchEvent(enter), true, 'cancel takes its keys');
    part('cancel').click();
    assert.equal(await answer, false);
    frame(70000);
    frame(70016);
    assert.deepEqual(frames, [], 'closed, it counts no more');

    for (const none of [undefined, 0, -5, NaN, '800', null, true]) {
      answer = confirm({ title: 'x', body: 'y', wait: none });
      await settle();
      assert.deepEqual([state(), frames.length], [[false, true, null], 0], String(none));
      part('confirm').click();
      assert.equal(await answer, true);
      await settle();
    }
  } finally {
    win.requestAnimationFrame = real;
  }
});
