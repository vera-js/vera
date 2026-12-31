/**
 * **`./behavior`: what button-group does with no look, and the setup of `<vera-button-group>`** (`./kit`, one file with its CSS in `static styles`). It flips a button of the group at a press. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

export type { ButtonGroupToggleDetail } from './types.js';
/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The tag's attributes, by the mark's names. */
const SAYS: Record<string, string> = { orientation: 'data-vera-orientation', toggles: 'data-vera-toggles' };

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-button-group', says: SAYS }), { timing: 'layout' });
  return undefined;
};
