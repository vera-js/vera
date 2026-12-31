/**
 * **`./behavior`: what error-summary does with no look, and the setup of `<vera-error-summary>`** (`./kit`, one file with its CSS in `static styles`). It lists what a form refuses. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

export { summarize } from './index.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-error-summary', value: 'for' }), { timing: 'layout' });
  return undefined;
};
