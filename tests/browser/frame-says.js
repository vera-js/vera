/**
 * **What a frame says of its scripts, for a wait's text when time runs out**: each error and rejection heard there, a script that did not load
 * among them, what it has fetched, and whether the document and the window are still the ones it was called with. WebKit can fetch a module and
 * never run it, with no error (`docs/BROWSER-LEDGER.md`): "timed out" alone does not tell that from a slow machine.
 *
 * Call it once the frame has the document the test is about: after `document.open`, which takes every listener off the window, or after the
 * frame's `load`. What went wrong before the call is not heard. A fetch that has not ended is not in the list.
 *
 * @param {HTMLIFrameElement} frame
 * @param {RegExp} only which fetches to name, by their address; the rest are counted
 * @returns {() => string} read when time runs out
 */
export const frameSays = (frame, only = /./) => {
  const page = frame.contentDocument;
  const win = frame.contentWindow;
  const heard = [];
  /** `contentWindow` is the same proxy whatever window is behind it, so a mark tells: a window put in its place has none. */
  win.marked = true;
  win.addEventListener('error', (event) => heard.push(event.target === win ? `threw ${event.message}` : `did not load ${event.target.src ?? event.target.localName}`), true);
  win.addEventListener('unhandledrejection', (event) => heard.push(`rejected ${event.reason?.message ?? event.reason}`));
  return () => {
    const now = frame.contentWindow;
    const all = now.performance.getEntriesByType('resource');
    const named = all.filter((entry) => only.test(entry.name)).map((entry) => `${entry.name.split('/').slice(-2).join('/')} ${entry.responseStatus ?? '?'} at ${Math.round(entry.responseEnd)} ms`);
    return [
      `it said: ${heard.join('; ') || 'nothing'}`,
      `fetched ${all.length}, of them: ${named.join(', ') || 'none'}`,
      page.readyState,
      `${page.scripts.length} script(s)`,
      frame.contentDocument === page ? 'the same document' : 'ANOTHER DOCUMENT',
      now.marked ? 'the same window' : 'ANOTHER WINDOW',
      `${Math.round(now.performance.now())} ms old`,
    ].join('; ');
  };
};
