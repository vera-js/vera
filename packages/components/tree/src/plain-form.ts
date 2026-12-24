/**
 * **The `./plain-form` entry: a `<ul data-vera-tree data-vera-name="folder">` as a field of the form around it**, beside `./plain`, in either order. What is chosen is put in as the form is read
 * (`formdata`), so no hidden field holds it. `data-vera-required` needs a control for the browser to refuse: one of ours, hidden, right after the list, while it is asked.
 *
 * Importing this serves the document (its one side effect); `adopt(root)` a shadow root.
 */
import { adoptMarked, type Marked, onReset, refused } from '@verajs/components-utils';
import { chooseValues, markOf, valuesIn, warnText, warnTwice } from './tree/values.js';

const TREE: Marked = {
  /** `./plain`'s own animation: one name can be heard by both. */
  key: '_$veraTreeFieldPlain$',
  heard: 'vera-tree-heard',
  mark: 'data-vera-tree',
  serve: (list, gone) => {
    const win = list.ownerDocument.defaultView as Window & typeof globalThis;
    const root = list.getRootNode();
    const option = (name: string): string | null => list.getAttribute(`data-vera-${name}`);
    const formOf = (): HTMLFormElement | null => list.closest('form');
    const mark = () => markOf(option('selection'));
    const isRequired = (): boolean => option('required') !== null && option('required') !== 'false';
    /** Only a field is held by a disabled fieldset: a tree with neither chooses there as it always does. */
    const locked = (): boolean => (option('name') !== null || isRequired()) && list.closest('fieldset:disabled') !== null;

    /** What the form's reset goes back to: the choice as it is once the tree has read its items. */
    let defaults = '[]';
    let control: HTMLInputElement | null = null;
    let said: ReturnType<typeof refused> | null = null;
    const drop = (): void => {
      said?.release();
      control?.remove();
      said = control = null;
    };
    const read = (): void => {
      if (!isRequired()) return drop();
      if (control === null) {
        control = list.ownerDocument.createElement('input');
        control.type = 'checkbox';
        control.hidden = true;
        control.setAttribute('data-vera-tree-required', '');
        list.after(control);
        said = refused(list, 'data-vera-tree-error', control);
      }
      const empty = valuesIn(list, mark()).length === 0;
      said!.hold(empty ? { message: option('required-message') || 'Choose an item', own: true, control, get row() { return list.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]'); } } : null);
    };
    let held = false;
    const lock = (): void => {
      const now = locked();
      if (now === held) return;
      held = now;
      if (now) list.setAttribute('aria-disabled', 'true');
      else list.removeAttribute('aria-disabled');
    };
    const onFormData = (event: Event): void => {
      if (!list.isConnected) return gone();
      const name = option('name');
      if (event.target !== formOf() || name === null || locked()) return;
      if (__DEV__) {
        warnText(list, list, mark(), '[data-vera-tree]');
        warnTwice(list, list, mark(), '[data-vera-tree]');
      }
      for (const value of valuesIn(list, mark())) (event as FormDataEvent).formData.append(name, value);
    };
    const onBefore = (event: Event): void => {
      if (locked()) event.preventDefault();
    };
    const change = (): void => {
      if (!list.isConnected) return gone();
      lock();
      read();
    };
    const observer = new win.MutationObserver(change);
    observer.observe(list, { subtree: true, childList: true, attributeFilter: ['aria-selected', 'aria-checked', 'data-value', 'data-vera-name', 'data-vera-required', 'data-vera-required-message', 'data-vera-selection'] });
    for (let set = list.closest('fieldset'); set !== null; set = set.parentElement?.closest('fieldset') ?? null) observer.observe(set, { attributeFilter: ['disabled'] });
    root.addEventListener('formdata', onFormData);
    list.addEventListener('beforetreeselect', onBefore);
    list.addEventListener('treeselect', read);
    const stopReset = onReset(list, formOf, () => {
      if (list.isConnected && chooseValues(list, option('selection'), defaults)) read();
    });
    change();
    const settled = win.setTimeout(() => (defaults = JSON.stringify(valuesIn(list, mark()))), 0);
    return () => {
      win.clearTimeout(settled);
      observer.disconnect();
      root.removeEventListener('formdata', onFormData);
      list.removeEventListener('beforetreeselect', onBefore);
      list.removeEventListener('treeselect', read);
      stopReset();
      drop();
      if (held) list.removeAttribute('aria-disabled');
    };
  },
};

/** Serves `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => void adoptMarked(root, TREE);

if (typeof document !== 'undefined') adopt(document);
