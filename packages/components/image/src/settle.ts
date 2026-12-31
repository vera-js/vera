/** **Whether an image came**, written on its box: heard of for a whole root, and read once of those that were done before anyone listened. */

/** On a root: it is listened to. */
const LISTENING = '_$veraImageListening$';

type Marked = { [LISTENING]?: true };
type State = 'loaded' | 'failed';

/** Writes how it went on the box, and shows the author's fallback, or hides it again once another source has loaded. */
const settle = (img: HTMLImageElement, state: State): void => {
  const box = img.closest('[data-vera-image]');
  /** The box's first image is the one it shows; another is the author's, such as one in the fallback. */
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
export const read = (root: ParentNode): void => {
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

/** Hears of every image in `root`, once. */
export const listen = (root: Document | ShadowRoot): void => {
  const marked = root as Marked;
  if (marked[LISTENING]) return;
  marked[LISTENING] = true;
  root.addEventListener('load', onEnd, true);
  root.addEventListener('error', onEnd, true);
};
