/** **The picture and when the fallback stands in for it**, for the tag and for an element of the page's own. */

/** An avatar of the page's own. On an `<img>` the same mark is its state, which the script writes. */
export const PLAIN = '[data-vera-avatar]:not(img)';

/** What the picture is doing: its mark's value. */
type State = 'loading' | 'loaded' | 'failed';

/**
 * **What the render shows**: `null` while the picture stands for itself (loaded, or still on its way), else the
 * fallback, with the `alt` beside it (`null` when there is no `<img>` or it has no `alt`, so nothing else speaks).
 */
export type Fallback = { readonly alt: string | null } | null;

/**
 * **The picture: the first `<img>` in the host, in tree order, that is not in the status part or inside another custom
 * element** (a component written inside is that component's).
 */
export const pictureOf = (host: Element): HTMLImageElement | null => {
  for (const img of host.querySelectorAll('img')) {
    let theirs = false;
    for (let at: Element | null = img; at !== null && at !== host; at = at.parentElement)
      if (at.localName.includes('-') || at.getAttribute('data-vera-part') === 'status') {
        theirs = true;
        break;
      }
    if (!theirs) return img;
  }
  return null;
};

/** Whether the picture was given anything to load: a `src`, or a candidate of its own or of its `<picture>`. */
export const hasSource = (img: HTMLImageElement): boolean =>
  !!img.getAttribute('src') ||
  !!img.getAttribute('srcset') ||
  (img.parentElement?.localName === 'picture' && img.parentElement.querySelector('source[srcset]') !== null);

/**
 * The picture's state as it stands, for one whose events came before our script: finished and no pixels is a failure.
 * A picture with nothing to load has failed too.
 */
const stateOf = (img: HTMLImageElement): State => {
  if (!hasSource(img)) return 'failed';
  if (!img.complete) return 'loading';
  return img.naturalWidth > 0 ? 'loaded' : 'failed';
};

export const fallbackFor = (img: HTMLImageElement | null, state: State | null): Fallback =>
  state === 'loading' || state === 'loaded' ? null : { alt: img?.getAttribute('alt') ?? null };

/** The delay the attribute `name` gives, in milliseconds: how long a picture may load before the fallback shows over it. `null` (absent or not a number) is never. */
const delayOf = (host: Element, name: string): number | null => {
  const ms = Number(host.getAttribute(name) ?? NaN);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
};

export const same = (a: Fallback, b: Fallback): boolean => (a === null || b === null ? a === b : a.alt === b.alt);

/**
 * **Following the picture while connected.** One observer of the host's small subtree: the `<img>` arriving, leaving or
 * being swapped, and its `src`, `srcset` and `alt` changing. And one pair of capture listeners on the host, which hear
 * the `load` and `error` that do not bubble, so a swapped picture needs none of its own. An event is believed over
 * `naturalWidth`, which an engine may give as 0 for a loaded SVG with no size. The mark is written onto the served
 * picture and taken off the one before. With a `delay`, a picture still loading after that long has the fallback over
 * it until it loads or fails; the wait starts again for each new picture or source. Returns the release. `heard` names attributes of the host that
 * `show` reads: it is called again as one changes.
 */
export const following = (host: Element, delay: string, show: (fallback: Fallback) => void, heard: readonly string[] = []): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  let served: HTMLImageElement | null = null;
  let state: State | null = null;
  /** The fallback delay's timer, and whether this load has outlasted it. */
  let waiting = 0;
  let overdue = false;
  /** `again`: a new picture or source, so a new wait. */
  const settle = (img: HTMLImageElement | null, now: State | null, again = false): void => {
    if (served !== img) served?.removeAttribute('data-vera-avatar');
    served = img;
    state = now;
    /** Only where it differs: the fallback coming or going reads the picture again, and its state is the same. */
    if (img !== null && now !== null && img.getAttribute('data-vera-avatar') !== now) img.setAttribute('data-vera-avatar', now);
    if (again || now !== 'loading') {
      win.clearTimeout(waiting);
      overdue = false;
      const ms = again && now === 'loading' ? delayOf(host, delay) : null;
      if (ms !== null) waiting = win.setTimeout(late, ms);
    }
    show(overdue && img !== null && now === 'loading' ? { alt: img.getAttribute('alt') } : fallbackFor(img, now));
  };
  const late = (): void => {
    overdue = true;
    settle(served, state);
  };
  const read = (): void => {
    const img = pictureOf(host);
    settle(img, img && stateOf(img), true);
  };
  const onPicture = (event: Event): void => {
    if (served !== null && event.target === served) settle(served, event.type === 'load' ? 'loaded' : 'failed');
  };
  const observer = new win.MutationObserver((records) => {
    /** The same picture with the same source (an `alt` changed, our own fallback came or went) keeps what its event said. */
    if (pictureOf(host) === served && !records.some(({ attributeName }) => attributeName === 'src' || attributeName === 'srcset')) settle(served, state);
    else read();
  });
  observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'alt', ...heard] });
  host.addEventListener('load', onPicture, true);
  host.addEventListener('error', onPicture, true);
  read();
  return () => {
    win.clearTimeout(waiting);
    observer.disconnect();
    host.removeEventListener('load', onPicture, true);
    host.removeEventListener('error', onPicture, true);
    served?.removeAttribute('data-vera-avatar');
  };
};

/** Whose avatar it is, and whether the fallback says so: an `alt`, empty or not, has already said it. */
export const namingOf = (given: string | null, { alt }: { readonly alt: string | null }): { name: string; speaks: boolean } => {
  const name = given?.trim() || alt?.trim() || '';
  return { name, speaks: alt === null && name !== '' };
};
