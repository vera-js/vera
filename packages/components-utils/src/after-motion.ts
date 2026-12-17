/**
 * **What follows a node's own motion**: `then` runs once every animation and transition on the node has ended or been
 * canceled, and at once when there is none (reduced motion, `data-vera-look="none"`, an engine with no
 * `getAnimations`). `getAnimations()` brings the styles up to date first, so a mark written just before has already
 * started its transition. Toast and alert close through it: the element waits for what its sheet moves, never for a time.
 */
export const afterMotion = (node: Element, then: () => void): void => {
  const moving = node.getAnimations?.() ?? [];
  if (moving.length === 0) then();
  else void Promise.allSettled(moving.map((motion) => motion.finished)).then(then);
};

/**
 * **An entering mark, for its first style only**: a sheet's `@starting-style` keys on it, and the starting style is read
 * once, at the first frame's styles, where a transition starts or none does. The mark comes off at the frame after, so
 * nothing reads style for it: asking for the node's animations at once made each of 200 alerts added in one task bring
 * the page's styles up to date again (Chromium: +73 µs an alert over the element without motion). Where there are no
 * frames (jsdom unless asked), it comes off at once. A node still marked keeps its one pending removal; one that
 * entered again since (its mark taken off and written anew) is left to its own: each removal holds its entry's token.
 */
export const markEntering = (node: Element, mark: string): void => {
  if (node.hasAttribute(mark)) return;
  node.setAttribute(mark, '');
  const win = node.ownerDocument.defaultView;
  if (win === null || typeof win.requestAnimationFrame !== 'function') return node.removeAttribute(mark);
  const entry = {};
  /**
   * `_$veraEntry$`, the node's latest entry: written and read only by `markEntering`. Every component bundle inlines its
   * own copy, and copies in two bundles (a component and a subclass built in another) must agree on the name, so the
   * minifier must never mangle it (its `_$…$` form is the one the build leaves alone).
   */
  (node as Element & { _$veraEntry$?: object })._$veraEntry$ = entry;
  win.requestAnimationFrame(() =>
    win.requestAnimationFrame(() => {
      if ((node as Element & { _$veraEntry$?: object })._$veraEntry$ === entry) node.removeAttribute(mark);
    }),
  );
};
