/**
 * **A selecting tree as a form field**, `<select>`'s model over the author's items: under the host's `name`, one entry per
 * chosen item in document order, each its `data-value`, else its label's text (an `<option>`'s rule). Chosen items in a
 * collapsed or filtered branch still submit, as a hidden `<option selected>` does. With checkboxes a branch submits nothing of its
 * own while it holds items, since its state is theirs; one that is empty or not loaded does. `required` blocks an empty submission
 * with `required-message`. The element's internals are taken only once the tree is a field (a `name` or `required`), so a
 * tree that is not one never attaches them. The `./form` entry's own: the plain tree's code is not touched, so this
 * record is the field's, beside the tree's.
 */
import { untrack } from '@verajs/core';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { holdsItems, labelOf } from './items.js';

/** What the form reads of its element. JSX writes these as properties, and a property is not always on the attribute, so no attribute is read. */
export type FieldHost = HTMLElement & {
  readonly selection: string | null;
  /** The field's name in a form; null: the tree submits nothing. */
  readonly name: string | null;
  /** The attribute's text, or a boolean given as a property. */
  readonly required: string | boolean | null;
  /** The valueMissing message; null: "Choose an item". */
  readonly requiredMessage: string | null;
};

/** One tree's form side, kept on the element for its life. `last`: the name, rule and values last written. */
export type Field = {
  readonly host: FieldHost;
  /** The author's list; taken again at each connect, since a framework may have swapped it. */
  tree: HTMLElement;
  /** The state it wrote first, when it became a field: what a form's reset goes back to. Undefined: not a field yet. */
  defaults: string | undefined;
  last: string | undefined;
};

/** `undefined` is what JSX gives for a property left out. */
export const fieldName = (host: FieldHost): string | null => host.name ?? null;
export const isRequired = ({ required }: FieldHost): boolean => (required ?? false) !== false;

/** What an item submits: its `data-value`, else its label's text. */
export const valueOf = (item: Element): string => item.getAttribute('data-value') ?? (labelOf(item)?.textContent ?? '').trim();

/** The attribute that says of an item whether it is chosen, by the tree's `selection`; null where nothing is chosen. */
type Mark = 'aria-selected' | 'aria-checked' | null;
export const markOf = (selection: string | null): Mark =>
  selection === 'checkbox' ? 'aria-checked' : selection === 'single' || selection === 'multiple' ? 'aria-selected' : null;

/** The items that can be sent, or only the chosen ones, in document order. A branch of checkboxes is sent by its items. */
const itemsIn = (tree: Element, mark: Mark, chosen = false): Iterable<Element> => {
  if (mark === null) return [];
  const items = tree.querySelectorAll(chosen ? `li[${mark}="true"]` : `li[${mark}]`);
  return mark === 'aria-checked' ? [...items].filter((item) => !holdsItems(item)) : items;
};

/**
 * Writes the chosen items into the form under `name`, and the validity `required` asks; nothing at all for a tree that is
 * not a field, and nothing when the name, the rule and the values are what it last wrote (the observer sees again what
 * `treeselect` already wrote). Its inputs are arguments, read by the caller: an effect that calls it is then subscribed to
 * them, and the production build (`pure_getters`) cannot drop a read whose value is used.
 */
export const syncForm = (field: Field, name: string | null, required: boolean, mark: Mark, label: string | null): void => {
  const { host, tree } = field;
  if (field.defaults === undefined && name === null && !required) return;
  /** Attached once for the element's life (a setup runs again at every reconnect), under the key every form component's bundle reads. */
  const kept = host as HTMLElement & { _$veraInternals$?: ElementInternals };
  const form = (kept._$veraInternals$ ??= host.attachInternals?.());
  if (!form) return;
  const values: string[] = [];
  for (const item of itemsIn(tree, mark, true)) {
    if (__DEV__ && name !== null && !item.hasAttribute('data-value')) warnOnce('tree', '<vera-tree>', 'tree-value-from-text', __DEV__ && PROSE['tree-value-from-text'](), host);
    values.push(valueOf(item));
  }
  const state = JSON.stringify(values);
  field.defaults ??= state;
  const key = `${name}\n${required}\n${label}\n${state}`;
  if (key === field.last) return;
  field.last = key;
  /** A reset and a restore find items by value, so a value two items share chooses both: the form submits values. */
  if (__DEV__ && name !== null) {
    const seen = new Set<string>();
    for (const item of itemsIn(tree, mark)) {
      const value = valueOf(item);
      if (seen.has(value)) {
        warnOnce('tree', '<vera-tree>', 'tree-value-twice', __DEV__ && PROSE['tree-value-twice'](value), host);
        break;
      }
      seen.add(value);
    }
  }
  let data: FormData | null = null;
  if (name !== null && values.length > 0) {
    data = new FormData();
    for (const value of values) data.append(name, value);
  }
  form.setFormValue?.(data, state);
  if (!form.setValidity) return;
  if (required && values.length === 0) {
    const anchor = tree.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]') ?? tree.querySelector<HTMLElement>('li');
    form.setValidity({ valueMissing: true }, label ?? 'Choose an item', anchor ?? undefined);
  } else form.setValidity({});
};

/** Writes the form from the host's properties as they are now: for a caller outside the effect that subscribes to them. Untracked, since a page's own effect may reset the form. */
export const fromHost = (field: Field): void =>
  untrack(() => {
    const { host } = field;
    syncForm(field, fieldName(host), isRequired(host), markOf(host.selection), host.requiredMessage);
  });

/**
 * Chooses exactly these items (no `beforetreeselect`/`treeselect`: a form's reset and restore fire no `change`), then writes the
 * form. The branches of a tree with checkboxes follow by the next microtask, as they do whatever writes `aria-checked`.
 * A branch served `mixed` and not loaded keeps that unless it is chosen: nobody here knows which of its items are checked.
 */
const chooseOnly = (field: Field, mark: Mark, chosen: ReadonlySet<Element>): void => {
  if (mark !== null)
    for (const item of itemsIn(field.tree, mark)) if (chosen.has(item) || item.getAttribute(mark) !== 'mixed') item.setAttribute(mark, String(chosen.has(item)));
  fromHost(field);
};

/** A form's reset: the values it wrote when it became a field choose their items again, as a restore does. */
export const resetForm = (field: Field): void => {
  if (field.defaults !== undefined) restoreForm(field, field.defaults);
};

/** The back/forward cache and autofill: the values the tree last wrote choose their items again. */
export const restoreForm = (field: Field, state: unknown): void => {
  if (typeof state !== 'string') return;
  let values: unknown;
  try {
    values = JSON.parse(state);
  } catch {
    return;
  }
  if (!Array.isArray(values)) return;
  const wanted = new Set(values.map(String));
  const items = new Set<Element>();
  const selection = untrack(() => field.host.selection);
  const mark = markOf(selection);
  const missing = new Set(wanted);
  for (const item of itemsIn(field.tree, mark))
    if (wanted.has(valueOf(item))) {
      items.add(item);
      missing.delete(valueOf(item));
    }
  /** A value no item has now may be a branch's that was sent before it was loaded: it stood for everything in it. */
  if (mark === 'aria-checked' && missing.size > 0)
    for (const branch of field.tree.querySelectorAll('li')) {
      if (!holdsItems(branch) || !missing.has(valueOf(branch))) continue;
      for (const item of branch.querySelectorAll('li')) if (!holdsItems(item)) items.add(item);
    }
  if (selection === 'single') for (const extra of [...items].slice(1)) items.delete(extra);
  chooseOnly(field, mark, items);
};
