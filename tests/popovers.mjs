/**
 * **The platform's popovers, as far as a picker's jsdom rows need them**; jsdom has none. `beforetoggle` at once, cancelable
 * when it opens; `toggle` in a task, one for a run of changes; `:popover-open` answered by `matches`, still true inside the
 * `beforetoggle` of a close; and a `popovertarget` button's action after its click. No light dismiss, no Escape, no top layer:
 * those are the browser rows'.
 *
 * @param {import('jsdom').DOMWindow} win The window to give them to
 * @return What is showing
 */
export const popovers = (win) => {
  const open = new Set();
  const due = new Set();
  const say = (popup, type, newState) => {
    const event = new win.Event(type, { cancelable: type === 'beforetoggle' && newState === 'open' });
    event.newState = newState;
    return popup.dispatchEvent(event);
  };
  const later = (popup) => {
    if (due.has(popup)) return;
    due.add(popup);
    win.setTimeout(() => {
      due.delete(popup);
      say(popup, 'toggle', open.has(popup) ? 'open' : 'closed');
    }, 0);
  };
  const { matches } = win.Element.prototype;
  win.Element.prototype.matches = function (selector) {
    return selector === ':popover-open' ? open.has(this) : matches.call(this, selector);
  };
  win.HTMLElement.prototype.showPopover = function () {
    if (open.has(this) || !say(this, 'beforetoggle', 'open')) return;
    open.add(this);
    later(this);
  };
  win.HTMLElement.prototype.hidePopover = function () {
    if (!open.has(this)) return;
    say(this, 'beforetoggle', 'closed');
    open.delete(this);
    later(this);
  };
  win.addEventListener('click', (event) => {
    const button = event.target.closest?.('button[popovertarget]');
    if (!button || button.disabled || event.defaultPrevented) return;
    const popup = win.document.getElementById(button.getAttribute('popovertarget'));
    if (open.has(popup)) popup.hidePopover();
    else popup?.showPopover();
  });
  return open;
};
