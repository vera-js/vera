/**
 * **`./behavior`: what popover does with no look, and the setup of `<vera-popover>`** (`./kit`, one file with its CSS in `static styles`). It places the popover by its button. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The tag's attributes, by the mark's names. */
const SAYS: Record<string, string> = { placement: 'data-vera-placement' };

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-popover', says: SAYS }), { timing: 'layout' });
  return undefined;
};
