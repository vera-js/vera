/**
 * **Refusing a rule must leave the element UNMARKED, not merely unstyled.**
 *
 * `data-vm-motion` is not a label — it IS the selector every generated rule matches on. So when the
 * registry refuses a body because its name is already held by different text, marking the element
 * anyway hands it the rule that legitimately owns that name: it animates, with someone else's
 * animation. That is the exact silent-wrong-animation the refusal exists to prevent, produced BY
 * the refusal.
 *
 * It really did that. `acquire` returned `void`, so no caller could tell a refusal from a success,
 * and `runtime.ts` marked unconditionally. Measured with the hash forced to a constant so every body
 * collided: element B asked for a rotate, was refused, and still carried the marker whose rule was
 * element A's fade. The registry's own comment claimed the refusal turned "wears the wrong
 * animation" into "wears none, and says so"; it was doing both — wearing the wrong one AND saying so.
 *
 * A second consequence of the same `void`: the seek path built its key list from the generated
 * object after the fact, so it returned a key for a rule the registry had refused. Releasing that
 * key at teardown decremented the entry that legitimately owns the name and could evict a rule still
 * in use by other elements.
 *
 * Found by omni, working the same repair through their scoped-CSS registry, where the marker is
 * likewise published into the markup. Their formulation is the one to keep: **unstyled beats
 * wrongly styled.**
 *
 * A true 64-bit collision cannot be produced on demand, so these SEED the registry with the key the
 * element is about to want — the same technique omni used through reflection.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { load, isProduction } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'Node', 'Element',
  'DocumentFragment', 'Text', 'Comment', 'Event', 'CustomEvent', 'MutationObserver', 'CSSStyleSheet',
  'location', 'history', 'getComputedStyle', 'IntersectionObserver', 'ResizeObserver'])
  globalThis[key] = key === 'window' ? dom.window : (dom.window[key] ?? globalThis[key]);
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);

/**
 * The registry, from motion's own internal entry. The element-level rows (a refused rule leaves the element unmarked,
 * and a refusal leaves the owner's refcount alone) drove directives' motion pack, retired 2026-12-05; they are on the
 * porting checklist. The lean host names rules by content in its own sheet and has no collision refusal of its own,
 * which the porting list records too.
 */
const { acquire, release, contentHash } = (await load('motion/internal')).keyframeRegistry;

const doc = dom.window.document;

test('acquire reports acceptance: a different body under a held name is refused, identical text is the dedupe path',
  { skip: isProduction && 'the collision report folds away, but the return value does not' }, () => {
    const key = contentHash('a key nothing else uses');
    assert.equal(acquire(doc, key, '.a { opacity: 1; }'), true, 'a first insert is accepted');
    assert.equal(acquire(doc, key, '.a { opacity: 1; }'), true, 'identical text is the dedupe path');
    assert.equal(acquire(doc, key, '.b { opacity: 0; }'), false, 'different text under one name is refused');
    release(key);
    release(key);
  });
