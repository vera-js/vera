/**
 * **<vera-carousel>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The slides are the author's list, scrolled and snapped by the engine: touch, the trackpad and focus in a slide move it as they move
 * any scroller. The element works out the pages it can stop at, runs the author's two buttons and says the change. Nothing is
 * cloned, moved or drawn by script.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, serveFound, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { type Autoplay, autoplaying } from './carousel/autoplay.js';
import { type Extent, nearest, pagesOf, ROUNDING } from './carousel/pages.js';
import { RULES, SHEET } from './carousel/sheet.js';
import { PROSE } from './diagnostics.js';

/** Why the page changed: a button of the element's, the user's own scroll, `goTo`, or the timer. */
export type CarouselReason = 'button' | 'scroll' | 'script' | 'autoplay';
/** `carouselchange`'s detail: the page now shown, from 0, of how many. */
export type CarouselChangeDetail = { index: number; pages: number; reason: CarouselReason };

/** Where a served host keeps its `goTo`: a `_$…$` name the minifier leaves alone. */
const GO = '_$veraCarouselGo$';
/** The element, with what `goTo` finds on it. */
export type CarouselHost = HTMLElement & { [GO]?: (index: number) => void };

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = {
  tag: 'vera-carousel',
  ownsChildren: true,
  methods: {
    /** Scrolls to a page, from 0. Out of range is the nearest one. */
    goTo(this: CarouselHost, index: number) {
      this[GO]?.(index);
    },
  },
} as const;

/** A scroll that has been still this long has ended. `scrollend` is newer than the engines served. */
const STILL_MS = 150;
/** How many times as long a press's scroll may be still before its page: a smooth scroll that starts later than one is not the user's. Headless Chromium 159 told a press as a scroll in 2 of 5 runs, as a scroll held back by a test is told; the start itself was not timed. */
const PATIENCE = 6;
const MARK = 'data-vera-carousel';
/** A hand on the list: what moves it without a button of the element's. */
const HAND = ['wheel', 'pointerdown', 'touchmove'] as const;

/** The host's own part: not a nested carousel's, and not one inside a slide, where a calendar has a `previous` and a `next` too. */
const own = <T extends HTMLElement>(host: HTMLElement, part: string, list: HTMLElement | null): T | null => {
  for (const found of host.querySelectorAll<T>(`[data-vera-part="${part}"]`)) if (found.closest(`[${MARK}]`) === host && !list?.contains(found)) return found;
  return null;
};
const partsOf = (host: HTMLElement) => {
  const list = own(host, 'slides', null) ?? host.querySelector<HTMLElement>(':scope>:is(ul,ol)');
  return { list, previous: own<HTMLButtonElement>(host, 'previous', list), next: own<HTMLButtonElement>(host, 'next', list), picker: own(host, 'pages', list), pause: host.hasAttribute('autoplay') ? own(host, 'pause', list) : null };
};
type Parts = ReturnType<typeof partsOf>;
/** A slide and its extent along the axis. */
type Placed = Extent & { readonly slide: HTMLElement };

const serve = (host: CarouselHost, list: HTMLElement, { previous, next, picker }: Parts): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const undo: (() => void)[] = [];
  let pages: number[] = [];
  let index = -1;
  /** Where a press is taking it, so a second press goes on from there and not from where the scroll is. */
  let target: number | null = null;
  /** The dot render or follow last marked current, so a frame on the same page writes nothing. */
  let marked = -1;
  /** Measured since the last rest: the first frame of a gesture measures, since the axis or the slides may have changed without a resize. */
  let fresh = false;
  /** How often it was still and not there yet, since it last moved. */
  let waits = 0;
  let reason: CarouselReason = 'scroll';
  /** The slides or the boxes changed since the last rest: the engine may have snapped again by itself, which `settle` finds out. */
  let resized = true;
  let timer = 0;
  /** A hand came on it since it was last still. */
  let hand = false;
  /** The timer's side, under `autoplay` with a pause button. */
  let play: Autoplay | null = null;

  const rtl = (): boolean => win.getComputedStyle(list).direction === 'rtl';
  /** Down, where the page's CSS snaps the list on y (or on the block axis): Swiper's and Embla's vertical carousel. */
  const down = (): boolean => /^(?:y|block)\b/.test(win.getComputedStyle(list).scrollSnapType);
  const slides = (): HTMLElement[] => [...list.children] as HTMLElement[];
  /** Right to left the engine counts down from 0. */
  const scrolled = (): number => (down() ? list.scrollTop : Math.abs(list.scrollLeft));
  /** The length of the list's box along its axis. */
  const length = (): number => (down() ? list.clientHeight : list.clientWidth);

  /** The edge the pages were last measured from, which names the axis and its direction: `follow` reads it per frame instead of the computed style. */
  let edge: 'top' | 'left' | 'right' = 'left';
  /** The slides that have a box, and where each starts, as last measured. */
  let placed: Placed[] = [];
  const measure = (): void => {
    const box = list.getBoundingClientRect();
    const style = win.getComputedStyle(list);
    const at = scrolled();
    const vertical = down();
    edge = vertical ? 'top' : rtl() ? 'right' : 'left';
    const side = vertical ? 'height' : 'width';
    const sign = edge === 'right' ? -1 : 1;
    /** Boxes are measured as drawn and scroll positions as laid out: a transform on an ancestor scales only the first. */
    const scale = box[side] / (vertical ? list.offsetHeight : list.offsetWidth) || 1;
    const pad = parseFloat(vertical ? style.scrollPaddingBlockStart : style.scrollPaddingInlineStart) || 0;
    placed = slides().flatMap((slide) => {
      const drawn = slide.getBoundingClientRect();
      const size = drawn[side];
      return size === 0 ? [] : [{ slide, start: ((drawn[edge] - box[edge]) * sign) / scale + at - pad, size: size / scale }];
    });
    const view = vertical ? list.clientHeight : list.clientWidth;
    pages = pagesOf(placed, view, (vertical ? list.scrollHeight : list.scrollWidth) - view);
  };

  /** What the last rest stood on: the first slide of its page with where it starts, where the page is, and the edge they are measured from. */
  let rested: { on: Placed; page: number; edge: string } | undefined;
  /**
   * After a change of the slides or the boxes: nothing the last rest stood on has moved, so the engine had nothing to snap to and a
   * new page is somebody's scroll. A slide put at the end is such a change, and a swipe may start with it. A page's place moves too
   * where the end of the list holds it back, and a change of direction can put the list back at its start with every slide in place.
   *
   * What stays silent: a scroll together with a change that does move the slide shown (one put before it, a new width). Positions
   * alone cannot tell that from the engine's own snap.
   */
  const unmoved = (): boolean => {
    if (rested?.edge !== edge) return false;
    const { on, page } = rested;
    return Math.abs(pages[index] - page) <= ROUNDING && placed.some(({ slide, start }) => slide === on.slide && Math.abs(start - on.start) <= ROUNDING);
  };

  /** In the page's numerals, by words(): "{n}" and "{count}". */
  const label = (n: number): string => words(host, 'page-label', 'Page {n} of {count}', { n: n + 1, count: pages.length });

  const onPage = (event: Event): void => {
    const button = (event.target as Element).closest('button');
    const at = button === null || picker === null ? -1 : [...picker.children].indexOf(button);
    if (at >= 0) go(at, 'button');
  };

  /** Only a change is written: the host is observed. */
  const set = (node: Element, name: string, value: string | null): void => {
    if (node.getAttribute(name) === value) return;
    if (value === null) node.removeAttribute(name);
    else node.setAttribute(name, value);
  };

  const marks = borrow();
  /** Whether there was nothing to turn, at the last draw. */
  let fewer: boolean | null = null;
  const draw = (): void => {
    const rewind = host.hasAttribute('rewind');
    const few = pages.length < 2;
    /** While a press is waited for, the page shown may be one that went. */
    const at = Math.min(index, pages.length - 1);
    for (const [button, end] of [[previous, 0], [next, pages.length - 1]] as const) {
      if (button === null) continue;
      /** Only when it changes: a button the page hides meanwhile stays hidden. */
      if (few !== fewer) marks.write(button, 'hidden', few ? '' : null);
      marks.write(button, 'aria-disabled', !rewind && at === end ? 'true' : null);
    }
    fewer = few;
    if (picker !== null) {
      while (picker.childElementCount > (few ? 0 : pages.length)) picker.lastElementChild!.remove();
      while (picker.childElementCount < (few ? 0 : pages.length)) {
        const button = picker.appendChild(doc.createElement('button'));
        button.type = 'button';
        button.setAttribute('data-vera-part', 'page');
      }
      /** A press still waited for shows its target, as `follow` does: the dot does not step back while the scroll catches up. */
      const shown = target ?? at;
      [...picker.children].forEach((button, n) => {
        set(button, 'aria-label', label(n));
        set(button, 'aria-current', n === shown ? 'true' : null);
      });
      marked = shown;
    }
    /** One slide at a time: the others are out of sight, so out of the Tab order too. Never the one with focus. */
    const all = slides();
    const single = !few && pages.length === all.length;
    const active = (host.getRootNode() as Document | ShadowRoot).activeElement;
    all.forEach((slide, n) => {
      const off = single && n !== at && !slide.contains(active);
      if (slide.hasAttribute('inert') === off) return;
      if (off) slide.setAttribute(`${MARK}-inert`, '');
      if (off || slide.hasAttribute(`${MARK}-inert`)) slide.toggleAttribute('inert', off);
      if (!off) slide.removeAttribute(`${MARK}-inert`);
    });
  };

  /** The scroll is still: what is shown now is the page, and a change of it is said once. */
  const settle = (): void => {
    timer = 0;
    measure();
    /** The slides may be fewer since the press. */
    if (target !== null) target = Math.min(target, pages.length - 1);
    if (target !== null && target >= 0 && nearest(pages, scrolled()) !== target && waits++ < PATIENCE) {
      /** The slides may have changed meanwhile: the page buttons and the rest are not left behind. */
      draw();
      return soon();
    }
    target = null;
    const was = index;
    const theirs = !resized || unmoved();
    index = pages.length === 0 ? -1 : nearest(pages, scrolled());
    /** Kept at every rest that is one, and not at the return above, where a press is still waited for. */
    const on = placed.find(({ start }) => start >= pages[index] - ROUNDING) ?? placed[placed.length - 1];
    rested = index === -1 ? undefined : { on, page: pages[index], edge };
    draw();
    if (was !== -1 && index !== was && index !== -1 && theirs) {
      if (reason === 'scroll') play?.stop();
      /** What nobody asked for is not said: a reader would hear a page every few seconds. */
      if (reason !== 'script' && reason !== 'autoplay') announce(host, label(index), { key: MARK });
      const detail: CarouselChangeDetail = { index, pages: pages.length, reason };
      host.dispatchEvent(new win.CustomEvent('carouselchange', { detail, bubbles: true }));
    }
    reason = 'scroll';
    resized = hand = false;
    fresh = false;
    play?.rest();
  };
  const soon = (): void => {
    win.clearTimeout(timer);
    timer = win.setTimeout(settle, STILL_MS);
  };

  /**
   * The page dots follow the scroll as it moves, once a frame: a press's dot is its target from the press on (Embla's and Swiper's),
   * a hand's is the page nearest now. Only `aria-current` is written, against the pages last measured: no box is read while it
   * scrolls. What a change says, and `carouselchange`, still wait for the rest, so it is said once. Brian, 2026-12-12: dots that
   * moved only after the whole smooth scroll had ended "feels weird".
   */
  let frame = 0;
  const follow = (): void => {
    frame = 0;
    if (!fresh) {
      measure();
      fresh = true;
    }
    if (picker === null || pages.length < 2) return;
    const at = target ?? nearest(pages, edge === 'top' ? list.scrollTop : Math.abs(list.scrollLeft));
    if (at === marked) return;
    const dots = picker.children;
    if (marked >= 0 && marked < dots.length) set(dots[marked], 'aria-current', null);
    if (at < dots.length) set(dots[at], 'aria-current', 'true');
    marked = at;
  };

  const onScroll = (): void => {
    waits = 0;
    if (frame === 0) frame = win.requestAnimationFrame(follow);
    soon();
  };

  const go = (to: number, why: CarouselReason): void => {
    measure();
    if (pages.length === 0) return;
    target = Math.max(0, Math.min(pages.length - 1, Math.trunc(to) || 0));
    reason = why;
    resized = false;
    waits = 0;
    if (why === 'button') play?.stop();
    const still = win.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    const behavior = still ? 'instant' : 'smooth';
    list.scrollTo(down() ? { top: pages[target], behavior } : { left: pages[target] * (rtl() ? -1 : 1), behavior });
    /** Its dot moves at the next frame even when its scroll starts late. */
    if (frame === 0) frame = win.requestAnimationFrame(follow);
    soon();
  };
  const step = (by: 1 | -1): void => {
    const from = target ?? index;
    const to = from + by;
    if (to >= 0 && to < pages.length) go(to, 'button');
    else if (host.hasAttribute('rewind')) go(by > 0 ? 0 : pages.length - 1, 'button');
  };
  const onPrevious = (event: Event): void => {
    if (!event.defaultPrevented) step(-1);
  };
  const onNext = (event: Event): void => {
    if (!event.defaultPrevented) step(1);
  };
  /** The user takes over a scroll of a button's, and one after a change of size is theirs: it is said. */
  const onHand = (): void => {
    target = null;
    reason = 'scroll';
    resized = false;
    hand = true;
  };
  /** A press or a hand's own scroll under way keeps its news: what it moves is the reader's doing, whatever changed meanwhile (a feed that puts more at the end). */
  const onChange = (): void => {
    if (target === null && !(hand && timer !== 0)) resized = true;
    soon();
  };
  /** Read as it is served and when the attribute changes: without it nothing is looked for. */
  const tune = (): void => {
    const button = host.hasAttribute('autoplay') ? own<HTMLElement>(host, 'pause', list) : null;
    if (button === null) {
      play?.release();
      play = null;
    } else if (play !== null) play.rest();
    else
      play = /*@__NOINLINE__*/ autoplaying(host, list, button, marks, () => pages.length > 1, () => {
        /** A scroll still under way is somebody's; its rest starts the time again. After the last page comes the first. */
        if (timer === 0) go((index + 1) % pages.length, 'autoplay');
      });
  };
  /** The engine snaps again for a change along the axis alone. Across it (an image that loads, in a carousel across) it does not, nor at the observer's first reading, which may come late. */
  let wide = length();
  const onResize = (): void => {
    const was = wide;
    wide = length();
    if (wide === was) soon();
    else onChange();
  };

  /** A list with no bullets is no list to Safari's accessibility tree unless it says so. */
  if (!list.hasAttribute('role') && /^[ou]l$/.test(list.localName)) {
    list.setAttribute('role', 'list');
    /** A role the page has written since is the page's. */
    undo.push(() => {
      if (list.getAttribute('role') === 'list') list.removeAttribute('role');
    });
  }
  list.setAttribute(`${MARK}-slides`, '');
  undo.push(() => marks.giveBack());
  host[GO] = (to) => go(to, 'script');
  const sizes = win.ResizeObserver === undefined ? null : new win.ResizeObserver(onResize);
  sizes?.observe(list);
  const changes = new win.MutationObserver(() => {
    onChange();
    tune();
  });
  changes.observe(list, { childList: true });
  changes.observe(host, { attributeFilter: ['rewind', 'page-label', 'dir', 'autoplay'] });
  list.addEventListener('scroll', onScroll, { passive: true });
  for (const type of HAND) list.addEventListener(type, onHand, { passive: true });
  previous?.addEventListener('click', onPrevious);
  next?.addEventListener('click', onNext);
  picker?.addEventListener('click', onPage);
  settle();
  tune();
  return () => {
    play?.release();
    win.clearTimeout(timer);
    win.cancelAnimationFrame(frame);
    sizes?.disconnect();
    changes.disconnect();
    list.removeEventListener('scroll', onScroll);
    for (const type of HAND) list.removeEventListener(type, onHand);
    previous?.removeEventListener('click', onPrevious);
    next?.removeEventListener('click', onNext);
    picker?.removeEventListener('click', onPage);
    picker?.replaceChildren();
    host[GO] = undefined;
    list.removeAttribute(`${MARK}-slides`);
    for (const slide of slides())
      if (slide.hasAttribute(`${MARK}-inert`)) {
        slide.removeAttribute('inert');
        slide.removeAttribute(`${MARK}-inert`);
      }
    for (const each of undo) each();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the list. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      host.setAttribute(MARK, '');
      const named = host.hasAttribute('aria-label') || host.hasAttribute('aria-labelledby');
      const grouped = named && !host.hasAttribute('role');
      if (grouped) host.setAttribute('role', 'group');
      const release = serveFound(
        host,
        () => partsOf(host),
        (found) => (found.list === null ? null : serve(host, found.list, found)),
        ({ list }) => {
          if (!__DEV__) return;
          const subject = `<${host.localName}>`;
          if (list === null) console.warn(diagnostic('carousel', subject, 'carousel-no-slides', __DEV__ && PROSE['carousel-no-slides']()));
          if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby')) console.warn(diagnostic('carousel', subject, 'carousel-no-name', __DEV__ && PROSE['carousel-no-name']()));
          if (host.hasAttribute('autoplay') && own(host, 'pause', list) === null) console.warn(diagnostic('carousel', subject, 'carousel-no-pause', __DEV__ && PROSE['carousel-no-pause']()));
        },
      );
      return () => {
        release();
        host.removeAttribute(MARK);
        if (grouped && host.getAttribute('role') === 'group') host.removeAttribute('role');
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
