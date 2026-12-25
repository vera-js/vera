/**
 * **<vera-split-view>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The host's own element children are the panes, as many as there are, never moved: a terminal or an editor lives in one. Between each
 * two stands a bar, the author's or ours. The layout is each pane's own inline `flex`, so a move does not restyle what is in
 * them, and a page that makes the view a block in a media query has it as it asks, over a dragged layout too.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, borrowStyle, dragOn, nextId, opensByFind, RESIZE_FAR, RESIZE_STEP, rimsOf, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { even, flexes, moved, parse, resized, snapped } from './split-view/sizes.js';
import type { Pane } from './split-view/sizes.js';
import { IMPORTANT, RULES, SHEET } from './split-view/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-split-view', attributes: ['orientation', 'sizes', 'disabled'], ownsChildren: true } as const;

/** The element, with its attributes as properties. */
export type SplitViewHost = HTMLElement & { orientation: string | null; sizes: string | null; disabled: string | null };

/** What changed it: a drag or a double click, a key, or find-in-page. */
export type SplitViewReason = 'pointer' | 'keyboard' | 'find';
/** Of both events. `sizes` is the attribute's new text (what a drag's end would write, while it goes on), `collapsed` which panes are, `pane` the one before the bar. */
export type SplitViewResizeDetail = { sizes: string; collapsed: boolean[]; pane: HTMLElement; reason: SplitViewReason };

const MARK = 'data-vera-split-view';
/** The page's to write and ours: the pane is collapsed. What it is to be collapsed to is `data-vera-collapsible`'s value. */
const COLLAPSED = 'data-vera-collapsed';
/** On the host: the `sizes` it was first connected with. An expando, so that a view moved in the page keeps it. */
const SERVED = '_$veraSplitServed$';
type Served = SplitViewHost & { [SERVED]?: string | null };
/** Ours alone: the sheet keys on it. */
const SHUT = 'data-vera-shut';
const REACH = 12;
/** Not laid out, so no pane. */
const SILENT = ['script', 'style', 'template'];

/** What in a bar is the author's control and not its grip. */
const CONTROL = 'a[href],button,input,select,textarea,[contenteditable]:not([contenteditable="false"])';

/** An id from the library's one counter, so two copies never mint the same; written by the marks, which give it back. */
const idOf = (node: Element, marks: ReturnType<typeof borrow>): string => {
  if (node.id === '') marks.write(node, 'id', nextId('vsp'));
  return node.id;
};
const isBar = (node: Element): boolean => node.getAttribute('data-vera-part') === 'divider';

const serve = (host: SplitViewHost): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const marks = borrow();
  /** Each pane's `flex`, by its longhands: one the author served inline comes back. */
  const styles = new Map<HTMLElement, ReturnType<typeof borrowStyle>>();
  /** The same as the engine writes it back, to know one that is gone. */
  const laid = new WeakMap<HTMLElement, string>();
  const flexOf = ({ style }: HTMLElement): string => [style.flexGrow, style.flexShrink, style.flexBasis].join();
  /** What a double click gives back. */
  if ((host as Served)[SERVED] === undefined) (host as Served)[SERVED] = host.getAttribute('sizes');
  /** Every pane the author wrote, and those the page shows: `sizes` has one for each of the first, so hiding one changes no other. */
  let every: HTMLElement[] = [];
  let panes: HTMLElement[] = [];
  let bars: HTMLElement[] = [];
  /** Each bar's drag, and whether the bar is ours to take away. */
  const wired = new Map<HTMLElement, { drop: () => void; ours: boolean }>();
  /** The bar under a hand. */
  let dragging: HTMLElement | null = null;
  /** A change the page made during a drag, taken at its end. */
  let missed = false;
  /** The timer that gives new bars their values. */
  let first = 0;

  const stacked = (): boolean => host.getAttribute('orientation') === 'vertical';
  const isShut = (pane: Element): boolean => pane.hasAttribute(COLLAPSED);
  const smallOf = (pane: Element): string => {
    const size = pane.getAttribute('data-vera-collapsible') ?? '';
    return /^\d*\.?\d+(?:px|r?em)$/.test(size) ? size : '0px';
  };
  const sizesAll = (): string[] => parse(host.getAttribute('sizes') ?? '', every.length) ?? even(every.length);
  const sizesNow = (): string[] => {
    const all = sizesAll();
    return panes.map((pane) => all[every.indexOf(pane)] as string);
  };
  const put = (all: readonly (readonly [string, string, string])[]): void =>
    panes.forEach((pane, i) => {
      let own = styles.get(pane);
      if (own === undefined) styles.set(pane, (own = borrowStyle(pane)));
      const [grow, shrink, basis] = all[i] as readonly [string, string, string];
      own.write('flex-grow', grow);
      own.write('flex-shrink', shrink);
      own.write('flex-basis', basis);
      laid.set(pane, flexOf(pane));
    });
  const lay = (sizes: readonly string[], shut: readonly boolean[]): void => put(flexes(sizes, shut.map((is, i) => (is ? smallOf(panes[i] as HTMLElement) : null))));

  const layNow = (): void => lay(sizesNow(), panes.map(isShut));
  /** The last open pane stays open. */
  const others = (i: number): boolean => panes.some((pane, each) => each !== i && !isShut(pane));
  /** What a page can read of the layout, to know whether it changed. */
  const stateNow = (): string => [sizesAll().join(' '), every.map(isShut).join()].join();

  /** Until found where the engine knows it and nothing is left of the pane; the sheet has it out of sight, and out of reach, everywhere. */
  const shutOne = (pane: HTMLElement, shut = isShut(pane)): void => {
    const gone = shut && parseFloat(smallOf(pane)) === 0;
    marks.write(pane, SHUT, gone ? 'all' : shut ? 'some' : null);
    if (opensByFind(pane)) marks.write(pane, 'hidden', gone ? 'until-found' : null);
  };
  const draw = (): void => {
    for (const pane of panes) shutOne(pane);
    layNow();
  };

  const sizeOf = (node: Element): number => node.getBoundingClientRect()[stacked() ? 'height' : 'width'];
  /** The share a bar says is of the room the panes have together. */
  const say = (bar: HTMLElement, held = hold()): void => {
    const at = bars.indexOf(bar);
    const all = held.reduce((sum, { size }) => sum + size, 0) || 1;
    const [before, after] = [held[at], held[at + 1]] as [Pane, Pane];
    const both = before.size + after.size;
    const share = (size: number): string => String(Math.round((100 * size) / all));
    marks.write(bar, 'aria-valuenow', share(before.size));
    marks.write(bar, 'aria-valuemin', share(Math.min(before.size, before.small ?? Math.max(before.min, both - after.max))));
    marks.write(bar, 'aria-valuemax', share(Math.max(before.size, Math.min(before.max, both - (after.small ?? after.min)))));
  };

  /** Every pane's size and bounds. A collapsed one's minimum is read with its mark off: the sheet takes it away. */
  const hold = (): Pane[] => {
    const along = stacked();
    /** The root's font size, read once a hold and only if a pane asks for it. */
    let remPx = Number.NaN;
    const rem = (): number => (Number.isNaN(remPx) ? (remPx = parseFloat(win.getComputedStyle(doc.documentElement).fontSize)) : remPx);
    const sizes = panes.map(sizeOf);
    const shut = panes.filter((pane) => pane.hasAttribute(SHUT)).map((pane) => [pane, pane.getAttribute(SHUT) as string] as const);
    for (const [pane] of shut) pane.removeAttribute(SHUT);
    const held = panes.map((pane, i) => {
      const style = win.getComputedStyle(pane);
      const [min, max] = along ? [style.minHeight, style.maxHeight] : [style.minWidth, style.maxWidth];
      const collapsible = pane.hasAttribute('data-vera-collapsible');
      /** The sheet has every pane a border box, and none is smaller than its own paddings and borders. */
      const rims = rimsOf(style, along);
      const small = smallPx(pane, style, rem);
      return {
        size: sizes[i] as number,
        min: Math.max(min.endsWith('px') ? parseFloat(min) : 0, rims),
        max: max.endsWith('px') ? parseFloat(max) : Infinity,
        small: collapsible ? (pane.hasAttribute(COLLAPSED) ? (sizes[i] as number) : small > 0 ? Math.max(small, rims) : 0) : null,
        rims,
      };
    });
    for (const [pane, value] of shut) pane.setAttribute(SHUT, value);
    return held;
  };
  /** An `em` is the pane's own, as it is in its `flex-basis`. */
  const smallPx = (pane: Element, style: CSSStyleDeclaration, rem: () => number): number => {
    const size = smallOf(pane);
    return parseFloat(size) * (size.endsWith('rem') ? rem() : size.endsWith('em') ? parseFloat(style.fontSize) : 1);
  };

  const send = (name: 'splitviewresize' | 'splitviewresizing', at: number, reason: SplitViewReason, sizes = host.getAttribute('sizes') ?? sizesAll().join(' '), collapsed = every.map(isShut)): void => {
    const detail: SplitViewResizeDetail = { sizes, collapsed, pane: panes[at] as HTMLElement, reason };
    host.dispatchEvent(new win.CustomEvent(name, { detail, bubbles: true }));
  };
  const tell = (at: number, reason: SplitViewReason): void => {
    const bar = bars[at];
    if (bar !== undefined) say(bar);
    send('splitviewresize', at, reason);
  };

  /** What a bar moved by `by` makes of everything: the new sizes and which panes are collapsed. Null where nothing can move. */
  const plan = (at: number, held: readonly Pane[], by: number): { sizes: string[]; shut: boolean[]; now: number[] } | null => {
    const may = (i: number): Pane => ({ ...(held[i] as Pane), small: others(i) || isShut(panes[i] as HTMLElement) ? (held[i] as Pane).small : null });
    const [before, after] = [may(at), may(at + 1)];
    const size = moved(before, after, by);
    if (size === null) return null;
    const both = before.size + after.size;
    const shut = panes.map(isShut);
    shut[at] = before.small !== null && size === before.small;
    shut[at + 1] = after.small !== null && both - size === after.small;
    const now = held.map((pane) => pane.size);
    now[at] = size;
    now[at + 1] = both - size;
    /** Collapsing changes no size: what is stored is what it comes back to. */
    const closed = shut.some((is, i) => is && !isShut(panes[i] as HTMLElement));
    return { sizes: closed ? sizesNow() : resized(sizesNow(), now, held.map(({ rims }) => rims), at, shut), shut, now };
  };
  /** The attribute's text for a plan's sizes: a pane the page hides keeps its own. */
  const textOf = (sizes: readonly string[], was: readonly string[]): string => every.map((pane, i) => sizes[panes.indexOf(pane)] ?? was[i]).join(' ');
  /** Whether it told. `before` is a drag's press: a listener may have written the new `sizes` already. */
  const commit = (at: number, made: ReturnType<typeof plan>, reason: SplitViewReason, before = stateNow()): boolean => {
    if (made === null) return false;
    const { sizes, shut } = made;
    const was = sizesAll();
    const text = textOf(sizes, was);
    panes.forEach((pane, i) => pane.toggleAttribute(COLLAPSED, shut[i] as boolean));
    if (text !== was.join(' ')) host.setAttribute('sizes', text);
    draw();
    const changed = stateNow() !== before;
    if (changed) tell(at, reason);
    return changed;
  };

  const off = (bar: Element): boolean => host.hasAttribute('disabled') || (bar.getAttribute('aria-disabled') === 'true' && !marks.isOurs(bar, 'aria-disabled'));
  /** 1 where the pane before the bar is left of it or above it. */
  const side = (): 1 | -1 => (!stacked() && host.matches(':dir(rtl)') ? -1 : 1);

  const wire = (bar: HTMLElement, ours: boolean): void => {
    let held: Pane[] = [];
    let at = 0;
    let from = 0;
    let start = 0;
    let room = 0;
    let moves = false;
    let last: ReturnType<typeof plan> | null = null;
    /** Which panes were collapsed at the press; empty where a page has the view scaled, whose pixels are not the screen's. */
    let closed = '';
    let larger = 0;
    /** The frame a `splitviewresizing` waits for, 0 with none. */
    let frame = 0;
    /** The layout at the press, and as the page last heard of it. */
    let begun = '';
    let told = '';
    /** Read from the plan: nothing here lays out. */
    const onFrame = (): void => {
      frame = 0;
      const { sizes, shut } = last as Exclude<typeof last, null>;
      const was = sizesAll();
      const text = textOf(sizes, was);
      const collapsed = every.map((pane) => shut[panes.indexOf(pane)] ?? isShut(pane));
      const state = [text, collapsed.join()].join();
      if (state === told) return;
      told = state;
      send('splitviewresizing', at, 'pointer', text === was.join(' ') ? undefined : text, collapsed);
    };
    /**
     * A move writes one pane, the larger beside the bar takes what is left and the others stand: beside 5,000 nodes in that one a move costs 8.7 ms in
     * Firefox, and 12.1 with both written, as a grid does (Windows, headless, 2026-12-03; Chromium and WebKit the same either way). Where a pane collapses or opens, its room goes where the sizes say.
     */
    const follow = ({ sizes, shut, now }: Exclude<ReturnType<typeof plan>, null>): void => {
      if (shut.join() === closed) put(now.map((size, i) => (i === larger ? ['1', '1', '0%'] : ['0', '0', `${size}px`])));
      else lay(sizes, shut);
    };
    const where = (event: PointerEvent): number => (stacked() ? event.clientY : event.clientX);
    /** The bar, or what the author put in it, a grip; not a control of theirs, whose press is its own. */
    const onBar = (target: EventTarget | null): boolean => target === bar || ((target as Node | null)?.nodeType === 1 && bar.contains(target as Node) && !bar.contains((target as Element).closest(CONTROL)));
    const drop = dragOn(bar, {
      start: (event) => {
        if (!onBar(event.target) || off(bar)) return false;
        held = hold();
        at = bars.indexOf(bar);
        from = where(event);
        const all = sizeOf(host);
        closed = Math.abs(all - host[stacked() ? 'offsetHeight' : 'offsetWidth']) < 1 ? panes.map(isShut).join() : '';
        larger = (held[at] as Pane).size > (held[at + 1] as Pane).size ? at : at + 1;
        /** Where the bar is and what a percentage is of, for `snap`: the panes alone, as `sizes` and `aria-valuenow` count. */
        const sum = (some: readonly Pane[]): number => some.reduce((all, { size }) => all + size, 0);
        start = sum(held.slice(0, at + 1));
        room = sum(held);
        moves = false;
        last = null;
        begun = told = stateNow();
        dragging = bar;
        /** The press is canceled, so no focus comes of it. A mouse gets no ring where the engine can be told. */
        bar.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
        return true;
      },
      move: (event) => {
        if (event.buttons === 0) return false;
        moves = true;
        let by = (where(event) - from) * side();
        const snap = host.getAttribute('snap');
        const reach = parseFloat(host.getAttribute('snap-threshold') ?? '');
        const to = snap === null ? null : snapped(snap, start + by, room, reach >= 0 ? reach : REACH);
        if (to !== null) by = to - start;
        const made = plan(at, held, by);
        if (made === null) return true;
        last = made;
        /** With the marks: a pane's own minimum would hold it open. What the page reads is written at the end. */
        panes.forEach((pane, i) => shutOne(pane, made.shut[i]));
        follow(made);
        /** Nothing promises one move a frame. */
        if (frame === 0) frame = win.requestAnimationFrame(onFrame);
        return true;
      },
      end: (back) => {
        dragging = null;
        win.cancelAnimationFrame(frame);
        frame = 0;
        const drawn = moves && !back && last !== null;
        const ended = drawn && commit(at, last, 'pointer', begun);
        /** What the page changed meanwhile, or the drag's own marks undone where nothing was committed: one draw, not two. Not where a listener took the view out. */
        if ((missed || !drawn) && wired.has(bar)) track();
        /** Put back, or dragged back to where it began: no other event says so to a page that drew the sizes in between. */
        if (!ended && told !== begun && told !== stateNow()) send('splitviewresizing', at, 'pointer');
      },
    });
    const onDouble = (event: MouseEvent): void => {
      if (!onBar(event.target) || event.defaultPrevented || off(bar)) return;
      const before = stateNow();
      const served = (host as Served)[SERVED] ?? null;
      if (served === null) host.removeAttribute('sizes');
      else host.setAttribute('sizes', served);
      const at = bars.indexOf(bar);
      for (const pane of [panes[at], panes[at + 1]]) pane?.removeAttribute(COLLAPSED);
      draw();
      if (stateNow() !== before) tell(at, 'pointer');
    };
    const onFocus = (): void => say(bar);
    bar.addEventListener('dblclick', onDouble);
    bar.addEventListener('focus', onFocus);
    wired.set(bar, {
      ours,
      drop: () => {
        drop();
        win.cancelAnimationFrame(frame);
        bar.removeEventListener('dblclick', onDouble);
        bar.removeEventListener('focus', onFocus);
      },
    });
  };
  const unwire = (bar: HTMLElement): void => {
    const it = wired.get(bar);
    wired.delete(bar);
    it?.drop();
    if (it?.ours) bar.remove();
    else marks.giveBack((node) => node === bar);
  };

  const onKey = (event: KeyboardEvent): void => {
    const at = bars.indexOf(event.target as HTMLElement);
    const bar = bars[at];
    if (bar === undefined || off(bar) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (key === 'Enter') {
      /** The collapsed one opens first. With Shift the pane after the bar is asked before the one in front of it. */
      const pair = event.shiftKey ? [at + 1, at] : [at, at + 1];
      const may = pair.filter((i) => panes[i]?.hasAttribute('data-vera-collapsible') === true);
      const which = may.find((i) => isShut(panes[i] as HTMLElement)) ?? may.find(others);
      if (which === undefined) return;
      event.preventDefault();
      if (event.repeat) return;
      const pane = panes[which] as HTMLElement;
      pane.toggleAttribute(COLLAPSED);
      draw();
      tell(at, 'keyboard');
      return;
    }
    const along = stacked();
    const step = key === (along ? 'ArrowDown' : 'ArrowRight') ? 1 : key === (along ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
    if (step === 0 && key !== 'Home' && key !== 'End') return;
    event.preventDefault();
    const held = hold();
    const by = key === 'Home' ? -1e6 : key === 'End' ? 1e6 : step * side() * (event.shiftKey ? RESIZE_FAR : RESIZE_STEP);
    /** Into a collapsed pane is no way. */
    if (by === 0 || isShut(panes[by < 0 ? at : at + 1] as HTMLElement)) return;
    /** They stop at the bounds: collapsing is Enter's. Away from a collapsed pane opens it, to its minimum at least. */
    commit(at, plan(at, held.map((pane) => ({ ...pane, small: null })), by), 'keyboard');
  };

  const onMatch = (event: Event): void => {
    const pane = panes.indexOf(event.target as HTMLElement);
    if (pane === -1 || !isShut(panes[pane] as HTMLElement)) return;
    const found = panes[pane] as HTMLElement;
    /** `hidden` is the engine's to take off, after this: one that is gone already ends its way to what is around the text. */
    found.removeAttribute(COLLAPSED);
    marks.write(found, SHUT, null);
    layNow();
    tell(Math.min(pane, bars.length - 1), 'find');
  };

  /** The bars between the panes as they are now. One of ours that has no place goes, and the author's own is left out of sight. */
  const find = (): void => {
    const children = [...host.children] as HTMLElement[];
    /** What the page hides is no pane for as long; what we hid is. */
    every = children.filter((node) => !isBar(node) && !SILENT.includes(node.localName));
    panes = every.filter((node) => !node.hasAttribute('hidden') || marks.isOurs(node, 'hidden') || (node.hasAttribute(COLLAPSED) && node.getAttribute('hidden') === 'until-found'));
    const next: HTMLElement[] = [];
    panes.slice(1).forEach((pane, i) => {
      const before = panes[i] as HTMLElement;
      const between = children.slice(children.indexOf(before) + 1, children.indexOf(pane)).filter(isBar);
      let bar = between[0];
      if (bar === undefined) {
        bar = doc.createElement('div');
        bar.setAttribute('data-vera-part', 'divider');
        before.after(bar);
        wire(bar, true);
      } else if (!wired.has(bar)) wire(bar, false);
      marks.write(bar, 'hidden', null);
      next.push(bar);
    });
    for (const bar of [...wired.keys()]) if (!next.includes(bar)) unwire(bar);
    for (const node of [...host.children]) if (isBar(node) && !next.includes(node as HTMLElement)) marks.write(node, 'hidden', '');
    bars = next;
    marks.giveBack((node) => !host.contains(node));
    for (const [pane, own] of [...styles])
      if (!panes.includes(pane)) {
        own.giveBack();
        styles.delete(pane);
      }
    for (const pane of panes) marks.write(pane, 'data-vera-pane', '');
    bars.forEach((bar, i) => {
      const before = panes[i] as HTMLElement;
      marks.write(bar, 'role', 'separator');
      marks.write(bar, 'aria-controls', idOf(before, marks));
      /** The line's own: panes side by side have a vertical one between them. */
      marks.write(bar, 'aria-orientation', stacked() ? 'horizontal' : 'vertical');
      /** The pane's own `aria-labelledby` itself: a name does not follow one from a node it was sent to. */
      const by = before.getAttribute('aria-labelledby') || null;
      const named = before.hasAttribute('aria-label') ? before : before.querySelector('h1,h2,h3,h4,h5,h6');
      const label = bar.hasAttribute('aria-label') && !marks.isOurs(bar, 'aria-label');
      const theirs = bar.hasAttribute('aria-labelledby') && !marks.isOurs(bar, 'aria-labelledby');
      if (!label && !theirs) {
        const ids = by ?? (named === null ? null : idOf(named, marks));
        marks.write(bar, 'aria-labelledby', ids);
        marks.write(bar, 'aria-label', ids === null ? words(host, 'divider-label', 'Resize') : null);
      }
      marks.write(bar, 'tabindex', off(bar) ? null : (bar.getAttribute('tabindex') ?? '0'));
      if (host.hasAttribute('disabled')) marks.write(bar, 'aria-disabled', 'true');
      else if (marks.isOurs(bar, 'aria-disabled')) marks.undo(bar, 'aria-disabled');
    });
  };

  /** A page may move a pane's `style` at each frame: that alone lays out again, and only where our part of it is gone. */
  const observer = new win.MutationObserver((records) => {
    if (records.some(({ attributeName }) => attributeName !== 'style')) track();
    else if (dragging === null && panes.some((pane) => flexOf(pane) !== laid.get(pane))) layNow();
  });
  /** `style` too: a page that binds the whole attribute wipes the layout with it. */
  const watch = (): void => {
    observer.observe(host, { childList: true, attributeFilter: ['sizes', 'orientation', 'disabled', 'divider-label'] });
    for (const bar of bars) observer.observe(bar, { attributeFilter: ['aria-disabled'] });
    for (const pane of host.children) if (!isBar(pane)) observer.observe(pane, { attributeFilter: ['hidden', 'style', COLLAPSED, 'data-vera-collapsible'] });
  };
  /** Not in a drag: it has its own sizes, and what changes then is taken at its end. One whose bar the page took out hears of no end, so it is over. */
  const track = (): void => {
    if (dragging?.parentNode === host) {
      missed = true;
      return;
    }
    dragging = null;
    missed = false;
    observer.disconnect();
    find();
    draw();
    watch();
    /** A focusable separator has a value from the start, also one between panes that came later. One read for the view, after the page has been laid out by whoever asked. */
    win.clearTimeout(first);
    if (bars.some((bar) => !marks.isOurs(bar, 'aria-valuenow')))
      first = win.setTimeout(() => {
        const held = hold();
        for (const bar of bars) say(bar, held);
      }, 0);
  };
  host.addEventListener('keydown', onKey);
  host.addEventListener('beforematch', onMatch);
  track();
  return () => {
    win.clearTimeout(first);
    observer.disconnect();
    host.removeEventListener('keydown', onKey);
    host.removeEventListener('beforematch', onMatch);
    for (const bar of [...wired.keys()]) unwire(bar);
    marks.giveBack();
    for (const own of styles.values()) own.giveBack();
  };
};

export const setup = (host: SplitViewHost) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const view = host.ownerDocument.defaultView;
      if (view === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES, IMPORTANT);
      host.setAttribute(MARK, '');
      const release = serve(host);
      const timer = __DEV__
        ? view.setTimeout(() => {
            const count = [...host.children].filter((node) => !isBar(node) && !SILENT.includes(node.localName)).length;
            const which = `<${host.localName}>`;
            if (count < 2) console.warn(diagnostic('split-view', which, 'split-view-panes', __DEV__ && PROSE['split-view-panes']()));
            else if (host.hasAttribute('sizes') && parse(host.getAttribute('sizes') as string, count) === null)
              console.warn(diagnostic('split-view', which, 'split-view-sizes', __DEV__ && PROSE['split-view-sizes']()));
          }, 0)
        : 0;
      return () => {
        if (__DEV__) view.clearTimeout(timer);
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
