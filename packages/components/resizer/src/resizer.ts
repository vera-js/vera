/**
 * **A bar between two elements that resizes one of them**: the one its `aria-controls` names, else the one before it. What is written
 * on the target is one CSS property, inline, so a move costs one write and the target's own content inherits nothing new: a custom
 * property on a pane of 5,000 nodes cost 3 ms a write in Chromium (2026-12-02).
 *
 * The arithmetic is the screen's: the target grows as the bar goes away from it, whichever side it is on and whichever way the page
 * reads. The bounds are the target's own CSS, and what the engine made of a size is read after it was written: so is whether a flex row runs over by it, and then as
 * much is taken back before anything is painted. Nothing is asked at the press, and no neighbor is made narrower than a hand makes it.
 */
import { dragOn, opensByFind, RESIZE_FAR, RESIZE_STEP, rimsOf, shutsAt, words, writtenAs } from '@verajs/components-utils';
import { quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import type { ResizerReason, ResizerResizeDetail } from './types.js';

const BAR = '[data-vera-resizer]';
/** On a bar: its drag is listened for. On a root: it is. */
const WIRED = '_$veraResizer$';
/** On a bar: the room its last key met. A key that is held down goes no further. */
const ROOM = '_$veraResizerRoom$';
type Wired = { [WIRED]?: true; [ROOM]?: number };

/** The target as it was when a hand came to the bar. */
type Held = {
  target: HTMLElement;
  /** A horizontal line: the height is what changes. */
  tall: boolean;
  /** The one property written, and what the page had in it, each with its priority: a shorthand reads as '' where one of its own was given. */
  name: 'flex' | 'width' | 'height';
  had: [name: string, value: string, priority: string][];
  /** In a grid: where the bar stood. A track may not follow its item, and then nothing was resized. */
  stood: number | null;
  from: number;
  min: number;
  max: number;
  /** The flex container the target has to fit in: none where that scrolls along or wraps. */
  row: Element | null;
  /** The target's own maximum. */
  most: number;
  /** The largest size its row has room for, while the hand is at it or past it. */
  room: number;
  /** A transition of the page's: a size read after a write would be the old one. */
  moves: boolean;
  /** 1 where the target is left of the bar or above it, else -1. */
  side: 1 | -1;
  /** What of the size is no part of the property: the padding and border of a content box. */
  frame: number;
};

const targetOf = (bar: Element): HTMLElement | null => {
  const id = bar.getAttribute('aria-controls');
  return (id === null ? bar.previousElementSibling : ((bar.getRootNode() as Document | ShadowRoot).getElementById?.(id) ?? null)) as HTMLElement | null;
};

const isTall = (bar: Element): boolean => bar.getAttribute('aria-orientation') !== 'vertical';
const sizeOf = (target: Element, tall: boolean): number => target.getBoundingClientRect()[tall ? 'height' : 'width'];
const isCollapsed = (target: Element): boolean => target.hasAttribute('data-vera-collapsed') && target.hasAttribute('hidden');

/** The element whose layout the target is in: a slot's, or a shadow root's own host. */
const aroundOf = (target: HTMLElement): Element | null => target.assignedSlot?.parentElement ?? target.parentElement ?? (target.getRootNode() as ShadowRoot).host ?? null;

/** The items of a flex container: what a slot or a `display: contents` holds stands in its place; one with no box, or out of the flow, is none. */
const itemsOf = (win: Window, nodes: Iterable<Element>): { box: DOMRect; style: CSSStyleDeclaration }[] =>
  [...nodes].flatMap((node) => {
    const style = win.getComputedStyle(node);
    if (style.display === 'contents') {
      const given = (node as HTMLSlotElement).assignedElements?.() ?? [];
      return itemsOf(win, given.length > 0 ? given : node.children);
    }
    return style.display === 'none' || /^(absolute|fixed)$/.test(style.position) ? [] : [{ box: node.getBoundingClientRect(), style }];
  });

/** By how much the items of the target's flex row (or column) are longer than the room in it. */
const overOf = (row: Element, target: HTMLElement, tall: boolean): number => {
  const win = row.ownerDocument.defaultView!;
  const [start, end, before, after] = tall ? (['top', 'bottom', 'marginTop', 'marginBottom'] as const) : (['left', 'right', 'marginLeft', 'marginRight'] as const);
  let first = Infinity;
  let last = -Infinity;
  for (const { box, style } of itemsOf(win, target.assignedSlot === null && target.parentElement === null ? (target.getRootNode() as ShadowRoot).children : row.children)) {
    first = Math.min(first, box[start] - (parseFloat(style[before]) || 0));
    last = Math.max(last, box[end] + (parseFloat(style[after]) || 0));
  }
  return last - first - sizeOf(row, tall) + rimsOf(win.getComputedStyle(row), tall);
};

/** `kept`: the room as it was met a moment ago. */
const hold = (bar: HTMLElement, target: HTMLElement, room = Infinity): Held => {
  const win = bar.ownerDocument.defaultView!;
  const tall = isTall(bar);
  const style = win.getComputedStyle(target);
  const parent = aroundOf(target);
  const around = parent === null ? null : win.getComputedStyle(parent);
  const along = around?.display.endsWith('flex') === true && around.flexDirection.startsWith('column') === tall;
  const box = target.getBoundingClientRect();
  const line = bar.getBoundingClientRect();
  const from = tall ? box.height : box.width;
  const frame = style.boxSizing === 'border-box' ? 0 : rimsOf(style, tall);
  /** A percentage is no number here: the engine holds it, and the size is read after. */
  const bound = (value: string, none: number): number => (value.endsWith('px') ? parseFloat(value) + frame : none);
  const most = bound(tall ? style.maxHeight : style.maxWidth, Infinity);
  const name = along ? 'flex' : tall ? 'height' : 'width';
  const min = bound(tall ? style.minHeight : style.minWidth, frame);
  return {
    target,
    tall,
    name,
    had: (name === 'flex' ? ['flex-grow', 'flex-shrink', 'flex-basis'] : [name]).map((each) => [each, target.style.getPropertyValue(each), target.style.getPropertyPriority(each)]),
    stood: around?.display.endsWith('grid') === true ? (tall ? line.top : line.left) : null,
    from,
    min,
    most,
    room,
    row: along && around!.flexWrap === 'nowrap' && !/auto|scroll/.test(tall ? around!.overflowY : around!.overflowX) ? parent : null,
    moves: /[1-9]/.test(style.transitionDuration),
    /** One that is too large already stays as it is until it is made smaller: the first move does not jump. */
    max: Math.min(Math.max(from, min, room), most),
    side: (tall ? box.top + box.bottom > line.top + line.bottom : box.left + box.right > line.left + line.right) ? -1 : 1,
    frame,
  };
};

const put = ({ target, name, min, max, frame }: Held, size: number): void => {
  const px = `${Math.round(Math.min(max, Math.max(min, size)) - frame)}px`;
  target.style.setProperty(name, name === 'flex' ? `0 0 ${px}` : px);
};
/** Writes a size, looks whether the row runs over by it, and takes that much back. Past the room there is nothing more to look at; back within
 * it the room is forgotten, since the window or a neighbor may have changed by the time the hand comes there again. */
const write = (held: Held, size: number): void => {
  const { target, tall, row, from, min, moves } = held;
  if (size < held.room) {
    held.room = Infinity;
    held.max = held.most;
  }
  if (row === null || size <= from || held.room !== Infinity) return put(held, size);
  /** Whole, so a shorthand of the page's with a `var()` in it comes back as it was. */
  const had = target.style.cssText;
  const force = (name: string, value: string): void => target.style.setProperty(name, value, 'important');
  if (moves) force('transition', 'none');
  put(held, size);
  const runs = overOf(row, target, tall) > 0.5;
  if (runs) {
    /** A row that grows with its content is as long as its items' own sizes, and Firefox and WebKit leave a flex basis out of those (2026-12-26). A least size counts in all three. */
    force(tall ? 'min-height' : 'min-width', `${sizeOf(target, tall)}px`);
    const over = overOf(row, target, tall);
    if (over > 0.5) {
      /** A hair more: an engine may read 472.99 where there is room for 473. */
      held.room = Math.floor(sizeOf(target, tall) - over + 0.02);
      held.max = Math.min(held.max, Math.max(from, min, held.room));
    }
  }
  if (!moves && !runs) return;
  target.style.cssText = had;
  if (moves) {
    force('transition', 'none');
    put(held, size);
    /** Asked by a call: the production build drops a read of a property that nothing uses (`tests/no-dropped-reads.test.mjs`), and the size would then move. */
    target.ownerDocument.defaultView!.getComputedStyle(target).getPropertyValue('flex-basis');
    target.style.cssText = had;
  }
  put(held, size);
};

const putBack = ({ target, had }: Held): void => {
  for (const [name, value, priority] of had) {
    if (value === '') target.style.removeProperty(name);
    else target.style.setProperty(name, value, priority);
  }
};

/** The bar says what is so: at focus, and after each change. Not at each frame of a drag: a screen reader does not drag, and each write is work. */
const say = (bar: HTMLElement, target: HTMLElement, held: Held): void => {
  const collapsed = isCollapsed(target);
  const size = collapsed ? 0 : Math.round(sizeOf(target, held.tall));
  bar.setAttribute('aria-valuemin', String(collapsed ? 0 : Math.round(held.min)));
  if (held.max === Infinity) bar.removeAttribute('aria-valuemax');
  else bar.setAttribute('aria-valuemax', String(Math.round(held.max)));
  bar.setAttribute('aria-valuenow', String(size));
  bar.setAttribute('aria-valuetext', collapsed ? words(bar, writtenAs(bar, 'data-vera-collapsed-text'), 'Collapsed') : words(bar, writtenAs(bar, 'data-vera-value-text'), ['{count} pixel', '{count} pixels'], { count: size }));
};

const tell = (bar: HTMLElement, target: HTMLElement, held: Held, reason: ResizerReason): void => {
  say(bar, target, held);
  const collapsed = isCollapsed(target);
  const detail: ResizerResizeDetail = { size: collapsed ? 0 : Math.round(sizeOf(target, held.tall)), collapsed, reason };
  bar.dispatchEvent(new bar.ownerDocument.defaultView!.CustomEvent('resizerresize', { detail, bubbles: true }));
};

/**
 * After a write: one that moved nothing is taken off again and told to nobody. What the engine made of it is what is kept (a percentage may hold
 * it, or its content), so it does not jump when there is room.
 */
const settle = (bar: HTMLElement, held: Held, reason: ResizerReason, keep: boolean): void => {
  const { target, tall, stood } = held;
  const size = sizeOf(target, tall);
  const line = bar.getBoundingClientRect();
  if (Math.abs(size - held.from) < 0.5 || (stood !== null && Math.abs((tall ? line.top : line.left) - stood) < 0.5)) return putBack(held);
  if (keep) put(held, size);
  tell(bar, target, held, reason);
};

/** Back to what the page's own CSS says. */
const reset = (bar: HTMLElement, held: Held): void => {
  held.target.style.removeProperty(held.name);
  settle(bar, held, 'pointer', false);
};

/** Until found where the engine knows it, so find-in-page reaches the text. The sheet takes the box to nothing: the engine keeps its place. */
const collapse = (target: HTMLElement, on: boolean): void => {
  target.toggleAttribute('data-vera-collapsed', on);
  if (on) target.setAttribute('hidden', opensByFind(target) ? 'until-found' : '');
  else target.removeAttribute('hidden');
};

const check = (bar: HTMLElement, target: HTMLElement | null): void => {
  /** Said once for each bar, the key: the subject is only how the line names it. */
  const subject = bar.id === '' ? `<${bar.localName}>` : `#${bar.id}`;
  if (target === null) warnOnce('resizer', subject, 'resizer-no-target', __DEV__ && PROSE['resizer-no-target'](), bar);
  if (bar.getAttribute('role') !== 'separator' || !bar.hasAttribute('tabindex') || !bar.hasAttribute('aria-orientation')) {
    warnOnce('resizer', subject, 'resizer-not-separator', __DEV__ && PROSE['resizer-not-separator'](), bar);
  }
};

/** The bar of an event that is its own, where it can be used; a press on what the page put in the bar is the page's. */
const barOf = (event: Event): HTMLElement | null => {
  const node = event.target as HTMLElement;
  return node.matches?.(BAR) && node.getAttribute('aria-disabled') !== 'true' ? node : null;
};

/** In capture, so the bar has its drag before the press reaches it: nothing is set up for a bar nobody touches. */
const onPress = (event: Event): void => {
  const bar = barOf(event) as (HTMLElement & Wired) | null;
  if (bar === null || bar[WIRED]) return;
  bar[WIRED] = true;
  let held: Held | null = null;
  let at = 0;
  let moved = false;
  /** The size the hand asks for, and the frame it is looked at in: once for each, before it is painted, since several moves may come in one. */
  let want: number | null = null;
  let frame = 0;
  const fit = (): void => {
    bar.ownerDocument.defaultView?.cancelAnimationFrame(frame);
    frame = 0;
    if (held !== null && want !== null) write(held, want);
    want = null;
  };
  /** Collapsed when the hand came: `data-vera-collapsible` lets a drag open it. */
  let wasShut = false;
  /** Whether this drag may collapse the target and open it: not one the bar is in, which would go with it. */
  let folds = false;
  dragOn(bar, {
    start: (down) => {
      const target = targetOf(bar);
      if (__DEV__) check(bar, target);
      if (target === null || bar.getAttribute('aria-disabled') === 'true') return false;
      folds = bar.hasAttribute('data-vera-collapsible') && !target.contains(bar);
      wasShut = isCollapsed(target);
      if (wasShut && !folds) return false;
      held = hold(bar, target);
      at = held.tall ? down.clientY : down.clientX;
      moved = false;
      want = null;
      /** The press is canceled, so no focus comes of it. A mouse gets no ring where the engine can be told. */
      bar.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      return true;
    },
    move: (event) => {
      /** The button came up where nobody heard it. */
      if (held === null || event.buttons === 0) return false;
      moved = true;
      want = held.from + ((held.tall ? event.clientY : event.clientX) - at) * held.side;
      /** The rule split-view's panes follow: shut past half the way to the minimum, and open again dragged back. */
      if (folds) {
        const shut = shutsAt(want, held.min);
        if (shut !== isCollapsed(held.target)) {
          collapse(held.target, shut);
          /** Closed, it had no margin and no padding to reckon with. */
          if (!shut) {
            held.max = held.most = hold(bar, held.target).most;
            held.room = Infinity;
          }
        }
        if (shut) {
          want = null;
          return true;
        }
      }
      put(held, want);
      frame ||= bar.ownerDocument.defaultView!.requestAnimationFrame(fit);
      return true;
    },
    end: (back) => {
      if (back) want = null;
      fit();
      const was = held;
      held = null;
      if (was === null || !moved) return;
      const shut = isCollapsed(was.target);
      if (back) {
        putBack(was);
        if (shut !== wasShut) collapse(was.target, wasShut);
      } else if (shut && !wasShut) {
        /** Opened again by Enter, it has the size it had before the drag. */
        putBack(was);
        tell(bar, was.target, was, 'pointer');
      } else settle(bar, was, 'pointer', true);
    },
  });
};

const onDouble = (event: Event): void => {
  const bar = barOf(event);
  const target = bar === null ? null : targetOf(bar);
  if (bar === null || target === null || event.defaultPrevented) return;
  if (!isCollapsed(target)) return reset(bar, hold(bar, target));
  collapse(target, false);
  tell(bar, target, hold(bar, target), 'pointer');
};

/**
 * Pixels an arrow moves the bar, and with Shift: split-view's, or the page's own two in `data-vera-step-sizes`, on the bar or around it. Read at the key, so a page may
 * change them. Until the next minor version the name before it is read too. It is the mark of a list of steps as well, which has no value.
 */
const stepOf = (bar: HTMLElement, far: boolean): number => {
  const before = 'data-vera-steps';
  const old = bar.closest(`[${before}]:not([${before}=""])`)?.getAttribute(before);
  const written = bar.closest('[data-vera-step-sizes]')?.getAttribute('data-vera-step-sizes') ?? old;
  const steps = /^\s*([1-9]\d*)\s+([1-9]\d*)\s*$/.exec(written ?? '');
  if (__DEV__ && steps === null && written != null) warnOnce('resizer', bar.id === '' ? `<${bar.localName}>` : `#${bar.id}`, 'resizer-steps', __DEV__ && PROSE['resizer-steps'](quoted(written)), bar);
  if (__DEV__ && old != null) warnOnce('resizer', bar.id === '' ? `<${bar.localName}>` : `#${bar.id}`, 'resizer-steps-renamed', __DEV__ && PROSE['resizer-steps-renamed'](quoted(old)), bar);
  return Number(steps?.[far ? 2 : 1] ?? (far ? RESIZE_FAR : RESIZE_STEP));
};

const onKey = (event: KeyboardEvent): void => {
  const bar = barOf(event);
  if (bar === null || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const target = targetOf(bar);
  if (target === null) return;
  const { key } = event;
  if (key === 'Enter') {
    /** A bar in its own target, a drawer's edge, would go with it, and the focus too. */
    if (target.contains(bar)) return;
    event.preventDefault();
    if (!event.repeat) {
      collapse(target, !isCollapsed(target));
      tell(bar, target, hold(bar, target), 'keyboard');
    }
    return;
  }
  const tall = isTall(bar);
  const step = key === (tall ? 'ArrowDown' : 'ArrowRight') ? 1 : key === (tall ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
  if (step === 0 && key !== 'Home' && key !== 'End') return;
  event.preventDefault();
  if (isCollapsed(target)) return;
  const marked = bar as Wired;
  const held = hold(bar, target, event.repeat ? marked[ROOM] : undefined);
  const size = key === 'Home' ? held.min : key === 'End' ? held.max : held.from + step * held.side * /*@__NOINLINE__*/ stepOf(bar, event.shiftKey);
  if (size === Infinity) {
    if (held.row === null) return;
    /** More than the row can have: what it is cut to, by the row or by a maximum in percent, is the end. A row that grew with it has none. */
    const all = Math.max(held.from, held.row[tall ? 'clientHeight' : 'clientWidth']) + 1;
    write(held, all);
    if (held.room === Infinity && sizeOf(target, tall) > all - 1) return putBack(held);
  } else write(held, size);
  marked[ROOM] = held.room;
  settle(bar, held, 'keyboard', true);
};

const onFocus = (event: Event): void => {
  const bar = barOf(event);
  if (bar === null) return;
  const target = targetOf(bar);
  if (__DEV__) check(bar, target);
  if (target !== null) say(bar, target, hold(bar, target));
};

/**
 * Find-in-page reached a collapsed target. `hidden` is the engine's to take off, after this: one that is gone already ends its way to the
 * closed elements around the text. The bar says it a task later, with the size it has then.
 */
const onMatch = (event: Event): void => {
  const target = event.target as HTMLElement;
  if (!isCollapsed(target)) return;
  target.removeAttribute('data-vera-collapsed');
  for (const bar of (target.getRootNode() as Document | ShadowRoot).querySelectorAll<HTMLElement>(BAR)) {
    /** The target's own window: a shadow root adopted into another document times there. */
    if (targetOf(bar) === target) return void target.ownerDocument.defaultView?.setTimeout(() => tell(bar, target, hold(bar, target), 'find'), 0);
  }
};

/** Listens in `root` (a document or a shadow root), once. */
export const listen = (root: Document | ShadowRoot): void => {
  const marked = root as (Document | ShadowRoot) & Wired;
  if (marked[WIRED]) return;
  marked[WIRED] = true;
  root.addEventListener('pointerdown', onPress, true);
  root.addEventListener('dblclick', onDouble);
  root.addEventListener('keydown', onKey as EventListener);
  root.addEventListener('focusin', onFocus);
  root.addEventListener('beforematch', onMatch);
};
