/**
 * **<vera-tabs> over the author's buttons and panels**, through its real bundle in jsdom: the wiring it sets, how it
 * pairs panels, what a press, a key or a write to `value` does and says, a disabled selected tab handing over, what it
 * warns (once per element), two instances' ids, and its listeners gone with the element. The indicator's anchoring is
 * an engine's to answer: `tests/browser/tabs-anchor.test.js`. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { isProduction, load } from './dist.mjs';

/** The net's named limit: jsdom cannot parse some CSS an engine accepts (anchor positioning, @scope). */
const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
console.warn = (...args) => said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;

const { flush } = await load('core');
await load('vera-components/tabs');

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
const TABS = '<div slot="tabs"><button type="button" value="a">A</button><button type="button" value="b">B</button><button type="button" value="c">C</button></div>';
const PANELS = '<section data-value="a">Pa</section><section data-value="b">Pb <button type="button">x</button></section><section data-value="c">Pc</section>';
const mount = async (inner = TABS + PANELS, attributes = '') => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-tabs ${attributes}>${inner}</vera-tabs>`;
  doc.body.append(holder);
  await settle();
  return holder.firstElementChild;
};
const drop = (el) => el.parentElement.remove();
const tabsOf = (el) => [...el.querySelectorAll('[role="tab"]')];
const shown = (el) => [...el.querySelectorAll(':scope > section, :scope > div:not([slot])')].filter((panel) => !panel.hasAttribute('hidden')).map((panel) => panel.textContent.trim().slice(0, 2));
const heard = (el) => {
  const log = [];
  for (const type of ['beforetabchange', 'tabchange']) el.addEventListener(type, (event) => log.push([type, event.detail.value, event.detail.previous, event.detail.reason]));
  return log;
};
const key = (target, name) => target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
/** A development warning said exactly once, naming its code; production says nothing. */
const saidOnce = (code) => {
  const lines = said.splice(0);
  if (isProduction) return assert.deepEqual(lines, [], 'production: nothing said');
  assert.equal(lines.length, 1, lines.join(' | '));
  assert.match(lines[0], code);
};

test('the wiring: tablist, tabs and panels get their roles and pair by id; the first tab is chosen and only its panel shows', async () => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<vera-tabs-not-yet>${TABS}${PANELS}</vera-tabs-not-yet>`;
  assert.equal(holder.querySelector('[role]'), null, 'CONTROL: markup alone carries no role');
  const el = await mount();
  const list = el.querySelector(':scope > [slot="tabs"]');
  assert.equal(list.getAttribute('role'), 'tablist');
  const tabs = tabsOf(el);
  assert.equal(tabs.length, 3, 'three tabs');
  const panels = [...el.querySelectorAll(':scope > section')];
  assert.equal(panels.length, 3, 'three panels');
  tabs.forEach((tab, i) => {
    assert.equal(tab.getAttribute('aria-controls'), panels[i].id, `tab ${i} controls its panel`);
  });
  const wired = () => panels.map((panel) => [panel.getAttribute('role'), panel.getAttribute('aria-labelledby')]);
  assert.deepEqual(wired(), [['tabpanel', tabs[0].id], [null, null], [null, null]], 'the shown panel alone is one, named by its tab');
  assert.deepEqual(tabs.map((tab) => tab.getAttribute('aria-selected')), ['true', 'false', 'false']);
  assert.deepEqual(shown(el), ['Pa'], 'only the first panel shows');
  assert.equal(el.getAttribute('value'), 'a', 'value reflects the selection');
  assert.equal(panels[0].getAttribute('tabindex'), '0', 'a panel with nothing focusable takes focus itself');
  tabs[2].click();
  await settle();
  assert.deepEqual(wired(), [[null, null], [null, null], ['tabpanel', tabs[2].id]], 'and it goes with the choice');
  drop(el);
});

test('a page saved or served with the role and the name on every panel has them on the shown one alone once it is set up (CONTROL: all three carry them)', async () => {
  const markup = '<div slot="tabs" role="tablist">' + ['a', 'b', 'c'].map((key) => `<button type="button" value="${key}" role="tab" id="t-${key}" aria-controls="p-${key}" aria-selected="${key === 'a'}">${key}</button>`).join('') + '</div>' +
    ['a', 'b', 'c'].map((key) => `<section id="p-${key}" role="tabpanel" aria-labelledby="t-${key}"${key === 'a' ? '' : ' hidden="until-found"'}>P${key}</section>`).join('');
  assert.equal(markup.split('role="tabpanel" aria-labelledby').length - 1, 3, 'CONTROL');
  const el = await mount(markup);
  const read = [...el.querySelectorAll(':scope > section')].map((panel) => [panel.id, panel.getAttribute('role'), panel.getAttribute('aria-labelledby'), panel.hasAttribute('hidden')]);
  assert.deepEqual(read, [['p-a', 'tabpanel', 't-a', false], ['p-b', null, null, true], ['p-c', null, null, true]]);
  assert.deepEqual(tabsOf(el).map((tab) => tab.getAttribute('aria-controls')), ['p-a', 'p-b', 'p-c']);
  drop(el);
});

test('a panel takes focus itself unless Tab stops on something inside it: disabled, hidden and tabindex="-1" controls do not count', async () => {
  const held = async (inside) => {
    const el = await mount(`<div slot="tabs"><button type="button" value="a">A</button></div><section data-value="a">Pa ${inside}</section>`);
    const stop = el.querySelector('section').getAttribute('tabindex');
    drop(el);
    return stop;
  };
  for (const inside of ['<button type="button" disabled>x</button>', '<input type="hidden" name="n">', '<input type="HIDDEN">', '<fieldset disabled><input></fieldset>', '<button type="button" tabindex="-1">x</button>', '<button type="button" tabindex="0" disabled>x</button>', '<span tabindex="-1">x</span>', '<a href="#x" tabindex="-1">x</a>', '<p contenteditable="FALSE">x</p>'])
    assert.equal(await held(inside), '0', `the panel itself is the stop: ${inside}`);
  for (const inside of ['<button type="button">x</button>', '<input>', '<a href="#x">x</a>', '<span tabindex="0">x</span>', '<details><summary>x</summary></details>', '<p contenteditable>x</p>', '<iframe></iframe>'])
    assert.equal(await held(inside), null, `CONTROL, Tab stops inside: ${inside}`);
});

test('a shown panel that is filled later is no Tab stop of its own any more: in the listener, after it, and once the focus has left it', async () => {
  const panel = (el, value) => el.querySelector(`section[data-value="${value}"]`);
  const stop = (el, value) => panel(el, value).getAttribute('tabindex');
  const button = () => Object.assign(doc.createElement('button'), { type: 'button', textContent: 'x' });
  const press = (el, i) => tabsOf(el)[i].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  const el = await mount();
  assert.equal(stop(el, 'a'), '0', 'CONTROL');
  el.addEventListener('tabchange', ({ detail }) => detail.value === 'c' && panel(el, 'c').append(button()), { once: true });
  press(el, 2);
  assert.equal(stop(el, 'c'), '0', 'CONTROL: it held nothing as it was shown');
  await settle();
  assert.equal(stop(el, 'c'), null, 'filled in the listener');

  press(el, 0);
  await settle();
  panel(el, 'a').append(doc.createElement('p'));
  await settle();
  assert.equal(stop(el, 'a'), '0', 'CONTROL: words are nothing to stop on');
  panel(el, 'a').lastElementChild.append(button());
  await settle();
  assert.equal(stop(el, 'a'), null, 'filled later, deeper in');

  panel(el, 'a').lastElementChild.remove();
  press(el, 1);
  press(el, 0);
  assert.equal(stop(el, 'a'), '0', 'CONTROL: shown again with nothing in it');
  panel(el, 'a').focus();
  panel(el, 'a').append(button());
  await settle();
  assert.deepEqual([stop(el, 'a'), doc.activeElement === panel(el, 'a')], ['0', true], 'the focus in it is not lost');
  panel(el, 'a').lastElementChild.focus();
  await settle();
  assert.deepEqual([stop(el, 'a'), doc.activeElement === panel(el, 'a').lastElementChild], [null, true]);
  drop(el);

  const theirs = await mount(`${TABS}<section data-value="a" tabindex="0">Pa</section><section data-value="b">Pb</section><section data-value="c">Pc</section>`);
  panel(theirs, 'a').append(button());
  await settle();
  assert.equal(stop(theirs, 'a'), '0', 'the author\'s own stays');
  /** Out of the page and back: what came in between is seen. */
  press(theirs, 1);
  await settle();
  const { parentElement } = theirs;
  theirs.remove();
  await settle();
  panel(theirs, 'b').append(button());
  parentElement.append(theirs);
  await settle();
  assert.equal(stop(theirs, 'b'), null, 'filled while out of the page');
  drop(theirs);
});

test('a press selects: beforetabchange then tabchange, with value, previous and reason; a canceled one changes nothing', async () => {
  const el = await mount();
  const log = heard(el);
  tabsOf(el)[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.deepEqual(log, [['beforetabchange', 'b', 'a', 'pointer'], ['tabchange', 'b', 'a', 'pointer']]);
  assert.deepEqual(shown(el), ['Pb'], 'its panel shows');
  assert.equal(el.querySelector('[data-value="b"]').hasAttribute('tabindex'), false, 'a panel holding a focusable control takes no tabindex');
  assert.equal(el.querySelector('[data-value="a"]').hasAttribute('tabindex'), false, 'the panel hidden again gives back its tabindex');
  log.length = 0;
  el.addEventListener('beforetabchange', (event) => event.preventDefault(), { once: true });
  tabsOf(el)[2].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.deepEqual(log, [['beforetabchange', 'c', 'b', 'pointer']], 'canceled: no tabchange');
  assert.deepEqual(shown(el), ['Pb'], 'and the panel stays');
  drop(el);
});

test('the tab stop is the selected tab: served with a value, after a script\'s write, and after focus leaves another (CONTROL: the first selected)', async () => {
  const stops = (el) => tabsOf(el).map((tab) => tab.tabIndex);
  const el = await mount(undefined, 'activation="manual"');
  assert.deepEqual(stops(el), [0, -1, -1], 'CONTROL');
  el.value = 'c';
  await settle();
  assert.deepEqual(stops(el), [-1, -1, 0], 'a script wrote it');
  const out = doc.body.appendChild(doc.createElement('button'));
  tabsOf(el)[2].focus();
  key(tabsOf(el)[2], 'ArrowLeft');
  await settle();
  assert.deepEqual([stops(el), shown(el)], [[-1, 0, -1], ['Pc']], 'CONTROL: focus moved, nothing selected');
  out.focus();
  assert.deepEqual(stops(el), [-1, -1, 0], 'focus left');
  out.remove();
  drop(el);
  const served = await mount(undefined, 'value="b"');
  assert.deepEqual([stops(served), shown(served)], [[-1, 0, -1], ['Pb']], 'served');
  drop(served);
});

test('the arrows move the one tab stop and select (automatic); with activation="manual" they only move focus', async () => {
  const el = await mount();
  const log = heard(el);
  const tabs = tabsOf(el);
  tabs[0].focus();
  assert.deepEqual(tabs.map((tab) => tab.tabIndex), [0, -1, -1], 'CONTROL: one tab stop');
  key(tabs[0], 'ArrowRight');
  await settle();
  assert.equal(doc.activeElement, tabs[1], 'focus moved');
  assert.deepEqual(log.at(-1), ['tabchange', 'b', 'a', 'keyboard'], 'and selected');
  drop(el);
  const manual = await mount(undefined, 'activation="manual"');
  const quiet = heard(manual);
  const mtabs = tabsOf(manual);
  mtabs[0].focus();
  key(mtabs[0], 'ArrowRight');
  await settle();
  assert.equal(doc.activeElement, mtabs[1], 'focus moved');
  assert.deepEqual(quiet, [], 'nothing selected');
  assert.deepEqual(shown(manual), ['Pa'], 'the panel stays');
  drop(manual);
});

test('a write to value selects that tab and fires nothing', async () => {
  const el = await mount();
  const log = heard(el);
  el.setAttribute('value', 'c');
  await settle();
  assert.deepEqual(shown(el), ['Pc'], 'the attribute selected c');
  el.value = 'b';
  await settle();
  assert.deepEqual(shown(el), ['Pb'], 'the property selected b');
  assert.deepEqual(log, [], 'no event');
  drop(el);
});

test('without keys, panels pair by order and a heading between them is skipped; a disabled tab is not chosen first', async () => {
  const el = await mount('<div slot="tabs"><button type="button" disabled>One</button><button type="button">Two</button></div><h3>Head</h3><div>P1</div><div>P2</div>');
  const tabs = tabsOf(el);
  assert.equal(tabs[0].getAttribute('aria-controls'), el.querySelectorAll(':scope > div:not([slot])')[0].id, 'the first div, not the heading');
  assert.equal(el.querySelector('h3').hasAttribute('role'), false, 'the heading is no panel');
  assert.deepEqual(tabs.map((tab) => tab.getAttribute('aria-selected')), ['false', 'true'], 'the first enabled tab is chosen');
  drop(el);
});

test('the selected tab disabled later hands over to the next, with tabchange reason "disabled"', async () => {
  const el = await mount();
  const log = heard(el);
  tabsOf(el)[0].disabled = true;
  await settle();
  assert.deepEqual(log, [['tabchange', 'b', 'a', 'disabled']]);
  assert.deepEqual(shown(el), ['Pb']);
  drop(el);
});

const chosen = (el) => tabsOf(el).find((tab) => tab.getAttribute('aria-selected') === 'true').textContent;

test('tabs with no value: one put before the selected one leaves it selected, and says nothing (CONTROL: it was selected)', async () => {
  const el = await mount('<div slot="tabs"><button type="button">One</button><button type="button">Two</button></div><div>P1</div><div>P2</div>');
  tabsOf(el)[1].click();
  await settle();
  assert.equal(chosen(el), 'Two', 'CONTROL');
  const log = heard(el);
  const list = el.querySelector('[slot="tabs"]');
  const panel = doc.createElement('div');
  panel.textContent = 'P0';
  list.after(panel);
  list.prepend(Object.assign(doc.createElement('button'), { type: 'button', textContent: 'Zero' }));
  await settle();
  assert.deepEqual([chosen(el), el.getAttribute('value'), shown(el), log], ['Two', '2', ['P2'], []]);
  assert.deepEqual([panel.hasAttribute('hidden'), panel.id !== '' && tabsOf(el)[0].getAttribute('aria-controls') === panel.id], [true, true], 'the new pair is wired');
  const ids = [...el.querySelectorAll('[id]')].map((node) => node.id);
  assert.deepEqual([ids.length, new Set(ids).size], [6, 6], ids.join(', '));
  drop(el);
});

test('a panel added later is wired, and an aria-controls of the author\'s stays while its panel is not there (CONTROL: no panel, no role)', async () => {
  const el = await mount('<div slot="tabs"><button type="button" value="a" aria-controls="late-a">A</button><button type="button" value="b">B</button></div><section data-value="b">Pb</section>');
  assert.equal(tabsOf(el)[0].getAttribute('aria-controls'), 'late-a', 'kept');
  const panel = doc.createElement('section');
  panel.id = 'late-a';
  panel.textContent = 'Pa';
  assert.equal(panel.hasAttribute('role'), false, 'CONTROL');
  el.append(panel);
  await settle();
  const wired = () => assert.deepEqual([panel.getAttribute('role'), panel.getAttribute('aria-labelledby') === tabsOf(el)[0].id, shown(el)], ['tabpanel', true, ['Pa']]);
  wired();
  panel.remove();
  await settle();
  assert.equal(tabsOf(el)[0].getAttribute('aria-controls'), 'late-a', "the author's, kept after its panel went");
  panel.removeAttribute('role');
  el.append(panel);
  await settle();
  wired();
  drop(el);
});

test('tabs paired by order: one removed leaves the others with their own panels (CONTROL: Two had P2)', async () => {
  const el = await mount('<div slot="tabs"><button type="button">One</button><button type="button">Two</button><button type="button">Three</button></div><div>P1</div><div>P2</div><div>P3</div>');
  const [one, two] = tabsOf(el);
  two.click();
  await settle();
  assert.deepEqual(shown(el), ['P2'], 'CONTROL');
  one.remove();
  await settle();
  assert.deepEqual([chosen(el), shown(el)], ['Two', ['P2']], 'its panel not yet removed');
  el.querySelector(':scope > div:not([slot])').remove();
  await settle();
  assert.deepEqual([chosen(el), shown(el)], ['Two', ['P2']]);
  said.length = 0;
  drop(el);
});

test('the selected tab removed before its panel: the panel is hidden, and only the next tab\'s shows (CONTROL: it was shown)', async () => {
  for (const inner of [TABS + PANELS, '<div slot="tabs"><button type="button">One</button><button type="button">Two</button></div><section>Pa</section><section>Pb</section>']) {
    const el = await mount(inner);
    assert.deepEqual(shown(el), ['Pa'], 'CONTROL');
    tabsOf(el)[0].remove();
    await settle();
    assert.deepEqual(shown(el), ['Pb']);
    said.length = 0;
    drop(el);
  }
});

test('a value written before its tab is there selects it when it comes, and says nothing; a user\'s press in between stays, on the selected tab too', async () => {
  for (const pressed of [null, 'B', 'A']) {
    const el = await mount(TABS + PANELS, 'value="late"');
    const log = heard(el);
    assert.equal(chosen(el), 'A', 'the first meanwhile');
    if (pressed !== null) tabsOf(el).find((tab) => tab.textContent === pressed).click();
    log.length = 0;
    el.insertAdjacentHTML('beforeend', '<section data-value="late">Pl</section>');
    el.querySelector('[slot="tabs"]').insertAdjacentHTML('beforeend', '<button type="button" value="late">Late</button>');
    await settle();
    assert.deepEqual([chosen(el), shown(el), log], pressed === null ? ['Late', ['Pl'], []] : [pressed, [`P${pressed.toLowerCase()}`], []]);
    drop(el);
  }
});

test('no slot="tabs" child: said once, and the panels are left as written (CONTROL: with one, nothing is said)', async () => {
  said.length = 0;
  const fine = await mount();
  assert.deepEqual(said, [], 'CONTROL: nothing said');
  drop(fine);
  const el = await mount('<section>Only</section>');
  saidOnce(/\(tabs-no-list\)/);
  assert.equal(el.querySelector('section').hasAttribute('role'), false, 'left as written');
  drop(el);
});

test('a list that comes after the host is served, with the value waiting for it, and nothing is said; one put in its place is served, the old one let go', async () => {
  const el = doc.createElement('vera-tabs');
  el.setAttribute('value', 'b');
  const holder = doc.createElement('div');
  holder.append(el);
  doc.body.append(holder);
  el.innerHTML = PANELS;
  flush();
  assert.equal(tabsOf(el).length, 0, 'CONTROL: no list yet');
  el.insertAdjacentHTML('afterbegin', TABS);
  await settle();
  assert.deepEqual(said.splice(0), [], 'a list within a task of the host: nothing said');
  assert.deepEqual(shown(el), ['Pb'], 'the value chose its tab');
  const log = heard(el);
  const old = el.querySelector('[slot="tabs"]');
  const next = old.cloneNode(false);
  for (const name of ['role', 'data-vera-part', 'data-vera-tabs', 'aria-orientation']) next.removeAttribute(name);
  next.innerHTML = '<button type="button" value="a">A2</button><button type="button" value="b">B2</button>';
  old.replaceWith(next);
  await settle();
  assert.deepEqual([next.getAttribute('role'), tabsOf(el).map((tab) => tab.textContent), shown(el)], ['tablist', ['A2', 'B2'], ['Pb']], 'the new list is wired, and B stays');
  assert.deepEqual(tabsOf(el).map((tab) => tab.getAttribute('tabindex')), ['-1', '0'], 'its tab stop is on B');
  assert.deepEqual(log, [], 'nothing was chosen');
  old.children[0].click();
  assert.deepEqual([log, shown(el)], [[], ['Pb']], 'a press in the old list chooses nothing');
  tabsOf(el)[0].click();
  assert.deepEqual([log.map(([type, value]) => `${type} ${value}`), shown(el)], [['beforetabchange a', 'tabchange a'], ['Pa']], 'one in the new list does');
  /** A list without the selected tab says what one tab taken out says. */
  log.length = 0;
  const last = old.cloneNode(false);
  last.innerHTML = '<button type="button" value="b">B3</button><button type="button" value="c">C3</button>';
  next.replaceWith(last);
  await settle();
  assert.deepEqual([log, shown(el)], [[['tabchange', 'b', 'a', 'disabled']], ['Pb']]);
  log.length = 0;
  last.children[0].remove();
  await settle();
  assert.deepEqual([log, shown(el)], [[['tabchange', 'c', 'b', 'disabled']], ['Pc']], 'CONTROL: one tab taken out');
  last.remove();
  await settle();
  assert.deepEqual(shown(el), ['Pc'], 'with the list gone the panels stay as they are');
  holder.remove();
  await settle();
  assert.deepEqual(said.splice(0), []);
});

test('more tabs than panels by order: said once, however often the tabs change', async () => {
  said.length = 0;
  const el = await mount('<div slot="tabs"><button type="button">One</button><button type="button">Two</button></div><div>P1</div>');
  el.querySelector('[slot="tabs"]').insertAdjacentHTML('beforeend', '<button type="button">Three</button>');
  await settle();
  saidOnce(/\(tabs-count-mismatch\)/);
  drop(el);
});

test("panels elsewhere on the page, which the tabs' own aria-controls name, are no mismatch (CONTROL: an id that names nothing is)", async () => {
  const list = (last) => `<div slot="tabs"><button type="button" aria-controls="far-1">One</button><button type="button" aria-controls="${last}">Two</button></div>`;
  const far = document.body.appendChild(document.createElement('div'));
  far.innerHTML = '<section id="far-1">P1</section><section id="far-2">P2</section>';
  said.length = 0;
  const el = await mount(list('far-2'));
  assert.deepEqual(said.splice(0), []);
  assert.deepEqual([...el.querySelectorAll('button')].map((tab) => tab.getAttribute('aria-controls')), ['far-1', 'far-2'], "the author's own stay");
  drop(el);
  const other = await mount(list('nowhere'));
  saidOnce(/2 tabs but 1 panel.*\(tabs-count-mismatch\)/s);
  drop(other);
  far.remove();
});

test('panels elsewhere drawn after their tabs in the same task are no mismatch; one that never comes is said, and tabs that have left say nothing', async () => {
  const list = '<div slot="tabs"><button type="button" aria-controls="late-1">One</button><button type="button" aria-controls="late-2">Two</button></div>';
  const draw = (panels) => {
    const holder = doc.body.appendChild(doc.createElement('div'));
    holder.innerHTML = `<vera-tabs>${list}</vera-tabs>`;
    flush();
    holder.insertAdjacentHTML('beforeend', panels);
    return holder;
  };
  said.length = 0;
  const whole = draw('<section id="late-1">P1</section><section id="late-2">P2</section>');
  await settle();
  assert.deepEqual(said.splice(0), []);
  whole.remove();
  const short = draw('<section id="late-1">P1</section>');
  await settle();
  saidOnce(/2 tabs but 1 panel.*\(tabs-count-mismatch\)/s);
  short.remove();
  draw('').remove();
  await settle();
  assert.deepEqual(said.splice(0), [], 'gone before the count');
});

test('panels written into the host after their tabs in the same task are no mismatch, by order or by key', async () => {
  for (const panels of ['<div>P1</div><div>P2</div>', '<div data-value="0">P1</div><div data-value="1">P2</div><div>more</div>']) {
    said.length = 0;
    const holder = doc.body.appendChild(doc.createElement('div'));
    holder.innerHTML = '<vera-tabs><div slot="tabs"><button type="button">One</button><button type="button">Two</button></div></vera-tabs>';
    flush();
    holder.firstElementChild.insertAdjacentHTML('beforeend', panels);
    await settle();
    assert.deepEqual(said.splice(0), [], panels);
    assert.ok(tabsOf(holder)[1].hasAttribute('aria-controls'), 'CONTROL: they were paired');
    holder.remove();
  }
});

test('a tab that is not a button: said once', async () => {
  said.length = 0;
  const el = await mount('<div slot="tabs"><span value="a">A</span><button type="button" value="b">B</button></div><div data-value="a">Pa</div><div data-value="b">Pb</div>');
  el.value = 'b';
  await settle();
  saidOnce(/\(tabs-not-button\)/);
  drop(el);
});

test('two instances write no id twice', async () => {
  const one = await mount('<div slot="tabs"><button type="button">A</button></div><div>P</div>');
  const two = await mount('<div slot="tabs"><button type="button">A</button></div><div>P</div>');
  const ids = [...doc.querySelectorAll('[id]')].map((node) => node.id);
  assert.ok(ids.length >= 4, 'CONTROL: ids were written');
  assert.equal(new Set(ids).size, ids.length, ids.join(', '));
  drop(one);
  drop(two);
});

test('removed, its listeners are gone: a press on a kept tab changes nothing (CONTROL: before removal it did)', async () => {
  const el = await mount();
  const tabs = tabsOf(el);
  tabs[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.equal(tabs[1].getAttribute('aria-selected'), 'true', 'CONTROL: a press selected');
  const log = heard(el);
  drop(el);
  await settle();
  tabs[2].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.deepEqual(log, [], 'nothing heard');
  assert.equal(tabs[2].getAttribute('aria-selected'), 'false', 'nothing selected');
});

/** Every attribute write under `el` until `act` has settled, as `name on node` (a write of the same value is a record too). */
const writesDuring = async (el, act) => {
  const records = [];
  const observer = new dom.window.MutationObserver((list) => records.push(...list));
  observer.observe(el, { attributes: true, subtree: true });
  await act();
  await settle();
  records.push(...observer.takeRecords());
  observer.disconnect();
  return records.map(({ target, attributeName }) => `${attributeName} on ${target === el ? 'host' : target.getAttribute('value') ?? target.getAttribute('data-value')}`).sort();
};

test('a change inside a tab writes nothing, and a press writes only what changed (CONTROL: the press does write)', async () => {
  const el = await mount();
  const tabs = tabsOf(el);
  assert.deepEqual(await writesDuring(el, () => (tabs[2].textContent = 'C (3)')), [], 'a count in a label is not the tabs\' change');
  const pressed = await writesDuring(el, () => tabs[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 })));
  assert.ok(pressed.includes('aria-selected on b'), `CONTROL: the press wrote: ${pressed.join(', ')}`);
  assert.deepEqual(
    pressed.filter((write) => !write.startsWith('tabindex ')),
    ['aria-labelledby on a', 'aria-labelledby on b', 'aria-selected on a', 'aria-selected on b', 'hidden on a', 'hidden on b', 'role on a', 'role on b', 'value on host'],
    'only the two tabs, their two panels and the host',
  );
  drop(el);
});

test('moved into another document, its events are that window\'s (CONTROL: before the move, this window\'s)', async () => {
  const frame = doc.createElement('iframe');
  doc.body.append(frame);
  const other = frame.contentWindow;
  const el = await mount();
  const events = [];
  el.addEventListener('tabchange', (event) => events.push(event));
  tabsOf(el)[1].dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.equal(events.length === 1 && events[0] instanceof dom.window.CustomEvent, true, 'CONTROL: this window\'s CustomEvent before the move');
  other.document.body.append(other.document.adoptNode(el.parentElement));
  await settle();
  tabsOf(el)[2].dispatchEvent(new other.MouseEvent('click', { bubbles: true, detail: 1 }));
  await settle();
  assert.equal(events.length === 2 && events[1] instanceof other.CustomEvent, true, 'the other window\'s CustomEvent after it');
  el.parentElement.remove();
  frame.remove();
});

test('nothing said by any row above that did not mean to', () => {
  assert.deepEqual(said, []);
});
