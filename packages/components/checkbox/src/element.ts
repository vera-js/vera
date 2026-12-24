/**
 * **<vera-checkbox>: its options and its setup.** Never calls `define`: `register.ts` does, so
 * importing the `./element` entry registers nothing.
 *
 * The control is the author's own `<input type="checkbox">`, read where it is and never moved, and REQUIRED: there is no
 * default render, because a control the script made would be no control before the script runs. So the input stays the
 * form participant (submit, reset, `<fieldset disabled>`, autofill, back/forward restore are the platform's), and the
 * author's label (a wrapping `<label>`, a `<label for>`, `<vera-field>`) names it. The element writes only marks onto
 * the input, and the look is drawn on the input itself. Finding, marking and following the input are shared with
 * `<vera-switch>` (`checkable-input.ts` in components-utils); mixed is the checkbox's own.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName, markCheckable, plainStart, trackCheckable, type CheckableServed } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './checkbox/sheet.js';

/** `<vera-checkbox>`'s tag and declared attributes, handed to core's `define` by `register.ts`. */
export const checkboxOptions = {
  tag: 'vera-checkbox',
  attributes: ['indeterminate'],
  /** Nothing is rendered: the input, its label and everything around them are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
interface CheckboxHost extends HTMLElement {
  indeterminate?: string | null;
}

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
 * **Serving one input: its mark (`markCheckable`: the mark and the host's look opt-out, given back on release) and its
 * mixed state.** The host's attribute is the source of mixed: it sets the property, and the release clears it, so an
 * input the page swaps out or moves away keeps no dash. Written only when it differs: almost no box is mixed.
 */
const serve = (input: HTMLInputElement, look: string | null, mixed: boolean): (() => void) => {
  const marks = markCheckable(input, 'data-vera-checkbox', look);
  const release = (): void => marks.giveBack();
  if (!mixed && !input.indeterminate) return release;
  input.indeterminate = mixed;
  return () => {
    release();
    if (mixed) input.indeterminate = false;
  };
};

/** What the host's attributes are on the input itself. */
const MARKS = [['indeterminate', 'data-vera-indeterminate'], ['shape', 'data-vera-shape'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: the warnings this host and its input call for. Each code is named literally at its call. */
const warn = (host: Element, input: HTMLInputElement | null): void => {
  const subject = `<${host.localName}>`;
  if (input === null) console.warn(diagnostic('checkbox', subject, 'checkbox-no-control', __DEV__ && PROSE['checkbox-no-control']()));
  else if (labelName(input) === '') console.warn(diagnostic('checkbox', subject, 'checkbox-no-name', __DEV__ && PROSE['checkbox-no-name']()));
  /** Once for a page. */
  if (input !== null) warnOnce('checkbox', subject, 'checkbox-tag-goes', __DEV__ && PROSE['checkbox-tag-goes'](plainStart(host, input, 'data-vera-checkbox', MARKS)));
};

/**
 * **The setup: no render (the children are the author's).** ONE effect, before paint: it adopts the look into the
 * host's root, reads the two attributes the serving depends on, and tracks the input, serving each one found and
 * releasing the one before, so an input the page swaps (a framework re-render) is served and the old one is as
 * written. A change of either attribute re-runs it.
 * One effect, not one per concern: each effect and signal is a cost every element's creation pays (ablation, Chromium,
 * 200 elements, a settled page: five effects and a signal read 1.36 times core's floor, one effect lower).
 */
export const checkboxSetup = (host: CheckboxHost) => {
  if (isServer()) return undefined;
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
      const mixed = host.indeterminate != null;
      return trackCheckable(host, served, (input) => serve(input, look, mixed), warn);
    },
    { timing: 'layout' },
  );
  mixing(host, served);
  return undefined;
};
