/**
 * **<vera-color-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's text field is the value and works with no script. The panel beside it writes one CSS color into it. Every control in
 * the panel is a native range, so keys, screen readers and `disabled` are the engine's; the area is drawn over two of them.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './color-picker/serve.js';
import { RULES, SHEET } from './color-picker/sheet.js';
import { HSV } from './color-picker/space.js';
import type { Space } from './color-picker/space.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-color-picker', ownsChildren: true } as const;

/** On the class the `./oklch` entry registered, in development: the plain entry reads it. A `_$…$` name the minifier leaves alone. */
export const BOTH = '_$veraColorPickerBoth$';

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the field, in the space `spaceOf` gives for the name it asks for. */
export const setupIn = (spaceOf: (name: string | null) => Space) => (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      if (host.ownerDocument.defaultView === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      return serve(host, `<${host.localName}>`, '', (name) => {
        const space = spaceOf(name);
        if (space.sheet !== undefined) adoptOwnSheet(host, ...space.sheet);
        return space;
      });
    },
    { timing: 'layout' },
  );
  return undefined;
};

/** The plain entry's, and `defineAs`'s: saturation and brightness alone. */
export const setup = setupIn(() => HSV);
