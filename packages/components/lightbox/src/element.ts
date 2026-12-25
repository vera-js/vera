/**
 * **<vera-lightbox>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The markup is the author's links to pictures: with no script each opens its picture, a new tab works, and it prints. With
 * the script a plain click opens a native modal `<dialog>`, made at the first opening, holding the pictures as a list the
 * engine scrolls and snaps: the swipe, its fling and its snap are the browser's own. The element adds the pinch, double tap,
 * Ctrl with the wheel and the keys, and says which picture is shown.
 *
 * Measured by hand on a Samsung Galaxy phone of 2025 (the Claude app's Android WebView, Chromium 158; Chrome itself and iOS
 * not measured), on a prototype of this element:
 * - **The pinch is pointer events alone**: 6 pinches got 696 pointer moves and followed the fingers to 4.67 times; no pointer
 *   was canceled in 70 pinches, so there are no touch listeners.
 * - **A second finger never stops the swipe** (a way that did felt worse): the zoomed state, whose `overflow: hidden`
 *   halts the engine's scroll, comes only once the list is still. A pinch begun mid-swipe zooms the picture moving into
 *   frame, and on landing the zoom stays with the picture in frame.
 * - **The count follows the list**, turning at the halfway point, not at the snap's end, which felt like lag.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, nextId, wheelPixels, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { RULES, SHEET } from './lightbox/sheet.js';
import { PROSE } from './diagnostics.js';

/** `lightboxchange`'s detail: the picture now shown, from 0, of how many, once the list is still. */
export type LightboxChangeDetail = { index: number; count: number };
/** `lightboxaction`'s detail: the action's `value` (else its text), the picture shown, from 0, and that picture's link. */
export type LightboxActionDetail = { value: string; index: number; item: HTMLAnchorElement };

/** Where a served host keeps its opener: a `_$…$` name the minifier leaves alone. */
const OPEN = '_$veraLightboxOpen$';
/** The element, with what `open` finds on it. */
export type LightboxHost = HTMLElement & { [OPEN]?: (index: number) => void; readonly index?: number };

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = {
  tag: 'vera-lightbox',
  ownsChildren: true,
  methods: {
    /** Opens the viewer on a picture, from 0. Out of range is the nearest one. */
    open(this: LightboxHost, index = 0) {
      this[OPEN]?.(index);
    },
  },
} as const;

const MARK = 'data-vera-lightbox';
/** The bar's own buttons by their parts, and their words where the element gives none. */
const BUTTONS = { close: 'Close', previous: 'Previous', next: 'Next', zoom: 'Zoom' };
/** The page's own actions for the bar: a template, so they are inert and whole in server markup, cloned at the first opening. */
const ACTIONS = ':scope>template[data-vera-part="actions"]';
/** On an action link: its `href` is the shown picture's, a Download link most often. */
const FOLLOWS = '[data-vera-href="picture"]';
/** A scroll this long still has ended, where the engine has no `scrollend`. */
const STILL_MS = 150;
/** A tap: down and up within this long, and this near. Two of them this close in time and place are a double tap. */
const TAP_MS = 250;
const TAP_PX = 10;
const TWICE_MS = 320;
const TWICE_PX = 40;
/** How far a double tap, a key or the zoom button zooms in; a pinch may go past the most by this much, and settles back. */
const STEP = 2.5;
const SPRING = 1.3;
/** How far an arrow key moves a zoomed picture. */
const PAN_PX = 48;

type Point = { x: number; y: number };
/** Where a gesture began: the hand's middle from the picture's middle, how far apart the fingers were, and the picture's place then. */
type Start = Point & { far: number; scale: number; px: number; py: number; two: boolean };

/**
 * A link's caption, as text: the `<figcaption>` of the figure it is in, inside the host (one around the whole element is
 * the gallery's, not a picture's), else its `title`: an empty figcaption is none.
 */
const flat = (text: string | null | undefined): string => (text ?? '').trim().replace(/\s+/g, ' ');
const captionOf = (link: HTMLAnchorElement): string => {
  const figure = link.closest('figure');
  const own = figure !== null && !figure.contains(link.closest(`[${MARK}]`));
  return (own ? flat(figure.querySelector(':scope>figcaption')?.textContent) : '') || flat(link.title);
};

/** The host's own links: not a nested lightbox's, and not the viewer's own (a failed picture's link). */
const linksOf = (host: HTMLElement): HTMLAnchorElement[] =>
  [...host.querySelectorAll<HTMLAnchorElement>('a[href]')].filter((link) => link.closest(`[${MARK}]`) === host && link.closest(`[${MARK}-viewer]`) === null);

const serve = (host: LightboxHost): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** Whether the engine says when a scroll has ended; without it, a still pause does. Read once, by a call TypeScript does not narrow on (an `in` test, even through a constant, narrows `win` to never after it). */
  const ends = Reflect.has(win, 'onscrollend');
  let viewer: HTMLDialogElement | null = null;
  let list: HTMLUListElement | null = null;
  let count: HTMLElement | null = null;
  let previous: HTMLButtonElement | null = null;
  let next: HTMLButtonElement | null = null;
  let zoom: HTMLButtonElement | null = null;
  let follows: HTMLAnchorElement[] = [];
  let links: HTMLAnchorElement[] = [];

  /** The picture shown, how far it is zoomed, and where it was moved. */
  let index = 0;
  /** Where a key or a button is taking the list, so a second press goes on from there; -1 at rest and once a hand takes over. */
  let goal = -1;
  let scale = 1;
  let x = 0;
  let y = 0;
  /** The picture last said, so a change is said once. */
  let said = -1;
  let counted = -1;
  /** The list is moving, from its first scroll to its end, and which way. */
  let swiping = false;
  let heading = 0;
  let lastLeft = 0;
  let still = 0;
  const pointers = new Map<number, Point>();
  let from: Start | null = null;
  let tap: (Point & { at: number }) | null = null;
  let last = { at: -Infinity, x: 0, y: 0 };

  /** The list's slides, kept by `fill`: a pointer move reads the shown one, and a spread of the children at each would be garbage. */
  let slides: HTMLElement[] = [];
  const picture = (): HTMLImageElement | null => slides[index]?.querySelector('img') ?? null;
  const isZoomed = (): boolean => scale > 1.01;
  /** Right to left the engine counts down from 0. */
  const rtl = (): boolean => list !== null && win.getComputedStyle(list).direction === 'rtl';
  const along = (): number => (list === null ? 0 : Math.abs(list.scrollLeft) / Math.max(1, list.clientWidth));
  const clamp = (n: number): number => Math.min(links.length - 1, Math.max(0, n));
  /** The picture nearest where the list stands: the one a hand is on in the middle of a swipe. */
  const near = (): number => clamp(Math.round(along()));
  /** The picture the list is moving toward. */
  const coming = (): number => {
    const at = along();
    return clamp(heading > 0 ? Math.ceil(at - 0.01) : heading < 0 ? Math.floor(at + 0.01) : Math.round(at));
  };
  const scrollTo = (n: number, behavior: ScrollBehavior): void => {
    list?.scrollTo({ left: n * list.clientWidth * (rtl() ? -1 : 1), behavior });
  };

  /** The words around, in the host's language: "{n}" and "{count}" in its numerals. */
  const countText = (n: number): string => words(host, 'count-text', '{n} of {count}', { n: n + 1, count: links.length });
  const say = (n: number): void => {
    if (count === null || n === counted) return;
    counted = n;
    count.textContent = countText(n);
    const href = links[n]?.getAttribute('href');
    if (href != null) for (const link of follows) if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  };

  const place = (ease: boolean): void => {
    const img = picture();
    if (img === null) return;
    img.toggleAttribute(`${MARK}-ease`, ease);
    img.style.transform = scale === 1 && x === 0 && y === 0 ? '' : `translate(${x}px,${y}px) scale(${scale})`;
    zoom?.setAttribute('aria-pressed', String(isZoomed()));
  };
  /** The most a picture zooms: to its own pixels, and at least twice. */
  const most = (): number => {
    const img = picture();
    return img === null || img.offsetWidth === 0 ? 2 : Math.max(2, img.naturalWidth / img.offsetWidth);
  };
  /** A zoomed picture moves no further than its edges. */
  const bound = (): void => {
    const img = picture();
    if (img === null || list === null) return;
    const wide = Math.max(0, (img.offsetWidth * scale - list.clientWidth) / 2);
    const tall = Math.max(0, (img.offsetHeight * scale - list.clientHeight) / 2);
    x = Math.min(wide, Math.max(-wide, x));
    y = Math.min(tall, Math.max(-tall, y));
  };
  /** The zoomed state stops the list; it comes only once the list is still, so a second finger never stops a swipe. */
  const hold = (): void => {
    list?.toggleAttribute(`${MARK}-zoomed`, !swiping && (isZoomed() || pointers.size > 1));
  };
  const settle = (): void => {
    scale = Math.min(most(), Math.max(1, scale));
    if (!isZoomed()) scale = 1;
    bound();
    place(true);
    hold();
  };
  const reset = (): void => {
    scale = 1;
    x = y = 0;
    for (const slide of slides) {
      const img = slide.querySelector('img');
      if (img !== null) img.style.transform = '';
    }
    list?.removeAttribute(`${MARK}-zoomed`);
    zoom?.setAttribute('aria-pressed', 'false');
  };
  /** Zooms to `to` about a point given from the picture's middle. */
  const zoomTo = (to: number, about: Point = { x: 0, y: 0 }): void => {
    const was = scale;
    scale = Math.min(most(), Math.max(1, to));
    const ratio = scale / was;
    x = about.x - (about.x - x) * ratio;
    y = about.y - (about.y - y) * ratio;
    if (!isZoomed()) x = y = 0;
    bound();
    place(true);
    hold();
  };

  /** Only the picture shown and its neighbors load. */
  const load = (): void => {
    for (const n of [index, index - 1, index + 1]) {
      const img = slides[n]?.querySelector('img');
      if (img !== null && img !== undefined && img.getAttribute('src') === null) img.src = links[n]!.href;
    }
  };
  /** A picture that failed says so, with its link and a retry. */
  const failed = (img: HTMLImageElement, n: number): void => {
    const slide = img.parentElement!;
    if (slide.querySelector(`[${MARK}-failed]`) !== null) return;
    const note = slide.appendChild(doc.createElement('p'));
    note.setAttribute(`${MARK}-failed`, '');
    note.setAttribute('data-vera-part', 'failed');
    note.append(words(host, 'failed-text', 'This picture did not load.'), ' ');
    const link = note.appendChild(doc.createElement('a'));
    link.href = links[n]!.href;
    link.textContent = words(host, 'failed-link-text', 'Open it');
    const retry = note.appendChild(doc.createElement('button'));
    retry.type = 'button';
    retry.textContent = words(host, 'retry-text', 'Try again');
    retry.addEventListener('click', () => {
      note.remove();
      const src = img.src;
      img.removeAttribute('src');
      img.src = src;
    });
  };

  /** The list now shown is `to`: the picture is taken, and the zoom of one begun mid-swipe goes with it to the picture in frame. */
  const take = (to: number): void => {
    if (to === index) return;
    const kept = isZoomed() ? scale : 0;
    reset();
    index = to;
    load();
    if (kept === 0) return;
    scale = kept;
    bound();
    place(true);
  };
  const draw = (): void => {
    const few = links.length < 2;
    for (const [button, end] of [[previous, 0], [next, links.length - 1]] as const) {
      if (button === null) continue;
      button.hidden = few;
      button.setAttribute('aria-disabled', String(index === end));
    }
    say(index);
  };

  /** The list is still: the picture shown is the one it stands on, and a change is said once. */
  const over = (): void => {
    win.clearTimeout(still);
    swiping = false;
    goal = -1;
    if (viewer === null || !viewer.open) return;
    /** Still, with fingers down (a pinch begun mid-swipe): the list locks under them now, and their lift finishes the landing. */
    if (pointers.size > 0) return hold();
    take(near());
    hold();
    draw();
    if (index === said) return;
    said = index;
    announce(host, countText(index), { key: MARK });
    const detail: LightboxChangeDetail = { index, count: links.length };
    host.dispatchEvent(new win.CustomEvent('lightboxchange', { detail, bubbles: true }));
  };
  const onScroll = (): void => {
    if (list === null || list.hasAttribute(`${MARK}-zoomed`)) return;
    swiping = true;
    const left = Math.abs(list.scrollLeft);
    heading = Math.sign(left - lastLeft) || heading;
    lastLeft = left;
    say(near());
    if (ends) return;
    win.clearTimeout(still);
    still = win.setTimeout(over, STILL_MS);
  };
  const go = (to: number): void => {
    const n = clamp(to);
    if (goal < 0 ? n === index && !swiping : n === goal) return;
    goal = n;
    const reduce = win.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    reset();
    scrollTo(n, reduce ? 'instant' : 'smooth');
  };

  /** From the picture a press is taking it to, else the one in frame of a hand's own swipe, else the one shown. */
  const step = (by: 1 | -1): void => go((goal >= 0 ? goal : swiping ? near() : index) + by);

  /** The middle of the fingers from the middle of the shown picture's own slide, which moves with the list mid-swipe. */
  const handOf = (all: Point[]): Point & { far: number } => {
    const [a, b = a] = all as [Point, Point?];
    const box = slides[index]!.getBoundingClientRect();
    return { x: (a.x + b!.x) / 2 - (box.left + box.width / 2), y: (a.y + b!.y) / 2 - (box.top + box.height / 2), far: Math.hypot(a.x - b!.x, a.y - b!.y) };
  };
  const begin = (): void => {
    from = pointers.size === 0 ? null : { ...handOf([...pointers.values()]), scale, px: x, py: y, two: pointers.size > 1 };
  };
  const onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || (event.target as Element).closest('button,a') !== null) return;
    /** A finger stops the slide under it; a mouse's press does not. */
    if (event.pointerType === 'mouse') list!.setPointerCapture(event.pointerId);
    else goal = -1;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    tap = pointers.size === 1 ? { at: event.timeStamp, x: event.clientX, y: event.clientY } : null;
    /** A second finger mid-swipe takes the picture coming into frame; at rest, the nearest. */
    if (!isZoomed()) take(swiping && pointers.size > 1 ? coming() : near());
    begin();
    hold();
  };
  const onMove = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (tap !== null && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > TAP_PX) tap = null;
    if (from === null || (!from.two && !isZoomed())) return;
    const now = handOf([...pointers.values()]);
    if (from.two) scale = Math.min(most() * SPRING, Math.max(1 / SPRING, (from.scale * now.far) / Math.max(1, from.far)));
    const ratio = scale / from.scale;
    x = now.x - (from.x - from.px) * ratio;
    y = now.y - (from.y - from.py) * ratio;
    if (!from.two) bound();
    place(false);
  };
  const onUp = (event: PointerEvent): void => {
    if (!pointers.delete(event.pointerId)) return;
    if (event.type === 'pointerup' && tap !== null && event.timeStamp - tap.at < TAP_MS) {
      if (event.timeStamp - last.at < TWICE_MS && Math.hypot(event.clientX - last.x, event.clientY - last.y) < TWICE_PX) {
        last = { at: -Infinity, x: 0, y: 0 };
        const box = slides[index]!.getBoundingClientRect();
        if (isZoomed()) zoomTo(1);
        else zoomTo(Math.min(most(), STEP), { x: event.clientX - (box.left + box.width / 2), y: event.clientY - (box.top + box.height / 2) });
      } else last = { at: event.timeStamp, x: event.clientX, y: event.clientY };
    }
    tap = null;
    /** The last finger up on a still list: it lands, said and told once, as a snap that ended with no hand on it does. */
    if (pointers.size === 0 && !swiping) over();
    if (pointers.size < 2) settle();
    begin();
  };
  /** Ctrl with the wheel, and a trackpad's pinch, which engines send as one: zoom about the pointer. */
  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey) goal = -1;
    if (!event.ctrlKey || list === null) return;
    event.preventDefault();
    const box = slides[index]!.getBoundingClientRect();
    zoomTo(scale * Math.exp(-wheelPixels(event) / 200), { x: event.clientX - (box.left + box.width / 2), y: event.clientY - (box.top + box.height / 2) });
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    /** A failed picture's own link and retry keep their keys. */
    if ((event.target as Element).closest('[data-vera-part="failed"]') !== null) return;
    const back = rtl() ? 'ArrowRight' : 'ArrowLeft';
    const ahead = rtl() ? 'ArrowLeft' : 'ArrowRight';
    if (isZoomed() && /^Arrow/.test(event.key)) {
      x += event.key === 'ArrowLeft' ? PAN_PX : event.key === 'ArrowRight' ? -PAN_PX : 0;
      y += event.key === 'ArrowUp' ? PAN_PX : event.key === 'ArrowDown' ? -PAN_PX : 0;
      bound();
      place(true);
    } else if (event.key === back) step(-1);
    else if (event.key === ahead) step(1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(links.length - 1);
    else if (event.key === '+' || event.key === '=') zoomTo(scale * 1.5);
    else if (event.key === '-') zoomTo(scale / 1.5);
    else return;
    event.preventDefault();
  };
  const onZoom = (): void => zoomTo(isZoomed() ? 1 : Math.min(most(), STEP));
  const onPrevious = (): void => step(-1);
  const onNext = (): void => step(1);
  const onClose = (): void => {
    viewer?.close();
  };
  /**
   * Closed by any way (Escape, the button, a close request): focus goes back to the link of the picture last seen. The event
   * comes a task after the close: one opened again since, by a page that closes and opens at once, is left as it is.
   */
  const onClosed = (): void => {
    if (viewer?.open === true) return;
    reset();
    pointers.clear();
    const link = links[index];
    if (link === undefined || !link.isConnected) return;
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  /** The engine turned or resized the screen: the list stays on its picture. */
  const onResize = (): void => {
    if (viewer?.open !== true) return;
    scrollTo(goal < 0 ? index : goal, 'instant');
    bound();
    place(false);
  };

  const button = (part: string): HTMLButtonElement => {
    const made = doc.createElement('button');
    made.type = 'button';
    made.setAttribute('data-vera-part', part);
    return made;
  };
  /** The viewer, made at the first opening: a modal dialog, its list, its count and its buttons. */
  const build = (): void => {
    viewer = doc.createElement('dialog');
    viewer.setAttribute(`${MARK}-viewer`, '');
    viewer.setAttribute('data-vera-part', 'viewer');
    list = viewer.appendChild(doc.createElement('ul'));
    list.setAttribute(`${MARK}-slides`, '');
    list.setAttribute('data-vera-part', 'slides');
    list.setAttribute('role', 'list');
    /**
     * No Tab stop: the keys are heard anywhere in the viewer, and a stop with nothing to press is one more for everybody on a keyboard. Left to
     * itself a list that scrolls is one in Chromium and Firefox, and not in WebKit.
     */
    list.tabIndex = -1;
    const bar = viewer.appendChild(doc.createElement('div'));
    bar.setAttribute('data-vera-part', 'bar');
    const close = bar.appendChild(button('close'));
    /** The focus at the opening, or the dialog gives it to the first in it that can take one: the list. */
    close.setAttribute('autofocus', '');
    previous = bar.appendChild(button('previous'));
    next = bar.appendChild(button('next'));
    zoom = bar.appendChild(button('zoom'));
    zoom.setAttribute('aria-pressed', 'false');
    const actions = host.querySelector<HTMLTemplateElement>(ACTIONS);
    if (actions !== null) {
      const made = actions.content.cloneNode(true) as DocumentFragment;
      for (const node of made.children) node.setAttribute('data-vera-part', 'action');
      follows = [...made.querySelectorAll<HTMLAnchorElement>(`a${FOLLOWS}`)];
      bar.append(made);
    }
    count = bar.appendChild(doc.createElement('span'));
    count.setAttribute('data-vera-part', 'count');
    close.addEventListener('click', onClose);
    previous.addEventListener('click', onPrevious);
    next.addEventListener('click', onNext);
    zoom.addEventListener('click', onZoom);
    bar.addEventListener('click', onAction);
    list.addEventListener('scroll', onScroll, { passive: true });
    list.addEventListener('scrollend', over);
    list.addEventListener('pointerdown', onDown);
    list.addEventListener('pointermove', onMove);
    list.addEventListener('pointerup', onUp);
    list.addEventListener('pointercancel', onUp);
    list.addEventListener('wheel', onWheel, { passive: false });
    viewer.addEventListener('keydown', onKey);
    viewer.addEventListener('close', onClosed);
    host.append(viewer);
  };
  /** A slide's caption part, its picture described by it; none where there is no text, or it is the picture's own `alt` again. */
  const caption = (slide: HTMLElement, img: HTMLImageElement, text: string, alt: string): void => {
    let part = slide.querySelector<HTMLElement>(`[${MARK}-caption]`);
    if (text === '') {
      part?.remove();
      img.removeAttribute('aria-describedby');
      return;
    }
    if (part === null) {
      part = slide.appendChild(doc.createElement('p'));
      part.setAttribute(`${MARK}-caption`, '');
      part.setAttribute('data-vera-part', 'caption');
      part.id = nextId('vlb');
    }
    if (part.textContent !== text) part.textContent = text;
    if (text === alt) img.removeAttribute('aria-describedby');
    else img.setAttribute('aria-describedby', part.id);
  };
  /** One slide a link, made again only where there are more or fewer. */
  const fill = (): void => {
    links = linksOf(host);
    viewer!.setAttribute('aria-label', words(host, 'label', 'Pictures'));
    for (const [part, text] of Object.entries(BUTTONS)) viewer!.querySelector(`[data-vera-part="${part}"]`)!.textContent = words(host, `${part}-text`, text);
    const all = slides;
    for (let n = all.length; n < links.length; n++) {
      const slide = list!.appendChild(doc.createElement('li'));
      const img = slide.appendChild(doc.createElement('img'));
      img.decoding = 'async';
      /** Else the browser drags the picture itself: the mouse can't pull a zoomed one, and WebKit never says that the press ended. */
      img.draggable = false;
      img.addEventListener('error', () => failed(img, slides.indexOf(slide)));
    }
    for (const slide of all.slice(links.length)) slide.remove();
    slides = [...list!.children] as HTMLElement[];
    slides.forEach((slide, n) => {
      const img = slide.querySelector('img')!;
      const alt = links[n]!.querySelector('img')?.alt ?? links[n]!.textContent?.trim() ?? '';
      if (img.alt !== alt) img.alt = alt;
      caption(slide, img, captionOf(links[n]!), alt);
      /** A link that now points elsewhere loads again when it is near. */
      if (img.getAttribute('src') !== null && img.src !== links[n]!.href) img.removeAttribute('src');
    });
  };
  const openAt = (to: number): void => {
    if (viewer === null) build();
    fill();
    if (links.length === 0) return;
    reset();
    index = clamp(Math.trunc(to) || 0);
    said = index;
    counted = goal = -1;
    swiping = false;
    if (!viewer!.open) viewer!.showModal();
    scrollTo(index, 'instant');
    lastLeft = Math.abs(list!.scrollLeft);
    load();
    draw();
  };
  /** A click on one of the page's actions: its own default runs (a Download link downloads), and the page is told which, on which picture. */
  const onAction = (event: MouseEvent): void => {
    const action = (event.target as Element).closest?.('[data-vera-part="action"]');
    const item = links[index];
    if (action == null || item === undefined) return;
    /** A disabled one does nothing: a link's own default is refused too. */
    if (action.getAttribute('aria-disabled') === 'true') return event.preventDefault();
    const value = action.getAttribute('value') ?? action.textContent?.trim() ?? '';
    const detail: LightboxActionDetail = { value, index, item };
    host.dispatchEvent(new win.CustomEvent('lightboxaction', { detail, bubbles: true }));
  };
  /** A plain click on one of the links opens it here; a modified one, or one the page took, is the browser's. */
  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest?.('a[href]');
    const all = linksOf(host);
    const at = link === null ? -1 : all.indexOf(link as HTMLAnchorElement);
    if (at < 0) return;
    event.preventDefault();
    openAt(at);
  };

  host[OPEN] = openAt;
  /** The picture shown, from 0; -1 while the viewer is closed. Read-only, on the host (`define` copies methods, not getters). */
  Object.defineProperty(host, 'index', { get: () => (viewer?.open === true ? index : -1), configurable: true });
  host.addEventListener('click', onClick);
  win.addEventListener('resize', onResize);
  return () => {
    win.clearTimeout(still);
    host.removeEventListener('click', onClick);
    win.removeEventListener('resize', onResize);
    host[OPEN] = undefined;
    delete (host as { index?: number }).index;
    if (viewer?.open) viewer.close();
    viewer?.remove();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the links. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      const lent = borrow();
      lent.write(host, MARK, '');
      /** A task later, as the page may write its links right after the element: they are looked for at each press. */
      const warning = __DEV__
        ? win.setTimeout(() => {
            if (linksOf(host).length === 0) console.warn(diagnostic('lightbox', `<${host.localName}>`, 'lightbox-no-links', __DEV__ && PROSE['lightbox-no-links']()));
          }, 0)
        : 0;
      const release = serve(host as LightboxHost);
      return () => {
        if (__DEV__) win.clearTimeout(warning);
        release();
        lent.giveBack();
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
