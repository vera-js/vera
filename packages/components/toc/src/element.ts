/**
 * **<vera-toc>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The links are the author's, so the list works with no script. The element marks the one whose section is being read, and
 * exactly one: the last heading that has reached the line where the engine itself puts a heading it jumps to.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './toc/serve.js';
import { RULES, SHEET } from './toc/sheet.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute. */
export const options = {
  tag: 'vera-toc',
  /** Nothing is rendered: the list is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      if (host.ownerDocument.defaultView === null) return undefined;
      host.setAttribute('data-vera-toc', '');
      const release = serve(host, `<${host.localName}>`);
      return () => {
        release();
        host.removeAttribute('data-vera-toc');
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
