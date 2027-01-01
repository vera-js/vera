/**
 * **<vera-switch>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The control is the author's own `<input type="checkbox">`, read where it is and never moved, and REQUIRED: there is no
 * default render, because a control the script made would be no control before the script runs. So the input stays the
 * form participant (submit, reset, `<fieldset disabled>`, autofill, back/forward restore are the platform's), and the
 * author's label (a wrapping `<label>`, a `<label for>`, `<vera-field>`) names it. The element writes only marks onto
 * the input (its mark and the switch semantics), and the look is drawn on the input itself. Finding, marking and
 * following the input are shared with `<vera-checkbox>` (`checkable-input.ts` in components-utils).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, checkableIn, labelName, markCheckable, trackCheckable, type CheckableServed } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './switch/sheet.js';

/** `<vera-switch>`'s tag, handed to core's `define` by `register.ts`. A switch is on or off, so it declares no attribute. */
export const switchOptions = {
  tag: 'vera-switch',
  /** Nothing is rendered: the input, its label and everything around them are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/**
 * **Serving one input: its marks, released to what the author wrote** (`markCheckable` writes the mark and the host's
 * look opt-out). A switch takes `role="switch"` while the look draws it, and the platform's `switch` only where the
 * host opts out of the look (`data-vera-look="none"`) and the engine has it (feature-detected on the input, never
 * assumed), so it is never both; a `role` the author wrote is left as theirs. Under the look the platform's switch
 * would fight it: on macOS WebKit 27 an `input[switch]` computes `display: inline` whatever the look declares, so the
 * track's size does not apply and the input is 3px wide. Written on the same `borrow()` record, so it is given back the
 * same way.
 */
const serve = (input: HTMLInputElement, look: string | null): (() => void) => {
  const marks = markCheckable(input, 'data-vera-switch', look);
  if (look === 'none' && 'switch' in input) {
    if (!input.hasAttribute('switch')) marks.write(input, 'switch', '');
  } else if (!input.hasAttribute('role')) marks.write(input, 'role', 'switch');
  return () => marks.giveBack();
};

/** Development: the warnings this host and its input call for. Each code is named literally at its call. */
const warn = (host: Element, input: HTMLInputElement | null): void => {
  const subject = `<${host.localName}>`;
  if (input === null) console.warn(diagnostic('switch', subject, 'switch-no-control', __DEV__ && PROSE['switch-no-control']()));
  else if (labelName(input) === '') console.warn(diagnostic('switch', subject, 'switch-no-name', __DEV__ && PROSE['switch-no-name']()));
};

/**
 * **The setup: no render (the children are the author's).** ONE effect, before paint: it adopts the look into the
 * host's root, reads the look opt-out, and tracks the input, serving each one found and releasing the one before, so
 * an input the page swaps (a framework re-render) is served and the old one is as written. One effect, not one per
 * concern: each effect and signal is a cost every element's creation pays (ablation, Chromium, 200 elements, a settled
 * page: five effects and a signal read 1.36 times core's floor, one effect lower).
 */
export const switchSetup = (host: HTMLElement) => {
  if (isServer()) {
    /** The marks go out with the page, so the input has its look before the script comes, and with none. Without our look there is nothing to mark. */
    const input = host.getAttribute('data-vera-look') === 'none' ? null : checkableIn(host);
    if (input !== null) serve(input, null);
    return undefined;
  }
  const served: CheckableServed = { input: null, release: undefined, timer: undefined };
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      /**
       * The look opt-out, read when the input is served rather than declared: a declared attribute is a reactive prop
       * every element's creation builds, and this one cost about 4 ms per 200 on WebKit (ablation). An opt-out is
       * written with the markup; to change it later, set it on the input, which the look reads itself.
       */
      const look = host.getAttribute('data-vera-look');
      return trackCheckable(host, served, (input) => serve(input, look), warn);
    },
    { timing: 'layout' },
  );
  return undefined;
};
