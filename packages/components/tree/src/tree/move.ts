/**
 * **Items into a branch**: by the host's `moveInto`, by a drag, or cut and put down with Ctrl+X and Ctrl+V. A move is only ever into a branch or
 * to the top level, at the end: never between two items, which means nothing in a tree that is in the order of its names.
 *
 * The drag is the platform's own, so Escape and the picture under the pointer are the engine's. What is dragged is kept here and not
 * read from the event: during a `dragover` most engines let no data be read, and WebKit loses a type of our own (Playwright's WebKit 27.2
 * on Windows). With nothing kept, a drag is not this tree's. The clipboard is never read or written: the two keys are heard, no more.
 */
import { announce } from '@vera-hooks/announce';
import { flatText, letterOf } from '@verajs/components-utils';
import type { TreeDropDetail, TreeFilesDetail, TreeMoveDetail, Wired } from '../types.js';
import { expanded, focusNear, groupOf, labelOf } from './items.js';

/** How long a drag stays over a closed branch before it opens, in milliseconds. */
const OPENS = 800;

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
const nameOf = (item: Element): string => flatText(labelOf(item)?.textContent ?? '');

/** The ones of `ours` (`outermost`) that would move, or none: it is not a branch, it is one of them or inside one, or they are all there. */
const movable = ({ tree }: Wired, ours: readonly Element[], to: Element | null): Element[] => {
  const list = to === null ? tree : tree.contains(to) ? groupOf(to) : null;
  if (list === null || within(new Set(ours), to)) return [];
  return ours.filter((item) => item.parentElement !== list);
};

/** The host's `moveInto(items, to)`: whether the page was asked and did not cancel. */
export const moveItems = (wired: Wired, items: readonly Element[], to: Element | null, reason: TreeMoveDetail['reason']): boolean => {
  const { host, tree } = wired;
  const moving = movable(wired, outermost(wired, items), to);
  if (wired.roving === undefined || moving.length === 0) return false;
  const { CustomEvent } = host.ownerDocument.defaultView ?? window;
  const detail = { items: moving, to, before: null, reason } satisfies TreeMoveDetail;
  if (!host.dispatchEvent(new CustomEvent('beforetreemove', { detail, bubbles: true, cancelable: true }))) return false;
  /** The page may have changed the tree in the event. */
  const list = to === null ? tree : tree.contains(to) ? groupOf(to) : null;
  if (list === null || movable(wired, outermost(wired, moving), to).length !== moving.length) return false;
  const active = (tree.getRootNode() as Document | ShadowRoot).activeElement;
  const focus = reason !== 'script' || moving.some((item) => item.contains(active));
  /** A branch that is not loaded brings them with its other items when it is: put into it, they would be taken for those. */
  const unloaded = list.hasAttribute('data-vera-lazy') && list.querySelector('li') === null;
  const mover = list as Element & { moveBefore?: (node: Node, child: Node | null) => void };
  for (const item of moving) {
    if (unloaded) item.remove();
    /** It keeps an iframe and a playing video; where an engine lacks it they start over. */
    else if (typeof mover.moveBefore === 'function') mover.moveBefore(item, null);
    else list.append(item);
  }
  /** The positions and the branches' state at once; the tree's observer would do it a microtask later, and focus goes now. */
  wired.wire(tree, 1);
  if (focus) focusNear(wired, unloaded && to !== null ? to : moving[0]);
  const place = to === null ? (tree.getAttribute('aria-label') ?? '') : nameOf(to);
  announce(
    host,
    (host.getAttribute('moved-message') ?? (place === '' ? '{count} moved' : '{count} moved to {place}')).replace('{count}', String(moving.length)).replace('{place}', () => place),
  );
  host.dispatchEvent(new CustomEvent('treemove', { detail, bubbles: true }));
  return true;
};

/** The drag and the two keys, while the host is `movable`, and files from the desktop, while it says `accepts-files`. Answers the release. */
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
  /** The branch itself, else the one that holds it, as a file manager takes a drop on a file. */
  const branchAt = (item: Element | null): Element | null => {
    if (item === null || groupOf(item) !== null) return item;
    return item.parentElement === tree ? null : (item.parentElement as Element).closest('li');
  };

  let cut: Element[] = [];
  const unmark = (): void => {
    for (const item of cut) item.removeAttribute('data-vera-cut');
    cut = [];
  };
  const say = (attribute: string, english: string, count: number): void =>
    announce(host, (host.getAttribute(attribute) ?? english).replace('{count}', String(count)));

  const onKey = (event: KeyboardEvent): void => {
    const item = event.target as Element;
    if (!host.hasAttribute('movable') || event.defaultPrevented || event.altKey || event.shiftKey || event.repeat || item.getAttribute('role') !== 'treeitem') return;
    const key = event.ctrlKey || event.metaKey ? letterOf(event) : event.key;
    if (key === 'Escape' && cut.length > 0) {
      /** Spent: a dialog around the tree stays. */
      event.stopPropagation();
      unmark();
      say('unmoved-message', 'Not moved', 0);
    } else if ((event.ctrlKey || event.metaKey) && key === 'x') {
      unmark();
      cut = outermost(wired, withSelected(item));
      for (const each of cut) each.setAttribute('data-vera-cut', '');
      say('cut-message', '{count} to move', cut.length);
    } else if ((event.ctrlKey || event.metaKey) && key === 'v' && cut.length > 0) {
      /** The page may have rendered since. */
      const items = outermost(wired, cut);
      const to = branchAt(item);
      /** Refused, they stay marked, and another branch can be tried. Canceled by the page, what is said is the page's. */
      if (movable(wired, items, to).length === 0) say('unmoved-message', 'Not moved', 0);
      else {
        unmark();
        moveItems(wired, items, to, 'keyboard');
      }
    } else return;
    event.preventDefault();
  };

  /** What is dragged, from this tree; null while no drag is. */
  let dragged: Element[] | null = null;
  /** A drag that began outside the tree, as the page gave it: `takeDrag`. Never beside `dragged`. */
  let taken: { data: unknown; may: (to: Element | null) => boolean; source: EventTarget } | null = null;
  let pressed: HTMLElement | null = null;
  let over: Element | null = null;
  let closed: Element | null = null;
  let timer = 0;
  let gone = 0;
  /** The branch last asked about, and whether what is dragged may go there: a `dragover` comes many times a second. */
  let asked: { to: Element | null; may: boolean } | null = null;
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
    dragged = null;
    doc.removeEventListener('pointermove', onStray, true);
    taken?.source.removeEventListener('dragend', onEnd);
    taken = null;
    for (const branch of opened.reverse()) if (!(to && branch.contains(to)) && tree.contains(branch)) wired.toggle?.(branch, false, 'pointer');
    opened = [];
  };

  /** Only the pressed item, so a tree pays no write per item. An author's own `draggable` is theirs. */
  const onPress = (event: Event): void => {
    unpress();
    const item = itemOf(event.target);
    const label = item && labelOf(item);
    if (!host.hasAttribute('movable') || item === null || !label?.contains(event.target as Node) || item.hasAttribute('draggable')) return;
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
    dragged = outermost(wired, withSelected(item));
    watch();
    if (event.dataTransfer === null) return;
    event.dataTransfer.effectAllowed = 'copyMove';
    /** A link's drag has its address; an item's needs something, or an engine may not start it. */
    if (event.target === item) event.dataTransfer.setData('text/plain', nameOf(item));
  };
  /** A drag of files that nobody inside has taken. */
  const brings = (event: DragEvent): boolean =>
    dragged === null && taken === null && host.hasAttribute('accepts-files') && !event.defaultPrevented && event.dataTransfer !== null && [...event.dataTransfer.types].includes('Files');
  const onOver = (event: DragEvent): void => {
    const files = brings(event);
    if (dragged === null && taken === null && !files) return;
    view.clearTimeout(gone);
    const item = itemOf(event.target);
    const to = branchAt(item);
    const waits = item !== null && item === to && !expanded(item) ? item : null;
    if (asked?.to !== to || asked === null) {
      leave();
      /** Refused until it is answered: a `may` of the page's that throws does so once, and not at each `dragover`. */
      const asking: NonNullable<typeof asked> = { to, may: false };
      asked = asking;
      asking.may = files || (taken !== null ? taken.may(to) : movable(wired, dragged ?? [], to).length > 0);
      /** The page's `may` ended this drag, or gave another. */
      if (asked !== asking) return;
    }
    if (asked === null || !asked.may) return;
    event.preventDefault();
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = files ? 'copy' : 'move';
    if (over === null) {
      over = to ?? tree;
      over.setAttribute('data-vera-drop', '');
    }
    if (closed === waits) return;
    view.clearTimeout(timer);
    closed = waits;
    if (waits !== null)
      timer = view.setTimeout(() => {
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
    const to = branchAt(itemOf(event.target));
    if (brings(event)) {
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
        goes = may(to);
      } finally {
        /** Also where the page's `may` throws. */
        finish(goes ? to : null);
      }
      if (!goes) return;
      const { CustomEvent } = host.ownerDocument.defaultView ?? window;
      host.dispatchEvent(new CustomEvent('treedrop', { detail: { data, to } satisfies TreeDropDetail, bubbles: true }));
      return;
    }
    if (dragged === null) return;
    const items = dragged;
    event.preventDefault();
    const moved = moveItems(wired, items, to, 'pointer');
    finish(moved ? to : null);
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
