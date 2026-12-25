/**
 * **<vera-menubar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A thin parent over menus that work alone: each child with a `slot="trigger"` button and a `slot="menu"` popover beside it (a
 * `<vera-menu>`) is one item of the bar, and so is a plain button or link. The bar adds what a row of them lacks: the roles, one Tab
 * stop, Left and Right along it and across an open menu, letters, and a mouse that switches menus only while one is open. The
 * platform keeps one menu open (`popover="auto"`) and closes it.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { serveBar } from './menubar/serve.js';
import { RULES, SHEET } from './menubar/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-menubar', ownsChildren: true } as const;

const MARK = 'data-vera-menubar';

/** The setup: no render (the children are the author's). One effect, before paint: the roles are there before focus can be. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      host.setAttribute(MARK, '');
      const release = serveBar(host, `<${host.localName}>`);
      if (__DEV__) warnOnce('menubar', '<vera-menubar>', 'menubar-tag-goes', __DEV__ && PROSE['menubar-tag-goes']());
      return () => {
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
