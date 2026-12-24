/**
 * **<vera-sortable-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<ul>` or `<ol>`, put in order by its user. The moving is `@verajs/hooks/sortable`'s; the list's role, the
 * look, what is said and the events are here.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { serve } from './sortable-list/serve.js';
import { IMPORTANT, RULES, SHEET } from './sortable-list/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. The list in it is the author's. */
export const options = { tag: 'vera-sortable-list', ownsChildren: true } as const;

export const setup = (host: HTMLElement) => {
  host.setAttribute('data-vera-sortable-list', '');
  if (isServer()) return;
  effect(() => adoptOwnSheet(host, SHEET, RULES, IMPORTANT), { timing: 'layout' });
  effect(() => serve(host, `<${host.localName}>`, ''));
};
