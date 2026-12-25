/**
 * **<vera-time-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="time">`, read where it is and never moved: the engine's segments, its validity, its `HH:MM`
 * in the form, and the whole field with no script. The element adds a button after it and a popover that is a listbox of
 * times, made at each opening, so a closed picker costs two nodes. Arrows move and do not choose, or each would write the
 * field; Enter, Space and a press write it once and close. All of it is `time-picker/serve.ts`, which the page's own box has too (`./plain`).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './time-picker/serve.js';
import { RULES, SHEET } from './time-picker/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-time-picker', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      return serve(host, `<${host.localName}>`, '');
    },
    { timing: 'layout' },
  );
  return undefined;
};
