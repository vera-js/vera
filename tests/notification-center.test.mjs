/**
 * **<vera-notification-center> over the author's own button, popover and lists, in jsdom, through the built bundle, both
 * builds**: what is counted and said, the four ways a row is marked, focus after each, a framework that cancels and renders,
 * which rows have arrived and which have not, hostile text, what is given back, two on a page, and the development warnings.
 * jsdom has no popovers: `popovers.mjs` stands in. The second that arrivals wait is made 20 ms here, so a row that says
 * nothing was said ends with one that is (its control) and reads the whole list. Real focus, Escape, a held key, placement
 * and the look are the browser rows'.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';
import { popovers } from './popovers.mjs';
import { lend } from '../packages/components/notification-center/src/notification-center/lent.ts';

/** The net's named limit: jsdom cannot parse some CSS an engine accepts (anchor positioning, @starting-style). */
const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
const dom = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];
console.warn = (...args) => said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));
const open = popovers(win);

const realTimeout = win.setTimeout;
/** The waits of a second that were asked for, so a changed length is red here and not a slow suite. */
let seconds = 0;
win.setTimeout = (fn, ms, ...rest) => {
  if (ms === 1000) seconds++;
  return realTimeout.call(win, fn, ms === 1000 ? 20 : ms, ...rest);
};

const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/notification-center');

const pause = (ms) => new Promise((resolve) => realTimeout.call(win, resolve, ms));
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await pause(0);
  }
  flush();
};
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const host = () => $('vera-notification-center');
const part = (name) => $(`[data-vera-part="${name}"]`);
const row = (name) => $(`#${name}`);
const readOf = (name) => row(name).querySelector('[data-vera-part="read"]');
const isUnread = (name) => row(name).hasAttribute('data-unread');
/** What the count part shows, and what it says. */
const count = (at = 0) => [...$$('[data-vera-part="count"]')[at].children].map((each) => each.textContent);
const READ = '<button type="button" data-vera-part="read">Mark as read</button>';
const ROW = (name, more = ' data-unread', text = `About ${name}`) => `<li id="${name}"${more}><a href="#to-${name}">${text}</a> ${READ}</li>`;
const INBOX = (rows, attributes = '', id = 'inbox') =>
  `<vera-notification-center${attributes}><button type="button" popovertarget="${id}" data-vera-part="trigger">Notifications <span data-vera-part="count">7</span></button>` +
  `<div id="${id}" popover="" data-vera-part="popup" aria-label="Notifications"><button type="button" data-vera-part="read-all">Mark all as read</button>` +
  `<ul>${rows}</ul><p data-vera-part="empty">Nothing new.</p></div></vera-notification-center>`;
const fresh = async (markup) => {
  document.body.innerHTML = '';
  open.clear();
  await settle();
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return host();
};
const click = async (node, more = {}) => {
  const event = new win.MouseEvent(more.type ?? 'click', { bubbles: true, cancelable: true, composed: true, detail: 1, ...more });
  node.dispatchEvent(event);
  await settle();
  return event;
};
/** The focused node's id or part, or its row's id and tag. */
const focused = () => {
  const at = document.activeElement;
  return at.getAttribute('data-vera-part') ?? `${at.closest('li')?.id ?? ''} ${at.localName}`.trim();
};
const heard = () => {
  const log = [];
  for (const type of ['beforenotificationread', 'notificationread'])
    document.body.addEventListener(type, (event) => log.push([type, event.detail.reason, event.detail.items.map((item) => item.id).join(), event.detail.items.every((item) => item.hasAttribute('data-unread'))]));
  return log;
};
/** Everything announced since `fresh`, once every wait is over: 20 ms, then the region's first write, then the text's. */
const announced = async () => {
  await pause(350);
  return $$('[data-vera-announce] > div').map((each) => each.textContent);
};
const prepend = (markup) => $('ul').insertAdjacentHTML('afterbegin', markup);
const codes = () => said.map((line) => /\(([a-z-]+)\)'?\s*$/.exec(line)?.[1] ?? line);

test('lend: an attribute goes back where it is still as written, and what the page wrote since stays', () => {
  const node = document.createElement('p');
  node.setAttribute('a', 'mine');
  node.setAttribute('c', 'mine');
  const lent = lend();
  lent.write(node, 'a', 'ours');
  lent.write(node, 'a', 'ours again');
  lent.write(node, 'b', 'ours');
  lent.write(node, 'c', null);
  lent.write(node, 'd', 'ours');
  assert.deepEqual(['a', 'b', 'c', 'd'].map((name) => node.getAttribute(name)), ['ours again', 'ours', null, 'ours'], 'CONTROL: written');
  node.setAttribute('d', 'the page');
  lent.giveBack(() => false);
  assert.equal(node.getAttribute('a'), 'ours again', 'CONTROL: not asked for');
  lent.undo(node, 'b');
  assert.deepEqual([node.getAttribute('b'), node.getAttribute('a')], [null, 'ours again'], 'one alone');
  lent.giveBack(() => true);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((name) => node.getAttribute(name)), ['mine', null, 'mine', 'the page']);
  lent.write(node, 'a', 'ours');
  node.setAttribute('a', 'the page');
  lent.write(node, 'a', 'ours');
  lent.giveBack(() => true);
  assert.equal(node.getAttribute('a'), 'the page', 'written over the page\'s own since: that one goes back');
});

test('at rest: the count is the unread rows, to see and to hear, the popup is a named dialog, and nothing is moved or warned', async () => {
  await fresh(INBOX(ROW('a') + ROW('b') + ROW('c', '')));
  assert.deepEqual(count(), ['2', '2 unread']);
  assert.equal($('[data-vera-part="count"] > span').getAttribute('aria-hidden'), 'true', 'only the words are heard');
  assert.deepEqual(['role', 'tabindex', 'aria-label'].map((name) => part('popup').getAttribute(name)), ['dialog', '-1', 'Notifications']);
  assert.equal(part('trigger').getAttribute('aria-haspopup'), 'dialog');
  assert.deepEqual($$('li').map((each) => each.id), ['a', 'b', 'c']);
  assert.deepEqual(['a', 'b', 'c'].map((name) => readOf(name).hidden), [false, false, true]);
  assert.deepEqual([part('empty').hidden, part('read-all').hasAttribute('aria-disabled')], [true, false]);
  assert.deepEqual(said, []);
});

test('the count at 0, 1, 99 and 100, and over a max of its own', async () => {
  const rows = (n) => Array.from({ length: n }, (_, at) => ROW(`n${at}`)).join('');
  await fresh(INBOX(ROW('a', '')));
  assert.equal(part('count').childNodes.length, 0);
  for (const [n, max, expected] of [[1, '', ['1', '1 unread']], [99, '', ['99', '99 unread']], [100, '', ['99+', '100 unread']], [3, ' max="2"', ['2+', '3 unread']], [3, ' max="none"', ['3', '3 unread']]]) {
    await fresh(INBOX(rows(n), max));
    assert.deepEqual(count(), expected, `${n}${max}`);
  }
  host().setAttribute('max', '1');
  await settle();
  assert.deepEqual(count(), ['1+', '3 unread'], 'followed');
});

test('the count follows data-unread, and data-unread="false" is read', async () => {
  await fresh(INBOX(ROW('a') + ROW('b', ' data-unread="false"')));
  assert.deepEqual(count(), ['1', '1 unread']);
  row('b').setAttribute('data-unread', 'true');
  await settle();
  assert.deepEqual(count(), ['2', '2 unread']);
  assert.equal(readOf('b').hidden, false);
  row('a').setAttribute('data-unread', 'false');
  row('b').removeAttribute('data-unread');
  await settle();
  assert.equal(part('count').childNodes.length, 0);
});

test('the words take the language\'s plural form, else the one form, else English', async () => {
  const forms = ' count-message="{count} other" count-message-few="{count} few"';
  await fresh(`<div lang="pl">${INBOX(ROW('a') + ROW('b'), forms)}</div>`);
  assert.equal(new Intl.PluralRules('pl').select(2), 'few', 'CONTROL: this Node has the language');
  assert.equal(count()[1], '2 few');
  await fresh(`<div lang="no language">${INBOX(ROW('a') + ROW('b'), ' count-message="{count} other, of {count}"')}</div>`);
  assert.equal(count()[1], '2 other, of 2');
});

test('rows are the list items of the element: not those of a list in a row or in a nav, and the element may be in a list itself', async () => {
  await fresh(`<nav><ul><li>${INBOX(`<li id="a" data-unread><a href="#a">A</a><ul><li data-unread="false">In it</li></ul></li>`)}</li></ul></nav>`);
  host().insertAdjacentHTML('beforeend', '<nav><ul><li>All</li></ul></nav>');
  await settle();
  assert.deepEqual($$('[data-vera-notification-center="row"]').map((each) => each.id), ['a']);
  assert.deepEqual(count(), ['1', '1 unread']);
});

test('the items of a menu or of tabs are not rows (CONTROL: with role="list" they are)', async () => {
  for (const [role, rows] of [['menu', 0], ['tablist', 0], ['list', 1]]) {
    const el = await fresh(INBOX(''));
    el.querySelector('[data-vera-part="popup"]').insertAdjacentHTML('afterbegin', `<ul role="${role}" id="other"><li data-unread>Settings<ul><li data-unread>Sound</li></ul></li></ul>`);
    await settle();
    assert.equal($$('[data-vera-notification-center="row"]').length, rows, role);
    assert.equal(part('empty').hidden, rows > 0, role);
  }
});

test('the link of an unread row is described by its word, beside what the author wrote there, and not once it is read', async () => {
  await fresh(INBOX(`<li id="a" data-unread><a href="#1" aria-describedby="mine">One</a> ${READ}</li><li id="b" data-unread><a href="#2">Two</a> <b data-vera-part="unread">New</b></li>${ROW('c', '')}`));
  const described = (name) => (row(name).querySelector('a').getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  const words = (name) => described(name).map((id) => document.getElementById(id)?.textContent ?? id);
  assert.deepEqual([words('a'), words('b'), words('c')], [['mine', 'Unread'], ['New'], []]);
  await click(readOf('a'));
  row('b').removeAttribute('data-unread');
  await settle();
  assert.deepEqual([described('a'), row('b').querySelector('a').hasAttribute('aria-describedby')], [['mine'], false]);
  row('a').setAttribute('data-unread', '');
  await settle();
  assert.deepEqual(words('a'), ['mine', 'Unread'], 'CONTROL');
  const link = row('a').querySelector('a');
  host().remove();
  await settle();
  assert.equal(link.getAttribute('aria-describedby'), 'mine', 'given back as a token');
});

test('the row\'s button: asked first, then the mark, the count and the event; focus goes to the row\'s link', async () => {
  await fresh(INBOX(ROW('a') + ROW('b')));
  const log = heard();
  let counts = [];
  document.body.addEventListener('notificationread', () => (counts = count()), { once: true });
  readOf('b').focus();
  assert.equal(focused(), 'read', 'CONTROL');
  await click(readOf('b'));
  assert.deepEqual(log, [['beforenotificationread', 'button', 'b', true], ['notificationread', 'button', 'b', false]]);
  assert.deepEqual(counts, ['1', '1 unread'], 'the event comes after the count');
  assert.deepEqual([isUnread('a'), isUnread('b')], [true, false]);
  assert.equal(readOf('b').hidden, true);
  assert.equal(focused(), 'b a');
});

test('a row with no link: focus goes to the popup; with no popup, to the button that marks all', async () => {
  const bare = `<li id="a" data-unread>Hello ${READ}</li>`;
  await fresh(INBOX(bare));
  readOf('a').focus();
  await click(readOf('a'));
  assert.equal(focused(), 'popup');
  await fresh(`<vera-notification-center><button type="button" data-vera-part="read-all">All</button><ul>${bare}</ul></vera-notification-center>`);
  readOf('a').focus();
  await click(readOf('a'));
  assert.equal(focused(), 'read-all');
});

test('mark all: every unread row at once, focus stays, the button is aria-disabled, and a press on it then says nothing', async () => {
  await fresh(INBOX(ROW('a') + ROW('b', '') + ROW('c')));
  const log = heard();
  part('read-all').focus();
  await click(part('read-all'));
  assert.deepEqual(log, [['beforenotificationread', 'all', 'a,c', true], ['notificationread', 'all', 'a,c', false]]);
  assert.equal(focused(), 'read-all');
  assert.deepEqual([part('read-all').getAttribute('aria-disabled'), part('read-all').disabled], ['true', false]);
  await click(part('read-all'));
  assert.equal(log.length, 2);
  row('a').setAttribute('data-unread', '');
  await settle();
  assert.equal(part('read-all').hasAttribute('aria-disabled'), false);
  part('read-all').setAttribute('aria-disabled', 'true');
  await click(part('read-all'));
  assert.equal(log.length, 2, 'the author\'s own is kept too');
  part('read-all').removeAttribute('aria-disabled');
  await click(part('read-all'));
  assert.equal(log.length, 4, 'CONTROL');
});

test('canceled: nothing changes and the second event is not fired (CONTROL: the next press does both)', async () => {
  await fresh(INBOX(ROW('a')));
  const log = heard();
  host().addEventListener('beforenotificationread', (event) => event.preventDefault(), { once: true });
  readOf('a').focus();
  await click(readOf('a'));
  assert.deepEqual([isUnread('a'), log.length, focused()], [true, 1, 'read']);
  assert.deepEqual(count(), ['1', '1 unread']);
  await click(readOf('a'));
  assert.deepEqual([isUnread('a'), log.length], [false, 3]);
});

test('a framework that cancels and renders later: the count follows, and focus is kept from going with the button or the row', async () => {
  for (const [what, render, at] of [
    ['takes the mark off', () => row('a').removeAttribute('data-unread'), 'a a'],
    ['takes the button out', () => (row('a').removeAttribute('data-unread'), readOf('a').remove()), 'a a'],
    ['takes the row out', () => row('a').remove(), 'popup'],
  ]) {
    await fresh(INBOX(ROW('a') + ROW('b')));
    host().addEventListener('beforenotificationread', (event) => event.preventDefault());
    readOf('a').focus();
    await click(readOf('a'));
    assert.equal(focused(), 'read', `${what}: CONTROL, before the render`);
    await pause(20);
    render();
    await settle();
    assert.equal(focused(), at, what);
    assert.deepEqual(count(), ['1', '1 unread'], what);
  }
  await fresh(INBOX(ROW('a') + ROW('b')));
  host().addEventListener('beforenotificationread', (event) => event.preventDefault());
  readOf('a').focus();
  await click(readOf('a'));
  readOf('b').focus();
  readOf('a').remove();
  await settle();
  assert.equal(document.activeElement === readOf('b'), true, 'focus that is somewhere is left there');
});

test('a link that is followed marks its row, with the middle button and where a router canceled it too; a right click does not', async () => {
  await fresh(INBOX(ROW('a') + ROW('b') + ROW('c')));
  const log = heard();
  await click(row('a').querySelector('a'), { type: 'auxclick', button: 2 });
  assert.equal(log.length, 0);
  await click(row('a').querySelector('a'), { type: 'auxclick', button: 1 });
  row('b').addEventListener('click', (event) => event.preventDefault());
  await click(row('b').querySelector('a'));
  assert.deepEqual(log.filter(([type]) => type === 'notificationread').map(([, reason, items]) => [reason, items]), [['link', 'a'], ['link', 'b']]);
  await click(readOf('c'), { type: 'auxclick', button: 1 });
  row('c').addEventListener('click', (event) => event.preventDefault(), { once: true });
  await click(readOf('c'));
  assert.equal(isUnread('c'), true, 'a button\'s middle click, and a canceled click, are no press');
  await click(readOf('c'));
  assert.equal(isUnread('c'), false, 'CONTROL');
});

test('opening gives focus to the popup and marks nothing; with read-on="open" it marks all', async () => {
  await fresh(INBOX(ROW('a') + ROW('b')));
  const log = heard();
  await click(part('trigger'));
  assert.equal(open.has(part('popup')), true, 'CONTROL: open');
  assert.deepEqual([focused(), log.length, isUnread('a')], ['popup', 0, true]);
  await fresh(INBOX(ROW('a') + ROW('b'), ' read-on="open"'));
  await click(part('trigger'));
  assert.deepEqual([focused(), isUnread('a'), isUnread('b')], ['popup', false, false]);
  assert.deepEqual(log.at(-1), ['notificationread', 'open', 'a,b', false]);
  await fresh(INBOX(ROW('a').replace('<a ', '<a autofocus ')));
  part('popup').addEventListener('beforetoggle', () => row('a').querySelector('a').focus());
  await click(part('trigger'));
  assert.equal(focused(), 'a a', 'focus that is inside already stays');
});

test('a held Enter on the link that took focus does not follow it; a press of its own is let through', async () => {
  await fresh(INBOX(ROW('a')));
  const press = (node, more) => {
    const event = new win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, composed: true, ...more });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const link = row('a').querySelector('a');
  assert.deepEqual([press(link, { repeat: true }), press(link, {}), press(readOf('a'), { repeat: true })], [true, false, false]);
});

test('unread is said in the row: our hidden word at its end, the author\'s own in its place, neither in a row that is read', async () => {
  await fresh(INBOX(ROW('a') + ROW('b', '') + `<li id="c" data-unread><b data-vera-part="unread">New</b> <a href="#c">C</a>${READ}</li>`));
  const words = (name) => [...row(name).querySelectorAll('[data-vera-part="unread"]')].map((each) => `${each.textContent}${each.hidden ? ' (hidden)' : ''}`);
  assert.deepEqual(['a', 'b', 'c'].map(words), [['Unread'], [], ['New']]);
  assert.equal(row('a').lastElementChild.getAttribute('data-vera-part'), 'unread');
  assert.match(row('a').lastElementChild.style.cssText, /position: absolute/);
  host().setAttribute('unread-label', 'Ungelesen');
  await settle();
  assert.deepEqual(words('a'), ['Ungelesen']);
  await click(part('read-all'));
  assert.deepEqual(['a', 'b', 'c'].map(words), [[], [], ['New (hidden)']]);
  row('a').setAttribute('data-unread', '');
  await settle();
  row('a').innerHTML = '<a href="#a">Written again</a>';
  await settle();
  assert.deepEqual(words('a'), ['Ungelesen'], 'a row that is rendered again has it again');
});

test('a row that arrives is said once, by its own text (CONTROL: one there when served is not said)', async () => {
  await fresh(INBOX(ROW('a')));
  const before = seconds;
  assert.deepEqual(await announced(), []);
  prepend(ROW('b', ' data-unread', 'Ada <b>approved</b> it'));
  await settle();
  assert.deepEqual(await announced(), ['New notification: Ada approved it'], 'without its button and without our word');
  assert.equal(seconds, before + 1, 'one wait of a second');
  assert.deepEqual(count(), ['2', '2 unread']);
  row('b').removeAttribute('data-unread');
  await settle();
  row('b').setAttribute('data-unread', '');
  row('a').before(row('b'));
  assert.equal((await announced()).length, 1, 'not again when it is marked or moved');
});

test('several that arrive together are one message, the count; one that was read or taken out meanwhile is not in it', async () => {
  await fresh(INBOX(''));
  prepend(ROW('a'));
  await Promise.resolve();
  prepend(ROW('b'));
  await Promise.resolve();
  prepend(ROW('c') + ROW('old', ''));
  assert.deepEqual(await announced(), ['3 new notifications']);
  await fresh(INBOX('', ' arrivals-message="{count} more" arrivals-message-one="never here" arrival-message="One: {text}"'));
  prepend(ROW('a') + ROW('b') + ROW('c') + ROW('d'));
  await Promise.resolve();
  row('c').remove();
  row('d').removeAttribute('data-unread');
  assert.deepEqual(await announced(), ['2 more']);
  prepend(ROW('e') + ROW('f'));
  await Promise.resolve();
  row('f').remove();
  assert.deepEqual(await announced(), ['2 more', 'One: About e']);
});

test('a hidden tab says nothing, then or on return; the count tells (CONTROL: the next one is said)', async () => {
  await fresh(INBOX(''));
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  try {
    prepend(ROW('a'));
    await settle();
  } finally {
    delete document.visibilityState;
  }
  document.dispatchEvent(new win.Event('visibilitychange'));
  assert.deepEqual(await announced(), []);
  assert.deepEqual(count(), ['1', '1 unread']);
  prepend(ROW('b'));
  assert.deepEqual(await announced(), ['New notification: About b'], 'CONTROL');
});

test('rows that load under aria-busy, or in the change that ends it, have not arrived (CONTROL: the next one has)', async () => {
  await fresh(INBOX(''));
  $('ul').setAttribute('aria-busy', 'true');
  await settle();
  prepend(ROW('a'));
  await settle();
  prepend(ROW('b'));
  $('ul').removeAttribute('aria-busy');
  assert.deepEqual(await announced(), []);
  assert.deepEqual(count(), ['2', '2 unread']);
  prepend(ROW('c'));
  assert.deepEqual(await announced(), ['New notification: About c'], 'CONTROL');
});

test('a list written again says only what is new in it: the same by id, by link, or by text', async () => {
  const strip = (markup) => markup.replace(/ id="\w+"/, '');
  for (const [by, A, B] of [
    ['id', ROW('a'), ROW('b')],
    ['link', strip(ROW('a')), strip(ROW('b'))],
    ['text', '<li data-unread>About a</li>', '<li data-unread>About b</li>'],
  ]) {
    await fresh(INBOX(A));
    $('ul').innerHTML = A;
    assert.deepEqual(await announced(), [], by);
    $('ul').innerHTML = B + A;
    assert.deepEqual(await announced(), ['New notification: About b'], `${by}: CONTROL`);
  }
  await fresh(INBOX(ROW('a')));
  prepend(ROW('b'));
  await Promise.resolve();
  $('ul').innerHTML = ROW('b') + ROW('a');
  assert.deepEqual(await announced(), ['New notification: About b'], 'and one that was waiting to be said is not lost');
});

test('a long list swapped for another asks each row\'s key once (CONTROL: the rows were asked)', async () => {
  const many = (from) => Array.from({ length: 60 }, (_, i) => `<li data-unread><a href="#${from + i}">${from + i}</a></li>`).join('');
  await fresh(INBOX(many(0)));
  const own = win.Element.prototype.querySelector;
  let asked = 0;
  win.Element.prototype.querySelector = function (selector) {
    if (this.localName === 'li' && selector === 'a[href]') asked++;
    return own.call(this, selector);
  };
  try {
    $('ul').innerHTML = many(1000);
    await settle();
  } finally {
    win.Element.prototype.querySelector = own;
  }
  assert.ok(asked >= 120, `CONTROL: ${asked}`);
  assert.ok(asked < 1000, `${asked} asks for 60 rows swapped for 60`);
  /** Waited for here, so the next row does not hear it. */
  assert.deepEqual(await announced(), ['60 new notifications']);
});

test('a row that arrives in the same task as a press is not missed', async () => {
  await fresh(INBOX(ROW('a')));
  prepend(ROW('b'));
  readOf('a').click();
  assert.deepEqual(await announced(), ['New notification: About b']);
});

test('the empty part is shown when there is no row, and only then', async () => {
  await fresh(INBOX(''));
  assert.equal(part('empty').hidden, false);
  prepend(ROW('a', ''));
  await settle();
  assert.equal(part('empty').hidden, true);
  row('a').remove();
  await settle();
  assert.equal(part('empty').hidden, false);
});

test('another component\'s parts in a row are not the element\'s own', async () => {
  await fresh(INBOX(`<li id="a" data-unread><span data-vera-part="count">5 likes</span><button data-vera-part="trigger">More</button><div data-vera-part="popup">Menu</div></li>`));
  assert.deepEqual([...row('a').querySelectorAll('[data-vera-part="count"],[data-vera-part="trigger"],[data-vera-part="popup"]')].map((each) => each.hasAttribute('data-vera-notification-center')), [false, false, false]);
  assert.equal(row('a').querySelector('[data-vera-part="count"]').textContent, '5 likes');
  assert.equal(part('trigger').getAttribute('data-vera-notification-center'), 'trigger', 'CONTROL');
});

test('hostile text in a row and in every word stays text', async () => {
  const hostile = '<img src=x onerror=alert(1)> {count} $& {text}';
  await fresh(INBOX(''));
  for (const name of ['unread-label', 'count-message', 'arrival-message', 'arrivals-message']) host().setAttribute(name, hostile);
  const item = document.createElement('li');
  item.setAttribute('data-unread', '');
  item.textContent = hostile;
  $('ul').append(item);
  assert.deepEqual(await announced(), [hostile.replace('{text}', () => hostile)], 'CONTROL: it arrived');
  prepend(ROW('b') + ROW('c'));
  assert.equal((await announced()).length, 2);
  assert.deepEqual(count(), ['3', hostile.replace('{count}', '3')]);
  assert.equal(row('b').lastElementChild.textContent, hostile);
  assert.equal($('img'), null);
});

test('removal gives everything back, what the page changed since excepted; on return it serves again and says nothing', async () => {
  const markup = INBOX(ROW('a') + ROW('b', ''));
  const template = document.createElement('template');
  template.innerHTML = markup;
  const element = await fresh(markup);
  assert.notEqual(element.outerHTML, template.innerHTML, 'CONTROL: something was written');
  element.remove();
  await settle();
  assert.equal(element.outerHTML, template.innerHTML);
  document.body.append(element);
  await settle();
  assert.deepEqual(count(), ['1', '1 unread']);
  assert.deepEqual(await announced(), []);
  const [popup, counter] = [part('popup'), part('count')];
  popup.setAttribute('role', 'region');
  element.remove();
  counter.textContent = 'the page';
  await settle();
  assert.deepEqual([popup.getAttribute('role'), counter.textContent], ['region', 'the page']);
});

test('a row taken out is given back, though the element stays', async () => {
  await fresh(INBOX(ROW('a')));
  const item = row('a');
  assert.equal(item.hasAttribute('data-vera-notification-center'), true, 'CONTROL');
  item.remove();
  await settle();
  const template = document.createElement('template');
  template.innerHTML = ROW('a');
  assert.equal(item.outerHTML, template.innerHTML);
});

test('a wait of its own ends with the element (CONTROL: with the element there it speaks)', async () => {
  const element = await fresh(INBOX(''));
  prepend(ROW('a'));
  await Promise.resolve();
  element.remove();
  assert.deepEqual(await announced(), []);
  document.body.append(element);
  await settle();
  prepend(ROW('b'));
  assert.deepEqual(await announced(), ['New notification: About b']);
});

test('two on a page keep to themselves', async () => {
  await fresh(INBOX(ROW('a') + ROW('b')) + INBOX(ROW('c'), '', 'second'));
  assert.deepEqual([count(0), count(1)], [['2', '2 unread'], ['1', '1 unread']]);
  await click($$('[data-vera-part="read-all"]')[1]);
  assert.deepEqual([isUnread('a'), isUnread('b'), isUnread('c')], [true, true, false]);
  await click($$('[data-vera-part="trigger"]')[1]);
  assert.deepEqual([open.has($('#inbox')), open.has($('#second'))], [false, true]);
  const anchors = $$('[data-vera-part="popup"]').map((each) => each.style.getPropertyValue('--_vera-notification-center-anchor'));
  assert.ok(anchors[0] !== '' && anchors[0] !== anchors[1], anchors.join());
});

test('development says what is wrong, and production nothing', async () => {
  const expected = (...list) => (isProduction ? [] : list);
  await fresh(INBOX(ROW('a')));
  assert.deepEqual(codes(), [], 'CONTROL: nothing is wrong');
  await fresh(INBOX(ROW('a')).replace(' aria-label="Notifications"', ''));
  assert.deepEqual(codes(), expected('notification-center-no-name'));
  if (!isProduction) assert.match(said[0], /^\[vera\] /);
  await fresh('<vera-notification-center><div data-unread>Hello</div></vera-notification-center>');
  assert.deepEqual(codes(), expected('notification-center-not-a-row'));
});
