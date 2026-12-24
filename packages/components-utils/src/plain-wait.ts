/**
 * **A wait of a plain form**: `data-vera-wait` on the page's own element holds the words said of it, and `data-vera-done` those said as it ends. The button and the
 * spinner tell theirs by this. `want` is `@verajs/hooks/announce`'s, handed in: nothing here carries a hook.
 */
const NAME = 'data-vera-wait';
type Words = { done?: string };
type Wanted = { change: (label: string, options?: Words) => void; release: () => void };
type Waiting = { label: string; wait: Wanted };
/** On an element, under its component's key: its wait, which any copy of the package may end; null once it has waited and does not now. */
type Marked = Element & { [key: string]: Waiting | null | undefined };

/** "false" is not waiting: a framework writes that word for `{saving && 'Saving'}`. */
export const waitsOf = (subject: string): string => `${subject}[${NAME}]:not([${NAME}="false"])`;

/** What is said of it: its own words, or "Loading" for an empty one, and for "true", which a framework writes for a bare `true`. */
export const wordsOf = (element: Element): { label: string; own: boolean } => {
  const words = element.getAttribute(NAME);
  const own = words !== null && words !== '' && words !== 'true';
  return { label: own ? words : 'Loading', own };
};

/**
 * **Whether `element` waits now, and in which words, asked anew at each sign**, so no order of them matters. True when its wait began by this, false when it ended,
 * and undefined where nothing changed but its words. `tell` is the component's own, which calls this: from the element's first wait on it is called at a
 * change of its wait, which hears an end out of the page and a wait taken off and put on again before the next frame, for which no animation starts anew; and at its
 * `animationcancel`, which tells the element, and not the document, that it was taken out.
 */
export const tellWait = (element: Element, key: string, waits: string, want: (element: Element, label: string, options: Words) => Wanted, tell: (element: Element) => void): boolean | undefined => {
  const marked = element as Marked;
  const { label } = wordsOf(element);
  const done = { done: element.getAttribute('data-vera-done') || undefined };
  const waiting = marked[key];
  if (element.isConnected && element.matches(waits)) {
    if (waiting) {
      waiting.label = label;
      waiting.wait.change(label, done);
      return undefined;
    }
    if (waiting === undefined) {
      const retell = (): void => tell(element);
      new MutationObserver(retell).observe(element, { attributeFilter: [NAME] });
      element.addEventListener('animationcancel', retell);
    }
    marked[key] = { label, wait: want(element, label, done) };
    return true;
  }
  if (!waiting) return undefined;
  marked[key] = null;
  /** What is said at the end may be written with it. */
  waiting.wait.change(waiting.label, done);
  waiting.wait.release();
  return false;
};
