/**
 * **<vera-avatar>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The picture is the author's own `<img>`, read where it is and never made, moved or copied, so it shows before the
 * script runs and its `srcset`, `loading` and `<picture>` are the platform's. The element writes one mark onto it, and
 * renders one part of its own: the fallback (initials, or a person when there is no name), only while there is no
 * picture to show.
 *
 * **The name is announced exactly once, by whoever already has it.** An `<img>` with an `alt` names the avatar, loaded
 * or failed (the look makes a failed one transparent and leaves it in the accessibility tree), so the fallback over it
 * is `aria-hidden`; an empty `alt` says the avatar is decoration, and it stays silent. Only with no `alt` to speak does
 * the fallback take `role="img"` and the name. The role is on the fallback, never the host: an image's children are
 * presentational, and the status part's words would be lost.
 */
import { effect, html, isServer, signal, untrack } from '@verajs/core';
import { adoptOwnSheet, beginsAlone } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { hueOf, initialsOf } from './avatar/initials.js';
import { LOOK, SHEET } from './avatar/sheet.js';

/** The tag and the element's declared attribute, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-avatar',
  attributes: ['name'],
  /** The fallback is rendered beside the author's children, which a render never owns. */
  foreignNodes: 'preserve',
  /** The `<img>` and the status are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attribute as a prop. */
interface AvatarHost extends HTMLElement {
  name: string | null;
}

/** What the picture is doing: its mark's value. */
type State = 'loading' | 'loaded' | 'failed';

/**
 * **What the render shows**: `null` while the picture stands for itself (loaded, or still on its way), else the
 * fallback, with the `alt` beside it (`null` when there is no `<img>` or it has no `alt`, so nothing else speaks).
 */
type Fallback = { readonly alt: string | null } | null;

/**
 * **The picture: the first `<img>` in the host, in tree order, that is not in the status part or inside another custom
 * element** (a component written inside is that component's).
 */
const pictureOf = (host: Element): HTMLImageElement | null => {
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
const hasSource = (img: HTMLImageElement): boolean =>
  !!img.getAttribute('src') ||
  !!img.getAttribute('srcset') ||
  (img.parentElement?.localName === 'picture' && img.parentElement.querySelector('source[srcset]') !== null);

/**
 * The picture's state as it stands, for one whose events came before our script: finished and no pixels is a failure.
 * A picture with nothing to load has failed too. On a server nothing has loaded and nothing has failed.
 */
const stateOf = (img: HTMLImageElement): State => {
  if (!hasSource(img)) return 'failed';
  if (isServer() || !img.complete) return 'loading';
  return img.naturalWidth > 0 ? 'loaded' : 'failed';
};

const fallbackFor = (img: HTMLImageElement | null, state: State | null): Fallback =>
  state === 'loading' || state === 'loaded' ? null : { alt: img?.getAttribute('alt') ?? null };

/** `fallback-delay`, in milliseconds: how long a picture may load before the fallback shows over it. `null` (absent or not a number) is never. */
const delayOf = (host: Element): number | null => {
  const ms = Number(host.getAttribute('fallback-delay') ?? NaN);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
};

const same = (a: Fallback, b: Fallback): boolean => (a === null || b === null ? a === b : a.alt === b.alt);

/** An element hides itself and everything in it from assistive technology. */
const silent = (element: Element): boolean => element.closest('[aria-hidden="true"]') !== null;

/** Development: the warnings this avatar calls for. Each code is named literally at its call. */
const warn = (host: AvatarHost): void => {
  if (silent(host)) return;
  const subject = `<${host.localName}>`;
  const img = pictureOf(host);
  if (img === null) {
    if (!host.name?.trim()) console.warn(diagnostic('avatar', subject, 'avatar-no-name', __DEV__ && PROSE['avatar-no-name']()));
  } else if (!img.hasAttribute('alt') && !img.hasAttribute('aria-label') && !img.hasAttribute('aria-labelledby') && !silent(img))
    console.warn(diagnostic('avatar', subject, 'avatar-no-alt', __DEV__ && PROSE['avatar-no-alt']()));
  const status = host.querySelector(':scope > [data-vera-part="status"]');
  if (status !== null && !status.textContent?.trim() && !status.hasAttribute('aria-label') && !silent(status))
    console.warn(diagnostic('avatar', subject, 'avatar-status-silent', __DEV__ && PROSE['avatar-status-silent']()));
};

/**
 * **Following the picture while connected.** One observer of the host's small subtree: the `<img>` arriving, leaving or
 * being swapped, and its `src`, `srcset` and `alt` changing. And one pair of capture listeners on the host, which hear
 * the `load` and `error` that do not bubble, so a swapped picture needs none of its own. An event is believed over
 * `naturalWidth`, which an engine may give as 0 for a loaded SVG with no size. The mark is written onto the served
 * picture and taken off the one before. With `fallback-delay`, a picture still loading after that long has the fallback over
 * it until it loads or fails; the wait starts again for each new picture or source. Returns the release.
 */
const following = (host: AvatarHost, show: (fallback: Fallback) => void): (() => void) | undefined => {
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
      const ms = again && now === 'loading' ? delayOf(host) : null;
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
  const heard = (event: Event): void => {
    if (served !== null && event.target === served) settle(served, event.type === 'load' ? 'loaded' : 'failed');
  };
  const observer = new win.MutationObserver((records) => {
    /** The same picture with the same source (an `alt` changed, our own fallback came or went) keeps what its event said. */
    if (pictureOf(host) === served && !records.some(({ attributeName }) => attributeName === 'src' || attributeName === 'srcset')) settle(served, state);
    else read();
  });
  observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'alt'] });
  host.addEventListener('load', heard, true);
  host.addEventListener('error', heard, true);
  read();
  return () => {
    win.clearTimeout(waiting);
    observer.disconnect();
    host.removeEventListener('load', heard, true);
    host.removeEventListener('error', heard, true);
    served?.removeAttribute('data-vera-avatar');
  };
};

/**
 * The setup. The host takes its mark (the sheet keys on it, never the tag), on a server too. The first render is the
 * server's: an `<img>` with a source counts as on its way, so server markup hydrates with no change, and the layout
 * effect then reads what the picture really did, before paint.
 */
export const setup = (host: AvatarHost) => {
  host.setAttribute('data-vera-avatar-host', '');
  const first = pictureOf(host);
  const begin = fallbackFor(first, first && (hasSource(first) ? 'loading' : 'failed'));
  /** Beside the author's nodes it begins with nothing, and the layout effect reads what to show. */
  const fallback = signal<Fallback>(isServer() || beginsAlone(host, 'fallback') ? begin : null);
  effect(
    () => {
      if (isServer()) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      return following(host, (next) => {
        if (!same(next, untrack(() => fallback.value))) fallback.value = next;
      });
    },
    { timing: 'layout' },
  );
  if (__DEV__)
    effect(() => {
      const win = host.ownerDocument.defaultView;
      if (isServer() || win === null) return undefined;
      /** Read a task after connect, so a framework that fills the host in its own effect has run first. */
      const timer = win.setTimeout(() => warn(host), 0);
      return () => win.clearTimeout(timer);
    });
  return () => {
    const shown = fallback.value;
    if (shown === null) return null;
    const name = host.name?.trim() || shown.alt?.trim() || '';
    /** An `alt`, empty or not, has already said what this avatar is called. */
    const speaks = shown.alt === null && name !== '';
    return html`<span data-vera-part="fallback" data-vera-avatar-fallback=${name === '' ? '' : hueOf(name)} translate="no" role=${speaks ? 'img' : null} aria-label=${speaks ? name : null} aria-hidden=${speaks ? null : 'true'}>${
      name === ''
        ? html`<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 20a8 6 0 0 1 16 0z"></path></svg>`
        : initialsOf(name)
    }</span>`;
  };
};
