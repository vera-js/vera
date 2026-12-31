/**
 * **`./behavior`: what the table does with no look, and what `<vera-table>` does on top** (`./kit`, one file with its CSS in `static styles`). The import
 * serves the document's marked tables as `.` does; it registers no tag. The tag is the wrapper that scrolls, around one `<table>` of the page's.
 */
import { effect, isServer } from '@verajs/core';
import { borrow } from '@verajs/components-utils';
import { adopt as serve, syncSelection, syncStacked } from './index.js';

export { expand, sort, syncSelection, syncStacked } from './index.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** What the tag says for its table, where the script reads it: `sort="manual"`, `stacked`. The rest of its attributes are the look's alone. */
const SAID = ['sort', 'stacked'];

/** The tag's setup: its marks on itself and on the table in it, while it is in the page. */
export const setup = (host: HTMLElement): undefined => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      const root = host.getRootNode() as Document | ShadowRoot;
      if (win === null || (root.nodeType !== 9 && root.nodeType !== 11)) return undefined;
      serve(root);
      const own = borrow();
      own.write(host, 'data-vera-table-scroll', '');
      const mark = (): void => {
        const table = [...host.children].find((child): child is HTMLTableElement => child.localName === 'table');
        /** One that was taken out, or that another took the place of, is the page's again. */
        own.giveBack((node) => node !== host && node !== table);
        if (table === undefined) return;
        own.write(table, 'data-vera-table', '');
        for (const name of SAID) {
          const value = host.getAttribute(name);
          if (value === null) own.undo(table, `data-vera-${name}`);
          else own.write(table, `data-vera-${name}`, value);
        }
        /** The root was looked over before this one had its mark. */
        syncSelection(table);
        syncStacked(table);
      };
      mark();
      const watch = new win.MutationObserver(mark);
      watch.observe(host, { childList: true, attributes: true, attributeFilter: SAID });
      return () => {
        watch.disconnect();
        own.giveBack();
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
