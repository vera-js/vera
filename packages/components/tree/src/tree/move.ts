/**
 * **Items into a branch**: by the host's `moveInto`, by a drag, or cut and put down with Ctrl+X and Ctrl+V. A bare `movable` is for a tree in the
 * order of its names, where a place between two items means nothing: a move is into a branch or to the top level, at the end, and what is there
 * already stays where it is. With `movable="between"` a drag also goes in front of an item or after it, and Alt with an arrow moves one place.
 *
 * The drag is the platform's own, so Escape and the picture under the pointer are the engine's. What is dragged is kept here and not
 * read from the event: during a `dragover` most engines let no data be read, and WebKit loses a type of our own (Playwright's WebKit 27.2
 * on Windows). With nothing kept, a drag is not this tree's. The clipboard is never read or written: the two keys are heard, no more.
 */
import { announce } from '@verajs/hooks/announce';
import { letterOf } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { TreeDropDetail, TreeFilesDetail, TreeMayMove, TreeMoveDetail, Wired } from '../types.js';
import { expanded, focusNear, groupOf, labelOf, nameOf, onButton, openable } from './items.js';

/** On each item a drag took up, not on what is inside one, until the drag is over. */
const DRAGGING = 'data-vera-dragging';
/** How long a drag stays over a closed branch before it opens, in milliseconds. */
const OPENS = 800;

/** A place for items: in the branch `to` (null: the top level), in front of `before`, an item directly in it, or at the end for null. */
type Place = {
  readonly to: Element | null;
  readonly before: Element | null;
  /** Items that are in the branch already stay where they are: it is the branch that is meant, not a place in it. */
  readonly stays?: boolean;
  /** It is a place among others, so its position is said. */
  readonly placed?: boolean;
  /** A closed branch opens for them. */
  readonly opens?: boolean;
};
/** Where a drag would put its items, and the mark that shows it: on which node, and at which of its edges, or on all of it. */
type Drop = Place & { readonly on: Element; readonly side: '' | 'before' | 'after' };

/** Whether one of `items` is around `node`. Up from the node: a thousand items are asked as one is. */
const within = (items: ReadonlySet<Element>, node: Element | null): boolean => {
  for (let at = node; at !== null; at = at.parentElement) if (items.has(at)) return true;
  return false;
};
/** The tree's own items of `items`, each once, and none that goes with another one around it. */
const outermost = ({ tree }: Wired, items: readonly Element[]): Element[] => {
  const all = new Set(items.filter((item) => item.localName === 'li' && tree.contains(item)));
  return [...all].filter((item) => !within(all, item.parentElement));
};
/** The nearest item beside `item`, on one side, that is not `passed` over. */
const beside = (item: Element, way: 'nextElementSibling' | 'previousElementSibling', passed?: (other: Element) => boolean): Element | null => {
  let at = item[way];
  while (at !== null && (at.localName !== 'li' || passed?.(at) === true)) at = at[way];
  return at;
};
const unseen = (item: Element): boolean => item.hasAttribute('hidden');

/**
 * What of `ours` (`outermost`) would move, into which list, and in front of which item that stays; null where nothing would: it is no branch,
 * it is one of them or inside one, `before` is not directly in it, or the order would come out the same.
 */
const goalOf = ({ tree }: Wired, ours: readonly Element[], { to, before, stays }: Place): { items: readonly Element[]; list: Element; before: Element | null } | null => {
  const list = to === null ? tree : tree.contains(to) ? groupOf(to) : null;
  const all = new Set(ours);
  if (list === null || within(all, to) || (before !== null && (before.localName !== 'li' || before.parentElement !== list))) return null;
  const next = before !== null && all.has(before) ? beside(before, 'nextElementSibling', (other) => all.has(other)) : before;
  const items = stays === true ? ours.filter((item) => item.parentElement !== list) : ours;
  /** Also where there are none. */
  if (items.every((item, i) => item.parentElement === list && beside(item, 'nextElementSibling') === (items[i + 1] ?? next))) return null;
  return { items, list, before: next };
};

/** The host's `moveInto(items, to, before)`, and every other move: whether the page was asked and did not cancel. */
export const moveItems = (wired: Wired, items: readonly Element[], place: Place, reason: TreeMoveDetail['reason']): boolean => {
  const { host, tree } = wired;
  const { to, placed = false, opens = false } = place;
  const goal = goalOf(wired, outermost(wired, items), place);
  if (wired.roving === undefined || goal === null) return false;
  const { before } = goal;
  const moving = [...goal.items];
  const { CustomEvent } = host.ownerDocument.defaultView ?? window;
  const detail = { items: moving, to, before, reason } satisfies TreeMoveDetail;
  if (!host.dispatchEvent(new CustomEvent('beforetreemove', { detail, bubbles: true, cancelable: true }))) return false;
  /** The page may have changed the tree in the event. */
  const now = goalOf(wired, outermost(wired, moving), { ...place, before });
  if (now === null || now.items.length !== moving.length) return false;
  const { list } = now;
  const active = (tree.getRootNode() as Document | ShadowRoot).activeElement;
  const focus = reason !== 'script' || moving.some((item) => item.contains(active));
  /** One of several that is moved a place has the focus, and keeps it. */
  const first = (placed && moving.find((item) => item.contains(active))) || moving[0];
  /** A branch that is not loaded brings them with its other items when it is: put into it, they would be taken for those. */
  const unloaded = list.hasAttribute('data-vera-lazy') && list.querySelector('li') === null;
  const mover = list as Element & { moveBefore?: (node: Node, child: Node | null) => void };
  for (const item of moving) {
    if (unloaded) item.remove();
    /** It keeps an iframe and a playing video; where an engine lacks it they start over. */
    else if (typeof mover.moveBefore === 'function') mover.moveBefore(item, before);
    else list.insertBefore(item, before);
  }
  /** The positions and the branches' state at once; the tree's observer would do it a microtask later, and focus goes now. */
  wired.wire(tree, 1);
  if (opens && to !== null && !unloaded) wired.toggle?.(to, true, 'keyboard');
  if (focus) focusNear(wired, unloaded && to !== null ? to : first);
  const name = to === null ? (tree.getAttribute('aria-label') ?? '') : nameOf(to);
  /** Items that left the page have no position. */
  const among = placed && !unloaded;
  const english = `{count} moved${name === '' ? '' : ' to {place}'}${among ? ', {position} of {total}' : ''}`;
  announce(
    host,
    (host.getAttribute(among ? 'placed-message' : 'moved-message') ?? english)
      .replace('{count}', String(moving.length))
      .replace('{position}', moving[0].getAttribute('aria-posinset') ?? '')
      .replace('{total}', moving[0].getAttribute('aria-setsize') ?? '')
      .replace('{place}', () => name),
    /** A key held down moves many times a second: the last place is what is said. */
    among ? { key: 'vera-tree-placed' } : undefined,
  );
  host.dispatchEvent(new CustomEvent('treemove', { detail, bubbles: true }));
  /** After the page has heard of the move: it is asked for the branch's items, and these are among them now. */
  if (opens && to !== null && unloaded) wired.toggle?.(to, true, 'keyboard');
  return true;
};

/** The drag and the keys, while the host is `movable`, and files from the desktop, while it says `accepts-files`. Answers the release. */
export const serveMove = (wired: Wired): (() => void) => {
  const { host, tree } = wired;
  /** Kept: the host may be in another window by the release. */
  const doc = host.ownerDocument;
  const view = doc.defaultView ?? window;
  const itemOf = (node: EventTarget | null): HTMLElement | null => {
    const item = (node as Node).nodeType === 1 ? (node as Element).closest<HTMLElement>('li') : null;
    return item !== null && tree.contains(item) && item !== tree ? item : null;
  };
  /** The item, and where it is one of the selected, all of those that can be seen: nothing out of sight is moved. */
  const withSelected = (item: Element): Element[] => {
    const chosen = wired.visible().filter((other) => other.getAttribute('aria-selected') === 'true');
    return chosen.includes(item as HTMLElement) ? chosen : [item];
  };
  const parentOf = (item: Element): Element | null => (item.parentElement === tree ? null : (item.parentElement as Element).closest('li'));
  /** The branch itself, else the one that holds it, as a file manager takes a drop on a file. */
  const branchAt = (item: Element | null): Element | null => (item === null || groupOf(item) !== null ? item : parentOf(item));
  const isBetween = (): boolean => host.getAttribute('movable') === 'between';

  let cut: Element[] = [];
  const unmark = (): void => {
    for (const item of cut) item.removeAttribute('data-vera-cut');
    cut = [];
  };
  const say = (attribute: string, english: string, count: number): void =>
    announce(host, (host.getAttribute(attribute) ?? english).replace('{count}', String(count)));
  const sayNot = (): void => say('unmoved-message', 'Not moved', 0);

  /** Whether the page's `mayMove` refuses a move a person makes of `ours`. It is asked only where something would move, with what `beforetreemove` would tell. */
  const refused = (ours: readonly Element[], place: Place, reason: 'pointer' | 'keyboard'): boolean => {
    const goal = goalOf(wired, ours, place);
    const { mayMove } = host as HTMLElement & { mayMove?: TreeMayMove | null };
    if (goal === null || mayMove == null) return false;
    if (typeof mayMove === 'function') return !mayMove.call(host, place.to, goal.before, [...goal.items], reason);
    if (__DEV__ && wired.first('tree-may-move')) console.warn(diagnostic('tree', '<vera-tree>', 'tree-may-move', __DEV__ && PROSE['tree-may-move']()));
    return false;
  };

  /**
   * Alt with an arrow: a place up or down among the item's siblings, into the branch just above it, or out, to just after the branch it is in. The
   * other selected items come along, to the same place. Items that are hidden, or that move too, are stepped over.
   */
  const onArrow = (event: KeyboardEvent, item: Element): void => {
    /** Also where nothing moves: Alt+Left and Alt+Right are the browser's Back and Forward. */
    event.preventDefault();
    const { key } = event;
    const upright = key === 'ArrowUp' || key === 'ArrowDown';
    /** Under a filter the items beside this one are not all shown, so a place among them is not one the user sees. */
    if (wired.text !== '' || (event.repeat && !upright)) return;
    const ours = outermost(wired, withSelected(item));
    const all = new Set(ours);
    const at = ours.find((each) => each.contains(item)) as Element;
    const passed = (other: Element): boolean => unseen(other) || all.has(other);
    const near = beside(at, key === 'ArrowDown' ? 'nextElementSibling' : 'previousElementSibling', passed);
    let to = parentOf(at);
    let before = near;
    let opens = false;
    if (upright) {
      if (near === null) return;
      if (key === 'ArrowDown') before = beside(near, 'nextElementSibling');
    } else if ((key === 'ArrowRight') !== item.matches(':dir(rtl)')) {
      if (near === null || groupOf(near) === null) return;
      to = near;
      before = null;
      opens = true;
    } else {
      if (to === null) return;
      before = beside(to, 'nextElementSibling');
      to = parentOf(to);
    }
    const place = { to, before, placed: true, opens };
    if (refused(ours, place, 'keyboard')) sayNot();
    else moveItems(wired, ours, place, 'keyboard');
  };

  const onKey = (event: KeyboardEvent): void => {
    const item = event.target as Element;
    if (!host.hasAttribute('movable') || event.defaultPrevented || event.shiftKey || item.getAttribute('role') !== 'treeitem') return;
    if (event.altKey && !event.ctrlKey && !event.metaKey && isBetween() && /^Arrow/.test(event.key)) /*@__NOINLINE__*/ onArrow(event, item);
    if (event.altKey || event.repeat) return;
    const key = event.ctrlKey || event.metaKey ? letterOf(event) : event.key;
    if (key === 'Escape' && cut.length > 0) {
      /** Spent: a dialog around the tree stays. */
      event.stopPropagation();
      unmark();
      sayNot();
    } else if ((event.ctrlKey || event.metaKey) && key === 'x') {
      unmark();
      cut = outermost(wired, withSelected(item));
      for (const each of cut) each.setAttribute('data-vera-cut', '');
      say('cut-message', '{count} to move', cut.length);
    } else if ((event.ctrlKey || event.metaKey) && key === 'v' && cut.length > 0) {
      /** The page may have rendered since. */
      const items = outermost(wired, cut);
      const place = { to: branchAt(item), before: null, stays: true };
      /** Refused, they stay marked, and another branch can be tried. Canceled by the page, what is said is the page's. */
      if (goalOf(wired, items, place) === null || refused(items, place, 'keyboard')) sayNot();
      else {
        unmark();
        moveItems(wired, items, place, 'keyboard');
      }
    } else return;
    event.preventDefault();
  };

  /** What is dragged, from this tree; null while no drag is. */
  let dragged: Element[] | null = null;
  /** A drag that began outside the tree, as the page gave it: `takeDrag`. Never beside `dragged`. */
  let taken: { data: unknown; may: (to: Element | null, before: Element | null) => boolean; source: EventTarget } | null = null;
  let pressed: HTMLElement | null = null;
  let over: Element | null = null;
  let closed: Element | null = null;
  let timer = 0;
  let gone = 0;
  /** The place last asked about, and whether what is dragged may go there: a `dragover` comes many times a second. */
  let asked: { to: Element | null; before: Element | null; may: boolean } | null = null;
  /** The branches a drag opened, closed again where nothing was put in them. */
  let opened: Element[] = [];

  const leave = (): void => {
    over?.removeAttribute('data-vera-drop');
    over = closed = asked = null;
    view.clearTimeout(timer);
    view.clearTimeout(gone);
  };
  const unpress = (): void => {
    pressed?.removeAttribute('draggable');
    pressed = null;
  };
  const finish = (to?: Element | null): void => {
    leave();
    unpress();
    for (const item of dragged ?? []) item.removeAttribute(DRAGGING);
    dragged = null;
    doc.removeEventListener('pointermove', onStray, true);
    taken?.source.removeEventListener('dragend', onEnd);
    taken = null;
    for (const branch of opened.reverse()) if (!(to && branch.contains(to)) && tree.contains(branch)) wired.toggle?.(branch, false, 'pointer');
    opened = [];
  };

  /** Only the pressed item, so a tree pays no write per item. An author's own `draggable` is theirs. */
  const onPress = (event: PointerEvent): void => {
    /** A move that is no press. */
    if (event.button < 0) return;
    unpress();
    const item = itemOf(event.target);
    const label = item && labelOf(item);
    if (!host.hasAttribute('movable') || item === null || !label?.contains(event.target as Node) || onButton(event.target as Element) || item.hasAttribute('draggable')) return;
    item.setAttribute('draggable', 'true');
    pressed = item;
  };
  const onStart = (event: DragEvent): void => {
    /** An earlier one whose item the page rendered anew, which says no `dragend`. */
    if (dragged !== null || taken !== null) {
      const now = pressed;
      pressed = null;
      finish();
      pressed = now;
    }
    const item = host.hasAttribute('movable') ? itemOf(event.target) : null;
    /** Not a selection of text, whose target is the text, nor a field's. */
    if (item === null || (event.target !== item && !labelOf(item)?.contains(event.target as Node))) return;
    const items = outermost(wired, withSelected(item));
    dragged = items;
    /** In a task of its own: the engine takes its picture of the row after this event, and what a page draws by the mark would be in it. */
    view.setTimeout(() => {
      if (dragged === items) for (const each of items) each.setAttribute(DRAGGING, '');
    });
    watch();
    if (event.dataTransfer === null) return;
    event.dataTransfer.effectAllowed = 'copyMove';
    /** A link's drag has its address; an item's needs something, or an engine may not start it. */
    if (event.target === item) event.dataTransfer.setData('text/plain', nameOf(item));
  };
  /** A drag of files that nobody inside has taken. */
  const brings = (event: DragEvent): boolean =>
    dragged === null && taken === null && host.hasAttribute('accepts-files') && !event.defaultPrevented && event.dataTransfer !== null && [...event.dataTransfer.types].includes('Files');
  /** The item in the row the pointer is in, where `item` is the open branch whose indent it is over: the one drawn at the row's far edge. */
  const inRow = (item: HTMLElement, y: number, rtl: boolean): HTMLElement => {
    const { left, right } = item.getBoundingClientRect();
    const hit = (tree.getRootNode() as Document | ShadowRoot).elementFromPoint(rtl ? left + 1 : right - 1, y);
    return (hit && itemOf(hit)) ?? item;
  };
  /**
   * The place between two items the pointer means, or null for into `from`'s branch. A branch's label is three parts, before it, into it and
   * after it, and another item's two. After an open branch is the first place in it. After the last item of a branch is also after that branch, and
   * so on up: the pointer's inline position tells them apart, by where each one's label starts. Read are that label's box and its ancestors'.
   */
  const gapAt = ({ clientX: x, clientY: y }: DragEvent, from: HTMLElement): Drop | null => {
    const rtl = from.matches(':dir(rtl)');
    const boxOf = (item: Element): DOMRect | undefined => labelOf(item)?.getBoundingClientRect();
    let item = from;
    let box = boxOf(item);
    if (box !== undefined && y >= box.bottom && expanded(item)) {
      item = /*@__NOINLINE__*/ inRow(from, y, rtl);
      if (item === from) return null;
      box = boxOf(item);
    }
    if (box === undefined) return null;
    const part = (y - box.top) / box.height;
    const group = groupOf(item);
    if (part < (group === null ? 0.5 : 0.25)) return { to: parentOf(item), before: item, placed: true, on: item, side: 'before' };
    if (group !== null && part < 0.75) return { to: item, before: null, on: item, side: '' };
    let first = group !== null && expanded(item) ? group.firstElementChild : null;
    if (first !== null && (first.localName !== 'li' || unseen(first))) first = beside(first, 'nextElementSibling', unseen);
    if (first !== null) return { to: item, before: first, placed: true, on: first, side: 'before' };
    let at: Element = item;
    for (let up = parentOf(at); up !== null && beside(at, 'nextElementSibling', unseen) === null; up = parentOf(at)) {
      const start = boxOf(at);
      if (start !== undefined && (rtl ? x <= start.right : x >= start.left)) break;
      at = up;
    }
    return { to: parentOf(at), before: beside(at, 'nextElementSibling'), placed: true, on: at, side: 'after' };
  };
  /** Where a drag at `event` would put its items. Files go into a branch, and so does everything while a filter is on. */
  const dropAt = (event: DragEvent, files: boolean): Drop => {
    const item = itemOf(event.target);
    const between = !files && wired.text === '' && isBetween();
    const to = branchAt(item);
    return (between && item !== null && /*@__NOINLINE__*/ gapAt(event, item)) || { to, before: null, stays: !between, on: to ?? tree, side: '' };
  };
  const onOver = (event: DragEvent): void => {
    const files = brings(event);
    if (dragged === null && taken === null && !files) return;
    view.clearTimeout(gone);
    const drop = dropAt(event, files);
    const { to, before, on, side } = drop;
    const waits = side === '' && to !== null && openable(to) !== null && !expanded(to) ? to : null;
    if (asked === null || asked.to !== to || asked.before !== before) {
      leave();
      /** Refused until it is answered: a `may` of the page's that throws does so once, and not at each `dragover`. */
      const asking: NonNullable<typeof asked> = { to, before, may: false };
      asked = asking;
      asking.may = files || (taken !== null ? taken.may(to, before) : goalOf(wired, dragged ?? [], drop) !== null && !refused(dragged ?? [], drop, 'pointer'));
    }
    /** `asked` is null where the page's `may` ended this drag, or gave another. */
    if (asked === null) return;
    if (asked.may) {
      event.preventDefault();
      if (event.dataTransfer !== null) event.dataTransfer.dropEffect = files ? 'copy' : 'move';
      /** One place can be shown at two items: after one, and before the next. */
      if (over !== on || on.getAttribute('data-vera-drop') !== side) {
        over?.removeAttribute('data-vera-drop');
        over = on;
        on.setAttribute('data-vera-drop', side);
      }
    }
    /** A closed branch that is refused opens too: one in it may be allowed. */
    if (closed === waits) return;
    view.clearTimeout(timer);
    closed = waits;
    if (waits !== null)
      timer = view.setTimeout(() => {
        /** Not one that is dragged itself: nothing goes into it. */
        if (dragged !== null && within(new Set(dragged), waits)) return;
        opened.push(waits);
        wired.toggle?.(waits, true, 'pointer');
      }, OPENS);
  };
  /** An engine may name no target for a step between two nodes in the tree: it is left where no `dragover` follows. */
  const onLeave = (event: DragEvent): void => {
    if (tree.contains(event.relatedTarget as Node | null)) return;
    view.clearTimeout(gone);
    /** No `dragend` comes for files. */
    gone = view.setTimeout(() => (dragged === null && taken === null ? finish() : leave()), 100);
  };
  const onDrop = (event: DragEvent): void => {
    const files = brings(event);
    const drop = dropAt(event, files);
    const { to, before } = drop;
    if (files) {
      /** Else the browser opens the file and the page is gone. */
      event.preventDefault();
      const data = event.dataTransfer as DataTransfer;
      const entries = [...data.items].flatMap((each) => (each.kind === 'file' ? (each.webkitGetAsEntry?.() ?? []) : []));
      const detail = { files: [...data.files], entries, to } satisfies TreeFilesDetail;
      finish(to);
      const { CustomEvent } = host.ownerDocument.defaultView ?? window;
      host.dispatchEvent(new CustomEvent('treefiles', { detail, bubbles: true }));
      return;
    }
    if (taken !== null) {
      event.preventDefault();
      const { data, may } = taken;
      /** Asked again: the tree may have changed under the pointer. */
      let goes = false;
      try {
        goes = may(to, before);
      } finally {
        /** Also where the page's `may` throws. */
        finish(goes ? to : null);
      }
      if (!goes) return;
      const { CustomEvent } = host.ownerDocument.defaultView ?? window;
      host.dispatchEvent(new CustomEvent('treedrop', { detail: { data, to, before } satisfies TreeDropDetail, bubbles: true }));
      return;
    }
    if (dragged === null) return;
    const items = dragged;
    event.preventDefault();
    let moved = false;
    try {
      /** Asked again, as `may` is. */
      moved = !refused(items, drop, 'pointer') && moveItems(wired, items, drop, 'pointer');
    } finally {
      finish(moved ? to : null);
    }
  };
  const onEnd = (): void => finish();
  /**
   * A source the page rendered anew says no `dragend`, and the old drag would stand: files brought next would be taken for it. A pointer
   * that moves with no button held says that it is over. One with the button held may be from just before the drag, and ends nothing.
   */
  const onStray = (event: PointerEvent): void => {
    if (event.buttons === 0) finish();
  };
  const watch = (): void => doc.addEventListener('pointermove', onStray, true);
  wired.takeDrag = (event, data, may) => {
    const path = event.composedPath();
    /** The tree's own drag is the tree's. */
    if (!host.hasAttribute('movable') || event.type !== 'dragstart' || path.length === 0 || path.includes(tree)) return false;
    finish();
    /** On the source, not on a document: a source taken out of the page sends its `dragend` nowhere else. */
    taken = { data, may, source: path[0] };
    taken.source.addEventListener('dragend', onEnd);
    watch();
    return true;
  };

  const heard = [
    ['keydown', onKey],
    ['pointerdown', onPress],
    /** The first press after a drag is a `pointermove` in WebKit, which was not told that the drag's button is up. */
    ['pointermove', onPress],
    ['pointerup', unpress],
    ['dragstart', onStart],
    ['dragover', onOver],
    ['dragleave', onLeave],
    ['drop', onDrop],
    ['dragend', onEnd],
  ] as const;
  for (const [type, listener] of heard) tree.addEventListener(type, listener as EventListener);
  return () => {
    wired.takeDrag = undefined;
    unmark();
    finish();
    for (const [type, listener] of heard) tree.removeEventListener(type, listener as EventListener);
  };
};
