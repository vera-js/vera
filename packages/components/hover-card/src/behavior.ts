/**
 * **`./behavior`: what hover-card does with no look, and the setup of `<vera-hover-card>`** (`./kit`, one file with its CSS in `static styles`). It opens the card of a link that is hovered or has the focus. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';

/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The tag's attributes, by the mark's names. */
const SAYS: Record<string, string> = { placement: 'data-vera-placement', delay: 'data-vera-delay' };

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve, mark: 'data-vera-hover-card', says: SAYS }), { timing: 'layout' });
  return undefined;
};
