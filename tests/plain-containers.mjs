/**
 * **Every container a plain form serves, in jsdom**: its markup, and one use of it that answers whether it works. For the rows that hold for all of them (`plain-containers.test.mjs`,
 * `plain-retention.test.mjs`); what each does is its own file's.
 */
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

export const task = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const key = (at, name) => at.dispatchEvent(new at.ownerDocument.defaultView.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, composed: true }));
const press = (node) => node.dispatchEvent(new node.ownerDocument.defaultView.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
/** Whether an arrow from `at` moves the focus. */
const moves = (at) => {
  at.focus();
  key(at, 'ArrowRight');
  return at.ownerDocument.activeElement !== at;
};
/** Whether a control of ours writes the field. */
const slides = (box, part) => {
  const field = box.querySelector('label > input'), before = field.value, control = box.querySelector(`[data-vera-part="${part}"]`);
  const { Event } = box.ownerDocument.defaultView;
  control.value = String((Number(control.value) + 40) % 360);
  for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, { bubbles: true }));
  return field.value !== before;
};
const RADIOS = ['a', 'b', 'c'].map((id) => `<label><input type="radio" name="r" value="${id}"${id === 'b' ? ' checked' : ''}> ${id}</label>`).join('');

/** `list` is what is served. `ours` is how many nodes of ours stand in the page while nothing is open. */
export const CONTAINERS = [
  /** The calendar is a tag, which this page has no class for: its own rows open it. Emptied and closed by the button in it. */
  {
    entry: 'date-picker/plain',
    markup: '<div data-vera-date-picker><label>Day <input type="date" value="2026-12-16"></label></div>',
    list: '[data-vera-date-picker]',
    use: (box) => {
      const [popup, input] = [box.querySelector('[role="dialog"]'), box.querySelector('input')];
      const set = !box.querySelector('[data-vera-part="trigger"]').disabled;
      input.disabled = true;
      popup.showPopover();
      input.disabled = false;
      return set && popup.getAttribute('data-vera-date-picker-part') === 'popup';
    },
  },
  {
    entry: 'time-picker/plain',
    markup: '<div data-vera-time-picker><label>Start <input type="time" value="09:00"></label></div>',
    list: '[data-vera-time-picker]',
    use: (box) => {
      const popup = box.querySelector('[role="listbox"]');
      popup.showPopover();
      const [, second] = popup.children;
      press(second);
      const chosen = box.querySelector('input').value === '00:30';
      box.querySelector('input').value = '09:00';
      /** Left open, as a page may take it out. */
      popup.showPopover();
      return chosen && popup.children.length === 48;
    },
  },
  /** Wired now, where it waits for the first paint to pass; the live editor itself is `code-editor-plain`'s and its sisters'. */
  ...[['code-editor', 'Code'], ['markdown-editor', 'Markdown'], ['rich-text-editor', 'RichText']].map(([name, key]) => ({
    entry: `${name}/plain`,
    markup: `<div data-vera-${name}><textarea aria-label="T"></textarea></div>`,
    list: `[data-vera-${name}]`,
    use: (box) => (box[`_$vera${key}Wake$`]?.(), box[`_$vera${key}$`] !== undefined),
  })),
  {
    entry: 'menu/plain',
    markup: '<button type="button" popovertarget="m">Go</button><div id="m" popover data-vera-menu aria-label="M"><button type="button">One</button><button type="button">Two</button></div>',
    list: '[data-vera-menu]',
    use: async (menu) => {
      menu.showPopover({ source: menu.previousElementSibling });
      await task();
      const works = menu.firstElementChild.getAttribute('role') === 'menuitem' && movesDown(menu);
      menu.hidePopover();
      await task();
      return works;
    },
  },
  { entry: 'menubar/plain', markup: '<div data-vera-menubar aria-label="B"><button>A</button><button>B</button></div>', list: '[data-vera-menubar]', use: (bar) => moves(bar.querySelector('[tabindex="0"]')) },
  { entry: 'radio-group/plain', markup: `<fieldset data-vera-radio-group><legend>R</legend>${RADIOS}</fieldset>`, list: '[data-vera-radio-group]', use: (group) => moves(group.querySelector(':checked')) },
  {
    entry: 'chip-group/plain',
    markup: '<div data-vera-chip-group aria-label="C"><ul role="list"><li data-vera-chip>a <button type="button" aria-label="Remove a"></button></li><li data-vera-chip>b <button type="button" aria-label="Remove b"></button></li></ul></div>',
    list: '[data-vera-chip-group]',
    use: (row) => moves(row.querySelector('[tabindex="0"]')),
  },
  {
    entry: 'toc/plain',
    markup: '<nav data-vera-toc aria-label="On this page"><ol><li><a href="#one">One</a></li></ol></nav><h2 id="one">One</h2>',
    list: '[data-vera-toc]',
    use: async (nav) => {
      const link = nav.querySelector('a');
      link.removeAttribute('aria-current');
      nav.nextElementSibling.getClientRects = () => [{}];
      /** Read anew: the link that is current is written once. */
      link.setAttribute('href', '#none');
      await task(40);
      link.setAttribute('href', '#one');
      await task();
      nav.ownerDocument.defaultView.dispatchEvent(new nav.ownerDocument.defaultView.Event('resize'));
      await task(40);
      return link.getAttribute('aria-current') === 'true';
    },
  },
  {
    entry: 'sortable-list/plain',
    markup: '<ul data-vera-sortable-list><li>a <button type="button" data-vera-part="handle" aria-label="Move a"></button></li><li>b <button type="button" data-vera-part="handle" aria-label="Move b"></button></li></ul>',
    list: '[data-vera-sortable-list]',
    use: (list) => {
      const handle = list.querySelector('button');
      press(handle);
      const lifted = list.getAttribute('data-vera-sorting') === 'keyboard';
      key(handle, 'Escape');
      return lifted && !list.hasAttribute('data-vera-sorting');
    },
  },
  {
    entry: 'tag-input/plain',
    markup: '<form><fieldset data-vera-tag-input><legend>T</legend><ul data-vera-part="list"></ul><label>Add <input name="t"></label></fieldset></form>',
    list: '[data-vera-tag-input]',
    use: (host) => {
      const entry = host.querySelector('input[name="t"]:not([type])');
      const before = host.querySelectorAll('li').length;
      entry.value = `tag ${before}`;
      key(entry, 'Enter');
      return host.querySelectorAll('li').length === before + 1;
    },
  },
  {
    entry: 'file-input/plain',
    markup: '<form><div data-vera-file-input><label>F <input type="file"></label></div></form>',
    list: '[data-vera-file-input]',
    /** jsdom has no drop: what it serves is the input, found again when it is another one. */
    use: async (box) => {
      const label = box.querySelector('label');
      label.innerHTML = 'F <input type="file">';
      await task();
      return label.querySelector('input').hasAttribute('data-vera-file-input-part');
    },
  },
  {
    entry: 'mention-input/plain',
    markup: '<div data-vera-mention-input><label>M <textarea></textarea></label><datalist><option value="ann">Ann</option></datalist></div>',
    list: '[data-vera-mention-input]',
    use: async (box) => {
      const field = box.querySelector('textarea');
      const { InputEvent } = box.ownerDocument.defaultView;
      const typed = (text) => {
        field.value = text;
        field.setSelectionRange(text.length, text.length);
        field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      };
      field.focus();
      typed('@a');
      const works = field.hasAttribute('aria-activedescendant');
      typed('');
      field.blur();
      await task();
      return works;
    },
  },
  {
    entry: 'combobox/plain',
    markup: '<div data-vera-combobox><label>C <input list="cb"></label><datalist id="cb"><option>Oslo</option></datalist></div>',
    list: '[data-vera-combobox]',
    use: async (box) => {
      const field = box.querySelector('input');
      field.focus();
      key(field, 'ArrowDown');
      const works = field.hasAttribute('aria-activedescendant');
      key(field, 'Escape');
      field.blur();
      await task();
      return works;
    },
  },
  {
    entry: 'color-picker/plain',
    markup: '<form><div data-vera-color-picker><label>C <input value="#3366ff"></label></div></form>',
    list: '[data-vera-color-picker]',
    use: (box) => slides(box, 'hue'),
  },
  {
    entry: 'gradient-editor/plain',
    markup: '<form><div data-vera-gradient-editor><label>G <input value="linear-gradient(90deg, #f00, #00f)"></label></div></form>',
    list: '[data-vera-gradient-editor]',
    use: (box) => slides(box, 'angle'),
  },
  {
    entry: 'data-grid/plain-filter',
    markup: '<label>Find <input data-vera-part="search"></label><table data-vera-data-grid aria-label="G"><thead><tr><th>N</th><th>T</th></tr></thead><tbody><tr><td>a</td><td>1</td></tr><tr><td>b</td><td>2</td></tr></tbody></table>',
    list: 'table',
    use: (table) => {
      press(table.rows[1].cells[0]);
      return moves(table.rows[1].cells[0]);
    },
  },
  {
    entry: 'virtual-list/plain',
    markup: '<div data-vera-virtual-list data-vera-count="100"><ul></ul></div>',
    list: '[data-vera-virtual-list]',
    use: (list, { splice }) => {
      const before = Number(list.getAttribute('data-vera-count'));
      splice(list, 0, 0, 1);
      return Number(list.getAttribute('data-vera-count')) === before + 1;
    },
  },
  {
    entry: 'listbox/plain',
    markup: '<form><fieldset><ul data-vera-listbox aria-label="L"><li><label><input type="checkbox" name="l" value="a"> a</label></li><li><label><input type="checkbox" name="l" value="b"> b</label></li></ul></fieldset></form>',
    list: '[data-vera-listbox]',
    use: (list) => {
      const row = list.firstElementChild;
      const before = row.getAttribute('aria-selected');
      press(row);
      return ['true', 'false'].includes(before) && row.getAttribute('aria-selected') !== before;
    },
  },
  {
    entry: 'tree/plain-form',
    with: 'tree/plain',
    markup: '<form><fieldset><ul data-vera-tree data-vera-name="t" data-vera-selection="single" data-vera-required aria-label="F"><li data-vera-value="a"><span>a</span></li><li data-vera-value="b"><span>b</span></li></ul></fieldset></form>',
    list: '[data-vera-tree]',
    use: (tree) => {
      const next = tree.querySelector('li:not([aria-selected="true"])');
      press(next.querySelector('span'));
      return next.getAttribute('aria-selected') === 'true';
    },
  },
];
/** In a menu the arrows go down. */
function movesDown(menu) {
  const at = menu.firstElementChild;
  at.focus();
  key(at, 'ArrowDown');
  return menu.ownerDocument.activeElement !== at;
}

/** The platform's popovers. `:popover-open` is no selector jsdom knows, and its `:invalid` sends `invalid`, so a listener that asks it calls itself. */
const patch = (window) => {
  const { Element, Event, HTMLElement } = window;
  const open = new WeakSet();
  const { matches } = Element.prototype;
  Element.prototype.matches = function (selector) {
    if (selector === ':invalid') return this.willValidate === true && !this.validity.valid;
    return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
  };
  const send = (node, type, newState, source) => node.dispatchEvent(Object.assign(new Event(type, { cancelable: type === 'beforetoggle' && newState === 'open' }), { newState, source }));
  HTMLElement.prototype.showPopover = function (options) {
    if (!send(this, 'beforetoggle', 'open', options?.source ?? null)) return;
    open.add(this);
    setTimeout(() => send(this, 'toggle', 'open'), 0);
  };
  HTMLElement.prototype.hidePopover = function () {
    if (!open.has(this)) return;
    send(this, 'beforetoggle', 'closed', null);
    open.delete(this);
    setTimeout(() => send(this, 'toggle', 'closed'), 0);
  };
  window.HTMLElement.prototype.scrollIntoView = () => {};
  /** Nor is anything laid out: a caret is nowhere. */
  window.Range.prototype.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
};

/** The entries of `of`, and an empty page they listen in. `serve()` serves what was put in since, as the focus coming to it does: jsdom starts no animation. */
export const containersPage = async (of = CONTAINERS) => {
  const { window } = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
  globalThis.MutationObserver = window.MutationObserver;
  /** A script's own window is the page's, as in a page. */
  globalThis.window = window;
  /** The date picker brings the calendar, a tag: its class is made of the first page's. */
  for (const name of ['customElements', 'HTMLElement', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Event', 'CustomEvent', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[name] ??= window[name];
  patch(window);
  const entries = new Map();
  for (const { entry, with: also } of of) for (const each of [entry, also]) if (each !== undefined) entries.set(each, await load(`vera-components/${each}`));
  entries.forEach(({ adopt }) => adopt(window.document));
  const serve = () => {
    for (const { list } of of) for (const element of window.document.querySelectorAll(list)) element.dispatchEvent(new window.Event('focusin', { bubbles: true, composed: true }));
  };
  return { window, document: window.document, entries, serve };
};
