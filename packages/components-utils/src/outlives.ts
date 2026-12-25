/**
 * **What listens for an element of the page's on what outlives it**: its root, the window, a node around it. A tag is told when it leaves the page; a marked element is not, and one taken out by a
 * node around it is seen by no observer of its own. So nothing up there may hold it: what is to run is kept on the element, the listener holds it weakly, and takes itself off at the first event that
 * finds nothing.
 */

/** On the element: what is to run, alive as long as it is. */
const KEPT = '_$veraKept$';
type Keeper = Element & { [KEPT]?: Set<unknown> };
type Run<A> = (given: A) => void;

const keep = (element: Element, on: unknown): (() => void) => {
  const kept = ((element as Keeper)[KEPT] ??= new Set());
  kept.add(on);
  return () => void kept.delete(on);
};

/**
 * On its own, and not in `listenFor`: functions made in one scope hold all that any of them holds, and this one is held by `above`. So its call is marked too: pasted into its one caller by the
 * minifier, it was in that scope after all, and seven of the plain forms were kept for the page's life in production alone (`tests/plain-retention.test.mjs`).
 */
const listen = (above: EventTarget, type: string, held: WeakRef<Run<Event>>, options?: AddEventListenerOptions): (() => void) => {
  const end = (): void => above.removeEventListener(type, heard, options);
  const heard = (event: Event): void => {
    const on = held.deref();
    if (on === undefined) end();
    else on(event);
  };
  above.addEventListener(type, heard, options);
  return end;
};

/** Hears `type` on `above` for as long as `element` lives. Answers what ends it. */
export const listenFor = <T extends Event>(element: Element, above: EventTarget, type: string, on: (event: T) => void, options?: AddEventListenerOptions): (() => void) => {
  const drop = keep(element, on);
  const end = /*@__NOINLINE__*/ listen(above, type, new WeakRef(on as Run<Event>), options);
  return () => {
    end();
    drop();
  };
};

type Observes = { observe: (node: Element, init?: object) => void; disconnect: () => void };

/** The same of an observer. */
const observe = <O extends Observes, A extends unknown[]>(Observer: new (on: (...given: A) => void) => O, held: WeakRef<(...given: A) => void>): O => {
  const observer: O = new Observer((...given) => {
    const on = held.deref();
    if (on === undefined) observer.disconnect();
    else on(...given);
  });
  return observer;
};

/** An observer of nodes that outlive `element`, for as long as it lives. `end` takes the place of `disconnect`, after which it is not used again. */
export const observerFor = <O extends Observes, A extends unknown[]>(element: Element, Observer: new (on: (...given: A) => void) => O, on: (...given: A) => void): { observer: O; end: () => void } => {
  const drop = keep(element, on);
  const observer = /*@__NOINLINE__*/ observe(Observer, new WeakRef(on));
  return {
    observer,
    end: () => {
      observer.disconnect();
      drop();
    },
  };
};

/**
 * Puts `node`, one of ours, right after `list`, and keeps it with it: a list the page moves gets it again, and once the list alone is out of the page it is taken out and `left` is called. Answers
 * what takes it out.
 */
export const beside = (list: Element, node: Element, left: () => void): (() => void) => {
  let around: Node | null = null;
  const { observer, end } = observerFor(list, (list.ownerDocument.defaultView as Window & typeof globalThis).MutationObserver, () => {
    if (list.parentNode === around) return;
    if (list.isConnected) return place();
    out();
    left();
  });
  const place = (): void => {
    observer.disconnect();
    around = list.parentNode;
    list.after(node);
    if (around !== null) observer.observe(around as Element, { childList: true });
  };
  const out = (): void => {
    end();
    node.remove();
  };
  place();
  return out;
};
