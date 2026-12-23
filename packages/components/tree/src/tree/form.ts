/**
 * **A selecting tree as a form field**, `<select>`'s model over the author's items: under the host's `name`, one entry per
 * chosen item in document order, each its `data-value`, else its label's text (an `<option>`'s rule). Chosen items in a
 * collapsed or filtered branch still submit, as a hidden `<option selected>` does. `required` blocks an empty submission
 * with `required-message`. The element's internals are taken only once the tree is a field (a `name` or `required`), so a
 * tree that is not one never attaches them. The `./form` entry's own: the plain tree's code is not touched, so this
 * record is the field's, beside the tree's.
 */
import { untrack } from '@verajs/core';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { labelOf } from './items.js';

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

/** The chosen items, in document order. */
const chosenIn = (tree: Element): NodeListOf<Element> => tree.querySelectorAll('li[aria-selected="true"]');

/**
 * Writes the chosen items into the form under `name`, and the validity `required` asks; nothing at all for a tree that is
 * not a field, and nothing when the name, the rule and the values are what it last wrote (the observer sees again what
 * `treeselect` already wrote). Its inputs are arguments, read by the caller: an effect that calls it is then subscribed to
 * them, and the production build (`pure_getters`) cannot drop a read whose value is used.
 */
export const syncForm = (field: Field, name: string | null, required: boolean, selecting: boolean, label: string | null): void => {
  const { host, tree } = field;
  if (field.defaults === undefined && name === null && !required) return;
  /** Attached once for the element's life (a setup runs again at every reconnect), under the key every form component's bundle reads. */
  const kept = host as HTMLElement & { _$veraInternals$?: ElementInternals };
  const form = (kept._$veraInternals$ ??= host.attachInternals?.());
  if (!form) return;
  const values: string[] = [];
  for (const item of selecting ? chosenIn(tree) : []) {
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
    for (const item of tree.querySelectorAll('li[aria-selected]')) {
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
    syncForm(field, fieldName(host), isRequired(host), host.selection === 'single' || host.selection === 'multiple', host.requiredMessage);
  });

/** Chooses exactly the items `chosen` answers for (no `beforetreeselect`/`treeselect`: a form's reset and restore fire no `change`), then writes the form. */
const chooseOnly = (field: Field, chosen: (item: Element) => boolean): void => {
  for (const item of field.tree.querySelectorAll('li[aria-selected]')) item.setAttribute('aria-selected', String(chosen(item)));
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
  for (const item of field.tree.querySelectorAll('li[aria-selected]')) if (wanted.has(valueOf(item))) items.add(item);
  if (untrack(() => field.host.selection) === 'single') for (const extra of [...items].slice(1)) items.delete(extra);
  chooseOnly(field, (item) => items.has(item));
};
