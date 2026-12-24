/**
 * **`rename(item)`: an `<input>` in the place of the item's label, until a name is kept or put back.** The label is hidden,
 * never replaced or moved, and the field is put after it in the item: an input inside a link cannot be clicked or selected
 * in as one, and a framework's text node stays where it rendered it. Only a kept name writes on it, as text.
 *
 * The field has no `name` and `form=""`, which gives it no form owner: its message cannot make a form around it invalid,
 * its value is in no form's data, and its Enter submits none. The tree's own keys act on an item that holds focus itself,
 * so they leave the field alone with nothing added to them.
 */
import { announce } from '@verajs/hooks/announce';
import { flatText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { RenameField, TreeRenameDetail, TreeRenameEndDetail, Wired } from '../types.js';
import { focusNear, groupOf, labelOf, nameNodeOf, told } from './items.js';

/** The host's `rename(item)`: whether the item's field is open. */
export const renameItem = (wired: Wired, item: Element): boolean => {
  const { host, tree } = wired;
  if (wired.field?.item === item) {
    wired.field.input.focus();
    return true;
  }
  wired.field?.leave();
  if (wired.roving === undefined || !wired.visible().includes(item as HTMLElement)) return false;
  const label = labelOf(item);
  const text = label && nameNodeOf(label);
  if (label === null || text === null) {
    if (__DEV__ && wired.first('tree-rename-label')) console.warn(diagnostic('tree', wired.way.subject, 'tree-rename-label', __DEV__ && PROSE['tree-rename-label']()));
    return false;
  }

  const doc = host.ownerDocument;
  const previous = flatText(text.data);
  /** The host's own words, with a name in them put in by a function: a `$&` in a name is a `$&`. */
  const words = (attribute: string, english: string, hole: string, value: string): string =>
    (told(wired, attribute) ?? english).replace(hole, () => value);

  const input = doc.createElement('input');
  input.setAttribute('data-vera-part', 'rename');
  input.setAttribute('form', '');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('aria-label', words('rename-label', 'Rename {name}', '{name}', previous));
  input.value = previous;

  const focused = (): boolean => (input.getRootNode() as Document).activeElement === input;
  /** Why the typed name cannot be kept; empty where it can, or is the one the item has. */
  const problem = (name: string): string => {
    if (name === previous) return '';
    if (name === '') return words('rename-empty-message', 'A name is needed', '{name}', name);
    const wanted = flatText(name).normalize();
    for (const other of (item.parentElement as Element).children) {
      const its = other === item || other.localName !== 'li' ? null : labelOf(other);
      if (its !== null && flatText((nameNodeOf(its) ?? its).textContent ?? '').normalize() === wanted)
        return words('rename-taken-message', '{name} is already taken', '{name}', name);
    }
    return '';
  };

  /** A label the author hid stays theirs to show. */
  const hides = !label.hasAttribute('hidden');
  /** Once for each rename that opened, however it ended. */
  const ended = (reason: TreeRenameEndDetail['reason'], name: string | null = null): void => {
    const { CustomEvent } = doc.defaultView ?? window;
    host.dispatchEvent(new CustomEvent('treerenameend', { detail: { item, name, reason } satisfies TreeRenameEndDetail, bubbles: true }));
  };
  const shut = (): void => {
    wired.field = null;
    /** Before the field goes, so focus is never on the body between. */
    if (focused()) focusNear(wired, item);
    input.remove();
    if (hides && label.getAttribute('hidden') === '') label.removeAttribute('hidden');
  };
  const close = (): void => {
    if (wired.field !== field) return;
    shut();
    ended('cut');
  };
  const leave = (): void => {
    if (wired.field !== field) return;
    const name = input.value.trim();
    const message = problem(name);
    shut();
    if (message !== '') announce(host, words('rename-undone-message', 'Not renamed. {message}', '{message}', message));
    if (message !== '' || name === previous) return message === '' ? ended('kept', name) : ended('refused');
    const { CustomEvent } = doc.defaultView ?? window;
    const detail = { item, name, previous } satisfies TreeRenameDetail;
    if (!host.dispatchEvent(new CustomEvent('beforetreerename', { detail, bubbles: true, cancelable: true }))) return ended('canceled');
    /**
     * The text the label has NOW: the page may have rendered it again while the field was open, or just now in the event.
     * Gone, or in two pieces, there is nothing to write in, and `treerename` would say what the label does not.
     */
    const now = tree.contains(item) ? labelOf(item) : null;
    const node = now && nameNodeOf(now);
    if (node === null) return ended('cut');
    /** The spaces the author wrote around the name stay. */
    node.data = node.data.replace(node.data.trim(), () => name);
    host.dispatchEvent(new CustomEvent('treerename', { detail, bubbles: true }));
    ended('written', name);
  };
  const field: RenameField = { item, input, focused, close, leave };

  input.addEventListener('keydown', (event) => {
    /** An Enter or Escape while composing (an IME) is the composition's. 229 is the composing keyCode. */
    if (event.isComposing || event.keyCode === 229 || (event.key !== 'Enter' && event.key !== 'Escape')) return;
    /** The key is spent here: a dialog around the tree does not close, and a page's own Enter does not act. */
    event.preventDefault();
    event.stopPropagation();
    /** Held since before the field opened (a menu item's Enter). */
    if (event.repeat) return;
    const message = event.key === 'Enter' ? problem(input.value.trim()) : '';
    if (message !== '') {
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      input.reportValidity();
      return;
    }
    wired.pressed = event.key;
    if (event.key === 'Enter') leave();
    else {
      shut();
      ended('undone');
    }
  });
  input.addEventListener('input', () => {
    input.setCustomValidity('');
    input.removeAttribute('aria-invalid');
  });
  /**
   * Decided two microtasks later: an item the page removes or moves may blur its field before the tree's observer is
   * queued, and the observer, which closes the field then, has to come first. The window losing focus leaves the field the
   * active element, which is not leaving it.
   */
  input.addEventListener('blur', () =>
    queueMicrotask(() =>
      queueMicrotask(() => {
        if (!focused()) leave();
      })
    )
  );

  wired.field = field;
  if (wired.text !== '') wired.kept = item;
  label.after(input);
  input.focus();
  if (hides) label.setAttribute('hidden', '');
  /** A disabled fieldset or an inert ancestor: a field that cannot take the focus is not left open. */
  if (!focused()) {
    shut();
    return false;
  }
  /** Up to the last extension; a branch's name has none, and neither has one that starts with its only dot. */
  const dot = previous.lastIndexOf('.');
  input.setSelectionRange(0, dot > 0 && groupOf(item) === null ? dot : previous.length);
  return true;
};
