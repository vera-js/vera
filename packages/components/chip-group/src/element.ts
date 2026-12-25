/**
 * **<vera-chip-group>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A row of the author's own chips (`data-vera-chip`) made one tab stop, wired in place. Its items are each chip's own control,
 * at any depth: the button that removes it, or a filter chip's checkbox. A radio is not one: radios of one name already are one
 * tab stop, moved by the arrows, natively. Left and Right move (swapped right to left), Up and Down go to the nearest chip of the
 * line above or below where the row wraps, Home and End to the ends. Delete and Backspace on a remove button click it: removing is
 * the author's, by their own listener. When the chip that had focus goes, focus goes to the chip now in its place, else the one
 * before: only the group can tell, since the author's code removes a node and focus falls to the page's start.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './chip-group/serve.js';
import { LOOK, SHEET } from './chip-group/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-chip-group', ownsChildren: true } as const;

export const setup = (host: HTMLElement) => {
  /** A server writes the markup only: keys and focus are the page's. */
  if (isServer()) return;

  /** One effect, timed as layout so the sheet is in before the first paint. */
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      return serve(host, `<${host.localName}>`);
    },
    { timing: 'layout' },
  );
};
