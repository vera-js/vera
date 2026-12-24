/**
 * **<vera-combobox>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input list>` and `<datalist>`, read where they are and never moved: the value submitted is the text,
 * and the form, the validity, autofill and undo stay the platform's. While served, the `list` attribute is off (two lists
 * would open) and the suggestions are ours: a listbox in the top layer, after the `<label>`, since inside it its text
 * would join the input's name. Focus never leaves the input. Nothing is read before the first use, and nothing is drawn
 * while closed. An engine with no popovers keeps its own datalist: there this element does nothing.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './combobox/serve.js';
import { RULES, SHEET } from './combobox/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-combobox', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  /** No popovers, a server among them: the platform's own datalist is left as it is. */
  if (isServer() || typeof host.showPopover !== 'function') return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      /** Core releases it as it leaves the page. */
      return serve(host, `<${host.localName}>`, '', () => {});
    },
    { timing: 'layout' },
  );
  return undefined;
};
