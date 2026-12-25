/**
 * **<vera-data-grid>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<table>`, whose cells are gone through by the arrow keys with one tab stop, and edited in a field laid over the cell. The look,
 * sorting and row selection are `@vera-components/table`'s, on the same table; the grid calls nothing of it.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { gridding } from './data-grid/serve.js';
import { LOOK, SHEET } from './data-grid/sheet.js';
import type { Extra } from './types.js';

export type { DataGridCancelDetail, DataGridEditDetail } from './types.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute. */
export const options = {
  tag: 'vera-data-grid',
  /** Nothing is rendered: the table is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** On the class the `./filter` entry registered, in development: the plain entry reads it. A `_$…$` name the minifier leaves alone. */
export const FILTERS = '_$veraDataGridFilters$';

/** The setup: no render (the table is the author's). One effect, before paint, adopts the look into the host's root. */
export const setupWith = (extra?: Extra) => (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      /** Core releases it as it leaves the page. */
      return gridding(host, { subject: `<${host.localName}>`, prefix: '', gone: () => {} }, extra);
    },
    { timing: 'layout' },
  );
  return undefined;
};

/** The plain entries': nothing more. */
export const setup = setupWith();
