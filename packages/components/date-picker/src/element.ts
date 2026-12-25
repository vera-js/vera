/**
 * **<vera-date-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="date">`, read where it is and never moved: the engine's segments, its validity, its ISO
 * value in the form, and the whole field with no script. The element adds a button after it and a popover holding a
 * `<vera-calendar>`, made at the first opening, so a closed picker costs two nodes and a calendar never opened costs none;
 * its placement (an anchor name on the input, the popup pointed at it) is written at that opening too.
 * An `<input type="datetime-local">` is served too: the calendar writes its day and leaves its time.
 * Two date inputs are a range: its first day and its last, one calendar for both.
 * The input is the one truth: the calendar is filled from it at each opening and while open, and a day chosen is written
 * back to it as a user's edit is. Opening, Escape, a press outside and the top layer are the platform's (`popover="auto"`).
 * All of it is `date-picker/serve.ts`, which the page's own box has too (`./plain`).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './date-picker/serve.js';
import { RULES, SHEET } from './date-picker/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-date-picker', ownsChildren: true } as const;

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
