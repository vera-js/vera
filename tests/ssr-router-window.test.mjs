/**
 * **On a server the router's window is the process's one global window**, never a render's own: the router keeps the window its
 * routers are in for the whole module (`pageWindow`), and a server renders several requests at a time.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import '@verajs/ssr';

test("every element's document answers the global window", () => {
  assert.ok(globalThis.window, 'CONTROL: the server has a window');
  assert.equal(document.defaultView, globalThis.window);
  assert.equal(document.createElement('div').ownerDocument.defaultView, globalThis.window);
});
