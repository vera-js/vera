/**
 * **The `./form` entry: registers <vera-tree> as a form field**, in place of `.`. A page that wants a tree to submit its
 * choice imports this one; every other page imports `.`, whose tree carries no form code and is in no `form.elements`.
 * With a `name`, a selecting tree submits one entry per chosen item in document order, each its `data-value`, else its
 * label's text (`tree/form.ts`), and a tree with checkboxes one per checked item that has no items in it; `required` blocks an empty submission; a form's reset chooses the markup's items again;
 * the back/forward cache restores the choice; a `<fieldset disabled>` holds a field's selection as it is. Imported after the
 * plain entry it can change nothing, since the tag is taken, and development says so (`tree-form-too-late`).
 */
import { define, effect } from '@verajs/core';
import { type Begin, latePart } from '@verajs/components-utils';
import { diagnostic, SHARED } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { listOf, options, setup } from './element.js';
import type { TreeHost } from './element.js';
import { fieldName, fromHost, isRequired, resetForm, restoreForm, syncForm } from './tree/form.js';
import { markOf } from './tree/values.js';
import type { Field, FieldHost } from './tree/form.js';

/** A tree that may be a field: the attributes and the state the form adds. */
export interface TreeFieldHost extends TreeHost {
  name: FieldHost['name'];
  required: FieldHost['required'];
  requiredMessage: FieldHost['requiredMessage'];
  /** Set by a `<fieldset disabled>` around it. */
  isDisabled: boolean;
}

/** Where a host keeps its form side, for the platform's callbacks. */
const FIELD = Symbol('tree.field');
type Kept = TreeFieldHost & { [FIELD]?: Field };

/** The tree's options with the form's: the two attributes, the disabled state, the platform's form callbacks. */
const fieldOptions = {
  ...options,
  attributes: [...options.attributes, 'name', 'required', 'required-message'],
  props: { isDisabled: false },
  /** No native control under it submits. */
  formAssociated: true,
  methods: {
    ...options.methods,
    formResetCallback(this: Kept) {
      const field = this[FIELD];
      if (field !== undefined) resetForm(field);
    },
    formStateRestoreCallback(this: Kept, state: unknown) {
      const field = this[FIELD];
      if (field !== undefined) restoreForm(field, state);
    },
    formDisabledCallback(this: Kept, disabled: boolean) {
      this.isDisabled = disabled;
    },
  },
} as const;

/**
 * The tree, then its form side through the tree's public surface alone, so the plain tree carries no form code: its own
 * `treeselect` (sent after the choice is written) writes the form in the same task; `beforetreeselect`, canceled, holds a
 * field inside a disabled fieldset; an observer of the items and their `aria-selected` or `aria-checked` catches what no event tells (items
 * added or removed, a script's own write, a page that stopped `treeselect` before it reached the host).
 */
const setupField = (host: Kept) => {
  setup(host);
  const tree = listOf(host);
  if (tree === null) /*@__NOINLINE__*/ waitField(host);
  else serveField(host, tree, effect);
};

/** With no list yet. The tree waits for it too, asked first, so the items say what is chosen by the time the form reads them; it is the one that warns. */
const waitField = (host: Kept): void =>
  latePart(
    effect,
    host,
    () => listOf(host),
    (tree, begin) => serveField(host, tree, begin),
    () => {},
  );

/** `begin` is core's `effect` in a setup, and one that starts at once after it (`latePart`). */
const serveField = (host: Kept, tree: HTMLElement, begin: Begin): void => {
  /**
   * One record for the element's life, as its internals are: a move or a framework's re-parenting reconnects it, and the
   * choice a reset goes back to, the value last written and the warning already given stay what they were.
   */
  const field: Field = (host[FIELD] ??= { host, tree, defaults: undefined, last: undefined });
  field.tree = tree;
  let locked = false;
  /** Its inputs are read here and passed on: the effect below is subscribed to them, and a used read survives the production build. */
  const toForm = () => syncForm(field, fieldName(host), isRequired(host), markOf(host.selection), host.requiredMessage);
  begin(toForm);
  /** Only a field is held by a disabled fieldset: a tree with neither `name` nor `required` selects there as it always has. */
  begin(() => {
    locked = host.isDisabled && (fieldName(host) !== null || isRequired(host));
    if (locked) tree.setAttribute('aria-disabled', 'true');
    else tree.removeAttribute('aria-disabled');
  });
  begin(() => {
    const win = (host.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis;
    const hold = (event: Event) => {
      if (locked) event.preventDefault();
    };
    const write = () => fromHost(field);
    /** A press on the words of a `<label>`, or beside the items: to the item Tab goes to, unless the focus is in here. A script's click moves none, as in a native field. */
    const press = (event: Event) => {
      if (event.isTrusted && event.composedPath()[0] === host && !host.matches(':focus-within')) tree.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus();
    };
    const observer = new win.MutationObserver(write);
    host.addEventListener('beforetreeselect', hold);
    host.addEventListener('treeselect', write);
    host.addEventListener('click', press);
    observer.observe(tree, { childList: true, subtree: true, attributeFilter: ['aria-selected', 'aria-checked', 'data-value'] });
    return () => {
      observer.disconnect();
      host.removeEventListener('beforetreeselect', hold);
      host.removeEventListener('treeselect', write);
      host.removeEventListener('click', press);
    };
  });
};

/**
 * A tag already taken by the plain entry is a tree that cannot submit, which no later import can change (`formAssociated` is
 * read when a class is defined): development names that apart from an ordinary second copy.
 */
const taken = customElements.get(fieldOptions.tag) as (CustomElementConstructor & { formAssociated?: boolean }) | undefined;
if (taken === undefined || (__DEV__ && (taken as unknown as Record<symbol, unknown>)[Symbol.for('vera.hot')] === true)) define(fieldOptions, setupField);
else if (__DEV__ && typeof console !== 'undefined') {
  if (taken.formAssociated)
    console.warn(diagnostic('tree', `<${fieldOptions.tag}>`, 'defined-twice', __DEV__ && SHARED.definedTwice('@vera-components/tree', 'element')));
  else console.warn(diagnostic('tree', `<${fieldOptions.tag}>`, 'tree-form-too-late', __DEV__ && PROSE['tree-form-too-late']()));
}

/** The class that serves the tag: the registered one, so `instanceof` tells the truth under a stand-down. */
export const element = customElements.get(fieldOptions.tag);
