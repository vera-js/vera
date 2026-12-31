/**
 * **`./behavior`: what resizer does with no look, and the setup of `<vera-resizer>`** (`./kit`, one file with its CSS in `static styles`). It resizes by a drag and by keys. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

export type { ResizerReason, ResizerResizeDetail } from './index.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The tag's attributes, by the mark's names. */
const SAYS: Record<string, string> = { collapsible: 'data-vera-collapsible', 'step-sizes': 'data-vera-step-sizes', 'value-text': 'data-vera-value-text', 'collapsed-text': 'data-vera-collapsed-text' };
/** The size's words in the plural forms of a language: `value-text-one`. */
for (const form of ['zero', 'one', 'two', 'few', 'many', 'other']) SAYS[`value-text-${form}`] = `data-vera-value-text-${form}`;

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-resizer', says: SAYS }), { timing: 'layout' });
  return undefined;
};
