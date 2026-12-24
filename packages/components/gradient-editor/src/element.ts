/**
 * **<vera-gradient-editor>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's text field is the value and works with no script. The panel after it is a list of the stops in native controls, for every
 * key and at any zoom, and a bar that only the pointer uses. An edit writes one token of the text (`gradient-editor/text.ts`).
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './gradient-editor/serve.js';
import { RULES, SHEET } from './gradient-editor/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-gradient-editor', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the field. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      if (host.ownerDocument.defaultView === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      return serve(host, `<${host.localName}>`, '');
    },
    { timing: 'layout' },
  );
  return undefined;
};
