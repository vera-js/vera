/**
 * **`./behavior`: what image does with no look, and the setup of `<vera-image>`** (`./kit`, one file with its CSS in `static styles`). It says whether the image came. The import serves
 * the document's marked elements as `.` does; it registers no tag.
 */
import { effect, isServer } from '@verajs/core';
import { markTag } from '@verajs/components-utils';
import { adopt as serve } from './index.js';
import { listen, read } from './settle.js';

/** Listens in `root` (a document or a shadow root), once. */
export const adopt = serve;

/** The root's other images have been read: with one tag for each, all of them for each would be too many. */
const servesOne = (root: Document | ShadowRoot, host: HTMLElement): void => {
  listen(root);
  read(host);
};

export const setup = (host: HTMLElement): undefined => {
  if (!isServer()) effect(() => markTag(host, { serve: servesOne, mark: 'data-vera-image' }), { timing: 'layout' });
  return undefined;
};
