/**
 * **<vera-listbox>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own list is the listbox, each `<li>` an option, and **the value is the author's own checkboxes or radios**,
 * one in each row: with no script they work and submit. Served, they are `hidden`, so they still submit and reset, and
 * every choice is a click on one (`control.click()`), so the page hears the platform's own click, input and change and
 * can cancel it. A control kept in sight would be one inside an option, which axe refuses and a screen reader reads beside
 * it. A hidden control cannot show a validation message, so `required` comes off them and the message is set on the
 * element, which is form-associated for that alone: it never submits a value of its own.
 */
import { effect, isServer, untrack } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { type Served, serve } from './listbox/serve.js';
import { IMPORTANT, RULES, SHEET } from './listbox/sheet.js';
import type { ListboxHost } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = {
  tag: 'vera-listbox',
  /** Not the page's to write: `:disabled` says it. */
  props: { _$listboxOff$: false },
  formAssociated: true,
  ownsChildren: true,
  methods: {
    /** Its own `disabled` and a `<fieldset disabled>` around it both arrive here. */
    formDisabledCallback(this: ListboxHost, disabled: boolean) {
      this._$listboxOff$ = disabled;
    },
    /** Both read the controls first: a value a script wrote to `checked` raises no event. */
    checkValidity(this: ListboxHost): boolean {
      this._$listboxRead$?.();
      return this._$listboxForm$?.checkValidity?.() ?? true;
    },
    reportValidity(this: ListboxHost): boolean {
      this._$listboxRead$?.();
      return this._$listboxForm$?.reportValidity?.() ?? true;
    },
  },
} as const;

/** The members a native control has and a `<vera-field>` reads, from the element's internals. */
const expose = (host: ListboxHost, form: ElementInternals | undefined): void => {
  if (form === undefined || Object.hasOwn(host, 'validity')) return;
  for (const name of ['form', 'labels', 'validity', 'validationMessage', 'willValidate'] as const)
    Object.defineProperty(host, name, { get: () => form[name], configurable: true });
};

/** Serves the list in the element, whose internals have the validity: it submits no value of its own. */
const wired = (host: ListboxHost): Served => {
  const form = (host._$listboxForm$ ??= host.attachInternals?.());
  expose(host, form);
  const served = serve(host, {
    subject: `<${host.localName}>`,
    prefix: '',
    labels: () => (form?.labels ?? []) as Iterable<Element>,
    form: () => form?.form ?? null,
    asks: true,
    hold: (missing) => (missing === null ? form?.setValidity?.({}) : form?.setValidity?.({ valueMissing: true }, missing.message, missing.row ?? undefined)),
    disabled: host._$listboxOff$,
    gone: () => {},
  });
  host._$listboxRead$ = served.read;
  return {
    ...served,
    release: () => {
      host._$listboxRead$ = undefined;
      served.release();
    },
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the list. */
export const setup = (host: ListboxHost) => {
  if (isServer()) return undefined;
  let served: Served | undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES, IMPORTANT);
      served = untrack(() => wired(host));
      return () => {
        served?.release();
        served = undefined;
      };
    },
    { timing: 'layout' },
  );
  effect(
    () => {
      const disabled = host._$listboxOff$;
      untrack(() => served?.disable(disabled));
    },
    { timing: 'layout' },
  );
  return undefined;
};
