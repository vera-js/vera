/**
 * **<vera-checkbox> and <vera-switch>: their options and their setup.** Never calls `define`: `register.ts` does, so
 * importing the `./element` entry registers nothing.
 *
 * The control is the author's own `<input type="checkbox">`, read where it is and never moved, and REQUIRED: there is no
 * default render, because a control the script made would be no control before the script runs. So the input stays the
 * form participant (submit, reset, `<fieldset disabled>`, autofill, back/forward restore are the platform's), and the
 * author's label (a wrapping `<label>`, a `<label for>`, `<vera-field>`) names it. The element writes only marks onto
 * the input, and the look is drawn on the input itself; a switch is the same input with the switch semantics added.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName, markCheckable, trackCheckable, type CheckableServed } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { CHECKBOX_LOOK, CHECKBOX_SHEET, SWITCH_LOOK, SWITCH_SHEET } from './checkbox/sheet.js';

/** `<vera-checkbox>`'s tag and declared attributes, handed to core's `define` by `register.ts`. */
export const checkboxOptions = {
  tag: 'vera-checkbox',
  attributes: ['indeterminate'],
  /** Nothing is rendered: the input, its label and everything around them are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/** `<vera-switch>`'s: the same, without a mixed state (a switch is on or off), so it declares no attribute. */
export const switchOptions = {
  tag: 'vera-switch',
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
interface CheckboxHost extends HTMLElement {
  indeterminate?: string | null;
}

type Kind = 'checkbox' | 'switch';

/**
 * **The marks, on the served input; released to what the author wrote** (`markCheckable` writes the mark and the
 * look opt-out). A switch takes the platform's `switch` where the engine has it (feature-detected on the input, never
 * assumed) and `role="switch"` only where it does not, so it is never both; a `role` the author wrote is left as
 * theirs. Written on the same `borrow()` record, so it is given back the same way.
 */
const marking = (input: HTMLInputElement, kind: Kind, look: string | null): (() => void) => {
  const marks = markCheckable(input, `data-vera-${kind}`, look);
  if (kind === 'switch')
    if ('switch' in input) {
      if (!input.hasAttribute('switch')) marks.write(input, 'switch', '');
    } else if (!input.hasAttribute('role')) marks.write(input, 'role', 'switch');
  return () => marks.giveBack();
};

/**
 * **Mixed: the host's `indeterminate` attribute and the input's `indeterminate` property never disagree once a click
 * has settled.** The attribute sets the property (there is no `indeterminate` attribute on an input). A click on a
 * mixed box is the platform's: it clears `indeterminate` and flips `checked` before any listener runs, and restores
 * both after dispatch when a listener canceled it. So the attribute is taken off on the input's own `input` event,
 * which fires only for a click that was not canceled, after that restore was decided; a canceled click fires none
 * and leaves both as they were. What mixed means next is the app's. One capture listener on the host, added once in
 * the setup, reads the input served at the event: no effect per input (each effect measured a few ms per 200 elements).
 */
const mixing = (host: CheckboxHost, served: CheckableServed): void => {
  host.addEventListener(
    'input',
    (event) => {
      const input = served.input;
      if (event.target === input && input !== null && !input.indeterminate) host.removeAttribute('indeterminate');
    },
    true,
  );
};

/**
 * **Serving one input: its marks and, on a checkbox, its mixed state.** The host's attribute is the source of mixed: it
 * sets the property, and the release clears it, so an input the page swaps out or moves away keeps no dash. Written
 * only when it differs: almost no box is mixed.
 */
const serve = (input: HTMLInputElement, kind: Kind, look: string | null, mixed: boolean): (() => void) => {
  const release = marking(input, kind, look);
  if (!mixed && !input.indeterminate) return release;
  input.indeterminate = mixed;
  return () => {
    release();
    if (mixed) input.indeterminate = false;
  };
};

/** Development: the warnings this host and its input call for. Each code is named literally at its call. */
const warn = (host: Element, input: HTMLInputElement | null): void => {
  const subject = `<${host.localName}>`;
  if (input === null) console.warn(diagnostic('checkbox', subject, 'checkbox-no-control', __DEV__ && PROSE['checkbox-no-control']()));
  else if (labelName(input) === '') console.warn(diagnostic('checkbox', subject, 'checkbox-no-name', __DEV__ && PROSE['checkbox-no-name']()));
};

/**
 * **The setup, for either tag: no render (the children are the author's).** ONE effect, before paint: it adopts the
 * look into the host's root (one sheet per tag, so a checkbox page carries no switch rule), reads the two attributes
 * the serving depends on, and tracks the input, serving each one found and releasing the one before, so an input the
 * page swaps (a framework re-render) is served and the old one is as written. A change of either attribute re-runs it.
 * One effect, not one per concern: each effect and signal is a cost every element's creation pays (ablation, Chromium,
 * 200 elements, a settled page: five effects and a signal read 1.36 times core's floor, one effect lower).
 */
const serving = (kind: Kind) => (host: CheckboxHost) => {
  if (isServer()) return undefined;
  const served: CheckableServed = { input: null, release: undefined, timer: undefined };
  effect(
    () => {
      if (kind === 'switch') adoptOwnSheet(host, SWITCH_SHEET, SWITCH_LOOK);
      else adoptOwnSheet(host, CHECKBOX_SHEET, CHECKBOX_LOOK);
      /**
       * The look opt-out, read when the input is served rather than declared: a declared attribute is a reactive prop
       * every element's creation builds, and this one cost about 4 ms per 200 on WebKit (ablation). An opt-out is
       * written with the markup; to change it later, set it on the input, which the look reads itself.
       */
      const look = host.getAttribute('data-vera-look');
      const mixed = kind === 'checkbox' && host.indeterminate != null;
      return trackCheckable(host, served, (input) => serve(input, kind, look, mixed), warn);
    },
    { timing: 'layout' },
  );
  if (kind === 'checkbox') mixing(host, served);
  return undefined;
};

export const checkboxSetup = serving('checkbox');
export const switchSetup = serving('switch');
