/**
 * **<vera-toc>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The links are the author's, so the list works with no script. The element marks the one whose section is being read, and
 * exactly one: the last heading that has reached the line where the engine itself puts a heading it jumps to.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, scrollWhole } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './toc/sheet.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute. */
export const options = {
  tag: 'vera-toc',
  /** Nothing is rendered: the list is the author's, so light slots never park it. */
  ownsChildren: true,
} as const;

/** Two headings less than this apart are at one place: engines round a scroll to a device pixel. */
const ROUNDING = 2;
/** A scroll that has been still this long has ended. `scrollend` is newer than the engines served. */
const STILL_MS = 150;

const SCROLLS = /auto|scroll|overlay/;

/** The nearest box around `node` that scrolls up and down, the page's own when there is none. */
const scrollerOf = (node: Element, page: Element, win: Window): Element => {
  for (let at = node.parentElement; at !== null && at !== page && at !== node.ownerDocument.body; at = at.parentElement)
    if (at.scrollHeight > at.clientHeight && SCROLLS.test(win.getComputedStyle(at).overflowY)) return at;
  return page;
};

/** The id a `#…` names. It may be written encoded in one place and plain in another. */
const idIn = (hash: string): string => {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return hash.slice(1);
  }
};

/** A heading's id from a link to this page, else null. */
const idOf = (link: HTMLAnchorElement): string | null => {
  const { hash } = link;
  return hash.length < 2 || link.href.split('#')[0] !== link.ownerDocument.URL.split('#')[0] ? null : idIn(hash);
};

/** A length in px, else 0 (`auto`). A percentage is of the scroller's height. */
const px = (value: string, height: number): number => (value.endsWith('%') ? (parseFloat(value) / 100) * height : parseFloat(value)) || 0;

const following = (host: HTMLElement): (() => void) | undefined => {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  if (win === null) return undefined;
  const root = host.getRootNode() as Document | ShadowRoot;
  /** What scrolls the page. Standard in every engine, and missing from some test DOMs. */
  const page = doc.scrollingElement ?? doc.documentElement;
  let links: HTMLAnchorElement[] = [];
  let current: HTMLAnchorElement | null = null;
  /** Links that came marked by the server or the author. Ours is the one mark, so they give theirs up at the first of ours. */
  let served: HTMLAnchorElement[] = [];
  let scroller = page;
  /** What the scroll is heard on: the page's is heard on the document. */
  let heard: EventTarget | null = null;
  /** The link just followed: current although its heading may not reach the line, until a later scroll. */
  let held: HTMLAnchorElement | null = null;
  /** Held because of the address alone, so only if the page is really there: a reload may have put it back elsewhere. */
  let opening = false;
  let still = true;
  let stillTimer = 0;
  let frame = 0;

  const headingOf = (link: HTMLAnchorElement): HTMLElement | null => {
    const id = idOf(link);
    const heading = id === null ? null : (root.getElementById(id) ?? doc.getElementById(id));
    return heading !== null && heading.getClientRects().length > 0 ? heading : null;
  };

  /** Scrolls the list's own box, never the page: `scrollIntoView` would end a smooth scroll of the page. */
  const reveal = (link: HTMLAnchorElement): void => {
    const box = scrollerOf(link, page, win);
    if (box === page || box === scroller) return;
    const at = link.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    /*@__NOINLINE__*/ scrollWhole(box, 'scrollTop', at.top < view.top ? at.top - view.top : Math.max(0, at.bottom - view.bottom));
  };

  const mark = (link: HTMLAnchorElement | null): void => {
    for (const each of served) if (each !== link) each.removeAttribute('aria-current');
    served = [];
    if (link === current) return;
    if (current?.getAttribute('aria-current') === 'true') current.removeAttribute('aria-current');
    current = link;
    if (link === null) return;
    link.setAttribute('aria-current', 'true');
    reveal(link);
  };

  const follow = (next: Element): void => {
    scroller = next;
    const target = next === page ? doc : next;
    if (target === heard) return;
    heard?.removeEventListener('scroll', onScroll);
    heard = target;
    heard.addEventListener('scroll', onScroll, { passive: true });
  };

  const read = (): void => {
    frame = 0;
    const found = links.flatMap((link) => {
      const heading = headingOf(link);
      return heading === null ? [] : [{ link, heading }];
    });
    if (found.length === 0) return mark(null);
    follow(scrollerOf(found[0].heading, page, win));
    const height = scroller.clientHeight;
    const start = scroller === page ? 0 : scroller.getBoundingClientRect().top;
    const followed = found.find(({ link }) => link === held);
    if (opening && followed !== undefined) {
      const { top } = followed.heading.getBoundingClientRect();
      if (top < start - ROUNDING || top > start + height) held = null;
    }
    opening = false;
    if (held !== null && followed !== undefined) return mark(held);
    const padding = px(win.getComputedStyle(scroller).scrollPaddingTop, height);
    let line = start + padding;
    /** Near the end the line slides to the bottom, so a last section too short to reach the top has its turn. */
    const most = scroller.scrollHeight - height;
    if (most > 0) {
      const range = Math.min(height, most);
      const left = Math.max(0, most - scroller.scrollTop);
      if (left < range) line += (1 - left / range) * (height - padding);
    }
    let best = found[0].link;
    let lowest = -Infinity;
    for (const { link, heading } of found) {
      const top = heading.getBoundingClientRect().top - px(win.getComputedStyle(heading).scrollMarginTop, height);
      if (top <= line + ROUNDING && top >= lowest) {
        lowest = top;
        best = link;
      }
    }
    mark(best);
  };
  /** One read a frame, however many scrolls and changes it had. */
  const soon = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(read);
  };

  const rest = (): void => {
    win.clearTimeout(stillTimer);
    stillTimer = win.setTimeout(() => (still = true), STILL_MS);
  };
  const hold = (link: HTMLAnchorElement | undefined): void => {
    held = link ?? null;
    opening = false;
    still = false;
    rest();
    soon();
  };
  function onScroll(): void {
    /** A scroll after the jump has ended is another one: the user's, or the page's. */
    if (still) held = null;
    still = held === null;
    if (held !== null) rest();
    soon();
  }
  /** The user takes over a jump still under way. The scroll keys and the scrollbar are heard once it has been still. */
  const onHand = (): void => {
    if (held === null) return;
    held = null;
    soon();
  };
  const onClick = (event: MouseEvent): void => {
    /** A router that cancels the link and scrolls by itself is followed by its scroll. */
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const path = event.composedPath();
    const link = links.find((each) => path.includes(each));
    if (link !== undefined && headingOf(link) !== null) hold(link);
  };
  /** A link elsewhere on the page, Back, and the address the page was opened at. */
  const onHash = (): void => {
    const { hash } = win.location;
    const link = hash.length < 2 ? undefined : links.find((each) => idOf(each) === idIn(hash) && headingOf(each) !== null);
    if (link !== undefined) hold(link);
  };

  const gather = (): void => {
    links = [...host.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((link) => idOf(link) !== null);
    if (current !== null && !links.includes(current)) mark(null);
    served = links.filter((link) => link !== current && link.getAttribute('aria-current') === 'true');
    soon();
  };

  host.setAttribute('data-vera-toc', '');
  gather();
  onHash();
  opening = held !== null;
  const observer = new win.MutationObserver(gather);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['href'] });
  /** An image or a font that arrives moves the headings with no scroll. */
  const sizes = win.ResizeObserver === undefined ? null : new win.ResizeObserver(soon);
  sizes?.observe(doc.body);
  win.addEventListener('resize', soon);
  win.addEventListener('hashchange', onHash);
  win.addEventListener('wheel', onHand, { passive: true });
  win.addEventListener('touchmove', onHand, { passive: true });
  host.addEventListener('click', onClick);
  let timer = 0;
  if (__DEV__)
    /** A task later, so a page that writes its headings after the list has. */
    timer = win.setTimeout(() => {
      const subject = `<${host.localName}>`;
      if (links.length === 0) console.warn(diagnostic('toc', subject, 'toc-no-links', __DEV__ && PROSE['toc-no-links']()));
      for (const link of links) {
        const id = idOf(link) as string;
        if ((root.getElementById(id) ?? doc.getElementById(id)) === null) console.warn(diagnostic('toc', subject, 'toc-no-heading', __DEV__ && PROSE['toc-no-heading'](quoted(id))));
      }
    }, 0);
  return () => {
    observer.disconnect();
    sizes?.disconnect();
    win.cancelAnimationFrame(frame);
    win.clearTimeout(stillTimer);
    if (__DEV__) win.clearTimeout(timer);
    heard?.removeEventListener('scroll', onScroll);
    win.removeEventListener('resize', soon);
    win.removeEventListener('hashchange', onHash);
    win.removeEventListener('wheel', onHand);
    win.removeEventListener('touchmove', onHand);
    host.removeEventListener('click', onClick);
    mark(null);
    host.removeAttribute('data-vera-toc');
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      return following(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
