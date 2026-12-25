/**
 * **<vera-virtual-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import type { VirtualListBlock, VirtualListHost } from './types.js';
import { NONE, serve } from './virtual-list/serve.js';
import { RULES, SHEET } from './virtual-list/sheet.js';

/** The tag, the element's declared attributes and its methods, handed to core's `define` by `register.ts`. The list in it is the author's. */
export const options = {
  tag: 'vera-virtual-list',
  attributes: ['count', 'estimate', 'overscan', 'orientation', 'columns'],
  ownsChildren: true,
  methods: {
    /** Brings a row to a place in the view. Its neighbors may not be measured yet: it is put right as they are. */
    scrollToIndex(this: VirtualListHost, index: number, { block = 'start' }: { block?: VirtualListBlock } = {}) {
      this._$virtualList$?.scrollToIndex(index, block);
    },
    /** Rows went and came: the sizes of the others stay theirs, and what is seen stays in view. It writes `count`. */
    splice(this: VirtualListHost, at: number, removed: number, added: number) {
      this._$virtualList$?.splice(at, removed, added);
    },
  },
} as const;

/** The setup: no render (the rows are the page's). One effect, before paint, adopts the rules and serves the list; another hears the attributes. */
export const setup = (host: VirtualListHost) => {
  host.setAttribute('data-vera-virtual-list', '');
  if (isServer()) return undefined;
  /** An accessor of its own: one in `methods` is read once, as the class is made. */
  if (!Object.hasOwn(host, 'range')) Object.defineProperty(host, 'range', { get: () => host._$virtualList$?.range() ?? { ...NONE }, configurable: true });
  effect(
    () => {
      /** Read here, so that a change of either serves it anew: `serve` takes them once. */
      const { orientation, columns } = host;
      if (host.ownerDocument.defaultView === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      const served = serve(host, orientation, columns, `<${host.localName}>`, '');
      host._$virtualList$ = served;
      return () => {
        served.release();
        host._$virtualList$ = undefined;
      };
    },
    { timing: 'layout' },
  );
  let heard = '';
  effect(
    () => {
      const said = `${host.count} ${host.estimate} ${host.overscan}`;
      if (heard !== '' && heard !== said) host._$virtualList$?.refresh();
      heard = said;
    },
    { timing: 'layout' },
  );
  return undefined;
};
