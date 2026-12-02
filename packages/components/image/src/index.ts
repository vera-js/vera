/**
 * **@vera-components/image: a placeholder and a fallback for the image you write, with no element of its own.** Importing it
 * adopts the sheet into the document and listens there once for `load` and `error`, which do not bubble but are captured
 * (its one side effect): nothing is set up per image, so images can be added, swapped and served. `adopt(root)` does the same
 * in a shadow root, and called again reads its images again. Nothing happens where there is no document (a server).
 */
import { adoptOwnSheet } from '@verajs/components-utils';
import { LOOK, SHEET } from './sheet.js';

/** On a root: it is listened to. */
const LISTENING = '_$veraImageListening$';

type Marked = { [LISTENING]?: true };
type State = 'loaded' | 'failed';

/** Writes how it went on the box, and shows the author's fallback, or hides it again once another source has loaded. */
const settle = (img: HTMLImageElement, state: State): void => {
  const box = img.closest('[data-vera-image]');
  /** The box's first image is its picture; another is the author's, such as one in the fallback. */
  if (box === null || box.querySelector('img') !== img) return;
  box.setAttribute('data-vera-image', state);
  const fallback = box.querySelector<HTMLElement>('[data-vera-part="fallback"]');
  if (fallback !== null) fallback.hidden = state === 'loaded';
};

const onEnd = (event: Event): void => {
  const target = event.target as Element;
  if (target.localName === 'img') settle(target as HTMLImageElement, event.type === 'load' ? 'loaded' : 'failed');
};

/** Reads the images that ended before anyone listened. A loaded SVG with no size may be 0 wide, so there `decode` answers. */
const read = (root: Document | ShadowRoot): void => {
  for (const img of root.querySelectorAll<HTMLImageElement>('[data-vera-image] img')) {
    if (!img.complete || img.currentSrc === '') continue;
    if (img.naturalWidth > 0) settle(img, 'loaded');
    else {
      const source = img.currentSrc;
      /** A source changed meanwhile rejects too, and has an event of its own to come. */
      img.decode?.().then(
        () => settle(img, 'loaded'),
        () => {
          if (img.complete && img.currentSrc === source) settle(img, 'failed');
        },
      );
    }
  }
};

/** Adopts the look into `root` (a document or a shadow root) and listens there, once, then reads the images already there. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  const marked = root as Marked;
  if (!marked[LISTENING]) {
    marked[LISTENING] = true;
    root.addEventListener('load', onEnd, true);
    root.addEventListener('error', onEnd, true);
  }
  read(root);
};

if (typeof document !== 'undefined') adopt(document);
