/**
 * **`./behavior`: what copy-button does with no look, and the setup of `<vera-copy-button>`** (`./kit`, one file with its CSS in `static styles`). It copies at a press, and says so. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

export type { CopyingDetail, CopyDoneDetail, CopyFailDetail } from './index.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The tag's attributes, by the mark's names. */
const SAYS: Record<string, string> = { text: 'data-vera-copy', from: 'data-vera-copy-from', 'copied-label': 'data-vera-copied-label', 'failed-label': 'data-vera-failed-label' };

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-copy-button', says: SAYS, inside: 'button' }), { timing: 'layout' });
  return undefined;
};
