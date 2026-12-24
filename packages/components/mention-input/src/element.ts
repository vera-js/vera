/**
 * **<vera-mention-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<textarea>` or text input, and the value is plain text: `@ann`. The form, undo, the spelling check and autofill
 * stay the platform's. Focus never leaves the field. The list is a manual popover at the caret; what it holds is read from the
 * author's `<datalist>`, and nothing is drawn while closed. The field keeps its own role: `combobox` is not for one of many lines.
 * Each mention is marked by a layer over the field that holds its text laid out as the field does, transparent but for the marks.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './mention-input/serve.js';
import { LOOK, SHEET } from './mention-input/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-mention-input', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the field. */
export const setup = (host: HTMLElement) => {
  /** No popovers, a server among them: the field is left as it is. */
  if (isServer() || typeof host.showPopover !== 'function') return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      /** Core releases it as it leaves the page. */
      return serve(host, `<${host.localName}>`, '', () => {});
    },
    { timing: 'layout' },
  );
  return undefined;
};
