/**
 * **On a server the walk up to a key's state crosses a shadow root too**, for a host and its root evaluated one after the
 * other, as a hand-built shell does (`renderDirectives` is exported for it). The shim's classes share no prototype, so what
 * a page asks of `Element.prototype` is asked of the node here (`packages/directives/src/own-reads.ts`).
 *
 * `@verajs/ssr` comes first: it installs the shim.
 */
import '@verajs/ssr';
import { expressions, interactions, renderDirectives, wireDirectives } from '@verajs/directives';
import assert from 'node:assert/strict';
import test from 'node:test';

test('a key is found in the state a host carries, from inside its shadow root', () => {
  wireDirectives([expressions, interactions]);
  const host = document.createElement('div');
  host.setAttribute('data-vd-state', "{ n: 'host' }");
  const root = host.attachShadow({ mode: 'open' });
  const reader = document.createElement('b');
  reader.setAttribute('data-vd-text', 'n');
  root.append(reader);
  assert.equal(root.nodeType, 11, 'CONTROL: a shadow root says so itself');
  renderDirectives(host);
  renderDirectives(root);
  assert.equal(reader.textContent, 'host');
});
