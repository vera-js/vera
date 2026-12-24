/**
 * **One pointer's drag on a node**: capture, a second finger left out, Escape and a canceled pointer put back, and a scroll or a button
 * released outside missed by none of it. What is moved is the caller's.
 */
export type DragCalls = {
  /** Whether the press starts one. */
  start: (event: PointerEvent) => boolean;
  /** False ends it where it is. */
  move: (event: PointerEvent) => boolean;
  /** `back`: Escape, or the pointer was taken away. */
  end: (back: boolean) => void;
};

/** Answers the release: a drag that is under way is dropped with no call. */
export const dragOn = (node: HTMLElement, { start, move, end }: DragCalls): (() => void) => {
  const doc = node.ownerDocument;
  let pointer: number | null = null;
  let live = true;
  const stop = (): void => {
    const held = pointer;
    pointer = null;
    doc.removeEventListener('keydown', onKey, true);
    if (held !== null && node.hasPointerCapture(held)) node.releasePointerCapture(held);
  };
  const done = (back: boolean): void => {
    stop();
    end(back);
  };
  /** Escape is the drag's alone, not also a dialog's. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    done(true);
  };
  const onDown = (event: PointerEvent): void => {
    if (pointer !== null || event.button !== 0 || !event.isPrimary || !start(event)) return;
    /** What `start` writes the page hears, and it may have taken the element out. */
    if (!live) return;
    event.preventDefault();
    pointer = event.pointerId;
    try {
      node.setPointerCapture(pointer);
    } catch {
      /* The pointer is gone already: the drag ends at the up. */
    }
    doc.addEventListener('keydown', onKey, true);
  };
  /** The first press after a native drag is a `pointermove` in WebKit and in Safari: button 0, and no other held (the browser ledger). */
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId === pointer) {
      if (!move(event)) done(false);
    } else if (event.button === 0 && event.buttons === 1) onDown(event);
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId === pointer) done(event.type === 'pointercancel');
  };
  /** The press would take the focus away again. One that began nothing is the page's. */
  const onMouse = (event: MouseEvent): void => {
    if (pointer !== null) event.preventDefault();
  };
  const ends = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
  node.addEventListener('pointerdown', onDown);
  node.addEventListener('mousedown', onMouse);
  node.addEventListener('pointermove', onMove);
  for (const type of ends) node.addEventListener(type, onUp);
  return () => {
    live = false;
    stop();
    node.removeEventListener('pointerdown', onDown);
    node.removeEventListener('mousedown', onMouse);
    node.removeEventListener('pointermove', onMove);
    for (const type of ends) node.removeEventListener(type, onUp);
  };
};
