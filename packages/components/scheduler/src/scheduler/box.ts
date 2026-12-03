/**
 * **A box drawn with the mouse**, from the empty part of a day, over the events it picks. A finger scrolls there and a pen writes, so the mouse alone. Its listeners
 * are on the document while the button is down: it goes on outside the list. It picks what is on show where it began; the list does not scroll under it.
 */
export type BoxCalls = {
  host: HTMLElement;
  list: HTMLElement;
  /** Whether a press there may begin one. */
  begins: (event: PointerEvent) => boolean;
  /** Every box an event has: its own, and our later parts. */
  boxes: () => (readonly [HTMLElement, Element])[];
  /** The events it lies over now, and whether what was picked before stays. */
  over: (items: readonly HTMLElement[], more: boolean) => void;
  /** `given`: let go, and not given up. */
  ended: (given: boolean) => void;
};

/** How far a press goes before it is a box: the usual drag's few pixels. */
const FAR = 4;

const released = ['pointerup', 'pointermove', 'pointerdown'] as const;

/** An event in a day that scrolls is met where it shows; a bar lies over its list. */
const shown = (node: Element): readonly [number, number, number, number] => {
  const { left, right, top, bottom } = node.getBoundingClientRect();
  if (node.hasAttribute('data-vera-bar')) return [left, right, top, bottom];
  const around = (node.parentElement as Element).getBoundingClientRect();
  return [left, right, Math.max(top, around.top), Math.min(bottom, around.bottom)];
};

export const serveBox = ({ host, list, begins, boxes, over, ended }: BoxCalls): { release: () => void; refresh: (here: ReadonlySet<HTMLElement>) => void } => {
  const doc = host.ownerDocument;
  const frame = doc.createElement('div');
  frame.setAttribute('data-vera-part', 'box');
  frame.setAttribute('aria-hidden', 'true');
  let from: { x: number; y: number; more: boolean } | null = null;
  /** Where each event is, read once as the box begins. */
  let met: (readonly [HTMLElement, ReturnType<typeof shown>])[] | null = null;

  /** Answers whether one was drawn. */
  const stop = (): boolean => {
    const drawn = met !== null;
    from = met = null;
    frame.remove();
    for (const [type, listener] of heard) doc.removeEventListener(type, listener as EventListener, true);
    return drawn;
  };
  /** The press that ends a box is none: its click is eaten, which comes before the next task. */
  const eat = (): void => {
    const onClick = (event: Event): void => {
      event.preventDefault();
      event.stopPropagation();
    };
    doc.addEventListener('click', onClick, true);
    doc.defaultView?.setTimeout(() => doc.removeEventListener('click', onClick, true), 0);
  };
  const onMove = (event: PointerEvent): void => {
    if (from === null) return;
    /** The release was somewhere that says none. */
    if (event.buttons === 0) {
      if (stop()) ended(true);
      return;
    }
    const { x, y, more } = from;
    if (met === null) {
      if (Math.hypot(event.clientX - x, event.clientY - y) < FAR) return;
      met = boxes().map(([item, node]) => [item, shown(node)] as const);
      host.append(frame);
    }
    const [left, right] = [Math.min(x, event.clientX), Math.max(x, event.clientX)];
    const [top, bottom] = [Math.min(y, event.clientY), Math.max(y, event.clientY)];
    const origin = host.getBoundingClientRect();
    Object.assign(frame.style, { left: `${left - origin.left - host.clientLeft}px`, top: `${top - origin.top - host.clientTop}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    over(met.filter(([, [l, r, t, b]]) => b > t && l < right && r > left && t < bottom && b > top).map(([item]) => item), more);
  };
  const onUp = (): void => {
    if (!stop()) return;
    eat();
    ended(true);
  };
  const giveUp = (): void => {
    if (stop()) ended(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || met === null) return;
    event.preventDefault();
    event.stopPropagation();
    giveUp();
    /** The button is still down: its release is no press, and one outside the window is heard of by the next move or press. */
    const until = (next: PointerEvent): void => {
      if (next.type === 'pointermove' && next.buttons !== 0) return;
      for (const type of released) doc.removeEventListener(type, until, true);
      if (next.type === 'pointerup') eat();
    };
    for (const type of released) doc.addEventListener(type, until, true);
  };
  /** Else the text under it is selected. */
  const onSelect = (event: Event): void => event.preventDefault();
  const heard = [
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', giveUp],
    ['selectstart', onSelect],
    ['keydown', onKey],
  ] as const;
  const onDown = (event: PointerEvent): void => {
    stop();
    if (event.button !== 0 || event.pointerType !== 'mouse' || !begins(event)) return;
    from = { x: event.clientX, y: event.clientY, more: event.ctrlKey || event.metaKey || event.shiftKey };
    for (const [type, listener] of heard) doc.addEventListener(type, listener as EventListener, true);
  };
  list.addEventListener('pointerdown', onDown);
  return {
    /** The page took away one that the box could meet, or rendered it anew: it would pick what is gone. */
    refresh: (here) => {
      if (met?.some(([item]) => !here.has(item))) giveUp();
    },
    release: () => {
      giveUp();
      list.removeEventListener('pointerdown', onDown);
    },
  };
};
