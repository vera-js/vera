/**
 * Renders through `@verajs/ssr` inside a Web Worker **with `@verajs/renderer/slots` wired**, for
 * `../ssr-owns-children.test.js`: the server as a page that distributes light-DOM slots runs it. Each message names a
 * component's module and the children it is written with; the reply is the served markup.
 *
 * The listener is registered before the import, which is dynamic to allow that: a message that arrives while the
 * package evaluates is dropped when no handler is set yet (`ssr-render.worker.js` says how that was learned).
 */
const pending = [];
let handle = (data) => pending.push(data);
self.addEventListener('message', ({ data }) => handle(data));

/** Read before the shim replaces `globalThis.location` with its own. */
const ORIGIN = self.location.origin;

const { renderToString } = await import('@verajs/ssr');
const { wire } = await import('@verajs/core');
const { slots } = await import('@verajs/renderer/slots');
wire([slots]);

handle = async ({ component, children }) => {
  try {
    const result = await renderToString(new URL(component, ORIGIN).href, { children });
    self.postMessage({ ok: true, html: result.html });
  } catch (error) {
    self.postMessage({ ok: false, error: `${error?.name}: ${error?.message}` });
  }
};
for (const data of pending.splice(0)) handle(data);
