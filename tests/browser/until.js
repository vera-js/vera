/**
 * A function label, called when time runs out. One that throws there (it reads a node the row has removed) would put its
 * own error in place of the timeout's, so the row would fail naming the label's crash, not the wait: its error is named
 * inside the timeout's text instead.
 */
const labelOf = (what) => {
  try {
    return what();
  } catch (error) {
    return `(its label threw: ${error?.message ?? String(error)})`;
  }
};

/**
 * **The one way a browser test waits for something** (2026-11-20): poll `predicate` every 10 ms until it is truthy, and
 * answer its value; past `timeout` ms, throw naming `what`. A test that sleeps a fixed time and then asserts reads a
 * loaded machine's lateness as a failure (two did, on Windows: a 404's `onerror` after 200 ms, a transition sampled once
 * at 120 ms), and one that asserts something did NOT happen after a fixed sleep proves nothing about a late event. Wait
 * for the event, or for a sentinel that is shown to have fired, never for a time.
 *
 * Thirteen test files each carried their own copy, in five signatures; they all use this one, with their old effective
 * timeouts passed explicitly so the move changed nothing they assert.
 *
 * A label that reports live state (where focus is, a count) is a function, read when time runs out: a template literal
 * is read once, at the call, so `focus: ${focused()}` named the focus the wait STARTED with, not the one it ended on
 * (tests/browser-waits.test.mjs refuses that shape).
 *
 * @param {() => unknown} predicate polled; a throw counts as not yet, and the last one is named if time runs out
 * @param {string | (() => string)} what named in the timeout's error; a function is called then
 * @param {number} timeout ms
 */
export const until = async (predicate, what, timeout) => {
  if (!(typeof what === 'string' || typeof what === 'function') || !(timeout > 0)) throw new TypeError('until(predicate, what, timeout): name what you wait for and how long');
  const started = performance.now();
  let last;
  for (;;) {
    let value;
    try {
      value = predicate();
      last = undefined;
    } catch (error) {
      value = false;
      last = error;
    }
    if (value) return value;
    if (performance.now() - started > timeout) {
      /** A predicate that THREW until the end says why, in the text too: not every reporter prints a cause. */
      const why = last === undefined ? '' : ` (the last check threw: ${last?.message ?? String(last)})`;
      throw new Error(`timed out waiting for ${typeof what === 'function' ? labelOf(what) : what}${why}`, last === undefined ? undefined : { cause: last });
    }
    await new Promise((r) => setTimeout(r, 10));
  }
};

/**
 * Whether `predicate` held at ANY poll within `timeout` ms: true the moment it does, false only when the window has
 * passed. For a value that exists only in passing (a transition's mid value), read at every poll instead of sampled at
 * a chosen instant; a control that must NEVER show it gets every poll's chance to, and answers false.
 *
 * @param {() => unknown} predicate polled; a throw counts as not holding
 * @param {number} timeout ms
 */
export const ever = async (predicate, timeout) => {
  if (!(timeout > 0)) throw new TypeError('ever(predicate, timeout): say how long');
  for (const end = performance.now() + timeout; ; ) {
    try {
      if (predicate()) return true;
    } catch {
      /* not yet */
    }
    if (performance.now() > end) return false;
    await new Promise((r) => setTimeout(r, 10));
  }
};

/** `count` animation frames: a real event, not a time, for a test that needs the renderer to have painted. */
export const frames = (count = 1) =>
  new Promise((resolve) => {
    const step = (left) => (left === 0 ? resolve() : requestAnimationFrame(() => step(left - 1)));
    step(count);
  });

/**
 * **Which elements began to move**, heard from before the act: the engine says `transitionrun` or `animationstart` however long the next frame takes.
 * A look for a running animation some frames after the act finds none where one long frame outlasted it, and a slow machine draws those. A
 * pseudo-element's own motion is not its element's.
 *
 * @param {EventTarget} root what the elements are in; `stop()` lets it go
 */
export const startsIn = (root) => {
  const nodes = [];
  const hear = (event) => {
    if (event.pseudoElement === '') nodes.push(event.target);
  };
  for (const type of ['transitionrun', 'animationstart']) root.addEventListener(type, hear, true);
  return {
    has: (node) => nodes.includes(node),
    clear: () => void nodes.splice(0),
    stop: () => {
      for (const type of ['transitionrun', 'animationstart']) root.removeEventListener(type, hear, true);
    },
  };
};

/**
 * **The barrier for "no handler ran"**: resolves once a LIVE `<img src=x onerror>` in `doc` has run its attribute
 * handler, the same kind of handler a refused value would carry, its error coming from the same failed fetch of `x`. By
 * then a live planted handler fetching the same `src` would have run too, so a count of zero read after it means
 * something. A fixed sleep meant nothing: a loaded Firefox on Windows took longer than 200 ms to fail that fetch, read
 * a control's handler as not run, and the late event landed in the next row (never-shown, 2026-11-20). Bounded at
 * 5000 ms, past which it throws: a sentinel that never fired proves nothing, so the row fails rather than passes.
 *
 * @param {Document} doc the document whose parser and fetch the row is about (an iframe's, for a row in one)
 */
export const failedLoad = async (doc = document) => {
  const win = doc.defaultView;
  const key = `__failedLoad${Math.random().toString(36).slice(2)}`;
  win[key] = 0;
  const img = doc.body.appendChild(doc.createElement('img'));
  img.setAttribute('onerror', `window.${key}++`);
  img.src = 'x';
  try {
    await until(() => win[key] === 1, 'a live <img src=x onerror> sentinel to run its handler', 5000);
  } finally {
    img.remove();
    delete win[key];
  }
};
