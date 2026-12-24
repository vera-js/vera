/**
 * **<vera-radio-group>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The group is the author's own `<fieldset>` of `<input type="radio">`s, read where it is and never moved: there is no
 * default render, and with no script it is a working group. So the radios stay the form participants (submit, reset,
 * `required`, `<fieldset disabled>`), the selected state is the platform's own `:checked`, and no radio is given a
 * `tabindex` or an `aria-checked`. The element writes a role on the fieldset, marks, and only the behavior an engine
 * lacks, measured on Chromium 159, Firefox 159 and WebKit 27.2 (Windows): WebKit's arrows stop at the ends and do not
 * follow a right-to-left direction, and Firefox's check the only enabled radio.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './radio-group/serve.js';
import { RULES, SHEET } from './radio-group/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-radio-group', ownsChildren: true } as const;

export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  host.setAttribute('data-vera-radio-group', '');

  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      return serve(host, '<vera-radio-group>', (name) => host.hasAttribute(name));
    },
    { timing: 'layout' },
  );
  return undefined;
};
