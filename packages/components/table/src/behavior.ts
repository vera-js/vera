/**
 * **`./behavior`: what the table does with no look, and what `<vera-table>` does on top** (`./kit`, one file with its CSS in `static styles`). The import
 * serves the document's marked tables as `.` does; it registers no tag. The tag is the wrapper that scrolls, around one `<table>` of the page's.
 */
import { effect, isServer } from '@verajs/core';
import { borrow, markTag } from '@verajs/components-utils';
import { adopt as serve, syncSelection, syncStacked } from './index.js';

export { expand, sort, syncSelection, syncStacked } from './index.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** What the tag says for its table, by the script's names. The rest of its attributes are the look's alone. */
const SAYS: Record<string, string> = { sort: 'data-vera-sort', stacked: 'data-vera-stacked' };

const marked = (table: HTMLElement): void => {
  syncSelection(table as HTMLTableElement);
  syncStacked(table as HTMLTableElement);
};

/** The tag's setup: its marks on itself and on the table in it, while it is in the page. */
export const setup = (host: HTMLElement): undefined => {
  if (isServer()) return undefined;
  effect(
    () => {
      const own = borrow();
      own.write(host, 'data-vera-table-scroll', '');
      const end = markTag(host, { serve, mark: 'data-vera-table', says: SAYS, inside: 'table', marked });
      return () => {
        end?.();
        own.giveBack();
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
