/**
 * **<vera-file-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<input type="file">` stays the control, the keyboard's and the screen reader's way in, and the form
 * participant: its `files` are the one truth, and the list only shows them. A drop and a remove write `input.files`
 * through a `DataTransfer` and fire `input` and `change`, as the platform's own pick does, because setting `files` fires
 * nothing. Where an engine cannot build a `DataTransfer` there is no drop zone and no remove button, and the input is as
 * it was.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './file-input/serve.js';
import { RULES, SHEET } from './file-input/sheet.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-file-input', ownsChildren: true } as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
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
