/**
 * **What listens for an element of the page's on what outlives it**: its root, the window, a node around it. A tag is told when it leaves the page; a marked element is not, and one taken out by a
 * node around it is seen by no observer of its own. So nothing up there may hold it: what is to run is kept on the element, the listener holds it weakly, and takes itself off at the first event that
 * finds nothing.
 */

/** On the element, or on a shadow root: what is to run, alive as long as it is. */
const KEPT = '_$veraKept$';
interface Keeper extends Node { [KEPT]?: Set<unknown> }
type Run<A> = (given: A) => void;

const keep = (node: Node, on: unknown): (() => void) => {
  const kept = ((node as Keeper)[KEPT] ??= new Set());
  kept.add(on);
  return () => void kept.delete(on);
};

/**
 * The listener itself is the weak reference, and no function is made where it is given out: functions made in one scope hold all that any of them holds, so one made there would hold what it is
 * weak about. Made in a function of its own it was apart in the source alone: a minifier pastes a function with one caller into that caller, ours did, and an app's own does it again to a file of
 * ours that a comment had kept apart (`tests/plain-retention.test.mjs` runs both).
 */
class Held extends WeakRef<Run<Event>> {
  readonly above: EventTarget;
  readonly type: string;
  readonly options: AddEventListenerOptions | undefined;
  constructor(on: Run<Event>, above: EventTarget, type: string, options: AddEventListenerOptions | undefined) {
    super(on);
    this.above = above;
    this.type = type;
    this.options = options;
  }
  end(): void {
    this.above.removeEventListener(this.type, this, this.options);
  }
  handleEvent(event: Event): void {
    const on = this.deref();
    if (on === undefined) this.end();
    else on(event);
  }
}

/** Hears `type` on `above` for as long as `node` lives. Answers what ends it. */
export const listenFor = <T extends Event>(node: Node, above: EventTarget, type: string, on: (event: T) => void, options?: AddEventListenerOptions): (() => void) => {
  const drop = keep(node, on);
  const held = new Held(on as Run<Event>, above, type, options);
  above.addEventListener(type, held, options);
  return () => {
    held.end();
    drop();
  };
};

type Observes = { disconnect: () => void };
/** What an observer calls, which has to be a function: bound to the weak reference, so it holds nothing else. */
function told(this: WeakRef<(...given: unknown[]) => void>, records: unknown, observer: Observes): void {
  const on = this.deref();
  if (on === undefined) observer.disconnect();
  else on(records, observer);
}

/** An observer of nodes that outlive `element`, for as long as it lives. `end` takes the place of `disconnect`, after which it is not used again. */
export const observerFor = <O extends Observes, A extends unknown[]>(element: Element, Observer: new (on: (...given: A) => void) => O, on: (...given: A) => void): { observer: O; end: () => void } => {
  const drop = keep(element, on);
  const observer = new Observer(told.bind(new WeakRef(on as (...given: unknown[]) => void)) as unknown as (...given: A) => void);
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
